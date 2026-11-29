import { authService } from './authService';
import { notificationService } from './notificationService';
import { cleanDisplayName } from '../utils/notificationHelpers';
import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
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
  | 'capsule'
  | 'song';

type NotifType = 'letter' | 'petal' | 'song' | 'shelf' | 'memory' | 'date' | 'mood';

const ALL_LIKES_STORAGE_KEY = 'perfect_time_all_likes_v1';
const ALL_REACTIONS_STORAGE_KEY = 'perfect_time_all_reactions_v1';
const LEGACY_PHOTO_LIKES_KEY = 'garden_photo_liked';

const listeners = new Set<() => void>();

function notifyLikesListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener failure
    }
  });
}

async function persistCloudEngagement(params: {
  questionId: '__garden_like__' | '__garden_react__';
  rowIdPrefix: string;
  notifId: string;
  kind: LikeKind;
  entityId: string;
  title: string;
  reaction?: string;
  targetTab: string;
  userId: string;
  senderName: string;
  recipientId: string;
}): Promise<void> {
  if (!isLiveSupabaseConfigured || !supabase) return;
  try {
    await supabase.from('question_responses').upsert({
      id: `${params.rowIdPrefix}-${params.userId}-${params.kind}-${params.entityId}`,
      question_id: params.questionId,
      user_id: params.userId,
      response: JSON.stringify({
        notifId: params.notifId,
        kind: params.kind,
        entityId: params.entityId,
        title: params.title,
        reaction: params.reaction,
        targetTab: params.targetTab,
        senderName: params.senderName,
        recipientId: params.recipientId,
        updatedAt: new Date().toISOString(),
      }),
      is_shared: true,
    });
  } catch (err) {
    console.warn('Cloud engagement sync warning:', err);
  }
}

async function removeCloudEngagement(rowId: string, userId: string): Promise<void> {
  if (!isLiveSupabaseConfigured || !supabase) return;
  try {
    await supabase.from('question_responses').delete().eq('id', rowId).eq('user_id', userId);
  } catch (err) {
    console.warn('Cloud engagement removal warning:', err);
  }
}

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
    case 'song':
      return { label: 'Song', notifType: 'song' };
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

  getReaction(kind: LikeKind, id: string): string | undefined {
    if (typeof window === 'undefined') return undefined;
    try {
      const raw = localStorage.getItem(ALL_REACTIONS_STORAGE_KEY);
      if (!raw) return undefined;
      const parsed = JSON.parse(raw) as Record<string, string>;
      return parsed[makeLikeKey(kind, id)];
    } catch {
      return undefined;
    }
  },

  setReaction(params: {
    kind: LikeKind;
    id: string;
    title: string;
    targetTab: string;
    reaction: string;
    isPrivate?: boolean;
  }): void {
    soundEngine.playSparkle();
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(ALL_REACTIONS_STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as Record<string, string>) : {};
        parsed[makeLikeKey(params.kind, params.id)] = params.reaction;
        localStorage.setItem(ALL_REACTIONS_STORAGE_KEY, JSON.stringify(parsed));
      } catch {
        // ignore storage errors
      }
    }

    notifyLikesListeners();

    if (!params.isPrivate) {
      const user = authService.getCurrentUser();
      const partner = authService.getPartner();
      const meta = getKindMeta(params.kind);
      const cleanTitle = (params.title || meta.label).trim().slice(0, 60);

      const notifId = notificationService.sendNotification({
        type: meta.notifType,
        title: `Reacted to Your ${meta.label}`,
        message: `${cleanTitle} · ${params.reaction}`,
        targetTab: params.targetTab,
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: params.id,
        isLike: true,
      });

      void persistCloudEngagement({
        questionId: '__garden_react__',
        rowIdPrefix: 'greact',
        notifId,
        kind: params.kind,
        entityId: params.id,
        title: cleanTitle,
        reaction: params.reaction,
        targetTab: params.targetTab,
        userId: user.id,
        senderName: cleanDisplayName(user.displayName),
        recipientId: partner.id,
      });
    }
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

  recordSongReaction(params: {
    songId: string;
    title: string;
    artist?: string;
    liked: boolean;
    songAddedBy?: string;
  }): void {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    // Only notify & sync partner when reacting to partner's song (not favoriting your own)
    if (params.songAddedBy && params.songAddedBy === user.id) return;

    if (params.liked) {
      const cleanMsg = `${params.title}${params.artist ? ` — ${params.artist}` : ''}`.slice(0, 70);
      const notifId = notificationService.sendNotification({
        type: 'song',
        title: 'Loved Your Song',
        message: cleanMsg,
        targetTab: 'sound',
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: params.songId,
        isLike: true,
      });

      void persistCloudEngagement({
        questionId: '__garden_like__',
        rowIdPrefix: 'glike',
        notifId,
        kind: 'song',
        entityId: params.songId,
        title: cleanMsg,
        targetTab: 'sound',
        userId: user.id,
        senderName: cleanDisplayName(user.displayName),
        recipientId: partner.id,
      });
    } else {
      void removeCloudEngagement(`glike-${user.id}-song-${params.songId}`, user.id);
    }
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

    notifyLikesListeners();

    const user = authService.getCurrentUser();
    const partner = authService.getPartner();

    if (nextLiked && !params.isPrivate) {
      const meta = getKindMeta(params.kind);
      const cleanTitle = (params.title || meta.label).trim().slice(0, 60);

      const notifId = notificationService.sendNotification({
        type: meta.notifType,
        title: `Loved Your ${meta.label}`,
        message: cleanTitle,
        targetTab: params.targetTab,
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: params.id,
        isLike: true,
      });

      void persistCloudEngagement({
        questionId: '__garden_like__',
        rowIdPrefix: 'glike',
        notifId,
        kind: params.kind,
        entityId: params.id,
        title: cleanTitle,
        targetTab: params.targetTab,
        userId: user.id,
        senderName: cleanDisplayName(user.displayName),
        recipientId: partner.id,
      });
    } else if (!nextLiked) {
      void removeCloudEngagement(`glike-${user.id}-${params.kind}-${params.id}`, user.id);
    }

    return nextLiked;
  },
};
