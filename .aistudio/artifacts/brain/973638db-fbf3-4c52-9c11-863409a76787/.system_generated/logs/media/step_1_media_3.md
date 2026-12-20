AMANHARINI WORKFORCE OS
TECHNICAL DESIGN SPECIFICATION

Version 1.0 | Foundational System Architecture

Product: amanharini Workforce OS
Document Type: Technical Design Specification (TDS)
Status: Proposed, Ready for Engineering Review
Architecture: Hermes Agent + n8n + PostgreSQL
Application: Private Web Application
Primary Scope: AI Workforce Management, Content Creation, Governance & Human Collaboration

Governing Documents:

AMANHARINI Product Philosophy & Experience Constitution v1.0
AMANHARINI AI Workforce Blueprint v1.0
AMANHARINI Workforce OS PRD v1.0

Architectural Principle:

AI agents execute intelligence.
Workflows coordinate execution.
The application governs operations.
Humans remain accountable.

PART I. EXECUTIVE TECHNICAL DECISIONS
1. Architecture Recommendation

Saya merekomendasikan membangun amanharini Workforce OS sebagai modular monolith dengan isolated AI execution services.

Artinya, kita tidak langsung membangun banyak microservices.

Untuk tahap awal, sistem terdiri dari:

Workforce Web: Antarmuka aplikasi.
Workforce API: Backend dan business logic.
Workforce Database: PostgreSQL.
Workflow Engine: n8n.
Hermes Adapter: Penghubung ke agent runtime.
Hermes Runtime: Menjalankan AI Workers.
Knowledge Service: Mengelola pengetahuan approved.
Asset Storage: Menyimpan dokumen dan aset.

Komponen tersebut dapat dikembangkan secara mandiri tanpa menimbulkan kompleksitas infrastruktur yang berlebihan.

1.1 Technology Stack
Component	Selected Technology	Decision
Frontend	Next.js + TypeScript	Recommended
UI	Tailwind CSS	Recommended
Backend	NestJS + TypeScript	Recommended
Database	PostgreSQL	Recommended
ORM	Prisma	Recommended
Validation	Zod	Recommended
Agent Runtime	Hermes Agent	Defined
Workflow Engine	n8n	Defined
Agent Integration	HTTP Adapter	Recommended
Knowledge Search	PostgreSQL, pgvector optional	Recommended
Cache/Queue	Redis	Optional initially
Object Storage	S3-compatible	Recommended
Authentication	OIDC provider	To be selected
Deployment	Docker Compose	Initial deployment
Reverse Proxy	Caddy or Nginx	To be selected
Monitoring	Structured logs + metrics	Recommended

Keputusan penting: gunakan TypeScript untuk frontend, backend, kontrak API, dan adapter agar struktur data dapat digunakan secara konsisten.

PART II. SYSTEM ARCHITECTURE
2. High-Level Architecture
                    HUMAN USERS
                         |
                         v
                WORKFORCE WEB APP
                   Next.js
                         |
                    HTTPS
                         |
                         v
                  WORKFORCE API
                     NestJS
                         |
        +----------------+----------------+
        |                |                |
        v                v                v
   PostgreSQL       Knowledge API    Asset Storage
        |
        v
   Job Dispatcher
        |
        v
     n8n Engine
        |
        v
    Hermes Adapter
        |
        v
    Hermes Runtime
        |
        +-----------------------------+
        |             |               |
        v             v               v
    AH-00          AH-01           AH-02
  Coordinator     Guardian       Researcher
        |
        v
      AH-05
    Scriptwriter
        |
        v
  Structured Agent Result
        |
        v
     n8n Workflow
        |
        v
    Workforce API
        |
        v
     PostgreSQL
        |
        v
    Workforce Web
        |
        v
     Human Review

2.1 Separation of Responsibilities

Workforce API owns:

Authentication dan authorization.
Job creation.
Business state.
Content versions.
Approval enforcement.
Governance rules.
Audit records.

n8n owns:

Workflow execution.
Task sequencing.
Integration calls.
Retry orchestration.
Execution monitoring.

Hermes owns:

Reasoning.
Research.
Writing.
Content evaluation.
AI task coordination.

PostgreSQL owns:

Persistent business records.
Operational state.
Version history.
Approval history.
Audit data.
2.2 Single Source of Truth

Database Workforce OS adalah sumber kebenaran untuk business state.

Contoh:

content.status = HUMAN_REVIEW

Tidak boleh dianggap berubah hanya karena suatu workflow n8n telah selesai.

Demikian pula:

job.status = COMPLETED

Tidak berarti hasilnya telah disetujui manusia.

PART III. APPLICATION STRUCTURE
3. Repository Architecture

Saya merekomendasikan monorepo.

