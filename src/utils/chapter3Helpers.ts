export const CHAPTER_3_ID = 'new-year-2027';
export const CHAPTER_3_ACTIVATE_ISO = '2027-01-01T00:00:00+03:00';
export const CHAPTER_3_DEC12_ISO = '2026-12-12T12:00:00+03:00';

export type Chapter3PlanCategory = 'experience' | 'place' | 'goal' | 'monthly';

export const CHAPTER_3_PLAN_CATEGORIES: readonly {
  id: Chapter3PlanCategory;
  emoji: string;
  label: string;
}[] = [
  { id: 'experience', emoji: '✨', label: 'Experience' },
  { id: 'place', emoji: '📍', label: 'Place' },
  { id: 'goal', emoji: '🎯', label: 'Goal' },
  { id: 'monthly', emoji: '🗓️', label: 'Monthly' },
] as const;

export interface Chapter3FirstPlan {
  id: string;
  title: string;
  note?: string;
  category?: Chapter3PlanCategory;
  authorId: string;
  authorName: string;
  completed: boolean;
  completedById?: string;
  completedByName?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Chapter3VoiceEntry {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  caption?: string;
  voiceDataUrl: string;
  voiceDuration?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Chapter3TimelineStop {
  id: string;
  dateLabel: string;
  title: string;
  summary: string;
  icon: string;
  targetChapterId?: string;
}

export const CHAPTER_3_TIMELINE_STOPS: readonly Chapter3TimelineStop[] = [
  {
    id: 'ch1-birthday',
    dateLabel: 'Chapter 1 • 2026',
    title: 'Birthday Sanctuary',
    summary: 'Where this quiet corner began — first photos, flower notes, and letters kept safely.',
    icon: '🎂',
    targetChapterId: 'birthday-2026',
  },
  {
    id: 'ch2-dec12',
    dateLabel: 'Dec 12 • Chapter 2',
    title: 'Shawarma Street & Sunlight',
    summary: 'Getting turned around in town, fries and stories across the table, and a real elevation.',
    icon: '🌙',
    targetChapterId: 'december-linkup-2026',
  },
  {
    id: 'ch2-christmas',
    dateLabel: 'Dec 25 • Shared Vault',
    title: 'Secret Santa Across Distance',
    summary: 'Wrapped boxes, voice notes, and wishlist hints traded even when we couldn’t meet in person.',
    icon: '🎄',
    targetChapterId: 'december-linkup-2026',
  },
  {
    id: 'ch3-2027',
    dateLabel: 'Jan 1 • Chapter 3',
    title: 'First Light, 2027',
    summary: 'Less looking back, more building together — new voice exchanges and plans we tick off as we go.',
    icon: '✨',
  },
] as const;

export const CHAPTER_3_QUICK_PLANS: readonly string[] = [
  'Sunset walk with zero clock',
  'Try a fresh spot outside town',
  'Afternoon music & stories hang',
  'Catch a fresh 2027 photo roll',
  'One unhurried late-night call',
] as const;

/* ─── Live Midnight Countdown & Milestone Elapsed Clock ─── */

export interface Chapter3Countdown {
  isArrived: boolean;
  isFinalTenSeconds: boolean;
  totalSecondsLeft: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function getMidnightCountdown2027(
  referenceDate: Date = new Date()
): Chapter3Countdown {
  const targetMs = Date.parse(CHAPTER_3_ACTIVATE_ISO);
  const diffMs = Math.max(0, targetMs - referenceDate.getTime());
  if (diffMs === 0) {
    return {
      isArrived: true,
      isFinalTenSeconds: false,
      totalSecondsLeft: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }
  const totalSecondsLeft = Math.ceil(diffMs / 1000);
  const floorSeconds = Math.floor(diffMs / 1000);
  return {
    isArrived: false,
    isFinalTenSeconds: totalSecondsLeft <= 10,
    totalSecondsLeft,
    days: Math.floor(floorSeconds / 86400),
    hours: Math.floor((floorSeconds % 86400) / 3600),
    minutes: Math.floor((floorSeconds % 3600) / 60),
    seconds: floorSeconds % 60,
  };
}

export function getDaysSinceMilestone(
  isoDate: string,
  referenceDate: Date = new Date()
): number {
  const startMs = Date.parse(isoDate);
  if (!Number.isFinite(startMs)) return 0;
  return Math.max(0, Math.floor((referenceDate.getTime() - startMs) / 86400000));
}

/* ─── Interactive "Our Universe" Constellation Map ─── */

export interface ConstellationStar {
  id: string;
  label: string;
  dateLabel: string;
  note: string;
  x: number; // SVG viewBox 0..100
  y: number; // SVG viewBox 0..54
  size: number;
  photoUrl?: string;
  objectPosition?: string;
}

export const CHAPTER_3_CONSTELLATION_STARS: readonly ConstellationStar[] = [
  {
    id: 'star-birthday',
    label: 'Where It Started',
    dateLabel: 'Chapter 1 • 2026',
    note: 'A calm birthday corner built quietly — first letters, flower notes, and shared songs.',
    x: 10,
    y: 35,
    size: 2.2,
    photoUrl: '/assets/memories/photo-goofy-laugh.jpg',
    objectPosition: '50% 35%',
  },
  {
    id: 'star-balcony',
    label: 'Signature Energy',
    dateLabel: '12 Nov • 2026',
    note: 'Double peace signs, effortless smile, and zero pretending.',
    x: 23,
    y: 19,
    size: 1.9,
    photoUrl: '/assets/memories/photo-balcony-peace.jpg',
    objectPosition: '50% 28%',
  },
  {
    id: 'star-handhold',
    label: 'The Hand-Hold',
    dateLabel: 'Caught in 4K',
    note: 'Proof that whenever we are side by side, the pace slows down naturally.',
    x: 37,
    y: 33,
    size: 2.4,
    photoUrl: '/assets/memories/photo-holding-hands.jpg',
    objectPosition: '38% 45%',
  },
  {
    id: 'star-shawarma',
    label: 'Shawarma Street',
    dateLabel: '12 Dec • 2026',
    note: 'Getting turned around in town, then warm fries and nonstop stories across the table.',
    x: 52,
    y: 18,
    size: 2.5,
    photoUrl: '/assets/memories/dec12-lunch-table.jpg',
    objectPosition: '50% 22%',
  },
  {
    id: 'star-kicks',
    label: 'Same Pace',
    dateLabel: '12 Dec • 2026',
    note: 'Two pairs of kicks resting under the stool while the clock basically stopped.',
    x: 65,
    y: 36,
    size: 1.9,
    photoUrl: '/assets/memories/dec12-under-table-kicks.jpg',
    objectPosition: 'center center',
  },
  {
    id: 'star-outdoors',
    label: 'Sunlit Laughs',
    dateLabel: '12 Dec • Outdoors',
    note: 'Outside town in the afternoon sun — a genuine step closer for both of us.',
    x: 78,
    y: 21,
    size: 2.3,
    photoUrl: '/assets/memories/dec12-park-smiles.jpg',
    objectPosition: '50% 25%',
  },
  {
    id: 'star-2027',
    label: 'First Light, 2027',
    dateLabel: '1 Jan • 2027',
    note: 'The newest star in the sky — open for the firsts we build together this year.',
    x: 90,
    y: 13,
    size: 2.9,
    photoUrl: '/assets/firstlight/dawn_horizon_backdrop.jpg',
    objectPosition: '50% 48%',
  },
] as const;

export const CHAPTER_3_CONSTELLATION_EDGES: readonly [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 6],
  [1, 3],
] as const;

/* ─── "This or That" (Both Answers Sealed Till Both Vote) ─── */

export interface ThisOrThatPrompt {
  id: string;
  optionA: string;
  optionB: string;
  emojiA: string;
  emojiB: string;
}

export interface Chapter3ThisOrThatVote {
  promptId: string;
  userId: string;
  userName: string;
  choice: 'A' | 'B';
  updatedAt: string;
}

export const CHAPTER_3_THIS_OR_THAT: readonly ThisOrThatPrompt[] = [
  { id: 'tot-1', emojiA: '🌅', optionA: 'Sunrise walk', emojiB: '🌇', optionB: 'Sunset cruise' },
  { id: 'tot-2', emojiA: '🗺️', optionA: 'Spontaneous turn', emojiB: '📅', optionB: 'Planned outing' },
  { id: 'tot-3', emojiA: '📞', optionA: 'Late-night call', emojiB: '💌', optionB: 'Long honest text' },
  { id: 'tot-4', emojiA: '🎧', optionA: 'Soft acoustic vibe', emojiB: '🎛️', optionB: 'Loud aux session' },
  { id: 'tot-5', emojiA: '🌯', optionA: 'Street food & laughs', emojiB: '☕', optionB: 'Quiet cafe corner' },
  { id: 'tot-6', emojiA: '📸', optionA: 'Candid messy shots', emojiB: '✨', optionB: 'Clean posed photo' },
] as const;

export function mergeThisOrThatVotes(
  votes: Chapter3ThisOrThatVote[]
): Chapter3ThisOrThatVote[] {
  const byKey = new Map<string, Chapter3ThisOrThatVote>();
  for (const v of votes) {
    if (!v || !v.promptId || !v.userId || (v.choice !== 'A' && v.choice !== 'B')) continue;
    const key = `${v.promptId}:${v.userId}`;
    const prev = byKey.get(key);
    if (!prev || (Date.parse(v.updatedAt) || 0) >= (Date.parse(prev.updatedAt) || 0)) {
      byKey.set(key, v);
    }
  }
  return Array.from(byKey.values());
}

export function getThisOrThatPairStatus(
  promptId: string,
  votes: Chapter3ThisOrThatVote[],
  myUserId?: string | null
): {
  mine: Chapter3ThisOrThatVote | null;
  partner: Chapter3ThisOrThatVote | null;
  bothAnswered: boolean;
  isMatch: boolean;
} {
  const matching = votes.filter((v) => v.promptId === promptId);
  const mine = myUserId ? matching.find((v) => v.userId === myUserId) || null : null;
  const partner = myUserId ? matching.find((v) => v.userId !== myUserId) || null : null;
  const bothAnswered = Boolean(mine && partner);
  return {
    mine,
    partner,
    bothAnswered,
    isMatch: Boolean(bothAnswered && mine!.choice === partner!.choice),
  };
}

/* ─── "Questions We Never Asked" (Mutual Reveal Deck) ─── */

export type Chapter3QuestionCategory = 'deep' | 'funny' | 'childhood' | 'future';

export interface Chapter3QuestionItem {
  id: string;
  category: Chapter3QuestionCategory;
  text: string;
}

export interface Chapter3QuestionAnswer {
  questionId: string;
  userId: string;
  userName: string;
  answer: string;
  updatedAt: string;
}

export const CHAPTER_3_QUESTIONS_DECK: readonly Chapter3QuestionItem[] = [
  { id: 'q-d1', category: 'deep', text: 'What moment in 2026 quietly changed how you see people?' },
  { id: 'q-d2', category: 'deep', text: 'What makes you feel instantly safe and relaxed around someone?' },
  { id: 'q-f1', category: 'funny', text: 'Which Dec 12 moment still makes you laugh out of nowhere?' },
  { id: 'q-f2', category: 'funny', text: 'If we both got lost again without Google Maps, who survives longer?' },
  { id: 'q-c1', category: 'childhood', text: 'What is one tiny childhood memory that still makes you smile?' },
  { id: 'q-c2', category: 'childhood', text: 'What song or show defined your younger days?' },
  { id: 'q-u1', category: 'future', text: 'What is one simple feeling you want more of in 2027?' },
  { id: 'q-u2', category: 'future', text: 'Where is one spot we still need to sit and talk for hours next year?' },
] as const;

export function mergeChapter3Answers(
  answers: Chapter3QuestionAnswer[]
): Chapter3QuestionAnswer[] {
  const byKey = new Map<string, Chapter3QuestionAnswer>();
  for (const ans of answers) {
    if (!ans || !ans.questionId || !ans.userId || !ans.answer?.trim()) continue;
    const key = `${ans.questionId}:${ans.userId}`;
    const prev = byKey.get(key);
    if (!prev || (Date.parse(ans.updatedAt) || 0) >= (Date.parse(prev.updatedAt) || 0)) {
      byKey.set(key, ans);
    }
  }
  return Array.from(byKey.values());
}

export function pickRandomQuestion(
  category: Chapter3QuestionCategory | 'all',
  excludeId?: string,
  rng: () => number = Math.random
): Chapter3QuestionItem {
  const pool =
    category === 'all'
      ? [...CHAPTER_3_QUESTIONS_DECK]
      : CHAPTER_3_QUESTIONS_DECK.filter((q) => q.category === category);
  const filtered = pool.length > 1 && excludeId ? pool.filter((q) => q.id !== excludeId) : pool;
  const idx = Math.min(filtered.length - 1, Math.max(0, Math.floor(rng() * filtered.length)));
  return filtered[idx];
}

export function pickRandomMemoryItem<T extends { id: string }>(
  items: T[],
  excludeId?: string,
  rng: () => number = Math.random
): T | null {
  if (!items || items.length === 0) return null;
  const pool = items.length > 1 && excludeId ? items.filter((m) => m.id !== excludeId) : items;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[idx];
}

/**
 * Merges shared 2027 Firsts plans by ID (newest updatedAt wins) and orders
 * open items above completed items, newest first within each group.
 */
export function mergeChapter3Plans(
  plans: Chapter3FirstPlan[],
  deletedIds: Iterable<string> = []
): Chapter3FirstPlan[] {
  const deletedSet = new Set(deletedIds);
  const byId = new Map<string, Chapter3FirstPlan>();
  for (const plan of plans) {
    if (!plan || !plan.id || deletedSet.has(plan.id) || !plan.title?.trim()) continue;
    const prev = byId.get(plan.id);
    if (!prev || (Date.parse(plan.updatedAt) || 0) >= (Date.parse(prev.updatedAt) || 0)) {
      byId.set(plan.id, plan);
    }
  }
  return Array.from(byId.values()).sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
  });
}

/**
 * Reconciles cached 2027 Firsts plans with authoritative cloud IDs so deleted
 * items clear cleanly across both devices while unsynced local drafts survive.
 */
export function reconcileChapter3PlansWithCloud(params: {
  localPlans: Chapter3FirstPlan[];
  remotePlans: Chapter3FirstPlan[];
  knownCloudIds: Iterable<string>;
  deletedIds?: Iterable<string>;
}): {
  mergedPlans: Chapter3FirstPlan[];
  nextKnownCloudIds: string[];
  prunedIds: string[];
  nextDeletedIds: string[];
} {
  const knownSet = new Set(params.knownCloudIds);
  const deletedSet = new Set(params.deletedIds || []);
  const remoteIds = new Set(params.remotePlans.map((p) => p.id).filter(Boolean));
  const prunedIds: string[] = [];

  for (const local of params.localPlans) {
    if (local?.id && knownSet.has(local.id) && !remoteIds.has(local.id)) {
      deletedSet.add(local.id);
      prunedIds.push(local.id);
    }
  }
  for (const id of remoteIds) {
    knownSet.add(id);
  }

  return {
    mergedPlans: mergeChapter3Plans([...params.remotePlans, ...params.localPlans], deletedSet),
    nextKnownCloudIds: Array.from(knownSet).slice(-250),
    prunedIds,
    nextDeletedIds: Array.from(deletedSet).slice(-200),
  };
}

/**
 * Merges Chapter 3 Voice Exchange entries by ID (newest createdAt first).
 */
export function mergeChapter3Voices(
  entries: Chapter3VoiceEntry[],
  deletedIds: Iterable<string> = []
): Chapter3VoiceEntry[] {
  const deletedSet = new Set(deletedIds);
  const byId = new Map<string, Chapter3VoiceEntry>();
  for (const entry of entries) {
    if (
      !entry ||
      !entry.id ||
      deletedSet.has(entry.id) ||
      typeof entry.voiceDataUrl !== 'string' ||
      !entry.voiceDataUrl.startsWith('data:audio/')
    ) {
      continue;
    }
    const prev = byId.get(entry.id);
    if (!prev || (Date.parse(entry.updatedAt) || 0) >= (Date.parse(prev.updatedAt) || 0)) {
      byId.set(entry.id, entry);
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
  );
}

/**
 * Reconciles cached Voice Exchange items with authoritative cloud IDs.
 */
export function reconcileChapter3VoicesWithCloud(params: {
  localVoices: Chapter3VoiceEntry[];
  remoteVoices: Chapter3VoiceEntry[];
  knownCloudIds: Iterable<string>;
  deletedIds?: Iterable<string>;
}): {
  mergedVoices: Chapter3VoiceEntry[];
  nextKnownCloudIds: string[];
  prunedIds: string[];
  nextDeletedIds: string[];
} {
  const knownSet = new Set(params.knownCloudIds);
  const deletedSet = new Set(params.deletedIds || []);
  const remoteIds = new Set(params.remoteVoices.map((v) => v.id).filter(Boolean));
  const prunedIds: string[] = [];

  for (const local of params.localVoices) {
    if (local?.id && knownSet.has(local.id) && !remoteIds.has(local.id)) {
      deletedSet.add(local.id);
      prunedIds.push(local.id);
    }
  }
  for (const id of remoteIds) {
    knownSet.add(id);
  }

  return {
    mergedVoices: mergeChapter3Voices([...params.remoteVoices, ...params.localVoices], deletedSet),
    nextKnownCloudIds: Array.from(knownSet).slice(-200),
    prunedIds,
    nextDeletedIds: Array.from(deletedSet).slice(-200),
  };
}

/**
 * Computes completion progress stats for the shared 2027 Firsts board.
 */
export function getChapter3Progress(plans: Chapter3FirstPlan[]): {
  total: number;
  done: number;
  remaining: number;
  percent: number;
} {
  const total = plans.length;
  const done = plans.filter((p) => p.completed).length;
  const remaining = Math.max(0, total - done);
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return { total, done, remaining, percent };
}
