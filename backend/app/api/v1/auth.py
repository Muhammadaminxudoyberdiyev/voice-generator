from fastapi import APIRouter, Cookie, Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.schemas.auth import (
    LoginRequest,
    RegisterConfig,
    RegisterRequest,
    TokenResponse,
)
from app.services import auth_service

router = APIRouter()


@router.get("/config", response_model=RegisterConfig)
async def auth_config() -> RegisterConfig:
    return RegisterConfig(
        registration_enabled=get_settings().registration_enabled,
    )


def _set_refresh_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=auth_service.REFRESH_COOKIE_NAME,
        value=token,
        max_age=settings.refresh_token_days * 24 * 60 * 60,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path=auth_service.REFRESH_COOKIE_PATH,
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key=auth_service.REFRESH_COOKIE_NAME,
        path=auth_service.REFRESH_COOKIE_PATH,
    )


@router.post("/login", response_model=TokenResponse)
@limiter.limit(get_settings().login_rate_limit)
async def login(
    request: Request,
    payload: LoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    access_token, refresh_token = await auth_service.login(
        db,
        email=payload.email,
        password=payload.password,
    )
    _set_refresh_cookie(response, refresh_token)
    return TokenResponse(access_token=access_token)


@router.post("/register", response_model=TokenResponse)
@limiter.limit(get_settings().login_rate_limit)
async def register(
    request: Request,
    payload: RegisterRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    access_token, refresh_token = await auth_service.register(
        db,
        email=payload.email,
        password=payload.password,
        invite_code=payload.invite_code,
    )
    _set_refresh_cookie(response, refresh_token)
    return TokenResponse(access_token=access_token)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(
    response: Response,
    refresh_token: str | None = Cookie(
        default=None,
        alias=auth_service.REFRESH_COOKIE_NAME,
    ),
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    if not refresh_token:
        raise AppError(
            401,
            "invalid_credentials",
            "Refresh token topilmadi",
        )

    try:
        access_token, new_refresh_token = await auth_service.refresh(
            db,
            refresh_token=refresh_token,
        )
    except AppError:
        _clear_refresh_cookie(response)
        raise

    _set_refresh_cookie(response, new_refresh_token)
    return TokenResponse(access_token=access_token)


@router.post("/logout", status_code=204)
async def logout(
    response: Response,
    refresh_token: str | None = Cookie(
        default=None,
        alias=auth_service.REFRESH_COOKIE_NAME,
    ),
    db: AsyncSession = Depends(get_db),
) -> Response:
    await auth_service.logout(db, refresh_token=refresh_token)
    _clear_refresh_cookie(response)
    response.status_code = 204
    return response
