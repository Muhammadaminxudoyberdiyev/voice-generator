from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import security
from app.core.errors import AppError
from app.db.session import get_db
from app.models.user import User
from app.repositories import user_repository

_bearer = HTTPBearer(auto_error=False)


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AppError(
            401,
            "invalid_credentials",
            "Avtorizatsiya talab qilinadi",
        )

    user_id = security.decode_access_token(credentials.credentials)
    user = await user_repository.get_by_id(db, user_id)
    if user is None:
        raise AppError(
            401,
            "invalid_credentials",
            "Foydalanuvchi topilmadi",
        )
    if not user.is_active:
        raise AppError(403, "forbidden", "Foydalanuvchi faol emas")

    request.state.user = user
    return user


async def require_admin(
    user: User = Depends(get_current_user),
) -> User:
    if user.role != "admin":
        raise AppError(403, "forbidden", "Admin huquqi talab qilinadi")
    return user
