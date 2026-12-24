"""Tests for organization permissions, privacy, and member management."""

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import UserProfile
from organizations.models import Organization, OrganizationMembership

User = get_user_model()


class OrganizationTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            email="owner@org.com",
            full_name="Owner User",
            password="StrongPassword!99",
            account_type=User.AccountType.ORGANIZATION,
            role=User.Role.ORGANIZATION,
        )
        self.member_user = User.objects.create_user(
            email="member@org.com",
            full_name="Member User",
            password="StrongPassword!99",
        )
        self.outsider = User.objects.create_user(
            email="outsider@org.com",
            full_name="Outsider User",
            password="StrongPassword!99",
        )
        for u in (self.owner, self.member_user, self.outsider):
            UserProfile.objects.create(user=u)

        self.org = Organization.objects.create(
            owner=self.owner,
            name="EcoWorkshop Hub",
            organization_type=Organization.OrganizationType.WORKSHOP,
            registration_number="SECRET-REG-12345",
            address="42 Private Industrial Lane",
            city="Bengaluru",
            state="Karnataka",
        )
        self.owner_membership = OrganizationMembership.objects.create(
            organization=self.org,
            user=self.owner,
            role=OrganizationMembership.MemberRole.OWNER,
        )

    def test_public_listing_hides_private_fields(self):
        url = reverse("organization-public-list")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)
        org_data = response.data["results"][0]
        self.assertEqual(org_data["name"], "EcoWorkshop Hub")
        self.assertNotIn("registration_number", org_data)
        self.assertNotIn("address", org_data)

    def test_member_management_and_authorization(self):
        detail_url = reverse("organization-detail", kwargs={"pk": self.org.pk})
        members_url = reverse("organization-members", kwargs={"pk": self.org.pk})

        # Outsider cannot view private org detail
        self.client.force_authenticate(user=self.outsider)
        self.assertEqual(self.client.get(detail_url).status_code, status.HTTP_404_NOT_FOUND)

        # Owner adds member
        self.client.force_authenticate(user=self.owner)
        add_res = self.client.post(
            members_url, {"email": "member@org.com", "role": "member"}, format="json"
        )
        self.assertEqual(add_res.status_code, status.HTTP_201_CREATED)
        member_id = add_res.data["id"]

        # Member can read org detail, cannot edit org
        self.client.force_authenticate(user=self.member_user)
        self.assertEqual(self.client.get(detail_url).status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.patch(detail_url, {"name": "Hacked Name"}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Owner cannot remove the last owner membership
        self.client.force_authenticate(user=self.owner)
        remove_owner_url = reverse(
            "organization-remove-member",
            kwargs={"pk": self.org.pk, "member_id": self.owner_membership.id},
        )
        self.assertEqual(self.client.delete(remove_owner_url).status_code, status.HTTP_400_BAD_REQUEST)

        # Owner can remove regular member
        remove_member_url = reverse(
            "organization-remove-member",
            kwargs={"pk": self.org.pk, "member_id": member_id},
        )
        self.assertEqual(self.client.delete(remove_member_url).status_code, status.HTTP_204_NO_CONTENT)

    def test_owner_cannot_self_verify_organization(self):
        detail_url = reverse("organization-detail", kwargs={"pk": self.org.pk})
        self.client.force_authenticate(user=self.owner)
        res = self.client.patch(detail_url, {"is_verified": True, "city": "Hubballi"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.org.refresh_from_db()
        self.assertFalse(self.org.is_verified)
        self.assertEqual(self.org.city, "Hubballi")
