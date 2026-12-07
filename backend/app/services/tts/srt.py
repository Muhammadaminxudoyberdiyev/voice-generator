from dataclasses import dataclass

from app.core.errors import AppError


@dataclass(frozen=True, slots=True)
class WordTiming:
    start: float
    end: float
    text: str


def _timestamp(seconds: float) -> str:
    total_ms = max(0, int(round(seconds * 1000)))
    hours, remainder = divmod(total_ms, 3_600_000)
    minutes, remainder = divmod(remainder, 60_000)
    secs, millis = divmod(remainder, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"


def build_srt(
    words: list[WordTiming],
    *,
    max_chars: int = 42,
    max_words: int = 7,
) -> str:
    """So'z vaqtlaridan qisqa .srt bo'laklarini yasaydi.

    edge-tts WordBoundary hodisalari allaqachon so'z birligida keladi.
    Guruhlash uzun satrlarni va juda tez o'zgaradigan subtitrlarni oldini oladi.
    """
    if not words:
        raise AppError(
            503,
            "tts_unavailable",
            "Subtitr uchun vaqt ma'lumotlari olinmadi",
        )

    cues: list[str] = []
    group: list[WordTiming] = []
    group_chars = 0

    def flush() -> None:
        nonlocal group, group_chars
        if not group:
            return
        start = group[0].start
        end = max(group[-1].end, start + 0.4)
        lines = _wrap(" ".join(word.text for word in group))
        index = len(cues) + 1
        cues.append(f"{index}\n{_timestamp(start)} --> {_timestamp(end)}\n{lines}")
        group = []
        group_chars = 0

    for word in words:
        text = " ".join(word.text.split())
        if not text:
            continue
        extra = len(text) + (1 if group else 0)
        if group and (group_chars + extra > max_chars or len(group) >= max_words):
            flush()
        group.append(word)
        group_chars += extra

    flush()
    if not cues:
        raise AppError(
            503,
            "tts_unavailable",
            "Subtitr uchun vaqt ma'lumotlari olinmadi",
        )
    return "\n\n".join(cues) + "\n"


def _wrap(text: str, width: int = 42) -> str:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if current and len(candidate) > width:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    return "\n".join(lines)
