/**
 * AMANHARINI Design System v1.0 — Official Tokens, SVG Geometry & Brand Assets
 * Gaya visual: Modern Organic Minimalism (Human + Tree + Light)
 */

export interface BrandSwatch {
  name: string;
  token: string;
  hex: string;
  lightText: boolean;
}

export interface BrandAssetItem {
  id: string;
  name: string;
  meta: string;
  filename: string;
  bgClass: string;
  svg: string;
  pngWidth: number;
  pngHeight: number;
}

export interface SignatureNavIconSpec {
  id: 'today' | 'journal' | 'tree' | 'me' | 'reflect' | 'voice';
  label: string;
  meaning: string;
  renderPaths: (active: boolean, gold: string) => string;
}

export const DESIGN_SWATCHES: BrandSwatch[] = [
  { name: 'Night Pine', token: '--bg-canvas (Dark)', hex: '#152822', lightText: true },
  { name: 'Deep Pine', token: '--accent-primary', hex: '#1E3A32', lightText: true },
  { name: 'Moss Mist', token: '--accent-growth', hex: '#5B7A69', lightText: true },
  { name: 'Calm Moss', token: '--accent-growth (Dark)', hex: '#7A9E8A', lightText: true },
  { name: 'Quiet Gold', token: '--accent-light', hex: '#D4A84F', lightText: false },
  { name: 'Warm Dawn', token: '--accent-light (Dark)', hex: '#E2BD6B', lightText: false },
  { name: 'Parchment Cream', token: '--bg-canvas (Light)', hex: '#F4F0E8', lightText: false },
  { name: 'Soft Linen', token: '--bg-surface (Light)', hex: '#ECE7DD', lightText: false },
  { name: 'Slate Bark', token: '--text-primary', hex: '#2C3330', lightText: true },
  { name: 'Sage Slate', token: '--text-muted (Light)', hex: '#5B6B64', lightText: true },
  { name: 'Mist Leaf', token: '--text-muted (Dark)', hex: '#A7B8AF', lightText: false },
  { name: 'Off Paper', token: '--bg-elevated', hex: '#FAF8F3', lightText: false },
];

export const CSS_TOKENS_TEXT = `:root {
  /* Light Mode — Parchment Cream */
  --bg-canvas: #F4F0E8;
  --bg-surface: #ECE7DD;
  --bg-elevated: #FAF8F3;
  --text-primary: #2C3330;
  --text-muted: #5B6B64;
  --accent-primary: #1E3A32;
  --accent-growth: #5B7A69;
  --accent-light: #D4A84F;
  --border-subtle: rgba(44, 51, 48, 0.10);
}

.dark {
  /* Dark Mode — Night Pine */
  --bg-canvas: #152822;
  --bg-surface: #1E3A32;
  --bg-elevated: #1A312A;
  --text-primary: #F4F0E8;
  --text-muted: #A7B8AF;
  --accent-primary: #D4A84F;
  --accent-growth: #7A9E8A;
  --accent-light: #E2BD6B;
  --border-subtle: rgba(244, 240, 232, 0.10);
}

/* Typography Roles (Data Separation — Pasal 3.2 & 15.3) */
.entry-original { font-family: 'Inter', sans-serif; line-height: 1.65; }
.ai-reflection {
  font-family: 'Cormorant Garamond', Georgia, serif;
  font-style: italic;
  border-left: 2px solid var(--accent-growth);
  padding-left: 14px;
}
.ui-label { font-family: 'Plus Jakarta Sans', sans-serif; letter-spacing: 0.04em; }`;

export const TW_CONFIG_TEXT = `// tailwind.config.js — AMANHARINI Design System v1.0
export default {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        pine: {
          night: '#152822',
          deep: '#1E3A32',
          elevated: '#1A312A',
        },
        parchment: {
          cream: '#F4F0E8',
          linen: '#ECE7DD',
          paper: '#FAF8F3',
        },
        moss: {
          mist: '#5B7A69',
          calm: '#7A9E8A',
        },
        gold: {
          quiet: '#D4A84F',
          dawn: '#E2BD6B',
        },
        slate: {
          bark: '#2C3330',
          sage: '#5B6B64',
          mist: '#A7B8AF',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
    },
  },
};`;

