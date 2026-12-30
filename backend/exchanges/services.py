"""Transactional business logic for resource exchanges and inventory reservations.

Uses Django atomic transactions and SELECT ... FOR UPDATE row locking so concurrent
requests cannot over-reserve a resource's available inventory.
"""

import math
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from exchanges.models import Exchange, ExchangeStatusHistory, InventoryReservation
from resources.models import Resource
from resources.permissions import can_manage_resource

RETURNABLE_TYPES = {Exchange.ExchangeType.BORROW, Exchange.ExchangeType.RENTAL}
CANCELLABLE_STATUSES = {
    Exchange.Status.PENDING,
    Exchange.Status.ACCEPTED,
    Exchange.Status.RESERVED,
    Exchange.Status.READY_FOR_PICKUP,
}


def calculate_exchange_amount(resource: Resource, quantity: int, exchange_type: str, pickup_date=None, return_date=None) -> Decimal:
    """Authoritative backend calculation of exchange/rental fees."""
    if exchange_type in (
        Exchange.ExchangeType.FREE_DONATION,
        Exchange.ExchangeType.BORROW,
        Exchange.ExchangeType.EXCHANGE,
    ):
        return Decimal("0.00")

    unit_price = Decimal(str(resource.price or "0.00"))
    if unit_price <= 0:
        return Decimal("0.00")

    if exchange_type == Exchange.ExchangeType.TRANSFER:
        total = unit_price * quantity if resource.price_unit == Resource.PriceUnit.PER_UNIT else unit_price
        return total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    # Paid Rental calculation
    days = 1
    if pickup_date and return_date and return_date > pickup_date:
        days = max(1, (return_date - pickup_date).days)

    if resource.price_unit == Resource.PriceUnit.PER_DAY:
        total = unit_price * days * quantity
    elif resource.price_unit == Resource.PriceUnit.PER_WEEK:
        weeks = max(1, math.ceil(days / 7))
        total = unit_price * weeks * quantity
    elif resource.price_unit == Resource.PriceUnit.PER_MONTH:
        months = max(1, math.ceil(days / 30))
        total = unit_price * months * quantity
    elif resource.price_unit == Resource.PriceUnit.PER_UNIT:
        total = unit_price * quantity
    else:
        total = unit_price

    return total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _is_provider_actor(user, exchange: Exchange) -> bool:
    if not user or not user.is_authenticated:
        return False
    if user.is_platform_admin or exchange.provider_id == user.id:
        return True
    return can_manage_resource(user, exchange.resource)


def _is_requester_actor(user, exchange: Exchange) -> bool:
    return bool(user and user.is_authenticated and (user.is_platform_admin or exchange.requester_id == user.id))


def get_allowed_transitions(exchange: Exchange, user) -> list[str]:
    """Return valid next statuses the given user is permitted to trigger right now."""
    is_provider = _is_provider_actor(user, exchange)
    is_requester = _is_requester_actor(user, exchange)
    status = exchange.status
    returnable = exchange.is_returnable
    allowed = []

    if status == Exchange.Status.PENDING and is_provider:
        allowed.extend([Exchange.Status.ACCEPTED, Exchange.Status.REJECTED])
    elif status == Exchange.Status.ACCEPTED and is_provider:
        allowed.extend([Exchange.Status.RESERVED, Exchange.Status.READY_FOR_PICKUP])
    elif status == Exchange.Status.RESERVED and is_provider:
        allowed.append(Exchange.Status.READY_FOR_PICKUP)
    elif status == Exchange.Status.READY_FOR_PICKUP:
        if is_provider:
            allowed.append(Exchange.Status.IN_TRANSIT)
        if is_requester:
            allowed.append(Exchange.Status.RECEIVED)
    elif status == Exchange.Status.IN_TRANSIT and is_requester:
        allowed.append(Exchange.Status.RECEIVED)
    elif status == Exchange.Status.RECEIVED:
        if returnable:
            if is_requester or is_provider:
                allowed.append(Exchange.Status.ONGOING)
            if is_requester:
                allowed.append(Exchange.Status.RETURN_PENDING)
        else:
            if is_requester or is_provider:
                allowed.append(Exchange.Status.COMPLETED)
    elif status == Exchange.Status.ONGOING and returnable and is_requester:
        allowed.append(Exchange.Status.RETURN_PENDING)
    elif status == Exchange.Status.RETURN_PENDING and returnable and is_provider:
        allowed.append(Exchange.Status.RETURNED)
    elif status == Exchange.Status.RETURNED and returnable and is_provider:
        allowed.append(Exchange.Status.COMPLETED)

    if status in CANCELLABLE_STATUSES and (is_requester or is_provider):
        allowed.append(Exchange.Status.CANCELLED)

    return allowed


