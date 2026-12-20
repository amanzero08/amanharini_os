AMANHARINI WORKFORCE OS
Vertical Slice Implementation Plan v1.0

Status: Proposed for Engineering Execution
Pendekatan: Incremental, Test-Driven, Constitution-First
Arsitektur: Hermes Agent + n8n + PostgreSQL + Workforce OS

1. Executive Summary

Setelah menyusun Blueprint, PRD, Technical Design Specification, dan Engineering Readiness Addendum, langkah paling tepat adalah membuktikan bahwa seluruh komponen utama dapat bekerja sebagai satu sistem yang terintegrasi.

Saya merekomendasikan pendekatan Vertical Slice First.

Artinya, kita tidak membangun semua fitur Workforce OS sekaligus.

Kita membangun satu alur kerja lengkap, mulai dari instruksi manusia sampai hasil AI diperiksa, direvisi, disetujui, dan disimpan.

Tujuan utama

Membuktikan bahwa:

Satu manusia dapat mengarahkan AI Workforce melalui satu aplikasi, sementara sistem mengoordinasikan pekerjaan AI, menjaga konsistensi filosofi amanharini, dan memastikan seluruh keputusan dapat dipertanggungjawabkan.

Hasil yang ditargetkan

Vertical Slice 01: AI-Assisted Content Creation

Alur:

Human memberikan instruksi.
Coordinator memahami tujuan.
Sistem menyusun execution plan.
Researcher mengumpulkan insight.
Scriptwriter membuat draft.
Philosophy Guardian mengevaluasi.
Human memberikan revisi.
AI memperbaiki draft.
Human memberikan persetujuan.
Sistem menyimpan hasil beserta riwayatnya.

Tidak ada publikasi otomatis.

2. Batas Implementasi
2.1 Komponen wajib
Komponen	Teknologi	Status
Frontend	Next.js + TypeScript	Dibangun
Backend	NestJS + TypeScript	Dibangun
Database	PostgreSQL	Dibangun
ORM	Prisma	Dibangun
Workflow Engine	n8n	Diintegrasikan
AI Runtime	Hermes Agent	Diintegrasikan
Hermes Adapter	HTTP Adapter	Dibangun
Authentication	OIDC	Minimal
Knowledge Repository	PostgreSQL	Minimal
Human Approval	Backend Service	Wajib

Pemilihan ini mengikuti arsitektur yang sudah ditetapkan dalam TDS.

2.2 Fitur yang tidak dibangun

Untuk vertical slice pertama, kita menunda:

Campaign Studio.
Automated publishing.
Social media integrations.
AI image/video production.
Advanced analytics.
Community management.
Autonomous learning.
Agent marketplace.
Complex multi-agent orchestration.

Prinsip: Bangun fondasi yang dapat diperluas, tetapi hanya implementasikan kemampuan yang diperlukan untuk membuktikan alur pertama.

3. Target System Architecture

Arsitektur implementasi yang saya rekomendasikan:

Presentation Layer

Workforce Web menggunakan Next.js.
Tiga workspace utama: Ask Your Workforce, Creative Workspace, dan Approval Center.

Application Layer

Workforce API menggunakan NestJS.
Mengelola authorization, jobs, content versions, reviews, approvals, dan audit.

Orchestration Layer

n8n menerima pekerjaan dari backend.
Menjalankan tahapan workflow.
Menghubungkan backend dengan Hermes Adapter.

Intelligence Layer

Hermes menjalankan kemampuan AI berdasarkan konfigurasi logical worker.

Persistence Layer

PostgreSQL menyimpan operational state.
Database menjadi sumber kebenaran untuk status bisnis.

Hermes mempunyai API server dengan endpoint HTTP kompatibel OpenAI, sehingga rancangan HTTP Adapter dapat diuji menggunakan antarmuka tersebut.

4. Model Implementasi: Delapan Work Packages

Saya menyarankan delapan paket pekerjaan berurutan.

Setiap paket memiliki deliverables, dependensi, dan exit criteria.

WP-01: Foundation & Development Environment

Objective: Menyiapkan fondasi aplikasi dan lingkungan pengembangan.

Pekerjaan
Membuat monorepo.
Mengonfigurasi Next.js.
Mengonfigurasi NestJS.
Menyiapkan PostgreSQL.
Menyiapkan Prisma dan migrasi database.
Menyiapkan n8n.
Menyiapkan Hermes Runtime.
Mengonfigurasi Docker Compose.
Menyiapkan environment variables dan secrets.
Menambahkan health checks.
Struktur repository
amanharini-workforce-os/
├── apps/
│   ├── web/
│   └── api/
├── services/
│   └── hermes-adapter/
├── packages/
│   ├── contracts/
│   └── config/
├── agents/
│   ├── AH-00/
│   ├── AH-01/
│   ├── AH-02/
│   └── AH-05/
├── workflows/
│   └── n8n/
├── database/
│   └── prisma/
├── infrastructure/
├── tests/
└── docker-compose.yml

