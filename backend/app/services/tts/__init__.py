"""TTS provider tanlash va stream orkestratsiyasi.

Bu fayl `services/tts/` paketining kirish nuqtasi. Provider interfeysi
`base.py`, edge-tts implementatsiyasi `edge_provider.py`, matn bo'laklash
`chunker.py` va ovozlar keshi `voices_cache.py` da.
"""

import asyncio
import logging
import time
from collections import OrderedDict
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
PREVIEW_CACHE_MAX = 150

# Test (namuna) ovoz matni: til kodiga qarab tanlanadi.
_PREVIEW_SAMPLE_TEXTS: dict[str, str] = {
    "uz": "Assalomu alaykum! Bu ovoz qanday yangrashini tinglab ko'ring.",
    "ru": "Здравствуйте! Послушайте, как звучит этот голос.",
    "en": "Hello! Listen to how this voice sounds.",
    "tr": "Merhaba! Bu sesin nasıl geldiğini dinleyin.",
    "kk": "Сәлеметсіз бе! Бұл дауыстың қалай естілетінін тыңдаңыз.",
    "ky": "Саламатсызбы! Бул үндүн кандай угулганын угуңуз.",
    "tg": "Салом! Овозро гӯш кунед.",
    "az": "Salam! Bu səsin necə səsləndiyini dinləyin.",
    "uk": "Привіт! Послухайте, як звучить цей голос.",
    "ar": "مرحبا! استمع إلى كيف يبدو هذا الصوت.",
    "fa": "سلام! گوش کنید که این صدا چگونه است.",
    "de": "Hallo! Hören Sie, wie diese Stimme klingt.",
    "fr": "Bonjour ! Écoutez comment sonne cette voix.",
    "es": "¡Hola! Escucha cómo suena esta voz.",
    "it": "Ciao! Ascolta come suona questa voce.",
    "pt": "Olá! Ouça como esta voz soa.",
    "nl": "Hallo! Luister hoe deze stem klinkt.",
    "pl": "Cześć! Posłuchaj, jak brzmi ten głos.",
    "ja": "こんにちは！この声の聞こえ方を確認してください。",
    "ko": "안녕하세요! 이 목소리가 어떻게 들리는지 확인해 보세요.",
    "zh": "你好！请听听这个声音的效果。",
    "hi": "नमस्ते! इस आवाज़ को सुनकर देखिए।",
    "ur": "سلام! سنیں یہ آواز کیسی لگتی ہے۔",
    "id": "Halo! Dengarkan bagaimana suara ini terdengar.",
    "ms": "Hai! Dengar bagaimana suara ini kedengaran.",
    "th": "สวัสดี! ฟังดูว่าสียงนี้เป็นอย่างไร",
    "vi": "Xin chào! Hãy nghe giọng này như thế nào.",
    "sv": "Hej! Lyssna på hur den här rösten låter.",
    "nb": "Hei! Hør hvordan denne stemmen høres ut.",
    "da": "Hej! Hør hvordan denne stemmen høres ud.",
    "fi": "Hei! Kuuntele miltä tämä ääni kuulostaa.",
    "cs": "Ahoj! Poslechněte si, jak tento hlas zní.",
    "ro": "Bună! Ascultă cum sună această voce.",
    "hu": "Szia! Hallgasd meg, hogyan szól ez a hang.",
    "el": "Γεια σας! Ακούστε πώς ακούγεται αυτή η φωνή.",
    "he": "שלום! הקשיבו איך נשמע הקול הזה.",
    "bn": "নমস্কার! এই কণ্ঠটি কেমন শোনায় তা শুনুন।",
    "ta": "வணக்கம்! இந்த குரல் எப்படி இருக்கிறது என்று கேளுங்கள்.",
    "te": "నమస్కారం! ఈ స్వరం ఎలా ఉందో వినండి.",
    "sw": "Habari! Sikiliza sauti hii inasikikaje.",
    "zu": "Sawubona! Lalela ukuthi leli zwi lizwakala kanjani.",
}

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

# Faqat test (namuna) ovozlar xotirada saqlanadi. Foydalanuvchi audiosi
# hech qayerda saqlanmaydi.
_preview_cache: OrderedDict[str, bytes] = OrderedDict()
_preview_pending: dict[str, asyncio.Future[bytes]] = {}


def preview_sample_text(locale: str) -> str:
    language = locale.split("-")[0].lower()
    return _PREVIEW_SAMPLE_TEXTS.get(language, _PREVIEW_SAMPLE_TEXTS["en"])


async def get_preview(voice_name: str) -> tuple[Voice, bytes]:
    """Ovoz uchun qisqa test audiosini qaytaradi (keschan)."""
    voice = await _voices_cache.get_voice(voice_name)
    if voice is None:
        raise AppError(
            422,
            "validation_error",
            "Tanlangan ovoz topilmadi",
            {"voice": voice_name},
        )

    cached = _preview_cache.get(voice.name)
    if cached is not None:
        _preview_cache.move_to_end(voice.name)
        return voice, cached

    pending = _preview_pending.get(voice.name)
    if pending is not None:
        return voice, await pending

    loop = asyncio.get_running_loop()
    future: asyncio.Future[bytes] = loop.create_future()
    _preview_pending[voice.name] = future
    try:
        text = preview_sample_text(voice.locale)
        await _semaphore.acquire()
        try:
            chunks: list[bytes] = []
            async for chunk in _provider.synthesize(
                text=text,
                voice=voice.name,
                rate=0,
                pitch=0,
            ):
                chunks.append(chunk)
        finally:
            _semaphore.release()

        audio = b"".join(chunks)
        if not audio:
            raise AppError(503, "tts_unavailable", "TTS xizmati audio qaytarmadi")

        _preview_cache[voice.name] = audio
        _preview_cache.move_to_end(voice.name)
        while len(_preview_cache) > PREVIEW_CACHE_MAX:
            _preview_cache.popitem(last=False)

        future.set_result(audio)
        return voice, audio
    except AppError as exc:
        if not future.done():
            future.set_exception(exc)
            future.exception()
        raise
    except Exception as exc:  # noqa: BLE001 - tashqi xizmat xatosi
        logger.exception("Test audio yaratishda xato")
        error = AppError(
            503,
            "tts_unavailable",
            "TTS xizmati vaqtincha ishlamayapti",
        )
        if not future.done():
            future.set_exception(error)
            future.exception()
        raise error from exc
    finally:
        _preview_pending.pop(voice.name, None)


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
