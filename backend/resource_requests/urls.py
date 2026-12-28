"""URL routes for the Resource Request Board API."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from resource_requests.views import ResourceRequestViewSet

router = DefaultRouter()
router.register("", ResourceRequestViewSet, basename="resource-request")

urlpatterns = [
    path("", include(router.urls)),
]
