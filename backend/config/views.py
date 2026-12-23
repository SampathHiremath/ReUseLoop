"""Core API health check views for ReUseLoop."""

import django
from django.db import connection
from django.db.utils import OperationalError
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView


class HealthCheckView(APIView):
    """Verify API availability and live MySQL database connectivity."""

    permission_classes = [permissions.AllowAny]

    @extend_schema(summary="Health Check", responses={200: dict, 503: dict})
    def get(self, request):
        db_status = "connected"
        db_engine = "mysql"
        db_detail = None

        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
        except OperationalError as exc:
            db_status = "disconnected"
            # Avoid leaking passwords or internal paths; surface concise error class/code.
            db_detail = str(exc).split("\n")[0][:160]

        payload = {
            "service": "ReUseLoop API",
            "status": "ok" if db_status == "connected" else "degraded",
            "version": "1.0.0",
            "django_version": django.get_version(),
            "database": {
                "engine": db_engine,
                "status": db_status,
                "detail": db_detail,
            },
        }
        http_status = status.HTTP_200_OK if db_status == "connected" else status.HTTP_503_SERVICE_UNAVAILABLE
        return Response(payload, status=http_status)
