import { Pause, Play, RefreshCw } from 'lucide-react';
import { TerminalReading } from '../../types';
import { ArcGauge, LiveWaveform } from '../Charts';
import { btnPrimaryClass, btnSecondaryClass, Panel } from '../ui';

interface TerminalViewProps {
  reading: TerminalReading;
  history: { cpu: number[]; temp: number[] };
  isLive: boolean;
  onToggleLive: () => void;
  onRefresh: () => void;
}

export function TerminalView({
  reading,
  history,
  isLive,
  onToggleLive,
  onRefresh,
}: TerminalViewProps) {
  const cpuTone: 'nominal' | 'warn' | 'critical' =
    reading.cpu >= 80 ? 'critical' : reading.cpu >= 60 ? 'warn' : 'nominal';
  const cpuLabel =
    reading.cpu >= 80 ? 'High load' : reading.cpu >= 60 ? 'Elevated' : 'Nominal';

  const tempTone: 'nominal' | 'warn' | 'critical' =
    reading.temp >= 68 ? 'critical' : reading.temp >= 58 ? 'warn' : 'nominal';
  const tempLabel =
    reading.temp >= 68 ? 'Hot' : reading.temp >= 58 ? 'Warm' : 'Nominal';

  return (
    <div className="space-y-6">
      <Panel
        title="Point-of-sale hardware (simulated)"
        subtitle={`Last sampled at ${reading.updatedAt}${isLive ? ' · auto-sampling every 1.2s' : ''}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleLive}
              className={btnSecondaryClass}
            >
              {isLive ? (
                <>
                  <Pause className="h-4 w-4" />
                  Pause monitor
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Auto monitor
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onRefresh}
              className={btnPrimaryClass}
            >
              <RefreshCw className="h-4 w-4" />
              Refresh reading
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <ArcGauge
            label="CPU utilization"
            value={reading.cpu}
            min={0}
            max={100}
            unit="%"
            statusLabel={cpuLabel}
            tone={cpuTone}
          />
          <ArcGauge
            label="Core temperature"
            value={reading.temp}
            min={20}
            max={90}
            unit="°C"
            statusLabel={tempLabel}
            tone={tempTone}
          />
        </div>

        {/* Dark instrument oscilloscope canvas */}
        <div className="mt-5 rounded-lg border border-[#2a3732] bg-[#101815] p-5 text-[#eaf1ed]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-medium tracking-wide text-[#90a59d]">
                Real-time telemetry trace
              </h3>
              <p className="mt-0.5 text-[11px] text-[#6d827a]">
                28-sample rolling hardware history
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-numeric">
              <span className="inline-flex items-center gap-1.5 text-[#43c69e]">
                <span className="h-2 w-2 rounded-[2px] bg-[#43c69e]" aria-hidden="true" />
                CPU {reading.cpu}%
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#f0a35e]">
                <span className="h-2 w-2 rounded-[2px] bg-[#f0a35e]" aria-hidden="true" />
                Temp {reading.temp}°C
              </span>
            </div>
          </div>

          <LiveWaveform
            series={[
              { label: 'CPU', values: history.cpu, color: '#43c69e', fillAlpha: 0.2 },
              { label: 'Temp', values: history.temp, color: '#f0a35e', fillAlpha: 0.1 },
            ]}
            height={190}
            min={0}
            max={100}
            darkSurface
            isLive={isLive}
          />
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-lg border border-line bg-surface p-5">
          <div className="text-xs font-medium text-ink-muted">Thermal envelope</div>
          <div className="mt-1.5 font-numeric text-lg font-semibold text-ink">
            40–74 °C
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Simulated sensor operating band for counter POS hardware.
          </p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-5">
          <div className="text-xs font-medium text-ink-muted">CPU band</div>
          <div className="mt-1.5 font-numeric text-lg font-semibold text-ink">
            5–94 %
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Sustained loads above 80% warrant checking queued receipt jobs.
          </p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-5">
          <div className="text-xs font-medium text-ink-muted">Overall state</div>
          <div className="mt-1.5 font-display text-lg font-semibold text-ink">
            {cpuTone === 'critical' || tempTone === 'critical'
              ? 'Attention advised'
              : cpuTone === 'warn' || tempTone === 'warn'
                ? 'Moderate load'
                : 'Healthy'}
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Derived directly from the latest simulated CPU and temperature sample.
          </p>
        </div>
      </div>
    </div>
  );
}
