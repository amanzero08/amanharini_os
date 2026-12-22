import { useState } from 'react';
import { Download } from 'lucide-react';
import {
  buildLogomarkSvg,
  buildNavIconSvg,
  buildOgSvg,
  DESIGN_SWATCHES,
  downloadSvgAsset,
  exportPngAsset,
  HORIZONTAL_ASSETS,
  LOGOMARK_ASSETS,
  NAV_ICON_SPECS,
  STACKED_ASSETS,
  type BrandAssetItem,
} from '../../shared/brandAssets.ts';
import type { PhoneScreen } from './prototypeData.ts';

const BOTTOM_TABS = NAV_ICON_SPECS.filter(
  (s): s is typeof s & { id: PhoneScreen } =>
    s.id === 'today' || s.id === 'journal' || s.id === 'tree' || s.id === 'me'
);

interface BrandAssetsTabProps {
  onNotify: (msg: string) => void;
  onCopy: (text: string, label: string) => void;
}

export function BrandAssetsTab({ onNotify, onCopy }: BrandAssetsTabProps) {
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [simNav, setSimNav] = useState<PhoneScreen>('today');

  const ogSvg = buildOgSvg();
  const favSvg = buildLogomarkSvg({ bg: '#1E3A32', ink: '#F4F0E8', gold: '#D4A84F', pad: 34, size: 64, title: 'amanharini favicon' });
  const storeIconDark = buildLogomarkSvg({ bg: '#1E3A32', ink: '#F4F0E8', gold: '#D4A84F', pad: 52, size: 1024, title: 'amanharini app icon' });
  const storeIconLight = buildLogomarkSvg({ bg: '#F4F0E8', ink: '#1E3A32', gold: '#D4A84F', pad: 52, size: 512, title: 'amanharini app icon light' });

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#2D332E]">1. Identitas Logo &amp; Varian Aset Resmi</h3>
          <p className="text-xs text-[#5A635C]">Seluruh varian vektor diselaraskan ke palet Modern Organic Minimalism dan siap diunduh sebagai SVG/PNG.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowSafeZone((v) => !v)}
          className="px-3 py-1.5 rounded-full text-xs font-medium border border-[#E3E8DF] bg-white text-[#2D332E] cursor-pointer"
        >
          Safe-Zone Overlay: {showSafeZone ? 'Aktif' : 'Mati'}
        </button>
      </div>

      <AssetGroup title="Logomark / Icon Only (1:1)" items={LOGOMARK_ASSETS} showSafeZone={showSafeZone} heightClass="h-44" onNotify={onNotify} />
      <AssetGroup title="Stacked Lockup (Splash Screen, Cover, Poster)" items={STACKED_ASSETS} showSafeZone={showSafeZone} heightClass="h-52" onNotify={onNotify} />
      <AssetGroup title="Horizontal Lockup & Wordmark Only" items={HORIZONTAL_ASSETS} showSafeZone={showSafeZone} heightClass="h-32" onNotify={onNotify} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#2D332E]">Favicon &amp; Tab Browser</span>
            <span className="text-[11px] font-mono text-[#5A635C]">16 · 32 · 48 · 180px</span>
          </div>
          <div className="flex items-end gap-6 p-4 rounded-xl bg-[#FAF9F5] border border-[#E3E8DF]">
            {[16, 32, 48].map((sz) => (
              <div key={sz} className="flex flex-col items-center gap-1.5">
                <div style={{ width: sz, height: sz }} className="[&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: favSvg }} />
                <span className="text-[10px] font-mono text-[#5A635C]">{sz}px</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                downloadSvgAsset(favSvg, 'amanharini-favicon');
                onNotify('Mengunduh amanharini-favicon.svg');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-[#E3E8DF] bg-[#FAF9F5] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh favicon.svg
            </button>
            <button
              type="button"
              onClick={() => exportPngAsset(storeIconDark, 180, 180, 'apple-touch-icon', () => onNotify('Ekspor PNG 180×180 selesai'))}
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
                  {showSafeZone && <div className="absolute inset-[10%] border border-dashed border-[#D4A84F] rounded-full pointer-events-none" />}
                </div>
                <span className="text-[11px] text-[#5A635C]">{ic.label}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportPngAsset(storeIconDark, 512, 512, 'amanharini-icon', () => onNotify('Ekspor PNG 512×512 selesai'))}
              className="px-3 py-1.5 rounded-full text-xs font-medium border border-[#E3E8DF] bg-[#FAF9F5] cursor-pointer"
            >
              Ekspor PNG 512×512
            </button>
            <button
              type="button"
              onClick={() => exportPngAsset(storeIconDark, 1024, 1024, 'amanharini-app-store', () => onNotify('Ekspor PNG 1024×1024 selesai'))}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#1E3A32] text-[#F4F0E8] cursor-pointer"
            >
              Ekspor App Store PNG 1024×1024
            </button>
          </div>
        </div>
      </div>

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
                onNotify('Mengunduh amanharini-og-image.svg');
              }}
              className="px-3 py-1.5 rounded-full text-xs font-medium border border-[#E3E8DF] bg-[#FAF9F5] cursor-pointer"
            >
              Unduh SVG
            </button>
            <button
              type="button"
              onClick={() => exportPngAsset(ogSvg, 1200, 630, 'amanharini-og-image', () => onNotify('Ekspor PNG 1200×630 selesai'))}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#1E3A32] text-[#F4F0E8] cursor-pointer"
            >
              Ekspor PNG 1200×630
            </button>
          </div>
        </div>
        <div className="rounded-xl overflow-hidden border border-[#E3E8DF] [&>svg]:w-full [&>svg]:h-auto" dangerouslySetInnerHTML={{ __html: ogSvg }} />
      </div>

      <div className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-[#2D332E]">2. Signature App Icons (24×24 · Khas amanharini)</h3>
          <p className="text-xs text-[#5A635C]">4 Ikon Navigasi Utama (Today, Journal, Tree, Me) + 2 Ikon Aksi Khas (Reflect / Companion &amp; Voice) dengan state Default dan Active (Quiet Gold).</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {NAV_ICON_SPECS.map((spec) => (
            <div key={spec.id} className="bg-white border border-[#E3E8DF] rounded-2xl overflow-hidden flex flex-col">
              <div className="grid grid-cols-2">
                <div className="p-4 flex flex-col items-center gap-2 bg-[#F4F0E8]">
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: buildNavIconSvg(spec, { active: false, ink: '#5B6B64' }) }} />
                    <div className="w-6 h-6 [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: buildNavIconSvg(spec, { active: true, ink: '#1E3A32', gold: '#D4A84F' }) }} />
                  </div>
                  <span className="text-[10px] font-mono text-[#5B6B64]">Light</span>
                </div>
                <div className="p-4 flex flex-col items-center gap-2 bg-[#152822]">
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: buildNavIconSvg(spec, { active: false, ink: '#A7B8AF' }) }} />
                    <div className="w-6 h-6 [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: buildNavIconSvg(spec, { active: true, ink: '#F4F0E8', gold: '#E2BD6B' }) }} />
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
                      downloadSvgAsset(buildNavIconSvg(spec, { active: false, ink: '#1E3A32' }), `amanharini-icon-${spec.id}-default`);
                      onNotify(`Mengunduh ikon ${spec.label} (Default)`);
                    }}
                    className="px-2.5 py-1 rounded-full text-[11px] border border-[#E3E8DF] bg-[#FAF9F5] cursor-pointer"
                  >
                    SVG Default
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadSvgAsset(buildNavIconSvg(spec, { active: true, ink: '#1E3A32', gold: '#D4A84F' }), `amanharini-icon-${spec.id}-active`);
                      onNotify(`Mengunduh ikon ${spec.label} (Active)`);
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
              <div className="text-[10px] uppercase tracking-wider mb-2" style={{ color: sim.dark ? '#A7B8AF' : '#5B6B64' }}>{sim.label}</div>
              <div className="flex items-center justify-around pt-1">
                {BOTTOM_TABS.map((spec) => {
                  const active = simNav === spec.id;
                  const ink = sim.dark ? (active ? '#F4F0E8' : '#A7B8AF') : active ? '#1E3A32' : '#5B6B64';
                  return (
                    <button key={spec.id} type="button" onClick={() => setSimNav(spec.id)} className="flex flex-col items-center gap-1 px-3 py-1 cursor-pointer">
                      <div
                        className="w-5 h-5 [&>svg]:w-full [&>svg]:h-full"
                        dangerouslySetInnerHTML={{ __html: buildNavIconSvg(spec, { active, ink, gold: sim.dark ? '#E2BD6B' : '#D4A84F' }) }}
                      />
                      <span className="text-[10px]" style={{ color: ink, fontWeight: active ? 600 : 400 }}>{spec.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-semibold text-[#2D332E]">3. Palet Warna Resmi (Klik untuk Salin HEX)</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {DESIGN_SWATCHES.map((sw) => (
            <button
              key={sw.name}
              type="button"
              onClick={() => onCopy(sw.hex, `HEX ${sw.hex} disalin`)}
              className="text-left rounded-2xl overflow-hidden border border-[#E3E8DF] bg-white hover:-translate-y-0.5 transition-transform cursor-pointer"
            >
              <div className="h-20 p-3 flex items-end justify-between" style={{ backgroundColor: sw.hex, color: sw.lightText ? '#F4F0E8' : '#2C3330' }}>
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-2">
          <span className="inline-block text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FAF9F5] text-[#5A635C] border border-[#E3E8DF]">Original Entry</span>
          <p className="text-sm leading-relaxed text-[#2D332E]">“Tadi sore rekan kerja mendengarkan ceritaku tanpa terburu-buru.”</p>
          <p className="text-xs text-[#5A635C] pt-2 border-t border-[#E3E8DF]"><strong>Inter</strong> · 15–16px · Regular · Polos tanpa hiasan tambahan.</p>
        </div>
        <div className="bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-2">
          <span className="inline-block text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FAF9F5] text-[#5A635C] border border-[#E3E8DF]">AI Reflection</span>
          <div className="pl-3.5 border-l-2 border-[#5B7A69]">
            <p className="font-serif italic text-lg leading-snug text-[#2D332E]">“Didengarkan dengan utuh sering kali jadi kebaikan yang paling terasa.”</p>
          </div>
          <p className="text-xs text-[#5A635C] pt-2 border-t border-[#E3E8DF]"><strong>Cormorant Garamond</strong> · Italic · Garis vertikal 2px, bukan gelembung chat.</p>
        </div>
        <div className="bg-white border border-[#E3E8DF] rounded-2xl p-5 space-y-2">
          <span className="inline-block text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FAF9F5] text-[#5A635C] border border-[#E3E8DF]">Clear Space &amp; Non-Negotiables</span>
          <ul className="text-xs text-[#5A635C] space-y-1 leading-relaxed list-disc pl-4">
            <li>Clear space minimum logo: 25% lebar ikon.</li>
            <li>Lebar &lt; 120px wajib memakai Logomark 1:1.</li>
            <li>Tanpa skor, tanpa streak, tanpa pohon layu.</li>
            <li>Diam itu valid (AI tidak wajib merespons).</li>
          </ul>
        </div>
      </div>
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
          <article key={item.id} className="rounded-2xl overflow-hidden border border-[#E3E8DF] bg-white flex flex-col">
            <div className={`${heightClass} ${item.bgClass} p-5 flex items-center justify-center relative`}>
              <div className="w-full h-full flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto" dangerouslySetInnerHTML={{ __html: item.svg }} />
              {showSafeZone && <div className="absolute inset-4 border border-dashed border-[#D4A84F]/75 rounded-lg pointer-events-none" />}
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
                  onClick={() => exportPngAsset(item.svg, item.pngWidth, item.pngHeight, item.filename, () => onNotify(`Mengunduh ${item.filename}-${item.pngWidth}x${item.pngHeight}.png`))}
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
