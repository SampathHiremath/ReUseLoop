"""Tests for the Resource Request Board and provider responses."""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import UserProfile
from categories.models import ResourceCategory
from resource_requests.models import ResourceRequest
from resources.models import Resource

User = get_user_model()


class ResourceRequestBoardTests(APITestCase):
    def setUp(self):
        self.cat = ResourceCategory.objects.create(
            name="Furniture and Office Equipment", icon_name="Armchair"
        )
        self.requester = User.objects.create_user(
            email="ngo@example.com",
            full_name="Asha NGO",
            password="StrongPassword!99",
            role=User.Role.REQUESTER,
        )
        self.provider = User.objects.create_user(
            email="office@example.com",
            full_name="Office Provider",
            password="StrongPassword!99",
            role=User.Role.PROVIDER,
        )
        for u in (self.requester, self.provider):
            UserProfile.objects.create(user=u, city="Bengaluru", state="Karnataka")

        self.resource = Resource.objects.create(
            provider=self.provider,
            category=self.cat,
            title="20 Ergonomic Office Chairs",
            description="Surplus mesh chairs from office relocation.",
            quantity_total=20,
            quantity_available=20,
            condition="good",
            sharing_type="free_donation",
            price=Decimal("0.00"),
            city="Bengaluru",
            state="Karnataka",
        )
        self.list_url = reverse("resource-request-list")

    def test_create_list_and_respond_workflow(self):
        self.client.force_authenticate(user=self.requester)
        create_res = self.client.post(
            self.list_url,
            {
                "category": self.cat.id,
                "title": "Looking for 15 Office Chairs",
                "description": "For community training center in Bengaluru.",
                "quantity_required": 15,
                "unit": "pieces",
                "preferred_condition": "good",
                "preferred_sharing_type": "free_donation",
                "max_budget": "0.00",
                "city": "Bengaluru",
                "state": "Karnataka",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        req_id = create_res.data["id"]

        # Public listing includes open request and hides private email
        self.client.force_authenticate(user=None)
        pub_res = self.client.get(self.list_url)
        self.assertEqual(pub_res.data["count"], 1)
        self.assertNotIn("email", pub_res.data["results"][0])

        # Requester cannot respond to own request
        self.client.force_authenticate(user=self.requester)
        respond_url = reverse("resource-request-respond", kwargs={"pk": req_id})
        self_resp = self.client.post(
            respond_url,
            {"resource": self.resource.id, "offered_quantity": 10},
            format="json",
        )
        self.assertEqual(self_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Provider responds with valid resource
        self.client.force_authenticate(user=self.provider)
        ok_resp = self.client.post(
            respond_url,
            {
                "resource": self.resource.id,
                "offered_quantity": 15,
                "message": "Available for pickup this week.",
            },
            format="json",
        )
        self.assertEqual(ok_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(ResourceRequest.objects.get(pk=req_id).status, "matched")

        # Duplicate offer blocked
        dup_resp = self.client.post(
            respond_url,
            {"resource": self.resource.id, "offered_quantity": 5},
            format="json",
        )
        self.assertEqual(dup_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Exceeding stock blocked
        self.resource.quantity_available = 3
        self.resource.save(update_fields=["quantity_available"])
        ResourceRequest.objects.filter(pk=req_id).update(status="open")
        self.client.post(
            self.list_url,
            {
                "category": self.cat.id,
                "title": "Second Chairs Request",
                "description": "Need 10 chairs.",
                "quantity_required": 10,
                "city": "Bengaluru",
                "state": "Karnataka",
            },
            format="json",
        )
        second_req = ResourceRequest.objects.get(title="Second Chairs Request")
        over_resp = self.client.post(
            reverse("resource-request-respond", kwargs={"pk": second_req.id}),
            {"resource": self.resource.id, "offered_quantity": 8},
            format="json",
        )
        self.assertEqual(over_resp.status_code, status.HTTP_400_BAD_REQUEST)
