import { useCallback, useEffect, useState } from 'react';
import { Bell, LogOut, Menu } from 'lucide-react';
import type { PublicUser, UserNotification } from './shared/contracts.ts';
import { apiRequest, formatShortTimeId, setAuthToken, subscribeWorkforceEvents, type ViewId } from './lib/api.ts';
import { AuthGate } from './components/AuthGate.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { CommandCenter } from './components/CommandCenter.tsx';
import { AskWorkforce } from './components/AskWorkforce.tsx';
import { CreativeWorkspace } from './components/CreativeWorkspace.tsx';
import { ApprovalCenter } from './components/ApprovalCenter.tsx';
import { KnowledgeCenter, WorkflowMonitor, WorkforceStudio } from './components/ManagementViews.tsx';
import { DesignSystemView } from './components/DesignSystemView.tsx';
import {
  AuditLogsView,
  CampaignStudio,
  IntegrationsView,
  IntelligenceCenter,
  SettingsView,
  UsersRolesView,
} from './components/GrowthAndAdminViews.tsx';

const VIEW_LABELS: Record<ViewId, string> = {
  'command-center': 'Command Center',
  'ask-workforce': 'Ask Your Workforce',
  creative: 'Creative Workspace',
  approvals: 'Approval Center',
  workforce: 'AI Workforce Studio',
  knowledge: 'Knowledge & Constitution Center',
  'design-system': 'AMANHARINI Design System (Env A)',
  workflows: 'Workflow Monitor',
  campaigns: 'Campaign Studio',
  intelligence: 'Intelligence & Learning Center',
  integrations: 'Integrations',
  users: 'Users & Roles',
  'audit-logs': 'Audit Logs',
  settings: 'Settings',
};

