import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'sales-suite.json');

const STAGES = ['Lead', 'Qualified', 'Proposal', 'Won', 'Lost'] as const;
type Stage = (typeof STAGES)[number];

interface Customer {
  id: number;
  name: string;
  email: string;
  phone: string;
}

interface Product {
  id: number;
  name: string;
  sku: string;
  price: number;
  stock: number;
}

interface Deal {
  id: number;
  customer: number;
  title: string;
  value: number;
  stage: Stage;
}

interface QuoteLine {
  id: number;
  name: string;
  price: number;
  qty: number;
}

interface Quote {
  id: number;
  customer: number;
  d: number;
  t: number;
  sub: number;
  disc: number;
  tax: number;
  total: number;
  lines: QuoteLine[];
  date: string;
}

interface Prospect {
  name: string;
  value: number;
}

interface Device {
  id: number;
  name: string;
  type: string;
  loc: string;
  on: boolean;
}

interface TelemetryReading {
  id: number;
  device: number;
  metric: string;
  value: number;
  unit: string;
  at: string;
}

interface FollowUpNote {
  id: number;
  customerId: number | null;
  title: string;
  dueDate: string;
  done: boolean;
  createdAt: string;
}

interface ActivityEntry {
  id: number;
  label: string;
  category: string;
  at: string;
}

const CHECKIN_STATUSES = ['Ahead', 'On track', 'At risk', 'Blocked'] as const;
type CheckInStatus = (typeof CHECKIN_STATUSES)[number];

interface AccountabilityGoals {
  periodLabel: string;
  revenueQuota: number;
  dealsTarget: number;
  tasksTarget: number;
  daysLeft: number;
}

interface CheckInEntry {
  id: number;
  rep: string;
  status: CheckInStatus;
  calls: number;
  committed: number;
  note: string;
  at: string;
}

interface SalesDB {
  next: number;
  customers: Customer[];
  products: Product[];
  deals: Deal[];
  quotes: Quote[];
  leads: string[];
  prospects: Prospect[];
  ops: unknown[];
  devices: Device[];
  telemetry: TelemetryReading[];
  notes: FollowUpNote[];
  goals: AccountabilityGoals;
  checkins: CheckInEntry[];
}

interface HistorySnapshot {
  label: string;
  at: string;
  snap: string;
}

interface PersistedFile {
  db: SalesDB;
  history: HistorySnapshot[];
  activity: ActivityEntry[];
  updatedAt: string;
}

interface FloorMesh {
  Visitors: number[];
  'Staff on floor': number[];
  'Orders per hour': number[];
  'Stock picks': number[];
}

interface ZoneHeatmapRow {
  zone: string;
  cells: number[];
}

interface LivePayload {
  pulse: { revenue: number[]; orders: number[] };
  floorMesh: FloorMesh;
  floorZones: ZoneHeatmapRow[];
  terminal: { cpu: number; temp: number; updatedAt: string };
  terminalHistory: { cpu: number[]; temp: number[] };
  timestamp: string;
}

function nowTime(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function createSeedDb(): SalesDB {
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
    notes: [
      {
        id: 50,
        customerId: 1,
        title: 'Confirm Q1 restock delivery window',
        dueDate: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
        done: false,
        createdAt: new Date().toLocaleDateString('en-US'),
      },
      {
        id: 51,
        customerId: 2,
        title: 'Send installation checklist after site walk',
        dueDate: new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 10),
        done: false,
        createdAt: new Date().toLocaleDateString('en-US'),
      },
    ],
    goals: {
      periodLabel: 'Current month',
      revenueQuota: 25000,
      dealsTarget: 6,
      tasksTarget: 10,
      daysLeft: 14,
    },
    checkins: [
      {
        id: 60,
        rep: 'Account lead',
        status: 'On track',
        calls: 12,
        committed: 9000,
        note: 'Following up on Northside Hardware quarterly restock proposal.',
        at: new Date().toLocaleString('en-US'),
      },
    ],
  };
}

