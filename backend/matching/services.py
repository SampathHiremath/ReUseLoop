"""Transparent rule-based 100-point resource matching engine.

Scoring weights (total = 100 points):
- Category match: 25 points
- Name and keyword similarity: 20 points
- Location compatibility: 20 points
- Quantity compatibility: 15 points
- Sharing type compatibility: 10 points
- Budget compatibility: 10 points

This is a deterministic Python rule-based engine (no ML/AI claim).
"""

import re
from decimal import Decimal

from resources.geo import haversine_km
from resources.models import Resource

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has",
    "have", "i", "in", "is", "it", "looking", "need", "needed", "of", "on",
    "or", "our", "please", "project", "required", "require", "some", "that",
    "the", "this", "to", "used", "want", "with", "we", "you", "your",
}

WEIGHT_CATEGORY = 25
WEIGHT_KEYWORDS = 20
WEIGHT_LOCATION = 20
WEIGHT_QUANTITY = 15
WEIGHT_SHARING = 10
WEIGHT_BUDGET = 10


def _tokenize(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]+", (text or "").lower())
    return {w for w in words if len(w) > 2 and w not in STOPWORDS}


def _score_category(resource, resource_request) -> tuple[int, str | None]:
    if resource.category_id == resource_request.category_id:
        return WEIGHT_CATEGORY, "category"
    return 0, None


def _score_keywords(resource, resource_request) -> tuple[int, list[str]]:
    req_title_tokens = _tokenize(resource_request.title)
    req_all_tokens = req_title_tokens | _tokenize(resource_request.description)
    res_title_tokens = _tokenize(resource.title)
    res_all_tokens = res_title_tokens | _tokenize(f"{resource.description} {resource.brand}")

    if not req_all_tokens or not res_all_tokens:
        return 0, []

    shared_title = req_title_tokens & res_title_tokens
    shared_all = req_all_tokens & res_all_tokens

    title_ratio = len(shared_title) / max(1, len(req_title_tokens))
    overall_ratio = len(shared_all) / max(1, len(req_all_tokens))
    blended = min(1.0, (0.65 * title_ratio) + (0.35 * overall_ratio))

    score = round(blended * WEIGHT_KEYWORDS)
    return score, sorted(shared_all)[:5]


def _score_location(resource, resource_request) -> tuple[int, float | None, str | None]:
    # Prefer real Haversine distance when both sides provide coordinates.
    if (
        resource.latitude is not None
        and resource.longitude is not None
        and resource_request.latitude is not None
        and resource_request.longitude is not None
    ):
        dist = haversine_km(
            float(resource_request.latitude),
            float(resource_request.longitude),
            float(resource.latitude),
            float(resource.longitude),
        )
        if dist <= 10:
            return 20, dist, f"within {dist} km"
        if dist <= 25:
            return 17, dist, f"{dist} km away"
        if dist <= 50:
            return 14, dist, f"{dist} km away"
        if dist <= 100:
            return 10, dist, f"{dist} km away"
        if dist <= 250:
            return 6, dist, f"{dist} km away"
        return 2, dist, None

    req_city = (resource_request.city or "").strip().lower()
    res_city = (resource.city or "").strip().lower()
    req_dist = (resource_request.district or "").strip().lower()
    res_dist = (resource.district or "").strip().lower()
    req_state = (resource_request.state or "").strip().lower()
    res_state = (resource.state or "").strip().lower()
    req_pin = (resource_request.postal_code or "").strip()[:3]
    res_pin = (resource.postal_code or "").strip()[:3]

    if req_city and res_city and req_city == res_city:
        return 20, None, f"same city ({resource.city})"
    if req_dist and res_dist and req_dist == res_dist:
        return 15, None, f"same district ({resource.district})"
    if len(req_pin) == 3 and req_pin == res_pin:
        return 12, None, "nearby postal zone"
    if req_state and res_state and req_state == res_state:
        return 10, None, f"same state ({resource.state})"
    return 0, None, None


def _score_quantity(resource, resource_request) -> tuple[int, str | None]:
    available = resource.quantity_available
    required = resource_request.quantity_required
    if available <= 0 or required <= 0:
        return 0, None
    if available >= required:
        return WEIGHT_QUANTITY, "quantity"
    ratio = available / required
    if ratio >= 0.5:
        return 10, "partial quantity"
    if ratio >= 0.25:
        return 6, None
    return 3, None


