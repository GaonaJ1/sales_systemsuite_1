import { FormEvent, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { Customer, Deal, Stage, STAGES } from '../../types';
import { btnPrimaryClass, btnSecondaryClass, Field, inputClass, selectClass } from '../ui';
import { ModalWindow } from './ModalWindow';

interface DealEditModalProps {
  deal: Deal | null;
  customers: Customer[];
  onClose: () => void;
  onSave: (
    id: number,
    customerId: number,
    title: string,
    value: number,
    stage: Stage,
  ) => Promise<boolean>;
}

export function DealEditModal({
  deal,
  customers,
  onClose,
  onSave,
}: DealEditModalProps) {
  const [customerId, setCustomerId] = useState('');
  const [title, setTitle] = useState('');
  const [value, setValue] = useState('');
  const [stage, setStage] = useState<Stage>('Lead');

  useEffect(() => {
    if (!deal) return;
    setCustomerId(String(deal.customer));
    setTitle(deal.title);
    setValue(String(deal.value));
    setStage(deal.stage);
  }, [deal]);

  if (!deal) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onSave(deal.id, Number(customerId), title, Number(value), stage);
    if (ok) onClose();
  };

  return (
    <ModalWindow
      open
      onClose={onClose}
      title={`Edit deal #${deal.id}`}
      subtitle="Modify account, title, value, or pipeline stage"
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Deal title" htmlFor="edit-deal-title">
          <input
            id="edit-deal-title"
            autoFocus
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Customer" htmlFor="edit-deal-customer">
          <select
            id="edit-deal-customer"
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
          <Field label="Value ($)" htmlFor="edit-deal-value">
            <input
              id="edit-deal-value"
              type="number"
              min="0"
              step="any"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className={`${inputClass} font-numeric`}
            />
          </Field>
          <Field label="Stage" htmlFor="edit-deal-stage">
            <select
              id="edit-deal-stage"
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
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
          <button type="button" onClick={onClose} className={btnSecondaryClass}>
            Cancel
          </button>
          <button type="submit" className={btnPrimaryClass}>
            <Save className="h-4 w-4" />
            Save changes
          </button>
        </div>
      </form>
    </ModalWindow>
  );
}
