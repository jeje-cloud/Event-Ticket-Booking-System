from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Booking, Event


def _create_event(db_session: Session, *, seats: int, ticket_price: Decimal) -> Event:
    event = Event(
        event_code=f"BOOK-{uuid4().hex[:12].upper()}",
        title="Ticket Booking Test Event",
        description="",
        starts_at=datetime.now(timezone.utc) + timedelta(days=30),
        seats_available=seats,
        ticket_price=ticket_price,
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)
    return event


def _register_and_login(client) -> str:
    credentials = {
        "email": f"booking-{uuid4().hex}@example.com",
        "password": "valid-test-password",
        "name": "Booking Test User",
    }
    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    login = client.post(
        "/auth/login",
        json={"email": credentials["email"], "password": credentials["password"]},
    )
    assert login.status_code == 200
    return login.json()["access_token"]


def _booking_count(db_session: Session, event_id: int) -> int:
    return db_session.scalar(
        select(func.count()).select_from(Booking).where(Booking.event_id == event_id)
    )


def test_authenticated_user_booking_reduces_seats_and_stores_total(
    client, db_session: Session
) -> None:
    event = _create_event(db_session, seats=8, ticket_price=Decimal("19.95"))
    token = _register_and_login(client)

    response = client.post(
        f"/events/{event.id}/bookings",
        json={"tickets": 3},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    booking_data = response.json()
    assert booking_data["event_id"] == event.id
    assert booking_data["tickets"] == 3
    assert Decimal(booking_data["total_price"]) == Decimal("59.85")

    db_session.refresh(event)
    booking = db_session.scalar(select(Booking).where(Booking.id == booking_data["id"]))
    assert event.seats_available == 5
    assert booking is not None
    assert booking.tickets == 3
    assert booking.total_price == Decimal("59.85")
    assert _booking_count(db_session, event.id) == 1


def test_unauthenticated_booking_is_rejected_without_side_effects(
    client, db_session: Session
) -> None:
    event = _create_event(db_session, seats=4, ticket_price=Decimal("12.00"))

    response = client.post(
        f"/events/{event.id}/bookings",
        json={"tickets": 1},
    )

    assert response.status_code == 401
    assert set(response.json()) == {"error"}
    db_session.refresh(event)
    assert event.seats_available == 4
    assert _booking_count(db_session, event.id) == 0


def test_booking_more_tickets_than_available_is_rejected_atomically(
    client, db_session: Session
) -> None:
    event = _create_event(db_session, seats=2, ticket_price=Decimal("7.50"))
    token = _register_and_login(client)

    response = client.post(
        f"/events/{event.id}/bookings",
        json={"tickets": 3},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 409
    db_session.refresh(event)
    assert event.seats_available == 2
    assert _booking_count(db_session, event.id) == 0


@pytest.mark.parametrize("tickets", [0, -1])
def test_invalid_ticket_quantities_are_rejected_without_partial_booking(
    client, db_session: Session, tickets: int
) -> None:
    event = _create_event(db_session, seats=5, ticket_price=Decimal("10.00"))
    token = _register_and_login(client)

    response = client.post(
        f"/events/{event.id}/bookings",
        json={"tickets": tickets},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422
    db_session.refresh(event)
    assert event.seats_available == 5
    assert _booking_count(db_session, event.id) == 0


def test_concurrent_bookings_do_not_overbook_last_available_seats(
    db_engine, client, db_session: Session
) -> None:
    event = _create_event(db_session, seats=3, ticket_price=Decimal("8.00"))
    token = _register_and_login(client)
    event_id = event.id

    from app.database import get_db
    from app.main import app
    from fastapi.testclient import TestClient

    def isolated_db_session():
        with Session(db_engine) as request_session:
            yield request_session

    previous_override = app.dependency_overrides.get(get_db)
    app.dependency_overrides[get_db] = isolated_db_session

    def attempt_booking() -> int:
        with TestClient(app) as concurrent_client:
            result = concurrent_client.post(
                f"/events/{event_id}/bookings",
                json={"tickets": 2},
                headers={"Authorization": f"Bearer {token}"},
            )
            return result.status_code

    try:
        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(lambda _: attempt_booking(), range(2)))
    finally:
        if previous_override is None:
            app.dependency_overrides.pop(get_db, None)
        else:
            app.dependency_overrides[get_db] = previous_override

    assert sorted(results) == [201, 409]

    with Session(db_engine) as verification_session:
        refreshed_event = verification_session.get(Event, event_id)
        booked_tickets = verification_session.scalar(
            select(func.coalesce(func.sum(Booking.tickets), 0)).where(
                Booking.event_id == event_id
            )
        )
        assert refreshed_event is not None
        assert refreshed_event.seats_available >= 0
        assert booked_tickets == 2
        assert refreshed_event.seats_available == 1
