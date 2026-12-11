from sqlalchemy import func, select


def test_admin_seeding_is_idempotent(db_session, seed_admin_function) -> None:
    seed_admin = seed_admin_function
    email = "admin@example.test"

    first_admin = seed_admin(db_session, email=email, password="test-admin-password")
    first_id = first_admin.id

    second_admin = seed_admin(db_session, email=email, password="test-admin-password")

    from app.models import User

    admin_count = db_session.scalar(
        select(func.count()).select_from(User).where(User.email == email)
    )

    assert second_admin.id == first_id
    assert admin_count == 1
    assert first_admin.role == "admin"
    assert second_admin.role == "admin"