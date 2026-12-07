# DOCKER.md — Konteynerlash va deploy

## Maqsad
Lokalda bitta buyruq bilan hammasini ko'tarish, prodda esa bepul hostingga (kam RAM) yengil image bilan chiqarish.

## Servislar
| Servis | Rol | Dev | Prod |
|---|---|---|---|
| `backend` | FastAPI | ha | ha (bepul hosting) |
| `db` | PostgreSQL 16 | ha (lokal konteyner) | **yo'q**, tashqi bepul Postgres (Neon/Supabase), `DATABASE_URL` orqali |
| `frontend` | Vite dev server | ha | **yo'q**, statik build Cloudflare Pages/Vercel'da |
| `tunnel` | cloudflared | ixtiyoriy (`profile: tunnel`) | zaxira yo'l: o'z kompyuteringizdan ochish |

Redis hozircha yo'q (kerak bo'lganda qo'shiladi).

## Papkalar
```
/
├─ backend/   (Dockerfile, ...)
├─ frontend/  (Dockerfile.dev)
├─ docker-compose.yml          # dev
├─ docker-compose.prod.yml     # prod-ga yaqin lokal sinov (db'siz, tashqi DATABASE_URL)
├─ .env.example
└─ Makefile
```

## backend/Dockerfile (multi-stage, yengil)
- Baza: `python:3.12-slim`.
- 1-bosqich: virtualenv'ga bog'liqliklarni o'rnatish (`pip install --no-cache-dir .`).
- 2-bosqich: faqat venv + `app/` + `migrations/` ko'chiriladi.
- **Root bo'lmagan** foydalanuvchi (`useradd app`), `USER app`.
- `ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1`.
- `HEALTHCHECK` → `GET /api/v1/health`.
- `ENTRYPOINT ["./scripts/entrypoint.sh"]`: `alembic upgrade head` → `exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1 --proxy-headers --forwarded-allow-ips="*"`.
- Maqsad: image < 250 MB, ish paytidagi RAM < 200 MB.
- `.dockerignore`: `.git`, `__pycache__`, `.env`, `tests`, `node_modules`.

## docker-compose.yml (dev)
- `db`: `postgres:16-alpine`, volume `pgdata`, healthcheck `pg_isready`, port 5432 (faqat localhost).
- `backend`: `build: ./backend`, `env_file: .env`, `depends_on: db (service_healthy)`, kod volume sifatida ulanadi, `uvicorn --reload` (dev override), port 8000.
- `frontend`: `node:20-alpine`, `npm run dev -- --host`, port 5173, `./frontend` volume (node_modules alohida anonim volume).
- `tunnel` (profile `tunnel`): `cloudflare/cloudflared`, `TUNNEL_TOKEN` env'dan.

## Muhit o'zgaruvchilari (.env.example)
```
# Umumiy
ENVIRONMENT=dev
# Backend
DATABASE_URL=postgresql+asyncpg://tts:tts@db:5432/tts
JWT_SECRET=change-me-long-random
ACCESS_TOKEN_MINUTES=15
REFRESH_TOKEN_DAYS=30
CORS_ORIGINS=http://localhost:5173
COOKIE_SECURE=false
COOKIE_SAMESITE=lax        # split-origin prodda: none (+ COOKIE_SECURE=true)
REGISTRATION_ENABLED=false
INVITE_CODE=
DAILY_CHAR_LIMIT=20000
TTS_PROVIDER=edge
TTS_MAX_CONCURRENCY=4
# Frontend
VITE_API_URL=http://localhost:8000/api/v1
# Postgres (dev konteyner)
POSTGRES_USER=tts
POSTGRES_PASSWORD=tts
POSTGRES_DB=tts
```

## Makefile
`make up` (compose up -d), `make down`, `make logs`, `make migrate` (alembic upgrade head), `make revision m="..."` (autogenerate), `make admin email=...` (create-admin), `make test`, `make lint`.

## Deploy yo'llari (bepul)
1. **Frontend**: Cloudflare Pages yoki Vercel. Build: `npm run build`, env: `VITE_API_URL`.
2. **Baza**: Neon yoki Supabase (bepul Postgres). Fayl tizimiga (SQLite) ishonmang, bepul hostinglarda redeploy'da o'chadi.
3. **Backend** (birini tanlang):
   - **Hugging Face Spaces (Docker)** — RAM ko'proq, uxlab qolish kamroq; port `7860` (`PORT` env orqali).
   - **Render / Koyeb** — oson, lekin ~15 daqiqadan keyin uxlaydi (birinchi so'rov sekin).
   - **O'z kompyuter + Cloudflare Tunnel** — zaxira, agar hosting IP'sini Microsoft `403` bilan rad etsa.
4. **Deploydan keyin birinchi sinov**: `/tts` hosting IP'sidan o'tyaptimi. Agar `tts_unavailable` kelsa, 3-yo'lga o'ting.

## Xavfsizlik
- `.env` va maxfiy kalitlar gitga kirmaydi; prodda hosting paneli env'laridan.
- Postgres porti prodda tashqariga ochilmaydi.
- Image'lar root bo'lmagan user bilan ishlaydi.
- `JWT_SECRET` kamida 32 bayt tasodifiy qiymat (`openssl rand -hex 32`).

## Qabul mezoni
`cp .env.example .env && make up && make admin email=me@x.uz` dan keyin: `localhost:5173` ochiladi, login qilinadi, matn yozilib MP3 olinadi, `docker compose down && up` dan keyin foydalanuvchilar saqlanib qoladi.