def create_exchange_request(
    *,
    requester,
    resource_id: int,
    quantity: int,
    exchange_type: str,
    purpose: str,
    expected_pickup_date=None,
    expected_return_date=None,
    requester_notes: str = "",
) -> Exchange:
    """Create a pending exchange request inside an atomic transaction."""
    with transaction.atomic():
        resource = Resource.objects.select_for_update().select_related("provider").get(pk=resource_id)

        if resource.provider_id == requester.id:
            raise ValidationError("You cannot request your own resource.")
        if resource.listing_status != Resource.ListingStatus.APPROVED:
            raise ValidationError("This resource is not currently approved for exchange.")
        if resource.availability_status != Resource.AvailabilityStatus.AVAILABLE:
            raise ValidationError("This resource is not currently available.")
        if quantity <= 0:
            raise ValidationError({"quantity": "Requested quantity must be greater than zero."})
        if quantity > resource.quantity_available:
            raise ValidationError(
                {"quantity": f"Only {resource.quantity_available} {resource.unit} currently available."}
            )

        if exchange_type in RETURNABLE_TYPES:
            if not expected_return_date:
                raise ValidationError(
                    {"expected_return_date": "An expected return date is required for borrow or rental requests."}
                )
            if expected_pickup_date and expected_return_date < expected_pickup_date:
                raise ValidationError(
                    {"expected_return_date": "Return date cannot be earlier than pickup date."}
                )

        amount = calculate_exchange_amount(
            resource=resource,
            quantity=quantity,
            exchange_type=exchange_type,
            pickup_date=expected_pickup_date,
            return_date=expected_return_date,
        )

        exchange = Exchange.objects.create(
            resource=resource,
            provider=resource.provider,
            requester=requester,
            quantity=quantity,
            exchange_type=exchange_type,
            purpose=purpose.strip(),
            expected_pickup_date=expected_pickup_date,
            expected_return_date=expected_return_date,
            calculated_amount=amount,
            requester_notes=requester_notes.strip(),
            status=Exchange.Status.PENDING,
        )
        ExchangeStatusHistory.objects.create(
            exchange=exchange,
            from_status="",
            to_status=Exchange.Status.PENDING,
            changed_by=requester,
            note="Exchange request submitted.",
        )
        return exchange