export function iconInnerSvg(ink: string, gold: string): string {
  return `<g id="amanharini-icon">
    <circle id="a-ring" cx="100.0" cy="100.0" r="93.0" fill="none" stroke="${ink}" stroke-width="14.0"/>
    <rect id="a-stem" x="186.0" y="6" width="14.0" height="188" fill="${ink}"/>
    <path id="organic-sprout" fill="${ink}" d="M 132 182 C 113 185 103 168 103 144 C 103 121 118 99 139 87 C 140.4 86.2 139.6 85.0 137.8 85.7 C 122 92 109 102 100 116 C 102 96 100 79 90 66 C 82 56 71 52 57 52 C 62 58 65 65 66 73 C 68 85 78 93 92 94 C 93.6 94 94.4 92.9 94.1 91.2 C 92 80 86 70 78 62 C 77.2 61.2 78.2 60.4 79.5 61.2 C 89 68 95 79 96 93 C 97 104 95 113 91 124 C 85 139 83 152 80 163 C 76 177 67 185 50 182 C 74 195 108 195 132 182 Z"/>
    <circle id="sun-dot" fill="${gold}" cx="129.02" cy="61.65" r="9.85"/>
  </g>`;
}

export function wordmarkInnerSvg(ink: string): string {
  return `<g id="wordmark">
    <circle cx="45.0" cy="301.5" r="18.5" fill="none" stroke="${ink}" stroke-width="5.0"/><line x1="63.5" y1="281.0" x2="63.5" y2="322.0" stroke="${ink}" stroke-width="5.0" stroke-linecap="butt"/>
    <path d="M 88.5 281.0 L 88.5 322.0 M 88.5 297.2 A 13.7 13.7 0 0 1 115.9 297.2 L 115.9 322.0 M 115.9 297.2 A 13.7 13.7 0 0 1 143.3 297.2 L 143.3 322.0" fill="none" stroke="${ink}" stroke-width="5.0" stroke-linecap="butt"/>
    <circle cx="183.5" cy="301.5" r="18.5" fill="none" stroke="${ink}" stroke-width="5.0"/><line x1="202.0" y1="281.0" x2="202.0" y2="322.0" stroke="${ink}" stroke-width="5.0" stroke-linecap="butt"/>
    <path d="M 227.5 281.0 L 227.5 322.0 M 227.5 298.5 A 15.0 15.0 0 0 1 257.5 298.5 L 257.5 322.0" fill="none" stroke="${ink}" stroke-width="5.0" stroke-linecap="butt"/>
    <path d="M 281.5 264.5 L 281.5 322.0 M 281.5 298.5 A 15.0 15.0 0 0 1 311.5 298.5 L 311.5 322.0" fill="none" stroke="${ink}" stroke-width="5.0" stroke-linecap="butt"/>
    <circle cx="351.5" cy="301.5" r="18.5" fill="none" stroke="${ink}" stroke-width="5.0"/><line x1="370.0" y1="281.0" x2="370.0" y2="322.0" stroke="${ink}" stroke-width="5.0" stroke-linecap="butt"/>
    <path d="M 393.0 281.0 L 393.0 322.0 M 393.0 298.5 A 15.0 15.0 0 0 1 412.5 283.8" fill="none" stroke="${ink}" stroke-width="5.0" stroke-linecap="butt"/>
    <line x1="425.0" y1="281.0" x2="425.0" y2="322.0" stroke="${ink}" stroke-width="5.0" stroke-linecap="butt"/><circle cx="425.0" cy="268.2" r="4.4" fill="${ink}"/>
    <path d="M 449.0 281.0 L 449.0 322.0 M 449.0 298.5 A 15.0 15.0 0 0 1 479.0 298.5 L 479.0 322.0" fill="none" stroke="${ink}" stroke-width="5.0" stroke-linecap="butt"/>
    <line x1="502.5" y1="281.0" x2="502.5" y2="322.0" stroke="${ink}" stroke-width="5.0" stroke-linecap="butt"/><circle cx="502.5" cy="268.2" r="4.4" fill="${ink}"/>
  </g>`;
}

