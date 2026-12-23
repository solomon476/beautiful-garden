import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
import { authService } from './authService';
import { notificationService } from './notificationService';
import { createRefCountedRealtime } from '../utils/realtimeSingleton';
import {
  mergeChapter2RecapEntries,
  mergeChapter2BottleNotes,
  mergeChapter2PassClaims,
  type Chapter2RecapPromptId,
  type Chapter2RecapEntry,
  type Chapter2BottleNote,
  type Chapter2PassClaim,
} from '../utils/chapter2Helpers';

export const CH2_RECAP_QUESTION_ID = '__garden_ch2_recap__';
export const CH2_BOTTLE_QUESTION_ID = '__garden_ch2_bottle__';
export const CH2_PASS_QUESTION_ID = '__garden_ch2_pass__';

const STORAGE_KEY_RECAP = 'pt_ch2_recap_v1';
const STORAGE_KEY_BOTTLE = 'pt_ch2_bottle_v1';
const STORAGE_KEY_PASS = 'pt_ch2_pass_v1';

// Cleared AI-seeded Solomon rows — pruned from cached devices when absent in cloud.
const RETIRED_BOTTLE_IDS = new Set([
  'ch2-bottle-user-solomon-uuid-dec15-open-note',
]);
const RETIRED_RECAP_ROW_IDS = new Set([
  'ch2-recap-highlight-user-solomon-uuid',
  'ch2-recap-vibe-user-solomon-uuid',
  'ch2-recap-next-user-solomon-uuid',
]);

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
    // ignore storage quota errors cleanly
  }
}

const acquireChapter2Realtime = createRefCountedRealtime(
  'garden-chapter2-interactive-sync',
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
        if (
          qid === CH2_RECAP_QUESTION_ID ||
          qid === CH2_BOTTLE_QUESTION_ID ||
          qid === CH2_PASS_QUESTION_ID
        ) {
          void chapter2ActivityService.syncFromCloud();
        }
      }
    )
);

