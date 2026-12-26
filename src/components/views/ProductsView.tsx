import { FormEvent, useState } from 'react';
import { Minus, Pencil, Plus, Save, Trash2, Upload, Wand2 } from 'lucide-react';
import { formatCompactMoney, formatMoney } from '../../lib/format';
import { LOW_STOCK_THRESHOLD, Product } from '../../types';
import { DonutChart } from '../Charts';
import {
  btnGhostDangerClass,
  btnPrimaryClass,
  btnSecondaryClass,
  EmptyState,
  Field,
  inputClass,
  Panel,
  tableCellClass,
  tableHeadClass,
} from '../ui';

const DONUT_COLORS = [
  'var(--accent-main)',
  '#2e9e7e',
  '#5fb399',
  '#94c5b5',
  'var(--warn-main)',
  '#64748b',
];

interface ProductsViewProps {
  products: Product[];
  lowStockThreshold?: number;
  onSaveProduct: (
    name: string,
    sku: string,
    price: number,
    stock: number,
  ) => Promise<boolean>;
  onDeleteProduct: (id: number) => Promise<void>;
  onAdjustStock?: (id: number, stock: number) => Promise<boolean>;
  onOpenImport?: () => void;
}

export function ProductsView({
  products,
  lowStockThreshold = LOW_STOCK_THRESHOLD,
  onSaveProduct,
  onDeleteProduct,
  onAdjustStock,
  onOpenImport,
}: ProductsViewProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [generatingSku, setGeneratingSku] = useState(false);

  const handleGenerateSku = async () => {
    setGeneratingSku(true);
    try {
      const prefix =
        name
          .trim()
          .replace(/[^a-zA-Z0-9]/g, '')
          .slice(0, 2)
          .toUpperCase() || 'SS';
      const res = await fetch('/api/math/sku/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix }),
      });
      if (res.ok) {
        const data = (await res.json()) as { luhnSku?: string };
        if (data.luhnSku) setSku(data.luhnSku);
      }
    } finally {
      setGeneratingSku(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onSaveProduct(name, sku, Number(price), Number(stock));
    if (ok) {
      setName('');
      setSku('');
      setPrice('');
      setStock('');
    }
  };

  const loadForEdit = (p: Product) => {
    setName(p.name);
    setSku(p.sku);
    setPrice(String(p.price));
    setStock(String(p.stock));
  };

  const maxStock = Math.max(lowStockThreshold * 2, ...products.map((p) => p.stock));
  const thresholdPct = (lowStockThreshold / maxStock) * 100;

  const valueSegments = products.map((p, idx) => ({
    label: p.name,
    value: p.price * p.stock,
    color: DONUT_COLORS[idx % DONUT_COLORS.length],
    detail: `${p.stock} units`,
  }));

  return (
    <div className="space-y-6">
      <Panel
        title="Add or update product"
        subtitle="Entering an existing product name updates its SKU, price, and stock level"
        action={
          onOpenImport ? (
            <button
              type="button"
              onClick={onOpenImport}
              className={btnSecondaryClass}
            >
              <Upload className="h-3.5 w-3.5" />
              Import CSV
            </button>
          ) : undefined
        }
      >
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 items-end"
        >
          <Field label="Product name" htmlFor="prod-name" className="lg:col-span-3">
            <input
              id="prod-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Starter kit"
              className={inputClass}
            />
          </Field>
          <Field label="SKU (check-digit ready)" htmlFor="prod-sku" className="lg:col-span-3">
            <div className="flex items-center gap-1.5">
              <input
                id="prod-sku"
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="ST-1"
                className={`${inputClass} font-numeric`}
              />
              <button
                type="button"
                onClick={() => void handleGenerateSku()}
                disabled={generatingSku}
                title="Generate Luhn Mod-10 SKU"
                aria-label="Generate SKU"
                className={`${btnSecondaryClass} px-2.5 shrink-0`}
              >
                <Wand2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </Field>
          <Field label="Unit price ($)" htmlFor="prod-price" className="lg:col-span-2">
            <input
              id="prod-price"
              type="number"
              min="0"
              step="any"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="450"
              className={`${inputClass} font-numeric`}
            />
          </Field>
          <Field label="Stock" htmlFor="prod-stock" className="lg:col-span-2">
            <input
              id="prod-stock"
              type="number"
              min="0"
              step="1"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              placeholder="30"
              className={`${inputClass} font-numeric`}
            />
          </Field>
          <div className="lg:col-span-2">
            <button type="submit" className={`${btnPrimaryClass} w-full`}>
              <Save className="h-4 w-4" />
              Save product
            </button>
          </div>
        </form>
      </Panel>

      {products.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <Panel
            title="Inventory value share"
            subtitle="Retail value on hand (unit price × stock)"
            className="lg:col-span-6"
          >
            <DonutChart
              segments={valueSegments}
              centerLabel="On hand"
              formatValue={formatCompactMoney}
            />
          </Panel>

          <Panel
            title="Stock levels vs. reorder mark"
            subtitle={`Vertical dashed marker indicates low-stock threshold (${lowStockThreshold} units)`}
            className="lg:col-span-6"
          >
            <div className="space-y-4">
              {products.map((p) => {
                const isLow = p.stock < lowStockThreshold;
                const widthPct = Math.min(100, (p.stock / maxStock) * 100);
                return (
                  <div key={p.id}>
                    <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-ink truncate">{p.name}</span>
                      <span
                        className={`font-numeric font-medium shrink-0 ${
                          isLow ? 'text-warn' : 'text-ink-secondary'
                        }`}
                      >
                        {p.stock} units
                      </span>
                    </div>
                    <div className="relative h-3 w-full overflow-hidden rounded-sm bg-surface-subtle">
                      <div
                        className={`h-full rounded-sm transition-all duration-300 ${
                          isLow ? 'bg-warn' : 'bg-accent'
                        }`}
                        style={{ width: p.stock > 0 ? `${Math.max(2, widthPct)}%` : '0%' }}
                      />
                      <div
                        className="pointer-events-none absolute bottom-0 top-0 border-r border-dashed border-ink/50"
                        style={{ left: `${thresholdPct}%` }}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      )}

      <Panel
        title="Product catalog"
        subtitle={`${products.length} items · Low stock threshold under ${lowStockThreshold} units`}
        padded={false}
      >
        {products.length ? (
          <div className="overflow-x-auto px-5 pb-3 pt-2">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={tableHeadClass}>Product</th>
                  <th className={tableHeadClass}>SKU</th>
                  <th className={`${tableHeadClass} text-right`}>Price</th>
                  <th className={`${tableHeadClass} text-right`}>Stock</th>
                  <th className={`${tableHeadClass} w-40 text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const isLow = p.stock < lowStockThreshold;
                  return (
                    <tr key={p.id} className="hover:bg-surface-subtle/60">
                      <td className={`${tableCellClass} font-medium text-ink`}>
                        {p.name}
                      </td>
                      <td
                        className={`${tableCellClass} font-numeric text-xs text-ink-muted`}
                      >
                        {p.sku || '—'}
                      </td>
                      <td
                        className={`${tableCellClass} text-right font-numeric text-ink`}
                      >
                        {formatMoney(p.price)}
                      </td>
                      <td
                        className={`${tableCellClass} text-right font-numeric ${
                          isLow ? 'font-semibold text-warn' : 'text-ink-secondary'
                        }`}
                      >
                        {onAdjustStock ? (
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                void onAdjustStock(p.id, Math.max(0, p.stock - 1))
                              }
                              disabled={p.stock <= 0}
                              aria-label={`Decrease stock for ${p.name}`}
                              className="rounded border border-line bg-surface p-1 text-ink-muted hover:border-line-strong hover:text-ink disabled:opacity-35 cursor-pointer"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="min-w-[3.2rem] text-center">
                              {p.stock}
                              {isLow ? '!' : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => void onAdjustStock(p.id, p.stock + 1)}
                              aria-label={`Increase stock for ${p.name}`}
                              className="rounded border border-line bg-surface p-1 text-ink-muted hover:border-line-strong hover:text-ink cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <>
                            {p.stock}
                            {isLow ? ' (low)' : ''}
                          </>
                        )}
                      </td>
                      <td className={`${tableCellClass} text-right`}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => loadForEdit(p)}
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProduct(p.id)}
                            className={btnGhostDangerClass}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="Catalog is empty"
            description="Add a product with SKU, unit price, and available stock count above."
          />
        )}
      </Panel>
    </div>
  );
}
