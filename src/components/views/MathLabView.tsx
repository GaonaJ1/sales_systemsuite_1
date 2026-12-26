import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Play,
  RefreshCw,
  ShieldCheck,
  ShieldX,
} from 'lucide-react';
import { formatMoney } from '../../lib/format';
import { AreaChart } from '../Charts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  Field,
  inputClass,
  MetricCell,
  Panel,
  selectClass,
  tableCellClass,
  tableHeadClass,
} from '../ui';

type LabTab = 'markov' | 'knapsack' | 'graph' | 'sets' | 'design';

interface MarkovResponse {
  stages: string[];
  steps: number;
  matrix: number[][];
  nStepMatrix: number[][];
  transientForecast: Array<{
    stage: string;
    openValue: number;
    winProb: number;
    lossProb: number;
    expectedStepsToClose: number;
    projectedWon: number;
  }>;
  totals: {
    alreadyWon: number;
    expectedWonFromOpen: number;
    projectedTotalWon: number;
  };
}

interface KnapsackResponse {
  budget: number;
  bucketStep: number;
  dpStatesEvaluated: number;
  totalCost: number;
  remainingBudget: number;
  utilizationPct: number;
  selectedBundle: Array<{
    productId: number;
    name: string;
    sku: string;
    price: number;
    qty: number;
    lineTotal: number;
  }>;
  frontier: Array<{ budget: number; optimalValue: number }>;
  combinatorics: {
    distinctSkus: number;
    bundleSizeK: number;
    combinationsNCr: string;
    permutationsNPr: string;
    totalSubsets: string;
  };
}

interface GraphNode {
  id: string;
  label: string;
  kind: 'customer' | 'deal' | 'product';
  x: number;
  y: number;
  degree: number;
}

interface GraphEdge {
  source: string;
  target: string;
  weight: number;
  label: string;
}

interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  components: number;
  density: number;
  avgDegree: number;
  hubNodeId: string | null;
}

interface PathResponse {
  reachable: boolean;
  path: string[];
  hops: number;
  totalWeight: number | null;
}

interface SetsResponse {
  segments: Array<{ id: string; label: string }>;
  setA: { id: string; label: string; size: number };
  setB: { id: string; label: string; size: number };
  union: { size: number; items: Array<{ id: number; name: string }> };
  intersection: { size: number; items: Array<{ id: number; name: string }> };
  onlyA: { size: number; items: Array<{ id: number; name: string }> };
  onlyB: { size: number; items: Array<{ id: number; name: string }> };
  symmetricDifference: { size: number };
  jaccardIndex: number;
}

interface SkuGenResponse {
  prefix: string;
  baseDigits: string;
  luhnCheckDigit: number;
  luhnSum: number;
  luhnSku: string;
  mod97Code: string;
  trace: Array<{ digit: number; weight: number; product: number }>;
}

interface SkuValidateResponse {
  code: string;
  validLuhn: boolean;
  expectedCheckDigit: number;
  actualCheckDigit: number;
  mod10Remainder: number;
}

interface DesignScaleResponse {
  base: number;
  ratio: number;
  goldenAngle: number;
  scale: Array<{
    step: number;
    token: string;
    px: number;
    rem: number;
    lineHeight: number;
  }>;
  palette: Array<{ index: number; hue: number; css: string; softCss: string }>;
  cssSnippet: string;
}

interface MathLabViewProps {
  onNotify: (text: string, tone: 'info' | 'success' | 'warning' | 'danger') => void;
}

const DEFAULT_MATRIX: number[][] = [
  [0.25, 0.45, 0.1, 0.02, 0.18],
  [0.0, 0.25, 0.5, 0.1, 0.15],
  [0.0, 0.0, 0.2, 0.55, 0.25],
  [0.0, 0.0, 0.0, 1.0, 0.0],
  [0.0, 0.0, 0.0, 0.0, 1.0],
];

const RATIO_PRESETS = [
  { label: 'Minor third (1.200)', value: 1.2 },
  { label: 'Major third (1.250)', value: 1.25 },
  { label: 'Perfect fourth (1.333)', value: 1.333 },
  { label: 'Golden ratio (1.618)', value: 1.618 },
];

