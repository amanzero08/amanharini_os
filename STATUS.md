# PROJECT STATUS

## Project Overview

**amanharini Workforce OS** adalah aplikasi web internal untuk mengoordinasikan, meninjau, dan mengelola AI Workforce `amanharini` (`AH-00` s.d. `AH-07`), pengembangan konten editorial, tata kelola berbasis konstitusi (*Product Constitution v1.0*), serta persetujuan akhir oleh manusia.

Implementasi saat ini berupa **modular monolith TypeScript** menggunakan **Express** (`server.ts`, `server/*`), **React 19 + Vite + Tailwind CSS v4** (`src/*`), validasi kontrak **Zod** (`src/shared/contracts.ts`), skema **Prisma PostgreSQL** (`database/prisma/schema.prisma`), serta adapter integrasi **Hermes Agent**, **n8n**, dan **S3-compatible Storage**.

---

## Current State

- **Status Umum**: Seluruh Phase 1–5 pasca-MVP + fitur Publishing Handoff Kit, Real-Time SSE, CI Pipeline, Token Cost & Quota Guardrails, serta Jadwal Otomatis n8n (`WF-01` & `AH-07`) telah selesai dan terverifikasi. Dependensi terpasang via `pnpm` (termasuk `pg` dan `@aws-sdk/client-s3`). Type-check, production build, dan kedua integration test suite (`workforce-integrations.test.ts` 7/7, `mvp-journey.test.ts` 25/25) **lulus**.
- **Mode Eksekusi Saat Ini**: Keempat adapter inti (**PostgreSQL Supabase**, **n8n**, **Hermes Runtime + Gemini**, dan **Object Storage S3 Supabase**) semuanya terverifikasi **`CONNECTED` · `LIVE`**. Fallback `SIMULATED_DEV` tetap dipertahankan untuk test terisolasi.
- **Version Control**: Repositori Git sudah diinisialisasi di branch `main` dan terhubung ke `origin` (`https://github.com/amanzero08/amanharini_os.git`).

---

## Completed Features

> **Catatan Verifikasi**: Fitur di bawah ini teridentifikasi ada di dalam source code, namun eksekusi runtime, build, dan test suite **belum dijalankan/diverifikasi** pada sesi ini karena `node_modules` belum terpasang. Oleh karena itu status fungsionalitas runtime ditandai **Perlu verifikasi**.

- [x] **Dokumentasi Agen & Status Proyek** ([AGENTS.md](./AGENTS.md), [STATUS.md](./STATUS.md)):
  - Disusun berdasarkan analisis langsung struktur repositori, konfigurasi, skema Prisma, backend, frontend, dan suite test.
- [x] **Autentikasi & RBAC Server-Side** (`server.ts`, `server/adapters/store.ts`, `src/components/AuthGate.tsx`):
  - Terverifikasi melalui `mvp-journey.test.ts` (Step 1 & invariant RBAC): bootstrap Owner, login email+password (`scrypt`), token sesi, serta 6 peran RBAC dan permission enforcement server-side.
- [x] **Orkestrasi AI Workforce & Adapter Integrasi (Mode Simulasi & Mock HTTP)** (`server/orchestrator.ts`, `server/adapters/hermes.ts`, `server/adapters/n8n.ts`):
  - Terverifikasi melalui `workforce-integrations.test.ts` (7/7 PASS): `DEVELOPMENT_MODE` fallback, `DISCONNECTED`/`CONNECTED` health check, alur mock HTTP `n8n -> Hermes -> Callback`, proteksi duplicate callback/HMAC tampering/correlation mismatch, `OUTPUT_VALIDATION_FAILED`, bounded retries, dan stale callback pada job `CANCELLED`.
- [x] **Siklus Konten, Versioning & Governance Gate** (`server.ts`, `server/orchestrator.ts`):
  - Terverifikasi melalui `mvp-journey.test.ts` (15/15 PASS): pembuatan konten, draft `AH-05`, review konstitusi `AH-01`, alur approval manusia, preservasi versi lama, invalidasi approval saat versi berubah, pemblokiran approval oleh AI/webhook, pemblokiran publikasi otomatis, dan batas Env A.
- [x] **Type-Check & Production Build** (`package.json`, `vite.config.ts`, `tsconfig.json`):
  - Terverifikasi lulus: `pnpm run lint` (`tsc --noEmit`) dan `pnpm run build` (`vite build` menghasilkan `dist/`).
