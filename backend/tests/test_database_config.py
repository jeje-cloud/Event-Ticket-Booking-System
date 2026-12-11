import pytest

from app.database import _get_database_url


@pytest.mark.parametrize(
    "raw_url",
    [
        "",
        "sqlite:///not-postgres.db",
        "postgresql+psycopg://user:password@localhost",
    ],
)
def test_database_url_rejects_invalid_values(monkeypatch, raw_url: str) -> None:
    monkeypatch.setenv("DATABASE_URL", raw_url)

    with pytest.raises(ValueError, match="DATABASE_URL"):
        _get_database_url()


def test_database_url_normalizes_postgres_driver_and_preserves_escaped_password(
    monkeypatch,
) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:p%40ss@localhost/appdb")

    result = _get_database_url()

    assert result == "postgresql+psycopg://user:p%40ss@localhost/appdb"
