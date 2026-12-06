import { useState, useEffect, useCallback, useMemo } from 'react';
import type { ChapterSharedItem, ShareableEntityType } from '../types/garden';
import type { ChapterItemOwnerRecord, CustomChapterRecord } from '../utils/chapterOwnership';
import { getAllChapters, type GardenChapter } from '../data/chapters';
import { chapterShareService } from '../services/chapterShareService';
import { chapterRegistryService } from '../services/chapterRegistryService';

export function useChapterOwnership() {
  const [shares, setShares] = useState<ChapterSharedItem[]>(() =>
    chapterShareService.getShares()
  );
  const [ownershipMap, setOwnershipMap] = useState<Record<string, ChapterItemOwnerRecord>>(() =>
    chapterShareService.getOwnershipMap()
  );
  const [customChapters, setCustomChapters] = useState<CustomChapterRecord[]>(() =>
    chapterRegistryService.getCustomChapters()
  );

  useEffect(() => {
    const refreshOwnership = () => {
      setShares(chapterShareService.getShares());
      setOwnershipMap(chapterShareService.getOwnershipMap());
    };
    const refreshChapters = () => {
      setCustomChapters(chapterRegistryService.getCustomChapters());
    };

    void chapterShareService.syncFromCloud();
    void chapterRegistryService.syncFromCloud();

    const unsubShare = chapterShareService.subscribe(refreshOwnership);
    const unsubCustom = chapterRegistryService.subscribe(refreshChapters);
    const rtShare = chapterShareService.initRealtime();
    const rtCustom = chapterRegistryService.initRealtime();

    return () => {
      unsubShare();
      unsubCustom();
      rtShare();
      rtCustom();
    };
  }, []);

  const allChapters = useMemo<GardenChapter[]>(
    () => getAllChapters(customChapters),
    [customChapters]
  );

  const assignChapter = useCallback(
    (entityType: ShareableEntityType, entityId: string, chapterId: string) =>
      chapterShareService.setItemChapter(entityType, entityId, chapterId),
    []
  );

  const shareToChapter = useCallback(
    (entityType: ShareableEntityType, entityId: string, targetChapterId: string) =>
      chapterShareService.shareItemToChapter(entityType, entityId, targetChapterId),
    []
  );

  const unshareFromChapter = useCallback(
    (entityType: ShareableEntityType, entityId: string, targetChapterId: string) =>
      chapterShareService.unshareItemFromChapter(entityType, entityId, targetChapterId),
    []
  );

  return {
    shares,
    ownershipMap,
    customChapters,
    allChapters,
    assignChapter,
    shareToChapter,
    unshareFromChapter,
  };
}

