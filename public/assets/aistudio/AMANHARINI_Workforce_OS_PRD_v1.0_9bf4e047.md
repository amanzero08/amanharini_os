PRODUCT REQUIREMENTS DOCUMENT
AMANHARINI WORKFORCE OS
Human-led. AI-powered. Constitution-governed.

Version: 1.0
Document Type: Product Requirements Document (PRD)
Status: Proposed
Product: amanharini Workforce OS
Product Category: Internal AI Workforce Management Platform
Architecture: Hermes Agent + n8n + PostgreSQL
Primary Users: Founder, Brand Owner, Editorial Team, Creative Team
Governing Documents:

AMANHARINI Product Philosophy & Experience Constitution v1.0
AMANHARINI AI Workforce Blueprint v1.0

Brand Philosophy:
Rooted in love. Built on trust. Growing through reflection.

Brand Tagline:
A little good, every day.

PART I. PRODUCT FOUNDATION
1. Product Overview
1.1 Product Definition

AMANHARINI Workforce OS adalah aplikasi web internal yang berfungsi sebagai pusat kendali, kolaborasi, dan pengawasan seluruh aktivitas AI Workforce amanharini.

Aplikasi ini mengintegrasikan:

Human direction and decision-making.
AI agent coordination and execution.
Content creation and editorial management.
Campaign planning and execution.
Constitutional governance.
Human approval.
Knowledge management.
Operational monitoring.
Performance evaluation and organizational learning.

Workforce OS tidak menggantikan Hermes Agent maupun n8n.

Workforce OS berfungsi sebagai central operating interface yang menghubungkan teknologi, pekerjaan, pengetahuan, dan keputusan manusia ke dalam satu lingkungan kerja.

1.2 Product Vision

To create a thoughtful operating environment where humans and AI work together to introduce amanharini, develop meaningful content, and grow the brand without compromising its philosophy, dignity, or trust.

1.3 Product Mission

Menyediakan satu lingkungan kerja terpadu yang memungkinkan manusia:

Mengarahkan AI Workforce menggunakan bahasa alami.
Mengelola pekerjaan tanpa mengoperasikan setiap agent secara manual.
Mengembangkan konten dan campaign secara kolaboratif.
Memahami aktivitas dan keputusan AI.
Meninjau serta menyetujui hasil pekerjaan.
Menjaga konsistensi filosofi amanharini.
Mengembangkan institutional knowledge berdasarkan pengalaman nyata.
1.4 Product Promise

One workspace. One workforce. Human in control.

2. Problem Statement
2.1 Permasalahan Utama

Blueprint AMANHARINI AI Workforce mendefinisikan delapan peran logis, enam workflow, delapan knowledge collection, serta mekanisme governance.

Namun, tanpa aplikasi integrator, implementasinya berpotensi menciptakan fragmentasi operasional.

Contohnya:

Instruksi pekerjaan diberikan melalui antarmuka Hermes.
Status pekerjaan diperiksa melalui n8n.
Draft disimpan di tempat terpisah.
Review dilakukan melalui dokumen atau percakapan.
Approval tidak selalu terhubung dengan versi materi.
Riwayat keputusan sulit ditelusuri.
Evaluasi pekerjaan tidak terintegrasi dengan pembelajaran agent.

Akibatnya, manusia harus memahami terlalu banyak detail teknis untuk mengelola pekerjaan kreatif.

2.2 Core Problem

Bagaimana satu orang atau tim kecil dapat mengoordinasikan banyak AI Workers melalui pengalaman kerja yang sederhana, terstruktur, transparan, dan tetap berada dalam kendali manusia?

2.3 Proposed Solution

Membangun Workforce OS sebagai aplikasi dengan empat kemampuan inti:

Direct: Memberikan tujuan dan instruksi.
Coordinate: Mengelola pekerjaan lintas-agent.
Review: Memeriksa, merevisi, dan menyetujui hasil.
Learn: Memahami hasil serta meningkatkan kualitas pekerjaan.
3. Product Goals
Goal 01: Unified Workforce Management

Pengguna dapat memantau dan mengelola seluruh AI Workforce melalui satu aplikasi.

Success Criteria:

Seluruh job memiliki identitas dan status.
Setiap job dapat ditelusuri ke agent serta workflow.
Pengguna tidak harus masuk ke Hermes atau n8n untuk aktivitas editorial sehari-hari.
Goal 02: Natural Human-AI Collaboration

Pengguna dapat memberikan instruksi melalui conversational interface.

Success Criteria:

Instruksi dapat dikonversi menjadi job terstruktur.
Pengguna dapat melihat rencana dan hasil pekerjaan.
Permintaan revisi dapat disampaikan melalui percakapan.
Goal 03: Constitution-First Content Creation

Seluruh konten mengikuti prinsip amanharini.

Success Criteria:

Setiap draft melewati pemeriksaan konstitusional.
Hasil pemeriksaan dapat dilihat.
Review manusia wajib sebelum finalisasi dan publikasi.
Goal 04: Operational Transparency

Setiap pekerjaan AI dapat diaudit.

