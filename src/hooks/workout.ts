import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/data/db';
import { playBeep, unlockAudio } from '@/lib/audio';
import { requestWakeLock, releaseWakeLock } from '@/lib/wake-lock';
import { useNow, useSettings } from '@/app/SettingsProvider';
import type { SessionState } from '@/domain/types';

export function useActiveSessionState(): SessionState | undefined {
  return useLiveQuery(() => db.sessionState.get('active'), []);
}

export interface RestTimerState {
  active: boolean;
  finished: boolean;
  remaining: number;
  total: number;
  restSetId?: string;
}

export function useRestTimer(): RestTimerState {
  const { settings } = useSettings();
  const state = useActiveSessionState();
  const now = useNow(250, Boolean(state?.restEndsAt));
  const fired = useRef(false);

  const remaining = state?.restEndsAt
    ? Math.max(0, Math.ceil((state.restEndsAt - now) / 1000))
    : 0;
  const active = Boolean(state?.restEndsAt);
  const finished = active && remaining === 0;

  useEffect(() => {
    if (!finished) {
      fired.current = false;
      return;
    }
    if (fired.current) return;
    fired.current = true;
    if (settings.restSound) {
      unlockAudio();
      playBeep(2);
    }
  }, [finished, settings.restSound]);

  return {
    active,
    finished,
    remaining,
    total: state?.restSeconds ?? 0,
    restSetId: state?.restSetId,
  };
}

export function useWakeLock(enabled: boolean): boolean {
  const [granted, setGranted] = useState(false);
  useEffect(() => {
    let disposed = false;
    const acquire = async () => {
      if (!enabled || document.visibilityState !== 'visible') return;
      const ok = await requestWakeLock();
      if (!disposed) setGranted(ok);
    };
    if (enabled) void acquire();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void releaseWakeLock();
      setGranted(false);
    };
  }, [enabled]);
  return granted;
}

export function useElapsedSeconds(startedAt: string | undefined): number {
  const now = useNow(1000, Boolean(startedAt));
  if (!startedAt) return 0;
  return Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
}
