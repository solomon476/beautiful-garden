import {
  giftContent,
  type FlowerNoteItem,
  type MemoryItem,
  type PerkOption,
} from './giftContent.ts';
import type { ChapterSpotlightConfig } from '../utils/chapterHelpers.ts';
import { filterUnlockedChapters } from '../utils/chapterHelpers.ts';
import type { AmbientTrackId, ChapterMusicConfig } from '../utils/audio.ts';
import type {
  ChapterEnvironmentType,
  ChapterLayoutMode,
  ChapterSectionKey,
  CustomChapterRecord,
} from '../utils/chapterOwnership.ts';

export interface ChapterWelcomeContent {
  badge: string;
  headline: string;
  subtitle: string;
  chips: string[];
  enterButtonText: string;
  soundPromptText: string;
  recommendedTrackId?: AmbientTrackId;
  requireExplicitSoundtrack?: boolean;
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
  validity?: string;
  finePrint?: string;
  serialBadge?: string;
  claimIntro?: string;
  claimOutro?: string;
  shareCtaLabel?: string;
  pickerNotePlaceholder?: string;
}

export type ChapterAccentTheme =
  | 'rose'
  | 'shoreline'
  | 'velvet-date'
  | 'amber-dusk'
  | 'emerald-meadow'
  | 'lavender-twilight';

