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
import {
  CHAPTER_3_ACTIVATE_ISO,
  CHAPTER_3_ID,
} from '../utils/chapter3Helpers';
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

export type ChapterAccentTheme =
  | 'rose'
  | 'velvet-date'
  | 'moonlit-shoreline'
  | 'first-light';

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
        'We got turned around through town heading toward Shawarma Street — and we both know I was the one actually lost, not you, even if I wasn’t rushing to find a shortcut.',
        'Sharing fries and nonstop stories across that table inside Shawarma Street, then stepping out into the sun afterward, just felt easy in a way you don’t come across often.',
      ],
      reflection:
        'You told me you’re looking forward to many more — honestly, so am I. Saturday felt like the right kind of step forward for us.',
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
          title: 'Good Company',
          note: 'No overthinking or forcing a vibe — just how good it feels having you right beside me.',
          color: '#38bdf8',
          petalCount: 7,
        },
        {
          id: 'ch2-flower-5',
          emoji: '🗺️',
          name: 'Compass Rose',
          title: 'Lost in Town, Lost in You',
          note: 'Even getting turned around before Shawarma Street — I was definitely the lost one, and that is the way I’m lost in you.',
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
          note: 'Saturday wasn’t just another hangout — there was real closeness and a genuine elevation I didn’t overlook.',
          color: '#38bdf8',
          petalCount: 7,
        },
        {
          id: 'ch2-flower-8',
          emoji: '🪻',
          name: 'Twilight Lavender',
          title: 'One of Many Coming',
          note: 'You said you’re looking forward to many more — count on it, Saturday is just one of the many coming our way.',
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
      subtitle: 'Sealed after Shawarma Street & our afternoon outdoors.',
      stampTop: 'DEC 12',
      stampBottom: 'NOELLA ✨',
      parchmentKicker: 'Chapter 2 • Written for Noella',
      salutation: 'Hey Noella,',
      paragraphs: [
        'Saturday still crosses my mind cleanly — even those minutes we got turned around heading into town toward Shawarma Street. We both know I was the one actually lost, not you, even if it pulled both of us along. And the way we were lost there — I think you get what I mean — that is the way I’m lost in you, without even trying.',
        'Sitting across from you inside Shawarma Street and then stepping outdoors into the afternoon sun made one thing clear: it doesn’t happen often where someone’s company feels that calm and that real at the same time. Between all the stories and teasing, just having you close felt genuinely good.',
        'When you said you’re looking forward to many more like Saturday, I meant it back just as honestly. You matter to me, Noella — quietly and seriously — and Saturday stays right here because it’s simply one of many ahead of us.',
      ],
      closing: 'Always glad it’s you,',
      signature: 'Solomon ✨',
      postScript:
        'P.S. Check our Dec 12 cards above, open the Secret Santa box below 🎅, and claim whichever pass you want for next time.',
    },
  },
  {
    id: CHAPTER_3_ID,
    chapterNumber: 3,
    shortLabel: '✨ First Light',
    occasionLabel: 'New Year 2027',
    eventDateLabel: 'Jan 2027',
    accentTheme: 'first-light',
    activateAt: CHAPTER_3_ACTIVATE_ISO,
    newChapterBanner:
      '✨ Happy New Year, Bonnie — First Light 2027 just opened with a reflection, a note left unsaid, and our shared 2027 space.',
    welcome: {
      badge: 'Chapter 3 • Jan 1, 2027',
      headline: 'First Light, Bonnie ✨',
      subtitle:
        'Thank you for being one of the people who made my 2026 more meaningful — here is to stepping into 2027 honestly, one quiet moment at a time.',
      chips: ['🥂 2026 Reflection', '🎶 Flying — Tom Odell', '🗓️ 2027 Together', '💌 Words Left Unsaid'],
      enterButtonText: 'Step Into 2027 ✨',
      soundPromptText: 'Tap play for Flying — Tom Odell',
      recommendedTrackId: 'piano',
      backdropPhoto: {
        url: '/assets/firstlight/dawn_horizon_backdrop.jpg',
        objectPosition: '50% 45%',
        monochrome: false,
      },
    },
    timing: {
      badge: 'Before Midnight • Reflecting on 2026',
      headline: 'The People Who Stayed',
      originalContext: 'An honest look back before the clock turns to 2027',
      cardTitle: 'Reflecting on 2026',
      cardTag: 'Honest Note',
      journalExcerpt: [
        'I don’t think a year is measured only by the things we accomplished or the places we went. Sometimes it’s the people we crossed paths with, the conversations we had, and the little moments that somehow stayed with us.',
        'You were part of my 2026, Bonnie, and that’s something I genuinely appreciate. Maybe not every moment was perfect, and maybe there are things we never quite figured out, but I’m glad our paths crossed.',
      ],
      reflection:
        'I hope you know that your presence has meant something to me. Take care of yourself — always.',
      coreThemes: [
        {
          icon: '🤝',
          label: '2027 Expectations',
          description: 'No rigid list — just understanding each other better, communicating honestly, and making room for good things.',
        },
        {
          icon: '🎶',
          label: 'Flying — Tom Odell',
          description: 'Some songs are just songs until a person gives them a different meaning. Whenever I hear it, there’s a feeling I can’t quite put into words.',
        },
        {
          icon: '✨',
          label: 'Wishing You Peace',
          description: 'I hope 2027 is kind to you, helps you reach what you’ve been working toward, and gives you happiness even in ordinary days.',
        },
      ],
    },
    memoriesSpotlight: {
      sectionKicker: '2027 First Snapshots',
      sectionSubtitle:
        'Fresh frames from Christmas onward lead Chapter 3 — add the first photo of our 2027 anytime ✨',
      spotlightFromDate: '2026-12-26',
      spotlightToDate: '2027-12-31',
      featuredKeywords: ['2027', 'new year', 'first light', 'chapter 3', 'jan 1'],
      spotlightLimit: 8,
      strictSpotlight: true,
      startFreshWhenEmpty: true,
    },
    flowerNotes: {
      badge: '2027 Chapter',
      title: 'Shared Moments',
      subtitle: 'Chapter 3 keeps the spotlight on our 2027 Firsts board and Voice Exchange.',
      notes: [],
    },
    letter: {
      badge: 'Later on Jan 1 • Words Left Unsaid',
      title: 'Words Left Unsaid',
      subtitle: 'Honest, unforced, and written for the start of 2027.',
      stampTop: 'JAN 1',
      stampBottom: 'BONNIE ✨',
      parchmentKicker: 'Chapter 3 • Written for Bonnie',
      salutation: 'Dear Bonnie,',
      paragraphs: [
        'There are things I probably haven’t expressed properly — not because they don’t matter, but because sometimes putting certain feelings into words is harder than experiencing them.',
        'I appreciate you. Your presence, your conversations, your little ways of making ordinary moments memorable. There are things about knowing you that I wouldn’t necessarily know how to explain to someone else.',
        'I know we’re not perfect, and I don’t expect everything to be figured out. But I hope you never underestimate the fact that you’ve made a difference in my life.',
        'I don’t have a list of expectations for us in 2027. I just hope we keep understanding each other better, stay honest, and enjoy whatever good chapter the year brings you. Thank you for being part of my year.',
      ],
      closing: 'With appreciation,',
      signature: 'Solomon.',
      postScript:
        'P.S. Whenever you feel like it, add a plan on our 2027 board above, answer a prompt, or drop a voice note — no rush.',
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
  lockedManualIds: string[] = [],
  forceIncludeIds: string[] = []
): GardenChapter[] {
  return filterUnlockedChapters(
    CHAPTERS,
    referenceDate,
    unlockedManualIds,
    lockedManualIds,
    forceIncludeIds
  );
}

export function getActiveChapter(
  referenceDate: Date = new Date(),
  unlockedManualIds: string[] = [],
  lockedManualIds: string[] = [],
  forceIncludeIds: string[] = []
): GardenChapter {
  const visible = getVisibleChapters(
    referenceDate,
    unlockedManualIds,
    lockedManualIds,
    forceIncludeIds
  );
  const newestVisible = [...visible].sort((a, b) => b.chapterNumber - a.chapterNumber)[0];
  if (newestVisible) {
    return newestVisible;
  }
  const explicitActive = visible.find((c) => c.id === ACTIVE_CHAPTER_ID);
  return explicitActive || visible[0] || CHAPTERS[0];
}

export function getChapterById(
  chapterId?: string,
  referenceDate: Date = new Date(),
  unlockedManualIds: string[] = [],
  lockedManualIds: string[] = [],
  forceIncludeIds: string[] = []
): GardenChapter {
  const visible = getVisibleChapters(
    referenceDate,
    unlockedManualIds,
    lockedManualIds,
    forceIncludeIds
  );
  if (chapterId) {
    const found = visible.find((c) => c.id === chapterId);
    if (found) return found;
  }
  return getActiveChapter(referenceDate, unlockedManualIds, lockedManualIds, forceIncludeIds);
}

export function getChaptersNewestFirst(
  referenceDate: Date = new Date(),
  unlockedManualIds: string[] = [],
  lockedManualIds: string[] = [],
  forceIncludeIds: string[] = []
): GardenChapter[] {
  return [
    ...getVisibleChapters(referenceDate, unlockedManualIds, lockedManualIds, forceIncludeIds),
  ].sort((a, b) => b.chapterNumber - a.chapterNumber);
}

