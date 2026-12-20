# AMANHARINI
# AI WORKFORCE BLUEPRINT
**Version 1.0 | Foundational Operational Architecture**

**Product:** amanharini  
**Tagline:** *A little good, every day.*  
**System:** Hermes Agent + n8n  
**Scope:** Brand Introduction, Content Creation, Campaign & Growth  
**Status:** Proposed Architecture  
**Governing Document:** AMANHARINI Product Philosophy & Experience Constitution v1.0

---

# EXECUTIVE SUMMARY

## 1. Visi AI Workforce

**AMANHARINI AI Workforce** adalah sistem kerja berbasis AI yang membantu amanharini memperkenalkan produk, mengembangkan komunikasi brand, menghasilkan konten bermakna, menjalankan campaign, dan mengevaluasi hasilnya secara berkelanjutan.

Sistem ini bukan sekadar automation untuk menghasilkan konten sebanyak mungkin.

Tujuannya adalah membentuk **tim digital dengan peran, tanggung jawab, standar kualitas, pengetahuan, dan mekanisme kolaborasi yang jelas.**

Seluruh aktivitasnya harus mengikuti filosofi amanharini:

> Goodness is not always something we create. Sometimes, it is something we learn to notice.

### Empat keputusan arsitektur

1. **Hermes sebagai Intelligence Layer:** melakukan penalaran, riset, penulisan, evaluasi, dan koordinasi pekerjaan kreatif.
2. **n8n sebagai Orchestration Layer:** menjalankan workflow terstruktur, penjadwalan, integrasi, persetujuan, dan pencatatan.
3. **Constitution sebagai Governance Layer:** menjaga seluruh produksi dan komunikasi tetap sejalan dengan prinsip amanharini.
4. **Human sebagai Final Authority:** memegang keputusan strategis, editorial, dan publikasi.

**Prinsip utama:**

> AI may propose. AI may prepare. AI may evaluate. Humans remain accountable.

---

# PART I
# STRATEGIC FOUNDATION

## 2. Tujuan Bisnis dan Komunikasi

AI Workforce akan melayani tiga tujuan utama.

### Objective 01: Brand Introduction

Memperkenalkan amanharini sebagai:

**A Personal Goodness & Reflection Companion.**

Pesan yang perlu dipahami audiens:

- Apa itu amanharini?
- Mengapa amanharini hadir?
- Apa yang dimaksud dengan goodness?
- Bagaimana amanharini membantu kehidupan sehari-hari?
- Apa yang membuatnya berbeda dari aplikasi jurnal atau gratitude?
- Mengapa privasi dan refleksi menjadi bagian penting pengalaman?

**Deliverables:**
- Brand narrative.
- Product introduction.
- Explainer content.
- Brand storytelling.
- Awareness campaign.
- Landing page copy.

### Objective 02: Meaningful Content

Menghasilkan konten yang membantu audiens memperhatikan pengalaman manusia sehari-hari.

Empat kategori utama:

| Content Pillar | Fokus |
|---|---|
| Goodness We Do | Kebaikan yang dilakukan |
| Goodness We Receive | Kebaikan yang diterima |
| Goodness We Witness | Kebaikan yang disaksikan |
| Goodness We Realize | Kebaikan yang disadari kemudian |

Dua tema lintas kategori juga perlu hadir:

- **Life As It Is:** memberi ruang bagi pengalaman sulit tanpa memaksakan makna.
- **Reflection & Awareness:** mengundang perhatian dan refleksi tanpa menggurui.

### Objective 03: Campaign Development

Mengembangkan campaign yang memperluas pemahaman terhadap amanharini.

Jenis campaign:

1. Brand awareness.
2. Product education.
3. Reflective storytelling.
4. Community inspiration.
5. Product introduction dan adoption.

Campaign komunitas harus tetap berupa ajakan sukarela. Fitur komunitas dalam produk bukan prioritas MVP.

---

# PART II
# AI WORKFORCE ARCHITECTURE

## 3. Model Organisasi

Saya mengusulkan struktur **1 Coordinator + 7 Specialist Workers**.

Ini adalah delapan peran logis, bukan kewajiban menjalankan delapan proses AI terpisah.

