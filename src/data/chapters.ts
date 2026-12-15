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
        'Explore · Remember · Share · Feel — from Shawarma Street and getting lost together to sunlit laughs outdoors.',
      chips: ['🌯 Shawarma Street', '🖼️ Dec 12 Gallery', '🎅 Secret Santa', '🌙 Elevation'],
      enterButtonText: 'Step Onto the Shoreline ✨',
      soundPromptText: 'Tap anywhere to begin with sound',
      featuredSongHint: {
        title: 'New West — Those Eyes',
        note: 'Chapter 2 primary soundtrack • plus Until I Found You ✨',
      },
      backdropPhoto: {
        url: '/assets/memories/photo-holding-hands.jpg',
        objectPosition: '34% 44%',
        monochrome: true,
      },
    },
    timing: {
      badge: 'Chapter 2 • Dec 12 Story',
      headline: 'Getting Lost Together',
      originalContext: 'From Shawarma Street in town to laughing outdoors — a real elevation',
      cardTitle: 'Notes After Dec 12',
      cardTag: 'Elevation ✨',
      journalExcerpt: [
        'We took a little detour getting lost through town on our way to Shawarma Street — and honestly, both of us know I was the one who lost track of the streets, not you (though maybe I just wasn’t in any hurry to stop walking beside you).',
        'Trading stories across that wooden table inside Shawarma Street, then stepping into the afternoon sun outdoors, didn’t feel like ordinary small talk. It felt calm, unforced, and unmistakably real — the kind of quiet elevation that stays with you long after the day ends.',
      ],
      reflection:
        'You told me you are looking forward to many more — and the truth is, you carry a quiet weight on my heart I don’t take lightly. Saturday is just one of the many waiting for us.',
      coreThemes: [
        {
          icon: '🗺️',
          label: 'Lost Along the Way',
          description: 'Getting lost before Shawarma Street just gave us extra minutes walking and laughing together.',
        },
        {
          icon: '🌯',
          label: 'Shawarma Street',
          description: 'Hours across the wooden table sharing fries, wraps, and nonstop stories back and forth.',
        },
        {
          icon: '☀️',
          label: 'Outdoors Together',
          description: 'Sunlight outside town afterward, candid selfies, and that unmistakable step closer.',
        },
      ],
    },
    memoriesSpotlight: {
      sectionKicker: 'Dec 12 Shoreline Gallery',
      sectionSubtitle:
        'Snapshots from Shawarma Street & outdoors on Saturday Dec 12 lead here — drop any favorite unseen shots from your camera roll whenever you feel like it ✨',
      spotlightFromDate: '2026-12-07',
      featuredKeywords: ['december', 'link-up', 'linkup', 'shoreline', 'chapter 2', 'dec 12', 'shawarma'],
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
          'Outdoors in the afternoon sun outside town — completely relaxed and in our own world.',
        tag: 'Outdoors • Dec 12',
        accentColor: '#38bdf8',
        photoUrl: '/assets/memories/dec12-park-smiles.jpg',
        altText: 'Solomon and Noella smiling playfully outdoors on December 12',
        objectPosition: '50% 25%',
      },
      {
        id: 'dec12-park-selfie',
        title: 'Sunlit Laughs Outdoors',
        date: 'Dec 12, 2026',
        dateTaken: '2026-12-12',
        caption:
          'Outside town after lunch — half serious, half cracking up every few seconds.',
        tag: 'Outdoors • Dec 12',
        accentColor: '#fb7185',
        photoUrl: '/assets/memories/dec12-park-selfie.jpg',
        altText: 'Close outdoor portrait of Noella teasing while Solomon smirks on December 12',
        objectPosition: '50% 22%',
      },
      {
        id: 'dec12-lunch-table',
        title: 'Inside Shawarma Street',
        date: 'Dec 12, 2026',
        dateTaken: '2026-12-12',
        caption:
          'Seated inside Shawarma Street in town — basket fries, wooden boards, Fanta, and trading stories nonstop.',
        tag: 'Shawarma Street',
        accentColor: '#fbbf24',
        photoUrl: '/assets/memories/dec12-lunch-table.jpg',
        altText: 'Solomon sitting across the table at Shawarma Street with lunch platters and basket fries',
        objectPosition: '50% 20%',
      },
      {
        id: 'dec12-under-table-kicks',
        title: 'Same Pace Under the Stool',
        date: 'Dec 12, 2026',
        dateTaken: '2026-12-12',
        caption:
          'Two pairs of kicks resting across the barstool inside Shawarma Street while time completely slowed down.',
        tag: 'Shawarma Street',
        accentColor: '#34d399',
        photoUrl: '/assets/memories/dec12-under-table-kicks.jpg',
        altText: 'Matching denim and sneakers facing each other under the Shawarma Street table',
        objectPosition: 'center center',
      },
      {
        id: 'dec12-across-board',
        title: 'Stories Over Warm Fries',
        date: 'Dec 12, 2026',
        dateTaken: '2026-12-12',
        caption:
          'Across the table at Shawarma Street — easy banter, shared laughs, and that feeling of a genuine elevation.',
        tag: 'Shawarma Street',
        accentColor: '#c084fc',
        photoUrl: '/assets/memories/dec12-across-board.jpg',
        altText: 'Across-the-table lunch view at Shawarma Street with wooden board and basket fries',
        objectPosition: 'center center',
      },
    ],
    flowerNotes: {
      badge: 'Shoreline & Dec 12 Flip Cards',
      title: 'Keepsake Cards',
      subtitle: 'All the quiet truths from linking up plus moments we shared on Saturday — tap each card to reveal.',
      notes: [
        {
          id: 'ch2-flower-1',
          emoji: '🌹',
          name: 'Red Rose',
          title: 'Zero Awkwardness',
          note: 'Best part about linking up with you is how effortless everything feels right from hello.',
          color: '#fb7185',
          petalCount: 5,
        },
        {
          id: 'ch2-flower-2',
          emoji: '🌷',
          name: 'Pink Tulip',
          title: 'Best Vibes Only',
          note: 'Simple plans outdoors or across a table always turn into my favorite part of the week when it is with you.',
          color: '#f472b6',
          petalCount: 6,
        },
        {
          id: 'ch2-flower-3',
          emoji: '🌼',
          name: 'Gold Daisy',
          title: 'Inside Jokes',
          note: 'Still laughing at how fast ordinary moments turn into inside jokes only the two of us get.',
          color: '#fbbf24',
          petalCount: 8,
        },
        {
          id: 'ch2-flower-4',
          emoji: '🪷',
          name: 'Lotus Bloom',
          title: 'Held Close',
          note: 'No empty clichés or noise — just how steady, safe, and genuine everything feels when you are right there beside me.',
          color: '#38bdf8',
          petalCount: 7,
        },
        {
          id: 'ch2-flower-5',
          emoji: '🗺️',
          name: 'Compass Rose',
          title: 'Lost in Town, Lost in You',
          note: 'Getting lost before Shawarma Street — we both know I was the lost one. And that quiet way I got lost walking with you is the same way I am ever lost in you.',
          color: '#fb7185',
          petalCount: 5,
        },
        {
          id: 'ch2-flower-6',
          emoji: '🍟',
          name: 'Shawarma Street',
          title: 'Stories Across the Table',
          note: 'Hours trading stories and laughs over warm fries and wooden boards — sharing every moment without wanting to leave.',
          color: '#fbbf24',
          petalCount: 6,
        },
        {
          id: 'ch2-flower-7',
          emoji: '🌙',
          name: 'Moonlit Tide',
          title: 'A Real Elevation',
          note: 'Saturday shifted something real inside me. Watching your smile across the table and out in the afternoon sun felt like the quiet beginning of something worth protecting.',
          color: '#38bdf8',
          petalCount: 7,
        },
        {
          id: 'ch2-flower-8',
          emoji: '🪻',
          name: 'Twilight Lavender',
          title: 'One of Many Coming',
          note: 'You said you are looking forward to many more — know that you matter to me deeply, Noella, and Saturday is only the start of everything ahead of us.',
          color: '#c084fc',
          petalCount: 5,
        },
      ],
    },
    surpriseOverride: {
      badge: 'Chapter 2 Outing Passes',
      title: 'Pick Our Next Vibe ✨',
      headline: 'For the Many More Coming',
      subtitle: 'Six zero-cost passes for cruising, hanging out, and enjoying time together — zero expiration.',
      perkOptions: [
        {
          id: 'ch2-perk-1',
          emoji: '🎛️',
          title: 'Full Aux Control',
          description: 'You own the entire soundtrack while we cruise, walk outside town, or chill.',
          category: 'Music Pass',
        },
        {
          id: 'ch2-perk-2',
          emoji: '🌇',
          title: 'Sunset Cruise & Unhurried Vibes',
          description: 'No rush, no clock — just cruising around, good views, music up, and enjoying the evening together.',
          category: 'Cruise Pass',
        },
        {
          id: 'ch2-perk-3',
          emoji: '🧭',
          title: 'Wildcard Scenic Spot',
          description: 'Call any chill outdoor hangout spot or fresh scenic route you want us to explore next.',
          category: 'Link-Up Pass',
        },
        {
          id: 'ch2-perk-4',
          emoji: '📸',
          title: 'Golden Hour Photo Walk',
          description: 'A dedicated afternoon stroll outside catching candid shots, teasing selfies, and fresh memories.',
          category: 'Memories Pass',
        },
        {
          id: 'ch2-perk-5',
          emoji: '🌙',
          title: 'Storytime & Unfiltered Chill',
          description: 'Find a quiet bench or overlook to sit back, trade stories uninterrupted, and just enjoy the company.',
          category: 'Vibe Pass',
        },
        {
          id: 'ch2-perk-6',
          emoji: '🗺️',
          title: 'Co-Pilot Navigator Pass',
          description: 'You lead directions on our next outing so I don’t get us lost again 😂',
          category: 'Route Pass',
        },
      ],
      couponCode: 'CHAPTER-2-PASS',
    },
    letter: {
      badge: 'Dec 12 Sealed Note',
      title: 'Just For You',
      subtitle: 'Sealed with honesty after Shawarma Street & our afternoon outdoors.',
      stampTop: 'DEC 12',
      stampBottom: 'NOELLA ✨',
      parchmentKicker: 'Chapter 2 • Written From the Heart for Noella',
      salutation: 'Hey Noella,',
      paragraphs: [
        'Saturday still lingers in my mind in the quietest way — even those minutes we lost our bearings walking through town toward Shawarma Street. We both know I was the one really lost, not you, even if it pulled both of us along. And the truth is, that way we were lost together — I think you know what I mean — is the exact way I stay lost in you, gently and without trying.',
        'Sitting across from you inside Shawarma Street and then stepping outdoors into the afternoon sun made something very clear to me: it is rare to sit beside someone and feel completely at peace without putting anything on. Beyond the stories and the laughter, it was the warmth in how you look at me, the softness in your voice, and the quiet comfort of just having you close.',
        'You aren’t just someone I enjoy spending an afternoon with — you hold real weight and affection in my heart, Noella, more than a screen ever carries properly. When you said you are looking forward to many more like Saturday, I meant it right back with everything in me: I am grateful for you, I don’t take what is growing between us lightly, and Saturday is only one of the many waiting on our way.',
      ],
      closing: 'With real affection, always,',
      signature: 'Solomon ✨',
      postScript:
        'P.S. Look closely at our Dec 12 cards above, open the Secret Santa box tucked below 🎅✨, and pick whichever pass you want for our next link-up — I already can’t wait for the next afternoon with you.',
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

