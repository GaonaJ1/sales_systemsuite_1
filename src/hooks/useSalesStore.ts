import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createInitialFloorMesh,
  createSeedDb,
  formatMoney,
  generateDemoSeries,
} from '../lib/format';
import {
  AccountabilityGoals,
  ActivityEntry,
  CheckInStatus,
  FloorMesh,
  HistoryEntry,
  QuoteLine,
  SalesDB,
  Stage,
  TerminalReading,
  ToastMessage,
  ToastTone,
} from '../types';

export interface ZoneHeatmapRow {
  zone: string;
  cells: number[];
}

interface ServerStateResponse {
  db: SalesDB;
  history: HistoryEntry[];
  activity: ActivityEntry[];
  updatedAt?: string;
}

interface LiveTelemetryPayload {
  pulse: { revenue: number[]; orders: number[] };
  floorMesh: FloorMesh;
  floorZones: ZoneHeatmapRow[];
  terminal: TerminalReading;
  terminalHistory: { cpu: number[]; temp: number[] };
}

function nowTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function createInitialPulse(): { revenue: number[]; orders: number[] } {
  const revenue: number[] = [1420];
  const orders: number[] = [18];
  for (let i = 1; i < 32; i++) {
    revenue.push(Math.max(420, Math.round(revenue[i - 1] + (Math.random() - 0.46) * 260)));
    orders.push(Math.max(4, Math.round(orders[i - 1] + (Math.random() - 0.47) * 5)));
  }
  return { revenue, orders };
}

function createInitialZones(): ZoneHeatmapRow[] {
  const names = ['Entrance', 'Main Aisle', 'Checkout', 'Stockroom'];
  return names.map((zone, zi) => ({
    zone,
    cells: Array.from({ length: 12 }, (_, ci) => {
      const base = 30 + ((zi * 13 + ci * 7) % 40);
      return Math.max(8, Math.min(96, Math.round(base + (Math.random() - 0.5) * 28)));
    }),
  }));
}

function createInitialTerminalHistory(): { cpu: number[]; temp: number[] } {
  const cpu: number[] = [35];
  const temp: number[] = [48];
  for (let i = 1; i < 28; i++) {
    cpu.push(Math.max(8, Math.min(94, Math.round(cpu[i - 1] + (Math.random() - 0.5) * 14))));
    temp.push(Math.max(40, Math.min(74, Math.round(temp[i - 1] + (Math.random() - 0.5) * 5))));
  }
  return { cpu, temp };
}

async function apiRequest<T>(
  url: string,
  options?: RequestInit,
): Promise<{ data?: T; error?: string }> {
  try {
    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers ?? {}),
      },
      ...options,
    });
    const payload = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      return { error: payload.error || `Request failed (${res.status}).` };
    }
    return { data: payload };
  } catch {
    return { error: 'Unable to reach backend server.' };
  }
}

