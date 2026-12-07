import asyncio
import json
import logging
import time

from redis.asyncio import Redis
from redis.exceptions import RedisError

from .base import TTSProvider, Voice

logger = logging.getLogger(__name__)

_CACHE_KEY = "tts:voices"


class VoicesCache:
    """Ovozlar ro'yxati keshi.

    `redis_url` berilmasa, jarayon ichidagi xotira ishlatiladi. Redis
    mavjud bo'lmasa yoki xato qaytarsa, ilova ishlashda davom etadi va
    faqat log yoziladi.
    """

    def __init__(
        self,
        provider: TTSProvider,
        *,
        ttl_seconds: int,
        redis_url: str = "",
    ) -> None:
        self._provider = provider
        self._ttl_seconds = ttl_seconds
        self._redis: Redis | None = (
            Redis.from_url(redis_url, decode_responses=True) if redis_url else None
        )
        self._voices: list[Voice] | None = None
        self._expires_at = 0.0
        self._lock = asyncio.Lock()

    async def get_voices(self) -> list[Voice]:
        now = time.monotonic()
        if self._voices is not None and now < self._expires_at:
            return self._voices

        async with self._lock:
            now = time.monotonic()
            if self._voices is not None and now < self._expires_at:
                return self._voices

            cached = await self._read_redis()
            if cached is not None:
                self._voices = cached
                self._expires_at = time.monotonic() + self._ttl_seconds
                return cached

            voices = await self._provider.list_voices()
            self._voices = voices
            self._expires_at = time.monotonic() + self._ttl_seconds
            await self._write_redis(voices)
            return voices

    async def get_voice(self, name: str) -> Voice | None:
        voices = await self.get_voices()
        name_lower = name.lower()
        for voice in voices:
            if voice.name.lower() == name_lower:
                return voice
        return None

    def clear(self) -> None:
        self._voices = None
        self._expires_at = 0.0

    async def _read_redis(self) -> list[Voice] | None:
        if self._redis is None:
            return None
        try:
            raw = await self._redis.get(_CACHE_KEY)
        except RedisError as exc:
            logger.warning("Redis'dan ovozlar o'qilmadi: %s", exc)
            return None
        if not raw:
            return None
        try:
            items = json.loads(raw)
            return [
                Voice(
                    name=item["name"],
                    locale=item["locale"],
                    gender=item.get("gender", ""),
                )
                for item in items
            ]
        except (ValueError, KeyError, TypeError):
            logger.warning("Redis'dagi ovozlar keshi buzilgan, qayta yoziladi")
            return None

    async def _write_redis(self, voices: list[Voice]) -> None:
        if self._redis is None:
            return
        payload = json.dumps(
            [
                {
                    "name": voice.name,
                    "locale": voice.locale,
                    "gender": voice.gender,
                }
                for voice in voices
            ],
            ensure_ascii=False,
        )
        try:
            await self._redis.set(_CACHE_KEY, payload, ex=self._ttl_seconds)
        except RedisError as exc:
            logger.warning("Redis'ga ovozlar yozilmadi: %s", exc)
