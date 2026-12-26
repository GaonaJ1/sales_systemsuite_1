export const STAGES = ['Lead', 'Qualified', 'Proposal', 'Won', 'Lost'] as const;

export type Stage = (typeof STAGES)[number];

export const STAGE_PROBABILITY: Record<Stage, number> = {
  Lead: 0.1,
  Qualified: 0.3,
  Proposal: 0.6,
  Won: 1,
  Lost: 0,
};

export const LOW_STOCK_THRESHOLD = 15;

export interface Customer {
  id: number;
  name: string;
  email: string;
  phone: string;
}

export interface Product {
  id: number;
  name: string;
  sku: string;
  price: number;
  stock: number;
}

export interface Deal {
  id: number;
  customer: number;
  title: string;
  value: number;
  stage: Stage;
}

export interface QuoteLine {
  id: number;
  name: string;
  price: number;
  qty: number;
}

export interface Quote {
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

export interface Prospect {
  name: string;
  value: number;
}

export interface Device {
  id: number;
  name: string;
  type: string;
  loc: string;
  on: boolean;
}

export interface TelemetryReading {
  id: number;
  device: number;
  metric: string;
  value: number;
  unit: string;
  at: string;
}

export interface FollowUpNote {
  id: number;
  customerId: number | null;
  title: string;
  dueDate: string;
  done: boolean;
  createdAt: string;
}

export interface ActivityEntry {
  id: number;
  label: string;
  category: string;
  at: string;
}

export const CHECKIN_STATUSES = ['Ahead', 'On track', 'At risk', 'Blocked'] as const;

export type CheckInStatus = (typeof CHECKIN_STATUSES)[number];

export interface AccountabilityGoals {
  periodLabel: string;
  revenueQuota: number;
  dealsTarget: number;
  tasksTarget: number;
  daysLeft: number;
}

export interface CheckInEntry {
  id: number;
  rep: string;
  status: CheckInStatus;
  calls: number;
  committed: number;
  note: string;
  at: string;
}

export interface SalesDB {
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

export interface HistoryEntry {
  label: string;
  at: string;
}

export type FloorMetricKey =
  | 'Visitors'
  | 'Staff on floor'
  | 'Orders per hour'
  | 'Stock picks';

export type FloorMesh = Record<FloorMetricKey, number[]>;

export interface TerminalReading {
  cpu: number;
  temp: number;
  updatedAt: string;
}

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastMessage {
  id: number;
  text: string;
  tone: ToastTone;
}

export type PageId =
  | 'Dashboard'
  | 'Customers'
  | 'Products'
  | 'Pipeline'
  | 'Quotes'
  | 'Leads'
  | 'Activity'
  | 'Demand'
  | 'Floor'
  | 'Terminal'
  | 'Devices'
  | 'MathLab'
  | 'Playbook';
