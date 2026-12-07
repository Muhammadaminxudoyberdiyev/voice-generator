from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from app.core.config import get_settings

_settings = get_settings()

limiter = Limiter(
    key_func=get_remote_address,
    storage_uri=_settings.redis_url or "memory://",
)


def user_or_ip_key(request: Request) -> str:
    user = getattr(request.state, "user", None)
    if user is not None:
        return f"user:{user.id}"
    return get_remote_address(request)


def register_rate_limit_handler(app: FastAPI) -> None:
    @app.exception_handler(RateLimitExceeded)
    async def handle_rate_limit(
        _: Request,
        __: RateLimitExceeded,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=429,
            content={
                "error": {
                    "code": "rate_limited",
                    "message": (
                        "So'rovlar soni cheklangan, birozdan so'ng qayta urinib ko'ring"
                    ),
                    "details": {},
                }
            },
        )
