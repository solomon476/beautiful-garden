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
  chapterMemories?: MemoryItem[];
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
      '🌙 Moonlit Shoreline is live — our Dec 12 memories, two-way notes, and sealed letter are waiting inside.',
    welcome: {
      badge: 'Chapter 2 • Dec 12 Link-Up',
      headline: 'Our Moonlit Shoreline, Noella ✨',
      subtitle:
        'Explore · Remember · Share · Feel — from getting a little lost in town together to our favorite moments across the table.',
      chips: ['🗺️ Dec 12 Story', '🖼️ Lunch Gallery', '🍾 Note in a Bottle', '🌙 Elevation'],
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
      badge: 'Chapter 2 • Dec 12 Story',
      headline: 'Getting Lost Together',
      originalContext: 'What our Saturday in town turned into — a real step forward for us',
      cardTitle: 'Notes After Dec 12',
      cardTag: 'Elevation ✨',
      journalExcerpt: [
        'We got a little lost walking through town that day — and honestly, I was definitely the one more lost between the two of us (though somehow neither of us wanted to rush out of it).',
        'Sitting across the table trading story after story, sharing fries and nonstop laughs, felt less like an ordinary hangout and more like a quiet elevation for both of us.',
      ],
      reflection:
        'You said you’re looking forward to many more — and seeing our Dec 12 shots right below proves this is only the first of the many coming our way.',
      coreThemes: [
        {
          icon: '🗺️',
          label: 'Lost in Town',
          description: 'Wrong turns turned into extra minutes walking, talking, and smiling side by side.',
        },
        {
          icon: '🍟',
          label: 'Stories & Laughs',
          description: 'Trading stories back and forth across the wooden boards while time slowed down.',
        },
        {
          icon: '🌙',
          label: 'Real Elevation',
          description: 'More than catching up — an unmistakable step closer, and just the first of many.',
        },
      ],
    },
    memoriesSpotlight: {
      sectionKicker: 'Dec 12 Shoreline Gallery',
      sectionSubtitle:
        'Snapshots from our Saturday Dec 12 link-up lead right here — earlier Birthday memories stay safely tucked under View All.',
      spotlightFromDate: '2026-12-07',
      featuredKeywords: ['december', 'link-up', 'linkup', 'shoreline', 'chapter 2', 'dec 12'],
      spotlightLimit: 8,
      strictSpotlight: true,
      startFreshWhenEmpty: true,
    },
    chapterMemories: [
      {
        id: 'dec12-park-smiles',
        title: 'Both of Us, Same Vibe',
        date: 'Dec 12, 2026',
        dateTaken: '2026-12-12',
        caption:
          'A little lost out in town that afternoon and somehow completely at ease right where we stood.',
        tag: 'Dec 12',
        accentColor: '#38bdf8',
        photoUrl: '/assets/memories/dec12-park-smiles.jpg',
        altText: 'Solomon and Noella smiling playfully outdoors on December 12',
        objectPosition: '50% 25%',
      },
      {
        id: 'dec12-park-selfie',
        title: 'Sunlit Laughs in Town',
        date: 'Dec 12, 2026',
        dateTaken: '2026-12-12',
        caption:
          'Half serious, half cracking up every few steps — effortless energy from start to finish.',
        tag: 'Dec 12',
        accentColor: '#fb7185',
        photoUrl: '/assets/memories/dec12-park-selfie.jpg',
        altText: 'Close outdoor portrait of Noella teasing while Solomon smirks on December 12',
        objectPosition: '50% 22%',
      },
      {
        id: 'dec12-lunch-table',
        title: 'Across the Lunch Table',
        date: 'Dec 12, 2026',
        dateTaken: '2026-12-12',
        caption:
          'Baskets of fries, grilled wraps, cold drinks, and trading stories until neither of us noticed the clock.',
        tag: 'Dec 12',
        accentColor: '#fbbf24',
        photoUrl: '/assets/memories/dec12-lunch-table.jpg',
        altText: 'Solomon sitting across the wooden table with lunch platters and basket fries',
        objectPosition: '50% 20%',
      },
      {
        id: 'dec12-under-table-kicks',
        title: 'Same Pace Under the Table',
        date: 'Dec 12, 2026',
        dateTaken: '2026-12-12',
        caption:
          'Matching jeans and kicks resting across from each other on the stool — zero rush to go anywhere else.',
        tag: 'Dec 12',
        accentColor: '#34d399',
        photoUrl: '/assets/memories/dec12-under-table-kicks.jpg',
        altText: 'Matching denim and sneakers facing each other under the restaurant table',
        objectPosition: 'center center',
      },
      {
        id: 'dec12-across-board',
        title: 'Mid-Story & Warm Fries',
        date: 'Dec 12, 2026',
        dateTaken: '2026-12-12',
        caption:
          'The fun moments, quick teasing, and nonstop conversation that made Saturday feel like a real elevation.',
        tag: 'Dec 12',
        accentColor: '#c084fc',
        photoUrl: '/assets/memories/dec12-across-board.jpg',
        altText: 'Across-the-table lunch view with wooden serving board and basket fries',
        objectPosition: 'center center',
      },
    ],
    flowerNotes: {
      badge: 'Dec 12 Flip Cards',
      title: 'Moments We Shared',
      subtitle: 'Tap each moonlit card to flip open a piece of what made Saturday feel so elevated.',
      notes: [
        {
          id: 'ch2-flower-1',
          emoji: '🗺️',
          name: 'Compass Rose',
          title: 'Getting Lost in Town',
          note: 'We wandered a little lost trying to find our way in town — though honestly I was twice as lost just looking at you.',
          color: '#fb7185',
          petalCount: 5,
        },
        {
          id: 'ch2-flower-2',
          emoji: '🍟',
          name: 'Sunlit Spark',
          title: 'Stories Across the Table',
          note: 'Trading story after story across the table while the fries went cold because neither of us wanted to stop talking.',
          color: '#fbbf24',
          petalCount: 6,
        },
        {
          id: 'ch2-flower-3',
          emoji: '👟',
          name: 'Silver Fern',
          title: 'Matching Energy',
          note: 'Even our sneakers across the stool had the same rhythm — zero awkwardness, just completely easy company.',
          color: '#34d399',
          petalCount: 8,
        },
        {
          id: 'ch2-flower-4',
          emoji: '🌙',
          name: 'Moonlit Lotus',
          title: 'A Real Elevation',
          note: 'Some days are just cool hangouts; Saturday felt like a genuine step up and an unmistakable shift for us.',
          color: '#38bdf8',
          petalCount: 7,
        },
        {
          id: 'ch2-flower-5',
          emoji: '✨',
          name: 'Starlight Lavender',
          title: 'First of Many',
          note: 'You said you’re looking forward to many more — count on it, this afternoon is just one of the many coming our way.',
          color: '#c084fc',
          petalCount: 5,
        },
      ],
    },
    surpriseOverride: {
      badge: 'Chapter 2 Perks',
      title: 'Link-Up Passes ✨',
      headline: 'For the Many More Coming',
      subtitle: 'Pick your pass for our next cruise or link-up — zero expiration.',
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
      badge: 'Dec 12 Sealed Note',
      title: 'Just For You',
      subtitle: 'Sealed after Saturday — for everything we shared and everything coming.',
      stampTop: 'DEC 12',
      stampBottom: 'NOELLA ✨',
      parchmentKicker: 'Chapter 2 Elevation • Crafted for Noella',
      salutation: 'Hey Noella,',
      paragraphs: [
        'I still laugh thinking about how we got a little lost walking around town on Saturday — and honestly, you probably know I was the one actually lost, even if it looked like both of us. Funny how that works though: the way we got lost in town is pretty much the exact way I got lost in you.',
        'Sitting across from you trading stories, sharing laughs over the table, and soaking in those effortless moments felt different in the best possible way. Saturday wasn’t just a nice afternoon — it was a real step and an elevation I felt deeply, and I know you felt it too.',
        'When you said you’re looking forward to many more like it, that stayed with me. Consider this chapter our marker for Saturday — just one of the many more adventures, laughs, and memories already on our way.',
      ],
      closing: 'Always glad it’s you,',
      signature: 'Solomon ✨',
      postScript:
        'P.S. Look back through our Dec 12 gallery above anytime — and go claim your fresh passes for round two ✨',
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

