import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Calculator, Download, Plus, Save, Trash2 } from 'lucide-react';
import { formatMoney } from '../../lib/format';
import {
  AccountabilityGoals,
  CHECKIN_STATUSES,
  CheckInStatus,
  SalesDB,
} from '../../types';
import {
  btnGhostDangerClass,
  btnPrimaryClass,
  btnSecondaryClass,
  Field,
  inputClass,
  selectClass,
} from '../ui';
import { SlideDrawer } from './ModalWindow';

interface AccountabilityDrawerProps {
  open: boolean;
  onClose: () => void;
  db: SalesDB;
  onSaveGoals: (goals: AccountabilityGoals) => Promise<boolean>;
  onAddCheckIn: (payload: {
    rep: string;
    status: CheckInStatus;
    calls: number;
    committed: number;
    note: string;
  }) => Promise<boolean>;
  onDeleteCheckIn: (id: number) => Promise<void>;
  onOpenSalesMath: () => void;
  onOpenActivity: () => void;
}

const STATUS_COLOR: Record<CheckInStatus, string> = {
  Ahead: 'text-accent',
  'On track': 'text-ink-secondary',
  'At risk': 'text-warn',
  Blocked: 'text-danger',
};

export function AccountabilityDrawer({
  open,
  onClose,
  db,
  onSaveGoals,
  onAddCheckIn,
  onDeleteCheckIn,
  onOpenSalesMath,
  onOpenActivity,
}: AccountabilityDrawerProps) {
  const [periodLabel, setPeriodLabel] = useState(db.goals.periodLabel);
  const [revenueQuota, setRevenueQuota] = useState(String(db.goals.revenueQuota));
  const [dealsTarget, setDealsTarget] = useState(String(db.goals.dealsTarget));
  const [tasksTarget, setTasksTarget] = useState(String(db.goals.tasksTarget));
  const [daysLeft, setDaysLeft] = useState(String(db.goals.daysLeft));
  const [editingGoals, setEditingGoals] = useState(false);

  const [rep, setRep] = useState('');
  const [status, setStatus] = useState<CheckInStatus>('On track');
  const [calls, setCalls] = useState('10');
  const [committed, setCommitted] = useState('0');
  const [note, setNote] = useState('');

  useEffect(() => {
    setPeriodLabel(db.goals.periodLabel);
    setRevenueQuota(String(db.goals.revenueQuota));
    setDealsTarget(String(db.goals.dealsTarget));
    setTasksTarget(String(db.goals.tasksTarget));
    setDaysLeft(String(db.goals.daysLeft));
  }, [db.goals]);

  const metrics = useMemo(() => {
    const wonRevenue = db.deals
      .filter((d) => d.stage === 'Won')
      .reduce((s, d) => s + d.value, 0);
    const wonDeals = db.deals.filter((d) => d.stage === 'Won').length;
    const completedTasks = db.notes.filter((n) => n.done).length;
    const today = new Date().toISOString().slice(0, 10);
    const overdueTasks = db.notes.filter(
      (n) => !n.done && n.dueDate && n.dueDate < today,
    ).length;
    const totalCalls = db.checkins.reduce((s, c) => s + c.calls, 0);
    const revPct = Math.min(100, (wonRevenue / Math.max(1, db.goals.revenueQuota)) * 100);
    const dealPct = Math.min(100, (wonDeals / Math.max(1, db.goals.dealsTarget)) * 100);
    const taskPct = Math.min(100, (completedTasks / Math.max(1, db.goals.tasksTarget)) * 100);
    return {
      wonRevenue,
      wonDeals,
      completedTasks,
      overdueTasks,
      totalCalls,
      revPct,
      dealPct,
      taskPct,
    };
  }, [db.deals, db.notes, db.goals, db.checkins]);

  const handleSaveGoals = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onSaveGoals({
      periodLabel: periodLabel.trim() || 'Current month',
      revenueQuota: Number(revenueQuota),
      dealsTarget: Number(dealsTarget),
      tasksTarget: Number(tasksTarget),
      daysLeft: Number(daysLeft),
    });
    if (ok) setEditingGoals(false);
  };

  const handleLogCheckIn = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onAddCheckIn({
      rep,
      status,
      calls: Number(calls),
      committed: Number(committed),
      note,
    });
    if (ok) {
      setNote('');
      setCommitted('0');
      setCalls('10');
    }
  };

  return (
    <SlideDrawer
      open={open}
      onClose={onClose}
      title="Accountability & Quota"
      subtitle={`${db.goals.periodLabel} · ${db.goals.daysLeft} day${db.goals.daysLeft === 1 ? '' : 's'} remaining`}
      widthClass="max-w-xl"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSalesMath();
              }}
              className={btnSecondaryClass}
            >
              <Calculator className="h-3.5 w-3.5" />
              Open Sales Math
            </button>
            <a
              href="/api/accountability/export.csv"
              download="sales-accountability.csv"
              className={btnSecondaryClass}
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
          </div>
          <button
            type="button"
            onClick={() => setEditingGoals((v) => !v)}
            className="text-xs font-medium text-accent hover:underline cursor-pointer"
          >
            {editingGoals ? 'Cancel goal edit' : 'Edit targets'}
          </button>
        </div>

        {editingGoals && (
          <form
            onSubmit={(e) => void handleSaveGoals(e)}
            className="space-y-3 rounded-lg border border-line bg-surface-subtle/50 p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Period label" htmlFor="acc-period">
                <input
                  id="acc-period"
                  type="text"
                  value={periodLabel}
                  onChange={(e) => setPeriodLabel(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Days left" htmlFor="acc-days">
                <input
                  id="acc-days"
                  type="number"
                  min="1"
                  max="366"
                  step="1"
                  value={daysLeft}
                  onChange={(e) => setDaysLeft(e.target.value)}
                  className={`${inputClass} font-numeric`}
                />
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Revenue ($)" htmlFor="acc-rev">
                <input
                  id="acc-rev"
                  type="number"
                  min="1"
                  step="any"
                  value={revenueQuota}
                  onChange={(e) => setRevenueQuota(e.target.value)}
                  className={`${inputClass} font-numeric`}
                />
              </Field>
              <Field label="Won deals" htmlFor="acc-deals">
                <input
                  id="acc-deals"
                  type="number"
                  min="1"
                  step="1"
                  value={dealsTarget}
                  onChange={(e) => setDealsTarget(e.target.value)}
                  className={`${inputClass} font-numeric`}
                />
              </Field>
              <Field label="Follow-ups" htmlFor="acc-tasks">
                <input
                  id="acc-tasks"
                  type="number"
                  min="1"
                  step="1"
                  value={tasksTarget}
                  onChange={(e) => setTasksTarget(e.target.value)}
                  className={`${inputClass} font-numeric`}
                />
              </Field>
            </div>
            <div className="flex justify-end">
              <button type="submit" className={btnPrimaryClass}>
                <Save className="h-3.5 w-3.5" />
                Save targets
              </button>
            </div>
          </form>
        )}

        <div className="space-y-4 rounded-lg border border-line p-4">
          <div className="text-xs font-semibold text-ink-secondary">
            Live target attainment
          </div>
          <div className="space-y-3">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-ink">Revenue quota</span>
                <span className="font-numeric text-ink-secondary">
                  {formatMoney(metrics.wonRevenue)} / {formatMoney(db.goals.revenueQuota)} ({metrics.revPct.toFixed(0)}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-sm bg-surface-subtle">
                <div className="h-full bg-accent transition-all duration-300" style={{ width: `${metrics.revPct}%` }} />
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-ink">Closed-won deals</span>
                <span className="font-numeric text-ink-secondary">
                  {metrics.wonDeals} / {db.goals.dealsTarget} ({metrics.dealPct.toFixed(0)}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-sm bg-surface-subtle">
                <div className="h-full bg-[#2e9e7e] transition-all duration-300" style={{ width: `${metrics.dealPct}%` }} />
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-ink">Completed follow-ups</span>
                <span className="font-numeric text-ink-secondary">
                  {metrics.completedTasks} / {db.goals.tasksTarget} ({metrics.taskPct.toFixed(0)}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-sm bg-surface-subtle">
                <div className="h-full bg-[#6bb89f] transition-all duration-300" style={{ width: `${metrics.taskPct}%` }} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs">
            <span className={metrics.overdueTasks > 0 ? 'font-medium text-warn' : 'text-ink-muted'}>
              {metrics.overdueTasks} overdue follow-up{metrics.overdueTasks === 1 ? '' : 's'}
            </span>
            <span className="font-numeric text-ink-muted">
              {metrics.totalCalls} logged outreach calls
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenActivity();
              }}
              className="font-medium text-accent hover:underline cursor-pointer"
            >
              Open tasks
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleLogCheckIn(e)}
          className="space-y-3 rounded-lg border border-line p-4"
        >
          <div className="text-xs font-semibold text-ink-secondary">
            Log accountability check-in
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Rep name" htmlFor="ci-rep">
              <input
                id="ci-rep"
                type="text"
                value={rep}
                onChange={(e) => setRep(e.target.value)}
                placeholder="Jordan Ellis"
                className={inputClass}
              />
            </Field>
            <Field label="Status" htmlFor="ci-status">
              <select
                id="ci-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as CheckInStatus)}
                className={selectClass}
              >
                {CHECKIN_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Calls / outreach" htmlFor="ci-calls">
              <input
                id="ci-calls"
                type="number"
                min="0"
                step="1"
                value={calls}
                onChange={(e) => setCalls(e.target.value)}
                className={`${inputClass} font-numeric`}
              />
            </Field>
            <Field label="Committed ($)" htmlFor="ci-committed">
              <input
                id="ci-committed"
                type="number"
                min="0"
                step="any"
                value={committed}
                onChange={(e) => setCommitted(e.target.value)}
                className={`${inputClass} font-numeric`}
              />
            </Field>
          </div>
          <Field label="Commitments & blockers" htmlFor="ci-note">
            <textarea
              id="ci-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Next steps, quotes promised, or blockers needing help..."
              className={inputClass}
            />
          </Field>
          <div className="flex justify-end">
            <button type="submit" className={btnPrimaryClass}>
              <Plus className="h-4 w-4" />
              Log check-in
            </button>
          </div>
        </form>

        <div>
          <div className="mb-2 text-xs font-semibold text-ink-secondary">
            Check-in history ({db.checkins.length})
          </div>
          {db.checkins.length ? (
            <ul className="divide-y divide-line rounded-lg border border-line">
              {db.checkins.map((entry) => (
                <li key={entry.id} className="px-4 py-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className="font-semibold text-ink">{entry.rep}</span>
                        <span className={`font-medium ${STATUS_COLOR[entry.status]}`}>
                          {entry.status}
                        </span>
                        <span className="font-numeric text-ink-muted">
                          {entry.calls} calls
                        </span>
                        {entry.committed > 0 && (
                          <span className="font-numeric text-ink-muted">
                            {formatMoney(entry.committed)} committed
                          </span>
                        )}
                      </div>
                      {entry.note && (
                        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                          {entry.note}
                        </p>
                      )}
                      <div className="mt-1 font-numeric text-[11px] text-ink-muted">
                        {entry.at}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteCheckIn(entry.id)}
                      aria-label={`Delete check-in by ${entry.rep}`}
                      className={btnGhostDangerClass}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-ink-muted">
              No check-ins logged yet. Record your first update above.
            </p>
          )}
        </div>
      </div>
    </SlideDrawer>
  );
}
