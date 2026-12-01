import {
  giftContent,
  type FlowerNoteItem,
  type MemoryItem,
  type PerkOption,
} from './giftContent';
import type { ChapterSpotlightConfig } from '../utils/chapterHelpers';
import type { AmbientTrackId } from '../utils/audio';

export interface ChapterWelcomeContent {
  badge: string;
  headline: string;
  subtitle: string;
  chips: string[];
  enterButtonText: string;
  soundPromptText: string;
  recommendedTrackId?: AmbientTrackId;
  featuredSongHint?: {
    title: string;
    note: string;
  };
}

export interface ChapterTimingContent {
  badge: string;
  headline: string;
  originalContext: string;
  cardTitle: string;
  cardTag: string;
  journalExcerpt: string[];
  reflection: string;
  coreThemes: {
    icon: string;
    label: string;
    description: string;
  }[];
}

export interface ChapterFlowerNotesContent {
  badge: string;
  title: string;
  subtitle: string;
  notes: FlowerNoteItem[];
}

export interface ChapterLetterContent {
  badge: string;
  title: string;
  subtitle: string;
  stampTop: string;
  stampBottom: string;
  parchmentKicker: string;
  salutation: string;
  paragraphs: string[];
  closing: string;
  signature: string;
  postScript?: string;
}

export interface ChapterSurpriseOverride {
  badge?: string;
  title?: string;
  headline?: string;
  subtitle?: string;
  perkOptions?: PerkOption[];
  couponCode?: string;
}

export interface GardenChapter {
  id: string;
  chapterNumber: number;
  shortLabel: string;
  occasionLabel: string;
  eventDateLabel: string;
  newChapterBanner?: string;
  welcome: ChapterWelcomeContent;
  timing: ChapterTimingContent;
  memoriesSpotlight: ChapterSpotlightConfig;
  fallbackMemories?: MemoryItem[];
  flowerNotes: ChapterFlowerNotesContent;
  letter: ChapterLetterContent;
  surpriseOverride?: ChapterSurpriseOverride;
}

/**
 * Flip ACTIVE_CHAPTER_ID after a major event once the new chapter is added below,
 * bump version.json + src/main.tsx APP_VERSION, and push to deploy.
 * Past chapters stay in CHAPTERS so older letters, notes, and moments are never lost.
 */
export const ACTIVE_CHAPTER_ID = 'birthday-2026';

export const CHAPTERS: GardenChapter[] = [
  {
    id: 'birthday-2026',
    chapterNumber: 1,
    shortLabel: '🎂 Birthday Sanctuary',
    occasionLabel: 'Birthday Edition',
    eventDateLabel: 'Birthday Chapter',
    welcome: {
      badge: `🎂 Birthday Sanctuary • ${giftContent.welcome.badge}`,
      headline: giftContent.welcome.headline,
      subtitle: giftContent.welcome.subtitle,
      chips: ['🎂 Birthday Keepsake', '📸 Shared Moments', '💌 Private Letters'],
      enterButtonText: giftContent.welcome.enterButtonText,
      soundPromptText: giftContent.welcome.soundPromptText,
      recommendedTrackId: 'piano',
    },
    timing: {
      badge: giftContent.timing.badge,
      headline: giftContent.timing.headline,
      originalContext: giftContent.timing.originalContext,
      cardTitle: 'Solomon’s Journal',
      cardTag: 'Private Note',
      journalExcerpt: giftContent.timing.journalExcerpt,
      reflection: giftContent.timing.reflection,
      coreThemes: giftContent.timing.coreThemes,
    },
    memoriesSpotlight: {
      sectionKicker: 'Captured Moments',
      sectionSubtitle: 'Snapshots & video clips from our story — newest moments lead at the top.',
      spotlightLimit: 6,
      strictSpotlight: false,
    },
    fallbackMemories: giftContent.memories,
    flowerNotes: {
      badge: 'Little Whispers',
      title: 'The Flower Notes',
      subtitle: 'Tap each blossom along the path to unfurl a gentle reason why you are cherished.',
      notes: giftContent.flowerNotes,
    },
    letter: {
      badge: 'A Dedicated Birthday Keepsake',
      title: 'The Keepsake Letter',
      subtitle: 'A personal note written from Solomon’s birthday journal, sealed for you.',
      stampTop: 'BIRTHDAY',
      stampBottom: `${giftContent.recipientName.toUpperCase()} ✨`,
      parchmentKicker: `Birthday Edition • Crafted for ${giftContent.recipientName}`,
      salutation: giftContent.letter.salutation,
      paragraphs: giftContent.letter.paragraphs,
      closing: giftContent.letter.closing,
      signature: giftContent.letter.signature,
      postScript: giftContent.letter.postScript,
    },
  },
];

