"""Views for creating, inspecting, transitioning, and cancelling exchanges."""

from django.db.models import Q
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.permissions import IsNotSuspended
from exchanges.models import Exchange
from exchanges.serializers import (
    ExchangeCancelSerializer,
    ExchangeCreateSerializer,
    ExchangeSerializer,
    ExchangeStatusUpdateSerializer,
)
from exchanges.services import create_exchange_request, transition_exchange_status


class ExchangeViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    """Scoped exchange lifecycle endpoints (participants and admins only)."""

    serializer_class = ExchangeSerializer
    permission_classes = [permissions.IsAuthenticated, IsNotSuspended]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ["status", "exchange_type", "resource"]
    ordering_fields = ["created_at", "updated_at", "expected_pickup_date"]
    ordering = ["-created_at"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Exchange.objects.none()

        user = self.request.user
        qs = (
            Exchange.objects.select_related("resource", "provider", "requester", "reservation")
            .prefetch_related("status_history__changed_by")
        )
        if not user.is_platform_admin:
            qs = qs.filter(Q(provider=user) | Q(requester=user))

        role_filter = self.request.query_params.get("role")
        if role_filter == "incoming":
            qs = qs.filter(provider=user)
        elif role_filter == "outgoing":
            qs = qs.filter(requester=user)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = ExchangeCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        exchange = create_exchange_request(
            requester=request.user,
            resource_id=serializer.validated_data["resource"].id,
            quantity=serializer.validated_data["quantity"],
            exchange_type=serializer.validated_data["exchange_type"],
            purpose=serializer.validated_data["purpose"],
            expected_pickup_date=serializer.validated_data.get("expected_pickup_date"),
            expected_return_date=serializer.validated_data.get("expected_return_date"),
            requester_notes=serializer.validated_data.get("requester_notes", ""),
        )
        return Response(
            ExchangeSerializer(exchange, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["patch"], url_path="status")
    def update_status(self, request, pk=None):
        """Advance an exchange along its permitted workflow with atomic inventory locking."""
        exchange = self.get_object()
        serializer = ExchangeStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = transition_exchange_status(
            exchange_id=exchange.id,
            new_status=serializer.validated_data["status"],
            actor=request.user,
            note=serializer.validated_data.get("note", ""),
        )
        return Response(ExchangeSerializer(updated, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        """Cancel an eligible exchange and release any active inventory reservation."""
        exchange = self.get_object()
        serializer = ExchangeCancelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = transition_exchange_status(
            exchange_id=exchange.id,
            new_status=Exchange.Status.CANCELLED,
            actor=request.user,
            note=serializer.validated_data.get("reason", "Cancelled by participant."),
        )
        return Response(ExchangeSerializer(updated, context={"request": request}).data)
