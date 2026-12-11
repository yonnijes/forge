type WakeLockLike = {
  release: () => Promise<void>;
  released: boolean;
  addEventListener: (type: 'release', listener: () => void) => void;
};

type WakeLockNavigator = Navigator & {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockLike>;
  };
};

let sentinel: WakeLockLike | null = null;

export function wakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

export async function requestWakeLock(): Promise<boolean> {
  if (!wakeLockSupported()) return false;
  try {
    const nav = navigator as WakeLockNavigator;
    if (!nav.wakeLock) return false;
    if (sentinel && !sentinel.released) return true;
    sentinel = await nav.wakeLock.request('screen');
    sentinel.addEventListener('release', () => {
      sentinel = null;
    });
    return true;
  } catch {
    return false;
  }
}

export async function releaseWakeLock(): Promise<void> {
  if (!sentinel) return;
  try {
    await sentinel.release();
  } catch {
    // Silencioso: el sistema pudo haberlo liberado.
  }
  sentinel = null;
}
