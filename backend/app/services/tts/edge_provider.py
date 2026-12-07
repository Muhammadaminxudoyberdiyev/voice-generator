import asyncio
import logging
from collections.abc import AsyncIterator

import edge_tts

from app.core.errors import AppError

from .base import TTSProvider, Voice
from .srt import WordTiming, build_srt

logger = logging.getLogger(__name__)

_RETRY_DELAY_SECONDS = 0.5
# edge-tts vaqt birligi: 100 nanosekund.
_TICKS_PER_SECOND = 10_000_000


def _create_communicate(
    text: str,
    voice: str,
    *,
    rate: str,
    pitch: str,
) -> edge_tts.Communicate:
    """WordBoundary hodisalarini so'rab Communicate yaratadi.

    edge-tts 7.x'da standart `boundary` qiymati `SentenceBoundary`, shuning
    uchun subtitr uchun uni aniq ko'rsatamiz. Eski 6.x versiyalarida bu
    parametr yo'q, lekin ular har doim WordBoundary yuboradi.
    """
    try:
        return edge_tts.Communicate(
            text,
            voice,
            rate=rate,
            pitch=pitch,
            boundary="WordBoundary",
        )
    except TypeError:
        return edge_tts.Communicate(
            text,
            voice,
            rate=rate,
            pitch=pitch,
        )


class EdgeProvider(TTSProvider):
    async def list_voices(self) -> list[Voice]:
        try:
            raw_voices = await edge_tts.list_voices()
        except Exception as exc:  # noqa: BLE001 - tashqi xizmat xatosi
            logger.warning("edge-tts ovozlar ro'yxati olinmadi: %s", exc)
            raise AppError(
                503,
                "tts_unavailable",
                "TTS xizmati vaqtincha ishlamayapti",
            ) from exc

        voices: list[Voice] = []
        for item in raw_voices:
            name = item.get("ShortName")
            locale = item.get("Locale")
            if not name or not locale:
                continue
            voices.append(
                Voice(
                    name=name,
                    locale=locale,
                    gender=item.get("Gender", ""),
                )
            )
        return voices

    async def synthesize(
        self,
        *,
        text: str,
        voice: str,
        rate: int,
        pitch: int,
    ) -> AsyncIterator[bytes]:
        rate_value = f"{rate:+d}%"
        pitch_value = f"{pitch:+d}Hz"
        last_error: Exception | None = None

        for attempt in range(2):
            bytes_sent = False
            try:
                communicate = edge_tts.Communicate(
                    text,
                    voice,
                    rate=rate_value,
                    pitch=pitch_value,
                )
                async for chunk in communicate.stream():
                    if chunk.get("type") != "audio":
                        continue
                    data = chunk.get("data")
                    if data:
                        bytes_sent = True
                        yield data
                return
            except Exception as exc:  # noqa: BLE001 - tashqi xizmat xatosi
                last_error = exc
                logger.warning(
                    "edge-tts xatosi (urinish %s/2): %s",
                    attempt + 1,
                    exc,
                )
                if bytes_sent:
                    break
                if attempt == 0:
                    await asyncio.sleep(_RETRY_DELAY_SECONDS)

        raise AppError(
            503,
            "tts_unavailable",
            "TTS xizmati vaqtincha ishlamayapti",
        ) from last_error

    async def synthesize_subtitles(
        self,
        *,
        text: str,
        voice: str,
        rate: int,
        pitch: int,
    ) -> str:
        rate_value = f"{rate:+d}%"
        pitch_value = f"{pitch:+d}Hz"
        last_error: Exception | None = None

        for attempt in range(2):
            words: list[WordTiming] = []
            try:
                communicate = _create_communicate(
                    text,
                    voice,
                    rate=rate_value,
                    pitch=pitch_value,
                )
                async for chunk in communicate.stream():
                    if chunk.get("type") != "WordBoundary":
                        continue
                    word = " ".join(str(chunk.get("text", "")).split())
                    if not word:
                        continue
                    start = int(chunk.get("offset", 0)) / _TICKS_PER_SECOND
                    duration = int(chunk.get("duration", 0)) / _TICKS_PER_SECOND
                    words.append(
                        WordTiming(
                            start=start,
                            end=start + max(duration, 0.1),
                            text=word,
                        )
                    )
                if words:
                    return build_srt(words)
                last_error = RuntimeError("WordBoundary hodisalari kelmadi")
            except AppError:
                raise
            except Exception as exc:  # noqa: BLE001 - tashqi xizmat xatosi
                last_error = exc
                logger.warning(
                    "edge-tts subtitr xatosi (urinish %s/2): %s",
                    attempt + 1,
                    exc,
                )

            if attempt == 0:
                await asyncio.sleep(_RETRY_DELAY_SECONDS)

        raise AppError(
            503,
            "tts_unavailable",
            "TTS xizmati vaqtincha ishlamayapti",
        ) from last_error
