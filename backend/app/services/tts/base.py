from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class Voice:
    name: str
    locale: str
    gender: str


class TTSProvider(ABC):
    @abstractmethod
    async def list_voices(self) -> list[Voice]:
        """Mavjud ovozlar ro'yxatini qaytaradi."""

    @abstractmethod
    def synthesize(
        self,
        *,
        text: str,
        voice: str,
        rate: int,
        pitch: int,
    ) -> AsyncIterator[bytes]:
        """MP3 audio bo'laklarini oqim sifatida qaytaradi."""

    @abstractmethod
    async def synthesize_subtitles(
        self,
        *,
        text: str,
        voice: str,
        rate: int,
        pitch: int,
    ) -> str:
        """So'z chegaralariga asoslangan .srt matnini qaytaradi."""
