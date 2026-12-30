"""Django Admin registration for Exchanges, Status History, and Reservations."""

from django.contrib import admin

from exchanges.models import Exchange, ExchangeStatusHistory, InventoryReservation


class ExchangeStatusHistoryInline(admin.TabularInline):
    model = ExchangeStatusHistory
    extra = 0
    readonly_fields = ("from_status", "to_status", "changed_by", "note", "created_at")


@admin.register(Exchange)
class ExchangeAdmin(admin.ModelAdmin):
    inlines = (ExchangeStatusHistoryInline,)
    list_display = (
        "id",
        "resource",
        "provider",
        "requester",
        "quantity",
        "exchange_type",
        "calculated_amount",
        "status",
        "created_at",
    )
    list_filter = ("status", "exchange_type")
    search_fields = ("resource__title", "provider__email", "requester__email")
    readonly_fields = ("calculated_amount", "created_at", "updated_at")


@admin.register(InventoryReservation)
class InventoryReservationAdmin(admin.ModelAdmin):
    list_display = ("id", "exchange", "resource", "quantity_reserved", "status", "reserved_at")
    list_filter = ("status",)
