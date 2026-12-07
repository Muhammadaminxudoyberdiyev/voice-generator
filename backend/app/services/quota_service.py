from datetime import UTC, datetime, time
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError
from app.models.user import User
from app.repositories import usage_log_repository


def effective_daily_limit(user: User) -> int:
    if user.daily_char_limit is not None:
        return user.daily_char_limit
    return get_settings().daily_char_limit


def _start_of_today_utc() -> datetime:
    now = datetime.now(UTC)
    return datetime.combine(now.date(), time.min, tzinfo=UTC)


async def get_used_today(db: AsyncSession, user_id: UUID) -> int:
    return await usage_log_repository.sum_chars_since(
        db,
        user_id=user_id,
        since=_start_of_today_utc(),
        status="ok",
    )


async def ensure_within_quota(
    db: AsyncSession,
    *,
    user: User,
    requested_chars: int,
) -> None:
    limit = effective_daily_limit(user)
    used = await get_used_today(db, user.id)

    if used + requested_chars > limit:
        raise AppError(
            429,
            "quota_exceeded",
            "Kunlik limit tugadi",
            {
                "used": used,
                "limit": limit,
                "requested": requested_chars,
            },
        )
