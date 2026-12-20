# PROJECT STATUS

## Project Overview

**amanharini Workforce OS** adalah aplikasi web internal untuk mengoordinasikan, meninjau, dan mengelola AI Workforce `amanharini` (`AH-00` s.d. `AH-07`), pengembangan konten editorial, tata kelola berbasis konstitusi (*Product Constitution v1.0*), serta persetujuan akhir oleh manusia.

Implementasi saat ini berupa **modular monolith TypeScript** menggunakan **Express** (`server.ts`, `server/*`), **React 19 + Vite + Tailwind CSS v4** (`src/*`), validasi kontrak **Zod** (`src/shared/contracts.ts`), skema **Prisma PostgreSQL** (`database/prisma/schema.prisma`), serta adapter integrasi **Hermes Agent**, **n8n**, dan **S3-compatible Storage**.

---

## Current State

- **Status Umum**: Kode sumber MVP (backend API, frontend 13 view, orkestrator, adapter integrasi, dan 2 suite integration test) sudah tersedia di repositori, namun **belum dapat diverifikasi eksekusinya pada lingkungan saat ini** karena `node_modules` belum terpasang dan akses instalasi paket npm diblokir (`403 Forbidden`).
- **Mode Eksekusi Default**: Berjalan dalam mode `SIMULATED_DEV` menggunakan penyimpanan file JSON lokal (`.data/workforce-os-dev-store.json` via `server/adapters/store.ts`) apabila `DATABASE_URL`, `HERMES_BASE_URL`, `N8N_WEBHOOK_URL`, dan kredensial S3 belum dikonfigurasi.
- **Version Control**: Direktori proyek belum diinisialisasi sebagai repositori Git (`.git` tidak ditemukan).

---

## Completed Features

> **Catatan Verifikasi**: Fitur di bawah ini teridentifikasi ada di dalam source code, namun eksekusi runtime, build, dan test suite **belum dijalankan/diverifikasi** pada sesi ini karena `node_modules` belum terpasang. Oleh karena itu status fungsionalitas runtime ditandai **Perlu verifikasi**.

- [x] **Dokumentasi Agen & Status Proyek** ([AGENTS.md](./AGENTS.md), [STATUS.md](./STATUS.md)):
  - Disusun berdasarkan analisis langsung struktur repositori, konfigurasi, skema Prisma, backend, frontend, dan suite test.
- [ ] **Perlu verifikasi** — **Autentikasi & RBAC Server-Side** (`server.ts`, `server/adapters/store.ts`, `src/components/AuthGate.tsx`):
  - Bootstrap Owner pertama kali (`POST /api/v1/auth/bootstrap`), login email+password (`POST /api/v1/auth/login`), passcode opsional (`POST /api/v1/auth/passcode`), logout, dan `GET /api/v1/auth/me`.
  - Hashing password dengan `scrypt` + `timingSafeEqual`, token sesi di memori JS frontend, serta 6 peran RBAC (`OWNER`, `ADMINISTRATOR`, `EDITORIAL_MANAGER`, `CREATIVE_CONTRIBUTOR`, `REVIEWER`, `VIEWER`) dengan 15 permission granular.
- [ ] **Perlu verifikasi** — **Orkestrasi AI Workforce & Adapter Integrasi** (`server/orchestrator.ts`, `server/adapters/hermes.ts`, `server/adapters/n8n.ts`, `workflows/n8n/wf-02-creative-development.json`):
  - Seed 8 agent (`AH-00` s.d. `AH-07`), 8 koleksi knowledge (`KB-01` s.d. `KB-08`), dan definisi workflow (`WF-01` s.d. `WF-06`, `WF-SYS-ERROR-HANDLER`).
  - Adapter Hermes (OpenAI-compatible `/v1/models` & `/v1/chat/completions` + fallback `SIMULATED_DEV`), adapter n8n Pattern A dengan verifikasi HMAC-SHA256/secret & idempotency callback, serta `StorageAdapter` status stub.
