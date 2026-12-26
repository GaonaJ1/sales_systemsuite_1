import { useCallback, useEffect, useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
export type DensityPreference = 'comfortable' | 'compact';

export interface WorkspacePreferences {
  theme: ThemePreference;
  density: DensityPreference;
  sidebarCollapsed: boolean;
  defaultTaxPct: number;
  lowStockThreshold: number;
  currencyCode: 'USD' | 'EUR' | 'GBP' | 'MXN';
}

const PREFS_KEY = 'salesSuitePrefs';

const DEFAULT_PREFS: WorkspacePreferences = {
  theme: 'system',
  density: 'comfortable',
  sidebarCollapsed: false,
  defaultTaxPct: 16,
  lowStockThreshold: 15,
  currencyCode: 'USD',
};

function loadPreferences(): WorkspacePreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<WorkspacePreferences>;
    return {
      theme:
        parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system'
          ? parsed.theme
          : DEFAULT_PREFS.theme,
      density:
        parsed.density === 'compact' || parsed.density === 'comfortable'
          ? parsed.density
          : DEFAULT_PREFS.density,
      sidebarCollapsed:
        typeof parsed.sidebarCollapsed === 'boolean'
          ? parsed.sidebarCollapsed
          : DEFAULT_PREFS.sidebarCollapsed,
      defaultTaxPct:
        typeof parsed.defaultTaxPct === 'number' && parsed.defaultTaxPct >= 0 && parsed.defaultTaxPct <= 100
          ? parsed.defaultTaxPct
          : DEFAULT_PREFS.defaultTaxPct,
      lowStockThreshold:
        typeof parsed.lowStockThreshold === 'number' && parsed.lowStockThreshold >= 1 && parsed.lowStockThreshold <= 500
          ? Math.round(parsed.lowStockThreshold)
          : DEFAULT_PREFS.lowStockThreshold,
      currencyCode:
        parsed.currencyCode === 'USD' ||
        parsed.currencyCode === 'EUR' ||
        parsed.currencyCode === 'GBP' ||
        parsed.currencyCode === 'MXN'
          ? parsed.currencyCode
          : DEFAULT_PREFS.currencyCode,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function usePreferences() {
  const [prefs, setPrefs] = useState<WorkspacePreferences>(loadPreferences);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors
    }
  }, [prefs]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.density = prefs.density;

    const applyTheme = () => {
      const dark =
        prefs.theme === 'dark' ||
        (prefs.theme === 'system' &&
          window.matchMedia('(prefers-color-scheme: dark)').matches);
      root.classList.toggle('dark', dark);
    };

    applyTheme();
    if (prefs.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
  }, [prefs.theme]);

  const updatePrefs = useCallback((patch: Partial<WorkspacePreferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetPrefs = useCallback(() => {
    setPrefs(DEFAULT_PREFS);
  }, []);

  const isDark =
    prefs.theme === 'dark' ||
    (prefs.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return { prefs, isDark, updatePrefs, resetPrefs };
}