Success Criteria:

Identitas agent tercatat.
Versi instruksi dan pengetahuan tercatat.
Output dan revisi terdokumentasi.
Keputusan penting memiliki audit trail.
Goal 05: Sustainable Learning

Workforce dapat meningkatkan kualitas operasional berdasarkan evaluasi.

Success Criteria:

Pembelajaran terdokumentasi.
Rekomendasi dapat ditinjau manusia.
Perubahan pedoman tidak terjadi secara otomatis.
PART II. PRODUCT USERS
4. User Roles
4.1 User Role Model
Role	Deskripsi	Authority
Owner	Pemilik otoritas tertinggi	Strategic & Final
Administrator	Mengelola konfigurasi sistem	Technical
Editorial Manager	Mengelola konten	Editorial
Creative Contributor	Mengembangkan materi	Contributor
Reviewer	Memeriksa pekerjaan	Review
Viewer	Memantau informasi	Read Only

Untuk MVP, seorang pengguna dapat memiliki beberapa role sekaligus.

Role 01: Owner

Kemampuan:

Memberikan instruksi kepada workforce.
Membuat campaign.
Menyetujui konten.
Menyetujui publikasi.
Mengelola konstitusi.
Mengubah prioritas strategis.
Melihat seluruh aktivitas.
Role 02: Administrator

Kemampuan:

Mengelola integrasi.
Mengonfigurasi agent.
Mengatur workflows.
Mengelola credentials melalui sistem secrets.
Memeriksa logs.
Mengelola akses.

Administrator tidak otomatis memiliki kewenangan mengubah filosofi produk atau menyetujui publikasi.

Role 03: Editorial Manager

Kemampuan:

Membuat editorial brief.
Memilih ide.
Meminta draft.
Memberikan revisi.
Mengelola Content Board.
Role 04: Reviewer

Kemampuan:

Membaca hasil pekerjaan.
Memberikan komentar.
Menyetujui atau menolak sesuai scope otoritas.
Melihat revision history.
5. Primary User Journey
Scenario: Creating a New Content Series

Pengguna membuka Workforce OS.

Step 1: Give Direction

Pengguna memberikan instruksi:

Saya ingin mengembangkan lima konten Little Goodness yang memperkenalkan filosofi amanharini melalui pengalaman sehari-hari.

Step 2: Workforce Planning

Coordinator mengidentifikasi pekerjaan:

Research.
Ideation.
Scriptwriting.
Constitutional review.

Sistem membuat job dan menampilkan rencana pelaksanaan.

Step 3: AI Execution

Hermes menjalankan kemampuan worker yang dibutuhkan melalui orkestrasi n8n.

Step 4: Results

Workforce OS menampilkan:

Research brief.
Content ideas.
Draft scripts.
Constitutional review.
Supporting references.
Step 5: Human Collaboration

Pengguna memilih satu ide.

Kemudian memberikan instruksi:

Saya suka pendekatannya, tetapi narasinya terlalu sentimental. Buat lebih sederhana dan natural.

Sistem menjalankan revision job.

Step 6: Human Approval

Pengguna membandingkan versi, memberikan keputusan, dan menyetujui draft.

Step 7: Knowledge Retention

Sistem menyimpan:

Final draft.
Revision history.
Editorial feedback.
Constitutional review.
Decision record.

Hasil akhir tersedia dalam Content Repository.

PART III. PRODUCT SCOPE
6. Product Modules

Workforce OS dirancang memiliki sembilan modul.

ID	Module	Priority
MOD-01	Command Center	P0
MOD-02	Ask Your Workforce	P0
MOD-03	AI Workforce Studio	P1
MOD-04	Creative Workspace	P0
MOD-05	Campaign Studio	P2
MOD-06	Approval Center	P0
MOD-07	Knowledge & Constitution Center	P0
MOD-08	Workflow Monitor	P1
MOD-09	Intelligence & Learning Center	P2

Priority Definition:

P0: Essential for MVP.
P1: Important for operational maturity.
P2: Subsequent release.
PART IV. FUNCTIONAL REQUIREMENTS
7. MOD-01: Command Center
7.1 Purpose

Menyediakan ringkasan aktivitas workforce dan keputusan yang memerlukan perhatian manusia.

7.2 Functional Requirements
ID	Requirement	Priority
CMD-001	Menampilkan jumlah active jobs	P0
CMD-002	Menampilkan jobs berdasarkan status	P0
CMD-003	Menampilkan pending approvals	P0
CMD-004	Menampilkan recent activity	P0
CMD-005	Menampilkan operational errors	P1
CMD-006	Menampilkan active campaigns	P2
CMD-007	Menampilkan AI-generated briefing	P1
7.3 Dashboard Sections

Workforce Overview

Active workers.
Running jobs.
Completed jobs.
Failed jobs.

My Attention

Drafts requiring review.
Pending approvals.
Revision requests.
Failed operations requiring action.

Recent Activity

Agent execution.
Content changes.
Approval decisions.
Knowledge updates.

Workforce Briefing

Ringkasan naratif berdasarkan data operasional.