function ensureDataFileSafe(): void {
  const resolved = path.resolve(DATA_FILE);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path configuration.');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadStore(): PersistedFile {
  ensureDataFileSafe();
  if (!fs.existsSync(DATA_FILE)) {
    const initial: PersistedFile = {
      db: createSeedDb(),
      history: [],
      activity: [
        {
          id: 1,
          label: 'Initialized workspace with starter records',
          category: 'System',
          at: new Date().toLocaleString('en-US'),
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    persistStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedFile>;
    const seed = createSeedDb();
    const db = (parsed.db ?? {}) as Partial<SalesDB>;
    return {
      db: {
        next: typeof db.next === 'number' ? db.next : seed.next,
        customers: Array.isArray(db.customers) ? db.customers : seed.customers,
        products: Array.isArray(db.products) ? db.products : seed.products,
        deals: Array.isArray(db.deals) ? db.deals : seed.deals,
        quotes: Array.isArray(db.quotes) ? db.quotes : [],
        leads: Array.isArray(db.leads) ? db.leads : [],
        prospects: Array.isArray(db.prospects) ? db.prospects : [],
        ops: Array.isArray(db.ops) ? db.ops : [],
        devices: Array.isArray(db.devices) ? db.devices : [],
        telemetry: Array.isArray(db.telemetry) ? db.telemetry : [],
        notes: Array.isArray(db.notes) ? db.notes : seed.notes,
        goals:
          db.goals && typeof db.goals === 'object'
            ? {
                periodLabel: sanitizeString(db.goals.periodLabel, 60) || seed.goals.periodLabel,
                revenueQuota:
                  Number.isFinite(Number(db.goals.revenueQuota)) && Number(db.goals.revenueQuota) > 0
                    ? Number(db.goals.revenueQuota)
                    : seed.goals.revenueQuota,
                dealsTarget:
                  Number.isInteger(Number(db.goals.dealsTarget)) && Number(db.goals.dealsTarget) > 0
                    ? Number(db.goals.dealsTarget)
                    : seed.goals.dealsTarget,
                tasksTarget:
                  Number.isInteger(Number(db.goals.tasksTarget)) && Number(db.goals.tasksTarget) > 0
                    ? Number(db.goals.tasksTarget)
                    : seed.goals.tasksTarget,
                daysLeft:
                  Number.isInteger(Number(db.goals.daysLeft)) && Number(db.goals.daysLeft) >= 1
                    ? Number(db.goals.daysLeft)
                    : seed.goals.daysLeft,
              }
            : seed.goals,
        checkins: Array.isArray(db.checkins) ? db.checkins : seed.checkins,
      },
      history: Array.isArray(parsed.history) ? parsed.history : [],
      activity: Array.isArray(parsed.activity) ? parsed.activity : [],
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    const fallback: PersistedFile = {
      db: createSeedDb(),
      history: [],
      activity: [],
      updatedAt: new Date().toISOString(),
    };
    persistStore(fallback);
    return fallback;
  }
}

function persistStore(data: PersistedFile): void {
  ensureDataFileSafe();
  data.updatedAt = new Date().toISOString();
  const tmpFile = path.resolve(DATA_DIR, `.sales-suite.${process.pid}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp storage path.');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DATA_FILE);
}

const store = loadStore();

/* ------------------------ Mutation & Validation Helpers ------------------- */

function sanitizeString(value: unknown, maxLen = 160): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function parsePositiveInt(raw: string): number | null {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function isStage(value: unknown): value is Stage {
  return typeof value === 'string' && (STAGES as readonly string[]).includes(value);
}

function csvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function mutate(
  label: string,
  category: string,
  updater: (draft: SalesDB) => void,
): void {
  const snap = JSON.stringify(store.db);
  store.history.push({ label, at: nowTime(), snap });
  if (store.history.length > 30) {
    store.history = store.history.slice(store.history.length - 30);
  }
  updater(store.db);
  store.activity.unshift({
    id: Date.now() + Math.floor(Math.random() * 1000),
    label,
    category,
    at: new Date().toLocaleString('en-US'),
  });
  if (store.activity.length > 100) {
    store.activity = store.activity.slice(0, 100);
  }
  persistStore(store);
  broadcastStateUpdate();
}

function getClientState() {
  return {
    db: store.db,
    history: store.history.map((h) => ({ label: h.label, at: h.at })),
    activity: store.activity.slice(0, 60),
    updatedAt: store.updatedAt,
  };
}

/* --------------------- Real-Time Server Telemetry Stream ------------------ */

function createLiveState(): LivePayload {
  const revenue: number[] = [1420];
  const orders: number[] = [18];
  for (let i = 1; i < 32; i++) {
    revenue.push(
      Math.max(420, Math.min(3200, Math.round(revenue[i - 1] + (Math.random() - 0.46) * 260))),
    );
    orders.push(
      Math.max(4, Math.min(48, Math.round(orders[i - 1] + (Math.random() - 0.47) * 5))),
    );
  }

  const floorMesh: FloorMesh = {
    Visitors: [24],
    'Staff on floor': [5],
    'Orders per hour': [12],
    'Stock picks': [30],
  };
  for (let i = 0; i < 23; i++) {
    (Object.keys(floorMesh) as Array<keyof FloorMesh>).forEach((k) => {
      const arr = floorMesh[k];
      arr.push(Math.max(0, arr[arr.length - 1] + Math.round((Math.random() - 0.5) * 4)));
    });
  }

  const zones = ['Entrance', 'Main Aisle', 'Checkout', 'Stockroom'].map((zone, zi) => ({
    zone,
    cells: Array.from({ length: 12 }, (_, ci) => {
      const base = 30 + ((zi * 13 + ci * 7) % 40);
      return Math.max(8, Math.min(96, Math.round(base + (Math.random() - 0.5) * 28)));
    }),
  }));

  const cpuHist: number[] = [35];
  const tempHist: number[] = [48];
  for (let i = 1; i < 28; i++) {
    cpuHist.push(Math.max(8, Math.min(94, Math.round(cpuHist[i - 1] + (Math.random() - 0.5) * 14))));
    tempHist.push(Math.max(40, Math.min(74, Math.round(tempHist[i - 1] + (Math.random() - 0.5) * 5))));
  }

  return {
    pulse: { revenue, orders },
    floorMesh,
    floorZones: zones,
    terminal: {
      cpu: cpuHist[cpuHist.length - 1],
      temp: tempHist[tempHist.length - 1],
      updatedAt: nowTime(),
    },
    terminalHistory: { cpu: cpuHist, temp: tempHist },
    timestamp: new Date().toISOString(),
  };
}

const liveState = createLiveState();
const sseClients = new Set<Response>();

function stepLiveState(): void {
  const lastR = liveState.pulse.revenue[liveState.pulse.revenue.length - 1] ?? 1400;
  const lastO = liveState.pulse.orders[liveState.pulse.orders.length - 1] ?? 18;
  liveState.pulse.revenue = [
    ...liveState.pulse.revenue.slice(1),
    Math.max(420, Math.min(3200, Math.round(lastR + (Math.random() - 0.48) * 320))),
  ];
  liveState.pulse.orders = [
    ...liveState.pulse.orders.slice(1),
    Math.max(4, Math.min(48, Math.round(lastO + (Math.random() - 0.48) * 6))),
  ];

  (Object.keys(liveState.floorMesh) as Array<keyof FloorMesh>).forEach((k) => {
    const arr = liveState.floorMesh[k];
    const nextVal = Math.max(0, arr[arr.length - 1] + Math.round((Math.random() - 0.5) * 4));
    liveState.floorMesh[k] = [...arr.slice(1), nextVal];
  });

  liveState.floorZones = liveState.floorZones.map((row) => {
    const last = row.cells[row.cells.length - 1] ?? 40;
    const nextVal = Math.max(6, Math.min(98, Math.round(last + (Math.random() - 0.48) * 26)));
    return { ...row, cells: [...row.cells.slice(1), nextVal] };
  });

  const nextCpu = Math.max(
    6,
    Math.min(94, Math.round(liveState.terminal.cpu + (Math.random() - 0.5) * 14)),
  );
  const nextTemp = Math.max(
    40,
    Math.min(74, Math.round(liveState.terminal.temp + (Math.random() - 0.48) * 5)),
  );
  liveState.terminal = { cpu: nextCpu, temp: nextTemp, updatedAt: nowTime() };
  liveState.terminalHistory = {
    cpu: [...liveState.terminalHistory.cpu.slice(1), nextCpu],
    temp: [...liveState.terminalHistory.temp.slice(1), nextTemp],
  };
  liveState.timestamp = new Date().toISOString();
}

function broadcastEvent(event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  sseClients.forEach((res) => {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  });
}

function broadcastStateUpdate(): void {
  broadcastEvent('state', getClientState());
}

setInterval(() => {
  stepLiveState();
  if (sseClients.size > 0) {
    broadcastEvent('telemetry', liveState);
  }
}, 1200);

/* ------------------------------- Express App ------------------------------ */

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Health & storage summary
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    uptimeSeconds: Math.round(process.uptime()),
    updatedAt: store.updatedAt,
    counts: {
      customers: store.db.customers.length,
      products: store.db.products.length,
      deals: store.db.deals.length,
      quotes: store.db.quotes.length,
      devices: store.db.devices.length,
      notes: store.db.notes.length,
    },
  });
});

// Full state read
app.get('/api/state', (_req: Request, res: Response) => {
  res.json(getClientState());
});

// Real-time Server-Sent Events stream
app.get('/api/stream', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  sseClients.add(res);
  res.write(`event: telemetry\ndata: ${JSON.stringify(liveState)}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(res);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

// Manual POS terminal sample refresh
app.post('/api/terminal/refresh', (_req: Request, res: Response) => {
  const nextCpu = 5 + Math.floor(Math.random() * 90);
  const nextTemp = 40 + Math.floor(Math.random() * 35);
  liveState.terminal = { cpu: nextCpu, temp: nextTemp, updatedAt: nowTime() };
  liveState.terminalHistory = {
    cpu: [...liveState.terminalHistory.cpu.slice(1), nextCpu],
    temp: [...liveState.terminalHistory.temp.slice(1), nextTemp],
  };
  liveState.timestamp = new Date().toISOString();
  broadcastEvent('telemetry', liveState);
  res.json({ terminal: liveState.terminal, terminalHistory: liveState.terminalHistory });
});

// Undo LIFO snapshot
app.post('/api/undo', (_req: Request, res: Response) => {
  const last = store.history.pop();
  if (!last) {
    res.status(409).json({ error: 'Nothing to undo.' });
    return;
  }
  store.db = JSON.parse(last.snap) as SalesDB;
  store.activity.unshift({
    id: Date.now(),
    label: `Undid: ${last.label}`,
    category: 'Undo',
    at: new Date().toLocaleString('en-US'),
  });
  persistStore(store);
  broadcastStateUpdate();
  res.json({ undone: last.label, ...getClientState() });
});

// Customers CRUD
app.post('/api/customers', (req: Request, res: Response) => {
  const name = sanitizeString(req.body?.name, 120);
  const email = sanitizeString(req.body?.email, 160);
  const phone = sanitizeString(req.body?.phone, 60);
  if (!name) {
    res.status(400).json({ error: 'Customer name is required.' });
    return;
  }
  let createdId = 0;
  mutate(`Add customer "${name}"`, 'Customers', (draft) => {
    createdId = draft.next++;
    draft.customers.push({ id: createdId, name, email, phone });
  });
  res.status(201).json({ id: createdId, ...getClientState() });
});

app.put('/api/customers/:id', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid customer ID.' });
    return;
  }
  const existing = store.db.customers.find((c) => c.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  const name = sanitizeString(req.body?.name, 120);
  const email = sanitizeString(req.body?.email, 160);
  const phone = sanitizeString(req.body?.phone, 60);
  if (!name) {
    res.status(400).json({ error: 'Customer name is required.' });
    return;
  }
  mutate(`Update customer "${name}"`, 'Customers', (draft) => {
    const target = draft.customers.find((c) => c.id === id);
    if (target) {
      target.name = name;
      target.email = email;
      target.phone = phone;
    }
  });
  res.json(getClientState());
});

app.delete('/api/customers/:id', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid customer ID.' });
    return;
  }
  const existing = store.db.customers.find((c) => c.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  mutate(`Delete customer "${existing.name}"`, 'Customers', (draft) => {
    draft.customers = draft.customers.filter((c) => c.id !== id);
    draft.deals = draft.deals.filter((d) => d.customer !== id);
    draft.quotes = draft.quotes.filter((q) => q.customer !== id);
    draft.notes = draft.notes.map((n) =>
      n.customerId === id ? { ...n, customerId: null } : n,
    );
  });
  res.json(getClientState());
});

app.post('/api/customers/import', (req: Request, res: Response) => {
  const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
  if (!rows.length) {
    res.status(400).json({ error: 'Provide at least one customer row to import.' });
    return;
  }
  if (rows.length > 200) {
    res.status(400).json({ error: 'Import limit is 200 customers per batch.' });
    return;
  }
  const clean: Array<{ name: string; email: string; phone: string }> = [];
  for (const row of rows) {
    const name = sanitizeString(row?.name, 120);
    if (!name) continue;
    clean.push({
      name,
      email: sanitizeString(row?.email, 160),
      phone: sanitizeString(row?.phone, 60),
    });
  }
  if (!clean.length) {
    res.status(400).json({ error: 'No valid customer names found in import rows.' });
    return;
  }
  mutate(`Import ${clean.length} customers`, 'Customers', (draft) => {
    for (const item of clean) {
      draft.customers.push({
        id: draft.next++,
        name: item.name,
        email: item.email,
        phone: item.phone,
      });
    }
  });
  res.status(201).json({ imported: clean.length, ...getClientState() });
});

app.post('/api/customers/bulk-delete', (req: Request, res: Response) => {
  const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const validIds = Array.from(
    new Set(
      rawIds
        .map((v: unknown) => parsePositiveInt(String(v)))
        .filter((v: number | null): v is number => v !== null),
    ),
  );
  if (!validIds.length) {
    res.status(400).json({ error: 'Select at least one customer to delete.' });
    return;
  }
  const idSet = new Set(validIds);
  const existingCount = store.db.customers.filter((c) => idSet.has(c.id)).length;
  if (!existingCount) {
    res.status(404).json({ error: 'No matching customers found.' });
    return;
  }
  mutate(`Bulk delete ${existingCount} customers`, 'Customers', (draft) => {
    draft.customers = draft.customers.filter((c) => !idSet.has(c.id));
    draft.deals = draft.deals.filter((d) => !idSet.has(d.customer));
    draft.quotes = draft.quotes.filter((q) => !idSet.has(q.customer));
    draft.notes = draft.notes.map((n) =>
      n.customerId !== null && idSet.has(n.customerId)
        ? { ...n, customerId: null }
        : n,
    );
  });
  res.json({ deleted: existingCount, ...getClientState() });
});

// Products upsert & delete
app.post('/api/products', (req: Request, res: Response) => {
  const name = sanitizeString(req.body?.name, 120);
  const sku = sanitizeString(req.body?.sku, 60);
  const price = Number(req.body?.price);
  const stock = Number(req.body?.stock);
  if (
    !name ||
    !Number.isFinite(price) ||
    price < 0 ||
    !Number.isInteger(stock) ||
    stock < 0
  ) {
    res.status(400).json({
      error: 'Enter a valid product name, non-negative price, and whole stock count.',
    });
    return;
  }
  const isUpdate = store.db.products.some((p) => p.name === name);
  mutate(
    isUpdate ? `Update product "${name}"` : `Add product "${name}"`,
    'Products',
    (draft) => {
      const existing = draft.products.find((p) => p.name === name);
      if (existing) {
        existing.sku = sku;
        existing.price = price;
        existing.stock = stock;
      } else {
        draft.products.push({ id: draft.next++, name, sku, price, stock });
      }
    },
  );
  res.status(isUpdate ? 200 : 201).json({ updated: isUpdate, ...getClientState() });
});

app.delete('/api/products/:id', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  const existing = store.db.products.find((p) => p.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  mutate(`Delete product "${existing.name}"`, 'Products', (draft) => {
    draft.products = draft.products.filter((p) => p.id !== id);
  });
  res.json(getClientState());
});

app.patch('/api/products/:id/stock', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  const existing = store.db.products.find((p) => p.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const stock = Number(req.body?.stock);
  if (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000) {
    res.status(400).json({ error: 'Stock must be a whole number (0 or greater).' });
    return;
  }
  if (existing.stock === stock) {
    res.json(getClientState());
    return;
  }
  mutate(`Adjust stock for "${existing.name}" to ${stock}`, 'Products', (draft) => {
    const target = draft.products.find((p) => p.id === id);
    if (target) target.stock = stock;
  });
  res.json(getClientState());
});

app.post('/api/products/import', (req: Request, res: Response) => {
  const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
  if (!rows.length) {
    res.status(400).json({ error: 'Provide at least one product row to import.' });
    return;
  }
  if (rows.length > 200) {
    res.status(400).json({ error: 'Import limit is 200 products per batch.' });
    return;
  }
  const clean: Array<{ name: string; sku: string; price: number; stock: number }> = [];
  for (const row of rows) {
    const name = sanitizeString(row?.name, 120);
    const price = Number(row?.price);
    const stock = Number(row?.stock);
    if (!name || !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
      continue;
    }
    clean.push({
      name,
      sku: sanitizeString(row?.sku, 60),
      price,
      stock,
    });
  }
  if (!clean.length) {
    res.status(400).json({
      error: 'No valid products found. Each row needs a name, non-negative price, and whole stock.',
    });
    return;
  }
  mutate(`Import ${clean.length} products`, 'Products', (draft) => {
    for (const item of clean) {
      const existing = draft.products.find((p) => p.name === item.name);
      if (existing) {
        existing.sku = item.sku || existing.sku;
        existing.price = item.price;
        existing.stock = item.stock;
      } else {
        draft.products.push({
          id: draft.next++,
          name: item.name,
          sku: item.sku,
          price: item.price,
          stock: item.stock,
        });
      }
    }
  });
  res.status(201).json({ imported: clean.length, ...getClientState() });
});

// Deals CRUD
app.post('/api/deals', (req: Request, res: Response) => {
  const customerId = Number(req.body?.customerId);
  const title = sanitizeString(req.body?.title, 140);
  const value = Number(req.body?.value);
  const initialStage: Stage = isStage(req.body?.stage) ? req.body.stage : 'Lead';
  if (!title || !Number.isInteger(customerId) || !Number.isFinite(value) || value < 0) {
    res.status(400).json({ error: 'Choose a customer and enter a valid deal name and value.' });
    return;
  }
  if (!store.db.customers.some((c) => c.id === customerId)) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  mutate(`Add deal "${title}"`, 'Pipeline', (draft) => {
    draft.deals.push({
      id: draft.next++,
      customer: customerId,
      title,
      value,
      stage: initialStage,
    });
  });
  res.status(201).json(getClientState());
});

app.put('/api/deals/:id', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid deal ID.' });
    return;
  }
  const existing = store.db.deals.find((d) => d.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Deal not found.' });
    return;
  }
  const customerId = Number(req.body?.customerId);
  const title = sanitizeString(req.body?.title, 140);
  const value = Number(req.body?.value);
  const stage = req.body?.stage;
  if (
    !title ||
    !Number.isInteger(customerId) ||
    !Number.isFinite(value) ||
    value < 0 ||
    !isStage(stage)
  ) {
    res.status(400).json({ error: 'Provide a valid customer, title, value, and stage.' });
    return;
  }
  if (!store.db.customers.some((c) => c.id === customerId)) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  mutate(`Update deal "${title}"`, 'Pipeline', (draft) => {
    const deal = draft.deals.find((d) => d.id === id);
    if (deal) {
      deal.customer = customerId;
      deal.title = title;
      deal.value = value;
      deal.stage = stage;
    }
  });
  res.json(getClientState());
});

app.patch('/api/deals/:id', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid deal ID.' });
    return;
  }
  const existing = store.db.deals.find((d) => d.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Deal not found.' });
    return;
  }
  const stage = req.body?.stage;
  if (!isStage(stage)) {
    res.status(400).json({ error: 'Invalid pipeline stage.' });
    return;
  }
  if (existing.stage === stage) {
    res.json(getClientState());
    return;
  }
  mutate(`Move "${existing.title}" to ${stage}`, 'Pipeline', (draft) => {
    const deal = draft.deals.find((d) => d.id === id);
    if (deal) deal.stage = stage;
  });
  res.json(getClientState());
});

