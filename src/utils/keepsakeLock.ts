export const KEEPSAKE_EDIT_WINDOW_MS = 30 * 60 * 1000;

const SHARED_AT_STORAGE_KEY = 'pt_keepsake_shared_at_v1';
const memorySharedAtMap = new Map<string, string>();

function readSharedAtMap(): Record<string, string> {
  const result: Record<string, string> = {};
  memorySharedAtMap.forEach((value, key) => {
    result[key] = value;
  });
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(SHARED_AT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          Object.assign(result, parsed);
        }
      }
    }
  } catch {
    // Ignore storage read issues
  }
  return result;
}

/**
 * Records the timestamp when a previously private item is first shared with the partner,
 * giving the author a fair 30-minute grace window from sharing rather than retroactive expiry.
 */
export function recordSharedTransition(id: string, atIso: string = new Date().toISOString()): void {
  if (!id) return;
  memorySharedAtMap.set(id, atIso);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const current = readSharedAtMap();
      current[id] = atIso;
      const entries = Object.entries(current).slice(-500);
      localStorage.setItem(SHARED_AT_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function clearSharedTransitionForTest(id?: string): void {
  if (id) {
    memorySharedAtMap.delete(id);
  } else {
    memorySharedAtMap.clear();
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (id) {
        const current = readSharedAtMap();
        delete current[id];
        localStorage.setItem(SHARED_AT_STORAGE_KEY, JSON.stringify(current));
      } else {
        localStorage.removeItem(SHARED_AT_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore
  }
}

export interface KeepsakeLockInput {
  id: string;
  createdAt?: string | null;
  isShared?: boolean;
}

export interface KeepsakeLockStatus {
  isLocked: boolean;
  isPrivateDraft: boolean;
  remainingMs: number;
  remainingMinutes: number;
  countdownLabel: string;
}

export function formatRemainingWindow(remainingMs: number): string {
  if (remainingMs <= 0) return '0m left';
  const totalSeconds = Math.ceil(remainingMs / 1000);
  if (totalSeconds < 60) return '< 1m left';
  const mins = Math.ceil(remainingMs / 60000);
  return `${mins}m left`;
}

/**
 * Evaluates whether a keepsake is within its 30-minute edit/delete window.
 * Private drafts (isShared === false) remain editable & deletable indefinitely until shared.
 */
export function getKeepsakeLockStatus(
  input: KeepsakeLockInput,
  nowMs: number = Date.now()
): KeepsakeLockStatus {
  if (input.isShared === false) {
    return {
      isLocked: false,
      isPrivateDraft: true,
      remainingMs: Number.POSITIVE_INFINITY,
      remainingMinutes: Number.POSITIVE_INFINITY,
      countdownLabel: 'Private draft',
    };
  }

  const sharedMap = readSharedAtMap();
  const anchorIso = sharedMap[input.id] || input.createdAt || '';
  const anchorMs = anchorIso ? new Date(anchorIso).getTime() : Number.NaN;

  // Legacy / seeded items without parseable timestamps are treated as established if seed-prefixed
  if (!Number.isFinite(anchorMs)) {
    const isSeed = typeof input.id === 'string' && input.id.startsWith('seed-');
    return {
      isLocked: isSeed,
      isPrivateDraft: false,
      remainingMs: isSeed ? 0 : KEEPSAKE_EDIT_WINDOW_MS,
      remainingMinutes: isSeed ? 0 : 30,
      countdownLabel: isSeed ? 'Established' : '30m left',
    };
  }

  const elapsedMs = Math.max(0, nowMs - anchorMs);
  const remainingMs = Math.max(0, KEEPSAKE_EDIT_WINDOW_MS - elapsedMs);
  const isLocked = remainingMs <= 0;

  return {
    isLocked,
    isPrivateDraft: false,
    remainingMs,
    remainingMinutes: Math.ceil(remainingMs / 60000),
    countdownLabel: isLocked ? 'Established' : formatRemainingWindow(remainingMs),
  };
}

/**
 * Guards shared item edits, deletions, and privacy-lock reversals past the 30-minute window.
 */
export function assertKeepsakeEditable(
  input: KeepsakeLockInput & { label?: string },
  nowMs: number = Date.now()
): void {
  const status = getKeepsakeLockStatus(input, nowMs);
  if (status.isLocked) {
    const noun = input.label || 'keepsake';
    throw new Error(
      `This shared ${noun} has been established in the garden for over 30 minutes and is permanently kept.`
    );
  }
}

