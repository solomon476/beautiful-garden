import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
import { authService } from './authService';
import { notificationService } from './notificationService';
import { createRefCountedRealtime } from '../utils/realtimeSingleton';
import {
  mergeSecretSantaGifts,
  mergeSecretSantaWishlists,
  reconcileSecretSantaGiftsWithCloud,
  type SecretSantaCategory,
  type SecretSantaGift,
  type SecretSantaRevealMode,
  type SecretSantaWishlist,
} from '../utils/secretSantaHelpers';

export const SECRET_SANTA_GIFT_QID = '__garden_secret_santa_gift__';
export const SECRET_SANTA_WISH_QID = '__garden_secret_santa_wish__';

const STORAGE_KEY_GIFTS = 'pt_ch2_santa_gifts_v1';
const STORAGE_KEY_WISHES = 'pt_ch2_santa_wish_v1';
const STORAGE_KEY_DELETED_GIFTS = 'pt_ch2_santa_deleted_v1';
const STORAGE_KEY_KNOWN_GIFTS = 'pt_ch2_santa_known_ids_v1';

const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors cleanly
    }
  });
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors cleanly
  }
}

const acquireSecretSantaRealtime = createRefCountedRealtime(
  'garden-secret-santa-sync',
  (channel) =>
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'question_responses',
      },
      (payload: any) => {
        const qid = payload?.new?.question_id || payload?.old?.question_id;
        if (qid === SECRET_SANTA_GIFT_QID || qid === SECRET_SANTA_WISH_QID) {
          void secretSantaService.syncFromCloud();
        }
      }
    )
);

function readDeletedGiftIds(): string[] {
  const list = readLocalJson<string[]>(STORAGE_KEY_DELETED_GIFTS, []);
  return Array.isArray(list) ? list.map(String) : [];
}

function recordDeletedGiftId(giftId: string): string[] {
  const merged = Array.from(new Set([...readDeletedGiftIds(), giftId])).slice(-200);
  writeLocalJson(STORAGE_KEY_DELETED_GIFTS, merged);
  return merged;
}

function readKnownGiftIds(): string[] {
  const list = readLocalJson<string[]>(STORAGE_KEY_KNOWN_GIFTS, []);
  return Array.isArray(list) ? list.map(String) : [];
}

function recordKnownGiftId(giftId: string): void {
  const merged = Array.from(new Set([...readKnownGiftIds(), giftId])).slice(-250);
  writeLocalJson(STORAGE_KEY_KNOWN_GIFTS, merged);
}

function commitGiftsLocal(gifts: SecretSantaGift[], deletedIds: Iterable<string> = readDeletedGiftIds()): SecretSantaGift[] {
  const next = mergeSecretSantaGifts(gifts, deletedIds);
  writeLocalJson(STORAGE_KEY_GIFTS, next);
  notifyListeners();
  return next;
}

async function upsertGiftToCloud(gift: SecretSantaGift, userId: string): Promise<void> {
  if (!isLiveSupabaseConfigured || !supabase) return;
  await supabase.from('question_responses').upsert({
    id: gift.id,
    question_id: SECRET_SANTA_GIFT_QID,
    user_id: userId,
    response: JSON.stringify(gift),
    is_shared: true,
  });
}