- [ ] **Perlu verifikasi** — **Siklus Konten, Versioning & Governance Gate** (`server.ts`, `server/orchestrator.ts`):
  - Pembuatan konten, inisialisasi 10 pilot blueprint (`POST /api/v1/contents/pilot-init`), penyimpanan versi konten dengan hash SHA-256, invalidasi approval otomatis saat konten berubah, serta pemblokiran publikasi otomatis (`409 MVP_MANUAL_PUBLISHING_ONLY` + `403 APPROVAL_REQUIRED`).
- [ ] **Perlu verifikasi** — **Antarmuka Web Internal (13 View)** (`src/App.tsx`, `src/components/*`):
  - Command Center, Ask Your Workforce, Creative Workspace, Approval Center, AI Workforce Studio, Knowledge & Constitution Center, Workflow Monitor, Campaign Studio, Intelligence & Learning Center, Integrations, Users & Roles, Audit Logs, dan Settings.
- [ ] **Perlu verifikasi** — **Integration Test Suites** (`tests/integration/mvp-journey.test.ts`, `tests/integration/workforce-integrations.test.ts`):
  - Tersedia di repositori, menunggu instalasi dependensi untuk dijalankan.

---

## In Progress

- Tidak ada tugas yang sedang berlangsung (sesi dokumentasi telah selesai).

---

## Pending Tasks

- [ ] **Instalasi Dependensi & Verifikasi Build/Test Lokal**:
  - Pasang dependensi (`npm install` atau `bun install`) pada lingkungan yang memiliki akses registry.
  - Jalankan `npm run lint` (`tsc --noEmit`) dan `npm run build` (`vite build`).
  - Jalankan `npx tsx tests/integration/workforce-integrations.test.ts` dan `npx tsx tests/integration/mvp-journey.test.ts`.
- [ ] **Implementasi Runtime PostgreSQL / Prisma**:
  - Saat ini `database/prisma/schema.prisma` sudah ada, tetapi `server/adapters/store.ts` belum terhubung ke `@prisma/client` dan selalu berjalan di mode `SIMULATED_DEV`.
- [ ] **Implementasi Object Storage S3 SDK**:
  - `server/adapters/storage.ts` baru menyediakan pengecekan status env var (`Verifikasi konektivitas S3 SDK belum dijalankan.`) dan belum memiliki operasi upload/download objek ke S3.
- [ ] **Verifikasi Integrasi Live Hermes & n8n**:
  - Uji koneksi live ke instance Hermes Runtime dan n8n menggunakan konfigurasi `.env` / `docker-compose.yml` di lingkungan yang memiliki akses layanan tersebut.
- [ ] **Inisialisasi Git Repository** *(opsional, sesuai kebutuhan tim)*:
  - Direktori kerja saat ini belum memiliki `.git`.

---

## Known Issues

1. **Dependensi Proyek (`node_modules`) Tidak Terpasang**
   - **Bukti**: Pemeriksaan `Test-Path "node_modules"` mengembalikan `False`. Eksekusi `npm run lint` gagal dengan `'tsc' is not recognized`, `npm run build` gagal dengan `'vite' is not recognized`, dan `npx tsx ...` gagal dengan `npm error 403 Forbidden - GET https://registry.npmjs.org/tsx`.
   - **Dampak**: Type-checking, production build, server dev, dan integration tests belum dapat dijalankan di lingkungan kerja ini.
2. **Persistensi PostgreSQL Belum Aktif di Runtime**
   - **Bukti**: `server/adapters/store.ts` (baris 175–196) melaporkan `Driver Prisma/PostgreSQL runtime belum diaktifkan pada server Node.js ini` dan `@prisma/client` tidak tercantum di `package.json`.
   - **Dampak**: Data aplikasi hanya tersimpan di file JSON lokal (`.data/workforce-os-dev-store.json`), belum menggunakan PostgreSQL meskipun `DATABASE_URL` diisi.
