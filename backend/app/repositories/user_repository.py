from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User


async def get_by_email(db: AsyncSession, email: str) -> User | None:
    stmt = select(User).where(func.lower(User.email) == email.strip().lower())
    return await db.scalar(stmt)


async def get_by_id(db: AsyncSession, user_id: UUID) -> User | None:
    return await db.get(User, user_id)


async def create(
    db: AsyncSession,
    *,
    email: str,
    password_hash: str,
    role: str = "user",
    daily_char_limit: int | None = None,
) -> User:
    user = User(
        email=email.strip().lower(),
        password_hash=password_hash,
        role=role,
        daily_char_limit=daily_char_limit,
    )
    db.add(user)
    await db.flush()
    return user


def _search_filter(query: str | None):
    if not query:
        return None
    return User.email.ilike(f"%{query.strip().lower()}%")


async def list_users(
    db: AsyncSession,
    *,
    limit: int,
    offset: int,
    query: str | None = None,
) -> list[User]:
    stmt = select(User).order_by(User.created_at.desc()).limit(limit).offset(offset)
    search = _search_filter(query)
    if search is not None:
        stmt = stmt.where(search)
    result = await db.scalars(stmt)
    return list(result)


async def count_users(db: AsyncSession, *, query: str | None = None) -> int:
    stmt = select(func.count()).select_from(User)
    search = _search_filter(query)
    if search is not None:
        stmt = stmt.where(search)
    return int(await db.scalar(stmt) or 0)
