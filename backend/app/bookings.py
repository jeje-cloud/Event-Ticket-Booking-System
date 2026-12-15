from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import Booking, Event, User
from app.schemas import BookingResponse, MyBookingResponse

router = APIRouter(prefix="/users/me", tags=["bookings"])


def _can_cancel_booking(booking: Booking, event: Event, now: datetime) -> bool:
    return booking.status == "confirmed" and event.starts_at > now


@router.get("/bookings", response_model=list[MyBookingResponse])
def list_my_bookings(
    session: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[dict[str, object]]:
    now = datetime.now(timezone.utc)
    rows = session.execute(
        select(Booking, Event)
        .join(Event, Event.id == Booking.event_id)
        .where(Booking.user_id == user.id)
        .order_by(Booking.created_at.desc(), Booking.id.desc())
    ).all()

    return [
        {
            "id": booking.id,
            "user_id": booking.user_id,
            "event_id": booking.event_id,
            "tickets": booking.tickets,
            "total_price": booking.total_price,
            "status": booking.status,
            "can_cancel": _can_cancel_booking(booking, event, now),
            "event": {
                "id": event.id,
                "event_code": event.event_code,
                "title": event.title,
                "starts_at": event.starts_at,
            },
        }
        for booking, event in rows
    ]


@router.post("/bookings/{booking_id}/cancel", response_model=BookingResponse)
def cancel_my_booking(
    booking_id: int,
    session: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Booking:
    now = datetime.now(timezone.utc)
    booking = session.execute(
        select(Booking).where(Booking.id == booking_id).with_for_update()
    ).scalar_one_or_none()

    if booking is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "booking_not_found", "message": "Booking not found."},
        )

    if booking.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "forbidden", "message": "You cannot cancel another user's booking."},
        )

    event = session.execute(
        select(Event).where(Event.id == booking.event_id).with_for_update()
    ).scalar_one()

    if booking.status != "confirmed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "already_cancelled", "message": "This booking is already cancelled."},
        )

    if event.starts_at <= now:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "event_started", "message": "Bookings for started events cannot be cancelled."},
        )

    booking.status = "cancelled"
    booking.cancelled_at = now
    event.seats_available += booking.tickets

    session.add_all([booking, event])
    session.commit()
    session.refresh(booking)
    return booking