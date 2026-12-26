import { FloorMesh, Quote, QuoteLine, SalesDB } from '../types';

export const STORAGE_KEY = 'salesSuite';
export const THEME_KEY = 'salesSuiteTheme';

export function createSeedDb(): SalesDB {
  return {
    next: 100,
    customers: [
      {
        id: 1,
        name: 'Northside Hardware',
        email: 'buy@northside.example',
        phone: '555-0101',
      },
      {
        id: 2,
        name: 'Vega Builders',
        email: 'ops@vega.example',
        phone: '555-0102',
      },
    ],
    products: [
      { id: 1, name: 'Starter kit', sku: 'ST-1', price: 450, stock: 30 },
      { id: 2, name: 'Pro kit', sku: 'PR-1', price: 1200, stock: 12 },
      { id: 3, name: 'Service visit', sku: 'SV-1', price: 800, stock: 100 },
    ],
    deals: [
      {
        id: 1,
        customer: 1,
        title: 'Quarterly restock',
        value: 9000,
        stage: 'Proposal',
      },
      {
        id: 2,
        customer: 2,
        title: 'Site fit-out',
        value: 24000,
        stage: 'Qualified',
      },
      { id: 3, customer: 1, title: 'Trial order', value: 1800, stage: 'Won' },
    ],
    quotes: [],
    leads: [],
    prospects: [],
    ops: [],
    devices: [],
    telemetry: [],
    notes: [],
    goals: {
      periodLabel: 'Current month',
      revenueQuota: 25000,
      dealsTarget: 6,
      tasksTarget: 10,
      daysLeft: 14,
    },
    checkins: [],
  };
}

export function formatMoney(amount: number): string {
  return (
    '$' +
    Number(amount || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function formatCompactMoney(amount: number): string {
  const n = Number(amount || 0);
  if (Math.abs(n) >= 1_000_000) return '$' + (n / 1_000_000).toFixed(2) + 'M';
  if (Math.abs(n) >= 100_000) return '$' + (n / 1_000).toFixed(1) + 'k';
  return formatMoney(n);
}

export function computeQuoteTotals(
  lines: QuoteLine[],
  discountPct: number,
  taxPct: number,
) {
  const d = Math.min(100, Math.max(0, Number.isFinite(discountPct) ? discountPct : 0));
  const t = Math.min(100, Math.max(0, Number.isFinite(taxPct) ? taxPct : 0));
  const sub = lines.reduce((sum, l) => sum + l.qty * l.price, 0);
  const disc = (sub * d) / 100;
  const tax = ((sub - disc) * t) / 100;
  return { d, t, sub, disc, tax, total: sub - disc + tax };
}

export function exportQuoteCsv(quote: Quote): void {
  const rows = [
    'product,quantity,unit_price',
    ...quote.lines.map(
      (l) => `"${l.name.replace(/"/g, '""')}",${l.qty},${l.price}`,
    ),
    `discount,${quote.disc.toFixed(2)}`,
    `tax,${quote.tax.toFixed(2)}`,
    `total,${quote.total.toFixed(2)}`,
  ].join('\n');

  const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `quote-${quote.id}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function generateDemoSeries(length = 112): number[] {
  return Array.from({ length }, (_, i) => {
    const val =
      100 + 25 * Math.sin((2 * Math.PI * i) / 7) + (Math.random() - 0.5) * 20;
    return Number(val.toFixed(2));
  });
}

export interface DemandAnalysis {
  movingAverage: number[];
  residuals: number[];
  spectrum: Array<{ k: number; periodDays: number; magnitude: number; isPeak: boolean }>;
  strongestCycleDays: number;
  typicalDeviation: number;
  mean: number;
  min: number;
  max: number;
}

export function analyzeDemandSeries(series: number[]): DemandAnalysis {
  const movingAverage = series.map((_, i) => {
    const window = series.slice(Math.max(0, i - 6), i + 1);
    return window.reduce((a, b) => a + b, 0) / window.length;
  });

  const residuals = series.map((v, i) => v - movingAverage[i]);
  const mean = series.reduce((a, b) => a + b, 0) / (series.length || 1);

  let bestK = 1;
  let peak = 0;
  const rawBins: Array<{ k: number; periodDays: number; magnitude: number }> = [];

  for (let k = 1; k <= Math.floor(series.length / 2); k++) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < series.length; i++) {
      const angle = (2 * Math.PI * k * i) / series.length;
      const centered = series[i] - mean;
      re += centered * Math.cos(angle);
      im += centered * Math.sin(angle);
    }
    const mag = Math.hypot(re, im);
    rawBins.push({ k, periodDays: series.length / k, magnitude: mag });
    if (mag > peak) {
      peak = mag;
      bestK = k;
    }
  }

  const spectrum = rawBins.map((bin) => ({
    ...bin,
    isPeak: bin.k === bestK,
  }));

  const typicalDeviation = Math.sqrt(
    residuals.reduce((sum, r) => sum + r * r, 0) / (series.length || 1),
  );

  return {
    movingAverage,
    residuals,
    spectrum,
    strongestCycleDays: series.length / bestK,
    typicalDeviation,
    mean,
    min: Math.min(...series),
    max: Math.max(...series),
  };
}

export async function parseSalesCsv(
  file: File,
): Promise<{ values: number[] } | { error: string }> {
  const raw = (await file.text()).trim();
  if (!raw) {
    return { error: 'The selected CSV file is empty.' };
  }
  const rows = raw.split(/\r?\n/).map((line) => line.split(','));
  const headers = rows[0].map((h) => h.trim().replace(/^"|"$/g, ''));
  const colIndex = headers.indexOf('sales');
  if (colIndex < 0) {
    return { error: 'CSV must include a "sales" header column.' };
  }
  const values = rows
    .slice(1)
    .map((r) => parseFloat(String(r[colIndex] ?? '').trim().replace(/^"|"$/g, '')))
    .filter(Number.isFinite);

  if (values.length < 14) {
    return {
      error: `Found ${values.length} valid rows. Provide at least 14 days of sales data.`,
    };
  }
  return { values };
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

export function parseCsvTable(raw: string): { headers: string[]; rows: string[][] } {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { headers: [], rows: [] };
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const rows = lines.slice(1).map(parseCsvLine);
  return { headers, rows };
}

export function stepFloorMesh(prev: FloorMesh): FloorMesh {
  const next = {} as FloorMesh;
  (Object.keys(prev) as Array<keyof FloorMesh>).forEach((key) => {
    const arr = prev[key];
    const last = arr[arr.length - 1] ?? 0;
    const updated = Math.max(0, last + Math.round((Math.random() - 0.5) * 4));
    const slice = [...arr, updated];
    next[key] = slice.length > 24 ? slice.slice(slice.length - 24) : slice;
  });
  return next;
}

export function createInitialFloorMesh(): FloorMesh {
  let mesh: FloorMesh = {
    Visitors: [24],
    'Staff on floor': [5],
    'Orders per hour': [12],
    'Stock picks': [30],
  };
  for (let i = 0; i < 23; i++) {
    mesh = stepFloorMesh(mesh);
  }
  return mesh;
}