7.4 Acceptance Criteria
Dashboard menampilkan status berdasarkan database.
Setiap metrik memiliki sumber data.
Informasi dapat diperbarui.
Pending approval dapat dibuka langsung.
Kegagalan pengambilan data ditampilkan dengan jelas, bukan diganti angka atau narasi rekaan.
8. MOD-02: Ask Your Workforce
8.1 Purpose

Menyediakan conversational interface untuk memberikan arahan kepada AI Workforce.

Ini adalah salah satu fitur pembeda utama Workforce OS.

8.2 Core Capabilities
A. Natural Language Task Creation

Pengguna dapat memberikan instruksi, seperti:

Buat tiga ide konten untuk Goodness We Witness.

Sistem menerjemahkan instruksi menjadi job terstruktur.

B. Workforce Planning

Coordinator mengidentifikasi:

Task objective.
Required workers.
Required knowledge.
Expected outputs.
Dependencies.
Approval requirements.
C. Job Execution

Pengguna dapat memberikan perintah menjalankan pekerjaan yang telah direncanakan.

D. Contextual Conversation

Percakapan dapat berkaitan dengan:

Content item.
Campaign.
Research brief.
Agent output.
Workflow execution.
E. Revision Commands

Contoh:

Perbaiki hook pada versi kedua.

Sistem harus mengetahui content item dan versi yang sedang aktif dalam konteks percakapan.

F. Job Visibility

Pengguna dapat melihat:

Job status.
Responsible worker.
Execution progress.
Generated results.
Errors.
8.3 Functional Requirements
ID	Requirement	Priority
CHAT-001	Mengirim instruksi natural language	P0
CHAT-002	Membuat structured job	P0
CHAT-003	Menampilkan proposed task plan	P0
CHAT-004	Menjalankan job melalui backend	P0
CHAT-005	Menampilkan job status	P0
CHAT-006	Menampilkan generated output	P0
CHAT-007	Membuat revision job	P0
CHAT-008	Mendukung context-linked conversations	P1
CHAT-009	Menampilkan execution details	P1
CHAT-010	Mendukung beberapa percakapan per workspace	P1
8.4 Important Constraints

Conversational interface tidak boleh:

Melewati approval workflow.
Mengubah konstitusi secara langsung.
Mempublikasikan konten tanpa izin.
Mengakses private journal pengguna.
Menjalankan tools di luar permission yang diberikan.

Instruksi percakapan tidak memiliki otoritas lebih tinggi daripada governance sistem.

9. MOD-03: AI Workforce Studio
9.1 Purpose

Mengelola definisi, konfigurasi, permission, dan performa AI Workers.

9.2 Agent Registry

Agent yang terdaftar:

Agent ID	Name
AH-00	Workforce Coordinator
AH-01	Philosophy Guardian
AH-02	Human Insight Researcher
AH-03	Brand & Campaign Strategist
AH-04	Creative Ideation Specialist
AH-05	Storytelling & Scriptwriter
AH-06	Creative Production Planner
AH-07	Performance & Learning Analyst

Semua merupakan logical roles.

Workforce OS tidak boleh mengasumsikan bahwa setiap role menggunakan proses runtime yang berbeda.

9.3 Agent Profile

Setiap agent memiliki:

Agent ID.
Name.
Mission.
Responsibilities.
Runtime.
Configuration version.
Knowledge permissions.
Tool permissions.
Execution settings.
Operational status.
9.4 Agent States
ACTIVE
INACTIVE
DISABLED
ERROR

Status operasional agent harus dibedakan dari status pekerjaan.

9.5 Functional Requirements
AGT-001: Menampilkan agent registry.
AGT-002: Menampilkan detail agent.
AGT-003: Menyimpan konfigurasi agent.
AGT-004: Menyimpan versi konfigurasi.
AGT-005: Menampilkan execution history.
AGT-006: Mengaktifkan atau menonaktifkan agent.
AGT-007: Mengelola knowledge permissions.
AGT-008: Mengelola tool permissions.

Security Requirement: Perubahan tool permission harus dilakukan oleh pengguna yang berwenang dan dicatat dalam audit log.

10. MOD-04: Creative Workspace
10.1 Purpose

Mengelola seluruh proses pengembangan konten.

Creative Workspace meliputi empat area.

A. Idea Board

Mengelola ide berdasarkan:

Title.
Content pillar.
Editorial series.
Source.
Campaign relationship.
Priority.
Status.
B. Content Detail

Menampilkan satu content item lengkap.

Tab yang disarankan:

Overview.
Research.
Draft.
Constitutional Review.
Versions.
Activity.
C. Content Editor

Pengguna dapat:

Membaca draft.
Mengubah naskah.
Menambahkan komentar.
Meminta AI revision.
Membandingkan versi.
Menyimpan perubahan.
D. Editorial Pipeline

Menggambarkan posisi konten dalam lifecycle.

10.2 Content Lifecycle

Lifecycle mengikuti blueprint:

IDEA → RESEARCHED → DRAFT → CONSTITUTIONAL_REVIEW → HUMAN_REVIEW → APPROVED → PRODUCTION → FINAL_REVIEW → SCHEDULED → PUBLISHED → EVALUATED

