"""Role-based and object-level permission classes for ReUseLoop."""

from rest_framework import permissions


class IsNotSuspended(permissions.BasePermission):
    """Ensure authenticated users have not been suspended by an administrator."""

    message = "Your account has been suspended. Please contact platform support."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return bool(user.is_active and not user.is_suspended)


class IsPlatformAdmin(permissions.BasePermission):
    """Allow access only to non-suspended administrators."""

    message = "Administrator privileges are required for this action."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return bool(user.is_active and not user.is_suspended and user.is_platform_admin)


class IsOwnerOrAdmin(permissions.BasePermission):
    """Allow modifications only by the owning user or a platform administrator."""

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_platform_admin:
            return True
        owner_id = getattr(obj, "owner_id", None)
        if owner_id is not None:
            return owner_id == user.id
        user_id = getattr(obj, "user_id", None)
        if user_id is not None:
            return user_id == user.id
        return obj == user