def transition_exchange_status(*, exchange_id: int, new_status: str, actor, note: str = "") -> Exchange:
    """Apply an authorized exchange status transition with atomic inventory locking."""
    with transaction.atomic():
        exchange = (
            Exchange.objects.select_for_update()
            .select_related("resource", "provider", "requester")
            .get(pk=exchange_id)
        )
        resource = Resource.objects.select_for_update().get(pk=exchange.resource_id)
        exchange.resource = resource

        if not (_is_provider_actor(actor, exchange) or _is_requester_actor(actor, exchange)):
            raise PermissionDenied("You are not a participant in this exchange.")

        allowed = get_allowed_transitions(exchange, actor)
        if new_status not in allowed:
            raise ValidationError(
                {"status": f"Transition from '{exchange.status}' to '{new_status}' is not allowed for your role."}
            )

        old_status = exchange.status
        now = timezone.now()

        # Inventory reservation when provider accepts a pending request.
        if old_status == Exchange.Status.PENDING and new_status == Exchange.Status.ACCEPTED:
            if resource.quantity_available < exchange.quantity:
                raise ValidationError(
                    {
                        "status": (
                            f"Insufficient inventory to accept. Available: {resource.quantity_available}, "
                            f"Requested: {exchange.quantity}."
                        )
                    }
                )
            resource.quantity_available -= exchange.quantity
            resource.quantity_reserved += exchange.quantity
            if resource.quantity_available == 0:
                resource.availability_status = Resource.AvailabilityStatus.RESERVED
            resource.save(update_fields=["quantity_available", "quantity_reserved", "availability_status", "updated_at"])

            InventoryReservation.objects.create(
                exchange=exchange,
                resource=resource,
                quantity_reserved=exchange.quantity,
                status=InventoryReservation.Status.ACTIVE,
            )

        # Release reserved inventory if cancelled after acceptance and before handover.
        elif new_status == Exchange.Status.CANCELLED:
            reservation = InventoryReservation.objects.select_for_update().filter(
                exchange=exchange,
                status=InventoryReservation.Status.ACTIVE,
            ).first()
            if reservation:
                resource.quantity_available += reservation.quantity_reserved
                resource.quantity_reserved = max(0, resource.quantity_reserved - reservation.quantity_reserved)
                if resource.availability_status == Resource.AvailabilityStatus.RESERVED and resource.quantity_available > 0:
                    resource.availability_status = Resource.AvailabilityStatus.AVAILABLE
                resource.save(update_fields=["quantity_available", "quantity_reserved", "availability_status", "updated_at"])
                reservation.status = InventoryReservation.Status.RELEASED
                reservation.save(update_fields=["status", "updated_at"])
            exchange.cancellation_reason = (note or "Cancelled by participant")[:255]

        # Handover timestamp
        elif new_status == Exchange.Status.IN_TRANSIT:
            exchange.actual_handover_at = now

        # Receipt confirmation
        elif new_status == Exchange.Status.RECEIVED:
            if not exchange.actual_handover_at:
                exchange.actual_handover_at = now
            exchange.actual_received_at = now

            reservation = InventoryReservation.objects.select_for_update().filter(
                exchange=exchange, status=InventoryReservation.Status.ACTIVE
            ).first()
            if reservation:
                if exchange.is_returnable:
                    # Keep quantity in quantity_reserved while borrowed/rented out.
                    reservation.status = InventoryReservation.Status.CONSUMED
                    reservation.save(update_fields=["status", "updated_at"])
                else:
                    # Permanent handover: consume reservation and clear reserved counter.
                    reservation.status = InventoryReservation.Status.CONSUMED
                    reservation.save(update_fields=["status", "updated_at"])
                    resource.quantity_reserved = max(0, resource.quantity_reserved - reservation.quantity_reserved)
                    if resource.quantity_available == 0 and resource.quantity_reserved == 0:
                        resource.availability_status = Resource.AvailabilityStatus.EXCHANGED
                    resource.save(update_fields=["quantity_reserved", "availability_status", "updated_at"])

        # Return confirmation for borrowed/rented resources restores stock.
        elif new_status == Exchange.Status.RETURNED:
            exchange.actual_return_at = now
            reservation = InventoryReservation.objects.select_for_update().filter(
                exchange=exchange
            ).first()
            qty_back = reservation.quantity_reserved if reservation else exchange.quantity
            resource.quantity_available += qty_back
            resource.quantity_reserved = max(0, resource.quantity_reserved - qty_back)
            if resource.availability_status in (
                Resource.AvailabilityStatus.RESERVED,
                Resource.AvailabilityStatus.EXCHANGED,
            ) and resource.quantity_available > 0:
                resource.availability_status = Resource.AvailabilityStatus.AVAILABLE
            resource.save(update_fields=["quantity_available", "quantity_reserved", "availability_status", "updated_at"])
            if reservation:
                reservation.status = InventoryReservation.Status.RETURNED
                reservation.save(update_fields=["status", "updated_at"])

        exchange.status = new_status
        exchange.save()

        ExchangeStatusHistory.objects.create(
            exchange=exchange,
            from_status=old_status,
            to_status=new_status,
            changed_by=actor,
            note=(note or f"Status updated to {exchange.get_status_display()}.")[:500],
        )
        return exchange
