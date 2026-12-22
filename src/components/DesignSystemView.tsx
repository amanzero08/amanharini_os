import { useState, type CSSProperties } from 'react';
import { BookOpen, Check, Copy, Download, Lock, Moon, Search, ShieldCheck, Sun } from 'lucide-react';
import {
  buildLogomarkSvg,
  buildNavIconSvg,
  buildOgSvg,
  CSS_TOKENS_TEXT,
  DESIGN_SWATCHES,
  downloadSvgAsset,
  exportPngAsset,
  HORIZONTAL_ASSETS,
  LOGOMARK_ASSETS,
  NAV_ICON_SPECS,
  STACKED_ASSETS,
  TW_CONFIG_TEXT,
  type BrandAssetItem,
} from '../shared/brandAssets.ts';
import type { ViewId } from '../lib/api.ts';

type DesignTab = 'prototype' | 'system' | 'tokens';
type PhoneScreen = 'today' | 'journal' | 'tree' | 'me';
type GoodnessType = 'diterima' | 'dilakukan' | 'disaksikan' | 'disadari';

interface SandboxEntry {
  id: string;
  date: string;
  type: GoodnessType;
  text: string;
  reflection: string | null;
  continuations: string[];
  dotPos: { cx: number; cy: number };
}

const DEFAULT_ENTRIES: SandboxEntry[] = [
  {
    id: 'e1',
    date: '22 Des',
    type: 'diterima',
    text: 'Tadi sore rekan kerja mendengarkan ceritaku tanpa terburu-buru.',
    reflection: 'Didengarkan dengan utuh sering kali jadi kebaikan yang paling terasa.',
    continuations: ['Aku jadi sadar aku juga ingin lebih hadir waktu orang lain bercerita.'],
    dotPos: { cx: 196, cy: 108 },
  },
  {
    id: 'e2',
    date: '19 Des',
    type: 'diterima',
    text: 'Ibu menelepon hanya untuk memastikan aku sudah makan malam.',
    reflection: 'Perhatian sederhana yang tetap hangat.',
    continuations: [],
    dotPos: { cx: 116, cy: 126 },
  },
  {
    id: 'e3',
    date: '14 Des',
    type: 'disaksikan',
    text: 'Melihat petugas parkir membantu seorang nenek menyeberang saat gerimis mulai turun.',
    reflection: 'Kebaikan sering tumbuh paling tulus di sela rutinitas yang sibuk.',
    continuations: [],
    dotPos: { cx: 228, cy: 146 },
  },
  {
    id: 'e4',
    date: '8 Des',
    type: 'disadari',
    text: 'Ternyata kegagalan proyek bulan lalu mengajariku cara berhenti dan menyusun ulang prioritas dengan lebih tenang.',
    reflection: 'Beberapa makna memang baru terlihat setelah kita memberi waktu pada diri sendiri.',
    continuations: [],
    dotPos: { cx: 148, cy: 92 },
  },
  {
    id: 'e5',
    date: '2 Des',
    type: 'dilakukan',
    text: 'Mengalah di antrean pagi agar seorang ayah dengan anaknya bisa lebih cepat sampai.',
    reflection: null,
    continuations: [],
    dotPos: { cx: 92, cy: 158 },
  },
];

const REFLECTIONS_POOL = [
  'Hal kecil seperti ini layak punya tempat untuk diingat kembali.',
  'Terima kasih sudah berhenti sejenak dan menyimpannya untuk dirimu sendiri.',
  'Mungkin momen ini akan terasa lebih hangat saat kamu membacanya lagi nanti.',
  'Ada ketulusan yang tenang dalam apa yang baru saja kamu perhatikan.',
  'Tidak setiap perasaan perlu disimpulkan sekarang — cukup diakui bahwa ia hadir.',
];

const EXTRA_DOT_POSITIONS = [
  { cx: 164, cy: 64 },
  { cx: 212, cy: 86 },
  { cx: 106, cy: 96 },
  { cx: 242, cy: 122 },
  { cx: 134, cy: 158 },
  { cx: 192, cy: 166 },
  { cx: 170, cy: 118 },
  { cx: 82, cy: 130 },
];

const TREE_LEAVES: Array<[number, number, number, number, 'text' | 'growth', number]> = [
  [156, 60, -28, 0.92, 'text', 0.72],
  [163, 56, 12, 1.0, 'text', 0.78],
  [170, 62, 42, 0.85, 'growth', 0.72],
  [151, 78, -58, 0.82, 'growth', 0.68],
  [169, 78, 56, 0.84, 'text', 0.66],
  [136, 70, -18, 0.88, 'text', 0.72],
  [128, 76, -56, 0.94, 'text', 0.76],
  [118, 86, -84, 0.86, 'growth', 0.7],
  [110, 102, -46, 0.92, 'text', 0.72],
  [88, 104, -38, 0.9, 'text', 0.7],
  [78, 116, -72, 0.92, 'text', 0.72],
  [70, 130, -102, 0.86, 'growth', 0.66],
  [96, 128, -58, 0.82, 'growth', 0.66],
  [72, 148, -108, 0.88, 'text', 0.68],
  [108, 146, -158, 0.78, 'growth', 0.62],
  [96, 166, -116, 0.8, 'text', 0.62],
  [186, 68, 22, 0.88, 'text', 0.72],
  [196, 76, 58, 0.92, 'text', 0.76],
  [206, 86, 86, 0.86, 'growth', 0.7],
  [214, 100, 48, 0.9, 'text', 0.72],
  [232, 104, 38, 0.9, 'text', 0.7],
  [244, 118, 72, 0.92, 'text', 0.72],
  [252, 132, 102, 0.84, 'growth', 0.66],
  [250, 150, 108, 0.86, 'text', 0.68],
  [210, 148, 156, 0.76, 'growth', 0.62],
  [224, 168, 118, 0.78, 'text', 0.62],
];

