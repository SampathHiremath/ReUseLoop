"""Tests for authentication, JWT handling, profiles, and RBAC."""

import io

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import UserProfile
from organizations.models import Organization, OrganizationMembership

User = get_user_model()


def _make_test_image(name="avatar.png", fmt="PNG", size=(32, 32)):
    buffer = io.BytesIO()
    img = Image.new("RGB", size, color=(46, 125, 91))
    img.save(buffer, format=fmt)
    buffer.seek(0)
    return SimpleUploadedFile(name, buffer.read(), content_type=f"image/{fmt.lower()}")


class AuthAndProfileTests(APITestCase):
    def setUp(self):
        self.register_url = reverse("auth-register")
        self.login_url = reverse("auth-login")
        self.logout_url = reverse("auth-logout")
        self.refresh_url = reverse("auth-token-refresh")
        self.profile_url = reverse("auth-profile")
        self.change_password_url = reverse("auth-change-password")
        self.admin_users_url = reverse("auth-admin-users")

    def test_register_individual_creates_profile_and_tokens(self):
        payload = {
            "email": "Asha@Example.com",
            "full_name": "Asha Rao",
            "password": "StrongPassword!99",
            "confirm_password": "StrongPassword!99",
            "account_type": "individual",
            "preferred_role": "provider",
            "phone_number": "+91 9876543210",
            "city": "Bengaluru",
            "state": "Karnataka",
        }
        response = self.client.post(self.register_url, payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("access", response.data["tokens"])
        self.assertIn("refresh", response.data["tokens"])
        self.assertEqual(response.data["user"]["email"], "asha@example.com")
        self.assertEqual(response.data["user"]["role"], "provider")
        self.assertTrue(UserProfile.objects.filter(user__email="asha@example.com", city="Bengaluru").exists())

    def test_register_organization_creates_org_and_owner_membership(self):
        payload = {
            "email": "admin@greenlab.edu",
            "full_name": "Dr. Ravi Kumar",
            "password": "StrongPassword!99",
            "confirm_password": "StrongPassword!99",
            "account_type": "organization",
            "organization_name": "GreenLab Engineering College",
            "organization_type": "college",
            "city": "Mysuru",
            "state": "Karnataka",
        }
        response = self.client.post(self.register_url, payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email="admin@greenlab.edu")
        self.assertEqual(user.role, User.Role.ORGANIZATION)
        org = Organization.objects.get(owner=user)
        self.assertEqual(org.name, "GreenLab Engineering College")
        self.assertTrue(
            OrganizationMembership.objects.filter(
                organization=org,
                user=user,
                role=OrganizationMembership.MemberRole.OWNER,
            ).exists()
        )

    def test_register_rejects_organization_without_org_details(self):
        payload = {
            "email": "missing@org.com",
            "full_name": "Missing Org",
            "password": "StrongPassword!99",
            "confirm_password": "StrongPassword!99",
            "account_type": "organization",
        }
        response = self.client.post(self.register_url, payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("organization_name", response.data)

    def test_register_blocks_admin_role_injection(self):
        payload = {
            "email": "hacker@example.com",
            "full_name": "Bad Actor",
            "password": "StrongPassword!99",
            "confirm_password": "StrongPassword!99",
            "account_type": "individual",
            "role": "admin",
        }
        response = self.client.post(self.register_url, payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(email="hacker@example.com").exists())

    def test_register_rejects_duplicate_email_and_weak_password(self):
        User.objects.create_user(email="dup@example.com", full_name="Dup", password="StrongPassword!99")
        dup_res = self.client.post(
            self.register_url,
            {
                "email": "dup@example.com",
                "full_name": "Dup 2",
                "password": "StrongPassword!99",
                "confirm_password": "StrongPassword!99",
                "account_type": "individual",
            },
            format="json",
        )
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)

        weak_res = self.client.post(
            self.register_url,
            {
                "email": "weak@example.com",
                "full_name": "Weak",
                "password": "123",
                "confirm_password": "123",
                "account_type": "individual",
            },
            format="json",
        )
        self.assertEqual(weak_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_login_refresh_and_logout_blacklist(self):
        user = User.objects.create_user(
            email="login@example.com", full_name="Login User", password="StrongPassword!99"
        )
        UserProfile.objects.create(user=user)

        login_res = self.client.post(
            self.login_url,
            {"email": "login@example.com", "password": "StrongPassword!99"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        access = login_res.data["tokens"]["access"]
        refresh = login_res.data["tokens"]["refresh"]

        # Refresh works
        refresh_res = self.client.post(self.refresh_url, {"refresh": refresh}, format="json")
        self.assertEqual(refresh_res.status_code, status.HTTP_200_OK)
        rotated_refresh = refresh_res.data["refresh"]

        # Logout blacklists rotated refresh token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        logout_res = self.client.post(self.logout_url, {"refresh": rotated_refresh}, format="json")
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)

        # Reusing blacklisted refresh token fails
        reuse_res = self.client.post(self.refresh_url, {"refresh": rotated_refresh}, format="json")
        self.assertEqual(reuse_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_suspended_user_cannot_login_or_access_profile(self):
        user = User.objects.create_user(
            email="suspended@example.com",
            full_name="Suspended User",
            password="StrongPassword!99",
            is_suspended=True,
        )
        UserProfile.objects.create(user=user)

        login_res = self.client.post(
            self.login_url,
            {"email": "suspended@example.com", "password": "StrongPassword!99"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Force auth check on profile endpoint
        self.client.force_authenticate(user=user)
        prof_res = self.client.get(self.profile_url)
        self.assertEqual(prof_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_profile_update_avatar_and_validation(self):
        user = User.objects.create_user(
            email="prof@example.com", full_name="Prof User", password="StrongPassword!99"
        )
        UserProfile.objects.create(user=user)
        self.client.force_authenticate(user=user)

        # Valid PATCH with image
        res = self.client.patch(
            self.profile_url,
            {
                "full_name": "Prof Updated",
                "city": "Pune",
                "state": "Maharashtra",
                "avatar": _make_test_image(),
                "role": "admin",  # Should be ignored!
            },
            format="multipart",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["full_name"], "Prof Updated")
        self.assertEqual(res.data["profile"]["city"], "Pune")
        self.assertEqual(res.data["role"], "requester")

        # Invalid fake image file rejected
        bad_file = SimpleUploadedFile("script.txt", b"not an image", content_type="text/plain")
        bad_res = self.client.patch(self.profile_url, {"avatar": bad_file}, format="multipart")
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_change_password_and_admin_rbac(self):
        user = User.objects.create_user(
            email="user@example.com", full_name="Regular User", password="OldPassword!99"
        )
        UserProfile.objects.create(user=user)
        self.client.force_authenticate(user=user)

        # Non-admin denied admin user list
        self.assertEqual(self.client.get(self.admin_users_url).status_code, status.HTTP_403_FORBIDDEN)

        # Wrong old password rejected
        wrong_res = self.client.post(
            self.change_password_url,
            {
                "old_password": "WrongPassword!1",
                "new_password": "NewPassword!99",
                "confirm_new_password": "NewPassword!99",
            },
            format="json",
        )
        self.assertEqual(wrong_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid password change succeeds
        ok_res = self.client.post(
            self.change_password_url,
            {
                "old_password": "OldPassword!99",
                "new_password": "NewPassword!99",
                "confirm_new_password": "NewPassword!99",
            },
            format="json",
        )
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertTrue(user.check_password("NewPassword!99"))

        # Admin allowed admin user list
        admin = User.objects.create_superuser(
            email="admin@reuseloop.local", full_name="Platform Admin", password="AdminPassword!99"
        )
        self.client.force_authenticate(user=admin)
        admin_res = self.client.get(self.admin_users_url)
        self.assertEqual(admin_res.status_code, status.HTTP_200_OK)
