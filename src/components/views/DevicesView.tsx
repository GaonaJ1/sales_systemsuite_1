import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Activity, Plus, Power, Trash2 } from 'lucide-react';
import { Device, TelemetryReading } from '../../types';
import { AreaChart } from '../Charts';
import {
  btnGhostDangerClass,
  btnPrimaryClass,
  btnSecondaryClass,
  EmptyState,
  Field,
  inputClass,
  Panel,
  selectClass,
  tableCellClass,
  tableHeadClass,
} from '../ui';

interface DevicesViewProps {
  devices: Device[];
  telemetry: TelemetryReading[];
  onAddDevice: (name: string, type: string, loc: string) => Promise<boolean>;
  onToggleDevice: (id: number) => Promise<void>;
  onDeleteDevice: (id: number) => Promise<void>;
  onAddReading: (
    deviceId: number,
    metric: string,
    value: number,
    unit: string,
  ) => Promise<boolean>;
  onDeleteReading: (id: number) => Promise<void>;
}

export function DevicesView({
  devices,
  telemetry,
  onAddDevice,
  onToggleDevice,
  onDeleteDevice,
  onAddReading,
  onDeleteReading,
}: DevicesViewProps) {
  const [devName, setDevName] = useState('');
  const [devType, setDevType] = useState('');
  const [devLoc, setDevLoc] = useState('');

  const [telDevice, setTelDevice] = useState<string>(
    devices[0] ? String(devices[0].id) : '',
  );
  const [telMetric, setTelMetric] = useState('');
  const [telValue, setTelValue] = useState('');
  const [telUnit, setTelUnit] = useState('');
  const [chartMetric, setChartMetric] = useState<string>('ALL');

  useEffect(() => {
    if (!devices.some((d) => String(d.id) === telDevice)) {
      setTelDevice(devices[0] ? String(devices[0].id) : '');
    }
  }, [devices, telDevice]);

  const metricNames = useMemo(
    () => Array.from(new Set(telemetry.map((t) => t.metric))),
    [telemetry],
  );

  const chartedReadings = useMemo(() => {
    const activeMetric =
      chartMetric === 'ALL' ? metricNames[0] : chartMetric;
    if (!activeMetric) return [];
    return telemetry.filter((r) => r.metric === activeMetric);
  }, [telemetry, chartMetric, metricNames]);

  const activeMetricLabel =
    chartMetric === 'ALL' ? metricNames[0] ?? 'Metric' : chartMetric;

  const deviceNameById = (id: number) =>
    devices.find((d) => d.id === id)?.name ?? '—';

  const submitDevice = async (e: FormEvent) => {
    e.preventDefault();
    if (await onAddDevice(devName, devType, devLoc)) {
      setDevName('');
      setDevType('');
      setDevLoc('');
    }
  };

  const submitReading = async (e: FormEvent) => {
    e.preventDefault();
    const num = telValue.trim() === '' ? NaN : Number(telValue);
    if (await onAddReading(Number(telDevice), telMetric, num, telUnit)) {
      setTelMetric('');
      setTelValue('');
      setTelUnit('');
    }
  };

  const handleSimulateSample = () => {
    const targetDevice = devices.find((d) => String(d.id) === telDevice) ?? devices[0];
    if (!targetDevice) return;
    const metric = telMetric.trim() || activeMetricLabel || 'Temperature';
    const unit = telUnit.trim() || (metric.toLowerCase().includes('temp') ? '°C' : 'units');
    const simulatedValue = Number((38 + Math.random() * 24).toFixed(1));
    void onAddReading(targetDevice.id, metric, simulatedValue, unit);
  };

  const activeCount = devices.filter((d) => d.on).length;

  return (
    <div className="space-y-6">
      <Panel
        title="Register device"
        subtitle="Track store hardware, scanners, displays, or sensors"
      >
        <form
          onSubmit={submitDevice}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 items-end"
        >
          <Field label="Name" htmlFor="dev-name" className="lg:col-span-4">
            <input
              id="dev-name"
              type="text"
              value={devName}
              onChange={(e) => setDevName(e.target.value)}
              placeholder="Checkout terminal 1"
              className={inputClass}
            />
          </Field>
          <Field label="Type" htmlFor="dev-type" className="lg:col-span-3">
            <input
              id="dev-type"
              type="text"
              value={devType}
              onChange={(e) => setDevType(e.target.value)}
              placeholder="POS terminal"
              className={inputClass}
            />
          </Field>
          <Field label="Location" htmlFor="dev-loc" className="lg:col-span-3">
            <input
              id="dev-loc"
              type="text"
              value={devLoc}
              onChange={(e) => setDevLoc(e.target.value)}
              placeholder="Front counter"
              className={inputClass}
            />
          </Field>
          <div className="lg:col-span-2">
            <button type="submit" className={`${btnPrimaryClass} w-full`}>
              <Plus className="h-4 w-4" />
              Add device
            </button>
          </div>
        </form>
      </Panel>

      <Panel
        title="Registered devices"
        subtitle={`${devices.length} total · ${activeCount} active · ${devices.length - activeCount} inactive`}
        padded={false}
      >
        {devices.length ? (
          <div className="overflow-x-auto px-5 pb-3 pt-2">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={tableHeadClass}>Name</th>
                  <th className={tableHeadClass}>Type</th>
                  <th className={tableHeadClass}>Location</th>
                  <th className={tableHeadClass}>Status</th>
                  <th className={`${tableHeadClass} w-48 text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((device) => (
                  <tr key={device.id} className="hover:bg-surface-subtle/60">
                    <td className={`${tableCellClass} font-medium`}>
                      {device.name}
                    </td>
                    <td className={`${tableCellClass} text-ink-secondary`}>
                      {device.type}
                    </td>
                    <td className={`${tableCellClass} text-ink-secondary`}>
                      {device.loc || '—'}
                    </td>
                    <td className={tableCellClass}>
                      <span
                        className={`text-xs font-medium ${
                          device.on ? 'text-accent' : 'text-ink-muted'
                        }`}
                      >
                        {device.on ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className={`${tableCellClass} text-right`}>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleDevice(device.id)}
                          className={btnSecondaryClass}
                        >
                          <Power className="h-3.5 w-3.5" />
                          {device.on ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDevice(device.id)}
                          className={btnGhostDangerClass}
                          aria-label={`Delete ${device.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No devices registered"
            description="Register your first device above to toggle its status and log telemetry readings."
          />
        )}
      </Panel>

      <Panel
        title="Telemetry readings & trend"
        subtitle="Log timestamped measurements or simulate samples to inspect live trends"
        padded={false}
        action={
          devices.length > 0 && (
            <button
              type="button"
              onClick={handleSimulateSample}
              className={btnSecondaryClass}
            >
              <Activity className="h-3.5 w-3.5" />
              Simulate sample
            </button>
          )
        }
      >
        <div className="border-b border-line p-5">
          <form
            onSubmit={submitReading}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 items-end"
          >
            <Field label="Device" htmlFor="tel-device" className="lg:col-span-3">
              <select
                id="tel-device"
                value={telDevice}
                onChange={(e) => setTelDevice(e.target.value)}
                disabled={!devices.length}
                className={selectClass}
              >
                {!devices.length && <option value="">Register a device first</option>}
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Metric" htmlFor="tel-metric" className="lg:col-span-3">
              <input
                id="tel-metric"
                type="text"
                value={telMetric}
                onChange={(e) => setTelMetric(e.target.value)}
                placeholder="Temperature"
                className={inputClass}
              />
            </Field>
            <Field label="Value" htmlFor="tel-value" className="lg:col-span-2">
              <input
                id="tel-value"
                type="number"
                step="any"
                value={telValue}
                onChange={(e) => setTelValue(e.target.value)}
                placeholder="42.5"
                className={`${inputClass} font-numeric`}
              />
            </Field>
            <Field label="Unit" htmlFor="tel-unit" className="lg:col-span-2">
              <input
                id="tel-unit"
                type="text"
                value={telUnit}
                onChange={(e) => setTelUnit(e.target.value)}
                placeholder="°C"
                className={inputClass}
              />
            </Field>
            <div className="lg:col-span-2">
              <button
                type="submit"
                disabled={!devices.length}
                className={`${btnPrimaryClass} w-full`}
              >
                Record
              </button>
            </div>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-ink-muted mr-1">Quick presets:</span>
            {(
              [
                ['Temperature', '°C'],
                ['Latency', 'ms'],
                ['Power', 'W'],
                ['Humidity', '%'],
              ] as const
            ).map(([m, u]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setTelMetric(m);
                  setTelUnit(u);
                }}
                className="rounded border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary hover:border-line-strong hover:text-ink cursor-pointer"
              >
                {m} ({u})
              </button>
            ))}
          </div>
        </div>

        {chartedReadings.length >= 2 && (
          <div className="border-b border-line px-5 py-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-medium text-ink-secondary">
                Trend: <span className="text-ink">{activeMetricLabel}</span> (
                {chartedReadings.length} samples)
              </div>
              {metricNames.length > 1 && (
                <div className="flex flex-wrap items-center gap-1">
                  {metricNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setChartMetric(name)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        activeMetricLabel === name
                          ? 'bg-accent-soft text-accent'
                          : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <AreaChart
              values={chartedReadings.map((r) => r.value)}
              height={165}
              valueLabel={activeMetricLabel}
              indexLabel={(i) => `#${i + 1}`}
              formatValue={(v) => v.toFixed(1)}
            />
          </div>
        )}

        {telemetry.length ? (
          <div className="overflow-x-auto px-5 pb-3 pt-2">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={tableHeadClass}>Device</th>
                  <th className={tableHeadClass}>Metric</th>
                  <th className={`${tableHeadClass} text-right`}>Value</th>
                  <th className={tableHeadClass}>Time</th>
                  <th className={`${tableHeadClass} w-20 text-right`}>Action</th>
                </tr>
              </thead>
              <tbody>
                {telemetry
                  .slice()
                  .reverse()
                  .map((r) => (
                    <tr key={r.id} className="hover:bg-surface-subtle/60">
                      <td className={`${tableCellClass} font-medium`}>
                        {deviceNameById(r.device)}
                      </td>
                      <td className={`${tableCellClass} text-ink-secondary`}>
                        {r.metric}
                      </td>
                      <td
                        className={`${tableCellClass} text-right font-numeric`}
                      >
                        {r.value}
                        {r.unit ? ` ${r.unit}` : ''}
                      </td>
                      <td
                        className={`${tableCellClass} font-numeric text-xs text-ink-muted`}
                      >
                        {r.at}
                      </td>
                      <td className={`${tableCellClass} text-right`}>
                        <button
                          type="button"
                          onClick={() => onDeleteReading(r.id)}
                          aria-label="Delete reading"
                          className={btnGhostDangerClass}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No readings logged"
            description="Record a metric or click Simulate sample to build a live telemetry chart."
          />
        )}
      </Panel>
    </div>
  );
}