const AMBIENT_ORBS: Array<[number, number, number]> = [
  [140, 82, 2.2],
  [204, 88, 2.4],
  [176, 100, 1.9],
  [98, 118, 2.2],
  [236, 132, 2.3],
  [136, 138, 2.0],
  [188, 146, 2.2],
  [160, 124, 2.0],
];

interface DesignSystemViewProps {
  onNavigate: (view: ViewId) => void;
}

export function DesignSystemView({ onNavigate }: DesignSystemViewProps) {
  const [activeTab, setActiveTab] = useState<DesignTab>('prototype');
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
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [simNav, setSimNav] = useState<PhoneScreen>('today');
  const [toast, setToast] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }

  function copyText(text: string, label: string) {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).then(() => notify(label));
    } else {
      notify(label);
    }
  }

  const isPhoneDark =
    phoneMode === 'auto' ? phoneScreen === 'tree' || phoneScreen === 'me' : phoneMode === 'dark';

  const phonePalette: CSSProperties = isPhoneDark
    ? ({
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
      } as CSSProperties)
    : ({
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
      } as CSSProperties);

  const phoneHeaderTitle: Record<PhoneScreen, string> = {
    today: 'Selasa, 22 Des',
    journal: 'My Journal',
    tree: 'Goodness Tree',
    me: 'Me',
  };

  function handleSaveEntry() {
    const trimmed = draftText.trim();
    if (!trimmed) {
      notify('Tuliskan sedikit momen terlebih dahulu.');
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
    notify('Catatan tersimpan di sandbox lokal.');
  }

  function handleAddContinuation() {
    if (!continueTarget) return;
    const trimmed = continueText.trim();
    if (!trimmed) return;
    setEntries((prev) =>
      prev.map((e) =>
        e.id === continueTarget.id ? { ...e, continuations: [...e.continuations, trimmed] } : e
      )
    );
    setContinueTarget(null);
    setContinueText('');
    notify('Lanjutan catatan ditambahkan.');
  }

  function handleExportSandboxJson() {
    const payload = JSON.stringify(
      { product: 'amanharini', exportedAt: new Date().toISOString(), entries },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'amanharini_sandbox_catatan.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('Arsip sandbox diekspor ke JSON.');
  }

  const headerMarkSvg = buildLogomarkSvg({
    bg: null,
    ink: isPhoneDark ? '#F4F0E8' : '#1E3A32',
    gold: isPhoneDark ? '#E2BD6B' : '#D4A84F',
    pad: 12,
    size: 28,
    title: 'amanharini',
  });

  const filteredEntries = entries.filter((e) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      e.text.toLowerCase().includes(q) ||
      (e.reflection && e.reflection.toLowerCase().includes(q)) ||
      e.continuations.some((c) => c.toLowerCase().includes(q))
    );
  });

  const selectedTreeEntry = entries.find((e) => e.id === selectedTreeId) ?? entries[0];
  const ogSvg = buildOgSvg();
  const favSvg = buildLogomarkSvg({
    bg: '#1E3A32',
    ink: '#F4F0E8',
    gold: '#D4A84F',
    pad: 34,
    size: 64,
    title: 'amanharini favicon',
  });
  const storeIconDark = buildLogomarkSvg({
    bg: '#1E3A32',
    ink: '#F4F0E8',
    gold: '#D4A84F',
    pad: 52,
    size: 1024,
    title: 'amanharini app icon',
  });
  const storeIconLight = buildLogomarkSvg({
    bg: '#F4F0E8',
    ink: '#1E3A32',
    gold: '#D4A84F',
    pad: 52,
    size: 512,
    title: 'amanharini app icon light',
  });

  return (
    <div className="space-y-6">
      {/* Top Banner & Alignment Notice */}
      <div className="bg-white border border-[#E3E8DF] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#EDF3EE] text-[#244536]">
              <ShieldCheck className="w-3.5 h-3.5" />
              AMANHARINI Design System v1.0
            </span>
            <span className="text-xs text-[#5A635C]">Modern Organic Minimalism · Env A Reference</span>
          </div>
          <h2 className="text-lg font-semibold text-[#2D332E]">
            Rujukan Visual, Prototipe &amp; Brand Assets Resmi
          </h2>
          <p className="text-xs text-[#5A635C] max-w-2xl">
            Acuan tunggal bagi tim pengembang aplikasi konsumen (Env A) dan AI Workforce (Env B/C). Prototipe di bawah menggunakan{' '}
            <strong>data simulasi terisolasi</strong> (tanpa akses ke data jurnal pengguna asli).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('knowledge')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[#E3E8DF] bg-[#FAF9F5] text-[#244536] hover:bg-[#F2F0E8] transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Lihat KB-02-002 di Knowledge Center
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-[#ECE7DD]/70 border border-[#E3E8DF]">
        {(
          [
            { id: 'prototype', label: 'Prototipe Interaktif (Env A)' },
            { id: 'system', label: 'Design System & Brand Assets' },
            { id: 'tokens', label: 'Token CSS & Tailwind' },
          ] as Array<{ id: DesignTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#1E3A32] text-[#F4F0E8] shadow-xs'
                : 'text-[#5B6B64] hover:text-[#2C3330]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* =========================================================
          TAB 1: PROTOTIPE INTERAKTIF (ENV A SANDBOX)
      ========================================================== */}
      {activeTab === 'prototype' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Controls */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-3">
              <div className="text-[11px] uppercase tracking-wider font-medium text-[#5A635C]">
                Prinsip Utama Pengalaman
              </div>
              <h3 className="font-serif text-2xl text-[#2D332E] leading-snug">
                Ruang pribadi untuk menyadari kebaikan.
              </h3>
              <p className="text-xs text-[#5A635C] leading-relaxed">
                Uji langsung alur inti <strong>amanharini</strong>: simpan momen di <strong>Today</strong>, lanjutkan catatan di <strong>My Journal</strong>, sentuh titik cahaya di <strong>Goodness Tree</strong>, dan kelola privasi di <strong>Me</strong>.
              </p>
            </div>

            <div className="bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider font-medium text-[#5A635C]">
                  Loncat ke Layar
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPhoneMode((m) => (m === 'auto' ? 'light' : m === 'light' ? 'dark' : 'auto'))
                  }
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
                      phoneScreen === item.id
                        ? 'border-[#D4A84F] bg-[#FAF8F3]'
                        : 'border-[#E3E8DF] bg-white hover:bg-[#FAF9F5]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#2D332E]">{item.title}</div>
                    <div className="text-[11px] text-[#5A635C]">{item.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="pl-4 border-l-2 border-[#D4A84F] space-y-1.5">
              <p className="font-serif italic text-base text-[#2D332E]">
                “The interface should disappear; the experience should remain.”
              </p>
              <p className="text-xs text-[#5A635C]">
                Tanpa skor kebaikan, tanpa streak yang memicu rasa bersalah, dan tanpa pohon layu saat pengguna beristirahat.
              </p>
            </div>
          </div>

          {/* Right Interactive Phone Frame */}
          <div className="lg:col-span-7 flex justify-center">
            <div
              style={phonePalette}
              className="w-full max-w-[390px] h-[740px] rounded-[42px] border-[8px] border-[#1C2421] bg-[var(--p-canvas)] text-[var(--p-text)] shadow-2xl overflow-hidden flex flex-col relative transition-colors duration-300"
            >
              {/* Status Bar */}
              <div className="px-7 pt-4 pb-2 flex items-center justify-between text-[11px] font-medium opacity-80 shrink-0">
                <span>09:41</span>
                <div className="w-24 h-5 rounded-full bg-black/90 mx-auto" />
                <span>5G</span>
              </div>

              {/* Screen Header */}
              <div
                className="px-6 pt-2 pb-3 flex items-center justify-between shrink-0 border-b"
                style={{ borderColor: 'var(--p-border)' }}
              >
                <div
                  className="w-7 h-7 shrink-0 [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: headerMarkSvg }}
                />
                <span className="text-sm font-medium tracking-wide">{phoneHeaderTitle[phoneScreen]}</span>
                <button
                  type="button"
                  onClick={() => notify('Private by Default · Data hanya milikmu.')}
                  aria-label="Status privasi"
                  className="p-1.5 rounded-full opacity-75 hover:opacity-100 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                </button>
              </div>

              {/* Dynamic Screen Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                {phoneScreen === 'today' && (
                  <div className="space-y-6">
                    <div className="text-center pt-1 space-y-1">
                      <h3 className="font-serif text-[32px] leading-[1.1] font-medium">
                        Ruang hening
                        <br />
                        untuk hari ini.
                      </h3>
                      <p className="text-xs" style={{ color: 'var(--p-muted)' }}>
                        A little good, every day.
                      </p>
                    </div>

                    <div
                      className="rounded-3xl p-4 space-y-3 border"
                      style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)' }}
                    >
                      <textarea
                        rows={3}
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        placeholder="Ada momen kecil apa yang ingin kamu simpan?"
                        className="w-full bg-transparent resize-none outline-none text-sm leading-relaxed placeholder:opacity-60"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: 'diterima', label: 'Diterima' },
                            { id: 'dilakukan', label: 'Dilakukan' },
                            { id: 'disaksikan', label: 'Disaksikan' },
                            { id: 'disadari', label: 'Disadari' },
                          ] as Array<{ id: GoodnessType; label: string }>
                        ).map((t) => (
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
                      <div
                        className="pt-2.5 border-t flex items-center justify-between gap-2"
                        style={{ borderColor: 'var(--p-border)' }}
                      >
                        <label
                          className="flex items-center gap-2 text-[11px] cursor-pointer select-none"
                          style={{ color: 'var(--p-muted)' }}
                        >
                          <input
                            type="checkbox"
                            checked={allowReflection && settings.companionEnabled}
                            disabled={!settings.companionEnabled}
                            onChange={(e) => setAllowReflection(e.target.checked)}
                            className="accent-[#5B7A69]"
                          />
                          <span>
                            {settings.companionEnabled ? 'Minta refleksi lembut' : 'AI dinonaktifkan di Me'}
                          </span>
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => notify('Simulasi input suara (Voice-to-Text) siap di Env A.')}
                            aria-label="Rekam suara"
                            title="Input suara terpisah"
                            className="p-2 rounded-full border transition-opacity hover:opacity-80 cursor-pointer"
                            style={{ borderColor: 'var(--p-border)', color: 'var(--p-text)' }}
                          >
                            <div
                              className="w-4 h-4 [&>svg]:w-full [&>svg]:h-full"
                              dangerouslySetInnerHTML={{
                                __html: buildNavIconSvg(
                                  NAV_ICON_SPECS.find((s) => s.id === 'voice')!,
                                  { active: false, ink: isPhoneDark ? '#F4F0E8' : '#1E3A32' }
                                ),
                              }}
                            />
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
                          <div
                            className="pl-3.5 flex items-start justify-between gap-2"
                            style={{ borderLeft: '2px solid var(--p-growth)' }}
                          >
                            <p className="font-serif italic text-[18px] leading-snug opacity-90">
                              {entries[0].reflection}
                            </p>
                            <span
                              className="w-2 h-2 rounded-full shrink-0 mt-2"
                              style={{ backgroundColor: 'var(--p-gold)' }}
                            />
                          </div>
                        ) : (
                          <p className="text-[11px] italic" style={{ color: 'var(--p-muted)' }}>
                            Disimpan dalam hening tanpa tanggapan AI.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {phoneScreen === 'journal' && (
                  <div className="space-y-4">
                    <div className="relative">
                      <Search
                        className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                        style={{ color: 'var(--p-muted)' }}
                      />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari momen atau kata..."
                        className="w-full pl-10 pr-4 py-2.5 rounded-full text-sm outline-none border"
                        style={{
                          backgroundColor: 'var(--p-surface)',
                          borderColor: 'var(--p-border)',
                          color: 'var(--p-text)',
                        }}
                      />
                    </div>

                    <div className="text-[11px] uppercase tracking-widest" style={{ color: 'var(--p-muted)' }}>
                      Desember 2026
                    </div>

                    <div className="space-y-3">
                      {filteredEntries.map((e) => (
                        <article
                          key={e.id}
                          className="rounded-2xl p-4 space-y-2.5 border"
                          style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)' }}
                        >
                          <div
                            className="flex items-center justify-between text-xs"
                            style={{ color: 'var(--p-muted)' }}
                          >
                            <span>{e.date}</span>
                            <span className="capitalize flex items-center gap-1.5">
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: 'var(--p-gold)' }}
                              />
                              {e.type}
                            </span>
                          </div>
                          <p className="text-sm leading-relaxed">{e.text}</p>
                          {e.continuations.length > 0 && (
                            <div
                              className="space-y-1 pl-3 border-l"
                              style={{ borderColor: 'var(--p-border)', color: 'var(--p-muted)' }}
                            >
                              {e.continuations.map((c, idx) => (
                                <p key={idx} className="text-xs leading-relaxed">
                                  {c}
                                </p>
                              ))}
                            </div>
                          )}
                          {e.reflection && (
                            <div className="pl-3.5" style={{ borderLeft: '2px solid var(--p-growth)' }}>
                              <p className="font-serif italic text-[17px] leading-snug opacity-90">
                                {e.reflection}
                              </p>
                            </div>
                          )}
                          <div className="pt-1 flex items-center justify-between">
                            <span className="text-[11px]" style={{ color: 'var(--p-muted)' }}>
                              {e.continuations.length > 0
                                ? `Dilanjutkan · ${e.continuations.length} catatan`
                                : 'Catatan tunggal'}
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
                      <svg viewBox="0 0 320 296" className="w-full h-full" aria-label="Ilustrasi Goodness Tree">
                        <circle
                          cx="160"
                          cy="134"
                          r="106"
                          fill="none"
                          stroke="var(--p-growth)"
                          strokeWidth="0.7"
                          opacity="0.32"
                        />
                        {/* Roots */}
                        <g fill="none" strokeLinecap="round">
                          <path d="M150 226 C140 242, 118 248, 86 250" stroke="var(--p-text)" strokeWidth="1.35" opacity="0.78" />
                          <path d="M148 232 C132 248, 114 256, 98 260" stroke="var(--p-growth)" strokeWidth="1.05" opacity="0.68" />
                          <path d="M170 226 C182 242, 204 248, 236 250" stroke="var(--p-text)" strokeWidth="1.35" opacity="0.78" />
                          <path d="M172 232 C188 248, 206 256, 222 260" stroke="var(--p-growth)" strokeWidth="1.05" opacity="0.68" />
                        </g>
                        {/* Trunk & Branches */}
                        <g fill="none" strokeLinecap="round">
                          <path d="M150 226 C152 204, 148 184, 142 168" stroke="var(--p-text)" strokeWidth="1.5" opacity="0.84" />
                          <path d="M170 226 C168 204, 172 184, 178 168" stroke="var(--p-text)" strokeWidth="1.5" opacity="0.84" />
                          <path d="M160 152 C156 126, 158 98, 162 66" stroke="var(--p-text)" strokeWidth="1.35" opacity="0.82" />
                          <path d="M152 162 C136 138, 126 112, 118 88" stroke="var(--p-text)" strokeWidth="1.3" opacity="0.82" />
                          <path d="M144 172 C122 154, 100 144, 74 148" stroke="var(--p-text)" strokeWidth="1.3" opacity="0.82" />
                          <path d="M168 162 C184 138, 194 112, 202 88" stroke="var(--p-text)" strokeWidth="1.3" opacity="0.82" />
                          <path d="M176 172 C198 154, 220 144, 246 148" stroke="var(--p-text)" strokeWidth="1.3" opacity="0.82" />
                        </g>
                        {/* Leaves */}
                        {TREE_LEAVES.map(([x, y, ang, sc, col, op], idx) => (
                          <g
                            key={idx}
                            transform={`translate(${x} ${y}) rotate(${ang}) scale(${sc})`}
                            opacity={op}
                          >
                            <path
                              d="M0 0 C-7 -5, -13 -12, 0 -22 C13 -12, 7 -5, 0 0 Z"
                              fill="none"
                              stroke={col === 'text' ? 'var(--p-text)' : 'var(--p-growth)'}
                              strokeWidth="1.05"
                            />
                          </g>
                        ))}
                        {/* Ambient orbs */}
                        {AMBIENT_ORBS.map(([cx, cy, r], idx) => (
                          <circle key={idx} cx={cx} cy={cy} r={r} fill="var(--p-gold)" opacity="0.7" />
                        ))}
                        {/* Accessible interactive entry dots */}
                        {entries.map((e) => {
                          const active = selectedTreeEntry?.id === e.id;
                          return (
                            <g
                              key={e.id}
                              role="button"
                              tabIndex={0}
                              aria-label={`Lihat momen ${e.date}: ${e.text}`}
                              onClick={() => setSelectedTreeId(e.id)}
                              onKeyDown={(ev) => {
                                if (ev.key === 'Enter' || ev.key === ' ') {
                                  ev.preventDefault();
                                  setSelectedTreeId(e.id);
                                }
                              }}
                              className="cursor-pointer outline-none"
                            >
                              <circle
                                cx={e.dotPos.cx}
                                cy={e.dotPos.cy}
                                r={active ? 13 : 9}
                                fill="var(--p-gold)"
                                opacity={active ? 0.28 : 0.14}
                              />
                              <circle
                                cx={e.dotPos.cx}
                                cy={e.dotPos.cy}
                                r={active ? 5 : 3.8}
                                fill="var(--p-gold)"
                              />
                            </g>
                          );
                        })}
                      </svg>
                    </div>

                    <div className="text-center space-y-1 px-2">
                      <p className="font-serif italic text-[20px] leading-snug">
                        Setiap hal kecil yang kamu perhatikan punya tempatnya.
                      </p>
                      <p className="text-[11px]" style={{ color: 'var(--p-muted)' }}>
                        Jejak perjalanan simbolis. Ketuk atau fokuskan titik cahaya untuk mengenang.
                      </p>
                    </div>

                    {selectedTreeEntry && (
                      <div
                        className="w-full rounded-2xl p-3.5 border space-y-1.5"
                        style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)' }}
                      >
                        <div
                          className="flex items-center justify-between text-[11px]"
                          style={{ color: 'var(--p-muted)' }}
                        >
                          <span className="flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: 'var(--p-gold)' }}
                            />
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
                      <p className="text-xs" style={{ color: 'var(--p-muted)' }}>
                        Semua catatan bersifat privat secara default.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="text-[11px] uppercase tracking-wider px-1" style={{ color: 'var(--p-muted)' }}>
                        Privasi &amp; Kendali
                      </div>
                      <div
                        className="rounded-2xl border divide-y overflow-hidden"
                        style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)' }}
                      >
                        {(
                          [
                            {
                              key: 'companionEnabled',
                              title: 'Akses Thoughtful Companion',
                              desc: 'Izinkan AI menawarkan refleksi lembut',
                            },
                            {
                              key: 'contextEnabled',
                              title: 'Konteks Riwayat Catatan',
                              desc: 'Hubungkan dengan catatan sebelumnya',
                            },
                            {
                              key: 'gentleReminder',
                              title: 'Pengingat Lembut',
                              desc: 'Opsional, tanpa rasa bersalah',
                            },
                          ] as Array<{ key: keyof typeof settings; title: string; desc: string }>
                        ).map((item) => {
                          const checked = settings[item.key];
                          return (
                            <div
                              key={item.key}
                              className="px-4 py-3 flex items-center justify-between gap-3"
                              style={{ borderColor: 'var(--p-border)' }}
                            >
                              <div>
                                <div className="text-xs font-medium">{item.title}</div>
                                <div className="text-[11px]" style={{ color: 'var(--p-muted)' }}>
                                  {item.desc}
                                </div>
                              </div>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={checked}
                                onClick={() => {
                                  setSettings((prev) => ({ ...prev, [item.key]: !prev[item.key] }));
                                  notify(`${item.title} ${!checked ? 'diaktifkan' : 'dinonaktifkan'}.`);
                                }}
                                className="w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0"
                                style={{
                                  backgroundColor: checked ? 'var(--p-gold)' : 'rgba(122,158,138,0.28)',
                                }}
                              >
                                <div
                                  className={`w-5 h-5 rounded-full bg-[#FAF8F3] transition-transform ${
                                    checked ? 'translate-x-5' : 'translate-x-0'
                                  }`}
                                />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-[11px] uppercase tracking-wider px-1" style={{ color: 'var(--p-muted)' }}>
                        Data Milikmu (Pasal 15.2)
                      </div>
                      <div
                        className="rounded-2xl border divide-y overflow-hidden"
                        style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)' }}
                      >
                        <button
                          type="button"
                          onClick={handleExportSandboxJson}
                          className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-medium cursor-pointer"
                        >
                          <span>Ekspor Semua Catatan (JSON)</span>
                          <span style={{ color: 'var(--p-muted)' }}>›</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEntries(DEFAULT_ENTRIES);
                            setSelectedTreeId(DEFAULT_ENTRIES[0].id);
                            notify('Data sandbox dikembalikan ke contoh awal.');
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

              {/* Signature Bottom Navigation Bar */}
              <nav
                className="px-4 py-2.5 border-t flex items-center justify-around shrink-0"
                style={{ borderColor: 'var(--p-border)', backgroundColor: 'var(--p-canvas)' }}
                aria-label="Navigasi prototipe Env A"
              >
                {NAV_ICON_SPECS.filter((s): s is typeof s & { id: PhoneScreen } =>
                  s.id === 'today' || s.id === 'journal' || s.id === 'tree' || s.id === 'me'
                ).map((spec) => {
                  const isActive = phoneScreen === spec.id;
                  const ink = isActive ? 'var(--p-text)' : 'var(--p-muted)';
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
                      style={{ opacity: isActive ? 1 : 0.72, color: ink }}
                    >
                      <div
                        className="w-5 h-5 [&>svg]:w-full [&>svg]:h-full"
                        dangerouslySetInnerHTML={{ __html: svg }}
                      />
                      <span className="text-[10px] font-medium tracking-wide">{spec.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Continuation Modal */}
              {continueTarget && (
                <div className="absolute inset-0 z-20 flex items-end justify-center p-4 bg-black/55 backdrop-blur-xs">
                  <div
                    className="w-full rounded-3xl p-5 space-y-3 border"
                    style={{
                      backgroundColor: 'var(--p-canvas)',
                      borderColor: 'var(--p-border)',
                      color: 'var(--p-text)',
                    }}
                  >
                    <div className="text-xs" style={{ color: 'var(--p-muted)' }}>
                      Lanjutkan catatan · {continueTarget.date}
                    </div>
                    <p className="text-xs line-clamp-2">“{continueTarget.text}”</p>
                    <textarea
                      rows={3}
                      value={continueText}
                      onChange={(e) => setContinueText(e.target.value)}
                      placeholder="Tambahkan pemikiran baru yang tumbuh dari pengalaman ini..."
                      className="w-full p-3 rounded-2xl text-xs outline-none resize-none border"
                      style={{
                        backgroundColor: 'var(--p-surface)',
                        borderColor: 'var(--p-border)',
                        color: 'var(--p-text)',
                      }}
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setContinueTarget(null)}
                        className="px-3 py-1.5 rounded-full text-xs cursor-pointer"
                        style={{ color: 'var(--p-muted)' }}
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleAddContinuation}
                        className="px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer"
                        style={{ backgroundColor: 'var(--p-primary)', color: 'var(--p-primary-fg)' }}
                      >
                        Simpan lanjutan
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          TAB 2: DESIGN SYSTEM & BRAND ASSETS
      ========================================================== */}
      {activeTab === 'system' && (
        <div className="space-y-10">
          {/* Header & Safe-Zone Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#2D332E]">
                1. Identitas Logo &amp; Varian Aset Resmi
              </h3>
              <p className="text-xs text-[#5A635C]">
                Seluruh varian vektor diselaraskan ke palet Modern Organic Minimalism dan siap diunduh sebagai SVG/PNG.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSafeZone((v) => !v)}
              className="px-3 py-1.5 rounded-full text-xs font-medium border border-[#E3E8DF] bg-white text-[#2D332E] cursor-pointer"
            >
              Safe-Zone Overlay: {showSafeZone ? 'Aktif' : 'Mati'}
            </button>
          </div>

          {/* Logomark Grid */}
          <AssetGroup title="Logomark / Icon Only (1:1)" items={LOGOMARK_ASSETS} showSafeZone={showSafeZone} heightClass="h-44" onNotify={notify} />

          {/* Stacked Lockup Grid */}
          <AssetGroup title="Stacked Lockup (Splash Screen, Cover, Poster)" items={STACKED_ASSETS} showSafeZone={showSafeZone} heightClass="h-52" onNotify={notify} />

          {/* Horizontal & Wordmark Grid */}
          <AssetGroup title="Horizontal Lockup & Wordmark Only" items={HORIZONTAL_ASSETS} showSafeZone={showSafeZone} heightClass="h-32" onNotify={notify} />

          {/* Favicon, App Icon & OG Image */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#2D332E]">Favicon &amp; Tab Browser</span>
                <span className="text-[11px] font-mono text-[#5A635C]">16 · 32 · 48 · 180px</span>
              </div>
              <div className="flex items-end gap-6 p-4 rounded-xl bg-[#FAF9F5] border border-[#E3E8DF]">
                {[16, 32, 48].map((sz) => (
                  <div key={sz} className="flex flex-col items-center gap-1.5">
                    <div
                      style={{ width: sz, height: sz }}
                      className="[&>svg]:w-full [&>svg]:h-full"
                      dangerouslySetInnerHTML={{ __html: favSvg }}
                    />
                    <span className="text-[10px] font-mono text-[#5A635C]">{sz}px</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    downloadSvgAsset(favSvg, 'amanharini-favicon');
                    notify('Mengunduh amanharini-favicon.svg');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-[#E3E8DF] bg-[#FAF9F5] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh favicon.svg
                </button>
                <button
                  type="button"
                  onClick={() => exportPngAsset(storeIconDark, 180, 180, 'apple-touch-icon', () => notify('Ekspor PNG 180×180 selesai'))}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#1E3A32] text-[#F4F0E8] cursor-pointer"
                >
                  Ekspor PNG 180×180
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#2D332E]">Mobile App Icon &amp; Adaptive Maskable</span>
                <span className="text-[11px] font-mono text-[#5A635C]">512px · 1024px</span>
              </div>
              <div className="grid grid-cols-3 gap-4 p-4 rounded-xl bg-[#FAF9F5] border border-[#E3E8DF]">
                {[
                  { label: 'iOS Squircle', cls: 'rounded-[22%]', svg: storeIconDark },
                  { label: 'Android Circle', cls: 'rounded-full', svg: storeIconDark },
                  { label: 'Light Variant', cls: 'rounded-[22%] border border-[#E3E8DF]', svg: storeIconLight },
                ].map((ic) => (
                  <div key={ic.label} className="flex flex-col items-center gap-2">
                    <div className={`w-16 h-16 overflow-hidden shadow-sm relative ${ic.cls}`}>
                      <div className="w-full h-full [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: ic.svg }} />
                      {showSafeZone && (
                        <div className="absolute inset-[10%] border border-dashed border-[#D4A84F] rounded-full pointer-events-none" />
                      )}
                    </div>
                    <span className="text-[11px] text-[#5A635C]">{ic.label}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => exportPngAsset(storeIconDark, 512, 512, 'amanharini-icon', () => notify('Ekspor PNG 512×512 selesai'))}
                  className="px-3 py-1.5 rounded-full text-xs font-medium border border-[#E3E8DF] bg-[#FAF9F5] cursor-pointer"
                >
                  Ekspor PNG 512×512
                </button>
                <button
                  type="button"
                  onClick={() => exportPngAsset(storeIconDark, 1024, 1024, 'amanharini-app-store', () => notify('Ekspor PNG 1024×1024 selesai'))}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#1E3A32] text-[#F4F0E8] cursor-pointer"
                >
                  Ekspor App Store PNG 1024×1024
                </button>
              </div>
            </div>
          </div>

          {/* OG Image */}
          <div className="bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[#2D332E]">Open Graph (OG) Image &amp; Banner Publik (1200×630)</h4>
                <p className="text-xs text-[#5A635C]">
                  Tagline: <em>A little good, every day.</em> · Ethos: <em>Rooted in love · Built on trust · Growing through reflection</em>
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    downloadSvgAsset(ogSvg, 'amanharini-og-image');
                    notify('Mengunduh amanharini-og-image.svg');
                  }}
                  className="px-3 py-1.5 rounded-full text-xs font-medium border border-[#E3E8DF] bg-[#FAF9F5] cursor-pointer"
                >
                  Unduh SVG
                </button>
                <button
                  type="button"
                  onClick={() => exportPngAsset(ogSvg, 1200, 630, 'amanharini-og-image', () => notify('Ekspor PNG 1200×630 selesai'))}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#1E3A32] text-[#F4F0E8] cursor-pointer"
                >
                  Ekspor PNG 1200×630
                </button>
              </div>
            </div>
            <div
              className="rounded-xl overflow-hidden border border-[#E3E8DF] [&>svg]:w-full [&>svg]:h-auto"
              dangerouslySetInnerHTML={{ __html: ogSvg }}
            />
          </div>

          {/* Signature Navigation Icons */}
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-[#2D332E]">
                2. Signature App Icons (24×24 · Khas amanharini)
              </h3>
              <p className="text-xs text-[#5A635C]">
                4 Ikon Navigasi Utama (Today, Journal, Tree, Me) + 2 Ikon Aksi Khas (Reflect / Companion &amp; Voice) dengan state Default dan Active (Quiet Gold).
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {NAV_ICON_SPECS.map((spec) => (
                <div
                  key={spec.id}
                  className="bg-white border border-[#E3E8DF] rounded-2xl overflow-hidden flex flex-col"
                >
                  <div className="grid grid-cols-2">
                    <div className="p-4 flex flex-col items-center gap-2 bg-[#F4F0E8]">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-6 h-6 [&>svg]:w-full [&>svg]:h-full"
                          dangerouslySetInnerHTML={{
                            __html: buildNavIconSvg(spec, { active: false, ink: '#5B6B64' }),
                          }}
                        />
                        <div
                          className="w-6 h-6 [&>svg]:w-full [&>svg]:h-full"
                          dangerouslySetInnerHTML={{
                            __html: buildNavIconSvg(spec, { active: true, ink: '#1E3A32', gold: '#D4A84F' }),
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-[#5B6B64]">Light</span>
                    </div>
                    <div className="p-4 flex flex-col items-center gap-2 bg-[#152822]">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-6 h-6 [&>svg]:w-full [&>svg]:h-full"
                          dangerouslySetInnerHTML={{
                            __html: buildNavIconSvg(spec, { active: false, ink: '#A7B8AF' }),
                          }}
                        />
                        <div
                          className="w-6 h-6 [&>svg]:w-full [&>svg]:h-full"
                          dangerouslySetInnerHTML={{
                            __html: buildNavIconSvg(spec, { active: true, ink: '#F4F0E8', gold: '#E2BD6B' }),
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-[#A7B8AF]">Dark</span>
                    </div>
                  </div>
                  <div className="p-4 space-y-3 border-t border-[#E3E8DF] flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-sm font-semibold text-[#2D332E]">{spec.label}</div>
                      <div className="text-[11px] text-[#5A635C]">{spec.meaning}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          downloadSvgAsset(
                            buildNavIconSvg(spec, { active: false, ink: '#1E3A32' }),
                            `amanharini-icon-${spec.id}-default`
                          );
                          notify(`Mengunduh ikon ${spec.label} (Default)`);
                        }}
                        className="px-2.5 py-1 rounded-full text-[11px] border border-[#E3E8DF] bg-[#FAF9F5] cursor-pointer"
                      >
                        SVG Default
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          downloadSvgAsset(
                            buildNavIconSvg(spec, { active: true, ink: '#1E3A32', gold: '#D4A84F' }),
                            `amanharini-icon-${spec.id}-active`
                          );
                          notify(`Mengunduh ikon ${spec.label} (Active)`);
                        }}
                        className="px-2.5 py-1 rounded-full text-[11px] bg-[#1E3A32] text-[#F4F0E8] cursor-pointer"
                      >
                        SVG Active
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Simulator Bottom Nav */}
            <div className="bg-white border border-[#E3E8DF] rounded-2xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { label: 'Simulasi Bottom Nav · Light', dark: false },
                { label: 'Simulasi Bottom Nav · Dark', dark: true },
              ].map((sim) => (
                <div
                  key={sim.label}
                  className="rounded-xl p-3 border"
                  style={{
                    backgroundColor: sim.dark ? '#152822' : '#F4F0E8',
                    borderColor: sim.dark ? 'rgba(244,240,232,0.12)' : 'rgba(44,51,48,0.12)',
                  }}
                >
                  <div
                    className="text-[10px] uppercase tracking-wider mb-2"
                    style={{ color: sim.dark ? '#A7B8AF' : '#5B6B64' }}
                  >
                    {sim.label}
                  </div>
                  <div className="flex items-center justify-around pt-1">
                    {NAV_ICON_SPECS.filter((s): s is typeof s & { id: PhoneScreen } =>
                      s.id === 'today' || s.id === 'journal' || s.id === 'tree' || s.id === 'me'
                    ).map((spec) => {
                      const active = simNav === spec.id;
                      const ink = sim.dark ? (active ? '#F4F0E8' : '#A7B8AF') : active ? '#1E3A32' : '#5B6B64';
                      return (
                        <button
                          key={spec.id}
                          type="button"
                          onClick={() => setSimNav(spec.id)}
                          className="flex flex-col items-center gap-1 px-3 py-1 cursor-pointer"
                        >
                          <div
                            className="w-5 h-5 [&>svg]:w-full [&>svg]:h-full"
                            dangerouslySetInnerHTML={{
                              __html: buildNavIconSvg(spec, {
                                active,
                                ink,
                                gold: sim.dark ? '#E2BD6B' : '#D4A84F',
                              }),
                            }}
                          />
                          <span className="text-[10px]" style={{ color: ink, fontWeight: active ? 600 : 400 }}>
                            {spec.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Color Palette */}
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-[#2D332E]">3. Palet Warna Resmi (Klik untuk Salin HEX)</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {DESIGN_SWATCHES.map((sw) => (
                <button
                  key={sw.name}
                  type="button"
                  onClick={() => copyText(sw.hex, `HEX ${sw.hex} disalin`)}
                  className="text-left rounded-2xl overflow-hidden border border-[#E3E8DF] bg-white hover:-translate-y-0.5 transition-transform cursor-pointer"
                >
                  <div
                    className="h-20 p-3 flex items-end justify-between"
                    style={{ backgroundColor: sw.hex, color: sw.lightText ? '#F4F0E8' : '#2C3330' }}
                  >
                    <span className="font-mono text-xs font-medium">{sw.hex}</span>
                    <span className="text-[10px] opacity-80">Salin</span>
                  </div>
                  <div className="p-3">
                    <div className="text-xs font-semibold text-[#2D332E]">{sw.name}</div>
                    <div className="text-[11px] font-mono text-[#5A635C] truncate">{sw.token}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Typography & Data Separation + Non-Negotiables */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-2">
              <span className="inline-block text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FAF9F5] text-[#5A635C] border border-[#E3E8DF]">
                Original Entry
              </span>
              <p className="text-sm leading-relaxed text-[#2D332E]">
                “Tadi sore rekan kerja mendengarkan ceritaku tanpa terburu-buru.”
              </p>
              <p className="text-xs text-[#5A635C] pt-2 border-t border-[#E3E8DF]">
                <strong>Inter</strong> · 15–16px · Regular · Polos tanpa hiasan tambahan.
              </p>
            </div>
            <div className="bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-2">
              <span className="inline-block text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FAF9F5] text-[#5A635C] border border-[#E3E8DF]">
                AI Reflection
              </span>
              <div className="pl-3.5 border-l-2 border-[#5B7A69]">
                <p className="font-serif italic text-lg leading-snug text-[#2D332E]">
                  “Didengarkan dengan utuh sering kali jadi kebaikan yang paling terasa.”
                </p>
              </div>
              <p className="text-xs text-[#5A635C] pt-2 border-t border-[#E3E8DF]">
                <strong>Cormorant Garamond</strong> · Italic · Garis vertikal 2px, bukan gelembung chat.
              </p>
            </div>
            <div className="bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-2">
              <span className="inline-block text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FAF9F5] text-[#5A635C] border border-[#E3E8DF]">
                Clear Space &amp; Non-Negotiables
              </span>
              <ul className="text-xs text-[#5A635C] space-y-1 leading-relaxed list-disc pl-4">
                <li>Clear space minimum logo: 25% lebar ikon.</li>
                <li>Lebar &lt; 120px wajib memakai Logomark 1:1.</li>
                <li>Tanpa skor, tanpa streak, tanpa pohon layu.</li>
                <li>Diam itu valid (AI tidak wajib merespons).</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          TAB 3: TOKEN CSS & TAILWIND
      ========================================================== */}
      {activeTab === 'tokens' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[
            { title: 'globals.css', code: CSS_TOKENS_TEXT, msg: 'Token CSS disalin' },
            { title: 'tailwind.config.js', code: TW_CONFIG_TEXT, msg: 'Konfigurasi Tailwind disalin' },
          ].map((block) => (
            <div
              key={block.title}
              className="rounded-2xl border border-[#E3E8DF] overflow-hidden bg-[#152822] text-[#F4F0E8]"
            >
              <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-[#A7B8AF]">{block.title}</span>
                <button
                  type="button"
                  onClick={() => copyText(block.code, block.msg)}
                  className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-[#D4A84F] text-[#152822] font-medium cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  Salin
                </button>
              </div>
              <pre className="p-5 text-xs leading-relaxed overflow-x-auto font-mono text-[#E6E2D8]">
                {block.code}
              </pre>
            </div>
          ))}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-full text-xs font-medium bg-[#1E3A32] text-[#F4F0E8] border border-[#D4A84F]/40 shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

function AssetGroup({
  title,
  items,
  showSafeZone,
  heightClass,
  onNotify,
}: {
  title: string;
  items: BrandAssetItem[];
  showSafeZone: boolean;
  heightClass: string;
  onNotify: (msg: string) => void;
}) {
  return (
    <div className="space-y-3">
      <h4 className="text-sm font-semibold text-[#2D332E]">{title}</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => (
          <article
            key={item.id}
            className="rounded-2xl overflow-hidden border border-[#E3E8DF] bg-white flex flex-col"
          >
            <div className={`${heightClass} ${item.bgClass} p-5 flex items-center justify-center relative`}>
              <div
                className="w-full h-full flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto"
                dangerouslySetInnerHTML={{ __html: item.svg }}
              />
              {showSafeZone && (
                <div className="absolute inset-4 border border-dashed border-[#D4A84F]/75 rounded-lg pointer-events-none" />
              )}
            </div>
            <div className="p-3.5 flex items-center justify-between gap-2 border-t border-[#E3E8DF]">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#2D332E] truncate">{item.name}</div>
                <div className="text-[11px] font-mono text-[#5A635C] truncate">{item.meta}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    downloadSvgAsset(item.svg, item.filename);
                    onNotify(`Mengunduh ${item.filename}.svg`);
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] border border-[#E3E8DF] bg-[#FAF9F5] cursor-pointer"
                >
                  SVG
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportPngAsset(item.svg, item.pngWidth, item.pngHeight, item.filename, () =>
                      onNotify(`Mengunduh ${item.filename}-${item.pngWidth}x${item.pngHeight}.png`)
                    )
                  }
                  className="px-2.5 py-1 rounded-full text-[11px] bg-[#1E3A32] text-[#F4F0E8] cursor-pointer"
                >
                  PNG
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
