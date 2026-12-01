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
}

export interface PrioritizedMemoriesResult<T extends ChapterMemoryShape> {
  featured: T[];
  remaining: T[];
  orderedAll: T[];
  hasSpotlightMatch: boolean;
  hasExplicitRules: boolean;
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

