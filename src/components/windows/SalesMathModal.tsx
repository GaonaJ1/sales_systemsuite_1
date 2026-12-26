import { useEffect, useMemo, useState } from 'react';
import { formatCompactMoney, formatMoney } from '../../lib/format';
import { SalesDB, STAGE_PROBABILITY } from '../../types';
import { btnSecondaryClass, Field, inputClass } from '../ui';
import { ModalWindow } from './ModalWindow';

export type SalesMathTab = 'margin' | 'commission' | 'quota' | 'growth';

interface SalesMathModalProps {
  open: boolean;
  initialTab?: SalesMathTab;
  onClose: () => void;
  db: SalesDB;
  defaultTaxPct?: number;
}

export function SalesMathModal({
  open,
  initialTab = 'margin',
  onClose,
  db,
  defaultTaxPct = 16,
}: SalesMathModalProps) {
  const [tab, setTab] = useState<SalesMathTab>(initialTab);

  // Margin & Markup
  const [unitCost, setUnitCost] = useState('260');
  const [sellPrice, setSellPrice] = useState('450');
  const [qty, setQty] = useState('10');
  const [marginDisc, setMarginDisc] = useState('0');
  const [taxPct, setTaxPct] = useState(String(defaultTaxPct));
  const [fixedCost, setFixedCost] = useState('2400');

  // Discount & Commission
  const [dealVal, setDealVal] = useState('15000');
  const [commDisc, setCommDisc] = useState('10');
  const [commRate, setCommRate] = useState('8');
  const [baseMarginPct, setBaseMarginPct] = useState('42');
  const [accelerator, setAccelerator] = useState(true);

  // Quota & Pacing (seeded from live workspace)
  const wonRevenue = useMemo(
    () =>
      db.deals
        .filter((d) => d.stage === 'Won')
        .reduce((sum, d) => sum + d.value, 0),
    [db.deals],
  );
  const weightedOpen = useMemo(
    () =>
      db.deals
        .filter((d) => d.stage !== 'Won' && d.stage !== 'Lost')
        .reduce((sum, d) => sum + d.value * STAGE_PROBABILITY[d.stage], 0),
    [db.deals],
  );
  const openTotal = useMemo(
    () =>
      db.deals
        .filter((d) => d.stage !== 'Won' && d.stage !== 'Lost')
        .reduce((sum, d) => sum + d.value, 0),
    [db.deals],
  );
  const avgDeal = useMemo(() => {
    const active = db.deals.filter((d) => d.stage !== 'Lost');
    if (!active.length) return 5000;
    return active.reduce((s, d) => s + d.value, 0) / active.length;
  }, [db.deals]);
  const liveWinRate = useMemo(() => {
    const closed = db.deals.filter((d) => d.stage === 'Won' || d.stage === 'Lost');
    if (!closed.length) return 35;
    return (closed.filter((d) => d.stage === 'Won').length / closed.length) * 100;
  }, [db.deals]);

  const [quotaInput, setQuotaInput] = useState(String(db.goals.revenueQuota));
  const [daysLeftInput, setDaysLeftInput] = useState(String(db.goals.daysLeft));
  const [winRateInput, setWinRateInput] = useState(liveWinRate.toFixed(0));

  // Growth projection
  const [startRev, setStartRev] = useState(String(Math.max(5000, Math.round(wonRevenue || 12000))));
  const [growthPct, setGrowthPct] = useState('12');
  const [churnPct, setChurnPct] = useState('3');
  const [months, setMonths] = useState('6');

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setTaxPct(String(defaultTaxPct));
    setQuotaInput(String(db.goals.revenueQuota));
    setDaysLeftInput(String(db.goals.daysLeft));
    setWinRateInput(Math.max(5, Math.min(100, liveWinRate)).toFixed(0));
  }, [open, initialTab, defaultTaxPct, db.goals.revenueQuota, db.goals.daysLeft, liveWinRate]);

  // Margin calculations
  const marginStats = useMemo(() => {
    const c = Math.max(0, Number(unitCost) || 0);
    const p = Math.max(0, Number(sellPrice) || 0);
    const q = Math.max(0, Math.floor(Number(qty) || 0));
    const d = Math.min(99, Math.max(0, Number(marginDisc) || 0));
    const t = Math.min(100, Math.max(0, Number(taxPct) || 0));
    const fx = Math.max(0, Number(fixedCost) || 0);
    const netUnit = p * (1 - d / 100);
    const profitUnit = netUnit - c;
    const grossMargin = netUnit > 0 ? (profitUnit / netUnit) * 100 : 0;
    const markup = c > 0 ? (profitUnit / c) * 100 : 0;
    const revenue = netUnit * q;
    const taxTotal = revenue * (t / 100);
    const grossProfit = profitUnit * q;
    const breakEven = profitUnit > 0 ? Math.ceil(fx / profitUnit) : null;
    return { netUnit, profitUnit, grossMargin, markup, revenue, taxTotal, grossProfit, breakEven };
  }, [unitCost, sellPrice, qty, marginDisc, taxPct, fixedCost]);

  // Commission calculations
  const commStats = useMemo(() => {
    const v = Math.max(0, Number(dealVal) || 0);
    const d = Math.min(95, Math.max(0, Number(commDisc) || 0));
    const r = Math.max(0, Number(commRate) || 0);
    const m = Math.min(99, Math.max(1, Number(baseMarginPct) || 1));
    const netDeal = v * (1 - d / 100);
    const effectiveRate = accelerator && d <= 5 ? r * 1.25 : r;
    const payout = netDeal * (effectiveRate / 100);
    const baseProfit = v * (m / 100);
    const netProfitAfterDisc = netDeal - (v - baseProfit);
    const newMargin = netDeal > 0 ? (netProfitAfterDisc / netDeal) * 100 : 0;
    const volumeLiftPct =
      netProfitAfterDisc > 0 ? (baseProfit / netProfitAfterDisc - 1) * 100 : null;
    return { netDeal, effectiveRate, payout, baseProfit, netProfitAfterDisc, newMargin, volumeLiftPct };
  }, [dealVal, commDisc, commRate, baseMarginPct, accelerator]);

  // Quota calculations
  const quotaStats = useMemo(() => {
    const target = Math.max(1, Number(quotaInput) || 1);
    const days = Math.max(1, Number(daysLeftInput) || 1);
    const wr = Math.max(0.01, Math.min(1, (Number(winRateInput) || 1) / 100));
    const gap = Math.max(0, target - wonRevenue);
    const attainment = (wonRevenue / target) * 100;
    const projected = wonRevenue + weightedOpen;
    const projectedPct = (projected / target) * 100;
    const dailyNeeded = gap / days;
    const weeklyNeeded = dailyNeeded * Math.min(7, days);
    const coverageRatio = gap > 0 ? openTotal / gap : openTotal > 0 ? 99 : 0;
    const dealsNeeded = avgDeal > 0 ? Math.ceil(gap / avgDeal) : 0;
    const oppsNeeded = Math.ceil(dealsNeeded / wr);
    return {
      target,
      gap,
      attainment,
      projected,
      projectedPct,
      dailyNeeded,
      weeklyNeeded,
      coverageRatio,
      dealsNeeded,
      oppsNeeded,
    };
  }, [quotaInput, daysLeftInput, winRateInput, wonRevenue, weightedOpen, openTotal, avgDeal]);

  // Compound growth projection
  const growthRows = useMemo(() => {
    const s = Math.max(0, Number(startRev) || 0);
    const g = (Number(growthPct) || 0) / 100;
    const c = (Number(churnPct) || 0) / 100;
    const n = Math.min(12, Math.max(1, Math.floor(Number(months) || 6)));
    const rows: Array<{ month: number; revenue: number; netDelta: number; cumulative: number }> = [];
    let current = s;
    let cumulative = 0;
    for (let i = 1; i <= n; i++) {
      const next = current * (1 + g - c);
      cumulative += next;
      rows.push({
        month: i,
        revenue: next,
        netDelta: next - current,
        cumulative,
      });
      current = next;
    }
    return rows;
  }, [startRev, growthPct, churnPct, months]);

  const maxProjected = Math.max(1, ...growthRows.map((r) => r.revenue));

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title="Sales Math Workbench"
      subtitle="Interactive margin, discount recovery, quota pacing, and revenue projection calculators"
      size="xl"
      footer={
        <button type="button" onClick={onClose} className={btnSecondaryClass}>
          Close
        </button>
      }
    >
      <div className="mb-5 flex flex-wrap items-center gap-1 rounded-md border border-line bg-surface-subtle p-1">
        {(
          [
            ['margin', 'Margin & markup'],
            ['commission', 'Discount & commission'],
            ['quota', 'Quota pacing'],
            ['growth', 'Growth projection'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex-1 rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
              tab === id
                ? 'bg-surface text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'margin' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field label="Unit cost ($)" htmlFor="sm-cost">
              <input id="sm-cost" type="number" min="0" step="any" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="List price ($)" htmlFor="sm-price">
              <input id="sm-price" type="number" min="0" step="any" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="Discount %" htmlFor="sm-disc">
              <input id="sm-disc" type="number" min="0" max="99" step="any" value={marginDisc} onChange={(e) => setMarginDisc(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="Units sold" htmlFor="sm-qty">
              <input id="sm-qty" type="number" min="0" step="1" value={qty} onChange={(e) => setQty(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="Tax / IVA %" htmlFor="sm-tax">
              <input id="sm-tax" type="number" min="0" max="100" step="any" value={taxPct} onChange={(e) => setTaxPct(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="Fixed overhead ($)" htmlFor="sm-fixed">
              <input id="sm-fixed" type="number" min="0" step="any" value={fixedCost} onChange={(e) => setFixedCost(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
              <div className="text-xs text-ink-muted">Gross margin</div>
              <div className={`mt-1 font-numeric text-lg font-semibold ${marginStats.grossMargin >= 30 ? 'text-accent' : marginStats.grossMargin >= 0 ? 'text-warn' : 'text-danger'}`}>
                {marginStats.grossMargin.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
              <div className="text-xs text-ink-muted">Markup</div>
              <div className="mt-1 font-numeric text-lg font-semibold text-ink">
                {marginStats.markup.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
              <div className="text-xs text-ink-muted">Gross profit</div>
              <div className="mt-1 font-numeric text-lg font-semibold text-ink">
                {formatMoney(marginStats.grossProfit)}
              </div>
            </div>
            <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
              <div className="text-xs text-ink-muted">Break-even units</div>
              <div className="mt-1 font-numeric text-lg font-semibold text-ink">
                {marginStats.breakEven !== null ? marginStats.breakEven : 'N/A'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line px-4 py-3 text-xs text-ink-secondary">
            <span>Net unit price: <strong className="font-numeric text-ink">{formatMoney(marginStats.netUnit)}</strong></span>
            <span>Unit profit: <strong className="font-numeric text-ink">{formatMoney(marginStats.profitUnit)}</strong></span>
            <span>Subtotal: <strong className="font-numeric text-ink">{formatMoney(marginStats.revenue)}</strong></span>
            <span>Total w/ tax: <strong className="font-numeric text-accent">{formatMoney(marginStats.revenue + marginStats.taxTotal)}</strong></span>
          </div>
        </div>
      )}

      {tab === 'commission' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Field label="Deal value ($)" htmlFor="sm-deal">
              <input id="sm-deal" type="number" min="0" step="any" value={dealVal} onChange={(e) => setDealVal(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="Discount %" htmlFor="sm-cdisc">
              <input id="sm-cdisc" type="number" min="0" max="95" step="any" value={commDisc} onChange={(e) => setCommDisc(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="Base commission %" htmlFor="sm-crate">
              <input id="sm-crate" type="number" min="0" max="100" step="any" value={commRate} onChange={(e) => setCommRate(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="Baseline margin %" htmlFor="sm-bm">
              <input id="sm-bm" type="number" min="1" max="99" step="any" value={baseMarginPct} onChange={(e) => setBaseMarginPct(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
          </div>

          <label className="flex items-center justify-between rounded-md border border-line px-4 py-3 text-sm cursor-pointer hover:bg-surface-subtle/50">
            <div>
              <div className="font-medium text-ink">Margin discipline accelerator</div>
              <div className="text-xs text-ink-muted">Apply 1.25× commission boost when discount is 5% or less</div>
            </div>
            <input
              type="checkbox"
              checked={accelerator}
              onChange={(e) => setAccelerator(e.target.checked)}
              className="h-4 w-4 accent-[#0b6e55]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
              <div className="text-xs text-ink-muted">Net deal value</div>
              <div className="mt-1 font-numeric text-lg font-semibold text-ink">
                {formatMoney(commStats.netDeal)}
              </div>
            </div>
            <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
              <div className="text-xs text-ink-muted">Rep payout ({commStats.effectiveRate.toFixed(1)}%)</div>
              <div className="mt-1 font-numeric text-lg font-semibold text-accent">
                {formatMoney(commStats.payout)}
              </div>
            </div>
            <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
              <div className="text-xs text-ink-muted">Post-discount margin</div>
              <div className={`mt-1 font-numeric text-lg font-semibold ${commStats.newMargin >= 20 ? 'text-ink' : 'text-danger'}`}>
                {commStats.newMargin.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
              <div className="text-xs text-ink-muted">Volume needed to offset</div>
              <div className="mt-1 font-numeric text-lg font-semibold text-warn">
                {commStats.volumeLiftPct !== null ? `+${commStats.volumeLiftPct.toFixed(0)}%` : 'Unrecoverable'}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'quota' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Revenue quota ($)" htmlFor="sm-quota">
              <input id="sm-quota" type="number" min="1" step="any" value={quotaInput} onChange={(e) => setQuotaInput(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="Days left in period" htmlFor="sm-days">
              <input id="sm-days" type="number" min="1" max="366" step="1" value={daysLeftInput} onChange={(e) => setDaysLeftInput(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="Expected win rate %" htmlFor="sm-wr">
              <input id="sm-wr" type="number" min="1" max="100" step="any" value={winRateInput} onChange={(e) => setWinRateInput(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
          </div>

          <div className="space-y-2 rounded-md border border-line p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink">
                Live attainment ({formatMoney(wonRevenue)} won of {formatMoney(quotaStats.target)})
              </span>
              <span className="font-numeric font-semibold text-accent">
                {quotaStats.attainment.toFixed(1)}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-sm bg-surface-subtle">
              <div
                className="h-full bg-accent transition-all duration-300"
                style={{ width: `${Math.min(100, quotaStats.attainment)}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-ink-muted">
              <span>Weighted pipeline: <strong className="font-numeric text-ink">{formatMoney(weightedOpen)}</strong></span>
              <span>Projected finish: <strong className="font-numeric text-ink">{formatMoney(quotaStats.projected)} ({quotaStats.projectedPct.toFixed(0)}%)</strong></span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
              <div className="text-xs text-ink-muted">Remaining gap</div>
              <div className="mt-1 font-numeric text-lg font-semibold text-ink">
                {formatCompactMoney(quotaStats.gap)}
              </div>
            </div>
            <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
              <div className="text-xs text-ink-muted">Daily run rate</div>
              <div className="mt-1 font-numeric text-lg font-semibold text-accent">
                {formatCompactMoney(quotaStats.dailyNeeded)}
              </div>
            </div>
            <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
              <div className="text-xs text-ink-muted">Pipeline coverage</div>
              <div className={`mt-1 font-numeric text-lg font-semibold ${quotaStats.coverageRatio >= 3 ? 'text-accent' : 'text-warn'}`}>
                {quotaStats.coverageRatio >= 99 ? 'Covered' : `${quotaStats.coverageRatio.toFixed(1)}×`}
              </div>
            </div>
            <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
              <div className="text-xs text-ink-muted">Deals / opps needed</div>
              <div className="mt-1 font-numeric text-lg font-semibold text-ink">
                {quotaStats.dealsNeeded} / {quotaStats.oppsNeeded}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'growth' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Field label="Starting revenue ($)" htmlFor="sm-srev">
              <input id="sm-srev" type="number" min="0" step="any" value={startRev} onChange={(e) => setStartRev(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="Monthly growth %" htmlFor="sm-g">
              <input id="sm-g" type="number" min="-50" max="200" step="any" value={growthPct} onChange={(e) => setGrowthPct(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="Monthly churn %" htmlFor="sm-ch">
              <input id="sm-ch" type="number" min="0" max="90" step="any" value={churnPct} onChange={(e) => setChurnPct(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
            <Field label="Months" htmlFor="sm-m">
              <input id="sm-m" type="number" min="1" max="12" step="1" value={months} onChange={(e) => setMonths(e.target.value)} className={`${inputClass} font-numeric`} />
            </Field>
          </div>

          <div className="space-y-2.5 rounded-md border border-line p-4">
            {growthRows.map((row) => (
              <div key={row.month} className="grid grid-cols-12 items-center gap-3 text-xs">
                <span className="col-span-2 font-numeric text-ink-muted">M{row.month}</span>
                <div className="col-span-6 h-3 overflow-hidden rounded-sm bg-surface-subtle">
                  <div
                    className="h-full bg-accent transition-all duration-300"
                    style={{ width: `${Math.max(4, (row.revenue / maxProjected) * 100)}%` }}
                  />
                </div>
                <span className="col-span-2 text-right font-numeric font-medium text-ink">
                  {formatCompactMoney(row.revenue)}
                </span>
                <span className={`col-span-2 text-right font-numeric ${row.netDelta >= 0 ? 'text-accent' : 'text-danger'}`}>
                  {row.netDelta >= 0 ? '+' : ''}
                  {formatCompactMoney(row.netDelta)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Net monthly rate: <strong className="font-numeric text-ink">{((Number(growthPct) || 0) - (Number(churnPct) || 0)).toFixed(1)}%</strong></span>
            <span>Cumulative {growthRows.length}-month total: <strong className="font-numeric text-accent">{formatMoney(growthRows[growthRows.length - 1]?.cumulative ?? 0)}</strong></span>
          </div>
        </div>
      )}
    </ModalWindow>
  );
}