app.delete('/api/deals/:id', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid deal ID.' });
    return;
  }
  const existing = store.db.deals.find((d) => d.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Deal not found.' });
    return;
  }
  mutate(`Delete deal "${existing.title}"`, 'Pipeline', (draft) => {
    draft.deals = draft.deals.filter((d) => d.id !== id);
  });
  res.json(getClientState());
});

// Quotes (server-authoritative totals & stock deduction)
app.post('/api/quotes', (req: Request, res: Response) => {
  const customerId = Number(req.body?.customerId);
  const rawLines = Array.isArray(req.body?.lines) ? req.body.lines : [];
  const d = Math.min(100, Math.max(0, Number(req.body?.discountPct) || 0));
  const t = Math.min(100, Math.max(0, Number(req.body?.taxPct) || 0));

  if (!Number.isInteger(customerId) || !store.db.customers.some((c) => c.id === customerId)) {
    res.status(400).json({ error: 'Select a valid customer.' });
    return;
  }
  if (!rawLines.length) {
    res.status(400).json({ error: 'Add at least one line item.' });
    return;
  }

  const normalizedLines: QuoteLine[] = [];
  const requestedByProduct = new Map<number, number>();

  for (const item of rawLines) {
    const prodId = Number(item?.id);
    const qty = Number(item?.qty);
    const prod = store.db.products.find((p) => p.id === prodId);
    if (!prod || !Number.isInteger(qty) || qty < 1) {
      res.status(400).json({ error: 'Invalid product or quantity in quote lines.' });
      return;
    }
    const prevQty = requestedByProduct.get(prodId) ?? 0;
    if (prevQty + qty > prod.stock) {
      res.status(409).json({
        error: `Insufficient stock for ${prod.name} (${prod.stock} available).`,
      });
      return;
    }
    requestedByProduct.set(prodId, prevQty + qty);
    normalizedLines.push({
      id: prod.id,
      name: prod.name,
      price: prod.price,
      qty,
    });
  }

  const sub = normalizedLines.reduce((acc, l) => acc + l.qty * l.price, 0);
  const disc = (sub * d) / 100;
  const tax = ((sub - disc) * t) / 100;
  const total = sub - disc + tax;

  mutate(`Save quote ($${total.toFixed(2)})`, 'Quotes', (draft) => {
    normalizedLines.forEach((line) => {
      const prod = draft.products.find((p) => p.id === line.id);
      if (prod) prod.stock -= line.qty;
    });
    draft.quotes.unshift({
      id: draft.next++,
      customer: customerId,
      d,
      t,
      sub,
      disc,
      tax,
      total,
      lines: normalizedLines,
      date: new Date().toLocaleDateString('en-US'),
    });
  });
  res.status(201).json({ total, ...getClientState() });
});

