"""Django Admin registration for ResourceRequest and RequestResponse."""

from django.contrib import admin

from resource_requests.models import RequestResponse, ResourceRequest


class RequestResponseInline(admin.TabularInline):
    model = RequestResponse
    extra = 0
    readonly_fields = ("created_at",)


@admin.register(ResourceRequest)
class ResourceRequestAdmin(admin.ModelAdmin):
    inlines = (RequestResponseInline,)
    list_display = (
        "title",
        "category",
        "requester",
        "quantity_required",
        "unit",
        "preferred_sharing_type",
        "max_budget",
        "city",
        "status",
        "created_at",
    )
    list_filter = ("status", "preferred_sharing_type", "preferred_condition", "category", "state")
    search_fields = ("title", "description", "city", "requester__email")
    readonly_fields = ("created_at", "updated_at")


@admin.register(RequestResponse)
class RequestResponseAdmin(admin.ModelAdmin):
    list_display = ("resource_request", "resource", "provider", "offered_quantity", "status", "created_at")
    list_filter = ("status",)
