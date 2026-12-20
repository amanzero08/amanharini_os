import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Plus, RefreshCw } from 'lucide-react';
import {
  CONTENT_STATUS_LABELS,
  JOB_STATUS_LABELS,
  PILLAR_LABELS,
  type Agent,
  type Approval,
  type AuditLog,
  type IntegrationStatus,
  type Job,
  type JobType,
  type PublicUser,
} from '../shared/contracts.ts';
import { apiRequest, formatShortTimeId, getToneTextClass, type ViewId } from '../lib/api.ts';

interface DashboardData {
  overview: {
    activeAgents: number;
    totalAgents: number;
    queuedJobs: number;
    runningJobs: number;
    completedJobs: number;
    failedJobs: number;
    pendingApprovalsCount: number;
    totalContents: number;
    activeCampaigns: number;
  };
  pipelineByStatus: Record<string, number>;
  pipelineByPillar: Record<string, number>;
  recentJobs: Job[];
  pendingApprovals: Approval[];
  recentActivities: AuditLog[];
  workforce: Agent[];
  notifications: Array<{
    id: string;
    level: 'info' | 'warning' | 'success' | 'error';
    title: string;
    message?: string;
    targetView: ViewId;
    persistent?: boolean;
    read?: boolean;
  }>;
  integrations: IntegrationStatus;
}

interface CommandCenterProps {
  user: PublicUser;
  onNavigate: (view: ViewId, context?: { contentId?: string; approvalId?: string }) => void;
  onDataChanged: () => void;
}