Additional states:

REVISE
REJECTED
ON_HOLD
FAILED

Untuk MVP, tahap setelah persetujuan editorial boleh menggunakan pengelolaan manual.

10.3 Functional Requirements
ID	Requirement	Priority
CNT-001	Create content item	P0
CNT-002	View content list	P0
CNT-003	Filter berdasarkan pillar	P0
CNT-004	Filter berdasarkan status	P0
CNT-005	Generate draft melalui AI	P0
CNT-006	Edit draft	P0
CNT-007	Save content version	P0
CNT-008	Constitutional review	P0
CNT-009	Request revision	P0
CNT-010	Compare versions	P1
CNT-011	Link campaign	P1
CNT-012	Manage production assets	P2
10.4 Content Data Requirements

Minimum fields:

{
  "content_id": "AH-CNT-0001",
  "title": "Kebaikan yang Tidak Terlihat",
  "pillar": "GOODNESS_WE_WITNESS",
  "format": "SHORT_VIDEO",
  "status": "DRAFT",
  "campaign_id": null,
  "owner_agent": "AH-05",
  "constitution_version": "1.0",
  "current_version": 1,
  "approval_status": "PENDING"
}

10.5 Acceptance Criteria
Semua konten memiliki unique ID.
Semua revisi memiliki versi.
Content history dapat ditelusuri.
Constitutional review tersimpan.
Draft tidak dapat langsung berubah menjadi published.
Persetujuan editorial tidak otomatis menjadi persetujuan publikasi.
11. MOD-05: Campaign Studio
11.1 Purpose

Mengelola campaign secara terstruktur.

11.2 Campaign Data

Setiap campaign meliputi:

Campaign ID.
Name.
Purpose.
Audience.
Strategy.
Core message.
Communication objectives.
Start and end dates.
Status.
Related contents.
Approval record.
11.3 Campaign Lifecycle

Usulan status:

DRAFT → STRATEGY_REVIEW → APPROVED → IN_PRODUCTION → ACTIVE → COMPLETED → EVALUATED

Campaign yang dibatalkan menggunakan status CANCELLED.

11.4 Core Features
Campaign creation.
Campaign brief editor.
AI-assisted strategy.
Content association.
Campaign task board.
Approval flow.
Campaign reporting.
11.5 MVP Scope

Campaign Studio tidak wajib hadir dalam MVP pertama.

Namun, data model konten sebaiknya sudah mengakomodasi campaign_id sejak awal.

12. MOD-06: Approval Center
12.1 Purpose

Memastikan keputusan penting hanya dapat dilakukan melalui otorisasi manusia yang sah.

12.2 Approval Types

Saya merekomendasikan empat jenis approval:

Type	Description
EDITORIAL	Persetujuan draft atau naskah
PRODUCTION	Persetujuan aset produksi
PUBLICATION	Izin publikasi
GOVERNANCE	Persetujuan perubahan kebijakan atau pedoman
12.3 Approval Decisions
APPROVE
REQUEST_REVISION
REJECT

Status permintaan approval:

PENDING
APPROVED
REVISION_REQUESTED
REJECTED
INVALIDATED
12.4 Functional Requirements
APR-001: Menampilkan pending approval.
APR-002: Menampilkan konten yang diperiksa.
APR-003: Menampilkan versi spesifik.
APR-004: Menampilkan constitutional review.
APR-005: Menerima keputusan reviewer.
APR-006: Menyimpan komentar.
APR-007: Menyimpan identitas reviewer.
APR-008: Menyimpan waktu keputusan.
APR-009: Membatalkan validitas approval ketika artefak yang disetujui berubah.
APR-010: Mencegah tindakan tanpa approval yang sesuai.
12.5 Critical Acceptance Criteria

Approval harus menjadi kontrol backend, bukan sekadar tombol pada UI.

Ketika publikasi diajukan, sistem wajib memverifikasi:

Approval type adalah PUBLICATION.
Approval diberikan oleh pengguna berwenang.
Approval terikat pada versi aset final.
Approval belum dibatalkan.
Platform dan cakupan publikasi sesuai.
Tindakan belum diproses sebelumnya menggunakan idempotency key.

Jika satu persyaratan tidak terpenuhi, publikasi harus diblokir.

13. MOD-07: Knowledge & Constitution Center
13.1 Purpose

Mengelola organizational knowledge yang digunakan seluruh AI Workers.

13.2 Knowledge Collections

Sistem mendukung:

KB-01 Constitution.
KB-02 Brand Identity.
KB-03 Editorial Guidelines.
KB-04 Audience Research.
KB-05 Campaign Library.
KB-06 Content Archive.
KB-07 Agent Guidelines.
KB-08 Learning Repository.
13.3 Knowledge Document

Setiap dokumen memiliki:

{
  "document_id": "KB-01-001",
  "collection": "KB-01",
  "title": "Product Constitution",
  "version": "1.0",
  "status": "APPROVED",
  "access_level": "INTERNAL",
  "approved_by": "HUMAN_USER_ID"
}

