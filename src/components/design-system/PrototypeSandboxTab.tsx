import { useState, type CSSProperties } from 'react';
import { Check, Lock, Moon, Search, Sun } from 'lucide-react';
import { buildLogomarkSvg, buildNavIconSvg, NAV_ICON_SPECS } from '../../shared/brandAssets.ts';
import { GoodnessTreeSvg } from './GoodnessTreeSvg.tsx';
import {
  DEFAULT_ENTRIES,
  EXTRA_DOT_POSITIONS,
  REFLECTIONS_POOL,
  type GoodnessType,
  type PhoneScreen,
  type SandboxEntry,
} from './prototypeData.ts';

const BOTTOM_TABS = NAV_ICON_SPECS.filter(
  (s): s is typeof s & { id: PhoneScreen } =>
    s.id === 'today' || s.id === 'journal' || s.id === 'tree' || s.id === 'me'
);

const SCREEN_TITLES: Record<PhoneScreen, string> = {
  today: 'Selasa, 22 Des',
  journal: 'My Journal',
  tree: 'Goodness Tree',
  me: 'Me',
};

const GOODNESS_TYPES: Array<{ id: GoodnessType; label: string }> = [
  { id: 'diterima', label: 'Diterima' },
  { id: 'dilakukan', label: 'Dilakukan' },
  { id: 'disaksikan', label: 'Disaksikan' },
  { id: 'disadari', label: 'Disadari' },
];

