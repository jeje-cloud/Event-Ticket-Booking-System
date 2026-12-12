from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import Booking, Event, User
from app.schemas import MyBookingResponse


router = APIRouter(prefix="/users/me", tags=["bookings"])


@router.get("/bookings", response_model=list[MyBookingResponse])
def list_my_bookings(
    session: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[dict[str, object]]:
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
            "event": {
                "id": event.id,
                "event_code": event.event_code,
                "title": event.title,
                "starts_at": event.starts_at,
            },
        }
        for booking, event in rows
    ]
