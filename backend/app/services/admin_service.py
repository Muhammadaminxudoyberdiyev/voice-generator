from uuid import UUID

from anyio import to_thread
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import security
from app.core.errors import AppError
from app.models.user import User
from app.repositories import user_repository


async def list_users(
    db: AsyncSession,
    *,
    limit: int,
    offset: int,
    query: str | None,
) -> tuple[list[User], int]:
    users = await user_repository.list_users(
        db,
        limit=limit,
        offset=offset,
        query=query,
    )
    total = await user_repository.count_users(db, query=query)
    return users, total


async def create_user(
    db: AsyncSession,
    *,
    email: str,
    password: str,
    role: str,
    daily_char_limit: int | None,
) -> User:
    if await user_repository.get_by_email(db, email) is not None:
        raise AppError(
            422,
            "validation_error",
            "Bu email allaqachon mavjud",
            {"email": email.strip().lower()},
        )

    password_hash = await to_thread.run_sync(security.hash_password, password)
    user = await user_repository.create(
        db,
        email=email,
        password_hash=password_hash,
        role=role,
        daily_char_limit=daily_char_limit,
    )
    await db.commit()
    return user


async def get_user(db: AsyncSession, user_id: UUID) -> User:
    user = await user_repository.get_by_id(db, user_id)
    if user is None:
        raise AppError(404, "not_found", "Foydalanuvchi topilmadi")
    return user


async def update_user(
    db: AsyncSession,
    *,
    user_id: UUID,
    changes: dict,
) -> User:
    user = await get_user(db, user_id)

    if "is_active" in changes and changes["is_active"] is not None:
        user.is_active = bool(changes["is_active"])
    if "daily_char_limit" in changes:
        user.daily_char_limit = changes["daily_char_limit"]
    if "role" in changes and changes["role"] is not None:
        user.role = changes["role"]
    if changes.get("password"):
        user.password_hash = await to_thread.run_sync(
            security.hash_password,
            changes["password"],
        )

    await db.commit()
    return user