Deliverables
Aplikasi web dapat dibuka.
Backend API berjalan.
Database terhubung.
n8n dapat menerima request internal.
Hermes dapat dipanggil melalui HTTP.
Exit criteria

Semua komponen dapat berkomunikasi menggunakan koneksi yang terautentikasi pada batas layanan yang memerlukannya.

WP-02: Job Management & State Machine

Objective: Membuat sistem mampu menciptakan, menjalankan, dan melacak pekerjaan.

Database minimum

Implementasikan:

users
agents
agent_configs
execution_plans
jobs
job_attempts
job_events
workflow_runs
outbox_events
audit_logs
Backend API
Endpoint	Fungsi
POST /jobs	Membuat pekerjaan
GET /jobs/:id	Detail pekerjaan
GET /jobs/:id/events	Riwayat eksekusi
POST /jobs/:id/retry	Mengulang pekerjaan
POST /jobs/:id/cancel	Meminta pembatalan
GET /agents	Daftar logical workers
Business rules

Implementasikan:

Job ID unik.
Idempotency key.
Status transitions.
Attempt tracking.
Correlation ID.
Error classification.
Cancellation handling.

Pembuatan job dan outbox event harus menjadi satu operasi transaksional. Prisma menyediakan mekanisme transaksi yang dapat digunakan untuk menjaga konsistensi operasi database tersebut.

Exit criteria

Pengguna dapat membuat pekerjaan, melihat statusnya, dan memeriksa riwayatnya meskipun workflow mengalami kegagalan.

WP-03: Hermes Adapter & Capability Routing

Objective: Mengintegrasikan kecerdasan AI tanpa membuat aplikasi bergantung langsung pada struktur internal Hermes.

Kemampuan yang diaktifkan
Capability	Logical Worker
PLAN_TASK	AH-00 Coordinator
RESEARCH	AH-02 Researcher
WRITE_DRAFT	AH-05 Scriptwriter
CONSTITUTIONAL_REVIEW	AH-01 Guardian
REVISE_DRAFT	AH-05 Scriptwriter

Kelima capability tersebut dapat menggunakan satu Hermes runtime apabila isolasi konfigurasi dan pembatasan aksesnya berhasil diuji.

Pekerjaan
Membuat Capability Registry.
Membuat Agent Configuration Loader.
Membuat Hermes HTTP Client.
Membuat Context Builder.
Membuat Structured Output Validator.
Mengimplementasikan tool permissions.
Mengimplementasikan timeout dan retry policy.
Mencatat execution metadata.
Kontrak output

Setiap pekerjaan AI harus menghasilkan:

{
  "job_id": "JOB-0001",
  "capability": "WRITE_DRAFT",
  "agent_code": "AH-05",
  "status": "COMPLETED",
  "output": {
    "title": "Kebaikan yang Tidak Terlihat",
    "script": "...",
    "caption": "..."
  },
  "metadata": {
    "constitution_version": "1.0",
    "agent_config_version": 1
  }
}


Contoh ini merupakan kontrak internal yang diusulkan, bukan format respons bawaan Hermes.

Exit criteria

Backend berhasil meminta satu draft melalui Hermes Adapter dan menyimpan output valid beserta metadata eksekusinya.

WP-04: n8n Workflow Integration

Objective: Membuat orkestrasi pekerjaan yang dapat dikendalikan dan dipulihkan.

Workflow pertama

WF-VS01: Content Draft Generation

Urutan:

Authenticated Webhook Trigger.
Validate Job Reference.
Fetch Job Context.
Check Execution Permission.
Resolve Capability.
Invoke Hermes Adapter.
Validate Response.
Save Result via Workforce API.
Update Job State.
Emit Completion Event.

n8n menyediakan Webhook Trigger untuk menerima pemanggilan HTTP dan menjalankan workflow.

Workflow kedua

WF-SYS-ERROR

Fungsinya:

Menangkap kegagalan.
Menormalisasi error.
Memberitahukan backend.
Mencatat execution history.
Mengidentifikasi pekerjaan yang memerlukan tindakan.

n8n menyediakan Error Trigger untuk menjalankan workflow penanganan kegagalan dari workflow otomatis.