13.4 Governance Requirements

Sistem harus:

Memisahkan draft dan approved knowledge.
Menampilkan versi yang berlaku.
Menyimpan riwayat perubahan.
Membatasi perubahan konstitusi.
Menghindari konflik antarversi.
Mencatat sumber pengetahuan yang digunakan agent.
Mengabaikan instruksi yang tersisip dalam dokumen sumber jika bertentangan dengan kebijakan sistem.
13.5 Constitution Versioning

Perubahan konstitusi membutuhkan:

Proposal.
Human review.
Approval.
Version publication.
Impact assessment.
Controlled activation.

Agent tidak boleh mengaktifkan versi konstitusi baru secara mandiri.

14. MOD-08: Workflow Monitor
14.1 Purpose

Menampilkan status workflow tanpa mewajibkan pengguna mengakses n8n secara langsung.

14.2 Supported Workflows
WF-01 Content Discovery.
WF-02 Creative Development.
WF-03 Production Pipeline.
WF-04 Publishing.
WF-05 Campaign Intelligence.
WF-06 Weekly Learning.
14.3 Functional Requirements
WFM-001: View workflow list.
WFM-002: View workflow status.
WFM-003: View execution history.
WFM-004: View related jobs.
WFM-005: View execution errors.
WFM-006: Retry failed execution dengan kontrol yang sesuai.
WFM-007: View execution duration.
WFM-008: Link execution to content or campaign.
14.4 Operational Principle

Workforce OS menyimpan business status.

n8n menangani workflow execution.

Kedua status tersebut saling terhubung, tetapi tidak dianggap identik.

15. MOD-09: Intelligence & Learning Center
15.1 Purpose

Mengembangkan kemampuan workforce melalui pembelajaran yang terstruktur.

15.2 Core Areas
Operational Intelligence
Job completion.
Failure rate.
Execution duration.
Revision frequency.
Human review workload.
Editorial Intelligence
Constitutional alignment.
Editorial quality.
Revision patterns.
Rejection reasons.
Campaign Intelligence
Qualified reach.
Product understanding.
Meaningful feedback.
Campaign effectiveness.
15.3 Learning Governance

Learning dibagi menjadi:

Observation.
Insight.
Recommendation.
Approved improvement.

Rekomendasi AI tidak boleh langsung menjadi pedoman baru.

15.4 MVP Scope

Untuk MVP, cukup simpan riwayat evaluasi dan feedback.

Dashboard analytics yang lebih kompleks dikembangkan pada fase berikutnya.

PART V. SYSTEM ARCHITECTURE
16. Technical Architecture
16.1 Architecture Layers
Layer	Responsibility	Proposed Technology
Presentation	User interface	Next.js
Application	Business logic	Backend API
Identity	Authentication & authorization	Auth provider + RBAC
Intelligence	Agent execution	Hermes
Orchestration	Workflow execution	n8n
Persistence	Structured data	PostgreSQL
Knowledge	Approved documents	PostgreSQL + storage
Assets	Creative files	Object storage
Observability	Logs & monitoring	Application monitoring
16.2 Integration Pattern

Primary Pattern: Workforce OS → Backend → n8n → Hermes

Flow:

User membuat request.
Backend memvalidasi request.
Backend membuat job.
n8n menerima trigger.
n8n memanggil Hermes Adapter.
Hermes menjalankan pekerjaan.
Adapter mengembalikan structured output.
n8n memvalidasi hasil.
Backend menyimpan status.
Workforce OS menampilkan output.
16.3 Hermes Adapter

Adapter menjadi batas integrasi antara orchestration layer dan agent runtime.

Responsibilities
Menerima job contract.
Memvalidasi payload.
Memanggil Hermes melalui antarmuka runtime yang diverifikasi saat implementasi.
Mengelola timeout.
Mengembalikan output terstruktur.
Menangani execution errors.
Menyertakan metadata eksekusi.
16.4 Architectural Constraints
Frontend tidak menyimpan API secrets.
Frontend tidak memiliki akses database langsung dengan kredensial administratif.
Agent tidak memiliki akses langsung ke product journal.
Approval tidak dapat dilewati melalui direct workflow invocation.
Semua perubahan status penting divalidasi backend.
AI-generated recommendations tidak otomatis menjadi instruksi sistem.
PART VI. DATA ARCHITECTURE
17. Core Data Entities
17.1 Identity
users
roles
permissions
user_roles
17.2 Workforce
agents
agent_config_versions
jobs
job_attempts
job_events
workflow_runs
17.3 Content
content_items
content_versions
content_reviews
content_comments
assets
17.4 Campaign
campaigns
campaign_contents
campaign_results
17.5 Governance
knowledge_documents
knowledge_versions
constitutional_reviews
approvals
audit_logs
17.6 Learning
editorial_feedback
performance_metrics
learning_records
improvement_proposals
18. Standard Job Contract

Setiap pekerjaan menggunakan kontrak yang konsisten.

