import os
from collections.abc import Mapping

from dotenv import load_dotenv
from pwdlib import PasswordHash
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import User


_password_hash = PasswordHash.recommended()


def seed_admin(
    session: Session,
    email: str | None = None,
    password: str | None = None,
    name: str | None = None,
    *,
    environ: Mapping[str, str] | None = None,
) -> User:
    """Ensure an admin account exists, using explicit arguments or ADMIN_* env vars.

    The caller owns the transaction and should commit or roll it back.
    """
    load_dotenv()
    settings = os.environ if environ is None else environ

    email = (email or settings.get("ADMIN_EMAIL", "")).strip().lower()
    password = password or settings.get("ADMIN_PASSWORD", "")
    name = (name or settings.get("ADMIN_NAME", "")).strip()

    if not email or not password or not name:
        raise ValueError("Admin email, password, and name must be provided explicitly or via ADMIN_* environment variables")

    admin = session.scalar(select(User).where(User.email == email))
    if admin is None:
        admin = User(
            email=email,
            name=name,
            password_hash=_password_hash.hash(password),
            role="admin",
        )
        session.add(admin)
    else:
        admin.role = "admin"

    session.flush()
    return admin