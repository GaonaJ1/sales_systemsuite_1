import React from 'react';

export const inputClass =
  'w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted hover:border-line-strong focus:border-accent focus:outline-none';

export const selectClass =
  'w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink hover:border-line-strong focus:border-accent focus:outline-none cursor-pointer';

export const btnPrimaryClass =
  'inline-flex items-center justify-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer';

export const btnSecondaryClass =
  'inline-flex items-center justify-center gap-2 rounded-md border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-subtle hover:border-line-strong disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer';

export const btnGhostDangerClass =
  'inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:bg-danger-soft hover:text-danger whitespace-nowrap shrink-0 cursor-pointer';

export const tableHeadClass =
  'border-b border-line pb-2.5 pt-1 text-left text-xs font-medium text-ink-muted whitespace-nowrap';

export const tableCellClass =
  'border-b border-line py-2.5 text-sm text-ink align-middle';

interface PanelProps {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}

export function Panel({
  title,
  subtitle,
  action,
  children,
  className = '',
  padded = true,
}: PanelProps) {
  return (
    <section
      className={`rounded-lg border border-line bg-surface ${className}`}
    >
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-semibold tracking-tight text-ink">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>
            )}
          </div>
          {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
        </div>
      )}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

interface MetricCellProps {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'accent' | 'warn';
}

export function MetricCell({
  label,
  value,
  hint,
  tone = 'default',
}: MetricCellProps) {
  const valueTone =
    tone === 'accent'
      ? 'text-accent'
      : tone === 'warn'
        ? 'text-warn'
        : 'text-ink';
  return (
    <div className="rounded-lg border border-line bg-surface px-5 py-4">
      <div className="text-xs font-medium text-ink-muted">{label}</div>
      <div
        className={`mt-2 font-numeric text-2xl font-semibold tracking-tight ${valueTone}`}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-ink-muted">{hint}</div>}
    </div>
  );
}

interface FieldProps {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
  className?: string;
}

export function Field({ label, htmlFor, children, className = '' }: FieldProps) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-xs font-medium text-ink-secondary"
      >
        {label}
      </label>
      {children}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-muted">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
