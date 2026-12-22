import { parseHangoutDate } from './dateParser.ts';

export interface ChapterMemoryShape {
  id: string;
  title: string;
  date?: string;
  dateTaken?: string;
  caption?: string;
  tag?: string;
  createdAt?: string;
  photoUrl?: string;
  videoUrl?: string;
}

export interface ChapterSpotlightConfig {
  sectionKicker?: string;
  sectionSubtitle?: string;
  spotlightFromDate?: string; // YYYY-MM-DD (inclusive start of event window)
  spotlightToDate?: string;   // YYYY-MM-DD (inclusive end of event window)
  featuredKeywords?: string[]; // Case-insensitive matches across title, caption, tag, date
  prioritizeIds?: string[];    // Explicit IDs pinned first in order
  spotlightLimit?: number;
  strictSpotlight?: boolean;   // If true & matches exist, home view showcases chapter matches by default
  startFreshWhenEmpty?: boolean; // If true & zero spotlight matches exist yet, show an empty fresh-start card instead of prior chapters
}

export interface PrioritizedMemoriesResult<T extends ChapterMemoryShape> {
  featured: T[];
  remaining: T[];
  orderedAll: T[];
  hasSpotlightMatch: boolean;
  hasExplicitRules: boolean;
}

export interface ChapterGalleryViewState<T extends ChapterMemoryShape> {
  isFreshEmpty: boolean;
  isEventSpotlightActive: boolean;
  collapsedLimit: number;
  visibleMemories: T[];
  hiddenCount: number;
}

function parseIsoDayBoundary(isoDate: string, endOfDay: boolean): Date | null {
  const match = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return endOfDay
    ? new Date(year, month, day, 23, 59, 59, 999)
    : new Date(year, month, day, 0, 0, 0, 0);
}

/**
 * Extracts a Date for a memory from dateTaken/date text or createdAt ISO timestamp.
 */
export function resolveMemoryDate(
  memory: Pick<ChapterMemoryShape, 'date' | 'dateTaken' | 'createdAt'>,
  referenceDate: Date = new Date()
): Date | null {
  const candidates = [memory.dateTaken, memory.date];
  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]), 12, 0, 0, 0);
    }

    const parsed = parseHangoutDate(trimmed, referenceDate);
    if (parsed) return parsed;
  }

  if (memory.createdAt) {
    const created = new Date(memory.createdAt);
    if (!Number.isNaN(created.getTime())) return created;
  }

  return null;
}

/**
 * Returns true if a memory belongs in a chapter's spotlight based on pinned IDs,
 * keywords, or event date window.
 */
export function matchesChapterSpotlight(
  memory: ChapterMemoryShape,
  config: ChapterSpotlightConfig,
  referenceDate: Date = new Date()
): boolean {
  if (config.prioritizeIds?.includes(memory.id)) {
    return true;
  }

  const keywords = (config.featuredKeywords || [])
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
  if (keywords.length > 0) {
    const haystack = [memory.title, memory.caption, memory.tag, memory.date, memory.dateTaken]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (keywords.some((kw) => haystack.includes(kw))) {
      return true;
    }
  }

  const fromBound = config.spotlightFromDate
    ? parseIsoDayBoundary(config.spotlightFromDate, false)
    : null;
  const toBound = config.spotlightToDate
    ? parseIsoDayBoundary(config.spotlightToDate, true)
    : null;

  if (fromBound || toBound) {
    const memDate = resolveMemoryDate(memory, referenceDate);
    if (!memDate) return false;
    const time = memDate.getTime();
    if (fromBound && time < fromBound.getTime()) return false;
    if (toBound && time > toBound.getTime()) return false;
    return true;
  }

  return false;
}

/**
 * Partitions and orders archive memories so the active chapter's event photos float cleanly
 * to the top of the Home Page Scrapbook while keeping every older moment accessible.
 */
export function prioritizeChapterMemories<T extends ChapterMemoryShape>(
  memories: T[],
  config: ChapterSpotlightConfig = {},
  referenceDate: Date = new Date()
): PrioritizedMemoriesResult<T> {
  const hasExplicitRules = Boolean(
    (config.prioritizeIds && config.prioritizeIds.length > 0) ||
      (config.featuredKeywords && config.featuredKeywords.length > 0) ||
      config.spotlightFromDate ||
      config.spotlightToDate
  );

  if (!hasExplicitRules) {
    return {
      featured: memories,
      remaining: [],
      orderedAll: memories,
      hasSpotlightMatch: false,
      hasExplicitRules: false,
    };
  }

  const pinnedOrder = new Map<string, number>();
  (config.prioritizeIds || []).forEach((id, idx) => pinnedOrder.set(id, idx));

  const pinned: T[] = [];
  const ruleMatched: T[] = [];
  const remaining: T[] = [];

  for (const item of memories) {
    if (pinnedOrder.has(item.id)) {
      pinned.push(item);
    } else if (matchesChapterSpotlight(item, config, referenceDate)) {
      ruleMatched.push(item);
    } else {
      remaining.push(item);
    }
  }

  pinned.sort((a, b) => (pinnedOrder.get(a.id) ?? 0) - (pinnedOrder.get(b.id) ?? 0));

  const matched = [...pinned, ...ruleMatched];
  const hasSpotlightMatch = matched.length > 0;

  if (!hasSpotlightMatch) {
    return {
      featured: memories,
      remaining: [],
      orderedAll: memories,
      hasSpotlightMatch: false,
      hasExplicitRules: true,
    };
  }

  return {
    featured: matched,
    remaining,
    orderedAll: [...matched, ...remaining],
    hasSpotlightMatch: true,
    hasExplicitRules: true,
  };
}

