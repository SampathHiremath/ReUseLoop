"""Advanced django-filter FilterSet for smart resource discovery."""

import django_filters
from django.db.models import Q

from resources.models import Resource


class ResourceFilter(django_filters.FilterSet):
    """Filter resources by category, condition, sharing type, price, quantity, and location."""

    min_price = django_filters.NumberFilter(field_name="price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="price", lookup_expr="lte")
    min_quantity = django_filters.NumberFilter(field_name="quantity_available", lookup_expr="gte")
    city = django_filters.CharFilter(field_name="city", lookup_expr="icontains")
    district = django_filters.CharFilter(field_name="district", lookup_expr="icontains")
    state = django_filters.CharFilter(field_name="state", lookup_expr="icontains")
    postal_code = django_filters.CharFilter(field_name="postal_code", lookup_expr="startswith")
    is_free = django_filters.BooleanFilter(method="filter_is_free")
    has_coordinates = django_filters.BooleanFilter(method="filter_has_coordinates")

    class Meta:
        model = Resource
        fields = [
            "category",
            "condition",
            "sharing_type",
            "availability_status",
            "city",
            "district",
            "state",
            "postal_code",
            "is_featured",
        ]

    def filter_is_free(self, queryset, name, value):
        if value is True:
            return queryset.filter(
                Q(sharing_type__in=[Resource.SharingType.FREE_DONATION, Resource.SharingType.BORROW])
                | Q(price=0)
            )
        if value is False:
            return queryset.filter(price__gt=0)
        return queryset

    def filter_has_coordinates(self, queryset, name, value):
        if value is True:
            return queryset.filter(latitude__isnull=False, longitude__isnull=False)
        if value is False:
            return queryset.filter(Q(latitude__isnull=True) | Q(longitude__isnull=True))
        return queryset
