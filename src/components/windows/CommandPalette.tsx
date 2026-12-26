import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Search,
  Sparkles,
  Target,
  Terminal,
  Undo2,
  Upload,
  Users,
  Kanban,
  Package,
  SlidersHorizontal,
} from 'lucide-react';
import { formatMoney } from '../../lib/format';
import { PageId, SalesDB } from '../../types';
import { QuickCreateKind } from './QuickCreateModal';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  meta?: string;
  icon: React.ComponentType<{ className?: string }>;
  onRun: () => void;
}

const PAGES: PageId[] = [
  'Dashboard',
  'Customers',
  'Products',
  'Pipeline',
  'Quotes',
  'Leads',
  'Activity',
  'Demand',
  'Floor',
  'Terminal',
  'Devices',
  'MathLab',
  'Playbook',
];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  db: SalesDB;
  onNavigate: (page: PageId) => void;
  onQuickCreate: (kind: QuickCreateKind) => void;
  onOpenImport?: (kind: 'customers' | 'products') => void;
  onOpenSalesMath?: (tab?: 'margin' | 'commission' | 'quota' | 'growth') => void;
  onOpenAccountability?: () => void;
  onOpenSettings: () => void;
  onOpenApiExplorer: () => void;
  onInspectCustomer: (id: number) => void;
  onToggleTheme: () => void;
  onUndo: () => void;
  hasUndo: boolean;
}

export function CommandPalette({
  open,
  onClose,
  db,
  onNavigate,
  onQuickCreate,
  onOpenImport,
  onOpenSalesMath,
  onOpenAccountability,
  onOpenSettings,
  onOpenApiExplorer,
  onInspectCustomer,
  onToggleTheme,
  onUndo,
  hasUndo,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: 'act-new-cust',
        group: 'Quick create',
        label: 'New customer',
        meta: 'Window',
        icon: Users,
        onRun: () => onQuickCreate('customer'),
      },
      {
        id: 'act-new-deal',
        group: 'Quick create',
        label: 'New deal',
        meta: 'Window',
        icon: Kanban,
        onRun: () => onQuickCreate('deal'),
      },
      {
        id: 'act-new-prod',
        group: 'Quick create',
        label: 'New product',
        meta: 'Window',
        icon: Package,
        onRun: () => onQuickCreate('product'),
      },
      {
        id: 'act-new-task',
        group: 'Quick create',
        label: 'New follow-up task',
        meta: 'Window',
        icon: Sparkles,
        onRun: () => onQuickCreate('note'),
      },
      ...(onOpenImport
        ? [
            {
              id: 'act-imp-cust',
              group: 'Import',
              label: 'Import customers (CSV)',
              meta: 'Window',
              icon: Upload,
              onRun: () => onOpenImport('customers'),
            },
            {
              id: 'act-imp-prod',
              group: 'Import',
              label: 'Import products (CSV)',
              meta: 'Window',
              icon: Upload,
              onRun: () => onOpenImport('products'),
            },
          ]
        : []),
      ...(onOpenSalesMath
        ? [
            {
              id: 'act-sales-math',
              group: 'Tools',
              label: 'Open Sales Math Workbench',
              meta: 'Margin / Quota',
              icon: Calculator,
              onRun: () => onOpenSalesMath('margin'),
            },
            {
              id: 'act-quota-calc',
              group: 'Tools',
              label: 'Quota pacing & coverage calculator',
              meta: 'Sales Math',
              icon: Calculator,
              onRun: () => onOpenSalesMath('quota'),
            },
          ]
        : []),
      ...(onOpenAccountability
        ? [
            {
              id: 'act-accountability',
              group: 'Tools',
              label: 'Open Accountability & Quota drawer',
              meta: 'Check-ins',
              icon: Target,
              onRun: onOpenAccountability,
            },
          ]
        : []),
      {
        id: 'act-settings',
        group: 'Workspace',
        label: 'Open settings & preferences',
        meta: 'Window',
        icon: SlidersHorizontal,
        onRun: onOpenSettings,
      },
      {
        id: 'act-api',
        group: 'Workspace',
        label: 'Open API Explorer & Server Health',
        meta: 'Drawer',
        icon: Terminal,
        onRun: onOpenApiExplorer,
      },
      {
        id: 'act-theme',
        group: 'Workspace',
        label: 'Toggle light / dark theme',
        icon: SlidersHorizontal,
        onRun: onToggleTheme,
      },
      ...(hasUndo
        ? [
            {
              id: 'act-undo',
              group: 'Workspace',
              label: 'Undo last change',
              meta: 'Ctrl+Z',
              icon: Undo2,
              onRun: onUndo,
            },
          ]
        : []),
      ...PAGES.map((p) => ({
        id: `page-${p}`,
        group: 'Navigate',
        label: p === 'MathLab' ? 'Math Lab' : p,
        meta: 'Page',
        icon: ArrowRight,
        onRun: () => onNavigate(p),
      })),
      ...db.customers.slice(0, 20).map((c) => ({
        id: `cust-${c.id}`,
        group: 'Customers',
        label: c.name,
        meta: c.email || `ID ${c.id}`,
        icon: Users,
        onRun: () => onInspectCustomer(c.id),
      })),
      ...db.deals.slice(0, 12).map((d) => ({
        id: `deal-${d.id}`,
        group: 'Deals',
        label: d.title,
        meta: `${d.stage} · ${formatMoney(d.value)}`,
        icon: Kanban,
        onRun: () => onNavigate('Pipeline'),
      })),
    ];

    const q = query.trim().toLowerCase();
    if (!q) return base.slice(0, 22);
    return base
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q) ||
          (item.meta?.toLowerCase().includes(q) ?? false),
      )
      .slice(0, 24);
  }, [
    query,
    db,
    hasUndo,
    onNavigate,
    onQuickCreate,
    onOpenImport,
    onOpenSalesMath,
    onOpenAccountability,
    onOpenSettings,
    onOpenApiExplorer,
    onInspectCustomer,
    onToggleTheme,
    onUndo,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) =>
          items.length ? (i - 1 + items.length) % items.length : 0,
        );
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].onRun();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-line bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 text-ink-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page, customer, deal, or run an action..."
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <kbd className="rounded border border-line bg-surface-subtle px-1.5 py-0.5 font-numeric text-[10px] text-ink-muted shrink-0">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {items.length ? (
            items.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.onRun();
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm cursor-pointer ${
                    active
                      ? 'bg-accent-soft text-accent'
                      : 'text-ink hover:bg-surface-subtle'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-accent' : 'text-ink-muted'
                      }`}
                    />
                    <span className="truncate font-medium">{item.label}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-ink-muted">
                    {item.meta && (
                      <span className="font-numeric max-w-[160px] truncate">
                        {item.meta}
                      </span>
                    )}
                    <span>{item.group}</span>
                  </span>
                </button>
              );
            })
          ) : (
            <div className="px-4 py-10 text-center text-sm text-ink-muted">
              No matches for "{query}".
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line bg-surface-subtle/50 px-4 py-2 text-[11px] text-ink-muted">
          <span>Use ↑ ↓ arrows to navigate · Enter to run</span>
          <span className="font-numeric">{items.length} results</span>
        </div>
      </div>
    </div>
  );
}
