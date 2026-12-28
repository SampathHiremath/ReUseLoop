"""Tests for the 100-point transparent rule-based matching engine."""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import UserProfile
from categories.models import ResourceCategory
from matching.services import compute_match
from resource_requests.models import ResourceRequest
from resources.models import Resource

User = get_user_model()


class MatchingEngineTests(APITestCase):
    def setUp(self):
        self.wood_cat = ResourceCategory.objects.create(
            name="Wood and Raw Materials", icon_name="TreePine"
        )
        self.books_cat = ResourceCategory.objects.create(
            name="Books and Educational Materials", icon_name="BookOpen"
        )
        self.provider = User.objects.create_user(
            email="wood_provider@example.com",
            full_name="Wood Provider",
            password="StrongPassword!99",
            role=User.Role.PROVIDER,
        )
        self.requester = User.objects.create_user(
            email="maker@example.com",
            full_name="Maker Student",
            password="StrongPassword!99",
            role=User.Role.REQUESTER,
        )
        for u in (self.provider, self.requester):
            UserProfile.objects.create(user=u, city="Bengaluru", state="Karnataka")

        self.strong_resource = Resource.objects.create(
            provider=self.provider,
            category=self.wood_cat,
            title="Wooden Boards",
            description="Clean surplus wooden boards ready for carpentry.",
            quantity_total=50,
            quantity_available=50,
            unit="pieces",
            condition="good",
            sharing_type="free_donation",
            price=Decimal("0.00"),
            city="Bengaluru",
            state="Karnataka",
            latitude=Decimal("12.971600"),
            longitude=Decimal("77.594600"),
        )
        self.weak_resource = Resource.objects.create(
            provider=self.provider,
            category=self.books_cat,
            title="Calculus Textbooks",
            description="Engineering semester books.",
            quantity_total=2,
            quantity_available=2,
            unit="books",
            condition="used",
            sharing_type="rental",
            price=Decimal("500.00"),
            city="Delhi",
            state="Delhi",
        )
        self.request_obj = ResourceRequest.objects.create(
            requester=self.requester,
            category=self.wood_cat,
            title="Wooden Boards",
            description="Need reusable wooden boards for workshop benches.",
            quantity_required=20,
            unit="pieces",
            preferred_condition="good",
            preferred_sharing_type="free_donation",
            max_budget=Decimal("0.00"),
            city="Bengaluru",
            state="Karnataka",
            latitude=Decimal("12.975000"),
            longitude=Decimal("77.599000"),
        )

    def test_weighted_score_calculation_and_breakdown(self):
        strong = compute_match(self.strong_resource, self.request_obj)
        weak = compute_match(self.weak_resource, self.request_obj)

        self.assertGreaterEqual(strong["score"], 90)
        self.assertEqual(strong["score_breakdown"]["category"]["score"], 25)
        self.assertEqual(strong["score_breakdown"]["location"]["score"], 20)
        self.assertEqual(strong["score_breakdown"]["quantity"]["score"], 15)
        self.assertEqual(strong["score_breakdown"]["sharing_type"]["score"], 10)
        self.assertEqual(strong["score_breakdown"]["budget"]["score"], 10)
        self.assertIn("% Match", strong["explanation"])
        self.assertLess(weak["score"], 20)

    def test_recommendations_and_provider_matching_endpoints(self):
        # Requester sees strong wooden boards recommended (weak books filtered out by min_score)
        self.client.force_authenticate(user=self.requester)
        rec_res = self.client.get(reverse("matching-recommendations"))
        self.assertEqual(rec_res.status_code, status.HTTP_200_OK)
        self.assertEqual(rec_res.data["algorithm"], "rule_based_weighted_100")
        self.assertEqual(rec_res.data["count"], 1)
        self.assertEqual(rec_res.data["results"][0]["resource"]["id"], self.strong_resource.id)

        # Provider sees matching request for wooden boards
        self.client.force_authenticate(user=self.provider)
        prov_res = self.client.get(reverse("matching-requests"))
        self.assertEqual(prov_res.status_code, status.HTTP_200_OK)
        self.assertEqual(prov_res.data["count"], 1)
        self.assertEqual(
            prov_res.data["results"][0]["resource_request"]["id"], self.request_obj.id
        )

        # Public detail endpoint for a resource returns matching open requests
        self.client.force_authenticate(user=None)
        detail_res = self.client.get(
            reverse("matching-resource-detail", kwargs={"resource_id": self.strong_resource.id})
        )
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_res.data["count"], 1)

    def test_self_resources_are_excluded_from_matches(self):
        own_req = ResourceRequest.objects.create(
            requester=self.provider,
            category=self.wood_cat,
            title="Wooden Boards",
            description="Testing self match exclusion.",
            quantity_required=10,
            city="Bengaluru",
            state="Karnataka",
        )
        self.client.force_authenticate(user=self.provider)
        res = self.client.get(
            reverse("matching-recommendations"), {"request_id": own_req.id}
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["count"], 0)
