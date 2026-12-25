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
