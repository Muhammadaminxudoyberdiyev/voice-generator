from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_admin
from app.db.session import get_db
from app.models.user import User
from app.schemas.stats import AdminStats
from app.schemas.user import (
    AdminUserCreate,
    AdminUserList,
    AdminUserOut,
    AdminUserUpdate,
)
from app.services import admin_service, stats_service

router = APIRouter()


@router.get("/users", response_model=AdminUserList)
async def list_users(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    q: str | None = Query(default=None, max_length=320),
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminUserList:
    users, total = await admin_service.list_users(
        db,
        limit=limit,
        offset=offset,
        query=q,
    )
    return AdminUserList(
        items=[AdminUserOut.model_validate(user) for user in users],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post("/users", response_model=AdminUserOut, status_code=201)
async def create_user(
    payload: AdminUserCreate,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminUserOut:
    user = await admin_service.create_user(
        db,
        email=payload.email,
        password=payload.password,
        role=payload.role,
        daily_char_limit=payload.daily_char_limit,
    )
    return AdminUserOut.model_validate(user)


@router.patch("/users/{user_id}", response_model=AdminUserOut)
async def update_user(
    user_id: UUID,
    payload: AdminUserUpdate,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminUserOut:
    changes = payload.model_dump(exclude_unset=True)
    user = await admin_service.update_user(
        db,
        user_id=user_id,
        changes=changes,
    )
    return AdminUserOut.model_validate(user)


@router.get("/stats", response_model=AdminStats)
async def get_stats(
    days: int = Query(default=30, ge=1, le=365),
    limit: int = Query(default=10, ge=1, le=50),
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminStats:
    data = await stats_service.get_admin_stats(
        db,
        days=days,
        limit=limit,
    )
    return AdminStats.model_validate(data)
