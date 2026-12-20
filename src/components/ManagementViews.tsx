import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  JOB_STATUS_LABELS,
  KB_COLLECTION_NAMES,
  type Agent,
  type AgentConfigVersion,
  type Job,
  type KnowledgeCollectionCode,
  type KnowledgeDocument,
  type KnowledgeVersion,
  type OutboxEvent,
  type PublicUser,
  type WorkflowDefinition,
  type WorkflowRun,
} from '../shared/contracts.ts';
import { apiRequest, formatDateTimeId, formatShortTimeId, getToneTextClass } from '../lib/api.ts';

interface EnrichedAgent extends Agent {
  activeConfig: AgentConfigVersion | null;
  jobCount: number;
}

export function WorkforceStudio({ user, onDataChanged }: { user: PublicUser; onDataChanged: () => void }) {
  const [agents, setAgents] = useState<EnrichedAgent[]>([]);
  const [selected, setSelected] = useState<{ agent: Agent; configs: AgentConfigVersion[]; jobs: Job[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [instructions, setInstructions] = useState('');
  const [knowledgePermissions, setKnowledgePermissions] = useState<KnowledgeCollectionCode[]>(['KB-01']);
  const [toolPermissionsText, setToolPermissionsText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canConfigure = user.permissions.includes('agent:configure');

  async function loadAgents() {
    setLoading(true);
    try {
      const res = await apiRequest<{ agents: EnrichedAgent[] }>('/agents');
      setAgents(res.agents);
    } finally {
      setLoading(false);
    }
  }

  async function openAgent(id: string) {
    setError(null);
    const res = await apiRequest<{ agent: Agent; configs: AgentConfigVersion[]; jobs: Job[] }>(`/agents/${id}`);
    setSelected(res);
    const active = res.configs.find((c) => c.id === res.agent.activeConfigId) ?? res.configs[0];
    setInstructions(active?.instructions ?? '');
    setKnowledgePermissions(active?.knowledgePermissions ?? ['KB-01']);
    setToolPermissionsText((active?.toolPermissions ?? []).join(', '));
  }

  useEffect(() => {
    void loadAgents();
  }, []);

  async function handleToggleStatus(status: 'ACTIVE' | 'INACTIVE' | 'DISABLED') {
    if (!selected) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/agents/${selected.agent.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      setNotice(`Status ${selected.agent.agentCode} diperbarui ke ${status} dan dicatat dalam audit log.`);
      await openAgent(selected.agent.id);
      await loadAgents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    }
  }

  function toggleKbPermission(code: KnowledgeCollectionCode) {
    setKnowledgePermissions((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((item) => item !== code)
          : prev
        : [...prev, code].sort()
    );
  }

  async function handleProposeConfig(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    const activeCfg = selected.configs.find((c) => c.id === selected.agent.activeConfigId) ?? selected.configs[0];
    setError(null);
    setNotice(null);
    const parsedTools = toolPermissionsText
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length >= 2);
    try {
      const res = await apiRequest<{ config: AgentConfigVersion; approval: { approvalCode: string } }>(
        `/agents/${selected.agent.id}/configs`,
        {
          method: 'POST',
          body: JSON.stringify({
            instructions,
            knowledgePermissions: knowledgePermissions.length > 0 ? knowledgePermissions : ['KB-01'],
            toolPermissions: parsedTools,
            maxRevisions: activeCfg?.executionSettings.maxRevisions ?? 2,
            timeoutMs: activeCfg?.executionSettings.timeoutMs ?? 30000,
          }),
        }
      );
      setNotice(`Usulan konfigurasi v${res.config.version} dibuat dan diajukan ke Approval Center (${res.approval.approvalCode}).`);
      await openAgent(selected.agent.id);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengajukan konfigurasi.');
    }
  }

  if (selected) {
    const activeCfg = selected.configs.find((c) => c.id === selected.agent.activeConfigId) ?? selected.configs[0];
    return (
      <div className="space-y-6">
        <button
          onClick={() => setSelected(null)}
          className="inline-flex items-center gap-1.5 text-xs text-[#5A635C] hover:text-[#2D332E] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Agent Registry
        </button>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#5A635C]">
              {selected.agent.agentCode} · Runtime {selected.agent.runtime} ·{' '}
              <span className={getToneTextClass(selected.agent.status)}>{selected.agent.status}</span>
            </p>
            <h1 className="font-serif text-3xl font-medium text-[#2D332E] mt-1">{selected.agent.name}</h1>
            <p className="text-sm text-[#5A635C] mt-1 max-w-2xl">{selected.agent.mission}</p>
          </div>
          {canConfigure && (
            <div className="flex items-center gap-2 shrink-0">
              {selected.agent.status !== 'ACTIVE' ? (
                <button
                  onClick={() => void handleToggleStatus('ACTIVE')}
                  className="px-4 py-2 rounded-lg bg-[#244536] text-[#FAF9F5] text-xs font-medium cursor-pointer"
                >
                  Aktifkan Agent
                </button>
              ) : (
                <button
                  onClick={() => void handleToggleStatus('INACTIVE')}
                  className="px-4 py-2 rounded-lg border border-[#D4DACF] text-[#2D332E] text-xs font-medium hover:bg-[#F2F0E8] cursor-pointer"
                >
                  Nonaktifkan Sementara
                </button>
              )}
            </div>
          )}
        </div>

        {notice && (
          <div className="px-4 py-3 rounded-lg bg-[#FAF9F5] border border-[#A8BDA8] text-xs text-[#244536]">{notice}</div>
        )}
        {error && (
          <div className="px-4 py-3 rounded-lg bg-[#F8EAE8] border border-[#E6C5C1] text-xs text-[#993A32]">{error}</div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-5">
            <div className="border border-[#E3E8DF] rounded-xl p-5 bg-[#FAF9F5] space-y-3 text-xs">
              <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Tanggung Jawab & Batasan</h2>
              <div className="space-y-1.5">
                <div className="font-medium text-[#2D332E]">Tanggung Jawab</div>
                <ul className="list-disc pl-4 space-y-1 text-[#5A635C]">
                  {selected.agent.responsibilities.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
              <div className="space-y-1.5 pt-2 border-t border-[#E3E8DF]">
                <div className="font-medium text-[#993A32]">Batasan Non-Negotiable</div>
                <ul className="list-disc pl-4 space-y-1 text-[#5A635C]">
                  {selected.agent.restrictions.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#E3E8DF]">
                <div>
                  <div className="text-[#5A635C]">Akses Knowledge</div>
                  <div className="font-mono text-[#2D332E] mt-1">{activeCfg?.knowledgePermissions.join(', ') ?? '—'}</div>
                </div>
                <div>
                  <div className="text-[#5A635C]">Allowed Tools</div>
                  <div className="font-mono text-[#2D332E] mt-1">{activeCfg?.toolPermissions.join(', ') ?? '—'}</div>
                </div>
              </div>
            </div>

            <div className="border border-[#E3E8DF] rounded-xl p-5 bg-[#FAF9F5] space-y-3">
              <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Riwayat Pekerjaan Terbaru</h2>
              {selected.jobs.length === 0 ? (
                <p className="text-xs text-[#5A635C]">Belum ada job yang dijalankan agent ini.</p>
              ) : (
                <div className="divide-y divide-[#E3E8DF] text-xs">
                  {selected.jobs.map((j) => (
                    <div key={j.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[#2D332E] mr-2">{j.jobCode}</span>
                        <span className="text-[#5A635C]">{j.jobType}</span>
                      </div>
                      <span className={getToneTextClass(j.status)}>{JOB_STATUS_LABELS[j.status]}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <form onSubmit={handleProposeConfig} className="border border-[#E3E8DF] rounded-xl p-5 bg-[#FAF9F5] space-y-3">
              <h2 className="font-serif text-xl font-semibold text-[#2D332E]">
                Konfigurasi Instruksi (Aktif: v{activeCfg?.version ?? 1})
              </h2>
              <p className="text-xs text-[#5A635C]">
                Perubahan selalu membuat versi baru dan memerlukan persetujuan manusia (GOVERNANCE). Agent tidak pernah menyetujui perubahannya sendiri.
              </p>
              <textarea
                rows={7}
                value={instructions}
                disabled={!canConfigure}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] p-3 text-xs leading-relaxed text-[#2D332E]"
              />
              <div className="space-y-2 pt-1">
                <div className="text-[11px] font-medium text-[#2D332E]">Izin Koleksi Knowledge (minimal 1)</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  {(Object.keys(KB_COLLECTION_NAMES) as KnowledgeCollectionCode[]).map((code) => {
                    const checked = knowledgePermissions.includes(code);
                    return (
                      <label
                        key={code}
                        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 cursor-pointer ${
                          checked ? 'border-[#244536] bg-[#F2F0E8] text-[#244536]' : 'border-[#E3E8DF] text-[#5A635C]'
                        } ${!canConfigure ? 'opacity-60 cursor-default' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!canConfigure}
                          onChange={() => toggleKbPermission(code)}
                          className="accent-[#244536]"
                        />
                        <span className="font-mono">{code}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#2D332E]">
                  Allowed Tools (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={toolPermissionsText}
                  disabled={!canConfigure}
                  onChange={(e) => setToolPermissionsText(e.target.value)}
                  placeholder="Contoh: draft_script, read_knowledge"
                  className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs font-mono text-[#2D332E]"
                />
              </div>
              {canConfigure && (
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer"
                >
                  Ajukan Versi Konfigurasi Baru
                </button>
              )}
            </form>

            <div className="border border-[#E3E8DF] rounded-xl p-5 bg-[#FAF9F5] space-y-2.5 text-xs">
              <h3 className="font-medium text-[#2D332E]">Riwayat Versi Konfigurasi</h3>
              {selected.configs.map((cfg) => (
                <div key={cfg.id} className="flex items-center justify-between py-2 border-t border-[#E3E8DF]">
                  <div>
                    <span className="font-mono text-[#2D332E] font-medium">v{cfg.version}</span>
                    <span className="text-[#5A635C]"> · {cfg.createdBy} · Konstitusi v{cfg.constitutionVersion}</span>
                  </div>
                  <span className={getToneTextClass(cfg.status)}>{cfg.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#5A635C]">Manajemen · Agent Registry (AH-00 s.d. AH-07)</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">
          AI Workforce Studio
        </h1>
        <p className="text-sm text-[#5A635C] mt-1 max-w-2xl">
          Delapan peran logis dalam arsitektur AMANHARINI AI Workforce. Empat peran inti aktif pada MVP (AH-00, AH-01, AH-02, AH-05); peran lain terjadwal bertahap.
        </p>
      </div>

      {loading ? (
        <div className="h-56 bg-[#EAE7DD] rounded-xl animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {agents.map((agent) => (
            <button
              key={agent.id}
              onClick={() => void openAgent(agent.id)}
              className="text-left p-5 rounded-xl border border-[#E3E8DF] bg-[#FAF9F5] hover:bg-[#F2F0E8]/70 transition-colors space-y-2.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono font-medium text-[#244536]">{agent.agentCode} · {agent.runtime}</span>
                <span className={getToneTextClass(agent.status)}>
                  {agent.status === 'ACTIVE' ? 'Aktif (MVP)' : 'Belum Operasional'}
                </span>
              </div>
              <h2 className="font-serif text-xl font-semibold text-[#2D332E]">{agent.name}</h2>
              <p className="text-xs text-[#5A635C] leading-relaxed line-clamp-2">{agent.mission}</p>
              <div className="pt-2 border-t border-[#E3E8DF] text-[11px] text-[#5A635C] flex items-center justify-between font-mono">
                <span>Config v{agent.activeConfig?.version ?? 1} · {agent.activeConfig?.knowledgePermissions.length ?? 0} KB</span>
                <span className="tabular-nums">{agent.jobCount} jobs</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface KnowledgeDocEnriched extends KnowledgeDocument {
  currentVersion: KnowledgeVersion | null;
  versionCount: number;
}

export function KnowledgeCenter({ user, onDataChanged }: { user: PublicUser; onDataChanged: () => void }) {
  const [docs, setDocs] = useState<KnowledgeDocEnriched[]>([]);
  const [selectedCollection, setSelectedCollection] = useState<string>('');
  const [selectedDetail, setSelectedDetail] = useState<{ document: KnowledgeDocument; versions: KnowledgeVersion[] } | null>(null);
  const [revLabel, setRevLabel] = useState('');
  const [revSummary, setRevSummary] = useState('');
  const [revBody, setRevBody] = useState('');
  const [showRevForm, setShowRevForm] = useState(false);
  const [showCreateDoc, setShowCreateDoc] = useState(false);
  const [newCollection, setNewCollection] = useState<KnowledgeCollectionCode>('KB-03');
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newAccessLevel, setNewAccessLevel] = useState<'INTERNAL' | 'RESTRICTED'>('INTERNAL');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canWrite = user.permissions.includes('knowledge:write');

  async function loadDocs() {
    const qs = selectedCollection ? `?collection=${selectedCollection}` : '';
    const res = await apiRequest<{ documents: KnowledgeDocEnriched[] }>(`/knowledge/documents${qs}`);
    setDocs(res.documents);
  }

  async function openDoc(id: string) {
    setShowRevForm(false);
    setError(null);
    const res = await apiRequest<{ document: KnowledgeDocument; versions: KnowledgeVersion[] }>(`/knowledge/documents/${id}`);
    setSelectedDetail(res);
    const latest = res.versions[0];
    setRevSummary(latest?.summary ?? '');
    setRevBody(latest?.body ?? '');
  }

  useEffect(() => {
    void loadDocs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCollection]);

  async function handleProposeRevision(e: FormEvent) {
    e.preventDefault();
    if (!selectedDetail) return;
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ version: KnowledgeVersion; approval: { approvalCode: string } }>(
        `/knowledge/documents/${selectedDetail.document.id}/versions`,
        {
          method: 'POST',
          body: JSON.stringify({
            versionLabel: revLabel || '1.1-draft',
            summary: revSummary,
            body: revBody,
          }),
        }
      );
      setShowRevForm(false);
      setRevLabel('');
      setNotice(`Usulan revisi (${res.version.versionLabel}) dikirim ke Approval Center (${res.approval.approvalCode}). Versi lama tetap berlaku sampai disetujui.`);
      await openDoc(selectedDetail.document.id);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengusulkan revisi.');
    }
  }

  async function handleCreateDoc(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ document: KnowledgeDocument }>('/knowledge/documents', {
        method: 'POST',
        body: JSON.stringify({
          collectionCode: newCollection,
          title: newTitle,
          summary: newSummary,
          body: newBody,
          accessLevel: newAccessLevel,
        }),
      });
      setShowCreateDoc(false);
      setNewTitle('');
      setNewSummary('');
      setNewBody('');
      setNotice(`Draft dokumen ${res.document.documentCode} dibuat dan diajukan ke Approval Center (GOVERNANCE).`);
      await loadDocs();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat dokumen baru.');
    }
  }

  if (selectedDetail) {
    const current = selectedDetail.versions.find((v) => v.id === selectedDetail.document.currentVersionId) ?? selectedDetail.versions[0];
    return (
      <div className="space-y-6">
        <button
          onClick={() => setSelectedDetail(null)}
          className="inline-flex items-center gap-1.5 text-xs text-[#5A635C] hover:text-[#2D332E] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Knowledge Center
        </button>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#5A635C]">
              {selectedDetail.document.documentCode} · Prioritas #{selectedDetail.document.priorityRank} · Versi aktif {selectedDetail.document.currentVersionLabel}
            </p>
            <h1 className="font-serif text-3xl font-medium text-[#2D332E] mt-1">{selectedDetail.document.title}</h1>
          </div>
          {canWrite && (
            <button
              onClick={() => setShowRevForm((v) => !v)}
              className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              {showRevForm ? 'Tutup Form Revisi' : 'Usulkan Revisi Versi Baru'}
            </button>
          )}
        </div>

        {notice && (
          <div className="px-4 py-3 rounded-lg bg-[#FAF9F5] border border-[#A8BDA8] text-xs text-[#244536]">{notice}</div>
        )}
        {error && (
          <div className="px-4 py-3 rounded-lg bg-[#F8EAE8] border border-[#E6C5C1] text-xs text-[#993A32]">{error}</div>
        )}

        {showRevForm && (
          <form onSubmit={handleProposeRevision} className="border border-[#E3E8DF] rounded-xl p-6 bg-[#F2F0E8]/60 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Usulan Perubahan Pengetahuan</h2>
            <p className="text-xs text-[#5A635C]">
              Perubahan konstitusi dan pedoman membutuhkan tinjauan dan persetujuan GOVERNANCE dari Owner.
            </p>
            <input
              required
              value={revLabel}
              onChange={(e) => setRevLabel(e.target.value)}
              placeholder="Label versi baru (contoh: 1.1-draft)"
              className="w-full sm:w-64 rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs"
            />
            <input
              required
              value={revSummary}
              onChange={(e) => setRevSummary(e.target.value)}
              placeholder="Ringkasan perubahan"
              className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={8}
              value={revBody}
              onChange={(e) => setRevBody(e.target.value)}
              className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] p-3 text-xs leading-relaxed"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#244536] text-[#FAF9F5] text-xs font-medium cursor-pointer">
              Kirim Usulan untuk Persetujuan
            </button>
          </form>
        )}

        <div className="border border-[#E3E8DF] rounded-xl p-6 bg-[#FAF9F5] space-y-4">
          <div className="text-xs text-[#5A635C] border-b border-[#E3E8DF] pb-3">
            Ringkasan: {current?.summary}
          </div>
          <pre className="text-sm text-[#2D332E] leading-relaxed whitespace-pre-wrap font-sans">{current?.body}</pre>
        </div>

        <div className="space-y-2.5">
          <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Riwayat Versi</h2>
          <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5] text-xs">
            {selectedDetail.versions.map((v) => (
              <div key={v.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div>
                  <span className="font-mono font-medium text-[#2D332E]">{v.versionLabel}</span>
                  <span className="text-[#5A635C]"> · {v.createdByLabel} · Hash </span>
                  <span className="font-mono text-[#5A635C]" title={v.contentHash}>
                    {v.contentHash.slice(0, 12)}
                  </span>
                </div>
                <span className={getToneTextClass(v.status)}>{v.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A635C]">Manajemen · KB-01 s.d. KB-08</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">
            Knowledge & Constitution Center
          </h1>
          <p className="text-sm text-[#5A635C] mt-1 max-w-2xl">
            Hierarki otoritas pengetahuan: 1. Product Constitution → 2. Kebijakan Privasi & Keamanan → 3. Brand Guidelines → 4. Editorial Guidelines → 5. Campaign Brief → 6. Task Instructions → 7. Agent Memory.
          </p>
        </div>
        {canWrite && (
          <button
            onClick={() => setShowCreateDoc(true)}
            className="px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            Dokumen Baru
          </button>
        )}
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-lg bg-[#FAF9F5] border border-[#A8BDA8] text-xs text-[#244536]">{notice}</div>
      )}
      {error && (
        <div className="px-4 py-3 rounded-lg bg-[#F8EAE8] border border-[#E6C5C1] text-xs text-[#993A32]">{error}</div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 pb-4 border-b border-[#E3E8DF]">
        <button
          onClick={() => setSelectedCollection('')}
          className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
            selectedCollection === '' ? 'bg-[#244536] text-[#FAF9F5]' : 'bg-[#F2F0E8] text-[#2D332E]'
          }`}
        >
          Semua Koleksi
        </button>
        {(Object.keys(KB_COLLECTION_NAMES) as KnowledgeCollectionCode[]).map((code) => (
          <button
            key={code}
            onClick={() => setSelectedCollection(code)}
            className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
              selectedCollection === code ? 'bg-[#244536] text-[#FAF9F5]' : 'bg-[#F2F0E8] text-[#2D332E]'
            }`}
          >
            {code}
          </button>
        ))}
      </div>

      <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5]">
        {docs.map((doc) => (
          <button
            key={doc.id}
            onClick={() => void openDoc(doc.id)}
            className="w-full text-left px-6 py-4 hover:bg-[#F2F0E8]/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono text-[#5A635C]">
                {doc.documentCode} · {doc.collectionName} · Prioritas #{doc.priorityRank} · v{doc.currentVersionLabel}
              </div>
              <div className="font-serif text-xl font-medium text-[#2D332E]">{doc.title}</div>
              <div className="text-xs text-[#5A635C] max-w-2xl">{doc.currentVersion?.summary}</div>
            </div>
            <span className={`text-xs shrink-0 ${getToneTextClass(doc.status)}`}>{doc.status}</span>
          </button>
        ))}
      </div>

      {showCreateDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D332E]/40 p-4">
          <form onSubmit={handleCreateDoc} className="bg-[#FAF9F5] border border-[#E3E8DF] rounded-xl max-w-lg w-full p-6 space-y-3">
            <h3 className="font-serif text-2xl font-semibold text-[#2D332E]">Dokumen Pengetahuan Baru</h3>
            <p className="text-xs text-[#5A635C]">
              Dokumen baru dibuat sebagai DRAFT dan memerlukan persetujuan GOVERNANCE sebelum berlaku aktif.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newCollection}
                onChange={(e) => setNewCollection(e.target.value as KnowledgeCollectionCode)}
                className="rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs"
              >
                {(Object.keys(KB_COLLECTION_NAMES) as KnowledgeCollectionCode[]).map((code) => (
                  <option key={code} value={code}>
                    {code} · {KB_COLLECTION_NAMES[code]}
                  </option>
                ))}
              </select>
              <select
                value={newAccessLevel}
                onChange={(e) => setNewAccessLevel(e.target.value as 'INTERNAL' | 'RESTRICTED')}
                className="rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs"
              >
                <option value="INTERNAL">INTERNAL</option>
                <option value="RESTRICTED">RESTRICTED</option>
              </select>
            </div>
            <input
              required
              minLength={3}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Judul dokumen"
              className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs"
            />
            <input
              required
              minLength={5}
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Ringkasan singkat dokumen"
              className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3 py-2 text-xs"
            />
            <textarea
              required
              minLength={20}
              rows={6}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Isi pedoman atau dokumen pengetahuan (minimal 20 karakter)..."
              className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] p-3 text-xs leading-relaxed"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateDoc(false)}
                className="px-4 py-2 rounded-lg border border-[#D4DACF] text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#244536] text-[#FAF9F5] text-xs font-medium cursor-pointer"
              >
                Ajukan Draft
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function WorkflowMonitor({ user, onDataChanged }: { user: PublicUser; onDataChanged: () => void }) {
  const [data, setData] = useState<{
    definitions: WorkflowDefinition[];
    runs: WorkflowRun[];
    outbox: OutboxEvent[];
  } | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const canDirect = user.permissions.includes('workforce:direct');

  async function load() {
    const [wfRes, jobRes] = await Promise.all([
      apiRequest<{ definitions: WorkflowDefinition[]; runs: WorkflowRun[]; outbox: OutboxEvent[] }>('/workflows'),
      apiRequest<{ jobs: Job[] }>('/jobs'),
    ]);
    setData(wfRes);
    setJobs(jobRes.jobs);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleRetry(jobId: string) {
    setNotice(null);
    try {
      const res = await apiRequest<{ job: Job }>(`/jobs/${jobId}/retry`, { method: 'POST' });
      setNotice(`Job ${res.job.jobCode} dijalankan ulang (${res.job.status}).`);
      await load();
      onDataChanged();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menjalankan ulang job.');
    }
  }

  async function handleCancel(jobId: string) {
    setNotice(null);
    try {
      const res = await apiRequest<{ job: Job }>(`/jobs/${jobId}/cancel`, { method: 'POST' });
      setNotice(`Job ${res.job.jobCode} dibatalkan (${res.job.status}).`);
      await load();
      onDataChanged();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal membatalkan job.');
    }
  }

  const activeJobs = jobs.filter((j) => j.status === 'QUEUED' || j.status === 'RUNNING');

  if (!data) return <div className="h-56 bg-[#EAE7DD] rounded-xl animate-pulse" />;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs text-[#5A635C]">Manajemen · Orkestrasi n8n & Riwayat Eksekusi</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">
          Workflow Monitor
        </h1>
        <p className="text-sm text-[#5A635C] mt-1 max-w-2xl">
          Workforce OS menyimpan business state; n8n mengorkestrasi eksekusi langkah demi langkah. Kedua status saling terhubung tetapi terpisah.
        </p>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-lg bg-[#FAF9F5] border border-[#A8BDA8] text-xs text-[#244536]">{notice}</div>
      )}

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Definisi Workflow (WF-01 s.d. WF-06)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.definitions.map((wf) => (
            <div key={wf.code} className="border border-[#E3E8DF] rounded-xl p-5 bg-[#FAF9F5] space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-medium text-[#244536]">{wf.code}</span>
                <span className={wf.mvpEnabled ? 'text-[#244536] font-medium' : 'text-[#5A635C]'}>
                  {wf.mvpEnabled ? 'Aktif (MVP)' : 'Tahap Lanjutan'}
                </span>
              </div>
              <div className="font-serif text-lg font-semibold text-[#2D332E]">{wf.name}</div>
              <p className="text-[#5A635C] leading-relaxed">{wf.description}</p>
              <div className="pt-2 border-t border-[#E3E8DF] text-[11px] text-[#5A635C]">
                Trigger: {wf.trigger} · Output: {wf.output}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Riwayat Eksekusi</h2>
        {data.runs.length === 0 ? (
          <div className="border border-dashed border-[#D4DACF] rounded-xl p-8 text-center text-xs text-[#5A635C]">
            Belum ada eksekusi workflow yang tercatat.
          </div>
        ) : (
          <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5]">
            {data.runs.map((run) => (
              <div key={run.id} className="p-5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-[#2D332E]">
                    {run.executionCode} · {run.workflowCode} ({run.jobCode}) · {run.mode}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={getToneTextClass(run.status)}>{run.status}</span>
                    <span className="font-mono tabular-nums text-[#5A635C]">{run.durationMs} ms</span>
                    <span className="font-mono text-[#5A635C]">{formatShortTimeId(run.startedAt)}</span>
                  </div>
                </div>
                <div className="text-[11px] text-[#5A635C] flex flex-wrap gap-x-4 gap-y-1">
                  {run.steps.map((st, idx) => (
                    <span key={idx}>
                      {idx + 1}. {st.name} ({st.durationMs}ms)
                    </span>
                  ))}
                </div>
                {run.errorMessage && <div className="text-[#993A32]">{run.errorMessage}</div>}
                {run.status === 'FAILED' && canDirect && (
                  <button
                    onClick={() => void handleRetry(run.jobId)}
                    className="px-3 py-1.5 rounded border border-[#244536] text-[#244536] text-xs cursor-pointer"
                  >
                    Ulangi Job
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {activeJobs.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Job Aktif & Antrean</h2>
          <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5] text-xs">
            {activeJobs.map((job) => (
              <div key={job.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="font-mono text-[#2D332E]">
                  {job.jobCode} · {job.assignedAgentCode} · {job.jobType}{' '}
                  <span className={`font-sans ml-2 ${getToneTextClass(job.status)}`}>
                    {JOB_STATUS_LABELS[job.status]}
                  </span>
                </div>
                {canDirect && (
                  <button
                    onClick={() => void handleCancel(job.id)}
                    className="px-3 py-1.5 rounded border border-[#E6C5C1] text-[#993A32] hover:bg-[#F8EAE8] text-xs cursor-pointer"
                  >
                    Batalkan Job
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {jobs.some((j) => j.status === 'FAILED') && (
        <div className="text-xs text-[#8A6118]">
          Terdapat job berstatus gagal. Gunakan tombol "Ulangi Job" di atas untuk menjalankan ulang secara terkendali.
        </div>
      )}

      {data.outbox.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-semibold text-[#2D332E]">Transactional Outbox</h2>
          <div className="border border-[#E3E8DF] rounded-xl divide-y divide-[#E3E8DF] bg-[#FAF9F5] text-xs font-mono">
            {data.outbox.slice(0, 8).map((ob) => (
              <div key={ob.id} className="px-4 py-2.5 flex items-center justify-between gap-4">
                <span className="text-[#2D332E]">{ob.eventType} · {ob.correlationId.slice(0, 8)}</span>
                <span className="text-[#5A635C]">
                  {ob.dispatchedAt ? `Terkirim ${formatDateTimeId(ob.dispatchedAt)}` : 'Menunggu'} · {ob.attempts} percobaan
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
