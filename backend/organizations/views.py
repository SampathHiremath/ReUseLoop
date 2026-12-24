"""Views for managing organizations and organization memberships."""

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from accounts.permissions import IsNotSuspended
from organizations.models import Organization, OrganizationMembership
from organizations.permissions import IsOrganizationMemberOrAdmin, is_org_admin, is_org_member
from organizations.serializers import (
    AddOrganizationMemberSerializer,
    OrganizationDetailSerializer,
    OrganizationMembershipSerializer,
    PublicOrganizationSerializer,
)

User = get_user_model()


class PublicOrganizationListView(generics.ListAPIView):
    """Public directory of active organizations (no private fields exposed)."""

    permission_classes = [permissions.AllowAny]
    serializer_class = PublicOrganizationSerializer
    filterset_fields = ["organization_type", "city", "district", "state", "is_verified"]
    search_fields = ["name", "description", "city", "state"]
    ordering_fields = ["name", "created_at"]

    def get_queryset(self):
        return Organization.objects.filter(is_active=True).order_by("-is_verified", "name")


class OrganizationViewSet(viewsets.ModelViewSet):
    """Authenticated CRUD for organizations owned by or shared with the current user."""

    serializer_class = OrganizationDetailSerializer
    permission_classes = [permissions.IsAuthenticated, IsNotSuspended, IsOrganizationMemberOrAdmin]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    search_fields = ["name", "city", "state", "organization_type"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Organization.objects.none()
        user = self.request.user
        base_qs = Organization.objects.select_related("owner").prefetch_related("memberships")
        if user.is_platform_admin:
            return base_qs
        return base_qs.filter(
            Q(owner=user) | Q(memberships__user=user, memberships__is_active=True)
        ).distinct()

    def perform_create(self, serializer):
        with transaction.atomic():
            org = serializer.save(owner=self.request.user)
            OrganizationMembership.objects.create(
                organization=org,
                user=self.request.user,
                role=OrganizationMembership.MemberRole.OWNER,
                is_active=True,
            )

    def destroy(self, request, *args, **kwargs):
        org = self.get_object()
        if not (request.user.is_platform_admin or org.owner_id == request.user.id):
            return Response(
                {"detail": "Only the organization owner or a platform admin can deactivate it."},
                status=status.HTTP_403_FORBIDDEN,
            )
        org.is_active = False
        org.save(update_fields=["is_active", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["get", "post"], url_path="members")
    def members(self, request, pk=None):
        org = self.get_object()
        if request.method == "GET":
            if not is_org_member(request.user, org):
                return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
            memberships = org.memberships.select_related("user").filter(is_active=True)
            return Response(OrganizationMembershipSerializer(memberships, many=True).data)

        # POST — only org owners/admins or platform admins can add members.
        if not is_org_admin(request.user, org):
            return Response(
                {"detail": "Only organization owners or admins can add members."},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = AddOrganizationMemberSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target_user = User.objects.get(email=serializer.validated_data["email"])
        role = serializer.validated_data["role"]

        membership, created = OrganizationMembership.objects.get_or_create(
            organization=org,
            user=target_user,
            defaults={"role": role, "is_active": True},
        )
        if not created:
            if membership.is_active:
                return Response(
                    {"detail": "User is already an active member of this organization."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            membership.is_active = True
            membership.role = role
            membership.save(update_fields=["is_active", "role"])

        return Response(
            OrganizationMembershipSerializer(membership).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["delete"], url_path=r"members/(?P<member_id>\d+)")
    def remove_member(self, request, pk=None, member_id=None):
        org = self.get_object()
        if not is_org_admin(request.user, org):
            return Response(
                {"detail": "Only organization owners or admins can remove members."},
                status=status.HTTP_403_FORBIDDEN,
            )
        membership = get_object_or_404(OrganizationMembership, pk=member_id, organization=org)
        if membership.role == OrganizationMembership.MemberRole.OWNER:
            active_owners = org.memberships.filter(
                role=OrganizationMembership.MemberRole.OWNER, is_active=True
            ).count()
            if active_owners <= 1:
                return Response(
                    {"detail": "Cannot remove the last owner of an organization."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        membership.is_active = False
        membership.save(update_fields=["is_active"])
        return Response(status=status.HTTP_204_NO_CONTENT)
