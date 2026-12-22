import { useState } from 'react';
import { BookOpen, Copy, ShieldCheck } from 'lucide-react';
import { CSS_TOKENS_TEXT, TW_CONFIG_TEXT } from '../shared/brandAssets.ts';
import type { ViewId } from '../lib/api.ts';
import { BrandAssetsTab } from './design-system/BrandAssetsTab.tsx';
import { PrototypeSandboxTab } from './design-system/PrototypeSandboxTab.tsx';

type DesignTab = 'prototype' | 'system' | 'tokens';

interface DesignSystemViewProps {
  onNavigate: (view: ViewId) => void;
}

export function DesignSystemView({ onNavigate }: DesignSystemViewProps) {
  const [activeTab, setActiveTab] = useState<DesignTab>('prototype');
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

  return (
    <div className="space-y-6">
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

        <button
          type="button"
          onClick={() => onNavigate('knowledge')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[#E3E8DF] bg-[#FAF9F5] text-[#244536] hover:bg-[#F2F0E8] transition-colors cursor-pointer shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5" />
          Lihat KB-02-002 di Knowledge Center
        </button>
      </div>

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
              activeTab === tab.id ? 'bg-[#1E3A32] text-[#F4F0E8] shadow-xs' : 'text-[#5B6B64] hover:text-[#2C3330]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'prototype' && <PrototypeSandboxTab onNotify={notify} />}
      {activeTab === 'system' && <BrandAssetsTab onNotify={notify} onCopy={copyText} />}
      {activeTab === 'tokens' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[
            { title: 'globals.css', code: CSS_TOKENS_TEXT, msg: 'Token CSS disalin' },
            { title: 'tailwind.config.js', code: TW_CONFIG_TEXT, msg: 'Konfigurasi Tailwind disalin' },
          ].map((block) => (
            <div key={block.title} className="rounded-2xl border border-[#E3E8DF] overflow-hidden bg-[#152822] text-[#F4F0E8]">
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
              <pre className="p-5 text-xs leading-relaxed overflow-x-auto font-mono text-[#E6E2D8]">{block.code}</pre>
            </div>
          ))}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-full text-xs font-medium bg-[#1E3A32] text-[#F4F0E8] border border-[#D4A84F]/40 shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
