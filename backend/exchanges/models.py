"""Exchange, ExchangeStatusHistory, and InventoryReservation models."""

from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models


class Exchange(models.Model):
    """Tracks the full lifecycle of a resource request, reservation, handover, and return."""

    class ExchangeType(models.TextChoices):
        FREE_DONATION = "free_donation", "Free Donation"
        BORROW = "borrow", "Free Borrowing"
        RENTAL = "rental", "Paid Rental"
        EXCHANGE = "exchange", "Direct Exchange"
        TRANSFER = "transfer", "Negotiable Transfer"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"
        RESERVED = "reserved", "Reserved"
        READY_FOR_PICKUP = "ready_for_pickup", "Ready for Pickup"
        IN_TRANSIT = "in_transit", "In Transit"
        RECEIVED = "received", "Received"
        ONGOING = "ongoing", "Ongoing"
        RETURN_PENDING = "return_pending", "Return Pending"
        RETURNED = "returned", "Returned"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    resource = models.ForeignKey(
        "resources.Resource",
        on_delete=models.PROTECT,
        related_name="exchanges",
    )
    provider = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="provided_exchanges",
    )
    requester = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="requested_exchanges",
    )

    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    exchange_type = models.CharField(
        max_length=20,
        choices=ExchangeType.choices,
        db_index=True,
    )
    purpose = models.TextField(max_length=2000)

    expected_pickup_date = models.DateField(null=True, blank=True)
    expected_return_date = models.DateField(null=True, blank=True)

    actual_handover_at = models.DateTimeField(null=True, blank=True)
    actual_received_at = models.DateTimeField(null=True, blank=True)
    actual_return_at = models.DateTimeField(null=True, blank=True)

    # Always calculated on the backend — never trusted from client payload.
    calculated_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    status = models.CharField(
        max_length=25,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    provider_notes = models.TextField(blank=True, max_length=1000)
    requester_notes = models.TextField(blank=True, max_length=1000)
    cancellation_reason = models.CharField(max_length=255, blank=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "exchanges"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["provider", "status"], name="idx_exch_provider_status"),
            models.Index(fields=["requester", "status"], name="idx_exch_requester_status"),
            models.Index(fields=["resource", "status"], name="idx_exch_resource_status"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(quantity__gte=1),
                name="chk_exch_qty_pos",
            ),
            models.CheckConstraint(
                condition=models.Q(calculated_amount__gte=0),
                name="chk_exch_amount_non_neg",
            ),
        ]

    @property
    def is_returnable(self) -> bool:
        return self.exchange_type in (self.ExchangeType.BORROW, self.ExchangeType.RENTAL)

    def __str__(self) -> str:
        return f"Exchange #{self.id}: {self.quantity}x {self.resource.title} ({self.status})"


class ExchangeStatusHistory(models.Model):
    """Immutable audit log of every status transition for an Exchange."""

    exchange = models.ForeignKey(
        Exchange,
        on_delete=models.CASCADE,
        related_name="status_history",
    )
    from_status = models.CharField(max_length=25, blank=True)
    to_status = models.CharField(max_length=25)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="exchange_status_changes",
    )
    note = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "exchange_status_history"
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return f"Exchange #{self.exchange_id}: {self.from_status or 'NEW'} -> {self.to_status}"


class InventoryReservation(models.Model):
    """Tracks stock locked for an accepted Exchange to prevent overselling/over-booking."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        RELEASED = "released", "Released"
        CONSUMED = "consumed", "Consumed"
        RETURNED = "returned", "Returned"

    exchange = models.OneToOneField(
        Exchange,
        on_delete=models.CASCADE,
        related_name="reservation",
    )
    resource = models.ForeignKey(
        "resources.Resource",
        on_delete=models.CASCADE,
        related_name="reservations",
    )
    quantity_reserved = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )
    reserved_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "inventory_reservations"
        ordering = ["-reserved_at"]

    def __str__(self) -> str:
        return f"Reservation #{self.id}: {self.quantity_reserved} of Resource #{self.resource_id} ({self.status})"
