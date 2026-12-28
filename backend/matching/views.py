"""API views for the transparent rule-based resource matching engine."""

from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsNotSuspended
from matching.services import (
    find_matching_requests_for_resource,
    find_matching_resources_for_request,
)
from resource_requests.models import ResourceRequest
from resource_requests.serializers import ResourceRequestSerializer
from resources.models import Resource
from resources.serializers import ResourceListSerializer


def _parse_int_param(request, key: str, default: int, minimum: int = 0, maximum: int = 100) -> int:
    raw = request.query_params.get(key)
    if raw in (None, ""):
        return default
    try:
        val = int(raw)
        return max(minimum, min(maximum, val))
    except ValueError:
        return default


def _active_resources_qs():
    return (
        Resource.objects.select_related("category", "provider", "organization")
        .prefetch_related("images")
        .filter(
            listing_status=Resource.ListingStatus.APPROVED,
            availability_status=Resource.AvailabilityStatus.AVAILABLE,
            quantity_available__gt=0,
        )
    )


def _open_requests_qs():
    return ResourceRequest.objects.select_related("category", "requester", "organization").filter(
        status__in=[ResourceRequest.Status.OPEN, ResourceRequest.Status.MATCHED]
    )


class RecommendedResourcesView(APIView):
    """Recommend approved/available resources matching the authenticated user's open requests."""

    permission_classes = [permissions.IsAuthenticated, IsNotSuspended]

    @extend_schema(responses={200: dict})
    def get(self, request):
        min_score = _parse_int_param(request, "min_score", default=30, minimum=0, maximum=100)
        limit = _parse_int_param(request, "limit", default=12, minimum=1, maximum=50)
        request_id = request.query_params.get("request_id")

        user_requests = _open_requests_qs().filter(requester=request.user)
        if request_id:
            user_requests = user_requests.filter(pk=request_id)

        resources_list = list(_active_resources_qs())
        best_by_resource = {}

        for req_obj in user_requests:
            matches = find_matching_resources_for_request(
                req_obj,
                Resource.objects.filter(pk__in=[r.id for r in resources_list])
                .select_related("category", "provider", "organization")
                .prefetch_related("images"),
                min_score=min_score,
                limit=limit,
            )
            for resource, match in matches:
                existing = best_by_resource.get(resource.id)
                if not existing or match["score"] > existing["match"]["score"]:
                    best_by_resource[resource.id] = {
                        "resource": ResourceListSerializer(resource, context={"request": request}).data,
                        "request": {
                            "id": req_obj.id,
                            "title": req_obj.title,
                            "quantity_required": req_obj.quantity_required,
                            "unit": req_obj.unit,
                            "city": req_obj.city,
                        },
                        "match": match,
                    }

        ranked = sorted(
            best_by_resource.values(),
            key=lambda item: item["match"]["score"],
            reverse=True,
        )[:limit]

        return Response(
            {
                "algorithm": "rule_based_weighted_100",
                "count": len(ranked),
                "results": ranked,
            }
        )


class MatchingRequestsForProviderView(APIView):
    """Recommend open ResourceRequest posts that match the provider's available listings."""

    permission_classes = [permissions.IsAuthenticated, IsNotSuspended]

    @extend_schema(responses={200: dict})
    def get(self, request):
        min_score = _parse_int_param(request, "min_score", default=30, minimum=0, maximum=100)
        limit = _parse_int_param(request, "limit", default=12, minimum=1, maximum=50)
        resource_id = request.query_params.get("resource_id")

        provider_resources = _active_resources_qs().filter(provider=request.user)
        if resource_id:
            provider_resources = provider_resources.filter(pk=resource_id)

        open_requests = _open_requests_qs()
        best_by_request = {}

        for resource in provider_resources:
            matches = find_matching_requests_for_resource(
                resource, open_requests, min_score=min_score, limit=limit
            )
            for req_obj, match in matches:
                existing = best_by_request.get(req_obj.id)
                if not existing or match["score"] > existing["match"]["score"]:
                    best_by_request[req_obj.id] = {
                        "resource_request": ResourceRequestSerializer(
                            req_obj, context={"request": request}
                        ).data,
                        "resource": {
                            "id": resource.id,
                            "title": resource.title,
                            "quantity_available": resource.quantity_available,
                            "unit": resource.unit,
                            "city": resource.city,
                        },
                        "match": match,
                    }

        ranked = sorted(
            best_by_request.values(),
            key=lambda item: item["match"]["score"],
            reverse=True,
        )[:limit]

        return Response(
            {
                "algorithm": "rule_based_weighted_100",
                "count": len(ranked),
                "results": ranked,
            }
        )


class ResourceMatchingRequestsDetailView(APIView):
    """Return top matching open requests for a specific Resource ID."""

    permission_classes = [permissions.AllowAny]

    @extend_schema(responses={200: dict})
    def get(self, request, resource_id: int):
        resource = get_object_or_404(_active_resources_qs(), pk=resource_id)
        min_score = _parse_int_param(request, "min_score", default=25, minimum=0, maximum=100)
        limit = _parse_int_param(request, "limit", default=8, minimum=1, maximum=50)

        matches = find_matching_requests_for_resource(
            resource, _open_requests_qs(), min_score=min_score, limit=limit
        )
        payload = [
            {
                "resource_request": ResourceRequestSerializer(
                    req_obj, context={"request": request}
                ).data,
                "match": match,
            }
            for req_obj, match in matches
        ]
        return Response(
            {
                "algorithm": "rule_based_weighted_100",
                "resource_id": resource.id,
                "count": len(payload),
                "results": payload,
            }
        )


class RequestMatchingResourcesDetailView(APIView):
    """Return top matching approved/available resources for a specific ResourceRequest ID."""

    permission_classes = [permissions.AllowAny]

    @extend_schema(responses={200: dict})
    def get(self, request, request_id: int):
        req_obj = get_object_or_404(_open_requests_qs(), pk=request_id)
        min_score = _parse_int_param(request, "min_score", default=25, minimum=0, maximum=100)
        limit = _parse_int_param(request, "limit", default=8, minimum=1, maximum=50)

        matches = find_matching_resources_for_request(
            req_obj, _active_resources_qs(), min_score=min_score, limit=limit
        )
        payload = [
            {
                "resource": ResourceListSerializer(res, context={"request": request}).data,
                "match": match,
            }
            for res, match in matches
        ]
        return Response(
            {
                "algorithm": "rule_based_weighted_100",
                "request_id": req_obj.id,
                "count": len(payload),
                "results": payload,
            }
        )
