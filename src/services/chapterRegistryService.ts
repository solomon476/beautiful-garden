import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
import { authService } from './authService';
import { createRefCountedRealtime } from '../utils/realtimeSingleton';
import {
  mergeCustomChapterRecords,
  type CustomChapterRecord,
  type ChapterEnvironmentType,
  type ChapterLayoutMode,
  type ChapterSectionKey,
} from '../utils/chapterOwnership';

export const CUSTOM_CHAPTER_QUESTION_ID = '__garden_custom_chapter__';
const STORAGE_KEY = 'perfect_time_custom_chapters_v1';

export type { CustomChapterRecord };

const listeners = new Set<() => void>();

function notifyRegistryListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors cleanly
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('garden-custom-chapters-updated'));
  }
}

function readLocalCustomChapters(): CustomChapterRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomChapterRecord[];
    return Array.isArray(parsed) ? mergeCustomChapterRecords(parsed) : [];
  } catch {
    return [];
  }
}

function writeLocalCustomChapters(list: CustomChapterRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mergeCustomChapterRecords(list)));
  } catch {
    // ignore storage errors cleanly
  }
}

export function slugifyChapterId(title: string, chapterNumber: number): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `chapter-${chapterNumber}-${clean || 'moment'}-${Date.now().toString(36)}`;
}

const acquireCustomChapterRealtime = createRefCountedRealtime(
  'garden-custom-chapters-sync',
  (channel) =>
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'question_responses',
        filter: `question_id=eq.${CUSTOM_CHAPTER_QUESTION_ID}`,
      },
      () => {
        void chapterRegistryService.syncFromCloud();
      }
    )
);

export const chapterRegistryService = {
  getCustomChapters(): CustomChapterRecord[] {
    return readLocalCustomChapters();
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  async syncFromCloud(): Promise<CustomChapterRecord[]> {
    const localList = readLocalCustomChapters();
    if (!isLiveSupabaseConfigured || !supabase) {
      return localList;
    }

    try {
      const { data, error } = await supabase
        .from('question_responses')
        .select('id, user_id, response, created_at')
        .eq('question_id', CUSTOM_CHAPTER_QUESTION_ID);

      if (error || !data) {
        return localList;
      }

      const remoteList: CustomChapterRecord[] = [];
      for (const row of data) {
        try {
          const payload = JSON.parse(row.response || '{}') as Partial<CustomChapterRecord>;
          if (payload.id && payload.title) {
            remoteList.push({
              id: payload.id,
              chapterNumber: payload.chapterNumber || 3,
              title: payload.title,
              shortLabel: payload.shortLabel || payload.title,
              subtitle: payload.subtitle || '',
              occasionLabel: payload.occasionLabel || 'Special Chapter',
              eventDateLabel: payload.eventDateLabel || '',
              environmentType: payload.environmentType || 'starlit-horizon',
              accentTheme: payload.accentTheme || 'lavender-twilight',
              layoutMode: payload.layoutMode || 'curated-sections',
              enabledSections: payload.enabledSections || ['welcome', 'memories'],
              requiresManualUnlock: payload.requiresManualUnlock ?? true,
              deleted: Boolean(payload.deleted),
              updatedAt: payload.updatedAt || row.created_at || new Date().toISOString(),
              createdBy: payload.createdBy || row.user_id || 'unknown',
              createdByName: payload.createdByName || 'Solomon',
            });
          }
        } catch {
          // skip malformed rows cleanly
        }
      }

      const merged = mergeCustomChapterRecords([...localList, ...remoteList]);
      writeLocalCustomChapters(merged);
      notifyRegistryListeners();
      return merged;
    } catch (err) {
      console.warn('Custom chapter sync warning:', err);
      return localList;
    }
  },

  initRealtime(): () => void {
    return acquireCustomChapterRealtime(supabase, isLiveSupabaseConfigured);
  },

  async saveCustomChapter(input: {
    id?: string;
    chapterNumber: number;
    title: string;
    shortLabel?: string;
    subtitle?: string;
    occasionLabel?: string;
    eventDateLabel?: string;
    environmentType: ChapterEnvironmentType;
    accentTheme: CustomChapterRecord['accentTheme'];
    layoutMode: ChapterLayoutMode;
    enabledSections: ChapterSectionKey[];
    requiresManualUnlock?: boolean;
  }): Promise<CustomChapterRecord> {
    const user = authService.getCurrentUser();
    const id = input.id || slugifyChapterId(input.title, input.chapterNumber);
    const record: CustomChapterRecord = {
      id,
      chapterNumber: input.chapterNumber,
      title: input.title.trim(),
      shortLabel: (input.shortLabel || input.title).trim(),
      subtitle: (input.subtitle || '').trim(),
      occasionLabel: (input.occasionLabel || 'Shared Chapter').trim(),
      eventDateLabel: (input.eventDateLabel || '').trim(),
      environmentType: input.environmentType,
      accentTheme: input.accentTheme,
      layoutMode: input.layoutMode,
      enabledSections:
        input.enabledSections.length > 0 ? input.enabledSections : ['welcome'],
      requiresManualUnlock: input.requiresManualUnlock ?? true,
      deleted: false,
      updatedAt: new Date().toISOString(),
      createdBy: user.id,
      createdByName: user.displayName || 'Solomon',
    };

    const next = mergeCustomChapterRecords([...readLocalCustomChapters(), record]);
    writeLocalCustomChapters(next);
    notifyRegistryListeners();

    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('question_responses').upsert({
          id: `custom-chapter-${record.id}`,
          question_id: CUSTOM_CHAPTER_QUESTION_ID,
          user_id: user.id,
          response: JSON.stringify(record),
          is_shared: true,
        });
      } catch (err) {
        console.warn('Could not save custom chapter to cloud:', err);
      }
    }

    return record;
  },
};