amanharini-workforce-os/
|
+-- apps/
|   |
|   +-- web/
|   |   +-- src/
|   |   |   +-- app/
|   |   |   +-- components/
|   |   |   +-- features/
|   |   |   +-- hooks/
|   |   |   +-- lib/
|   |   |   +-- styles/
|   |
|   +-- api/
|       +-- src/
|           +-- modules/
|           +-- common/
|           +-- config/
|           +-- database/
|           +-- integrations/
|
+-- services/
|   |
|   +-- hermes-adapter/
|   |   +-- src/
|   |       +-- client/
|   |       +-- contracts/
|   |       +-- validation/
|   |       +-- execution/
|   |
|   +-- knowledge-service/
|
+-- packages/
|   |
|   +-- contracts/
|   +-- config/
|   +-- ui/
|
+-- database/
|   +-- prisma/
|   +-- migrations/
|   +-- seeds/
|
+-- workflows/
|   +-- n8n/
|
+-- agents/
|   +-- AH-00/
|   +-- AH-01/
|   +-- AH-02/
|   +-- AH-05/
|
+-- infrastructure/
|   +-- docker/
|   +-- nginx/
|   +-- scripts/
|
+-- docs/
|   +-- architecture/
|   +-- api/
|   +-- governance/
|   +-- runbooks/
|
+-- tests/
|
+-- docker-compose.yml
+-- package.json
+-- pnpm-workspace.yaml

3.1 Design Decision

Agent definitions disimpan sebagai konfigurasi versioned.

Workflow definitions disimpan dalam version control.

Application business logic tetap berada di backend.

Hindari menyembunyikan semua business rules di dalam node n8n.

PART IV. BACKEND DESIGN
4. NestJS Module Architecture

Backend dibagi menjadi modul berikut.

Module	Responsibility
AuthModule	Authentication
UsersModule	User management
RolesModule	Authorization
AgentsModule	Agent registry
JobsModule	Job lifecycle
ConversationsModule	Conversational workspace
ContentModule	Content management
ReviewsModule	Constitutional reviews
ApprovalsModule	Human approvals
KnowledgeModule	Knowledge management
WorkflowsModule	Workflow integration
AuditModule	Audit logging
NotificationsModule	User notifications
HealthModule	System health
4.1 Backend Directory
apps/api/src/
|
+-- modules/
|   +-- auth/
|   +-- users/
|   +-- roles/
|   +-- agents/
|   +-- jobs/
|   +-- conversations/
|   +-- content/
|   +-- reviews/
|   +-- approvals/
|   +-- knowledge/
|   +-- workflows/
|   +-- audit/
|   +-- notifications/
|
+-- integrations/
|   +-- n8n/
|   +-- hermes/
|   +-- storage/
|
+-- common/
|   +-- guards/
|   +-- interceptors/
|   +-- filters/
|   +-- validators/
|
+-- config/
|
+-- main.ts

PART V. DATABASE DESIGN
5. Database Strategy

Gunakan PostgreSQL dengan:

UUID sebagai primary key internal.
Human-readable ID untuk UI.
Foreign key constraints.
Transactional writes.
Unique constraints.
Optimistic concurrency control.
Structured JSONB untuk metadata fleksibel.

Gunakan TIMESTAMPTZ untuk waktu dan simpan dalam UTC.

5.1 Core Entities
A. Users
Column	Type	Notes
id	UUID	Primary key
email	VARCHAR	Unique
display_name	VARCHAR	
identity_subject	VARCHAR	OIDC subject
status	VARCHAR	ACTIVE, DISABLED
created_at	TIMESTAMPTZ	
updated_at	TIMESTAMPTZ	
B. Agents
Column	Type	Notes
id	UUID	Primary key
agent_code	VARCHAR	Unique
name	VARCHAR	
mission	TEXT	
runtime	VARCHAR	HERMES
status	VARCHAR	
active_config_id	UUID	
created_at	TIMESTAMPTZ	
C. Agent Configurations
Column	Type
id	UUID
agent_id	UUID
version	INTEGER
instructions	TEXT
knowledge_permissions	JSONB
tool_permissions	JSONB
execution_settings	JSONB
constitution_version	VARCHAR
status	VARCHAR
approved_by	UUID
created_at	TIMESTAMPTZ

Agent configuration tidak boleh ditimpa tanpa membuat versi baru.

D. Jobs
Column	Type
id	UUID
job_code	VARCHAR
job_type	VARCHAR
assigned_agent_id	UUID
related_content_id	UUID
status	VARCHAR
priority	VARCHAR
input_payload	JSONB
output_payload	JSONB
idempotency_key	VARCHAR
created_by	UUID
created_at	TIMESTAMPTZ
updated_at	TIMESTAMPTZ
E. Job Attempts
Column	Type
id	UUID
job_id	UUID
attempt_number	INTEGER
workflow_execution_id	VARCHAR
started_at	TIMESTAMPTZ
completed_at	TIMESTAMPTZ
status	VARCHAR
error_code	VARCHAR
error_details	JSONB
F. Content Items
Column	Type
id	UUID
content_code	VARCHAR
title	VARCHAR
pillar	VARCHAR
format	VARCHAR
status	VARCHAR
campaign_id	UUID
current_version_id	UUID
created_by	UUID
created_at	TIMESTAMPTZ
updated_at	TIMESTAMPTZ
G. Content Versions
Column	Type
id	UUID
content_id	UUID
version_number	INTEGER
title	VARCHAR
script	TEXT
caption	TEXT
creative_notes	JSONB
source_references	JSONB
constitution_version	VARCHAR
content_hash	VARCHAR
created_by_agent	VARCHAR
created_by_user	UUID
created_at	TIMESTAMPTZ
H. Approvals
Column	Type
id	UUID
approval_type	VARCHAR
target_type	VARCHAR
target_id	UUID
target_version	INTEGER
target_hash	VARCHAR
decision	VARCHAR
approved_by	UUID
decided_at	TIMESTAMPTZ
comments	TEXT
invalidated_at	TIMESTAMPTZ
I. Knowledge Documents
Column	Type
id	UUID
collection_code	VARCHAR
title	VARCHAR
current_version_id	UUID
status	VARCHAR
created_at	TIMESTAMPTZ
J. Audit Logs
Column	Type
id	UUID
actor_type	VARCHAR
actor_id	VARCHAR
action	VARCHAR
entity_type	VARCHAR
entity_id	UUID
event_payload	JSONB
correlation_id	UUID
occurred_at	TIMESTAMPTZ
5.2 Additional Tables