export interface GardenChapter {
  id: string;
  chapterNumber: number;
  title?: string;
  shortLabel: string;
  description?: string;
  occasionLabel: string;
  eventDateLabel: string;
  accentTheme?: ChapterAccentTheme;
  environmentType?: ChapterEnvironmentType;
  layoutMode?: ChapterLayoutMode;
  enabledSections?: ChapterSectionKey[];
  isCustom?: boolean;
  activateAt?: string; // Optional YYYY-MM-DD or ISO timestamp gating visibility until event morning
  requiresManualUnlock?: boolean; // Stays locked behind in-app Solomon/Noella cloud switch until activated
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
    title: 'Birthday Sanctuary',
    shortLabel: '🎂 Birthday Sanctuary',
    description: giftContent.welcome.subtitle,
    occasionLabel: 'Birthday Edition',
    eventDateLabel: 'Birthday Chapter',
    accentTheme: 'rose',
    environmentType: 'night-garden',
    layoutMode: 'birthday-story',
    enabledSections: ['welcome', 'story', 'memories', 'notes', 'surprise', 'letter'],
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
    title: 'Moonlit Shoreline',
    shortLabel: '🌙 Chapter 2',
    description:
      'A calm coastal sanctuary opened by hand whenever a real moment brings us together, in person or online.',
    occasionLabel: 'Moonlit Shoreline',
    eventDateLabel: 'Chapter 2',
    accentTheme: 'shoreline',
    environmentType: 'moonlit-shoreline-3d',
    layoutMode: 'shoreline-sanctuary',
    enabledSections: ['welcome', 'story', 'memories', 'notes', 'surprise', 'letter'],
    requiresManualUnlock: true,
    newChapterBanner:
      '🌙 Chapter 2 opened manually — welcome to the Moonlit Shoreline. Pick a real photograph from Our Archive or configure a Chapter 2 soundtrack whenever you wish.',
    welcome: {
      badge: 'Chapter 02 • Moonlit Shoreline',
      headline: 'Quiet Waters Under Moonlight, Noella 🌙',
      subtitle:
        'A calmer coastal corner of our garden — opened by hand whenever a real moment brings us together, in person or online.',
      chips: ['🌙 3D Moonlit Shoreline', '📸 Shared Archive Frame', '🎶 Own Soundtrack', '🐚 Tide Notes'],
      enterButtonText: 'Explore the Shoreline 🌊',
      soundPromptText: 'Choose a Chapter 2 soundtrack when ready',
      requireExplicitSoundtrack: true,
    },
    timing: {
      badge: 'Chapter 2 • Still Waters',
      headline: 'Opened at Our Own Pace',
      originalContext: 'Reserved for our next genuine shared moment — near or online',
      cardTitle: 'Moonlit Shoreline Note',
      cardTag: 'Chapter 2',
      journalExcerpt: [
        'Some spaces mean more when they wait patiently until two people choose to step into them.',
        'Whether we share time in person or across a call late at night, this shoreline begins only when the moment is real.',
      ],
      reflection:
        'Chapter 1 remains right where we left it. Here by the water, you can highlight any photo from Our Archive and choose a separate Chapter 2 song whenever one fits.',
      coreThemes: [
        {
          icon: '🌕',
          label: 'Unforced Timing',
          description: 'Never opened automatically by a calendar — only when a shared moment happens.',
        },
        {
          icon: '🌊',
          label: 'Existing Gallery',
          description: 'Integrates directly with Our Archive so any shared photo belongs naturally here.',
        },
        {
          icon: '🎵',
          label: 'Own Soundtrack',
          description: 'Keeps Chapter 1 on Tom Odell while leaving Chapter 2 open for its own song.',
        },
      ],
    },
    memoriesSpotlight: {
      sectionKicker: 'Shoreline Gallery',
      sectionSubtitle:
        'Photos & clips owned by Chapter 2 or intentionally shared into this shore — Chapter 1 stays cleanly separated.',
      featuredKeywords: ['chapter 2', 'shoreline', 'moonlit', 'linkup'],
      spotlightLimit: 6,
      strictSpotlight: true,
    },
    flowerNotes: {
      badge: 'Tide Whispers',
      title: 'Five Shoreline Notes',
      subtitle: 'Tap each blossom along the water to open a quiet thought saved for Chapter 2.',
      notes: [
        {
          id: 'ch2-flower-1',
          emoji: '🪷',
          name: 'Moonlit Lotus',
          title: 'Peaceful Ground',
          note: 'Good things never need rushing — they feel calm just by being honest and unhurried.',
          color: '#38bdf8',
          petalCount: 7,
        },
        {
          id: 'ch2-flower-2',
          emoji: '🐚',
          name: 'Sea Shell',
          title: 'Real Presence',
          note: 'Whether a moment is shared at a table or online from miles away, real attention is what makes it count.',
          color: '#7dd3fc',
          petalCount: 6,
        },
        {
          id: 'ch2-flower-3',
          emoji: '🌷',
          name: 'Night Tulip',
          title: 'Easy Company',
          note: 'I appreciate how little effort it takes to talk with you when the moment is right.',
          color: '#a5b4fc',
          petalCount: 6,
        },
        {
          id: 'ch2-flower-4',
          emoji: '🌼',
          name: 'Harbor Star',
          title: 'Room to Breathe',
          note: 'No grand speeches needed here — just a quiet place that keeps what we genuinely share.',
          color: '#fde68a',
          petalCount: 8,
        },
        {
          id: 'ch2-flower-5',
          emoji: '🪻',
          name: 'Coastal Lavender',
          title: 'Keeping What Matters',
          note: 'Every chapter from our Birthday Sanctuary onward stays safe right beside this shore.',
          color: '#c084fc',
          petalCount: 5,
        },
      ],
    },
    surpriseOverride: {
      badge: 'Chapter 2 Perks',
      title: 'Shoreline Passes 🌙',
      headline: 'Redeem Whenever It Fits',
      subtitle: 'Open invites saved quietly for a future hangout or call — zero expiration.',
      perkOptions: [
        {
          id: 'ch2-perk-1',
          emoji: '🎧',
          title: 'Soundtrack First Pick',
          description: 'You choose the music we listen to or set as Chapter 2’s theme.',
          category: 'Music Pass',
        },
        {
          id: 'ch2-perk-2',
          emoji: '☕',
          title: 'Warm Drink or Dessert',
          description: 'Coffee, tea, or dessert on me the next time our schedules line up.',
          category: 'Shoreline Treat',
        },
        {
          id: 'ch2-perk-3',
          emoji: '🌌',
          title: 'Late-Night Chat / Movie Pick',
          description: 'Pick the film, conversation topic, or chill online hang whenever you want.',
          category: 'Shared Time',
        },
      ],
      couponCode: 'SHORELINE-CH2',
      validity: 'Open Invite • Chapter 2 Edition',
      finePrint: 'Terms: Created specifically for Chapter 2 — valid whenever our schedules meet.',
      serialBadge: 'CH02-PASS',
      claimIntro: 'Hey Solomon! 🌙 Just chose a Shoreline Invite from Chapter 2:',
      claimOutro: 'Saved gently for whenever our next moment lines up. ✨',
      shareCtaLabel: 'Share Chapter 2 Pass on WhatsApp',
      pickerNotePlaceholder: 'e.g., Late-night tea, walk by the water, or call this weekend',
    },
    letter: {
      badge: 'Chapter 2 Sealed Note',
      title: 'By the Quiet Tide',
      subtitle: 'A serene note kept sealed until Chapter 2 opens.',
      stampTop: 'CHAPTER 2',
      stampBottom: 'MOONLIGHT 🌙',
      parchmentKicker: 'Chapter 2 · Moonlit Shoreline Sanctuary',
      salutation: 'Hey Noella,',
      paragraphs: [
        'This second chapter sits apart from our birthday garden so it never rushes a moment before its time.',
        'Whether we opened it together across town or simply while sharing time online, everything behind it stays honest: Chapter 1 holds the birthday memories as we lived them, and this shoreline stays ready for the memories that actually come next.',
        'Pick a photo you like from Our Archive, choose a soundtrack in Sound Garden when one feels right, and take it all at your own pace.',
      ],
      closing: 'Calmly yours,',
      signature: 'Solomon 🌙',
      postScript:
        'P.S. Every birthday photo, letter, note, and Tom Odell’s “Flying” stays right in Chapter 1 whenever you switch back.',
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

/**
 * Hydrates a runtime user-created chapter record (`Chapter 3`, `Chapter 4`, ...)
 * into a complete `GardenChapter` so future chapters start clean or progressively grow
 * without requiring code edits.
 */
export function buildCustomGardenChapter(record: CustomChapterRecord): GardenChapter {
  const numLabel = `Chapter ${record.chapterNumber}`;
  const isMinimalBlank = record.layoutMode === 'minimal-blank';
  const sections: ChapterSectionKey[] =
    record.enabledSections && record.enabledSections.length > 0
      ? record.enabledSections
      : isMinimalBlank
      ? ['welcome']
      : ['welcome', 'memories', 'letter'];

  return {
    id: record.id,
    chapterNumber: record.chapterNumber,
    title: record.title,
    shortLabel: record.shortLabel || record.title,
    description: record.subtitle,
    occasionLabel: record.occasionLabel || 'Shared Chapter',
    eventDateLabel: record.eventDateLabel || numLabel,
    accentTheme: record.accentTheme || 'lavender-twilight',
    environmentType: record.environmentType || 'starlit-horizon',
    layoutMode: record.layoutMode || 'curated-sections',
    enabledSections: sections,
    isCustom: true,
    requiresManualUnlock: record.requiresManualUnlock,
    welcome: {
      badge: `${numLabel} • ${record.occasionLabel || 'New Chapter'}`,
      headline: record.title,
      subtitle:
        record.subtitle ||
        'A fresh space inside our garden ready to grow as memories, photos, and songs are added.',
      chips: [
        record.occasionLabel || 'Open Chapter',
        record.eventDateLabel || numLabel,
        `${sections.length} Active Space${sections.length === 1 ? '' : 's'}`,
      ],
      enterButtonText: 'Explore This Chapter ✨',
      soundPromptText: 'Configure a dedicated soundtrack for this chapter in Sound Garden',
      requireExplicitSoundtrack: true,
    },
    timing: {
      badge: `${numLabel} Story`,
      headline: record.title,
      originalContext: record.eventDateLabel
        ? `${record.occasionLabel} • ${record.eventDateLabel}`
        : record.occasionLabel || 'Added to our growing Garden',
      cardTitle: `${record.title} Note`,
      cardTag: numLabel,
      journalExcerpt: [
        record.subtitle ||
          'Every new chapter begins as an open page waiting for genuine moments.',
      ],
      reflection:
        'Photos, letters, notes, and songs added to this chapter stay cleanly isolated here unless you intentionally share them across chapters.',
      coreThemes: [
        {
          icon: '🌿',
          label: 'Independent Space',
          description: 'Owns its own memories, letters, notes, and soundtrack.',
        },
        {
          icon: '🔗',
          label: 'Shared by Choice',
          description: 'Reference favorite items from earlier chapters without duplicating.',
        },
        {
          icon: '🕊️',
          label: 'Always Editable',
          description: 'Grow or rearrange sections here anytime.',
        },
      ],
    },
    memoriesSpotlight: {
      sectionKicker: `${numLabel} Memories`,
      sectionSubtitle:
        'Photographs and clips owned by this chapter or intentionally shared into it.',
      spotlightLimit: 8,
      strictSpotlight: true,
    },
    fallbackMemories: [],
    flowerNotes: {
      badge: `${numLabel} Whispers`,
      title: `${record.title} Notes`,
      subtitle: 'Chapter-owned whispers and open petal space.',
      notes: [
        {
          id: `${record.id}-note-1`,
          emoji: '✨',
          name: 'Open Spark',
          title: 'A Fresh Page',
          note:
            record.subtitle ||
            'Saved as the opening note for this new chapter in Our Garden.',
          color: '#a78bfa',
          petalCount: 6,
        },
      ],
    },
    surpriseOverride: {
      badge: `${numLabel} Keep`,
      title: `${record.title} Invite`,
      headline: 'Open Chapter Pass',
      subtitle: 'Optional invitation saved for this chapter.',
      perkOptions: [
        {
          id: `${record.id}-perk-1`,
          emoji: '💫',
          title: 'Shared Moment Pick',
          description: 'Pick an activity, playlist, or hangout tied to this chapter.',
          category: record.occasionLabel || 'Chapter Pass',
        },
      ],
      couponCode: `CH${record.chapterNumber}-PASS`,
      validity: `Open Invite • ${numLabel}`,
      finePrint: 'Chapter pass saved cleanly within this chapter only.',
      serialBadge: `CH0${record.chapterNumber}-PASS`,
      claimIntro: `Hey! Just opened an invite from ${record.title}:`,
      claimOutro: 'Saved right in our Garden.',
      shareCtaLabel: 'Share Chapter Pass',
      pickerNotePlaceholder: 'Add a quick note for this invite...',
    },
    letter: {
      badge: `${numLabel} Letter`,
      title: record.title,
      subtitle: 'An unhurried space for reflections as this chapter unfolds.',
      stampTop: `CH ${record.chapterNumber}`,
      stampBottom: (record.occasionLabel || 'GARDEN').slice(0, 14).toUpperCase(),
      parchmentKicker: `${numLabel} • ${record.occasionLabel || 'Shared Sanctuary'}`,
      salutation: `For ${giftContent.recipientName},`,
      paragraphs: [
        record.subtitle ||
          `Welcome to ${record.title}. Add photographs, letters, petal whispers, and songs here whenever the moment feels worth preserving.`,
      ],
      closing: 'With warmth,',
      signature: giftContent.senderName,
    },
  };
}

export function getAllChapters(
  customRecords: CustomChapterRecord[] = []
): GardenChapter[] {
  const map = new Map<string, GardenChapter>();
  for (const ch of CHAPTERS) {
    map.set(ch.id, ch);
  }
  for (const rec of customRecords) {
    if (!rec.deleted) {
      map.set(rec.id, buildCustomGardenChapter(rec));
    }
  }
  return Array.from(map.values()).sort((a, b) => a.chapterNumber - b.chapterNumber);
}

export function getVisibleChapters(
  referenceDate: Date = new Date(),
  unlockedManualIds: string[] = [],
  customRecords: CustomChapterRecord[] = []
): GardenChapter[] {
  return filterUnlockedChapters(getAllChapters(customRecords), referenceDate, unlockedManualIds);
}

export function getActiveChapter(
  referenceDate: Date = new Date(),
  unlockedManualIds: string[] = [],
  customRecords: CustomChapterRecord[] = []
): GardenChapter {
  const all = getAllChapters(customRecords);
  const visible = filterUnlockedChapters(all, referenceDate, unlockedManualIds);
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
  return explicitActive || visible[0] || all[0] || CHAPTERS[0];
}

export function getChapterById(
  chapterId?: string,
  referenceDate: Date = new Date(),
  unlockedManualIds: string[] = [],
  customRecords: CustomChapterRecord[] = []
): GardenChapter {
  const all = getAllChapters(customRecords);
  const visible = filterUnlockedChapters(all, referenceDate, unlockedManualIds);
  if (chapterId) {
    const found = visible.find((c) => c.id === chapterId);
    if (found) return found;
  }
  return getActiveChapter(referenceDate, unlockedManualIds, customRecords);
}

export function getChaptersNewestFirst(
  referenceDate: Date = new Date(),
  unlockedManualIds: string[] = [],
  customRecords: CustomChapterRecord[] = []
): GardenChapter[] {
  return [...getVisibleChapters(referenceDate, unlockedManualIds, customRecords)].sort(
    (a, b) => b.chapterNumber - a.chapterNumber
  );
}

