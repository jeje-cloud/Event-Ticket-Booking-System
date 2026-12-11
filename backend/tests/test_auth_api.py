from uuid import uuid4


def _credentials() -> dict[str, str]:
    return {
        "email": f"user-{uuid4().hex}@example.test",
        "password": "valid-test-password",
        "name": "Test User",
    }


def test_registration_creates_user_role_by_default(client) -> None:
    credentials = _credentials()

    response = client.post("/auth/register", json=credentials)

    assert response.status_code == 201
    user = response.json()
    assert user["email"] == credentials["email"]
    assert user["name"] == credentials["name"]
    assert user["role"] == "user"
    assert "password_hash" not in user


def test_login_returns_bearer_access_token(client) -> None:
    credentials = _credentials()
    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    response = client.post(
        "/auth/login",
        json={"email": credentials["email"], "password": credentials["password"]},
    )

    assert response.status_code == 200
    assert response.json()["token_type"].lower() == "bearer"
    assert response.json()["access_token"]


def test_login_rejects_wrong_password(client) -> None:
    credentials = _credentials()
    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    response = client.post(
        "/auth/login",
        json={"email": credentials["email"], "password": "incorrect-password"},
    )

    assert response.status_code == 401
    assert set(response.json()) == {"error"}
    assert set(response.json()["error"]) == {"code", "message"}


def test_registration_rejects_duplicate_email(client) -> None:
    credentials = _credentials()
    first = client.post("/auth/register", json=credentials)
    assert first.status_code == 201

    duplicate = client.post("/auth/register", json=credentials)

    assert duplicate.status_code == 409
    assert set(duplicate.json()) == {"error"}
    assert set(duplicate.json()["error"]) == {"code", "message"}