export function useSalesStore() {
  const [db, setDb] = useState<SalesDB>(createSeedDb);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [demandSeries, setDemandSeries] = useState<number[]>(() =>
    generateDemoSeries(112),
  );
  const [demandSource, setDemandSource] = useState<string>('Demo dataset (112 days)');

  const [floorMesh, setFloorMesh] = useState<FloorMesh>(createInitialFloorMesh);
  const [floorZones, setFloorZones] = useState<ZoneHeatmapRow[]>(createInitialZones);
  const [isFloorLive, setIsFloorLive] = useState(true);
  const [floorIntervalMs, setFloorIntervalMs] = useState<number>(1000);

  const [pulse, setPulse] = useState(createInitialPulse);
  const [isPulseLive, setIsPulseLive] = useState(true);

  const [terminalHistory, setTerminalHistory] = useState(createInitialTerminalHistory);
  const [isTerminalLive, setIsTerminalLive] = useState(true);
  const [terminal, setTerminal] = useState<TerminalReading>(() => ({
    cpu: 35,
    temp: 48,
    updatedAt: nowTime(),
  }));

  const toastIdRef = useRef(1);
  const liveFlagsRef = useRef({
    pulse: isPulseLive,
    floor: isFloorLive,
    terminal: isTerminalLive,
  });
  liveFlagsRef.current = {
    pulse: isPulseLive,
    floor: isFloorLive,
    terminal: isTerminalLive,
  };

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((text: string, tone: ToastTone = 'info') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const applyServerState = useCallback((state: ServerStateResponse) => {
    setDb(state.db);
    setHistory(state.history);
    setActivity(state.activity);
  }, []);

  // Load persisted backend workspace state
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await apiRequest<ServerStateResponse>('/api/state');
      if (!active) return;
      if (data) {
        applyServerState(data);
      } else if (error) {
        notify(error, 'danger');
      }
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [applyServerState, notify]);

  // Subscribe to backend Server-Sent Events stream for real-time telemetry & sync
  useEffect(() => {
    const source = new EventSource('/api/stream');

    source.addEventListener('telemetry', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data) as LiveTelemetryPayload;
        if (liveFlagsRef.current.pulse && payload.pulse) {
          setPulse(payload.pulse);
        }
        if (liveFlagsRef.current.floor && payload.floorMesh) {
          setFloorMesh(payload.floorMesh);
        }
        if (liveFlagsRef.current.floor && payload.floorZones) {
          setFloorZones(payload.floorZones);
        }
        if (liveFlagsRef.current.terminal && payload.terminal && payload.terminalHistory) {
          setTerminal(payload.terminal);
          setTerminalHistory(payload.terminalHistory);
        }
      } catch {
        // Ignore malformed frame
      }
    });

    source.addEventListener('state', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data) as ServerStateResponse;
        applyServerState(payload);
      } catch {
        // Ignore malformed frame
      }
    });

    return () => {
      source.close();
    };
  }, [applyServerState]);

  const customerName = useCallback(
    (id: number) => db.customers.find((c) => c.id === id)?.name ?? '—',
    [db.customers],
  );

  const undo = useCallback(async () => {
    const { data, error } = await apiRequest<ServerStateResponse & { undone?: string }>(
      '/api/undo',
      { method: 'POST' },
    );
    if (error || !data) {
      notify(error ?? 'Nothing to undo.', 'warning');
      return;
    }
    applyServerState(data);
    notify(data.undone ? `Undid: ${data.undone}` : 'Undid last change.', 'info');
  }, [applyServerState, notify]);

  const addCustomer = useCallback(
    async (name: string, email: string, phone: string) => {
      if (!name.trim()) {
        notify('Enter a customer name.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse>('/api/customers', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to add customer.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Added customer ${name.trim()}.`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const updateCustomer = useCallback(
    async (id: number, name: string, email: string, phone: string) => {
      if (!name.trim()) {
        notify('Enter a customer name.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse>(
        `/api/customers/${id}`,
        {
          method: 'PUT',
          body: JSON.stringify({ name, email, phone }),
        },
      );
      if (error || !data) {
        notify(error ?? 'Failed to update customer.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Updated customer ${name.trim()}.`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const deleteCustomer = useCallback(
    async (id: number) => {
      const target = db.customers.find((c) => c.id === id);
      const { data, error } = await apiRequest<ServerStateResponse>(
        `/api/customers/${id}`,
        { method: 'DELETE' },
      );
      if (error || !data) {
        notify(error ?? 'Failed to delete customer.', 'danger');
        return;
      }
      applyServerState(data);
      notify(`Removed ${target?.name ?? 'customer'}.`, 'info');
    },
    [db.customers, applyServerState, notify],
  );

  const importCustomers = useCallback(
    async (rows: Array<{ name: string; email: string; phone: string }>) => {
      const { data, error } = await apiRequest<
        ServerStateResponse & { imported?: number }
      >('/api/customers/import', {
        method: 'POST',
        body: JSON.stringify({ rows }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to import customers.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Imported ${data.imported ?? rows.length} customers.`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const bulkDeleteCustomers = useCallback(
    async (ids: number[]) => {
      const { data, error } = await apiRequest<
        ServerStateResponse & { deleted?: number }
      >('/api/customers/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to delete selected customers.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Removed ${data.deleted ?? ids.length} customers.`, 'info');
      return true;
    },
    [applyServerState, notify],
  );

  const saveProduct = useCallback(
    async (name: string, sku: string, price: number, stock: number) => {
      if (
        !name.trim() ||
        !Number.isFinite(price) ||
        price < 0 ||
        !Number.isInteger(stock) ||
        stock < 0
      ) {
        notify('Enter a name, non-negative price, and whole stock count.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse & { updated?: boolean }>(
        '/api/products',
        {
          method: 'POST',
          body: JSON.stringify({ name, sku, price, stock }),
        },
      );
      if (error || !data) {
        notify(error ?? 'Failed to save product.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(data.updated ? `Updated ${name.trim()}.` : `Added ${name.trim()}.`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const deleteProduct = useCallback(
    async (id: number) => {
      const target = db.products.find((p) => p.id === id);
      const { data, error } = await apiRequest<ServerStateResponse>(
        `/api/products/${id}`,
        { method: 'DELETE' },
      );
      if (error || !data) {
        notify(error ?? 'Failed to delete product.', 'danger');
        return;
      }
      applyServerState(data);
      notify(`Removed ${target?.name ?? 'product'}.`, 'info');
    },
    [db.products, applyServerState, notify],
  );

  const adjustProductStock = useCallback(
    async (id: number, stock: number) => {
      if (!Number.isInteger(stock) || stock < 0) {
        notify('Stock must be a whole number (0 or greater).', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse>(
        `/api/products/${id}/stock`,
        {
          method: 'PATCH',
          body: JSON.stringify({ stock }),
        },
      );
      if (error || !data) {
        notify(error ?? 'Failed to adjust stock.', 'danger');
        return false;
      }
      applyServerState(data);
      return true;
    },
    [applyServerState, notify],
  );

  const importProducts = useCallback(
    async (
      rows: Array<{ name: string; sku: string; price: number; stock: number }>,
    ) => {
      const { data, error } = await apiRequest<
        ServerStateResponse & { imported?: number }
      >('/api/products/import', {
        method: 'POST',
        body: JSON.stringify({ rows }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to import products.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Imported ${data.imported ?? rows.length} products.`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const addDeal = useCallback(
    async (customerId: number, title: string, value: number, stage: Stage = 'Lead') => {
      if (!title.trim() || !customerId || !Number.isFinite(value) || value < 0) {
        notify('Choose a customer and enter a deal name and value.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse>('/api/deals', {
        method: 'POST',
        body: JSON.stringify({ customerId, title, value, stage }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to create deal.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Created deal "${title.trim()}".`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const updateDeal = useCallback(
    async (
      id: number,
      customerId: number,
      title: string,
      value: number,
      stage: Stage,
    ) => {
      if (!title.trim() || !customerId || !Number.isFinite(value) || value < 0) {
        notify('Provide a valid customer, deal title, and value.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse>(
        `/api/deals/${id}`,
        {
          method: 'PUT',
          body: JSON.stringify({ customerId, title, value, stage }),
        },
      );
      if (error || !data) {
        notify(error ?? 'Failed to update deal.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Updated deal "${title.trim()}".`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const moveDeal = useCallback(
    async (id: number, stage: Stage) => {
      const target = db.deals.find((d) => d.id === id);
      if (!target || target.stage === stage) return;
      const { data, error } = await apiRequest<ServerStateResponse>(`/api/deals/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ stage }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to move deal.', 'danger');
        return;
      }
      applyServerState(data);
      notify(`Moved "${target.title}" to ${stage}.`, 'info');
    },
    [db.deals, applyServerState, notify],
  );

  const deleteDeal = useCallback(
    async (id: number) => {
      const target = db.deals.find((d) => d.id === id);
      const { data, error } = await apiRequest<ServerStateResponse>(`/api/deals/${id}`, {
        method: 'DELETE',
      });
      if (error || !data) {
        notify(error ?? 'Failed to delete deal.', 'danger');
        return;
      }
      applyServerState(data);
      notify(`Removed deal "${target?.title ?? ''}".`, 'info');
    },
    [db.deals, applyServerState, notify],
  );

  const saveQuote = useCallback(
    async (
      customerId: number,
      lines: QuoteLine[],
      discountPct: number,
      taxPct: number,
    ) => {
      if (!customerId || !lines.length) {
        notify('Choose a customer and add at least one line item.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse & { total?: number }>(
        '/api/quotes',
        {
          method: 'POST',
          body: JSON.stringify({ customerId, lines, discountPct, taxPct }),
        },
      );
      if (error || !data) {
        notify(error ?? 'Failed to save quote.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Saved quote for ${formatMoney(data.total ?? 0)}.`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const deleteQuote = useCallback(
    async (id: number) => {
      const { data, error } = await apiRequest<ServerStateResponse>(`/api/quotes/${id}`, {
        method: 'DELETE',
      });
      if (error || !data) {
        notify(error ?? 'Failed to delete quote.', 'danger');
        return;
      }
      applyServerState(data);
      notify(`Deleted quote #${id}.`, 'info');
    },
    [applyServerState, notify],
  );

  const addLead = useCallback(
    async (name: string) => {
      if (!name.trim()) {
        notify('Enter a lead name.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse>('/api/leads', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to add lead.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Added "${name.trim()}" to the lead queue.`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const addLeadsBulk = useCallback(
    async (names: string[]) => {
      const clean = names.map((n) => n.trim()).filter(Boolean);
      if (!clean.length) {
        notify('Enter at least one lead name.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<
        ServerStateResponse & { added?: number }
      >('/api/leads/bulk', {
        method: 'POST',
        body: JSON.stringify({ names: clean }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to add leads.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Queued ${data.added ?? clean.length} leads.`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const processNextLead = useCallback(async () => {
    const { data, error } = await apiRequest<ServerStateResponse & { processed?: string }>(
      '/api/leads/next',
      { method: 'POST' },
    );
    if (error || !data) {
      notify(error ?? 'No leads in the queue.', 'warning');
      return;
    }
    applyServerState(data);
    notify(`Processed lead: ${data.processed ?? ''}`, 'success');
  }, [applyServerState, notify]);

  const addProspect = useCallback(
    async (name: string, value: number) => {
      if (!name.trim() || !Number.isFinite(value) || value <= 0) {
        notify('Enter a prospect name and a positive deal value.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse>('/api/prospects', {
        method: 'POST',
        body: JSON.stringify({ name, value }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to add prospect.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Added prospect ${name.trim()} (${formatMoney(value)}).`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const processNextProspect = useCallback(async () => {
    const { data, error } = await apiRequest<
      ServerStateResponse & { processed?: { name: string; value: number } }
    >('/api/prospects/next', { method: 'POST' });
    if (error || !data) {
      notify(error ?? 'No prospects available.', 'warning');
      return;
    }
    applyServerState(data);
    if (data.processed) {
      notify(
        `Highest priority: ${data.processed.name} (${formatMoney(data.processed.value)})`,
        'success',
      );
    }
  }, [applyServerState, notify]);

  const generateDemoData = useCallback(async () => {
    const { data, error } = await apiRequest<ServerStateResponse>('/api/demo/generate', {
      method: 'POST',
    });
    if (error || !data) {
      notify(error ?? 'Failed to generate demo data.', 'danger');
      return;
    }
    applyServerState(data);
    notify('Generated 100 customers and 20 won sales.', 'success');
  }, [applyServerState, notify]);

  const resetDemoData = useCallback(async () => {
    const { data, error } = await apiRequest<ServerStateResponse>('/api/demo/reset', {
      method: 'POST',
    });
    if (error || !data) {
      notify(error ?? 'Failed to reset data.', 'danger');
      return;
    }
    applyServerState(data);
    notify('Restored initial starter dataset.', 'info');
  }, [applyServerState, notify]);

  const importBackup = useCallback(
    async (file: File) => {
      try {
        const parsed = JSON.parse(await file.text()) as { db?: unknown };
        const { data, error } = await apiRequest<ServerStateResponse>(
          '/api/import/json',
          {
            method: 'POST',
            body: JSON.stringify({ db: parsed.db ?? parsed }),
          },
        );
        if (error || !data) {
          notify(error ?? 'Invalid backup file.', 'danger');
          return;
        }
        applyServerState(data);
        notify('Workspace restored from backup.', 'success');
      } catch {
        notify('Could not parse backup JSON file.', 'danger');
      }
    },
    [applyServerState, notify],
  );

  const addDevice = useCallback(
    async (name: string, type: string, loc: string) => {
      if (!name.trim() || !type.trim()) {
        notify('Enter a device name and type.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse>('/api/devices', {
        method: 'POST',
        body: JSON.stringify({ name, type, loc }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to register device.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Registered ${name.trim()}.`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const toggleDevice = useCallback(
    async (id: number) => {
      const target = db.devices.find((d) => d.id === id);
      const { data, error } = await apiRequest<ServerStateResponse>(
        `/api/devices/${id}/toggle`,
        { method: 'PATCH' },
      );
      if (error || !data) {
        notify(error ?? 'Failed to toggle device.', 'danger');
        return;
      }
      applyServerState(data);
      notify(
        `${target?.name ?? 'Device'} is now ${target?.on ? 'inactive' : 'active'}.`,
        'info',
      );
    },
    [db.devices, applyServerState, notify],
  );

  const deleteDevice = useCallback(
    async (id: number) => {
      const target = db.devices.find((d) => d.id === id);
      const { data, error } = await apiRequest<ServerStateResponse>(
        `/api/devices/${id}`,
        { method: 'DELETE' },
      );
      if (error || !data) {
        notify(error ?? 'Failed to delete device.', 'danger');
        return;
      }
      applyServerState(data);
      notify(`Removed ${target?.name ?? 'device'}.`, 'info');
    },
    [db.devices, applyServerState, notify],
  );

  const addTelemetryReading = useCallback(
    async (deviceId: number, metric: string, value: number, unit: string) => {
      if (!deviceId || !metric.trim() || !Number.isFinite(value)) {
        notify('Choose a device and enter a metric and numeric value.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse>('/api/telemetry', {
        method: 'POST',
        body: JSON.stringify({ deviceId, metric, value, unit }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to record reading.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Recorded ${metric.trim()}: ${value}${unit ? ' ' + unit.trim() : ''}.`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const deleteTelemetryReading = useCallback(
    async (id: number) => {
      const { data, error } = await apiRequest<ServerStateResponse>(
        `/api/telemetry/${id}`,
        { method: 'DELETE' },
      );
      if (error || !data) {
        notify(error ?? 'Failed to delete reading.', 'danger');
        return;
      }
      applyServerState(data);
      notify('Removed telemetry reading.', 'info');
    },
    [applyServerState, notify],
  );

  const addNote = useCallback(
    async (customerId: number | null, title: string, dueDate: string) => {
      if (!title.trim()) {
        notify('Enter a follow-up task title.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse>('/api/notes', {
        method: 'POST',
        body: JSON.stringify({ customerId, title, dueDate }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to add follow-up.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Added follow-up "${title.trim()}".`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const toggleNote = useCallback(
    async (id: number, done: boolean) => {
      const { data, error } = await apiRequest<ServerStateResponse>(`/api/notes/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ done }),
      });
      if (error || !data) {
        notify(error ?? 'Failed to update task.', 'danger');
        return;
      }
      applyServerState(data);
    },
    [applyServerState, notify],
  );

  const updateNote = useCallback(
    async (
      id: number,
      patch: { title?: string; dueDate?: string; customerId?: number | null },
    ) => {
      const { data, error } = await apiRequest<ServerStateResponse>(`/api/notes/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      if (error || !data) {
        notify(error ?? 'Failed to update task.', 'danger');
        return false;
      }
      applyServerState(data);
      notify('Updated follow-up task.', 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const deleteNote = useCallback(
    async (id: number) => {
      const { data, error } = await apiRequest<ServerStateResponse>(`/api/notes/${id}`, {
        method: 'DELETE',
      });
      if (error || !data) {
        notify(error ?? 'Failed to delete task.', 'danger');
        return;
      }
      applyServerState(data);
      notify('Removed follow-up task.', 'info');
    },
    [applyServerState, notify],
  );

  const saveGoals = useCallback(
    async (goals: AccountabilityGoals) => {
      const { data, error } = await apiRequest<ServerStateResponse>(
        '/api/accountability/goals',
        {
          method: 'PUT',
          body: JSON.stringify(goals),
        },
      );
      if (error || !data) {
        notify(error ?? 'Failed to save quota goals.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Updated goals for ${goals.periodLabel}.`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const addCheckIn = useCallback(
    async (payload: {
      rep: string;
      status: CheckInStatus;
      calls: number;
      committed: number;
      note: string;
    }) => {
      if (!payload.rep.trim()) {
        notify('Enter a rep name for the check-in.', 'warning');
        return false;
      }
      const { data, error } = await apiRequest<ServerStateResponse>(
        '/api/accountability/checkins',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      if (error || !data) {
        notify(error ?? 'Failed to log check-in.', 'danger');
        return false;
      }
      applyServerState(data);
      notify(`Logged check-in for ${payload.rep.trim()}.`, 'success');
      return true;
    },
    [applyServerState, notify],
  );

  const deleteCheckIn = useCallback(
    async (id: number) => {
      const { data, error } = await apiRequest<ServerStateResponse>(
        `/api/accountability/checkins/${id}`,
        { method: 'DELETE' },
      );
      if (error || !data) {
        notify(error ?? 'Failed to delete check-in.', 'danger');
        return;
      }
      applyServerState(data);
      notify('Removed check-in entry.', 'info');
    },
    [applyServerState, notify],
  );

  const refreshTerminal = useCallback(async () => {
    const { data } = await apiRequest<{
      terminal: TerminalReading;
      terminalHistory: { cpu: number[]; temp: number[] };
    }>('/api/terminal/refresh', { method: 'POST' });
    if (data) {
      setTerminal(data.terminal);
      setTerminalHistory(data.terminalHistory);
    }
  }, []);

  const loadDemandSeries = useCallback(
    (values: number[], label: string) => {
      setDemandSeries(values);
      setDemandSource(label);
      notify(`Loaded ${values.length} days from ${label}.`, 'success');
    },
    [notify],
  );

  const regenerateDemoSeries = useCallback(() => {
    setDemandSeries(generateDemoSeries(112));
    setDemandSource('Demo dataset (112 days)');
    notify('Generated a fresh 112-day demo series.', 'info');
  }, [notify]);

  return {
    db,
    history,
    activity,
    isLoading,
    toasts,
    dismissToast,
    notify,
    customerName,
    undo,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    importCustomers,
    bulkDeleteCustomers,
    saveProduct,
    deleteProduct,
    adjustProductStock,
    importProducts,
    addDeal,
    updateDeal,
    moveDeal,
    deleteDeal,
    saveQuote,
    deleteQuote,
    addLead,
    addLeadsBulk,
    processNextLead,
    addProspect,
    processNextProspect,
    generateDemoData,
    resetDemoData,
    importBackup,
    addDevice,
    toggleDevice,
    deleteDevice,
    addTelemetryReading,
    deleteTelemetryReading,
    addNote,
    toggleNote,
    updateNote,
    deleteNote,
    saveGoals,
    addCheckIn,
    deleteCheckIn,
    demandSeries,
    demandSource,
    loadDemandSeries,
    regenerateDemoSeries,
    floorMesh,
    floorZones,
    isFloorLive,
    toggleFloorLive: () => setIsFloorLive((v) => !v),
    floorIntervalMs,
    setFloorIntervalMs,
    pulse,
    isPulseLive,
    togglePulseLive: () => setIsPulseLive((v) => !v),
    terminal,
    terminalHistory,
    isTerminalLive,
    toggleTerminalLive: () => setIsTerminalLive((v) => !v),
    refreshTerminal,
  };
}
