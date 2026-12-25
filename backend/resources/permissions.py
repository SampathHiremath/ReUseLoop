"""Object-level permissions for Resource management."""

from rest_framework import permissions

from organizations.permissions import is_org_admin, is_org_member


def can_manage_resource(user, resource) -> bool:
    """Return True if user owns the resource, administers its org, or is platform admin."""
    if not user or not user.is_authenticated or user.is_suspended:
        return False
    if user.is_platform_admin or resource.provider_id == user.id:
        return True
    if resource.organization_id and is_org_admin(user, resource.organization):
        return True
    return False


def can_view_unlisted_resource(user, resource) -> bool:
    """Return True if user may view pending/rejected/archived versions of a resource."""
    if not user or not user.is_authenticated or user.is_suspended:
        return False
    if user.is_platform_admin or resource.provider_id == user.id:
        return True
    if resource.organization_id and is_org_member(user, resource.organization):
        return True
    return False


class IsResourceOwnerOrReadOnly(permissions.BasePermission):
    """Allow safe reads to anyone; edits/deletes only to resource owner, org admin, or platform admin."""

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            if obj.listing_status == "approved":
                return True
            return can_view_unlisted_resource(request.user, obj)
        return can_manage_resource(request.user, obj)
