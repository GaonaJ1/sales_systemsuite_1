import { useCallback, useEffect, useState } from 'react';
import { Play, RefreshCw } from 'lucide-react';
import { btnPrimaryClass, btnSecondaryClass } from '../ui';
import { SlideDrawer } from './ModalWindow';

interface ApiExplorerDrawerProps {
  open: boolean;
  onClose: () => void;
}

interface HealthData {
  ok: boolean;
  uptimeSeconds: number;
  updatedAt: string;
  counts: Record<string, number>;
}

const ENDPOINTS = [
  { method: 'GET', path: '/api/health', label: 'Server health & counts' },
  { method: 'GET', path: '/api/state', label: 'Full persisted state' },
  { method: 'GET', path: '/api/math/graph', label: 'Entity graph & components' },
  { method: 'GET', path: '/api/math/sets?a=won_deals&b=open_deals', label: 'Set algebra Venn data' },
  { method: 'GET', path: '/api/math/design-scale?base=16&ratio=1.25&hue=164', label: 'Harmonic design scale' },
  { method: 'POST', path: '/api/math/markov', label: 'Markov chain forecast', body: { steps: 5 } },
  { method: 'POST', path: '/api/math/knapsack', label: 'Knapsack bundle optimizer', body: { budget: 2500 } },
];

export function ApiExplorerDrawer({ open, onClose }: ApiExplorerDrawerProps) {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [selected, setSelected] = useState(ENDPOINTS[0]);
  const [status, setStatus] = useState<number | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [responseText, setResponseText] = useState('');
  const [running, setRunning] = useState(false);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        setHealth((await res.json()) as HealthData);
      }
    } catch {
      setHealth(null);
    }
  }, []);

  const runEndpoint = useCallback(async (ep: (typeof ENDPOINTS)[number]) => {
    setSelected(ep);
    setRunning(true);
    const start = performance.now();
    try {
      const res = await fetch(ep.path, {
        method: ep.method,
        headers: ep.body ? { 'Content-Type': 'application/json' } : undefined,
        body: ep.body ? JSON.stringify(ep.body) : undefined,
      });
      const elapsed = Math.round(performance.now() - start);
      const text = await res.text();
      setStatus(res.status);
      setLatencyMs(elapsed);
      try {
        setResponseText(JSON.stringify(JSON.parse(text), null, 2));
      } catch {
        setResponseText(text);
      }
    } catch {
      setStatus(0);
      setLatencyMs(null);
      setResponseText('Request failed: unable to reach server.');
    } finally {
      setRunning(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void fetchHealth();
    void runEndpoint(ENDPOINTS[0]);
  }, [open, fetchHealth, runEndpoint]);

  return (
    <SlideDrawer
      open={open}
      onClose={onClose}
      title="API Explorer & Server Info"
      subtitle="Live REST endpoints served by Express on port 3000"
      widthClass="max-w-xl"
    >
      <div className="space-y-5">
        <div className="rounded-lg border border-line bg-surface-subtle/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-medium text-ink-secondary">
              Backend status
            </div>
            <button
              type="button"
              onClick={() => void fetchHealth()}
              className={btnSecondaryClass}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
          {health ? (
            <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
              <div>
                <div className="text-ink-muted">State</div>
                <div className="mt-0.5 font-semibold text-accent">
                  Healthy
                </div>
              </div>
              <div>
                <div className="text-ink-muted">Uptime</div>
                <div className="mt-0.5 font-numeric font-medium text-ink">
                  {health.uptimeSeconds}s
                </div>
              </div>
              <div>
                <div className="text-ink-muted">Records</div>
                <div className="mt-0.5 font-numeric font-medium text-ink">
                  {Object.values(health.counts).reduce((a, b) => a + b, 0)}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-2 text-xs text-danger">Backend unreachable</div>
          )}
        </div>

        <div>
          <div className="mb-2 text-xs font-semibold text-ink-secondary">
            Available endpoints
          </div>
          <div className="divide-y divide-line overflow-hidden rounded-lg border border-line">
            {ENDPOINTS.map((ep) => {
              const active = ep.path === selected.path && ep.method === selected.method;
              return (
                <button
                  key={`${ep.method}-${ep.path}`}
                  type="button"
                  onClick={() => void runEndpoint(ep)}
                  className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs cursor-pointer ${
                    active ? 'bg-accent-soft text-accent' : 'hover:bg-surface-subtle/60 text-ink'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-numeric">
                      <span className="font-semibold">{ep.method}</span>
                      <span className="truncate">{ep.path}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-ink-muted">
                      {ep.label}
                    </div>
                  </div>
                  <Play className="h-3.5 w-3.5 shrink-0 opacity-70" />
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink-secondary">
              Response preview
            </span>
            <span className="font-numeric text-ink-muted">
              {running
                ? 'Running…'
                : status !== null
                  ? `HTTP ${status}${latencyMs !== null ? ` · ${latencyMs}ms` : ''}`
                  : ''}
            </span>
          </div>
          <pre className="max-h-80 overflow-auto rounded-lg border border-line bg-surface-subtle p-4 font-numeric text-[11px] leading-relaxed text-ink">
            {responseText || 'Select an endpoint above to inspect live JSON.'}
          </pre>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void runEndpoint(selected)}
            className={btnPrimaryClass}
          >
            <Play className="h-3.5 w-3.5" />
            Re-run request
          </button>
        </div>
      </div>
    </SlideDrawer>
  );
}
