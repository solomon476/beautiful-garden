import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
import { authService } from './authService';
import { createRefCountedRealtime } from '../utils/realtimeSingleton';
import type { ChapterSharedItem, ShareableEntityType } from '../types/garden';
import {
  DEFAULT_OWNER_CHAPTER_ID,
  dedupeChapterSharedItems,
  mergeChapterItemOwnerRecords,
  type ChapterItemOwnerRecord,
} from '../utils/chapterOwnership';

export const CHAPTER_SHARE_QUESTION_ID = '__garden_chapter_share__';
export const CHAPTER_ITEM_OWNER_QUESTION_ID = '__garden_chapter_item_owner__';

const SHARE_STORAGE_KEY = 'perfect_time_chapter_shares_v1';
const OWNER_STORAGE_KEY = 'perfect_time_chapter_item_owners_v1';

const listeners = new Set<() => void>();

function notifyShareListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors cleanly
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('garden-chapter-ownership-updated'));
  }
}

function readLocalShares(): ChapterSharedItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SHARE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChapterSharedItem[];
    return Array.isArray(parsed) ? dedupeChapterSharedItems(parsed) : [];
  } catch {
    return [];
  }
}

function writeLocalShares(shares: ChapterSharedItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SHARE_STORAGE_KEY, JSON.stringify(dedupeChapterSharedItems(shares)));
  } catch {
    // ignore storage quota errors cleanly
  }
}

function readLocalOwners(): Record<string, ChapterItemOwnerRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(OWNER_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ChapterItemOwnerRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalOwners(map: Record<string, ChapterItemOwnerRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(OWNER_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors cleanly
  }
}

const acquireOwnershipRealtime = createRefCountedRealtime(
  'garden-chapter-ownership-sync',
  (channel) =>
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'question_responses',
      },
      (payload) => {
        const qid = (payload.new as { question_id?: string } | null)?.question_id;
        if (
          qid === CHAPTER_SHARE_QUESTION_ID ||
          qid === CHAPTER_ITEM_OWNER_QUESTION_ID
        ) {
          void chapterShareService.syncFromCloud();
        }
      }
    )
);

