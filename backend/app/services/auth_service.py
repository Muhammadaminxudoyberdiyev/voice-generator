import secrets
from datetime import UTC, datetime, timedelta

from anyio import to_thread
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import security
from app.core.config import get_settings
from app.core.errors import AppError
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.repositories import refresh_token_repository, user_repository

REFRESH_COOKIE_NAME = "refresh_token"
REFRESH_COOKIE_PATH = "/api/v1/auth"


async def authenticate(
    db: AsyncSession,
    *,
    email: str,
    password: str,
) -> User:
    user = await user_repository.get_by_email(db, email)
    password_ok = False
    if user is not None:
        password_ok = await to_thread.run_sync(
            security.verify_password,
            password,
            user.password_hash,
        )

    if user is None or not password_ok:
        raise AppError(
            401,
            "invalid_credentials",
            "Email yoki parol noto'g'ri",
        )

    if not user.is_active:
        raise AppError(403, "forbidden", "Foydalanuvchi faol emas")

    return user


async def _issue_session(
    db: AsyncSession,
    *,
    user: User,
    previous_token: RefreshToken | None = None,
) -> tuple[str, str]:
    settings = get_settings()
    now = datetime.now(UTC)

    if previous_token is not None:
        previous_token.revoked_at = now
        await db.flush()

    refresh_token = security.generate_refresh_token()
    await refresh_token_repository.create(
        db,
        user_id=user.id,
        token_hash=security.hash_refresh_token(refresh_token),
        expires_at=now + timedelta(days=settings.refresh_token_days),
    )
    await db.commit()

    return security.create_access_token(user.id), refresh_token


async def login(
    db: AsyncSession,
    *,
    email: str,
    password: str,
) -> tuple[str, str]:
    user = await authenticate(db, email=email, password=password)
    return await _issue_session(db, user=user)


async def register(
    db: AsyncSession,
    *,
    email: str,
    password: str,
    invite_code: str,
) -> tuple[str, str]:
    settings = get_settings()

    if not settings.registration_enabled:
        raise AppError(
            403,
            "forbidden",
            "Ro'yxatdan o'tish yopilgan",
        )

    expected = settings.invite_code
    if not expected or not secrets.compare_digest(invite_code, expected):
        raise AppError(
            403,
            "forbidden",
            "Invite kod noto'g'ri",
        )

    if await user_repository.get_by_email(db, email) is not None:
        raise AppError(
            422,
            "validation_error",
            "Bu email allaqachon ro'yxatdan o'tgan",
            {"email": email.strip().lower()},
        )

    password_hash = await to_thread.run_sync(security.hash_password, password)
    user = await user_repository.create(
        db,
        email=email,
        password_hash=password_hash,
        role="user",
    )
    return await _issue_session(db, user=user)


async def refresh(
    db: AsyncSession,
    *,
    refresh_token: str,
) -> tuple[str, str]:
    token = await refresh_token_repository.get_by_hash(
        db,
        security.hash_refresh_token(refresh_token),
    )
    now = datetime.now(UTC)

    if token is None or token.revoked_at is not None or token.expires_at <= now:
        raise AppError(
            401,
            "invalid_credentials",
            "Refresh token yaroqsiz",
        )

    user = await user_repository.get_by_id(db, token.user_id)
    if user is None:
        raise AppError(
            401,
            "invalid_credentials",
            "Refresh token yaroqsiz",
        )
    if not user.is_active:
        raise AppError(403, "forbidden", "Foydalanuvchi faol emas")

    return await _issue_session(db, user=user, previous_token=token)


async def logout(db: AsyncSession, *, refresh_token: str | None) -> None:
    if not refresh_token:
        return

    token = await refresh_token_repository.get_by_hash(
        db,
        security.hash_refresh_token(refresh_token),
    )
    if token is None or token.revoked_at is not None:
        return

    token.revoked_at = datetime.now(UTC)
    await db.commit()