export const secretSantaService = {
  getCachedGifts(): SecretSantaGift[] {
    return mergeSecretSantaGifts(
      readLocalJson<SecretSantaGift[]>(STORAGE_KEY_GIFTS, []),
      readDeletedGiftIds()
    );
  },

  getCachedWishlists(): SecretSantaWishlist[] {
    return mergeSecretSantaWishlists(
      readLocalJson<SecretSantaWishlist[]>(STORAGE_KEY_WISHES, [])
    );
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  initRealtime(): () => void {
    return acquireSecretSantaRealtime(supabase, isLiveSupabaseConfigured);
  },

  async syncFromCloud(): Promise<void> {
    const localGifts = this.getCachedGifts();
    const localWishes = this.getCachedWishlists();
    if (!isLiveSupabaseConfigured || !supabase) return;

    try {
      const { data, error } = await supabase
        .from('question_responses')
        .select('id, user_id, question_id, response, created_at')
        .in('question_id', [SECRET_SANTA_GIFT_QID, SECRET_SANTA_WISH_QID]);

      if (error || !data) return;

      const remoteGifts: SecretSantaGift[] = [];
      const remoteWishes: SecretSantaWishlist[] = [];

      for (const row of data) {
        try {
          const payload = JSON.parse(row.response || '{}');
          if (row.question_id === SECRET_SANTA_GIFT_QID && payload.message) {
            remoteGifts.push({
              id: String(payload.id || row.id),
              senderId: String(payload.senderId || row.user_id),
              senderName: String(payload.senderName || 'Secret Santa'),
              recipientUsername: payload.recipientUsername === 'solomon' ? 'solomon' : 'noella',
              category: payload.category || 'letter',
              title: String(payload.title || 'Secret Santa Surprise'),
              clue: String(payload.clue || ''),
              message: String(payload.message),
              trackLink: payload.trackLink ? String(payload.trackLink) : undefined,
              voiceDataUrl:
                typeof payload.voiceDataUrl === 'string' && payload.voiceDataUrl.startsWith('data:audio/')
                  ? payload.voiceDataUrl
                  : undefined,
              voiceDuration:
                typeof payload.voiceDuration === 'number' && payload.voiceDuration > 0
                  ? payload.voiceDuration
                  : undefined,
              photoDataUrl:
                typeof payload.photoDataUrl === 'string' && payload.photoDataUrl.startsWith('data:image/')
                  ? payload.photoDataUrl
                  : undefined,
              revealMode: payload.revealMode === 'christmas' ? 'christmas' : 'anytime',
              createdAt: String(payload.createdAt || row.created_at || new Date().toISOString()),
              updatedAt: String(payload.updatedAt || row.created_at || new Date().toISOString()),
              unwrappedAt: payload.unwrappedAt ? String(payload.unwrappedAt) : undefined,
              thankYouNote: payload.thankYouNote ? String(payload.thankYouNote) : undefined,
              reactionEmoji: payload.reactionEmoji ? String(payload.reactionEmoji) : undefined,
            });
          } else if (row.question_id === SECRET_SANTA_WISH_QID && Array.isArray(payload.hints)) {
            remoteWishes.push({
              userId: String(payload.userId || row.user_id),
              userName: String(payload.userName || 'Garden'),
              hints: payload.hints.map(String),
              updatedAt: String(payload.updatedAt || row.created_at || new Date().toISOString()),
            });
          }
        } catch {
          // ignore malformed row payloads cleanly
        }
      }

      const reconciled = reconcileSecretSantaGiftsWithCloud({
        localGifts,
        remoteGifts,
        knownCloudIds: readKnownGiftIds(),
        deletedIds: readDeletedGiftIds(),
      });

      writeLocalJson(STORAGE_KEY_GIFTS, reconciled.mergedGifts);
      writeLocalJson(STORAGE_KEY_KNOWN_GIFTS, reconciled.nextKnownCloudIds);
      writeLocalJson(STORAGE_KEY_DELETED_GIFTS, reconciled.nextDeletedIds);
      writeLocalJson(
        STORAGE_KEY_WISHES,
        mergeSecretSantaWishlists([...localWishes, ...remoteWishes])
      );
      for (const prunedId of reconciled.prunedIds) {
        notificationService.removeNotificationsForEntity(prunedId);
      }
      notifyListeners();
    } catch (err) {
      console.warn('Secret Santa sync warning:', err);
    }
  },

  async saveWishlist(hints: string[]): Promise<SecretSantaWishlist> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const cleaned = hints.map((h) => h.trim()).filter(Boolean).slice(0, 5);
    const entry: SecretSantaWishlist = {
      userId: user.id,
      userName: user.displayName || (user.username === 'solomon' ? 'Solomon' : 'Noella'),
      hints: cleaned,
      updatedAt: new Date().toISOString(),
    };

    const next = mergeSecretSantaWishlists([...this.getCachedWishlists(), entry]);
    writeLocalJson(STORAGE_KEY_WISHES, next);
    notifyListeners();

    const rowId = `santa-wish-${user.id}`;
    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').upsert({
        id: rowId,
        question_id: SECRET_SANTA_WISH_QID,
        user_id: user.id,
        response: JSON.stringify(entry),
        is_shared: true,
      });
    }

    if (cleaned.length > 0) {
      notificationService.sendNotification({
        id: `notif-santa-wish-${user.id}-${entry.updatedAt}`,
        type: 'petal',
        title: 'Secret Santa Wishlist Updated 🎄',
        message: cleaned[0],
        targetTab: 'secret-santa',
        senderId: user.id,
        senderName: 'Secret Santa 🎅',
        recipientId: partner.id,
        isPrivate: false,
        entityId: rowId,
      });
    }

    return entry;
  },

  async sendGift(params: {
    category: SecretSantaCategory;
    title: string;
    clue: string;
    message: string;
    trackLink?: string;
    voiceDataUrl?: string;
    voiceDuration?: number;
    photoDataUrl?: string;
    revealMode: SecretSantaRevealMode;
  }): Promise<SecretSantaGift> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const trimmedMessage = params.message.trim();
    if (!trimmedMessage) {
      throw new Error('Write your Secret Santa message before wrapping the box.');
    }

    const nowIso = new Date().toISOString();
    const gift: SecretSantaGift = {
      id: `santa-gift-${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: user.id,
      senderName: user.displayName || (user.username === 'solomon' ? 'Solomon' : 'Noella'),
      recipientUsername: user.username === 'solomon' ? 'noella' : 'solomon',
      category: params.category,
      title: params.title.trim() || 'Secret Santa Surprise ✨',
      clue: params.clue.trim() || 'Wrapped right from the heart 🎄',
      message: trimmedMessage,
      trackLink: params.trackLink?.trim() || undefined,
      voiceDataUrl: params.voiceDataUrl || undefined,
      voiceDuration: params.voiceDuration || undefined,
      photoDataUrl: params.photoDataUrl || undefined,
      revealMode: params.revealMode,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    commitGiftsLocal([gift, ...this.getCachedGifts()]);
    recordKnownGiftId(gift.id);
    await upsertGiftToCloud(gift, user.id);

    notificationService.sendNotification({
      id: `notif-santa-sealed-${gift.id}`,
      type: 'petal',
      title: gift.revealMode === 'christmas' ? 'Christmas Box Held Till Dec 25 🎄' : 'Secret Santa Box Waiting 🎁',
      message: `${gift.title} · Hint: "${gift.clue}"`,
      targetTab: 'secret-santa',
      senderId: user.id,
      senderName: 'Secret Santa 🎅',
      recipientId: partner.id,
      isPrivate: false,
      entityId: gift.id,
    });

    return gift;
  },

  async updateGift(
    giftId: string,
    updates: {
      category: SecretSantaCategory;
      title: string;
      clue: string;
      message: string;
      trackLink?: string;
      voiceDataUrl?: string;
      voiceDuration?: number;
      photoDataUrl?: string;
      revealMode: SecretSantaRevealMode;
    }
  ): Promise<SecretSantaGift | null> {
    const user = authService.getAuthenticatedUser();
    if (!user) throw new Error('Sign in inside Our Garden to update this Secret Santa box.');
    const existing = this.getCachedGifts().find((g) => g.id === giftId);
    if (!existing || existing.senderId !== user.id || existing.unwrappedAt) return null;

    const trimmedMessage = updates.message.trim();
    if (!trimmedMessage) {
      throw new Error('Write your Secret Santa message before saving changes.');
    }

    const updated: SecretSantaGift = {
      ...existing,
      category: updates.category,
      title: updates.title.trim() || existing.title,
      clue: updates.clue.trim() || existing.clue,
      message: trimmedMessage,
      trackLink: updates.trackLink?.trim() || undefined,
      voiceDataUrl: updates.voiceDataUrl || undefined,
      voiceDuration: updates.voiceDuration || undefined,
      photoDataUrl: updates.photoDataUrl || undefined,
      revealMode: updates.revealMode,
      updatedAt: new Date().toISOString(),
    };

    commitGiftsLocal([...this.getCachedGifts(), updated]);
    await upsertGiftToCloud(updated, user.id);

    return updated;
  },

  async deleteGift(giftId: string): Promise<void> {
    const user = authService.getAuthenticatedUser();
    if (!user) return;
    const existing = this.getCachedGifts().find((g) => g.id === giftId);
    if (!existing || existing.senderId !== user.id) return;

    const deleted = recordDeletedGiftId(giftId);
    const next = mergeSecretSantaGifts(
      this.getCachedGifts().filter((g) => g.id !== giftId),
      deleted
    );
    commitGiftsLocal(next, deleted);
    notificationService.removeNotificationsForEntity(giftId);

    if (isLiveSupabaseConfigured && supabase) {
      await supabase
        .from('question_responses')
        .delete()
        .eq('id', giftId)
        .eq('user_id', user.id);
    }
  },

  async unwrapGift(giftId: string): Promise<SecretSantaGift | null> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const existing = this.getCachedGifts().find((g) => g.id === giftId);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const updated: SecretSantaGift = {
      ...existing,
      unwrappedAt: existing.unwrappedAt || nowIso,
      updatedAt: nowIso,
    };

    commitGiftsLocal([...this.getCachedGifts(), updated]);
    await upsertGiftToCloud(updated, user.id);

    notificationService.sendNotification({
      id: `notif-santa-open-${updated.id}`,
      type: 'petal',
      title: 'Secret Santa Unwrapped! 🎉',
      message: `${user.displayName} just opened "${updated.title}" 🎁`,
      targetTab: 'secret-santa',
      senderId: user.id,
      senderName: user.displayName,
      recipientId: partner.id,
      isPrivate: false,
      entityId: updated.id,
    });

    return updated;
  },

  async reactToGift(
    giftId: string,
    reactionEmoji: string,
    thankYouNote?: string
  ): Promise<SecretSantaGift | null> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const existing = this.getCachedGifts().find((g) => g.id === giftId);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const updated: SecretSantaGift = {
      ...existing,
      unwrappedAt: existing.unwrappedAt || nowIso,
      reactionEmoji,
      thankYouNote: thankYouNote?.trim() || existing.thankYouNote,
      updatedAt: nowIso,
    };

    commitGiftsLocal([...this.getCachedGifts(), updated]);
    await upsertGiftToCloud(updated, user.id);

    const reactSlug = reactionEmoji.codePointAt(0)?.toString(16) || 'react';
    notificationService.sendNotification({
      id: `notif-santa-react-${updated.id}-${reactSlug}`,
      type: 'petal',
      title: `Secret Santa Reaction ${reactionEmoji}`,
      message: `${updated.title}${updated.thankYouNote ? ` · “${updated.thankYouNote}”` : ''}`,
      targetTab: 'secret-santa',
      senderId: user.id,
      senderName: user.displayName,
      recipientId: partner.id,
      isPrivate: false,
      entityId: updated.id,
    });

    return updated;
  },
};

