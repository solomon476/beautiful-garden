/**
 * App Sync and Cache Buster Utility
 * Ensures standalone mobile PWA clients can force-refresh and purge stale service worker caches
 * without falling into reload loops.
 */

const AUTO_SYNC_PREFIX = 'pt_auto_synced_';
export const AUTH_SESSION_STORAGE_KEY = 'PT_AUTH_SESSION_V2';
export const AUTO_SYNC_COOLDOWN_MS = 120_000;

export function isStoredSessionRecordValid(
  raw: string | null,
  nowMs: number = Date.now()
): boolean {
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw) as { expiresAt?: unknown; user?: unknown };
    return Boolean(
      parsed &&
        parsed.user &&
        typeof parsed.expiresAt === 'number' &&
        Number.isFinite(parsed.expiresAt) &&
        parsed.expiresAt > nowMs
    );
  } catch {
    return false;
  }
}

export function clearSessionStoragePreservingAuth(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'clear'> | null = typeof sessionStorage !==
  'undefined'
    ? sessionStorage
    : null,
  preserveKeys: readonly string[] = [AUTH_SESSION_STORAGE_KEY]
): void {
  if (!storage) return;
  const saved: Array<[string, string]> = [];
  for (const key of preserveKeys) {
    try {
      const val = storage.getItem(key);
      if (val !== null) saved.push([key, val]);
    } catch {
      // ignore read errors
    }
  }
  try {
    storage.clear();
  } catch {
    // ignore clear errors
  }
  for (const [key, val] of saved) {
    try {
      storage.setItem(key, val);
    } catch {
      // ignore restore errors
    }
  }
}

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

  // 3. Clear volatile session flags while preserving active sign-in session across updates
  clearSessionStoragePreservingAuth();

  // 4. Reload preserving meaningful params like ?tab= or ?u= while stripping stale ?sync=
  const url = new URL(window.location.href);
  url.searchParams.set('sync', String(Date.now()));
  window.location.replace(url.toString());
}

if (typeof window !== 'undefined') {
  (window as any).forceAppSync = forceAppSync;
}