export function CommandCenter({ user, onNavigate, onDataChanged }: CommandCenterProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showJobModal, setShowJobModal] = useState(false);
  const [jobType, setJobType] = useState<JobType>('IDEA_GENERATION');
  const [assignedAgent, setAssignedAgent] = useState('AH-05');
  const [topic, setTopic] = useState('');
  const [submittingJob, setSubmittingJob] = useState(false);
  const [initializingPilot, setInitializingPilot] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const canDirect = user.permissions.includes('workforce:direct');
  const canWriteContent = user.permissions.includes('content:write');

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DashboardData>('/dashboard');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat ringkasan operasional.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreateJob(e: FormEvent) {
    e.preventDefault();
    if (!topic.trim()) return;
    setSubmittingJob(true);
    setNotice(null);
    try {
      const res = await apiRequest<{ job: Job }>('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          jobType,
          assignedAgentCode: assignedAgent,
          priority: 'NORMAL',
          input: { topic: topic.trim(), count: 3, series: 'Little Goodness', pillar: 'GOODNESS_WE_WITNESS' },
        }),
      });
      setShowJobModal(false);
      setTopic('');
      setNotice(`Job ${res.job.jobCode} (${res.job.assignedAgentCode}) berhasil dijalankan (${res.job.executionMode}).`);
      await load();
      onDataChanged();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal membuat job.');
    } finally {
      setSubmittingJob(false);
    }
  }

  async function handleInitPilot() {
    setInitializingPilot(true);
    setNotice(null);
    try {
      const res = await apiRequest<{ created: number }>('/contents/pilot-init', { method: 'POST' });
      setNotice(
        res.created > 0
          ? `${res.created} brief konten pilot berhasil ditambahkan ke Creative Workspace.`
          : 'Sepuluh brief konten pilot sudah tersedia di Creative Workspace.'
      );
      await load();
      onDataChanged();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyiapkan konten pilot.');
    } finally {
      setInitializingPilot(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 bg-[#EAE7DD] rounded" />
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 bg-[#EAE7DD] rounded-lg" />
          ))}
        </div>
        <div className="h-64 bg-[#EAE7DD] rounded-lg" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="border border-[#E6C5C1] bg-[#F8EAE8] rounded-xl p-6 text-sm text-[#993A32] space-y-3">
        <p>{error ?? 'Data dashboard tidak tersedia.'}</p>
        <button
          onClick={() => void load()}
          className="px-4 py-2 rounded-lg bg-[#244536] text-[#FAF9F5] text-xs font-medium cursor-pointer"
        >
          Muat Ulang
        </button>
      </div>
    );
  }

  const ov = data.overview;
  const anyDisconnected =
    data.integrations.hermes.healthState === 'DISCONNECTED' ||
    data.integrations.n8n.healthState === 'DISCONNECTED';
  const anyDevMode =
    data.integrations.postgres.healthState === 'DEVELOPMENT_MODE' ||
    data.integrations.hermes.healthState === 'DEVELOPMENT_MODE' ||
    data.integrations.n8n.healthState === 'DEVELOPMENT_MODE';

  async function markNotificationRead(id: string) {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'POST' });
      await load();
    } catch {
      // Ignore dismiss error silently
    }
  }

  return (
    <div className="space-y-8">
      {/* Header & Primary Action */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A635C]">Ruang Kerja Utama · Ringkasan Operasional</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">
            Command Center
          </h1>
          <p className="text-sm text-[#5A635C] mt-1.5 max-w-2xl">
            Seluruh angka dan aktivitas di halaman ini berasal langsung dari catatan tersimpan. AI mengusulkan dan menyiapkan; manusia tetap memegang otoritas akhir.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4DACF] text-xs font-medium text-[#2D332E] hover:bg-[#F2F0E8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Perbarui
          </button>
          {canDirect && (
            <button
              onClick={() => setShowJobModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Job Baru
            </button>
          )}
        </div>
      </div>

      {/* Honest Integration Health Notice */}
      {(anyDisconnected || anyDevMode) && (
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-lg border text-xs ${
            anyDisconnected
              ? 'bg-[#F8EAE8] border-[#E6C5C1] text-[#993A32]'
              : 'bg-[#F2F0E8] border-[#E3E8DF] text-[#2D332E]'
          }`}
        >
          <div>
            <span className="font-semibold">
              {anyDisconnected
                ? 'Integrasi Terkonfigurasi Belum Terhubung:'
                : 'Mode Simulasi Pengembangan Aktif:'}
            </span>{' '}
            <span className={anyDisconnected ? 'text-[#993A32]' : 'text-[#5A635C]'}>
              Hermes: {data.integrations.hermes.healthState} · n8n: {data.integrations.n8n.healthState} · PostgreSQL:{' '}
              {data.integrations.postgres.healthState}.
            </span>
          </div>
          <button
            onClick={() => onNavigate('integrations')}
            className="text-[#244536] font-medium hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lihat Kesehatan Integrasi
          </button>
        </div>
      )}

      {notice && (
        <div className="px-4 py-3 rounded-lg bg-[#FAF9F5] border border-[#A8BDA8] text-xs text-[#244536] flex items-center justify-between gap-4">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-[#5A635C] hover:text-[#2D332E] cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {/* System & Persistent Job Notifications */}
      {data.notifications.length > 0 && (
        <div className="space-y-2" aria-label="Notifikasi Operasional">
          {data.notifications.map((n) => {
            const tone =
              n.level === 'error'
                ? 'border-[#E6C5C1] bg-[#F8EAE8] text-[#993A32]'
                : n.level === 'success'
                  ? 'border-[#A8BDA8] bg-[#FAF9F5] text-[#244536]'
                  : 'border-[#E6D6B5] bg-[#F6EFE0]/70 text-[#8A6118]';
            return (
              <div
                key={n.id}
                className={`w-full flex items-center justify-between gap-4 px-4 py-2.5 rounded-lg border text-xs ${tone}`}
              >
                <button
                  onClick={() => onNavigate(n.targetView)}
                  className="text-left flex-1 min-w-0 cursor-pointer"
                >
                  <span className="font-medium">{n.title}</span>
                  {n.message && <span className="ml-2 opacity-85">{n.message}</span>}
                </button>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={() => onNavigate(n.targetView)}
                    className="font-medium whitespace-nowrap hover:underline cursor-pointer"
                  >
                    Buka →
                  </button>
                  {n.persistent && (
                    <button
                      onClick={() => void markNotificationRead(n.id)}
                      className="text-[11px] opacity-80 hover:opacity-100 cursor-pointer"
                    >
                      Tandai Dibaca
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Workforce Overview Metrics Strip */}
      <section aria-label="Ringkasan Workforce" className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 border border-[#E3E8DF] rounded-xl bg-[#FAF9F5] divide-y sm:divide-y-0 sm:divide-x divide-[#E3E8DF]">
        {[
          { label: 'AI Workers Aktif', value: `${ov.activeAgents}/${ov.totalAgents}`, sub: 'MVP 4 peran inti' },
          { label: 'Antrean Job', value: String(ov.queuedJobs), sub: 'Status QUEUED' },
          { label: 'Job Berjalan', value: String(ov.runningJobs), sub: 'Status RUNNING' },
          { label: 'Job Selesai', value: String(ov.completedJobs), sub: 'Status COMPLETED' },
          { label: 'Job Gagal', value: String(ov.failedJobs), sub: 'Perlu pemeriksaan' },
          { label: 'Menunggu Tinjauan', value: String(ov.pendingApprovalsCount), sub: 'Approval manusia' },
        ].map((metric) => (
          <div key={metric.label} className="p-5 flex flex-col justify-between gap-2">
            <span className="text-xs text-[#5A635C]">{metric.label}</span>
            <span className="font-mono text-2xl font-medium text-[#2D332E] tabular-nums">{metric.value}</span>
            <span className="text-[11px] text-[#5A635C]">{metric.sub}</span>
          </div>
        ))}
      </section>

      {/* Quick Actions */}
      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Tindakan Cepat</h2>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onNavigate('ask-workforce')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D4DACF] bg-[#F2F0E8] hover:bg-[#E7E5DC] text-xs font-medium text-[#2D332E] transition-colors cursor-pointer whitespace-nowrap"
          >
            Tanya Workforce
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onNavigate('creative')}
            className="px-4 py-2 rounded-lg border border-[#D4DACF] hover:bg-[#F2F0E8] text-xs font-medium text-[#2D332E] transition-colors cursor-pointer whitespace-nowrap"
          >
            Buka Creative Workspace
          </button>
          <button
            onClick={() => onNavigate('approvals')}
            className="px-4 py-2 rounded-lg border border-[#D4DACF] hover:bg-[#F2F0E8] text-xs font-medium text-[#2D332E] transition-colors cursor-pointer whitespace-nowrap"
          >
            Tinjau Persetujuan ({ov.pendingApprovalsCount})
          </button>
          {canWriteContent && ov.totalContents < 10 && (
            <button
              onClick={() => void handleInitPilot()}
              disabled={initializingPilot}
              className="px-4 py-2 rounded-lg border border-[#A8BDA8] hover:bg-[#F2F0E8] text-xs font-medium text-[#244536] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {initializingPilot ? 'Menyiapkan Pilot...' : 'Muat 10 Rencana Konten Pilot'}
            </button>
          )}
        </div>
      </section>

      {/* Main Split: Attention/Approvals & Active Jobs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <div className="xl:col-span-7 space-y-8">
          {/* Pending Approvals */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Persetujuan Menunggu Manusia</h2>
              <button
                onClick={() => onNavigate('approvals')}
                className="text-xs text-[#244536] hover:underline cursor-pointer"
              >
                Lihat semua
              </button>
            </div>
            {data.pendingApprovals.length === 0 ? (
              <div className="border border-dashed border-[#D4DACF] rounded-xl p-8 text-center space-y-2">
                <p className="font-serif text-lg text-[#2D332E]">Tidak ada antrean persetujuan saat ini</p>
                <p className="text-xs text-[#5A635C] max-w-md mx-auto">
                  Draft yang diajukan dari Creative Workspace atau usulan perubahan tata kelola akan muncul di sini untuk ditinjau manusia.
                </p>
              </div>
            ) : (
              <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5]">
                {data.pendingApprovals.map((appr) => (
                  <button
                    key={appr.id}
                    onClick={() => onNavigate('approvals', { approvalId: appr.id })}
                    className="w-full text-left px-5 py-4 hover:bg-[#F2F0E8]/70 transition-colors flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#2D332E] truncate">{appr.targetTitle}</div>
                      <div className="text-xs text-[#5A635C] mt-1 flex items-center gap-1.5 flex-wrap font-mono">
                        <span>{appr.approvalCode}</span>
                        <span>·</span>
                        <span>{appr.approvalType}</span>
                        <span>·</span>
                        <span>v{appr.targetVersion}</span>
                        <span>·</span>
                        <span className="font-sans">{formatShortTimeId(appr.createdAt)}</span>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-[#8A6118] whitespace-nowrap shrink-0">
                      Tinjau
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Active & Recent Jobs */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Pekerjaan Workforce Terbaru</h2>
              <button
                onClick={() => onNavigate('workflows')}
                className="text-xs text-[#244536] hover:underline cursor-pointer"
              >
                Buka Workflow Monitor
              </button>
            </div>
            {data.recentJobs.length === 0 ? (
              <div className="border border-dashed border-[#D4DACF] rounded-xl p-8 text-center space-y-2">
                <p className="font-serif text-lg text-[#2D332E]">Belum ada pekerjaan yang dijalankan</p>
                <p className="text-xs text-[#5A635C] max-w-md mx-auto">
                  Mulai instruksi bahasa alami di Ask Your Workforce atau buat job terstruktur secara langsung.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#E3E8DF] rounded-xl bg-[#FAF9F5]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E3E8DF] text-[11px] font-medium text-[#5A635C]">
                      <th className="py-3 px-4">Kode</th>
                      <th className="py-3 px-4">Jenis Tugas</th>
                      <th className="py-3 px-4">Agent</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E8DF] text-xs">
                    {data.recentJobs.map((job) => (
                      <tr key={job.id} className="hover:bg-[#F2F0E8]/60">
                        <td className="py-3 px-4 font-mono tabular-nums text-[#2D332E]">{job.jobCode}</td>
                        <td className="py-3 px-4 text-[#2D332E]">
                          <div>{job.jobType.replace(/_/g, ' ')}</div>
                          <div className="text-[11px] text-[#5A635C]">
                            {job.workflowCode} · {job.executionMode}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[#5A635C]">{job.assignedAgentCode}</td>
                        <td className={`py-3 px-4 ${getToneTextClass(job.status)}`}>
                          {JOB_STATUS_LABELS[job.status]}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#5A635C]">
                          {formatShortTimeId(job.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Content Pipeline & Recent Activities */}
        <div className="xl:col-span-5 space-y-8">
          <section className="space-y-3">
            <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Pipeline Konten</h2>
            <div className="border border-[#E3E8DF] rounded-xl p-5 bg-[#FAF9F5] space-y-4">
              <div className="flex items-baseline justify-between border-b border-[#E3E8DF] pb-3">
                <span className="text-xs text-[#5A635C]">Total Item Konten</span>
                <span className="font-mono text-2xl font-medium tabular-nums text-[#2D332E]">
                  {ov.totalContents}
                </span>
              </div>
              <div className="space-y-2.5">
                {Object.entries(data.pipelineByPillar).map(([pillar, count]) => (
                  <div key={pillar} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#2D332E]">{PILLAR_LABELS[pillar as keyof typeof PILLAR_LABELS] ?? pillar}</span>
                      <span className="font-mono tabular-nums text-[#5A635C]">{count}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#EAE7DD] overflow-hidden">
                      <div
                        className="h-full bg-[#244536] transition-all"
                        style={{ width: ov.totalContents > 0 ? `${Math.round((count / ov.totalContents) * 100)}%` : '0%' }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              {Object.keys(data.pipelineByStatus).length > 0 && (
                <div className="pt-3 border-t border-[#E3E8DF] text-xs text-[#5A635C] leading-relaxed">
                  {Object.entries(data.pipelineByStatus).map(([st, cnt], idx) => (
                    <span key={st}>
                      {idx > 0 && ' · '}
                      <span className="text-[#2D332E]">
                        {CONTENT_STATUS_LABELS[st as keyof typeof CONTENT_STATUS_LABELS] ?? st}
                      </span>{' '}
                      <span className="font-mono tabular-nums">{cnt}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Status AI Workforce</h2>
            <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5]">
              {data.workforce.slice(0, 5).map((agent) => (
                <div key={agent.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono text-[#5A635C] mr-2">{agent.agentCode}</span>
                    <span className="text-[#2D332E] font-medium">{agent.name}</span>
                  </div>
                  <span className={`shrink-0 ${getToneTextClass(agent.status)}`}>
                    {agent.status === 'ACTIVE' ? 'Aktif' : 'Tahap Lanjutan'}
                  </span>
                </div>
              ))}
              <button
                onClick={() => onNavigate('workforce')}
                className="w-full px-4 py-2.5 text-xs text-[#244536] hover:bg-[#F2F0E8] text-left cursor-pointer"
              >
                Lihat seluruh 8 peran logis →
              </button>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Aktivitas Terbaru</h2>
              <button
                onClick={() => onNavigate('audit-logs')}
                className="text-xs text-[#244536] hover:underline cursor-pointer"
              >
                Audit Log
              </button>
            </div>
            {data.recentActivities.length === 0 ? (
              <div className="border border-dashed border-[#D4DACF] rounded-xl p-6 text-center text-xs text-[#5A635C]">
                Belum ada kejadian operasional yang tercatat.
              </div>
            ) : (
              <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5]">
                {data.recentActivities.slice(0, 6).map((act) => (
                  <div key={act.id} className="px-4 py-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#2D332E]">{act.action.replace(/_/g, ' ')}</span>
                      <span className="font-mono tabular-nums text-[11px] text-[#5A635C]">
                        {formatShortTimeId(act.occurredAt)}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#5A635C]">
                      {act.actorLabel} · <span className="font-mono">{act.entityCode}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Create Job Modal */}
      {showJobModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D332E]/40 p-4">
          <div className="bg-[#FAF9F5] border border-[#E3E8DF] rounded-xl max-w-lg w-full p-6 space-y-5">
            <div>
              <h3 className="font-serif text-2xl font-semibold text-[#2D332E]">Buat Job Baru</h3>
              <p className="text-xs text-[#5A635C] mt-1">
                Job akan dibuat di database, diteruskan melalui n8n adapter, dan dieksekusi oleh Hermes adapter.
              </p>
            </div>
            <form onSubmit={handleCreateJob} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#2D332E] mb-1">Jenis Tugas</label>
                  <select
                    value={jobType}
                    onChange={(e) => {
                      const next = e.target.value as JobType;
                      setJobType(next);
                      if (next === 'RESEARCH_BRIEF') setAssignedAgent('AH-02');
                      else if (next === 'CONSTITUTIONAL_REVIEW') setAssignedAgent('AH-01');
                      else if (next === 'STATUS_CHECK' || next === 'WORKFLOW_SUMMARY') setAssignedAgent('AH-00');
                      else setAssignedAgent('AH-05');
                    }}
                    className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs text-[#2D332E]"
                  >
                    <option value="IDEA_GENERATION">Pembuatan Ide Konten</option>
                    <option value="RESEARCH_BRIEF">Riset Pengalaman Manusia</option>
                    <option value="SCRIPT_GENERATION">Penyusunan Draft Naskah</option>
                    <option value="WORKFLOW_SUMMARY">Ringkasan Workflow</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2D332E] mb-1">Agent Pelaksana</label>
                  <select
                    value={assignedAgent}
                    onChange={(e) => setAssignedAgent(e.target.value)}
                    className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs text-[#2D332E]"
                  >
                    <option value="AH-00">AH-00 Coordinator</option>
                    <option value="AH-01">AH-01 Philosophy Guardian</option>
                    <option value="AH-02">AH-02 Human Insight Researcher</option>
                    <option value="AH-05">AH-05 Storytelling & Scriptwriter</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2D332E] mb-1">Topik atau Arahan</label>
                <textarea
                  required
                  rows={3}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Contoh: Kebaikan sederhana dari seseorang yang mendengarkan tanpa menghakimi"
                  className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-sm text-[#2D332E]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowJobModal(false)}
                  className="px-4 py-2 rounded-lg border border-[#D4DACF] text-xs text-[#2D332E] hover:bg-[#F2F0E8] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingJob}
                  className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-60"
                >
                  {submittingJob ? 'Menjalankan...' : 'Buat & Jalankan Job'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
