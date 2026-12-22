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
  voiceDataUrl?: string;
  voiceDuration?: number;
  photoDataUrl?: string;
  revealMode: SecretSantaRevealMode;
  createdAt: string;
  updatedAt: string;
  unwrappedAt?: string;
  thankYouNote?: string;
  reactionEmoji?: string;
}

export interface SecretSantaStarter {
  id: string;
  label: string;
  category: SecretSantaCategory;
  title: string;
  clue: string;
  message: string;
  trackLink?: string;
}

export interface SecretSantaCountdown {
  isChristmasArrived: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  label: string;
}

export interface SecretSantaStats {
  totalGifts: number;
  sealedForMe: number;
  openableForMe: number;
  heldUntilChristmasForMe: number;
  wrappedByMe: number;
  unwrappedTotal: number;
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

export const SECRET_SANTA_GIFT_STARTERS: readonly SecretSantaStarter[] = [
  {
    id: 'dec12-to-christmas',
    label: 'Dec 12 → Christmas 💌',
    category: 'letter',
    title: 'From Dec 12 to Christmas ✨',
    clue: 'Open when everything is quiet tonight',
    message:
      'I still smile thinking about Shawarma Street and getting lost together in town — somehow taking the long turn turned into my favorite part of the day. Everything since Saturday has felt like a real elevation, and I’m looking forward to many more days like that with you ✨',
  },
  {
    id: 'midnight-voice-box',
    label: 'Midnight Voice Box 🎙️',
    category: 'wish',
    title: 'A Voice Box For Your Night 🎙️',
    clue: 'Put your earphones in before tapping unwrap',
    message:
      'Even since we aren’t meeting before Christmas, I wanted you to have a real voice message sealed inside your Secret Santa box tonight 🌙',
  },
  {
    id: 'dec12-song-box',
    label: 'Song & 5 Details 🎶',
    category: 'playlist',
    title: 'Those Eyes • Dec 12 Replay 🎶',
    clue: 'For sitting across the table and outdoors smiling',
    message:
      'Every time Those Eyes plays, I remember sitting across the board laughing with zero awkwardness. Here’s to our next playlist session together ✨',
    trackLink: 'https://open.spotify.com/track/50x1Ic8CaXkYNvjmxe3WXy',
  },
  {
    id: 'next-outing-iou',
    label: 'Next Meetup IOU 🎟️',
    category: 'pass',
    title: 'Unhurried Link-Up Pass 🎟️',
    clue: 'Zero rush, full aux, picking up where we left off',
    message:
      'Good for one completely unhurried hangout after Christmas — full aux control, story-telling, and picking up right where Dec 12 left off 🌙',
  },
];

/**
 * Merges Secret Santa wrapped gifts by ID (newest updatedAt wins so recipients adding
 * unwrappedAt or thankYouNote never get overwritten by older snapshots).
 */
export function mergeSecretSantaGifts(
  gifts: SecretSantaGift[],
  deletedIds: Iterable<string> = []
): SecretSantaGift[] {
  const deletedSet = new Set(deletedIds);
  const byId = new Map<string, SecretSantaGift>();
  for (const gift of gifts) {
    if (!gift || !gift.id || deletedSet.has(gift.id) || !gift.message?.trim()) continue;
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
 * Reconciles cached device gifts against authoritative cloud IDs so boxes deleted
 * by the sender on another device are cleanly pruned while unsynced local drafts stay safe.
 */
export function reconcileSecretSantaGiftsWithCloud(params: {
  localGifts: SecretSantaGift[];
  remoteGifts: SecretSantaGift[];
  knownCloudIds: Iterable<string>;
  deletedIds?: Iterable<string>;
}): {
  mergedGifts: SecretSantaGift[];
  nextKnownCloudIds: string[];
  prunedIds: string[];
  nextDeletedIds: string[];
} {
  const knownSet = new Set(params.knownCloudIds);
  const deletedSet = new Set(params.deletedIds || []);
  const remoteIds = new Set(params.remoteGifts.map((g) => g.id).filter(Boolean));
  const prunedIds: string[] = [];

  for (const local of params.localGifts) {
    if (local?.id && knownSet.has(local.id) && !remoteIds.has(local.id)) {
      deletedSet.add(local.id);
      prunedIds.push(local.id);
    }
  }

  for (const id of remoteIds) {
    knownSet.add(id);
  }

  const mergedGifts = mergeSecretSantaGifts(
    [...params.remoteGifts, ...params.localGifts],
    deletedSet
  );

  return {
    mergedGifts,
    nextKnownCloudIds: Array.from(knownSet).slice(-250),
    prunedIds,
    nextDeletedIds: Array.from(deletedSet).slice(-200),
  };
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

/**
 * Computes countdown metrics toward Christmas midnight (EAT +03:00).
 */
export function getSecretSantaCountdown(
  referenceDate: Date = new Date()
): SecretSantaCountdown {
  const targetMs = Date.parse(SECRET_SANTA_CHRISTMAS_ISO);
  const diffMs = Math.max(0, targetMs - referenceDate.getTime());
  if (diffMs === 0) {
    return {
      isChristmasArrived: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      label: 'Christmas Day is here! 🎄 All Dec 25 boxes unlocked',
    };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    isChristmasArrived: false,
    days,
    hours,
    minutes,
    seconds,
    label: `${days}d · ${String(hours).padStart(2, '0')}h · ${String(minutes).padStart(2, '0')}m to Dec 25`,
  };
}

/**
 * Computes recipient and sender box counts for badges and Vault status headers.
 */
export function getSecretSantaSummaryStats(
  gifts: SecretSantaGift[],
  currentUsername: 'solomon' | 'noella' | null,
  referenceDate: Date = new Date()
): SecretSantaStats {
  let sealedForMe = 0;
  let openableForMe = 0;
  let heldUntilChristmasForMe = 0;
  let wrappedByMe = 0;
  let unwrappedTotal = 0;

  for (const gift of gifts) {
    if (gift.unwrappedAt) unwrappedTotal += 1;
    if (currentUsername && gift.recipientUsername === currentUsername && !gift.unwrappedAt) {
      sealedForMe += 1;
      if (isSecretSantaGiftOpenable(gift, referenceDate)) {
        openableForMe += 1;
      } else {
        heldUntilChristmasForMe += 1;
      }
    }
    if (
      currentUsername &&
      ((currentUsername === 'solomon' && gift.recipientUsername === 'noella') ||
        (currentUsername === 'noella' && gift.recipientUsername === 'solomon'))
    ) {
      wrappedByMe += 1;
    }
  }

  return {
    totalGifts: gifts.length,
    sealedForMe,
    openableForMe,
    heldUntilChristmasForMe,
    wrappedByMe,
    unwrappedTotal,
  };
}

