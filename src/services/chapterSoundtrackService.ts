import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
import { authService } from './authService';
import { createRefCountedRealtime } from '../utils/realtimeSingleton';
import {
  mergeChapterSoundtrackRecords,
  type ChapterSoundtrackRecord,
} from '../utils/chapterHelpers';

export const CHAPTER_SOUNDTRACK_QUESTION_ID = '__garden_chapter_soundtrack__';
const STORAGE_KEY = 'perfect_time_chapter_soundtracks_v1';

export type { ChapterSoundtrackRecord };

const listeners = new Set<() => void>();

function notifySoundtrackListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors cleanly
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('garden-chapter-soundtrack-updated'));
  }
}

function readLocalSoundtrackMap(): Record<string, ChapterSoundtrackRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ChapterSoundtrackRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalSoundtrackMap(map: Record<string, ChapterSoundtrackRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota limits cleanly
  }
}

const acquireChapterSoundtrackRealtime = createRefCountedRealtime(
  'garden-chapter-soundtrack-sync',
  (channel) =>
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'question_responses',
        filter: `question_id=eq.${CHAPTER_SOUNDTRACK_QUESTION_ID}`,
      },
      () => {
        void chapterSoundtrackService.syncFromCloud();
      }
    )
);

export const chapterSoundtrackService = {
  getSoundtrackMap(): Record<string, ChapterSoundtrackRecord> {
    return readLocalSoundtrackMap();
  },

  getSoundtrackForChapter(chapterId: string): ChapterSoundtrackRecord | undefined {
    const rec = readLocalSoundtrackMap()[chapterId];
    return rec && rec.audioUrl.trim() ? rec : undefined;
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  async syncFromCloud(): Promise<Record<string, ChapterSoundtrackRecord>> {
    const localMap = readLocalSoundtrackMap();
    if (!isLiveSupabaseConfigured || !supabase) {
      return localMap;
    }

    try {
      const { data, error } = await supabase
        .from('question_responses')
        .select('id, user_id, response, created_at')
        .eq('question_id', CHAPTER_SOUNDTRACK_QUESTION_ID);

      if (error || !data) {
        return localMap;
      }

      const parsedRecords: ChapterSoundtrackRecord[] = [];
      for (const row of data) {
        try {
          const payload = JSON.parse(row.response || '{}') as Partial<ChapterSoundtrackRecord>;
          if (payload.chapterId && typeof payload.audioUrl === 'string') {
            parsedRecords.push({
              chapterId: payload.chapterId,
              audioUrl: payload.audioUrl,
              title: payload.title || 'Chapter Soundtrack',
              artist: payload.artist || 'Custom Selection',
              sourceSongId: payload.sourceSongId,
              updatedAt: payload.updatedAt || row.created_at || new Date(0).toISOString(),
              updatedBy: payload.updatedBy || row.user_id || 'unknown',
              updatedByName: payload.updatedByName || 'Solomon',
            });
          }
        } catch {
          // skip malformed rows cleanly
        }
      }

      const merged = mergeChapterSoundtrackRecords([
        ...Object.values(localMap),
        ...parsedRecords,
      ]);
      writeLocalSoundtrackMap(merged);
      notifySoundtrackListeners();
      return merged;
    } catch (err) {
      console.warn('Chapter soundtrack sync warning:', err);
      return localMap;
    }
  },

  initRealtime(): () => void {
    return acquireChapterSoundtrackRealtime(supabase, isLiveSupabaseConfigured);
  },

  async setChapterSoundtrack(
    chapterId: string,
    input: {
      audioUrl: string;
      title: string;
      artist: string;
      sourceSongId?: string;
    }
  ): Promise<ChapterSoundtrackRecord> {
    const user = authService.getCurrentUser();
    const record: ChapterSoundtrackRecord = {
      chapterId,
      audioUrl: input.audioUrl.trim(),
      title: input.title.trim() || 'Chapter Soundtrack',
      artist: input.artist.trim() || 'Shared Pick',
      sourceSongId: input.sourceSongId,
      updatedAt: new Date().toISOString(),
      updatedBy: user.id,
      updatedByName: user.displayName || 'Solomon',
    };

    const nextMap = {
      ...readLocalSoundtrackMap(),
      [chapterId]: record,
    };
    writeLocalSoundtrackMap(nextMap);
    notifySoundtrackListeners();

    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('question_responses').upsert({
          id: `chapter-soundtrack-${chapterId}-${user.id}`,
          question_id: CHAPTER_SOUNDTRACK_QUESTION_ID,
          user_id: user.id,
          response: JSON.stringify(record),
          is_shared: true,
        });
      } catch (err) {
        console.warn('Could not save chapter soundtrack to cloud:', err);
      }
    }

    return record;
  },

  async clearChapterSoundtrack(chapterId: string): Promise<ChapterSoundtrackRecord> {
    return this.setChapterSoundtrack(chapterId, {
      audioUrl: '',
      title: '',
      artist: '',
    });
  },
};

