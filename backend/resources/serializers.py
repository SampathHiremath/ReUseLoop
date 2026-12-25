"""Serializers for resources and uploaded resource images."""

from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from accounts.validators import validate_image_file
from organizations.models import Organization
from organizations.permissions import is_org_member
from resources.geo import approximate_coordinate, haversine_km
from resources.models import MAX_IMAGES_PER_RESOURCE, Resource, ResourceImage


class ResourceImageSerializer(serializers.ModelSerializer):
    """Public/private serializer for resource photographs."""

    class Meta:
        model = ResourceImage
        fields = ("id", "image", "caption", "is_primary", "uploaded_at")
        read_only_fields = ("id", "uploaded_at")


class ResourceImageUploadSerializer(serializers.Serializer):
    """Upload one or more photographs to an existing resource."""

    images = serializers.ListField(
        child=serializers.ImageField(validators=[validate_image_file]),
        allow_empty=False,
        max_length=MAX_IMAGES_PER_RESOURCE,
    )
    caption = serializers.CharField(required=False, allow_blank=True, max_length=150)


class ResourceListSerializer(serializers.ModelSerializer):
    """Compact marketplace card serializer (privacy-safe: hides exact address & private contact)."""

    category_name = serializers.CharField(source="category.name", read_only=True)
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    provider_name = serializers.CharField(source="provider.full_name", read_only=True)
    organization_name = serializers.CharField(
        source="organization.name", read_only=True, default=None
    )
    organization_verified = serializers.BooleanField(
        source="organization.is_verified", read_only=True, default=False
    )
    condition_display = serializers.CharField(source="get_condition_display", read_only=True)
    sharing_type_display = serializers.CharField(source="get_sharing_type_display", read_only=True)
    availability_status_display = serializers.CharField(
        source="get_availability_status_display", read_only=True
    )
    listing_status_display = serializers.CharField(
        source="get_listing_status_display", read_only=True
    )
    primary_image = serializers.SerializerMethodField()
    is_free = serializers.BooleanField(read_only=True)
    latitude = serializers.SerializerMethodField()
    longitude = serializers.SerializerMethodField()
    is_location_approximate = serializers.SerializerMethodField()
    distance_km = serializers.SerializerMethodField()

    class Meta:
        model = Resource
        fields = (
            "id",
            "title",
            "slug",
            "category",
            "category_name",
            "category_slug",
            "brand",
            "quantity_total",
            "quantity_available",
            "quantity_reserved",
            "unit",
            "condition",
            "condition_display",
            "sharing_type",
            "sharing_type_display",
            "price",
            "price_unit",
            "is_free",
            "city",
            "district",
            "state",
            "postal_code",
            "latitude",
            "longitude",
            "is_location_approximate",
            "distance_km",
            "availability_status",
            "availability_status_display",
            "listing_status",
            "listing_status_display",
            "is_featured",
            "views_count",
            "provider",
            "provider_name",
            "organization",
            "organization_name",
            "organization_verified",
            "primary_image",
            "created_at",
            "updated_at",
        )

    def _can_see_exact_location(self, obj) -> bool:
        if obj.show_exact_address:
            return True
        request = self.context.get("request")
        user = getattr(request, "user", None)
        return bool(
            user
            and user.is_authenticated
            and (user.is_platform_admin or user.id == obj.provider_id)
        )

    def get_latitude(self, obj) -> str | None:
        if obj.latitude is None:
            return None
        if self._can_see_exact_location(obj):
            return str(obj.latitude)
        return approximate_coordinate(obj.latitude)

    def get_longitude(self, obj) -> str | None:
        if obj.longitude is None:
            return None
        if self._can_see_exact_location(obj):
            return str(obj.longitude)
        return approximate_coordinate(obj.longitude)

    def get_is_location_approximate(self, obj) -> bool:
        if obj.latitude is None or obj.longitude is None:
            return False
        return not obj.show_exact_address

    def get_distance_km(self, obj) -> float | None:
        precomputed = getattr(obj, "_distance_km", None)
        if precomputed is not None:
            return precomputed
        ref = self.context.get("reference_coords")
        if not ref or obj.latitude is None or obj.longitude is None:
            return None
        return haversine_km(ref[0], ref[1], float(obj.latitude), float(obj.longitude))

    def get_primary_image(self, obj) -> str | None:
        images = list(obj.images.all())
        if not images:
            return None
        primary = next((img for img in images if img.is_primary), images[0])
        request = self.context.get("request")
        if request:
            return request.build_absolute_uri(primary.image.url)
        return primary.image.url


class ResourceDetailSerializer(ResourceListSerializer):
    """Full resource detail serializer protecting exact street address when private."""

    images = ResourceImageSerializer(many=True, read_only=True)
    location = serializers.SerializerMethodField()
    provider_city = serializers.CharField(source="provider.profile.city", read_only=True, default="")
    provider_state = serializers.CharField(source="provider.profile.state", read_only=True, default="")
    provider_joined = serializers.DateTimeField(source="provider.date_joined", read_only=True)
    can_manage = serializers.SerializerMethodField()

    class Meta(ResourceListSerializer.Meta):
        fields = ResourceListSerializer.Meta.fields + (
            "description",
            "location",
            "show_exact_address",
            "moderation_note",
            "images",
            "provider_city",
            "provider_state",
            "provider_joined",
            "can_manage",
        )

    def get_location(self, obj) -> str:
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if obj.show_exact_address:
            return obj.location
        if user and user.is_authenticated and (user.is_platform_admin or user.id == obj.provider_id):
            return obj.location
        return ""

    def get_can_manage(self, obj) -> bool:
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return False
        if user.is_platform_admin or user.id == obj.provider_id:
            return True
        return bool(obj.organization_id and is_org_member(user, obj.organization))


