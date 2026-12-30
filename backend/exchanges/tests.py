"""Tests for exchange workflows, atomic inventory reservations, and permissions."""

from datetime import date, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import UserProfile
from categories.models import ResourceCategory
from exchanges.models import Exchange, InventoryReservation
from resources.models import Resource

User = get_user_model()


class ExchangeWorkflowTests(APITestCase):
    def setUp(self):
        self.cat = ResourceCategory.objects.create(name="Tools and Machinery", icon_name="Wrench")
        self.provider = User.objects.create_user(
            email="tool_provider@example.com",
            full_name="Provider User",
            password="StrongPassword!99",
            role=User.Role.PROVIDER,
        )
        self.requester = User.objects.create_user(
            email="tool_requester@example.com",
            full_name="Requester User",
            password="StrongPassword!99",
            role=User.Role.REQUESTER,
        )
        self.outsider = User.objects.create_user(
            email="outsider@example.com",
            full_name="Outsider User",
            password="StrongPassword!99",
        )
        for u in (self.provider, self.requester, self.outsider):
            UserProfile.objects.create(user=u, city="Bengaluru", state="Karnataka")

        self.donation_resource = Resource.objects.create(
            provider=self.provider,
            category=self.cat,
            title="Surplus Hand Saws",
            description="Good woodworking hand saws.",
            quantity_total=10,
            quantity_available=10,
            condition="good",
            sharing_type="free_donation",
            price=Decimal("0.00"),
            city="Bengaluru",
            state="Karnataka",
        )
        self.rental_resource = Resource.objects.create(
            provider=self.provider,
            category=self.cat,
            title="Heavy Duty Hammer Drill",
            description="Cordless drill with bits.",
            quantity_total=3,
            quantity_available=3,
            condition="like_new",
            sharing_type="rental",
            price=Decimal("200.00"),
            price_unit="per_day",
            city="Bengaluru",
            state="Karnataka",
        )
        self.list_url = reverse("exchange-list")

    def test_donation_full_lifecycle_and_inventory_reservation(self):
        self.client.force_authenticate(user=self.requester)
        create_res = self.client.post(
            self.list_url,
            {
                "resource": self.donation_resource.id,
                "quantity": 6,
                "exchange_type": "free_donation",
                "purpose": "Student carpentry workshop.",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        ex_id = create_res.data["id"]
        status_url = reverse("exchange-update-status", kwargs={"pk": ex_id})

        # Requester cannot accept own request
        self.assertEqual(
            self.client.patch(status_url, {"status": "accepted"}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Outsider cannot view exchange
        self.client.force_authenticate(user=self.outsider)
        self.assertEqual(
            self.client.get(reverse("exchange-detail", kwargs={"pk": ex_id})).status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # Provider accepts -> reserves 6 units atomically
        self.client.force_authenticate(user=self.provider)
        acc = self.client.patch(status_url, {"status": "accepted"}, format="json")
        self.assertEqual(acc.status_code, status.HTTP_200_OK)
        self.donation_resource.refresh_from_db()
        self.assertEqual(self.donation_resource.quantity_available, 4)
        self.assertEqual(self.donation_resource.quantity_reserved, 6)
        self.assertTrue(InventoryReservation.objects.filter(exchange_id=ex_id, status="active").exists())

        # Provider marks ready & handed over
        self.assertEqual(
            self.client.patch(status_url, {"status": "ready_for_pickup"}, format="json").status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.patch(status_url, {"status": "in_transit"}, format="json").status_code,
            status.HTTP_200_OK,
        )
        # Provider cannot confirm receipt on requester's behalf
        self.assertEqual(
            self.client.patch(status_url, {"status": "received"}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Requester confirms receipt -> clears reserved count for permanent donation
        self.client.force_authenticate(user=self.requester)
        rec = self.client.patch(status_url, {"status": "received"}, format="json")
        self.assertEqual(rec.status_code, status.HTTP_200_OK)
        self.donation_resource.refresh_from_db()
        self.assertEqual(self.donation_resource.quantity_reserved, 0)
        self.assertEqual(self.donation_resource.quantity_available, 4)

        # Complete exchange & verify full status history
        comp = self.client.patch(status_url, {"status": "completed"}, format="json")
        self.assertEqual(comp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(comp.data["status_history"]), 6)

    def test_rental_backend_amount_calculation_and_return_restores_stock(self):
        pickup = date.today() + timedelta(days=1)
        ret = pickup + timedelta(days=3)

        self.client.force_authenticate(user=self.requester)
        res = self.client.post(
            self.list_url,
            {
                "resource": self.rental_resource.id,
                "quantity": 2,
                "exchange_type": "rental",
                "purpose": "Weekend campus build.",
                "expected_pickup_date": str(pickup),
                "expected_return_date": str(ret),
                "calculated_amount": "0.01",  # Attempt to spoof amount — must be ignored!
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        # 200/day * 3 days * 2 drills = 1200.00
        self.assertEqual(Decimal(res.data["calculated_amount"]), Decimal("1200.00"))
        ex_id = res.data["id"]
        status_url = reverse("exchange-update-status", kwargs={"pk": ex_id})

        self.client.force_authenticate(user=self.provider)
        self.client.patch(status_url, {"status": "accepted"}, format="json")
        self.client.patch(status_url, {"status": "ready_for_pickup"}, format="json")
        self.rental_resource.refresh_from_db()
        self.assertEqual(self.rental_resource.quantity_available, 1)

        self.client.force_authenticate(user=self.requester)
        self.client.patch(status_url, {"status": "received"}, format="json")
        self.client.patch(status_url, {"status": "ongoing"}, format="json")
        self.client.patch(status_url, {"status": "return_pending"}, format="json")

        # Provider confirms return -> restores 2 drills back to available stock!
        self.client.force_authenticate(user=self.provider)
        ret_res = self.client.patch(status_url, {"status": "returned"}, format="json")
        self.assertEqual(ret_res.status_code, status.HTTP_200_OK)
        self.rental_resource.refresh_from_db()
        self.assertEqual(self.rental_resource.quantity_available, 3)
        self.assertEqual(self.rental_resource.quantity_reserved, 0)

        done_res = self.client.patch(status_url, {"status": "completed"}, format="json")
        self.assertEqual(done_res.status_code, status.HTTP_200_OK)

    def test_prevent_over_acceptance_and_cancel_releases_inventory(self):
        self.client.force_authenticate(user=self.requester)
        r1 = self.client.post(
            self.list_url,
            {"resource": self.donation_resource.id, "quantity": 7, "exchange_type": "free_donation", "purpose": "Batch 1"},
            format="json",
        )
        r2 = self.client.post(
            self.list_url,
            {"resource": self.donation_resource.id, "quantity": 5, "exchange_type": "free_donation", "purpose": "Batch 2"},
            format="json",
        )
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r2.status_code, status.HTTP_201_CREATED)

        # Provider accepts r1 (7 reserved, 3 left)
        self.client.force_authenticate(user=self.provider)
        self.assertEqual(
            self.client.patch(reverse("exchange-update-status", kwargs={"pk": r1.data["id"]}), {"status": "accepted"}, format="json").status_code,
            status.HTTP_200_OK,
        )
        # Accepting r2 (needs 5 > 3 remaining) MUST fail!
        over = self.client.patch(
            reverse("exchange-update-status", kwargs={"pk": r2.data["id"]}),
            {"status": "accepted"},
            format="json",
        )
        self.assertEqual(over.status_code, status.HTTP_400_BAD_REQUEST)

        # Cancel r1 -> releases 7 back to available (now 10 available)
        cancel_res = self.client.post(
            reverse("exchange-cancel", kwargs={"pk": r1.data["id"]}),
            {"reason": "Schedule changed"},
            format="json",
        )
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        self.donation_resource.refresh_from_db()
        self.assertEqual(self.donation_resource.quantity_available, 10)
        self.assertEqual(self.donation_resource.quantity_reserved, 0)

        # Now accepting r2 succeeds!
        ok_r2 = self.client.patch(
            reverse("exchange-update-status", kwargs={"pk": r2.data["id"]}),
            {"status": "accepted"},
            format="json",
        )
        self.assertEqual(ok_r2.status_code, status.HTTP_200_OK)

    def test_self_request_and_missing_return_date_blocked(self):
        # Self-request blocked
        self.client.force_authenticate(user=self.provider)
        self_req = self.client.post(
            self.list_url,
            {"resource": self.donation_resource.id, "quantity": 1, "exchange_type": "free_donation", "purpose": "Self"},
            format="json",
        )
        self.assertEqual(self_req.status_code, status.HTTP_400_BAD_REQUEST)

        # Borrow without return date blocked
        self.client.force_authenticate(user=self.requester)
        no_ret = self.client.post(
            self.list_url,
            {"resource": self.donation_resource.id, "quantity": 1, "exchange_type": "borrow", "purpose": "Need briefly"},
            format="json",
        )
        self.assertEqual(no_ret.status_code, status.HTTP_400_BAD_REQUEST)