app.get('/api/quotes/:id/csv', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid quote ID.' });
    return;
  }
  const quote = store.db.quotes.find((q) => q.id === id);
  if (!quote) {
    res.status(404).json({ error: 'Quote not found.' });
    return;
  }
  const rows = [
    'product,quantity,unit_price',
    ...quote.lines.map((l) => `${csvCell(l.name)},${l.qty},${l.price}`),
    `discount,${quote.disc.toFixed(2)}`,
    `tax,${quote.tax.toFixed(2)}`,
    `total,${quote.total.toFixed(2)}`,
  ].join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="quote-${quote.id}.csv"`);
  res.send(rows);
});

app.delete('/api/quotes/:id', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid quote ID.' });
    return;
  }
  const existing = store.db.quotes.find((q) => q.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Quote not found.' });
    return;
  }
  mutate(`Delete quote #${existing.id}`, 'Quotes', (draft) => {
    draft.quotes = draft.quotes.filter((q) => q.id !== id);
  });
  res.json(getClientState());
});

// Leads & Prospects queues
app.post('/api/leads', (req: Request, res: Response) => {
  const name = sanitizeString(req.body?.name, 120);
  if (!name) {
    res.status(400).json({ error: 'Lead name is required.' });
    return;
  }
  mutate(`Queue lead "${name}"`, 'Leads', (draft) => {
    draft.leads.push(name);
  });
  res.status(201).json(getClientState());
});

app.post('/api/leads/bulk', (req: Request, res: Response) => {
  const rawNames = Array.isArray(req.body?.names) ? req.body.names : [];
  const names = rawNames
    .map((n: unknown) => sanitizeString(n, 120))
    .filter((n: string) => Boolean(n))
    .slice(0, 100);
  if (!names.length) {
    res.status(400).json({ error: 'Enter at least one lead name.' });
    return;
  }
  mutate(`Queue ${names.length} leads`, 'Leads', (draft) => {
    draft.leads.push(...names);
  });
  res.status(201).json({ added: names.length, ...getClientState() });
});

app.post('/api/leads/next', (_req: Request, res: Response) => {
  if (!store.db.leads.length) {
    res.status(409).json({ error: 'No leads in the queue.' });
    return;
  }
  const processed = store.db.leads[0];
  mutate(`Process lead "${processed}"`, 'Leads', (draft) => {
    draft.leads.shift();
  });
  res.json({ processed, ...getClientState() });
});

app.post('/api/prospects', (req: Request, res: Response) => {
  const name = sanitizeString(req.body?.name, 120);
  const value = Number(req.body?.value);
  if (!name || !Number.isFinite(value) || value <= 0) {
    res.status(400).json({ error: 'Enter a prospect name and positive deal value.' });
    return;
  }
  mutate(`Add prospect "${name}"`, 'Leads', (draft) => {
    draft.prospects.push({ name, value });
    draft.prospects.sort((a, b) => b.value - a.value);
  });
  res.status(201).json(getClientState());
});

app.post('/api/prospects/next', (_req: Request, res: Response) => {
  if (!store.db.prospects.length) {
    res.status(409).json({ error: 'No prospects available.' });
    return;
  }
  const processed = store.db.prospects[0];
  mutate(`Process prospect "${processed.name}"`, 'Leads', (draft) => {
    draft.prospects.shift();
  });
  res.json({ processed, ...getClientState() });
});

// Devices & Telemetry
app.post('/api/devices', (req: Request, res: Response) => {
  const name = sanitizeString(req.body?.name, 120);
  const type = sanitizeString(req.body?.type, 80);
  const loc = sanitizeString(req.body?.loc, 100);
  if (!name || !type) {
    res.status(400).json({ error: 'Device name and type are required.' });
    return;
  }
  mutate(`Register device "${name}"`, 'Devices', (draft) => {
    draft.devices.push({ id: draft.next++, name, type, loc, on: true });
  });
  res.status(201).json(getClientState());
});

app.patch('/api/devices/:id/toggle', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid device ID.' });
    return;
  }
  const existing = store.db.devices.find((d) => d.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Device not found.' });
    return;
  }
  mutate(
    `${existing.on ? 'Deactivate' : 'Activate'} "${existing.name}"`,
    'Devices',
    (draft) => {
      const target = draft.devices.find((d) => d.id === id);
      if (target) target.on = !target.on;
    },
  );
  res.json(getClientState());
});

app.delete('/api/devices/:id', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid device ID.' });
    return;
  }
  const existing = store.db.devices.find((d) => d.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Device not found.' });
    return;
  }
  mutate(`Delete device "${existing.name}"`, 'Devices', (draft) => {
    draft.devices = draft.devices.filter((d) => d.id !== id);
    draft.telemetry = draft.telemetry.filter((r) => r.device !== id);
  });
  res.json(getClientState());
});

app.post('/api/telemetry', (req: Request, res: Response) => {
  const deviceId = Number(req.body?.deviceId);
  const metric = sanitizeString(req.body?.metric, 80);
  const value = Number(req.body?.value);
  const unit = sanitizeString(req.body?.unit, 24);
  if (!Number.isInteger(deviceId) || !store.db.devices.some((d) => d.id === deviceId)) {
    res.status(400).json({ error: 'Choose a valid registered device.' });
    return;
  }
  if (!metric || !Number.isFinite(value)) {
    res.status(400).json({ error: 'Enter a valid metric and numeric value.' });
    return;
  }
  mutate(`Record ${metric} (${value}${unit ? ' ' + unit : ''})`, 'Telemetry', (draft) => {
    draft.telemetry.push({
      id: draft.next++,
      device: deviceId,
      metric,
      value,
      unit,
      at: new Date().toLocaleString('en-US'),
    });
  });
  res.status(201).json(getClientState());
});

app.delete('/api/telemetry/:id', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid reading ID.' });
    return;
  }
  mutate('Delete telemetry reading', 'Telemetry', (draft) => {
    draft.telemetry = draft.telemetry.filter((r) => r.id !== id);
  });
  res.json(getClientState());
});