| Kode | AI Worker | Tanggung Jawab |
|---|---|---|
| AH-00 | Workforce Coordinator | Mengatur dan mengoordinasikan pekerjaan |
| AH-01 | Philosophy Guardian | Menjaga keselarasan konstitusi |
| AH-02 | Human Insight Researcher | Riset pengalaman manusia dan ide |
| AH-03 | Brand & Campaign Strategist | Strategi brand dan campaign |
| AH-04 | Creative Ideation Specialist | Mengembangkan konsep kreatif |
| AH-05 | Storytelling & Scriptwriter | Menghasilkan naskah dan copy |
| AH-06 | Creative Production Planner | Menyiapkan produksi visual dan audiovisual |
| AH-07 | Performance & Learning Analyst | Menganalisis hasil dan pembelajaran |

**n8n bukan salah satu worker.** n8n menjadi sistem orkestrasi yang menjalankan pekerjaan terstruktur di antara worker tersebut.

## 4. Hubungan Antar-Agent

### AH-00: Workforce Coordinator

**Primary Runtime:** Hermes

Coordinator menerima pekerjaan dari:
- Manusia.
- Jadwal n8n.
- Hasil evaluasi sebelumnya.
- Workflow tertentu yang memerlukan analisis lanjutan.

Tanggung jawab:

1. Memahami tujuan pekerjaan.
2. Menentukan worker yang dibutuhkan.
3. Membagi pekerjaan menjadi subtask.
4. Mengelola dependensi.
5. Memastikan hasil memenuhi format yang disepakati.
6. Mengirim hasil ke tahap workflow berikutnya.
7. Mengeskalasi keputusan yang memerlukan manusia.

**Batasan:** Coordinator tidak dapat mengesahkan perubahan filosofi produk atau mempublikasikan materi tanpa persetujuan.

---

## 5. Specialist Agent Specifications

### AH-01 | Philosophy Guardian

**Mission:** Menjaga integritas filosofi amanharini.

**Knowledge utama:**
- Product Constitution v1.0.
- Product Non-Negotiables.
- Editorial Principles.
- Brand Voice Guidelines.

**Tugas:**
- Memeriksa ide konten.
- Mengevaluasi naskah.
- Memeriksa campaign.
- Memberikan alasan revisi.
- Menandai risiko tekanan emosional, moral judgment, atau manipulasi.

**Output:**

```json
{
  "agent": "AH-01",
  "decision": "REVISE",
  "constitutional_alignment": "PARTIAL",
  "issues": [
    "Kalimat mengandung tekanan untuk selalu positif"
  ],
  "recommendations": [
    "Gunakan bahasa yang lebih terbuka dan tidak menuntut"
  ],
  "human_review_required": true
}
```

**Decision:** ACCEPT / REVISE / REJECT.

Keputusan ini bersifat rekomendasi pemeriksaan otomatis. Konten yang berisiko tetap perlu ditinjau manusia.

### AH-02 | Human Insight Researcher

**Mission:** Menemukan ide berdasarkan pengalaman manusia yang relevan.

**Input:**
- Tema editorial.
- Kebutuhan campaign.
- Sumber riset publik.
- Feedback audiens yang diperoleh secara sah.

**Tugas:**
- Riset tema.
- Identifikasi pengalaman umum.
- Pemetaan pertanyaan audiens.
- Analisis percakapan publik.
- Pengembangan peluang cerita.

**Output:**
- Research briefing.
- Insight.
- Content opportunities.
- Relevant references.
- Confidence level.

**Larangan:** Mengambil atau menganalisis jurnal pribadi pengguna untuk keperluan pemasaran.

### AH-03 | Brand & Campaign Strategist

**Mission:** Mengembangkan strategi komunikasi yang konsisten.

**Tugas:**
- Campaign positioning.
- Audience segmentation.
- Messaging strategy.
- Creative direction.
- Channel strategy.
- Campaign evaluation framework.

**Output:** Campaign Strategy Brief.

### AH-04 | Creative Ideation Specialist

**Mission:** Mengembangkan insight menjadi konsep kreatif.

