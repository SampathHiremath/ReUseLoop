"""Organization and OrganizationMembership models for ReUseLoop."""

from django.conf import settings
from django.db import models
from django.utils.text import slugify

from accounts.validators import validate_image_file, validate_phone_number


class Organization(models.Model):
    """Represents a college, NGO, startup, workshop, or company on ReUseLoop."""

    class OrganizationType(models.TextChoices):
        COLLEGE = "college", "College / Educational Institution"
        NGO = "ngo", "NGO / Non-Profit"
        STARTUP = "startup", "Startup"
        WORKSHOP = "workshop", "Workshop / Makerspace"
        COMPANY = "company", "Company / Business"
        GOVERNMENT = "government", "Government Body"
        OTHER = "other", "Other Organization"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="owned_organizations",
    )
    name = models.CharField(max_length=200, db_index=True)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    organization_type = models.CharField(
        max_length=30,
        choices=OrganizationType.choices,
        default=OrganizationType.OTHER,
        db_index=True,
    )
    description = models.TextField(blank=True, max_length=2000)

    # Private organizational identifier — never exposed in public serializers.
    registration_number = models.CharField(max_length=100, blank=True)

    website = models.URLField(blank=True)
    contact_email = models.EmailField(blank=True)
    phone_number = models.CharField(
        max_length=20,
        blank=True,
        validators=[validate_phone_number],
    )
    logo = models.ImageField(
        upload_to="org_logos/%Y/%m/",
        null=True,
        blank=True,
        validators=[validate_image_file],
    )

    address = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=100, blank=True, db_index=True)
    district = models.CharField(max_length=100, blank=True, db_index=True)
    state = models.CharField(max_length=100, blank=True, db_index=True)
    postal_code = models.CharField(max_length=20, blank=True, db_index=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    is_verified = models.BooleanField(default=False, db_index=True)
    is_active = models.BooleanField(default=True, db_index=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "organizations"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["city", "state"], name="idx_org_city_state"),
            models.Index(fields=["organization_type", "is_active"], name="idx_org_type_active"),
        ]

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(self.name) or "organization"
            slug = base_slug[:200]
            counter = 1
            while Organization.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                counter += 1
                slug = f"{base_slug[:190]}-{counter}"
            self.slug = slug
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.name} ({self.get_organization_type_display()})"


class OrganizationMembership(models.Model):
    """Links users to organizations with scoped membership roles."""

    class MemberRole(models.TextChoices):
        OWNER = "owner", "Owner"
        ADMIN = "admin", "Organization Admin"
        MEMBER = "member", "Member"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="memberships",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="organization_memberships",
    )
    role = models.CharField(
        max_length=20,
        choices=MemberRole.choices,
        default=MemberRole.MEMBER,
    )
    is_active = models.BooleanField(default=True)
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "organization_memberships"
        ordering = ["joined_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "user"],
                name="uniq_org_user_membership",
            )
        ]
        indexes = [
            models.Index(fields=["user", "is_active"], name="idx_org_member_user_active"),
        ]

    def __str__(self) -> str:
        return f"{self.user.email} -> {self.organization.name} ({self.role})"