Exit criteria

Satu pekerjaan AI dapat dieksekusi melalui n8n, dan kegagalannya dapat ditangani tanpa kehilangan riwayat pekerjaan.

5. WP-05: Creative Workspace

Objective: Menyediakan lingkungan kerja untuk mengembangkan konten bersama AI.

Untuk tahap awal, cukup bangun tiga halaman.

A. Ask Your Workforce

Pengguna dapat:

Menuliskan instruksi.
Melihat proposed execution plan.
Menjalankan pekerjaan.
Memantau status.
Membaca hasil.
Meminta revisi.
B. Content Workspace

Pengguna dapat:

Membaca draft.
Mengedit naskah.
Menyimpan versi.
Melihat constitutional review.
Memberikan instruksi revisi.
C. Content History

Pengguna dapat melihat:

Draft pertama.
Revisi berikutnya.
Perubahan yang dilakukan.
Feedback manusia.
Agent yang menghasilkan versi.
Status persetujuan.
Data minimum

Implementasikan:

content_items
content_versions
content_comments
content_reviews
Exit criteria

Pengguna dapat membuat draft, meminta revisi AI, mengedit hasil, dan menyimpan versi baru tanpa menghilangkan riwayat sebelumnya.

6. WP-06: Constitution & Human Governance

Ini adalah work package paling kritis.

Tujuannya membuktikan bahwa governance amanharini bukan sekadar instruksi kepada model AI.

Constitutional Review

AH-01 harus mengevaluasi:

Human dignity.
No forced positivity.
No emotional manipulation.
Truthfulness.
Brand consistency.
Reflect, never preach.

Hasil evaluasi:

ACCEPT
REVISE
REJECT

Setiap review harus terhubung dengan versi konten tertentu.

Human Approval

Pengguna berwenang dapat:

Approve.
Request Revision.
Reject.
Aturan wajib

Approval harus mencatat:

Content ID.
Content version.
Content hash.
Reviewer.
Decision.
Timestamp.

Perubahan terhadap konten yang telah disetujui membatalkan keberlakuan approval untuk versi yang berubah.

Exit criteria

Tidak ada konten yang dapat berubah menjadi editorial APPROVED tanpa persetujuan manusia yang sah.

Untuk MVP ini, editorial APPROVED juga tidak boleh otomatis menghasilkan tindakan publikasi.

7. WP-07: End-to-End Integration

Objective: Menguji seluruh alur sebagai satu sistem.

Gunakan skenario berikut.

Skenario utama

Pengguna memasukkan:

Buatkan satu konten Little Goodness tentang kebaikan sederhana yang sering tidak kita sadari. Gunakan bahasa natural, tidak sentimental, dan tidak menggurui.

Sistem harus:

Membuat execution plan.
Melakukan validasi.
Menjalankan Research capability.
Menghasilkan research brief.
Menjalankan Scriptwriter.
Menghasilkan draft.
Menjalankan Philosophy Guardian.
Menyimpan review.
Menampilkan draft kepada manusia.
Menerima permintaan revisi.
Menghasilkan versi baru.
Mengizinkan manusia melakukan approval.
Menyimpan seluruh riwayat.
Skenario kegagalan

Uji juga:

Test	Hasil yang diharapkan
Hermes tidak tersedia	Job gagal terkendali
n8n gagal	Status dan error tercatat
Output JSON tidak valid	Ditolak validator
Callback duplikat	Tidak menghasilkan duplikasi
Konten berubah setelah approval	Approval lama tidak berlaku
Pengguna tidak berwenang	Approval ditolak
Job dibatalkan	Hasil terlambat tidak mengubah status
Knowledge tidak diizinkan	Akses ditolak
Batas eksekusi terlampaui	Eksekusi dihentikan sesuai kebijakan
Exit criteria

Semua skenario kritis lulus dengan catatan pengujian yang dapat diperiksa.

8. WP-08: Ten-Content Pilot

Setelah integrasi utama berhasil, jalankan pilot yang telah ditentukan dalam Blueprint dan PRD.

Kategori	Jumlah
Brand Introduction	2
Goodness We Do	2
Goodness We Receive	2
Goodness We Witness	1
Goodness We Realize	1
Life As It Is	1
Reflection & Awareness	1
Total	10

Setiap konten diproses melalui seluruh vertical slice.

Evaluasi

Ukur:

Operational

Job completion rate.
Failed executions.
Revision count.
Token usage dan biaya.
Human review workload.

Editorial

Constitutional alignment.
Factual correction.
Creative quality.
Human approval rate.

