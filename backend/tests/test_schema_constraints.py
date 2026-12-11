from sqlalchemy import Numeric, UniqueConstraint


def _has_unique_constraint(table, column_name: str) -> bool:
    column = table.c[column_name]
    return column.unique is True or any(
        isinstance(constraint, UniqueConstraint)
        and tuple(constraint.columns.keys()) == (column_name,)
        for constraint in table.constraints
    )


def test_event_code_is_unique(schema_models) -> None:
    event_model, _ = schema_models

    assert _has_unique_constraint(event_model.__table__, "event_code")


def test_user_email_is_unique(schema_models) -> None:
    _, user_model = schema_models

    assert _has_unique_constraint(user_model.__table__, "email")


def test_event_price_is_numeric_10_2(schema_models) -> None:
    event_model, _ = schema_models
    price_type = event_model.__table__.c["price"].type

    assert isinstance(price_type, Numeric)
    assert price_type.precision == 10
    assert price_type.scale == 2


def test_event_start_time_is_timezone_aware(schema_models) -> None:
    event_model, _ = schema_models

    assert event_model.__table__.c["starts_at"].type.timezone is True