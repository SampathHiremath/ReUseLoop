"""Phase 1 tests for core configuration and health check endpoint."""

from unittest.mock import MagicMock, patch

from django.db.utils import OperationalError
from django.test import SimpleTestCase
from django.urls import reverse
from rest_framework.test import APIClient


class HealthCheckTests(SimpleTestCase):
    """Verify /api/health/ response contract without requiring live DB credentials."""

    def setUp(self):
        self.client = APIClient()
        self.url = reverse("api-health")

    @patch("config.views.connection")
    def test_health_check_connected(self, mock_connection):
        cursor_instance = MagicMock()
        cursor_instance.fetchone.return_value = (1,)
        mock_connection.cursor.return_value.__enter__.return_value = cursor_instance

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "ok")
        self.assertEqual(response.data["database"]["engine"], "mysql")
        self.assertEqual(response.data["database"]["status"], "connected")

    @patch("config.views.connection")
    def test_health_check_disconnected(self, mock_connection):
        mock_connection.cursor.return_value.__enter__.side_effect = OperationalError(
            "Access denied for user"
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.data["status"], "degraded")
        self.assertEqual(response.data["database"]["engine"], "mysql")
        self.assertEqual(response.data["database"]["status"], "disconnected")
