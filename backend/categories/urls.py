"""URL routes for resource categories."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from categories.views import ResourceCategoryViewSet

router = DefaultRouter()
router.register("", ResourceCategoryViewSet, basename="category")

urlpatterns = [
    path("", include(router.urls)),
]
