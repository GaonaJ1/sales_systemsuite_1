import { FormEvent, useEffect, useState } from 'react';
import { Customer } from '../../types';
import { btnPrimaryClass, btnSecondaryClass, Field, inputClass, selectClass } from '../ui';
import { ModalWindow } from './ModalWindow';

export type QuickCreateKind =
  | 'customer'
  | 'deal'
  | 'product'
  | 'note'
  | 'lead'
  | 'device';

interface QuickCreateModalProps {
  kind: QuickCreateKind | null;
  onClose: () => void;
  customers: Customer[];
  onAddCustomer: (name: string, email: string, phone: string) => Promise<boolean>;
  onAddDeal: (customerId: number, title: string, value: number) => Promise<boolean>;
  onSaveProduct: (name: string, sku: string, price: number, stock: number) => Promise<boolean>;
  onAddNote: (customerId: number | null, title: string, dueDate: string) => Promise<boolean>;
  onAddLead: (name: string) => Promise<boolean>;
  onAddDevice: (name: string, type: string, loc: string) => Promise<boolean>;
}

const TITLES: Record<QuickCreateKind, { title: string; subtitle: string }> = {
  customer: {
    title: 'New customer',
    subtitle: 'Create an account record directly on the server',
  },
  deal: {
    title: 'New deal',
    subtitle: 'Add an opportunity to the Lead stage',
  },
  product: {
    title: 'New product',
    subtitle: 'Add or update a catalog item and stock level',
  },
  note: {
    title: 'New follow-up task',
    subtitle: 'Schedule a reminder linked to an account',
  },
  lead: {
    title: 'Queue new lead',
    subtitle: 'Append to the first-in, first-out lead queue',
  },
  device: {
    title: 'Register device',
    subtitle: 'Add hardware to track status and telemetry',
  },
};

export function QuickCreateModal({
  kind,
  onClose,
  customers,
  onAddCustomer,
  onAddDeal,
  onSaveProduct,
  onAddNote,
  onAddLead,
  onAddDevice,
}: QuickCreateModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [customerId, setCustomerId] = useState<string>('');
  const [value, setValue] = useState('');
  const [sku, setSku] = useState('');
  const [stock, setStock] = useState('10');
  const [dueDate, setDueDate] = useState('');
  const [devType, setDevType] = useState('POS terminal');
  const [devLoc, setDevLoc] = useState('');

  useEffect(() => {
    if (!kind) return;
    setName('');
    setEmail('');
    setPhone('');
    setValue('');
    setSku('');
    setStock('10');
    setDueDate('');
    setDevType('POS terminal');
    setDevLoc('');
    setCustomerId(kind === 'deal' && customers[0] ? String(customers[0].id) : '');
  }, [kind, customers]);

  if (!kind) return null;

  const meta = TITLES[kind];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    let ok = false;
    if (kind === 'customer') {
      ok = await onAddCustomer(name, email, phone);
    } else if (kind === 'deal') {
      ok = await onAddDeal(Number(customerId), name, Number(value));
    } else if (kind === 'product') {
      ok = await onSaveProduct(name, sku, Number(value), Number(stock));
    } else if (kind === 'note') {
      ok = await onAddNote(customerId ? Number(customerId) : null, name, dueDate);
    } else if (kind === 'lead') {
      ok = await onAddLead(name);
    } else if (kind === 'device') {
      ok = await onAddDevice(name, devType, devLoc);
    }
    if (ok) onClose();
  };

  return (
    <ModalWindow
      open
      onClose={onClose}
      title={meta.title}
      subtitle={meta.subtitle}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {kind === 'customer' && (
          <>
            <Field label="Name" htmlFor="qc-cust-name">
              <input
                id="qc-cust-name"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Meridian Supply"
                className={inputClass}
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Email" htmlFor="qc-cust-email">
                <input
                  id="qc-cust-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="buyer@meridian.example"
                  className={inputClass}
                />
              </Field>
              <Field label="Phone" htmlFor="qc-cust-phone">
                <input
                  id="qc-cust-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="555-0148"
                  className={inputClass}
                />
              </Field>
            </div>
          </>
        )}

        {kind === 'deal' && (
          <>
            <Field label="Customer" htmlFor="qc-deal-cust">
              <select
                id="qc-deal-cust"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className={selectClass}
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Deal name" htmlFor="qc-deal-name">
                <input
                  id="qc-deal-name"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Warehouse upgrade"
                  className={inputClass}
                />
              </Field>
              <Field label="Value ($)" htmlFor="qc-deal-val">
                <input
                  id="qc-deal-val"
                  type="number"
                  min="0"
                  step="any"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="14500"
                  className={`${inputClass} font-numeric`}
                />
              </Field>
            </div>
          </>
        )}

        {kind === 'product' && (
          <>
            <Field label="Product name" htmlFor="qc-prod-name">
              <input
                id="qc-prod-name"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enterprise kit"
                className={inputClass}
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="SKU" htmlFor="qc-prod-sku">
                <input
                  id="qc-prod-sku"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="EN-1"
                  className={`${inputClass} font-numeric`}
                />
              </Field>
              <Field label="Price ($)" htmlFor="qc-prod-price">
                <input
                  id="qc-prod-price"
                  type="number"
                  min="0"
                  step="any"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="2400"
                  className={`${inputClass} font-numeric`}
                />
              </Field>
              <Field label="Stock" htmlFor="qc-prod-stock">
                <input
                  id="qc-prod-stock"
                  type="number"
                  min="0"
                  step="1"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className={`${inputClass} font-numeric`}
                />
              </Field>
            </div>
          </>
        )}

        {kind === 'note' && (
          <>
            <Field label="Follow-up task" htmlFor="qc-note-title">
              <input
                id="qc-note-title"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Confirm revised delivery date"
                className={inputClass}
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Customer (optional)" htmlFor="qc-note-cust">
                <select
                  id="qc-note-cust"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className={selectClass}
                >
                  <option value="">General workspace</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Due date" htmlFor="qc-note-due">
                <input
                  id="qc-note-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className={`${inputClass} font-numeric`}
                />
              </Field>
            </div>
          </>
        )}

        {kind === 'lead' && (
          <Field label="Lead name" htmlFor="qc-lead-name">
            <input
              id="qc-lead-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Avery Morales"
              className={inputClass}
            />
          </Field>
        )}

        {kind === 'device' && (
          <>
            <Field label="Device name" htmlFor="qc-dev-name">
              <input
                id="qc-dev-name"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Counter register 2"
                className={inputClass}
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Type" htmlFor="qc-dev-type">
                <input
                  id="qc-dev-type"
                  value={devType}
                  onChange={(e) => setDevType(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Location" htmlFor="qc-dev-loc">
                <input
                  id="qc-dev-loc"
                  value={devLoc}
                  onChange={(e) => setDevLoc(e.target.value)}
                  placeholder="North entrance"
                  className={inputClass}
                />
              </Field>
            </div>
          </>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
          <button type="button" onClick={onClose} className={btnSecondaryClass}>
            Cancel
          </button>
          <button type="submit" className={btnPrimaryClass}>
            Save record
          </button>
        </div>
      </form>
    </ModalWindow>
  );
}
