"""Resource and ResourceImage models for ReUseLoop."""

from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils.text import slugify

from accounts.validators import validate_image_file

MAX_IMAGES_PER_RESOURCE = 6


class Resource(models.Model):
    """Represents an unused or surplus resource available for reuse."""

    class Condition(models.TextChoices):
        NEW = "new", "New"
        LIKE_NEW = "like_new", "Like New"
        GOOD = "good", "Good"
        FAIR = "fair", "Fair"
        USED = "used", "Used"

    class SharingType(models.TextChoices):
        FREE_DONATION = "free_donation", "Free Donation"
        BORROW = "borrow", "Free Borrowing"
        RENTAL = "rental", "Paid Rental"
        EXCHANGE = "exchange", "Direct Exchange"
        TRANSFER = "transfer", "Negotiable Transfer"

    class PriceUnit(models.TextChoices):
        TOTAL = "total", "Total"
        PER_DAY = "per_day", "Per Day"
        PER_WEEK = "per_week", "Per Week"
        PER_MONTH = "per_month", "Per Month"
        PER_UNIT = "per_unit", "Per Unit"

    class AvailabilityStatus(models.TextChoices):
        AVAILABLE = "available", "Available"
        RESERVED = "reserved", "Reserved"
        UNAVAILABLE = "unavailable", "Unavailable"
        EXCHANGED = "exchanged", "Exchanged"
        RETIRED = "retired", "Retired"

    class ListingStatus(models.TextChoices):
        PENDING_REVIEW = "pending_review", "Pending Review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        ARCHIVED = "archived", "Archived"

    provider = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="provided_resources",
    )
    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="resources",
    )
    category = models.ForeignKey(
        "categories.ResourceCategory",
        on_delete=models.PROTECT,
        related_name="resources",
    )

    title = models.CharField(max_length=200, db_index=True)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    description = models.TextField(max_length=4000)
    brand = models.CharField(max_length=120, blank=True)

    quantity_total = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    quantity_available = models.PositiveIntegerField(default=1)
    quantity_reserved = models.PositiveIntegerField(default=0)
    unit = models.CharField(max_length=40, default="pieces")

    condition = models.CharField(
        max_length=20,
        choices=Condition.choices,
        default=Condition.GOOD,
        db_index=True,
    )
    sharing_type = models.CharField(
        max_length=20,
        choices=SharingType.choices,
        default=SharingType.FREE_DONATION,
        db_index=True,
    )
    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    price_unit = models.CharField(
        max_length=20,
        choices=PriceUnit.choices,
        default=PriceUnit.TOTAL,
    )

    # Location — exact street address stays private unless show_exact_address is True.
    location = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=100, db_index=True)
    district = models.CharField(max_length=100, blank=True, db_index=True)
    state = models.CharField(max_length=100, db_index=True)
    postal_code = models.CharField(max_length=20, blank=True, db_index=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    show_exact_address = models.BooleanField(default=False)

    availability_status = models.CharField(
        max_length=20,
        choices=AvailabilityStatus.choices,
        default=AvailabilityStatus.AVAILABLE,
        db_index=True,
    )
    listing_status = models.CharField(
        max_length=20,
        choices=ListingStatus.choices,
        default=ListingStatus.APPROVED,
        db_index=True,
    )
    moderation_note = models.CharField(max_length=255, blank=True)
    is_featured = models.BooleanField(default=False, db_index=True)
    views_count = models.PositiveIntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "resources"
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["listing_status", "availability_status", "category"],
                name="idx_res_status_cat",
            ),
            models.Index(fields=["city", "state"], name="idx_res_city_state"),
            models.Index(fields=["sharing_type", "condition"], name="idx_res_share_cond"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(price__gte=0),
                name="chk_resource_price_non_negative",
            ),
            models.CheckConstraint(
                condition=models.Q(quantity_total__gte=1),
                name="chk_resource_qty_total_pos",
            ),
        ]

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(self.title) or "resource"
            slug = base_slug[:200]
            counter = 1
            while Resource.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                counter += 1
                slug = f"{base_slug[:190]}-{counter}"
            self.slug = slug
        super().save(*args, **kwargs)

    @property
    def is_free(self) -> bool:
        return self.sharing_type in (self.SharingType.FREE_DONATION, self.SharingType.BORROW) or self.price == 0

    def __str__(self) -> str:
        return f"{self.title} ({self.city}, {self.state})"


class ResourceImage(models.Model):
    """Photograph attached to a Resource listing (max 6 per resource)."""

    resource = models.ForeignKey(
        Resource,
        on_delete=models.CASCADE,
        related_name="images",
    )
    image = models.ImageField(
        upload_to="resources/%Y/%m/",
        validators=[validate_image_file],
    )
    caption = models.CharField(max_length=150, blank=True)
    is_primary = models.BooleanField(default=False)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "resource_images"
        ordering = ["-is_primary", "uploaded_at"]

    def __str__(self) -> str:
        return f"Image #{self.id} for {self.resource.title}"
