import argparse
import asyncio
import getpass
from datetime import UTC, datetime, timedelta

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import async_session_factory
from app.repositories import usage_log_repository, user_repository


async def _create_admin(email: str) -> int:
    email = email.strip().lower()

    async with async_session_factory() as db:
        existing = await user_repository.get_by_email(db, email)
        if existing is not None:
            print(f"Bu email allaqachon mavjud: {email}")
            return 1

        password = getpass.getpass("Parol: ")
        password_confirm = getpass.getpass("Parolni takrorlang: ")

        if not password:
            print("Parol bo'sh bo'lishi mumkin emas.")
            return 1
        if password != password_confirm:
            print("Parollar mos kelmadi.")
            return 1

        await user_repository.create(
            db,
            email=email,
            password_hash=hash_password(password),
            role="admin",
        )
        await db.commit()

    print(f"Admin yaratildi: {email}")
    return 0


async def _cleanup_usage(days: int | None) -> int:
    retention_days = days if days is not None else get_settings().usage_retention_days
    if retention_days < 1:
        print("Kunlar soni 1 dan kichik bo'lishi mumkin emas.")
        return 1

    cutoff = datetime.now(UTC) - timedelta(days=retention_days)
    async with async_session_factory() as db:
        deleted = await usage_log_repository.delete_before(db, before=cutoff)
        await db.commit()

    print(
        f"{cutoff.isoformat()} dan oldingi {deleted} ta usage_logs yozuvi o'chirildi."
    )
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    subparsers = parser.add_subparsers(dest="command", required=True)

    create_admin = subparsers.add_parser(
        "create-admin",
        help="Yangi admin foydalanuvchi yaratish",
    )
    create_admin.add_argument("--email", required=True)

    cleanup = subparsers.add_parser(
        "cleanup-usage",
        help="Eski usage_logs yozuvlarini o'chirish",
    )
    cleanup.add_argument(
        "--days",
        type=int,
        default=None,
        help="Saqlash muddati (default: USAGE_RETENTION_DAYS yoki 180)",
    )

    args = parser.parse_args()

    if args.command == "create-admin":
        raise SystemExit(asyncio.run(_create_admin(args.email)))
    if args.command == "cleanup-usage":
        raise SystemExit(asyncio.run(_cleanup_usage(args.days)))


if __name__ == "__main__":
    main()
