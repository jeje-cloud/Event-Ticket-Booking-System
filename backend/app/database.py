import os
from collections.abc import Generator

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


_DEFAULT_DATABASE_URL = (
    "postgresql+psycopg://event_app:local_dev_password@127.0.0.1:5432/event_booking"
)


def _get_database_url() -> str:
    load_dotenv()
    raw_url = os.getenv("DATABASE_URL", _DEFAULT_DATABASE_URL).strip()
    if not raw_url:
        raise ValueError("DATABASE_URL must not be empty")

    try:
        url: URL = make_url(raw_url)
    except (ArgumentError, TypeError) as error:
        raise ValueError("DATABASE_URL must be a valid SQLAlchemy database URL") from error

    if url.drivername not in {"postgresql", "postgresql+psycopg"}:
        raise ValueError("DATABASE_URL must use PostgreSQL (postgresql+psycopg)")
    if not url.database:
        raise ValueError("DATABASE_URL must include a database name")

    # This project depends on psycopg 3, so normalize bare PostgreSQL URLs to it.
    if url.drivername == "postgresql":
        url = url.set(drivername="postgresql+psycopg")
    return url.render_as_string(hide_password=False)


DATABASE_URL = _get_database_url()

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    with SessionLocal() as session:
        yield session