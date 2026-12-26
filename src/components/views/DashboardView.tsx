import { useRef } from 'react';
import { Calculator, Database, Download, Pause, Play, RotateCcw, Target, Upload } from 'lucide-react';
import { formatCompactMoney, formatMoney } from '../../lib/format';
import {
  LOW_STOCK_THRESHOLD,
  PageId,
  SalesDB,
  STAGE_PROBABILITY,
  STAGES,
} from '../../types';
import {
  DonutChart,
  LiveWaveform,
  Sparkline,
  StageBarChart,
} from '../Charts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  EmptyState,
  Panel,
  tableCellClass,
  tableHeadClass,
} from '../ui';

interface DashboardViewProps {
  db: SalesDB;
  pulse: { revenue: number[]; orders: number[] };
  isPulseLive: boolean;
  lowStockThreshold?: number;
  onTogglePulse: () => void;
  onGenerateDemo: () => Promise<void>;
  onResetDemo: () => Promise<void>;
  onImportBackup: (file: File) => Promise<void>;
  onNavigate: (page: PageId) => void;
  onOpenSalesMath?: (tab?: 'margin' | 'commission' | 'quota' | 'growth') => void;
  onOpenAccountability?: () => void;
}

export function DashboardView({
  db,
  pulse,
  isPulseLive,
  lowStockThreshold = LOW_STOCK_THRESHOLD,
  onTogglePulse,
  onGenerateDemo,
  onResetDemo,
  onImportBackup,
  onNavigate,
  onOpenSalesMath,
  onOpenAccountability,
}: DashboardViewProps) {
  const backupInputRef = useRef<HTMLInputElement>(null);
  const openDeals = db.deals.filter(
    (d) => d.stage !== 'Won' && d.stage !== 'Lost',
  );
  const closedCount = db.deals.length - openDeals.length;
  const wonDeals = db.deals.filter((d) => d.stage === 'Won');
  const lostDeals = db.deals.filter((d) => d.stage === 'Lost');
  const sumDeals = (list: typeof db.deals) =>
    list.reduce((acc, d) => acc + d.value, 0);

  const wonRevenue = sumDeals(wonDeals);
  const weightedForecast = openDeals.reduce(
    (acc, d) => acc + d.value * STAGE_PROBABILITY[d.stage],
    0,
  );
  const winRate = closedCount ? (wonDeals.length / closedCount) * 100 : 0;
  const quotedTotal = db.quotes.reduce((acc, q) => acc + q.total, 0);

  const stageItems = STAGES.map((stage) => {
    const matching = db.deals.filter((d) => d.stage === stage);
    return {
      stage,
      value: sumDeals(matching),
      count: matching.length,
    };
  });

  const donutSegments = [
    {
      label: 'Won',
      value: sumDeals(wonDeals),
      color: 'var(--accent-main)',
      detail: `${wonDeals.length} ${wonDeals.length === 1 ? 'deal' : 'deals'}`,
    },
    {
      label: 'Proposal',
      value: sumDeals(db.deals.filter((d) => d.stage === 'Proposal')),
      color: '#2e9e7e',
      detail: `${db.deals.filter((d) => d.stage === 'Proposal').length} deals`,
    },
    {
      label: 'Qualified',
      value: sumDeals(db.deals.filter((d) => d.stage === 'Qualified')),
      color: '#6bb89f',
      detail: `${db.deals.filter((d) => d.stage === 'Qualified').length} deals`,
    },
    {
      label: 'Lead',
      value: sumDeals(db.deals.filter((d) => d.stage === 'Lead')),
      color: '#b4c9c1',
      detail: `${db.deals.filter((d) => d.stage === 'Lead').length} deals`,
    },
    {
      label: 'Lost',
      value: sumDeals(lostDeals),
      color: 'var(--warn-main)',
      detail: `${lostDeals.length} ${lostDeals.length === 1 ? 'deal' : 'deals'}`,
    },
  ];

  const lowStock = db.products.filter((p) => p.stock < lowStockThreshold);
  const healthyCount = Math.max(0, db.products.length - lowStock.length);
  const stockTotal = Math.max(1, db.products.length);

  const latestPulseRev = pulse.revenue[pulse.revenue.length - 1] ?? 0;
  const prevPulseRev = pulse.revenue[pulse.revenue.length - 2] ?? latestPulseRev;
  const pulseDelta = latestPulseRev - prevPulseRev;
  const latestOrders = pulse.orders[pulse.orders.length - 1] ?? 0;

  return (
    <div className="space-y-6">
      {/* KPI row with inline trend sparklines */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="flex items-end justify-between gap-3 rounded-lg border border-line bg-surface px-5 py-4">
          <div className="min-w-0">
            <div className="text-xs font-medium text-ink-muted">Won revenue</div>
            <div className="mt-2 font-numeric text-2xl font-semibold tracking-tight text-accent">
              {formatMoney(wonRevenue)}
            </div>
            <div className="mt-1 text-xs text-ink-muted">
              {wonDeals.length} closed won {wonDeals.length === 1 ? 'deal' : 'deals'}
            </div>
          </div>
          <Sparkline
            values={pulse.revenue.slice(-14)}
            color="var(--accent-main)"
          />
        </div>

        <div className="flex items-end justify-between gap-3 rounded-lg border border-line bg-surface px-5 py-4">
          <div className="min-w-0">
            <div className="text-xs font-medium text-ink-muted">
              Weighted forecast
            </div>
            <div className="mt-2 font-numeric text-2xl font-semibold tracking-tight text-ink">
              {formatMoney(weightedForecast)}
            </div>
            <div className="mt-1 text-xs text-ink-muted">
              {openDeals.length} open {openDeals.length === 1 ? 'deal' : 'deals'} weighted by stage
            </div>
          </div>
          <Sparkline
            values={pulse.orders.slice(-14).map((o) => o * 60)}
            color="#2e9e7e"
          />
        </div>

        <div className="rounded-lg border border-line bg-surface px-5 py-4">
          <div className="text-xs font-medium text-ink-muted">Win rate</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-numeric text-2xl font-semibold tracking-tight text-ink">
              {winRate.toFixed(1)}%
            </span>
            <span className="text-xs text-ink-muted">
              {closedCount ? `${wonDeals.length}/${closedCount} closed` : 'no closed deals'}
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-sm bg-surface-subtle">
            <div
              className="h-full rounded-sm bg-accent transition-all duration-300"
              style={{ width: `${Math.max(0, Math.min(100, winRate))}%` }}
            />
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface px-5 py-4">
          <div className="text-xs font-medium text-ink-muted">Deals</div>
          <div className="mt-2 font-numeric text-2xl font-semibold tracking-tight text-ink">
            {db.deals.length}
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            {openDeals.length} active · {closedCount} closed
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface px-5 py-4">
          <div className="text-xs font-medium text-ink-muted">Customers</div>
          <div className="mt-2 font-numeric text-2xl font-semibold tracking-tight text-ink">
            {db.customers.length}
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            Accounts in directory
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface px-5 py-4">
          <div className="text-xs font-medium text-ink-muted">Quoted total</div>
          <div className="mt-2 font-numeric text-2xl font-semibold tracking-tight text-ink">
            {formatMoney(quotedTotal)}
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            {db.quotes.length} saved {db.quotes.length === 1 ? 'quote' : 'quotes'}
          </div>
        </div>
      </div>

      {/* Quota attainment & sales math quick strip */}
      {(onOpenSalesMath || onOpenAccountability) && (
        <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-ink">
                Quota attainment · {db.goals.periodLabel}
              </span>
              <span className="font-numeric text-ink-secondary">
                {formatMoney(wonRevenue)} of {formatMoney(db.goals.revenueQuota)} (
                {Math.min(100, (wonRevenue / Math.max(1, db.goals.revenueQuota)) * 100).toFixed(0)}%)
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-surface-subtle">
              <div
                className="h-full bg-accent transition-all duration-300"
                style={{
                  width: `${Math.min(100, (wonRevenue / Math.max(1, db.goals.revenueQuota)) * 100)}%`,
                }}
              />
            </div>
            <div className="mt-1.5 text-[11px] text-ink-muted">
              {db.checkins.length} check-in{db.checkins.length === 1 ? '' : 's'} logged ·{' '}
              {db.goals.daysLeft} day{db.goals.daysLeft === 1 ? '' : 's'} left in period
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenSalesMath && (
              <button
                type="button"
                onClick={() => onOpenSalesMath('quota')}
                className={btnSecondaryClass}
              >
                <Calculator className="h-3.5 w-3.5" />
                Sales math
              </button>
            )}
            {onOpenAccountability && (
              <button
                type="button"
                onClick={onOpenAccountability}
                className={btnPrimaryClass}
              >
                <Target className="h-3.5 w-3.5" />
                Accountability &amp; quota
              </button>
            )}
          </div>
        </div>
      )}

      {/* Real-time revenue pulse canvas */}
      <Panel
        title="Real-time order pulse"
        subtitle={
          isPulseLive
            ? 'Live simulated checkout stream · updating every 1.2s'
            : 'Stream paused · click Resume stream to continue live telemetry'
        }
        action={
          <button
            type="button"
            onClick={onTogglePulse}
            className={isPulseLive ? btnSecondaryClass : btnPrimaryClass}
          >
            {isPulseLive ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                Pause stream
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Resume stream
              </>
            )}
          </button>
        }
      >
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-6">
            <div>
              <div className="text-[11px] font-medium text-ink-muted">
                Current rate
              </div>
              <div className="font-numeric text-xl font-semibold text-ink">
                {formatCompactMoney(latestPulseRev)}/hr
                <span
                  className={`ml-2 text-xs font-medium ${
                    pulseDelta >= 0 ? 'text-accent' : 'text-warn'
                  }`}
                >
                  {pulseDelta >= 0 ? '+' : ''}
                  {formatCompactMoney(pulseDelta)}
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-ink-muted">
                Orders / hr
              </div>
              <div className="font-numeric text-xl font-semibold text-ink">
                {latestOrders}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-[2px] bg-[#0b6e55] dark:bg-[#43c69e]"
                aria-hidden="true"
              />
              Revenue rate ($/hr)
            </span>
            {isPulseLive && (
              <span className="inline-flex items-center gap-1.5 font-medium text-accent">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse"
                  aria-hidden="true"
                />
                Live
              </span>
            )}
          </div>
        </div>
        <LiveWaveform
          series={[
            {
              label: 'Revenue/hr',
              values: pulse.revenue,
              color: '#0b6e55',
              fillAlpha: 0.2,
            },
          ]}
          height={196}
          min={300}
          max={3300}
          isLive={isPulseLive}
        />
      </Panel>

      {/* Stage breakdown & Donut distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <Panel
          title="Pipeline value by stage"
          subtitle="Total deal value grouped across all five stages"
          className="lg:col-span-6"
          action={
            <button
              type="button"
              onClick={() => onNavigate('Pipeline')}
              className="text-xs font-medium text-accent hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open pipeline
            </button>
          }
        >
          <StageBarChart items={stageItems} />
        </Panel>

        <Panel
          title="Deal mix breakdown"
          subtitle="Hover a segment or row to inspect stage share"
          className="lg:col-span-6"
        >
          <DonutChart
            segments={donutSegments}
            centerLabel="Total value"
            formatValue={formatCompactMoney}
          />
        </Panel>
      </div>

      {/* Low stock & health meter */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <Panel
          title={`Low stock (under ${lowStockThreshold})`}
          subtitle="Items approaching replenishment threshold"
          className="lg:col-span-7"
          padded={false}
          action={
            <button
              type="button"
              onClick={() => onNavigate('Products')}
              className="text-xs font-medium text-accent hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manage catalog
            </button>
          }
        >
          <div className="border-b border-line px-5 py-3.5">
            <div className="mb-1.5 flex items-center justify-between text-xs text-ink-muted">
              <span>Catalog stock health</span>
              <span className="font-numeric">
                {healthyCount} healthy · {lowStock.length} low
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-sm bg-surface-subtle">
              <div
                className="h-full bg-accent transition-all duration-300"
                style={{ width: `${(healthyCount / stockTotal) * 100}%` }}
              />
              <div
                className="h-full bg-warn transition-all duration-300"
                style={{ width: `${(lowStock.length / stockTotal) * 100}%` }}
              />
            </div>
          </div>

          {lowStock.length ? (
            <div className="overflow-x-auto px-5 pb-3 pt-2">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className={tableHeadClass}>Product</th>
                    <th className={tableHeadClass}>SKU</th>
                    <th className={`${tableHeadClass} text-right`}>Left</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStock.map((product) => (
                    <tr
                      key={product.id}
                      className="hover:bg-surface-subtle/60"
                    >
                      <td className={`${tableCellClass} font-medium`}>
                        {product.name}
                      </td>
                      <td
                        className={`${tableCellClass} font-numeric text-xs text-ink-muted`}
                      >
                        {product.sku || '—'}
                      </td>
                      <td
                        className={`${tableCellClass} text-right font-numeric font-semibold text-warn`}
                      >
                        {product.stock} left
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="Inventory is healthy"
              description={`Every catalog item currently has at least ${lowStockThreshold} units in stock.`}
            />
          )}
        </Panel>

        <Panel
          title="Workspace data & backups"
          subtitle="Generate demo records, export full JSON backups, or restore a saved file"
          className="lg:col-span-5"
        >
          <p className="text-sm text-ink-secondary leading-relaxed">
            All records persist on the server in real time. Generate 100
            customers and 20 sales to stress-test charts, or download a backup
            snapshot anytime.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void onGenerateDemo()}
              className={btnPrimaryClass}
            >
              <Database className="h-4 w-4" />
              Generate demo data
            </button>
            <a
              href="/api/export/json"
              download="sales-suite-backup.json"
              className={btnSecondaryClass}
            >
              <Download className="h-4 w-4" />
              Export backup
            </a>
            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void onImportBackup(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className={btnSecondaryClass}
            >
              <Upload className="h-4 w-4" />
              Import backup
            </button>
            <button
              type="button"
              onClick={() => void onResetDemo()}
              className={btnSecondaryClass}
            >
              <RotateCcw className="h-4 w-4" />
              Reset starter data
            </button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
