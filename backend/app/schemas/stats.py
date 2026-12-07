from datetime import date
from uuid import UUID

from pydantic import BaseModel


class DailyStat(BaseModel):
    date: date
    requests: int
    chars: int


class VoiceStat(BaseModel):
    voice: str
    requests: int
    chars: int


class TopUserStat(BaseModel):
    user_id: UUID
    email: str
    requests: int
    chars: int


class AdminStats(BaseModel):
    days: int
    daily: list[DailyStat]
    top_voices: list[VoiceStat]
    top_users: list[TopUserStat]
