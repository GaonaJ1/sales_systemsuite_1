import { FormEvent, useEffect, useState } from 'react';
import { Download, Minus, Plus, Save, Trash2 } from 'lucide-react';
import { computeQuoteTotals, formatMoney } from '../../lib/format';
import { Customer, Product, Quote, QuoteLine } from '../../types';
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

interface QuotesViewProps {
  customers: Customer[];
  products: Product[];
  quotes: Quote[];
  defaultTaxPct?: number;
  customerName: (id: number) => string;
  onSaveQuote: (
    customerId: number,
    lines: QuoteLine[],
    discountPct: number,
    taxPct: number,
  ) => Promise<boolean>;
  onDeleteQuote: (id: number) => Promise<void>;
  onNotify: (text: string, tone: 'info' | 'success' | 'warning' | 'danger') => void;
}

export function QuotesView({
  customers,
  products,
  quotes,
  defaultTaxPct = 16,
  customerName,
  onSaveQuote,
  onDeleteQuote,
  onNotify,
}: QuotesViewProps) {
  const [customerId, setCustomerId] = useState<string>(
    customers[0] ? String(customers[0].id) : '',
  );
  const [productId, setProductId] = useState<string>(
    products[0] ? String(products[0].id) : '',
  );
  const [qty, setQty] = useState('1');
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [discountPct, setDiscountPct] = useState('0');
  const [taxPct, setTaxPct] = useState(String(defaultTaxPct));

  useEffect(() => {
    setTaxPct(String(defaultTaxPct));
  }, [defaultTaxPct]);

  useEffect(() => {
    if (!customers.some((c) => String(c.id) === customerId)) {
      setCustomerId(customers[0] ? String(customers[0].id) : '');
    }
  }, [customers, customerId]);

  useEffect(() => {
    if (!products.some((p) => String(p.id) === productId)) {
      setProductId(products[0] ? String(products[0].id) : '');
    }
  }, [products, productId]);

  const totals = computeQuoteTotals(
    lines,
    Number(discountPct),
    Number(taxPct),
  );

  const handleAddLine = (e: FormEvent) => {
    e.preventDefault();
    const product = products.find((p) => String(p.id) === productId);
    const parsedQty = Number(qty);
    if (!product || !Number.isInteger(parsedQty) || parsedQty < 1) {
      onNotify('Choose a product and enter a whole quantity of 1 or more.', 'warning');
      return;
    }
    const alreadyUsed = lines
      .filter((l) => l.id === product.id)
      .reduce((sum, l) => sum + l.qty, 0);
    if (alreadyUsed + parsedQty > product.stock) {
      onNotify(
        `Insufficient stock for ${product.name} (${product.stock - alreadyUsed} available).`,
        'warning',
      );
      return;
    }
    setLines((prev) => [
      ...prev,
      {
        id: product.id,
        name: product.name,
        price: product.price,
        qty: parsedQty,
      },
    ]);
    setQty('1');
  };

  const handleSaveQuote = async () => {
    const ok = await onSaveQuote(
      Number(customerId),
      lines,
      Number(discountPct),
      Number(taxPct),
    );
    if (ok) {
      setLines([]);
      setDiscountPct('0');
    }
  };

  const removeLine = (index: number) => {
    setLines((prev) => prev.filter((_, idx) => idx !== index));
  };

  const updateLineQty = (index: number, nextQty: number) => {
    const target = lines[index];
    if (!target) return;
    if (!Number.isInteger(nextQty) || nextQty < 1) return;
    const product = products.find((p) => p.id === target.id);
    const otherQty = lines
      .filter((l, idx) => idx !== index && l.id === target.id)
      .reduce((sum, l) => sum + l.qty, 0);
    if (product && otherQty + nextQty > product.stock) {
      onNotify(
        `Insufficient stock for ${product.name} (${product.stock - otherQty} max).`,
        'warning',
      );
      return;
    }
    setLines((prev) =>
      prev.map((line, idx) => (idx === index ? { ...line, qty: nextQty } : line)),
    );
  };

  return (
    <div className="space-y-6">
      <Panel
        title="New quote"
        subtitle="Add product lines, apply discount and IVA tax, then save to deduct inventory"
      >
        <form
          onSubmit={handleAddLine}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 items-end"
        >
          <Field label="Customer" htmlFor="quote-customer" className="lg:col-span-4">
            <select
              id="quote-customer"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className={selectClass}
              disabled={!customers.length}
            >
              {!customers.length && <option value="">Add a customer first</option>}
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Product" htmlFor="quote-product" className="lg:col-span-4">
            <select
              id="quote-product"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className={selectClass}
              disabled={!products.length}
            >
              {!products.length && <option value="">Add a product first</option>}
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatMoney(p.price)} · {p.stock} left)
                </option>
              ))}
            </select>
          </Field>
          <Field label="Quantity" htmlFor="quote-qty" className="lg:col-span-2">
            <input
              id="quote-qty"
              type="number"
              min="1"
              step="1"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className={`${inputClass} font-numeric`}
            />
          </Field>
          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={!products.length}
              className={`${btnSecondaryClass} w-full`}
            >
              <Plus className="h-4 w-4" />
              Add line
            </button>
          </div>
        </form>

        <div className="mt-6 border-t border-line pt-5">
          {lines.length ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className={tableHeadClass}>Product</th>
                    <th className={`${tableHeadClass} text-right`}>Unit price</th>
                    <th className={`${tableHeadClass} text-right`}>Qty</th>
                    <th className={`${tableHeadClass} text-right`}>Line total</th>
                    <th className={`${tableHeadClass} w-20 text-right`}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, index) => (
                    <tr key={`${line.id}-${index}`}>
                      <td className={`${tableCellClass} font-medium`}>
                        {line.name}
                      </td>
                      <td
                        className={`${tableCellClass} text-right font-numeric text-ink-secondary`}
                      >
                        {formatMoney(line.price)}
                      </td>
                      <td
                        className={`${tableCellClass} text-right font-numeric`}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => updateLineQty(index, line.qty - 1)}
                            disabled={line.qty <= 1}
                            aria-label={`Decrease quantity for ${line.name}`}
                            className="rounded border border-line bg-surface p-1 text-ink-muted hover:border-line-strong hover:text-ink disabled:opacity-35 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={line.qty}
                            onChange={(e) =>
                              updateLineQty(index, Math.max(1, Number(e.target.value)))
                            }
                            aria-label={`Quantity for ${line.name}`}
                            className="w-12 rounded border border-line bg-surface px-1 py-0.5 text-center font-numeric text-xs text-ink focus:border-accent focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => updateLineQty(index, line.qty + 1)}
                            aria-label={`Increase quantity for ${line.name}`}
                            className="rounded border border-line bg-surface p-1 text-ink-muted hover:border-line-strong hover:text-ink cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                      <td
                        className={`${tableCellClass} text-right font-numeric font-medium`}
                      >
                        {formatMoney(line.qty * line.price)}
                      </td>
                      <td className={`${tableCellClass} text-right`}>
                        <button
                          type="button"
                          onClick={() => removeLine(index)}
                          aria-label={`Remove ${line.name}`}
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
            <p className="py-4 text-sm text-ink-muted">
              No line items added yet. Select a product and quantity above.
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-5 border-t border-line pt-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap items-end gap-4">
            <Field label="Discount %" htmlFor="quote-discount" className="w-auto">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="quote-discount"
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  value={discountPct}
                  onChange={(e) => setDiscountPct(e.target.value)}
                  className={`${inputClass} w-24 font-numeric`}
                />
                <div className="flex items-center gap-1">
                  {[0, 5, 10, 15, 20].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDiscountPct(String(preset))}
                      className={`rounded border px-2 py-1.5 font-numeric text-xs cursor-pointer ${
                        Number(discountPct) === preset
                          ? 'border-accent bg-accent-soft text-accent font-medium'
                          : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
                      }`}
                    >
                      {preset}%
                    </button>
                  ))}
                </div>
              </div>
            </Field>
            <Field label="IVA %" htmlFor="quote-tax" className="w-32">
              <input
                id="quote-tax"
                type="number"
                min="0"
                max="100"
                step="any"
                value={taxPct}
                onChange={(e) => setTaxPct(e.target.value)}
                className={`${inputClass} font-numeric`}
              />
            </Field>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-8">
            <dl className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm">
              <dt className="text-ink-muted">Subtotal</dt>
              <dd className="text-right font-numeric text-ink">
                {formatMoney(totals.sub)}
              </dd>
              <dt className="text-ink-muted">Discount ({totals.d}%)</dt>
              <dd className="text-right font-numeric text-ink-secondary">
                -{formatMoney(totals.disc)}
              </dd>
              <dt className="text-ink-muted">IVA ({totals.t}%)</dt>
              <dd className="text-right font-numeric text-ink-secondary">
                {formatMoney(totals.tax)}
              </dd>
              <dt className="pt-1 font-semibold text-ink">Total</dt>
              <dd className="pt-1 text-right font-numeric text-lg font-semibold text-accent">
                {formatMoney(totals.total)}
              </dd>
            </dl>

            <button
              type="button"
              onClick={handleSaveQuote}
              disabled={!lines.length || !customers.length}
              className={btnPrimaryClass}
            >
              <Save className="h-4 w-4" />
              Save quote
            </button>
          </div>
        </div>
      </Panel>

      <Panel
        title="Saved quotes"
        subtitle={`${quotes.length} exported-ready ${quotes.length === 1 ? 'quote' : 'quotes'}`}
        padded={false}
      >
        {quotes.length ? (
          <div className="overflow-x-auto px-5 pb-3 pt-2">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={`${tableHeadClass} w-20`}>#</th>
                  <th className={tableHeadClass}>Customer</th>
                  <th className={`${tableHeadClass} text-right`}>Items</th>
                  <th className={`${tableHeadClass} text-right`}>Total</th>
                  <th className={tableHeadClass}>Date</th>
                  <th className={`${tableHeadClass} w-40 text-right`}>Export</th>
                </tr>
              </thead>
              <tbody>
                {quotes.map((q) => (
                  <tr key={q.id} className="hover:bg-surface-subtle/60">
                    <td
                      className={`${tableCellClass} font-numeric text-xs text-ink-muted`}
                    >
                      {q.id}
                    </td>
                    <td className={`${tableCellClass} font-medium`}>
                      {customerName(q.customer)}
                    </td>
                    <td
                      className={`${tableCellClass} text-right font-numeric text-ink-secondary`}
                    >
                      {q.lines.reduce((s, l) => s + l.qty, 0)}
                    </td>
                    <td
                      className={`${tableCellClass} text-right font-numeric font-medium`}
                    >
                      {formatMoney(q.total)}
                    </td>
                    <td
                      className={`${tableCellClass} font-numeric text-xs text-ink-muted`}
                    >
                      {q.date}
                    </td>
                    <td className={`${tableCellClass} text-right`}>
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={`/api/quotes/${q.id}/csv`}
                          download={`quote-${q.id}.csv`}
                          className={btnSecondaryClass}
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download CSV
                        </a>
                        <button
                          type="button"
                          onClick={() => void onDeleteQuote(q.id)}
                          aria-label={`Delete quote ${q.id}`}
                          className={btnGhostDangerClass}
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
            title="No saved quotes"
            description="Build a quote above to calculate totals, deduct product stock, and export CSV invoices."
          />
        )}
      </Panel>
    </div>
  );
}
