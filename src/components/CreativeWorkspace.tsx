import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, Plus, Search } from 'lucide-react';
import {
  CONTENT_STATUS_LABELS,
  FORMAT_LABELS,
  PILLAR_LABELS,
  THEME_LABELS,
  type Approval,
  type AuditLog,
  type ConstitutionalReview,
  type ContentAsset,
  type ContentFormat,
  type ContentItem,
  type ContentPillar,
  type ContentVersion,
  type CrossCuttingTheme,
  type EditorialSeries,
  type Job,
  type PublicUser,
} from '../shared/contracts.ts';
import { apiRequest, downloadHandoffKit, formatDateTimeId, formatShortTimeId, getAuthToken, getToneTextClass, subscribeWorkforceEvents } from '../lib/api.ts';

interface ContentListItem extends ContentItem {
  latestReview: ConstitutionalReview | null;
}

interface ContentDetailPayload {
  content: ContentItem;
  versions: ContentVersion[];
  reviews: ConstitutionalReview[];
  approvals: Approval[];
  jobs: Job[];
  assets?: ContentAsset[];
  activity: AuditLog[];
}

interface CreativeWorkspaceProps {
  user: PublicUser;
  initialContentId?: string;
  onDataChanged: () => void;
}

type DetailTab = 'overview' | 'research' | 'editor' | 'review' | 'versions' | 'assets' | 'activity';
type SortKey = 'code' | 'title' | 'pillar' | 'status' | 'review' | 'version' | 'updatedAt';

const SERIES_OPTIONS: EditorialSeries[] = [
  'Little Goodness',
  'Life, As It Is',
  'A Moment to Notice',
  'Remembering What Matters',
  'Behind amanharini',
];

