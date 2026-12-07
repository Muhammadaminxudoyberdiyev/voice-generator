# DEPLOY.md — Domenli serverga (VPS) chiqarish

Bu qo'llanma bitta VPS'da (Docker o'rnatilgan Linux server) domen + avtomatik HTTPS
bilan to'liq stack'ni ishga tushirish uchun.

Arxitektura:

```
Internet ──► Caddy (80/443, HTTPS) ──► /api/*  ──► backend (FastAPI)
                                   └─► qolgan  ──► frontend (nginx + SPA)
                                                       │
                                          backend ──► Postgres + Redis (ichki)
```

Faqat `80`/`443` tashqariga ochiq. Postgres, Redis, backend va frontend portlari
tashqariga chiqmaydi.

---

## 1. GitHub'ga push

```bash
git init -b main
git add .
git commit -m "Initial commit"
gh repo create voice-generator --private --source=. --push
```

`.env` gitga **kirmaydi** (`.gitignore`da) — maxfiy kalitlar serverda qo'lda yoziladi.

## 2. Serverga SSH

SSH kalit yaratish (hali yo'q bo'lsa):

```bash
ssh-keygen -t ed25519 -C "deploy"
ssh-copy-id user@SERVER_IP
ssh user@SERVER_IP
```

Serverda (Ubuntu/Debian):

```bash
# Docker + compose plugin
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker "$USER"   # qayta login qiling

# Firewall: faqat SSH, HTTP, HTTPS
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable

# Ixtiyoriy: parol bilan SSH'ni o'chirib, faqat kalit qoldirish
sudo sed -i 's/^#\?PasswordAuthentication .*/PasswordAuthentication no/' /etc/ssh/sshd_config
sudo systemctl restart ssh
```

## 3. Domen (DNS)

Domen provayderida (yoki Cloudflare'da) A yozuvi qo'shing:

| Tur | Nomi | Qiymat |
|---|---|---|
| A | `tts` (yoki `@` / `www`) | `SERVER_IP` |

DNS tarqalishini tekshirish: `dig +short tts.example.uz` → server IP'si chiqishi kerak.
HTTPS sertifikat (Caddy → Let's Encrypt) faqat domen serverga qaragach ishlaydi.

## 4. Kodni serverga olish

```bash
git clone git@github.com:USERNAME/voice-generator.git
cd voice-generator
git checkout main
```

## 5. `.env` sozlash

```bash
cp .env.prod.example .env
openssl rand -hex 32                       # JWT_SECRET uchun
openssl rand -base64 24                    # POSTGRES_PASSWORD uchun
nano .env
```

`docker-compose.server.yml` bilan ishlatilganda `.env`da kamida bularni to'g'rilang:

- `DOMAIN` — haqiqiy domen, masalan `tts.example.uz`
- `JWT_SECRET` — yuqoridagi tasodifiy qiymat
- `POSTGRES_PASSWORD` — kuchli parol (`DATABASE_URL`dagi parolni ham yangilang)
- `CORS_ORIGINS` / `VITE_API_URL`dagi domen

> `COOKIE_SECURE=true` va same-origin (`COOKIE_SAMESITE=lax`) — bitta domen ostida
> frontend va API ishlaganda to'g'ri sozlama.

## 6. Ishga tushirish

```bash
docker compose -f docker-compose.server.yml up -d --build
```

Migratsiyalar (`alembic upgrade head`) backend entrypoint'da avtomatik ishlaydi.

Birinchi adminni yaratish:

```bash
docker compose -f docker-compose.server.yml exec backend \
  python -m app.cli create-admin --email admin@example.com
```

## 7. Tekshirish

```bash
curl -s https://tts.example.uz/api/v1/health          # {"status":"ok"}
curl -s https://tts.example.uz/api/v1/health/ready    # baza bilan {"status":"ok"}
docker compose -f docker-compose.server.yml ps
docker compose -f docker-compose.server.yml logs -f caddy backend
```

Brauzerda `https://tts.example.uz` → login → matn → MP3.

## 8. Yangilash (deploy)

Qo'lda:

```bash
git pull --ff-only
docker compose -f docker-compose.server.yml up -d --build
docker image prune -f
```

Yoki GitHub Actions orqali (`.github/workflows/deploy.yml`, qo'lda ishga tushiriladi).
Repo → Settings → Secrets and variables → Actions'ga quyidagilarni qo'shing:

| Secret | Ma'nosi |
|---|---|
| `SSH_HOST` | server IP yoki domeni |
| `SSH_USER` | SSH foydalanuvchi |
| `SSH_PORT` | SSH porti (bo'sh bo'lsa 22) |
| `SSH_KEY` | serverga kirish uchun **private** kalit (masalan `~/.ssh/id_ed25519`) |
| `DEPLOY_PATH` | serverda repo yo'li, masalan `/home/user/voice-generator` |

## 9. Backup (Postgres)

```bash
mkdir -p backups
docker compose -f docker-compose.server.yml exec -T db \
  pg_dump -U tts tts | gzip > "backups/db-$(date +%F-%H%M).sql.gz"
```

Tiklash:

```bash
gunzip -c backups/db-YYYY-MM-DD-HHMM.sql.gz | \
  docker compose -f docker-compose.server.yml exec -T db psql -U tts -d tts
```

`backups/`ni boshqa joyga (S3 va h.k.) ham nusxalash tavsiya etiladi.

## 10. Muammolar

- **Sertifikat olinmadi** → domen serverga qarayaptimi (`dig`), `80`/`443` ochiqmi,
  Caddy loglarini ko'ring.
- **502 / API ishlamayapti** → `docker compose ... logs backend`; `.env`da
  `DATABASE_URL`/`JWT_SECRET` to'g'rimi.
- **Login'dan keyin cookie saqlanmayapti** → `COOKIE_SECURE=true`, domen HTTPS orqali
  ochilganini va `CORS_ORIGINS` domen bilan mosligini tekshiring.
- **TTS `tts_unavailable`** → hosting IP'si Microsoft tomonidan bloklangan bo'lishi
  mumkin; `TTS_PROVIDER` va tarmoqni tekshiring.
