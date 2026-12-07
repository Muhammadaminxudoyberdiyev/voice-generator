"""Test va demo uchun TTS provider.

Audio o'rniga qisqa, lekin to'g'ri `audio/mpeg` baytlarini qaytaradi;
haqiqiy ovoz sintezi talab qilinmaydi. Subtitr vaqtlari so'z uzunligiga
qarab taxmin qilinadi.
"""

from collections.abc import AsyncIterator

from .base import TTSProvider, Voice
from .srt import WordTiming, build_srt

_MOCK_VOICES = [
    Voice(name="uz-UZ-MockNeural", locale="uz-UZ", gender="Female"),
    Voice(name="uz-UZ-MockNeural2", locale="uz-UZ", gender="Male"),
    Voice(name="en-US-MockNeural", locale="en-US", gender="Female"),
]

# ID3 sarlavhasi bilan boshlanadigan mayda, ammo MP3 sifatida taniladigan baytlar.
_MOCK_AUDIO = b"ID3\x04\x00\x00\x00\x00\x00\x00" + b"\xff\xfb\x90\x00" * 512


class MockProvider(TTSProvider):
    async def list_voices(self) -> list[Voice]:
        return list(_MOCK_VOICES)

    async def synthesize(
        self,
        *,
        text: str,
        voice: str,
        rate: int,
        pitch: int,
    ) -> AsyncIterator[bytes]:
        # Matn uzunligiga bog'liq bo'lmagan holda bir necha bo'lak.
        for offset in range(0, len(_MOCK_AUDIO), 1024):
            yield _MOCK_AUDIO[offset : offset + 1024]

    async def synthesize_subtitles(
        self,
        *,
        text: str,
        voice: str,
        rate: int,
        pitch: int,
    ) -> str:
        words: list[WordTiming] = []
        cursor = 0.0
        for token in text.split():
            duration = max(0.25, min(1.2, 0.22 + len(token) * 0.045))
            words.append(
                WordTiming(
                    start=cursor,
                    end=cursor + duration,
                    text=token,
                )
            )
            cursor += duration + 0.03
        return build_srt(words)
