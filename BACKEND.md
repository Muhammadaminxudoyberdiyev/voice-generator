# BACKEND.md — TTS API (FastAPI)

## Maqsad
ElevenLabs uslubidagi TTS web-ilovaning API'si. Matn → MP3 (stream). Audio **saqlanmaydi**. Serverda faqat foydalanuvchilar va statistika. ~50 foydalanuvchi, bepul hosting (kam RAM), lekin kod keyin katta mahsulotga o'sa oladigan bo'lsin.

## Stack
- Python 3.12, FastAPI, Uvicorn (prodda 1 worker), Pydantic v2 + pydantic-settings
- SQLAlchemy 2.0 (async) + asyncpg, Alembic (migratsiyasiz baza o'zgarmaydi)
- `edge-tts` (TTS dvigatel, **adapter orqasida**)
- Parol: argon2 (`pwdlib[argon2]`). Token: JWT (`pyjwt`)
- Rate limit: `slowapi` (in-memory; interfeys orqali keyin Redis'ga o'tadi)
- Test: pytest + pytest-asyncio + httpx. Lint/format: ruff. Typing: mypy (yengil)

## Papka tuzilmasi
```
backend/
├─ app/
│  ├─ main.py                 # create_app(), middleware, router'larni ulash
│  ├─ core/
│  │  ├─ config.py            # Settings (.env), bitta joyda
│  │  ├─ security.py          # hash, JWT yaratish/tekshirish
│  │  ├─ logging.py           # JSON log
│  │  ├─ errors.py            # AppError + global exception handler
│  │  └─ rate_limit.py
│  ├─ db/
│  │  ├─ session.py           # async engine, get_db dependency
│  │  └─ base.py              # DeclarativeBase
│  ├─ models/                 # SQLAlchemy: user.py, usage_log.py, refresh_token.py
│  ├─ schemas/                # Pydantic: auth.py, user.py, tts.py, stats.py
│  ├─ repositories/           # DB so'rovlari (faqat shu qatlam SQL biladi)
│  ├─ services/
│  │  ├─ auth_service.py
│  │  ├─ tts/
│  │  │  ├─ base.py           # TTSProvider (abstract): list_voices(), synthesize()
│  │  │  ├─ edge_provider.py  # edge-tts implementatsiyasi
│  │  │  ├─ chunker.py        # matnni gaplar bo'yicha bo'laklash
│  │  │  └─ voices_cache.py   # ovozlar ro'yxati keshi (TTL 24 soat)
│  │  ├─ quota_service.py     # kunlik belgi limiti
│  │  └─ stats_service.py
│  ├─ api/
│  │  ├─ deps.py              # get_current_user, require_admin
│  │  └─ v1/
│  │     ├─ router.py
│  │     ├─ auth.py  tts.py  me.py  admin.py  health.py
│  └─ cli.py                  # create-admin, va boshqa buyruqlar
├─ migrations/                # Alembic
├─ tests/
├─ scripts/entrypoint.sh      # alembic upgrade head && uvicorn ...
├─ pyproject.toml
├─ .env.example
└─ Dockerfile
```
Qoida: **router → service → repository**. Router'da biznes mantiq yo'q, service'da SQL yo'q.

## Qarorlar
1. **TTS adapter**: `TTSProvider` interfeysi. Hozir `EdgeProvider`; keyin Azure/Piper/Kokoro qo'shish = yangi fayl, qolgan kod o'zgarmaydi. Tanlash `TTS_PROVIDER` env orqali.
2. **Ro'yxatdan o'tish yopiq** (`REGISTRATION_ENABLED=false`). Sababi: ochiq servis = Microsoft'ga ko'p IP trafik = blok xavfi. Foydalanuvchini admin yaratadi yoki invite-kod (`INVITE_CODE`) bilan ro'yxatdan o'tiladi.
3. **Auth**: access JWT (15 daqiqa, Authorization header) + refresh token (30 kun, httpOnly cookie, DB'da hash sifatida, rotatsiya bilan). Cookie `SameSite` va `Secure` env orqali (split-origin hostingda `None`+`Secure`).
4. **Audio hech qayerda saqlanmaydi.** `StreamingResponse` bilan to'g'ridan-to'g'ri yuboriladi.
5. **Bir vaqtdagi TTS so'rovlar** `asyncio.Semaphore(TTS_MAX_CONCURRENCY=4)` bilan cheklanadi, ortig'i navbatda kutadi. Bu RAM'ni ham, Microsoft'ga yukni ham himoya qiladi.
6. **Kunlik kvota**: har foydalanuvchiga `DAILY_CHAR_LIMIT` (default 20000), admin har kimga alohida o'zgartira oladi (`users.daily_char_limit`, NULL = default).
7. Vaqt: hamma joyda UTC, `timestamptz`.

## Ma'lumotlar bazasi
- `users`: id (uuid), email (unique), password_hash, role (`user`|`admin`), is_active, daily_char_limit (nullable), created_at
- `refresh_tokens`: id, user_id, token_hash, expires_at, revoked_at, created_at
- `usage_logs`: id, user_id, voice, locale, chars, rate, pitch, status (`ok`|`error`), duration_ms, created_at. Indeks: (user_id, created_at)
- Eski `usage_logs` 180 kundan keyin tozalanadi (cron/CLI buyruq), baza bepul tierda to'lib ketmasligi uchun.

## API (prefiks `/api/v1`)
| Metod | Yo'l | Tavsif |
|---|---|---|
| GET | `/health` | Liveness (DB'siz) |
| GET | `/health/ready` | DB tekshiradi |
| POST | `/auth/login` | email+parol → access token, refresh cookie |
| POST | `/auth/register` | faqat yoqilgan bo'lsa, invite-kod bilan |
| POST | `/auth/refresh` | cookie → yangi access (rotatsiya) |
| POST | `/auth/logout` | refresh'ni bekor qiladi |
| GET | `/me` | profil + bugungi sarflangan/limit |
| GET | `/tts/voices` | ovozlar (keshdan), `?locale=uz-UZ` filtri |
| POST | `/tts` | `{text, voice, rate, pitch}` → `audio/mpeg` stream |
| GET | `/admin/users` | ro'yxat (admin) |
| POST | `/admin/users` | foydalanuvchi yaratish |
| PATCH | `/admin/users/{id}` | faolsizlantirish, limit, rol |
| GET | `/admin/stats` | kunlar bo'yicha belgi/so'rov, top ovozlar, top foydalanuvchilar |

`POST /tts` validatsiya: `text` 1..5000 belgi, `rate` -50..100, `pitch` -50..50, `voice` ro'yxatda bo'lishi shart. Tartib: auth → kvota tekshiruv → rate limit → semaphore → stream. Stream tugagach (yoki xato bo'lsa) `usage_logs`ga yoziladi (background task). Uzun matn `chunker` bilan bo'laklanib ketma-ket stream qilinadi.

## Xato formati (hamma joyda bir xil)
```json
{"error": {"code": "quota_exceeded", "message": "Kunlik limit tugadi", "details": {}}}
```
Kodlar: `invalid_credentials`, `forbidden`, `quota_exceeded`, `rate_limited`, `tts_unavailable` (Microsoft 403/uzilish, 503), `validation_error`.

## Rate limit
Foydalanuvchi bo'yicha (IP emas): `/tts` — 10/daqiqa, `/auth/login` — 5/daqiqa per IP. Chegaralar env'dan.

## Muhim detallar
- CORS: faqat `CORS_ORIGINS` (vergul bilan), `*` emas.
- Uvicorn `--proxy-headers` (hosting orqasida haqiqiy IP uchun).
- `edge-tts` xatolari (`403`, WebSocket uzilishi) ushlab, 1 marta retry, keyin `tts_unavailable`.
- Loglarda matn **yozilmaydi** (maxfiylik), faqat uzunlik.
- Maxfiy kalitlar faqat env'da. `.env` gitga kirmaydi.
- `python -m app.cli create-admin --email ...` birinchi admin uchun.

## Bosqichlar
1. **MVP**: config, db, auth (login/refresh/logout), `/me`, `/tts/voices`, `/tts`, usage_logs, kvota, health, Dockerfile.
2. Admin endpointlar + stats.
3. Testlar (auth, kvota, TTS provider mock bilan), CI (ruff + pytest).
4. Keyin: Redis (rate limit/kesh), ikkinchi TTS provider, audio saqlash (S3-compatible), subtitrlar (`.srt`, edge-tts word boundary).
