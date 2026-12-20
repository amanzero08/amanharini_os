import { useEffect, useState } from 'react';
import type { Approval, ApprovalDecision, ConstitutionalReview, PublicUser } from '../shared/contracts.ts';
import { apiRequest, formatDateTimeId, getToneTextClass } from '../lib/api.ts';

interface EnrichedApproval extends Approval {
  latestReview: ConstitutionalReview | null;
  versionPreview: string | null;
}

interface ApprovalCenterProps {
  user: PublicUser;
  initialApprovalId?: string;
  onOpenContent?: (contentId: string) => void;
  onDataChanged: () => void;
}

export function ApprovalCenter({ user, initialApprovalId, onOpenContent, onDataChanged }: ApprovalCenterProps) {
  const [approvals, setApprovals] = useState<EnrichedApproval[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialApprovalId ?? null);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [comments, setComments] = useState('');
  const [rubric, setRubric] = useState({ clarity: 4, philosophyFit: 4, emotionalWarmth: 4, originality: 4 });
  const [loading, setLoading] = useState(true);
  const [deciding, setDeciding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (typeFilter) params.set('type', typeFilter);
      const res = await apiRequest<{ approvals: EnrichedApproval[] }>(`/approvals?${params.toString()}`);
      setApprovals(res.approvals);
      if (initialApprovalId && res.approvals.some((a) => a.id === initialApprovalId)) {
        setSelectedId(initialApprovalId);
      } else if (!selectedId || !res.approvals.some((a) => a.id === selectedId)) {
        setSelectedId(res.approvals[0]?.id ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat antrean persetujuan.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, typeFilter]);

  const selected = approvals.find((a) => a.id === selectedId) ?? null;

  function canDecideApproval(appr: Approval | null): boolean {
    if (!appr || appr.status !== 'PENDING') return false;
    const map = {
      EDITORIAL: 'approval:editorial',
      PRODUCTION: 'approval:production',
      PUBLICATION: 'approval:publication',
      GOVERNANCE: 'approval:governance',
    } as const;
    return user.permissions.includes(map[appr.approvalType]);
  }

  async function submitDecision(decision: ApprovalDecision) {
    if (!selected) return;
    setDeciding(true);
    setError(null);
    setNotice(null);
    try {
      const avg = Number(((rubric.clarity + rubric.philosophyFit + rubric.emotionalWarmth + rubric.originality) / 4).toFixed(2));
      const res = await apiRequest<{ approval: Approval }>(`/approvals/${selected.id}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          comments: comments.trim() || undefined,
          ...(selected.targetType === 'CONTENT'
            ? { creativeRubric: { ...rubric, average: avg } }
            : {}),
          expectedVersion: selected.targetVersion,
          expectedHash: selected.targetHash,
        }),
      });
      setComments('');
      setNotice(`Keputusan ${res.approval.status} tercatat untuk ${res.approval.approvalCode} oleh ${user.displayName}.`);
      await load();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Keputusan ditolak oleh kontrol server.');
    } finally {
      setDeciding(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#5A635C]">Ruang Kerja Utama · Otoritas Akhir Manusia</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">
          Approval Center
        </h1>
        <p className="text-sm text-[#5A635C] mt-1 max-w-2xl">
          Setiap persetujuan terikat pada versi dan hash artefak spesifik. Perubahan naskah otomatis membatalkan persetujuan sebelumnya.
        </p>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-lg bg-[#FAF9F5] border border-[#A8BDA8] text-xs text-[#244536]">
          {notice}
        </div>
      )}
      {error && (
        <div className="px-4 py-3 rounded-lg bg-[#F8EAE8] border border-[#E6C5C1] text-xs text-[#993A32]">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-[#E3E8DF]">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-1.5 text-xs text-[#2D332E]"
        >
          <option value="">Semua Status</option>
          <option value="PENDING">PENDING</option>
          <option value="APPROVED">APPROVED</option>
          <option value="REVISION_REQUESTED">REVISION_REQUESTED</option>
          <option value="REJECTED">REJECTED</option>
          <option value="INVALIDATED">INVALIDATED</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-1.5 text-xs text-[#2D332E]"
        >
          <option value="">Semua Jenis</option>
          <option value="EDITORIAL">EDITORIAL</option>
          <option value="PRODUCTION">PRODUCTION</option>
          <option value="PUBLICATION">PUBLICATION</option>
          <option value="GOVERNANCE">GOVERNANCE</option>
        </select>
      </div>

      {loading ? (
        <div className="h-56 bg-[#EAE7DD] rounded-xl animate-pulse" />
      ) : approvals.length === 0 ? (
        <div className="border border-dashed border-[#D4DACF] rounded-xl p-12 text-center space-y-2">
          <h2 className="font-serif text-2xl text-[#2D332E]">Belum ada permintaan persetujuan</h2>
          <p className="text-xs text-[#5A635C] max-w-md mx-auto">
            Ajukan draft dari Creative Workspace atau usulkan perubahan konfigurasi/dokumen pengetahuan untuk melihatnya di sini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Queue */}
          <div className="lg:col-span-5 border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5]">
            {approvals.map((a) => (
              <button
                key={a.id}
                onClick={() => {
                  setSelectedId(a.id);
                  setError(null);
                  setNotice(null);
                }}
                className={`w-full text-left px-5 py-4 transition-colors cursor-pointer space-y-1.5 ${
                  selectedId === a.id ? 'bg-[#F2F0E8]' : 'hover:bg-[#F2F0E8]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-[#5A635C]">{a.approvalCode} · {a.approvalType}</span>
                  <span className={getToneTextClass(a.status)}>{a.status}</span>
                </div>
                <div className="text-sm font-medium text-[#2D332E] leading-snug">{a.targetTitle}</div>
                <div className="text-[11px] text-[#5A635C] font-mono">
                  {a.targetCode} · v{a.targetVersion} · #{a.targetHash.slice(0, 8)}
                </div>
              </button>
            ))}
          </div>

          {/* Detail Pane */}
          <div className="lg:col-span-7 border border-[#E3E8DF] rounded-xl p-6 bg-[#FAF9F5] space-y-5">
            {selected ? (
              <>
                <div className="space-y-1.5 border-b border-[#E3E8DF] pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-xs font-mono text-[#5A635C]">
                      {selected.approvalCode} · {selected.approvalType} · Target {selected.targetCode} v{selected.targetVersion}
                    </div>
                    {selected.targetType === 'CONTENT' && onOpenContent && (
                      <button
                        onClick={() => onOpenContent(selected.targetId)}
                        className="text-xs text-[#244536] font-medium hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Buka Konten →
                      </button>
                    )}
                  </div>
                  <h2 className="font-serif text-2xl font-medium text-[#2D332E]">{selected.targetTitle}</h2>
                  <div className="text-xs text-[#5A635C]">
                    Diajukan oleh {selected.requestedByLabel} pada {formatDateTimeId(selected.createdAt)} · Hash{' '}
                    <span className="font-mono text-[#2D332E]" title={selected.targetHash}>{selected.targetHash.slice(0, 12)}</span>
                  </div>
                </div>

                {selected.invalidatedReason && (
                  <div className="px-4 py-3 rounded-lg bg-[#F6EFE0] border border-[#E6D6B5] text-xs text-[#8A6118]">
                    Persetujuan dibatalkan otomatis: {selected.invalidatedReason}
                  </div>
                )}

                {selected.latestReview && (
                  <div className="border border-[#E3E8DF] rounded-lg p-4 bg-[#F2F0E8]/60 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#2D332E]">Tinjauan Konstitusi AH-01 ({selected.latestReview.reviewCode})</span>
                      <span className={getToneTextClass(selected.latestReview.decision)}>
                        {selected.latestReview.decision} · {selected.latestReview.alignment}
                      </span>
                    </div>
                    {selected.latestReview.recommendations.map((rec, i) => (
                      <p key={i} className="text-[#5A635C]">{rec}</p>
                    ))}
                  </div>
                )}

                {selected.versionPreview && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-[#2D332E]">Pratinjau Artefak (v{selected.targetVersion})</div>
                    <div className="border border-[#E3E8DF] rounded-lg p-4 bg-[#FAF9F5] text-xs text-[#2D332E] leading-relaxed whitespace-pre-wrap max-h-56 overflow-y-auto">
                      {selected.versionPreview}
                    </div>
                  </div>
                )}

                {selected.status === 'PENDING' ? (
                  <div className="space-y-3 pt-2 border-t border-[#E3E8DF]">
                    {selected.targetType === 'CONTENT' && (
                      <div className="bg-[#FAF9F5] border border-[#E3E8DF] rounded-lg p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs font-medium text-[#2D332E]">
                          <span>Rubrik Kualitas Kreatif (1–5)</span>
                          <span className="font-mono text-[#244536]">
                            Rata-rata: {((rubric.clarity + rubric.philosophyFit + rubric.emotionalWarmth + rubric.originality) / 4).toFixed(2)}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                          {(
                            [
                              ['clarity', 'Kejelasan'],
                              ['philosophyFit', 'Filosofi'],
                              ['emotionalWarmth', 'Kehangatan'],
                              ['originality', 'Orisinalitas'],
                            ] as const
                          ).map(([key, label]) => (
                            <label key={key} className="space-y-1 text-[#5A635C]">
                              <span>{label}</span>
                              <select
                                value={rubric[key]}
                                onChange={(e) => setRubric((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                                className="w-full rounded border border-[#D4DACF] bg-white px-2 py-1 text-xs text-[#2D332E]"
                              >
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <option key={n} value={n}>{n}</option>
                                ))}
                              </select>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                    <label className="block text-xs font-medium text-[#2D332E]">Catatan Keputusan Reviewer</label>
                    <textarea
                      rows={3}
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                      placeholder="Berikan alasan atau catatan revisi yang jelas..."
                      className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs text-[#2D332E]"
                    />
                    {canDecideApproval(selected) ? (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          disabled={deciding}
                          onClick={() => void submitDecision('APPROVE')}
                          className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-60"
                        >
                          Setujui
                        </button>
                        <button
                          disabled={deciding}
                          onClick={() => void submitDecision('REQUEST_REVISION')}
                          className="px-4 py-2 rounded-lg border border-[#8A6118] text-[#8A6118] hover:bg-[#F6EFE0] text-xs font-medium cursor-pointer disabled:opacity-60"
                        >
                          Minta Revisi
                        </button>
                        <button
                          disabled={deciding}
                          onClick={() => void submitDecision('REJECT')}
                          className="px-4 py-2 rounded-lg border border-[#993A32] text-[#993A32] hover:bg-[#F8EAE8] text-xs font-medium cursor-pointer disabled:opacity-60"
                        >
                          Tolak
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-[#8A6118]">
                        Peran Anda ({user.roles.join(', ')}) tidak memiliki otoritas untuk memutuskan persetujuan jenis {selected.approvalType}.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="pt-3 border-t border-[#E3E8DF] text-xs text-[#5A635C] space-y-1">
                    <div>
                      Keputusan: <span className={getToneTextClass(selected.status)}>{selected.status}</span>
                    </div>
                    {selected.approvedByLabel && (
                      <div>
                        Oleh {selected.approvedByLabel} pada {formatDateTimeId(selected.decidedAt)}
                      </div>
                    )}
                    {selected.comments && <div className="italic text-[#2D332E]">"{selected.comments}"</div>}
                    {selected.creativeRubric && (
                      <div className="text-[11px] font-mono text-[#244536]">
                        Rubrik Kreatif: {selected.creativeRubric.average}/5 (Kejelasan {selected.creativeRubric.clarity}, Filosofi {selected.creativeRubric.philosophyFit}, Kehangatan {selected.creativeRubric.emotionalWarmth}, Orisinalitas {selected.creativeRubric.originality})
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-[#5A635C]">Pilih salah satu permintaan di kiri untuk ditinjau.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
