import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Play, Plus, Send } from 'lucide-react';
import type { ContentItem, Conversation, ConversationMessage, Job, PublicUser } from '../shared/contracts.ts';
import { apiRequest, formatShortTimeId, type ViewId } from '../lib/api.ts';

interface AskWorkforceProps {
  user: PublicUser;
  onNavigate: (view: ViewId, context?: { contentId?: string }) => void;
  onDataChanged: () => void;
}

const EXAMPLE_PROMPTS = [
  'Buatkan lima ide konten Little Goodness yang sederhana dan tidak menggurui.',
  'Lakukan riset pengalaman manusia tentang kebaikan yang baru disadari kemudian.',
  'Buatkan draft naskah video pendek tentang Goodness We Witness.',
  'Cek status pekerjaan dan ringkas persetujuan yang sedang menunggu.',
];

export function AskWorkforce({ user, onNavigate, onDataChanged }: AskWorkforceProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [contents, setContents] = useState<ContentItem[]>([]);
  const [selectedContentId, setSelectedContentId] = useState<string>('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [executingMsgId, setExecutingMsgId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canDirect = user.permissions.includes('workforce:direct');

  async function loadConversations(selectId?: string) {
    try {
      const [convRes, cntRes] = await Promise.all([
        apiRequest<{ conversations: Conversation[] }>('/conversations'),
        apiRequest<{ contents: ContentItem[] }>('/contents'),
      ]);
      setConversations(convRes.conversations);
      setContents(cntRes.contents);
      const targetId = selectId ?? activeConv?.id ?? convRes.conversations[0]?.id;
      if (targetId) {
        const detail = await apiRequest<{ conversation: Conversation; messages: ConversationMessage[] }>(
          `/conversations/${targetId}`
        );
        setActiveConv(detail.conversation);
        setMessages(detail.messages);
      } else {
        setActiveConv(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat percakapan.');
    }
  }

  useEffect(() => {
    void loadConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleNewConversation() {
    if (!canDirect) return;
    setError(null);
    try {
      const res = await apiRequest<{ conversation: Conversation }>('/conversations', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Percakapan Baru',
          linkedContentId: selectedContentId || null,
        }),
      });
      await loadConversations(res.conversation.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat percakapan.');
    }
  }

  async function handleSelectConversation(id: string) {
    setError(null);
    const detail = await apiRequest<{ conversation: Conversation; messages: ConversationMessage[] }>(
      `/conversations/${id}`
    );
    setActiveConv(detail.conversation);
    setMessages(detail.messages);
  }

  async function sendInstruction(text: string) {
    if (!text.trim() || !canDirect) return;
    setSending(true);
    setError(null);
    try {
      let targetConv = activeConv;
      if (!targetConv) {
        const created = await apiRequest<{ conversation: Conversation }>('/conversations', {
          method: 'POST',
          body: JSON.stringify({
            title: text.slice(0, 64),
            linkedContentId: selectedContentId || null,
          }),
        });
        targetConv = created.conversation;
      }
      await apiRequest(`/conversations/${targetConv.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: text.trim() }),
      });
      setInput('');
      await loadConversations(targetConv.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim instruksi.');
    } finally {
      setSending(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await sendInstruction(input);
  }

  async function handleExecutePlan(messageId: string) {
    if (!activeConv) return;
    setExecutingMsgId(messageId);
    setError(null);
    try {
      await apiRequest<{ job: Job }>(`/conversations/${activeConv.id}/execute-plan`, {
        method: 'POST',
        body: JSON.stringify({ messageId }),
      });
      await loadConversations(activeConv.id);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menjalankan rencana job.');
    } finally {
      setExecutingMsgId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A635C]">Ruang Kerja Utama · AH-00 Workforce Coordinator</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2D332E] mt-1">
            Ask Your Workforce
          </h1>
          <p className="text-sm text-[#5A635C] mt-1 max-w-2xl">
            Berikan arahan dalam bahasa alami. Coordinator menyusun rencana job terstruktur dan memvalidasi izin sebelum eksekusi melalui n8n dan Hermes.
          </p>
        </div>
        {canDirect && (
          <button
            onClick={() => void handleNewConversation()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Percakapan Baru
          </button>
        )}
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-[#F8EAE8] border border-[#E6C5C1] text-xs text-[#993A32]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#E3E8DF] rounded-xl bg-[#FAF9F5] overflow-hidden min-h-[600px]">
        {/* Conversation List */}
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[#E3E8DF] bg-[#F2F0E8]/60 flex flex-col">
          <div className="p-4 border-b border-[#E3E8DF] space-y-2">
            <label className="block text-[11px] font-medium text-[#5A635C]">
              Tautkan Konteks Konten (Opsional)
            </label>
            <select
              value={selectedContentId}
              onChange={(e) => setSelectedContentId(e.target.value)}
              className="w-full rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#2D332E]"
            >
              <option value="">Tanpa konten spesifik</option>
              {contents.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.contentCode} — {c.title.slice(0, 32)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[#E3E8DF]">
            {conversations.length === 0 ? (
              <div className="p-5 text-xs text-[#5A635C]">
                Belum ada riwayat percakapan. Kirim instruksi pertama untuk memulai.
              </div>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => void handleSelectConversation(conv.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    activeConv?.id === conv.id ? 'bg-[#EAE7DD]' : 'hover:bg-[#EAE7DD]/50'
                  }`}
                >
                  <div className="text-xs font-medium text-[#2D332E] truncate">{conv.title}</div>
                  <div className="text-[11px] text-[#5A635C] mt-1 font-mono">
                    {conv.linkedContentCode ? `${conv.linkedContentCode} · ` : ''}
                    <span className="font-sans">{formatShortTimeId(conv.updatedAt)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Chat Workspace */}
        <section className="lg:col-span-9 flex flex-col justify-between">
          <div className="px-6 py-3.5 border-b border-[#E3E8DF] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A635C]">
            <div>
              Konteks:{' '}
              <span className="text-[#2D332E] font-medium">
                {activeConv?.linkedContentCode
                  ? `Konten ${activeConv.linkedContentCode}`
                  : 'Ruang Kerja Kreatif Umum'}
              </span>{' '}
              · Konstitusi v1.0
            </div>
            <div>Jalankan rencana hanya setelah persetujuan Anda</div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6 max-h-[480px]">
            {messages.length === 0 ? (
              <div className="py-10 max-w-xl mx-auto space-y-5 text-center">
                <h2 className="font-serif text-2xl font-medium text-[#2D332E]">
                  Apa yang ingin Anda kerjakan bersama AI Workforce hari ini?
                </h2>
                <p className="text-xs text-[#5A635C] leading-relaxed">
                  Instruksi akan dipetakan menjadi rencana job yang terukur dan diawasi oleh kontrol izin backend. Tidak ada tindakan yang melewati approval manusia.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left pt-2">
                  {EXAMPLE_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      disabled={!canDirect || sending}
                      onClick={() => void sendInstruction(prompt)}
                      className="p-3.5 rounded-lg border border-[#E3E8DF] hover:border-[#A8BDA8] hover:bg-[#F2F0E8]/60 text-xs text-[#2D332E] leading-relaxed transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'USER';
                return (
                  <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-2xl w-full sm:w-auto rounded-xl px-5 py-4 space-y-3 border ${
                        isUser
                          ? 'bg-[#244536] text-[#FAF9F5] border-[#244536]'
                          : 'bg-[#F2F0E8]/70 text-[#2D332E] border-[#E3E8DF]'
                      }`}
                    >
                      <div className={`text-[11px] flex items-center gap-2 ${isUser ? 'text-[#DCE5DC]' : 'text-[#5A635C]'}`}>
                        <span className="font-medium">{msg.createdByLabel}</span>
                        <span>·</span>
                        <span className="font-mono">{formatShortTimeId(msg.createdAt)}</span>
                        {msg.executionMode && (
                          <>
                            <span>·</span>
                            <span>{msg.executionMode}</span>
                          </>
                        )}
                      </div>
                      <div className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</div>

                      {/* Structured Job Proposal Plan */}
                      {msg.proposedPlan && (
                        <div className="mt-3 pt-3 border-t border-[#D4DACF] space-y-3 text-xs text-[#2D332E]">
                          <div className="font-medium text-[#244536]">Rencana Job Terstruktur</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[12px]">
                            <div>
                              <span className="text-[#5A635C]">Jenis Job:</span>{' '}
                              <span className="font-mono">{msg.proposedPlan.jobType}</span>
                            </div>
                            <div>
                              <span className="text-[#5A635C]">Workflow:</span>{' '}
                              <span className="font-mono">{msg.proposedPlan.workflowCode}</span>
                            </div>
                            <div>
                              <span className="text-[#5A635C]">Agent Pelaksana:</span>{' '}
                              <span className="font-mono">{msg.proposedPlan.supportingAgents.join(' → ')}</span>
                            </div>
                            <div>
                              <span className="text-[#5A635C]">Knowledge:</span>{' '}
                              <span className="font-mono">{msg.proposedPlan.knowledgeUsed.join(', ')}</span>
                            </div>
                          </div>
                          <div className="text-[12px] text-[#5A635C]">
                            Output: <span className="text-[#2D332E]">{msg.proposedPlan.expectedOutput}</span>
                          </div>
                          <div className="text-[12px] text-[#5A635C]">
                            Persetujuan: <span className="text-[#2D332E]">{msg.proposedPlan.approvalRequired}</span>
                          </div>
                          <div className="text-[11px] text-[#244536]">
                            {msg.proposedPlan.permissionNote}
                          </div>

                          <div className="pt-1 flex flex-wrap items-center gap-3">
                            {msg.proposedPlan.executedJobCode ? (
                              <span className="font-mono text-xs text-[#244536] font-medium">
                                Dijalankan sebagai {msg.proposedPlan.executedJobCode}
                              </span>
                            ) : (
                              <button
                                disabled={msg.proposedPlan.permissionCheck !== 'ALLOWED' || executingMsgId === msg.id}
                                onClick={() => void handleExecutePlan(msg.id)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-50"
                              >
                                <Play className="w-3.5 h-3.5" />
                                {executingMsgId === msg.id ? 'Menjalankan...' : 'Jalankan Job'}
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {(msg.linkedJobCode || msg.linkedContentCode) && (
                        <div className="pt-2 border-t border-[#D4DACF] flex flex-wrap items-center gap-4 text-xs">
                          {msg.linkedJobCode && (
                            <button
                              onClick={() => onNavigate('workflows')}
                              className="inline-flex items-center gap-1 text-[#244536] hover:underline font-mono cursor-pointer"
                            >
                              {msg.linkedJobCode}
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                          {msg.linkedContentCode && (
                            <button
                              onClick={() => onNavigate('creative')}
                              className="inline-flex items-center gap-1 text-[#244536] hover:underline cursor-pointer"
                            >
                              Buka {msg.linkedContentCode}
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-4 border-t border-[#E3E8DF] flex items-end gap-3 bg-[#FAF9F5]">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={!canDirect || sending}
              placeholder={
                canDirect
                  ? 'Tulis arahan Anda di sini... (contoh: Buatkan 5 ide konten Little Goodness yang hangat)'
                  : 'Peran Anda bersifat baca saja dan tidak dapat mengirim instruksi eksekusi.'
              }
              className="flex-1 resize-none rounded-lg border border-[#D4DACF] bg-[#FAF9F5] px-3.5 py-2.5 text-sm text-[#2D332E] focus:outline-none focus:border-[#244536] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!canDirect || sending || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#244536] hover:bg-[#1B362A] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              {sending ? 'Mengirim...' : 'Kirim'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