- [x] **Phase 1 Governance & UX Hardening** ([server.ts](./server.ts), [CreativeWorkspace.tsx](./src/components/CreativeWorkspace.tsx), [GrowthAndAdminViews.tsx](./src/components/GrowthAndAdminViews.tsx), [App.tsx](./src/App.tsx)):
  - Hard-block `409 CONSTITUTIONAL_BLOCK` pada `submit-approval` bila review `AH-01` terakhir `REJECT` atau punya issue `HIGH` (terverifikasi 16/16 di `mvp-journey.test.ts`).
  - Auto-refresh detail konten saat job aktif (`QUEUED`/`RUNNING`), ikon lonceng notifikasi persisten di Top Bar, serta `id`/`name`/`label`/`autocomplete="new-password"` pada form tambah pengguna.
- [x] **Phase 2 Keamanan API & Observabilitas** ([logger.ts](./server/lib/logger.ts), [rateLimit.ts](./server/lib/rateLimit.ts), [server.ts](./server.ts)):
  - Rate limiting sliding-window pada `/api/v1/auth/*` (25 req/menit) dan `/api/v1/*` (300 req/menit) dengan respons `429 RATE_LIMIT_EXCEEDED` (terverifikasi 17/17 di `mvp-journey.test.ts`).
  - Structured JSON operational logger dengan redaksi field sensitif otomatis (`redactSensitiveFields`), terpisah dari `audit_logs`.
- [x] **Antarmuka Web Internal (13 View) di Browser** (`src/App.tsx`, `src/components/*`):
  - Terverifikasi melalui Browser subagent di `http://localhost:3000`: seluruh 13 view sidebar tampil tanpa error konsol atau kegagalan jaringan; alur Creative Workspace (`AH-CNT-0001`, versi `v2`) → Approval Center (`APR-0001`, `APPROVED`) → Audit Logs berjalan end-to-end.

---

## In Progress

- Tidak ada tugas yang sedang berlangsung (sesi dokumentasi telah selesai).

---

## Pending Tasks

