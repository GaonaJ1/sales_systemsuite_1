import { FormEvent, useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ActivityEntry, Customer, FollowUpNote } from '../../types';
import {
  btnGhostDangerClass,
  btnPrimaryClass,
  btnSecondaryClass,
  EmptyState,
  Field,
  inputClass,
  Panel,
  selectClass,
} from '../ui';

interface ActivityViewProps {
  customers: Customer[];
  notes: FollowUpNote[];
  activity: ActivityEntry[];
  customerName: (id: number) => string;
  onAddNote: (
    customerId: number | null,
    title: string,
    dueDate: string,
  ) => Promise<boolean>;
  onToggleNote: (id: number, done: boolean) => Promise<void>;
  onUpdateNote?: (
    id: number,
    patch: { title?: string; dueDate?: string; customerId?: number | null },
  ) => Promise<boolean>;
  onDeleteNote: (id: number) => Promise<void>;
}

function offsetDate(days: number): string {
  return new Date(Date.now() + 86400000 * days).toISOString().slice(0, 10);
}

export function ActivityView({
  customers,
  notes,
  activity,
  customerName,
  onAddNote,
  onToggleNote,
  onUpdateNote,
  onDeleteNote,
}: ActivityViewProps) {
  const [title, setTitle] = useState('');
  const [customerId, setCustomerId] = useState<string>('');
  const [dueDate, setDueDate] = useState('');
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDue, setEditDue] = useState('');

  const filteredNotes = useMemo(() => {
    if (filter === 'open') return notes.filter((n) => !n.done);
    if (filter === 'done') return notes.filter((n) => n.done);
    return notes;
  }, [notes, filter]);

  const openCount = notes.filter((n) => !n.done).length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onAddNote(
      customerId ? Number(customerId) : null,
      title,
      dueDate,
    );
    if (ok) {
      setTitle('');
      setDueDate('');
      setCustomerId('');
    }
  };

  return (
    <div className="space-y-6">
      <Panel
        title="Add follow-up task"
        subtitle="Schedule reminders linked to any customer account — saved directly on the server"
      >
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 items-end"
        >
          <Field label="Task" htmlFor="note-title" className="lg:col-span-5">
            <input
              id="note-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Call purchasing lead about updated quote"
              className={inputClass}
            />
          </Field>
          <Field label="Customer (optional)" htmlFor="note-customer" className="lg:col-span-3">
            <select
              id="note-customer"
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
          <Field label="Due date" htmlFor="note-due" className="lg:col-span-2">
            <input
              id="note-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={`${inputClass} font-numeric`}
            />
          </Field>
          <div className="lg:col-span-2">
            <button type="submit" className={`${btnPrimaryClass} w-full`}>
              <Plus className="h-4 w-4" />
              Add task
            </button>
          </div>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-ink-muted mr-1">Quick due date:</span>
          {(
            [
              ['Today', 0],
              ['+3 days', 3],
              ['+1 week', 7],
            ] as const
          ).map(([label, days]) => {
            const val = offsetDate(days);
            return (
              <button
                key={label}
                type="button"
                onClick={() => setDueDate(val)}
                className={`rounded border px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                  dueDate === val
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'
                }`}
              >
                {label}
              </button>
            );
          })}
          {dueDate && (
            <button
              type="button"
              onClick={() => setDueDate('')}
              className="ml-1 text-[11px] text-ink-muted hover:text-ink cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <Panel
          title="Follow-ups"
          subtitle={`${openCount} open · ${notes.length - openCount} completed`}
          className="lg:col-span-7"
          padded={false}
          action={
            <div className="flex items-center gap-0.5 rounded-md border border-line bg-surface-subtle p-0.5">
              {(['all', 'open', 'done'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilter(mode)}
                  className={`rounded px-2.5 py-1 text-xs font-medium capitalize cursor-pointer ${
                    filter === mode
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          }
        >
          {filteredNotes.length ? (
            <ul className="divide-y divide-line">
              {filteredNotes.map((note) => {
                const isEditing = editingId === note.id;
                return (
                  <li
                    key={note.id}
                    className="flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-surface-subtle/50"
                  >
                    {isEditing && onUpdateNote ? (
                      <form
                        className="flex flex-1 flex-wrap items-center gap-2"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const ok = await onUpdateNote(note.id, {
                            title: editTitle,
                            dueDate: editDue,
                          });
                          if (ok) setEditingId(null);
                        }}
                      >
                        <input
                          autoFocus
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className={`${inputClass} flex-1 min-w-[160px] py-1.5 text-sm`}
                        />
                        <input
                          type="date"
                          value={editDue}
                          onChange={(e) => setEditDue(e.target.value)}
                          className={`${inputClass} w-36 py-1.5 font-numeric text-xs`}
                        />
                        <button type="submit" className={btnPrimaryClass}>
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className={btnSecondaryClass}
                          aria-label="Cancel edit"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => onToggleNote(note.id, !note.done)}
                            aria-label={
                              note.done ? 'Mark task open' : 'Mark task complete'
                            }
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border cursor-pointer ${
                              note.done
                                ? 'border-accent bg-accent text-accent-ink'
                                : 'border-line-strong bg-surface text-transparent hover:border-accent'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <div className="min-w-0">
                            <p
                              className={`text-sm leading-snug ${
                                note.done
                                  ? 'text-ink-muted line-through'
                                  : 'font-medium text-ink'
                              }`}
                            >
                              {note.title}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                              <span>
                                {note.customerId !== null
                                  ? customerName(note.customerId)
                                  : 'General'}
                              </span>
                              {note.dueDate && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-numeric">
                                    Due {note.dueDate}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {onUpdateNote && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(note.id);
                                setEditTitle(note.title);
                                setEditDue(note.dueDate);
                              }}
                              aria-label="Edit follow-up"
                              className="rounded-md p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteNote(note.id)}
                            aria-label="Delete follow-up"
                            className={btnGhostDangerClass}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              title="No follow-ups here"
              description="Create a task above to track customer outreach and closing checklists."
            />
          )}
        </Panel>

        <Panel
          title="Server activity log"
          subtitle={`Latest ${activity.length} persisted events`}
          className="lg:col-span-5"
          padded={false}
        >
          {activity.length ? (
            <ul className="max-h-[480px] divide-y divide-line overflow-y-auto">
              {activity.map((entry) => (
                <li
                  key={entry.id}
                  className="px-5 py-3 text-sm"
                >
                  <div className="font-medium text-ink leading-snug">
                    {entry.label}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-muted">
                    <span>{entry.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-numeric">{entry.at}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No events recorded"
              description="Actions performed across the workspace are automatically logged by the server."
            />
          )}
        </Panel>
      </div>
    </div>
  );
}
