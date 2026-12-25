"""Pure-Python geographic distance and coordinate privacy helpers."""

import math
from decimal import Decimal, ROUND_HALF_UP

EARTH_RADIUS_KM = 6371.0


def parse_coordinates(lat_raw, lng_raw) -> tuple[float, float] | None:
    """Safely parse latitude/longitude query params; return None if missing or invalid."""
    if lat_raw in (None, "") or lng_raw in (None, ""):
        return None
    try:
        lat = float(lat_raw)
        lng = float(lng_raw)
    except (TypeError, ValueError):
        return None
    if not (-90.0 <= lat <= 90.0 and -180.0 <= lng <= 180.0):
        return None
    return (lat, lng)


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Compute great-circle distance in kilometers between two real coordinates."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(EARTH_RADIUS_KM * c, 2)


def approximate_coordinate(value: Decimal | None) -> str | None:
    """Round a coordinate to 2 decimals (~1.1 km) to protect exact private addresses."""
    if value is None:
        return None
    rounded = Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return str(rounded)