export default function App() {
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    bootstrapRequired: boolean;
    envPasscodeConfigured: boolean;
  }>({ loading: true, bootstrapRequired: false, envPasscodeConfigured: false });
  const [user, setUser] = useState<PublicUser | null>(null);
  const [activeView, setActiveView] = useState<ViewId>('command-center');
  const [contextContentId, setContextContentId] = useState<string | undefined>(undefined);
  const [contextApprovalId, setContextApprovalId] = useState<string | undefined>(undefined);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    void apiRequest<{ bootstrapRequired: boolean; envPasscodeConfigured: boolean }>('/auth/status')
      .then((res) => {
        setAuthStatus({
          loading: false,
          bootstrapRequired: res.bootstrapRequired,
          envPasscodeConfigured: res.envPasscodeConfigured,
        });
      })
      .catch(() => {
        setAuthStatus({ loading: false, bootstrapRequired: false, envPasscodeConfigured: false });
      });
  }, []);

  const refreshBadge = useCallback(async () => {
    if (!user) return;
    try {
      const [dash, notifRes] = await Promise.all([
        apiRequest<{ overview: { pendingApprovalsCount: number } }>('/dashboard'),
        apiRequest<{ notifications: UserNotification[] }>('/notifications'),
      ]);
      setPendingApprovalsCount(dash.overview.pendingApprovalsCount);
      setNotifications(notifRes.notifications);
    } catch {
      // Ignore silent badge refresh error
    }
  }, [user]);

  async function handleNotificationClick(n: UserNotification) {
    setNotifOpen(false);
    if (!n.read) {
      try {
        await apiRequest(`/notifications/${n.id}/read`, { method: 'POST' });
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      } catch {
        // Ignore read mark failure
      }
    }
    if (n.targetView && n.targetView in VIEW_LABELS) {
      handleNavigate(n.targetView as ViewId);
    }
  }

  useEffect(() => {
    void refreshBadge();
  }, [refreshBadge]);

  useEffect(() => {
    if (!user) return;
    return subscribeWorkforceEvents((ev) => {
      if (
        ev.type === 'NOTIFICATION_CREATED' ||
        ev.type === 'JOB_UPDATED' ||
        ev.type === 'CONTENT_UPDATED' ||
        ev.type === 'APPROVAL_UPDATED'
      ) {
        void refreshBadge();
      }
    });
  }, [user, refreshBadge]);

  function handleNavigate(view: ViewId, context?: { contentId?: string; approvalId?: string }) {
    setContextContentId(context?.contentId);
    setContextApprovalId(context?.approvalId);
    setActiveView(view);
  }

  async function handleLogout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Always clear local memory session
    }
    setAuthToken(null);
    setUser(null);
    setActiveView('command-center');
    const st = await apiRequest<{ bootstrapRequired: boolean; envPasscodeConfigured: boolean }>('/auth/status');
    setAuthStatus({
      loading: false,
      bootstrapRequired: st.bootstrapRequired,
      envPasscodeConfigured: st.envPasscodeConfigured,
    });
  }

  if (authStatus.loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F5] flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="font-serif text-3xl text-[#244536]">amanharini</div>
          <p className="text-xs text-[#5A635C]">Menyiapkan ruang kerja...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        bootstrapRequired={authStatus.bootstrapRequired}
        envPasscodeConfigured={authStatus.envPasscodeConfigured}
        onAuthenticated={(authenticatedUser) => {
          setUser(authenticatedUser);
          setActiveView('command-center');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#2D332E] flex">
      <Sidebar
        activeView={activeView}
        pendingApprovalsCount={pendingApprovalsCount}
        onSelect={(view) => handleNavigate(view)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Bar */}
        <header className="h-16 sticky top-0 z-30 bg-[#FAF9F5]/95 backdrop-blur-sm border-b border-[#E3E8DF] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka navigasi"
              className="lg:hidden p-2 -ml-2 text-[#2D332E] hover:bg-[#F2F0E8] rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="text-[#5A635C] hidden sm:inline whitespace-nowrap">Workforce OS</span>
              <span className="text-[#A8BDA8] hidden sm:inline">/</span>
              <span className="text-[#2D332E] font-medium truncate">{VIEW_LABELS[activeView]}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative">
            <button
              type="button"
              aria-label="Notifikasi"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                void refreshBadge();
              }}
              className="relative p-2 rounded-lg border border-[#D4DACF] hover:bg-[#F2F0E8] text-[#2D332E] transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {notifications.some((n) => !n.read) && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#244536] text-[#FAF9F5] text-[10px] font-medium flex items-center justify-center">
                  {notifications.filter((n) => !n.read).length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 max-w-[90vw] bg-[#FAF9F5] border border-[#D4DACF] rounded-xl shadow-lg p-3 z-50 space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-[#2D332E]">Notifikasi Terbaru</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-[11px] text-[#5A635C] hover:text-[#2D332E] cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-[#5A635C] px-1 py-3">Belum ada notifikasi.</p>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#E3E8DF]">
                    {notifications.slice(0, 8).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => void handleNotificationClick(n)}
                        className={`w-full text-left px-2 py-2 rounded-lg hover:bg-[#F2F0E8] transition-colors cursor-pointer space-y-0.5 ${
                          n.read ? 'opacity-70' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#2D332E] truncate">{n.title}</span>
                          {!n.read && <span className="w-2 h-2 rounded-full bg-[#244536] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[#5A635C] line-clamp-2">{n.message}</p>
                        <div className="text-[10px] text-[#5A635C]">{formatShortTimeId(n.createdAt)}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="hidden sm:block text-right">
              <div className="text-xs font-medium text-[#2D332E] leading-tight whitespace-nowrap">
                {user.displayName}
              </div>
              <div className="text-[11px] text-[#5A635C] font-mono leading-tight whitespace-nowrap">
                {user.roles[0]}
              </div>
            </div>
            <button
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DACF] hover:bg-[#F2F0E8] text-xs text-[#2D332E] transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-8">
          {activeView === 'command-center' && (
            <CommandCenter user={user} onNavigate={handleNavigate} onDataChanged={() => void refreshBadge()} />
          )}
          {activeView === 'ask-workforce' && (
            <AskWorkforce user={user} onNavigate={handleNavigate} onDataChanged={() => void refreshBadge()} />
          )}
          {activeView === 'creative' && (
            <CreativeWorkspace
              user={user}
              initialContentId={contextContentId}
              onDataChanged={() => void refreshBadge()}
            />
          )}
          {activeView === 'approvals' && (
            <ApprovalCenter
              user={user}
              initialApprovalId={contextApprovalId}
              onOpenContent={(contentId) => handleNavigate('creative', { contentId })}
              onDataChanged={() => void refreshBadge()}
            />
          )}
          {activeView === 'workforce' && (
            <WorkforceStudio user={user} onDataChanged={() => void refreshBadge()} />
          )}
          {activeView === 'knowledge' && (
            <KnowledgeCenter user={user} onDataChanged={() => void refreshBadge()} />
          )}
          {activeView === 'design-system' && <DesignSystemView onNavigate={handleNavigate} />}
          {activeView === 'workflows' && (
            <WorkflowMonitor user={user} onDataChanged={() => void refreshBadge()} />
          )}
          {activeView === 'campaigns' && <CampaignStudio user={user} />}
          {activeView === 'intelligence' && <IntelligenceCenter user={user} />}
          {activeView === 'integrations' && <IntegrationsView user={user} />}
          {activeView === 'users' && <UsersRolesView user={user} />}
          {activeView === 'audit-logs' && <AuditLogsView user={user} />}
          {activeView === 'settings' && <SettingsView user={user} />}
        </main>
      </div>
    </div>
  );
}