// Follow-up Notes & Tasks (NEW backend feature)
app.post('/api/notes', (req: Request, res: Response) => {
  const title = sanitizeString(req.body?.title, 200);
  const dueDate = sanitizeString(req.body?.dueDate, 32);
  const rawCustId = req.body?.customerId;
  const customerId =
    rawCustId === null || rawCustId === '' || rawCustId === undefined
      ? null
      : Number(rawCustId);

  if (!title) {
    res.status(400).json({ error: 'Task title is required.' });
    return;
  }
  if (
    customerId !== null &&
    (!Number.isInteger(customerId) || !store.db.customers.some((c) => c.id === customerId))
  ) {
    res.status(400).json({ error: 'Selected customer does not exist.' });
    return;
  }
  mutate(`Add follow-up "${title}"`, 'Tasks', (draft) => {
    draft.notes.unshift({
      id: draft.next++,
      customerId,
      title,
      dueDate,
      done: false,
      createdAt: new Date().toLocaleDateString('en-US'),
    });
  });
  res.status(201).json(getClientState());
});

app.patch('/api/notes/:id', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid task ID.' });
    return;
  }
  const existing = store.db.notes.find((n) => n.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  const hasTitle = typeof req.body?.title === 'string';
  const nextTitle = hasTitle ? sanitizeString(req.body.title, 180) : existing.title;
  if (hasTitle && !nextTitle) {
    res.status(400).json({ error: 'Task title cannot be empty.' });
    return;
  }
  const nextDone =
    typeof req.body?.done === 'boolean' ? req.body.done : existing.done;
  const nextDue =
    typeof req.body?.dueDate === 'string'
      ? sanitizeString(req.body.dueDate, 32)
      : existing.dueDate;
  const nextCustomerId =
    req.body?.customerId === null
      ? null
      : typeof req.body?.customerId === 'number' &&
          store.db.customers.some((c) => c.id === req.body.customerId)
        ? req.body.customerId
        : existing.customerId;
  const label = hasTitle
    ? `Update follow-up "${nextTitle}"`
    : `${nextDone ? 'Complete' : 'Reopen'} follow-up "${existing.title}"`;
  mutate(label, 'Tasks', (draft) => {
    const target = draft.notes.find((n) => n.id === id);
    if (target) {
      target.title = nextTitle;
      target.done = nextDone;
      target.dueDate = nextDue;
      target.customerId = nextCustomerId;
    }
  });
  res.json(getClientState());
});

app.delete('/api/notes/:id', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid task ID.' });
    return;
  }
  const existing = store.db.notes.find((n) => n.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  mutate(`Delete follow-up "${existing.title}"`, 'Tasks', (draft) => {
    draft.notes = draft.notes.filter((n) => n.id !== id);
  });
  res.json(getClientState());
});

// Accountability goals & rep check-ins
app.put('/api/accountability/goals', (req: Request, res: Response) => {
  const periodLabel = sanitizeString(req.body?.periodLabel, 60) || 'Current month';
  const revenueQuota = Number(req.body?.revenueQuota);
  const dealsTarget = Number(req.body?.dealsTarget);
  const tasksTarget = Number(req.body?.tasksTarget);
  const daysLeft = Number(req.body?.daysLeft);

  if (
    !Number.isFinite(revenueQuota) ||
    revenueQuota <= 0 ||
    revenueQuota > 100_000_000 ||
    !Number.isInteger(dealsTarget) ||
    dealsTarget <= 0 ||
    dealsTarget > 10_000 ||
    !Number.isInteger(tasksTarget) ||
    tasksTarget <= 0 ||
    tasksTarget > 10_000 ||
    !Number.isInteger(daysLeft) ||
    daysLeft < 1 ||
    daysLeft > 366
  ) {
    res.status(400).json({
      error: 'Enter positive quota, whole targets, and days left between 1 and 366.',
    });
    return;
  }

  mutate(`Update quota goals (${periodLabel})`, 'Accountability', (draft) => {
    draft.goals = {
      periodLabel,
      revenueQuota,
      dealsTarget,
      tasksTarget,
      daysLeft,
    };
  });
  res.json(getClientState());
});

app.post('/api/accountability/checkins', (req: Request, res: Response) => {
  const rep = sanitizeString(req.body?.rep, 80);
  const rawStatus = req.body?.status;
  const status: CheckInStatus = CHECKIN_STATUSES.includes(rawStatus as CheckInStatus)
    ? (rawStatus as CheckInStatus)
    : 'On track';
  const calls = Number(req.body?.calls);
  const committed = Number(req.body?.committed);
  const note = sanitizeString(req.body?.note, 400);

  if (
    !rep ||
    !Number.isInteger(calls) ||
    calls < 0 ||
    calls > 1000 ||
    !Number.isFinite(committed) ||
    committed < 0 ||
    committed > 100_000_000
  ) {
    res.status(400).json({
      error: 'Enter a rep name, whole outreach count (0+), and non-negative committed value.',
    });
    return;
  }

  mutate(`Check-in by ${rep} (${status})`, 'Accountability', (draft) => {
    draft.checkins.unshift({
      id: draft.next++,
      rep,
      status,
      calls,
      committed,
      note,
      at: new Date().toLocaleString('en-US'),
    });
    if (draft.checkins.length > 100) {
      draft.checkins = draft.checkins.slice(0, 100);
    }
  });
  res.status(201).json(getClientState());
});

app.delete('/api/accountability/checkins/:id', (req: Request, res: Response) => {
  const id = parsePositiveInt(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: 'Invalid check-in ID.' });
    return;
  }
  const existing = store.db.checkins.find((c) => c.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Check-in not found.' });
    return;
  }
  mutate(`Remove check-in by ${existing.rep}`, 'Accountability', (draft) => {
    draft.checkins = draft.checkins.filter((c) => c.id !== id);
  });
  res.json(getClientState());
});

app.get('/api/accountability/export.csv', (_req: Request, res: Response) => {
  const wonRevenue = store.db.deals
    .filter((d) => d.stage === 'Won')
    .reduce((s, d) => s + d.value, 0);
  const wonDeals = store.db.deals.filter((d) => d.stage === 'Won').length;
  const doneTasks = store.db.notes.filter((n) => n.done).length;
  const rows = [
    'section,rep_or_metric,status_or_target,calls_or_actual,committed_usd,note_or_period,timestamp',
    `goal,revenue_quota,${store.db.goals.revenueQuota},${wonRevenue.toFixed(2)},${Math.max(0, store.db.goals.revenueQuota - wonRevenue).toFixed(2)},${csvCell(store.db.goals.periodLabel)},${csvCell(new Date().toISOString())}`,
    `goal,deals_target,${store.db.goals.dealsTarget},${wonDeals},0,${csvCell(store.db.goals.periodLabel)},`,
    `goal,tasks_target,${store.db.goals.tasksTarget},${doneTasks},0,${csvCell(store.db.goals.periodLabel)},`,
    ...store.db.checkins.map(
      (c) =>
        `checkin,${csvCell(c.rep)},${csvCell(c.status)},${c.calls},${c.committed.toFixed(2)},${csvCell(c.note)},${csvCell(c.at)}`,
    ),
  ].join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="sales-accountability.csv"');
  res.send(rows);
});

// Demo generation & Reset
app.post('/api/demo/generate', (_req: Request, res: Response) => {
  mutate('Generate 100 customers & 20 sales', 'System', (draft) => {
    for (let i = 0; i < 100; i++) {
      const id = draft.next++;
      draft.customers.push({
        id,
        name: `Customer ${id}`,
        email: `c${id}@example.com`,
        phone: '',
      });
    }
    for (let i = 0; i < 20; i++) {
      const c = draft.customers[Math.floor(Math.random() * draft.customers.length)];
      draft.deals.push({
        id: draft.next++,
        customer: c.id,
        title: `Demo sale ${i + 1}`,
        value: 1000 + Math.floor(Math.random() * 9000),
        stage: 'Won',
      });
    }
  });
  res.json(getClientState());
});

app.post('/api/demo/reset', (_req: Request, res: Response) => {
  mutate('Reset workspace to starter data', 'System', (draft) => {
    const fresh = createSeedDb();
    Object.assign(draft, fresh);
  });
  res.json(getClientState());
});