export const chapterShareService = {
  getShares(): ChapterSharedItem[] {
    return readLocalShares();
  },

  getOwnershipMap(): Record<string, ChapterItemOwnerRecord> {
    return readLocalOwners();
  },

  getOwnerChapterForItem(entityId: string, explicitChapterId?: string): string {
    const owners = readLocalOwners();
    return owners[entityId]?.chapterId || explicitChapterId || DEFAULT_OWNER_CHAPTER_ID;
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  async syncFromCloud(): Promise<void> {
    const localShares = readLocalShares();
    const localOwners = readLocalOwners();
    if (!isLiveSupabaseConfigured || !supabase) {
      return;
    }

    try {
      const [{ data: shareRows }, { data: ownerRows }] = await Promise.all([
        supabase
          .from('question_responses')
          .select('id, user_id, response, created_at')
          .eq('question_id', CHAPTER_SHARE_QUESTION_ID),
        supabase
          .from('question_responses')
          .select('id, user_id, response, created_at')
          .eq('question_id', CHAPTER_ITEM_OWNER_QUESTION_ID),
      ]);

      const remoteShares: ChapterSharedItem[] = [];
      const removedShareKeys = new Set<string>();
      for (const row of shareRows || []) {
        try {
          const payload = JSON.parse(row.response || '{}') as Partial<
            ChapterSharedItem & { deleted?: boolean }
          >;
          if (!payload.chapterId || !payload.entityType || !payload.entityId) continue;
          const key = `${payload.chapterId}::${payload.entityType}::${payload.entityId}`;
          if (payload.deleted) {
            removedShareKeys.add(key);
            continue;
          }
          remoteShares.push({
            id: payload.id || row.id,
            chapterId: payload.chapterId,
            entityType: payload.entityType,
            entityId: payload.entityId,
            sharedBy: payload.sharedBy || row.user_id || 'unknown',
            sharedByName: payload.sharedByName,
            createdAt: payload.createdAt || row.created_at || new Date().toISOString(),
          });
        } catch {
          // ignore malformed rows
        }
      }

      const mergedShares = dedupeChapterSharedItems([...localShares, ...remoteShares]).filter(
        (s) => !removedShareKeys.has(`${s.chapterId}::${s.entityType}::${s.entityId}`)
      );
      writeLocalShares(mergedShares);

      const remoteOwners: ChapterItemOwnerRecord[] = [];
      for (const row of ownerRows || []) {
        try {
          const payload = JSON.parse(row.response || '{}') as Partial<ChapterItemOwnerRecord>;
          if (payload.entityId && payload.chapterId && payload.entityType) {
            remoteOwners.push({
              entityId: payload.entityId,
              entityType: payload.entityType,
              chapterId: payload.chapterId,
              updatedAt: payload.updatedAt || row.created_at || new Date(0).toISOString(),
              updatedBy: payload.updatedBy || row.user_id || 'unknown',
            });
          }
        } catch {
          // ignore malformed rows
        }
      }

      const mergedOwners = mergeChapterItemOwnerRecords([
        ...Object.values(localOwners),
        ...remoteOwners,
      ]);
      writeLocalOwners(mergedOwners);
      notifyShareListeners();
    } catch (err) {
      console.warn('Chapter ownership/share sync warning:', err);
    }
  },

  initRealtime(): () => void {
    return acquireOwnershipRealtime(supabase, isLiveSupabaseConfigured);
  },

  async setItemChapter(
    entityType: ShareableEntityType,
    entityId: string,
    chapterId: string
  ): Promise<ChapterItemOwnerRecord> {
    const user = authService.getCurrentUser();
    const record: ChapterItemOwnerRecord = {
      entityType,
      entityId,
      chapterId: chapterId || DEFAULT_OWNER_CHAPTER_ID,
      updatedAt: new Date().toISOString(),
      updatedBy: user.id,
    };

    const nextOwners = {
      ...readLocalOwners(),
      [entityId]: record,
    };
    writeLocalOwners(nextOwners);
    notifyShareListeners();

    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('question_responses').upsert({
          id: `chapter-owner-${entityType}-${entityId}`,
          question_id: CHAPTER_ITEM_OWNER_QUESTION_ID,
          user_id: user.id,
          response: JSON.stringify(record),
          is_shared: true,
        });
      } catch (err) {
        console.warn('Could not persist chapter ownership to cloud:', err);
      }
    }

    return record;
  },

  async shareItemToChapter(
    entityType: ShareableEntityType,
    entityId: string,
    targetChapterId: string
  ): Promise<ChapterSharedItem> {
    const user = authService.getCurrentUser();
    const record: ChapterSharedItem = {
      id: `share-${targetChapterId}-${entityType}-${entityId}`,
      chapterId: targetChapterId,
      entityType,
      entityId,
      sharedBy: user.id,
      sharedByName: user.displayName || 'Solomon',
      createdAt: new Date().toISOString(),
    };

    const next = dedupeChapterSharedItems([...readLocalShares(), record]);
    writeLocalShares(next);
    notifyShareListeners();

    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('question_responses').upsert({
          id: record.id,
          question_id: CHAPTER_SHARE_QUESTION_ID,
          user_id: user.id,
          response: JSON.stringify({ ...record, deleted: false }),
          is_shared: true,
        });
      } catch (err) {
        console.warn('Could not share item reference to cloud:', err);
      }
    }

    return record;
  },

  async unshareItemFromChapter(
    entityType: ShareableEntityType,
    entityId: string,
    targetChapterId: string
  ): Promise<void> {
    const user = authService.getCurrentUser();
    const next = readLocalShares().filter(
      (s) =>
        !(
          s.chapterId === targetChapterId &&
          s.entityType === entityType &&
          s.entityId === entityId
        )
    );
    writeLocalShares(next);
    notifyShareListeners();

    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('question_responses').upsert({
          id: `share-${targetChapterId}-${entityType}-${entityId}`,
          question_id: CHAPTER_SHARE_QUESTION_ID,
          user_id: user.id,
          response: JSON.stringify({
            id: `share-${targetChapterId}-${entityType}-${entityId}`,
            chapterId: targetChapterId,
            entityType,
            entityId,
            deleted: true,
            updatedAt: new Date().toISOString(),
          }),
          is_shared: true,
        });
      } catch (err) {
        console.warn('Could not unshare chapter item reference in cloud:', err);
      }
    }
  },
};

