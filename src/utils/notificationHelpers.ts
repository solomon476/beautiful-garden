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