export function CreativeWorkspace({ user, initialContentId, onDataChanged }: CreativeWorkspaceProps) {
  const [items, setItems] = useState<ContentListItem[]>([]);
  const [viewMode, setViewMode] = useState<'library' | 'board'>('library');
  const [pillarFilter, setPillarFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [seriesFilter, setSeriesFilter] = useState('');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('updatedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  // Create form
  const [newTitle, setNewTitle] = useState('');
  const [newPillar, setNewPillar] = useState<ContentPillar>('GOODNESS_WE_WITNESS');
  const [newTheme, setNewTheme] = useState<CrossCuttingTheme | ''>('');
  const [newSeries, setNewSeries] = useState<EditorialSeries>('Little Goodness');
  const [newFormat, setNewFormat] = useState<ContentFormat>('SHORT_VIDEO');
  const [newScript, setNewScript] = useState('');

  // Detail state
  const [selectedDetail, setSelectedDetail] = useState<ContentDetailPayload | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('editor');
  const [editTitle, setEditTitle] = useState('');
  const [editScript, setEditScript] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [aiFeedback, setAiFeedback] = useState('');
  const [selectedRecs, setSelectedRecs] = useState<string[]>([]);
  const [activeReviewForRevision, setActiveReviewForRevision] = useState<ConstitutionalReview | null>(null);
  const [workingAction, setWorkingAction] = useState<string | null>(null);
  const [compareLeft, setCompareLeft] = useState<number>(1);
  const [compareRight, setCompareRight] = useState<number>(1);

  const canWrite = user.permissions.includes('content:write');
  const canDirect = user.permissions.includes('workforce:direct');

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'version' || key === 'updatedAt' ? 'desc' : 'asc');
    }
  }

  const sortedItems = [...items].sort((a, b) => {
    const dir = sortDir === 'asc' ? 1 : -1;
    let cmp = 0;
    if (sortKey === 'code') {
      cmp = a.contentCode.localeCompare(b.contentCode, 'id');
    } else if (sortKey === 'title') {
      cmp = a.title.localeCompare(b.title, 'id');
    } else if (sortKey === 'pillar') {
      cmp = PILLAR_LABELS[a.pillar].localeCompare(PILLAR_LABELS[b.pillar], 'id');
    } else if (sortKey === 'status') {
      cmp = CONTENT_STATUS_LABELS[a.status].localeCompare(CONTENT_STATUS_LABELS[b.status], 'id');
    } else if (sortKey === 'review') {
      const ra = a.latestReview?.decision ?? '';
      const rb = b.latestReview?.decision ?? '';
      cmp = ra.localeCompare(rb, 'id');
    } else if (sortKey === 'version') {
      cmp = a.currentVersionNumber - b.currentVersionNumber;
    } else {
      cmp = Date.parse(a.updatedAt) - Date.parse(b.updatedAt);
    }
    if (cmp !== 0) return cmp * dir;
    return a.contentCode.localeCompare(b.contentCode, 'id') * dir;
  });

  async function loadList(searchOverride?: string) {
    setLoading(true);
    try {
      const effectiveSearch = (searchOverride ?? search).trim();
      const params = new URLSearchParams();
      if (pillarFilter) params.set('pillar', pillarFilter);
      if (statusFilter) params.set('status', statusFilter);
      if (seriesFilter) params.set('series', seriesFilter);
      if (effectiveSearch) params.set('q', effectiveSearch);
      const res = await apiRequest<{ contents: ContentListItem[] }>(`/contents?${params.toString()}`);
      setItems(res.contents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar konten.');
    } finally {
      setLoading(false);
    }
  }

  async function openDetail(id: string, tab: DetailTab = 'editor') {
    setError(null);
    try {
      const detail = await apiRequest<ContentDetailPayload>(`/contents/${id}`);
      setSelectedDetail(detail);
      setDetailTab(tab);
      setActiveReviewForRevision((prev) =>
        prev && detail.reviews.some((r) => r.id === prev.id) ? prev : (detail.reviews[0] ?? null)
      );
      if (selectedDetail?.content.id !== detail.content.id) {
        setSelectedRecs([]);
      }
      const current = detail.versions.find((v) => v.id === detail.content.currentVersionId) ?? detail.versions[0];
      if (current) {
        setEditTitle(current.title);
        setEditScript(current.script);
        setEditCaption(current.caption);
      }
      if (detail.versions.length >= 2) {
        setCompareLeft(detail.versions[1].versionNumber);
        setCompareRight(detail.versions[0].versionNumber);
      } else if (detail.versions.length === 1) {
        setCompareLeft(detail.versions[0].versionNumber);
        setCompareRight(detail.versions[0].versionNumber);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail konten.');
    }
  }

  useEffect(() => {
    void loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pillarFilter, statusFilter, seriesFilter]);

  useEffect(() => {
    if (initialContentId) {
      void openDetail(initialContentId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialContentId]);

  const hasPendingJob = Boolean(
    selectedDetail?.jobs.some((j) => j.status === 'QUEUED' || j.status === 'RUNNING')
  );

  useEffect(() => {
    if (!selectedDetail) return;
    const contentId = selectedDetail.content.id;
    return subscribeWorkforceEvents((ev) => {
      if ((ev.type === 'JOB_UPDATED' || ev.type === 'CONTENT_UPDATED') && ev.targetId === contentId) {
        void openDetail(contentId, detailTab).then(() => {
          void loadList();
          onDataChanged();
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDetail?.content.id, detailTab]);

  useEffect(() => {
    if (!selectedDetail || !hasPendingJob) return;
    let cancelled = false;
    let polls = 0;
    const timer = window.setInterval(() => {
      if (cancelled || polls >= 12) {
        window.clearInterval(timer);
        return;
      }
      polls += 1;
      void openDetail(selectedDetail.content.id, detailTab).then(() => {
        void loadList();
        onDataChanged();
      });
    }, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDetail?.content.id, hasPendingJob]);

  async function handleCreateContent(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setWorkingAction('create');
    try {
      const res = await apiRequest<{ content: ContentItem }>('/contents', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          pillar: newPillar,
          theme: newTheme || null,
          series: newSeries,
          format: newFormat,
          initialScript: newScript || undefined,
        }),
      });
      setShowCreate(false);
      setNewTitle('');
      setNewScript('');
      setNotice(`Konten ${res.content.contentCode} berhasil dibuat.`);
      await loadList();
      onDataChanged();
      await openDetail(res.content.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat konten.');
    } finally {
      setWorkingAction(null);
    }
  }

  async function handleInitPilot() {
    setWorkingAction('pilot');
    setError(null);
    try {
      const res = await apiRequest<{ created: number }>('/contents/pilot-init', { method: 'POST' });
      setNotice(
        res.created > 0
          ? `${res.created} brief pilot ditambahkan.`
          : 'Semua 10 brief pilot sudah tersedia.'
      );
      await loadList();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyiapkan konten pilot.');
    } finally {
      setWorkingAction(null);
    }
  }

  async function handleSaveVersion(e: FormEvent) {
    e.preventDefault();
    if (!selectedDetail) return;
    setWorkingAction('save-version');
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ content: ContentItem; version: ContentVersion }>(
        `/contents/${selectedDetail.content.id}/versions`,
        {
          method: 'POST',
          body: JSON.stringify({
            title: editTitle,
            script: editScript,
            caption: editCaption,
          }),
        }
      );
      setNotice(`Versi baru v${res.version.versionNumber} tersimpan. Persetujuan versi lama (jika ada) dibatalkan otomatis.`);
      await openDetail(selectedDetail.content.id, 'editor');
      await loadList();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan versi baru.');
    } finally {
      setWorkingAction(null);
    }
  }

  function buildRevisionFeedback(): string {
    const manual = aiFeedback.trim();
    if (selectedRecs.length > 0 && manual) {
      return `Terapkan rekomendasi konstitusi berikut:\n- ${selectedRecs.join('\n- ')}\n\nCatatan tambahan manusia:\n${manual}`;
    }
    if (selectedRecs.length > 0) {
      return `Terapkan rekomendasi konstitusi berikut:\n- ${selectedRecs.join('\n- ')}`;
    }
    return manual || 'Buat lebih sederhana, jujur, dan tidak menggurui.';
  }

  async function runAgentJob(
    jobType: 'RESEARCH_BRIEF' | 'SCRIPT_GENERATION' | 'SCRIPT_REVISION' | 'CONSTITUTIONAL_REVIEW' | 'PRODUCTION_BRIEF',
    agentCode: string
  ) {
    if (!selectedDetail) return;
    setWorkingAction(jobType);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ job: Job }>('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          jobType,
          assignedAgentCode: agentCode,
          relatedContentId: selectedDetail.content.id,
          input: {
            topic: selectedDetail.content.title,
            title: editTitle || selectedDetail.content.title,
            script: editScript,
            caption: editCaption,
            feedback: jobType === 'SCRIPT_REVISION' ? buildRevisionFeedback() : (aiFeedback || 'Buat lebih sederhana, jujur, dan tidak menggurui.'),
          },
        }),
      });
      setAiFeedback('');
      if (jobType === 'SCRIPT_REVISION') {
        setSelectedRecs([]);
      }
      if (res.job.status === 'FAILED') {
        setError(`Job ${res.job.jobCode} (${agentCode} · ${res.job.executionMode}) gagal diproses. Periksa Notifikasi atau Workflow Monitor untuk rincian.`);
      } else {
        setNotice(`Job ${res.job.jobCode} (${agentCode} · ${res.job.executionMode}) selesai diproses.`);
      }
      const nextTab: DetailTab =
        jobType === 'RESEARCH_BRIEF'
          ? 'research'
          : jobType === 'CONSTITUTIONAL_REVIEW'
            ? 'review'
            : jobType === 'PRODUCTION_BRIEF'
              ? 'overview'
              : 'editor';
      await openDetail(selectedDetail.content.id, nextTab);
      await loadList();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menjalankan pekerjaan AI.');
    } finally {
      setWorkingAction(null);
    }
  }

  async function handleAssetUpload(file: File | null) {
    if (!selectedDetail || !file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Ukuran file melebihi batas maksimum 5 MB.');
      return;
    }
    setWorkingAction('upload-asset');
    setError(null);
    setNotice(null);
    try {
      const contentBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Gagal membaca file lokal.'));
        reader.readAsDataURL(file);
      });
      const res = await apiRequest<{ asset: ContentAsset }>(`/contents/${selectedDetail.content.id}/assets`, {
        method: 'POST',
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          contentBase64,
          versionNumber: selectedDetail.content.currentVersionNumber,
        }),
      });
      setNotice(`Aset "${res.asset.fileName}" berhasil diunggah (${res.asset.storageMode}).`);
      await openDetail(selectedDetail.content.id, 'assets');
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah aset.');
    } finally {
      setWorkingAction(null);
    }
  }

  async function handleAssetDownload(asset: ContentAsset) {
    setError(null);
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/v1/assets/${asset.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.error?.message ?? `Gagal mengunduh aset (${res.status}).`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = asset.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh aset.');
    }
  }

  async function handleSubmitApproval(approvalType: 'EDITORIAL' | 'PUBLICATION') {
    if (!selectedDetail) return;
    setWorkingAction(`approval-${approvalType}`);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ approval: Approval }>(
        `/contents/${selectedDetail.content.id}/submit-approval`,
        {
          method: 'POST',
          body: JSON.stringify({ approvalType }),
        }
      );
      setNotice(`Permintaan persetujuan ${res.approval.approvalCode} (${approvalType}) dikirim ke Approval Center.`);
      await openDetail(selectedDetail.content.id, 'overview');
      await loadList();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengajukan persetujuan.');
    } finally {
      setWorkingAction(null);
    }
  }

  // DETAIL VIEW
  if (selectedDetail) {
    const c = selectedDetail.content;
    const currentVer = selectedDetail.versions.find((v) => v.id === c.currentVersionId) ?? selectedDetail.versions[0];
    const leftVer = selectedDetail.versions.find((v) => v.versionNumber === compareLeft);
    const rightVer = selectedDetail.versions.find((v) => v.versionNumber === compareRight);

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2">
            <button
              onClick={() => setSelectedDetail(null)}
              className="inline-flex items-center gap-1.5 text-xs text-[#5A635C] hover:text-[#2D332E] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Daftar Konten
            </button>
            <div className="text-xs text-[#5A635C] font-mono flex flex-wrap items-center gap-2">
              <span>{c.contentCode}</span>
              <span>·</span>
              <span className="font-sans">{PILLAR_LABELS[c.pillar]}</span>
              <span>·</span>
              <span className="font-sans">{c.series}</span>
              <span>·</span>
              <span className="font-sans">{FORMAT_LABELS[c.format]}</span>
              <span>·</span>
              <span>v{c.currentVersionNumber}</span>
              <span>·</span>
              <span className={`font-sans ${getToneTextClass(c.status)}`}>{CONTENT_STATUS_LABELS[c.status]}</span>
            </div>
            <h1 className="font-serif text-3xl font-medium text-[#2D332E]">{c.title}</h1>
          </div>
          {canWrite && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={() => void handleSubmitApproval('EDITORIAL')}
                disabled={workingAction !== null}
                className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                Ajukan Persetujuan Editorial
              </button>
            </div>
          )}
        </div>

        {notice && (
          <div className="px-4 py-3 rounded-lg bg-[#FAF9F5] border border-[#A8BDA8] text-xs text-[#244536] flex items-center justify-between gap-4">
            <span>{notice}</span>
            <button onClick={() => setNotice(null)} className="text-[#5A635C] cursor-pointer">Tutup</button>
          </div>
        )}
        {error && (
          <div className="px-4 py-3 rounded-lg bg-[#F8EAE8] border border-[#E6C5C1] text-xs text-[#993A32] flex items-center justify-between gap-4">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-[#993A32] cursor-pointer">Tutup</button>
          </div>
        )}

        {/* Lifecycle & Tabs */}
        <div className="border-b border-[#E3E8DF] flex items-center gap-1 overflow-x-auto">
          {(
            [
              { id: 'overview', label: 'Ringkasan' },
              { id: 'research', label: 'Riset (AH-02)' },
              { id: 'editor', label: 'Editor Naskah' },
              { id: 'review', label: `Tinjauan Konstitusi (${selectedDetail.reviews.length})` },
              { id: 'versions', label: `Riwayat Versi (${selectedDetail.versions.length})` },
              { id: 'assets', label: `Aset Media (${(selectedDetail.assets ?? []).length})` },
              { id: 'activity', label: 'Aktivitas' },
            ] as Array<{ id: DetailTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setDetailTab(t.id)}
              className={`px-4 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                detailTab === t.id
                  ? 'border-[#244536] text-[#244536]'
                  : 'border-transparent text-[#5A635C] hover:text-[#2D332E]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {detailTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-5">
              <div className="border border-[#E3E8DF] rounded-xl p-6 bg-[#FAF9F5] space-y-4">
                <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Metadata & Tata Kelola</h2>
                <dl className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <dt className="text-[#5A635C]">Status Editorial</dt>
                    <dd className={`mt-1 ${getToneTextClass(c.status)}`}>{CONTENT_STATUS_LABELS[c.status]}</dd>
                  </div>
                  <div>
                    <dt className="text-[#5A635C]">Status Persetujuan</dt>
                    <dd className={`mt-1 ${getToneTextClass(c.approvalStatus)}`}>{c.approvalStatus}</dd>
                  </div>
                  <div>
                    <dt className="text-[#5A635C]">Versi Konstitusi</dt>
                    <dd className="mt-1 font-mono text-[#2D332E]">v{c.constitutionVersion}</dd>
                  </div>
                  <div>
                    <dt className="text-[#5A635C]">Sidik Jari Versi Aktif</dt>
                    <dd className="mt-1 font-mono text-[#2D332E]" title={currentVer?.contentHash}>
                      {currentVer?.contentHash ? currentVer.contentHash.slice(0, 12) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5A635C]">Tema Lintas Kategori</dt>
                    <dd className="mt-1 text-[#2D332E]">{c.theme ? THEME_LABELS[c.theme] : '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[#5A635C]">Catatan Sumber</dt>
                    <dd className="mt-1 text-[#2D332E]">{c.sourceNote}</dd>
                  </div>
                </dl>
              </div>
              <div className="border border-[#E3E8DF] rounded-xl p-6 bg-[#FAF9F5] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Rencana Produksi (AH-06 · WF-03)</h2>
                    <p className="text-xs text-[#5A635C]">
                      Menyusun konsep visual, shot list, dan daftar aset setelah naskah disetujui manusia.
                    </p>
                  </div>
                  {canDirect && (c.status === 'APPROVED' || c.status === 'PRODUCTION' || c.status === 'FINAL_REVIEW') && (
                    <button
                      type="button"
                      disabled={workingAction !== null}
                      onClick={() => void runAgentJob('PRODUCTION_BRIEF', 'AH-06')}
                      className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-60"
                    >
                      {workingAction === 'PRODUCTION_BRIEF' ? 'Menyusun...' : 'Buat Rencana Produksi (AH-06)'}
                    </button>
                  )}
                </div>

                {c.productionBrief ? (
                  <div className="space-y-3 text-xs border-t border-[#E3E8DF] pt-3">
                    <div>
                      <div className="font-medium text-[#2D332E]">Konsep Visual</div>
                      <p className="text-[#5A635C] mt-0.5 leading-relaxed">{c.productionBrief.visual_concept}</p>
                    </div>
                    <div>
                      <div className="font-medium text-[#2D332E]">Shot List</div>
                      <ul className="list-disc pl-4 text-[#5A635C] mt-0.5 space-y-1">
                        {c.productionBrief.shot_list.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    {c.productionBrief.asset_checklist.length > 0 && (
                      <div>
                        <div className="font-medium text-[#2D332E]">Checklist Aset</div>
                        <ul className="list-disc pl-4 text-[#5A635C] mt-0.5 space-y-1">
                          {c.productionBrief.asset_checklist.map((a, idx) => (
                            <li key={idx}>{a}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {c.productionBrief.audio_notes && (
                      <div>
                        <div className="font-medium text-[#2D332E]">Catatan Audio</div>
                        <p className="text-[#5A635C] mt-0.5">{c.productionBrief.audio_notes}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#5A635C]">
                    {c.status === 'APPROVED' || c.status === 'PRODUCTION' || c.status === 'FINAL_REVIEW'
                      ? 'Belum ada rencana produksi. Klik tombol di atas untuk menugaskan AH-06.'
                      : 'Tersedia setelah naskah memperoleh persetujuan editorial manusia (APPROVED).'}
                  </p>
                )}
              </div>

              <div className="border border-[#E3E8DF] rounded-xl p-6 bg-[#FAF9F5] space-y-3">
                <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Batas Publikasi</h2>
                <p className="text-xs text-[#5A635C] leading-relaxed">
                  Persetujuan editorial tidak otomatis menjadi persetujuan publikasi. Pada MVP v1.0, publikasi dilakukan secara manual setelah verifikasi izin manusia.
                </p>
                <div className="flex flex-wrap gap-2">
                  {canWrite && c.status === 'APPROVED' && (
                    <button
                      onClick={() => void handleSubmitApproval('PUBLICATION')}
                      className="px-4 py-2 rounded-lg border border-[#244536] text-[#244536] hover:bg-[#F2F0E8] text-xs font-medium cursor-pointer"
                    >
                      Ajukan Izin Publikasi (Manual)
                    </button>
                  )}
                  {(c.status === 'APPROVED' || c.status === 'PRODUCTION' || c.status === 'FINAL_REVIEW' || c.status === 'PUBLISHED') && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        void downloadHandoffKit(c.id, c.contentCode).catch((err) => {
                          setError(err instanceof Error ? err.message : 'Gagal mengunduh Publishing Handoff Kit.');
                        });
                      }}
                      className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer"
                    >
                      Unduh Publishing Handoff Kit (.md)
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="lg:col-span-5 space-y-4">
              <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Riwayat Persetujuan</h2>
              {selectedDetail.approvals.length === 0 ? (
                <div className="border border-dashed border-[#D4DACF] rounded-xl p-6 text-xs text-[#5A635C]">
                  Belum ada pengajuan persetujuan untuk konten ini.
                </div>
              ) : (
                <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5]">
                  {selectedDetail.approvals.map((a) => (
                    <div key={a.id} className="p-4 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[#2D332E]">{a.approvalCode} · {a.approvalType} · v{a.targetVersion}</span>
                        <span className={getToneTextClass(a.status)}>{a.status}</span>
                      </div>
                      {a.invalidatedReason && <p className="text-[#8A6118] text-[11px]">{a.invalidatedReason}</p>}
                      {a.comments && <p className="text-[#5A635C] italic">"{a.comments}"</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {detailTab === 'research' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Riset Pengalaman Manusia (AH-02)</h2>
                <p className="text-xs text-[#5A635C]">Riset disusun dari pola publik umum tanpa mengakses data jurnal pribadi pengguna.</p>
              </div>
              {canDirect && (
                <button
                  onClick={() => void runAgentJob('RESEARCH_BRIEF', 'AH-02')}
                  disabled={workingAction !== null}
                  className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-60"
                >
                  {workingAction === 'RESEARCH_BRIEF' ? 'Menjalankan Riset...' : 'Jalankan Riset AH-02'}
                </button>
              )}
            </div>
            <div className="border border-[#E3E8DF] rounded-xl p-6 bg-[#FAF9F5]">
              {currentVer?.researchBrief ? (
                <div className="text-sm text-[#2D332E] leading-relaxed whitespace-pre-wrap">{currentVer.researchBrief}</div>
              ) : (
                <p className="text-xs text-[#5A635C]">Belum ada research briefing. Jalankan AH-02 untuk menyusun insight awal.</p>
              )}
            </div>
          </div>
        )}

        {detailTab === 'editor' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
            <form onSubmit={handleSaveVersion} className="xl:col-span-8 space-y-4 border border-[#E3E8DF] rounded-xl p-6 bg-[#FAF9F5]">
              <div className="flex items-center justify-between gap-2 border-b border-[#E3E8DF] pb-3">
                <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Editor Naskah (Versi v{c.currentVersionNumber})</h2>
                <span className="font-mono text-[11px] text-[#5A635C]" title={currentVer?.contentHash}>
                  Hash: {currentVer?.contentHash ? currentVer.contentHash.slice(0, 12) : '—'}
                </span>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2D332E] mb-1">Judul</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  disabled={!canWrite}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3.5 py-2 text-sm text-[#2D332E] disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2D332E] mb-1">Naskah Utama</label>
                <textarea
                  rows={12}
                  required
                  value={editScript}
                  disabled={!canWrite}
                  onChange={(e) => setEditScript(e.target.value)}
                  placeholder="Tulis atau jalankan AH-05 untuk menghasilkan draft pertama..."
                  className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3.5 py-2.5 text-sm leading-relaxed text-[#2D332E] disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2D332E] mb-1">Caption / Ringkasan</label>
                <textarea
                  rows={3}
                  value={editCaption}
                  disabled={!canWrite}
                  onChange={(e) => setEditCaption(e.target.value)}
                  className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3.5 py-2 text-sm text-[#2D332E] disabled:opacity-70"
                />
              </div>
              {canWrite && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <span className="text-[11px] text-[#5A635C]">Menyimpan selalu membuat versi baru; riwayat lama tidak pernah ditimpa.</span>
                  <button
                    type="submit"
                    disabled={workingAction !== null}
                    className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-60"
                  >
                    {workingAction === 'save-version' ? 'Menyimpan...' : 'Simpan sebagai Versi Baru'}
                  </button>
                </div>
              )}
            </form>

            {/* AI Collaboration Panel */}
            <aside className="xl:col-span-4 space-y-4 border border-[#E3E8DF] rounded-xl p-5 bg-[#F2F0E8]/60">
              <h3 className="font-serif text-lg font-semibold text-[#2D332E]">Kolaborasi AI Workforce</h3>
              <p className="text-xs text-[#5A635C] leading-relaxed">
                Gunakan tombol di bawah untuk menjalankan WF-02 melalui n8n dan Hermes adapter. Semua hasil otomatis tercatat sebagai versi baru.
              </p>
              {canDirect && (
                <div className="space-y-3">
                  <button
                    onClick={() => void runAgentJob('SCRIPT_GENERATION', 'AH-05')}
                    disabled={workingAction !== null}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#244536] bg-[#FAF9F5] hover:bg-[#EAE7DD] text-xs font-medium text-[#244536] cursor-pointer disabled:opacity-60"
                  >
                    {workingAction === 'SCRIPT_GENERATION' ? 'Menyusun Draft...' : 'Hasilkan Draft dengan AH-05'}
                  </button>

                  <div className="pt-2 border-t border-[#E3E8DF] space-y-2">
                    {(() => {
                      const rev = activeReviewForRevision ?? selectedDetail.reviews[0] ?? null;
                      const recItems = rev
                        ? rev.recommendations.length > 0
                          ? rev.recommendations
                          : rev.issues.map((iss) => `[${iss.rule}] ${iss.description}`)
                        : [];
                      if (!rev || recItems.length === 0) return null;
                      return (
                        <div className="rounded-lg border border-[#D4DACF] bg-[#FAF9F5] p-2.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-[#2D332E]">
                              Rekomendasi Konstitusi ({rev.reviewCode} · v{rev.contentVersion})
                            </span>
                            <div className="flex items-center gap-2 text-[10px]">
                              <button
                                type="button"
                                onClick={() => setSelectedRecs(recItems)}
                                className="text-[#244536] hover:underline cursor-pointer"
                              >
                                Pilih Semua
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedRecs([])}
                                className="text-[#5A635C] hover:underline cursor-pointer"
                              >
                                Kosongkan
                              </button>
                            </div>
                          </div>
                          <div className="space-y-1.5 max-h-36 overflow-y-auto">
                            {recItems.map((rec, idx) => {
                              const checked = selectedRecs.includes(rec);
                              return (
                                <label key={idx} className="flex items-start gap-2 text-[11px] text-[#2D332E] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      setSelectedRecs((prev) =>
                                        e.target.checked ? [...prev, rec] : prev.filter((item) => item !== rec)
                                      );
                                    }}
                                    className="mt-0.5 accent-[#244536]"
                                  />
                                  <span className="leading-snug">{rec}</span>
                                </label>
                              );
                            })}
                          </div>
                          <p className="text-[10px] text-[#5A635C]">
                            {selectedRecs.length > 0
                              ? `${selectedRecs.length} rekomendasi dipilih untuk dijalankan AH-05.`
                              : 'Centang poin yang ingin dijalankan, atau biarkan kosong untuk mengabaikan.'}
                          </p>
                        </div>
                      );
                    })()}
                    <label className="block text-[11px] font-medium text-[#2D332E]">Catatan Revisi untuk AH-05</label>
                    <textarea
                      rows={3}
                      value={aiFeedback}
                      onChange={(e) => setAiFeedback(e.target.value)}
                      placeholder="Contoh: Narasi terlalu sentimental. Buat lebih sederhana dan natural."
                      className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs text-[#2D332E]"
                    />
                    <button
                      onClick={() => void runAgentJob('SCRIPT_REVISION', 'AH-05')}
                      disabled={workingAction !== null}
                      className="w-full px-3.5 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-60"
                    >
                      {workingAction === 'SCRIPT_REVISION' ? 'Merevisi...' : 'Minta Revisi AI (AH-05)'}
                    </button>
                  </div>

                  <div className="pt-2 border-t border-[#E3E8DF]">
                    <button
                      onClick={() => void runAgentJob('CONSTITUTIONAL_REVIEW', 'AH-01')}
                      disabled={workingAction !== null}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DACF] bg-[#FAF9F5] hover:bg-[#EAE7DD] text-xs font-medium text-[#2D332E] cursor-pointer disabled:opacity-60"
                    >
                      {workingAction === 'CONSTITUTIONAL_REVIEW' ? 'Memeriksa...' : 'Jalankan Tinjauan Konstitusi (AH-01)'}
                    </button>
                  </div>
                </div>
              )}

              {currentVer && currentVer.creativeNotes.length > 0 && (
                <div className="pt-3 border-t border-[#E3E8DF] space-y-1.5">
                  <div className="text-[11px] font-medium text-[#2D332E]">Catatan Kreatif</div>
                  <ul className="space-y-1 text-[11px] text-[#5A635C] list-disc pl-4">
                    {currentVer.creativeNotes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>
        )}

        {detailTab === 'review' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Tinjauan Konstitusi (AH-01 Philosophy Guardian)</h2>
                <p className="text-xs text-[#5A635C]">Rekam jejak bersifat immutable. Keputusan Guardian bukan persetujuan publikasi.</p>
              </div>
              {canDirect && (
                <button
                  onClick={() => void runAgentJob('CONSTITUTIONAL_REVIEW', 'AH-01')}
                  disabled={workingAction !== null}
                  className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-60"
                >
                  {workingAction === 'CONSTITUTIONAL_REVIEW' ? 'Memeriksa...' : 'Jalankan Evaluasi Ulang'}
                </button>
              )}
            </div>

            {selectedDetail.reviews.length === 0 ? (
              <div className="border border-dashed border-[#D4DACF] rounded-xl p-8 text-center text-xs text-[#5A635C]">
                Belum ada evaluasi AH-01 untuk konten ini.
              </div>
            ) : (
              <div className="space-y-4">
                {selectedDetail.reviews.map((rev) => (
                  <div key={rev.id} className="border border-[#E3E8DF] rounded-xl p-5 bg-[#FAF9F5] space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E8DF] pb-3">
                      <div className="font-mono text-[#2D332E]">
                        {rev.reviewCode} · Versi v{rev.contentVersion} · Konstitusi v{rev.constitutionVersion} · {rev.executionMode}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={getToneTextClass(rev.decision)}>Keputusan: {rev.decision}</span>
                        <span className={getToneTextClass(rev.alignment)}>Keselarasan: {rev.alignment}</span>
                      </div>
                    </div>
                    {rev.issues.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="font-medium text-[#2D332E]">Temuan</div>
                        {rev.issues.map((iss, idx) => (
                          <div key={idx} className="text-[#8A6118]">
                            [{iss.severity}] <span className="font-mono">{iss.rule}</span> — {iss.description}
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="space-y-1">
                      <div className="font-medium text-[#2D332E]">Rekomendasi</div>
                      <ul className="list-disc pl-4 text-[#5A635C] space-y-1">
                        {rev.recommendations.map((rec, idx) => (
                          <li key={idx}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="text-[11px] text-[#5A635C]">
                        Dicatat {formatDateTimeId(rev.createdAt)} · Tinjauan manusia wajib: Ya
                      </div>
                      {canDirect && (rev.recommendations.length > 0 || rev.issues.length > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            const items =
                              rev.recommendations.length > 0
                                ? rev.recommendations
                                : rev.issues.map((iss) => `[${iss.rule}] ${iss.description}`);
                            setActiveReviewForRevision(rev);
                            setSelectedRecs(items);
                            setDetailTab('editor');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#244536] text-[#244536] hover:bg-[#EAE7DD] text-[11px] font-medium cursor-pointer"
                        >
                          Bawa ke Revisi Naskah (AH-05)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {detailTab === 'versions' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Riwayat & Perbandingan Versi</h2>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#5A635C]">Bandingkan:</span>
                <select
                  value={compareLeft}
                  onChange={(e) => setCompareLeft(Number(e.target.value))}
                  className="rounded border border-[#D4DACF] bg-[#FAF9F5] px-2 py-1 font-mono"
                >
                  {selectedDetail.versions.map((v) => (
                    <option key={v.id} value={v.versionNumber}>v{v.versionNumber}</option>
                  ))}
                </select>
                <span>dengan</span>
                <select
                  value={compareRight}
                  onChange={(e) => setCompareRight(Number(e.target.value))}
                  className="rounded border border-[#D4DACF] bg-[#FAF9F5] px-2 py-1 font-mono"
                >
                  {selectedDetail.versions.map((v) => (
                    <option key={v.id} value={v.versionNumber}>v{v.versionNumber}</option>
                  ))}
                </select>
              </div>
            </div>

            {leftVer && rightVer && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[leftVer, rightVer].map((ver, idx) => (
                  <div key={`${ver.id}-${idx}`} className="border border-[#E3E8DF] rounded-xl p-5 bg-[#FAF9F5] space-y-2">
                    <div className="flex items-center justify-between text-xs border-b border-[#E3E8DF] pb-2 gap-2">
                      <span className="font-mono font-medium text-[#2D332E]" title={ver.contentHash}>
                        Versi v{ver.versionNumber} · {ver.contentHash.slice(0, 12)}
                      </span>
                      <span className="text-[#5A635C] truncate">{ver.createdByLabel}</span>
                    </div>
                    <div className="text-sm font-medium text-[#2D332E]">{ver.title}</div>
                    <pre className="text-xs text-[#2D332E] leading-relaxed whitespace-pre-wrap font-sans max-h-72 overflow-y-auto">
                      {ver.script || '(Naskah kosong)'}
                    </pre>
                    {ver.caption && (
                      <div className="pt-2 border-t border-[#E3E8DF] text-[11px] text-[#5A635C]">
                        <span className="font-medium text-[#2D332E]">Caption: </span>
                        {ver.caption}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {leftVer && rightVer && leftVer.versionNumber !== rightVer.versionNumber && (
              <div className="border border-[#E3E8DF] rounded-xl p-4 bg-[#FAF9F5] space-y-2">
                <div className="text-xs font-medium text-[#2D332E]">
                  Ringkasan Perubahan Baris (v{leftVer.versionNumber} → v{rightVer.versionNumber})
                </div>
                <div className="font-mono text-[11px] space-y-1 max-h-56 overflow-y-auto">
                  {(() => {
                    const leftLines = (leftVer.script || '').split('\n');
                    const rightLines = (rightVer.script || '').split('\n');
                    const leftSet = new Set(leftLines);
                    const rightSet = new Set(rightLines);
                    const rows: Array<{ kind: 'same' | 'removed' | 'added'; text: string }> = [];
                    for (const line of leftLines) {
                      if (!rightSet.has(line)) rows.push({ kind: 'removed', text: line });
                    }
                    for (const line of rightLines) {
                      rows.push({ kind: leftSet.has(line) ? 'same' : 'added', text: line });
                    }
                    return rows.map((row, i) => (
                      <div
                        key={i}
                        className={
                          row.kind === 'added'
                            ? 'bg-[#E3EFE7] text-[#1B362A] px-2 py-0.5 rounded'
                            : row.kind === 'removed'
                              ? 'bg-[#F8EAE8] text-[#993A32] px-2 py-0.5 rounded line-through'
                              : 'text-[#5A635C] px-2 py-0.5'
                        }
                      >
                        {row.kind === 'added' ? '+ ' : row.kind === 'removed' ? '- ' : '  '}
                        {row.text || ' '}
                      </div>
                    ));
                  })()}
                </div>
              </div>
            )}
          </div>
        )}

        {detailTab === 'assets' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Aset Media & Lampiran (S3 Object Storage)</h2>
                <p className="text-xs text-[#5A635C]">
                  Unggah gambar, audio voice-over, video pendek, PDF, atau teks pendukung (maks. 5 MB).
                </p>
              </div>
              {canWrite && (
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer">
                  <span>{workingAction === 'upload-asset' ? 'Mengunggah...' : '+ Unggah Aset ke S3'}</span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.mp3,.wav,.mp4,.pdf,.txt,image/png,image/jpeg,image/webp,audio/mpeg,audio/wav,video/mp4,application/pdf,text/plain"
                    disabled={workingAction !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      void handleAssetUpload(file);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {(selectedDetail.assets ?? []).length === 0 ? (
              <div className="border border-dashed border-[#D4DACF] rounded-xl p-8 text-center text-xs text-[#5A635C]">
                Belum ada aset media terlampir pada konten ini.
              </div>
            ) : (
              <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5]">
                {(selectedDetail.assets ?? []).map((asset) => (
                  <div key={asset.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-[#2D332E] truncate">{asset.fileName}</span>
                        <span className="px-2 py-0.5 rounded bg-[#EAE7DD] font-mono text-[10px] text-[#244536]">
                          {asset.assetType} · v{asset.contentVersion}
                        </span>
                        <span className="px-2 py-0.5 rounded border border-[#D4DACF] font-mono text-[10px] text-[#5A635C]">
                          {asset.storageMode}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#5A635C] font-mono">
                        {(asset.sizeBytes / 1024).toFixed(1)} KB · {asset.mimeType} · SHA256 {asset.sha256Hash.slice(0, 12)}
                      </div>
                      <div className="text-[11px] text-[#5A635C]">
                        Diunggah oleh {asset.createdByLabel} · {formatDateTimeId(asset.createdAt)}
                      </div>
                    </div>
                    {asset.storageMode === 'LIVE' && (
                      <button
                        type="button"
                        onClick={() => void handleAssetDownload(asset)}
                        className="px-3 py-1.5 rounded-lg border border-[#244536] text-[#244536] hover:bg-[#EAE7DD] text-xs font-medium cursor-pointer shrink-0"
                      >
                        Unduh Aset
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {detailTab === 'activity' && (
          <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5]">
            {selectedDetail.activity.length === 0 ? (
              <div className="p-6 text-xs text-[#5A635C]">Belum ada aktivitas tercatat.</div>
            ) : (
              selectedDetail.activity.map((log) => (
                <div key={log.id} className="px-5 py-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-medium text-[#2D332E]">{log.action.replace(/_/g, ' ')}</span>
                    <span className="text-[#5A635C]"> · {log.actorLabel}</span>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-[#5A635C]">
                    {formatDateTimeId(log.occurredAt)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  // LIBRARY / IDEA BOARD LIST VIEW
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A635C]">Ruang Kerja Utama · Editorial & Manajemen Versi</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">
            Creative Workspace
          </h1>
          <p className="text-sm text-[#5A635C] mt-1 max-w-2xl">
            Kelola ide, riset, draft, revisi berversi, serta tinjauan konstitusi untuk seluruh pilar kebaikan amanharini.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canWrite && items.length < 10 && (
            <button
              onClick={() => void handleInitPilot()}
              disabled={workingAction === 'pilot'}
              className="px-3.5 py-2 rounded-lg border border-[#A8BDA8] text-xs font-medium text-[#244536] hover:bg-[#F2F0E8] cursor-pointer whitespace-nowrap"
            >
              {workingAction === 'pilot' ? 'Memuat...' : 'Muat 10 Konten Pilot'}
            </button>
          )}
          {canWrite && (
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Konten Baru
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-lg bg-[#FAF9F5] border border-[#A8BDA8] text-xs text-[#244536] flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-[#5A635C] cursor-pointer">Tutup</button>
        </div>
      )}
      {error && (
        <div className="px-4 py-3 rounded-lg bg-[#F8EAE8] border border-[#E6C5C1] text-xs text-[#993A32] flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-[#993A32] cursor-pointer">Tutup</button>
        </div>
      )}

      {/* Filter & View Mode Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E3E8DF]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#5A635C]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void loadList();
                }}
                placeholder="Cari judul atau kode..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-[#D4DACF] bg-[#FAF9F5] text-xs text-[#2D332E] w-48"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadList()}
              className="px-2.5 py-1.5 rounded-lg border border-[#D4DACF] bg-[#FAF9F5] text-xs text-[#2D332E] hover:bg-[#F2F0E8] cursor-pointer"
            >
              Cari
            </button>
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  void loadList('');
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[#E3E8DF] text-xs text-[#5A635C] hover:text-[#2D332E] cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
          <select
            value={pillarFilter}
            onChange={(e) => setPillarFilter(e.target.value)}
            className="rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#2D332E]"
          >
            <option value="">Semua Pilar</option>
            {Object.entries(PILLAR_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select
            value={seriesFilter}
            onChange={(e) => setSeriesFilter(e.target.value)}
            className="rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#2D332E]"
          >
            <option value="">Semua Serial</option>
            {SERIES_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#2D332E]"
          >
            <option value="">Semua Status</option>
            {Object.entries(CONTENT_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F2F0E8] rounded-lg border border-[#E3E8DF]">
          <button
            onClick={() => setViewMode('library')}
            className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
              viewMode === 'library' ? 'bg-[#FAF9F5] text-[#2D332E]' : 'text-[#5A635C]'
            }`}
          >
            Content Library
          </button>
          <button
            onClick={() => setViewMode('board')}
            className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
              viewMode === 'board' ? 'bg-[#FAF9F5] text-[#2D332E]' : 'text-[#5A635C]'
            }`}
          >
            Idea Board
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-48 bg-[#EAE7DD] rounded-xl animate-pulse" />
      ) : items.length === 0 ? (
        <div className="border border-dashed border-[#D4DACF] rounded-xl p-12 text-center space-y-3">
          <h2 className="font-serif text-2xl text-[#2D332E]">Ruang konten masih kosong</h2>
          <p className="text-xs text-[#5A635C] max-w-md mx-auto">
            Tambahkan konten baru atau muat 10 rencana konten pilot dari Blueprint amanharini untuk mulai berkolaborasi dengan AI Workforce.
          </p>
        </div>
      ) : viewMode === 'library' ? (
        <div className="overflow-x-auto border border-[#E3E8DF] rounded-xl bg-[#FAF9F5]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E3E8DF] text-[11px] font-medium text-[#5A635C]">
                {(
                  [
                    { key: 'code', label: 'Kode', align: 'left' },
                    { key: 'title', label: 'Judul & Serial', align: 'left' },
                    { key: 'pillar', label: 'Pilar', align: 'left' },
                    { key: 'status', label: 'Status', align: 'left' },
                    { key: 'review', label: 'AH-01', align: 'left' },
                    { key: 'version', label: 'Versi', align: 'right' },
                    { key: 'updatedAt', label: 'Diperbarui', align: 'right' },
                  ] as Array<{ key: SortKey; label: string; align: 'left' | 'right' }>
                ).map((col) => {
                  const active = sortKey === col.key;
                  const Icon = active ? (sortDir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
                  return (
                    <th key={col.key} className={`py-3 px-4 ${col.align === 'right' ? 'text-right' : ''}`}>
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`inline-flex items-center gap-1 hover:text-[#244536] transition-colors cursor-pointer ${
                          col.align === 'right' ? 'justify-end w-full' : ''
                        } ${active ? 'text-[#244536] font-semibold' : ''}`}
                      >
                        <span>{col.label}</span>
                        <Icon className="w-3 h-3 shrink-0" />
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8DF] text-xs">
              {sortedItems.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => void openDetail(item.id)}
                  className="hover:bg-[#F2F0E8]/70 cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-4 font-mono text-[#5A635C] whitespace-nowrap">{item.contentCode}</td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-[#2D332E]">{item.title}</div>
                    <div className="text-[11px] text-[#5A635C] mt-0.5">
                      {item.series} · {FORMAT_LABELS[item.format]}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[#5A635C] whitespace-nowrap">{PILLAR_LABELS[item.pillar]}</td>
                  <td className={`py-3.5 px-4 whitespace-nowrap ${getToneTextClass(item.status)}`}>
                    {CONTENT_STATUS_LABELS[item.status]}
                  </td>
                  <td className={`py-3.5 px-4 whitespace-nowrap ${item.latestReview ? getToneTextClass(item.latestReview.decision) : 'text-[#5A635C]'}`}>
                    {item.latestReview ? item.latestReview.decision : '—'}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#2D332E]">v{item.currentVersionNumber}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#5A635C] whitespace-nowrap">
                    {formatShortTimeId(item.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {(['GOODNESS_WE_DO', 'GOODNESS_WE_RECEIVE', 'GOODNESS_WE_WITNESS', 'GOODNESS_WE_REALIZE'] as ContentPillar[]).map((pillar) => {
            const group = items.filter((i) => i.pillar === pillar);
            return (
              <div key={pillar} className="space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#E3E8DF]">
                  <h3 className="text-xs font-semibold text-[#2D332E]">{PILLAR_LABELS[pillar]}</h3>
                  <span className="font-mono text-xs text-[#5A635C] tabular-nums">{group.length}</span>
                </div>
                <div className="space-y-2.5">
                  {group.length === 0 ? (
                    <div className="text-[11px] text-[#5A635C] py-3">Belum ada item</div>
                  ) : (
                    group.map((it) => (
                      <button
                        key={it.id}
                        onClick={() => void openDetail(it.id)}
                        className="w-full text-left p-4 rounded-xl border border-[#E3E8DF] bg-[#FAF9F5] hover:bg-[#F2F0E8]/70 transition-colors space-y-2 cursor-pointer"
                      >
                        <div className="text-[11px] text-[#5A635C] font-mono">
                          {it.contentCode} · v{it.currentVersionNumber}
                        </div>
                        <div className="text-sm font-medium text-[#2D332E] leading-snug">{it.title}</div>
                        <div className="text-[11px] text-[#5A635C]">
                          {it.series} · <span className={getToneTextClass(it.status)}>{CONTENT_STATUS_LABELS[it.status]}</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Content Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D332E]/40 p-4">
          <div className="bg-[#FAF9F5] border border-[#E3E8DF] rounded-xl max-w-lg w-full p-6 space-y-5">
            <h3 className="font-serif text-2xl font-semibold text-[#2D332E]">Buat Konten Baru</h3>
            <form onSubmit={handleCreateContent} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#2D332E] mb-1">Judul</label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Contoh: Kebaikan yang Tidak Terlihat"
                  className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-sm text-[#2D332E]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2D332E] mb-1">Pilar Kebaikan</label>
                  <select
                    value={newPillar}
                    onChange={(e) => setNewPillar(e.target.value as ContentPillar)}
                    className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs"
                  >
                    {Object.entries(PILLAR_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2D332E] mb-1">Tema Lintas Kategori</label>
                  <select
                    value={newTheme}
                    onChange={(e) => setNewTheme(e.target.value as CrossCuttingTheme | '')}
                    className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs"
                  >
                    <option value="">Opsional</option>
                    {Object.entries(THEME_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2D332E] mb-1">Serial Editorial</label>
                  <select
                    value={newSeries}
                    onChange={(e) => setNewSeries(e.target.value as EditorialSeries)}
                    className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs"
                  >
                    {SERIES_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2D332E] mb-1">Format</label>
                  <select
                    value={newFormat}
                    onChange={(e) => setNewFormat(e.target.value as ContentFormat)}
                    className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs"
                  >
                    {Object.entries(FORMAT_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2D332E] mb-1">Draft Awal (Opsional)</label>
                <textarea
                  rows={3}
                  value={newScript}
                  onChange={(e) => setNewScript(e.target.value)}
                  placeholder="Kosongkan jika ingin meminta AH-05 menyusun draft."
                  className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-lg border border-[#D4DACF] text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={workingAction === 'create'}
                  className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer"
                >
                  {workingAction === 'create' ? 'Menyimpan...' : 'Simpan Konten'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
