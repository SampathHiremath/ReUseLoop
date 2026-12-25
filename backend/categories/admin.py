"""Django Admin registration for ResourceCategory."""

from django.contrib import admin

from categories.models import ResourceCategory


@admin.register(ResourceCategory)
class ResourceCategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "icon_name", "display_order", "is_active")
    list_editable = ("display_order", "is_active")
    search_fields = ("name", "description")
    readonly_fields = ("slug", "created_at", "updated_at")
