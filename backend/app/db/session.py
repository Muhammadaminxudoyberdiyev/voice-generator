from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool

from app.core.config import get_settings

settings = get_settings()

# Testlarda har bir test o'z event loop'ida ishlaydi; pooled asyncpg
# ulanishlari loop'lar orasida ko'chirilmasligi uchun NullPool.
_engine_options: dict = {"pool_pre_ping": True}
if settings.environment == "test":
    _engine_options["poolclass"] = NullPool

engine = create_async_engine(settings.database_url, **_engine_options)

async_session_factory = async_sessionmaker(
    engine,
    expire_on_commit=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with async_session_factory() as session:
        yield session
