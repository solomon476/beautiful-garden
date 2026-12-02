import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
import { authService } from './authService';
import {
  mergeChapterHeroRecords,
  type ChapterHeroRecord,
} from '../utils/chapterHelpers';

export const CHAPTER_HERO_QUESTION_ID = '__garden_chapter_hero__';
const STORAGE_KEY = 'perfect_time_chapter_heroes_v1';

export type { ChapterHeroRecord };

const listeners = new Set<() => void>();

function notifyHeroListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors cleanly
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('garden-chapter-hero-updated'));
  }
}

function readLocalHeroMap(): Record<string, ChapterHeroRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ChapterHeroRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalHeroMap(map: Record<string, ChapterHeroRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors cleanly
  }
}

export const chapterHeroService = {
  getHeroMap(): Record<string, ChapterHeroRecord> {
    return readLocalHeroMap();
  },

  getHeroForChapter(chapterId: string): ChapterHeroRecord | undefined {
    const rec = readLocalHeroMap()[chapterId];
    return rec && rec.photoUrl ? rec : undefined;
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  async syncFromCloud(): Promise<Record<string, ChapterHeroRecord>> {
    const localMap = readLocalHeroMap();
    if (!isLiveSupabaseConfigured || !supabase) {
      return localMap;
    }

    try {
      const { data, error } = await supabase
        .from('question_responses')
        .select('id, user_id, response, created_at')
        .eq('question_id', CHAPTER_HERO_QUESTION_ID);

      if (error || !data) {
        return localMap;
      }

      const parsedRecords: ChapterHeroRecord[] = [];
      for (const row of data) {
        try {
          const payload = JSON.parse(row.response || '{}') as Partial<ChapterHeroRecord>;
          if (payload.chapterId && typeof payload.photoUrl === 'string') {
            parsedRecords.push({
              chapterId: payload.chapterId,
              photoUrl: payload.photoUrl,
              memoryId: payload.memoryId,
              monochrome: payload.monochrome,
              updatedAt: payload.updatedAt || row.created_at || new Date(0).toISOString(),
              updatedBy: payload.updatedBy || row.user_id || 'unknown',
              updatedByName: payload.updatedByName || 'Solomon',
            });
          }
        } catch {
          // skip malformed rows
        }
      }

      const merged = mergeChapterHeroRecords([
        ...Object.values(localMap),
        ...parsedRecords,
      ]);
      writeLocalHeroMap(merged);
      notifyHeroListeners();
      return merged;
    } catch (err) {
      console.warn('Chapter hero sync warning:', err);
      return localMap;
    }
  },

  initRealtime(): () => void {
    if (!isLiveSupabaseConfigured || !supabase) {
      return () => {};
    }

    const client = supabase;
    const channel = client
      .channel('garden-chapter-hero-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'question_responses',
          filter: `question_id=eq.${CHAPTER_HERO_QUESTION_ID}`,
        },
        () => {
          void this.syncFromCloud();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  },

  async setChapterHeroPhoto(
    chapterId: string,
    photoUrl: string,
    options?: { memoryId?: string; monochrome?: boolean }
  ): Promise<ChapterHeroRecord> {
    const user = authService.getCurrentUser();
    const record: ChapterHeroRecord = {
      chapterId,
      photoUrl: photoUrl.trim(),
      memoryId: options?.memoryId,
      monochrome: options?.monochrome ?? false,
      updatedAt: new Date().toISOString(),
      updatedBy: user.id,
      updatedByName: user.displayName || 'Solomon',
    };

    const nextMap = {
      ...readLocalHeroMap(),
      [chapterId]: record,
    };
    writeLocalHeroMap(nextMap);
    notifyHeroListeners();

    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('question_responses').upsert({
          id: `chapter-hero-${chapterId}-${user.id}`,
          question_id: CHAPTER_HERO_QUESTION_ID,
          user_id: user.id,
          response: JSON.stringify(record),
          is_shared: true,
        });
      } catch (err) {
        console.warn('Could not save chapter hero override to cloud:', err);
      }
    }

    return record;
  },

  async resetChapterHero(chapterId: string): Promise<ChapterHeroRecord> {
    return this.setChapterHeroPhoto(chapterId, '', { memoryId: undefined, monochrome: false });
  },
};

