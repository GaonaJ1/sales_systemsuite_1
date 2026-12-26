import { useMemo, useRef } from 'react';
import { RefreshCw, Upload } from 'lucide-react';
import { analyzeDemandSeries, parseSalesCsv } from '../../lib/format';
import { AreaChart, DeviationBars, SpectrumChart } from '../Charts';
import { btnPrimaryClass, btnSecondaryClass, MetricCell, Panel } from '../ui';

interface DemandViewProps {
  series: number[];
  sourceLabel: string;
  onLoadSeries: (values: number[], label: string) => void;
  onRegenerateDemo: () => void;
  onNotify: (text: string, tone: 'info' | 'success' | 'warning' | 'danger') => void;
}

export function DemandView({
  series,
  sourceLabel,
  onLoadSeries,
  onRegenerateDemo,
  onNotify,
}: DemandViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const analysis = useMemo(() => analyzeDemandSeries(series), [series]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const result = await parseSalesCsv(file);
    if ('error' in result) {
      onNotify(result.error, 'warning');
    } else {
      onLoadSeries(result.values, file.name);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <Panel
        title="Daily sales CSV"
        subtitle={`Active source: ${sourceLabel} · Expects a "sales" header column with at least 14 rows`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={btnPrimaryClass}
          >
            <Upload className="h-4 w-4" />
            Upload CSV file
          </button>
          <button
            type="button"
            onClick={onRegenerateDemo}
            className={btnSecondaryClass}
          >
            <RefreshCw className="h-4 w-4" />
            New demo series
          </button>
          <span className="text-xs text-ink-muted">
            Demo data is shown until you upload your own file.
          </span>
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCell
          label="Strongest cycle"
          value={`${analysis.strongestCycleDays.toFixed(1)} days`}
          hint="Dominant DFT harmonic period"
          tone="accent"
        />
        <MetricCell
          label="Typical deviation"
          value={analysis.typicalDeviation.toFixed(1)}
          hint="RMSE against 7-day average"
        />
        <MetricCell
          label="Daily average"
          value={analysis.mean.toFixed(1)}
          hint={`${series.length} observations`}
        />
        <MetricCell
          label="Range"
          value={`${analysis.min.toFixed(0)}–${analysis.max.toFixed(0)}`}
          hint="Minimum to maximum day"
        />
      </div>

      <Panel
        title="Daily sales & 7-day moving average"
        subtitle="Hover across the chart to inspect individual days · Dashed line shows the smoothed 7-day window"
      >
        <AreaChart
          values={series}
          overlayValues={analysis.movingAverage}
          height={240}
          valueLabel="Sales"
          overlayLabel="7-day avg"
          formatValue={(v) => v.toFixed(1)}
        />
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <Panel
          title="Frequency spectrum (DFT)"
          subtitle="Harmonic strength across cycle lengths · Highlighted bar marks the dominant rhythm"
          className="lg:col-span-6"
        >
          <SpectrumChart bins={analysis.spectrum} height={190} />
        </Panel>

        <Panel
          title="Residual deviation"
          subtitle="Daily variance above (emerald) or below (amber) the 7-day average"
          className="lg:col-span-6"
        >
          <DeviationBars values={analysis.residuals} height={190} />
        </Panel>
      </div>

      <Panel
        title="Smoothed 7-day average"
        subtitle="Isolated trend line removing day-to-day noise"
      >
        <AreaChart
          values={analysis.movingAverage}
          height={175}
          valueLabel="7-day avg"
          formatValue={(v) => v.toFixed(1)}
        />
      </Panel>
    </div>
  );
}
