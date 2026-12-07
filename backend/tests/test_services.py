from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select, update

from app.models.usage_log import UsageLog
from app.services import tts
from tests.conftest import create_user


def test_chunker_short_text() -> None:
    assert tts.split_text("Salom dunyo") == ["Salom dunyo"]


def test_chunker_splits_long_text() -> None:
    text = ("Bu gap chunker sinovi uchun. " * 50).strip()
    chunks = tts.split_text(text, max_chars=100)
    assert len(chunks) > 1
    assert all(len(chunk) <= 100 for chunk in chunks)


def test_chunker_hard_split() -> None:
    text = "a" * 250
    chunks = tts.split_text(text, max_chars=100)
    assert [len(chunk) for chunk in chunks] == [100, 100, 50]


def test_chunker_keeps_words() -> None:
    text = ("Salom dunyo. " * 30).strip()
    chunks = tts.split_text(text, max_chars=80)
    assert " ".join(chunks) == text


async def test_cleanup_deletes_only_old_logs(db_session) -> None:
    from app.repositories import usage_log_repository

    user = await create_user(email="cleanup@example.com")
    now = datetime.now(UTC)

    old_log = UsageLog(
        user_id=user.id,
        voice="mock",
        locale="uz-UZ",
        chars=10,
        rate=0,
        pitch=0,
        status="ok",
    )
    new_log = UsageLog(
        user_id=user.id,
        voice="mock",
        locale="uz-UZ",
        chars=20,
        rate=0,
        pitch=0,
        status="ok",
    )
    db_session.add_all([old_log, new_log])
    await db_session.commit()

    await db_session.execute(
        update(UsageLog)
        .where(UsageLog.id == old_log.id)
        .values(created_at=now - timedelta(days=200))
    )
    await db_session.commit()

    deleted = await usage_log_repository.delete_before(
        db_session,
        before=now - timedelta(days=180),
    )
    await db_session.commit()

    remaining = await db_session.scalar(select(func.count()).select_from(UsageLog))
    assert deleted == 1
    assert remaining == 1


@pytest.mark.parametrize(
    ("text", "words"),
    [
        ("Salom dunyo", 2),
        ("Bir ikki uch to'rt besh", 5),
    ],
)
async def test_mock_subtitles(text: str, words: int) -> None:
    _, srt = await tts.build_subtitles(
        text=text,
        voice_name="uz-UZ-MockNeural",
        rate=0,
        pitch=0,
    )
    lines = srt.strip().splitlines()
    assert lines[0] == "1"
    assert "-->" in lines[1]
    assert len(lines) >= 3
    assert len(srt.split("\n\n")) == max(1, (words + 6) // 7)