/**
 * Computes which memories are visible in a chapter's Home gallery while supporting
 * fresh-start chapters that keep earlier memories tucked behind an explicit toggle
 * until new chapter moments arrive.
 */
export function resolveChapterGalleryView<T extends ChapterMemoryShape>(
  spotlight: PrioritizedMemoriesResult<T>,
  config: ChapterSpotlightConfig = {},
  baseLimit: number = 6,
  showAllMoments: boolean = false
): ChapterGalleryViewState<T> {
  const isEventSpotlightActive = Boolean(config.strictSpotlight && spotlight.hasSpotlightMatch);
  const isFreshEmpty = Boolean(config.startFreshWhenEmpty && !spotlight.hasSpotlightMatch);
  const collapsedLimit = isFreshEmpty
    ? 0
    : isEventSpotlightActive
      ? Math.min(spotlight.featured.length, baseLimit)
      : baseLimit;

  const visibleMemories = showAllMoments
    ? spotlight.orderedAll
    : spotlight.orderedAll.slice(0, collapsedLimit);
  const hiddenCount = Math.max(0, spotlight.orderedAll.length - visibleMemories.length);

  return {
    isFreshEmpty,
    isEventSpotlightActive,
    collapsedLimit,
    visibleMemories,
    hiddenCount,
  };
}

/**
 * Returns true when an optional chapter schedule string (`YYYY-MM-DD` or ISO timestamp)
 * has arrived by `referenceDate`. Chapters without `activateAt` are always unlocked.
 */
export function isChapterActivated(
  activateAt?: string,
  referenceDate: Date = new Date()
): boolean {
  if (!activateAt || typeof activateAt !== 'string' || !activateAt.trim()) {
    return true;
  }

  const trimmed = activateAt.trim();
  const dayOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dayOnly) {
    const startOfDay = new Date(
      Number(dayOnly[1]),
      Number(dayOnly[2]) - 1,
      Number(dayOnly[3]),
      0,
      0,
      0,
      0
    );
    return referenceDate.getTime() >= startOfDay.getTime();
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  return referenceDate.getTime() >= parsed.getTime();
}

/**
 * Returns true specifically on December 12 (local calendar day) so subtle anticipated
 * lunch-date acknowledgment can render on Chapter 1 without auto-opening Chapter 2.
 */
export function isDecember12Date(referenceDate: Date = new Date()): boolean {
  return referenceDate.getMonth() === 11 && referenceDate.getDate() === 12;
}

export interface ChapterUnlockRecord {
  chapterId: string;
  unlocked: boolean;
  updatedAt: string;
  updatedBy: string;
  updatedByName: string;
}

/**
 * Epoch threshold separating pre-release/preview unlock rows from intentional Chapter 2 activations
 * so prior test unlocks stay inactive on both phones until freshly revealed after linking up.
 */
export const CHAPTER_2_RESET_EPOCH_ISO = '2026-12-07T04:32:00.000Z';
export const CHAPTER_2_PARTNER_CONTROL_FROM_ISO = '2026-12-12T00:00:00+03:00';
export const CHAPTER_2_AUTO_UNLOCK_ISO = '2026-12-12T18:00:00+03:00';

/**
 * Allows Solomon to control chapter activation anytime, while opening the manual
 * toggle to Noella starting on December 12 so either partner can reveal it on the day.
 */
export function canUserControlChapterUnlock(
  username?: string | null,
  referenceDate: Date = new Date()
): boolean {
  const normalized = (username || '').trim().toLowerCase();
  if (normalized === 'solomon') return true;
  if (normalized === 'noella') {
    return isChapterActivated(CHAPTER_2_PARTNER_CONTROL_FROM_ISO, referenceDate);
  }
  return false;
}

export function isStalePreResetUnlock(rec: Partial<ChapterUnlockRecord>): boolean {
  if (rec.chapterId !== 'december-linkup-2026') return false;
  const ts = Date.parse(rec.updatedAt || '');
  return !Number.isFinite(ts) || ts < Date.parse(CHAPTER_2_RESET_EPOCH_ISO);
}