export function PrototypeSandboxTab({ onNotify }: { onNotify: (msg: string) => void }) {
  const [phoneScreen, setPhoneScreen] = useState<PhoneScreen>('today');
  const [phoneMode, setPhoneMode] = useState<'auto' | 'light' | 'dark'>('auto');
  const [entries, setEntries] = useState<SandboxEntry[]>(DEFAULT_ENTRIES);
  const [draftText, setDraftText] = useState('');
  const [draftType, setDraftType] = useState<GoodnessType>('diterima');
  const [allowReflection, setAllowReflection] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTreeId, setSelectedTreeId] = useState<string>(DEFAULT_ENTRIES[0].id);
  const [continueTarget, setContinueTarget] = useState<SandboxEntry | null>(null);
  const [continueText, setContinueText] = useState('');
  const [settings, setSettings] = useState({
    companionEnabled: true,
    contextEnabled: true,
    gentleReminder: false,
  });

  const isPhoneDark =
    phoneMode === 'auto' ? phoneScreen === 'tree' || phoneScreen === 'me' : phoneMode === 'dark';

  const phonePalette: CSSProperties = (isPhoneDark
    ? {
        '--p-canvas': '#152822',
        '--p-surface': '#1E3A32',
        '--p-elevated': '#1A312A',
        '--p-text': '#F4F0E8',
        '--p-muted': '#A7B8AF',
        '--p-primary': '#D4A84F',
        '--p-primary-fg': '#152822',
        '--p-growth': '#7A9E8A',
        '--p-gold': '#E2BD6B',
        '--p-border': 'rgba(244, 240, 232, 0.12)',
      }
    : {
        '--p-canvas': '#F4F0E8',
        '--p-surface': '#ECE7DD',
        '--p-elevated': '#FAF8F3',
        '--p-text': '#2C3330',
        '--p-muted': '#5B6B64',
        '--p-primary': '#1E3A32',
        '--p-primary-fg': '#F4F0E8',
        '--p-growth': '#5B7A69',
        '--p-gold': '#D4A84F',
        '--p-border': 'rgba(44, 51, 48, 0.10)',
      }) as CSSProperties;

  const headerMarkSvg = buildLogomarkSvg({
    bg: null,
    ink: isPhoneDark ? '#F4F0E8' : '#1E3A32',
    gold: isPhoneDark ? '#E2BD6B' : '#D4A84F',
    pad: 12,
    size: 28,
    title: 'amanharini',
  });

  const voiceIconSvg = buildNavIconSvg(
    NAV_ICON_SPECS.find((s) => s.id === 'voice')!,
    { active: false, ink: isPhoneDark ? '#F4F0E8' : '#1E3A32' }
  );

  function handleSaveEntry() {
    const trimmed = draftText.trim();
    if (!trimmed) {
      onNotify('Tuliskan sedikit momen terlebih dahulu.');
      return;
    }
    const pos = EXTRA_DOT_POSITIONS[entries.length % EXTRA_DOT_POSITIONS.length];
    const willReflect = settings.companionEnabled && allowReflection;
    const next: SandboxEntry = {
      id: `e_${Date.now()}`,
      date: '22 Des',
      type: draftType,
      text: trimmed,
      reflection: willReflect ? REFLECTIONS_POOL[entries.length % REFLECTIONS_POOL.length] : null,
      continuations: [],
      dotPos: pos,
    };
    setEntries((prev) => [next, ...prev]);
    setSelectedTreeId(next.id);
    setDraftText('');
    onNotify('Catatan tersimpan di sandbox lokal.');
  }

  function handleAddContinuation() {
    if (!continueTarget || !continueText.trim()) return;
    const val = continueText.trim();
    setEntries((prev) =>
      prev.map((e) => (e.id === continueTarget.id ? { ...e, continuations: [...e.continuations, val] } : e))
    );
    setContinueTarget(null);
    setContinueText('');
    onNotify('Lanjutan catatan ditambahkan.');
  }

  function handleExportJson() {
    const payload = JSON.stringify({ product: 'amanharini', exportedAt: new Date().toISOString(), entries }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'amanharini_sandbox_catatan.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('Arsip sandbox diekspor ke JSON.');
  }

  const q = searchQuery.trim().toLowerCase();
  const filteredEntries = entries.filter(
    (e) =>
      !q ||
      e.text.toLowerCase().includes(q) ||
      (e.reflection && e.reflection.toLowerCase().includes(q)) ||
      e.continuations.some((c) => c.toLowerCase().includes(q))
  );
  const selectedTreeEntry = entries.find((e) => e.id === selectedTreeId) ?? entries[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 space-y-5">
        <div className="bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-3">
          <div className="text-[11px] uppercase tracking-wider font-medium text-[#5A635C]">Prinsip Utama Pengalaman</div>
          <h3 className="font-serif text-2xl text-[#2D332E] leading-snug">Ruang pribadi untuk menyadari kebaikan.</h3>
          <p className="text-xs text-[#5A635C] leading-relaxed">
            Uji langsung alur inti <strong>amanharini</strong>: simpan momen di <strong>Today</strong>, lanjutkan catatan di <strong>My Journal</strong>, sentuh titik cahaya di <strong>Goodness Tree</strong>, dan kelola privasi di <strong>Me</strong>.
          </p>
        </div>

        <div className="bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider font-medium text-[#5A635C]">Loncat ke Layar</span>
            <button
              type="button"
              onClick={() => setPhoneMode((m) => (m === 'auto' ? 'light' : m === 'light' ? 'dark' : 'auto'))}
              className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-[#E3E8DF] bg-[#FAF9F5] text-[#2D332E] cursor-pointer"
            >
              {isPhoneDark ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
              Mode: {phoneMode === 'auto' ? 'Otomatis' : phoneMode === 'light' ? 'Terang' : 'Gelap'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'today', title: 'Today', desc: 'Tulis & refleksi' },
                { id: 'journal', title: 'My Journal', desc: 'Arsip & lanjutan' },
                { id: 'tree', title: 'Goodness Tree', desc: 'Simbol perjalanan' },
                { id: 'me', title: 'Me', desc: 'Privasi & data' },
              ] as Array<{ id: PhoneScreen; title: string; desc: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPhoneScreen(item.id);
                  setContinueTarget(null);
                }}
                className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                  phoneScreen === item.id ? 'border-[#D4A84F] bg-[#FAF8F3]' : 'border-[#E3E8DF] bg-white hover:bg-[#FAF9F5]'
                }`}
              >
                <div className="text-xs font-semibold text-[#2D332E]">{item.title}</div>
                <div className="text-[11px] text-[#5A635C]">{item.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="pl-4 border-l-2 border-[#D4A84F] space-y-1.5">
          <p className="font-serif italic text-base text-[#2D332E]">“The interface should disappear; the experience should remain.”</p>
          <p className="text-xs text-[#5A635C]">Tanpa skor kebaikan, tanpa streak yang memicu rasa bersalah, dan tanpa pohon layu saat pengguna beristirahat.</p>
        </div>
      </div>

      <div className="lg:col-span-7 flex justify-center">
        <div
          style={phonePalette}
          className="w-full max-w-[390px] h-[740px] rounded-[42px] border-[8px] border-[#1C2421] bg-[var(--p-canvas)] text-[var(--p-text)] shadow-2xl overflow-hidden flex flex-col relative transition-colors duration-300"
        >
          <div className="px-7 pt-4 pb-2 flex items-center justify-between text-[11px] font-medium opacity-80 shrink-0">
            <span>09:41</span>
            <div className="w-24 h-5 rounded-full bg-black/90 mx-auto" />
            <span>5G</span>
          </div>

          <div className="px-6 pt-2 pb-3 flex items-center justify-between shrink-0 border-b" style={{ borderColor: 'var(--p-border)' }}>
            <div className="w-7 h-7 shrink-0 [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: headerMarkSvg }} />
            <span className="text-sm font-medium tracking-wide">{SCREEN_TITLES[phoneScreen]}</span>
            <button
              type="button"
              onClick={() => onNotify('Private by Default · Data hanya milikmu.')}
              aria-label="Status privasi"
              className="p-1.5 rounded-full opacity-75 hover:opacity-100 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {phoneScreen === 'today' && (
              <div className="space-y-6">
                <div className="text-center pt-1 space-y-1">
                  <h3 className="font-serif text-[32px] leading-[1.1] font-medium">Ruang hening<br />untuk hari ini.</h3>
                  <p className="text-xs" style={{ color: 'var(--p-muted)' }}>A little good, every day.</p>
                </div>
                <div className="rounded-3xl p-4 space-y-3 border" style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)' }}>
                  <textarea
                    id="sandbox-today-draft"
                    name="sandbox-today-draft"
                    rows={3}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    placeholder="Ada momen kecil apa yang ingin kamu simpan?"
                    className="w-full bg-transparent resize-none outline-none text-sm leading-relaxed placeholder:opacity-60"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {GOODNESS_TYPES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setDraftType(t.id)}
                        className="px-2.5 py-1 rounded-full text-[11px] border transition-colors cursor-pointer"
                        style={{
                          borderColor: draftType === t.id ? 'var(--p-primary)' : 'var(--p-border)',
                          backgroundColor: draftType === t.id ? 'var(--p-primary)' : 'transparent',
                          color: draftType === t.id ? 'var(--p-primary-fg)' : 'var(--p-muted)',
                        }}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <div className="pt-2.5 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--p-border)' }}>
                    <label className="flex items-center gap-2 text-[11px] cursor-pointer select-none" style={{ color: 'var(--p-muted)' }}>
                      <input
                        type="checkbox"
                        checked={allowReflection && settings.companionEnabled}
                        disabled={!settings.companionEnabled}
                        onChange={(e) => setAllowReflection(e.target.checked)}
                        className="accent-[#5B7A69]"
                      />
                      <span>{settings.companionEnabled ? 'Minta refleksi lembut' : 'AI dinonaktifkan di Me'}</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onNotify('Simulasi input suara (Voice-to-Text) siap di Env A.')}
                        aria-label="Rekam suara"
                        className="p-2 rounded-full border transition-opacity hover:opacity-80 cursor-pointer"
                        style={{ borderColor: 'var(--p-border)', color: 'var(--p-text)' }}
                      >
                        <div className="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: voiceIconSvg }} />
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveEntry}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium cursor-pointer"
                        style={{ backgroundColor: 'var(--p-primary)', color: 'var(--p-primary-fg)' }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Simpan
                      </button>
                    </div>
                  </div>
                </div>
                {entries[0] && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--p-muted)' }}>
                      <span>Catatan terakhir · {entries[0].date}</span>
                      <span className="capitalize">{entries[0].type}</span>
                    </div>
                    <p className="text-[14.5px] leading-relaxed">{entries[0].text}</p>
                    {entries[0].reflection ? (
                      <div className="pl-3.5 flex items-start justify-between gap-2" style={{ borderLeft: '2px solid var(--p-growth)' }}>
                        <p className="font-serif italic text-[18px] leading-snug opacity-90">{entries[0].reflection}</p>
                        <span className="w-2 h-2 rounded-full shrink-0 mt-2" style={{ backgroundColor: 'var(--p-gold)' }} />
                      </div>
                    ) : (
                      <p className="text-[11px] italic" style={{ color: 'var(--p-muted)' }}>Disimpan dalam hening tanpa tanggapan AI.</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {phoneScreen === 'journal' && (
              <div className="space-y-4">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--p-muted)' }} />
                  <input
                    id="sandbox-journal-search"
                    name="sandbox-journal-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari momen atau kata..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-full text-sm outline-none border"
                    style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)', color: 'var(--p-text)' }}
                  />
                </div>
                <div className="text-[11px] uppercase tracking-widest" style={{ color: 'var(--p-muted)' }}>Desember 2026</div>
                <div className="space-y-3">
                  {filteredEntries.map((e) => (
                    <article key={e.id} className="rounded-2xl p-4 space-y-2.5 border" style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)' }}>
                      <div className="flex items-center justify-between text-xs" style={{ color: 'var(--p-muted)' }}>
                        <span>{e.date}</span>
                        <span className="capitalize flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--p-gold)' }} />
                          {e.type}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed">{e.text}</p>
                      {e.continuations.length > 0 && (
                        <div className="space-y-1 pl-3 border-l" style={{ borderColor: 'var(--p-border)', color: 'var(--p-muted)' }}>
                          {e.continuations.map((c, idx) => <p key={idx} className="text-xs leading-relaxed">{c}</p>)}
                        </div>
                      )}
                      {e.reflection && (
                        <div className="pl-3.5" style={{ borderLeft: '2px solid var(--p-growth)' }}>
                          <p className="font-serif italic text-[17px] leading-snug opacity-90">{e.reflection}</p>
                        </div>
                      )}
                      <div className="pt-1 flex items-center justify-between">
                        <span className="text-[11px]" style={{ color: 'var(--p-muted)' }}>
                          {e.continuations.length > 0 ? `Dilanjutkan · ${e.continuations.length} catatan` : 'Catatan tunggal'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setContinueTarget(e);
                            setContinueText('');
                          }}
                          className="text-[11px] font-medium px-2.5 py-1 rounded-full border cursor-pointer"
                          style={{ borderColor: 'var(--p-border)' }}
                        >
                          + Lanjutkan
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {phoneScreen === 'tree' && (
              <div className="flex flex-col items-center space-y-4">
                <div className="w-full max-w-[270px] aspect-square">
                  <GoodnessTreeSvg entries={entries} selectedId={selectedTreeEntry?.id} onSelect={setSelectedTreeId} />
                </div>
                <div className="text-center space-y-1 px-2">
                  <p className="font-serif italic text-[20px] leading-snug">Setiap hal kecil yang kamu perhatikan punya tempatnya.</p>
                  <p className="text-[11px]" style={{ color: 'var(--p-muted)' }}>Jejak perjalanan simbolis. Ketuk atau fokuskan titik cahaya untuk mengenang.</p>
                </div>
                {selectedTreeEntry && (
                  <div className="w-full rounded-2xl p-3.5 border space-y-1.5" style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)' }}>
                    <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--p-muted)' }}>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--p-gold)' }} />
                        {selectedTreeEntry.date}
                      </span>
                      <span className="capitalize">{selectedTreeEntry.type}</span>
                    </div>
                    <p className="text-xs leading-relaxed">{selectedTreeEntry.text}</p>
                  </div>
                )}
              </div>
            )}

            {phoneScreen === 'me' && (
              <div className="space-y-5">
                <div className="text-center pt-1 space-y-1">
                  <h3 className="font-serif text-[30px] font-medium">Ruang Pribadimu</h3>
                  <p className="text-xs" style={{ color: 'var(--p-muted)' }}>Semua catatan bersifat privat secara default.</p>
                </div>
                <div className="space-y-2">
                  <div className="text-[11px] uppercase tracking-wider px-1" style={{ color: 'var(--p-muted)' }}>Privasi &amp; Kendali</div>
                  <div className="rounded-2xl border divide-y overflow-hidden" style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)' }}>
                    {(
                      [
                        { key: 'companionEnabled', title: 'Akses Thoughtful Companion', desc: 'Izinkan AI menawarkan refleksi lembut' },
                        { key: 'contextEnabled', title: 'Konteks Riwayat Catatan', desc: 'Hubungkan dengan catatan sebelumnya' },
                        { key: 'gentleReminder', title: 'Pengingat Lembut', desc: 'Opsional, tanpa rasa bersalah' },
                      ] as Array<{ key: keyof typeof settings; title: string; desc: string }>
                    ).map((item) => {
                      const checked = settings[item.key];
                      return (
                        <div key={item.key} className="px-4 py-3 flex items-center justify-between gap-3" style={{ borderColor: 'var(--p-border)' }}>
                          <div>
                            <div className="text-xs font-medium">{item.title}</div>
                            <div className="text-[11px]" style={{ color: 'var(--p-muted)' }}>{item.desc}</div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={checked}
                            onClick={() => {
                              setSettings((prev) => ({ ...prev, [item.key]: !prev[item.key] }));
                              onNotify(`${item.title} ${!checked ? 'diaktifkan' : 'dinonaktifkan'}.`);
                            }}
                            className="w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0"
                            style={{ backgroundColor: checked ? 'var(--p-gold)' : 'rgba(122,158,138,0.28)' }}
                          >
                            <div className={`w-5 h-5 rounded-full bg-[#FAF8F3] transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-[11px] uppercase tracking-wider px-1" style={{ color: 'var(--p-muted)' }}>Data Milikmu (Pasal 15.2)</div>
                  <div className="rounded-2xl border divide-y overflow-hidden" style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)' }}>
                    <button type="button" onClick={handleExportJson} className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-medium cursor-pointer">
                      <span>Ekspor Semua Catatan (JSON)</span>
                      <span style={{ color: 'var(--p-muted)' }}>›</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEntries(DEFAULT_ENTRIES);
                        setSelectedTreeId(DEFAULT_ENTRIES[0].id);
                        onNotify('Data sandbox dikembalikan ke contoh awal.');
                      }}
                      className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-medium cursor-pointer"
                      style={{ borderColor: 'var(--p-border)' }}
                    >
                      <span>Reset Data Sandbox Demo</span>
                      <span style={{ color: 'var(--p-muted)' }}>›</span>
                    </button>
                  </div>
                  <p className="text-[10px] px-1 leading-relaxed" style={{ color: 'var(--p-muted)' }}>
                    Catatan kontrak Env A: implementasi produksi wajib menyediakan kontrol Edit &amp; Hapus catatan permanen.
                  </p>
                </div>
              </div>
            )}
          </div>

          <nav className="px-4 py-2.5 border-t flex items-center justify-around shrink-0" style={{ borderColor: 'var(--p-border)', backgroundColor: 'var(--p-canvas)' }} aria-label="Navigasi prototipe Env A">
            {BOTTOM_TABS.map((spec) => {
              const isActive = phoneScreen === spec.id;
              const svg = buildNavIconSvg(spec, {
                active: isActive,
                ink: isPhoneDark ? (isActive ? '#F4F0E8' : '#A7B8AF') : isActive ? '#1E3A32' : '#5B6B64',
                gold: isPhoneDark ? '#E2BD6B' : '#D4A84F',
              });
              return (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => {
                    setPhoneScreen(spec.id);
                    setContinueTarget(null);
                  }}
                  className="flex flex-col items-center gap-1 px-4 py-1 cursor-pointer transition-opacity"
                  style={{ opacity: isActive ? 1 : 0.72, color: isActive ? 'var(--p-text)' : 'var(--p-muted)' }}
                >
                  <div className="w-5 h-5 [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: svg }} />
                  <span className="text-[10px] font-medium tracking-wide">{spec.label}</span>
                </button>
              );
            })}
          </nav>

          {continueTarget && (
            <div className="absolute inset-0 z-20 flex items-end justify-center p-4 bg-black/55 backdrop-blur-xs">
              <div className="w-full rounded-3xl p-5 space-y-3 border" style={{ backgroundColor: 'var(--p-canvas)', borderColor: 'var(--p-border)', color: 'var(--p-text)' }}>
                <div className="text-xs" style={{ color: 'var(--p-muted)' }}>Lanjutkan catatan · {continueTarget.date}</div>
                <p className="text-xs line-clamp-2">“{continueTarget.text}”</p>
                <textarea
                  rows={3}
                  value={continueText}
                  onChange={(e) => setContinueText(e.target.value)}
                  placeholder="Tambahkan pemikiran baru yang tumbuh dari pengalaman ini..."
                  className="w-full p-3 rounded-2xl text-xs outline-none resize-none border"
                  style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)', color: 'var(--p-text)' }}
                />
                <div className="flex items-center justify-end gap-2">
                  <button type="button" onClick={() => setContinueTarget(null)} className="px-3 py-1.5 rounded-full text-xs cursor-pointer" style={{ color: 'var(--p-muted)' }}>Batal</button>
                  <button type="button" onClick={handleAddContinuation} className="px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer" style={{ backgroundColor: 'var(--p-primary)', color: 'var(--p-primary-fg)' }}>Simpan lanjutan</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
