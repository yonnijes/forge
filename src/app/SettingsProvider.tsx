import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getSettings, saveSettings } from '@/data/db';
import type { Settings } from '@/domain/types';

interface SettingsContextValue {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function applyTheme(theme: Settings['theme']): void {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const dark = theme === 'dark' || (theme === 'auto' && media.matches);
  document.documentElement.classList.toggle('dark', dark);
  try {
    localStorage.setItem('forge-theme', theme);
  } catch {
    // Sin acceso a localStorage: el tema sigue funcionando en esta sesión.
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0b0b0f' : '#f5f5f7');
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const loaded = useLiveQuery(() => getSettings(), []);

  useEffect(() => {
    if (!loaded) return;
    applyTheme(loaded.theme);
    if (loaded.theme !== 'auto') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => applyTheme('auto');
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [loaded?.theme, loaded]);

  const updateSettings = useCallback(async (patch: Partial<Settings>) => {
    await saveSettings(patch);
  }, []);

  const value = useMemo<SettingsContextValue | null>(() => {
    if (!loaded) return null;
    return { settings: loaded, updateSettings };
  }, [loaded, updateSettings]);

  if (!value) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-accent" />
      </div>
    );
  }

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (!value) throw new Error('useSettings debe usarse dentro de SettingsProvider');
  return value;
}

export function useSettingsOptional(): Settings | undefined {
  return useContext(SettingsContext)?.settings;
}

export function useNow(intervalMs = 1000, active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs, active]);
  return now;
}
