"""TTS provider tanlash va stream orkestratsiyasi.

Bu fayl `services/tts/` paketining kirish nuqtasi. Provider interfeysi
`base.py`, edge-tts implementatsiyasi `edge_provider.py`, matn bo'laklash
`chunker.py` va ovozlar keshi `voices_cache.py` da.
"""

import asyncio
import logging
import time
from collections.abc import AsyncIterator

from app.core.config import get_settings
from app.core.errors import AppError

from .base import TTSProvider, Voice
from .chunker import split_text
from .edge_provider import EdgeProvider
from .mock_provider import MockProvider
from .voices_cache import VoicesCache

logger = logging.getLogger(__name__)

VOICES_CACHE_TTL_SECONDS = 24 * 60 * 60
CHUNK_MAX_CHARS = 3000

_settings = get_settings()


def create_provider(name: str) -> TTSProvider:
    providers = {
        "edge": EdgeProvider,
        "mock": MockProvider,
    }
    provider_class = providers.get(name)
    if provider_class is None:
        raise ValueError(f"Noma'lum TTS_PROVIDER: {name}")
    return provider_class()


_provider = create_provider(_settings.tts_provider)
_voices_cache = VoicesCache(
    _provider,
    ttl_seconds=VOICES_CACHE_TTL_SECONDS,
    redis_url=_settings.redis_url,
)
_semaphore = asyncio.Semaphore(_settings.tts_max_concurrency)


class SynthesisStream:
    """Bitta TTS so'rovi uchun audio oqimi.

    Semaphore butun stream tugaguncha ushlab turiladi. `prepare()` birinchi
    audio bo'lagini oldindan oladi, shuning uchun Microsoft'dan kelgan xato
    response boshlanishidan oldin `tts_unavailable` ga aylanadi.
    """

    def __init__(
        self,
        *,
        provider: TTSProvider,
        text_chunks: list[str],
        voice: str,
        rate: int,
        pitch: int,
    ) -> None:
        self._provider = provider
        self._text_chunks = text_chunks
        self._voice = voice
        self._rate = rate
        self._pitch = pitch
        self._started_at = time.perf_counter()
        self._iterator = self._generate()
        self._first_chunk: bytes | None = None
        self._released = False
        self.status = "error"
        self.duration_ms: int | None = None

    async def prepare(self) -> None:
        try:
            self._first_chunk = await self._iterator.__anext__()
        except StopAsyncIteration as exc:
            raise AppError(
                503,
                "tts_unavailable",
                "TTS xizmati audio qaytarmadi",
            ) from exc
        except AppError:
            raise
        except Exception as exc:  # noqa: BLE001 - provider xatolari bir joyda
            raise AppError(
                503,
                "tts_unavailable",
                "TTS xizmati vaqtincha ishlamayapti",
            ) from exc

    def __aiter__(self) -> AsyncIterator[bytes]:
        return self

    async def __anext__(self) -> bytes:
        if self._first_chunk is not None:
            chunk = self._first_chunk
            self._first_chunk = None
            return chunk
        try:
            return await self._iterator.__anext__()
        except StopAsyncIteration:
            raise
        except Exception:
            # Response boshlanganidan keyin status kodni o'zgartirib bo'lmaydi.
            # Oqimni yakunlaymiz; usage_logs'ga "error" yoziladi.
            logger.exception("TTS stream xatosi")
            raise StopAsyncIteration from None

    async def aclose(self) -> None:
        """Mijoz uzilib qolsa, semaphore darhol bo'shatiladi."""
        await self._iterator.aclose()
        self._release()

    async def _generate(self) -> AsyncIterator[bytes]:
        try:
            for text_chunk in self._text_chunks:
                async for audio in self._provider.synthesize(
                    text=text_chunk,
                    voice=self._voice,
                    rate=self._rate,
                    pitch=self._pitch,
                ):
                    yield audio
            self.status = "ok"
        finally:
            self.duration_ms = int((time.perf_counter() - self._started_at) * 1000)
            self._release()

    def _release(self) -> None:
        if not self._released:
            self._released = True
            _semaphore.release()


async def list_voices(locale: str | None = None) -> list[Voice]:
    voices = await _voices_cache.get_voices()
    if locale:
        locale_lower = locale.lower()
        return [voice for voice in voices if voice.locale.lower() == locale_lower]
    return list(voices)


async def prepare_stream(
    *,
    text: str,
    voice_name: str,
    rate: int,
    pitch: int,
) -> tuple[Voice, SynthesisStream]:
    voice = await _voices_cache.get_voice(voice_name)
    if voice is None:
        raise AppError(
            422,
            "validation_error",
            "Tanlangan ovoz topilmadi",
            {"voice": voice_name},
        )

    text_chunks = split_text(text, max_chars=CHUNK_MAX_CHARS)
    await _semaphore.acquire()

    stream = SynthesisStream(
        provider=_provider,
        text_chunks=text_chunks,
        voice=voice.name,
        rate=rate,
        pitch=pitch,
    )
    await stream.prepare()
    return voice, stream


async def build_subtitles(
    *,
    text: str,
    voice_name: str,
    rate: int,
    pitch: int,
) -> tuple[Voice, str]:
    voice = await _voices_cache.get_voice(voice_name)
    if voice is None:
        raise AppError(
            422,
            "validation_error",
            "Tanlangan ovoz topilmadi",
            {"voice": voice_name},
        )

    await _semaphore.acquire()
    try:
        srt = await _provider.synthesize_subtitles(
            text=text,
            voice=voice.name,
            rate=rate,
            pitch=pitch,
        )
    except AppError:
        raise
    except Exception as exc:  # noqa: BLE001 - provider xatolari bir joyda
        logger.exception("Subtitr yaratishda xato")
        raise AppError(
            503,
            "tts_unavailable",
            "TTS xizmati vaqtincha ishlamayapti",
        ) from exc
    finally:
        _semaphore.release()

    return voice, srt