export function buildLogomarkSvg(opts: {
  bg?: string | null;
  ink?: string;
  gold?: string;
  pad?: number;
  size?: number;
  title?: string;
}): string {
  const { bg = null, ink = '#F4F0E8', gold = '#D4A84F', pad = 28, size = 256, title = 'amanharini mark' } = opts;
  const vb = 200 + pad * 2;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb} ${vb}" width="${size}" height="${size}" role="img" aria-label="${title}">
  <title>${title}</title>
  ${bg ? `<rect width="${vb}" height="${vb}" fill="${bg}"/>` : ''}
  <g transform="translate(${pad}, ${pad})">${iconInnerSvg(ink, gold)}</g>
</svg>`;
}

export function buildStackedSvg(opts: {
  bg?: string | null;
  ink?: string;
  gold?: string;
  title?: string;
}): string {
  const { bg = null, ink = '#F4F0E8', gold = '#D4A84F', title = 'amanharini stacked logo' } = opts;
  if (bg) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 650 467" width="650" height="467" role="img" aria-label="${title}">
  <title>${title}</title>
  <rect width="650" height="467" fill="${bg}"/>
  <g transform="translate(60, 60)">
    <g transform="translate(164.8, 25.0)">${iconInnerSvg(ink, gold)}</g>
    ${wordmarkInnerSvg(ink)}
  </g>
</svg>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 530 347" width="530" height="347" role="img" aria-label="${title}">
  <title>${title}</title>
  <g transform="translate(164.8, 25.0)">${iconInnerSvg(ink, gold)}</g>
  ${wordmarkInnerSvg(ink)}
</svg>`;
}

export function buildHorizontalSvg(opts: {
  bg?: string | null;
  ink?: string;
  gold?: string;
  title?: string;
}): string {
  const { bg = null, ink = '#F4F0E8', gold = '#D4A84F', title = 'amanharini horizontal logo' } = opts;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 138" width="700" height="138" role="img" aria-label="${title}">
  <title>${title}</title>
  ${bg ? `<rect width="700" height="138" fill="${bg}"/>` : ''}
  <g transform="translate(24, 24) scale(0.45)">${iconInnerSvg(ink, gold)}</g>
  <g transform="translate(115.6, -255.5) scale(1.1)">${wordmarkInnerSvg(ink)}</g>
</svg>`;
}

export function buildWordmarkSvg(opts: {
  bg?: string | null;
  ink?: string;
  title?: string;
}): string {
  const { bg = null, ink = '#1E3A32', title = 'amanharini wordmark' } = opts;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 523 98" width="523" height="98" role="img" aria-label="${title}">
  <title>${title}</title>
  ${bg ? `<rect width="523" height="98" fill="${bg}"/>` : ''}
  <g transform="translate(-4, -244.5)">${wordmarkInnerSvg(ink)}</g>
</svg>`;
}

