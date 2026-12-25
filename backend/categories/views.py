"""Views for listing and administering resource categories."""

from django.db.models import Count, Q
from rest_framework import permissions, viewsets

from accounts.permissions import IsPlatformAdmin
from categories.models import ResourceCategory
from categories.serializers import ResourceCategorySerializer


class ResourceCategoryViewSet(viewsets.ModelViewSet):
    """Public read access to active categories; admin-only create/update/delete."""

    serializer_class = ResourceCategorySerializer
    pagination_class = None  # Only ~12 categories; return full list directly.
    search_fields = ["name", "description"]
    ordering_fields = ["display_order", "name"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated(), IsPlatformAdmin()]

    def get_queryset(self):
        user = self.request.user
        qs = ResourceCategory.objects.all()
        if not (user.is_authenticated and user.is_platform_admin):
            qs = qs.filter(is_active=True)
        return qs.annotate(
            resource_count=Count(
                "resources",
                filter=Q(
                    resources__listing_status="approved",
                    resources__availability_status="available",
                ),
            )
        ).order_by("display_order", "name")