class ResourceCreateUpdateSerializer(serializers.ModelSerializer):
    """Create or update a resource listing with multi-image upload & business rules."""

    uploaded_images = serializers.ListField(
        child=serializers.ImageField(validators=[validate_image_file]),
        write_only=True,
        required=False,
        max_length=MAX_IMAGES_PER_RESOURCE,
    )
    organization = serializers.PrimaryKeyRelatedField(
        queryset=Organization.objects.filter(is_active=True),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = Resource
        fields = (
            "id",
            "organization",
            "category",
            "title",
            "description",
            "brand",
            "quantity_total",
            "quantity_available",
            "unit",
            "condition",
            "sharing_type",
            "price",
            "price_unit",
            "location",
            "city",
            "district",
            "state",
            "postal_code",
            "latitude",
            "longitude",
            "show_exact_address",
            "availability_status",
            "uploaded_images",
        )
        read_only_fields = ("id",)
        extra_kwargs = {
            "quantity_available": {"required": False},
        }

    def validate_organization(self, org):
        if org is None:
            return None
        user = self.context["request"].user
        if not is_org_member(user, org):
            raise serializers.ValidationError("You must be an active member of this organization.")
        return org

    def validate(self, attrs):
        instance = self.instance
        sharing_type = attrs.get("sharing_type", instance.sharing_type if instance else Resource.SharingType.FREE_DONATION)
        price = attrs.get("price", instance.price if instance else Decimal("0.00"))

        if sharing_type in (Resource.SharingType.FREE_DONATION, Resource.SharingType.BORROW):
            if price and price > 0:
                raise serializers.ValidationError(
                    {"price": "Price must be 0.00 for Free Donation and Free Borrowing listings."}
                )
            attrs["price"] = Decimal("0.00")
        elif sharing_type == Resource.SharingType.RENTAL:
            if not price or price <= 0:
                raise serializers.ValidationError(
                    {"price": "A positive rental price is required for Paid Rental listings."}
                )

        qty_total = attrs.get("quantity_total", instance.quantity_total if instance else 1)
        qty_reserved = instance.quantity_reserved if instance else 0
        if qty_total < qty_reserved:
            raise serializers.ValidationError(
                {"quantity_total": f"Total quantity cannot be less than reserved quantity ({qty_reserved})."}
            )

        if "quantity_available" in attrs:
            qty_available = attrs["quantity_available"]
            if qty_available > qty_total - qty_reserved:
                raise serializers.ValidationError(
                    {
                        "quantity_available": (
                            f"Available quantity cannot exceed {qty_total - qty_reserved} "
                            f"(total {qty_total} minus reserved {qty_reserved})."
                        )
                    }
                )
        elif instance is None:
            attrs["quantity_available"] = qty_total

        lat = attrs.get("latitude", instance.latitude if instance else None)
        lng = attrs.get("longitude", instance.longitude if instance else None)
        if (lat is None) != (lng is None):
            raise serializers.ValidationError(
                {"latitude": "Provide both latitude and longitude together, or leave both empty."}
            )
        if lat is not None and not (-90 <= float(lat) <= 90):
            raise serializers.ValidationError({"latitude": "Latitude must be between -90 and 90."})
        if lng is not None and not (-180 <= float(lng) <= 180):
            raise serializers.ValidationError({"longitude": "Longitude must be between -180 and 180."})

        return attrs

    def create(self, validated_data):
        uploaded_images = validated_data.pop("uploaded_images", [])
        user = self.context["request"].user
        with transaction.atomic():
            resource = Resource.objects.create(provider=user, **validated_data)
            for idx, img in enumerate(uploaded_images):
                ResourceImage.objects.create(
                    resource=resource,
                    image=img,
                    is_primary=(idx == 0),
                )
        return resource

    def update(self, instance, validated_data):
        uploaded_images = validated_data.pop("uploaded_images", [])
        with transaction.atomic():
            for attr, val in validated_data.items():
                setattr(instance, attr, val)
            instance.save()

            if uploaded_images:
                existing_count = instance.images.count()
                if existing_count + len(uploaded_images) > MAX_IMAGES_PER_RESOURCE:
                    raise serializers.ValidationError(
                        {"uploaded_images": f"A resource can have at most {MAX_IMAGES_PER_RESOURCE} images."}
                    )
                has_primary = instance.images.filter(is_primary=True).exists()
                for idx, img in enumerate(uploaded_images):
                    ResourceImage.objects.create(
                        resource=instance,
                        image=img,
                        is_primary=(not has_primary and idx == 0),
                    )
        return instance


class ResourceModerationSerializer(serializers.ModelSerializer):
    """Admin-only serializer for approving, rejecting, or featuring resource listings."""

    class Meta:
        model = Resource
        fields = ("listing_status", "moderation_note", "is_featured")