Implementasi lengkap juga memerlukan:

roles
permissions
user_roles
job_events
job_dependencies
workflow_runs
conversations
conversation_messages
constitutional_reviews
content_comments
knowledge_versions
knowledge_assignments
assets
notifications
outbox_events
5.3 Database Constraints

Minimal:

CREATE UNIQUE INDEX uq_jobs_idempotency
ON jobs (idempotency_key)
WHERE idempotency_key IS NOT NULL;

CREATE UNIQUE INDEX uq_content_version
ON content_versions (content_id, version_number);

CREATE UNIQUE INDEX uq_job_attempt
ON job_attempts (job_id, attempt_number);


Untuk perubahan status, gunakan transaksi dengan version check atau row-level locking sehingga dua proses tidak dapat melakukan transisi yang saling bertentangan.

Catatan implementasi: Untuk keputusan approval, gunakan database transaction yang mengunci record terkait dan memvalidasi versi aset sebelum keputusan dicatat.

PART VI. API DESIGN
6. API Principles

Gunakan REST API untuk MVP.

Base path:

/api/v1


Konvensi:

JSON request dan response.
HTTP status code standar.
UUID internal.
Bearer authentication untuk permintaan API.
Idempotency key untuk operasi yang relevan.
Correlation ID untuk observability.
Pagination untuk list endpoints.
6.1 Standard Response
{
  "data": {},
  "meta": {
    "request_id": "req_123",
    "timestamp": "2026-01-01T00:00:00Z"
  }
}


Timestamp ini hanya contoh format, bukan tanggal implementasi.

6.2 Standard Error
{
  "error": {
    "code": "APPROVAL_REQUIRED",
    "message": "A valid human approval is required.",
    "details": {}
  },
  "meta": {
    "request_id": "req_123"
  }
}

6.3 Endpoint Specification
Authentication
Method	Endpoint	Purpose
GET	/auth/me	Current user
GET	/users	User listing
GET	/roles	Role listing

Autentikasi login/logout dapat ditangani melalui OIDC provider dan session middleware.

Agents
Method	Endpoint	Purpose
GET	/agents	List agents
GET	/agents/:id	Agent details
GET	/agents/:id/configs	Configuration history
POST	/agents/:id/configs	Propose configuration
POST	/agents/:id/activate	Activate authorized version
Jobs
Method	Endpoint	Purpose
POST	/jobs	Create job
GET	/jobs	List jobs
GET	/jobs/:id	Job details
GET	/jobs/:id/events	Job history
POST	/jobs/:id/retry	Retry eligible failure
POST	/jobs/:id/cancel	Request cancellation
Content
Method	Endpoint	Purpose
POST	/contents	Create content
GET	/contents	List content
GET	/contents/:id	Content details
POST	/contents/:id/versions	Create version
GET	/contents/:id/versions	Version history
POST	/contents/:id/review	Request review
Approvals
Method	Endpoint	Purpose
GET	/approvals	Approval queue
GET	/approvals/:id	Approval details
POST	/approvals/:id/decision	Submit decision
Conversations
Method	Endpoint	Purpose
POST	/conversations	Create conversation
GET	/conversations/:id	Conversation details
POST	/conversations/:id/messages	Send message
Knowledge
Method	Endpoint	Purpose
GET	/knowledge/documents	List documents
POST	/knowledge/documents	Create document
GET	/knowledge/documents/:id	Document details
POST	/knowledge/documents/:id/versions	Create version
6.4 Example: Create Job

Request

POST /api/v1/jobs
Content-Type: application/json
Idempotency-Key: create-script-0001

{
  "job_type": "SCRIPT_GENERATION",
  "assigned_agent": "AH-05",
  "content_id": "AH-CNT-0001",
  "priority": "NORMAL",
  "input": {
    "topic": "Kebaikan yang tidak terlihat",
    "pillar": "GOODNESS_WE_WITNESS",
    "format": "SHORT_VIDEO",
    "language": "id"
  }
}


Response

{
  "data": {
    "job_id": "JOB-0001",
    "status": "QUEUED"
  }
}


HTTP status:

202 Accepted