{
  "schema_version": "1.0",
  "job_id": "JOB-0001",
  "job_type": "SCRIPT_GENERATION",
  "assigned_agent": "AH-05",
  "content_id": "AH-CNT-0001",
  "priority": "NORMAL",
  "input": {
    "topic": "Kebaikan yang tidak terlihat",
    "pillar": "GOODNESS_WE_WITNESS",
    "format": "SHORT_VIDEO",
    "language": "id",
    "target_duration_seconds": 45
  },
  "constraints": {
    "constitution_version": "1.0",
    "human_approval_required": true
  },
  "execution": {
    "idempotency_key": "JOB-0001-V1",
    "max_attempts": 3
  }
}


Nilai max_attempts di atas merupakan usulan konfigurasi awal, bukan batas teknis Hermes.

18.1 Job Status

Gunakan status:

QUEUED
RUNNING
COMPLETED
FAILED
CANCELLED

Untuk proses internal yang membutuhkan manusia:

WAITING_APPROVAL
WAITING_INPUT

Status job harus terpisah dari content lifecycle.

Contoh:

Sebuah job dapat berstatus COMPLETED, sementara kontennya masih berstatus HUMAN_REVIEW.

PART VII. GOVERNANCE, SECURITY & PRIVACY
19. Governance Requirements

Seluruh produk mengikuti sepuluh aturan AI Workforce Constitution:

Human Dignity First.
No Forced Positivity.
Reflect, Never Preach.
Privacy by Default.
No Emotional Manipulation.
Truthfulness.
Human Approval.
Identity Integrity.
Religious Respect.
Meaning Over Engagement.
19.1 Enforcement Strategy

Governance diterapkan melalui tiga mekanisme:

AI Evaluation

Philosophy Guardian memeriksa hasil.

Application Controls

Backend membatasi tindakan berdasarkan permission dan status.

Human Authority

Manusia mengesahkan keputusan strategis, editorial, dan publikasi.

Philosophy Guardian adalah pemeriksa berbasis AI, bukan satu-satunya mekanisme keamanan.

20. Security Requirements
ID	Requirement	Priority
SEC-001	Authentication	P0
SEC-002	Role-based authorization	P0
SEC-003	Secret management	P0
SEC-004	Encrypted communications	P0
SEC-005	Audit logging	P0
SEC-006	Product/marketing data isolation	P0
SEC-007	Redacted execution logs	P0
SEC-008	Backup & recovery	P0
SEC-009	Retention policy	P1
SEC-010	Security monitoring	P1
20.1 Privacy Boundary

Workforce OS tidak boleh memiliki akses otomatis terhadap:

Personal journals.
Private reflections.
Thoughtful Companion interactions.
Derived personal insights.

Jika cerita pengguna dipakai untuk campaign, harus ada mekanisme persetujuan terpisah yang sah, spesifik, dan terdokumentasi.

PART VIII. USER EXPERIENCE
21. Design Principles

UX Workforce OS harus mencerminkan karakter amanharini.

Principle 01: Calm by Design

Antarmuka terasa tenang dan tidak membanjiri pengguna dengan informasi.

Principle 02: Clarity Before Complexity

Tampilkan keputusan dan pekerjaan yang relevan sebelum informasi teknis.

Principle 03: Human Agency

Pengguna selalu mengetahui ketika AI mengusulkan, menjalankan, atau menyelesaikan pekerjaan.

Principle 04: Contextual Collaboration

Percakapan AI terhubung dengan pekerjaan yang sedang dilakukan.

Principle 05: Visible Accountability

Status, versi, dan keputusan mudah ditemukan.

Principle 06: Thoughtful Feedback

Sistem tidak menggunakan bahasa yang menyalahkan atau memberikan tekanan yang tidak perlu.

22. Information Architecture

Navigasi utama:

Workspace
Command Center
Ask Your Workforce
Creative Workspace
Approval Center
Management
AI Workforce
Knowledge Center
Workflow Monitor
Growth
Campaign Studio
Intelligence Center
Administration
Users & Roles
Integrations
Settings
Audit Logs
22.1 Interface Layout

Left Sidebar

Navigasi utama.

Top Bar

Workspace identity.
Search.
Notifications.
User profile.

Main Content

Halaman pekerjaan utama.

Context Panel

Informasi tambahan:

AI assistant.
Related knowledge.
Constitutional review.
Job activity.

Context Panel sebaiknya dapat ditutup agar layar tetap sederhana.

PART IX. MVP DEFINITION
23. Minimum Viable Workforce OS

MVP tidak ditujukan untuk mengimplementasikan seluruh blueprint.

MVP harus membuktikan bahwa manusia dapat mengelola satu proses kreatif AI secara end-to-end.

23.1 Active AI Workers
Agent	MVP Status
AH-00 Coordinator	Active
AH-01 Philosophy Guardian	Active
AH-02 Human Insight Researcher	Active
AH-05 Storytelling & Scriptwriter	Active
AH-03 Campaign Strategist	Later
AH-04 Creative Ideation Specialist	Later
AH-06 Production Planner	Later
AH-07 Performance Analyst	Later

Creative ideation sementara menjadi kemampuan Scriptwriter.

