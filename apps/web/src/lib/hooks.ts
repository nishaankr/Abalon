import { useEffect } from 'react';

/** Keeps the screen awake while mounted (where supported). */
export function useWakeLock(active = true): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = () => {
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (cancelled) void l.release();
          else lock = l;
        })
        .catch(() => undefined);
    };
    request();
    const onVis = () => document.visibilityState === 'visible' && request();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release();
    };
  }, [active]);
}

/**
 * Blocks browser back / swipe-back from revealing a previous (secret) screen.
 * Each back press is immediately undone.
 */
export function useHistoryGuard(active = true): void {
  useEffect(() => {
    if (!active) return;
    history.pushState({ guard: true }, '');
    const onPop = () => history.pushState({ guard: true }, '');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [active]);
}