**Tugas:**
- Menghasilkan variasi ide.
- Memilih format komunikasi.
- Mengembangkan hook.
- Mengembangkan storytelling angle.
- Menyusun content brief.

**Output:** Creative Brief.

### AH-05 | Storytelling & Scriptwriter

**Mission:** Mengubah ide menjadi naskah yang sederhana, manusiawi, dan thoughtful.

**Output:**
- Video script.
- Carousel copy.
- Caption.
- Voice-over script.
- Article.
- Landing page copy.

**Standar:**
- Tidak menggurui.
- Tidak menghakimi.
- Tidak memaksakan rasa syukur.
- Tidak membuat klaim psikologis tanpa dasar.
- Tidak menggunakan pengalaman fiktif sebagai testimoni nyata.

### AH-06 | Creative Production Planner

**Mission:** Mengubah naskah yang sudah disetujui menjadi rencana produksi.

**Output:**
- Storyboard.
- Shot list.
- Visual prompts.
- Audio direction.
- Aspect ratio.
- Production requirements.
- Asset checklist.

Agent ini dapat bekerja dengan layanan generasi visual atau video melalui integrasi terpisah.

### AH-07 | Performance & Learning Analyst

**Mission:** Mengevaluasi efektivitas komunikasi tanpa mengorbankan nilai amanharini.

**Input:**
- Performa konten.
- Campaign results.
- Feedback editorial.
- Feedback audiens yang diizinkan.
- Production history.

**Output:**
- Performance summary.
- Content learning.
- Audience understanding.
- Recommended improvements.

**Larangan:** Menjadikan engagement sebagai satu-satunya ukuran keberhasilan.

---

# PART III
# CONSTITUTIONAL GOVERNANCE

## 6. AI Workforce Constitution

Seluruh agent harus mengikuti aturan berikut.

### Rule 01: Human Dignity First

Jangan menghasilkan konten yang:
- Mempermalukan.
- Menghakimi.
- Mengeksploitasi kerentanan manusia.
- Menjadikan kebaikan sebagai kompetisi.

### Rule 02: No Forced Positivity

Tidak setiap pengalaman sulit harus memiliki akhir yang positif.

### Rule 03: Reflect, Never Preach

Konten boleh menawarkan perspektif, tetapi tidak memaksakan interpretasi.

### Rule 04: Privacy by Default

Konten jurnal pribadi tidak boleh masuk ke sistem marketing secara otomatis.

### Rule 05: No Emotional Manipulation

Dilarang menggunakan rasa takut, rasa bersalah, atau kerentanan untuk meningkatkan konversi.

### Rule 06: Truthfulness

Agent harus membedakan:
- Fakta terverifikasi.
- Interpretasi.
- Opini.
- Ilustrasi fiktif.
- Konten AI-generated.

### Rule 07: Human Approval

Publikasi dan perubahan strategis harus melalui otorisasi manusia.

### Rule 08: Identity Integrity

Agent tidak boleh mengubah positioning amanharini tanpa keputusan manusia.

### Rule 09: Religious Respect

Nilai kasih Kristus menjadi akar identitas internal, tanpa memaksakan praktik atau keyakinan pada audiens.

### Rule 10: Meaning Over Engagement

Optimasi distribusi tidak boleh mengorbankan kualitas pengalaman manusia.

---

# PART IV
# KNOWLEDGE & MEMORY ARCHITECTURE

## 7. Shared Knowledge Base

Semua agent harus mengakses sumber pengetahuan yang konsisten.

Saya mengusulkan struktur:

| Knowledge Collection | Isi |
|---|---|
| KB-01 Constitution | Product Philosophy v1.0 |
| KB-02 Brand Identity | Identitas, positioning, tone |
| KB-03 Editorial Guidelines | Aturan konten dan storytelling |
| KB-04 Audience Research | Insight audiens dan sumbernya |
| KB-05 Campaign Library | Campaign dan hasil evaluasi |
| KB-06 Content Archive | Konten yang diproduksi |
| KB-07 Agent Guidelines | Job description dan prompt |
| KB-08 Learning Repository | Feedback dan pembelajaran |

