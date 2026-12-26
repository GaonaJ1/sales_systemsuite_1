import { useEffect, useId, useRef, useState } from 'react';
import { formatCompactMoney, formatMoney } from '../lib/format';

/* -------------------------------------------------------------------------- */
/*                                 AreaChart                                  */
/* -------------------------------------------------------------------------- */

interface AreaChartProps {
  values: number[];
  overlayValues?: number[];
  height?: number;
  valueLabel?: string;
  overlayLabel?: string;
  indexLabel?: (i: number) => string;
  formatValue?: (v: number) => string;
  showAxes?: boolean;
  compact?: boolean;
  accentColor?: string;
}

export function AreaChart({
  values,
  overlayValues,
  height = 180,
  valueLabel = 'Value',
  overlayLabel = '7-day avg',
  indexLabel = (i) => `Day ${i + 1}`,
  formatValue = (v) => v.toFixed(1),
  showAxes = true,
  compact = false,
  accentColor = 'var(--accent-main)',
}: AreaChartProps) {
  const gradId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!values.length) {
    return (
      <div
        className="flex items-center justify-center text-xs text-ink-muted"
        style={{ height }}
      >
        No data points to plot.
      </div>
    );
  }

  const width = 640;
  const padL = showAxes ? 48 : 4;
  const padR = showAxes ? 12 : 4;
  const padT = compact ? 6 : 14;
  const padB = showAxes ? 24 : 6;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const combined = overlayValues ? [...values, ...overlayValues] : values;
  const rawMin = Math.min(...combined);
  const rawMax = Math.max(...combined);
  const span = rawMax - rawMin || 1;
  const minVal = compact ? rawMin - span * 0.1 : rawMin - span * 0.1;
  const maxVal = compact ? rawMax + span * 0.1 : rawMax + span * 0.1;
  const range = maxVal - minVal || 1;

  const xOf = (i: number) =>
    padL + (values.length <= 1 ? innerW / 2 : (i / (values.length - 1)) * innerW);
  const yOf = (v: number) => padT + innerH - ((v - minVal) / range) * innerH;

  const linePoints = values.map((v, i) => `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`);
  const polylinePath = `M ${linePoints.join(' L ')}`;
  const areaPath = `${polylinePath} L ${xOf(values.length - 1).toFixed(1)},${(
    padT + innerH
  ).toFixed(1)} L ${xOf(0).toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

  const overlayPath = overlayValues
    ? `M ${overlayValues
        .map((v, i) => `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`)
        .join(' L ')}`
    : null;

  const yTicks = [0, 0.5, 1].map((ratio) => {
    const val = minVal + ratio * range;
    return { y: yOf(val), label: formatValue(val) };
  });

  const handleMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(0, Math.min(innerW, relX - padL));
    const idx = Math.round((clamped / innerW) * (values.length - 1));
    setHoverIdx(Math.max(0, Math.min(values.length - 1, idx)));
  };

  const lastIdx = values.length - 1;
  const activeX = hoverIdx !== null ? xOf(hoverIdx) : null;
  const activeY = hoverIdx !== null ? yOf(values[hoverIdx]) : null;
  const activeOverlayY =
    hoverIdx !== null && overlayValues ? yOf(overlayValues[hoverIdx]) : null;

  return (
    <div className="relative w-full select-none">
      {hoverIdx !== null && !compact && (
        <div
          className="pointer-events-none absolute top-0 z-10 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs shadow-sm"
          style={{
            left: `${Math.min(82, Math.max(8, (xOf(hoverIdx) / width) * 100))}%`,
            transform: 'translateX(-50%)',
          }}
        >
          <div className="font-medium text-ink-muted">{indexLabel(hoverIdx)}</div>
          <div className="mt-0.5 flex items-center gap-3 font-numeric text-ink">
            <span>
              {valueLabel}: <strong>{formatValue(values[hoverIdx])}</strong>
            </span>
            {overlayValues && (
              <span className="text-ink-secondary">
                {overlayLabel}: {formatValue(overlayValues[hoverIdx])}
              </span>
            )}
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        style={{ height }}
        onMouseMove={handleMove}
        onMouseLeave={() => setHoverIdx(null)}
        role="img"
        aria-label={`${valueLabel} line chart`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.26" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {showAxes &&
          yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padL}
                x2={width - padR}
                y1={tick.y}
                y2={tick.y}
                stroke="var(--border-line)"
                strokeWidth="1"
                strokeDasharray={idx === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 8}
                y={tick.y + 3.5}
                textAnchor="end"
                fill="var(--text-muted)"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                {tick.label}
              </text>
            </g>
          ))}

        {showAxes && values.length > 1 && (
          <>
            <text
              x={padL}
              y={height - 6}
              textAnchor="start"
              fill="var(--text-muted)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              {indexLabel(0)}
            </text>
            <text
              x={padL + innerW / 2}
              y={height - 6}
              textAnchor="middle"
              fill="var(--text-muted)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              {indexLabel(Math.floor(lastIdx / 2))}
            </text>
            <text
              x={width - padR}
              y={height - 6}
              textAnchor="end"
              fill="var(--text-muted)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              {indexLabel(lastIdx)}
            </text>
          </>
        )}

        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={polylinePath}
          fill="none"
          stroke={accentColor}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {overlayPath && (
          <path
            d={overlayPath}
            fill="none"
            stroke="var(--warn-main)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray="5 3"
          />
        )}

        {compact && (
          <circle
            cx={xOf(lastIdx)}
            cy={yOf(values[lastIdx])}
            r="3.2"
            fill={accentColor}
            stroke="var(--bg-surface)"
            strokeWidth="1.5"
          />
        )}

        {activeX !== null && activeY !== null && (
          <g>
            <line
              x1={activeX}
              x2={activeX}
              y1={padT}
              y2={padT + innerH}
              stroke="var(--border-line-strong)"
              strokeWidth="1"
            />
            <circle
              cx={activeX}
              cy={activeY}
              r="4"
              fill={accentColor}
              stroke="var(--bg-surface)"
              strokeWidth="2"
            />
            {activeOverlayY !== null && (
              <circle
                cx={activeX}
                cy={activeOverlayY}
                r="3.5"
                fill="var(--warn-main)"
                stroke="var(--bg-surface)"
                strokeWidth="2"
              />
            )}
          </g>
        )}
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Sparkline                                  */
/* -------------------------------------------------------------------------- */

interface SparklineProps {
  values: number[];
  color?: string;
  height?: number;
  width?: number;
}

export function Sparkline({
  values,
  color = 'var(--accent-main)',
  height = 30,
  width = 110,
}: SparklineProps) {
  const gradId = useId();
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 3;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;

  const pts = values.map((v, i) => ({
    x: pad + (i / (values.length - 1)) * innerW,
    y: pad + innerH - ((v - min) / span) * innerH,
  }));

  const line = `M ${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')}`;
  const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)},${(height - pad).toFixed(1)} L ${pts[0].x.toFixed(1)},${(height - pad).toFixed(1)} Z`;
  const tail = pts[pts.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-[30px] w-full max-w-[110px] overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={tail.x} cy={tail.y} r="2.4" fill={color} />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*                               DonutChart                                   */
/* -------------------------------------------------------------------------- */

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
  detail?: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  centerLabel?: string;
  formatValue?: (v: number) => string;
  size?: number;
}

export function DonutChart({
  segments,
  centerLabel = 'Total',
  formatValue = formatCompactMoney,
  size = 188,
}: DonutChartProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const nonZero = segments.filter((s) => s.value > 0);
  const total = nonZero.reduce((sum, s) => sum + s.value, 0);

  const r = 68;
  const stroke = 20;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;

  let cumulative = 0;
  const arcs = nonZero.map((seg) => {
    const fraction = total ? seg.value / total : 0;
    const dashLen = Math.max(0, fraction * circumference - (nonZero.length > 1 ? 2.5 : 0));
    const offset = -cumulative * circumference;
    cumulative += fraction;
    return { ...seg, fraction, dashLen, offset };
  });

  const activeSeg = arcs.find((a) => a.label === hovered) ?? null;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="var(--bg-surface-subtle)"
            strokeWidth={stroke}
          />
          {arcs.map((arc) => {
            const isDim = hovered !== null && hovered !== arc.label;
            return (
              <circle
                key={arc.label}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={arc.color}
                strokeWidth={hovered === arc.label ? stroke + 4 : stroke}
                strokeDasharray={`${arc.dashLen} ${circumference}`}
                strokeDashoffset={arc.offset}
                className="cursor-pointer transition-all duration-200"
                opacity={isDim ? 0.35 : 1}
                onMouseEnter={() => setHovered(arc.label)}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
          <span className="text-[11px] font-medium text-ink-muted truncate max-w-full">
            {activeSeg ? activeSeg.label : centerLabel}
          </span>
          <span className="mt-0.5 font-numeric text-lg font-semibold tracking-tight text-ink">
            {activeSeg ? formatValue(activeSeg.value) : formatValue(total)}
          </span>
          {activeSeg && (
            <span className="font-numeric text-[11px] text-ink-secondary">
              {(activeSeg.fraction * 100).toFixed(1)}%
            </span>
          )}
        </div>
      </div>

      <div className="w-full min-w-0 flex-1 space-y-2">
        {segments.length ? (
          segments.map((seg) => {
            const pct = total ? (seg.value / total) * 100 : 0;
            const isHovered = hovered === seg.label;
            return (
              <button
                key={seg.label}
                type="button"
                onMouseEnter={() => setHovered(seg.label)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(seg.label)}
                onBlur={() => setHovered(null)}
                className={`flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                  isHovered ? 'bg-surface-subtle' : 'hover:bg-surface-subtle/60'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                    style={{ backgroundColor: seg.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-ink">
                    {seg.label}
                  </span>
                  {seg.detail && (
                    <span className="hidden text-ink-muted sm:inline">
                      · {seg.detail}
                    </span>
                  )}
                </span>
                <span className="flex items-baseline gap-2 font-numeric shrink-0">
                  <span className="text-ink-muted">{pct.toFixed(0)}%</span>
                  <span className="font-medium text-ink">
                    {formatValue(seg.value)}
                  </span>
                </span>
              </button>
            );
          })
        ) : (
          <p className="text-xs text-ink-muted">No distribution data yet.</p>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              StageBarChart                                 */
/* -------------------------------------------------------------------------- */

export interface StageBarItem {
  stage: string;
  value: number;
  count: number;
}

export function StageBarChart({ items }: { items: StageBarItem[] }) {
  const maxVal = Math.max(1, ...items.map((i) => i.value));
  const totalVal = items.reduce((s, i) => s + i.value, 0);

  return (
    <div className="space-y-4">
      {items.map((item) => {
        const pct = (item.value / maxVal) * 100;
        const share = totalVal ? (item.value / totalVal) * 100 : 0;
        const barColor =
          item.stage === 'Lost'
            ? 'bg-line-strong'
            : item.stage === 'Won'
              ? 'bg-accent'
              : item.stage === 'Proposal'
                ? 'bg-accent/80'
                : 'bg-accent/55';

        return (
          <div key={item.stage}>
            <div className="mb-1.5 flex items-baseline justify-between gap-4">
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="text-sm font-medium text-ink">{item.stage}</span>
                <span className="text-xs text-ink-muted">
                  {item.count} {item.count === 1 ? 'deal' : 'deals'} ·{' '}
                  {share.toFixed(0)}%
                </span>
              </div>
              <span className="shrink-0 font-numeric text-sm font-medium text-ink">
                {formatMoney(item.value)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-sm bg-surface-subtle">
              <div
                className={`h-full rounded-sm transition-all duration-300 ${barColor}`}
                style={{ width: item.value > 0 ? `${Math.max(2, pct)}%` : '0%' }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             PipelineFunnel                                 */
/* -------------------------------------------------------------------------- */

export function PipelineFunnel({ items }: { items: StageBarItem[] }) {
  const funnelStages = items.filter((i) => i.stage !== 'Lost');
  const lost = items.find((i) => i.stage === 'Lost');
  const maxVal = Math.max(1, ...funnelStages.map((i) => i.value));
  const totalOpenAndWon = funnelStages.reduce((s, i) => s + i.value, 0);

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {funnelStages.map((item, idx) => {
          const widthPct = Math.max(18, (item.value / maxVal) * 100);
          const share = totalOpenAndWon
            ? ((item.value / totalOpenAndWon) * 100).toFixed(0)
            : '0';
          const opacity = 0.45 + idx * 0.18;
          return (
            <div
              key={item.stage}
              className="flex flex-col justify-between rounded-md border border-line bg-surface-subtle/50 p-3.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-ink">
                  {idx + 1}. {item.stage}
                </span>
                <span className="font-numeric text-xs text-ink-muted">
                  {item.count} {item.count === 1 ? 'deal' : 'deals'}
                </span>
              </div>
              <div className="mt-2 font-numeric text-lg font-semibold tracking-tight text-ink">
                {formatCompactMoney(item.value)}
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-sm bg-line/70">
                <div
                  className="h-full rounded-sm bg-accent transition-all duration-300"
                  style={{ width: `${item.value > 0 ? widthPct : 0}%`, opacity }}
                />
              </div>
              <div className="mt-1.5 text-[11px] font-numeric text-ink-muted">
                {share}% of active + won value
              </div>
            </div>
          );
        })}
      </div>
      {lost && lost.count > 0 && (
        <div className="flex items-center justify-between border-t border-line pt-2 text-xs text-ink-muted">
          <span>Closed lost (excluded from active funnel)</span>
          <span className="font-numeric text-ink-secondary">
            {lost.count} {lost.count === 1 ? 'deal' : 'deals'} ·{' '}
            {formatMoney(lost.value)}
          </span>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               SpectrumChart                                */
/* -------------------------------------------------------------------------- */

export interface SpectrumBin {
  k: number;
  periodDays: number;
  magnitude: number;
  isPeak: boolean;
}

export function SpectrumChart({
  bins,
  height = 175,
}: {
  bins: SpectrumBin[];
  height?: number;
}) {
  const [hovered, setHovered] = useState<SpectrumBin | null>(null);
  if (!bins.length) return null;

  const maxMag = Math.max(1, ...bins.map((b) => b.magnitude));
  const width = 640;
  const padL = 40;
  const padR = 12;
  const padT = 16;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const barW = Math.max(2, innerW / bins.length - 2);

  return (
    <div className="relative w-full select-none">
      {hovered && (
        <div className="pointer-events-none absolute right-2 top-0 z-10 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs shadow-sm">
          <span className="font-numeric font-medium text-ink">
            {hovered.periodDays.toFixed(1)}d cycle
          </span>
          <span className="ml-2 font-numeric text-ink-muted">
            Power {hovered.magnitude.toFixed(0)}
          </span>
          {hovered.isPeak && (
            <span className="ml-2 font-medium text-accent">Peak</span>
          )}
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        style={{ height }}
        role="img"
        aria-label="Frequency spectrum chart"
      >
        {[0, 0.5, 1].map((r) => {
          const y = padT + innerH * (1 - r);
          return (
            <g key={r}>
              <line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                stroke="var(--border-line)"
                strokeWidth="1"
                strokeDasharray={r === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--text-muted)"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                {Math.round(maxMag * r)}
              </text>
            </g>
          );
        })}

        {bins.map((bin, idx) => {
          const h = (bin.magnitude / maxMag) * innerH;
          const x = padL + (idx / bins.length) * innerW + 1;
          const y = padT + innerH - h;
          const fill = bin.isPeak
            ? 'var(--accent-main)'
            : hovered?.k === bin.k
              ? 'var(--warn-main)'
              : 'var(--border-line-strong)';
          return (
            <rect
              key={bin.k}
              x={x}
              y={y}
              width={barW}
              height={Math.max(1, h)}
              rx="1.5"
              fill={fill}
              className="cursor-pointer transition-colors duration-150"
              onMouseEnter={() => setHovered(bin)}
              onMouseLeave={() => setHovered(null)}
            />
          );
        })}

        <text
          x={padL}
          y={height - 6}
          textAnchor="start"
          fill="var(--text-muted)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          Long cycles ({bins[0]?.periodDays.toFixed(0)}d)
        </text>
        <text
          x={width - padR}
          y={height - 6}
          textAnchor="end"
          fill="var(--text-muted)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          Short cycles ({bins[bins.length - 1]?.periodDays.toFixed(1)}d)
        </text>
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               DeviationBars                                */
/* -------------------------------------------------------------------------- */

export function DeviationBars({
  values,
  height = 140,
}: {
  values: number[];
  height?: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (!values.length) return null;

  const maxAbs = Math.max(1, ...values.map((v) => Math.abs(v)));
  const width = 640;
  const padL = 40;
  const padR = 12;
  const padT = 10;
  const padB = 22;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const midY = padT + innerH / 2;
  const barW = Math.max(1.5, innerW / values.length - 1);

  return (
    <div className="relative w-full select-none">
      {hoverIdx !== null && (
        <div className="pointer-events-none absolute right-2 top-0 z-10 rounded-md border border-line bg-surface px-2.5 py-1 text-xs shadow-sm font-numeric">
          Day {hoverIdx + 1}:{' '}
          <strong className={values[hoverIdx] >= 0 ? 'text-accent' : 'text-warn'}>
            {values[hoverIdx] >= 0 ? '+' : ''}
            {values[hoverIdx].toFixed(1)}
          </strong>
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        style={{ height }}
        onMouseLeave={() => setHoverIdx(null)}
        role="img"
        aria-label="Daily deviation from 7-day average"
      >
        <line
          x1={padL}
          x2={width - padR}
          y1={midY}
          y2={midY}
          stroke="var(--border-line-strong)"
          strokeWidth="1"
        />
        <text
          x={padL - 8}
          y={padT + 8}
          textAnchor="end"
          fill="var(--text-muted)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          +{maxAbs.toFixed(0)}
        </text>
        <text
          x={padL - 8}
          y={midY + 3.5}
          textAnchor="end"
          fill="var(--text-muted)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          0
        </text>
        <text
          x={padL - 8}
          y={padT + innerH}
          textAnchor="end"
          fill="var(--text-muted)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          -{maxAbs.toFixed(0)}
        </text>

        {values.map((v, i) => {
          const x = padL + (i / values.length) * innerW;
          const barH = (Math.abs(v) / maxAbs) * (innerH / 2 - 2);
          const y = v >= 0 ? midY - barH : midY;
          return (
            <rect
              key={i}
              x={x}
              y={y}
              width={barW}
              height={Math.max(1, barH)}
              fill={v >= 0 ? 'var(--accent-main)' : 'var(--warn-main)'}
              opacity={hoverIdx === null || hoverIdx === i ? 0.85 : 0.35}
              onMouseEnter={() => setHoverIdx(i)}
            />
          );
        })}

        <text
          x={padL}
          y={height - 5}
          textAnchor="start"
          fill="var(--text-muted)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          Day 1
        </text>
        <text
          x={width - padR}
          y={height - 5}
          textAnchor="end"
          fill="var(--text-muted)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          Day {values.length}
        </text>
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               LiveWaveform                                 */
/* -------------------------------------------------------------------------- */

export interface WaveformSeries {
  label: string;
  values: number[];
  color: string;
  fillAlpha?: number;
}

interface LiveWaveformProps {
  series: WaveformSeries[];
  height?: number;
  min?: number;
  max?: number;
  unit?: string;
  darkSurface?: boolean;
  isLive?: boolean;
}

export function LiveWaveform({
  series,
  height = 200,
  min,
  max,
  unit = '',
  darkSurface = false,
  isLive = true,
}: LiveWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef(0);
  const seriesRef = useRef(series);
  seriesRef.current = series;

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;

    const draw = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(240, Math.floor(rect.width));
      const h = height;

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const style = getComputedStyle(document.documentElement);
      const lineColor = darkSurface
        ? 'rgba(136, 155, 147, 0.18)'
        : style.getPropertyValue('--border-line').trim() || '#dce1dd';
      const labelColor = darkSurface
        ? '#8ea39a'
        : style.getPropertyValue('--text-muted').trim() || '#5b6b64';

      const padL = 42;
      const padR = 14;
      const padT = 14;
      const padB = 20;
      const innerW = w - padL - padR;
      const innerH = h - padT - padB;

      const activeSeries = seriesRef.current;
      const allValues = activeSeries.flatMap((s) => s.values);
      if (!allValues.length) return;

      const dataMin = min ?? Math.floor(Math.min(...allValues) * 0.85);
      const dataMax = max ?? Math.ceil(Math.max(...allValues) * 1.15);
      const span = dataMax - dataMin || 1;

      // Grid lines & labels
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = labelColor;

      const gridSteps = 4;
      for (let g = 0; g <= gridSteps; g++) {
        const ratio = g / gridSteps;
        const y = padT + innerH * ratio;
        ctx.beginPath();
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1;
        if (g !== gridSteps) {
          ctx.setLineDash([3, 3]);
        } else {
          ctx.setLineDash([]);
        }
        ctx.moveTo(padL, y);
        ctx.lineTo(w - padR, y);
        ctx.stroke();

        const tickVal = dataMax - ratio * span;
        ctx.fillText(`${Math.round(tickVal)}${unit}`, padL - 6, y);
      }
      ctx.setLineDash([]);

      // Subtle vertical sweep line when live
      if (isLive && !prefersReduced) {
        phaseRef.current = (phaseRef.current + 0.014) % 1;
        const pulseX = padL + innerW * 0.995;
        ctx.beginPath();
        const sweepGrad = ctx.createLinearGradient(pulseX - 48, 0, pulseX, 0);
        sweepGrad.addColorStop(0, 'rgba(67, 198, 158, 0)');
        sweepGrad.addColorStop(1, darkSurface ? 'rgba(67, 198, 158, 0.14)' : 'rgba(11, 110, 85, 0.08)');
        ctx.fillStyle = sweepGrad;
        ctx.fillRect(Math.max(padL, pulseX - 48), padT, Math.min(48, innerW), innerH);
      }

      // Draw each series as smooth quadratic curve
      activeSeries.forEach((s) => {
        if (s.values.length < 2) return;
        const points = s.values.map((v, i) => {
          const clamped = Math.max(dataMin, Math.min(dataMax, v));
          return {
            x: padL + (i / (s.values.length - 1)) * innerW,
            y: padT + innerH - ((clamped - dataMin) / span) * innerH,
          };
        });

        const buildCurve = () => {
          ctx.moveTo(points[0].x, points[0].y);
          for (let i = 1; i < points.length - 1; i++) {
            const mx = (points[i].x + points[i + 1].x) / 2;
            const my = (points[i].y + points[i + 1].y) / 2;
            ctx.quadraticCurveTo(points[i].x, points[i].y, mx, my);
          }
          const last = points[points.length - 1];
          ctx.lineTo(last.x, last.y);
        };

        // Area fill
        if ((s.fillAlpha ?? 0.16) > 0) {
          ctx.beginPath();
          buildCurve();
          const last = points[points.length - 1];
          ctx.lineTo(last.x, padT + innerH);
          ctx.lineTo(points[0].x, padT + innerH);
          ctx.closePath();

          const grad = ctx.createLinearGradient(0, padT, 0, padT + innerH);
          grad.addColorStop(0, hexToRgba(s.color, s.fillAlpha ?? 0.18));
          grad.addColorStop(1, hexToRgba(s.color, 0.01));
          ctx.fillStyle = grad;
          ctx.fill();
        }

        // Line stroke
        ctx.beginPath();
        buildCurve();
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2.1;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();

        // Pulsing live head marker
        const head = points[points.length - 1];
        if (isLive && !prefersReduced) {
          const ringRadius = 4 + Math.sin(phaseRef.current * Math.PI * 2) * 3.5 + 3;
          ctx.beginPath();
          ctx.arc(head.x, head.y, ringRadius, 0, Math.PI * 2);
          ctx.fillStyle = hexToRgba(s.color, 0.24);
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(head.x, head.y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.strokeStyle = darkSurface ? '#101815' : '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });

      if (isLive && !prefersReduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    const resizeObserver = new ResizeObserver(() => draw());
    resizeObserver.observe(container);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, [series, height, min, max, unit, darkSurface, isLive]);

  return (
    <div ref={containerRef} className="w-full" style={{ height }}>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}

function hexToRgba(color: string, alpha: number): string {
  const c = color.trim();
  if (c.startsWith('#') && (c.length === 7 || c.length === 4)) {
    let r = 0;
    let g = 0;
    let b = 0;
    if (c.length === 7) {
      r = parseInt(c.slice(1, 3), 16);
      g = parseInt(c.slice(3, 5), 16);
      b = parseInt(c.slice(5, 7), 16);
    } else {
      r = parseInt(c[1] + c[1], 16);
      g = parseInt(c[2] + c[2], 16);
      b = parseInt(c[3] + c[3], 16);
    }
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return c;
}

/* -------------------------------------------------------------------------- */
/*                                 ArcGauge                                   */
/* -------------------------------------------------------------------------- */

interface ArcGaugeProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  statusLabel: string;
  tone: 'nominal' | 'warn' | 'critical';
}

export function ArcGauge({
  label,
  value,
  min,
  max,
  unit,
  statusLabel,
  tone,
}: ArcGaugeProps) {
  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  const r = 68;
  const cx = 96;
  const cy = 98;
  const startAngle = -210;
  const endAngle = 30;
  const sweep = endAngle - startAngle;
  const activeAngle = startAngle + sweep * ratio;

  const toXY = (deg: number, radius = r) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    };
  };

  const describeArc = (fromDeg: number, toDeg: number, radius = r) => {
    const start = toXY(fromDeg, radius);
    const end = toXY(toDeg, radius);
    const largeArc = toDeg - fromDeg > 180 ? 1 : 0;
    return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(
      2,
    )} ${end.y.toFixed(2)}`;
  };

  const strokeColor =
    tone === 'critical'
      ? '#f27c72'
      : tone === 'warn'
        ? '#f0a35e'
        : '#43c69e';

  const tickAngles = Array.from({ length: 13 }, (_, i) => startAngle + (sweep / 12) * i);
  const needleTip = toXY(activeAngle, r - 12);

  return (
    <div className="flex flex-col items-center rounded-lg border border-[#2a3732] bg-[#101815] px-6 py-5 text-[#eaf1ed]">
      <div className="text-xs font-medium tracking-wide text-[#90a59d]">
        {label}
      </div>
      <div className="relative mt-2 h-[152px] w-[192px]">
        <svg viewBox="0 0 192 152" className="h-full w-full">
          {/* Precision outer dial ticks */}
          {tickAngles.map((deg, idx) => {
            const major = idx % 3 === 0;
            const inner = toXY(deg, r + (major ? 10 : 12));
            const outer = toXY(deg, r + 16);
            return (
              <line
                key={idx}
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke={major ? '#587067' : '#2c3c36'}
                strokeWidth={major ? '1.6' : '1'}
                strokeLinecap="round"
              />
            );
          })}

          <path
            d={describeArc(startAngle, endAngle)}
            fill="none"
            stroke="#22302b"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d={describeArc(startAngle, Math.max(startAngle + 0.5, activeAngle))}
            fill="none"
            stroke={strokeColor}
            strokeWidth="12"
            strokeLinecap="round"
            style={{
              transition: 'stroke 240ms ease',
              filter: `drop-shadow(0 0 6px ${hexToRgba(strokeColor, 0.35)})`,
            }}
          />
          <circle
            cx={needleTip.x}
            cy={needleTip.y}
            r="3"
            fill="#f4f8f5"
            style={{ transition: 'all 240ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-5">
          <span className="font-numeric text-4xl font-semibold tracking-tight text-[#f4f8f5]">
            {value}
            <span className="ml-0.5 text-lg font-normal text-[#90a59d]">
              {unit}
            </span>
          </span>
        </div>
      </div>
      <div className="mt-1 flex w-full items-center justify-between border-t border-[#222f2a] pt-3 text-xs">
        <span className="font-numeric text-[#7f958d]">
          Range {min}–{max}
          {unit}
        </span>
        <span style={{ color: strokeColor }} className="font-medium">
          {statusLabel}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               FloorHeatmap                                 */
/* -------------------------------------------------------------------------- */

export interface FloorZoneGrid {
  zone: string;
  cells: number[]; // 0..100 intensity per slot
}

export function FloorHeatmap({
  zones,
  columns = 12,
}: {
  zones: FloorZoneGrid[];
  columns?: number;
}) {
  return (
    <div className="space-y-2.5 overflow-x-auto">
      <div className="min-w-[440px] space-y-2">
        {zones.map((row) => (
          <div
            key={row.zone}
            className="grid grid-cols-[110px_1fr] items-center gap-3"
          >
            <span className="truncate text-xs font-medium text-ink-secondary">
              {row.zone}
            </span>
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
            >
              {row.cells.map((val, idx) => {
                const clamped = Math.max(0, Math.min(100, val));
                const alpha = 0.08 + (clamped / 100) * 0.85;
                return (
                  <div
                    key={idx}
                    title={`${row.zone} · Slot ${idx + 1}: ${Math.round(clamped)}% load`}
                    className="h-7 rounded-[4px] border border-line/60 transition-colors duration-300"
                    style={{
                      backgroundColor: `rgba(11, 110, 85, ${alpha.toFixed(2)})`,
                    }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-line pt-2.5 text-[11px] text-ink-muted">
        <span>Older samples</span>
        <div className="flex items-center gap-1.5">
          <span>Low</span>
          {[0.12, 0.3, 0.52, 0.72, 0.92].map((a) => (
            <span
              key={a}
              className="h-3 w-4 rounded-[2px]"
              style={{ backgroundColor: `rgba(11, 110, 85, ${a})` }}
              aria-hidden="true"
            />
          ))}
          <span>High</span>
        </div>
        <span>Now</span>
      </div>
    </div>
  );
}
