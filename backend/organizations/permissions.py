"""Object-level permission helpers for Organization endpoints."""

from rest_framework import permissions

from organizations.models import OrganizationMembership


def is_org_admin(user, organization) -> bool:
    """Return True if user is a platform admin, org owner, or active org admin."""
    if not user or not user.is_authenticated or user.is_suspended:
        return False
    if user.is_platform_admin or organization.owner_id == user.id:
        return True
    return OrganizationMembership.objects.filter(
        organization=organization,
        user=user,
        is_active=True,
        role__in=[
            OrganizationMembership.MemberRole.OWNER,
            OrganizationMembership.MemberRole.ADMIN,
        ],
    ).exists()


def is_org_member(user, organization) -> bool:
    """Return True if user is a platform admin, owner, or active member of the org."""
    if not user or not user.is_authenticated or user.is_suspended:
        return False
    if user.is_platform_admin or organization.owner_id == user.id:
        return True
    return OrganizationMembership.objects.filter(
        organization=organization,
        user=user,
        is_active=True,
    ).exists()


class IsOrganizationMemberOrAdmin(permissions.BasePermission):
    """Members can read; only org owners/admins or platform admins can modify."""

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return is_org_member(request.user, obj)
        return is_org_admin(request.user, obj)