### Hierarki pengetahuan

Jika terjadi konflik, gunakan urutan prioritas:

1. Product Constitution.
2. Kebijakan privasi dan keamanan yang berlaku.
3. Brand guidelines yang disahkan.
4. Editorial guidelines.
5. Campaign brief.
6. Task instructions.
7. Agent memory.

**Agent memory tidak boleh mengalahkan konstitusi.**

## 8. Memory Strategy

Ada tiga kategori memori.

**A. Constitutional Memory**

Stabil dan hanya berubah melalui revisi resmi.

**B. Operational Memory**

Berisi status pekerjaan, riwayat keputusan, dan informasi workflow.

**C. Learning Memory**

Berisi pembelajaran dari hasil evaluasi.

Learning memory tidak boleh otomatis mengubah aturan brand. Setiap perubahan pedoman harus melalui review manusia.

---

# PART V
# TECHNICAL ARCHITECTURE

## 9. Komponen Teknologi

| Layer | Teknologi yang Diusulkan |
|---|---|
| Agent Runtime | Hermes Agent |
| Workflow Orchestrator | n8n |
| AI Models | LLM provider sesuai kebutuhan |
| Structured Database | PostgreSQL |
| Knowledge Storage | PostgreSQL + vector search opsional |
| Asset Storage | Object storage |
| Human Review | Review dashboard atau approval workflow |
| Publishing | API platform sosial yang didukung |
| Monitoring | n8n execution logs + application logs |

Ini adalah rekomendasi arsitektur, bukan daftar komponen yang sudah terpasang.

### Bagaimana integrasinya?

Terdapat dua pola utama.

**Pola A: n8n memulai pekerjaan**

1. n8n menerima trigger.
2. Workflow membuat job.
3. Job dikirim ke Hermes melalui adapter/integrasi.
4. Hermes melakukan pekerjaan.
5. Hasil dikembalikan ke workflow.
6. n8n memvalidasi dan menyimpan hasil.
7. Workflow melanjutkan tahap berikutnya.

**Pola B: Hermes memanggil workflow n8n**

1. Hermes menerima permintaan.
2. Agent mengidentifikasi workflow yang diperlukan.
3. Hermes memanggil workflow yang diizinkan melalui MCP.
4. n8n menjalankan proses.
5. Hasil dikembalikan ke Hermes.

