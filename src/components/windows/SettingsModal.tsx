import { useEffect, useState } from 'react';
import {
  DensityPreference,
  ThemePreference,
  WorkspacePreferences,
} from '../../hooks/usePreferences';
import { btnSecondaryClass, Field, selectClass } from '../ui';
import { ModalWindow } from './ModalWindow';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  prefs: WorkspacePreferences;
  onUpdatePrefs: (patch: Partial<WorkspacePreferences>) => void;
  onResetPrefs: () => void;
  initialTab?: 'appearance' | 'defaults' | 'shortcuts';
}

const SHORTCUTS = [
  { keys: 'Ctrl / Cmd + K', desc: 'Open command palette' },
  { keys: 'Ctrl / Cmd + Z', desc: 'Undo last server change' },
  { keys: '↑ / ↓ / Enter', desc: 'Navigate & execute in command palette' },
  { keys: 'Esc', desc: 'Close active modal, drawer, or menu' },
];

export function SettingsModal({
  open,
  onClose,
  prefs,
  onUpdatePrefs,
  onResetPrefs,
  initialTab = 'appearance',
}: SettingsModalProps) {
  const [tab, setTab] = useState<'appearance' | 'defaults' | 'shortcuts'>(
    initialTab,
  );

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title="Settings & preferences"
      subtitle="Saved automatically to this browser"
      size="lg"
      footer={
        <>
          <button
            type="button"
            onClick={onResetPrefs}
            className={btnSecondaryClass}
          >
            Reset defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover cursor-pointer"
          >
            Done
          </button>
        </>
      }
    >
      <div className="mb-5 flex items-center gap-1 rounded-md border border-line bg-surface-subtle p-1">
        {(
          [
            ['appearance', 'Appearance'],
            ['defaults', 'Workspace defaults'],
            ['shortcuts', 'Keyboard shortcuts'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex-1 rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
              tab === id
                ? 'bg-surface text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'appearance' && (
        <div className="space-y-5">
          <div>
            <div className="mb-2 text-xs font-medium text-ink-secondary">
              Color theme
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['light', 'dark', 'system'] as ThemePreference[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdatePrefs({ theme: mode })}
                  className={`rounded-md border px-3 py-2.5 text-sm font-medium capitalize cursor-pointer ${
                    prefs.theme === mode
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-medium text-ink-secondary">
              Table & layout density
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['comfortable', 'compact'] as DensityPreference[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdatePrefs({ density: d })}
                  className={`rounded-md border px-3 py-2.5 text-sm font-medium capitalize cursor-pointer ${
                    prefs.density === d
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-md border border-line px-4 py-3 cursor-pointer hover:bg-surface-subtle/50">
            <div>
              <div className="text-sm font-medium text-ink">
                Compact icon sidebar
              </div>
              <div className="text-xs text-ink-muted">
                Collapse desktop sidebar labels to a narrow icon rail
              </div>
            </div>
            <input
              type="checkbox"
              checked={prefs.sidebarCollapsed}
              onChange={(e) =>
                onUpdatePrefs({ sidebarCollapsed: e.target.checked })
              }
              className="h-4 w-4 accent-[#0b6e55]"
            />
          </label>
        </div>
      )}

      {tab === 'defaults' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Default currency" htmlFor="pref-currency">
            <select
              id="pref-currency"
              value={prefs.currencyCode}
              onChange={(e) =>
                onUpdatePrefs({
                  currencyCode: e.target.value as WorkspacePreferences['currencyCode'],
                })
              }
              className={selectClass}
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="MXN">MXN ($)</option>
            </select>
          </Field>

          <Field label="Default IVA / tax %" htmlFor="pref-tax">
            <select
              id="pref-tax"
              value={prefs.defaultTaxPct}
              onChange={(e) =>
                onUpdatePrefs({ defaultTaxPct: Number(e.target.value) })
              }
              className={selectClass}
            >
              {[0, 8, 10, 16, 21].map((v) => (
                <option key={v} value={v}>
                  {v}%
                </option>
              ))}
            </select>
          </Field>

          <Field label="Low-stock threshold" htmlFor="pref-stock">
            <select
              id="pref-stock"
              value={prefs.lowStockThreshold}
              onChange={(e) =>
                onUpdatePrefs({ lowStockThreshold: Number(e.target.value) })
              }
              className={selectClass}
            >
              {[5, 10, 15, 25, 50].map((v) => (
                <option key={v} value={v}>
                  Under {v} units
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}

      {tab === 'shortcuts' && (
        <ul className="divide-y divide-line rounded-md border border-line">
          {SHORTCUTS.map((s) => (
            <li
              key={s.keys}
              className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
            >
              <span className="text-ink-secondary">{s.desc}</span>
              <kbd className="rounded border border-line bg-surface-subtle px-2 py-1 font-numeric text-xs text-ink shrink-0">
                {s.keys}
              </kbd>
            </li>
          ))}
        </ul>
      )}
    </ModalWindow>
  );
}
