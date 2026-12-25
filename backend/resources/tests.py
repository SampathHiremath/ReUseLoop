"""Tests for resource CRUD, image uploads, privacy, validation, and moderation."""

import io
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import UserProfile
from categories.models import ResourceCategory
from organizations.models import Organization, OrganizationMembership
from resources.models import MAX_IMAGES_PER_RESOURCE, Resource

User = get_user_model()


def _make_image(name="item.png", color=(46, 125, 91)):
    buf = io.BytesIO()
    Image.new("RGB", (40, 40), color=color).save(buf, format="PNG")
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type="image/png")


class ResourceManagementTests(APITestCase):
    def setUp(self):
        self.category = ResourceCategory.objects.create(
            name="Wood and Raw Materials", icon_name="TreePine"
        )
        self.provider = User.objects.create_user(
            email="provider@example.com",
            full_name="Provider One",
            password="StrongPassword!99",
            role=User.Role.PROVIDER,
        )
        self.other_user = User.objects.create_user(
            email="other@example.com",
            full_name="Other User",
            password="StrongPassword!99",
        )
        self.admin = User.objects.create_superuser(
            email="admin@reuseloop.local",
            full_name="Platform Admin",
            password="AdminPassword!99",
        )
        for u in (self.provider, self.other_user):
            UserProfile.objects.create(user=u, city="Bengaluru", state="Karnataka")

        self.org = Organization.objects.create(
            owner=self.provider,
            name="WoodCraft Hub",
            organization_type=Organization.OrganizationType.WORKSHOP,
            city="Bengaluru",
            state="Karnataka",
        )
        OrganizationMembership.objects.create(
            organization=self.org,
            user=self.provider,
            role=OrganizationMembership.MemberRole.OWNER,
        )
        self.list_url = reverse("resource-list")

    def _create_payload(self, **overrides):
        data = {
            "category": self.category.id,
            "title": "Reclaimed Teak Wooden Boards",
            "description": "Leftover boards from studio renovation, dry and ready to reuse.",
            "quantity_total": 50,
            "unit": "pieces",
            "condition": "good",
            "sharing_type": "free_donation",
            "price": "0.00",
            "location": "123 Secret Workshop Lane",
            "city": "Bengaluru",
            "district": "Bengaluru Urban",
            "state": "Karnataka",
            "postal_code": "560001",
            "show_exact_address": False,
        }
        data.update(overrides)
        return data

    def test_create_resource_with_multiple_images_and_privacy(self):
        self.client.force_authenticate(user=self.provider)
        payload = self._create_payload(
            organization=self.org.id,
            uploaded_images=[_make_image("one.png"), _make_image("two.png")],
        )
        res = self.client.post(self.list_url, payload, format="multipart")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["quantity_available"], 50)
        self.assertEqual(len(res.data["images"]), 2)
        self.assertTrue(res.data["images"][0]["is_primary"])
        # Owner sees exact private address
        self.assertEqual(res.data["location"], "123 Secret Workshop Lane")

        # Public viewer does NOT see exact private address
        self.client.force_authenticate(user=None)
        detail_url = reverse("resource-detail", kwargs={"pk": res.data["id"]})
        public_res = self.client.get(detail_url)
        self.assertEqual(public_res.status_code, status.HTTP_200_OK)
        self.assertEqual(public_res.data["location"], "")
        self.assertNotIn("email", public_res.data)
        self.assertNotIn("phone_number", public_res.data)

    def test_price_and_quantity_validation(self):
        self.client.force_authenticate(user=self.provider)

        # Free donation with positive price rejected
        bad_free = self.client.post(
            self.list_url,
            self._create_payload(sharing_type="free_donation", price="150.00"),
            format="json",
        )
        self.assertEqual(bad_free.status_code, status.HTTP_400_BAD_REQUEST)

        # Rental with zero price rejected
        bad_rental = self.client.post(
            self.list_url,
            self._create_payload(sharing_type="rental", price="0.00"),
            format="json",
        )
        self.assertEqual(bad_rental.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid rental succeeds
        ok_rental = self.client.post(
            self.list_url,
            self._create_payload(sharing_type="rental", price="250.00", price_unit="per_day"),
            format="json",
        )
        self.assertEqual(ok_rental.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(ok_rental.data["price"]), Decimal("250.00"))

    def test_org_membership_enforced_and_ownership_permissions(self):
        # Other user cannot attach resource to provider's org
        self.client.force_authenticate(user=self.other_user)
        bad_org = self.client.post(
            self.list_url, self._create_payload(organization=self.org.id), format="json"
        )
        self.assertEqual(bad_org.status_code, status.HTTP_400_BAD_REQUEST)

        # Provider creates resource
        self.client.force_authenticate(user=self.provider)
        created = self.client.post(self.list_url, self._create_payload(), format="json")
        res_id = created.data["id"]
        detail_url = reverse("resource-detail", kwargs={"pk": res_id})

        # Other user cannot edit or delete
        self.client.force_authenticate(user=self.other_user)
        self.assertEqual(
            self.client.patch(detail_url, {"title": "Hijacked"}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_403_FORBIDDEN)

        # Cannot delete when inventory is reserved
        Resource.objects.filter(pk=res_id).update(quantity_reserved=5, quantity_available=45)
        self.client.force_authenticate(user=self.provider)
        self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_400_BAD_REQUEST)

    def test_moderation_hides_rejected_resources_from_public_list(self):
        self.client.force_authenticate(user=self.provider)
        created = self.client.post(self.list_url, self._create_payload(), format="json")
        res_id = created.data["id"]
        moderate_url = reverse("resource-moderate", kwargs={"pk": res_id})

        # Provider cannot moderate own listing
        self.assertEqual(
            self.client.patch(moderate_url, {"listing_status": "rejected"}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Admin rejects listing
        self.client.force_authenticate(user=self.admin)
        mod_res = self.client.patch(
            moderate_url,
            {"listing_status": "rejected", "moderation_note": "Needs clearer photo"},
            format="json",
        )
        self.assertEqual(mod_res.status_code, status.HTTP_200_OK)

        # Hidden from public marketplace & public detail
        self.client.force_authenticate(user=None)
        list_res = self.client.get(self.list_url)
        self.assertEqual(list_res.data["count"], 0)
        detail_url = reverse("resource-detail", kwargs={"pk": res_id})
        self.assertEqual(self.client.get(detail_url).status_code, status.HTTP_404_NOT_FOUND)

    def test_upload_and_delete_images_enforces_limit(self):
        self.client.force_authenticate(user=self.provider)
        created = self.client.post(self.list_url, self._create_payload(), format="json")
        res_id = created.data["id"]
        upload_url = reverse("resource-upload-images", kwargs={"pk": res_id})

        # Upload max allowed images
        imgs = [_make_image(f"img_{i}.png") for i in range(MAX_IMAGES_PER_RESOURCE)]
        up_res = self.client.post(upload_url, {"images": imgs}, format="multipart")
        self.assertEqual(up_res.status_code, status.HTTP_201_CREATED)
        first_img_id = up_res.data[0]["id"]

        # One more exceeds limit
        over_res = self.client.post(upload_url, {"images": [_make_image("extra.png")]}, format="multipart")
        self.assertEqual(over_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Delete primary promotes next image cleanly
        del_url = reverse("resource-delete-image", kwargs={"pk": res_id, "image_id": first_img_id})
        self.assertEqual(self.client.delete(del_url).status_code, status.HTTP_204_NO_CONTENT)
        self.assertTrue(Resource.objects.get(pk=res_id).images.filter(is_primary=True).exists())


class ResourceDiscoveryAndLocationTests(APITestCase):
    """Phase 4 tests for advanced filtering, Haversine sorting, and coordinate privacy."""

    def setUp(self):
        self.cat = ResourceCategory.objects.create(name="Electronics", icon_name="Cpu")
        self.provider = User.objects.create_user(
            email="geo_provider@example.com",
            full_name="Geo Provider",
            password="StrongPassword!99",
            role=User.Role.PROVIDER,
        )
        UserProfile.objects.create(user=self.provider, city="Bengaluru", state="Karnataka")
        self.list_url = reverse("resource-list")

        # Near Bengaluru MG Road (~0 km from 12.9716, 77.5946)
        self.near = Resource.objects.create(
            provider=self.provider,
            category=self.cat,
            title="Free Arduino Uno Kits",
            description="Unused microcontroller kits.",
            quantity_total=15,
            quantity_available=15,
            condition="like_new",
            sharing_type="free_donation",
            price=Decimal("0.00"),
            city="Bengaluru",
            district="Bengaluru Urban",
            state="Karnataka",
            postal_code="560001",
            latitude=Decimal("12.975432"),
            longitude=Decimal("77.598765"),
            show_exact_address=False,
        )
        # Mysuru (~128 km from Bengaluru)
        self.far = Resource.objects.create(
            provider=self.provider,
            category=self.cat,
            title="Projector Rental",
            description="HD classroom projector.",
            quantity_total=3,
            quantity_available=3,
            condition="good",
            sharing_type="rental",
            price=Decimal("400.00"),
            price_unit="per_day",
            city="Mysuru",
            district="Mysuru",
            state="Karnataka",
            postal_code="570001",
            latitude=Decimal("12.295810"),
            longitude=Decimal("76.639381"),
            show_exact_address=True,
        )
        # Listing without coordinates
        self.no_coords = Resource.objects.create(
            provider=self.provider,
            category=self.cat,
            title="Spare Ethernet Cables",
            description="Box of Cat6 patch cables.",
            quantity_total=40,
            quantity_available=40,
            condition="used",
            sharing_type="transfer",
            price=Decimal("120.00"),
            city="Pune",
            state="Maharashtra",
            postal_code="411001",
        )

    def test_price_quantity_and_location_filters(self):
        # is_free=true
        free_res = self.client.get(self.list_url, {"is_free": "true"})
        self.assertEqual(free_res.data["count"], 1)
        self.assertEqual(free_res.data["results"][0]["id"], self.near.id)

        # min_price / max_price
        price_res = self.client.get(self.list_url, {"min_price": "100", "max_price": "200"})
        self.assertEqual(price_res.data["count"], 1)
        self.assertEqual(price_res.data["results"][0]["id"], self.no_coords.id)

        # min_quantity
        qty_res = self.client.get(self.list_url, {"min_quantity": "20"})
        self.assertEqual(qty_res.data["count"], 1)
        self.assertEqual(qty_res.data["results"][0]["id"], self.no_coords.id)

        # postal_code prefix & state filter
        pin_res = self.client.get(self.list_url, {"postal_code": "570", "state": "Karnataka"})
        self.assertEqual(pin_res.data["count"], 1)
        self.assertEqual(pin_res.data["results"][0]["id"], self.far.id)

    def test_distance_sorting_radius_and_coordinate_privacy(self):
        # Sort by distance from Bengaluru center
        res = self.client.get(
            self.list_url,
            {"lat": "12.9716", "lng": "77.5946", "ordering": "distance"},
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        ids = [item["id"] for item in res.data["results"]]
        # Near first, far second, no-coords last
        self.assertEqual(ids, [self.near.id, self.far.id, self.no_coords.id])
        self.assertLess(res.data["results"][0]["distance_km"], 5.0)
        self.assertGreater(res.data["results"][1]["distance_km"], 100.0)
        self.assertIsNone(res.data["results"][2]["distance_km"])

        # Public coordinate privacy rounding on `near` (show_exact_address=False)
        near_public = res.data["results"][0]
        self.assertTrue(near_public["is_location_approximate"])
        self.assertEqual(near_public["latitude"], "12.98")
        self.assertEqual(near_public["longitude"], "77.60")

        # Owner still sees exact coordinates on detail
        self.client.force_authenticate(user=self.provider)
        detail_res = self.client.get(reverse("resource-detail", kwargs={"pk": self.near.id}))
        self.assertEqual(detail_res.data["latitude"], "12.975432")

        # Radius filter excludes far & no-coord items
        self.client.force_authenticate(user=None)
        radius_res = self.client.get(
            self.list_url,
            {"lat": "12.9716", "lng": "77.5946", "max_distance_km": "25"},
        )
        self.assertEqual(radius_res.data["count"], 1)
        self.assertEqual(radius_res.data["results"][0]["id"], self.near.id)

    def test_locations_endpoint_and_coordinate_validation(self):
        loc_res = self.client.get(reverse("resource-locations"))
        self.assertEqual(loc_res.status_code, status.HTTP_200_OK)
        city_names = {c["city"] for c in loc_res.data["cities"]}
        self.assertEqual(city_names, {"Bengaluru", "Mysuru", "Pune"})

        # Reject single latitude without longitude
        self.client.force_authenticate(user=self.provider)
        bad_coords = self.client.post(
            self.list_url,
            {
                "category": self.cat.id,
                "title": "Bad Coords Item",
                "description": "Missing longitude.",
                "quantity_total": 1,
                "city": "Bengaluru",
                "state": "Karnataka",
                "latitude": "12.97",
            },
            format="json",
        )
        self.assertEqual(bad_coords.status_code, status.HTTP_400_BAD_REQUEST)

