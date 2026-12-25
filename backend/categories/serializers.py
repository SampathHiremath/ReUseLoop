"""Serializers for resource categories."""

from rest_framework import serializers

from categories.models import ResourceCategory


class ResourceCategorySerializer(serializers.ModelSerializer):
    """Public and admin serializer for resource categories."""

    resource_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = ResourceCategory
        fields = (
            "id",
            "name",
            "slug",
            "description",
            "icon_name",
            "display_order",
            "is_active",
            "resource_count",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "slug", "resource_count", "created_at", "updated_at")
