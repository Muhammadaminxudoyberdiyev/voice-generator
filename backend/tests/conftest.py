import asyncio
import os
from collections.abc import AsyncIterator

import asyncpg
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.engine import make_url

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+asyncpg://tts:tts@localhost:5432/tts_test",
)

# Muhit o'zgaruvchilari ilova import qilinishidan oldin o'rnatiladi.
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["ENVIRONMENT"] = "test"
os.environ["TTS_PROVIDER"] = "mock"
os.environ["JWT_SECRET"] = "test-secret-value-that-is-long-enough-123456"
os.environ["REGISTRATION_ENABLED"] = "true"
os.environ["INVITE_CODE"] = "test-invite"
os.environ["DAILY_CHAR_LIMIT"] = "1000"
os.environ["TTS_RATE_LIMIT"] = "10000/minute"
os.environ["TTS_PREVIEW_RATE_LIMIT"] = "10000/minute"
os.environ["LOGIN_RATE_LIMIT"] = "10000/minute"
os.environ["REDIS_URL"] = ""
os.environ["COOKIE_SECURE"] = "false"
os.environ["COOKIE_SAMESITE"] = "lax"

TEST_INVITE = "test-invite"
TEST_PASSWORD = "testpass123"


def _database_name() -> str:
    return make_url(TEST_DATABASE_URL).database or "tts_test"


async def _admin_connection():
    url = make_url(TEST_DATABASE_URL)
    return await asyncpg.connect(
        user=url.username,
        password=url.password,
        host=url.host,
        port=url.port or 5432,
        database="postgres",
    )


async def _create_database() -> None:
    name = _database_name()
    conn = await _admin_connection()
    try:
        await conn.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
        await conn.execute(f'CREATE DATABASE "{name}"')
    finally:
        await conn.close()


async def _drop_database() -> None:
    name = _database_name()
    conn = await _admin_connection()
    try:
        await conn.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
    finally:
        await conn.close()


async def _create_schema() -> None:
    import app.models  # noqa: F401 - metadata'ni to'ldiradi
    from app.db.base import Base
    from app.db.session import engine

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    await engine.dispose()


async def _dispose_engine() -> None:
    from app.db.session import engine

    await engine.dispose()


async def _truncate_tables() -> None:
    from app.db.session import engine

    async with engine.begin() as conn:
        await conn.execute(
            text("TRUNCATE usage_logs, refresh_tokens, users RESTART IDENTITY CASCADE")
        )


@pytest.fixture(scope="session", autouse=True)
def database() -> AsyncIterator[None]:
    asyncio.run(_create_database())
    asyncio.run(_create_schema())
    yield
    asyncio.run(_dispose_engine())
    asyncio.run(_drop_database())


@pytest.fixture(autouse=True)
async def clean_tables() -> AsyncIterator[None]:
    await _truncate_tables()
    yield


@pytest.fixture
async def client() -> AsyncIterator[AsyncClient]:
    from app.main import app

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as test_client:
        yield test_client


@pytest.fixture
async def db_session():
    from app.db.session import async_session_factory

    async with async_session_factory() as session:
        yield session


async def create_user(
    *,
    email: str,
    password: str = TEST_PASSWORD,
    role: str = "user",
    daily_char_limit: int | None = None,
):
    from app.core.security import hash_password
    from app.db.session import async_session_factory
    from app.repositories import user_repository

    async with async_session_factory() as db:
        user = await user_repository.create(
            db,
            email=email,
            password_hash=hash_password(password),
            role=role,
            daily_char_limit=daily_char_limit,
        )
        await db.commit()
        return user


async def login(client: AsyncClient, email: str, password: str = TEST_PASSWORD) -> str:
    response = await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


@pytest.fixture
async def user_token(client: AsyncClient) -> str:
    await create_user(email="user@example.com")
    return await login(client, "user@example.com")


@pytest.fixture
async def admin_token(client: AsyncClient) -> str:
    await create_user(email="admin@example.com", role="admin")
    return await login(client, "admin@example.com")
