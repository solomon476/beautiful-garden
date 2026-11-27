/**
 * App Sync and Cache Buster Utility
 * Ensures standalone mobile PWA clients can force-refresh and purge stale service worker caches
 * without falling into reload loops.
 */

const AUTO_SYNC_PREFIX = 'pt_auto_synced_';
export const AUTO_SYNC_COOLDOWN_MS = 120_000;

function readSyncMarker(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return localStorage.getItem(key);
    }
  } catch {
    // ignore storage access issues
  }
  return null;
}

function writeSyncMarker(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(key, value);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function hasRecentAutoSync(
  version: string,
  nowMs: number = Date.now(),
  cooldownMs: number = AUTO_SYNC_COOLDOWN_MS,
  reader: (key: string) => string | null = readSyncMarker
): boolean {
  if (!version) return false;
  const raw = reader(`${AUTO_SYNC_PREFIX}${version}`);
  if (!raw) return false;
  const ts = Number(raw);
  if (!Number.isFinite(ts) || ts <= 0) return false;
  return nowMs - ts < cooldownMs;
}

export function markAutoSyncedVersion(
  version: string,
  nowMs: number = Date.now(),
  writer: (key: string, val: string) => void = writeSyncMarker
): void {
  if (!version) return;
  writer(`${AUTO_SYNC_PREFIX}${version}`, String(nowMs));
}

export function stripSyncQueryParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('sync')) {
      url.searchParams.delete('sync');
      const nextUrl = url.pathname + (url.searchParams.toString() ? `?${url.searchParams.toString()}` : '') + url.hash;
      window.history.replaceState(window.history.state, '', nextUrl);
    }
  } catch {
    // ignore malformed URL state
  }
}

export async function forceAppSync(): Promise<void> {
  console.log('[AppSync] Initiating force app sync & cache clear...');
  try {
    // 1. Unregister all service workers
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        await reg.unregister();
      }
    }

    // 2. Delete all CacheStorage entries
    if (typeof window !== 'undefined' && 'caches' in window) {
      const cacheKeys = await caches.keys();
      for (const key of cacheKeys) {
        await caches.delete(key);
      }
    }
  } catch (err) {
    console.warn('[AppSync] Cache wipe non-fatal error:', err);
  }

  // 3. Clear session state only (keep localStorage auto-sync cooldown guard intact!)
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.clear();
    }
  } catch {
    // ignore
  }

  // 4. Reload preserving meaningful params like ?tab= or ?u= while stripping stale ?sync=
  const url = new URL(window.location.href);
  url.searchParams.set('sync', String(Date.now()));
  window.location.replace(url.toString());
}

if (typeof window !== 'undefined') {
  (window as any).forceAppSync = forceAppSync;
}
