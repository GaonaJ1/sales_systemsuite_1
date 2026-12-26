import {
  Activity,
  BookOpen,
  ClipboardList,
  Cpu,
  FileSpreadsheet,
  HardDrive,
  Kanban,
  LayoutDashboard,
  ListOrdered,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sigma,
  Sun,
  TrendingUp,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import { PageId } from '../types';

interface NavGroup {
  label: string;
  items: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ id: 'Dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Revenue',
    items: [
      { id: 'Customers', label: 'Customers', icon: Users },
      { id: 'Products', label: 'Products', icon: Package },
      { id: 'Pipeline', label: 'Pipeline', icon: Kanban },
      { id: 'Quotes', label: 'Quotes', icon: FileSpreadsheet },
      { id: 'Leads', label: 'Leads', icon: ListOrdered },
      { id: 'Activity', label: 'Activity', icon: ClipboardList },
    ],
  },
  {
    label: 'Operations',
    items: [
      { id: 'Demand', label: 'Demand', icon: TrendingUp },
      { id: 'Floor', label: 'Floor', icon: Activity },
      { id: 'Terminal', label: 'Terminal', icon: Cpu },
      { id: 'Devices', label: 'Devices', icon: HardDrive },
      { id: 'MathLab', label: 'Math Lab', icon: Sigma },
    ],
  },
  {
    label: 'Guide',
    items: [{ id: 'Playbook', label: 'Playbook', icon: BookOpen }],
  },
];

interface SidebarProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  counts: Partial<Record<PageId, number>>;
  historyCount: number;
  lastHistoryLabel?: string;
  onUndo: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenSettings: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activePage,
  onSelectPage,
  counts,
  historyCount,
  lastHistoryLabel,
  onUndo,
  isDark,
  onToggleTheme,
  collapsed,
  onToggleCollapse,
  onOpenSettings,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const renderNav = (compact: boolean) => (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div
          className={`flex h-14 items-center border-b border-line ${
            compact ? 'justify-center px-2' : 'justify-between px-5'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onSelectPage('Dashboard');
              onCloseMobile();
            }}
            title="Sales Suite"
            className="flex items-center gap-2.5 text-left font-display text-base font-bold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="2"
                y="2"
                width="20"
                height="20"
                rx="5"
                fill="var(--accent-main)"
              />
              <path
                d="M7.5 15.5V12.5M12 15.5V9.5M16.5 15.5V7.5"
                stroke="var(--accent-ink)"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            </svg>
            {!compact && <span>Sales Suite</span>}
          </button>
          {!compact && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-md p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink lg:hidden cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav
          className={compact ? 'space-y-2 px-2 py-3' : 'space-y-5 px-3 py-4'}
          aria-label="Primary"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!compact && (
                <div className="mb-1.5 px-2.5 text-[11px] font-medium text-ink-muted">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = item.id === activePage;
                  const count = counts[item.id];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={compact ? item.label : undefined}
                      aria-label={compact ? item.label : undefined}
                      onClick={() => {
                        onSelectPage(item.id);
                        onCloseMobile();
                      }}
                      className={`flex w-full items-center rounded-md text-sm whitespace-nowrap shrink-0 cursor-pointer ${
                        compact
                          ? 'justify-center px-0 py-2.5'
                          : 'justify-between gap-2 px-2.5 py-2'
                      } ${
                        active
                          ? 'bg-accent-soft font-semibold text-accent'
                          : 'font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-accent' : 'text-ink-muted'
                          }`}
                        />
                        {!compact && <span className="truncate">{item.label}</span>}
                      </span>
                      {!compact && typeof count === 'number' && count > 0 && (
                        <span
                          className={`font-numeric text-xs ${
                            active ? 'text-accent' : 'text-ink-muted'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className={`border-t border-line ${compact ? 'p-2' : 'p-3'} space-y-1`}>
        <button
          type="button"
          onClick={onUndo}
          disabled={historyCount === 0}
          title={lastHistoryLabel ? `Undo: ${lastHistoryLabel}` : 'Nothing to undo'}
          aria-label="Undo last change"
          className={`flex w-full items-center rounded-md text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'justify-center px-0 py-2.5' : 'justify-between gap-2 px-2.5 py-2'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Undo2 className="h-4 w-4 text-ink-muted" />
            {!compact && <span>Undo</span>}
          </span>
          {!compact && historyCount > 0 && (
            <span className="font-numeric text-xs text-ink-muted">
              {historyCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          title={compact ? 'Settings' : undefined}
          aria-label={compact ? 'Settings' : undefined}
          className={`flex w-full items-center rounded-md text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-2.5 py-2'
          }`}
        >
          <Settings className="h-4 w-4 text-ink-muted" />
          {!compact && <span>Settings</span>}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={compact ? (isDark ? 'Light mode' : 'Dark mode') : undefined}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className={`flex w-full items-center rounded-md text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-2.5 py-2'
          }`}
        >
          {isDark ? (
            <Sun className="h-4 w-4 text-ink-muted" />
          ) : (
            <Moon className="h-4 w-4 text-ink-muted" />
          )}
          {!compact && <span>{isDark ? 'Light mode' : 'Dark mode'}</span>}
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`hidden lg:flex w-full items-center rounded-md text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-2.5 py-2'
          }`}
        >
          {compact ? (
            <PanelLeftOpen className="h-4 w-4 text-ink-muted" />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4 text-ink-muted" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:shrink-0 lg:border-r lg:border-line transition-[width] duration-150 ${
          collapsed ? 'lg:w-[68px]' : 'lg:w-60'
        }`}
      >
        {renderNav(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] border-r border-line shadow-xl">
            {renderNav(false)}
          </aside>
        </div>
      )}
    </>
  );
}