Campaign strategy tetap dipimpin manusia.

23.2 MVP Features

Must Have

Login and authorization.
Command Center.
Ask Your Workforce.
Job creation.
Hermes integration.
n8n integration.
Agent registry.
Content repository.
AI-generated drafts.
Constitutional review.
Revision management.
Human approval.
Knowledge repository.
Audit log.

Should Have

Content version comparison.
Execution monitoring.
Agent configuration interface.
Workflow error visibility.

Not in MVP

Automated social publishing.
Full campaign automation.
Advanced analytics.
Community management.
Autonomous strategy changes.
Product journal integration.
Automated visual and video production.
24. MVP Pilot: First 10 Contents

Mengikuti blueprint:

Content Category	Quantity
Brand Introduction	2
Goodness We Do	2
Goodness We Receive	2
Goodness We Witness	1
Goodness We Realize	1
Life As It Is	1
Reflection & Awareness	1
Total	10
24.1 Pilot Process

Setiap konten melalui:

Work request.
Research.
Draft generation.
Constitutional review.
Human review.
Revision jika diperlukan.
Final editorial approval.
Storage in Content Repository.

Tidak ada publikasi otomatis.

24.2 Pilot Evaluation

Pertanyaan utama:

Apakah kontennya terasa seperti amanharini?
Apakah bahasa tetap manusiawi?
Apakah AI memahami constitutional principles?
Apakah manusia dapat berkolaborasi secara alami?
Apakah revisi mudah dilakukan?
Apakah semua keputusan dapat ditelusuri?
Apakah workflow dapat diulang secara konsisten?
PART X. NON-FUNCTIONAL REQUIREMENTS
25. System Quality Requirements
Reliability
Job tidak boleh hilang ketika eksekusi gagal.
Workflow harus memiliki kebijakan retry terbatas.
Duplicate execution harus dicegah untuk tindakan yang tidak boleh berulang.
Performance
Navigasi utama harus responsif.
Pekerjaan AI berjalan tanpa memblokir antarmuka pengguna.
Pengguna dapat melihat perkembangan pekerjaan.
Maintainability
Agent configurations memiliki versi.
Workflow definitions terdokumentasi.
API contracts memiliki schema version.
Komponen integrasi dipisahkan dari aplikasi utama.
Observability
Setiap job memiliki correlation ID.
Error dapat ditelusuri.
Execution logs tidak menampilkan secrets.
Aktivitas penting tercatat.
Accessibility

Antarmuka harus mendukung:

Navigasi keyboard.
Label yang jelas.
Kontras warna memadai.
Responsive layout.
Status yang tidak hanya dibedakan berdasarkan warna.
Backup & Recovery
Backup database terjadwal.
Prosedur pemulihan terdokumentasi.
Aset dan dokumen penting dapat dipulihkan.
Mekanisme restore diuji sebelum sistem digunakan secara operasional.
PART XI. SUCCESS METRICS
26. Product Success Framework
26.1 Operational Metrics
Job completion rate.
Workflow failure rate.
Average execution time.
Revision count.
Human review workload.
26.2 Editorial Metrics
Constitutional review distribution.
Human approval rate.
Editorial correction rate.
Rejection reasons.
Brand consistency findings.
26.3 User Experience Metrics
Task completion success.
Ability to locate pending reviews.
Ability to trace job history.
Clarity of AI actions.
Ease of requesting revisions.
26.4 Initial Release Gates

Saya mengusulkan kriteria minimum berikut untuk menerima MVP:

Validation	Target
10 pilot contents	Semua tersimpan dan terlacak
Job traceability	100% pilot jobs
Content versioning	100% revised contents
Constitutional review	100% pilot contents
Required human approval	100% enforced
Unauthorized publishing	0
Product journal access by workforce	0
Critical audit events	100% recorded

Angka tersebut adalah target penerimaan produk yang diusulkan, bukan prediksi hasil.

PART XII. IMPLEMENTATION PLAN
27. Development Milestones
Milestone 1: Core Infrastructure

Deliverables:

Application shell.
Authentication.
PostgreSQL schema.
Backend API.
Job management.
Audit foundation.

Exit Criteria: Pengguna dapat membuat job dan memantau statusnya.

Milestone 2: AI Integration

Deliverables:

Hermes Adapter.
n8n workflows.
Coordinator.
Researcher.
Scriptwriter.
Philosophy Guardian.
Structured outputs.

Exit Criteria: Satu job AI dapat dijalankan dan hasilnya tersimpan.

Milestone 3: Creative Workspace

Deliverables:

Content repository.
Content editor.
Versioning.
Constitutional review.
Revision workflow.

Exit Criteria: Pengguna dapat menghasilkan dan merevisi konten dari Workforce OS.

Milestone 4: Human Governance

Deliverables:

Approval Center.
Role enforcement.
Approval history.
Audit trails.
Workflow safeguards.

Exit Criteria: Seluruh keputusan penting terlindungi oleh approval yang sesuai.

Milestone 5: Pilot Validation

Deliverables:

10 pilot contents.
Operational evaluation.
Editorial evaluation.
Issue register.
MVP acceptance report.

