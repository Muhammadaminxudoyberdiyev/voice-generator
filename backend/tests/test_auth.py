from httpx import AsyncClient

from app.core.config import get_settings
from tests.conftest import TEST_INVITE, TEST_PASSWORD, create_user, login


async def test_health(client: AsyncClient) -> None:
    response = await client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


async def test_health_ready(client: AsyncClient) -> None:
    response = await client.get("/api/v1/health/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


async def test_login_invalid_credentials(client: AsyncClient) -> None:
    await create_user(email="user@example.com")
    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "user@example.com", "password": "wrong-password"},
    )
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "invalid_credentials"


async def test_login_and_me(client: AsyncClient) -> None:
    await create_user(email="user@example.com", daily_char_limit=321)
    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "user@example.com", "password": TEST_PASSWORD},
    )
    assert response.status_code == 200
    assert "refresh_token" in client.cookies
    token = response.json()["access_token"]

    me = await client.get(
        "/api/v1/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me.status_code == 200
    body = me.json()
    assert body["email"] == "user@example.com"
    assert body["daily_char_limit"] == 321
    assert body["used_today"] == 0


async def test_refresh_rotation_and_old_token_rejected(client: AsyncClient) -> None:
    await create_user(email="user@example.com")
    await login(client, "user@example.com")
    old_refresh = client.cookies.get("refresh_token")
    assert old_refresh

    refreshed = await client.post("/api/v1/auth/refresh")
    assert refreshed.status_code == 200
    assert refreshed.json()["access_token"]
    new_refresh = client.cookies.get("refresh_token")
    assert new_refresh and new_refresh != old_refresh

    client.cookies.delete("refresh_token")
    client.cookies.set(
        "refresh_token",
        old_refresh,
        path="/api/v1/auth",
    )
    stale = await client.post("/api/v1/auth/refresh")
    assert stale.status_code == 401


async def test_logout_revokes_refresh(client: AsyncClient) -> None:
    await create_user(email="user@example.com")
    await login(client, "user@example.com")

    logout = await client.post("/api/v1/auth/logout")
    assert logout.status_code == 204
    assert "refresh_token" not in client.cookies

    refreshed = await client.post("/api/v1/auth/refresh")
    assert refreshed.status_code == 401


async def test_register_with_invite(client: AsyncClient) -> None:
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "new@example.com",
            "password": "newpassword123",
            "invite_code": TEST_INVITE,
        },
    )
    assert response.status_code == 200, response.text
    token = response.json()["access_token"]
    me = await client.get(
        "/api/v1/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me.status_code == 200
    assert me.json()["email"] == "new@example.com"
    assert me.json()["role"] == "user"


async def test_register_wrong_invite(client: AsyncClient) -> None:
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "new@example.com",
            "password": "newpassword123",
            "invite_code": "wrong",
        },
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "forbidden"


async def test_register_disabled(client: AsyncClient, monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "registration_enabled", False)
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "new@example.com",
            "password": "newpassword123",
            "invite_code": TEST_INVITE,
        },
    )
    assert response.status_code == 403


async def test_auth_config(client: AsyncClient) -> None:
    response = await client.get("/api/v1/auth/config")
    assert response.status_code == 200
    assert response.json() == {"registration_enabled": True}
