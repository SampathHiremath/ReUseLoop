"""Tests for resource categories catalog and seed command."""

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from categories.models import ResourceCategory

User = get_user_model()


class CategoryTests(APITestCase):
    def test_seed_categories_is_idempotent(self):
        call_command("seed_categories")
        self.assertEqual(ResourceCategory.objects.count(), 12)
        call_command("seed_categories")
        self.assertEqual(ResourceCategory.objects.count(), 12)

    def test_public_read_and_admin_write_permissions(self):
        call_command("seed_categories")
        list_url = reverse("category-list")

        # Public can read all 12 categories
        res = self.client.get(list_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 12)

        # Regular user cannot create category
        user = User.objects.create_user(
            email="regular@example.com", full_name="Regular", password="StrongPassword!99"
        )
        self.client.force_authenticate(user=user)
        self.assertEqual(
            self.client.post(list_url, {"name": "Unauthorized Cat"}).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Admin can create category
        admin = User.objects.create_superuser(
            email="admin@reuseloop.local", full_name="Admin", password="AdminPassword!99"
        )
        self.client.force_authenticate(user=admin)
        create_res = self.client.post(list_url, {"name": "Solar Components", "icon_name": "Sun"})
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(create_res.data["slug"], "solar-components")
