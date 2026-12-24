"""URL routes for organization APIs."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from organizations.views import OrganizationViewSet, PublicOrganizationListView

router = DefaultRouter()
router.register("", OrganizationViewSet, basename="organization")

urlpatterns = [
    path("public/", PublicOrganizationListView.as_view(), name="organization-public-list"),
    path("", include(router.urls)),
]
