import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { formatCompactMoney, formatMoney } from '../../lib/format';
import { Customer, Deal, Stage, STAGES } from '../../types';
import { PipelineFunnel } from '../Charts';
import {
  btnGhostDangerClass,
  btnPrimaryClass,
  Field,
  inputClass,
  Panel,
  selectClass,
} from '../ui';

interface PipelineViewProps {
  customers: Customer[];
  deals: Deal[];
  customerName: (id: number) => string;
  onAddDeal: (
    customerId: number,
    title: string,
    value: number,
    stage?: Stage,
  ) => Promise<boolean>;
  onMoveDeal: (id: number, stage: Stage) => Promise<void>;
  onDeleteDeal: (id: number) => Promise<void>;
  onEditDeal?: (deal: Deal) => void;
}

export function PipelineView({
  customers,
  deals,
  customerName,
  onAddDeal,
  onMoveDeal,
  onDeleteDeal,
  onEditDeal,
}: PipelineViewProps) {
  const [customerId, setCustomerId] = useState<string>(
    customers[0] ? String(customers[0].id) : '',
  );
  const [title, setTitle] = useState('');
  const [value, setValue] = useState('');
  const [stage, setStage] = useState<Stage>('Lead');
  const [query, setQuery] = useState('');
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOverStage, setDragOverStage] = useState<Stage | null>(null);

  const [quickStage, setQuickStage] = useState<Stage | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickValue, setQuickValue] = useState('');

  useEffect(() => {
    if (!customers.some((c) => String(c.id) === customerId)) {
      setCustomerId(customers[0] ? String(customers[0].id) : '');
    }
  }, [customers, customerId]);

  const filteredDeals = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return deals;
    return deals.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        customerName(d.customer).toLowerCase().includes(q),
    );
  }, [deals, query, customerName]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (await onAddDeal(Number(customerId), title, Number(value), stage)) {
      setTitle('');
      setValue('');
      setStage('Lead');
    }
  };

  const handleQuickAdd = async (e: FormEvent, targetStage: Stage) => {
    e.preventDefault();
    if (!customers[0]) return;
    if (
      await onAddDeal(
        Number(customerId || customers[0].id),
        quickTitle,
        Number(quickValue),
        targetStage,
      )
    ) {
      setQuickTitle('');
      setQuickValue('');
      setQuickStage(null);
    }
  };

  const funnelItems = STAGES.map((st) => {
    const matching = filteredDeals.filter((d) => d.stage === st);
    return {
      stage: st,
      value: matching.reduce((sum, d) => sum + d.value, 0),
      count: matching.length,
    };
  });

  return (
    <div className="space-y-6">
      <Panel
        title="Add deal"
        subtitle="Create an opportunity in any stage. Drag cards, use selectors, or click Edit to update details."
      >
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 items-end"
        >
          <Field label="Customer" htmlFor="deal-customer" className="lg:col-span-3">
            <select
              id="deal-customer"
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
          <Field label="Deal name" htmlFor="deal-title" className="lg:col-span-3">
            <input
              id="deal-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Annual hardware refresh"
              className={inputClass}
            />
          </Field>
          <Field label="Value ($)" htmlFor="deal-value" className="lg:col-span-2">
            <input
              id="deal-value"
              type="number"
              min="0"
              step="any"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="12500"
              className={`${inputClass} font-numeric`}
            />
          </Field>
          <Field label="Initial stage" htmlFor="deal-stage" className="lg:col-span-2">
            <select
              id="deal-stage"
              value={stage}
              onChange={(e) => setStage(e.target.value as Stage)}
              className={selectClass}
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={!customers.length}
              className={`${btnPrimaryClass} w-full`}
            >
              <Plus className="h-4 w-4" />
              Add deal
            </button>
          </div>
        </form>
      </Panel>

      <Panel
        title="Stage funnel overview"
        subtitle="Proportional value across active and closed-won stages"
        action={
          <div className="relative w-60 max-w-full">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter deals or accounts"
              aria-label="Filter deals"
              className={`${inputClass} pl-8 pr-8 py-1.5`}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        }
      >
        <PipelineFunnel items={funnelItems} />
      </Panel>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5 items-start">
        {STAGES.map((colStage) => {
          const columnDeals = filteredDeals.filter((d) => d.stage === colStage);
          const stageTotal = columnDeals.reduce((sum, d) => sum + d.value, 0);
          const isOver = dragOverStage === colStage;

          return (
            <section
              key={colStage}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverStage(colStage);
              }}
              onDragLeave={() => {
                setDragOverStage((prev) => (prev === colStage ? null : prev));
              }}
              onDrop={(e) => {
                e.preventDefault();
                const idRaw = e.dataTransfer.getData('text/plain');
                const droppedId = Number(idRaw || draggingId);
                if (Number.isFinite(droppedId) && droppedId > 0) {
                  void onMoveDeal(droppedId, colStage);
                }
                setDraggingId(null);
                setDragOverStage(null);
              }}
              className={`rounded-lg border transition-colors ${
                isOver
                  ? 'border-accent bg-accent-soft/50'
                  : 'border-line bg-surface-subtle/60'
              }`}
            >
              <div className="border-b border-line px-3.5 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">{colStage}</h3>
                  <div className="flex items-center gap-1.5">
                    <span className="font-numeric text-xs text-ink-muted">
                      {columnDeals.length}
                    </span>
                    {customers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickStage(quickStage === colStage ? null : colStage);
                          setQuickTitle('');
                          setQuickValue('');
                        }}
                        aria-label={`Quick add deal to ${colStage}`}
                        className="rounded p-0.5 text-ink-muted hover:bg-surface hover:text-ink cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-0.5 font-numeric text-xs font-medium text-ink-secondary">
                  {formatCompactMoney(stageTotal)}
                </div>
              </div>

              {quickStage === colStage && (
                <form
                  onSubmit={(e) => void handleQuickAdd(e, colStage)}
                  className="border-b border-line bg-surface p-2.5 space-y-2"
                >
                  <input
                    autoFocus
                    type="text"
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    placeholder="Deal title..."
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={quickValue}
                      onChange={(e) => setQuickValue(e.target.value)}
                      placeholder="$ Value"
                      className={`${inputClass} py-1.5 text-xs font-numeric`}
                    />
                    <button
                      type="submit"
                      className="rounded-md bg-accent px-2.5 py-1.5 text-xs font-medium text-accent-ink hover:bg-accent-hover cursor-pointer shrink-0"
                    >
                      Add
                    </button>
                  </div>
                </form>
              )}

              <div className="min-h-[160px] divide-y divide-line p-2">
                {columnDeals.length ? (
                  columnDeals.map((deal) => (
                    <article
                      key={deal.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggingId(deal.id);
                        e.dataTransfer.setData('text/plain', String(deal.id));
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDragOverStage(null);
                      }}
                      className={`my-1.5 rounded-md bg-surface px-3 py-3 border border-line cursor-grab active:cursor-grabbing ${
                        draggingId === deal.id ? 'opacity-50' : 'opacity-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-semibold leading-snug text-ink">
                          {deal.title}
                        </div>
                        {onEditDeal && (
                          <button
                            type="button"
                            onClick={() => onEditDeal(deal)}
                            aria-label={`Edit ${deal.title}`}
                            className="rounded p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer shrink-0"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-ink-muted truncate">
                        {customerName(deal.customer)}
                      </div>
                      <div className="mt-2 font-numeric text-sm font-semibold text-ink">
                        {formatMoney(deal.value)}
                      </div>

                      <div className="mt-3 flex items-center gap-1.5">
                        <select
                          aria-label={`Stage for ${deal.title}`}
                          value={deal.stage}
                          onChange={(e) =>
                            void onMoveDeal(deal.id, e.target.value as Stage)
                          }
                          className="min-w-0 flex-1 rounded-md border border-line bg-surface px-2 py-1 text-xs text-ink hover:border-line-strong focus:border-accent focus:outline-none cursor-pointer"
                        >
                          {STAGES.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void onDeleteDeal(deal.id)}
                          aria-label={`Delete ${deal.title}`}
                          className={btnGhostDangerClass}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  ))
                ) : (
                  <div className="flex h-36 items-center justify-center px-3 text-center text-xs text-ink-muted">
                    {query ? 'No matches' : 'Drop a deal here'}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
