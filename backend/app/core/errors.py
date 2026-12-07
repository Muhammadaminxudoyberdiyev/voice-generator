import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)


class AppError(Exception):
    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        details: dict | None = None,
    ) -> None:
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details or {}
        super().__init__(message)


def _error_response(
    status_code: int,
    code: str,
    message: str,
    details: dict | None = None,
) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "error": {
                "code": code,
                "message": message,
                "details": details or {},
            }
        },
    )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
        return _error_response(
            exc.status_code,
            exc.code,
            exc.message,
            exc.details,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        # `input` va `ctx` qaytarilmaydi: parol kabi maxfiy maydonlar
        # javobga tushib qolmasligi kerak.
        errors = [
            {
                "loc": list(error.get("loc", ())),
                "msg": error.get("msg", ""),
                "type": error.get("type", ""),
            }
            for error in exc.errors()
        ]
        return _error_response(
            422,
            "validation_error",
            "So'rov ma'lumotlari noto'g'ri",
            {"errors": errors},
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(
        _: Request,
        exc: StarletteHTTPException,
    ) -> JSONResponse:
        codes = {
            401: "invalid_credentials",
            403: "forbidden",
            404: "not_found",
            405: "method_not_allowed",
        }
        detail = exc.detail if isinstance(exc.detail, str) else "Xatolik"
        return _error_response(
            exc.status_code,
            codes.get(exc.status_code, "http_error"),
            detail,
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("Kutilmagan xato", exc_info=exc)
        return _error_response(
            500,
            "internal_error",
            "Ichki server xatosi",
        )
