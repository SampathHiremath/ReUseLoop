"""Views for the Resource Request Board and provider responses."""

from django.db.models import Count, Q
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.permissions import IsNotSuspended
from organizations.permissions import is_org_admin
from resource_requests.models import RequestResponse, ResourceRequest
from resource_requests.serializers import (
    CreateRequestResponseSerializer,
    RequestResponseSerializer,
    ResourceRequestSerializer,
)


class IsRequestOwnerOrReadOnly(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        user = request.user
        if not user or not user.is_authenticated or user.is_suspended:
            return False
        if user.is_platform_admin or obj.requester_id == user.id:
            return True
        return bool(obj.organization_id and is_org_admin(user, obj.organization))


class ResourceRequestViewSet(viewsets.ModelViewSet):
    """CRUD + public board + provider responses for ResourceRequest posts."""

    serializer_class = ResourceRequestSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = [
        "category",
        "preferred_condition",
        "preferred_sharing_type",
        "status",
        "city",
        "state",
    ]
    search_fields = ["title", "description", "city", "district", "state", "category__name"]
    ordering_fields = ["created_at", "max_budget", "quantity_required", "required_by_date"]
    ordering = ["-created_at"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        if self.action in ("create", "mine", "respond", "responses"):
            return [permissions.IsAuthenticated(), IsNotSuspended()]
        return [permissions.IsAuthenticated(), IsNotSuspended(), IsRequestOwnerOrReadOnly()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return ResourceRequest.objects.none()

        qs = (
            ResourceRequest.objects.select_related("category", "requester", "organization")
            .annotate(response_count=Count("responses"))
        )
        if self.action == "list":
            return qs.filter(
                status__in=[ResourceRequest.Status.OPEN, ResourceRequest.Status.MATCHED]
            )
        return qs

    def perform_create(self, serializer):
        serializer.save(requester=self.request.user)

    @action(detail=False, methods=["get"], url_path="mine")
    def mine(self, request):
        """Return all requests created by the authenticated user."""
        qs = (
            ResourceRequest.objects.select_related("category", "requester", "organization")
            .annotate(response_count=Count("responses"))
            .filter(requester=request.user)
            .order_by("-created_at")
        )
        page = self.paginate_queryset(qs)
        if page is not None:
            return self.get_paginated_response(self.get_serializer(page, many=True).data)
        return Response(self.get_serializer(qs, many=True).data)

    @action(detail=True, methods=["post"], url_path="respond")
    def respond(self, request, pk=None):
        """Allow a provider to offer one of their available resources for this request."""
        req_obj = self.get_object()
        serializer = CreateRequestResponseSerializer(
            data=request.data,
            context={"request": request, "resource_request": req_obj},
        )
        serializer.is_valid(raise_exception=True)
        resp_obj = RequestResponse.objects.create(
            resource_request=req_obj,
            resource=serializer.validated_data["resource"],
            provider=request.user,
            offered_quantity=serializer.validated_data["offered_quantity"],
            message=serializer.validated_data.get("message", ""),
        )
        if req_obj.status == ResourceRequest.Status.OPEN:
            req_obj.status = ResourceRequest.Status.MATCHED
            req_obj.save(update_fields=["status", "updated_at"])

        return Response(RequestResponseSerializer(resp_obj).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"], url_path="responses")
    def responses(self, request, pk=None):
        """List responses for a request (owner sees all; providers see only their own)."""
        req_obj = self.get_object()
        qs = req_obj.responses.select_related("resource", "provider")
        user = request.user
        if not (user.is_platform_admin or req_obj.requester_id == user.id):
            qs = qs.filter(Q(provider=user))
        return Response(RequestResponseSerializer(qs, many=True).data)