Hermes mendukung MCP, sementara n8n memiliki MCP server untuk mengakses workflow. [1](https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp)[2](https://docs.n8n.io/build/ways-of-building-workflows/connect-to-n8n-mcp-server)

Untuk v1.0, saya merekomendasikan **Pola A sebagai jalur produksi utama**, dengan Pola B untuk kemampuan tambahan yang dibatasi.

Ini mempermudah pengelolaan status, pemeriksaan, dan persetujuan.

---

# PART VI
# WORKFLOW DESIGN

## 10. WF-01: Content Discovery

**Trigger:** Jadwal editorial atau permintaan manusia.

**Execution:**

1. n8n membuat research job.
2. Coordinator menerima brief.
3. Research Agent mengumpulkan ide dan referensi.
4. Output divalidasi.
5. Hasil disimpan dalam Idea Repository.
6. Philosophy Guardian memeriksa keselarasan ide.
7. Ide yang memenuhi standar masuk ke daftar editorial.

**Output:** Approved Idea Candidates.

Catatan: Kata *approved* pada tahap ini berarti lolos pemeriksaan awal, belum disetujui untuk publikasi.

## 11. WF-02: Creative Development

**Trigger:** Ide dipilih untuk dikembangkan.

**Execution:**

1. Creative Agent membuat beberapa angle.
2. Strategy Agent memeriksa hubungan dengan tujuan komunikasi.
3. Scriptwriter membuat draft.
4. Philosophy Guardian melakukan evaluasi.
5. Draft yang perlu diperbaiki dikembalikan untuk revisi.
6. Draft yang lolos diteruskan ke review manusia.

**Output:** Editorial Draft Package.

## 12. WF-03: Production Pipeline

**Trigger:** Naskah disetujui.

**Execution:**

1. Production Planner membuat storyboard.
2. Workflow membuat production task.
3. Aset dibuat oleh manusia atau layanan generatif yang tersedia.
4. Hasil disimpan.
5. Pemeriksaan teknis dilakukan.
6. Materi final diajukan untuk persetujuan.

**Output:** Publication-Ready Asset.

## 13. WF-04: Publishing

**Trigger:** Approval manusia tercatat.

**Execution:**

1. Verifikasi izin publikasi.
2. Verifikasi format dan platform.
3. Jadwalkan waktu.
4. Kirim melalui integrasi yang tersedia.
5. Simpan status dan identitas publikasi.
6. Catat kegagalan untuk ditangani.

**Output:** Publishing Record.

Tidak boleh ada publikasi otomatis tanpa approval yang sah.

## 14. WF-05: Campaign Intelligence

**Trigger:** Campaign brief dibuat.

**Execution:**

1. Strategy Agent mengembangkan campaign.
2. Research Agent menyiapkan insight.
3. Creative Agent mengembangkan konsep.
4. Scriptwriter membuat messaging.
5. Guardian mengevaluasi.
6. Manusia menyetujui strategi.
7. n8n mengelola pekerjaan produksi dan distribusi.
8. Analyst membuat laporan hasil.

**Output:** Campaign Performance & Learning Report.

## 15. WF-06: Weekly Learning

**Trigger:** Jadwal evaluasi mingguan.

**Execution:**

1. Ambil data performa yang tersedia.
2. Hubungkan dengan campaign dan konten.
3. Evaluasi pola.
4. Identifikasi pembelajaran.
5. Buat rekomendasi.
6. Kirim ringkasan kepada manusia.
7. Simpan pembelajaran yang disetujui.

**Output:** Weekly Editorial Intelligence Report.

---

# PART VII
# CONTENT DATA MODEL

## 16. Entitas Utama

Semua konten membutuhkan identitas yang konsisten agar bisa dilacak antar-workflow.

### Content Item

```json
{
  "content_id": "AH-CNT-0001",
  "title": "Kebaikan yang Tidak Terlihat",
  "pillar": "GOODNESS_WE_WITNESS",
  "format": "SHORT_VIDEO",
  "status": "DRAFT",
  "campaign_id": null,
  "owner_agent": "AH-05",
  "constitution_version": "1.0",
  "approval_status": "PENDING",
  "version": 1
}
```

### Content Lifecycle

Setiap konten harus mengikuti status:

**IDEA → RESEARCHED → DRAFT → CONSTITUTIONAL_REVIEW → HUMAN_REVIEW → APPROVED → PRODUCTION → FINAL_REVIEW → SCHEDULED → PUBLISHED → EVALUATED**

Status tambahan:

- REVISE
- REJECTED
- ON_HOLD
- FAILED

Konten hanya dapat berpindah ke tahap publikasi jika izin dan tahap review yang diperlukan benar-benar terpenuhi.

---

# PART VIII
# AGENT COMMUNICATION PROTOCOL

## 17. Standard Job Contract

Setiap pekerjaan agent menggunakan struktur input yang sama.

```json
{
  "job_id": "JOB-0001",
  "job_type": "SCRIPT_GENERATION",
  "assigned_agent": "AH-05",
  "content_id": "AH-CNT-0001",
  "priority": "NORMAL",
  "input": {
    "topic": "Kebaikan yang tidak terlihat",
    "content_pillar": "GOODNESS_WE_WITNESS",
    "format": "SHORT_VIDEO",
    "language": "id",
    "target_duration_seconds": 45
  },
  "constraints": {
    "constitution_version": "1.0",
    "human_approval_required": true
  }
}
```

### Standard Output Contract

```json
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
  "review_required": true,
  "errors": []
}
```

Kontrak ini perlu diperluas dengan validasi skema, versi prompt, jejak sumber, dan metadata eksekusi saat implementasi.

---

# PART IX
# QUALITY & SAFETY CONTROL

## 18. Editorial Quality Gate

Setiap publikasi melewati pemeriksaan berikut.

| Pemeriksaan | Penanggung Jawab |
|---|---|
| Constitutional Alignment | AH-01 |
| Factual Accuracy | Research Agent + Human |
| Brand Consistency | Strategy Agent |
| Storytelling Quality | Creative/Script Agent |
| Privacy & Consent | Workflow Controls + Human |
| Final Editorial Approval | Human |

AI dapat membantu mendeteksi masalah, tetapi tidak menjamin semua kesalahan teridentifikasi.

### Review Decision

- **ACCEPT:** Dapat melanjutkan proses.
- **REVISE:** Perlu perbaikan.
- **REJECT:** Bertentangan dengan ketentuan fundamental atau tidak layak digunakan.

### Workflow Safeguards

Mekanisme minimal:

- Maksimum revisi otomatis per job.
- Timeout untuk pekerjaan agent.
- Retry terbatas.
- Penyimpanan error.
- Idempotency key agar tindakan tidak terduplikasi.
- Approval yang terikat pada versi aset.
- Audit log untuk keputusan penting.

n8n menyediakan mekanisme *human-in-the-loop* yang dapat meminta persetujuan sebelum AI menjalankan tool tertentu. [3](https://docs.n8n.io/build/integrate-ai/ai-examples/human-in-the-loop-for-tools)

---

# PART X
# CONTENT & CAMPAIGN STRATEGY

## 19. Editorial Programming

Untuk tahap awal, saya mengusulkan lima keluarga konten.

### Series 01: Little Goodness

Cerita tentang kebaikan yang mudah terlewat.

### Series 02: Life, As It Is

Cerita kehidupan yang tidak selalu mudah, tanpa kewajiban menemukan sisi positif.

### Series 03: A Moment to Notice

Undangan refleksi singkat.

### Series 04: Remembering What Matters

Cerita tentang ingatan, hubungan, dan makna dari pengalaman.

### Series 05: Behind amanharini

Memperkenalkan:
- Filosofi.
- Fitur.
- Prinsip privasi.
- Thoughtful Companion.
- Goodness Tree.
- Visi Living Archive of Goodness.

Konten tentang fitur yang belum tersedia harus dijelaskan sebagai visi atau rencana, bukan kemampuan produk yang sudah diluncurkan.

## 20. First Campaign Proposal

### Campaign: "The Little Things We Notice"

**Purpose:** Memperkenalkan filosofi amanharini melalui pengalaman sehari-hari.

**Core Message:**

> Not every meaningful moment asks to be noticed.
>
> Some are quiet.
>
> Some are ordinary.
>
> Some only make sense later.
>
> A little good, every day.

**Content Direction:**
- Everyday moments.
- Thoughtful storytelling.
- Everyday kindness.
- Reflection prompts.
- Brand introduction.

**Call to Action:**

> Jika ada sesuatu hari ini yang ingin kamu ingat, mungkin itu layak disimpan.

Campaign ini tidak mensyaratkan audiens membagikan pengalaman pribadinya ke publik.

---

# PART XI
# MEASUREMENT FRAMEWORK

## 21. AI Workforce Metrics

Pengukuran dibagi menjadi empat lapisan.

### A. Operational Performance

- Job completion rate.
- Workflow failure rate.
- Average production cycle time.
- Revision rate.
- Cost per approved content.
- Human review workload.

### B. Editorial Quality

- Constitutional review results.
- Factual correction rate.
- Human approval rate.
- Brand consistency review.
- Repeat rejection reasons.

### C. Communication Performance

- Qualified reach.
- Content comprehension.
- Meaningful feedback.
- Brand recall.
- Product understanding.

### D. Business Outcomes

- Landing page visits.
- Product interest.
- Approved conversion events.
- Acquisition costs.
- Campaign effectiveness.

Metrik seperti reach dan conversion digunakan untuk mengevaluasi komunikasi, bukan menilai moralitas atau kualitas hidup pengguna.

**Batas tegas:** Marketing analytics tidak boleh menggunakan isi jurnal pribadi atau derived personal insights pengguna.

---

# PART XII
# SECURITY & PRIVACY ARCHITECTURE

## 22. Pemisahan Lingkungan

Saya merekomendasikan tiga batas data.

**Environment A: Product Data**

Menyimpan:
- Personal journal.
- Thoughtful Companion interactions.
- Personal reflections.
- Derived insights.

**Environment B: Marketing Operations**

Menyimpan:
- Campaign.
- Editorial content.
- Publikasi.
- Hasil riset publik.
- Marketing analytics.

**Environment C: AI Workspace**

Menyimpan:
- Agent configurations.
- Approved knowledge.
- Job history.
- Workflow logs.
- Editorial learning.

### Aturan Fundamental

**Tidak ada akses langsung dari Marketing AI Workforce ke Product Journal Data.**

Jika pengguna secara sukarela memberikan cerita untuk campaign, prosesnya harus menggunakan mekanisme persetujuan eksplisit, dengan cakupan penggunaan yang jelas.

### Kontrol tambahan

Untuk implementasi, saya merekomendasikan:

1. Role-based access.
2. Least-privilege credentials.
3. Secret management.
4. Encryption.
5. Redacted logs.
6. Data retention policy.
7. Incident handling.
8. Consent tracking.
9. Backup dan recovery.
10. Review akses berkala.

---

# PART XIII
# IMPLEMENTATION ROADMAP

## 23. Empat Tahap Implementasi

### Stage 1: Foundation

**Prioritas tertinggi**

Bangun:
- Knowledge base.
- Constitution Guardian.
- Agent contract.
- Job database.
- n8n orchestration dasar.
- Human approval.
- Audit logging.

**Exit Criteria:** Satu pekerjaan dapat dijalankan, diperiksa, direvisi, dan disetujui dari awal sampai selesai.

### Stage 2: Content Engine

Bangun:
- Research Agent.
- Ideation Agent.
- Scriptwriter.
- Content repository.
- Editorial workflow.

**Exit Criteria:** Sistem menghasilkan draft berkualitas yang dapat diperiksa dan ditelusuri sumber serta riwayat keputusannya.

### Stage 3: Campaign & Production

Bangun:
- Campaign Strategist.
- Production Planner.
- Asset workflow.
- Publishing integration.
- Campaign pipeline.

**Exit Criteria:** Satu campaign dapat dikelola secara utuh tanpa melewati proses persetujuan.

### Stage 4: Intelligence & Optimization

Bangun:
- Performance Analyst.
- Weekly learning workflow.
- Editorial learning repository.
- Campaign comparison.
- Process improvement proposals.

**Exit Criteria:** Sistem mampu menghasilkan rekomendasi berbasis hasil nyata, tetapi tidak mengubah strategi atau konstitusi secara otomatis.

---

# PART XIV
# MINIMUM VIABLE AI WORKFORCE

## 24. Implementasi Awal yang Direkomendasikan

Walaupun blueprint mendefinisikan delapan peran, implementasi pertama sebaiknya menggunakan satu Coordinator dan tiga worker inti.

| Komponen | Implementasi Pertama |
|---|---|
| AH-00 Coordinator | Aktif |
| AH-01 Philosophy Guardian | Aktif |
| AH-02 Researcher | Aktif |
| AH-05 Scriptwriter | Aktif |
| Agent lainnya | Bertahap |
| n8n | Orchestration aktif |
| Knowledge Base | Aktif |
| Human Review | Wajib |
| Publishing | Manual terlebih dahulu |

Untuk mengurangi kompleksitas, Creative Ideation pada tahap awal dapat menjadi kemampuan tambahan Scriptwriter. Campaign Strategy masih diarahkan langsung oleh manusia.

### Pilot: 10 Konten Pertama

Saya mengusulkan pilot sebanyak 10 konten:

- 2 Brand Introduction.
- 2 Goodness We Do.
- 2 Goodness We Receive.
- 1 Goodness We Witness.
- 1 Goodness We Realize.
- 1 Life As It Is.
- 1 Reflection & Awareness.

Kesepuluh konten disiapkan tanpa publikasi otomatis.

Evaluasi pilot meliputi:
- Apakah pesannya terasa seperti amanharini?
- Apakah ada bahasa yang menggurui?
- Apakah setiap konten benar-benar memiliki nilai?
- Seberapa besar intervensi manusia diperlukan?
- Apakah workflow dapat diulang secara konsisten?

Setelah memenuhi kriteria kualitas, sistem dapat diperluas.

---

# PART XV
# GOVERNANCE & DECISION RIGHTS

## 25. Pembagian Otoritas

| Keputusan | AI | Human |
|---|---|---|
| Mengusulkan ide | Ya | Review |
| Meneliti topik | Ya | Verifikasi bila perlu |
| Membuat draft | Ya | Review |
| Mengevaluasi konstitusi | Membantu | Keputusan akhir |
| Menyetujui publikasi | Tidak | Ya |
| Mengubah positioning | Mengusulkan | Memutuskan |
| Mengubah konstitusi | Tidak | Memutuskan |
| Menggunakan cerita pribadi | Tidak secara mandiri | Memerlukan persetujuan sah |
| Memilih agenda campaign | Mengusulkan | Menyetujui |
| Mengubah tujuan bisnis | Tidak | Memutuskan |

---

# FINAL ARCHITECTURAL PRINCIPLES

## 26. The AMANHARINI AI Workforce Promise

Sistem AI Workforce akan dibangun berdasarkan tujuh komitmen.

**01. Constitution Before Automation**

Tidak ada otomatisasi yang boleh mengalahkan filosofi dasar produk.

**02. Meaning Before Volume**

Produksi konten tidak dioptimalkan hanya berdasarkan jumlah.

**03. Understanding Before Creation**

Agent harus memahami konteks dan tujuan sebelum menghasilkan pekerjaan.

**04. Quality Before Publication**

Setiap materi harus melalui pemeriksaan yang sesuai.

**05. Privacy Before Personalization**

Keinginan menghasilkan komunikasi relevan tidak membenarkan eksploitasi data pribadi.

**06. Humans Before Agents**

Manusia tetap memegang keputusan dan tanggung jawab akhir.

**07. Learning Without Losing Identity**

Sistem boleh meningkatkan kualitas berdasarkan pengalaman, tetapi tidak boleh mengubah prinsip fundamental secara diam-diam.

---

# BLUEPRINT v1.0: FINAL RECOMMENDATION

Untuk amanharini, saya merekomendasikan tiga lapisan implementasi yang dikembangkan secara berurutan.

**Foundation:** Constitution, knowledge base, governance, dan agent contracts.

**Execution:** Hermes workers, n8n workflows, editorial pipeline, dan approval.

**Intelligence:** Campaign analysis, learning memory, dan continuous improvement.

Dengan desain ini, kita mendapatkan sistem yang dapat berkembang menjadi AI Workforce lengkap tanpa langsung membangun infrastruktur yang terlalu besar.

### Keputusan Arsitektur Utama

**Hermes menyediakan kemampuan berpikir dan bekerja.**

**n8n memastikan proses berlangsung terstruktur dan dapat diawasi.**

**Konstitusi menjaga identitas amanharini.**

**Manusia mempertahankan kendali atas keputusan penting.**

---

**Document Control**

| Field | Value |
|---|---|
| Document | AMANHARINI AI Workforce Blueprint |
| Version | 1.0 |
| Status | Proposed |
| Product Constitution | v1.0 |
| Architecture | Hermes + n8n |
| Primary Focus | Brand, Content, Campaign |
| Initial Deployment | Minimum Viable AI Workforce |
| Governance | Constitution-First |
| Final Authority | Human |

**Rekomendasi tahap implementasi berikutnya:** [AI Workforce Technical Specification v1.0](ca://s?q=Susun%20AMANHARINI%20AI%20Workforce%20Technical%20Specification%20v1.0%20berdasarkan%20blueprint%20ini%2C%20termasuk%20arsitektur%20Hermes%2C%20workflow%20n8n%2C%20database%2C%20agent%20prompt%2C%20dan%20integrasinya).

Dokumen teknis tersebut akan menerjemahkan blueprint ini menjadi konfigurasi agent, model data, kontrak API, workflow n8n, mekanisme review, dan urutan deployment yang dapat diimplementasikan.

**amanharini**  
*Rooted in love. Built on trust. Growing through reflection.*  
*A little good, every day.*