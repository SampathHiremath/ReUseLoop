"""Serializers for the Resource Request Board and provider responses."""

from rest_framework import serializers

from organizations.models import Organization
from organizations.permissions import is_org_member
from resource_requests.models import RequestResponse, ResourceRequest
from resources.models import Resource
from resources.permissions import can_manage_resource


class RequestResponseSerializer(serializers.ModelSerializer):
    """Serialize provider offers responding to a Request Board post."""

    resource_title = serializers.CharField(source="resource.title", read_only=True)
    resource_city = serializers.CharField(source="resource.city", read_only=True)
    resource_sharing_type_display = serializers.CharField(
        source="resource.get_sharing_type_display", read_only=True
    )
    resource_price = serializers.DecimalField(
        source="resource.price", max_digits=10, decimal_places=2, read_only=True
    )
    provider_name = serializers.CharField(source="provider.full_name", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = RequestResponse
        fields = (
            "id",
            "resource_request",
            "resource",
            "resource_title",
            "resource_city",
            "resource_sharing_type_display",
            "resource_price",
            "provider",
            "provider_name",
            "offered_quantity",
            "message",
            "status",
            "status_display",
            "created_at",
        )
        read_only_fields = ("id", "resource_request", "provider", "status", "created_at")


class CreateRequestResponseSerializer(serializers.Serializer):
    """Validate a provider responding to a ResourceRequest with their own available Resource."""

    resource = serializers.PrimaryKeyRelatedField(
        queryset=Resource.objects.filter(
            listing_status=Resource.ListingStatus.APPROVED,
            availability_status=Resource.AvailabilityStatus.AVAILABLE,
        )
    )
    offered_quantity = serializers.IntegerField(min_value=1)
    message = serializers.CharField(required=False, allow_blank=True, max_length=1000)

    def validate(self, attrs):
        user = self.context["request"].user
        req_obj = self.context["resource_request"]
        resource = attrs["resource"]

        if req_obj.requester_id == user.id:
            raise serializers.ValidationError("You cannot respond to your own resource request.")
        if req_obj.status not in (ResourceRequest.Status.OPEN, ResourceRequest.Status.MATCHED):
            raise serializers.ValidationError("This resource request is no longer accepting offers.")
        if not can_manage_resource(user, resource):
            raise serializers.ValidationError(
                {"resource": "You can only offer resources that you own or administer."}
            )
        if attrs["offered_quantity"] > resource.quantity_available:
            raise serializers.ValidationError(
                {
                    "offered_quantity": (
                        f"Offered quantity exceeds available stock ({resource.quantity_available})."
                    )
                }
            )
        if RequestResponse.objects.filter(resource_request=req_obj, resource=resource).exists():
            raise serializers.ValidationError(
                "This resource has already been offered for this request."
            )
        return attrs


class ResourceRequestSerializer(serializers.ModelSerializer):
    """Privacy-safe serializer for reading and publishing ResourceRequest posts."""

    category_name = serializers.CharField(source="category.name", read_only=True)
    requester_name = serializers.CharField(source="requester.full_name", read_only=True)
    organization = serializers.PrimaryKeyRelatedField(
        queryset=Organization.objects.filter(is_active=True),
        required=False,
        allow_null=True,
    )
    organization_name = serializers.CharField(
        source="organization.name", read_only=True, default=None
    )
    preferred_condition_display = serializers.CharField(
        source="get_preferred_condition_display", read_only=True
    )
    preferred_sharing_type_display = serializers.CharField(
        source="get_preferred_sharing_type_display", read_only=True
    )
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    response_count = serializers.IntegerField(read_only=True, default=0)
    is_owner = serializers.SerializerMethodField()

    class Meta:
        model = ResourceRequest
        fields = (
            "id",
            "title",
            "description",
            "category",
            "category_name",
            "quantity_required",
            "unit",
            "preferred_condition",
            "preferred_condition_display",
            "preferred_sharing_type",
            "preferred_sharing_type_display",
            "max_budget",
            "city",
            "district",
            "state",
            "postal_code",
            "latitude",
            "longitude",
            "required_by_date",
            "status",
            "status_display",
            "requester",
            "requester_name",
            "organization",
            "organization_name",
            "response_count",
            "is_owner",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "requester", "response_count", "is_owner", "created_at", "updated_at")

    def get_is_owner(self, obj) -> bool:
        request = self.context.get("request")
        user = getattr(request, "user", None)
        return bool(user and user.is_authenticated and user.id == obj.requester_id)

    def validate_organization(self, org):
        if org is None:
            return None
        user = self.context["request"].user
        if not is_org_member(user, org):
            raise serializers.ValidationError("You must be an active member of this organization.")
        return org

    def validate(self, attrs):
        instance = self.instance
        lat = attrs.get("latitude", instance.latitude if instance else None)
        lng = attrs.get("longitude", instance.longitude if instance else None)
        if (lat is None) != (lng is None):
            raise serializers.ValidationError(
                {"latitude": "Provide both latitude and longitude together, or leave both empty."}
            )
        return attrs
