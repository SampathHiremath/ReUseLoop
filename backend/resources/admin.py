"""Django Admin registration for Resources and ResourceImages."""

from django.contrib import admin

from resources.models import Resource, ResourceImage


class ResourceImageInline(admin.TabularInline):
    model = ResourceImage
    extra = 0
    fields = ("image", "caption", "is_primary", "uploaded_at")
    readonly_fields = ("uploaded_at",)


@admin.register(Resource)
class ResourceAdmin(admin.ModelAdmin):
    inlines = (ResourceImageInline,)
    list_display = (
        "title",
        "category",
        "provider",
        "sharing_type",
        "price",
        "quantity_available",
        "city",
        "availability_status",
        "listing_status",
        "is_featured",
        "created_at",
    )
    list_filter = (
        "listing_status",
        "availability_status",
        "sharing_type",
        "condition",
        "category",
        "is_featured",
        "state",
    )
    search_fields = ("title", "description", "brand", "city", "provider__email")
    readonly_fields = ("slug", "views_count", "created_at", "updated_at")
    list_editable = ("listing_status", "is_featured")


@admin.register(ResourceImage)
class ResourceImageAdmin(admin.ModelAdmin):
    list_display = ("resource", "caption", "is_primary", "uploaded_at")
    list_filter = ("is_primary",)