export function MathLabView({ onNotify }: MathLabViewProps) {
  const [tab, setTab] = useState<LabTab>('markov');
  const [showJson, setShowJson] = useState(false);
  const [lastEndpoint, setLastEndpoint] = useState('POST /api/math/markov');
  const [lastJson, setLastJson] = useState<unknown>(null);

  // Markov state
  const [matrix, setMatrix] = useState<number[][]>(DEFAULT_MATRIX);
  const [markovSteps, setMarkovSteps] = useState(5);
  const [markov, setMarkov] = useState<MarkovResponse | null>(null);

  // Knapsack state
  const [budget, setBudget] = useState('2500');
  const [maxPerItem, setMaxPerItem] = useState('3');
  const [bundleK, setBundleK] = useState('2');
  const [knapsack, setKnapsack] = useState<KnapsackResponse | null>(null);

  // Graph state
  const [graph, setGraph] = useState<GraphResponse | null>(null);
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [shortestPath, setShortestPath] = useState<PathResponse | null>(null);

  // Sets state
  const [segA, setSegA] = useState('won_deals');
  const [segB, setSegB] = useState('open_deals');
  const [setsData, setSetsData] = useState<SetsResponse | null>(null);

  // SKU & Design state
  const [skuPrefix, setSkuPrefix] = useState('SS');
  const [skuDigits, setSkuDigits] = useState('482910');
  const [skuResult, setSkuResult] = useState<SkuGenResponse | null>(null);
  const [validateCode, setValidateCode] = useState('');
  const [validateResult, setValidateResult] = useState<SkuValidateResponse | null>(null);
  const [designBase, setDesignBase] = useState(16);
  const [designRatio, setDesignRatio] = useState(1.25);
  const [designHue, setDesignHue] = useState(164);
  const [designScale, setDesignScale] = useState<DesignScaleResponse | null>(null);
  const [copiedCss, setCopiedCss] = useState(false);

  const runMarkov = useCallback(
    async (nextMatrix = matrix, nextSteps = markovSteps) => {
      try {
        const res = await fetch('/api/math/markov', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ matrix: nextMatrix, steps: nextSteps }),
        });
        const data = (await res.json()) as MarkovResponse;
        if (res.ok) {
          setMarkov(data);
          setLastEndpoint('POST /api/math/markov');
          setLastJson(data);
        }
      } catch {
        onNotify('Failed to compute Markov chain.', 'danger');
      }
    },
    [matrix, markovSteps, onNotify],
  );

  const runKnapsack = useCallback(async () => {
    try {
      const res = await fetch('/api/math/knapsack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          budget: Number(budget),
          maxPerItem: Number(maxPerItem),
          bundleSize: Number(bundleK),
        }),
      });
      const data = (await res.json()) as KnapsackResponse;
      if (res.ok) {
        setKnapsack(data);
        setLastEndpoint('POST /api/math/knapsack');
        setLastJson(data);
      }
    } catch {
      onNotify('Failed to solve knapsack bundle.', 'danger');
    }
  }, [budget, maxPerItem, bundleK, onNotify]);

  const loadGraph = useCallback(async () => {
    try {
      const res = await fetch('/api/math/graph');
      const data = (await res.json()) as GraphResponse;
      if (res.ok) {
        setGraph(data);
        setLastEndpoint('GET /api/math/graph');
        setLastJson(data);
        if (data.nodes.length >= 2) {
          setSourceId((prev) =>
            data.nodes.some((n) => n.id === prev) ? prev : data.nodes[0].id,
          );
          setTargetId((prev) =>
            data.nodes.some((n) => n.id === prev)
              ? prev
              : data.nodes[data.nodes.length - 1].id,
          );
        }
      }
    } catch {
      onNotify('Failed to load workspace graph.', 'danger');
    }
  }, [onNotify]);

  const runShortestPath = useCallback(async () => {
    if (!sourceId || !targetId) return;
    try {
      const res = await fetch('/api/math/graph/path', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceId, targetId }),
      });
      const data = (await res.json()) as PathResponse;
      if (res.ok) {
        setShortestPath(data);
        setLastEndpoint('POST /api/math/graph/path');
        setLastJson(data);
      }
    } catch {
      onNotify('Failed to run Dijkstra shortest path.', 'danger');
    }
  }, [sourceId, targetId, onNotify]);

  const loadSets = useCallback(
    async (a = segA, b = segB) => {
      try {
        const res = await fetch(
          `/api/math/sets?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`,
        );
        const data = (await res.json()) as SetsResponse;
        if (res.ok) {
          setSetsData(data);
          setLastEndpoint(`GET /api/math/sets?a=${a}&b=${b}`);
          setLastJson(data);
        }
      } catch {
        onNotify('Failed to evaluate set operations.', 'danger');
      }
    },
    [segA, segB, onNotify],
  );

  const generateSku = useCallback(
    async (prefix = skuPrefix, digits = skuDigits) => {
      try {
        const res = await fetch('/api/math/sku/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prefix, digits }),
        });
        const data = (await res.json()) as SkuGenResponse;
        if (res.ok) {
          setSkuResult(data);
          setValidateCode(data.luhnSku);
          setLastEndpoint('POST /api/math/sku/generate');
          setLastJson(data);
        }
      } catch {
        onNotify('Failed to generate SKU checksum.', 'danger');
      }
    },
    [skuPrefix, skuDigits, onNotify],
  );

  const runValidateSku = useCallback(async () => {
    try {
      const res = await fetch('/api/math/sku/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: validateCode }),
      });
      const data = (await res.json()) as SkuValidateResponse & { error?: string };
      if (!res.ok) {
        onNotify(data.error ?? 'Enter a valid code.', 'warning');
        return;
      }
      setValidateResult(data);
      setLastEndpoint('POST /api/math/sku/validate');
      setLastJson(data);
    } catch {
      onNotify('Failed to validate code.', 'danger');
    }
  }, [validateCode, onNotify]);

  const loadDesignScale = useCallback(
    async (base = designBase, ratio = designRatio, hue = designHue) => {
      try {
        const res = await fetch(
          `/api/math/design-scale?base=${base}&ratio=${ratio}&hue=${hue}&steps=7`,
        );
        const data = (await res.json()) as DesignScaleResponse;
        if (res.ok) {
          setDesignScale(data);
          setLastEndpoint(`GET /api/math/design-scale?base=${base}&ratio=${ratio}&hue=${hue}`);
          setLastJson(data);
        }
      } catch {
        onNotify('Failed to load design scale.', 'danger');
      }
    },
    [designBase, designRatio, designHue, onNotify],
  );

  useEffect(() => {
    if (tab === 'markov') void runMarkov();
    if (tab === 'knapsack') void runKnapsack();
    if (tab === 'graph') void loadGraph();
    if (tab === 'sets') void loadSets();
    if (tab === 'design') {
      void generateSku();
      void loadDesignScale();
    }
  }, [tab]);

  const updateMatrixCell = (r: number, c: number, val: string) => {
    const num = Math.max(0, Number(val) || 0);
    setMatrix((prev) => prev.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? num : v)) : row)));
  };

  const pathSet = new Set(shortestPath?.path ?? []);
  const isEdgeInPath = (a: string, b: string) => {
    const p = shortestPath?.path ?? [];
    for (let i = 0; i < p.length - 1; i++) {
      if ((p[i] === a && p[i + 1] === b) || (p[i] === b && p[i + 1] === a)) return true;
    }
    return false;
  };

  const copyCss = async () => {
    if (!designScale) return;
    try {
      await navigator.clipboard.writeText(`:root {\n${designScale.cssSnippet}\n}`);
      setCopiedCss(true);
      onNotify('Copied CSS scale tokens.', 'success');
      window.setTimeout(() => setCopiedCss(false), 1800);
    } catch {
      onNotify('Clipboard unavailable.', 'warning');
    }
  };

  const TABS: Array<{ id: LabTab; label: string }> = [
    { id: 'markov', label: 'Markov FSM' },
    { id: 'knapsack', label: 'Bundle Solver' },
    { id: 'graph', label: 'Network Graph' },
    { id: 'sets', label: 'Set Theory' },
    { id: 'design', label: 'SKU & Design' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-surface-subtle p-1">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-md px-3.5 py-1.5 text-sm font-medium whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowJson((v) => !v)}
          className={btnSecondaryClass}
        >
          <Code2 className="h-4 w-4" />
          {showJson ? 'Hide API JSON' : 'Inspect API JSON'}
        </button>
      </div>

      {/* ------------------------- TAB 1: MARKOV FSM ------------------------- */}
      {tab === 'markov' && markov && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCell
              label="Already won"
              value={formatMoney(markov.totals.alreadyWon)}
              hint="Closed Won deals"
            />
            <MetricCell
              label="Markov forecast (open)"
              value={formatMoney(markov.totals.expectedWonFromOpen)}
              hint="Weighted by exact win absorption"
              tone="accent"
            />
            <MetricCell
              label="Projected total won"
              value={formatMoney(markov.totals.projectedTotalWon)}
              hint="Won + absorbing chain expectation"
            />
            <MetricCell
              label="Transition steps (n)"
              value={markov.steps}
              hint="Matrix exponent Pⁿ"
            />
          </div>

          <Panel
            title="Finite state machine diagram"
            subtitle="Absorbing Markov chain over the five pipeline stages"
          >
            <svg
              viewBox="0 0 760 190"
              className="w-full"
              style={{ height: 190 }}
              role="img"
              aria-label="Pipeline Markov state transition diagram"
            >
              <defs>
                <marker
                  id="arrow-acc"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--accent-main)" />
                </marker>
                <marker
                  id="arrow-warn"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--warn-main)" />
                </marker>
              </defs>

              {/* Forward edges */}
              <line x1="142" y1="88" x2="236" y2="88" stroke="var(--accent-main)" strokeWidth="2" markerEnd="url(#arrow-acc)" />
              <text x="189" y="78" textAnchor="middle" fill="var(--text-secondary)" fontSize="11" fontFamily="var(--font-mono)">
                {(markov.matrix[0][1] * 100).toFixed(0)}%
              </text>

              <line x1="358" y1="88" x2="452" y2="88" stroke="var(--accent-main)" strokeWidth="2" markerEnd="url(#arrow-acc)" />
              <text x="405" y="78" textAnchor="middle" fill="var(--text-secondary)" fontSize="11" fontFamily="var(--font-mono)">
                {(markov.matrix[1][2] * 100).toFixed(0)}%
              </text>

              <line x1="574" y1="74" x2="626" y2="54" stroke="var(--accent-main)" strokeWidth="2" markerEnd="url(#arrow-acc)" />
              <text x="596" y="54" textAnchor="middle" fill="var(--accent-main)" fontSize="11" fontFamily="var(--font-mono)">
                {(markov.matrix[2][3] * 100).toFixed(0)}%
              </text>

              <line x1="574" y1="102" x2="626" y2="128" stroke="var(--warn-main)" strokeWidth="2" markerEnd="url(#arrow-warn)" />
              <text x="596" y="130" textAnchor="middle" fill="var(--warn-main)" fontSize="11" fontFamily="var(--font-mono)">
                {(markov.matrix[2][4] * 100).toFixed(0)}%
              </text>

              {/* Drop edges to Lost */}
              <path d="M 86 114 Q 330 182 624 142" fill="none" stroke="var(--warn-main)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#arrow-warn)" opacity="0.6" />
              <path d="M 300 114 Q 460 162 624 136" fill="none" stroke="var(--warn-main)" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#arrow-warn)" opacity="0.6" />

              {/* Stage nodes */}
              {[
                { label: 'Lead', x: 86, y: 88, absorb: false },
                { label: 'Qualified', x: 298, y: 88, absorb: false },
                { label: 'Proposal', x: 514, y: 88, absorb: false },
                { label: 'Won', x: 684, y: 46, absorb: true },
                { label: 'Lost', x: 684, y: 136, absorb: true },
              ].map((node) => (
                <g key={node.label}>
                  <rect
                    x={node.x - 56}
                    y={node.y - 24}
                    width="112"
                    height="48"
                    rx="8"
                    fill={
                      node.label === 'Won'
                        ? 'var(--accent-soft)'
                        : node.label === 'Lost'
                          ? 'var(--warn-soft)'
                          : 'var(--bg-surface)'
                    }
                    stroke={
                      node.label === 'Won'
                        ? 'var(--accent-main)'
                        : node.label === 'Lost'
                          ? 'var(--warn-main)'
                          : 'var(--border-line-strong)'
                    }
                    strokeWidth={node.absorb ? '2' : '1.4'}
                  />
                  <text
                    x={node.x}
                    y={node.y + 4}
                    textAnchor="middle"
                    fill="var(--text-ink)"
                    fontSize="13"
                    fontWeight="600"
                    fontFamily="var(--font-display)"
                  >
                    {node.label}
                  </text>
                </g>
              ))}
            </svg>
          </Panel>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            <Panel
              title="Transition matrix P (rows auto-normalize)"
              subtitle="Adjust weights for transient stages and recompute"
              className="lg:col-span-7"
              action={
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={markovSteps}
                    onChange={(e) => setMarkovSteps(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                    aria-label="Markov step power"
                    className={`${inputClass} w-16 py-1.5 font-numeric text-xs`}
                  />
                  <button
                    type="button"
                    onClick={() => void runMarkov(matrix, markovSteps)}
                    className={btnPrimaryClass}
                  >
                    <Play className="h-3.5 w-3.5" />
                    Compute
                  </button>
                </div>
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr>
                      <th className={tableHeadClass}>From \ To</th>
                      {markov.stages.map((s) => (
                        <th key={s} className={`${tableHeadClass} text-center`}>
                          {s}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {markov.stages.map((stage, r) => (
                      <tr key={stage}>
                        <td className={`${tableCellClass} font-medium`}>{stage}</td>
                        {markov.matrix[r].map((val, c) => (
                          <td key={c} className="border-b border-line p-1 text-center">
                            {r < 3 ? (
                              <input
                                type="number"
                                step="0.05"
                                min="0"
                                max="1"
                                value={matrix[r][c]}
                                onChange={(e) => updateMatrixCell(r, c, e.target.value)}
                                className="w-16 rounded border border-line bg-surface px-1.5 py-1 text-center font-numeric text-xs text-ink"
                              />
                            ) : (
                              <span
                                className={`font-numeric ${
                                  val === 1 ? 'font-semibold text-accent' : 'text-ink-muted'
                                }`}
                              >
                                {val.toFixed(2)}
                              </span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>

            <Panel
              title="Exact absorption forecast"
              subtitle="Derived from fundamental matrix N = (I − Q)⁻¹"
              className="lg:col-span-5"
              padded={false}
            >
              <div className="overflow-x-auto px-5 pb-3 pt-2">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className={tableHeadClass}>Stage</th>
                      <th className={`${tableHeadClass} text-right`}>Win %</th>
                      <th className={`${tableHeadClass} text-right`}>Steps</th>
                      <th className={`${tableHeadClass} text-right`}>Projected</th>
                    </tr>
                  </thead>
                  <tbody>
                    {markov.transientForecast.map((row) => (
                      <tr key={row.stage}>
                        <td className={`${tableCellClass} font-medium`}>{row.stage}</td>
                        <td className={`${tableCellClass} text-right font-numeric text-accent font-medium`}>
                          {(row.winProb * 100).toFixed(1)}%
                        </td>
                        <td className={`${tableCellClass} text-right font-numeric text-ink-secondary`}>
                          {row.expectedStepsToClose.toFixed(1)}
                        </td>
                        <td className={`${tableCellClass} text-right font-numeric font-medium`}>
                          {formatMoney(row.projectedWon)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>
        </div>
      )}

      {/* ---------------------- TAB 2: KNAPSACK BUNDLE ----------------------- */}
      {tab === 'knapsack' && (
        <div className="space-y-6">
          <Panel
            title="0/1 Knapsack bundle optimizer"
            subtitle="Dynamic programming solver selecting the highest-value product bundle within budget and live stock"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 items-end">
              <Field label="Customer budget ($)" htmlFor="knap-budget" className="lg:col-span-4">
                <input
                  id="knap-budget"
                  type="number"
                  min="100"
                  max="50000"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className={`${inputClass} font-numeric`}
                />
              </Field>
              <Field label="Max units / SKU" htmlFor="knap-max" className="lg:col-span-3">
                <input
                  id="knap-max"
                  type="number"
                  min="1"
                  max="5"
                  value={maxPerItem}
                  onChange={(e) => setMaxPerItem(e.target.value)}
                  className={`${inputClass} font-numeric`}
                />
              </Field>
              <Field label="Subset size (k)" htmlFor="knap-k" className="lg:col-span-3">
                <input
                  id="knap-k"
                  type="number"
                  min="0"
                  value={bundleK}
                  onChange={(e) => setBundleK(e.target.value)}
                  className={`${inputClass} font-numeric`}
                />
              </Field>
              <div className="lg:col-span-2">
                <button
                  type="button"
                  onClick={() => void runKnapsack()}
                  className={`${btnPrimaryClass} w-full`}
                >
                  <Play className="h-4 w-4" />
                  Optimize
                </button>
              </div>
            </div>
          </Panel>

          {knapsack && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <MetricCell
                  label="Optimal bundle cost"
                  value={formatMoney(knapsack.totalCost)}
                  hint={`${knapsack.utilizationPct}% of ${formatMoney(knapsack.budget)}`}
                  tone="accent"
                />
                <MetricCell
                  label="Combinations C(n, k)"
                  value={knapsack.combinatorics.combinationsNCr}
                  hint={`n=${knapsack.combinatorics.distinctSkus} SKUs, k=${knapsack.combinatorics.bundleSizeK}`}
                />
                <MetricCell
                  label="Permutations P(n, k)"
                  value={knapsack.combinatorics.permutationsNPr}
                  hint="Ordered bundle sequences"
                />
                <MetricCell
                  label="Power set 2ⁿ"
                  value={knapsack.combinatorics.totalSubsets}
                  hint={`${knapsack.dpStatesEvaluated.toLocaleString()} DP states checked`}
                />
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
                <Panel
                  title="Recommended bundle"
                  subtitle={`Remaining budget: ${formatMoney(knapsack.remainingBudget)}`}
                  className="lg:col-span-5"
                  padded={false}
                >
                  <div className="overflow-x-auto px-5 pb-3 pt-2">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr>
                          <th className={tableHeadClass}>Product</th>
                          <th className={`${tableHeadClass} text-right`}>Qty</th>
                          <th className={`${tableHeadClass} text-right`}>Line total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {knapsack.selectedBundle.length ? (
                          knapsack.selectedBundle.map((item) => (
                            <tr key={item.productId}>
                              <td className={`${tableCellClass} font-medium`}>
                                {item.name}
                                <span className="ml-2 font-numeric text-xs text-ink-muted">
                                  {item.sku}
                                </span>
                              </td>
                              <td className={`${tableCellClass} text-right font-numeric`}>
                                {item.qty}
                              </td>
                              <td className={`${tableCellClass} text-right font-numeric font-medium`}>
                                {formatMoney(item.lineTotal)}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={3} className="py-6 text-center text-xs text-ink-muted">
                              Increase budget above the lowest SKU price to form a bundle.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </Panel>

                <Panel
                  title="DP value frontier"
                  subtitle="Optimal objective score as customer budget increases"
                  className="lg:col-span-7"
                >
                  <AreaChart
                    values={knapsack.frontier.map((p) => p.optimalValue)}
                    height={195}
                    valueLabel="Score"
                    indexLabel={(i) => formatMoney(knapsack.frontier[i]?.budget ?? 0)}
                    formatValue={(v) => `$${Math.round(v)}`}
                  />
                </Panel>
              </div>
            </>
          )}
        </div>
      )}

      {/* ---------------------- TAB 3: NETWORK GRAPH ------------------------- */}
      {tab === 'graph' && graph && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCell label="Vertices |V|" value={graph.nodes.length} hint="Customers, deals, products" />
            <MetricCell label="Edges |E|" value={graph.edges.length} hint="Active relationships" />
            <MetricCell label="Graph density" value={graph.density.toFixed(3)} hint="2|E| / |V|(|V|−1)" tone="accent" />
            <MetricCell label="Components (BFS)" value={graph.components} hint={`Avg degree ${graph.avgDegree}`} />
          </div>

          <Panel
            title="Dijkstra shortest path"
            subtitle="Highlight the lowest-weight path between any two entities in your sales graph"
            action={
              <button type="button" onClick={() => void loadGraph()} className={btnSecondaryClass}>
                <RefreshCw className="h-3.5 w-3.5" />
                Rebuild graph
              </button>
            }
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-end">
              <Field label="Source node" htmlFor="graph-src" className="sm:col-span-5">
                <select
                  id="graph-src"
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className={selectClass}
                >
                  {graph.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      [{n.kind}] {n.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Target node" htmlFor="graph-dst" className="sm:col-span-5">
                <select
                  id="graph-dst"
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className={selectClass}
                >
                  {graph.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      [{n.kind}] {n.label}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={() => void runShortestPath()}
                  className={`${btnPrimaryClass} w-full`}
                >
                  Find path
                </button>
              </div>
            </div>

            {shortestPath && (
              <div className="mt-4 rounded-md border border-line bg-surface-subtle/60 px-4 py-2.5 text-xs text-ink-secondary">
                {shortestPath.reachable ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-semibold text-accent">
                      Path found ({shortestPath.hops} hops · weight {shortestPath.totalWeight})
                    </span>
                    <span className="font-numeric text-ink">
                      {shortestPath.path
                        .map((id) => graph.nodes.find((n) => n.id === id)?.label ?? id)
                        .join(' → ')}
                    </span>
                  </div>
                ) : (
                  <span className="text-warn font-medium">
                    No path connects those nodes across the current graph components.
                  </span>
                )}
              </div>
            )}

            <div className="mt-5 overflow-x-auto">
              <svg
                viewBox="0 0 680 380"
                className="w-full min-w-[540px]"
                style={{ height: 360 }}
                role="img"
                aria-label="Entity relationship network graph"
              >
                {graph.edges.map((edge, idx) => {
                  const s = graph.nodes.find((n) => n.id === edge.source);
                  const t = graph.nodes.find((n) => n.id === edge.target);
                  if (!s || !t) return null;
                  const onPath = isEdgeInPath(edge.source, edge.target);
                  return (
                    <line
                      key={idx}
                      x1={s.x}
                      y1={s.y}
                      x2={t.x}
                      y2={t.y}
                      stroke={onPath ? 'var(--accent-main)' : 'var(--border-line-strong)'}
                      strokeWidth={onPath ? 3 : 1.2}
                      opacity={shortestPath && !onPath ? 0.35 : 0.9}
                    />
                  );
                })}

                {graph.nodes.map((node) => {
                  const isHub = node.id === graph.hubNodeId;
                  const inPath = pathSet.has(node.id);
                  const fill =
                    node.kind === 'customer'
                      ? 'var(--accent-main)'
                      : node.kind === 'deal'
                        ? 'var(--warn-main)'
                        : '#475569';
                  return (
                    <g key={node.id} className="cursor-pointer">
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={isHub ? 15 : 11}
                        fill={fill}
                        stroke={inPath ? 'var(--text-ink)' : 'var(--bg-surface)'}
                        strokeWidth={inPath ? 3 : 2}
                        onClick={() => {
                          if (!sourceId || (sourceId && targetId && sourceId !== node.id)) {
                            setSourceId(node.id);
                          } else {
                            setTargetId(node.id);
                          }
                        }}
                      />
                      <text
                        x={node.x}
                        y={node.y + (node.y < 190 ? -18 : 26)}
                        textAnchor="middle"
                        fill="var(--text-ink)"
                        fontSize="10"
                        fontWeight={inPath || isHub ? '700' : '500'}
                        fontFamily="var(--font-sans)"
                      >
                        {node.label.length > 16 ? node.label.slice(0, 15) + '…' : node.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-5 border-t border-line pt-3 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
                Customer
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-warn" aria-hidden="true" />
                Deal
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#475569]" aria-hidden="true" />
                Product
              </span>
              <span>Larger node marks highest-degree hub</span>
            </div>
          </Panel>
        </div>
      )}

      {/* ------------------------ TAB 4: SET THEORY -------------------------- */}
      {tab === 'sets' && setsData && (
        <div className="space-y-6">
          <Panel
            title="Customer segment set algebra"
            subtitle="Compute intersections, unions, differences, and Jaccard similarity directly from live records"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-end">
              <Field label="Set A" htmlFor="set-a" className="sm:col-span-5">
                <select
                  id="set-a"
                  value={segA}
                  onChange={(e) => {
                    setSegA(e.target.value);
                    void loadSets(e.target.value, segB);
                  }}
                  className={selectClass}
                >
                  {setsData.segments.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Set B" htmlFor="set-b" className="sm:col-span-5">
                <select
                  id="set-b"
                  value={segB}
                  onChange={(e) => {
                    setSegB(e.target.value);
                    void loadSets(segA, e.target.value);
                  }}
                  className={selectClass}
                >
                  {setsData.segments.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={() => void loadSets(segA, segB)}
                  className={`${btnPrimaryClass} w-full`}
                >
                  Evaluate
                </button>
              </div>
            </div>
          </Panel>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCell label="Union |A ∪ B|" value={setsData.union.size} hint="Combined unique accounts" />
            <MetricCell label="Intersection |A ∩ B|" value={setsData.intersection.size} hint="In both segments" tone="accent" />
            <MetricCell label="Sym. diff |A △ B|" value={setsData.symmetricDifference.size} hint="In exactly one set" />
            <MetricCell label="Jaccard J(A, B)" value={setsData.jaccardIndex.toFixed(3)} hint="|A ∩ B| / |A ∪ B|" />
          </div>

          <Panel title="Venn diagram" subtitle={`${setsData.setA.label} vs. ${setsData.setB.label}`}>
            <svg viewBox="0 0 600 220" className="mx-auto w-full max-w-2xl" style={{ height: 220 }}>
              <circle cx="240" cy="112" r="82" fill="var(--accent-main)" fillOpacity="0.22" stroke="var(--accent-main)" strokeWidth="2" />
              <circle cx="360" cy="112" r="82" fill="var(--warn-main)" fillOpacity="0.22" stroke="var(--warn-main)" strokeWidth="2" />

              <text x="195" y="108" textAnchor="middle" fill="var(--text-ink)" fontSize="26" fontWeight="700" fontFamily="var(--font-mono)">
                {setsData.onlyA.size}
              </text>
              <text x="195" y="128" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                A \ B
              </text>

              <text x="300" y="108" textAnchor="middle" fill="var(--text-ink)" fontSize="26" fontWeight="700" fontFamily="var(--font-mono)">
                {setsData.intersection.size}
              </text>
              <text x="300" y="128" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                A ∩ B
              </text>

              <text x="405" y="108" textAnchor="middle" fill="var(--text-ink)" fontSize="26" fontWeight="700" fontFamily="var(--font-mono)">
                {setsData.onlyB.size}
              </text>
              <text x="405" y="128" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                B \ A
              </text>

              <text x="160" y="210" textAnchor="middle" fill="var(--accent-main)" fontSize="12" fontWeight="600">
                A: {setsData.setA.label} ({setsData.setA.size})
              </text>
              <text x="440" y="210" textAnchor="middle" fill="var(--warn-main)" fontSize="12" fontWeight="600">
                B: {setsData.setB.label} ({setsData.setB.size})
              </text>
            </svg>
          </Panel>
        </div>
      )}

      {/* ---------------------- TAB 5: SKU & DESIGN -------------------------- */}
      {tab === 'design' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            <Panel
              title="Modular arithmetic SKU checksums"
              subtitle="Generate Luhn Mod-10 and ISO Mod-97 check digits for SKUs and invoices"
              className="lg:col-span-6"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
                <Field label="Prefix" htmlFor="sku-prefix" className="sm:col-span-3">
                  <input
                    id="sku-prefix"
                    type="text"
                    value={skuPrefix}
                    onChange={(e) => setSkuPrefix(e.target.value)}
                    className={`${inputClass} font-numeric`}
                  />
                </Field>
                <Field label="Base digits" htmlFor="sku-digits" className="sm:col-span-6">
                  <input
                    id="sku-digits"
                    type="text"
                    value={skuDigits}
                    onChange={(e) => setSkuDigits(e.target.value)}
                    className={`${inputClass} font-numeric`}
                  />
                </Field>
                <div className="sm:col-span-3">
                  <button
                    type="button"
                    onClick={() => void generateSku(skuPrefix, skuDigits)}
                    className={`${btnPrimaryClass} w-full`}
                  >
                    Generate
                  </button>
                </div>
              </div>

              {skuResult && (
                <div className="mt-5 space-y-3 border-t border-line pt-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-md border border-line bg-surface-subtle/60 p-3">
                      <div className="text-[11px] text-ink-muted">Luhn Mod-10 SKU</div>
                      <div className="mt-1 font-numeric text-sm font-semibold text-accent">
                        {skuResult.luhnSku}
                      </div>
                    </div>
                    <div className="rounded-md border border-line bg-surface-subtle/60 p-3">
                      <div className="text-[11px] text-ink-muted">Mod-97 Reference</div>
                      <div className="mt-1 font-numeric text-sm font-semibold text-ink">
                        {skuResult.mod97Code}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-numeric text-ink-muted">
                    Weighted sum = {skuResult.luhnSum} · Check digit = (10 − ({skuResult.luhnSum} mod 10)) mod 10 ={' '}
                    <strong className="text-ink">{skuResult.luhnCheckDigit}</strong>
                  </div>
                </div>
              )}

              <div className="mt-5 border-t border-line pt-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
                  <Field label="Validate code (Luhn)" htmlFor="sku-val" className="sm:col-span-9">
                    <input
                      id="sku-val"
                      type="text"
                      value={validateCode}
                      onChange={(e) => setValidateCode(e.target.value)}
                      placeholder="SS-482910-5"
                      className={`${inputClass} font-numeric`}
                    />
                  </Field>
                  <div className="sm:col-span-3">
                    <button
                      type="button"
                      onClick={() => void runValidateSku()}
                      className={`${btnSecondaryClass} w-full`}
                    >
                      Verify
                    </button>
                  </div>
                </div>
                {validateResult && (
                  <div className="mt-3 flex items-center gap-2 text-xs">
                    {validateResult.validLuhn ? (
                      <>
                        <ShieldCheck className="h-4 w-4 text-accent" />
                        <span className="font-medium text-accent">
                          Valid checksum (mod 10 remainder {validateResult.mod10Remainder})
                        </span>
                      </>
                    ) : (
                      <>
                        <ShieldX className="h-4 w-4 text-danger" />
                        <span className="font-medium text-danger">
                          Invalid check digit — expected {validateResult.expectedCheckDigit}, got {validateResult.actualCheckDigit}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </Panel>

            <Panel
              title="Harmonic design scale & golden angle"
              subtitle="Geometric type scale (base × ratioⁿ) and 137.508° phyllotaxis hue palette"
              className="lg:col-span-6"
              action={
                <button type="button" onClick={() => void copyCss()} className={btnSecondaryClass}>
                  {copiedCss ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy CSS
                </button>
              }
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 items-end">
                <Field label="Base px" htmlFor="ds-base">
                  <input
                    id="ds-base"
                    type="number"
                    min="12"
                    max="24"
                    value={designBase}
                    onChange={(e) => {
                      const v = Number(e.target.value) || 16;
                      setDesignBase(v);
                      void loadDesignScale(v, designRatio, designHue);
                    }}
                    className={`${inputClass} font-numeric`}
                  />
                </Field>
                <Field label="Scale ratio" htmlFor="ds-ratio">
                  <select
                    id="ds-ratio"
                    value={designRatio}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setDesignRatio(v);
                      void loadDesignScale(designBase, v, designHue);
                    }}
                    className={selectClass}
                  >
                    {RATIO_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Seed hue (°)" htmlFor="ds-hue">
                  <input
                    id="ds-hue"
                    type="number"
                    min="0"
                    max="360"
                    value={designHue}
                    onChange={(e) => {
                      const v = Number(e.target.value) || 0;
                      setDesignHue(v);
                      void loadDesignScale(designBase, designRatio, v);
                    }}
                    className={`${inputClass} font-numeric`}
                  />
                </Field>
              </div>

              {designScale && (
                <div className="mt-5 space-y-5">
                  <div className="grid grid-cols-6 gap-2">
                    {designScale.palette.map((swatch) => (
                      <div key={swatch.index} className="text-center">
                        <div
                          className="h-10 rounded-md border border-line/60"
                          style={{ backgroundColor: swatch.css }}
                          title={swatch.css}
                        />
                        <div className="mt-1 font-numeric text-[10px] text-ink-muted">
                          {swatch.hue}°
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="divide-y divide-line border-t border-line">
                    {designScale.scale
                      .slice()
                      .reverse()
                      .map((step) => (
                        <div
                          key={step.token}
                          className="flex items-baseline justify-between gap-4 py-2 overflow-hidden"
                        >
                          <span
                            className="truncate font-display font-semibold text-ink"
                            style={{
                              fontSize: `${Math.min(34, step.px)}px`,
                              lineHeight: step.lineHeight,
                            }}
                          >
                            Ag · Sales Suite
                          </span>
                          <span className="shrink-0 font-numeric text-xs text-ink-muted">
                            {step.px}px ({step.rem}rem)
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}

      {/* ---------------------- RAW API JSON INSPECTOR ----------------------- */}
      {showJson && (
        <Panel
          title={`API Response · ${lastEndpoint}`}
          subtitle="Live JSON payload returned by the Express discrete mathematics endpoint"
        >
          <pre className="max-h-72 overflow-auto rounded-md border border-line bg-surface-subtle p-4 font-numeric text-xs leading-relaxed text-ink">
            {JSON.stringify(lastJson, null, 2)}
          </pre>
        </Panel>
      )}
    </div>
  );
}
