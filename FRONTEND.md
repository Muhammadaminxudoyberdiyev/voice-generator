# FRONTEND.md — TTS web-ilova (React)

## Maqsad
ElevenLabs'dagi kabi toza, minimal Text-to-Speech interfeysi. Zaif kompyuterlarda (Celeron, 4 GB RAM) ham silliq ishlashi shart.

## Stack
- React 18 + TypeScript + Vite
- Tailwind CSS + Shadcn/ui (faqat kerakli komponentlar: button, select, slider, input, dialog, toast, tabs)
- TanStack Query (server holati: ovozlar, me, admin stats)
- Zustand (klient holati: auth token, TTS sozlamalari, joriy audio)
- React Router (lazy route'lar), react-hook-form + zod (login formasi)
- **Ant Design, waveform kutubxonalari, ffmpeg.wasm, og'ir animatsiya kutubxonalari yo'q.**

## Papka tuzilmasi (feature-based)
```
frontend/src/
├─ app/            # router.tsx, providers.tsx (QueryClient, Toaster), layout
├─ features/
│  ├─ auth/        # LoginPage, useAuth, authStore, api.ts, RequireAuth
│  ├─ tts/         # TtsPage, TextEditor, SettingsPanel, VoicePicker, AudioPlayer,
│  │               # useGenerate, ttsStore, api.ts
│  ├─ usage/       # UsageBadge (bugungi limit), api.ts
│  └─ admin/       # AdminPage, UsersTable, StatsView (lazy)
├─ components/ui/  # shadcn komponentlari
├─ lib/            # apiClient.ts (fetch wrapper), cn.ts, debounce.ts
├─ types/          # API tiplari
├─ main.tsx
└─ index.css
```
Qoida: feature boshqa feature ichiga kirmaydi, umumiy narsa `lib/` yoki `components/` ga.

## Sahifalar
1. `/login` — email + parol. (Ro'yxatdan o'tish backend'da yoqilgan bo'lsagina ko'rinadi.)
2. `/` — asosiy TTS sahifasi.
3. `/admin` — faqat admin: foydalanuvchilar, statistika (lazy load).

## TTS sahifasi maketi (ElevenLabs uslubi)
- Yuqorida ingichka header: logo chapda, o'ngda bugungi limit (`UsageBadge`: "4 200 / 20 000") va profil menyu.
- Asosiy qism 2 ustun (mobil: 1 ustun):
  - **Chap**: katta `textarea` (balandlik ~320px, fokusda yengil chegara), pastida chapda belgilar hisoblagichi, o'ngda **Generate** tugmasi (qora, to'liq yumaloq).
  - **O'ng panel**: Til (select), Ovoz (qidiruvli), Tezlik slider (-50..+100%), Ohang slider (-50..+50Hz).
- Matn maydoni ostida **audio karta**: `<audio controls>` + "MP3 yuklab olish". Waveform **yo'q**.
- Dizayn: oq fon, neutral-900 matn, neutral-200 chegara, `rounded-xl`, ko'p bo'sh joy, soya va blur yo'q, animatsiya faqat `opacity/transform` bilan va qisqa.
- Dark mode: keyinroq (CSS variables tayyor tursin).

## Ishlash qoidalari (zaif PC uchun, majburiy)
- Belgilar hisoblagichi debounce (≈150ms) bilan yangilanadi; textarea controlled, lekin og'ir qayta chizish yo'q.
- Audio: `fetch` → `blob` → `URL.createObjectURL`. Yangi generatsiyada eskisini `URL.revokeObjectURL`. **Bir vaqtda faqat 1 ta blob.** Sahifa yangilansa audio yo'qoladi (shunday kerak).
- Audio'ni base64 qilib state/localStorage'ga solmang.
- Route'lar `React.lazy` bilan, admin va uning kutubxonalari asosiy bundle'ga kirmaydi. Bundle maqsadi: gzip ≤ 150 KB.
- Ovozlar ro'yxati TanStack Query bilan keshlanadi (`staleTime` 24 soat).
- Uzun ro'yxat (ovozlar 400+) select ichida virtualizatsiyasiz bo'lmasin: til bo'yicha filtrlangan ro'yxat ko'rsatiladi (odatda <30 ta).

## Auth oqimi
- Access token faqat **xotirada** (Zustand, persist yo'q). Refresh token httpOnly cookie'da.
- `apiClient`: 401 kelsa bir marta `/auth/refresh` chaqirib so'rovni takrorlaydi; bo'lmasa `/login`ga yo'naltiradi.
- Sahifa ochilganda `/auth/refresh` bilan sessiya tiklanadi.
- `fetch` hamma so'rovda `credentials: "include"`.

## API bilan ishlash
- `VITE_API_URL` env (default `http://localhost:8000/api/v1`).
- Xatolar backend formati (`{error:{code,message}}`) bo'yicha toast bilan ko'rsatiladi. `quota_exceeded` va `tts_unavailable` uchun alohida, tushunarli o'zbekcha matn.
- Generate paytida tugma `loading`, takroriy bosish bloklanadi; `AbortController` bilan bekor qilish mumkin.

## Til
Interfeys o'zbekcha (lotin). Matnlar bitta `lib/strings.ts` faylida, keyin i18n'ga o'tish oson bo'lsin.

## Bosqichlar
1. Vite + Tailwind + shadcn sozlash, router, layout.
2. Login + auth store + apiClient (refresh bilan).
3. TTS sahifasi (editor, sozlamalar, generate, player, yuklab olish).
4. UsageBadge, xato holatlari, loading/skeleton.
5. Admin sahifa.
6. Keyin: history (faqat matn+sozlamalar, localStorage, oxirgi 50), sevimli ovozlar, dark mode, subtitr (.srt) yuklab olish.
