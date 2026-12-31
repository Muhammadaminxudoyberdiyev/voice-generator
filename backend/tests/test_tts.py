import asyncio

from httpx import AsyncClient
from sqlalchemy import select

from app.models.usage_log import UsageLog
from tests.conftest import create_user, login

MOCK_VOICE = "uz-UZ-MockNeural"


async def _usage_count() -> int:
    from app.db.session import async_session_factory

    await asyncio.sleep(0.05)
    async with async_session_factory() as db:
        rows = await db.scalars(select(UsageLog))
        return len(list(rows))


async def test_voices(client: AsyncClient, user_token: str) -> None:
    response = await client.get(
        "/api/v1/tts/voices",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert response.status_code == 200
    names = [voice["name"] for voice in response.json()]
    assert MOCK_VOICE in names


async def test_voices_locale_filter(client: AsyncClient, user_token: str) -> None:
    response = await client.get(
        "/api/v1/tts/voices?locale=uz-UZ",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert response.status_code == 200
    assert response.json()
    assert all(voice["locale"] == "uz-UZ" for voice in response.json())


async def test_synthesize(client: AsyncClient, user_token: str) -> None:
    response = await client.post(
        "/api/v1/tts",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"text": "Salom dunyo", "voice": MOCK_VOICE},
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/mpeg"
    assert response.content.startswith(b"ID3")
    assert await _usage_count() == 1


async def test_synthesize_invalid_voice(
    client: AsyncClient,
    user_token: str,
) -> None:
    response = await client.post(
        "/api/v1/tts",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"text": "Salom", "voice": "not-a-real-voice"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"
    assert await _usage_count() == 1


async def test_synthesize_validation(client: AsyncClient, user_token: str) -> None:
    response = await client.post(
        "/api/v1/tts",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"text": "", "voice": MOCK_VOICE},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


async def test_quota_exceeded(client: AsyncClient) -> None:
    await create_user(email="limited@example.com", daily_char_limit=5)
    token = await login(client, "limited@example.com")

    response = await client.post(
        "/api/v1/tts",
        headers={"Authorization": f"Bearer {token}"},
        json={"text": "Bu matn limitdan uzun", "voice": MOCK_VOICE},
    )
    assert response.status_code == 429
    body = response.json()["error"]
    assert body["code"] == "quota_exceeded"
    assert body["details"]["limit"] == 5


async def test_subtitles(client: AsyncClient, user_token: str) -> None:
    response = await client.post(
        "/api/v1/tts/subtitles",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"text": "Salom dunyo. Bu subtitr sinovi.", "voice": MOCK_VOICE},
    )
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/x-subrip")
    assert "-->" in response.text
    assert "Salom" in response.text
    assert await _usage_count() == 1


async def test_subtitles_invalid_voice(
    client: AsyncClient,
    user_token: str,
) -> None:
    response = await client.post(
        "/api/v1/tts/subtitles",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"text": "Salom", "voice": "nope"},
    )
    assert response.status_code == 422


async def test_voice_sample(client: AsyncClient, user_token: str) -> None:
    headers = {"Authorization": f"Bearer {user_token}"}
    response = await client.get(
        f"/api/v1/tts/voices/{MOCK_VOICE}/sample",
        headers=headers,
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/mpeg"
    assert response.content.startswith(b"ID3")

    # Ikkinchi so'rov keshadan keladi.
    again = await client.get(
        f"/api/v1/tts/voices/{MOCK_VOICE}/sample",
        headers=headers,
    )
    assert again.status_code == 200
    assert again.content == response.content
    assert await _usage_count() == 0


async def test_voice_sample_invalid_voice(
    client: AsyncClient,
    user_token: str,
) -> None:
    response = await client.get(
        "/api/v1/tts/voices/not-a-real-voice/sample",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


async def test_voice_sample_requires_auth(client: AsyncClient) -> None:
    response = await client.get(f"/api/v1/tts/voices/{MOCK_VOICE}/sample")
    assert response.status_code == 401


async def test_tts_requires_auth(client: AsyncClient) -> None:
    response = await client.post(
        "/api/v1/tts",
        json={"text": "Salom", "voice": MOCK_VOICE},
    )
    assert response.status_code == 401
