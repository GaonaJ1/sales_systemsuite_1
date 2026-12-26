import { FormEvent, useState } from 'react';
import { ArrowRight, Plus, Undo2 } from 'lucide-react';
import { formatMoney } from '../../lib/format';
import { HistoryEntry, Prospect } from '../../types';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  EmptyState,
  Field,
  inputClass,
  Panel,
} from '../ui';

interface LeadsViewProps {
  leads: string[];
  prospects: Prospect[];
  history: HistoryEntry[];
  onAddLead: (name: string) => Promise<boolean>;
  onAddLeadsBulk?: (names: string[]) => Promise<boolean>;
  onProcessNextLead: () => Promise<void>;
  onAddProspect: (name: string, value: number) => Promise<boolean>;
  onProcessNextProspect: () => Promise<void>;
  onUndo: () => Promise<void>;
}

export function LeadsView({
  leads,
  prospects,
  history,
  onAddLead,
  onAddLeadsBulk,
  onProcessNextLead,
  onAddProspect,
  onProcessNextProspect,
  onUndo,
}: LeadsViewProps) {
  const [leadName, setLeadName] = useState('');
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [prospectName, setProspectName] = useState('');
  const [prospectValue, setProspectValue] = useState('');

  const submitLead = async (e: FormEvent) => {
    e.preventDefault();
    if (bulkMode && onAddLeadsBulk) {
      const names = bulkText
        .split(/[\r\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (await onAddLeadsBulk(names)) {
        setBulkText('');
        setBulkMode(false);
      }
      return;
    }
    if (await onAddLead(leadName)) setLeadName('');
  };

  const submitProspect = async (e: FormEvent) => {
    e.preventDefault();
    if (await onAddProspect(prospectName, Number(prospectValue))) {
      setProspectName('');
      setProspectValue('');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3 items-start">
      <Panel
        title="First in, first out"
        subtitle={`Lead queue · ${leads.length} waiting`}
        padded={false}
        action={
          onAddLeadsBulk ? (
            <button
              type="button"
              onClick={() => setBulkMode((v) => !v)}
              className="text-xs font-medium text-accent hover:underline cursor-pointer"
            >
              {bulkMode ? 'Single input' : 'Bulk paste'}
            </button>
          ) : undefined
        }
      >
        <div className="p-5 border-b border-line space-y-3">
          <form onSubmit={submitLead} className="space-y-3">
            {bulkMode && onAddLeadsBulk ? (
              <Field label="Lead names (one per line or comma-separated)" htmlFor="lead-bulk">
                <textarea
                  id="lead-bulk"
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={'Jordan Ellis\nMaya Patel\nChris Navarro'}
                  className={`${inputClass} resize-y`}
                />
              </Field>
            ) : (
              <Field label="Lead name" htmlFor="lead-name">
                <input
                  id="lead-name"
                  type="text"
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="Jordan Ellis"
                  className={inputClass}
                />
              </Field>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={btnPrimaryClass}>
                <Plus className="h-4 w-4" />
                {bulkMode ? 'Queue batch' : 'Add lead'}
              </button>
              <button
                type="button"
                onClick={onProcessNextLead}
                disabled={!leads.length}
                className={btnSecondaryClass}
              >
                <ArrowRight className="h-4 w-4" />
                Process first
              </button>
            </div>
          </form>
        </div>
        {leads.length ? (
          <ol className="divide-y divide-line">
            {leads.map((name, idx) => (
              <li
                key={`${name}-${idx}`}
                className="flex items-center justify-between px-5 py-3 text-sm"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="font-numeric text-xs text-ink-muted w-5">
                    {idx + 1}.
                  </span>
                  <span
                    className={`truncate ${
                      idx === 0 ? 'font-semibold text-ink' : 'text-ink-secondary'
                    }`}
                  >
                    {name}
                  </span>
                </span>
                {idx === 0 && (
                  <span className="text-xs font-medium text-accent shrink-0">
                    Next
                  </span>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <EmptyState
            title="Queue is clear"
            description="New inbound leads appear here in arrival order."
          />
        )}
      </Panel>

      <Panel
        title="Highest value first"
        subtitle={`Priority prospects · ${prospects.length} waiting`}
        padded={false}
      >
        <div className="p-5 border-b border-line space-y-3">
          <form onSubmit={submitProspect} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Prospect" htmlFor="prospect-name">
                <input
                  id="prospect-name"
                  type="text"
                  value={prospectName}
                  onChange={(e) => setProspectName(e.target.value)}
                  placeholder="Harbor Co."
                  className={inputClass}
                />
              </Field>
              <Field label="Deal value ($)" htmlFor="prospect-value">
                <input
                  id="prospect-value"
                  type="number"
                  min="1"
                  step="any"
                  value={prospectValue}
                  onChange={(e) => setProspectValue(e.target.value)}
                  placeholder="15000"
                  className={`${inputClass} font-numeric`}
                />
              </Field>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={btnPrimaryClass}>
                <Plus className="h-4 w-4" />
                Add prospect
              </button>
              <button
                type="button"
                onClick={onProcessNextProspect}
                disabled={!prospects.length}
                className={btnSecondaryClass}
              >
                <ArrowRight className="h-4 w-4" />
                Process top
              </button>
            </div>
          </form>
        </div>
        {prospects.length ? (
          <ol className="divide-y divide-line">
            {prospects.map((p, idx) => (
              <li
                key={`${p.name}-${p.value}-${idx}`}
                className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="font-numeric text-xs text-ink-muted w-5">
                    {idx + 1}.
                  </span>
                  <span
                    className={`truncate ${
                      idx === 0 ? 'font-semibold text-ink' : 'text-ink-secondary'
                    }`}
                  >
                    {p.name}
                  </span>
                </span>
                <span className="font-numeric text-xs font-medium text-ink shrink-0">
                  {formatMoney(p.value)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <EmptyState
            title="No priority prospects"
            description="Prospects are automatically ranked from highest to lowest deal value."
          />
        )}
      </Panel>

      <Panel
        title="Undo history"
        subtitle={`Last in, first out · ${history.length} of 30 snapshots`}
        padded={false}
        action={
          <button
            type="button"
            onClick={onUndo}
            disabled={!history.length}
            className={btnSecondaryClass}
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo last
          </button>
        }
      >
        {history.length ? (
          <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
            {history
              .slice()
              .reverse()
              .map((entry, idx) => (
                <li
                  key={`${entry.at}-${idx}`}
                  className="flex items-baseline justify-between gap-3 px-5 py-3 text-sm"
                >
                  <span
                    className={`truncate ${
                      idx === 0 ? 'font-medium text-ink' : 'text-ink-secondary'
                    }`}
                  >
                    {entry.label}
                  </span>
                  <span className="font-numeric text-xs text-ink-muted shrink-0">
                    {entry.at}
                  </span>
                </li>
              ))}
          </ul>
        ) : (
          <EmptyState
            title="No edits recorded yet"
            description="Every customer, product, deal, quote, queue, and device action saves a reversible snapshot."
          />
        )}
      </Panel>
    </div>
  );
}