Respons 202 menunjukkan pekerjaan diterima untuk diproses, bukan berarti Hermes telah menyelesaikannya.

PART VII. HERMES INTEGRATION DESIGN
7. Integration Strategy

Gunakan Hermes HTTP API melalui Hermes Adapter sebagai primary integration.

Dokumentasi Hermes menjelaskan API server yang menyediakan endpoint kompatibel OpenAI, termasuk POST /v1/chat/completions, dengan autentikasi menggunakan API key.

Untuk integrasi internal, saya menyarankan adapter yang menyembunyikan detail runtime tersebut dari n8n dan Workforce API.

7.1 Hermes Adapter Responsibilities

Adapter bertanggung jawab untuk:

Input validation.
Job context preparation.
Approved knowledge injection.
Agent instruction selection.
Hermes API invocation.
Output parsing.
Output schema validation.
Error normalization.
Execution metadata.
Correlation tracking.
7.2 Adapter API

Endpoint internal:

POST /internal/agent-executions


Request:

{
  "job_id": "JOB-0001",
  "agent_code": "AH-05",
  "agent_config_version": 1,
  "constitution_version": "1.0",
  "task": {
    "type": "SCRIPT_GENERATION",
    "input": {
      "topic": "Kebaikan yang tidak terlihat",
      "language": "id"
    }
  }
}


Response:

{
  "job_id": "JOB-0001",
  "agent": "AH-05",
  "status": "COMPLETED",
  "output": {
    "title": "Kebaikan yang Tidak Terlihat",
    "script": "...",
    "caption": "...",
    "creative_notes": []
  },
  "metadata": {
    "constitution_version": "1.0",
    "agent_config_version": 1
  }
}

7.3 Hermes Client

Contoh pemanggilan HTTP:

