import { useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { ZoneHeatmapRow } from '../../hooks/useSalesStore';
import { FloorMesh, FloorMetricKey } from '../../types';
import { AreaChart, FloorHeatmap, LiveWaveform } from '../Charts';
import { btnPrimaryClass, btnSecondaryClass, Panel } from '../ui';

interface FloorViewProps {
  mesh: FloorMesh;
  zones: ZoneHeatmapRow[];
  isLive: boolean;
  intervalMs: number;
  onChangeInterval: (ms: number) => void;
  onToggleLive: () => void;
}

const METRIC_META: Record<
  FloorMetricKey,
  { unit: string; description: string; color: string }
> = {
  Visitors: {
    unit: 'people',
    description: 'Active shoppers counted across store entrances',
    color: '#0b6e55',
  },
  'Staff on floor': {
    unit: 'associates',
    description: 'Team members currently assigned to sales zones',
    color: '#64748b',
  },
  'Orders per hour': {
    unit: 'orders/hr',
    description: 'Rolling checkout throughput rate',
    color: '#d97706',
  },
  'Stock picks': {
    unit: 'picks',
    description: 'Backroom fulfillment requests in the last window',
    color: '#2563eb',
  },
};

const SPEED_OPTIONS = [
  { label: '0.5s', ms: 500 },
  { label: '1s', ms: 1000 },
  { label: '2s', ms: 2000 },
];

export function FloorView({
  mesh,
  zones,
  isLive,
  intervalMs,
  onChangeInterval,
  onToggleLive,
}: FloorViewProps) {
  const [enabledStreams, setEnabledStreams] = useState<FloorMetricKey[]>([
    'Visitors',
    'Orders per hour',
    'Stock picks',
  ]);

  const toggleStream = (key: FloorMetricKey) => {
    setEnabledStreams((prev) =>
      prev.includes(key)
        ? prev.length > 1
          ? prev.filter((k) => k !== key)
          : prev
        : [...prev, key],
    );
  };

  const entries = Object.entries(mesh) as Array<[FloorMetricKey, number[]]>;
  const compositeSeries = enabledStreams.map((key) => ({
    label: key,
    values: mesh[key],
    color: METRIC_META[key].color,
    fillAlpha: key === 'Visitors' ? 0.14 : 0.06,
  }));

  return (
    <div className="space-y-6">
      <Panel
        title="Simulated store floor feed"
        subtitle={
          isLive
            ? `Live feed running — sampling every ${intervalMs / 1000}s (24-point rolling window)`
            : 'Feed paused — start the stream to watch simulated floor activity update continuously'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-0.5 rounded-md border border-line bg-surface-subtle p-0.5"
              role="group"
              aria-label="Refresh rate"
            >
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt.ms}
                  type="button"
                  onClick={() => onChangeInterval(opt.ms)}
                  className={`rounded px-2.5 py-1 text-xs font-numeric font-medium cursor-pointer ${
                    intervalMs === opt.ms
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onToggleLive}
              className={isLive ? btnSecondaryClass : btnPrimaryClass}
            >
              {isLive ? (
                <>
                  <Pause className="h-4 w-4" />
                  Stop live feed
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Start live feed
                </>
              )}
            </button>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {entries.map(([key]) => {
              const active = enabledStreams.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleStream(key)}
                  className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    active
                      ? 'border-line-strong bg-surface text-ink'
                      : 'border-transparent bg-surface-subtle/60 text-ink-muted hover:text-ink'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-[2px]"
                    style={{
                      backgroundColor: active
                        ? METRIC_META[key].color
                        : 'var(--border-line-strong)',
                    }}
                    aria-hidden="true"
                  />
                  {key}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 text-xs">
            {isLive && (
              <span
                className="h-2 w-2 rounded-full bg-accent animate-pulse"
                aria-hidden="true"
              />
            )}
            <span className={isLive ? 'font-medium text-accent' : 'text-ink-muted'}>
              {isLive ? 'Streaming live' : 'Paused'}
            </span>
          </div>
        </div>

        <LiveWaveform
          series={compositeSeries}
          height={220}
          isLive={isLive}
        />
      </Panel>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {entries.map(([key, values]) => {
          const latest = values[values.length - 1] ?? 0;
          const prev = values[values.length - 2] ?? latest;
          const delta = latest - prev;
          const minV = Math.min(...values);
          const maxV = Math.max(...values);
          const avgV = values.reduce((a, b) => a + b, 0) / (values.length || 1);
          const meta = METRIC_META[key];
          const deltaText =
            delta === 0
              ? 'Unchanged'
              : delta > 0
                ? `+${delta} vs prev`
                : `${delta} vs prev`;

          return (
            <Panel key={key}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-ink">{key}</h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {meta.description}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-numeric text-3xl font-semibold tracking-tight text-ink">
                    {latest}
                  </div>
                  <div className="text-xs font-numeric text-ink-muted">
                    {deltaText} · {meta.unit}
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-line">
                <AreaChart
                  values={values}
                  height={110}
                  valueLabel={key}
                  showAxes={false}
                  compact
                  accentColor={meta.color}
                  formatValue={(v) => String(Math.round(v))}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-numeric text-ink-muted">
                <span>Min {minV}</span>
                <span>Avg {avgV.toFixed(1)}</span>
                <span>Max {maxV}</span>
              </div>
            </Panel>
          );
        })}
      </div>

      <Panel
        title="Store zone activity heatmap"
        subtitle="Simulated traffic density rolling across four store zones in real time"
      >
        <FloorHeatmap zones={zones} columns={12} />
      </Panel>
    </div>
  );
}
