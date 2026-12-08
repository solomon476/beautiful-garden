import {
  giftContent,
  type FlowerNoteItem,
  type MemoryItem,
  type PerkOption,
} from './giftContent';
import type { ChapterSpotlightConfig } from '../utils/chapterHelpers';
import {
  CHAPTER_2_AUTO_UNLOCK_ISO,
  filterUnlockedChapters,
} from '../utils/chapterHelpers';
import type { AmbientTrackId, ChapterMusicConfig } from '../utils/audio';

export interface ChapterWelcomeContent {
  badge: string;
  headline: string;
  subtitle: string;
  chips: string[];
  enterButtonText: string;
  soundPromptText: string;
  recommendedTrackId?: AmbientTrackId;
  customMusic?: ChapterMusicConfig;
  backdropPhoto?: {
    url: string;
    objectPosition?: string;
    monochrome?: boolean;
  };
  scheduledBackdrop?: {
    activateAt: string;
    backdrop: {
      url: string;
      objectPosition?: string;
      monochrome?: boolean;
    };
  };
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

export type ChapterAccentTheme = 'rose' | 'velvet-date' | 'moonlit-shoreline';

export interface GardenChapter {
  id: string;
  chapterNumber: number;
  shortLabel: string;
  occasionLabel: string;
  eventDateLabel: string;
  accentTheme?: ChapterAccentTheme;
  activateAt?: string; // Optional YYYY-MM-DD or ISO timestamp gating visibility until event morning
  requiresManualUnlock?: boolean; // Stays locked behind in-app Solomon/Noella cloud switch until activated
  autoUnlockAt?: string; // Optional ISO timestamp fallback to auto-open if not explicitly hidden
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
      backdropPhoto: {
        url: '/assets/memories/photo-goofy-laugh.jpg',
        objectPosition: '50% 38%',
        monochrome: false,
      },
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
  {
    id: 'december-linkup-2026',
    chapterNumber: 2,
    shortLabel: '🌙 Moonlit Shoreline',
    occasionLabel: 'Moonlit Shoreline',
    eventDateLabel: 'Chapter 2',
    accentTheme: 'moonlit-shoreline',
    requiresManualUnlock: true,
    autoUnlockAt: CHAPTER_2_AUTO_UNLOCK_ISO,
    newChapterBanner:
      '🌙 Moonlit Shoreline is open — leave notes in a bottle, drop today’s shots, and share both sides of our day.',
    welcome: {
      badge: 'Chapter 2 • Moonlit Shoreline',
      headline: 'Our Moonlit Shoreline, Noella ✨',
      subtitle:
        'Explore · Remember · Share · Feel — a moonlit bay for our photos, two-way notes in a bottle, and the soundtrack of today.',
      chips: ['🌊 Cove & Whispers', '🖼️ Shoreline Gallery', '🍾 Note in a Bottle', '🐚 Nighttide Audio'],
      enterButtonText: 'Step Onto the Shoreline ✨',
      soundPromptText: 'Tap anywhere to begin with sound',
      recommendedTrackId: 'piano',
      backdropPhoto: {
        url: '/assets/memories/photo-holding-hands.jpg',
        objectPosition: '34% 44%',
        monochrome: true,
      },
    },
    timing: {
      badge: 'Chapter 2 • Cove & Whispers',
      headline: 'After We Linked Up',
      originalContext: 'Two sides of one moonlit chapter',
      cardTitle: 'Shoreline Whispers',
      cardTag: 'Chapter 2',
      journalExcerpt: [
        'Some moments work simply because the vibe between two people is effortless.',
        'Glad we took the time to actually link up — warm lanterns, easy laughs, and zero need to force anything.',
      ],
      reflection:
        'Everything uploaded from linking up steps straight into our Shoreline Gallery while every Birthday memory stays tucked safely in Chapter 1.',
      coreThemes: [
        {
          icon: '🏮',
          label: 'Cove & Whispers',
          description: 'Answer our quick link-up prompts side by side from both phones.',
        },
        {
          icon: '🖼️',
          label: 'Shoreline Gallery',
          description: 'Every snapshot & video from the day framed right at the top.',
        },
        {
          icon: '🍾',
          label: 'Bottle Notes & Audio',
          description: 'Leave open notes in the bottle and pick the track that owns tonight.',
        },
      ],
    },
    memoriesSpotlight: {
      sectionKicker: 'Shoreline Gallery',
      sectionSubtitle:
        'A fresh gallery for our new moments together — earlier Birthday memories stay safely preserved in Chapter 1 & Our Archive.',
      spotlightFromDate: '2026-12-07',
      featuredKeywords: ['december', 'link-up', 'linkup', 'shoreline', 'chapter 2'],
      spotlightLimit: 8,
      strictSpotlight: true,
      startFreshWhenEmpty: true,
    },
    flowerNotes: {
      badge: 'Crystal Rose & Keepsakes',
      title: 'Shoreline Flip Cards',
      subtitle: 'Tap each moonlit card to flip it open and reveal a quiet keepsake saved for us.',
      notes: [
        {
          id: 'ch2-flower-1',
          emoji: '🌹',
          name: 'Red Rose',
          title: 'Zero Awkwardness',
          note: 'Best part about linking up with you is how easy everything feels right from hello.',
          color: '#fb7185',
          petalCount: 5,
        },
        {
          id: 'ch2-flower-2',
          emoji: '🌷',
          name: 'Pink Tulip',
          title: 'Best Vibes Only',
          note: 'Simple plans always turn into my favorite part of the week when it is with you.',
          color: '#f472b6',
          petalCount: 6,
        },
        {
          id: 'ch2-flower-3',
          emoji: '🌼',
          name: 'Gold Daisy',
          title: 'Inside Jokes',
          note: 'Still laughing at how fast small conversations turn into jokes only we get.',
          color: '#fbbf24',
          petalCount: 8,
        },
        {
          id: 'ch2-flower-4',
          emoji: '🪷',
          name: 'Lotus Bloom',
          title: 'Good Company',
          note: 'No empty clichés — just real presence and appreciating you right as you are.',
          color: '#38bdf8',
          petalCount: 7,
        },
        {
          id: 'ch2-flower-5',
          emoji: '🪻',
          name: 'Lavender',
          title: 'Next Time',
          note: 'Consider this your standing invite whenever you are up for round two.',
          color: '#c084fc',
          petalCount: 5,
        },
      ],
    },
    surpriseOverride: {
      badge: 'Chapter 2 Perks',
      title: 'Link-Up Passes ✨',
      headline: 'Redeem Anytime Next',
      subtitle: 'Pick your pass for our next hangout — zero expiration.',
      perkOptions: [
        {
          id: 'ch2-perk-1',
          emoji: '🎛️',
          title: 'Full Aux Control',
          description: 'You pick the entire soundtrack while we cruise or chill.',
          category: 'Music Pass',
        },
        {
          id: 'ch2-perk-2',
          emoji: '🌇',
          title: 'Sunset Cruise & Unhurried Vibes',
          description: 'No rush, no clock — just cruising around, good views, music up, and enjoying the moment together.',
          category: 'Hangout Pass',
        },
        {
          id: 'ch2-perk-3',
          emoji: '🧭',
          title: 'Wildcard Spot',
          description: 'Call any chill hangout spot or scenic route you want to check out next and we roll with it.',
          category: 'Link-Up Pass',
        },
      ],
      couponCode: 'CHAPTER-2-PASS',
    },
    letter: {
      badge: 'Chapter 2 Sealed Note',
      title: 'Just For You',
      subtitle: 'A quiet note unlocked for Chapter 2.',
      stampTop: 'CHAPTER 2',
      stampBottom: 'NOELLA ✨',
      parchmentKicker: 'Chapter 2 Edition • Crafted for Noella',
      salutation: 'Hey Noella,',
      paragraphs: [
        'Some moments are perfect not because of what we do, but because it is you and me.',
        'Thanks for being my beautiful chaos, bringing effortless energy every time we link up, and turning normal plans into highlights worth saving.',
        'This is just the beginning.',
      ],
      closing: 'Good vibes always,',
      signature: 'Solomon ✨',
      postScript:
        'P.S. Every snapshot you add in Our Archive from today highlights automatically above in Chapter 2.',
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
 *   shortLabel: '✨ Link-Up',
 *   occasionLabel: 'Link-Up Edition',
 *   eventDateLabel: 'Dec 2026',
 *   activateAt: '2026-12-12T07:00:00', // Stays hidden until this morning arrives
 *   newChapterBanner: '✨ Chapter 2 just bloomed — fresh notes, snapshots & a sealed note await.',
 *   welcome: {
 *     badge: '✨ New Chapter • Link-Up Edition',
 *     headline: 'Still Smiling About Today, Noella ✨',
 *     subtitle: 'Another chapter, another reason to smile — favorite shots, shared tracks & notes from linking up.',
 *     chips: ['🎶 New Soundtrack', '📸 Fresh Snapshots', '💌 New Note'],
 *     enterButtonText: 'Open This Chapter ✨',
 *     soundPromptText: 'Tap anywhere to start with music',
 *     backdropPhoto: {
 *       url: '/assets/memories/photo-twilight-date.jpg', // Swap to new link-up B&W backdrop shot
 *       objectPosition: 'center center',
 *       monochrome: true,
 *     },
 *     customMusic: {
 *       audioUrl: '/assets/chapter-2-song.mp3', // Drop your post-date song MP3 in public/assets/
 *       label: 'New Song Title',
 *       shortLabel: 'New Track',
 *       artist: 'Artist Name',
 *       icon: '🎵',
 *     },
 *     featuredSongHint: { title: 'Song of the Night', note: 'Playing in Sound Garden ✨' },
 *   },
 *   timing: {
 *     badge: 'Chapter 2 • Moments After',
 *     headline: 'Worth Every Second',
 *     originalContext: 'Written for our December link-up',
 *     cardTitle: 'After We Linked Up',
 *     cardTag: 'Chapter 2 Note',
 *     journalExcerpt: ['Another chapter, another reason to smile...'],
 *     reflection: 'Good energy, easy laughs, zero rush.',
 *     coreThemes: [...],
 *   },
 *   memoriesSpotlight: {
 *     sectionKicker: 'December Spotlight',
 *     sectionSubtitle: 'Highlights uploaded from our link-up — all earlier memories remain safe in Our Archive.',
 *     spotlightFromDate: '2026-12-12',
 *     featuredKeywords: ['december', 'date'],
 *     spotlightLimit: 6,
 *     strictSpotlight: true,
 *   },
 *   flowerNotes: { badge: 'Date Highlights', title: '5 Little Things From Our Day', subtitle: '...', notes: [...] },
 *   letter: {
 *     badge: 'Chapter 2 Note',
 *     title: 'Just For You',
 *     subtitle: 'A quick sealed note saved around our link-up.',
 *     stampTop: 'CHAPTER 2',
 *     stampBottom: 'DEC 2026',
 *     parchmentKicker: 'Link-Up Edition • Crafted for Noella',
 *     salutation: 'Hey Noella,',
 *     paragraphs: [
 *       'Some moments are perfect not because of what we do, but because it is you and me.',
 *       'Thanks for being my beautiful chaos. This is just the beginning.',
 *     ],
 *     closing: 'Best vibes always,',
 *     signature: 'Solomon ✨',
 *   },
 * }
 */

export function getVisibleChapters(
  referenceDate: Date = new Date(),
  unlockedManualIds: string[] = [],
  lockedManualIds: string[] = []
): GardenChapter[] {
  return filterUnlockedChapters(CHAPTERS, referenceDate, unlockedManualIds, lockedManualIds);
}

export function getActiveChapter(
  referenceDate: Date = new Date(),
  unlockedManualIds: string[] = [],
  lockedManualIds: string[] = []
): GardenChapter {
  const visible = getVisibleChapters(referenceDate, unlockedManualIds, lockedManualIds);
  const latestManualUnlocked = [...visible]
    .filter((c) => Boolean(c.requiresManualUnlock))
    .sort((a, b) => b.chapterNumber - a.chapterNumber)[0];
  if (latestManualUnlocked) {
    return latestManualUnlocked;
  }
  const scheduledLatest = [...visible]
    .filter((c) => Boolean(c.activateAt))
    .sort((a, b) => b.chapterNumber - a.chapterNumber)[0];
  if (scheduledLatest) {
    return scheduledLatest;
  }
  const explicitActive = visible.find((c) => c.id === ACTIVE_CHAPTER_ID);
  return explicitActive || visible[0] || CHAPTERS[0];
}

export function getChapterById(
  chapterId?: string,
  referenceDate: Date = new Date(),
  unlockedManualIds: string[] = [],
  lockedManualIds: string[] = []
): GardenChapter {
  const visible = getVisibleChapters(referenceDate, unlockedManualIds, lockedManualIds);
  if (chapterId) {
    const found = visible.find((c) => c.id === chapterId);
    if (found) return found;
  }
  return getActiveChapter(referenceDate, unlockedManualIds, lockedManualIds);
}

export function getChaptersNewestFirst(
  referenceDate: Date = new Date(),
  unlockedManualIds: string[] = [],
  lockedManualIds: string[] = []
): GardenChapter[] {
  return [...getVisibleChapters(referenceDate, unlockedManualIds, lockedManualIds)].sort(
    (a, b) => b.chapterNumber - a.chapterNumber
  );
}