Experience

Kemudahan memberikan instruksi.
Kemudahan melakukan revisi.
Kejelasan status pekerjaan.
Kemudahan menemukan hasil dan riwayat.
Exit criteria

Kesepuluh konten mempunyai riwayat yang lengkap dan dapat ditelusuri dari instruksi awal sampai keputusan editorial akhir.

9. Urutan Eksekusi yang Direkomendasikan

Ini adalah urutan dependensi engineering, bukan estimasi waktu pengerjaan.

Tahap	Work Package	Ketergantungan
1	WP-01 Foundation	Tidak ada
2	WP-02 Job Management	WP-01
3	WP-03 Hermes Adapter	WP-01, kontrak WP-02
4	WP-04 n8n Integration	WP-02 dan WP-03
5	WP-05 Creative Workspace	API WP-02, output WP-03
6	WP-06 Governance	Fondasi authorization sejak WP-01; integrasi penuh dengan WP-05
7	WP-07 End-to-End Testing	WP-01 sampai WP-06
8	WP-08 Pilot	WP-07 lulus

Catatan penting: Authorization, audit, dan pembatasan akses harus mulai dibangun sejak fondasi, bukan baru diperkenalkan pada WP-06.

10. Engineering Backlog Prioritas

Saya menyarankan menentukan backlog pertama berdasarkan dependensi nyata, bukan modul aplikasi.

P0: Wajib untuk alur pertama
Monorepo dan Docker Compose.
PostgreSQL dan database migrations.
Authentication minimum.
Authorization guards.
Job schema dan state machine.
Execution Plan Contract.
Capability Registry.
Hermes Adapter.
Authenticated n8n workflow.
Structured output validation.
Content version persistence.
Constitutional review.
Human approval enforcement.
Audit trail.
Idempotency dan bounded retry.
End-to-end tests.
P1: Stabilitas operasional
Cancel dan recovery.
Workflow reconciliation.
Per-job cost tracking.
Version comparison UI.
Error notifications.
Backup dan restore tests.
P2: Setelah vertical slice berhasil
Full Agent Studio.
Campaign Studio.
Advanced analytics.
Publishing integrations.
Advanced knowledge retrieval.
11. Definition of Done

Saya mengusulkan tujuh syarat penerimaan akhir.

No.	Kriteria	Target
1	End-to-end content workflow	Berhasil
2	Job traceability	100% pilot jobs
3	Content version history	100% revisi
4	Constitutional review	100% konten
5	Human approval enforcement	100% tindakan wajib
6	Unauthorized publishing	0
7	Product journal access	0

Semua hasil harus didukung bukti pengujian. Target ini merupakan kriteria penerimaan yang diusulkan, bukan klaim performa sistem yang sudah terimplementasi.

12. Keputusan Arsitektur yang Saya Rekomendasikan

Sebelum implementasi dimulai, saya ingin menetapkan lima prinsip berikut sebagai baseline engineering.

1. One Runtime, Multiple Capabilities

Tidak perlu langsung menjalankan Hermes sebagai banyak instance agent independen.

2. Backend Owns Business State

n8n menjalankan workflow, tetapi tidak menjadi sumber kebenaran status konten dan approval.

3. Governance Is Enforced, Not Suggested

Guardian memberikan evaluasi. Backend memastikan kontrol berlangsung. Manusia memegang keputusan.

4. Every Output Is Versioned

Seluruh draft, revisi, dan persetujuan harus dapat ditelusuri.

5. Build for Learning, Not for Volume

Pilot pertama digunakan untuk memahami kualitas sistem, bukan mengejar jumlah konten.

13. Keputusan yang Perlu Dihasilkan dari Vertical Slice

Vertical slice bukan hanya menghasilkan aplikasi yang berjalan.

Ia harus memberikan jawaban terhadap lima pertanyaan arsitektur.

Apakah Hermes dapat menjalankan logical workers secara konsisten?
Apakah n8n efektif sebagai orchestration layer untuk pekerjaan kreatif ini?
Apakah Coordinator mampu menerjemahkan instruksi manusia menjadi execution plan yang valid?
Apakah Philosophy Guardian memberikan evaluasi yang berguna, konsisten, dan dapat dijelaskan?
Apakah pengalaman manusia bekerja bersama AI benar-benar lebih sederhana daripada mengoperasikan tools secara terpisah?

Jika jawabannya positif dan didukung bukti, arsitektur dapat diperluas.

Jika tidak, kita masih berada pada skala implementasi yang memungkinkan perubahan tanpa harus membongkar platform besar.