/**
 * Merges cloud and local unlock records per chapter using newest-timestamp-wins
 * so toggles from either Solomon or Noella never collide across user rows.
 */
export function mergeChapterUnlockRecords(
  records: ChapterUnlockRecord[]
): Record<string, ChapterUnlockRecord> {
  const byChapter: Record<string, ChapterUnlockRecord> = {};
  for (const rec of records) {
    if (!rec || !rec.chapterId) continue;
    const prev = byChapter[rec.chapterId];
    if (!prev) {
      byChapter[rec.chapterId] = rec;
      continue;
    }
    const prevTs = Date.parse(prev.updatedAt) || 0;
    const nextTs = Date.parse(rec.updatedAt) || 0;
    if (nextTs >= prevTs) {
      byChapter[rec.chapterId] = rec;
    }
  }
  return byChapter;
}

/**
 * Filters a list of chapters down to those whose `activateAt` schedule has arrived
 * and, when `requiresManualUnlock` is true, whose state is unlocked via explicit
 * manual activation or an un-suppressed `autoUnlockAt` timestamp fallback.
 */
export function filterUnlockedChapters<
  T extends {
    id: string;
    activateAt?: string;
    requiresManualUnlock?: boolean;
    autoUnlockAt?: string;
  }
>(
  chapters: T[],
  referenceDate: Date = new Date(),
  unlockedManualIds: string[] = [],
  lockedManualIds: string[] = [],
  forceIncludeIds: string[] = []
): T[] {
  const unlockedSet = new Set(unlockedManualIds);
  const lockedSet = new Set(lockedManualIds);
  const forceIncludeSet = new Set(forceIncludeIds);
  const visible = chapters.filter((c) => {
    if (forceIncludeSet.has(c.id)) {
      return true;
    }
    if (!isChapterActivated(c.activateAt, referenceDate)) {
      return false;
    }
    if (!c.requiresManualUnlock) {
      return true;
    }
    if (unlockedSet.has(c.id)) {
      return true;
    }
    if (lockedSet.has(c.id)) {
      return false;
    }
    return Boolean(c.autoUnlockAt && isChapterActivated(c.autoUnlockAt, referenceDate));
  });
  return visible.length > 0 ? visible : chapters.slice(0, 1);
}

export interface ChapterHeroRecord {
  chapterId: string;
  photoUrl: string; // Empty string clears override back to chapter default backdrop
  memoryId?: string;
  monochrome?: boolean;
  updatedAt: string;
  updatedBy: string;
  updatedByName: string;
}

export interface ChapterBackdropSpec {
  url: string;
  objectPosition?: string;
  monochrome?: boolean;
}

/**
 * Merges cloud and local chapter hero photo overrides using newest-timestamp-wins
 * per chapter so both phones stay aligned on the latest chosen hero snapshot.
 */
export function mergeChapterHeroRecords(
  records: ChapterHeroRecord[]
): Record<string, ChapterHeroRecord> {
  const byChapter: Record<string, ChapterHeroRecord> = {};
  for (const rec of records) {
    if (!rec || !rec.chapterId) continue;
    const prev = byChapter[rec.chapterId];
    if (!prev) {
      byChapter[rec.chapterId] = rec;
      continue;
    }
    const prevTs = Date.parse(prev.updatedAt) || 0;
    const nextTs = Date.parse(rec.updatedAt) || 0;
    if (nextTs >= prevTs) {
      byChapter[rec.chapterId] = rec;
    }
  }
  return byChapter;
}

/**
 * Resolves the effective hero backdrop for a chapter by checking:
 *   1. Manual cloud/local override ("Set as Hero")
 *   2. Optional date-scheduled backdrop override (e.g. holding-hands on Dec 12)
 *   3. Chapter's default backdrop
 */
export function resolveChapterHeroBackdrop(
  defaultBackdrop: ChapterBackdropSpec | undefined,
  override?: ChapterHeroRecord | null,
  scheduledBackdrop?: { activateAt: string; backdrop: ChapterBackdropSpec } | null,
  referenceDate: Date = new Date()
): ChapterBackdropSpec | undefined {
  if (override && typeof override.photoUrl === 'string' && override.photoUrl.trim()) {
    const normalizedUrl = override.photoUrl.trim();
    const matchesMonochromeDefault =
      Boolean(defaultBackdrop?.monochrome) &&
      (normalizedUrl === defaultBackdrop?.url || normalizedUrl.includes('photo-holding-hands'));
    return {
      url: normalizedUrl,
      objectPosition:
        normalizedUrl === defaultBackdrop?.url
          ? defaultBackdrop?.objectPosition || 'center center'
          : 'center center',
      monochrome: matchesMonochromeDefault ? true : (override.monochrome ?? false),
    };
  }
  if (
    scheduledBackdrop &&
    isChapterActivated(scheduledBackdrop.activateAt, referenceDate)
  ) {
    return scheduledBackdrop.backdrop;
  }
  return defaultBackdrop;
}

