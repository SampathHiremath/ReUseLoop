"""URL routes for the rule-based resource matching engine."""

from django.urls import path

from matching.views import (
    MatchingRequestsForProviderView,
    RecommendedResourcesView,
    RequestMatchingResourcesDetailView,
    ResourceMatchingRequestsDetailView,
)

urlpatterns = [
    path("recommendations/", RecommendedResourcesView.as_view(), name="matching-recommendations"),
    path("requests/", MatchingRequestsForProviderView.as_view(), name="matching-requests"),
    path(
        "resources/<int:resource_id>/",
        ResourceMatchingRequestsDetailView.as_view(),
        name="matching-resource-detail",
    ),
    path(
        "requests/<int:request_id>/matches/",
        RequestMatchingResourcesDetailView.as_view(),
        name="matching-request-detail",
    ),
]
