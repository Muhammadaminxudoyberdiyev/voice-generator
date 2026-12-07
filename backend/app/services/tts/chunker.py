import re

_SENTENCE_BOUNDARY = re.compile(r"(?<=[.!?…])\s+|\n+")


def _hard_split(text: str, max_chars: int) -> list[str]:
    return [text[index : index + max_chars] for index in range(0, len(text), max_chars)]


def split_text(text: str, max_chars: int = 3000) -> list[str]:
    """Matnni gap chegaralari bo'yicha `max_chars` dan katta bo'lmagan
    bo'laklarga ajratadi. Gap juda uzun bo'lsa, majburan bo'linadi.
    """
    text = text.strip()
    if not text:
        return []
    if len(text) <= max_chars:
        return [text]

    chunks: list[str] = []
    current = ""

    for part in _SENTENCE_BOUNDARY.split(text):
        part = part.strip()
        if not part:
            continue

        if len(part) > max_chars:
            if current:
                chunks.append(current)
                current = ""
            chunks.extend(_hard_split(part, max_chars))
            continue

        if not current:
            current = part
        elif len(current) + 1 + len(part) <= max_chars:
            current = f"{current} {part}"
        else:
            chunks.append(current)
            current = part

    if current:
        chunks.append(current)

    return chunks