export const chapter2ActivityService = {
  getCachedRecap(): Chapter2RecapEntry[] {
    return readLocalJson<Chapter2RecapEntry[]>(STORAGE_KEY_RECAP, []);
  },

  getCachedBottleNotes(): Chapter2BottleNote[] {
    return readLocalJson<Chapter2BottleNote[]>(STORAGE_KEY_BOTTLE, []);
  },

  getCachedPassClaims(): Record<string, Chapter2PassClaim> {
    const cached = readLocalJson<Record<string, Chapter2PassClaim>>(STORAGE_KEY_PASS, {});
    return mergeChapter2PassClaims(Object.values(cached));
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  initRealtime(): () => void {
    return acquireChapter2Realtime(supabase, isLiveSupabaseConfigured);
  },

  async syncFromCloud(): Promise<void> {
    const localRecap = this.getCachedRecap();
    const localBottles = this.getCachedBottleNotes();
    const localPasses = this.getCachedPassClaims();

    if (!isLiveSupabaseConfigured || !supabase) return;

    try {
      const { data, error } = await supabase
        .from('question_responses')
        .select('id, user_id, question_id, response, created_at')
        .in('question_id', [
          CH2_RECAP_QUESTION_ID,
          CH2_BOTTLE_QUESTION_ID,
          CH2_PASS_QUESTION_ID,
        ]);

      if (error || !data) return;

      const remoteRecaps: Chapter2RecapEntry[] = [];
      const remoteBottles: Chapter2BottleNote[] = [];
      const remotePasses: Chapter2PassClaim[] = [];

      for (const row of data) {
        try {
          const payload = JSON.parse(row.response || '{}');
          if (row.question_id === CH2_RECAP_QUESTION_ID && payload.promptId && payload.answer) {
            remoteRecaps.push({
              promptId: payload.promptId,
              userId: payload.userId || row.user_id,
              userName: payload.userName || 'Garden',
              answer: String(payload.answer),
              updatedAt: payload.updatedAt || row.created_at || new Date(0).toISOString(),
            });
          } else if (row.question_id === CH2_BOTTLE_QUESTION_ID && payload.message) {
            remoteBottles.push({
              id: payload.id || row.id,
              authorId: payload.authorId || row.user_id,
              authorName: payload.authorName || 'Garden',
              message: String(payload.message),
              createdAt: payload.createdAt || row.created_at || new Date().toISOString(),
            });
          } else if (row.question_id === CH2_PASS_QUESTION_ID && payload.passId) {
            remotePasses.push({
              passId: payload.passId,
              perkTitle: String(payload.perkTitle || ''),
              perkDescription: String(payload.perkDescription || ''),
              note: payload.note ? String(payload.note) : undefined,
              status: payload.status === 'fulfilled' ? 'fulfilled' : 'claimed',
              claimedBy: String(payload.claimedBy || row.user_id),
              claimedByName: String(payload.claimedByName || 'Noella'),
              claimedAt: String(payload.claimedAt || row.created_at || new Date().toISOString()),
              updatedAt: String(payload.updatedAt || row.created_at || new Date().toISOString()),
            });
          }
        } catch {
          // ignore malformed row payloads cleanly
        }
      }

      const remoteRecapRowIds = new Set(
        remoteRecaps.map((r) => `ch2-recap-${r.promptId}-${r.userId}`)
      );
      const remoteBottleIds = new Set(remoteBottles.map((b) => b.id));
      const prunedIds: string[] = [];

      const activeLocalRecap = localRecap.filter((r) => {
        const rowId = `ch2-recap-${r.promptId}-${r.userId}`;
        if (RETIRED_RECAP_ROW_IDS.has(rowId) && !remoteRecapRowIds.has(rowId)) {
          prunedIds.push(rowId);
          return false;
        }
        return true;
      });
      const activeLocalBottles = localBottles.filter((b) => {
        if (RETIRED_BOTTLE_IDS.has(b.id) && !remoteBottleIds.has(b.id)) {
          prunedIds.push(b.id);
          return false;
        }
        return true;
      });

      writeLocalJson(
        STORAGE_KEY_RECAP,
        mergeChapter2RecapEntries([...activeLocalRecap, ...remoteRecaps])
      );
      writeLocalJson(
        STORAGE_KEY_BOTTLE,
        mergeChapter2BottleNotes([...activeLocalBottles, ...remoteBottles])
      );
      writeLocalJson(
        STORAGE_KEY_PASS,
        mergeChapter2PassClaims([...Object.values(localPasses), ...remotePasses])
      );
      for (const prunedId of prunedIds) {
        notificationService.removeNotificationsForEntity(prunedId);
      }
      notifyListeners();
    } catch (err) {
      console.warn('Chapter 2 interactive sync warning:', err);
    }
  },

  async saveRecapAnswer(promptId: Chapter2RecapPromptId, answer: string): Promise<void> {
    const trimmed = answer.trim();
    if (!trimmed) return;
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const record: Chapter2RecapEntry = {
      promptId,
      userId: user.id,
      userName: user.displayName || (user.username === 'solomon' ? 'Solomon' : 'Noella'),
      answer: trimmed,
      updatedAt: new Date().toISOString(),
    };

    const next = mergeChapter2RecapEntries([...this.getCachedRecap(), record]);
    writeLocalJson(STORAGE_KEY_RECAP, next);
    notifyListeners();

    const rowId = `ch2-recap-${promptId}-${user.id}`;
    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').upsert({
        id: rowId,
        question_id: CH2_RECAP_QUESTION_ID,
        user_id: user.id,
        response: JSON.stringify(record),
        is_shared: true,
      });
    }

    notificationService.sendNotification({
      type: 'letter',
      title: 'Chapter 2 Highlight Added ✨',
      message: `${record.userName} answered a link-up prompt: "${trimmed.slice(0, 56)}${trimmed.length > 56 ? '...' : ''}"`,
      targetTab: 'garden',
      senderId: user.id,
      senderName: record.userName,
      recipientId: partner.id,
      isPrivate: false,
      entityId: rowId,
    });
  },

  async addBottleNote(message: string): Promise<Chapter2BottleNote> {
    const trimmed = message.trim();
    if (!trimmed) {
      throw new Error('Write a short note before tossing it in the bottle.');
    }
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const note: Chapter2BottleNote = {
      id: `ch2-bottle-${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorId: user.id,
      authorName: user.displayName || (user.username === 'solomon' ? 'Solomon' : 'Noella'),
      message: trimmed,
      createdAt: new Date().toISOString(),
    };

    const next = mergeChapter2BottleNotes([note, ...this.getCachedBottleNotes()]);
    writeLocalJson(STORAGE_KEY_BOTTLE, next);
    notifyListeners();

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').upsert({
        id: note.id,
        question_id: CH2_BOTTLE_QUESTION_ID,
        user_id: user.id,
        response: JSON.stringify(note),
        is_shared: true,
      });
    }

    notificationService.sendNotification({
      type: 'petal',
      title: 'Message in a Bottle 🍾',
      message: `${trimmed.slice(0, 72)}${trimmed.length > 72 ? '...' : ''}`,
      targetTab: 'garden',
      senderId: user.id,
      senderName: note.authorName,
      recipientId: partner.id,
      isPrivate: false,
      entityId: note.id,
    });

    return note;
  },

  async deleteBottleNote(id: string): Promise<void> {
    const user = authService.getCurrentUser();
    const current = this.getCachedBottleNotes();
    const target = current.find((n) => n.id === id);
    if (!target || target.authorId !== user.id) return;

    writeLocalJson(
      STORAGE_KEY_BOTTLE,
      current.filter((n) => n.id !== id)
    );
    notifyListeners();

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').delete().eq('id', id).eq('user_id', user.id);
    }
  },

  async claimPass(params: {
    passId: string;
    perkTitle: string;
    perkDescription: string;
    note?: string;
  }): Promise<Chapter2PassClaim> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const nowIso = new Date().toISOString();
    const claim: Chapter2PassClaim = {
      passId: params.passId,
      perkTitle: params.perkTitle,
      perkDescription: params.perkDescription,
      note: params.note?.trim() || undefined,
      status: 'claimed',
      claimedBy: user.id,
      claimedByName: user.displayName || (user.username === 'solomon' ? 'Solomon' : 'Noella'),
      claimedAt: nowIso,
      updatedAt: nowIso,
    };

    const existing = this.getCachedPassClaims();
    writeLocalJson(STORAGE_KEY_PASS, { ...existing, [claim.passId]: claim });
    notifyListeners();

    const rowId = `ch2-pass-${claim.passId}`;
    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').upsert({
        id: rowId,
        question_id: CH2_PASS_QUESTION_ID,
        user_id: user.id,
        response: JSON.stringify(claim),
        is_shared: true,
      });
    }

    notificationService.sendNotification({
      type: 'petal',
      title: 'Chapter 2 Pass Claimed ✨',
      message: `${claim.claimedByName} claimed "${claim.perkTitle}"${claim.note ? ` · "${claim.note}"` : ''}`,
      targetTab: 'garden',
      senderId: user.id,
      senderName: claim.claimedByName,
      recipientId: partner.id,
      isPrivate: false,
      entityId: rowId,
    });

    return claim;
  },

  async markPassFulfilled(passId: string): Promise<void> {
    const user = authService.getCurrentUser();
    const existing = this.getCachedPassClaims()[passId];
    if (!existing) return;

    const updated: Chapter2PassClaim = {
      ...existing,
      status: 'fulfilled',
      updatedAt: new Date().toISOString(),
    };
    writeLocalJson(STORAGE_KEY_PASS, {
      ...this.getCachedPassClaims(),
      [passId]: updated,
    });
    notifyListeners();

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').upsert({
        id: `ch2-pass-${passId}`,
        question_id: CH2_PASS_QUESTION_ID,
        user_id: user.id,
        response: JSON.stringify(updated),
        is_shared: true,
      });
    }
  },
};
