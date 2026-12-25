"""URL routes for resource APIs."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from resources.views import ResourceViewSet

router = DefaultRouter()
router.register("", ResourceViewSet, basename="resource")

urlpatterns = [
    path("", include(router.urls)),
]
