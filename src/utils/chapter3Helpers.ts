export const CHAPTER_3_ID = 'new-year-2027';
export const CHAPTER_3_ACTIVATE_ISO = '2027-01-01T00:00:00+03:00';

export interface Chapter3FirstPlan {
  id: string;
  title: string;
  note?: string;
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
