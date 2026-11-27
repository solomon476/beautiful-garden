import { authService } from './authService';
import { notificationService } from './notificationService';
import { soundEngine } from '../utils/audio';

export type LikeKind =
  | 'memory'
  | 'letter'
  | 'petal'
  | 'flower'
  | 'shelf'
  | 'date'
  | 'mood'
  | 'question'
  | 'capsule';

type NotifType = 'letter' | 'petal' | 'song' | 'shelf' | 'memory' | 'date' | 'mood';

const ALL_LIKES_STORAGE_KEY = 'perfect_time_all_likes_v1';
const LEGACY_PHOTO_LIKES_KEY = 'garden_photo_liked';

const listeners = new Set<() => void>();

export function makeLikeKey(kind: LikeKind, id: string): string {
  return `${kind}:${id}`;
}

function readLikesMap(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  const merged: Record<string, boolean> = {};
  try {
    const legacy = localStorage.getItem(LEGACY_PHOTO_LIKES_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as Record<string, boolean>;
      for (const [id, val] of Object.entries(parsed)) {
        if (val) merged[makeLikeKey('memory', id)] = true;
      }
    }
  } catch {
    // ignore storage errors
  }

  try {
    const raw = localStorage.getItem(ALL_LIKES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, boolean>;
      Object.assign(merged, parsed);
    }
  } catch {
    // ignore storage errors
  }
  return merged;
}

function writeLikesMap(map: Record<string, boolean>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ALL_LIKES_STORAGE_KEY, JSON.stringify(map));

    const photoMap: Record<string, boolean> = {};
    for (const [key, val] of Object.entries(map)) {
      if (key.startsWith('memory:')) {
        photoMap[key.slice('memory:'.length)] = Boolean(val);
      }
    }
    localStorage.setItem(LEGACY_PHOTO_LIKES_KEY, JSON.stringify(photoMap));
  } catch {
    // ignore storage errors
  }
}

function getKindMeta(kind: LikeKind): { label: string; notifType: NotifType } {
  switch (kind) {
    case 'memory':
      return { label: 'Photo', notifType: 'memory' };
    case 'letter':
      return { label: 'Letter', notifType: 'letter' };
    case 'petal':
      return { label: 'Petal Note', notifType: 'petal' };
    case 'flower':
      return { label: 'Flower Note', notifType: 'petal' };
    case 'shelf':
      return { label: 'Exchange Gem', notifType: 'shelf' };
    case 'date':
      return { label: 'Date Idea', notifType: 'date' };
    case 'mood':
      return { label: 'Mood', notifType: 'mood' };
    case 'question':
      return { label: 'Answer', notifType: 'letter' };
    case 'capsule':
      return { label: 'Time Capsule', notifType: 'letter' };
  }
}

export const likesService = {
  subscribe(callback: () => void): () => void {
    listeners.add(callback);
    return () => listeners.delete(callback);
  },

  isLiked(kind: LikeKind, id: string): boolean {
    const map = readLikesMap();
    return Boolean(map[makeLikeKey(kind, id)]);
  },

  getLikedMemoryMap(): Record<string, boolean> {
    const map = readLikesMap();
    const out: Record<string, boolean> = {};
    for (const [key, val] of Object.entries(map)) {
      if (key.startsWith('memory:')) {
        out[key.slice('memory:'.length)] = Boolean(val);
      }
    }
    return out;
  },

  toggleLike(params: {
    kind: LikeKind;
    id: string;
    title: string;
    targetTab: string;
    isPrivate?: boolean;
  }): boolean {
    soundEngine.playSparkle();
    const map = readLikesMap();
    const key = makeLikeKey(params.kind, params.id);
    const nextLiked = !map[key];
    map[key] = nextLiked;
    writeLikesMap(map);

    listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore listener failure
      }
    });

    if (nextLiked && !params.isPrivate) {
      const user = authService.getCurrentUser();
      const partner = authService.getPartner();
      const meta = getKindMeta(params.kind);
      const cleanTitle = (params.title || meta.label).trim().slice(0, 60);

      notificationService.sendNotification({
        type: meta.notifType,
        title: `❤️ Loved a ${meta.label}`,
        message: `${user.displayName} loved "${cleanTitle}"! ♡`,
        targetTab: params.targetTab,
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: params.id,
      });
    }

    return nextLiked;
  },
};
