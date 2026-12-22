import {
  Activity,
  BookOpen,
  Bot,
  CheckSquare,
  Compass,
  FileText,
  GitBranch,
  LayoutDashboard,
  Lightbulb,
  MessageSquareText,
  Palette,
  Plug,
  ScrollText,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { ViewId } from '../lib/api.ts';

interface NavGroup {
  label: string;
  items: Array<{ id: ViewId; label: string; icon: typeof LayoutDashboard }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Ruang Kerja Utama',
    items: [
      { id: 'command-center', label: 'Command Center', icon: LayoutDashboard },
      { id: 'ask-workforce', label: 'Ask Your Workforce', icon: MessageSquareText },
      { id: 'creative', label: 'Creative Workspace', icon: FileText },
      { id: 'approvals', label: 'Approval Center', icon: CheckSquare },
    ],
  },
  {
    label: 'Manajemen',
    items: [
      { id: 'workforce', label: 'AI Workforce Studio', icon: Bot },
      { id: 'knowledge', label: 'Knowledge & Constitution', icon: BookOpen },
      { id: 'design-system', label: 'Design System', icon: Palette },
      { id: 'workflows', label: 'Workflow Monitor', icon: GitBranch },
    ],
  },
  {
    label: 'Pertumbuhan',
    items: [
      { id: 'campaigns', label: 'Campaign Studio', icon: Compass },
      { id: 'intelligence', label: 'Intelligence & Learning', icon: Lightbulb },
    ],
  },
  {
    label: 'Administrasi',
    items: [
      { id: 'integrations', label: 'Integrations', icon: Plug },
      { id: 'users', label: 'Users & Roles', icon: Users },
      { id: 'audit-logs', label: 'Audit Logs', icon: ScrollText },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

interface SidebarProps {
  activeView: ViewId;
  pendingApprovalsCount: number;
  onSelect: (view: ViewId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ activeView, pendingApprovalsCount, onSelect, mobileOpen, onCloseMobile }: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-[#F2F0E8] border-r border-[#E3E8DF] w-[264px]">
      <div className="h-16 px-6 flex items-center justify-between border-b border-[#E3E8DF] shrink-0">
        <button
          onClick={() => {
            onSelect('command-center');
            onCloseMobile();
          }}
          className="font-serif text-[22px] font-semibold tracking-tight text-[#244536] whitespace-nowrap cursor-pointer"
        >
          amanharini
        </button>
        <button
          onClick={onCloseMobile}
          aria-label="Tutup navigasi"
          className="lg:hidden p-1.5 text-[#5A635C] hover:text-[#2D332E]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-2 text-[11px] font-medium text-[#5A635C] tracking-wide">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => {
                        onSelect(item.id);
                        onCloseMobile();
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13.5px] transition-colors cursor-pointer text-left ${
                        active
                          ? 'bg-[#244536] text-[#FAF9F5] font-medium'
                          : 'text-[#2D332E] hover:bg-[#E7E5DC]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0 opacity-85" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'approvals' && pendingApprovalsCount > 0 && (
                        <span
                          className={`font-mono text-[11px] tabular-nums shrink-0 ${
                            active ? 'text-[#FAF9F5]' : 'text-[#8A6118] font-medium'
                          }`}
                        >
                          {pendingApprovalsCount}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="px-5 py-4 border-t border-[#E3E8DF] text-[11px] text-[#5A635C] space-y-1 shrink-0">
        <div className="flex items-center gap-1.5 text-[#2D332E] font-medium">
          <Activity className="w-3.5 h-3.5 text-[#244536]" />
          <span>Workforce OS v1.0</span>
        </div>
        <div>Constitution v1.0 · Human in Control</div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{navContent}</aside>
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-[#2D332E]/30" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
