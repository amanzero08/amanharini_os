import { useEffect, useState, type FormEvent } from 'react';
import {
  type AuditLog,
  type Campaign,
  type ContentItem,
  type IntegrationStatus,
  type Job,
  type LearningRecord,
  type LearningStage,
  type PublicUser,
  type RoleCode,
  type RoleDefinition,
} from '../shared/contracts.ts';
import { apiRequest, formatDateTimeId, getToneTextClass } from '../lib/api.ts';

export function CampaignStudio({ user }: { user: PublicUser }) {
  const [campaigns, setCampaigns] = useState<Array<Campaign & { contentCount: number }>>([]);
  const [contents, setContents] = useState<ContentItem[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [audience, setAudience] = useState('');
  const [coreMessage, setCoreMessage] = useState('');
  const [objective, setObjective] = useState('');
  const [cta, setCta] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [workingKey, setWorkingKey] = useState<string | null>(null);
  const [linkSelection, setLinkSelection] = useState<Record<string, string>>({});

  const canManage = user.permissions.includes('campaign:manage');
  const canDirect = user.permissions.includes('workforce:direct');

  async function load() {
    const [cmpRes, cntRes] = await Promise.all([
      apiRequest<{ campaigns: Array<Campaign & { contentCount: number }> }>('/campaigns'),
      apiRequest<{ contents: ContentItem[] }>('/contents'),
    ]);
    setCampaigns(cmpRes.campaigns);
    setContents(cntRes.contents);
  }

  useEffect(() => {
    void load();
  }, []);

  async function runCampaignAgent(
    campaignId: string,
    jobType: 'CAMPAIGN_STRATEGY' | 'CAMPAIGN_COPY',
    agentCode: 'AH-03' | 'AH-04'
  ) {
    setWorkingKey(`${campaignId}:${jobType}`);
    setNotice(null);
    setError(null);
    try {
      const res = await apiRequest<{ job: Job }>('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          jobType,
          assignedAgentCode: agentCode,
          input: { campaignId },
        }),
      });
      let latest = res.job;
      if (latest.status === 'QUEUED' || latest.status === 'RUNNING') {
        setNotice(`Menjalankan ${latest.jobCode} (${agentCode} · ${latest.executionMode})...`);
        for (let i = 0; i < 25; i += 1) {
          await new Promise((r) => setTimeout(r, 2000));
          const poll = await apiRequest<{ job: Job }>(`/jobs/${latest.id}`);
          latest = poll.job;
          if (latest.status !== 'QUEUED' && latest.status !== 'RUNNING') break;
        }
      }
      if (latest.status === 'FAILED') {
        setError(`Job ${latest.jobCode} (${agentCode}) gagal diproses.`);
      } else {
        setNotice(`Job ${latest.jobCode} (${agentCode} · ${latest.executionMode}) selesai diproses.`);
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menjalankan agent campaign.');
    } finally {
      setWorkingKey(null);
    }
  }

  async function handleLinkContent(campaignId: string) {
    const contentId = linkSelection[campaignId];
    if (!contentId) return;
    setError(null);
    try {
      await apiRequest(`/campaigns/${campaignId}/link-content`, {
        method: 'POST',
        body: JSON.stringify({ contentId }),
      });
      setNotice('Konten berhasil ditautkan ke campaign.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menautkan konten.');
    }
  }

  async function createStarterCampaign() {
    setNotice(null);
    await apiRequest('/campaigns', {
      method: 'POST',
      body: JSON.stringify({
        name: 'The Little Things We Notice',
        purpose: 'Memperkenalkan filosofi amanharini melalui pengalaman sehari-hari.',
        audience: 'Individu yang mencari ruang tenang untuk memperhatikan momen bermakna tanpa tekanan.',
        coreMessage: 'Not every meaningful moment asks to be noticed. Some are quiet. Some are ordinary. Some only make sense later. A little good, every day.',
        communicationObjective: 'Membangun pemahaman bahwa kebaikan lebih luas dari tindakan besar.',
        cta: 'Jika ada sesuatu hari ini yang ingin kamu ingat, mungkin itu layak disimpan.',
      }),
    });
    setNotice('Proposal campaign pertama "The Little Things We Notice" ditambahkan sebagai DRAFT.');
    await load();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/campaigns', {
      method: 'POST',
      body: JSON.stringify({ name, purpose, audience, coreMessage, communicationObjective: objective, cta }),
    });
    setShowCreate(false);
    setName('');
    setPurpose('');
    setAudience('');
    setCoreMessage('');
    setObjective('');
    setCta('');
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A635C]">Pertumbuhan · Modul Lanjutan (Stage 3)</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">Campaign Studio</h1>
          <p className="text-sm text-[#5A635C] mt-1 max-w-2xl">
            Fondasi pengelolaan campaign yang terhubung ke Creative Workspace melalui campaign_id. Tidak mensyaratkan audiens membagikan cerita pribadi ke publik.
          </p>
        </div>
        {canManage && (
          <div className="flex items-center gap-2 shrink-0">
            {campaigns.length === 0 && (
              <button
                onClick={() => void createStarterCampaign()}
                className="px-3.5 py-2 rounded-lg border border-[#A8BDA8] text-xs font-medium text-[#244536] hover:bg-[#F2F0E8] cursor-pointer whitespace-nowrap"
              >
                Muat Draft Campaign Pertama
              </button>
            )}
            <button
              onClick={() => setShowCreate(true)}
              className="px-4 py-2 rounded-lg bg-[#244536] text-[#FAF9F5] text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              Campaign Baru
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-lg bg-[#FAF9F5] border border-[#A8BDA8] text-xs text-[#244536]">{notice}</div>
      )}
      {error && (
        <div className="px-4 py-3 rounded-lg bg-[#F8EAE8] border border-[#E6C5C1] text-xs text-[#993A32]">{error}</div>
      )}

      {campaigns.length === 0 ? (
        <div className="border border-dashed border-[#D4DACF] rounded-xl p-12 text-center space-y-2">
          <h2 className="font-serif text-2xl text-[#2D332E]">Belum ada campaign aktif</h2>
          <p className="text-xs text-[#5A635C] max-w-md mx-auto">
            Sesuai Blueprint v1.0, strategi campaign dipimpin manusia pada tahap MVP. Anda dapat memuat proposal "The Little Things We Notice" sebagai titik awal.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {campaigns.map((c) => (
            <div key={c.id} className="border border-[#E3E8DF] rounded-xl p-6 bg-[#FAF9F5] space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[#5A635C]">{c.campaignCode} · {c.contentCount} konten tertaut</span>
                <span className={getToneTextClass(c.status)}>{c.status}</span>
              </div>
              <h2 className="font-serif text-2xl font-medium text-[#2D332E]">{c.name}</h2>
              <p className="text-sm text-[#5A635C]">{c.purpose}</p>
              <p className="font-serif italic text-lg text-[#244536]">"{c.coreMessage}"</p>
              <div className="text-xs text-[#5A635C] pt-2 border-t border-[#E3E8DF]">
                Ajakan: <span className="text-[#2D332E]">{c.cta}</span>
              </div>

              {(canDirect || canManage) && (
                <div className="pt-3 border-t border-[#E3E8DF] flex flex-wrap items-center gap-2">
                  {canDirect && (
                    <>
                      <button
                        type="button"
                        disabled={workingKey !== null}
                        onClick={() => void runCampaignAgent(c.id, 'CAMPAIGN_STRATEGY', 'AH-03')}
                        className="px-3 py-1.5 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-60"
                      >
                        {workingKey === `${c.id}:CAMPAIGN_STRATEGY` ? 'Menyusun...' : 'Susun Strategi (AH-03 · WF-05)'}
                      </button>
                      <button
                        type="button"
                        disabled={workingKey !== null}
                        onClick={() => void runCampaignAgent(c.id, 'CAMPAIGN_COPY', 'AH-04')}
                        className="px-3 py-1.5 rounded-lg border border-[#244536] text-[#244536] hover:bg-[#EAE7DD] text-xs font-medium cursor-pointer disabled:opacity-60"
                      >
                        {workingKey === `${c.id}:CAMPAIGN_COPY` ? 'Menyusun...' : 'Buat Variasi Copy (AH-04 · WF-05)'}
                      </button>
                    </>
                  )}
                  {canManage && contents.length > 0 && (
                    <div className="flex items-center gap-1.5 ml-auto">
                      <select
                        value={linkSelection[c.id] ?? ''}
                        onChange={(e) => setLinkSelection((prev) => ({ ...prev, [c.id]: e.target.value }))}
                        className="rounded-lg border border-[#D4DACF] bg-white px-2.5 py-1.5 text-xs text-[#2D332E] max-w-[220px]"
                      >
                        <option value="">Pilih konten untuk ditautkan...</option>
                        {contents
                          .filter((it) => it.campaignId !== c.id)
                          .map((it) => (
                            <option key={it.id} value={it.id}>
                              {it.contentCode} · {it.title}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        disabled={!linkSelection[c.id]}
                        onClick={() => void handleLinkContent(c.id)}
                        className="px-3 py-1.5 rounded-lg border border-[#D4DACF] hover:bg-[#EAE7DD] text-xs text-[#2D332E] cursor-pointer disabled:opacity-50"
                      >
                        Tautkan
                      </button>
                    </div>
                  )}
                </div>
              )}

              {c.strategyBrief && (
                <div className="pt-3 border-t border-[#E3E8DF] space-y-2 text-xs">
                  <div className="font-medium text-[#2D332E]">Strategi Campaign (AH-03)</div>
                  <p className="text-[#5A635C]">{c.strategyBrief.positioning}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <div className="font-medium text-[#2D332E]">Segmen Audiens</div>
                      <ul className="list-disc pl-4 text-[#5A635C] mt-0.5 space-y-0.5">
                        {c.strategyBrief.audience_segments.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-medium text-[#2D332E]">Pesan Kunci</div>
                      <ul className="list-disc pl-4 text-[#5A635C] mt-0.5 space-y-0.5">
                        {c.strategyBrief.key_messages.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {c.copyPackage && (
                <div className="pt-3 border-t border-[#E3E8DF] space-y-2 text-xs">
                  <div className="font-medium text-[#2D332E]">Variasi Copy & Sudut Cerita (AH-04)</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {c.copyPackage.copy_variants.map((v, i) => (
                      <div key={i} className="border border-[#E3E8DF] rounded-lg p-3 bg-white space-y-1">
                        <div className="font-mono text-[10px] text-[#244536]">{v.channel}</div>
                        <div className="font-medium text-[#2D332E]">{v.hook}</div>
                        <p className="text-[#5A635C]">{v.body}</p>
                        {v.cta && <div className="text-[11px] italic text-[#244536]">{v.cta}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D332E]/40 p-4">
          <form onSubmit={handleSubmit} className="bg-[#FAF9F5] border border-[#E3E8DF] rounded-xl max-w-lg w-full p-6 space-y-3">
            <h3 className="font-serif text-2xl font-semibold text-[#2D332E]">Campaign Baru</h3>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama campaign" className="w-full rounded-lg border border-[#D4DACF] px-3 py-2 text-xs" />
            <input required value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Tujuan campaign" className="w-full rounded-lg border border-[#D4DACF] px-3 py-2 text-xs" />
            <input required value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Audiens" className="w-full rounded-lg border border-[#D4DACF] px-3 py-2 text-xs" />
            <textarea required rows={2} value={coreMessage} onChange={(e) => setCoreMessage(e.target.value)} placeholder="Pesan inti" className="w-full rounded-lg border border-[#D4DACF] px-3 py-2 text-xs" />
            <input required value={objective} onChange={(e) => setObjective(e.target.value)} placeholder="Tujuan komunikasi" className="w-full rounded-lg border border-[#D4DACF] px-3 py-2 text-xs" />
            <input required value={cta} onChange={(e) => setCta(e.target.value)} placeholder="Ajakan sukarela (CTA)" className="w-full rounded-lg border border-[#D4DACF] px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-lg border border-[#D4DACF] text-xs cursor-pointer">Batal</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#244536] text-[#FAF9F5] text-xs font-medium cursor-pointer">Simpan Draft</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function IntelligenceCenter({ user }: { user: PublicUser }) {
  const [data, setData] = useState<{
    operational: { totalJobs: number; completedJobs: number; failedJobs: number; completionRate: number | null; avgWorkflowDurationMs: number | null };
    editorial: {
      totalContents: number;
      totalVersions: number;
      reviewDistribution: Record<string, number>;
      approvalDistribution: Record<string, number>;
    };
    learningRecords: LearningRecord[];
  } | null>(null);
  const [stage, setStage] = useState<LearningStage>('OBSERVATION');
  const [category, setCategory] = useState<'OPERATIONAL' | 'EDITORIAL' | 'CAMPAIGN'>('EDITORIAL');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [generatingWeekly, setGeneratingWeekly] = useState(false);
  const [weeklyNotice, setWeeklyNotice] = useState<string | null>(null);
  const [weeklyError, setWeeklyError] = useState<string | null>(null);

  const canRecord = user.permissions.includes('content:review');
  const canDirect = user.permissions.includes('workforce:direct');

  async function load() {
    const res = await apiRequest<NonNullable<typeof data>>('/intelligence');
    setData(res);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/intelligence/learnings', {
      method: 'POST',
      body: JSON.stringify({ stage, category, title, body }),
    });
    setTitle('');
    setBody('');
    await load();
  }

  async function handleGenerateWeekly() {
    setGeneratingWeekly(true);
    setWeeklyNotice(null);
    setWeeklyError(null);
    try {
      const res = await apiRequest<{ job: Job }>('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          jobType: 'WEEKLY_LEARNING',
          assignedAgentCode: 'AH-07',
          input: {},
        }),
      });
      let latestJob = res.job;
      if (latestJob.status === 'QUEUED' || latestJob.status === 'RUNNING') {
        setWeeklyNotice(`Menyusun ringkasan mingguan ${latestJob.jobCode} (AH-07 · ${latestJob.executionMode})...`);
        for (let i = 0; i < 25; i += 1) {
          await new Promise((r) => setTimeout(r, 2000));
          const poll = await apiRequest<{ job: Job }>(`/jobs/${latestJob.id}`);
          latestJob = poll.job;
          if (latestJob.status !== 'QUEUED' && latestJob.status !== 'RUNNING') break;
        }
      }
      if (latestJob.status === 'FAILED') {
        setWeeklyError(`Ringkasan mingguan ${latestJob.jobCode} gagal diproses.`);
      } else {
        setWeeklyNotice(`Ringkasan mingguan ${latestJob.jobCode} (AH-07 · ${latestJob.executionMode}) berhasil dibuat.`);
      }
      await load();
    } catch (err) {
      setWeeklyError(err instanceof Error ? err.message : 'Gagal menjalankan ringkasan mingguan AH-07.');
    } finally {
      setGeneratingWeekly(false);
    }
  }

  async function handleDecideLearning(id: string, status: 'APPROVED' | 'ARCHIVED') {
    setWeeklyError(null);
    try {
      await apiRequest(`/intelligence/learnings/${id}/decision`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setWeeklyNotice(`Catatan pembelajaran diperbarui menjadi ${status}.`);
      await load();
    } catch (err) {
      setWeeklyError(err instanceof Error ? err.message : 'Gagal memperbarui status pembelajaran.');
    }
  }

  if (!data) return <div className="h-56 bg-[#EAE7DD] rounded-xl animate-pulse" />;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A635C]">Pertumbuhan · Learning Memory & Evaluasi Terukur</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">Intelligence & Learning Center</h1>
          <p className="text-sm text-[#5A635C] mt-1 max-w-2xl">
            Seluruh metrik dihitung langsung dari data operasional saat ini. Rekomendasi pembelajaran tidak pernah otomatis mengubah aturan brand atau konstitusi.
          </p>
        </div>
        {canDirect && (
          <button
            type="button"
            disabled={generatingWeekly}
            onClick={() => void handleGenerateWeekly()}
            className="px-4 py-2.5 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-60 shrink-0"
          >
            {generatingWeekly ? 'Menyusun Ringkasan...' : 'Generate Ringkasan Mingguan (AH-07 · WF-06)'}
          </button>
        )}
      </div>

      {weeklyNotice && (
        <div className="px-4 py-3 rounded-lg bg-[#EBF2ED] border border-[#C7D7CC] text-xs text-[#244536]">
          {weeklyNotice}
        </div>
      )}
      {weeklyError && (
        <div className="px-4 py-3 rounded-lg bg-[#F8EAE8] border border-[#E6C5C1] text-xs text-[#993A32]">
          {weeklyError}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E3E8DF] rounded-xl bg-[#FAF9F5] divide-y lg:divide-y-0 lg:divide-x divide-[#E3E8DF]">
        {[
          { label: 'Tingkat Penyelesaian Job', value: data.operational.completionRate !== null ? `${data.operational.completionRate}%` : '—' },
          { label: 'Rata-rata Durasi Workflow', value: data.operational.avgWorkflowDurationMs !== null ? `${data.operational.avgWorkflowDurationMs} ms` : '—' },
          { label: 'Total Versi Naskah', value: String(data.editorial.totalVersions) },
          { label: 'Konten Terdaftar', value: String(data.editorial.totalContents) },
        ].map((m) => (
          <div key={m.label} className="p-5 space-y-1.5">
            <div className="text-xs text-[#5A635C]">{m.label}</div>
            <div className="font-mono text-2xl tabular-nums text-[#2D332E]">{m.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-3">
          <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Catatan Pembelajaran</h2>
          {data.learningRecords.length === 0 ? (
            <div className="border border-dashed border-[#D4DACF] rounded-xl p-8 text-center text-xs text-[#5A635C]">
              Belum ada observasi atau rekomendasi pembelajaran yang dicatat.
            </div>
          ) : (
            <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5]">
              {data.learningRecords.map((rec) => (
                <div key={rec.id} className="p-5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[#5A635C] font-mono">
                    <span>{rec.recordCode} · {rec.stage} · {rec.category}</span>
                    <span>{rec.status}</span>
                  </div>
                  <div className="text-sm font-medium text-[#2D332E]">{rec.title}</div>
                  <p className="text-[#5A635C] leading-relaxed whitespace-pre-wrap">{rec.body}</p>
                  {rec.decidedByLabel && (
                    <div className="text-[11px] text-[#5A635C]">
                      Diputuskan oleh {rec.decidedByLabel} · {formatDateTimeId(rec.decidedAt)}
                    </div>
                  )}
                  {canRecord && rec.status === 'PENDING_REVIEW' && (
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => void handleDecideLearning(rec.id, 'APPROVED')}
                        className="px-3 py-1 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-[11px] font-medium cursor-pointer"
                      >
                        Setujui (Approved Improvement)
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDecideLearning(rec.id, 'ARCHIVED')}
                        className="px-3 py-1 rounded-lg border border-[#D4DACF] hover:bg-[#EAE7DD] text-[#5A635C] text-[11px] cursor-pointer"
                      >
                        Arsipkan
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {canRecord && (
          <form onSubmit={handleAdd} className="lg:col-span-5 border border-[#E3E8DF] rounded-xl p-5 bg-[#FAF9F5] space-y-3">
            <h3 className="font-serif text-xl font-semibold text-[#2D332E]">Catat Pembelajaran</h3>
            <div className="grid grid-cols-2 gap-2">
              <select value={stage} onChange={(e) => setStage(e.target.value as LearningStage)} className="rounded-lg border border-[#D4DACF] px-2.5 py-2 text-xs">
                <option value="OBSERVATION">Observation</option>
                <option value="INSIGHT">Insight</option>
                <option value="RECOMMENDATION">Recommendation</option>
              </select>
              <select value={category} onChange={(e) => setCategory(e.target.value as 'OPERATIONAL' | 'EDITORIAL' | 'CAMPAIGN')} className="rounded-lg border border-[#D4DACF] px-2.5 py-2 text-xs">
                <option value="EDITORIAL">Editorial</option>
                <option value="OPERATIONAL">Operational</option>
                <option value="CAMPAIGN">Campaign</option>
              </select>
            </div>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul observasi" className="w-full rounded-lg border border-[#D4DACF] px-3 py-2 text-xs" />
            <textarea required rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Jelaskan temuan dan konteksnya..." className="w-full rounded-lg border border-[#D4DACF] px-3 py-2 text-xs" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#244536] text-[#FAF9F5] text-xs font-medium cursor-pointer">
              Simpan Catatan
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

interface IntegrationsPayload {
  integrations: IntegrationStatus;
  outboxSummary: { total: number; pending: number; failed: number; dispatched: number };
  recentCallbacks: Array<{
    callbackId: string;
    jobCode: string;
    executionId: string | null;
    correlationId: string;
    status: 'COMPLETED' | 'FAILED';
    receivedAt: string;
  }>;
  publicationAutomation: { enabled: boolean; reason: string };
}

function getHealthLabel(state: 'CONNECTED' | 'DISCONNECTED' | 'DEVELOPMENT_MODE'): { label: string; className: string } {
  if (state === 'CONNECTED') {
    return { label: 'TERHUBUNG (CONNECTED)', className: 'text-[#244536] font-medium' };
  }
  if (state === 'DISCONNECTED') {
    return { label: 'TERPUTUS (DISCONNECTED)', className: 'text-[#993A32] font-medium' };
  }
  return { label: 'MODE PENGEMBANGAN (SIMULATED_DEV)', className: 'text-[#8A6118] font-medium' };
}

export function IntegrationsView({ user }: { user: PublicUser }) {
  const [payload, setPayload] = useState<IntegrationsPayload | null>(null);
  const [pingResult, setPingResult] = useState<
    Record<string, { ok: boolean; mode: string; healthState: string; latencyMs: number | null; message: string }> | null
  >(null);
  const [pinging, setPinging] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [usageData, setUsageData] = useState<{
    summary: {
      todayTokens: number;
      todayEstimatedCostUsd: number;
      monthTokens: number;
      monthEstimatedCostUsd: number;
      quotaStatus: 'OK' | 'WARNING' | 'EXCEEDED';
      quotaMessage: string | null;
      byAgent: Array<{ agentCode: string; jobCount: number; totalTokens: number; estimatedCostUsd: number }>;
    };
    quota: { dailyTokenLimit: number | null; monthlyBudgetUsd: number | null; warnThresholdPct: number };
  } | null>(null);
  const [dailyLimitInput, setDailyLimitInput] = useState('');
  const [monthlyBudgetInput, setMonthlyBudgetInput] = useState('');
  const [savingQuota, setSavingQuota] = useState(false);

  const canManage = user.permissions.includes('integration:manage');

  async function load() {
    const [r, u] = await Promise.all([
      apiRequest<IntegrationsPayload>('/integrations'),
      apiRequest<typeof usageData>('/usage/summary'),
    ]);
    setPayload(r);
    setUsageData(u);
    if (u) {
      setDailyLimitInput(u.quota.dailyTokenLimit !== null ? String(u.quota.dailyTokenLimit) : '');
      setMonthlyBudgetInput(u.quota.monthlyBudgetUsd !== null ? String(u.quota.monthlyBudgetUsd) : '');
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handlePing() {
    setPinging(true);
    setNotice(null);
    try {
      const res = await apiRequest<{
        results: Record<
          string,
          { ok: boolean; mode: string; healthState: string; latencyMs: number | null; message: string }
        >;
        integrations: IntegrationStatus;
      }>('/integrations/ping', { method: 'POST' });
      setPingResult(res.results);
      setPayload((prev) => (prev ? { ...prev, integrations: res.integrations } : prev));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menguji koneksi adapter.');
    } finally {
      setPinging(false);
    }
  }

  async function handleDispatchPending() {
    setReconciling(true);
    setNotice(null);
    try {
      const res = await apiRequest<{ attempted: number; dispatched: number; failed: number }>(
        '/integrations/dispatch-pending',
        { method: 'POST' }
      );
      setNotice(
        `Rekonsiliasi outbox selesai: ${res.attempted} dicoba, ${res.dispatched} berhasil dikirim, ${res.failed} gagal.`
      );
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menjalankan rekonsiliasi outbox.');
    } finally {
      setReconciling(false);
    }
  }

  async function handleSaveQuota(e: FormEvent) {
    e.preventDefault();
    setSavingQuota(true);
    setNotice(null);
    try {
      const dailyNum = dailyLimitInput.trim() ? Number(dailyLimitInput.trim()) : null;
      const monthlyNum = monthlyBudgetInput.trim() ? Number(monthlyBudgetInput.trim()) : null;
      const res = await apiRequest<{
        quota: { dailyTokenLimit: number | null; monthlyBudgetUsd: number | null; warnThresholdPct: number };
        summary: NonNullable<typeof usageData>['summary'];
      }>('/usage/quota', {
        method: 'PUT',
        body: JSON.stringify({
          dailyTokenLimit: dailyNum,
          monthlyBudgetUsd: monthlyNum,
          warnThresholdPct: usageData?.quota.warnThresholdPct ?? 80,
        }),
      });
      setUsageData({ quota: res.quota, summary: res.summary });
      setNotice('Batas kuota token & anggaran Hermes berhasil diperbarui.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan batas kuota.');
    } finally {
      setSavingQuota(false);
    }
  }

  if (!payload) return <div className="h-56 bg-[#EAE7DD] rounded-xl animate-pulse" />;

  const { integrations: status, outboxSummary, recentCallbacks, publicationAutomation } = payload;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A635C]">Administrasi · Adapter, Webhook Auth & Kesehatan Integrasi</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">Integrations</h1>
          <p className="text-sm text-[#5A635C] mt-1 max-w-2xl">
            Membedakan secara tegas status <strong>CONNECTED</strong>, <strong>DISCONNECTED</strong>, dan{' '}
            <strong>DEVELOPMENT_MODE</strong>. Kredensial server tidak pernah dikirim ke browser.
          </p>
        </div>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {outboxSummary.pending > 0 && (
              <button
                onClick={() => void handleDispatchPending()}
                disabled={reconciling}
                className="px-3.5 py-2 rounded-lg border border-[#244536] text-[#244536] text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {reconciling ? 'Mengirim...' : `Kirim Ulang Outbox (${outboxSummary.pending})`}
              </button>
            )}
            <button
              onClick={() => void handlePing()}
              disabled={pinging}
              className="px-4 py-2 rounded-lg bg-[#244536] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {pinging ? 'Memeriksa Kesehatan...' : 'Uji Koneksi Adapter'}
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-lg bg-[#FAF9F5] border border-[#A8BDA8] text-xs text-[#244536]">{notice}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(Object.entries(status) as Array<[string, IntegrationStatus[keyof IntegrationStatus]]>).map(([key, item]) => {
          const badge = getHealthLabel(item.healthState);
          return (
            <div key={key} className="border border-[#E3E8DF] rounded-xl p-6 bg-[#FAF9F5] space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#2D332E]">{item.name}</h2>
                  {item.endpointSummary && (
                    <div className="font-mono text-[11px] text-[#5A635C] mt-0.5">{item.endpointSummary}</div>
                  )}
                </div>
                <span className={`${badge.className} text-right shrink-0`}>{badge.label}</span>
              </div>
              <p className="text-[#5A635C] leading-relaxed">{item.detail}</p>
              {item.missingEnvVars.length > 0 && (
                <div className="pt-2 border-t border-[#E3E8DF] space-y-1">
                  <div className="text-[11px] text-[#8A6118] font-medium">Konfigurasi Belum Diatur</div>
                  <div className="font-mono text-[#2D332E]">{item.missingEnvVars.join(', ')}</div>
                </div>
              )}
              {item.missingEnvVars.length === 0 && (
                <div className="pt-2 border-t border-[#E3E8DF] space-y-1">
                  <div className="text-[11px] text-[#5A635C]">Variabel Lingkungan Wajib</div>
                  <div className="font-mono text-[#2D332E]">{item.requiredEnvVars.join(', ')}</div>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[#5A635C] pt-1">
                <span>Mode: {item.mode}</span>
                {item.lastLatencyMs !== null && <span className="tabular-nums">Latency: {item.lastLatencyMs} ms</span>}
                {item.lastCheckedAt && <span>Cek: {formatDateTimeId(item.lastCheckedAt)}</span>}
              </div>
              {item.lastError && <div className="text-[11px] text-[#993A32]">{item.lastError}</div>}
              {pingResult?.[key] && (
                <div
                  className={`text-[11px] pt-1 ${
                    pingResult[key].healthState === 'DISCONNECTED' ? 'text-[#993A32]' : 'text-[#244536]'
                  }`}
                >
                  Hasil uji: {pingResult[key].message}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="border border-[#E3E8DF] rounded-xl p-5 bg-[#FAF9F5] space-y-2">
          <h3 className="font-serif text-lg font-semibold text-[#2D332E]">Transactional Outbox & Callback Safety</h3>
          <div className="grid grid-cols-4 gap-3 pt-1 font-mono tabular-nums">
            <div>
              <div className="text-[#5A635C] font-sans text-[11px]">Total</div>
              <div className="text-lg text-[#2D332E]">{outboxSummary.total}</div>
            </div>
            <div>
              <div className="text-[#5A635C] font-sans text-[11px]">Terkirim</div>
              <div className="text-lg text-[#244536]">{outboxSummary.dispatched}</div>
            </div>
            <div>
              <div className="text-[#5A635C] font-sans text-[11px]">Tertunda</div>
              <div className="text-lg text-[#8A6118]">{outboxSummary.pending}</div>
            </div>
            <div>
              <div className="text-[#5A635C] font-sans text-[11px]">Gagal</div>
              <div className="text-lg text-[#993A32]">{outboxSummary.failed}</div>
            </div>
          </div>
          {recentCallbacks.length > 0 && (
            <div className="pt-3 border-t border-[#E3E8DF] space-y-1.5">
              <div className="text-[11px] text-[#5A635C]">Callback Terakhir (Deduplikasi Aktif)</div>
              {recentCallbacks.slice(0, 4).map((cb) => (
                <div key={cb.callbackId} className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[#2D332E] truncate mr-2">
                    {cb.jobCode} · {cb.callbackId.slice(0, 18)}
                  </span>
                  <span className={getToneTextClass(cb.status)}>{cb.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-[#E3E8DF] rounded-xl p-5 bg-[#F2F0E8]/60 space-y-2.5">
          <h3 className="font-serif text-lg font-semibold text-[#2D332E]">Batasan Publikasi & Isolasi Data</h3>
          <p className="text-[#5A635C] leading-relaxed">
            <strong>Publikasi Otomatis:</strong>{' '}
            <span className="text-[#244536] font-medium">
              {publicationAutomation.enabled ? 'AKTIF' : 'DINONAKTIFKAN'}
            </span>{' '}
            — {publicationAutomation.reason}
          </p>
          <p className="text-[#5A635C] leading-relaxed pt-2 border-t border-[#E3E8DF]">
            Workforce OS hanya beroperasi pada Environment B (Marketing Operations) dan Environment C (AI Workspace). Tidak ada kredensial, tabel, atau endpoint yang menghubungkan sistem ini ke Environment A (Product Personal Journal Data).
          </p>
        </div>
      </div>

      {usageData && (
        <div className="border border-[#E3E8DF] rounded-xl p-6 bg-[#FAF9F5] space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#2D332E]">Pemakaian Token & Kuota Hermes</h3>
              <p className="text-[#5A635C]">
                Estimasi biaya & guardrail pemakaian token harian/bulanan dari eksekusi Hermes Live.
              </p>
            </div>
            <span className={getToneTextClass(usageData.summary.quotaStatus === 'EXCEEDED' ? 'FAILED' : usageData.summary.quotaStatus === 'WARNING' ? 'PENDING' : 'ACTIVE')}>
              Status Kuota: {usageData.summary.quotaStatus}
            </span>
          </div>

          {usageData.summary.quotaMessage && (
            <div className="px-3.5 py-2.5 rounded-lg bg-[#F2F0E8] border border-[#D4DACF] text-[#8A6118]">
              {usageData.summary.quotaMessage}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono tabular-nums pt-1">
            <div>
              <div className="text-[#5A635C] font-sans text-[11px]">Token Hari Ini</div>
              <div className="text-lg text-[#2D332E]">{usageData.summary.todayTokens.toLocaleString('id-ID')}</div>
            </div>
            <div>
              <div className="text-[#5A635C] font-sans text-[11px]">Biaya Hari Ini</div>
              <div className="text-lg text-[#2D332E]">${usageData.summary.todayEstimatedCostUsd.toFixed(4)}</div>
            </div>
            <div>
              <div className="text-[#5A635C] font-sans text-[11px]">Token Bulan Ini</div>
              <div className="text-lg text-[#2D332E]">{usageData.summary.monthTokens.toLocaleString('id-ID')}</div>
            </div>
            <div>
              <div className="text-[#5A635C] font-sans text-[11px]">Estimasi Biaya Bulan Ini</div>
              <div className="text-lg text-[#244536]">${usageData.summary.monthEstimatedCostUsd.toFixed(4)}</div>
            </div>
          </div>

          {usageData.summary.byAgent.length > 0 && (
            <div className="pt-3 border-t border-[#E3E8DF] space-y-1.5">
              <div className="text-[11px] text-[#5A635C]">Rincian Pemakaian per Agent</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {usageData.summary.byAgent.map((ag) => (
                  <div key={ag.agentCode} className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F2F0E8]/70 font-mono text-[11px]">
                    <span className="text-[#2D332E] font-medium">{ag.agentCode} ({ag.jobCount} job)</span>
                    <span className="text-[#5A635C]">{ag.totalTokens.toLocaleString('id-ID')} tok · ${ag.estimatedCostUsd.toFixed(4)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {canManage && (
            <form onSubmit={(e) => void handleSaveQuota(e)} className="pt-3 border-t border-[#E3E8DF] grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-[11px] text-[#5A635C] mb-1">Batas Token Harian (kosong = tanpa batas)</label>
                <input
                  type="number"
                  min={1}
                  placeholder="cth. 200000"
                  value={dailyLimitInput}
                  onChange={(e) => setDailyLimitInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4DACF] bg-white text-xs text-[#2D332E]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5A635C] mb-1">Batas Anggaran Bulanan USD (kosong = tanpa batas)</label>
                <input
                  type="number"
                  min={0.01}
                  step={0.01}
                  placeholder="cth. 10.00"
                  value={monthlyBudgetInput}
                  onChange={(e) => setMonthlyBudgetInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4DACF] bg-white text-xs text-[#2D332E]"
                />
              </div>
              <button
                type="submit"
                disabled={savingQuota}
                className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-60"
              >
                {savingQuota ? 'Menyimpan...' : 'Simpan Batas Kuota'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export function UsersRolesView({ user }: { user: PublicUser }) {
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RoleCode>('EDITORIAL_MANAGER');

  const canManage = user.permissions.includes('user:manage');
  const isOwner = user.roles.includes('OWNER');

  async function load() {
    if (!canManage) return;
    try {
      const res = await apiRequest<{ users: PublicUser[]; roles: RoleDefinition[] }>('/users');
      setUsers(res.users);
      setRoles(res.roles);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tidak dapat memuat daftar pengguna.');
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/users', {
        method: 'POST',
        body: JSON.stringify({ email, displayName, password, roles: [role] }),
      });
      setEmail('');
      setDisplayName('');
      setPassword('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat akun pengguna.');
    }
  }

  async function handleToggleUserStatus(target: PublicUser) {
    setError(null);
    const nextStatus = target.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    try {
      await apiRequest(`/users/${target.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status pengguna.');
    }
  }

  if (!canManage) {
    return (
      <div className="border border-[#E3E8DF] rounded-xl p-8 bg-[#FAF9F5] text-sm text-[#5A635C]">
        Manajemen pengguna memerlukan izin <span className="font-mono">user:manage</span>.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs text-[#5A635C]">Administrasi · Role-Based Access Control</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">Users & Roles</h1>
      </div>

      {error && <div className="px-4 py-3 rounded-lg bg-[#F8EAE8] border border-[#E6C5C1] text-xs text-[#993A32]">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 overflow-x-auto border border-[#E3E8DF] rounded-xl bg-[#FAF9F5]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E3E8DF] text-[11px] font-medium text-[#5A635C]">
                <th className="py-3 px-4">Nama & Email</th>
                <th className="py-3 px-4">Peran</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8DF]">
              {users.map((u) => {
                const isSelf = u.id === user.id;
                const protectedOwner = u.roles.includes('OWNER') && !isOwner;
                const disableToggle = isSelf || protectedOwner;
                return (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#2D332E]">{u.displayName}</div>
                      <div className="text-[11px] text-[#5A635C]">{u.email}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#244536]">{u.roles.join(', ')}</td>
                    <td className={`py-3 px-4 ${getToneTextClass(u.status)}`}>{u.status}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={disableToggle}
                        onClick={() => void handleToggleUserStatus(u)}
                        title={
                          isSelf
                            ? 'Tidak dapat menonaktifkan akun sendiri'
                            : protectedOwner
                              ? 'Hanya Owner yang dapat mengubah status akun Owner'
                              : undefined
                        }
                        className="px-2.5 py-1 rounded border border-[#D4DACF] text-[11px] text-[#2D332E] hover:bg-[#F2F0E8] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {u.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleCreateUser} autoComplete="off" className="lg:col-span-5 border border-[#E3E8DF] rounded-xl p-5 bg-[#FAF9F5] space-y-3">
          <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Tambah Pengguna Internal</h2>
          <div className="space-y-1">
            <label htmlFor="new-user-name" className="block text-[11px] font-medium text-[#5A635C]">Nama Lengkap</label>
            <input id="new-user-name" name="new-user-name" required autoComplete="off" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Nama lengkap" className="w-full rounded-lg border border-[#D4DACF] px-3 py-2 text-xs" />
          </div>
          <div className="space-y-1">
            <label htmlFor="new-user-email" className="block text-[11px] font-medium text-[#5A635C]">Email Internal</label>
            <input id="new-user-email" name="new-user-email" required type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@amanharini.internal" className="w-full rounded-lg border border-[#D4DACF] px-3 py-2 text-xs" />
          </div>
          <div className="space-y-1">
            <label htmlFor="new-user-password" className="block text-[11px] font-medium text-[#5A635C]">Kata Sandi Awal</label>
            <input id="new-user-password" name="new-user-password" required type="password" minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Kata sandi awal (min 8 karakter)" className="w-full rounded-lg border border-[#D4DACF] px-3 py-2 text-xs" />
          </div>
          <div className="space-y-1">
            <label htmlFor="new-user-role" className="block text-[11px] font-medium text-[#5A635C]">Peran</label>
            <select id="new-user-role" name="new-user-role" value={role} onChange={(e) => setRole(e.target.value as RoleCode)} className="w-full rounded-lg border border-[#D4DACF] px-3 py-2 text-xs">
              {roles
                .filter((r) => isOwner || r.code !== 'OWNER')
                .map((r) => (
                  <option key={r.code} value={r.code}>{r.name}</option>
                ))}
            </select>
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#244536] text-[#FAF9F5] text-xs font-medium cursor-pointer">
            Buat Akun
          </button>
        </form>
      </div>

      <div className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Matriks Otoritas Peran</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((r) => (
            <div key={r.code} className="border border-[#E3E8DF] rounded-xl p-4 bg-[#FAF9F5] space-y-2 text-xs">
              <div className="font-medium text-[#2D332E]">{r.name}</div>
              <p className="text-[#5A635C] leading-relaxed">{r.description}</p>
              <div className="font-mono text-[10px] text-[#244536] pt-1">{r.permissions.length} izin aktif</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AuditLogsView({ user }: { user: PublicUser }) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [q, setQ] = useState('');

  const canRead = user.permissions.includes('audit:read');

  async function load(query = '') {
    if (!canRead) return;
    const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
    const res = await apiRequest<{ logs: AuditLog[] }>(`/audit-logs${qs}`);
    setLogs(res.logs);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!canRead) {
    return (
      <div className="border border-[#E3E8DF] rounded-xl p-8 bg-[#FAF9F5] text-sm text-[#5A635C]">
        Akses Audit Logs memerlukan izin <span className="font-mono">audit:read</span>.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A635C]">Administrasi · Jejak Keputusan & Akuntabilitas</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">Audit Logs</h1>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load(q)}
            placeholder="Filter aksi, aktor, atau kode..."
            className="rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-1.5 text-xs w-56"
          />
          <button
            onClick={() => void load(q)}
            className="px-3.5 py-1.5 rounded-lg border border-[#D4DACF] text-xs cursor-pointer"
          >
            Cari
          </button>
        </div>
      </div>

      <div className="overflow-x-auto border border-[#E3E8DF] rounded-xl bg-[#FAF9F5]">
        {logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#5A635C]">Belum ada log audit yang tercatat.</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E3E8DF] text-[11px] font-medium text-[#5A635C]">
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Aksi</th>
                <th className="py-3 px-4">Aktor</th>
                <th className="py-3 px-4">Entitas</th>
                <th className="py-3 px-4">Correlation ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8DF]">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 px-4 font-mono tabular-nums text-[#5A635C] whitespace-nowrap">{formatDateTimeId(l.occurredAt)}</td>
                  <td className="py-3 px-4 font-mono text-[#2D332E]">{l.action}</td>
                  <td className="py-3 px-4 text-[#2D332E]">{l.actorLabel}</td>
                  <td className="py-3 px-4 font-mono text-[#5A635C]">{l.entityCode}</td>
                  <td className="py-3 px-4 font-mono text-[#5A635C]">{l.correlationId.slice(0, 8)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function SettingsView({ user }: { user: PublicUser }) {
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <p className="text-xs text-[#5A635C]">Administrasi · Konfigurasi Ruang Kerja</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">Settings</h1>
      </div>

      <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5] text-sm">
        <div className="p-6 space-y-1">
          <div className="text-xs text-[#5A635C]">Identitas Ruang Kerja</div>
          <div className="font-serif text-2xl text-[#244536]">amanharini Workforce OS</div>
          <div className="text-xs text-[#5A635C]">Rooted in love. Built on trust. Growing through reflection.</div>
        </div>
        <div className="p-6 space-y-2 text-xs">
          <div className="font-medium text-[#2D332E]">Akun Aktif</div>
          <div className="text-[#5A635C]">
            {user.displayName} · {user.email} · Peran: <span className="font-mono text-[#244536]">{user.roles.join(', ')}</span>
          </div>
          <div className="text-[11px] text-[#5A635C]">
            Token sesi disimpan sementara di memori browser (tidak ditulis ke localStorage).
          </div>
        </div>
        <div className="p-6 space-y-2 text-xs">
          <div className="font-medium text-[#2D332E]">Tata Kelola & Kebijakan MVP</div>
          <ul className="list-disc pl-4 space-y-1 text-[#5A635C]">
            <li>Konstitusi aktif: v1.0 (hanya dapat diubah melalui persetujuan GOVERNANCE manusia).</li>
            <li>Publikasi otomatis dinonaktifkan pada MVP v1.0; wajib manual setelah izin PUBLICATION valid.</li>
            <li>Environment A (jurnal pribadi pengguna) terisolasi penuh dari sistem ini.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