3. **Konektivitas S3 Object Storage Belum Diimplementasikan**
   - **Bukti**: `server/adapters/storage.ts` hanya mengecek keberadaan `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` tanpa operasi SDK S3.
4. **Perbedaan Stack Referensi vs Implementasi Aktual**
   - **Bukti**: `referensi/AMANHARINI Workforce OS Technical Design Specification v1.0.md` merekomendasikan Next.js + NestJS, sedangkan implementasi aktual menggunakan Express (`server.ts`) + React/Vite (`src/`).

---

## Technical Decisions

- **Express + React/Vite Modular Monolith (Alih-alih Next.js + NestJS)**:
  - **Alasan**: Seluruh backend API, auth, orkestrator, dan serving Vite disatukan dalam `server.ts` dengan kontrak bersama di `src/shared/contracts.ts` agar sederhana dijalankan dan dikembangkan pada fase MVP.
- **Mode `SIMULATED_DEV` Terisolasi untuk Persistence, Hermes, n8n, dan Storage**:
  - **Alasan**: Memungkinkan pengembangan dan pengujian alur end-to-end tanpa ketergantungan wajib ke PostgreSQL, Hermes Runtime, n8n, atau S3, sambil tetap menjaga batas kontrak dan label eksplisit `SIMULATED_DEV` agar tidak menyamarkan simulasi sebagai layanan `LIVE`.
- **Publikasi Manual Saja pada MVP v1.0**:
  - **Alasan**: Sesuai `Product Constitution v1.0` dan guard di `server.ts` (`/api/v1/contents/:id/publish`), publikasi otomatis diblokir untuk memastikan kendali akhir tetap di tangan manusia.
- **Token Sesi di Memori JS (Tanpa `localStorage`)**:
  - **Alasan**: `src/lib/api.ts` menyimpan bearer token hanya di memori JS untuk mengurangi risiko eksposur token di browser storage.

---

## Last Session Summary

- Dilakukan analisis menyeluruh terhadap struktur proyek `d:\projects\amanharini_os`, konfigurasi (`package.json`, `tsconfig.json`, `vite.config.ts`, `docker-compose.yml`, `.env.example`), dokumen referensi (`referensi/`), skema database (`database/prisma/schema.prisma`), backend (`server.ts`, `server/*`), frontend (`src/*`), dan test (`tests/integration/*`).
- Diverifikasi bahwa `node_modules` belum terpasang dan workspace belum menjadi repositori Git, sehingga `npm run lint`, `npm run build`, dan integration tests belum dapat dieksekusi.
- Dibuat dua file dokumentasi utama di root proyek: `AGENTS.md` dan `STATUS.md`.

---

## Next Steps

1. **Pasang dependensi** di lingkungan dengan akses registry (`npm install` atau `bun install`).
2. **Jalankan validasi dasar**:
   - `npm run lint`
   - `npm run build`
   - `npx tsx tests/integration/workforce-integrations.test.ts`
   - `npx tsx tests/integration/mvp-journey.test.ts`
3. **Perbarui `STATUS.md`** dengan hasil aktual pengujian (tandai `[x]` fitur yang benar-benar terverifikasi lulus).
4. **Prioritaskan integrasi runtime produksi** sesuai kebutuhan rilis: hubungkan Prisma PostgreSQL di `server/adapters/store.ts`, implementasikan S3 SDK di `server/adapters/storage.ts`, dan uji koneksi live Hermes serta n8n.

---

## Important Notes

- **Jangan menandai `[x]` tanpa bukti eksekusi**: Semua fitur pada *Completed Features* saat ini sengaja ditandai `Perlu verifikasi` hingga test dan build berhasil dijalankan.
- **Jaga batas Env A vs Env B/C**: Jangan pernah menambahkan akses ke data jurnal personal konsumen (*Env A*) di skema maupun API.
- **Ikuti protokol `AGENTS.md`**: Selalu baca `AGENTS.md` dan `STATUS.md` sebelum memulai perubahan pada sesi berikutnya.
