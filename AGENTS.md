# AGENTS.md — Pedoman Pengembangan AI Coding Agent

Dokumen ini adalah panduan operasional resmi bagi AI Coding Agent yang bekerja pada repositori **amanharini Workforce OS**. Baca dokumen ini dan [STATUS.md](./STATUS.md) sebelum melakukan perubahan apa pun.

---

## 1. PROJECT OVERVIEW

- **Nama Proyek**: `amanharini Workforce OS` (`package.json`: `react-example`, `metadata.json`: `amanharini Workforce OS`).
- **Tujuan Utama**: Sistem operasi internal berbasis web untuk mengoordinasikan, meninjau, dan mengelola AI Workforce `amanharini` (`AH-00` s.d. `AH-07`), siklus hidup konten editorial/kreatif, tata kelola berbasis konstitusi (*Product Constitution v1.0*), serta persetujuan akhir oleh manusia (*Human-led. AI-powered. Constitution-governed.*).
- **Teknologi Aktual dalam Repositori**:
  - **Bahasa & Runtime**: TypeScript (`^7.0.2`), Node.js + `tsx` (`^4.21.0`). Lockfile `bun.lock` juga tersedia.
  - **Backend**: Express (`^4.21.2`) di [server.ts](./server.ts), `dotenv` (`^17.2.3`).
  - **Frontend**: React (`^19.0.1`), Vite (`^8.3.0`), `@vitejs/plugin-react` (`^6.1.1`), Tailwind CSS (`^4.3.3` via `@tailwindcss/vite`), `lucide-react` (`^0.546.0`).
  - **Validasi & Kontrak**: Zod (`^4.6.7`) di [src/shared/contracts.ts](./src/shared/contracts.ts).
  - **Skema Database**: Prisma PostgreSQL schema di [database/prisma/schema.prisma](./database/prisma/schema.prisma) (target PostgreSQL 16+). *Catatan*: pada runtime saat ini, persistensi masih berjalan melalui [server/adapters/store.ts](./server/adapters/store.ts) dalam mode `SIMULATED_DEV` berbasis file JSON lokal.
  - **Integrasi Eksternal**:
    - **Hermes Agent** (`server/adapters/hermes.ts`): HTTP adapter kompatibel OpenAI (`/v1/models`, `/v1/chat/completions`) dengan fallback `SIMULATED_DEV`.
    - **n8n** (`server/adapters/n8n.ts`, `workflows/n8n/wf-02-creative-development.json`): Orkestrasi workflow Pattern A dengan verifikasi webhook secret / HMAC-SHA256 dan fallback `SIMULATED_DEV`.
    - **Object Storage S3-Compatible** (`server/adapters/storage.ts`): Status & kontrak adapter (SDK S3 belum diaktifkan).
    - **Docker Compose**: [docker-compose.yml](./docker-compose.yml) mendefinisikan layanan `postgres`, `n8n`, `hermes-runtime` (profile `production`), dan `workforce-os`.
- **Dokumen Referensi Produk & Arsitektur**: Berada di folder [referensi/](./referensi/) (PRD v1.0, TDS v1.0, AI Workforce Blueprint v1.0, Product Philosophy & Experience Constitution v1.0). *Catatan*: Dokumen referensi menyebut Next.js + NestJS, namun implementasi aktual di repositori ini menggunakan Express + React/Vite. Ikuti kode aktual di repositori kecuali ada instruksi migrasi eksplisit.

---

## 2. PROJECT STRUCTURE

