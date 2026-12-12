from decimal import Decimal
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from sqlalchemy.orm import Session

from app.models import Booking, Event


def _create_event(db_session: Session) -> Event:
    event = Event(
        event_code=f"LIST-{uuid4().hex[:10].upper()}",
        title="My Bookings Test Event",
        description="Event details for booking list tests",
        starts_at=datetime.now(timezone.utc) + timedelta(days=30),
        seats_available=20,
        ticket_price=Decimal("18.50"),
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)
    return event


def _register_and_login(client, *, name: str) -> tuple[str, dict[str, object]]:
    credentials = {
        "email": f"{name}-{uuid4().hex}@example.com",
        "password": "valid-test-password",
        "name": name,
    }
    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    login = client.post(
        "/auth/login",
        json={"email": credentials["email"], "password": credentials["password"]},
    )
    assert login.status_code == 200
    return login.json()["access_token"], registration.json()


def test_list_my_bookings_requires_authentication(client) -> None:
    response = client.get("/users/me/bookings")

    assert response.status_code == 401
    assert set(response.json()) == {"error"}


def test_list_my_bookings_returns_only_caller_bookings_with_event_info(
    client, db_session: Session
) -> None:
    event = _create_event(db_session)
    caller_token, caller = _register_and_login(client, name="Caller")
    other_token, other = _register_and_login(client, name="Other")

    caller_booking = Booking(
        user_id=int(caller["id"]),
        event_id=event.id,
        tickets=2,
        total_price=Decimal("37.00"),
    )
    other_booking = Booking(
        user_id=int(other["id"]),
        event_id=event.id,
        tickets=4,
        total_price=Decimal("74.00"),
    )
    db_session.add_all([caller_booking, other_booking])
    db_session.commit()
    db_session.refresh(caller_booking)

    response = client.get(
        "/users/me/bookings",
        headers={"Authorization": f"Bearer {caller_token}"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert isinstance(payload, list)
    assert len(payload) == 1

    booking = payload[0]
    assert booking["id"] == caller_booking.id
    assert booking["user_id"] == caller["id"]
    assert booking["event_id"] == event.id
    assert booking["tickets"] == 2
    assert Decimal(booking["total_price"]) == Decimal("37.00")
    assert booking["event"] == {
        "id": event.id,
        "event_code": event.event_code,
        "title": event.title,
        "starts_at": event.starts_at.isoformat().replace("+00:00", "Z"),
    }
