"""Serializers for exchanges, status history, and inventory reservations."""

from rest_framework import serializers

from exchanges.models import Exchange, ExchangeStatusHistory, InventoryReservation
from exchanges.services import get_allowed_transitions
from resources.models import Resource


class ExchangeStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(
        source="changed_by.full_name", read_only=True, default="System"
    )

    class Meta:
        model = ExchangeStatusHistory
        fields = ("id", "from_status", "to_status", "changed_by", "changed_by_name", "note", "created_at")


class InventoryReservationSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = InventoryReservation
        fields = ("id", "quantity_reserved", "status", "status_display", "reserved_at", "updated_at")


class ExchangeCreateSerializer(serializers.Serializer):
    """Validate incoming exchange request payload (amount is computed strictly on the backend)."""

    resource = serializers.PrimaryKeyRelatedField(queryset=Resource.objects.all())
    quantity = serializers.IntegerField(min_value=1)
    exchange_type = serializers.ChoiceField(choices=Exchange.ExchangeType.choices)
    purpose = serializers.CharField(max_length=2000)
    expected_pickup_date = serializers.DateField(required=False, allow_null=True)
    expected_return_date = serializers.DateField(required=False, allow_null=True)
    requester_notes = serializers.CharField(required=False, allow_blank=True, max_length=1000)


class ExchangeStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Exchange.Status.choices)
    note = serializers.CharField(required=False, allow_blank=True, max_length=500)


class ExchangeCancelSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, max_length=255)


class ExchangeSerializer(serializers.ModelSerializer):
    """Read serializer exposing full exchange details, history, and role-scoped allowed actions."""

    resource_title = serializers.CharField(source="resource.title", read_only=True)
    resource_unit = serializers.CharField(source="resource.unit", read_only=True)
    resource_city = serializers.CharField(source="resource.city", read_only=True)
    resource_state = serializers.CharField(source="resource.state", read_only=True)
    provider_name = serializers.CharField(source="provider.full_name", read_only=True)
    requester_name = serializers.CharField(source="requester.full_name", read_only=True)
    exchange_type_display = serializers.CharField(source="get_exchange_type_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    is_returnable = serializers.BooleanField(read_only=True)
    status_history = ExchangeStatusHistorySerializer(many=True, read_only=True)
    reservation = InventoryReservationSerializer(read_only=True)
    allowed_transitions = serializers.SerializerMethodField()
    viewer_role = serializers.SerializerMethodField()

    class Meta:
        model = Exchange
        fields = (
            "id",
            "resource",
            "resource_title",
            "resource_unit",
            "resource_city",
            "resource_state",
            "provider",
            "provider_name",
            "requester",
            "requester_name",
            "quantity",
            "exchange_type",
            "exchange_type_display",
            "purpose",
            "expected_pickup_date",
            "expected_return_date",
            "actual_handover_at",
            "actual_received_at",
            "actual_return_at",
            "calculated_amount",
            "status",
            "status_display",
            "is_returnable",
            "provider_notes",
            "requester_notes",
            "cancellation_reason",
            "reservation",
            "status_history",
            "allowed_transitions",
            "viewer_role",
            "created_at",
            "updated_at",
        )

    def get_allowed_transitions(self, obj) -> list[str]:
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return []
        return get_allowed_transitions(obj, user)

    def get_viewer_role(self, obj) -> str:
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return "none"
        if obj.provider_id == user.id:
            return "provider"
        if obj.requester_id == user.id:
            return "requester"
        if user.is_platform_admin:
            return "admin"
        return "none"
