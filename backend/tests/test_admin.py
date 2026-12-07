from httpx import AsyncClient

from tests.conftest import create_user, login

MOCK_VOICE = "uz-UZ-MockNeural"


async def test_non_admin_forbidden(
    client: AsyncClient,
    user_token: str,
) -> None:
    response = await client.get(
        "/api/v1/admin/users",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "forbidden"


async def test_list_users(client: AsyncClient, admin_token: str) -> None:
    response = await client.get(
        "/api/v1/admin/users",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert body["items"][0]["email"] == "admin@example.com"


async def test_create_and_update_user(
    client: AsyncClient,
    admin_token: str,
) -> None:
    created = await client.post(
        "/api/v1/admin/users",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "email": "created@example.com",
            "password": "createdpass123",
            "role": "user",
            "daily_char_limit": 50,
        },
    )
    assert created.status_code == 201, created.text
    user_id = created.json()["id"]
    assert created.json()["daily_char_limit"] == 50

    duplicate = await client.post(
        "/api/v1/admin/users",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "email": "created@example.com",
            "password": "createdpass123",
        },
    )
    assert duplicate.status_code == 422

    updated = await client.patch(
        f"/api/v1/admin/users/{user_id}",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"is_active": False, "daily_char_limit": 10, "role": "admin"},
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["is_active"] is False
    assert updated.json()["daily_char_limit"] == 10
    assert updated.json()["role"] == "admin"

    blocked = await client.post(
        "/api/v1/auth/login",
        json={"email": "created@example.com", "password": "createdpass123"},
    )
    assert blocked.status_code == 403

    cleared = await client.patch(
        f"/api/v1/admin/users/{user_id}",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"daily_char_limit": None},
    )
    assert cleared.status_code == 200
    assert cleared.json()["daily_char_limit"] is None


async def test_update_missing_user(
    client: AsyncClient,
    admin_token: str,
) -> None:
    response = await client.patch(
        "/api/v1/admin/users/00000000-0000-0000-0000-000000000000",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"is_active": False},
    )
    assert response.status_code == 404


async def test_stats(client: AsyncClient, admin_token: str) -> None:
    tts = await client.post(
        "/api/v1/tts",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"text": "Statistika sinovi", "voice": MOCK_VOICE},
    )
    assert tts.status_code == 200

    response = await client.get(
        "/api/v1/admin/stats?days=7",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["days"] == 7
    assert len(body["daily"]) == 7
    assert body["top_voices"][0]["voice"] == MOCK_VOICE
    assert body["top_users"][0]["email"] == "admin@example.com"


async def test_stats_requires_admin(
    client: AsyncClient,
    user_token: str,
) -> None:
    response = await client.get(
        "/api/v1/admin/stats",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert response.status_code == 403


async def test_login_after_admin_create(
    client: AsyncClient,
    admin_token: str,
) -> None:
    await create_user(email="second@example.com")
    token = await login(client, "second@example.com")
    me = await client.get(
        "/api/v1/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me.status_code == 200
