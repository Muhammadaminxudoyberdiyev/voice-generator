from datetime import UTC, datetime, time, timedelta
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories import usage_log_repository


async def record_usage(
    db: AsyncSession,
    *,
    user_id: UUID,
    voice: str,
    locale: str,
    chars: int,
    rate: int,
    pitch: int,
    status: str,
    duration_ms: int | None,
) -> None:
    await usage_log_repository.create(
        db,
        user_id=user_id,
        voice=voice,
        locale=locale,
        chars=chars,
        rate=rate,
        pitch=pitch,
        status=status,
        duration_ms=duration_ms,
    )
    await db.commit()


def _start_of(days: int) -> datetime:
    today = datetime.now(UTC).date()
    first_day = today - timedelta(days=days - 1)
    return datetime.combine(first_day, time.min, tzinfo=UTC)


async def get_admin_stats(
    db: AsyncSession,
    *,
    days: int,
    limit: int,
) -> dict:
    since = _start_of(days)
    daily_rows = await usage_log_repository.daily_stats(db, since=since)
    voices = await usage_log_repository.top_voices(
        db,
        since=since,
        limit=limit,
    )
    users = await usage_log_repository.top_users(
        db,
        since=since,
        limit=limit,
    )

    by_day = {row[0]: row for row in daily_rows}
    first_day = since.date()
    daily = []
    for offset in range(days):
        day = first_day + timedelta(days=offset)
        row = by_day.get(day)
        daily.append(
            {
                "date": day,
                "requests": row[1] if row else 0,
                "chars": row[2] if row else 0,
            }
        )

    return {
        "days": days,
        "daily": daily,
        "top_voices": [
            {"voice": voice, "requests": requests, "chars": chars}
            for voice, requests, chars in voices
        ],
        "top_users": [
            {
                "user_id": user_id,
                "email": email,
                "requests": requests,
                "chars": chars,
            }
            for user_id, email, requests, chars in users
        ],
    }
