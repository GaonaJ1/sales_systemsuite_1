import { ChangeEvent, useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { formatMoney, isValidEmail, parseCsvTable } from '../../lib/format';
import { btnPrimaryClass, btnSecondaryClass, tableCellClass, tableHeadClass } from '../ui';
import { ModalWindow } from './ModalWindow';

export type CsvImportKind = 'customers' | 'products';

export interface CustomerImportRow {
  name: string;
  email: string;
  phone: string;
}

export interface ProductImportRow {
  name: string;
  sku: string;
  price: number;
  stock: number;
}

interface CsvImportModalProps {
  kind: CsvImportKind | null;
  onClose: () => void;
  onImportCustomers: (rows: CustomerImportRow[]) => Promise<boolean>;
  onImportProducts: (rows: ProductImportRow[]) => Promise<boolean>;
}

const SAMPLES: Record<CsvImportKind, string> = {
  customers: [
    'name,email,phone',
    'Harbor Logistics,ops@harbor.example,555-0141',
    'Cedar Retail Group,buying@cedar.example,555-0188',
    'Summit Builders,projects@summit.example,555-0192',
  ].join('\n'),
  products: [
    'name,sku,price,stock',
    'Scanner Dock,SC-204,185,40',
    'Receipt Printer,RP-880,290,18',
    'Counter Stand,CS-110,95,65',
  ].join('\n'),
};

export function CsvImportModal({
  kind,
  onClose,
  onImportCustomers,
  onImportProducts,
}: CsvImportModalProps) {
  const [rawText, setRawText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => {
    if (!kind || !rawText.trim()) {
      return {
        customerRows: [] as Array<CustomerImportRow & { valid: boolean; reason?: string }>,
        productRows: [] as Array<ProductImportRow & { valid: boolean; reason?: string }>,
        headerError: null as string | null,
      };
    }

    const { headers, rows } = parseCsvTable(rawText);
    if (!headers.length) {
      return {
        customerRows: [],
        productRows: [],
        headerError: 'Paste CSV rows including a header line.',
      };
    }

    if (kind === 'customers') {
      const nameIdx = headers.findIndex((h) => h === 'name' || h === 'customer');
      const emailIdx = headers.findIndex((h) => h === 'email');
      const phoneIdx = headers.findIndex((h) => h === 'phone' || h === 'tel');
      if (nameIdx < 0) {
        return {
          customerRows: [],
          productRows: [],
          headerError: 'Header must include a "name" column (e.g., name,email,phone).',
        };
      }
      const customerRows = rows.map((cells) => {
        const name = cells[nameIdx] ?? '';
        const email = emailIdx >= 0 ? cells[emailIdx] ?? '' : '';
        const phone = phoneIdx >= 0 ? cells[phoneIdx] ?? '' : '';
        if (!name) return { name, email, phone, valid: false, reason: 'Missing name' };
        if (!isValidEmail(email))
          return { name, email, phone, valid: false, reason: 'Invalid email' };
        return { name, email, phone, valid: true };
      });
      return { customerRows, productRows: [], headerError: null };
    }

    const nameIdx = headers.findIndex((h) => h === 'name' || h === 'product');
    const skuIdx = headers.findIndex((h) => h === 'sku' || h === 'code');
    const priceIdx = headers.findIndex((h) => h === 'price' || h === 'unit_price');
    const stockIdx = headers.findIndex((h) => h === 'stock' || h === 'qty' || h === 'quantity');
    if (nameIdx < 0 || priceIdx < 0 || stockIdx < 0) {
      return {
        customerRows: [],
        productRows: [],
        headerError:
          'Header must include "name", "price", and "stock" columns (e.g., name,sku,price,stock).',
      };
    }
    const productRows = rows.map((cells) => {
      const name = cells[nameIdx] ?? '';
      const sku = skuIdx >= 0 ? cells[skuIdx] ?? '' : '';
      const price = Number(cells[priceIdx] ?? NaN);
      const stock = Number(cells[stockIdx] ?? NaN);
      if (!name) return { name, sku, price: 0, stock: 0, valid: false, reason: 'Missing name' };
      if (!Number.isFinite(price) || price < 0)
        return { name, sku, price, stock, valid: false, reason: 'Bad price' };
      if (!Number.isInteger(stock) || stock < 0)
        return { name, sku, price, stock, valid: false, reason: 'Stock must be whole #' };
      return { name, sku, price, stock, valid: true };
    });
    return { customerRows: [], productRows, headerError: null };
  }, [kind, rawText]);

  if (!kind) return null;

  const validCustomers = parsed.customerRows.filter((r) => r.valid);
  const validProducts = parsed.productRows.filter((r) => r.valid);
  const validCount = kind === 'customers' ? validCustomers.length : validProducts.length;
  const totalCount =
    kind === 'customers' ? parsed.customerRows.length : parsed.productRows.length;

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    e.target.value = '';
  };

  const handleImport = async () => {
    if (!validCount || submitting) return;
    setSubmitting(true);
    const ok =
      kind === 'customers'
        ? await onImportCustomers(
            validCustomers.map(({ name, email, phone }) => ({ name, email, phone })),
          )
        : await onImportProducts(
            validProducts.map(({ name, sku, price, stock }) => ({
              name,
              sku,
              price,
              stock,
            })),
          );
    setSubmitting(false);
    if (ok) {
      setRawText('');
      onClose();
    }
  };

  return (
    <ModalWindow
      open
      onClose={onClose}
      title={kind === 'customers' ? 'Import customers (CSV)' : 'Import products (CSV)'}
      subtitle="Upload a CSV file or paste rows below to preview, validate, and batch-import (up to 200 rows)."
      size="xl"
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondaryClass}>
            Cancel
          </button>
          <button
            type="button"
            disabled={!validCount || submitting}
            onClick={() => void handleImport()}
            className={btnPrimaryClass}
          >
            <Upload className="h-4 w-4" />
            {submitting
              ? 'Importing…'
              : `Import ${validCount} valid ${kind === 'customers' ? 'customer' : 'product'}${validCount === 1 ? '' : 's'}`}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv,text/plain"
              className="hidden"
              onChange={(e) => void handleFile(e)}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={btnSecondaryClass}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload CSV file
            </button>
            <button
              type="button"
              onClick={() => setRawText(SAMPLES[kind])}
              className={btnSecondaryClass}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Load sample rows
            </button>
          </div>
          {rawText && (
            <button
              type="button"
              onClick={() => setRawText('')}
              className="text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
            >
              Clear input
            </button>
          )}
        </div>

        <textarea
          rows={6}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={SAMPLES[kind]}
          aria-label="CSV input"
          className="w-full rounded-md border border-line bg-surface px-3 py-2.5 font-numeric text-xs text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
        />

        {parsed.headerError && (
          <div className="rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
            {parsed.headerError}
          </div>
        )}

        {totalCount > 0 && !parsed.headerError && (
          <div className="overflow-hidden rounded-lg border border-line">
            <div className="flex items-center justify-between border-b border-line bg-surface-subtle/60 px-4 py-2 text-xs">
              <span className="font-medium text-ink-secondary">
                Preview ({totalCount} parsed rows)
              </span>
              <span className="font-numeric text-ink-muted">
                <span className="text-accent font-medium">{validCount} valid</span>
                {totalCount - validCount > 0 && (
                  <span className="ml-2 text-warn font-medium">
                    {totalCount - validCount} skipped
                  </span>
                )}
              </span>
            </div>
            <div className="max-h-60 overflow-auto px-4 pb-2">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className={tableHeadClass}>Name</th>
                    {kind === 'customers' ? (
                      <>
                        <th className={tableHeadClass}>Email</th>
                        <th className={tableHeadClass}>Phone</th>
                      </>
                    ) : (
                      <>
                        <th className={tableHeadClass}>SKU</th>
                        <th className={`${tableHeadClass} text-right`}>Price</th>
                        <th className={`${tableHeadClass} text-right`}>Stock</th>
                      </>
                    )}
                    <th className={`${tableHeadClass} text-right`}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {kind === 'customers'
                    ? parsed.customerRows.slice(0, 50).map((r, i) => (
                        <tr key={i} className={r.valid ? '' : 'opacity-60'}>
                          <td className={`${tableCellClass} font-medium`}>{r.name || '—'}</td>
                          <td className={`${tableCellClass} text-ink-secondary`}>{r.email || '—'}</td>
                          <td className={`${tableCellClass} font-numeric text-xs text-ink-secondary`}>
                            {r.phone || '—'}
                          </td>
                          <td
                            className={`${tableCellClass} text-right text-xs font-medium ${
                              r.valid ? 'text-accent' : 'text-warn'
                            }`}
                          >
                            {r.valid ? 'Ready' : r.reason}
                          </td>
                        </tr>
                      ))
                    : parsed.productRows.slice(0, 50).map((r, i) => (
                        <tr key={i} className={r.valid ? '' : 'opacity-60'}>
                          <td className={`${tableCellClass} font-medium`}>{r.name || '—'}</td>
                          <td className={`${tableCellClass} font-numeric text-xs text-ink-muted`}>
                            {r.sku || '—'}
                          </td>
                          <td className={`${tableCellClass} text-right font-numeric`}>
                            {Number.isFinite(r.price) ? formatMoney(r.price) : '—'}
                          </td>
                          <td className={`${tableCellClass} text-right font-numeric`}>
                            {Number.isFinite(r.stock) ? r.stock : '—'}
                          </td>
                          <td
                            className={`${tableCellClass} text-right text-xs font-medium ${
                              r.valid ? 'text-accent' : 'text-warn'
                            }`}
                          >
                            {r.valid ? 'Ready' : r.reason}
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </ModalWindow>
  );
}
