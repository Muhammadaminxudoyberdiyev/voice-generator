import logging
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.background import BackgroundTask

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.errors import AppError
from app.core.rate_limit import limiter, user_or_ip_key
from app.db.session import async_session_factory, get_db
from app.models.user import User
from app.schemas.tts import TTSRequest, VoiceOut
from app.services import quota_service, stats_service, tts
from app.services.tts import SynthesisStream

logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("/voices", response_model=list[VoiceOut])
async def list_voices(
    locale: str | None = None,
    _: User = Depends(get_current_user),
) -> list[VoiceOut]:
    voices = await tts.list_voices(locale)
    return [
        VoiceOut(name=voice.name, locale=voice.locale, gender=voice.gender)
        for voice in voices
    ]


async def _check_quota(
    payload: TTSRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    # Dependency sifatida bajariladi: auth -> kvota -> rate limit tartibi
    # uchun slowapi dekoratori ishga tushishidan oldin tekshiriladi.
    await quota_service.ensure_within_quota(
        db,
        user=user,
        requested_chars=len(payload.text),
    )


async def _write_usage(
    *,
    user_id: UUID,
    voice: str,
    locale: str,
    chars: int,
    rate: int,
    pitch: int,
    status: str,
    duration_ms: int | None,
) -> None:
    try:
        async with async_session_factory() as db:
            await stats_service.record_usage(
                db,
                user_id=user_id,
                voice=voice,
                locale=locale,
                chars=chars,
                rate=rate,
                pitch=pitch,
                status=status,
                duration_ms=duration_ms,
            )
    except Exception:  # noqa: BLE001 - log yozilmasa javob buzilmasin
        logger.exception("usage_logs yozishda xato")


async def _log_stream_usage(
    *,
    user_id: UUID,
    voice: str,
    locale: str,
    chars: int,
    rate: int,
    pitch: int,
    stream: SynthesisStream,
) -> None:
    await _write_usage(
        user_id=user_id,
        voice=voice,
        locale=locale,
        chars=chars,
        rate=rate,
        pitch=pitch,
        status=stream.status,
        duration_ms=stream.duration_ms,
    )


async def _record_error_usage(
    db: AsyncSession,
    *,
    user: User,
    payload: TTSRequest,
) -> None:
    try:
        await stats_service.record_usage(
            db,
            user_id=user.id,
            voice=payload.voice,
            locale="",
            chars=len(payload.text),
            rate=payload.rate,
            pitch=payload.pitch,
            status="error",
            duration_ms=None,
        )
    except Exception:  # noqa: BLE001 - asl xato yashirilmasin
        logger.exception("usage_logs yozishda xato")


@router.get("/voices/{voice_name}/sample")
@limiter.limit(get_settings().tts_preview_rate_limit, key_func=user_or_ip_key)
async def voice_sample(
    request: Request,
    voice_name: str,
    _: User = Depends(get_current_user),
) -> Response:
    _, audio = await tts.get_preview(voice_name)
    return Response(
        content=audio,
        media_type="audio/mpeg",
        headers={
            "Cache-Control": "private, max-age=86400",
            "Content-Disposition": 'inline; filename="sample.mp3"',
        },
    )


@router.post("/subtitles")
@limiter.limit(get_settings().tts_rate_limit, key_func=user_or_ip_key)
async def subtitles(
    request: Request,
    payload: TTSRequest,
    _: None = Depends(_check_quota),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    try:
        voice, srt = await tts.build_subtitles(
            text=payload.text,
            voice_name=payload.voice,
            rate=payload.rate,
            pitch=payload.pitch,
        )
    except AppError:
        await _record_error_usage(db, user=user, payload=payload)
        raise

    background = BackgroundTask(
        _write_usage,
        user_id=user.id,
        voice=voice.name,
        locale=voice.locale,
        chars=len(payload.text),
        rate=payload.rate,
        pitch=payload.pitch,
        status="ok",
        duration_ms=None,
    )
    return Response(
        content=srt,
        media_type="application/x-subrip; charset=utf-8",
        background=background,
        headers={
            "Content-Disposition": 'attachment; filename="subtitles.srt"',
        },
    )


@router.post("")
@limiter.limit(get_settings().tts_rate_limit, key_func=user_or_ip_key)
async def synthesize(
    request: Request,
    payload: TTSRequest,
    _: None = Depends(_check_quota),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> StreamingResponse:
    try:
        voice, stream = await tts.prepare_stream(
            text=payload.text,
            voice_name=payload.voice,
            rate=payload.rate,
            pitch=payload.pitch,
        )
    except AppError:
        await _record_error_usage(db, user=user, payload=payload)
        raise

    background = BackgroundTask(
        _log_stream_usage,
        user_id=user.id,
        voice=voice.name,
        locale=voice.locale,
        chars=len(payload.text),
        rate=payload.rate,
        pitch=payload.pitch,
        stream=stream,
    )

    return StreamingResponse(
        stream,
        media_type="audio/mpeg",
        background=background,
        headers={"Content-Disposition": 'inline; filename="speech.mp3"'},
    )
