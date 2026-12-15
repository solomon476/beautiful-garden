export type SecretSantaCategory =
  | 'letter'
  | 'playlist'
  | 'reasons'
  | 'pass'
  | 'wish';

export type SecretSantaRevealMode = 'anytime' | 'christmas';

export interface SecretSantaGift {
  id: string;
  senderId: string;
  senderName: string;
  recipientUsername: 'solomon' | 'noella';
  category: SecretSantaCategory;
  title: string;
  clue: string;
  message: string;
  trackLink?: string;
  revealMode: SecretSantaRevealMode;
  createdAt: string;
  updatedAt: string;
  unwrappedAt?: string;
  thankYouNote?: string;
  reactionEmoji?: string;
}

export interface SecretSantaWishlist {
  userId: string;
  userName: string;
  hints: string[];
  updatedAt: string;
}

export const SECRET_SANTA_CHRISTMAS_ISO = '2026-12-25T00:00:00+03:00';

export const SECRET_SANTA_CATEGORIES: Array<{
  id: SecretSantaCategory;
  emoji: string;
  label: string;
  placeholder: string;
}> = [
  {
    id: 'letter',
    emoji: '💌',
    label: 'Sealed Holiday Note',
    placeholder: 'Write what you wouldn’t normally say out loud...',
  },
  {
    id: 'reasons',
    emoji: '✨',
    label: '5 Things I Adore',
    placeholder: 'List 5 tiny details you notice & appreciate about them...',
  },
  {
    id: 'playlist',
    emoji: '🎶',
    label: 'Song Dedication Box',
    placeholder: 'Drop 2–3 songs that remind you of them and why...',
  },
  {
    id: 'pass',
    emoji: '🎟️',
    label: 'Next-Meetup Memory IOU',
    placeholder: 'Promise an experience together once you meet again...',
  },
  {
    id: 'wish',
    emoji: '🌙',
    label: 'Cozy Voice / Call Date',
    placeholder: 'Late-night call, movie sync, or a wish just for them...',
  },
];

/**
 * Merges Secret Santa wrapped gifts by ID (newest updatedAt wins so recipients adding
 * unwrappedAt or thankYouNote never get overwritten by older snapshots).
 */
export function mergeSecretSantaGifts(gifts: SecretSantaGift[]): SecretSantaGift[] {
  const byId = new Map<string, SecretSantaGift>();
  for (const gift of gifts) {
    if (!gift || !gift.id || !gift.message?.trim()) continue;
    const prev = byId.get(gift.id);
    if (!prev || (Date.parse(gift.updatedAt) || 0) >= (Date.parse(prev.updatedAt) || 0)) {
      byId.set(gift.id, gift);
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
  );
}

/**
 * Merges Secret Santa wishlists per userId keeping the newest update.
 */
export function mergeSecretSantaWishlists(
  entries: SecretSantaWishlist[]
): SecretSantaWishlist[] {
  const byUser = new Map<string, SecretSantaWishlist>();
  for (const item of entries) {
    if (!item || !item.userId) continue;
    const prev = byUser.get(item.userId);
    if (!prev || (Date.parse(item.updatedAt) || 0) >= (Date.parse(prev.updatedAt) || 0)) {
      byUser.set(item.userId, {
        ...item,
        hints: (item.hints || []).map((h) => h.trim()).filter(Boolean).slice(0, 5),
      });
    }
  }
  return Array.from(byUser.values());
}

/**
 * Checks whether a Secret Santa box can be unwrapped right now.
 */
export function isSecretSantaGiftOpenable(
  gift: Pick<SecretSantaGift, 'revealMode'>,
  referenceDate: Date = new Date()
): boolean {
  if (gift.revealMode !== 'christmas') return true;
  return referenceDate.getTime() >= Date.parse(SECRET_SANTA_CHRISTMAS_ISO);
}