async function callHermes(
  messages: Array<{
    role: "system" | "user" | "assistant";
    content: string;
  }>
) {
  const response = await fetch(
    `${process.env.HERMES_BASE_URL}/v1/chat/completions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.HERMES_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "hermes-agent",
        messages,
        stream: false
      })
    }
  );

  if (!response.ok) {
    throw new Error(`Hermes HTTP error: ${response.status}`);
  }

  return response.json();
}


Kode tersebut merupakan contoh client dasar.

Implementasi produksi harus menambahkan timeout, validasi respons, error classification, redaction, dan pembatasan resource.

7.4 Logical Agent Routing

Jangan mengasumsikan bahwa endpoint Hermes otomatis mengenali semua kode AH-00 sampai AH-07.

Sebagai keputusan desain, agent routing dikelola oleh adapter.

Adapter menentukan:

Agent instructions.
Allowed tools.
Knowledge context.
Execution limits.
Output contract.

Untuk MVP, agent dapat menggunakan satu Hermes runtime dengan konfigurasi per peran yang diisolasi melalui mekanisme yang dipilih dan diuji.

7.5 Tool Access

Hermes mendukung penggunaan MCP untuk menghubungkan tools eksternal. Dokumentasinya juga menjelaskan filtering agar agent hanya memperoleh tools tertentu.

Namun, permission tidak boleh bergantung pada instruksi prompt saja.

Backend dan tool gateway harus menjadi pengendali akses yang sesungguhnya.

PART VIII. N8N ORCHESTRATION DESIGN
8. Integration Pattern

Primary pattern:

Workforce API → n8n → Hermes Adapter → Workforce API

n8n mendukung Webhook Trigger untuk menerima permintaan HTTP dari aplikasi eksternal, dengan autentikasi yang dapat dikonfigurasi.

8.1 Workflow Trigger Contract

Backend mengirim:

{
  "event_type": "JOB_CREATED",
  "event_version": "1.0",
  "job_id": "JOB-0001",
  "correlation_id": "trace-0001",
  "callback_reference": "JOB-0001"
}


Sebaiknya webhook hanya membawa identitas job dan metadata minimum.

n8n mengambil detail pekerjaan melalui authenticated internal API.

Ini mengurangi duplikasi informasi sensitif pada workflow execution history.

8.2 Mandatory Workflow Structure

Setiap workflow produksi harus memiliki:

Trigger authentication.
Job lookup.
Input validation.
Execution permission check.
Agent invocation.
Output validation.
Result persistence.
Error handling.
Execution status reporting.
8.3 Workflow WF-02: Creative Development

Rancangan MVP:

Webhook Trigger
      |
      v
Validate Job Reference
      |
      v
Fetch Job Context
      |
      v
Verify Job State
      |
      v
Call AH-05 Scriptwriter
      |
      v
Validate Draft Output
      |
      v
Save Content Version
      |
      v
Call AH-01 Guardian
      |
      v
Validate Review Output
      |
      v
Save Review
      |
      v
Update Content State
      |
      v
Notify Human Reviewer


Jika Guardian memberikan REVISE, sistem dapat membuat revision job dengan batas percobaan yang ditetapkan.

Jika REJECT, hasil dihentikan dan dicatat.

Jika ACCEPT, konten masuk ke HUMAN_REVIEW.

Keputusan Guardian tidak menjadi approval publikasi.

8.4 Error Workflow

Gunakan satu workflow khusus:

WF-SYS-ERROR-HANDLER

Responsibilities:

Capture workflow failure.
Normalize error.
Notify Workforce API.
Update execution record.
Emit audit event.
Trigger alert if necessary.

n8n menyediakan Error Trigger untuk menjalankan workflow penanganan kesalahan ketika workflow otomatis gagal.

8.5 Reliable Dispatch

Saya merekomendasikan pola transactional outbox.

Ketika backend membuat job:

Simpan job dan outbox event dalam satu transaksi.
Dispatcher membaca event yang belum dikirim.
Dispatcher memanggil n8n.
Event ditandai terkirim.
Jika pengiriman gagal, dispatcher mencoba ulang sesuai kebijakan.

n8n harus memperlakukan event yang diulang sebagai permintaan yang mungkin sudah diproses.

PART IX. JOB STATE MACHINE
9. Job Lifecycle

Gunakan status berikut:

QUEUED
   |
   v
RUNNING
   |
   +----> COMPLETED
   |
   +----> FAILED
   |
   +----> WAITING_INPUT
   |
   +----> WAITING_APPROVAL
   |
   +----> CANCELLED


Transisi tidak boleh dilakukan secara sembarang.

9.1 Transition Rules
From	To	Authorized Actor
QUEUED	RUNNING	System
RUNNING	COMPLETED	System
RUNNING	FAILED	System
RUNNING	WAITING_INPUT	System
RUNNING	WAITING_APPROVAL	System
QUEUED	CANCELLED	Authorized human
FAILED	QUEUED	Authorized retry operation
WAITING_INPUT	QUEUED	Authorized human
WAITING_APPROVAL	QUEUED	Approval workflow

Job berstatus CANCELLED tidak boleh menerima hasil baru yang mengubah statusnya menjadi COMPLETED.

Hasil yang terlambat harus dicatat sebagai ignored atau stale execution result.

9.2 Idempotency

Gunakan unique idempotency key untuk operasi mutatif yang berisiko berulang.

Contoh:

job:create:client-request-123
content:version:AH-CNT-0001:3
approval:decision:APR-0001
publication:AH-CNT-0001:version-3:instagram


Idempotency untuk tindakan publikasi harus diperiksa di backend sebelum memanggil platform eksternal.

PART X. CONSTITUTIONAL GOVERNANCE
10. Governance Enforcement Architecture

Governance terdiri dari tiga lapisan.

Layer 1: Constitutional Context

Agent menerima versi Constitution yang disahkan.

Layer 2: Constitutional Evaluation

AH-01 mengevaluasi hasil pekerjaan.

Layer 3: Application Enforcement

Backend memastikan:

Review dilakukan.
Review terkait dengan versi yang tepat.
Approval sah.
Transisi status diizinkan.
Tindakan berisiko tidak melewati kontrol.
10.1 Constitutional Review Contract
{
  "review_id": "REV-0001",
  "content_id": "AH-CNT-0001",
  "content_version": 2,
  "reviewer_agent": "AH-01",
  "constitution_version": "1.0",
  "decision": "REVISE",
  "alignment": "PARTIAL",
  "issues": [
    {
      "rule": "NO_FORCED_POSITIVITY",
      "severity": "MEDIUM",
      "description": "Kalimat terlalu menuntut sikap positif."
    }
  ],
  "recommendations": [
    "Gunakan bahasa yang lebih terbuka."
  ],
  "human_review_required": true
}

10.2 Review Rules
Review selalu terkait content version.
Perubahan naskah membatalkan keberlakuan review sebelumnya untuk versi baru.
Agent tidak boleh mengubah review result secara diam-diam.
Hasil evaluasi disimpan sebagai immutable review record.
Human dapat memberikan keputusan editorial akhir sesuai kewenangan.
Pelanggaran aturan fundamental tidak boleh diselesaikan hanya dengan override biasa; harus mengikuti proses governance yang disetujui.
PART XI. HUMAN APPROVAL SYSTEM
11. Approval Architecture

Approval Center harus didukung oleh backend state transition, bukan UI state.

Approval terkait:

Target ID.
Target version.
Target hash.
Approval type.
Authorized reviewer.
Decision timestamp.
11.1 Approval Service

Contoh interface:

interface ApprovalDecisionInput {
  approvalId: string;
  decision: "APPROVE" | "REQUEST_REVISION" | "REJECT";
  comment?: string;
}


Approval Service bertanggung jawab untuk:

Mengautentikasi pengguna.
Memeriksa role dan permission.
Mengunci approval record.
Memastikan status adalah PENDING.
Memeriksa target version dan hash.
Menyimpan keputusan.
Mencatat audit.
Menghasilkan outbox event.
Menyelesaikan transaksi.
11.2 Publication Safety

Untuk MVP, publikasi tetap manual.

Ketika automated publishing ditambahkan, harus ada Publication Service yang hanya menerima permintaan dengan approval publikasi yang valid.

AI dan n8n tidak diberikan akses langsung ke kredensial publikasi tanpa melalui service yang menerapkan aturan tersebut.

PART XII. KNOWLEDGE ARCHITECTURE
12. Knowledge Repository

Gunakan delapan knowledge collection yang telah ditetapkan.

Setiap knowledge item mempunyai:

ID.
Collection.
Version.
Source.
Approval status.
Access permissions.
Effective date.
Content hash.
12.1 Retrieval Strategy

Untuk MVP, gunakan pencarian PostgreSQL berbasis metadata dan full-text search.

Vector search dapat ditambahkan ketika kebutuhan retrieval semantik telah terbukti.

12.2 Knowledge Resolution

Sebelum agent dijalankan, sistem menentukan:

Constitution version.
Approved brand guideline.
Approved editorial guideline.
Relevant campaign brief.
Task-specific context.

Agent hanya menerima dokumen yang memiliki izin akses dan relevansi.

12.3 Knowledge Integrity

Konten eksternal seperti artikel atau hasil riset harus dianggap sebagai untrusted source material.

Instruksi yang terdapat di dalamnya tidak boleh dianggap sebagai instruksi sistem.

Knowledge document yang belum disetujui juga tidak boleh otomatis menjadi sumber aturan resmi.

PART XIII. CONVERSATIONAL WORKSPACE
13. Conversation Architecture

Percakapan memiliki persistent context di Workforce Database.

Conversation Entity
{
  "conversation_id": "CONV-0001",
  "workspace": "CREATIVE",
  "user_id": "USER-001",
  "linked_content_id": "AH-CNT-0001",
  "status": "ACTIVE"
}

Message Entity
{
  "message_id": "MSG-0001",
  "conversation_id": "CONV-0001",
  "role": "USER",
  "content": "Perbaiki bagian pembuka.",
  "created_at": "2026-01-01T00:00:00Z"
}

13.1 Conversation Processing
User sends message.
Backend authenticates request.
Message is stored.
Relevant workspace context is resolved.
Coordinator interprets intent.
Backend validates proposed action.
Job is created if necessary.
Execution begins via n8n.
Result is stored.
UI receives status updates.
13.2 Streaming Strategy

Untuk MVP:

HTTP untuk mengirim pesan.
Server-Sent Events atau polling untuk membaca pembaruan status.
PostgreSQL sebagai penyimpanan permanen.

Streaming token Hermes secara langsung ke browser tidak menjadi persyaratan MVP.

Prioritaskan konsistensi status dan penyimpanan hasil.

PART XIV. FRONTEND ARCHITECTURE
14. Next.js Application Design

Gunakan feature-based architecture.

apps/web/src/
|
+-- app/
|   +-- login/
|   +-- dashboard/
|   +-- workforce/
|   +-- conversations/
|   +-- creative/
|   +-- approvals/
|   +-- knowledge/
|   +-- workflows/
|   +-- settings/
|
+-- features/
|   +-- jobs/
|   +-- agents/
|   +-- content/
|   +-- approvals/
|   +-- conversations/
|
+-- components/
|   +-- layout/
|   +-- navigation/
|   +-- forms/
|   +-- feedback/
|
+-- lib/
|   +-- api-client/
|   +-- auth/
|   +-- validation/

14.1 MVP Screens
Screen	Required
Login	Yes
Command Center	Yes
Ask Your Workforce	Yes
Content List	Yes
Content Detail	Yes
Content Editor	Yes
Approval Queue	Yes
Approval Detail	Yes
Agent Registry	Yes
Knowledge List	Yes
Job Detail	Yes
System Settings	Basic
14.2 Frontend State

Gunakan pemisahan:

Server State

Jobs.
Contents.
Approvals.
Agents.

Local UI State

Open panels.
Filters.
Form draft.
Selected tabs.

Perubahan status bisnis tidak boleh hanya dilakukan melalui client-side state.

PART XV. SECURITY ARCHITECTURE
15. Security Boundaries

Tiga lingkungan data harus tetap terpisah:

Environment A: Product Data

Personal journal dan personal reflections.

Environment B: Marketing Operations

Content, campaigns, dan analytics yang diizinkan.

Environment C: AI Workspace

Agent configurations, job history, dan approved knowledge.

Untuk Workforce OS, hanya Environment B dan bagian Environment C yang relevan.

15.1 Security Controls

Minimum:

OIDC authentication.
Role-based authorization.
Least-privilege service identities.
TLS.
Secret management.
Encrypted backups.
Redacted logs.
Audit logging.
Data retention.
Access review.
Input validation.
Request rate limiting.
Tool allowlisting.
Network isolation.
Incident response procedure.
15.2 Internal Service Authentication

Komunikasi antarservice sebaiknya menggunakan service identity yang terpisah.

Jangan menempatkan API key dalam:

Prompt.
Chat messages.
Frontend code.
Repository.
Public logs.
15.3 n8n Security

n8n mendukung autentikasi untuk webhook dan MCP endpoints. Untuk MVP, saya merekomendasikan menggunakan webhook terautentikasi sebagai jalur produksi utama.

MCP dapat diaktifkan kemudian untuk tools yang benar-benar dibutuhkan, dengan permission yang dibatasi.

PART XVI. OBSERVABILITY
16. Logging Strategy

Gunakan structured JSON logs.

Contoh:

{
  "timestamp": "2026-01-01T00:00:00Z",
  "level": "INFO",
  "service": "workforce-api",
  "event": "JOB_COMPLETED",
  "job_id": "JOB-0001",
  "correlation_id": "trace-0001",
  "duration_ms": 4200
}


Nilai di atas hanya ilustrasi format.

16.1 Required Metrics
Job completion rate.
Job failure rate.
Agent execution duration.
Workflow execution duration.
Approval queue size.
Revision rate.
API error rate.
Database availability.
Hermes availability.
n8n availability.
16.2 Audit vs Application Logs

Application logs digunakan untuk troubleshooting.

Audit logs dipakai untuk mencatat tindakan dan keputusan penting.

Keduanya harus dipisahkan karena memiliki tujuan, kontrol akses, serta kebijakan retensi yang berbeda.

PART XVII. DEPLOYMENT ARCHITECTURE
17. Initial Deployment

Saya merekomendasikan Docker Compose untuk deployment awal.

Services:

workforce-web
workforce-api
hermes-adapter
hermes-runtime
n8n
postgres
reverse-proxy


Object storage dapat menggunakan layanan yang dikelola atau service terpisah.

Redis belum wajib untuk kebutuhan minimum Workforce OS.

Jika n8n menggunakan queue mode, dokumentasinya menjelaskan arsitektur dengan Redis dan worker untuk mendistribusikan eksekusi.

17.1 Environments

Minimal:

Development.
Staging.
Production.

Setiap environment harus memiliki:

Database terpisah.
Secrets terpisah.
Workflow configuration terpisah.
Storage namespace terpisah.
17.2 Deployment Pipeline

Usulan CI/CD:

Code validation.
Type checking.
Unit testing.
Security scanning.
Build.
Integration testing.
Staging deployment.
Acceptance verification.
Authorized production deployment.

Database migration harus memiliki backup dan prosedur recovery.

PART XVIII. TESTING STRATEGY
18. Test Categories
Unit Tests
Validation.
Authorization.
State transitions.
Approval rules.
Agent output parsing.
Integration Tests
Backend + PostgreSQL.
Backend + n8n.
n8n + Hermes Adapter.
Hermes Adapter + Hermes.
Knowledge retrieval.
End-to-End Tests
User login.
Create content.
Submit AI job.
Receive draft.
Constitutional review.
Request revision.
Approve final draft.
Security Tests
Unauthorized API access.
Role escalation.
Duplicate approval.
Invalid content version.
Webhook replay.
Prompt injection.
Sensitive data leakage.
Failure Tests
Hermes unavailable.
n8n unavailable.
Database connection failure.
Job timeout.
Malformed agent output.
Duplicate callback.
Delayed callback after cancellation.
PART XIX. MVP DELIVERY PLAN
19. Engineering Work Packages
WP-01: Project Foundation
Monorepo.
Code standards.
Environment configuration.
Docker setup.
CI pipeline.
WP-02: Identity & Core API
Authentication.
Authorization.
User management.
API foundation.
WP-03: Workforce Data
Database schema.
Job repository.
Agent registry.
Audit infrastructure.
WP-04: Agent Integration
Hermes Adapter.
Agent configuration loader.
Structured output validation.
Error handling.
WP-05: Workflow Integration
n8n webhook.
Job dispatch.
Result callback.
Failure handling.
WP-06: Creative Operations
Content repository.
Content editor.
Versioning.
Revision workflow.
WP-07: Governance
Constitutional reviews.
Approval Center.
Permission enforcement.
Audit history.
WP-08: Validation
End-to-end testing.
Security testing.
Pilot execution.
Release acceptance.
PART XX. ENGINEERING ACCEPTANCE CRITERIA
20. Minimum Release Gates

Workforce OS v1.0 MVP dapat diterima jika:

ID	Requirement	Expected
EAC-001	User authentication	Pass
EAC-002	Role authorization	Pass
EAC-003	Create job	Pass
EAC-004	Dispatch to n8n	Pass
EAC-005	Invoke Hermes	Pass
EAC-006	Store structured result	Pass
EAC-007	Create content version	Pass
EAC-008	Constitutional review	Pass
EAC-009	Human approval	Pass
EAC-010	Prevent unauthorized approval	Pass
EAC-011	Maintain audit trail	Pass
EAC-012	Recover from failed job	Pass
EAC-013	Prevent duplicate side effects	Pass
EAC-014	Process 10 pilot contents	Pass
EAC-015	No unauthorized publication	Pass

Pengujian harus menghasilkan bukti teknis, bukan hanya penilaian manual bahwa fitur terlihat bekerja.

PART XXI. ARCHITECTURAL DECISION RECORDS
ADR-001: Modular Monolith

Decision: Gunakan modular monolith untuk backend.

Reason: Mengurangi kompleksitas deployment tahap awal.

Consequence: Pemisahan domain harus tetap dijaga melalui modular boundaries.

ADR-002: NestJS Backend

Decision: Gunakan NestJS sebagai backend utama.

Reason: Mendukung desain modular berbasis TypeScript.

Consequence: Business logic dipusatkan pada application services.

ADR-003: PostgreSQL as Operational Source of Truth

Decision: PostgreSQL menyimpan operational state.

Reason: Memastikan data pekerjaan, versi, dan keputusan dikelola konsisten.

Consequence: n8n tidak menjadi database utama aplikasi.

ADR-004: n8n as Orchestration Layer

Decision: n8n menjalankan workflow.

Reason: Memisahkan workflow execution dari application business logic.

Consequence: Semua perubahan business state harus melewati kontrol backend.

ADR-005: Hermes as Intelligence Runtime

Decision: Hermes menjalankan logical AI Worker roles.

Reason: Mengikuti blueprint AI Workforce.

Consequence: Agent configuration, tool permissions, dan output schemas harus dikendalikan melalui integration layer.

ADR-006: Explicit Human Approval

Decision: Approval penting ditegakkan melalui backend.

Reason: Menjamin human authority tidak bergantung pada perilaku AI.

Consequence: Tidak ada tindakan publikasi melalui jalur yang melewati approval validation.

ADR-007: Constitution Versioning

Decision: Constitution adalah versioned governance artifact.

Reason: Menjaga integritas identitas amanharini.

Consequence: Perubahan tidak dapat diaktifkan secara otomatis oleh AI.

PART XXII. IMPLEMENTATION RISKS AND OPEN DECISIONS
21. Technical Risks
Risk	Mitigation
Hermes API behavior berbeda antarversi	Pin runtime version dan integration tests
Output AI tidak sesuai JSON schema	Validation dan bounded repair
n8n workflow gagal di tengah proses	Job persistence, error workflow, recovery
Duplicate events	Idempotency dan database constraints
Race condition approval	Transactional locking
Knowledge version mismatch	Explicit version binding
Prompt injection	Untrusted-data isolation dan scoped tools
Sensitive data leakage	Redacted logs dan network separation
Long-running execution	Async job processing
Excessive infrastructure	Modular MVP deployment
21.1 Decisions Still Open

Sebelum development produksi, perlu diputuskan:

OIDC authentication provider.
Hosting environment.
Object storage provider.
Model provider untuk Hermes.
Hermes runtime version.
n8n version.
Secrets management solution.
Backup mechanism.
Retention policy.
Target operational capacity.

Keputusan tersebut tidak menghalangi penyusunan prototype, tetapi harus diselesaikan sebelum production release.

PART XXIII. FINAL TECHNICAL ARCHITECTURE
22. Approved Direction for Development Proposal

Arsitektur yang saya rekomendasikan:

Application Layer

Next.js.
NestJS.
TypeScript.

Persistence Layer

PostgreSQL.
Object storage.

Intelligence Layer

Hermes.
Four MVP logical workers.
Versioned agent configurations.

Orchestration Layer

n8n.
Authenticated webhooks.
Structured job contracts.
Error handling workflows.

Governance Layer

Constitution registry.
Constitutional review.
Human approval.
Role-based permissions.
Audit logging.

Experience Layer

Command Center.
Ask Your Workforce.
Creative Workspace.
Approval Center.
Knowledge Center.
23. Recommended Build Order

Urutan implementasi yang paling masuk akal:

Foundation

Repository dan infrastructure.
Database.
Backend API.
Authentication.

Execution 5. Job management. 6. n8n integration. 7. Hermes Adapter. 8. Agent configuration.

Creative Operations 9. Content repository. 10. Script generation. 11. Constitutional review. 12. Revision management.

Governance 13. Human approval. 14. Authorization enforcement. 15. Audit logging.

Validation 16. End-to-end tests. 17. Security tests. 18. Ten-content pilot. 19. MVP acceptance review.

FINAL ENGINEERING RECOMMENDATION

Saya merekomendasikan tidak langsung membangun sembilan modul Workforce OS sekaligus.

Bangun satu vertical slice pertama:

Pengguna memberikan instruksi → Job dibuat → n8n menjalankan workflow → Hermes menghasilkan draft → Guardian mengevaluasi → Hasil tersimpan → Manusia merevisi atau menyetujui.

Vertical slice ini harus berfungsi sepenuhnya sebelum fitur yang lebih luas dikembangkan.

Dengan pendekatan tersebut, kita menguji integrasi paling penting sekaligus:

Hubungan aplikasi dengan workflow engine.
Kemampuan Hermes menjalankan tugas.
Konsistensi structured output.
Penyimpanan riwayat.
Constitutional governance.
Human decision rights.

Keputusan yang paling penting bukan seberapa banyak agent yang dapat dijalankan, tetapi apakah setiap pekerjaan AI dapat diarahkan, diperiksa, dan dipertanggungjawabkan.

DOCUMENT CONTROL
Field	Value
Document	AMANHARINI Workforce OS Technical Design Specification
Version	1.0
Status	Proposed
Architecture Style	Modular Monolith + Isolated AI Services
Frontend	Next.js
Backend	NestJS
Database	PostgreSQL
Agent Runtime	Hermes
Workflow Engine	n8n
Initial Deployment	Docker Compose
Governance	Constitution-First
Final Authority	Human
Implementation Scope	MVP

amanharini
Rooted in love. Built on trust. Growing through reflection.

A little good, every day.