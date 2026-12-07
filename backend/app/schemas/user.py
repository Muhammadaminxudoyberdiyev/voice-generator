from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class MeResponse(BaseModel):
    id: UUID
    email: str
    role: str
    is_active: bool
    daily_char_limit: int
    used_today: int


class AdminUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    role: str
    is_active: bool
    daily_char_limit: int | None
    created_at: datetime


class AdminUserCreate(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=8, max_length=256)
    role: Literal["user", "admin"] = "user"
    daily_char_limit: int | None = Field(default=None, ge=1)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        value = value.strip().lower()
        local, _, domain = value.partition("@")
        if not local or not domain or "." not in domain:
            raise ValueError("Email formati noto'g'ri")
        return value


class AdminUserUpdate(BaseModel):
    is_active: bool | None = None
    daily_char_limit: int | None = Field(default=None, ge=1)
    role: Literal["user", "admin"] | None = None
    password: str | None = Field(default=None, min_length=8, max_length=256)


class AdminUserList(BaseModel):
    items: list[AdminUserOut]
    total: int
    limit: int
    offset: int
