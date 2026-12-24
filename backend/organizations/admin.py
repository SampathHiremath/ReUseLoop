"""Django Admin configuration for Organizations."""

from django.contrib import admin

from organizations.models import Organization, OrganizationMembership


class OrganizationMembershipInline(admin.TabularInline):
    model = OrganizationMembership
    extra = 0
    fields = ("user", "role", "is_active", "joined_at")
    readonly_fields = ("joined_at",)


@admin.register(Organization)
class OrganizationAdmin(admin.ModelAdmin):
    inlines = (OrganizationMembershipInline,)
    list_display = (
        "name",
        "organization_type",
        "owner",
        "city",
        "state",
        "is_verified",
        "is_active",
        "created_at",
    )
    list_filter = ("organization_type", "is_verified", "is_active", "state")
    search_fields = ("name", "owner__email", "city", "registration_number")
    readonly_fields = ("slug", "created_at", "updated_at")


@admin.register(OrganizationMembership)
class OrganizationMembershipAdmin(admin.ModelAdmin):
    list_display = ("organization", "user", "role", "is_active", "joined_at")
    list_filter = ("role", "is_active")
    search_fields = ("organization__name", "user__email", "user__full_name")
    readonly_fields = ("joined_at",)