export function buildOgSvg(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="amanharini Open Graph">
  <title>amanharini — A little good, every day.</title>
  <defs>
    <radialGradient id="ogGlow" cx="50%" cy="38%" r="55%">
      <stop offset="0%" stop-color="#1E3A32" stop-opacity="1"/>
      <stop offset="100%" stop-color="#152822" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#ogGlow)"/>
  <circle cx="600" cy="240" r="240" fill="none" stroke="#5B7A69" stroke-width="1" opacity="0.25"/>
  <g transform="translate(335, 92)">
    <g transform="translate(164.8, 25.0)">${iconInnerSvg('#F4F0E8', '#D4A84F')}</g>
    ${wordmarkInnerSvg('#F4F0E8')}
  </g>
  <text x="600" y="490" text-anchor="middle" fill="#F4F0E8" font-family="Georgia, serif" font-style="italic" font-size="28" letter-spacing="0.5" opacity="0.92">A little good, every day.</text>
  <text x="600" y="538" text-anchor="middle" fill="#D4A84F" font-family="sans-serif" font-size="14.5" letter-spacing="2.8" opacity="0.9">ROOTED IN LOVE · BUILT ON TRUST · GROWING THROUGH REFLECTION</text>
</svg>`;
}

export const LOGOMARK_ASSETS: BrandAssetItem[] = [
  {
    id: 'mark-dark',
    name: 'Logomark · On-Dark',
    meta: '1:1 · #1E3A32 + #F4F0E8 + #D4A84F',
    filename: 'amanharini-mark-dark',
    bgClass: 'bg-[#1E3A32]',
    pngWidth: 512,
    pngHeight: 512,
    svg: buildLogomarkSvg({ bg: '#1E3A32', ink: '#F4F0E8', gold: '#D4A84F', pad: 44, size: 512, title: 'amanharini mark dark' }),
  },
  {
    id: 'mark-light',
    name: 'Logomark · On-Light',
    meta: '1:1 · #F4F0E8 + #1E3A32 + #D4A84F',
    filename: 'amanharini-mark-light',
    bgClass: 'bg-[#F4F0E8]',
    pngWidth: 512,
    pngHeight: 512,
    svg: buildLogomarkSvg({ bg: '#F4F0E8', ink: '#1E3A32', gold: '#D4A84F', pad: 44, size: 512, title: 'amanharini mark light' }),
  },
  {
    id: 'mark-trans-dark',
    name: 'Logomark · Transparan (Tinta Gelap)',
    meta: '1:1 · Transparan untuk latar terang',
    filename: 'amanharini-mark-transparent-dark',
    bgClass: 'bg-[#E5E0D5]',
    pngWidth: 512,
    pngHeight: 512,
    svg: buildLogomarkSvg({ bg: null, ink: '#1E3A32', gold: '#D4A84F', pad: 20, size: 512, title: 'amanharini mark transparent dark' }),
  },
  {
    id: 'mark-trans-light',
    name: 'Logomark · Transparan (Tinta Terang)',
    meta: '1:1 · Transparan untuk latar gelap',
    filename: 'amanharini-mark-transparent-light',
    bgClass: 'bg-[#13231E]',
    pngWidth: 512,
    pngHeight: 512,
    svg: buildLogomarkSvg({ bg: null, ink: '#F4F0E8', gold: '#D4A84F', pad: 20, size: 512, title: 'amanharini mark transparent light' }),
  },
  {
    id: 'mark-mono-dark',
    name: 'Logomark · Monochrome Gelap',
    meta: '1:1 · #2C3330 (Cetak / Stempel)',
    filename: 'amanharini-mark-mono-dark',
    bgClass: 'bg-[#ECE7DD]',
    pngWidth: 512,
    pngHeight: 512,
    svg: buildLogomarkSvg({ bg: null, ink: '#2C3330', gold: '#2C3330', pad: 20, size: 512, title: 'amanharini mark mono dark' }),
  },
  {
    id: 'mark-mono-light',
    name: 'Logomark · Monochrome Putih',
    meta: '1:1 · #FAF8F3 (Watermark)',
    filename: 'amanharini-mark-mono-light',
    bgClass: 'bg-[#152822]',
    pngWidth: 512,
    pngHeight: 512,
    svg: buildLogomarkSvg({ bg: null, ink: '#FAF8F3', gold: '#FAF8F3', pad: 20, size: 512, title: 'amanharini mark mono light' }),
  },
];

export const STACKED_ASSETS: BrandAssetItem[] = [
  {
    id: 'stacked-dark',
    name: 'Stacked Lockup · On-Dark (Resmi)',
    meta: '650×467 · #1E3A32 + #F4F0E8 + #D4A84F',
    filename: 'amanharini-stacked-dark',
    bgClass: 'bg-[#1E3A32]',
    pngWidth: 1300,
    pngHeight: 934,
    svg: buildStackedSvg({ bg: '#1E3A32', ink: '#F4F0E8', gold: '#D4A84F', title: 'amanharini stacked dark' }),
  },
  {
    id: 'stacked-light',
    name: 'Stacked Lockup · On-Light (Resmi)',
    meta: '650×467 · #F4F0E8 + #1E3A32 + #D4A84F',
    filename: 'amanharini-stacked-light',
    bgClass: 'bg-[#F4F0E8]',
    pngWidth: 1300,
    pngHeight: 934,
    svg: buildStackedSvg({ bg: '#F4F0E8', ink: '#1E3A32', gold: '#D4A84F', title: 'amanharini stacked light' }),
  },
  {
    id: 'stacked-trans-dark',
    name: 'Stacked Lockup · Transparan (Tinta Gelap)',
    meta: '530×347 · Untuk dokumen & web terang',
    filename: 'amanharini-stacked-transparent-dark',
    bgClass: 'bg-[#E5E0D5]',
    pngWidth: 1060,
    pngHeight: 694,
    svg: buildStackedSvg({ bg: null, ink: '#1E3A32', gold: '#D4A84F', title: 'amanharini stacked transparent dark' }),
  },
  {
    id: 'stacked-trans-light',
    name: 'Stacked Lockup · Transparan (Tinta Terang)',
    meta: '530×347 · Untuk video & web gelap',
    filename: 'amanharini-stacked-transparent-light',
    bgClass: 'bg-[#13231E]',
    pngWidth: 1060,
    pngHeight: 694,
    svg: buildStackedSvg({ bg: null, ink: '#F4F0E8', gold: '#D4A84F', title: 'amanharini stacked transparent light' }),
  },
];

export const HORIZONTAL_ASSETS: BrandAssetItem[] = [
  {
    id: 'horiz-dark',
    name: 'Horizontal Lockup · On-Dark',
    meta: '700×138 · Navbar / Banner / Watermark',
    filename: 'amanharini-horizontal-dark',
    bgClass: 'bg-[#1E3A32]',
    pngWidth: 1400,
    pngHeight: 276,
    svg: buildHorizontalSvg({ bg: '#1E3A32', ink: '#F4F0E8', gold: '#D4A84F', title: 'amanharini horizontal dark' }),
  },
  {
    id: 'horiz-light',
    name: 'Horizontal Lockup · On-Light',
    meta: '700×138 · Header Web / Workforce OS',
    filename: 'amanharini-horizontal-light',
    bgClass: 'bg-[#F4F0E8]',
    pngWidth: 1400,
    pngHeight: 276,
    svg: buildHorizontalSvg({ bg: '#F4F0E8', ink: '#1E3A32', gold: '#D4A84F', title: 'amanharini horizontal light' }),
  },
  {
    id: 'wordmark-dark',
    name: 'Wordmark Only · Tinta Gelap',
    meta: '523×98 · Transparan (Footer / Ruang Sempit)',
    filename: 'amanharini-wordmark-dark',
    bgClass: 'bg-[#E5E0D5]',
    pngWidth: 1046,
    pngHeight: 196,
    svg: buildWordmarkSvg({ bg: null, ink: '#1E3A32', title: 'amanharini wordmark dark' }),
  },
  {
    id: 'wordmark-light',
    name: 'Wordmark Only · Tinta Terang',
    meta: '523×98 · Transparan (Footer Gelap)',
    filename: 'amanharini-wordmark-light',
    bgClass: 'bg-[#13231E]',
    pngWidth: 1046,
    pngHeight: 196,
    svg: buildWordmarkSvg({ bg: null, ink: '#F4F0E8', title: 'amanharini wordmark light' }),
  },
];

export const NAV_ICON_SPECS: SignatureNavIconSpec[] = [
  {
    id: 'today',
    label: 'Today',
    meaning: 'Horizon tenang & titik fajar (Pause & Notice)',
    renderPaths: (active, gold) => `
      <path d="M3.5 17C6.5 15.2 9.2 14.5 12 14.5C14.8 14.5 17.5 15.2 20.5 17"/>
      <path d="M7.5 14.6A4.5 4.5 0 0 1 16.5 14.6"/>
      ${active ? `<circle cx="12" cy="6.8" r="1.85" fill="${gold}" stroke="none"/>` : `<path d="M12 6.2V7.8"/>`}`,
  },
  {
    id: 'journal',
    label: 'Journal',
    meaning: 'Halaman terbuka organik & penanda kontinuitas',
    renderPaths: (active, gold) => `
      <path d="M12 6.5C10 5 7 4.5 4 5.2V18.2C7 17.5 10 18 12 19.5C14 18 17 17.5 20 18.2V5.2C17 4.5 14 5 12 6.5Z"/>
      <path d="M12 6.5V19.5"/>
      <path d="M16 5.2V11.2"/>
      ${active ? `<circle cx="16" cy="11.5" r="1.65" fill="${gold}" stroke="none"/>` : ''}`,
  },
  {
    id: 'tree',
    label: 'Tree',
    meaning: 'Miniatur Goodness Tree berakar & bercahaya',
    renderPaths: (active, gold) => `
      <path d="M7.5 20.2C9.5 19.5 11.2 18.6 12 17C12.8 18.6 14.5 19.5 16.5 20.2"/>
      <path d="M12 17.2V9.2"/>
      <path d="M12 13.4C9.5 13 7.5 11.2 7 8.4C9.5 8.4 11.2 9.8 12 11.8"/>
      <path d="M12 12C14.5 11.6 16.5 9.8 17 7C14.5 7 12.8 8.4 12 10.4"/>
      ${active ? `<circle cx="12" cy="5.2" r="1.85" fill="${gold}" stroke="none"/>` : `<path d="M12 9.2V6.6"/>`}`,
  },
  {
    id: 'me',
    label: 'Me',
    meaning: 'Lengkungan sanctuary (a-ring) & martabat manusia',
    renderPaths: (active, gold) => `
      <path d="M19.2 14.5A7.8 7.8 0 1 1 14.5 4.7"/>
      <circle cx="12" cy="10" r="2.5"/>
      <path d="M7.6 18.2C8.5 15.8 10 14.8 12 14.8C14 14.8 15.5 15.8 16.4 18.2"/>
      ${active ? `<circle cx="17.9" cy="6.6" r="1.85" fill="${gold}" stroke="none"/>` : ''}`,
  },
  {
    id: 'reflect',
    label: 'Reflect (Companion)',
    meaning: 'Kurva saling mendengarkan & cahaya refleksi lembut',
    renderPaths: (active, gold) => `
      <path d="M6.2 14.8C5.4 11.4 7.6 8 11 7.4"/>
      <path d="M17.8 9.2C18.6 12.6 16.4 16 13 16.6"/>
      ${active ? `<circle cx="12" cy="12" r="2.0" fill="${gold}" stroke="none"/><circle cx="16.5" cy="5.8" r="1.15" fill="${gold}" stroke="none"/>` : `<circle cx="12" cy="12" r="1.45"/>`}`,
  },
  {
    id: 'voice',
    label: 'Voice',
    meaning: 'Kapsul suara tenang & lengkungan penyangga organik',
    renderPaths: (active, gold) => `
      <rect x="9.5" y="4.2" width="5" height="9.2" rx="2.5"/>
      <path d="M6.2 11.5A5.8 5.8 0 0 0 17.8 11.5"/>
      <path d="M12 17.3V20.2"/>
      <path d="M9.5 20.2H14.5"/>
      ${active ? `<circle cx="12" cy="7.4" r="1.35" fill="${gold}" stroke="none"/>` : ''}`,
  },
];

export function buildNavIconSvg(
  spec: SignatureNavIconSpec,
  opts: { active?: boolean; ink?: string; gold?: string; size?: number } = {}
): string {
  const { active = false, ink = 'currentColor', gold = '#D4A84F', size = 24 } = opts;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${ink}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="amanharini icon ${spec.label}">
  <title>${spec.label} (${active ? 'Active' : 'Default'})</title>
  ${spec.renderPaths(active, gold)}
</svg>`;
}

export function downloadSvgAsset(svgText: string, filename: string): void {
  const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportPngAsset(
  svgText: string,
  width: number,
  height: number,
  filename: string,
  onDone?: (ok: boolean) => void
): void {
  const img = new Image();
  const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      URL.revokeObjectURL(url);
      onDone?.(false);
      return;
    }
    ctx.drawImage(img, 0, 0, width, height);
    URL.revokeObjectURL(url);
    canvas.toBlob((blob) => {
      if (!blob) {
        onDone?.(false);
        return;
      }
      const pngUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `${filename}-${width}x${height}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(pngUrl);
      onDone?.(true);
    }, 'image/png');
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    onDone?.(false);
  };
  img.src = url;
}
