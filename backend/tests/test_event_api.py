from datetime import datetime, timedelta, timezone
from uuid import uuid4


def _event_payload(**overrides) -> dict:
    payload = {
        "event_code": f" evt-{uuid4().hex[:8]} ",
        "title": "Test Concert",
        "description": "A concert for API tests",
        "starts_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
        "seats_available": 10,
        "ticket_price": "25.50",
    }
    payload.update(overrides)
    return payload


def _register_user(client) -> tuple[dict[str, str], str]:
    credentials = {
        "email": f"user-{uuid4().hex}@example.test",
        "password": "valid-test-password",
        "name": "Test User",
    }
    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201
    login = client.post(
        "/auth/login",
        json={"email": credentials["email"], "password": credentials["password"]},
    )
    assert login.status_code == 200
    return credentials, login.json()["access_token"]


def _admin_headers(client, db_session, seed_admin_function) -> dict[str, str]:
    credentials = {
        "email": f"admin-{uuid4().hex}@example.test",
        "password": "valid-admin-password",
        "name": "Test Admin",
    }
    seed_admin_function(db_session, **credentials)
    login = client.post(
        "/auth/login",
        json={"email": credentials["email"], "password": credentials["password"]},
    )
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_event_list_is_public_and_returns_a_list(client) -> None:
    response = client.get("/events")

    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_event_creation_requires_authentication(client) -> None:
    response = client.post("/events", json=_event_payload())

    assert response.status_code == 401
    assert set(response.json()) == {"error"}
    assert set(response.json()["error"]) == {"code", "message"}


def test_regular_user_cannot_create_event(client) -> None:
    _, token = _register_user(client)

    response = client.post(
        "/events",
        json=_event_payload(),
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert set(response.json()) == {"error"}
    assert set(response.json()["error"]) == {"code", "message"}


def test_admin_can_create_event_and_code_is_normalized(
    client, db_session, seed_admin_function
) -> None:
    headers = _admin_headers(client, db_session, seed_admin_function)
    payload = _event_payload()

    response = client.post("/events", json=payload, headers=headers)

    assert response.status_code == 201
    event = response.json()
    assert event["event_code"] == payload["event_code"].strip().upper()
    assert event["seats_available"] == payload["seats_available"]
    assert event["ticket_price"] == "25.50"


def test_admin_can_update_event_without_put_overwriting_seats(
    client, db_session, seed_admin_function
) -> None:
    headers = _admin_headers(client, db_session, seed_admin_function)
    creation = client.post("/events", json=_event_payload(), headers=headers)
    assert creation.status_code == 201
    event = creation.json()

    response = client.put(
        f"/events/{event['id']}",
        json={
            "event_code": event["event_code"],
            "title": "Updated Test Concert",
            "description": "Updated description",
            "starts_at": event["starts_at"],
            "seats_available": 99,
            "ticket_price": "30.00",
        },
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["title"] == "Updated Test Concert"
    assert response.json()["seats_available"] == 10


def test_admin_add_seats_increases_available_seat_count(
    client, db_session, seed_admin_function
) -> None:
    headers = _admin_headers(client, db_session, seed_admin_function)
    creation = client.post("/events", json=_event_payload(), headers=headers)
    assert creation.status_code == 201
    event = creation.json()

    response = client.post(
        f"/events/{event['id']}/add-seats",
        json={"seats": 5},
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["seats_available"] == 15


def test_admin_can_delete_an_event(client, db_session, seed_admin_function) -> None:
    headers = _admin_headers(client, db_session, seed_admin_function)
    creation = client.post("/events", json=_event_payload(), headers=headers)
    assert creation.status_code == 201
    event = creation.json()

    response = client.delete(f"/events/{event['id']}", headers=headers)

    assert response.status_code == 204
    assert client.get(f"/events/{event['id']}").status_code == 404