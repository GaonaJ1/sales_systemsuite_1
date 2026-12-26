import { FormEvent, useState } from 'react';
import { Check, Mail, Phone, Plus, Trash2 } from 'lucide-react';
import { formatMoney } from '../../lib/format';
import { Customer, Deal, FollowUpNote, Quote } from '../../types';
import { btnGhostDangerClass, btnPrimaryClass, btnSecondaryClass, inputClass } from '../ui';
import { ModalWindow } from './ModalWindow';

interface CustomerDetailModalProps {
  customer: Customer | null;
  deals: Deal[];
  quotes: Quote[];
  notes: FollowUpNote[];
  onClose: () => void;
  onAddNote: (customerId: number | null, title: string, dueDate: string) => Promise<boolean>;
  onToggleNote: (id: number, done: boolean) => Promise<void>;
  onDeleteNote: (id: number) => Promise<void>;
  onDeleteCustomer: (id: number) => Promise<void>;
}

export function CustomerDetailModal({
  customer,
  deals,
  quotes,
  notes,
  onClose,
  onAddNote,
  onToggleNote,
  onDeleteNote,
  onDeleteCustomer,
}: CustomerDetailModalProps) {
  const [newTask, setNewTask] = useState('');
  const [newDue, setNewDue] = useState('');

  if (!customer) return null;

  const custDeals = deals.filter((d) => d.customer === customer.id);
  const custQuotes = quotes.filter((q) => q.customer === customer.id);
  const custNotes = notes.filter((n) => n.customerId === customer.id);
  const wonTotal = custDeals
    .filter((d) => d.stage === 'Won')
    .reduce((s, d) => s + d.value, 0);
  const openTotal = custDeals
    .filter((d) => d.stage !== 'Won' && d.stage !== 'Lost')
    .reduce((s, d) => s + d.value, 0);
  const quotedTotal = custQuotes.reduce((s, q) => s + q.total, 0);

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (await onAddNote(customer.id, newTask, newDue)) {
      setNewTask('');
      setNewDue('');
    }
  };

  return (
    <ModalWindow
      open
      onClose={onClose}
      title={customer.name}
      subtitle={`Account #${customer.id}`}
      size="lg"
      footer={
        <>
          <button
            type="button"
            onClick={() => {
              void onDeleteCustomer(customer.id);
              onClose();
            }}
            className={btnGhostDangerClass}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete account
          </button>
          <button type="button" onClick={onClose} className={btnSecondaryClass}>
            Close
          </button>
        </>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-secondary">
          <span className="inline-flex items-center gap-2">
            <Mail className="h-4 w-4 text-ink-muted" />
            {customer.email || 'No email saved'}
          </span>
          <span className="inline-flex items-center gap-2 font-numeric">
            <Phone className="h-4 w-4 text-ink-muted" />
            {customer.phone || 'No phone saved'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
            <div className="text-xs text-ink-muted">Won revenue</div>
            <div className="mt-1 font-numeric text-lg font-semibold text-accent">
              {formatMoney(wonTotal)}
            </div>
          </div>
          <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
            <div className="text-xs text-ink-muted">Open pipeline</div>
            <div className="mt-1 font-numeric text-lg font-semibold text-ink">
              {formatMoney(openTotal)}
            </div>
          </div>
          <div className="rounded-md border border-line bg-surface-subtle/60 px-4 py-3">
            <div className="text-xs text-ink-muted">Quoted total</div>
            <div className="mt-1 font-numeric text-lg font-semibold text-ink">
              {formatMoney(quotedTotal)}
            </div>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold text-ink-secondary">
            Deals ({custDeals.length})
          </h3>
          {custDeals.length ? (
            <ul className="divide-y divide-line rounded-md border border-line">
              {custDeals.map((d) => (
                <li
                  key={d.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <span className="min-w-0 truncate font-medium text-ink">
                    {d.title}
                  </span>
                  <span className="flex shrink-0 items-center gap-3 text-xs">
                    <span className="text-ink-muted">{d.stage}</span>
                    <span className="font-numeric font-medium text-ink">
                      {formatMoney(d.value)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-ink-muted">No deals linked to this account yet.</p>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold text-ink-secondary">
            Saved quotes ({custQuotes.length})
          </h3>
          {custQuotes.length ? (
            <ul className="divide-y divide-line rounded-md border border-line">
              {custQuotes.map((q) => (
                <li
                  key={q.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <span className="font-numeric text-xs text-ink-muted">
                    Quote #{q.id} · {q.date}
                  </span>
                  <span className="font-numeric font-medium text-ink">
                    {formatMoney(q.total)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-ink-muted">No quotes saved for this account.</p>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold text-ink-secondary">
            Follow-up tasks ({custNotes.length})
          </h3>
          <form onSubmit={handleAddTask} className="mb-3 flex flex-wrap gap-2">
            <input
              type="text"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="Add follow-up reminder..."
              className={`${inputClass} flex-1 min-w-[180px]`}
            />
            <input
              type="date"
              value={newDue}
              onChange={(e) => setNewDue(e.target.value)}
              className={`${inputClass} w-40 font-numeric`}
            />
            <button type="submit" className={btnPrimaryClass}>
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>
          {custNotes.length ? (
            <ul className="divide-y divide-line rounded-md border border-line">
              {custNotes.map((note) => (
                <li
                  key={note.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => void onToggleNote(note.id, !note.done)}
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border cursor-pointer ${
                        note.done
                          ? 'border-accent bg-accent text-accent-ink'
                          : 'border-line-strong bg-surface text-transparent'
                      }`}
                      aria-label={note.done ? 'Reopen task' : 'Complete task'}
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    <span
                      className={`truncate ${
                        note.done ? 'text-ink-muted line-through' : 'text-ink'
                      }`}
                    >
                      {note.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {note.dueDate && (
                      <span className="font-numeric text-xs text-ink-muted">
                        {note.dueDate}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void onDeleteNote(note.id)}
                      className={btnGhostDangerClass}
                      aria-label="Delete task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-ink-muted">No follow-ups scheduled.</p>
          )}
        </div>
      </div>
    </ModalWindow>
  );
}
