import {
  createEmptyChapterUiState,
  type ChapterUiStateRecord,
  type RedeemedChapterPerk,
} from '../utils/chapterOwnership';

const STORAGE_KEY = 'perfect_time_chapter_ui_states_v1';
const listeners = new Set<() => void>();

function notifyUiStateListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors cleanly
    }
  });
}

function readState(): ChapterUiStateRecord {
  if (typeof window === 'undefined') return createEmptyChapterUiState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyChapterUiState();
    const parsed = JSON.parse(raw) as Partial<ChapterUiStateRecord>;
    const empty = createEmptyChapterUiState();
    return {
      unlockedFlowersByChapter: parsed.unlockedFlowersByChapter || empty.unlockedFlowersByChapter,
      revealedSurpriseByChapter: parsed.revealedSurpriseByChapter || empty.revealedSurpriseByChapter,
      selectedPerkByChapter: parsed.selectedPerkByChapter || empty.selectedPerkByChapter,
      redeemedPerkByChapter: parsed.redeemedPerkByChapter || empty.redeemedPerkByChapter,
      openedLettersByChapter: parsed.openedLettersByChapter || empty.openedLettersByChapter,
      updatedAtByChapter: parsed.updatedAtByChapter || empty.updatedAtByChapter,
    };
  } catch {
    return createEmptyChapterUiState();
  }
}

function writeState(next: ChapterUiStateRecord): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage limits cleanly
  }
}

export const chapterStateService = {
  getState(): ChapterUiStateRecord {
    return readState();
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getUnlockedFlowers(chapterId: string): string[] {
    return readState().unlockedFlowersByChapter[chapterId] || [];
  },

  unlockFlower(chapterId: string, flowerId: string): string[] {
    const state = readState();
    const current = state.unlockedFlowersByChapter[chapterId] || [];
    if (current.includes(flowerId)) return current;
    const nextList = [...current, flowerId];
    writeState({
      ...state,
      unlockedFlowersByChapter: {
        ...state.unlockedFlowersByChapter,
        [chapterId]: nextList,
      },
      updatedAtByChapter: {
        ...state.updatedAtByChapter,
        [chapterId]: new Date().toISOString(),
      },
    });
    notifyUiStateListeners();
    return nextList;
  },

  setSurpriseRevealed(chapterId: string, revealed: boolean): void {
    const state = readState();
    writeState({
      ...state,
      revealedSurpriseByChapter: {
        ...state.revealedSurpriseByChapter,
        [chapterId]: revealed,
      },
      updatedAtByChapter: {
        ...state.updatedAtByChapter,
        [chapterId]: new Date().toISOString(),
      },
    });
    notifyUiStateListeners();
  },

  setSelectedPerk(chapterId: string, perkId: string): void {
    const state = readState();
    writeState({
      ...state,
      selectedPerkByChapter: {
        ...state.selectedPerkByChapter,
        [chapterId]: perkId,
      },
      updatedAtByChapter: {
        ...state.updatedAtByChapter,
        [chapterId]: new Date().toISOString(),
      },
    });
    notifyUiStateListeners();
  },

  setRedeemedPerk(chapterId: string, redeemed: RedeemedChapterPerk | null): void {
    const state = readState();
    writeState({
      ...state,
      redeemedPerkByChapter: {
        ...state.redeemedPerkByChapter,
        [chapterId]: redeemed,
      },
      updatedAtByChapter: {
        ...state.updatedAtByChapter,
        [chapterId]: new Date().toISOString(),
      },
    });
    notifyUiStateListeners();
  },

  setLetterOpened(chapterId: string, opened: boolean): void {
    const state = readState();
    writeState({
      ...state,
      openedLettersByChapter: {
        ...state.openedLettersByChapter,
        [chapterId]: opened,
      },
      updatedAtByChapter: {
        ...state.updatedAtByChapter,
        [chapterId]: new Date().toISOString(),
      },
    });
    notifyUiStateListeners();
  },
};

