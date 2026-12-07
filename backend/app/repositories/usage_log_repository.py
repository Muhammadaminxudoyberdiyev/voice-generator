from datetime import date, datetime
from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.usage_log import UsageLog
from app.models.user import User


async def create(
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
) -> UsageLog:
    log = UsageLog(
        user_id=user_id,
        voice=voice,
        locale=locale,
        chars=chars,
        rate=rate,
        pitch=pitch,
        status=status,
        duration_ms=duration_ms,
    )
    db.add(log)
    await db.flush()
    return log


async def sum_chars_since(
    db: AsyncSession,
    *,
    user_id: UUID,
    since: datetime,
    status: str = "ok",
) -> int:
    stmt = select(func.coalesce(func.sum(UsageLog.chars), 0)).where(
        UsageLog.user_id == user_id,
        UsageLog.created_at >= since,
        UsageLog.status == status,
    )
    return int(await db.scalar(stmt) or 0)


async def delete_before(db: AsyncSession, *, before: datetime) -> int:
    stmt = delete(UsageLog).where(UsageLog.created_at < before)
    result = await db.execute(stmt)
    return int(result.rowcount or 0)


async def daily_stats(
    db: AsyncSession,
    *,
    since: datetime,
) -> list[tuple[date, int, int]]:
    day = func.date(UsageLog.created_at)
    stmt = (
        select(
            day,
            func.count(UsageLog.id),
            func.coalesce(func.sum(UsageLog.chars), 0),
        )
        .where(UsageLog.created_at >= since, UsageLog.status == "ok")
        .group_by(day)
        .order_by(day)
    )
    rows = await db.execute(stmt)
    return [(row[0], int(row[1]), int(row[2] or 0)) for row in rows]


async def top_voices(
    db: AsyncSession,
    *,
    since: datetime,
    limit: int,
) -> list[tuple[str, int, int]]:
    stmt = (
        select(
            UsageLog.voice,
            func.count(UsageLog.id),
            func.coalesce(func.sum(UsageLog.chars), 0),
        )
        .where(UsageLog.created_at >= since, UsageLog.status == "ok")
        .group_by(UsageLog.voice)
        .order_by(func.count(UsageLog.id).desc())
        .limit(limit)
    )
    rows = await db.execute(stmt)
    return [(row[0], int(row[1]), int(row[2] or 0)) for row in rows]


async def top_users(
    db: AsyncSession,
    *,
    since: datetime,
    limit: int,
) -> list[tuple[UUID, str, int, int]]:
    stmt = (
        select(
            User.id,
            User.email,
            func.count(UsageLog.id),
            func.coalesce(func.sum(UsageLog.chars), 0),
        )
        .join(UsageLog, UsageLog.user_id == User.id)
        .where(UsageLog.created_at >= since, UsageLog.status == "ok")
        .group_by(User.id, User.email)
        .order_by(func.coalesce(func.sum(UsageLog.chars), 0).desc())
        .limit(limit)
    )
    rows = await db.execute(stmt)
    return [(row[0], row[1], int(row[2]), int(row[3] or 0)) for row in rows]
