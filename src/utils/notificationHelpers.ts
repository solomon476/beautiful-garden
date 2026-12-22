/**
 * Shared notification helpers for navigation and clean, human formatting
 * reused by both the Bell panel and the live toast banner.
 */
export function extractMemoryIdFromNotification(notif?: { type?: string; entityId?: string } | null): string | null {
  if (!notif || notif.type !== 'memory' || !notif.entityId) return null;

  if (notif.entityId.startsWith('like-')) {
    const parts = notif.entityId.split('-');
    return parts[1] || notif.entityId;
  }

  return notif.entityId;
}

export function extractSongIdFromNotification(notif?: { type?: string; entityId?: string } | null): string | null {
  if (!notif || notif.type !== 'song' || !notif.entityId) return null;

  if (notif.entityId.startsWith('song-like-') || notif.entityId.startsWith('like-')) {
    const parts = notif.entityId.split('-');
    return parts[1] || notif.entityId;
  }

  return notif.entityId;
}

export function cleanDisplayName(name?: string): string {
  if (!name) return 'Partner';
  return name.replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim() || name.trim();
}

export function formatSenderLabel(senderName?: string, senderId?: string): string {
  if (senderId === 'garden') {
    return cleanDisplayName(senderName) || 'Our Time';
  }
  return `From ${cleanDisplayName(senderName)}`;
}

export function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return 'Just now';
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
}

export const CURATED_NOTIF_WINDOW_MS = 72 * 60 * 60 * 1000;
// Cutoff marking pre-release testing spam ("Loved Your ..." from testing before Nov 29 04:35Z)
export const TESTING_NOTIF_CUTOFF_MS = new Date('2026-11-29T04:35:00.000Z').getTime();
export const CHAPTER_3_NOTIF_UNLOCK_MS = Date.parse('2027-01-01T00:00:00+03:00');

export function isRelevantNotification(
  notif: {
    id?: string;
    title?: string;
    senderId?: string;
    entityId?: string;
    createdAt?: string;
  } | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!notif || !notif.id) return false;
  const id = notif.id;
  const title = (notif.title || '').trim();
  const entityId = notif.entityId || '';
  const createdMs = notif.createdAt ? new Date(notif.createdAt).getTime() : Number.NaN;

  // Never leak Chapter 3 (First Light 2027) activity into the bell before midnight Jan 1 EAT
  if (id.startsWith('notif-ch3-') && nowMs < CHAPTER_3_NOTIF_UNLOCK_MS) {
    return false;
  }

  // Drop internal verification & seed artifacts
  if (
    id.includes('hang-verify-') ||
    id.includes('seed-') ||
    entityId.startsWith('hang-verify-') ||
    entityId.startsWith('seed-')
  ) {
    return false;
  }

  // Drop only testing-era like spam from before the cleanup cutoff;
  // allow all new likes/loves triggered after the cutoff on both phones.
  const isLikeNotif = id.startsWith('notif-like-') || /^loved your\b/i.test(title);
  if (isLikeNotif) {
    return Number.isFinite(createdMs) ? createdMs >= TESTING_NOTIF_CUTOFF_MS : true;
  }

  // Always preserve active special-day & upcoming date reminders or sealed Secret Santa boxes
  if (id.startsWith('rem-') || id.startsWith('notif-santa-sealed-') || notif.senderId === 'garden') {
    return true;
  }

  // Keep only recent partner activity within the curated window (72h)
  if (Number.isFinite(createdMs) && nowMs - createdMs > CURATED_NOTIF_WINDOW_MS) {
    return false;
  }

  return true;
}

export function curateNotifications<
  T extends {
    id?: string;
    title?: string;
    senderId?: string;
    entityId?: string;
    createdAt?: string;
  },
>(list: T[], nowMs: number = Date.now(), maxCount: number = 12): T[] {
  return list
    .filter((item) => isRelevantNotification(item, nowMs))
    .slice(0, maxCount);
}
