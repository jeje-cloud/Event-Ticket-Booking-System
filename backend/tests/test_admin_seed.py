from sqlalchemy import func, select


def test_admin_seeding_is_idempotent(db_session, seed_admin_function) -> None:
    seed_admin = seed_admin_function
    email = "admin@example.test"

    first_admin = seed_admin(
        db_session, email=email, password="test-admin-password", name="Test Admin"
    )
    first_id = first_admin.id

    second_admin = seed_admin(
        db_session, email=email, password="test-admin-password", name="Test Admin"
    )

    from app.models import User

    admin_count = db_session.scalar(
        select(func.count()).select_from(User).where(User.email == email)
    )

    assert second_admin.id == first_id
    assert admin_count == 1
    assert first_admin.role == "admin"
    assert second_admin.role == "admin"


def test_admin_seeding_reads_environment_values(db_session, seed_admin_function) -> None:
    from pwdlib import PasswordHash

    admin = seed_admin_function(
        db_session,
        environ={
            "ADMIN_EMAIL": "configured-admin@example.test",
            "ADMIN_PASSWORD": "configured-test-password",
            "ADMIN_NAME": "Configured Admin",
        },
    )

    assert admin.email == "configured-admin@example.test"
    assert admin.name == "Configured Admin"
    assert admin.role == "admin"
    assert PasswordHash.recommended().verify("configured-test-password", admin.password_hash)