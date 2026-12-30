"""URL routes for resource exchange endpoints."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from exchanges.views import ExchangeViewSet

router = DefaultRouter()
router.register("", ExchangeViewSet, basename="exchange")

urlpatterns = [
    path("", include(router.urls)),
]