// Backup & Restore JSON
app.get('/api/export/json', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="sales-suite-backup-${new Date().toISOString().slice(0, 10)}.json"`,
  );
  res.send(JSON.stringify({ db: store.db, exportedAt: new Date().toISOString() }, null, 2));
});

app.post('/api/import/json', (req: Request, res: Response) => {
  const incoming = req.body?.db;
  if (
    !incoming ||
    typeof incoming !== 'object' ||
    !Array.isArray(incoming.customers) ||
    !Array.isArray(incoming.products) ||
    !Array.isArray(incoming.deals)
  ) {
    res.status(400).json({ error: 'Invalid backup file format.' });
    return;
  }
  mutate('Restore workspace from JSON backup', 'System', (draft) => {
    draft.next = typeof incoming.next === 'number' ? incoming.next : draft.next;
    draft.customers = incoming.customers;
    draft.products = incoming.products;
    draft.deals = incoming.deals;
    draft.quotes = Array.isArray(incoming.quotes) ? incoming.quotes : [];
    draft.leads = Array.isArray(incoming.leads) ? incoming.leads : [];
    draft.prospects = Array.isArray(incoming.prospects) ? incoming.prospects : [];
    draft.ops = Array.isArray(incoming.ops) ? incoming.ops : [];
    draft.devices = Array.isArray(incoming.devices) ? incoming.devices : [];
    draft.telemetry = Array.isArray(incoming.telemetry) ? incoming.telemetry : [];
    draft.notes = Array.isArray(incoming.notes) ? incoming.notes : [];
  });
  res.json(getClientState());
});

/* ---------------- Discrete Mathematics & Design System APIs --------------- */

function matMul(a: number[][], b: number[][]): number[][] {
  const n = a.length;
  const m = b[0].length;
  const p = b.length;
  const out = Array.from({ length: n }, () => Array(m).fill(0));
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < p; k++) {
      for (let j = 0; j < m; j++) {
        out[i][j] += a[i][k] * b[k][j];
      }
    }
  }
  return out;
}

function matPow(m: number[][], exp: number): number[][] {
  const n = m.length;
  let result: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  );
  let base = m.map((r) => [...r]);
  let e = exp;
  while (e > 0) {
    if (e & 1) result = matMul(result, base);
    base = matMul(base, base);
    e >>= 1;
  }
  return result;
}

function invertMatrix3x3(m: number[][]): number[][] | null {
  const [a, b, c] = m[0];
  const [d, e, f] = m[1];
  const [g, h, i] = m[2];
  const det =
    a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < 1e-9) return null;
  const invDet = 1 / det;
  return [
    [(e * i - f * h) * invDet, (c * h - b * i) * invDet, (b * f - c * e) * invDet],
    [(f * g - d * i) * invDet, (a * i - c * g) * invDet, (c * d - a * f) * invDet],
    [(d * h - e * g) * invDet, (b * g - a * h) * invDet, (a * e - b * d) * invDet],
  ];
}

// 1. Finite State Machine & Absorbing Markov Chain Forecast
app.post('/api/math/markov', (req: Request, res: Response) => {
  const defaultMatrix: number[][] = [
    [0.25, 0.45, 0.1, 0.02, 0.18], // Lead
    [0.0, 0.25, 0.5, 0.1, 0.15], // Qualified
    [0.0, 0.0, 0.2, 0.55, 0.25], // Proposal
    [0.0, 0.0, 0.0, 1.0, 0.0], // Won (absorbing)
    [0.0, 0.0, 0.0, 0.0, 1.0], // Lost (absorbing)
  ];

  const stepsRaw = Number(req.body?.steps ?? 5);
  const steps = Math.max(1, Math.min(50, Math.round(Number.isFinite(stepsRaw) ? stepsRaw : 5)));

  const incoming = Array.isArray(req.body?.matrix) ? req.body.matrix : defaultMatrix;
  const matrix: number[][] = defaultMatrix.map((defRow, r) => {
    if (r === 3) return [0, 0, 0, 1, 0];
    if (r === 4) return [0, 0, 0, 0, 1];
    const rawRow = Array.isArray(incoming[r]) && incoming[r].length === 5 ? incoming[r] : defRow;
    const clamped = rawRow.map((v: unknown) => Math.max(0, Number.isFinite(Number(v)) ? Number(v) : 0));
    const sum = clamped.reduce((a: number, b: number) => a + b, 0);
    if (sum <= 0) return defRow;
    return clamped.map((v: number) => Number((v / sum).toFixed(4)));
  });

  const nStepMatrix = matPow(matrix, steps).map((row) =>
    row.map((v) => Number(v.toFixed(4))),
  );

  // Fundamental matrix N = (I - Q)^-1 for transient states [Lead, Qualified, Proposal]
  const iMinusQ = [0, 1, 2].map((r) =>
    [0, 1, 2].map((c) => (r === c ? 1 : 0) - matrix[r][c]),
  );
  const N = invertMatrix3x3(iMinusQ);
  const R = [0, 1, 2].map((r) => [matrix[r][3], matrix[r][4]]);

  const absorption = N
    ? matMul(N, R).map((row) => ({
        winProb: Number(row[0].toFixed(4)),
        lossProb: Number(row[1].toFixed(4)),
      }))
    : [0, 1, 2].map((r) => ({
        winProb: nStepMatrix[r][3],
        lossProb: nStepMatrix[r][4],
      }));

  const expectedSteps = N
    ? N.map((row) => Number(row.reduce((a, b) => a + b, 0).toFixed(2)))
    : [0, 0, 0];

  const transientStages = ['Lead', 'Qualified', 'Proposal'] as const;
  const openValueByStage = transientStages.map((s) =>
    store.db.deals.filter((d) => d.stage === s).reduce((acc, d) => acc + d.value, 0),
  );
  const expectedWonFromOpen = openValueByStage.reduce(
    (sum, val, i) => sum + val * (absorption[i]?.winProb ?? 0),
    0,
  );
  const alreadyWon = store.db.deals
    .filter((d) => d.stage === 'Won')
    .reduce((acc, d) => acc + d.value, 0);

  res.json({
    stages: [...STAGES],
    steps,
    matrix,
    nStepMatrix,
    fundamentalMatrix: N ? N.map((r) => r.map((v) => Number(v.toFixed(3)))) : null,
    transientForecast: transientStages.map((stage, i) => ({
      stage,
      openValue: openValueByStage[i],
      winProb: absorption[i].winProb,
      lossProb: absorption[i].lossProb,
      expectedStepsToClose: expectedSteps[i],
      projectedWon: Number((openValueByStage[i] * absorption[i].winProb).toFixed(2)),
    })),
    totals: {
      alreadyWon,
      expectedWonFromOpen: Number(expectedWonFromOpen.toFixed(2)),
      projectedTotalWon: Number((alreadyWon + expectedWonFromOpen).toFixed(2)),
    },
  });
});

// 2. Combinatorics & 0/1 Knapsack Bundle Optimizer (DP)
function nCr(n: number, k: number): string {
  if (k < 0 || k > n) return '0';
  const r = Math.min(k, n - k);
  let num = 1n;
  let den = 1n;
  for (let i = 1; i <= r; i++) {
    num *= BigInt(n - r + i);
    den *= BigInt(i);
  }
  return (num / den).toString();
}

function nPr(n: number, k: number): string {
  if (k < 0 || k > n) return '0';
  let acc = 1n;
  for (let i = 0; i < k; i++) {
    acc *= BigInt(n - i);
  }
  return acc.toString();
}

app.post('/api/math/knapsack', (req: Request, res: Response) => {
  const budgetRaw = Number(req.body?.budget ?? 2500);
  const budget = Math.max(100, Math.min(50000, Number.isFinite(budgetRaw) ? budgetRaw : 2500));
  const maxPerItem = Math.max(
    1,
    Math.min(5, Math.round(Number(req.body?.maxPerItem ?? 3) || 3)),
  );
  const kParam = Math.max(
    0,
    Math.min(store.db.products.length, Math.round(Number(req.body?.bundleSize ?? 2) || 2)),
  );

  // Build bounded item list from live catalog stock
  interface KnapItem {
    productId: number;
    name: string;
    sku: string;
    cost: number;
    value: number;
  }
  const items: KnapItem[] = [];
  for (const prod of store.db.products) {
    const copies = Math.min(maxPerItem, prod.stock);
    for (let c = 0; c < copies; c++) {
      // Score blends revenue weight slightly with diversification bonus
      const diversityBonus = c === 0 ? 1.08 : 1.0;
      items.push({
        productId: prod.id,
        name: prod.name,
        sku: prod.sku,
        cost: prod.price,
        value: Number((prod.price * diversityBonus).toFixed(2)),
      });
    }
  }

  // Scale costs into <= 400 integer DP buckets for guaranteed fast runtime
  const bucketStep = Math.max(10, Math.ceil(budget / 400));
  const cap = Math.floor(budget / bucketStep);
  const dp = new Float64Array(cap + 1);
  const pick: number[][] = Array.from({ length: items.length }, () => []);

  for (let i = 0; i < items.length; i++) {
    const w = Math.max(1, Math.ceil(items[i].cost / bucketStep));
    const v = items[i].value;
    const row = Array<number>(cap + 1).fill(0);
    for (let c = cap; c >= w; c--) {
      const candidate = dp[c - w] + v;
      if (candidate > dp[c]) {
        dp[c] = candidate;
        row[c] = 1;
      }
    }
    pick[i] = row;
  }

  // Backtrack exact selected items
  const selectedCounts = new Map<number, { name: string; sku: string; price: number; qty: number }>();
  let rem = cap;
  let totalCost = 0;
  for (let i = items.length - 1; i >= 0; i--) {
    const w = Math.max(1, Math.ceil(items[i].cost / bucketStep));
    if (rem >= w && pick[i][rem] === 1 && totalCost + items[i].cost <= budget) {
      const item = items[i];
      totalCost += item.cost;
      rem -= w;
      const cur = selectedCounts.get(item.productId);
      if (cur) {
        cur.qty += 1;
      } else {
        selectedCounts.set(item.productId, {
          name: item.name,
          sku: item.sku,
          price: item.cost,
          qty: 1,
        });
      }
    }
  }

  const n = store.db.products.length;
  const totalSubsets = n <= 30 ? String(Math.pow(2, n)) : '2^' + n;

  // Compact DP frontier curve (sampled 20 points for chart visualization)
  const stride = Math.max(1, Math.floor(cap / 20));
  const frontier: Array<{ budget: number; optimalValue: number }> = [];
  for (let c = 0; c <= cap; c += stride) {
    frontier.push({
      budget: c * bucketStep,
      optimalValue: Number(dp[c].toFixed(2)),
    });
  }
  if (frontier[frontier.length - 1]?.budget !== cap * bucketStep) {
    frontier.push({ budget, optimalValue: Number(dp[cap].toFixed(2)) });
  }

  res.json({
    budget,
    bucketStep,
    dpStatesEvaluated: items.length * (cap + 1),
    totalCost: Number(totalCost.toFixed(2)),
    remainingBudget: Number(Math.max(0, budget - totalCost).toFixed(2)),
    utilizationPct: Number(((totalCost / budget) * 100).toFixed(1)),
    selectedBundle: Array.from(selectedCounts.entries()).map(([productId, info]) => ({
      productId,
      ...info,
      lineTotal: Number((info.price * info.qty).toFixed(2)),
    })),
    frontier,
    combinatorics: {
      distinctSkus: n,
      bundleSizeK: kParam,
      combinationsNCr: nCr(n, kParam),
      permutationsNPr: nPr(n, kParam),
      totalSubsets,
    },
  });
});

// 3. Graph Theory Network & Dijkstra Shortest Path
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

function buildWorkspaceGraph(): {
  nodes: GraphNode[];
  edges: GraphEdge[];
  components: number;
  density: number;
  avgDegree: number;
  hubNodeId: string | null;
} {
  const rawNodes: Array<{ id: string; label: string; kind: 'customer' | 'deal' | 'product' }> = [];
  const edges: GraphEdge[] = [];

  // Limit graph to <= 24 nodes for crisp visualization
  const customers = store.db.customers.slice(0, 8);
  const deals = store.db.deals.slice(0, 10);
  const products = store.db.products.slice(0, 6);

  customers.forEach((c) => rawNodes.push({ id: `c-${c.id}`, label: c.name, kind: 'customer' }));
  deals.forEach((d) => rawNodes.push({ id: `d-${d.id}`, label: d.title, kind: 'deal' }));
  products.forEach((p) => rawNodes.push({ id: `p-${p.id}`, label: p.name, kind: 'product' }));

  const nodeSet = new Set(rawNodes.map((n) => n.id));
  const addEdge = (a: string, b: string, weight: number, label: string) => {
    if (a === b || !nodeSet.has(a) || !nodeSet.has(b)) return;
    if (!edges.some((e) => (e.source === a && e.target === b) || (e.source === b && e.target === a))) {
      edges.push({ source: a, target: b, weight, label });
    }
  };

  deals.forEach((d) => {
    addEdge(`c-${d.customer}`, `d-${d.id}`, Math.max(1, Math.round(10 - Math.min(8, d.value / 5000))), d.stage);
  });

  store.db.quotes.slice(0, 12).forEach((q) => {
    q.lines.forEach((l) => {
      addEdge(`c-${q.customer}`, `p-${l.id}`, Math.max(1, l.qty), `qty ${l.qty}`);
    });
  });

  // Connect deals in the same stage lightly to expose stage clusters
  for (let i = 0; i < deals.length; i++) {
    for (let j = i + 1; j < deals.length; j++) {
      if (deals[i].stage === deals[j].stage) {
        addEdge(`d-${deals[i].id}`, `d-${deals[j].id}`, 4, deals[i].stage);
      }
    }
  }

  // Link products to the highest-value deals when no quotes exist yet
  if (store.db.quotes.length === 0 && products.length > 0 && deals.length > 0) {
    deals.slice(0, Math.min(4, deals.length)).forEach((d, idx) => {
      addEdge(`d-${d.id}`, `p-${products[idx % products.length].id}`, 3, 'catalog');
    });
  }

  // Degree calculation & adjacency list
  const adj = new Map<string, Array<{ to: string; weight: number }>>();
  rawNodes.forEach((n) => adj.set(n.id, []));
  edges.forEach((e) => {
    adj.get(e.source)?.push({ to: e.target, weight: e.weight });
    adj.get(e.target)?.push({ to: e.source, weight: e.weight });
  });

  // Circular layout grouped by kind for clean readability
  const cx = 340;
  const cy = 190;
  const rx = 255;
  const ry = 138;
  const nodes: GraphNode[] = rawNodes.map((n, i) => {
    const angle = (2 * Math.PI * i) / Math.max(1, rawNodes.length) - Math.PI / 2;
    const degree = adj.get(n.id)?.length ?? 0;
    return {
      ...n,
      x: Math.round(cx + rx * Math.cos(angle)),
      y: Math.round(cy + ry * Math.sin(angle)),
      degree,
    };
  });

  // Connected components via BFS
  const visited = new Set<string>();
  let components = 0;
  for (const n of nodes) {
    if (visited.has(n.id)) continue;
    components++;
    const queue = [n.id];
    visited.add(n.id);
    while (queue.length) {
      const cur = queue.shift()!;
      for (const nxt of adj.get(cur) ?? []) {
        if (!visited.has(nxt.to)) {
          visited.add(nxt.to);
          queue.push(nxt.to);
        }
      }
    }
  }

  const v = nodes.length;
  const e = edges.length;
  const density = v > 1 ? Number(((2 * e) / (v * (v - 1))).toFixed(3)) : 0;
  const avgDegree = v > 0 ? Number(((2 * e) / v).toFixed(2)) : 0;
  const hubNode = nodes.reduce<GraphNode | null>(
    (best, cur) => (!best || cur.degree > best.degree ? cur : best),
    null,
  );

  return { nodes, edges, components, density, avgDegree, hubNodeId: hubNode?.id ?? null };
}

app.get('/api/math/graph', (_req: Request, res: Response) => {
  res.json(buildWorkspaceGraph());
});

app.post('/api/math/graph/path', (req: Request, res: Response) => {
  const sourceId = sanitizeString(req.body?.sourceId, 40);
  const targetId = sanitizeString(req.body?.targetId, 40);
  const graph = buildWorkspaceGraph();
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  if (!nodeIds.has(sourceId) || !nodeIds.has(targetId)) {
    res.status(400).json({ error: 'Select valid source and target nodes.' });
    return;
  }

  // Dijkstra's shortest path
  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const unvisited = new Set<string>(nodeIds);
  graph.nodes.forEach((n) => {
    dist.set(n.id, n.id === sourceId ? 0 : Infinity);
    prev.set(n.id, null);
  });

  const adj = new Map<string, Array<{ to: string; weight: number }>>();
  graph.nodes.forEach((n) => adj.set(n.id, []));
  graph.edges.forEach((e) => {
    adj.get(e.source)?.push({ to: e.target, weight: e.weight });
    adj.get(e.target)?.push({ to: e.source, weight: e.weight });
  });

  while (unvisited.size > 0) {
    let cur: string | null = null;
    let bestD = Infinity;
    unvisited.forEach((id) => {
      const d = dist.get(id) ?? Infinity;
      if (d < bestD) {
        bestD = d;
        cur = id;
      }
    });
    if (cur === null || bestD === Infinity || cur === targetId) break;
    unvisited.delete(cur);

    for (const edge of adj.get(cur) ?? []) {
      if (!unvisited.has(edge.to)) continue;
      const alt = bestD + edge.weight;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, cur);
      }
    }
  }

  const totalWeight = dist.get(targetId) ?? Infinity;
  if (!Number.isFinite(totalWeight)) {
    res.json({ reachable: false, path: [], hops: 0, totalWeight: null });
    return;
  }

  const pathNodes: string[] = [];
  let cursor: string | null = targetId;
  while (cursor !== null) {
    pathNodes.unshift(cursor);
    cursor = prev.get(cursor) ?? null;
  }
  res.json({
    reachable: true,
    path: pathNodes,
    hops: Math.max(0, pathNodes.length - 1),
    totalWeight,
  });
});

// 4. Set Theory Customer Segment Venn Algebra
const SEGMENT_LABELS: Record<string, string> = {
  won_deals: 'Has Won Deal',
  open_deals: 'Has Open Deal',
  has_quote: 'Has Saved Quote',
  has_task: 'Has Open Follow-up',
  all_customers: 'All Customers',
};

function getCustomerSet(seg: string): Set<number> {
  if (seg === 'won_deals') {
    return new Set(store.db.deals.filter((d) => d.stage === 'Won').map((d) => d.customer));
  }
  if (seg === 'open_deals') {
    return new Set(
      store.db.deals
        .filter((d) => d.stage !== 'Won' && d.stage !== 'Lost')
        .map((d) => d.customer),
    );
  }
  if (seg === 'has_quote') {
    return new Set(store.db.quotes.map((q) => q.customer));
  }
  if (seg === 'has_task') {
    return new Set(
      store.db.notes
        .filter((n) => !n.done && n.customerId !== null)
        .map((n) => n.customerId as number),
    );
  }
  return new Set(store.db.customers.map((c) => c.id));
}

app.get('/api/math/sets', (req: Request, res: Response) => {
  const segA = sanitizeString(req.query.a, 40) || 'won_deals';
  const segB = sanitizeString(req.query.b, 40) || 'open_deals';
  if (!SEGMENT_LABELS[segA] || !SEGMENT_LABELS[segB]) {
    res.status(400).json({ error: 'Invalid segment selector.' });
    return;
  }

  const A = getCustomerSet(segA);
  const B = getCustomerSet(segB);
  const lookup = (id: number) =>
    store.db.customers.find((c) => c.id === id)?.name ?? `Customer ${id}`;

  const union = Array.from(new Set([...A, ...B]));
  const intersection = Array.from(A).filter((id) => B.has(id));
  const onlyA = Array.from(A).filter((id) => !B.has(id));
  const onlyB = Array.from(B).filter((id) => !A.has(id));
  const symDiff = [...onlyA, ...onlyB];
  const jaccard = union.length ? Number((intersection.length / union.length).toFixed(3)) : 0;

  res.json({
    segments: Object.entries(SEGMENT_LABELS).map(([id, label]) => ({ id, label })),
    setA: { id: segA, label: SEGMENT_LABELS[segA], size: A.size },
    setB: { id: segB, label: SEGMENT_LABELS[segB], size: B.size },
    union: { size: union.length, items: union.slice(0, 12).map((id) => ({ id, name: lookup(id) })) },
    intersection: {
      size: intersection.length,
      items: intersection.slice(0, 12).map((id) => ({ id, name: lookup(id) })),
    },
    onlyA: { size: onlyA.length, items: onlyA.slice(0, 12).map((id) => ({ id, name: lookup(id) })) },
    onlyB: { size: onlyB.length, items: onlyB.slice(0, 12).map((id) => ({ id, name: lookup(id) })) },
    symmetricDifference: { size: symDiff.length },
    jaccardIndex: jaccard,
  });
});

// 5. Modular Arithmetic SKU & Invoice Check-Digit API (Luhn Mod-10 + Mod-97)
function luhnCheckDigit(digits: string): { checkDigit: number; sum: number; trace: Array<{ digit: number; weight: number; product: number }> } {
  const clean = digits.replace(/\D/g, '');
  let sum = 0;
  const trace: Array<{ digit: number; weight: number; product: number }> = [];
  for (let i = 0; i < clean.length; i++) {
    const posFromRight = clean.length - 1 - i;
    const digit = Number(clean[i]);
    const weight = posFromRight % 2 === 0 ? 2 : 1;
    let prod = digit * weight;
    if (prod > 9) prod -= 9;
    sum += prod;
    trace.push({ digit, weight, product: prod });
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return { checkDigit, sum, trace };
}

function mod97Checksum(digits: string): string {
  const clean = digits.replace(/\D/g, '');
  let rem = 0;
  for (const ch of clean + '00') {
    rem = (rem * 10 + Number(ch)) % 97;
  }
  return String(98 - rem).padStart(2, '0');
}

app.post('/api/math/sku/generate', (req: Request, res: Response) => {
  const prefix = (sanitizeString(req.body?.prefix, 8) || 'SS').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const rawDigits = sanitizeString(req.body?.digits, 16).replace(/\D/g, '');
  const digits = rawDigits || String(Math.floor(100000 + Math.random() * 899999));

  const { checkDigit, sum, trace } = luhnCheckDigit(digits);
  const mod97 = mod97Checksum(digits);
  res.json({
    prefix: prefix || 'SS',
    baseDigits: digits,
    luhnCheckDigit: checkDigit,
    luhnSum: sum,
    luhnSku: `${prefix || 'SS'}-${digits}-${checkDigit}`,
    mod97Code: `${prefix || 'SS'}-${digits}-${mod97}`,
    trace,
  });
});

app.post('/api/math/sku/validate', (req: Request, res: Response) => {
  const code = sanitizeString(req.body?.code, 40);
  const digits = code.replace(/\D/g, '');
  if (digits.length < 2) {
    res.status(400).json({ error: 'Provide at least 2 digits to validate.' });
    return;
  }
  const body = digits.slice(0, -1);
  const last = Number(digits[digits.length - 1]);
  const { checkDigit, sum } = luhnCheckDigit(body);
  res.json({
    code,
    digits,
    expectedCheckDigit: checkDigit,
    actualCheckDigit: last,
    validLuhn: checkDigit === last,
    mod10Remainder: (sum + last) % 10,
  });
});

// 6. Harmonic Design System Ratio & Golden-Angle Color Scale API
app.get('/api/math/design-scale', (req: Request, res: Response) => {
  const baseRaw = Number(req.query.base ?? 16);
  const ratioRaw = Number(req.query.ratio ?? 1.25);
  const stepsRaw = Number(req.query.steps ?? 7);

  const base = Math.max(12, Math.min(24, Number.isFinite(baseRaw) ? baseRaw : 16));
  const ratio = Math.max(1.06, Math.min(1.667, Number.isFinite(ratioRaw) ? ratioRaw : 1.25));
  const steps = Math.max(4, Math.min(10, Math.round(Number.isFinite(stepsRaw) ? stepsRaw : 7)));

  const goldenAngle = 137.508;
  const baseHueRaw = Number(req.query.hue ?? 164);
  const baseHue = ((Number.isFinite(baseHueRaw) ? baseHueRaw : 164) % 360 + 360) % 360;

  const scale = Array.from({ length: steps }, (_, i) => {
    const exp = i - 1;
    const px = base * Math.pow(ratio, exp);
    return {
      step: exp,
      token: `--text-scale-${i}`,
      px: Number(px.toFixed(2)),
      rem: Number((px / 16).toFixed(3)),
      lineHeight: Number((px > 28 ? 1.15 : px > 20 ? 1.3 : 1.5).toFixed(2)),
    };
  });

  const palette = Array.from({ length: 6 }, (_, i) => {
    const hue = Math.round((baseHue + i * goldenAngle) % 360);
    return {
      index: i,
      hue,
      css: `hsl(${hue} 58% ${i === 0 ? 32 : 44}%)`,
      softCss: `hsl(${hue} 45% 92%)`,
    };
  });

  res.json({
    base,
    ratio,
    goldenAngle,
    scale,
    palette,
    cssSnippet: scale
      .map((s) => `  ${s.token}: ${s.rem}rem; /* ${s.px}px */`)
      .join('\n'),
  });
});

// JSON error guard for API routes
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server error]', err.message);
  res.status(500).json({ error: 'Internal server error.' });
});

/* ------------------------- Vite Dev / Static Prod ------------------------- */

async function start() {
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sales Suite server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
