import type { ChapterSharedItem, ShareableEntityType } from '../types/garden.ts';

export const DEFAULT_OWNER_CHAPTER_ID = 'birthday-2026';

export interface ChapterItemOwnerRecord {
  entityType: ShareableEntityType;
  entityId: string;
  chapterId: string;
  updatedAt: string;
  updatedBy: string;
}

export interface ChapterScopedResult<T> {
  item: T;
  ownerChapterId: string;
  isSharedReference: boolean;
  sharedInChapterIds: string[];
}

export type ChapterEnvironmentType =
  | 'night-garden'
  | 'moonlit-shoreline-3d'
  | 'starlit-horizon'
  | 'autumn-canopy'
  | 'minimal-sanctuary';

export type ChapterLayoutMode =
  | 'birthday-story'
  | 'shoreline-sanctuary'
  | 'curated-sections'
  | 'minimal-blank';

export type ChapterSectionKey =
  | 'welcome'
  | 'story'
  | 'memories'
  | 'notes'
  | 'surprise'
  | 'letter';

export interface CustomChapterRecord {
  id: string;
  chapterNumber: number;
  title: string;
  shortLabel: string;
  subtitle: string;
  occasionLabel: string;
  eventDateLabel: string;
  environmentType: ChapterEnvironmentType;
  accentTheme: 'rose' | 'shoreline' | 'amber-dusk' | 'emerald-meadow' | 'lavender-twilight';
  layoutMode: ChapterLayoutMode;
  enabledSections: ChapterSectionKey[];
  requiresManualUnlock: boolean;
  deleted?: boolean;
  updatedAt: string;
  createdBy: string;
  createdByName: string;
}

export interface RedeemedChapterPerk {
  perkId: string;
  title: string;
  description: string;
  emoji: string;
  category: string;
  date: string;
  certificateId: string;
  note: string;
}

export interface ChapterUiStateRecord {
  unlockedFlowersByChapter: Record<string, string[]>;
  revealedSurpriseByChapter: Record<string, boolean>;
  selectedPerkByChapter: Record<string, string>;
  redeemedPerkByChapter: Record<string, RedeemedChapterPerk | null>;
  openedLettersByChapter: Record<string, boolean>;
  updatedAtByChapter: Record<string, string>;
}

/**
 * Resolves the canonical owning chapter ID for any content item, defaulting
 * legacy/untagged garden records safely into Chapter 1 ('birthday-2026').
 */
export function resolveItemChapterId(
  item: { id?: string; chapterId?: string },
  ownershipMap?: Record<string, ChapterItemOwnerRecord>
): string {
  if (item.id && ownershipMap && ownershipMap[item.id]?.chapterId) {
    return ownershipMap[item.id].chapterId;
  }
  if (item.chapterId && item.chapterId.trim()) {
    return item.chapterId.trim();
  }
  return DEFAULT_OWNER_CHAPTER_ID;
}

/**
 * Deduplicates cross-chapter share references by `(chapterId, entityType, entityId)`
 * keeping the newest record cleanly.
 */
export function dedupeChapterSharedItems(shares: ChapterSharedItem[]): ChapterSharedItem[] {
  const byKey = new Map<string, ChapterSharedItem>();
  for (const s of shares) {
    if (!s || !s.chapterId || !s.entityType || !s.entityId) continue;
    const key = `${s.chapterId}::${s.entityType}::${s.entityId}`;
    const prev = byKey.get(key);
    if (!prev || (Date.parse(s.createdAt) || 0) >= (Date.parse(prev.createdAt) || 0)) {
      byKey.set(key, s);
    }
  }
  return Array.from(byKey.values());
}

/**
 * Returns every target chapter ID into which an item has been intentionally shared.
 */
export function getSharedChapterIdsForItem(
  entityType: ShareableEntityType,
  entityId: string,
  shares: ChapterSharedItem[]
): string[] {
  const result = new Set<string>();
  for (const s of shares) {
    if (s.entityType === entityType && s.entityId === entityId && s.chapterId) {
      result.add(s.chapterId);
    }
  }
  return Array.from(result);
}

/**
 * Filters and annotates items for either a specific chapter (including items owned
 * by that chapter OR intentionally shared into it by reference) or across all chapters.
 */
export function filterItemsForChapter<T extends { id: string; chapterId?: string }>(
  items: T[],
  targetChapterId: string,
  shares: ChapterSharedItem[],
  entityType: ShareableEntityType,
  ownershipMap?: Record<string, ChapterItemOwnerRecord>,
  scope: 'chapter' | 'all' = 'chapter'
): ChapterScopedResult<T>[] {
  const normalizedShares = dedupeChapterSharedItems(shares);
  const results: ChapterScopedResult<T>[] = [];

  for (const item of items) {
    const ownerChapterId = resolveItemChapterId(item, ownershipMap);
    const sharedInChapterIds = getSharedChapterIdsForItem(entityType, item.id, normalizedShares);
    const isOwnedHere = ownerChapterId === targetChapterId;
    const isSharedHere = sharedInChapterIds.includes(targetChapterId);

    if (scope === 'all' || isOwnedHere || isSharedHere) {
      results.push({
        item,
        ownerChapterId,
        isSharedReference: !isOwnedHere && isSharedHere,
        sharedInChapterIds,
      });
    }
  }

  return results;
}

/**
 * Merges item-level chapter ownership override maps using newest timestamp wins.
 */
export function mergeChapterItemOwnerRecords(
  records: ChapterItemOwnerRecord[]
): Record<string, ChapterItemOwnerRecord> {
  const map: Record<string, ChapterItemOwnerRecord> = {};
  for (const rec of records) {
    if (!rec || !rec.entityId || !rec.chapterId) continue;
    const prev = map[rec.entityId];
    if (!prev || (Date.parse(rec.updatedAt) || 0) >= (Date.parse(prev.updatedAt) || 0)) {
      map[rec.entityId] = rec;
    }
  }
  return map;
}

/**
 * Merges dynamic user-created chapters across local storage and cloud rows.
 */
export function mergeCustomChapterRecords(
  records: CustomChapterRecord[]
): CustomChapterRecord[] {
  const byId = new Map<string, CustomChapterRecord>();
  for (const rec of records) {
    if (!rec || !rec.id) continue;
    const prev = byId.get(rec.id);
    if (!prev || (Date.parse(rec.updatedAt) || 0) >= (Date.parse(prev.updatedAt) || 0)) {
      byId.set(rec.id, rec);
    }
  }
  return Array.from(byId.values())
    .filter((c) => !c.deleted)
    .sort((a, b) => a.chapterNumber - b.chapterNumber);
}

export function createEmptyChapterUiState(): ChapterUiStateRecord {
  return {
    unlockedFlowersByChapter: {},
    revealedSurpriseByChapter: {},
    selectedPerkByChapter: {},
    redeemedPerkByChapter: {},
    openedLettersByChapter: {},
    updatedAtByChapter: {},
  };
}

