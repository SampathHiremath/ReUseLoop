"""Views for resource CRUD, multi-image uploads, categories alias, and moderation."""

from django.db.models import Count, F, Q
from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from accounts.permissions import IsNotSuspended, IsPlatformAdmin
from categories.models import ResourceCategory
from categories.serializers import ResourceCategorySerializer
from resources.filters import ResourceFilter
from resources.geo import haversine_km, parse_coordinates
from resources.models import MAX_IMAGES_PER_RESOURCE, Resource, ResourceImage
from resources.permissions import (
    IsResourceOwnerOrReadOnly,
    can_manage_resource,
    can_view_unlisted_resource,
)
from resources.serializers import (
    ResourceCreateUpdateSerializer,
    ResourceDetailSerializer,
    ResourceImageSerializer,
    ResourceImageUploadSerializer,
    ResourceListSerializer,
    ResourceModerationSerializer,
)


class ResourceViewSet(viewsets.ModelViewSet):
    """Full CRUD + marketplace listing + image uploads + moderation for Resources."""

    parser_classes = [JSONParser, MultiPartParser, FormParser]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_class = ResourceFilter
    search_fields = [
        "title",
        "description",
        "brand",
        "city",
        "district",
        "state",
        "postal_code",
        "category__name",
    ]
    ordering_fields = ["created_at", "price", "views_count", "quantity_available"]
    ordering = ["-created_at"]

    def get_permissions(self):
        if self.action in ("list", "retrieve", "categories", "featured", "locations"):
            return [permissions.AllowAny()]
        if self.action == "moderate":
            return [permissions.IsAuthenticated(), IsPlatformAdmin()]
        if self.action in ("create", "mine"):
            return [permissions.IsAuthenticated(), IsNotSuspended()]
        return [permissions.IsAuthenticated(), IsNotSuspended(), IsResourceOwnerOrReadOnly()]

    def get_serializer_context(self):
        context = super().get_serializer_context()
        ref = parse_coordinates(
            self.request.query_params.get("lat"),
            self.request.query_params.get("lng"),
        )
        if ref:
            context["reference_coords"] = ref
        return context

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        ref = parse_coordinates(
            request.query_params.get("lat"),
            request.query_params.get("lng"),
        )
        max_dist_raw = request.query_params.get("max_distance_km")
        ordering_param = request.query_params.get("ordering", "")

        max_dist = None
        if max_dist_raw not in (None, ""):
            try:
                max_dist = float(max_dist_raw)
                if max_dist < 0:
                    max_dist = None
            except ValueError:
                max_dist = None

        # Use real Haversine distance sorting/filtering only when valid coordinates are provided.
        if ref and (max_dist is not None or ordering_param == "distance"):
            items = []
            for obj in queryset:
                if obj.latitude is not None and obj.longitude is not None:
                    dist = haversine_km(ref[0], ref[1], float(obj.latitude), float(obj.longitude))
                    obj._distance_km = dist
                    if max_dist is None or dist <= max_dist:
                        items.append(obj)
                elif max_dist is None:
                    obj._distance_km = None
                    items.append(obj)

            if ordering_param == "distance":
                items.sort(key=lambda r: (r._distance_km is None, r._distance_km if r._distance_km is not None else float("inf")))

            page = self.paginate_queryset(items)
            if page is not None:
                serializer = self.get_serializer(page, many=True)
                return self.get_paginated_response(serializer.data)
            return Response(self.get_serializer(items, many=True).data)

        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        return Response(self.get_serializer(queryset, many=True).data)

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return ResourceCreateUpdateSerializer
        if self.action == "retrieve":
            return ResourceDetailSerializer
        if self.action == "moderate":
            return ResourceModerationSerializer
        return ResourceListSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Resource.objects.none()

        base_qs = (
            Resource.objects.select_related("category", "provider", "provider__profile", "organization")
            .prefetch_related("images")
        )
        user = self.request.user

        # Public listing only returns approved, active/available resources.
        if self.action == "list":
            return base_qs.filter(
                listing_status=Resource.ListingStatus.APPROVED,
                availability_status=Resource.AvailabilityStatus.AVAILABLE,
            )

        # For detail/update/delete, scope visibility appropriately.
        if self.action == "retrieve":
            if user.is_authenticated and user.is_platform_admin:
                return base_qs
            if user.is_authenticated:
                return base_qs.filter(
                    Q(listing_status=Resource.ListingStatus.APPROVED)
                    | Q(provider=user)
                    | Q(organization__memberships__user=user, organization__memberships__is_active=True)
                ).distinct()
            return base_qs.filter(listing_status=Resource.ListingStatus.APPROVED)

        return base_qs

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.listing_status != Resource.ListingStatus.APPROVED and not can_view_unlisted_resource(request.user, instance):
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        # Increment views count atomically for non-owner public views.
        if not (request.user.is_authenticated and request.user.id == instance.provider_id):
            Resource.objects.filter(pk=instance.pk).update(views_count=F("views_count") + 1)
            instance.views_count += 1
        serializer = self.get_serializer(instance)
        return Response(serializer.data)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        resource = serializer.save()
        return Response(
            ResourceDetailSerializer(resource, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        resource = serializer.save()
        return Response(ResourceDetailSerializer(resource, context={"request": request}).data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.quantity_reserved > 0:
            return Response(
                {
                    "detail": (
                        "Cannot delete a resource that currently has reserved inventory. "
                        "Mark it unavailable or wait for active exchanges to finish."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        instance.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=["get"], url_path="categories")
    def categories(self, request):
        """Alias for /api/categories/ to list active resource categories."""
        qs = (
            ResourceCategory.objects.filter(is_active=True)
            .annotate(
                resource_count=Count(
                    "resources",
                    filter=Q(
                        resources__listing_status=Resource.ListingStatus.APPROVED,
                        resources__availability_status=Resource.AvailabilityStatus.AVAILABLE,
                    ),
                )
            )
            .order_by("display_order", "name")
        )
        return Response(ResourceCategorySerializer(qs, many=True).data)

    @action(detail=False, methods=["get"], url_path="locations")
    def locations(self, request):
        """Return distinct cities and states that currently have approved available resources."""
        active_qs = Resource.objects.filter(
            listing_status=Resource.ListingStatus.APPROVED,
            availability_status=Resource.AvailabilityStatus.AVAILABLE,
        )
        cities = list(
            active_qs.exclude(city="")
            .values("city", "state")
            .annotate(count=Count("id"))
            .order_by("-count", "city")[:50]
        )
        states = list(
            active_qs.exclude(state="")
            .values("state")
            .annotate(count=Count("id"))
            .order_by("-count", "state")
        )
        return Response({"cities": cities, "states": states})

    @action(detail=False, methods=["get"], url_path="featured")
    def featured(self, request):
        """Return featured approved resources (falls back to newest approved if none featured)."""
        base = (
            Resource.objects.select_related("category", "provider", "organization")
            .prefetch_related("images")
            .filter(
                listing_status=Resource.ListingStatus.APPROVED,
                availability_status=Resource.AvailabilityStatus.AVAILABLE,
            )
        )
        featured_qs = base.filter(is_featured=True).order_by("-created_at")[:6]
        items = list(featured_qs)
        if not items:
            items = list(base.order_by("-created_at")[:6])
        return Response(ResourceListSerializer(items, many=True, context={"request": request}).data)

    @action(detail=False, methods=["get"], url_path="mine")
    def mine(self, request):
        """Return resources owned by the authenticated user (all statuses)."""
        qs = (
            Resource.objects.select_related("category", "provider", "organization")
            .prefetch_related("images")
            .filter(provider=request.user)
            .order_by("-created_at")
        )
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = ResourceListSerializer(page, many=True, context={"request": request})
            return self.get_paginated_response(serializer.data)
        return Response(ResourceListSerializer(qs, many=True, context={"request": request}).data)

    @action(
        detail=True,
        methods=["post"],
        url_path="images",
        parser_classes=[MultiPartParser, FormParser],
    )
    def upload_images(self, request, pk=None):
        """Upload additional images to an existing resource (max 6 total)."""
        resource = self.get_object()
        if not can_manage_resource(request.user, resource):
            return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)

        serializer = ResourceImageUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        files = serializer.validated_data["images"]
        caption = serializer.validated_data.get("caption", "")

        existing_count = resource.images.count()
        if existing_count + len(files) > MAX_IMAGES_PER_RESOURCE:
            return Response(
                {"detail": f"A resource can have at most {MAX_IMAGES_PER_RESOURCE} images."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        has_primary = resource.images.filter(is_primary=True).exists()
        created = []
        for idx, img in enumerate(files):
            created.append(
                ResourceImage.objects.create(
                    resource=resource,
                    image=img,
                    caption=caption,
                    is_primary=(not has_primary and idx == 0),
                )
            )
        return Response(
            ResourceImageSerializer(created, many=True, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["delete"], url_path=r"images/(?P<image_id>\d+)")
    def delete_image(self, request, pk=None, image_id=None):
        """Remove a specific photograph from a resource listing."""
        resource = self.get_object()
        if not can_manage_resource(request.user, resource):
            return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
        image_obj = get_object_or_404(ResourceImage, pk=image_id, resource=resource)
        was_primary = image_obj.is_primary
        image_obj.delete()
        if was_primary:
            next_img = ResourceImage.objects.filter(resource=resource).first()
            if next_img:
                next_img.is_primary = True
                next_img.save(update_fields=["is_primary"])
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["patch"], url_path="moderate")
    def moderate(self, request, pk=None):
        """Admin-only moderation endpoint to approve, reject, or feature a listing."""
        resource = self.get_object()
        serializer = ResourceModerationSerializer(resource, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(ResourceDetailSerializer(resource, context={"request": request}).data)