def _score_sharing(resource, resource_request) -> tuple[int, str | None]:
    pref = resource_request.preferred_sharing_type
    actual = resource.sharing_type
    if pref == "any":
        return WEIGHT_SHARING, "sharing preference"
    if pref == actual:
        return WEIGHT_SHARING, "sharing preference"
    # A free donation satisfies someone open to borrowing, renting, or transferring.
    if actual == Resource.SharingType.FREE_DONATION and pref in ("borrow", "rental", "transfer"):
        return 8, "free alternative"
    if {pref, actual} == {"exchange", "transfer"}:
        return 5, None
    return 0, None


def _score_budget(resource, resource_request) -> tuple[int, str | None]:
    price = Decimal(str(resource.price or "0.00"))
    budget = Decimal(str(resource_request.max_budget or "0.00"))

    if resource.is_free or price == 0:
        return WEIGHT_BUDGET, "budget"
    if budget > 0 and price <= budget:
        return WEIGHT_BUDGET, "budget"
    if budget > 0 and price <= budget * Decimal("1.20"):
        return 5, None
    if budget == 0 and resource.sharing_type == Resource.SharingType.EXCHANGE:
        return 5, None
    return 0, None


def _check_condition_note(resource, resource_request) -> str | None:
    pref = resource_request.preferred_condition
    if pref == "any" or pref == resource.condition:
        return None
    rank = {"used": 1, "fair": 2, "good": 3, "like_new": 4, "new": 5}
    if rank.get(resource.condition, 0) > rank.get(pref, 0):
        return f"condition ({resource.get_condition_display()}) exceeds preference"
    return None


def compute_match(resource, resource_request) -> dict:
    """Compute weighted 0-100 match score, breakdown, and human-readable explanation."""
    cat_score, cat_reason = _score_category(resource, resource_request)
    kw_score, matched_keywords = _score_keywords(resource, resource_request)
    loc_score, distance_km, loc_reason = _score_location(resource, resource_request)
    qty_score, qty_reason = _score_quantity(resource, resource_request)
    share_score, share_reason = _score_sharing(resource, resource_request)
    budget_score, budget_reason = _score_budget(resource, resource_request)

    total = cat_score + kw_score + loc_score + qty_score + share_score + budget_score
    total = max(0, min(100, total))

    reasons = []
    if cat_reason:
        reasons.append("category")
    if matched_keywords:
        reasons.append("keywords")
    if qty_reason:
        reasons.append(qty_reason)
    if loc_reason:
        reasons.append(f"location ({loc_reason})")
    if share_reason:
        reasons.append(share_reason)
    if budget_reason:
        reasons.append("budget compatibility")

    if reasons:
        if len(reasons) == 1:
            joined = reasons[0]
        else:
            joined = ", ".join(reasons[:-1]) + f", and {reasons[-1]}"
        explanation = f"{total}% Match – This resource aligns with your {joined}."
    else:
        explanation = f"{total}% Match – Limited overlap with your stated criteria."

    cond_bonus = _check_condition_note(resource, resource_request)
    if cond_bonus:
        explanation += f" Bonus: {cond_bonus}."

    return {
        "score": total,
        "explanation": explanation,
        "distance_km": distance_km,
        "matched_keywords": matched_keywords,
        "score_breakdown": {
            "category": {"score": cat_score, "max": WEIGHT_CATEGORY},
            "keywords": {"score": kw_score, "max": WEIGHT_KEYWORDS},
            "location": {"score": loc_score, "max": WEIGHT_LOCATION},
            "quantity": {"score": qty_score, "max": WEIGHT_QUANTITY},
            "sharing_type": {"score": share_score, "max": WEIGHT_SHARING},
            "budget": {"score": budget_score, "max": WEIGHT_BUDGET},
        },
    }


def find_matching_resources_for_request(
    resource_request,
    resources_qs,
    min_score: int = 25,
    limit: int = 10,
) -> list[tuple[object, dict]]:
    """Rank candidate resources for a given ResourceRequest, excluding the requester's own items."""
    candidates = resources_qs.exclude(provider_id=resource_request.requester_id)
    results = []
    for res in candidates:
        match = compute_match(res, resource_request)
        if match["score"] >= min_score:
            results.append((res, match))
    results.sort(key=lambda pair: (pair[1]["score"], pair[0].created_at), reverse=True)
    return results[:limit]


def find_matching_requests_for_resource(
    resource,
    requests_qs,
    min_score: int = 25,
    limit: int = 10,
) -> list[tuple[object, dict]]:
    """Rank open requests for a given Resource, excluding the provider's own requests."""
    candidates = requests_qs.exclude(requester_id=resource.provider_id)
    results = []
    for req in candidates:
        match = compute_match(resource, req)
        if match["score"] >= min_score:
            results.append((req, match))
    results.sort(key=lambda pair: (pair[1]["score"], pair[0].created_at), reverse=True)
    return results[:limit]
