import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  ChevronDown,
  ClipboardList,
  Database,
  Download,
  HardDrive,
  Kanban,
  Keyboard,
  ListOrdered,
  Menu,
  MoreHorizontal,
  Package,
  Plus,
  RotateCcw,
  Rows3,
  Search,
  Settings,
  Target,
  Terminal,
  Undo2,
  Upload,
  Users,
} from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { ToastHost } from './components/ToastHost';
import { btnPrimaryClass, btnSecondaryClass } from './components/ui';
import { ActivityView } from './components/views/ActivityView';
import { CustomersView } from './components/views/CustomersView';
import { DashboardView } from './components/views/DashboardView';
import { DemandView } from './components/views/DemandView';
import { DevicesView } from './components/views/DevicesView';
import { FloorView } from './components/views/FloorView';
import { LeadsView } from './components/views/LeadsView';
import { MathLabView } from './components/views/MathLabView';
import { PipelineView } from './components/views/PipelineView';
import { PlaybookView } from './components/views/PlaybookView';
import { ProductsView } from './components/views/ProductsView';
import { QuotesView } from './components/views/QuotesView';
import { TerminalView } from './components/views/TerminalView';
import { AccountabilityDrawer } from './components/windows/AccountabilityDrawer';
import { ApiExplorerDrawer } from './components/windows/ApiExplorerDrawer';
import { CommandPalette } from './components/windows/CommandPalette';
import { CsvImportKind, CsvImportModal } from './components/windows/CsvImportModal';
import { CustomerDetailModal } from './components/windows/CustomerDetailModal';
import { DealEditModal } from './components/windows/DealEditModal';
import { ConfirmWindow } from './components/windows/ModalWindow';
import {
  QuickCreateKind,
  QuickCreateModal,
} from './components/windows/QuickCreateModal';
import { SalesMathModal, SalesMathTab } from './components/windows/SalesMathModal';
import { SettingsModal } from './components/windows/SettingsModal';
import { usePreferences } from './hooks/usePreferences';
import { useSalesStore } from './hooks/useSalesStore';
import { Deal, PageId } from './types';

const PAGE_DESCRIPTIONS: Record<PageId, string> = {
  Dashboard: 'Revenue summary, real-time order pulse, pipeline mix, and backups.',
  Customers: 'Create, edit, search, inspect, and manage customer accounts on the server.',
  Products: 'Maintain SKUs, unit pricing, and available stock levels.',
  Pipeline: 'Track active deals across five stages from lead to close.',
  Quotes: 'Build itemized quotes with server-verified totals, stock deduction, and CSV export.',
  Leads: 'Work FIFO lead queues, priority prospects, and server undo snapshots.',
  Activity: 'Manage customer follow-up tasks and review the persisted activity log.',
  Demand: 'Inspect daily sales trends, 7-day averages, spectrum peaks, and deviations.',
  Floor: 'Monitor live server-streamed traffic, staffing, orders, and zone heatmaps.',
  Terminal: 'Inspect live point-of-sale processor load, temperature, and trace history.',
  Devices: 'Register hardware devices and record timestamped telemetry readings.',
  MathLab: 'Discrete mathematics engines and design system APIs powered by the backend.',
  Playbook: 'Standard sales sequence and catalog tier reference.',
};

const QUICK_CREATE_ITEMS: {
  kind: QuickCreateKind;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { kind: 'customer', label: 'Customer', desc: 'Add account record', icon: Users },
  { kind: 'deal', label: 'Deal', desc: 'Create pipeline opportunity', icon: Kanban },
  { kind: 'product', label: 'Product', desc: 'Add catalog SKU & stock', icon: Package },
  { kind: 'note', label: 'Follow-up task', desc: 'Schedule account reminder', icon: ClipboardList },
  { kind: 'lead', label: 'Queue lead', desc: 'Add to FIFO intake queue', icon: ListOrdered },
  { kind: 'device', label: 'Device', desc: 'Register hardware terminal', icon: HardDrive },
];

