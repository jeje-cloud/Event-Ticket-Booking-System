from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from decimal import Decimal

from app.auth import get_current_user, require_admin
from app.database import get_db
from app.models import Booking, Event, User
from app.schemas import (
    AddSeatsRequest,
    BookingRequest,
    BookingResponse,
    EventCreate,
    EventResponse,
    EventUpdate,
)


router = APIRouter(prefix="/events", tags=["events"])


def _not_found() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail={"code": "not_found", "message": "Event was not found."},
    )


def _event_code_conflict() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={"code": "event_code_conflict", "message": "An event with this code already exists."},
    )


@router.get("", response_model=list[EventResponse])
def list_events(session: Session = Depends(get_db)) -> list[Event]:
    return list(session.scalars(select(Event).order_by(Event.starts_at, Event.id)))


@router.get("/{event_id}", response_model=EventResponse)
def get_event(event_id: int, session: Session = Depends(get_db)) -> Event:
    event = session.get(Event, event_id)
    if event is None:
        raise _not_found()
    return event


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    session: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> Event:
    if session.scalar(select(Event.id).where(Event.event_code == payload.event_code)) is not None:
        raise _event_code_conflict()

    event = Event(**payload.model_dump())
    session.add(event)
    try:
        session.commit()
    except IntegrityError as error:
        session.rollback()
        raise _event_code_conflict() from error
    session.refresh(event)
    return event


@router.put("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: int,
    payload: EventUpdate,
    session: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> Event:
    event = session.get(Event, event_id)
    if event is None:
        raise _not_found()

    duplicate = session.scalar(
        select(Event.id).where(Event.event_code == payload.event_code, Event.id != event_id)
    )
    if duplicate is not None:
        raise _event_code_conflict()

    for field in ("event_code", "title", "description", "starts_at", "ticket_price"):
        setattr(event, field, getattr(payload, field))

    try:
        session.commit()
    except IntegrityError as error:
        session.rollback()
        raise _event_code_conflict() from error
    session.refresh(event)
    return event


@router.post("/{event_id}/add-seats", response_model=EventResponse)
def add_event_seats(
    event_id: int,
    payload: AddSeatsRequest,
    session: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> Event:
    event = session.get(Event, event_id)
    if event is None:
        raise _not_found()

    event.seats_available += payload.seats
    session.commit()
    session.refresh(event)
    return event


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    session: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> Response:
    event = session.get(Event, event_id)
    if event is None:
        raise _not_found()
    has_bookings = session.scalar(select(Booking.id).where(Booking.event_id == event_id))
    if has_bookings is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "event_has_bookings", "message": "An event with bookings cannot be deleted."},
        )

    session.delete(event)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{event_id}/bookings", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def create_booking(
    event_id: int,
    payload: BookingRequest,
    session: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Booking:
    event = session.scalar(
        select(Event).where(Event.id == event_id).with_for_update()
    )
    if event is None:
        raise _not_found()

    if payload.tickets > event.seats_available:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "insufficient_seats", "message": "Not enough seats are available."},
        )

    total_price = (event.ticket_price * payload.tickets).quantize(Decimal("0.01"))
    event.seats_available -= payload.tickets
    booking = Booking(
        user_id=user.id,
        event_id=event.id,
        tickets=payload.tickets,
        total_price=total_price,
    )
    session.add(booking)
    session.commit()
    session.refresh(booking)
    return booking
