import { CHAPTER_2_RESET_EPOCH_ISO } from './chapterHelpers.ts';

export type Chapter2RecapPromptId = 'highlight' | 'vibe' | 'next';

export interface Chapter2RecapEntry {
  promptId: Chapter2RecapPromptId;
  userId: string;
  userName: string;
  answer: string;
  updatedAt: string;
}

export interface Chapter2BottleNote {
  id: string;
  authorId: string;
  authorName: string;
  message: string;
  createdAt: string;
}

export interface Chapter2PassClaim {
  passId: string;
  perkTitle: string;
  perkDescription: string;
  note?: string;
  status: 'claimed' | 'fulfilled';
  claimedBy: string;
  claimedByName: string;
  claimedAt: string;
  updatedAt: string;
}

export const CHAPTER_2_RECAP_PROMPTS: Array<{
  id: Chapter2RecapPromptId;
  label: string;
  placeholder: string;
}> = [
  {
    id: 'highlight',
    label: 'Best story or funny moment from Dec 12?',
    placeholder: 'Getting lost in town or across the table...',
  },
  {
    id: 'vibe',
    label: 'Rate the Dec 12 energy & connection',
    placeholder: 'e.g. 10/10 — effortless & just the first of many ✨',
  },
  {
    id: 'next',
    label: 'What should our next chapter outing be?',
    placeholder: 'Sunset cruise, scenic walk, or...',
  },
];

/**
 * Merges two-sided Chapter 2 recap answers per (promptId + userId) keeping the newest edit.
 */
export function mergeChapter2RecapEntries(
  entries: Chapter2RecapEntry[]
): Chapter2RecapEntry[] {
  const byKey = new Map<string, Chapter2RecapEntry>();
  for (const item of entries) {
    if (!item || !item.promptId || !item.userId || !item.answer?.trim()) continue;
    const key = `${item.promptId}:${item.userId}`;
    const prev = byKey.get(key);
    if (!prev || (Date.parse(item.updatedAt) || 0) >= (Date.parse(prev.updatedAt) || 0)) {
      byKey.set(key, item);
    }
  }
  return Array.from(byKey.values());
}

/**
 * Deduplicates shoreline open notes chronologically (newest first).
 */
export function mergeChapter2BottleNotes(
  notes: Chapter2BottleNote[]
): Chapter2BottleNote[] {
  const byId = new Map<string, Chapter2BottleNote>();
  for (const note of notes) {
    if (!note || !note.id || !note.message?.trim()) continue;
    if (!byId.has(note.id)) {
      byId.set(note.id, note);
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
  );
}

export function isStalePreResetPassClaim(
  claim?: Partial<Chapter2PassClaim> | null
): boolean {
  if (!claim) return true;
  const ts = Date.parse(claim.updatedAt || claim.claimedAt || '');
  return !Number.isFinite(ts) || ts < Date.parse(CHAPTER_2_RESET_EPOCH_ISO);
}

/**
 * Merges Chapter 2 Link-Up pass claims per passId using newest update timestamp,
 * ignoring pre-reset test claims so passes appear fresh for real claiming.
 */
export function mergeChapter2PassClaims(
  claims: Chapter2PassClaim[]
): Record<string, Chapter2PassClaim> {
  const byPass: Record<string, Chapter2PassClaim> = {};
  for (const claim of claims) {
    if (!claim || !claim.passId || isStalePreResetPassClaim(claim)) continue;
    const prev = byPass[claim.passId];
    if (!prev || (Date.parse(claim.updatedAt) || 0) >= (Date.parse(prev.updatedAt) || 0)) {
      byPass[claim.passId] = claim;
    }
  }
  return byPass;
}

