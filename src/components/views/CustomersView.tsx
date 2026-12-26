import { FormEvent, useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Save, Search, Trash2, Upload, X } from 'lucide-react';
import { isValidEmail } from '../../lib/format';
import { Customer } from '../../types';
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

interface CustomersViewProps {
  customers: Customer[];
  onAddCustomer: (name: string, email: string, phone: string) => Promise<boolean>;
  onUpdateCustomer: (
    id: number,
    name: string,
    email: string,
    phone: string,
  ) => Promise<boolean>;
  onDeleteCustomer: (id: number) => Promise<void>;
  onBulkDeleteCustomers?: (ids: number[]) => Promise<boolean>;
  onOpenImport?: () => void;
  onInspectCustomer?: (id: number) => void;
}

export function CustomersView({
  customers,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onBulkDeleteCustomers,
  onOpenImport,
  onInspectCustomer,
}: CustomersViewProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        String(c.id) === q ||
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q),
    );
  }, [customers, query]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setEmail('');
    setPhone('');
    setFormError(null);
  };

  const handleEdit = (c: Customer) => {
    setEditingId(c.id);
    setName(c.name);
    setEmail(c.email);
    setPhone(c.phone);
    setFormError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Enter a customer name before saving.');
      return;
    }
    if (!isValidEmail(email)) {
      setFormError('Enter a valid email address (or leave it blank).');
      return;
    }
    setFormError(null);
    const ok =
      editingId !== null
        ? await onUpdateCustomer(editingId, name, email, phone)
        : await onAddCustomer(name, email, phone);
    if (ok) {
      resetForm();
    }
  };

  const visibleIds = filtered.map((c) => c.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id],
    );
  };

  const handleBulkDelete = async () => {
    if (!onBulkDeleteCustomers || !selectedIds.length) return;
    const ok = await onBulkDeleteCustomers(selectedIds);
    if (ok) {
      if (editingId !== null && selectedIds.includes(editingId)) resetForm();
      setSelectedIds([]);
    }
  };

  return (
    <div className="space-y-6">
      <Panel
        title={editingId !== null ? `Edit customer #${editingId}` : 'Add customer'}
        subtitle={
          editingId !== null
            ? 'Modify account details and save to the server'
            : 'Create a new account record for deals and quotes'
        }
        action={
          <div className="flex items-center gap-2">
            {onOpenImport && editingId === null && (
              <button
                type="button"
                onClick={onOpenImport}
                className={btnSecondaryClass}
              >
                <Upload className="h-3.5 w-3.5" />
                Import CSV
              </button>
            )}
            {editingId !== null && (
              <button
                type="button"
                onClick={resetForm}
                className={btnSecondaryClass}
              >
                Cancel edit
              </button>
            )}
          </div>
        }
      >
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 items-end"
        >
          <Field label="Name" htmlFor="customer-name" className="lg:col-span-4">
            <input
              id="customer-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Acme Supply Co."
              className={inputClass}
            />
          </Field>
          <Field label="Email" htmlFor="customer-email" className="lg:col-span-3">
            <input
              id="customer-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="orders@acme.example"
              className={inputClass}
            />
          </Field>
          <Field label="Phone" htmlFor="customer-phone" className="lg:col-span-3">
            <input
              id="customer-phone"
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="555-0199"
              className={inputClass}
            />
          </Field>
          <div className="lg:col-span-2">
            <button type="submit" className={`${btnPrimaryClass} w-full`}>
              {editingId !== null ? (
                <>
                  <Save className="h-4 w-4" />
                  Save changes
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Add customer
                </>
              )}
            </button>
          </div>
        </form>
        {formError && (
          <p role="alert" className="mt-3 text-xs font-medium text-danger">
            {formError}
          </p>
        )}
      </Panel>

      <Panel
        title="Customer directory"
        subtitle={`Showing ${filtered.length} of ${customers.length} accounts`}
        padded={false}
        action={
          <div className="relative w-64 max-w-full">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by ID, name, or email"
              aria-label="Find customer by ID or name"
              className={`${inputClass} pl-8 pr-8 py-1.5`}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        }
      >
        {selectedIds.length > 0 && onBulkDeleteCustomers && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-accent-soft/60 px-5 py-2.5 text-xs">
            <span className="font-medium text-ink">
              {selectedIds.length} customer{selectedIds.length === 1 ? '' : 's'} selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className={btnSecondaryClass}
              >
                Clear selection
              </button>
              <button
                type="button"
                onClick={() => void handleBulkDelete()}
                className={`${btnGhostDangerClass} border border-danger/30 bg-danger-soft text-danger`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete selected
              </button>
            </div>
          </div>
        )}
        {filtered.length ? (
          <div className="overflow-x-auto px-5 pb-3 pt-2">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  {onBulkDeleteCustomers && (
                    <th className={`${tableHeadClass} w-10`}>
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        aria-label="Select all visible customers"
                        className="h-3.5 w-3.5 accent-[#0b6e55] cursor-pointer"
                      />
                    </th>
                  )}
                  <th className={`${tableHeadClass} w-20`}>ID</th>
                  <th className={tableHeadClass}>Name</th>
                  <th className={tableHeadClass}>Email</th>
                  <th className={tableHeadClass}>Phone</th>
                  <th className={`${tableHeadClass} w-52 text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-subtle/60">
                    {onBulkDeleteCustomers && (
                      <td className={tableCellClass}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(c.id)}
                          onChange={() => toggleSelect(c.id)}
                          aria-label={`Select ${c.name}`}
                          className="h-3.5 w-3.5 accent-[#0b6e55] cursor-pointer"
                        />
                      </td>
                    )}
                    <td
                      className={`${tableCellClass} font-numeric text-xs text-ink-muted`}
                    >
                      {c.id}
                    </td>
                    <td className={`${tableCellClass} font-medium text-ink`}>
                      {onInspectCustomer ? (
                        <button
                          type="button"
                          onClick={() => onInspectCustomer(c.id)}
                          className="text-left font-medium text-ink hover:text-accent hover:underline cursor-pointer"
                        >
                          {c.name}
                        </button>
                      ) : (
                        c.name
                      )}
                    </td>
                    <td className={`${tableCellClass} text-ink-secondary`}>
                      {c.email || '—'}
                    </td>
                    <td
                      className={`${tableCellClass} font-numeric text-xs text-ink-secondary`}
                    >
                      {c.phone || '—'}
                    </td>
                    <td className={`${tableCellClass} text-right`}>
                      <div className="inline-flex items-center gap-1">
                        {onInspectCustomer && (
                          <button
                            type="button"
                            onClick={() => onInspectCustomer(c.id)}
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleEdit(c)}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingId === c.id) resetForm();
                            void onDeleteCustomer(c.id);
                          }}
                          className={btnGhostDangerClass}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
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
            title={query ? 'No matching customers' : 'No customers yet'}
            description={
              query
                ? `No account matched "${query}". Try searching by numeric ID or a shorter name.`
                : 'Add your first customer account above to link deals and quotes.'
            }
          />
        )}
      </Panel>
    </div>
  );
}
