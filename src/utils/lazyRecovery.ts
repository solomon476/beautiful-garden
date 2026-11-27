import React from 'react';
import { forceAppSync } from './appSync.ts';

const CHUNK_RECOVERY_KEY = 'pt_chunk_recovery_at';
export const CHUNK_RECOVERY_COOLDOWN_MS = 45_000;

export function isChunkLoadError(err: unknown): boolean {
  if (!err) return false;
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /ChunkLoadError|Loading chunk [\d]+ failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
    msg
  );
}

export function triggerSafeChunkRecovery(
  nowMs: number = Date.now(),
  cooldownMs: number = CHUNK_RECOVERY_COOLDOWN_MS,
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
  onRecover: () => void = () => {
    void forceAppSync();
  }
): boolean {
  try {
    const store =
      storage || (typeof window !== 'undefined' && window.localStorage ? window.localStorage : undefined);
    const prevRaw = store?.getItem(CHUNK_RECOVERY_KEY);
    const prevTs = prevRaw ? Number(prevRaw) : 0;
    if (Number.isFinite(prevTs) && prevTs > 0 && nowMs - prevTs < cooldownMs) {
      return false;
    }
    store?.setItem(CHUNK_RECOVERY_KEY, String(nowMs));
    onRecover();
    return true;
  } catch {
    return false;
  }
}

export function lazyNamedWithRetry<P extends object>(
  loader: () => Promise<Record<string, any>>,
  exportName: string
): React.LazyExoticComponent<React.ComponentType<P>> {
  return React.lazy(async () => {
    const loadModule = async () => {
      const mod = await loader();
      if (!mod || typeof mod[exportName] !== 'function') {
        throw new Error(`Failed to fetch dynamically imported module (${exportName})`);
      }
      return { default: mod[exportName] as React.ComponentType<P> };
    };

    try {
      return await loadModule();
    } catch (firstErr) {
      if (!isChunkLoadError(firstErr)) {
        throw firstErr;
      }

      // Brief retry for flaky mobile connections before falling back to safe recovery
      await new Promise((resolve) => setTimeout(resolve, 250));
      try {
        return await loadModule();
      } catch (retryErr) {
        if (isChunkLoadError(retryErr) && triggerSafeChunkRecovery()) {
          return new Promise<never>(() => {});
        }
        throw retryErr;
      }
    }
  });
}