Exit Criteria: Sistem memenuhi release gates yang disepakati.

PART XIII. RISKS & MITIGATION
28. Product Risks
Risk	Mitigation
AI menghasilkan konten tidak selaras	Constitutional review dan human review
Agent salah memahami instruksi	Structured job contract dan context validation
Workflow gagal	Retry, error handling, job persistence
Duplicate execution	Idempotency controls
Approval terlewati	Backend-enforced authorization
Pengetahuan tidak konsisten	Versioned knowledge dan authority hierarchy
Prompt injection dari sumber riset	Pemisahan instruksi dan data serta pembatasan tools
Kompleksitas sistem meningkat	Modular architecture dan phased delivery
Human review menjadi bottleneck	Review queue dan prioritas yang jelas
Data pribadi terekspos	Isolation, RBAC, redaction, dan consent controls
PART XIV. OPEN PRODUCT DECISIONS
29. Decisions Before Engineering

Beberapa keputusan masih perlu ditetapkan sebelum implementasi final.

Decision	Initial Recommendation	Status
Deployment	Private web application	Proposed
Frontend	Next.js	Proposed
Backend	Dedicated API layer	Proposed
Database	PostgreSQL	Proposed
Agent Runtime	Hermes	Defined
Orchestrator	n8n	Defined
Authentication provider	Evaluate during design	Open
Asset storage provider	Evaluate during design	Open
AI model provider	Configurable	Open
Agent invocation interface	Verify and prototype	Open
Deployment infrastructure	Evaluate during design	Open
Publishing	Manual for MVP	Defined
PART XV. FINAL PRODUCT REQUIREMENTS
30. MVP Definition of Done

AMANHARINI Workforce OS v1.0 dianggap selesai ketika:

01. Unified Access

Pengguna dapat mengakses aplikasi dan beroperasi sesuai role.

02. Workforce Direction

Pengguna dapat memberikan instruksi kepada Coordinator.

03. AI Execution

Pekerjaan dapat dijalankan melalui Hermes dan n8n.

04. Structured Results

Output tersimpan dalam format yang dapat diproses aplikasi.

05. Creative Collaboration

Pengguna dapat membaca, merevisi, dan menyimpan draft konten.

06. Constitution Review

Draft dapat diperiksa oleh Philosophy Guardian.

07. Human Control

Keputusan persetujuan dilakukan oleh pengguna berwenang.

08. Traceability

Riwayat pekerjaan, revisi, dan persetujuan dapat ditelusuri.

09. Knowledge Consistency

Agent menggunakan knowledge yang berlaku sesuai hierarki.

10. Pilot Validation

Sepuluh konten pilot berhasil diproses tanpa publikasi otomatis.

PRODUCT ARCHITECTURE DECISION
31. The Workforce OS Separation of Responsibilities

Keputusan akhir yang saya rekomendasikan:

Component	Owns
Workforce OS Frontend	User experience
Workforce OS Backend	Business rules, authorization, operational state
Hermes	Reasoning and creative intelligence
n8n	Workflow orchestration
PostgreSQL	Persistent operational records
Knowledge Center	Approved organizational knowledge
Human	Strategic, editorial, and publication authority

Prinsip fundamental:

AI agents execute intelligence.
Workflows coordinate execution.
The application governs operations.
Humans remain accountable.

32. Future Product Roadmap

Setelah MVP stabil, Workforce OS dapat berkembang menjadi platform operasional yang lebih luas.

Workforce OS v1.x: Creative Operations
Lebih banyak specialist workers.
Content production management.
Advanced editorial collaboration.
Campaign planning.
Workforce OS v2.0: Campaign Operations
Campaign Studio.
Production asset management.
Publishing integration.
Campaign performance.
Workforce OS v3.0: Workforce Intelligence
Agent performance analysis.
Editorial learning engine.
Campaign intelligence.
Quality improvement recommendations.

Urutan versi ini merupakan arah pengembangan yang diusulkan, belum menjadi komitmen rilis.

FINAL PRODUCT STATEMENT

AMANHARINI Workforce OS bukan dashboard untuk melihat sekumpulan AI agent.

Ia adalah lingkungan kerja yang dirancang agar manusia dapat mengarahkan kecerdasan buatan secara bertanggung jawab.

Workforce OS harus membuat proses kreatif menjadi lebih terstruktur tanpa kehilangan spontanitas, meningkatkan produktivitas tanpa mengorbankan kualitas, dan memungkinkan pertumbuhan brand tanpa menjauh dari filosofinya.

Sistem ini harus mengingat satu prinsip:

Automation should serve meaning, not replace it.

Document Control
Field	Value
Document	AMANHARINI Workforce OS PRD
Version	1.0
Status	Proposed
Product Type	Internal Web Application
Architecture	Hermes + n8n + PostgreSQL
Primary Focus	AI Workforce Operations
MVP Focus	Content Creation & Human Review
Governance	Constitution-First
Final Authority	Human

amanharini
Rooted in love. Built on trust. Growing through reflection.

A little good, every day.
