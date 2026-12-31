from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Umumiy
    environment: str = "dev"

    # Backend
    database_url: str
    jwt_secret: str
    access_token_minutes: int = 15
    refresh_token_days: int = 30
    cors_origins: str = "http://localhost:5173"
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    registration_enabled: bool = False
    invite_code: str = ""
    daily_char_limit: int = 20000
    tts_provider: str = "edge"
    tts_max_concurrency: int = 4
    tts_rate_limit: str = "10/minute"
    tts_preview_rate_limit: str = "60/minute"
    login_rate_limit: str = "5/minute"
    redis_url: str = ""
    usage_retention_days: int = 180

    @property
    def cors_origin_list(self) -> list[str]:
        return [
            origin.strip() for origin in self.cors_origins.split(",") if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    return Settings()