- [x] **Instalasi Dependensi & Verifikasi Build/Test Lokal**:
  - Selesai: `pnpm install` berhasil setelah konfigurasi `allowBuilds` di [pnpm-workspace.yaml](file:///d:/projects/amanharini_os/pnpm-workspace.yaml); `pnpm run lint`, `pnpm run build`, `workforce-integrations.test.ts`, dan `mvp-journey.test.ts` semua lulus.
- [x] **Phase 3 Persistensi Relasional PostgreSQL & Transaksi Atomik** ([002_relational_tables_and_indexes.sql](./database/migrations/002_relational_tables_and_indexes.sql), [postgresSync.ts](./server/adapters/postgresSync.ts), [store.ts](./server/adapters/store.ts)):
  - Ditambahkan tabel relasional & indeks lengkap (`user_sessions`, `conversations`, `conversation_messages`, `workflow_runs`, `processed_callbacks`, `user_notifications`, `assets`, `execution_plans`).
  - Setiap mutasi di mode `LIVE` kini disinkronkan secara atomik (`BEGIN ... COMMIT / ROLLBACK`) ke seluruh tabel relasional PostgreSQL + `audit_logs` append-only. Terverifikasi tersinkronisasi: `1` user, `8` agents, `8` kb_docs, `12` contents, `18` versions, `10` jobs, `55` audit_logs.
- [x] **Phase 4 Execution Plan, Job Lifecycle & Evaluasi Kualitas** ([contracts.ts](./src/shared/contracts.ts), [hermes.ts](./server/adapters/hermes.ts), [orchestrator.ts](./server/orchestrator.ts), [server.ts](./server.ts), [ApprovalCenter.tsx](./src/components/ApprovalCenter.tsx)):
  - `CAPABILITY_REGISTRY` & `validateAgentCapability` memvalidasi otoritas agent per `jobType` di server; `ProposedJobPlan` diperkaya `steps[]`, `riskTier`, `planStatus`, dan `knowledgeSnapshot`.
  - Siklus job diperluas dengan `CANCEL_REQUESTED` + fencing callback terlambat, endpoint `/jobs/:id/transition`, background outbox reconciler (30s), pencatatan `usage` token Hermes (`estimatedCostUsd: 'UNKNOWN'`), serta rubrik kualitas kreatif 1–5 di `ApprovalCenter`.
- [x] **Phase 5 S3 Storage SDK, Workflow Lengkap & Version Diff UI** ([storage.ts](./server/adapters/storage.ts), [wf-01-content-discovery.json](./workflows/n8n/wf-01-content-discovery.json), [wf-sys-error-handler.json](./workflows/n8n/wf-sys-error-handler.json), [CreativeWorkspace.tsx](./src/components/CreativeWorkspace.tsx)):
  - Implementasi `@aws-sdk/client-s3` (`ping`, `uploadObject`, `getObjectBytes`) terverifikasi `CONNECTED` (`LIVE`) & upload/download roundtrip ke bucket `amanharini-assets` pada Supabase Storage lokal (`http://127.0.0.1:55421/storage/v1/s3`).
  - Diekspor definisi workflow `WF-01` dan `WF-SYS-ERROR-HANDLER` serta ditambahkan diff baris versi di `CreativeWorkspace`.
- [x] **Seleksi Rekomendasi Konstitusi untuk Revisi Naskah** ([CreativeWorkspace.tsx](./src/components/CreativeWorkspace.tsx)):
  - Rekomendasi dari review `AH-01` terbaru tampil sebagai daftar checkbox di panel *Editor Naskah* (`Pilih Semua` / `Kosongkan`) sehingga manusia bebas memilih rekomendasi mana yang ingin dijalankan `AH-05` atau diabaikan, disertai tombol *"Bawa ke Revisi Naskah (AH-05)"* pada kartu review di tab *Tinjauan Konstitusi*.
- [x] **Uji Pilot 10 Konten & Workflow n8n Lengkap** ([wf-01-content-discovery.json](./workflows/n8n/wf-01-content-discovery.json), [wf-sys-error-handler.json](./workflows/n8n/wf-sys-error-handler.json)):
  - `WF-01`, `WF-02`, dan `WF-SYS-ERROR-HANDLER` aktif di n8n (`http://localhost:5678`); uji E2E Pilot #3 (`AH-CNT-0004`) terverifikasi penuh di browser (`AH-05` `v2` + `AH-01` `REV-0003` + `APR-0004` rubrik `4.5/5`).
- [x] **Upload & Lampiran Aset Media ke S3** ([server.ts](./server.ts), [storage.ts](./server/adapters/storage.ts), [postgresSync.ts](./server/adapters/postgresSync.ts), [CreativeWorkspace.tsx](./src/components/CreativeWorkspace.tsx)):
  - Endpoint `POST /api/v1/contents/:id/assets` (maks. 5 MB, allowlist MIME, SHA-256, RBAC `content:write`) dan `GET /api/v1/assets/:assetId/download` terhubung ke S3 (`amanharini-assets`) serta tersinkron ke tabel `assets` PostgreSQL; tab **Aset Media** ditambahkan di `CreativeWorkspace` (terverifikasi 19/19 di `mvp-journey.test.ts`).
- [x] **Production Brief (`AH-06` / `WF-03`) & Weekly Learning (`AH-07` / `WF-06`)** ([orchestrator.ts](./server/orchestrator.ts), [hermes.ts](./server/adapters/hermes.ts), [CreativeWorkspace.tsx](./src/components/CreativeWorkspace.tsx), [GrowthAndAdminViews.tsx](./src/components/GrowthAndAdminViews.tsx)):
  - `AH-06` dan `AH-07` diaktifkan; `PRODUCTION_BRIEF` wajib konten `APPROVED` untuk menyusun konsep visual, shot list, checklist aset, dan audio notes (status transisi ke `PRODUCTION`).
  - `WEEKLY_LEARNING` mengagregasi metrik konten, rubrik kreatif 1–5, dan distribusi `AH-01` menjadi `LearningRecord` (`PENDING_REVIEW`) di *Intelligence & Learning Center* (terverifikasi 20/20 di `mvp-journey.test.ts`).
- [x] **Sortir Kolom Tabel Content Library** ([CreativeWorkspace.tsx](./src/components/CreativeWorkspace.tsx)):
  - Ketujuh header kolom (`Kode`, `Judul & Serial`, `Pilar`, `Status`, `AH-01`, `Versi`, `Diperbarui`) mendukung sortir naik/turun.
- [x] **Campaign Strategy & Copywriting (`AH-03`, `AH-04` / `WF-05`)** ([server.ts](./server.ts), [orchestrator.ts](./server/orchestrator.ts), [hermes.ts](./server/adapters/hermes.ts), [GrowthAndAdminViews.tsx](./src/components/GrowthAndAdminViews.tsx)):
  - Seluruh **8/8 AI Workforce (`AH-00`–`AH-07`)** kini aktif; `CAMPAIGN_STRATEGY` (`AH-03`), `CAMPAIGN_COPY` (`AH-04`), dan `POST /api/v1/campaigns/:id/link-content` terhubung penuh di `CampaignStudio` (terverifikasi 21/21 di `mvp-journey.test.ts`).
- [x] **Approval `LearningRecord` (`AH-07` Continuous Learning)** ([server.ts](./server.ts), [GrowthAndAdminViews.tsx](./src/components/GrowthAndAdminViews.tsx)):
  - Endpoint `PATCH /api/v1/intelligence/learnings/:id/decision` (`APPROVED` / `ARCHIVED`, promosi otomatis ke `APPROVED_IMPROVEMENT`) beserta tombol keputusan di *Intelligence & Learning Center* (terverifikasi di `mvp-journey.test.ts`).
- [x] **Dockerize Aplikasi & Reverse Proxy HTTPS** ([Dockerfile](./Dockerfile), [.dockerignore](./.dockerignore), [Caddyfile](./Caddyfile), [docker-compose.yml](./docker-compose.yml)):
  - Multi-stage `Dockerfile` + `Caddyfile` + `docker-compose.yml` (`profiles: ["production"]`) tervalidasi via `docker compose config`, smoke test container (`~3s` startup), dan uji reverse proxy `caddy:2-alpine` (`200 OK` + security headers).
- [x] **Publishing Handoff Kit & Real-Time SSE Updates** ([events.ts](./server/lib/events.ts), [server.ts](./server.ts), [orchestrator.ts](./server/orchestrator.ts), [api.ts](./src/lib/api.ts), [App.tsx](./src/App.tsx), [CreativeWorkspace.tsx](./src/components/CreativeWorkspace.tsx)):
  - Endpoint `GET /api/v1/contents/:id/handoff-kit` (`json` / `markdown` download, guard `409 HANDOFF_NOT_READY`, audit `HANDOFF_KIT_EXPORTED`) dan tombol unduh di *Creative Workspace*.
  - Stream SSE `GET /api/v1/events` + `subscribeWorkforceEvents` (`fetch` + `ReadableStream` dengan Bearer token di memori JS) untuk pembaruan instan notifikasi dan status job (terverifikasi 23/23 di `mvp-journey.test.ts`).
- [x] **CI Pipeline GitHub Actions** ([ci.yml](./.github/workflows/ci.yml)):
  - Workflow otomatis pada `push`/`pull_request` ke `main` untuk menjalankan `pnpm install --frozen-lockfile`, `pnpm run lint`, `pnpm run build`, `workforce-integrations.test.ts`, dan `mvp-journey.test.ts` (terverifikasi hijau di GitHub Actions).
- [x] **Token Cost & Quota Guardrails untuk Hermes** ([tokenQuota.ts](./server/lib/tokenQuota.ts), [hermes.ts](./server/adapters/hermes.ts), [orchestrator.ts](./server/orchestrator.ts), [server.ts](./server.ts), [GrowthAndAdminViews.tsx](./src/components/GrowthAndAdminViews.tsx)):
  - Estimasi biaya USD per model (`estimateTokenCostUsd`), agregasi pemakaian harian/bulanan & per agent (`GET /api/v1/usage/summary`), pengaturan batas kuota (`PUT /api/v1/usage/quota` dengan RBAC `integration:manage`), guardrail `429 QUOTA_EXCEEDED` di `createAndDispatchJob`, serta panel **Pemakaian Token & Kuota Hermes** di *Integrations* (terverifikasi 24/24 di `mvp-journey.test.ts`).
- [x] **Jadwal Otomatis `WF-01` & `AH-07` di n8n** ([server.ts](./server.ts), [wf-sched-content-discovery.json](./workflows/n8n/wf-sched-content-discovery.json), [wf-06-weekly-learning.json](./workflows/n8n/wf-06-weekly-learning.json)):
  - Endpoint `POST /api/v1/internal/schedules/trigger` terproteksi `requireWebhookSecret` dengan idempotensi harian (`WF-01-DISCOVERY` & `WF-06-WEEKLY-LEARNING`) + workflow cron n8n (terverifikasi 25/25 di `mvp-journey.test.ts`).
- [x] **Verifikasi Integrasi Live n8n**:
  - Container n8n lokal aktif di `http://localhost:5678`, workflow [wf-02-creative-development.json](file:///d:/projects/amanharini_os/workflows/n8n/wf-02-creative-development.json) ter-publish, ping `/healthz` (`CONNECTED`, `35 ms`), dan eksekusi live `RUN-0001` (`JOB-0001`) berstatus `COMPLETED` (`LIVE`).
- [x] **Verifikasi Integrasi Live Hermes Runtime**:
  - Container `amanharini_os-hermes` (`nousresearch/hermes-agent:latest`, port `8642`) aktif dengan backend `provider: gemini`, `model.default: gemini-3.5-flash-lite`. `hermesAdapter.ping()` terverifikasi `CONNECTED` (`LIVE`, `80 ms`), dan `hermesAdapter.execute()` (`SCRIPT_GENERATION`) lulus validasi skema (`COMPLETED`, `LIVE`, `validated: true`).
- [x] **Inisialisasi Git Repository**:
  - Sudah diinisialisasi di branch `main` dan di-push ke `https://github.com/amanzero08/amanharini_os.git`.

---

## Known Issues

1. **Persistensi PostgreSQL Menggunakan Driver `pg` (Alih-alih `@prisma/client` CLI)**
   - **Bukti**: Instalasi `@prisma/client` dan `prisma` gagal akibat timeout koneksi registry npm yang lambat (`1–21 KiB/s`). Sebagai solusi ringan yang kompatibel dengan skema di `database/prisma/schema.prisma`, digunakan driver `pg` (`8.23.1`) di [store.ts](file:///d:/projects/amanharini_os/server/adapters/store.ts) dan migrasi SQL di [001_init_workforce_os.sql](file:///d:/projects/amanharini_os/database/migrations/001_init_workforce_os.sql).
2. **Konflik Port PostgreSQL Host saat Menjalankan Seluruh `docker-compose.yml`**
   - **Bukti**: Port `5432` sudah digunakan oleh container `aman-postgres`, sehingga service `n8n` dijalankan terpisah dengan `docker compose up -d n8n`.
3. **Perbedaan Stack Referensi vs Implementasi Aktual**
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

- Inisialisasi Git & push awal ke `https://github.com/amanzero08/amanharini_os.git`.
- Menjalankan container `n8n` melalui `docker compose up -d n8n` (aktif di `http://localhost:5678`, `/healthz` mengembalikan `200 {"status":"ok"}`).
- Menyelesaikan error `ERR_PNPM_IGNORED_BUILDS` dengan mengatur `allowBuilds` (`esbuild: true`) di [pnpm-workspace.yaml](file:///d:/projects/amanharini_os/pnpm-workspace.yaml) dan menjalankan `pnpm install`.
- Verifikasi Fase 1 E2E di browser (`http://localhost:3000`): 13/13 view tampil bersih tanpa error konsol/network, dan alur Creative Workspace → Approval Center → Audit Logs berhasil diuji end-to-end.
- Diimpor & diaktifkan `WF-01` dan `WF-SYS-ERROR-HANDLER` di n8n, serta dijalankan uji Pilot 10 Konten di browser (`AH-CNT-0004`: `AH-05` `v2`, `AH-01` `REV-0003` `REVISE/PARTIAL`, `APR-0004` disetujui dengan rubrik `4.5/5`).
- Ditambahkan fitur **Seleksi Rekomendasi Konstitusi** pada [CreativeWorkspace.tsx](file:///d:/projects/amanharini_os/src/components/CreativeWorkspace.tsx) agar rekomendasi `AH-01` muncul sebagai checkbox opsional di panel revisi `AH-05` dan tombol *"Bawa ke Revisi Naskah (AH-05)"* di tab *Tinjauan Konstitusi*; terverifikasi lulus `pnpm run lint` dan `pnpm run build` (`1.40s`).
- Diselesaikan **Approval `LearningRecord`** (`PATCH /api/v1/intelligence/learnings/:id/decision`, UI tombol Setujui/Arsipkan, + test) dan **Dockerize Aplikasi** (`Dockerfile` multi-stage, `.dockerignore`, `Caddyfile` HTTPS, dan update `docker-compose.yml`). Lulus `pnpm run lint`, `pnpm run build`, `docker compose --profile production config`, `workforce-integrations.test.ts` (7/7), dan `mvp-journey.test.ts` (21/21).
- Dioptimalkan stage `runner` di [Dockerfile](./Dockerfile) (menghapus `corepack` runtime dan menjalankan `./node_modules/.bin/tsx server.ts` langsung); terverifikasi `docker build` & smoke test container (`GET /api/v1/health` `200`, `GET /` `200`, startup ~3 detik tanpa unduhan `pnpm` saat runtime), serta uji reverse proxy [Caddyfile](./Caddyfile) (`caddy:2-alpine`).
- Diimplementasikan **Publishing Handoff Kit** (`GET /api/v1/contents/:id/handoff-kit`) dan **Real-Time SSE Updates** ([events.ts](./server/lib/events.ts), `GET /api/v1/events`, `subscribeWorkforceEvents`); lulus `pnpm run lint`, `pnpm run build`, `workforce-integrations.test.ts` (7/7), dan `mvp-journey.test.ts` (23/23), lalu di-push ke `origin/main` (`3bb95d1`).
- Restart `pnpm dev` dengan `.env` terbaru dan terverifikasi keempat adapter (`postgres`, `hermes`, `n8n`, `storage`) berstatus `CONNECTED · LIVE`.
- Ditambahkan workflow CI GitHub Actions di [.github/workflows/ci.yml](./.github/workflows/ci.yml) (`lint`, `build`, dan kedua suite integration test) dan terverifikasi lulus hijau (run `50742022788`).
- Diimplementasikan **Token Cost & Quota Guardrails** ([tokenQuota.ts](./server/lib/tokenQuota.ts), `GET /api/v1/usage/summary`, `PUT /api/v1/usage/quota`, guardrail `429 QUOTA_EXCEEDED`, dan panel UI di *Integrations*); lulus `pnpm run lint`, `pnpm run build`, `workforce-integrations.test.ts` (7/7), dan `mvp-journey.test.ts` (24/24).

- Diimplementasikan **Jadwal Otomatis `WF-01` & `AH-07`** (`POST /api/v1/internal/schedules/trigger`, [wf-sched-content-discovery.json](./workflows/n8n/wf-sched-content-discovery.json), [wf-06-weekly-learning.json](./workflows/n8n/wf-06-weekly-learning.json)); lulus `pnpm run lint`, `pnpm run build`, `workforce-integrations.test.ts` (7/7), dan `mvp-journey.test.ts` (25/25).
- Ditambahkan dokumentasi resmi [AMANHARINI Design System v1.0.md](./referensi/AMANHARINI%20Design%20System%20v1.0.md) & Adendum Pasal 23.2 pada [AMANHARINI Product Philosophy & Experience Constitution v1.0.md](./referensi/AMANHARINI%20Product%20Philosophy%20%26%20Experience%20Constitution%20v1.0.md) (*Modern Organic Minimalism*).
- Ditambahkan dokumen Knowledge Base **`KB-02-002`** (*Sistem Desain, Identitas Visual & Aset Brand amanharini v1.0*) di [seed.ts](./server/seed.ts) dengan sinkronisasi idempoten di [store.ts](./server/adapters/store.ts).
- Diimplementasikan modul [brandAssets.ts](./src/shared/brandAssets.ts), halaman [DesignSystemView.tsx](./src/components/DesignSystemView.tsx) (Prototipe Interaktif Env A Sandbox, Design System & Brand Assets lengkap dengan unduh SVG/PNG, 4 *Signature Navigation Icons*, dan Token CSS/Tailwind), serta menu Sidebar **Design System** di [Sidebar.tsx](./src/components/Sidebar.tsx), [App.tsx](./src/App.tsx), dan [api.ts](./src/lib/api.ts); lulus `pnpm run lint`, `pnpm run build` (`1.37s`), `workforce-integrations.test.ts` (7/7), dan `mvp-journey.test.ts` (25/25).

---

## Next Steps

1. *(Opsional)* Impor [wf-sched-content-discovery.json](./workflows/n8n/wf-sched-content-discovery.json) dan [wf-06-weekly-learning.json](./workflows/n8n/wf-06-weekly-learning.json) ke n8n (`http://localhost:5678`) bila ingin mengaktifkan jadwal cron otomatis.
2. *(Jangka panjang)* **Migrasi Stack ADR-002** (NestJS + Next.js + Prisma) dan integrasi OIDC bila dibutuhkan untuk deployment multi-tim.

---

## Important Notes

- **Jangan menandai `[x]` tanpa bukti eksekusi**: Semua fitur pada *Completed Features* saat ini sengaja ditandai `Perlu verifikasi` hingga test dan build berhasil dijalankan.
- **Jaga batas Env A vs Env B/C**: Jangan pernah menambahkan akses ke data jurnal personal konsumen (*Env A*) di skema maupun API.
- **Ikuti protokol `AGENTS.md`**: Selalu baca `AGENTS.md` dan `STATUS.md` sebelum memulai perubahan pada sesi berikutnya.
