import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
import { authService } from './authService';
import { createRefCountedRealtime } from '../utils/realtimeSingleton';
import {
  CHAPTER_2_RESET_EPOCH_ISO,
  isStalePreResetUnlock,
  mergeChapterUnlockRecords,
  type ChapterUnlockRecord,
} from '../utils/chapterHelpers';

export const CHAPTER_UNLOCK_QUESTION_ID = '__garden_chapter_unlock__';
const STORAGE_KEY = 'perfect_time_chapter_unlocks_v1';

export { CHAPTER_2_RESET_EPOCH_ISO, isStalePreResetUnlock };
export type { ChapterUnlockRecord };

const listeners = new Set<() => void>();

function notifyChapterListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors cleanly
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('garden-chapters-updated'));
  }
}

function readLocalUnlockMap(): Record<string, ChapterUnlockRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ChapterUnlockRecord>;
    if (!parsed || typeof parsed !== 'object') return {};
    const cleaned: Record<string, ChapterUnlockRecord> = {};
    for (const [k, rec] of Object.entries(parsed)) {
      if (rec && !isStalePreResetUnlock(rec)) {
        cleaned[k] = rec;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function writeLocalUnlockMap(map: Record<string, ChapterUnlockRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage limits
  }
}

const acquireChapterUnlockRealtime = createRefCountedRealtime(
  'garden-chapter-unlock-sync',
  (channel) =>
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'question_responses',
        filter: `question_id=eq.${CHAPTER_UNLOCK_QUESTION_ID}`,
      },
      () => {
        void chapterUnlockService.syncFromCloud();
      }
    )
);

export const chapterUnlockService = {
  getUnlockMap(): Record<string, ChapterUnlockRecord> {
    return readLocalUnlockMap();
  },

  getUnlockedChapterIds(): string[] {
    const map = readLocalUnlockMap();
    return Object.values(map)
      .filter((r) => Boolean(r.unlocked))
      .map((r) => r.chapterId);
  },

  getLockedChapterIds(): string[] {
    const map = readLocalUnlockMap();
    return Object.values(map)
      .filter((r) => r.unlocked === false)
      .map((r) => r.chapterId);
  },

  isUnlocked(chapterId: string): boolean {
    const map = readLocalUnlockMap();
    return Boolean(map[chapterId]?.unlocked);
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  async syncFromCloud(): Promise<Record<string, ChapterUnlockRecord>> {
    const localMap = readLocalUnlockMap();
    if (!isLiveSupabaseConfigured || !supabase) {
      return localMap;
    }

    try {
      const { data, error } = await supabase
        .from('question_responses')
        .select('id, user_id, response, created_at')
        .eq('question_id', CHAPTER_UNLOCK_QUESTION_ID);

      if (error || !data) {
        return localMap;
      }

      const parsedRecords: ChapterUnlockRecord[] = [];
      for (const row of data) {
        try {
          const payload = JSON.parse(row.response || '{}') as Partial<ChapterUnlockRecord>;
          if (payload.chapterId && typeof payload.unlocked === 'boolean') {
            const candidate: ChapterUnlockRecord = {
              chapterId: payload.chapterId,
              unlocked: payload.unlocked,
              updatedAt: payload.updatedAt || row.created_at || new Date(0).toISOString(),
              updatedBy: payload.updatedBy || row.user_id || 'unknown',
              updatedByName: payload.updatedByName || 'Solomon',
            };
            if (!isStalePreResetUnlock(candidate)) {
              parsedRecords.push(candidate);
            }
          }
        } catch {
          // skip malformed rows
        }
      }

      const merged = mergeChapterUnlockRecords([
        ...Object.values(localMap),
        ...parsedRecords,
      ]);

      writeLocalUnlockMap(merged);
      notifyChapterListeners();
      return merged;
    } catch (err) {
      console.warn('Chapter unlock sync warning:', err);
      return localMap;
    }
  },

  initRealtime(): () => void {
    return acquireChapterUnlockRealtime(supabase, isLiveSupabaseConfigured);
  },

  async setChapterUnlocked(chapterId: string, unlocked: boolean): Promise<ChapterUnlockRecord> {
    const user = authService.getAuthenticatedUser();
    const isPartnerMember = user && (user.username === 'solomon' || user.username === 'noella');
    if (!isPartnerMember) {
      throw new Error('Please sign in as Solomon or Noella to update chapter activation state.');
    }
    const defaultName = user.username === 'noella' ? 'Noella' : 'Solomon';
    const record: ChapterUnlockRecord = {
      chapterId,
      unlocked,
      updatedAt: new Date().toISOString(),
      updatedBy: user.id,
      updatedByName: user.displayName || defaultName,
    };

    const nextMap = {
      ...readLocalUnlockMap(),
      [chapterId]: record,
    };
    writeLocalUnlockMap(nextMap);
    notifyChapterListeners();

    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('question_responses').upsert({
          id: `chapter-unlock-${chapterId}-${user.id}`,
          question_id: CHAPTER_UNLOCK_QUESTION_ID,
          user_id: user.id,
          response: JSON.stringify(record),
          is_shared: true,
        });
      } catch (err) {
        console.warn('Could not save chapter unlock to cloud:', err);
      }
    }

    return record;
  },
};
