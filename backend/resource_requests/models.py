"""ResourceRequest and RequestResponse models for the two-way Request Board."""

from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models


class ResourceRequest(models.Model):
    """A public post describing a resource that a user or organization needs."""

    class PreferredCondition(models.TextChoices):
        ANY = "any", "Any Condition"
        NEW = "new", "New"
        LIKE_NEW = "like_new", "Like New"
        GOOD = "good", "Good"
        FAIR = "fair", "Fair"
        USED = "used", "Used"

    class PreferredSharingType(models.TextChoices):
        ANY = "any", "Any Sharing Type"
        FREE_DONATION = "free_donation", "Free Donation"
        BORROW = "borrow", "Free Borrowing"
        RENTAL = "rental", "Paid Rental"
        EXCHANGE = "exchange", "Direct Exchange"
        TRANSFER = "transfer", "Negotiable Transfer"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        MATCHED = "matched", "Matched"
        FULFILLED = "fulfilled", "Fulfilled"
        CLOSED = "closed", "Closed"
        CANCELLED = "cancelled", "Cancelled"

    requester = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="resource_requests",
    )
    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="resource_requests",
    )
    category = models.ForeignKey(
        "categories.ResourceCategory",
        on_delete=models.PROTECT,
        related_name="resource_requests",
    )

    title = models.CharField(max_length=200, db_index=True)
    description = models.TextField(max_length=3000)
    quantity_required = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    unit = models.CharField(max_length=40, default="pieces")

    preferred_condition = models.CharField(
        max_length=20,
        choices=PreferredCondition.choices,
        default=PreferredCondition.ANY,
    )
    preferred_sharing_type = models.CharField(
        max_length=20,
        choices=PreferredSharingType.choices,
        default=PreferredSharingType.ANY,
        db_index=True,
    )
    max_budget = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    city = models.CharField(max_length=100, db_index=True)
    district = models.CharField(max_length=100, blank=True, db_index=True)
    state = models.CharField(max_length=100, db_index=True)
    postal_code = models.CharField(max_length=20, blank=True, db_index=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    required_by_date = models.DateField(null=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.OPEN,
        db_index=True,
    )

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "resource_requests"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "category"], name="idx_req_status_cat"),
            models.Index(fields=["city", "state"], name="idx_req_city_state"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(quantity_required__gte=1),
                name="chk_req_qty_pos",
            ),
            models.CheckConstraint(
                condition=models.Q(max_budget__gte=0),
                name="chk_req_budget_non_neg",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.title} ({self.quantity_required} {self.unit}) - {self.city}"


class RequestResponse(models.Model):
    """Provider's offer linking one of their available Resources to an open ResourceRequest."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        DECLINED = "declined", "Declined"

    resource_request = models.ForeignKey(
        ResourceRequest,
        on_delete=models.CASCADE,
        related_name="responses",
    )
    resource = models.ForeignKey(
        "resources.Resource",
        on_delete=models.CASCADE,
        related_name="request_responses",
    )
    provider = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_request_responses",
    )
    offered_quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    message = models.TextField(blank=True, max_length=1000)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "resource_request_responses"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["resource_request", "resource"],
                name="uniq_request_resource_response",
            )
        ]

    def __str__(self) -> str:
        return f"{self.resource.title} -> {self.resource_request.title}"