/*
 * ──────────────────────────────────────────────────────────────────────────────
 * POST-DATE DEPLOYMENT TEMPLATE (Copy into top or end of CHAPTERS & set ACTIVE_CHAPTER_ID)
 * ──────────────────────────────────────────────────────────────────────────────
 * After a big date:
 *   1. Upload the day's photos/videos directly inside the app (Our Archive).
 *   2. Add a new chapter entry below & point ACTIVE_CHAPTER_ID to its `id`.
 *   3. Optionally set `memoriesSpotlight.spotlightFromDate` (e.g. '2026-12-12') +
 *      `strictSpotlight: true` so the Home Page highlights ONLY that date's photos
 *      by default while older photos stay safely accessible under "View All".
 *   4. Update `public/version.json` & `APP_VERSION` in `src/main.tsx`, then commit & push!
 *
 * {
 *   id: 'december-date-2026',
 *   chapterNumber: 2,
 *   shortLabel: '✨ December Date',
 *   occasionLabel: 'December Date Edition',
 *   eventDateLabel: 'Dec 12, 2026',
 *   newChapterBanner: '✨ Chapter 2 just bloomed from our date — fresh memories & a sealed letter await.',
 *   welcome: {
 *     badge: '✨ New Chapter • December Date Keepsake',
 *     headline: 'Still Thinking About Us, Noella ✨',
 *     subtitle: 'A dedicated spotlight preserving the laughs, photos, and favorite moments from our date.',
 *     chips: ['🕯️ Date Recap', '📸 Fresh Snapshots', '💌 New Letter'],
 *     enterButtonText: 'Relive the Date ✨',
 *     soundPromptText: 'Tap anywhere to begin with ambient sound',
 *     recommendedTrackId: 'vocal',
 *     featuredSongHint: { title: 'Song of the Night', note: 'Playing in Sound Garden ✨' },
 *   },
 *   timing: {
 *     badge: 'Chapter 2 • Moments After',
 *     headline: 'Worth Every Second',
 *     originalContext: 'Written right after our December date',
 *     cardTitle: 'After Our Date',
 *     cardTag: 'Chapter 2 Note',
 *     journalExcerpt: ['...'],
 *     reflection: '...',
 *     coreThemes: [...],
 *   },
 *   memoriesSpotlight: {
 *     sectionKicker: 'December Date Spotlight',
 *     sectionSubtitle: 'Highlights uploaded from our date — all earlier memories remain safe in Our Archive.',
 *     spotlightFromDate: '2026-12-12',
 *     featuredKeywords: ['december', 'date'],
 *     spotlightLimit: 6,
 *     strictSpotlight: true,
 *   },
 *   flowerNotes: { badge: 'Date Highlights', title: '5 Little Things From Our Day', subtitle: '...', notes: [...] },
 *   letter: {
 *     badge: 'Chapter 2 Keepsake Letter',
 *     title: 'Sealed From Our Date',
 *     subtitle: 'Fresh thoughts sealed right after we got back.',
 *     stampTop: 'CHAPTER 2',
 *     stampBottom: 'DEC 2026',
 *     parchmentKicker: 'December Date Edition • Crafted for Noella',
 *     salutation: 'Hey Noella,',
 *     paragraphs: ['...'],
 *     closing: 'Always yours in every chapter,',
 *     signature: 'Solomon ✨',
 *   },
 * }
 */

export function getActiveChapter(): GardenChapter {
  return CHAPTERS.find((c) => c.id === ACTIVE_CHAPTER_ID) || CHAPTERS[0];
}

export function getChapterById(chapterId?: string): GardenChapter {
  if (chapterId) {
    const found = CHAPTERS.find((c) => c.id === chapterId);
    if (found) return found;
  }
  return getActiveChapter();
}

export function getChaptersNewestFirst(): GardenChapter[] {
  return [...CHAPTERS].sort((a, b) => b.chapterNumber - a.chapterNumber);
}

