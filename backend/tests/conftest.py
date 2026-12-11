"""PostgreSQL-only fixtures for schema and seeding integration tests.

These fixtures reset ORM-managed tables, so TEST_DATABASE_URL must point to a
dedicated database whose name contains "test".
"""

import os
from collections.abc import Iterator

import pytest


@pytest.fixture(scope="session")
def database_url() -> str:
    return os.environ.get(
        "TEST_DATABASE_URL",
        "postgresql+psycopg://event_app:local_dev_password@127.0.0.1:5432/event_booking_test",
    )


@pytest.fixture(scope="session")
def db_engine(database_url: str) -> Iterator[object]:
    from sqlalchemy import create_engine
    from sqlalchemy.engine import make_url

    from app.database import Base
    from app import models  # noqa: F401 — register model metadata

    database_name = make_url(database_url).database
    if not database_name or "test" not in database_name.lower():
        pytest.fail("TEST_DATABASE_URL must point to a dedicated database with 'test' in its name")

    engine = create_engine(database_url)
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture
def db_session(db_engine: object) -> Iterator[object]:
    from sqlalchemy.orm import Session

    with Session(db_engine) as session:
        yield session
        session.rollback()


@pytest.fixture
def client(db_session):
    from fastapi.testclient import TestClient

    from app.database import get_db
    from app.main import app

    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()


@pytest.fixture
def schema_models() -> tuple[type, type]:
    from app.models import Event, User

    return Event, User


@pytest.fixture
def seed_admin_function():
    from app.seed import seed_admin

    return seed_admin