```text
amanharini_os/
├── server.ts                  # Entry point Express API, auth/RBAC middleware, Vite dev/static serving
├── server/
│   ├── orchestrator.ts        # Logika orkestrasi job, pembuatan konten/versi, review konstitusi, invalidasi approval
│   ├── seed.ts                # Data seed awal (agent AH-00..AH-07, knowledge KB-01..KB-08, definisi workflow)
│   └── adapters/
│       ├── store.ts           # Adapter persistensi JSON lokal (SIMULATED_DEV) & utilitas hash/audit
│       ├── hermes.ts          # Adapter HTTP Hermes Agent + fallback SIMULATED_DEV
│       ├── n8n.ts             # Adapter webhook n8n + verifikasi HMAC/secret + fallback SIMULATED_DEV
│       └── storage.ts         # Abstraksi status Object Storage S3-compatible
├── src/
│   ├── App.tsx                # Root React app, routing tampilan internal, auth state
│   ├── main.tsx & index.css   # Bootstrap React & styling Tailwind CSS
│   ├── shared/
│   │   └── contracts.ts       # Sumber tunggal tipe TypeScript, enum, RBAC permissions, dan skema Zod
│   ├── lib/
│   │   └── api.ts             # HTTP client (/api/v1/*), manajemen token di memori JS, formatter UI
│   └── components/            # Komponen UI per domain (AuthGate, CommandCenter, AskWorkforce, dll.)
├── database/prisma/
│   └── schema.prisma          # Kontrak skema PostgreSQL (Env B & Env C saja; tanpa tabel jurnal konsumen Env A)
├── workflows/n8n/
│   └── wf-02-creative-development.json # Definisi workflow n8n untuk WF-02 Creative Development
├── tests/integration/
│   ├── mvp-journey.test.ts            # Uji perjalanan end-to-end MVP & aturan governance
│   └── workforce-integrations.test.ts # Uji integrasi Hermes & n8n dengan mock HTTP server lokal
├── referensi/                 # Dokumen konstitusi, blueprint, PRD v1.0, dan TDS v1.0
├── prompt/                    # Catatan prompt pengembangan historis
├── docker-compose.yml         # Konfigurasi container Postgres, n8n, Hermes, dan Workforce OS
├── package.json               # Skrip npm dan daftar dependensi
├── tsconfig.json              # Konfigurasi TypeScript (`noEmit: true`, alias `@/*`)
├── vite.config.ts             # Konfigurasi Vite + Tailwind + copy `src/assets`
└── .env.example               # Template environment variables
```

---

## 3. ARCHITECTURE RULES

1. **Modular Monolith dengan Batas Adapter yang Jelas**:
   - Semua kontrak data, enum status, peran RBAC, dan skema validasi Zod harus berada di [src/shared/contracts.ts](./src/shared/contracts.ts) agar konsisten antara frontend dan backend.
   - Komunikasi dengan layanan eksternal (Hermes, n8n, Storage, Persistence) wajib melalui adapter di `server/adapters/`, bukan memanggil `fetch` atau I/O langsung dari route handler.
2. **Pemisahan Environment (Data Boundary)**:
   - Sistem ini **hanya** mengelola *Marketing Operations (Env B)* dan *AI Workspace (Env C)*. Dilarang keras menambahkan tabel, endpoint, atau integrasi ke data jurnal personal pengguna aplikasi konsumen (*Env A*).
3. **Prinsip Tata Kelola (Human-in-the-Loop)**:
   - AI (`HERMES` / `AGENT`) hanya boleh mengusulkan, menyusun draft, dan mengevaluasi keselarasan konstitusi.
   - AI **tidak boleh** menyetujui (*approve*) konten, konfigurasi, atau publikasi atas nama manusia.
   - Perubahan versi konten harus menginvalidasi approval yang berlaku pada versi sebelumnya (`invalidateApprovalsForContent`).
   - Publikasi otomatis dinonaktifkan pada MVP v1.0 (`/api/v1/contents/:id/publish` mengembalikan `409 MVP_MANUAL_PUBLISHING_ONLY` setelah validasi approval).
4. **Honest Runtime Mode**:
   - Mode simulasi harus selalu ditandai eksplisit sebagai `SIMULATED_DEV`. Jangan mengganti runtime Hermes dengan Gemini atau menyamarkan hasil simulasi sebagai integrasi `LIVE`.

---

## 4. CODING STANDARDS

- **Konvensi Penamaan**:
  - File komponen React: `PascalCase.tsx` (`ApprovalCenter.tsx`, `CommandCenter.tsx`).
  - File modul backend/lib/adapter: `camelCase.ts` (`orchestrator.ts`, `api.ts`).
  - Konstanta global & kode domain: `UPPER_SNAKE_CASE` (`ROLE_DEFINITIONS`, `WF-02`, `AH-00`).
- **Format & Bahasa**:
  - Gunakan TypeScript ketat; hindari `any` jika tipe di `src/shared/contracts.ts` sudah tersedia.
  - Pertahankan bahasa antarmuka dan pesan error API yang konsisten (Bahasa Indonesia yang tenang, jelas, dan profesional untuk pesan ke pengguna).
- **Validasi Input & Error Handling**:
  - Validasi seluruh payload request API menggunakan skema Zod (`safeParse`) sebelum memproses logika bisnis.
  - Gunakan helper `sendError(req, res, status, code, message, details?)` di `server.ts` agar format error API konsisten (`{ error: { code, message }, meta: { request_id } }`).
- **Komponen & Logika Reusable**:
  - Gunakan helper bersama di `src/lib/api.ts` untuk pemanggilan `/api/v1/*` dan pemformatan tanggal/status.
  - Jangan menduplikasi logika transisi status, audit logging, atau validasi output agent; gunakan fungsi di `server/orchestrator.ts` dan `src/shared/contracts.ts`.

---

## 5. SECURITY RULES

- **Jangan Membocorkan Secrets**: Jangan pernah mencetak, mengembalikan lewat API, atau menulis API key, webhook secret, token sesi, atau `passwordHash` ke log, UI, atau dokumentasi.
- **Jangan Mengubah `.env` Tanpa Izin**: Hanya baca `.env.example` sebagai referensi. Jangan membuat atau memodifikasi `.env` / `.env.local` berisi kredensial tanpa persetujuan pengguna.
- **Jangan Hardcode Credentials**: Semua secret (`HERMES_API_KEY`, `N8N_WEBHOOK_SECRET`, `ADMIN_PASSCODE`, `SESSION_SECRET`, `S3_SECRET_KEY`, `DATABASE_URL`) harus dibaca dari `process.env`.
- **Autentikasi & Otorisasi Server-Side**:
  - Setiap endpoint `/api/v1/*` (kecuali `/health`, `/auth/*` publik, dan webhook internal dengan `requireWebhookSecret`) wajib dilindungi `requireAuth` dan `requirePerm(...)`.
  - Token sesi frontend disimpan **hanya di memori JS** (`src/lib/api.ts`), jangan dipindahkan ke `localStorage` atau `sessionStorage`.
  - Webhook n8n wajib diverifikasi melalui `verifyWebhookAuthentication` (header `X-Webhook-Secret` atau `X-Signature` HMAC-SHA256 + `X-Timestamp` dengan `timingSafeEqual`).
- **Lindungi Informasi Sensitif**: Jangan kirim konten sensitif penuh ke payload dispatch eksternal n8n bila cukup menggunakan referensi job (`callback_reference`).

---

## 6. DEVELOPMENT WORKFLOW

1. **Baca Konteks Sesi**: Baca `AGENTS.md` dan `STATUS.md` sebelum memulai pekerjaan.
2. **Analisis Sebelum Implementasi**: Periksa implementasi aktual pada file terkait, jangan berasumsi hanya dari dokumen di `referensi/`.
3. **Identifikasi & Prioritaskan Tugas**: Pilih tugas yang belum selesai di `STATUS.md` sesuai prioritas, hindari mengulangi tugas yang sudah berstatus `[x]`.
4. **Perubahan Minimal & Terfokus**: Ubah hanya file yang diperlukan sesuai scope tugas.
5. **Jalankan Validasi**: Verifikasi perubahan dengan type-check, build, dan test yang relevan.
6. **Perbarui `STATUS.md`**: Setelah pekerjaan penting selesai, perbarui status checklist, *Known Issues*, *Technical Decisions*, *Last Session Summary*, dan *Next Steps* sesuai kondisi aktual.

---

## 7. TESTING RULES

Perintah validasi berdasarkan [package.json](./package.json) dan direktori `tests/integration/`:

- **Type-check / Lint**:
  `npm run lint` (menjalankan `tsc --noEmit`)
- **Production Build**:
  `npm run build` (menjalankan `vite build`)
- **Integration Tests**:
  - `npx tsx tests/integration/workforce-integrations.test.ts`
  - `npx tsx tests/integration/mvp-journey.test.ts`
- **Aturan Pelaporan**:
  - **Jangan pernah** menuliskan hasil testing yang belum dijalankan.
  - Jika test gagal atau dependensi (`node_modules`) belum terpasang, laporkan penyebab pastinya dan tandai status sebagai `Belum terverifikasi` atau `Gagal`.
  - Jangan mengklaim skenario simulasi (`SIMULATED_DEV` atau mock server lokal) sebagai uji integrasi layanan eksternal `LIVE`.

---

## 8. RESTRICTIONS

- **Jangan menghapus file** (kode, dokumentasi di `referensi/`, maupun `prompt/`) tanpa alasan dan izin yang jelas.
- **Jangan melakukan refactoring besar** (misalnya memecah `server.ts` atau migrasi framework ke Next.js/NestJS) tanpa kebutuhan dan persetujuan eksplisit.
- **Jangan mengganti atau menambah dependency** di `package.json` secara sembarangan.
- **Jangan mengubah konfigurasi production** (`docker-compose.yml`, konfigurasi proxy, atau variabel env production) tanpa izin pengguna.
- **Jangan memodifikasi `vite.config.ts`** bagian `DISABLE_HMR` atau plugin `copy-unbundled-src-assets` tanpa alasan kuat (lihat komentar di file tersebut).

---

## 9. SESSION MANAGEMENT

Setiap memulai atau mengakhiri sesi kerja, AI Coding Agent **wajib** menjalankan protokol berikut:

1. **Baca `AGENTS.md`** di awal sesi untuk memahami aturan arsitektur, keamanan, dan batasan proyek.
2. **Baca `STATUS.md`** sebelum melanjutkan tugas untuk mengetahui kondisi terkini, *Known Issues*, dan *Next Steps*.
3. **Identifikasi tugas yang belum selesai** (`[ ]` atau *Perlu verifikasi*) dan periksa implementasi aktual di kode sebelum menulis perubahan.
4. **Jangan mengulangi tugas** yang sudah berstatus `[x]` kecuali ditemukan regresi atau bug baru yang dapat diverifikasi.
5. **Selesaikan tugas sesuai prioritas** dan jalankan validasi yang relevan (lint, build, integration tests).
6. **Perbarui `STATUS.md`** setelah pekerjaan penting selesai:
   - Pindahkan item yang terverifikasi selesai ke *Completed Features* (`[x]`).
   - Catat masalah baru beserta bukti pendukung di *Known Issues*.
   - Catat keputusan teknis penting beserta alasannya di *Technical Decisions*.
   - Perbarui *Last Session Summary* dan *Next Steps* agar mencerminkan kondisi aktual proyek.