export default function App() {
  const [page, setPage] = useState<PageId>('Dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [quickCreateKind, setQuickCreateKind] = useState<QuickCreateKind | null>(
    null,
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<
    'appearance' | 'defaults' | 'shortcuts'
  >('appearance');
  const [apiExplorerOpen, setApiExplorerOpen] = useState(false);
  const [inspectCustomerId, setInspectCustomerId] = useState<number | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [csvImportKind, setCsvImportKind] = useState<CsvImportKind | null>(null);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [salesMathOpen, setSalesMathOpen] = useState(false);
  const [salesMathTab, setSalesMathTab] = useState<SalesMathTab>('margin');
  const [accountabilityOpen, setAccountabilityOpen] = useState(false);

  const openSalesMath = (tab: SalesMathTab = 'margin') => {
    setSalesMathTab(tab);
    setSalesMathOpen(true);
    setMoreMenuOpen(false);
  };

  const newMenuRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const { prefs, isDark, updatePrefs, resetPrefs } = usePreferences();
  const store = useSalesStore();

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (newMenuRef.current && !newMenuRef.current.contains(target)) {
        setNewMenuOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(target)) {
        setMoreMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNewMenuOpen(false);
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setNewMenuOpen(false);
        setMoreMenuOpen(false);
        setPaletteOpen((prev) => !prev);
        return;
      }
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (store.history.length > 0) {
          e.preventDefault();
          void store.undo();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [store]);

  const counts = useMemo<Partial<Record<PageId, number>>>(
    () => ({
      Customers: store.db.customers.length,
      Products: store.db.products.length,
      Pipeline: store.db.deals.length,
      Quotes: store.db.quotes.length,
      Leads: store.db.leads.length + store.db.prospects.length,
      Activity: store.db.notes.filter((n) => !n.done).length,
      Devices: store.db.devices.length,
    }),
    [store.db],
  );

  const inspectedCustomer = useMemo(
    () =>
      inspectCustomerId !== null
        ? store.db.customers.find((c) => c.id === inspectCustomerId) ?? null
        : null,
    [inspectCustomerId, store.db.customers],
  );

  const lastHistoryLabel = store.history[store.history.length - 1]?.label;

  const openSettings = (tab: 'appearance' | 'defaults' | 'shortcuts' = 'appearance') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
    setMoreMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <Sidebar
        activePage={page}
        onSelectPage={setPage}
        counts={counts}
        historyCount={store.history.length}
        lastHistoryLabel={lastHistoryLabel}
        onUndo={() => void store.undo()}
        isDark={isDark}
        onToggleTheme={() => updatePrefs({ theme: isDark ? 'light' : 'dark' })}
        collapsed={prefs.sidebarCollapsed}
        onToggleCollapse={() =>
          updatePrefs({ sidebarCollapsed: !prefs.sidebarCollapsed })
        }
        onOpenSettings={() => openSettings('appearance')}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-md p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-ink-muted sm:inline whitespace-nowrap">
                Sales Suite
              </span>
              <span
                className="hidden text-ink-muted sm:inline"
                aria-hidden="true"
              >
                /
              </span>
              <span className="truncate font-medium text-ink whitespace-nowrap">
                {page === 'MathLab' ? 'Math Lab' : page}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openSalesMath('margin')}
              className={`${btnSecondaryClass} hidden md:inline-flex px-2.5 lg:px-3`}
              title="Sales Math Workbench"
              aria-label="Sales Math Workbench"
            >
              <Calculator className="h-3.5 w-3.5 text-ink-muted" />
              <span className="hidden lg:inline">Sales math</span>
            </button>

            <button
              type="button"
              onClick={() => setAccountabilityOpen(true)}
              className={`${btnSecondaryClass} hidden md:inline-flex px-2.5 lg:px-3`}
              title="Accountability & Quota"
              aria-label="Accountability & Quota"
            >
              <Target className="h-3.5 w-3.5 text-ink-muted" />
              <span className="hidden lg:inline">Goals</span>
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className={`${btnSecondaryClass} px-2.5 sm:px-3`}
              aria-label="Search commands"
            >
              <Search className="h-3.5 w-3.5 text-ink-muted" />
              <span className="hidden md:inline text-ink-muted font-normal">
                Search…
              </span>
              <kbd className="hidden lg:inline rounded border border-line bg-surface-subtle px-1.5 py-0.5 font-numeric text-[10px] text-ink-muted">
                ⌘K
              </kbd>
            </button>

            {store.history.length > 0 && (
              <button
                type="button"
                onClick={() => void store.undo()}
                title={lastHistoryLabel ? `Undo: ${lastHistoryLabel}` : 'Undo'}
                className={`${btnSecondaryClass} hidden sm:inline-flex`}
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Undo last</span>
              </button>
            )}

            <div className="relative" ref={newMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  setNewMenuOpen((v) => !v);
                }}
                aria-expanded={newMenuOpen}
                aria-haspopup="menu"
                className={btnPrimaryClass}
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">New</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-80" />
              </button>
              {newMenuOpen && (
                <div
                  role="menu"
                  aria-label="Quick create"
                  className="absolute right-0 mt-1.5 w-60 overflow-hidden rounded-lg border border-line bg-surface p-1.5 shadow-xl z-40"
                >
                  <div className="px-2.5 py-1.5 text-[11px] font-medium text-ink-muted">
                    Quick create
                  </div>
                  {QUICK_CREATE_ITEMS.map(({ kind, label, desc, icon: Icon }) => (
                    <button
                      key={kind}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setNewMenuOpen(false);
                        setQuickCreateKind(kind);
                      }}
                      className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-surface-subtle cursor-pointer"
                    >
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-ink">
                          {label}
                        </div>
                        <div className="text-[11px] text-ink-muted">{desc}</div>
                      </div>
                    </button>
                  ))}
                  <div className="my-1.5 border-t border-line" />
                  <div className="px-2.5 py-1 text-[11px] font-medium text-ink-muted">
                    Bulk import
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setNewMenuOpen(false);
                      setCsvImportKind('customers');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    <Upload className="h-4 w-4 text-ink-muted" />
                    Import customers (CSV)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setNewMenuOpen(false);
                      setAccountabilityOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    <Target className="h-4 w-4 text-ink-muted" />
                    Log accountability check-in
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setNewMenuOpen(false);
                      setCsvImportKind('products');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    <Upload className="h-4 w-4 text-ink-muted" />
                    Import products (CSV)
                  </button>
                </div>
              )}
            </div>

            <div className="relative" ref={moreMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setNewMenuOpen(false);
                  setMoreMenuOpen((v) => !v);
                }}
                aria-label="More options"
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
                className={`${btnSecondaryClass} px-2.5`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {moreMenuOpen && (
                <div
                  role="menu"
                  aria-label="Workspace options"
                  className="absolute right-0 mt-1.5 w-60 overflow-hidden rounded-lg border border-line bg-surface p-1.5 shadow-xl z-40"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openSettings('appearance')}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    <Settings className="h-4 w-4 text-ink-muted" />
                    Settings &amp; preferences
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openSalesMath('margin')}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    <Calculator className="h-4 w-4 text-ink-muted" />
                    Sales Math Workbench
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setAccountabilityOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    <Target className="h-4 w-4 text-ink-muted" />
                    Accountability &amp; Quota
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setApiExplorerOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    <Terminal className="h-4 w-4 text-ink-muted" />
                    API Explorer
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openSettings('shortcuts')}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    <Keyboard className="h-4 w-4 text-ink-muted" />
                    Keyboard shortcuts
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      updatePrefs({
                        density:
                          prefs.density === 'compact' ? 'comfortable' : 'compact',
                      });
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Rows3 className="h-4 w-4 text-ink-muted" />
                      Compact density
                    </span>
                    <span className="font-numeric text-[11px] text-ink-muted">
                      {prefs.density === 'compact' ? 'On' : 'Off'}
                    </span>
                  </button>

                  <div className="my-1.5 border-t border-line" />

                  <a
                    role="menuitem"
                    href="/api/export/json"
                    download="sales-suite-backup.json"
                    onClick={() => setMoreMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    <Download className="h-4 w-4 text-ink-muted" />
                    Export JSON backup
                  </a>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      void store.generateDemoData();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-surface-subtle cursor-pointer"
                  >
                    <Database className="h-4 w-4 text-ink-muted" />
                    Generate demo data
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setConfirmResetOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-danger hover:bg-danger-soft cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reset starter data
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="mb-6">
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
              {page === 'MathLab' ? 'Math Lab' : page}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              {PAGE_DESCRIPTIONS[page]}
            </p>
          </div>

          {store.isLoading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-24 rounded-lg border border-line bg-surface animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 rounded-lg border border-line bg-surface animate-pulse" />
            </div>
          ) : (
            <>
              {page === 'Dashboard' && (
                <DashboardView
                  db={store.db}
                  pulse={store.pulse}
                  isPulseLive={store.isPulseLive}
                  lowStockThreshold={prefs.lowStockThreshold}
                  onTogglePulse={store.togglePulseLive}
                  onGenerateDemo={store.generateDemoData}
                  onResetDemo={async () => setConfirmResetOpen(true)}
                  onImportBackup={store.importBackup}
                  onNavigate={setPage}
                  onOpenSalesMath={openSalesMath}
                  onOpenAccountability={() => setAccountabilityOpen(true)}
                />
              )}

              {page === 'Customers' && (
                <CustomersView
                  customers={store.db.customers}
                  onAddCustomer={store.addCustomer}
                  onUpdateCustomer={store.updateCustomer}
                  onDeleteCustomer={store.deleteCustomer}
                  onBulkDeleteCustomers={store.bulkDeleteCustomers}
                  onOpenImport={() => setCsvImportKind('customers')}
                  onInspectCustomer={(id) => setInspectCustomerId(id)}
                />
              )}

              {page === 'Products' && (
                <ProductsView
                  products={store.db.products}
                  lowStockThreshold={prefs.lowStockThreshold}
                  onSaveProduct={store.saveProduct}
                  onDeleteProduct={store.deleteProduct}
                  onAdjustStock={store.adjustProductStock}
                  onOpenImport={() => setCsvImportKind('products')}
                />
              )}

              {page === 'Pipeline' && (
                <PipelineView
                  customers={store.db.customers}
                  deals={store.db.deals}
                  customerName={store.customerName}
                  onAddDeal={store.addDeal}
                  onMoveDeal={store.moveDeal}
                  onDeleteDeal={store.deleteDeal}
                  onEditDeal={(deal) => setEditingDeal(deal)}
                />
              )}

              {page === 'Quotes' && (
                <QuotesView
                  customers={store.db.customers}
                  products={store.db.products}
                  quotes={store.db.quotes}
                  defaultTaxPct={prefs.defaultTaxPct}
                  customerName={store.customerName}
                  onSaveQuote={store.saveQuote}
                  onDeleteQuote={store.deleteQuote}
                  onNotify={store.notify}
                />
              )}

              {page === 'Leads' && (
                <LeadsView
                  leads={store.db.leads}
                  prospects={store.db.prospects}
                  history={store.history}
                  onAddLead={store.addLead}
                  onAddLeadsBulk={store.addLeadsBulk}
                  onProcessNextLead={store.processNextLead}
                  onAddProspect={store.addProspect}
                  onProcessNextProspect={store.processNextProspect}
                  onUndo={store.undo}
                />
              )}

              {page === 'Activity' && (
                <ActivityView
                  customers={store.db.customers}
                  notes={store.db.notes}
                  activity={store.activity}
                  customerName={store.customerName}
                  onAddNote={store.addNote}
                  onToggleNote={store.toggleNote}
                  onUpdateNote={store.updateNote}
                  onDeleteNote={store.deleteNote}
                />
              )}

              {page === 'Demand' && (
                <DemandView
                  series={store.demandSeries}
                  sourceLabel={store.demandSource}
                  onLoadSeries={store.loadDemandSeries}
                  onRegenerateDemo={store.regenerateDemoSeries}
                  onNotify={store.notify}
                />
              )}

              {page === 'Floor' && (
                <FloorView
                  mesh={store.floorMesh}
                  zones={store.floorZones}
                  isLive={store.isFloorLive}
                  intervalMs={store.floorIntervalMs}
                  onChangeInterval={store.setFloorIntervalMs}
                  onToggleLive={store.toggleFloorLive}
                />
              )}

              {page === 'Terminal' && (
                <TerminalView
                  reading={store.terminal}
                  history={store.terminalHistory}
                  isLive={store.isTerminalLive}
                  onToggleLive={store.toggleTerminalLive}
                  onRefresh={() => void store.refreshTerminal()}
                />
              )}

              {page === 'Devices' && (
                <DevicesView
                  devices={store.db.devices}
                  telemetry={store.db.telemetry}
                  onAddDevice={store.addDevice}
                  onToggleDevice={store.toggleDevice}
                  onDeleteDevice={store.deleteDevice}
                  onAddReading={store.addTelemetryReading}
                  onDeleteReading={store.deleteTelemetryReading}
                />
              )}

              {page === 'MathLab' && <MathLabView onNotify={store.notify} />}

              {page === 'Playbook' && <PlaybookView />}
            </>
          )}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        db={store.db}
        onNavigate={setPage}
        onQuickCreate={(kind) => setQuickCreateKind(kind)}
        onOpenImport={(kind) => setCsvImportKind(kind)}
        onOpenSalesMath={openSalesMath}
        onOpenAccountability={() => setAccountabilityOpen(true)}
        onOpenSettings={() => openSettings('appearance')}
        onOpenApiExplorer={() => setApiExplorerOpen(true)}
        onInspectCustomer={(id) => setInspectCustomerId(id)}
        onToggleTheme={() => updatePrefs({ theme: isDark ? 'light' : 'dark' })}
        onUndo={() => void store.undo()}
        hasUndo={store.history.length > 0}
      />

      <SalesMathModal
        open={salesMathOpen}
        initialTab={salesMathTab}
        onClose={() => setSalesMathOpen(false)}
        db={store.db}
        defaultTaxPct={prefs.defaultTaxPct}
      />

      <AccountabilityDrawer
        open={accountabilityOpen}
        onClose={() => setAccountabilityOpen(false)}
        db={store.db}
        onSaveGoals={store.saveGoals}
        onAddCheckIn={store.addCheckIn}
        onDeleteCheckIn={store.deleteCheckIn}
        onOpenSalesMath={() => openSalesMath('quota')}
        onOpenActivity={() => setPage('Activity')}
      />

      <CsvImportModal
        kind={csvImportKind}
        onClose={() => setCsvImportKind(null)}
        onImportCustomers={store.importCustomers}
        onImportProducts={store.importProducts}
      />

      <DealEditModal
        deal={editingDeal}
        customers={store.db.customers}
        onClose={() => setEditingDeal(null)}
        onSave={store.updateDeal}
      />

      <QuickCreateModal
        kind={quickCreateKind}
        onClose={() => setQuickCreateKind(null)}
        customers={store.db.customers}
        onAddCustomer={store.addCustomer}
        onAddDeal={store.addDeal}
        onSaveProduct={store.saveProduct}
        onAddNote={store.addNote}
        onAddLead={store.addLead}
        onAddDevice={store.addDevice}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        prefs={prefs}
        onUpdatePrefs={updatePrefs}
        onResetPrefs={resetPrefs}
        initialTab={settingsTab}
      />

      <CustomerDetailModal
        customer={inspectedCustomer}
        deals={store.db.deals}
        quotes={store.db.quotes}
        notes={store.db.notes}
        onClose={() => setInspectCustomerId(null)}
        onAddNote={store.addNote}
        onToggleNote={store.toggleNote}
        onDeleteNote={store.deleteNote}
        onDeleteCustomer={store.deleteCustomer}
      />

      <ApiExplorerDrawer
        open={apiExplorerOpen}
        onClose={() => setApiExplorerOpen(false)}
      />

      <ConfirmWindow
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={store.resetDemoData}
        title="Reset starter dataset?"
        description="This replaces all current customers, products, deals, quotes, tasks, and devices on the server with the initial starter dataset."
        confirmLabel="Reset data"
      />

      <ToastHost toasts={store.toasts} onDismiss={store.dismissToast} />
    </div>
  );
}
