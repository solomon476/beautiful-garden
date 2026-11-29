import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
import { notificationService } from './notificationService';
import { authService, AUTHORIZED_PROFILES } from './authService';
import { mediaStorage } from '../utils/mediaStorage';
import { isSpotifyUrl, getCleanSpotifyUrl, fetchSpotifyOEmbed } from '../utils/spotify';
import { parseCapsuleReleaseDate } from '../utils/dateParser';
import { assertKeepsakeEditable, recordSharedTransition } from '../utils/keepsakeLock';
export { authService };
export const DEFAULT_PROFILES = AUTHORIZED_PROFILES;
export type { UserProfile } from '../types/garden';
import type {
  NoteEntry,
  SongEntry,
  ShelfEntry,
  MemoryEntry,
  DeletedMemoryItem,
  PetalNoteEntry,
  HangoutEntry,
  QuestionResponseEntry,
  TimeCapsuleEntry,
  MoodEntry,
  ShelfCategory,
  SongStatus,
  HangoutStatus,
  WorldCause,
  WorldArticle,
  WorldPrompt,
  WorldPromptResponse,
  WorldSmallAction,
} from '../types/garden';

// Default Profiles for Noella & Solomon (re-exported from authService)
// DEFAULT_PROFILES is aliased to AUTHORIZED_PROFILES above

/**
 * Shared guard verifying current user ownership, resolving authoritative Supabase timestamps,
 * and enforcing the 30-minute edit/delete window on shared entries across all garden spaces.
 */
async function assertAuthorEditableRecord(params: {
  id: string;
  table: string;
  ownerField: string;
  localOwnerId?: string;
  localCreatedAt?: string;
  localIsShared?: boolean;
  hasSharedColumn?: boolean;
  label: string;
}): Promise<{ createdAt?: string; isShared: boolean }> {
  const user = authService.getCurrentUser();
  if (params.localOwnerId && params.localOwnerId !== user.id) {
    throw new Error(`Unauthorized: You can only modify your own ${params.label}.`);
  }

  let createdAt = params.localCreatedAt;
  let isShared = params.localIsShared ?? true;

  if (isLiveSupabaseConfigured && supabase) {
    const selectCols = params.hasSharedColumn === false
      ? `id, ${params.ownerField}, created_at`
      : `id, ${params.ownerField}, is_shared, created_at`;
    const { data: remoteRow } = await supabase
      .from(params.table)
      .select(selectCols)
      .eq('id', params.id)
      .maybeSingle();

    const row = remoteRow as Record<string, any> | null;
    if (row) {
      if (row[params.ownerField] && row[params.ownerField] !== user.id) {
        throw new Error(`Unauthorized: You can only modify your own ${params.label}.`);
      }
      if (row.created_at) createdAt = row.created_at;
      if (typeof row.is_shared === 'boolean') isShared = row.is_shared;
    }
  }

  if (isShared) {
    assertKeepsakeEditable({
      id: params.id,
      createdAt,
      isShared: true,
      label: params.label,
    });
  }

  return { createdAt, isShared };
}

export const DEFAULT_INITIAL_SONGS: SongEntry[] = [
  {
    id: 'seed-song-1',
    addedBy: DEFAULT_PROFILES.solomon.id,
    addedByName: DEFAULT_PROFILES.solomon.displayName,
    title: 'Flying',
    artist: 'Tom Odell',
    musicUrl: 'https://open.spotify.com/track/6UelLqGlWMcVH1E5c4H7gY',
    audioUrl: '/assets/tom_odell_flying_vocal.mp3',
    message: 'The song that reminds me of our long talks...',
    status: 'listened',
    createdAt: '2026-11-01T12:00:00.000Z',
    coverUrl: '/assets/garden/cover_flying.jpg',
    reaction: 'Love it!',
  },
  {
    id: 'seed-song-2',
    addedBy: DEFAULT_PROFILES.noella.id,
    addedByName: DEFAULT_PROFILES.noella.displayName,
    title: 'Golden Hour (Piano)',
    artist: 'JVKE',
    musicUrl: 'https://open.spotify.com/track/5odlY52u43F5BjByFp9vMw',
    audioUrl: '/assets/music.mp3',
    message: 'Perfect for sunsets and you...',
    status: 'want_to_listen',
    createdAt: '2026-11-02T10:30:00.000Z',
    coverUrl: '/assets/garden/cover_golden_hour.jpg',
    reaction: 'My Vibe',
  },
];

export const DEFAULT_INITIAL_SHELF: ShelfEntry[] = [
  {
    id: 'seed-shelf-1',
    contributorId: DEFAULT_PROFILES.solomon.id,
    contributorName: DEFAULT_PROFILES.solomon.displayName,
    category: 'films',
    title: 'About Time (2013)',
    description: 'A reminder that ordinary, gentle moments shared together are the most precious.',
    link: 'https://www.imdb.com/title/tt2194499/',
    status: 'loved',
    createdAt: '2026-11-01T14:00:00.000Z',
  },
  {
    id: 'seed-shelf-2',
    contributorId: DEFAULT_PROFILES.noella.id,
    contributorName: DEFAULT_PROFILES.noella.displayName,
    category: 'food',
    title: 'Matcha Strawberry Boba & Macarons',
    description: 'We have to try that new French bakery downtown this Saturday afternoon 🍰',
    link: '',
    status: 'to_explore',
    createdAt: '2026-11-02T11:15:00.000Z',
  },
];

export const DEFAULT_INITIAL_MEMORIES: MemoryEntry[] = [];

export const DEFAULT_INITIAL_PETALS: PetalNoteEntry[] = [
  {
    id: 'seed-petal-1',
    authorId: DEFAULT_PROFILES.solomon.id,
    authorName: DEFAULT_PROFILES.solomon.displayName,
    body: 'Your laugh brightens up even the longest day. Never forget how loved you are 🌸',
    color: '#f472b6',
    emoji: '🌸',
    isShared: true,
    createdAt: '2026-11-02T09:00:00.000Z',
  },
  {
    id: 'seed-petal-2',
    authorId: DEFAULT_PROFILES.noella.id,
    authorName: DEFAULT_PROFILES.noella.displayName,
    body: 'Thank you for always listening and for being my favorite person to talk to ✨',
    color: '#a855f7',
    emoji: '🌷',
    isShared: true,
    createdAt: '2026-11-02T10:00:00.000Z',
  },
];

export const DEFAULT_INITIAL_HANGOUTS: HangoutEntry[] = [
  {
    id: 'seed-plan-1',
    suggestedBy: DEFAULT_PROFILES.solomon.id,
    suggestedByName: DEFAULT_PROFILES.solomon.displayName,
    title: 'Sunset Picnic & Gelato Run 🍦',
    description: 'Blanket on the grass, favorite snacks, music, and catching the golden sunset.',
    proposedDate: 'This Saturday @ 5:30 PM',
    status: 'interested',
    createdAt: '2026-11-02T11:00:00.000Z',
  },
];

export const DEFAULT_INITIAL_CAPSULES: TimeCapsuleEntry[] = [
  {
    id: 'seed-cap-1',
    authorId: DEFAULT_PROFILES.solomon.id,
    authorName: DEFAULT_PROFILES.solomon.displayName,
    title: 'Open on Your Next Birthday 🎂',
    body: 'Happy birthday Noella! I wrote this months ago hoping we would be celebrating today even happier, closer, and more in love than before. You mean the world to me.',
    releaseAt: '2027-11-02T00:00:00.000Z',
    isShared: true,
    createdAt: '2026-11-02T12:00:00.000Z',
  },
];

export const DEFAULT_INITIAL_WORLD_CAUSES: WorldCause[] = [
  {
    id: 'seed-cause-1',
    title: "Men's Mental Health & Emotional Wellbeing",
    category: 'Mental Wellbeing',
    description: 'Creating space for emotional honesty, breaking the silence around vulnerability, and ensuring men have safe, judgement-free support.',
    whyItMatters: 'Men often feel conditioned to carry burdens silently. Giving voice to internal struggles saves lives and nurtures deeper empathy.',
    resourceLink: 'https://us.movember.com/mens-health/mental-health',
    resourceName: 'Movember & Mental Health Foundation',
    addedBy: DEFAULT_PROFILES.solomon.id,
    addedByName: DEFAULT_PROFILES.solomon.displayName,
    createdAt: '2026-11-01T10:00:00.000Z',
  },
  {
    id: 'seed-cause-2',
    title: 'Epilepsy & Invisible Neurological Health',
    category: 'Health & Awareness',
    description: 'Raising understanding of seizure disorders, first-aid response, and dismantling the stigma that surrounds unseen physical and neurological conditions.',
    whyItMatters: 'Millions navigate life with neurological conditions that are invisible on good days but isolating on tough ones. Compassionate awareness dispels fear.',
    resourceLink: 'https://www.epilepsy.org.uk/',
    resourceName: 'Epilepsy Society & Global Awareness',
    addedBy: DEFAULT_PROFILES.noella.id,
    addedByName: DEFAULT_PROFILES.noella.displayName,
    createdAt: '2026-11-01T11:00:00.000Z',
  },
  {
    id: 'seed-cause-3',
    title: 'Everyday Gender Equality & Human Dignity',
    category: 'Equality & Dignity',
    description: "Advocating for mutual respect, equal access, honoring each person's agency, and celebrating diverse strengths in daily conversations.",
    whyItMatters: "Equality isn't just about legislation—it lives in how we listen, honor each other's opinions, and share credit.",
    resourceLink: 'https://www.unwomen.org/',
    resourceName: 'UN Women & Human Rights Watch',
    addedBy: DEFAULT_PROFILES.noella.id,
    addedByName: DEFAULT_PROFILES.noella.displayName,
    createdAt: '2026-11-02T09:00:00.000Z',
  },
  {
    id: 'seed-cause-4',
    title: 'Everyday Kindness & Gentle Community Care',
    category: 'Kindness & Society',
    description: 'Reminding society to value human pacing over endless burnout, and encouraging people to check on one another without strings attached.',
    whyItMatters: 'In a hurried world, intentional care, active listening, and softness are forms of quiet courage.',
    resourceLink: 'https://www.mind.org.uk/',
    resourceName: 'Mind UK & Rest as Resistance',
    addedBy: DEFAULT_PROFILES.solomon.id,
    addedByName: DEFAULT_PROFILES.solomon.displayName,
    createdAt: '2026-11-02T10:00:00.000Z',
  },
];

export const DEFAULT_INITIAL_WORLD_ARTICLES: WorldArticle[] = [
  {
    id: 'seed-article-1',
    title: 'How Successful People Use Journaling to Process Inner Truths (2026)',
    source: 'Journaling & Reflection',
    link: 'https://images.openai.com/static-rsc-4/_JBwtqcwOefXi77Hie5R9MyqvC2B_glrp8qT_TtP-nYTpJqe_-4hY_RLl360V_hlmj8muupnCgDOimxkaeWNq2lqWUoqSFafCCQsmIzcalB1RaIXWLBNhzCRRGzj-EipAfmbuW_N3-nDixohqC44WScBjxxW_kxK0YbaxLHSEw4?purpose=inline',
    type: 'article',
    whyItMatters: 'Writing down our thoughts and worries privately gives clarity when the outside world feels chaotic or noisy.',
    addedBy: DEFAULT_PROFILES.solomon.id,
    addedByName: DEFAULT_PROFILES.solomon.displayName,
    createdAt: '2026-11-01T14:30:00.000Z',
    isShared: true,
  },
  {
    id: 'seed-article-2',
    title: 'Epilepsy Awareness Campaign: Illuminating the Unseen',
    source: 'Behance / Visual Storytelling',
    link: 'https://images.openai.com/static-rsc-4/9G8vfgKSdug1INxvGxMH6UDh9gLkmtybHF97YIji7-zspp6nnPmjQcYwOVQa4rmOgl-W8UaVv73PApN6r8KWK_CTZeV8rodZA0euO0YBkuLZ8Xn3h8acxGT2reSp-rY_r3yC05baRGR3vQH6Qhy5rUps4nWnbpmFCegeG6zJdUc?purpose=inline',
    type: 'post',
    whyItMatters: 'A powerful awareness campaign that proves thoughtful visual design can de-stigmatize invisible medical conditions.',
    addedBy: DEFAULT_PROFILES.noella.id,
    addedByName: DEFAULT_PROFILES.noella.displayName,
    createdAt: '2026-11-02T09:15:00.000Z',
    isShared: true,
  },
  {
    id: 'seed-article-3',
    title: 'The Courage to Be Vulnerable in Modern Life',
    source: 'TED / Deep Conversation',
    link: 'https://www.ted.com/talks',
    type: 'video',
    whyItMatters: 'A reminder that emotional honesty and asking for help are the truest measures of inner strength.',
    addedBy: DEFAULT_PROFILES.solomon.id,
    addedByName: DEFAULT_PROFILES.solomon.displayName,
    createdAt: '2026-11-02T11:00:00.000Z',
    isShared: true,
  },
];

export const DEFAULT_INITIAL_WORLD_PROMPTS: WorldPrompt[] = [
  {
    id: 'prompt-1',
    promptText: "What do you think people misunderstand the most about men's mental health?",
    category: "Men's Mental Health",
    contextNote: 'A gentle space to reflect on silent burdens, stoicism, and expectations.',
    responses: [
      {
        id: 'resp-seed-1',
        authorId: DEFAULT_PROFILES.solomon.id,
        authorName: DEFAULT_PROFILES.solomon.displayName,
        reflection: "People often assume that if a man isn't visibly distressed or breaking down, everything must be fine. But silence is often where the heaviest weight is carried alone.",
        createdAt: '2026-11-02T13:00:00.000Z',
      },
      {
        id: 'resp-seed-2',
        authorId: DEFAULT_PROFILES.noella.id,
        authorName: DEFAULT_PROFILES.noella.displayName,
        reflection: "I think creating an everyday environment where nobody feels mocked or judged for resting, crying, or saying 'I am struggling today' is what truly builds safety.",
        createdAt: '2026-11-02T14:20:00.000Z',
      },
    ],
  },
  {
    id: 'prompt-2',
    promptText: 'What is an invisible challenge or issue you wish more people approached with patient curiosity instead of judgement?',
    category: 'Empathy & Understanding',
    contextNote: 'Invisible illnesses, sensory overload, neurodiversity, or quiet grief.',
    responses: [],
  },
  {
    id: 'prompt-3',
    promptText: 'How can we cultivate the habit of listening to understand, rather than listening to immediately give advice?',
    category: 'Everyday Presence',
    contextNote: 'Being a safe haven for others without rushing them toward a fix.',
    responses: [],
  },
];

export const DEFAULT_INITIAL_WORLD_ACTIONS: WorldSmallAction[] = [
  {
    id: 'act-1',
    title: 'Listen without jumping to offer a quick solution',
    description: 'When someone opens up, pause and hold space before offering advice. Often, knowing you are heard is the entire remedy.',
    category: 'listening',
    suggestedBy: DEFAULT_PROFILES.noella.id,
    suggestedByName: DEFAULT_PROFILES.noella.displayName,
    heartsCount: 7,
    hasHeartedByMe: true,
    createdAt: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'act-2',
    title: 'Check in on someone with zero hidden agenda',
    description: 'Send a genuine message without expecting anything back: "Just thinking of you today, no need to reply, hope your heart feels light."',
    category: 'care',
    suggestedBy: DEFAULT_PROFILES.solomon.id,
    suggestedByName: DEFAULT_PROFILES.solomon.displayName,
    heartsCount: 9,
    hasHeartedByMe: true,
    createdAt: '2026-11-01T15:00:00.000Z',
  },
  {
    id: 'act-3',
    title: 'Gently challenge a harmful stereotype in casual conversation',
    description: 'Speak up with kindness when someone makes a dismissive comment about emotional vulnerability or invisible illness.',
    category: 'perspective',
    suggestedBy: DEFAULT_PROFILES.noella.id,
    suggestedByName: DEFAULT_PROFILES.noella.displayName,
    heartsCount: 5,
    hasHeartedByMe: false,
    createdAt: '2026-11-02T10:00:00.000Z',
  },
  {
    id: 'act-4',
    title: 'Share a trustworthy helpline or resource quietly',
    description: 'Keep verified helplines and wellness contacts saved, and share them without stigma when a friend is having a difficult time.',
    category: 'learning',
    suggestedBy: DEFAULT_PROFILES.solomon.id,
    suggestedByName: DEFAULT_PROFILES.solomon.displayName,
    heartsCount: 6,
    hasHeartedByMe: false,
    createdAt: '2026-11-02T11:30:00.000Z',
  },
];

const STORAGE_KEYS = {
  CURRENT_USER: 'perfect_time_current_user',
  NOTES: 'perfect_time_notes',
  DELETED_NOTE_IDS: 'perfect_time_deleted_note_ids_v1',
  SONGS: 'perfect_time_songs',
  DELETED_SONG_IDS: 'perfect_time_deleted_song_ids_v1',
  SHELF: 'perfect_time_shelf',
  MEMORIES: 'perfect_time_archive_memories',
  DELETED_MEMORIES: 'perfect_time_deleted_memories_v1',
  DELETED_MEMORY_IDS: 'perfect_time_deleted_memory_ids_v1',
  PETALS: 'perfect_time_petal_notes',
  HANGOUTS: 'perfect_time_hangouts',
  QUESTIONS: 'perfect_time_questions',
  CAPSULES: 'perfect_time_capsules',
  MOODS: 'perfect_time_moods',
  WORLD_CAUSES: 'perfect_time_world_causes',
  WORLD_ARTICLES: 'perfect_time_world_articles',
  WORLD_PROMPTS: 'perfect_time_world_prompts',
  WORLD_ACTIONS: 'perfect_time_world_actions',
};

// Safe storage helpers with memory fallback for universal SSR / testing environments
const memoryFallbackStore = new Map<string, string>();

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = typeof window !== 'undefined' && window.localStorage
      ? localStorage.getItem(key)
      : memoryFallbackStore.get(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 0 && Array.isArray(fallback) && fallback.length > 0) {
      return fallback;
    }
    return parsed;
  } catch {
    return fallback;
  }
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

function pruneHeavyCachesForQuota(excludeKey: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const evictableKeys = [
    STORAGE_KEYS.MEMORIES,
    STORAGE_KEYS.DELETED_MEMORIES,
    STORAGE_KEYS.NOTES,
    STORAGE_KEYS.SONGS,
    STORAGE_KEYS.WORLD_ARTICLES,
  ];
  for (const k of evictableKeys) {
    if (k !== excludeKey) {
      try {
        localStorage.removeItem(k);
      } catch {
        // ignore
      }
    }
  }
}

function saveLocal<T>(key: string, data: T): void {
  let serialized = '';
  try {
    serialized = JSON.stringify(data);
    memoryFallbackStore.set(key, serialized);
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(key, serialized);
    }
  } catch (err) {
    if (isQuotaExceededError(err) && typeof window !== 'undefined' && window.localStorage) {
      try {
        pruneHeavyCachesForQuota(key);
        if (key === STORAGE_KEYS.MEMORIES && Array.isArray(data)) {
          // Compact inline base64 blobs from cached photos if storage quota is saturated
          const compacted = data.map((item: any) => {
            if (typeof item?.photoUrl === 'string' && item.photoUrl.startsWith('data:') && item.photoUrl.length > 150000) {
              return { ...item, photoUrl: '' };
            }
            return item;
          });
          localStorage.setItem(key, JSON.stringify(compacted));
          return;
        }
        if (serialized) {
          localStorage.setItem(key, serialized);
        }
        return;
      } catch (retryErr) {
        console.warn('Local storage quota reached; keeping state in memory fallback:', retryErr);
        return;
      }
    }
    console.error('Failed to save to local storage', err);
  }
}

// ==============================================================================
// Automatic Local-to-Cloud Sync Migration
// Ensures any posts, letters, moods or photos saved while offline/in-localStorage
// are seamlessly uploaded to Supabase as soon as cloud credentials are active.
// ==============================================================================
const DRAFT_SYNC_SESSION_KEY = 'pt_drafts_synced_session_v1';
const CLOUD_KNOWN_IDS_KEY = 'pt_cloud_known_ids_v1';

function getKnownCloudIds(): Set<string> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return new Set();
    const raw = localStorage.getItem(CLOUD_KNOWN_IDS_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

const PERMANENTLY_REMOVED_SONG_IDS = new Set(['song-1795782819402-i73b']);

function getDeletedSongIds(): Set<string> {
  const stored = loadLocal<string[]>(STORAGE_KEYS.DELETED_SONG_IDS, []);
  return new Set([...PERMANENTLY_REMOVED_SONG_IDS, ...stored]);
}

function addDeletedSongIds(ids: string[]): void {
  if (!ids.length) return;
  const merged = new Set(loadLocal<string[]>(STORAGE_KEYS.DELETED_SONG_IDS, []));
  for (const id of ids) {
    if (id) merged.add(id);
  }
  saveLocal(STORAGE_KEYS.DELETED_SONG_IDS, Array.from(merged).slice(-400));
}

function getDeletedNoteIds(): Set<string> {
  return new Set(loadLocal<string[]>(STORAGE_KEYS.DELETED_NOTE_IDS, []));
}

function addDeletedNoteIds(ids: string[]): void {
  if (!ids.length) return;
  const merged = getDeletedNoteIds();
  for (const id of ids) {
    if (id) merged.add(id);
  }
  saveLocal(STORAGE_KEYS.DELETED_NOTE_IDS, Array.from(merged).slice(-400));
}

function removeDeletedNoteId(id: string): void {
  const merged = getDeletedNoteIds();
  if (merged.delete(id)) {
    saveLocal(STORAGE_KEYS.DELETED_NOTE_IDS, Array.from(merged));
  }
}

function removeKnownCloudId(id: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const merged = getKnownCloudIds();
    if (merged.delete(id)) {
      localStorage.setItem(CLOUD_KNOWN_IDS_KEY, JSON.stringify(Array.from(merged)));
    }
  } catch {
    // ignore storage errors
  }
}

function addKnownCloudIds(ids: string[]): void {
  if (!ids.length) return;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const merged = getKnownCloudIds();
    for (const id of ids) {
      if (id && !id.startsWith('seed-')) merged.add(id);
    }
    const trimmed = Array.from(merged).slice(-600);
    localStorage.setItem(CLOUD_KNOWN_IDS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota issues for optional cache index
  }
}

let hasSyncedDrafts = false;

export async function syncLocalDraftsToCloud(): Promise<void> {
  if (hasSyncedDrafts || !isLiveSupabaseConfigured || !supabase || !authService.isAuthenticated()) return;
  const user = authService.getCurrentUser();
  if (!user || !user.id) return;

  if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(DRAFT_SYNC_SESSION_KEY) === user.id) {
    hasSyncedDrafts = true;
    return;
  }

  try {
    hasSyncedDrafts = true;
    const knownIds = getKnownCloudIds();
    const isUnsyncedOwned = (id: string, ownerId: string) =>
      ownerId === user.id && !id.startsWith('seed-') && !knownIds.has(id);

    const syncedIds: string[] = [];
    const syncTasks: Array<Promise<void>> = [];

    const queueBatchUpsert = (table: string, rows: Array<Record<string, unknown>>) => {
      if (!rows.length || !supabase) return;
      syncTasks.push(
        (async () => {
          const { error } = await supabase.from(table).upsert(rows);
          if (!error) {
            rows.forEach((r) => {
              if (typeof r.id === 'string') syncedIds.push(r.id);
            });
          }
        })()
      );
    };

    const deletedNoteIds = getDeletedNoteIds();
    const noteRows = loadLocal<NoteEntry[]>(STORAGE_KEYS.NOTES, [])
      .filter((note) => isUnsyncedOwned(note.id, note.authorId) && !deletedNoteIds.has(note.id))
      .map((note) => ({
        id: note.id,
        author_id: note.authorId,
        recipient_id: note.recipientId,
        title: note.title,
        body: note.body,
        is_shared: note.isShared,
        created_at: note.createdAt,
        updated_at: note.updatedAt,
      }));
    queueBatchUpsert('notes', noteRows);

    const petalRows = loadLocal<PetalNoteEntry[]>(STORAGE_KEYS.PETALS, [])
      .filter((petal) => isUnsyncedOwned(petal.id, petal.authorId))
      .map((petal) => ({
        id: petal.id,
        author_id: petal.authorId,
        recipient_id: petal.recipientId,
        body: petal.body,
        color: petal.color,
        emoji: petal.emoji,
        is_shared: petal.isShared,
        created_at: petal.createdAt,
      }));
    queueBatchUpsert('petal_notes', petalRows);

    const moodRows = loadLocal<MoodEntry[]>(STORAGE_KEYS.MOODS, [])
      .filter((m) => isUnsyncedOwned(m.id, m.userId))
      .map((m) => ({
        id: m.id,
        user_id: m.userId,
        mood_key: m.moodKey,
        mood_label: m.moodLabel,
        note: m.note,
        is_shared: m.isShared,
        created_at: m.createdAt,
      }));
    queueBatchUpsert('mood_entries', moodRows);

    const deletedMemoryIds = new Set(loadLocal<string[]>(STORAGE_KEYS.DELETED_MEMORY_IDS, []));
    const cachedMems = (await mediaStorage.getCachedMemories<MemoryEntry>()) || loadLocal<MemoryEntry[]>(STORAGE_KEYS.MEMORIES, []);
    const memoryRows = cachedMems
      .filter(
        (mem) =>
          isUnsyncedOwned(mem.id, mem.contributorId) &&
          Boolean(mem.photoUrl) &&
          !deletedMemoryIds.has(mem.id) &&
          !isGeneratedOrDuplicateArchiveMemory(mem)
      )
      .map((mem) => ({
        id: mem.id,
        contributor_id: mem.contributorId,
        title: mem.title,
        caption: mem.caption,
        description: mem.description,
        photo_url: mem.photoUrl,
        date_taken: mem.dateTaken,
        is_shared: mem.isShared,
        created_at: mem.createdAt,
      }));
    queueBatchUpsert('garden_memories', memoryRows);

    const shelfRows = loadLocal<ShelfEntry[]>(STORAGE_KEYS.SHELF, [])
      .filter((item) => isUnsyncedOwned(item.id, item.contributorId))
      .map((item) => ({
        id: item.id,
        contributor_id: item.contributorId,
        title: item.title,
        category: item.category,
        description: item.description,
        link: item.link,
        status: item.status,
        is_shared: true,
        created_at: item.createdAt,
      }));
    queueBatchUpsert('recommendations', shelfRows);

    const deletedSongIds = getDeletedSongIds();
    const songRows = loadLocal<SongEntry[]>(STORAGE_KEYS.SONGS, [])
      .filter((song) => isUnsyncedOwned(song.id, song.addedBy) && !deletedSongIds.has(song.id))
      .map((song) => ({
        id: song.id,
        added_by: song.addedBy,
        title: song.title,
        artist: song.artist,
        music_url: song.musicUrl,
        message: song.message,
        status: song.status,
        created_at: song.createdAt,
      }));
    queueBatchUpsert('songs', songRows);

    const hangoutRows = loadLocal<HangoutEntry[]>(STORAGE_KEYS.HANGOUTS, [])
      .filter((h) => isUnsyncedOwned(h.id, h.suggestedBy))
      .map((h) => ({
        id: h.id,
        suggested_by: h.suggestedBy,
        title: h.title,
        idea: h.description || h.title || 'Hangout plan',
        location: h.location || null,
        date: h.proposedDate || null,
        status: h.status,
        is_shared: true,
      }));
    queueBatchUpsert('hangout_suggestions', hangoutRows);

    if (syncTasks.length > 0) {
      await Promise.all(syncTasks);
      addKnownCloudIds(syncedIds);
    }

    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(DRAFT_SYNC_SESSION_KEY, user.id);
    }
  } catch (err) {
    console.warn('Syncing local drafts to cloud error:', err);
    hasSyncedDrafts = false;
  }
}

// User state management is now securely handled by AuthService (imported above)
// with separate sessions, salted password hashing, and zero instant identity switching.

// ==============================================================================
// Feature A: Letters in the Garden (Notes)
// ==============================================================================
export const notesService = {
  getCachedNotes(): NoteEntry[] {
    const user = authService.getCurrentUser();
    const isAuthed = authService.isAuthenticated();
    const deletedNoteIds = getDeletedNoteIds();
    return loadLocal<NoteEntry[]>(STORAGE_KEYS.NOTES, [])
      .filter((note) => !deletedNoteIds.has(note.id))
      .filter((note) => {
        if (!isAuthed) return note.isShared;
        if (note.authorId === user.id) return true;
        return Boolean(note.isShared && (!note.recipientId || note.recipientId === user.id));
      });
  },

  async getNotes(): Promise<NoteEntry[]> {
    const user = authService.getCurrentUser();
    const isAuthed = authService.isAuthenticated();
    const deletedNoteIds = getDeletedNoteIds();

    if (isLiveSupabaseConfigured && supabase) {
      syncLocalDraftsToCloud().catch((err) => console.warn('Background sync error:', err));
      const { data, error } = await supabase
        .from('notes')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Supabase getNotes error, falling back to local', error);
      } else if (data) {
        const cloudIds = new Set<string>();
        const mapped: NoteEntry[] = data.map((d: any) => {
          cloudIds.add(d.id);
          return {
            id: d.id,
            authorId: d.author_id,
            recipientId: d.recipient_id,
            title: d.title || '',
            body: d.body,
            isShared: d.is_shared,
            createdAt: d.created_at,
            updatedAt: d.updated_at,
            authorName: d.author_id === DEFAULT_PROFILES.noella.id ? 'Noella' : 'Solomon',
          };
        });

        // Reconcile local cache with authoritative cloud list so deleted letters never resurrect
        const knownIds = getKnownCloudIds();
        const localNotes = loadLocal<NoteEntry[]>(STORAGE_KEYS.NOTES, []);
        const missingSyncedIds = localNotes
          .filter((n) => knownIds.has(n.id) && !cloudIds.has(n.id))
          .map((n) => n.id);
        if (missingSyncedIds.length > 0) {
          addDeletedNoteIds(missingSyncedIds);
          missingSyncedIds.forEach((id) => deletedNoteIds.add(id));
        }

        const unsyncedLocal = localNotes.filter(
          (n) => !cloudIds.has(n.id) && !knownIds.has(n.id) && !deletedNoteIds.has(n.id)
        );
        addKnownCloudIds(Array.from(cloudIds));
        saveLocal(STORAGE_KEYS.NOTES, [...mapped, ...unsyncedLocal]);

        return mapped.filter((note) => {
          if (deletedNoteIds.has(note.id)) return false;
          if (!isAuthed) return note.isShared;
          if (note.authorId === user.id) return true;
          return note.isShared && (!note.recipientId || note.recipientId === user.id);
        });
      }
    }

    // Local simulated RLS
    const all = loadLocal<NoteEntry[]>(STORAGE_KEYS.NOTES, []).filter(
      (note) => !deletedNoteIds.has(note.id)
    );
    return all.filter((note) => {
      if (!isAuthed) {
        return note.isShared;
      }
      // Author sees their own (private or shared)
      if (note.authorId === user.id) return true;
      // Recipient sees only if shared
      if (note.isShared && (!note.recipientId || note.recipientId === user.id)) return true;
      return false;
    });
  },

  async saveNote(note: { id?: string; title: string; body: string; isShared: boolean }): Promise<NoteEntry> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const now = new Date().toISOString();

    const all = loadLocal<NoteEntry[]>(STORAGE_KEYS.NOTES, []);
    const existingIndex = note.id ? all.findIndex((n) => n.id === note.id) : -1;
    let existingTarget: { authorId: string; isShared: boolean; createdAt: string } | null =
      existingIndex >= 0
        ? {
            authorId: all[existingIndex].authorId,
            isShared: all[existingIndex].isShared,
            createdAt: all[existingIndex].createdAt,
          }
        : null;

    if (note.id && !existingTarget && isLiveSupabaseConfigured && supabase) {
      const { data: remoteRow } = await supabase
        .from('notes')
        .select('id, author_id, is_shared, created_at')
        .eq('id', note.id)
        .maybeSingle();
      if (remoteRow) {
        existingTarget = {
          authorId: remoteRow.author_id,
          isShared: remoteRow.is_shared,
          createdAt: remoteRow.created_at,
        };
      }
    }

    if (existingTarget) {
      if (existingTarget.authorId !== user.id) {
        throw new Error('Unauthorized: You cannot edit another person’s letter.');
      }
      if (existingTarget.isShared && note.id) {
        assertKeepsakeEditable({
          id: note.id,
          createdAt: existingTarget.createdAt,
          isShared: true,
          label: 'letter',
        });
      } else if (!existingTarget.isShared && note.isShared && note.id) {
        recordSharedTransition(note.id, now);
      }
    }

    const noteEntry: NoteEntry = {
      id: note.id || `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      authorId: user.id,
      authorName: user.displayName,
      recipientId: partner.id,
      title: note.title.trim(),
      body: note.body.trim(),
      isShared: note.isShared,
      createdAt: existingTarget ? existingTarget.createdAt : now,
      updatedAt: now,
    };

    removeDeletedNoteId(noteEntry.id);

    if (isLiveSupabaseConfigured && supabase) {
      const { error } = await supabase.from('notes').upsert({
        id: noteEntry.id,
        author_id: user.id,
        recipient_id: partner.id,
        title: noteEntry.title,
        body: noteEntry.body,
        is_shared: noteEntry.isShared,
        updated_at: now,
      });
      if (error) {
        console.warn('Supabase saveNote error, preserved in local draft cache:', error);
      } else {
        addKnownCloudIds([noteEntry.id]);
      }
    }

    if (existingIndex >= 0) {
      all[existingIndex] = noteEntry;
    } else {
      all.unshift(noteEntry);
    }
    saveLocal(STORAGE_KEYS.NOTES, all);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('garden-notes-updated'));
    }

    if (noteEntry.isShared) {
      notificationService.sendNotification({
        type: 'letter',
        title: 'New Love Letter',
        message: noteEntry.title || 'A quiet note from the heart',
        targetTab: 'letters',
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: noteEntry.id,
      });
    }

    return noteEntry;
  },

  async deleteNote(id: string): Promise<void> {
    const user = authService.getCurrentUser();
    const all = loadLocal<NoteEntry[]>(STORAGE_KEYS.NOTES, []);
    const target = all.find((n) => n.id === id);
    if (target && target.authorId !== user.id) {
      throw new Error('Unauthorized: You can only delete your own letters.');
    }

    let lockTarget: { createdAt?: string; isShared?: boolean } | null = target
      ? { createdAt: target.createdAt, isShared: target.isShared }
      : null;

    if (isLiveSupabaseConfigured && supabase) {
      const { data: remoteRow } = await supabase
        .from('notes')
        .select('id, author_id, is_shared, created_at')
        .eq('id', id)
        .maybeSingle();

      if (remoteRow && remoteRow.author_id !== user.id) {
        throw new Error('Unauthorized: You can only delete your own letters.');
      }

      if (remoteRow) {
        lockTarget = { createdAt: remoteRow.created_at, isShared: remoteRow.is_shared };
      }

      if (lockTarget) {
        assertKeepsakeEditable({
          id,
          createdAt: lockTarget.createdAt,
          isShared: lockTarget.isShared,
          label: 'letter',
        });
      }

      const { error } = await supabase.from('notes').delete().eq('id', id).eq('author_id', user.id);
      if (error) {
        console.warn('Supabase deleteNote error:', error);
      }
    } else if (lockTarget) {
      assertKeepsakeEditable({
        id,
        createdAt: lockTarget.createdAt,
        isShared: lockTarget.isShared,
        label: 'letter',
      });
    }

    addDeletedNoteIds([id]);
    removeKnownCloudId(id);
    saveLocal(STORAGE_KEYS.NOTES, all.filter((n) => n.id !== id));
    notificationService.removeNotificationsForEntity(id);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('garden-notes-updated'));
    }
  },
};

// ==============================================================================
// Feature B: The Sound Garden (Songs)
// ==============================================================================
export const soundGardenService = {
  getCachedSongs(): SongEntry[] {
    const deletedSongIds = getDeletedSongIds();
    return loadLocal<SongEntry[]>(STORAGE_KEYS.SONGS, DEFAULT_INITIAL_SONGS).filter(
      (s) => !deletedSongIds.has(s.id)
    );
  },

  async getSongs(): Promise<SongEntry[]> {
    const deletedSongIds = getDeletedSongIds();

    if (isLiveSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('songs')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        const cloudIds = new Set<string>();
        const mapped: SongEntry[] = data.map((d: any) => {
          cloudIds.add(d.id);
          const rawUrl = d.music_url || '';
          const isAudioData =
            rawUrl.startsWith('data:audio') ||
            rawUrl.startsWith('blob:') ||
            rawUrl.endsWith('.mp3') ||
            rawUrl.endsWith('.m4a') ||
            rawUrl.endsWith('.webm') ||
            rawUrl.endsWith('.wav') ||
            rawUrl.endsWith('.ogg');

          const isVoice =
            d.is_voice_note ??
            (d.title?.toLowerCase().includes('voice note') ||
              d.title?.toLowerCase().includes('voice memo') ||
              (isAudioData && !rawUrl.startsWith('http')));

          return {
            id: d.id,
            addedBy: d.added_by,
            addedByName: d.added_by === DEFAULT_PROFILES.noella.id ? 'Noella' : 'Solomon',
            title: d.title,
            artist: d.artist,
            musicUrl: isAudioData ? undefined : (rawUrl || undefined),
            audioUrl: isAudioData ? rawUrl : (d.audio_url || undefined),
            isVoiceNote: isVoice,
            message: d.message || '',
            status: d.status as SongStatus,
            createdAt: d.created_at,
            coverUrl:
              d.cover_url ||
              (d.title?.toLowerCase().includes('flying')
                ? '/assets/garden/cover_flying.jpg'
                : d.title?.toLowerCase().includes('golden hour')
                  ? '/assets/garden/cover_golden_hour.jpg'
                  : undefined),
            reaction:
              d.reaction ||
              (d.title?.toLowerCase().includes('flying') ? 'Love it!' : 'My Vibe'),
          };
        });

        const knownIds = getKnownCloudIds();
        const localSongs = loadLocal<SongEntry[]>(STORAGE_KEYS.SONGS, DEFAULT_INITIAL_SONGS);
        const missingSyncedIds = localSongs
          .filter((s) => knownIds.has(s.id) && !cloudIds.has(s.id))
          .map((s) => s.id);
        if (missingSyncedIds.length > 0) {
          addDeletedSongIds(missingSyncedIds);
          missingSyncedIds.forEach((id) => deletedSongIds.add(id));
        }

        const unsyncedLocal = localSongs.filter(
          (s) => !cloudIds.has(s.id) && !knownIds.has(s.id) && !deletedSongIds.has(s.id)
        );
        addKnownCloudIds(Array.from(cloudIds));
        const visibleCloud = mapped.filter((s) => !deletedSongIds.has(s.id));
        saveLocal(STORAGE_KEYS.SONGS, [...visibleCloud, ...unsyncedLocal]);
        return visibleCloud;
      }
    }

    const local = loadLocal<SongEntry[]>(STORAGE_KEYS.SONGS, DEFAULT_INITIAL_SONGS).filter(
      (s) => !deletedSongIds.has(s.id)
    );
    return local.map((s) => {
      if (s.title.toLowerCase().includes('flying') && !s.coverUrl) {
        return { ...s, coverUrl: '/assets/garden/cover_flying.jpg', reaction: s.reaction || 'Love it!' };
      }
      if (s.title.toLowerCase().includes('golden hour') && !s.coverUrl) {
        return { ...s, coverUrl: '/assets/garden/cover_golden_hour.jpg', reaction: s.reaction || 'My Vibe' };
      }
      return s;
    });
  },

  async addSong(song: {
    title: string;
    artist: string;
    musicUrl?: string;
    audioUrl?: string;
    audioFileName?: string;
    isVoiceNote?: boolean;
    voiceNoteDuration?: number;
    message?: string;
    status?: SongStatus;
    coverUrl?: string;
    reaction?: string;
  }): Promise<SongEntry> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();

    let cleanMusicUrl = song.musicUrl?.trim() || '';
    let coverUrl = song.coverUrl;

    if (isSpotifyUrl(cleanMusicUrl)) {
      cleanMusicUrl = getCleanSpotifyUrl(cleanMusicUrl);
      if (!coverUrl) {
        try {
          const meta = await fetchSpotifyOEmbed(cleanMusicUrl);
          if (meta?.thumbnailUrl) {
            coverUrl = meta.thumbnailUrl;
          }
        } catch (e) {
          console.warn('Could not fetch Spotify oEmbed thumbnail:', e);
        }
      }
    }

    const cleanArtist = song.artist?.trim() || 'Spotify Track';

    const entry: SongEntry = {
      id: `song-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      addedBy: user.id,
      addedByName: user.displayName,
      title: song.title.trim(),
      artist: cleanArtist,
      musicUrl: cleanMusicUrl,
      audioUrl: song.audioUrl,
      audioFileName: song.audioFileName,
      isVoiceNote: song.isVoiceNote,
      voiceNoteDuration: song.voiceNoteDuration,
      message: song.message?.trim() || '',
      status: song.status || 'want_to_listen',
      coverUrl,
      reaction: song.reaction,
      createdAt: new Date().toISOString(),
    };

    if (isLiveSupabaseConfigured && supabase) {
      const { error } = await supabase.from('songs').insert({
        id: entry.id,
        added_by: user.id,
        title: entry.title,
        artist: entry.artist,
        music_url: song.audioUrl || cleanMusicUrl || '',
        message: entry.message,
        status: entry.status,
        is_shared: true,
        cover_url: entry.coverUrl || null,
        reaction: entry.reaction || null,
      });
      if (error) {
        console.error('Supabase addSong insert error:', error);
      }
    }

    const all = loadLocal<SongEntry[]>(STORAGE_KEYS.SONGS, DEFAULT_INITIAL_SONGS);
    all.unshift(entry);
    saveLocal(STORAGE_KEYS.SONGS, all);

    notificationService.sendNotification({
      type: 'song',
      title: entry.isVoiceNote ? 'New Voice Note' : 'Shared a Song',
      message: `${entry.title}${entry.artist ? ` — ${entry.artist}` : ''}`,
      targetTab: 'sound',
      senderId: user.id,
      senderName: user.displayName,
      recipientId: partner.id,
      isPrivate: false,
      entityId: entry.id,
    });

    return entry;
  },

  async updateSongStatus(id: string, status: SongStatus): Promise<void> {
    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('songs').update({ status }).eq('id', id);
    }
    const all = loadLocal<SongEntry[]>(STORAGE_KEYS.SONGS, DEFAULT_INITIAL_SONGS);
    const updated = all.map((s) => (s.id === id ? { ...s, status } : s));
    saveLocal(STORAGE_KEYS.SONGS, updated);
  },

  async updateSongReaction(id: string, reaction: string): Promise<void> {
    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('songs').update({ reaction }).eq('id', id);
    }
    const all = loadLocal<SongEntry[]>(STORAGE_KEYS.SONGS, DEFAULT_INITIAL_SONGS);
    const updated = all.map((s) => (s.id === id ? { ...s, reaction } : s));
    saveLocal(STORAGE_KEYS.SONGS, updated);
  },

  async updateSong(
    id: string,
    updates: { title: string; artist?: string; musicUrl?: string; message?: string; status?: SongStatus }
  ): Promise<SongEntry> {
    const user = authService.getCurrentUser();
    const all = loadLocal<SongEntry[]>(STORAGE_KEYS.SONGS, DEFAULT_INITIAL_SONGS);
    const localTarget = all.find((s) => s.id === id);

    await assertAuthorEditableRecord({
      id,
      table: 'songs',
      ownerField: 'added_by',
      localOwnerId: localTarget?.addedBy,
      localCreatedAt: localTarget?.createdAt,
      localIsShared: true,
      label: 'track',
    });

    const cleanMusicUrl = updates.musicUrl ? getCleanSpotifyUrl(updates.musicUrl) : undefined;
    let coverUrl = localTarget?.coverUrl;
    if (cleanMusicUrl && cleanMusicUrl !== localTarget?.musicUrl && isSpotifyUrl(cleanMusicUrl)) {
      try {
        const meta = await fetchSpotifyOEmbed(cleanMusicUrl);
        if (meta?.thumbnailUrl) coverUrl = meta.thumbnailUrl;
      } catch {}
    }

    const updatedEntry: SongEntry = {
      ...(localTarget || {
        id,
        addedBy: user.id,
        addedByName: user.displayName,
        status: updates.status || 'want_to_listen',
        createdAt: new Date().toISOString(),
      }),
      title: updates.title.trim(),
      artist: (updates.artist ?? localTarget?.artist ?? '').trim() || user.displayName,
      musicUrl: localTarget?.isVoiceNote ? localTarget.musicUrl : (cleanMusicUrl ?? localTarget?.musicUrl),
      message: updates.message?.trim() || '',
      status: updates.status || localTarget?.status || 'want_to_listen',
      coverUrl,
    };

    if (isLiveSupabaseConfigured && supabase) {
      await supabase
        .from('songs')
        .update({
          title: updatedEntry.title,
          artist: updatedEntry.artist,
          music_url: updatedEntry.audioUrl || updatedEntry.musicUrl || '',
          message: updatedEntry.message,
          status: updatedEntry.status,
          cover_url: updatedEntry.coverUrl || null,
        })
        .eq('id', id)
        .eq('added_by', user.id);
    }

    const next = all.some((s) => s.id === id)
      ? all.map((s) => (s.id === id ? updatedEntry : s))
      : [updatedEntry, ...all];
    saveLocal(STORAGE_KEYS.SONGS, next);
    return updatedEntry;
  },

  async deleteSong(id: string): Promise<void> {
    const user = authService.getCurrentUser();
    const all = loadLocal<SongEntry[]>(STORAGE_KEYS.SONGS, DEFAULT_INITIAL_SONGS);
    const localTarget = all.find((s) => s.id === id);
    if (localTarget && localTarget.addedBy !== user.id) {
      throw new Error('Unauthorized: You can only remove tracks you added.');
    }

    let createdAt = localTarget?.createdAt;
    if (isLiveSupabaseConfigured && supabase) {
      const { data: remoteRow } = await supabase
        .from('songs')
        .select('id, added_by, created_at')
        .eq('id', id)
        .maybeSingle();

      if (remoteRow && remoteRow.added_by !== user.id) {
        throw new Error('Unauthorized: You can only remove tracks you added.');
      }
      if (remoteRow) createdAt = remoteRow.created_at;
    }

    assertKeepsakeEditable({ id, createdAt, isShared: true, label: 'track' });

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('songs').delete().eq('id', id);
    }
    addDeletedSongIds([id]);
    removeKnownCloudId(id);
    saveLocal(STORAGE_KEYS.SONGS, all.filter((s) => s.id !== id));
    notificationService.removeNotificationsForEntity(id);
  },
};

// ==============================================================================
// Feature C: The Exchange Shelf (Recommendations)
// ==============================================================================
export const shelfService = {
  getCachedItems(): ShelfEntry[] {
    return loadLocal<ShelfEntry[]>(STORAGE_KEYS.SHELF, DEFAULT_INITIAL_SHELF);
  },

  async getItems(): Promise<ShelfEntry[]> {
    const local = loadLocal<ShelfEntry[]>(STORAGE_KEYS.SHELF, DEFAULT_INITIAL_SHELF);
    if (isLiveSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('recommendations')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        const cloudEntries: ShelfEntry[] = data.map((d: any) => ({
          id: d.id,
          contributorId: d.contributor_id,
          contributorName: d.contributor_id === DEFAULT_PROFILES.noella.id ? 'Noella' : 'Solomon',
          title: d.title,
          category: d.category as ShelfCategory,
          description: d.description || '',
          link: d.link || '',
          status: d.status,
          createdAt: d.created_at,
        }));
        const cloudIds = new Set(cloudEntries.map((c) => c.id));
        const localOnly = local.filter((l) => !cloudIds.has(l.id));
        const combined = [...cloudEntries, ...localOnly];
        saveLocal(STORAGE_KEYS.SHELF, combined);
        return combined;
      }
    }
    return local;
  },

  async addItem(item: {
    title: string;
    category: ShelfCategory;
    description?: string;
    link?: string;
    pdfUrl?: string;
    pdfFileName?: string;
    pdfFileSize?: number;
    photoUrl?: string;
    voiceNoteUrl?: string;
  }): Promise<ShelfEntry> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const entry: ShelfEntry = {
      id: `shelf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      contributorId: user.id,
      contributorName: user.displayName,
      title: item.title.trim(),
      category: item.category,
      description: item.description?.trim(),
      link: item.link?.trim(),
      pdfUrl: item.pdfUrl,
      pdfFileName: item.pdfFileName,
      pdfFileSize: item.pdfFileSize,
      photoUrl: item.photoUrl,
      voiceNoteUrl: item.voiceNoteUrl,
      status: 'to_explore',
      createdAt: new Date().toISOString(),
    };

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('recommendations').insert({
        id: entry.id,
        contributor_id: user.id,
        title: entry.title,
        category: entry.category,
        description: entry.description,
        link: entry.link,
        status: entry.status,
        is_shared: true,
      });
    }

    const all = loadLocal<ShelfEntry[]>(STORAGE_KEYS.SHELF, []);
    all.unshift(entry);
    saveLocal(STORAGE_KEYS.SHELF, all);

    notificationService.sendNotification({
      type: 'shelf',
      title: item.pdfUrl ? 'New Book PDF' : 'Added to Our Shelf',
      message: entry.title,
      targetTab: 'shelf',
      senderId: user.id,
      senderName: user.displayName,
      recipientId: partner.id,
      isPrivate: false,
      entityId: entry.id,
    });

    return entry;
  },

  async updateItemStatus(id: string, status: any): Promise<void> {
    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('recommendations').update({ status }).eq('id', id);
    }
    const all = loadLocal<ShelfEntry[]>(STORAGE_KEYS.SHELF, []);
    saveLocal(STORAGE_KEYS.SHELF, all.map((i) => (i.id === id ? { ...i, status } : i)));
  },

  async updateItem(
    id: string,
    updates: { title: string; category: ShelfCategory; description?: string; link?: string }
  ): Promise<ShelfEntry> {
    const user = authService.getCurrentUser();
    const all = loadLocal<ShelfEntry[]>(STORAGE_KEYS.SHELF, []);
    const target = all.find((i) => i.id === id);

    await assertAuthorEditableRecord({
      id,
      table: 'recommendations',
      ownerField: 'contributor_id',
      localOwnerId: target?.contributorId,
      localCreatedAt: target?.createdAt,
      localIsShared: true,
      label: 'shelf item',
    });

    const updatedEntry: ShelfEntry = {
      ...(target || {
        id,
        contributorId: user.id,
        contributorName: user.displayName,
        status: 'to_explore',
        createdAt: new Date().toISOString(),
      }),
      title: updates.title.trim(),
      category: updates.category,
      description: updates.description?.trim() || '',
      link: updates.link?.trim() || '',
    };

    if (isLiveSupabaseConfigured && supabase) {
      await supabase
        .from('recommendations')
        .update({
          title: updatedEntry.title,
          category: updatedEntry.category,
          description: updatedEntry.description,
          link: updatedEntry.link,
        })
        .eq('id', id)
        .eq('contributor_id', user.id);
    }

    const next = all.some((i) => i.id === id)
      ? all.map((i) => (i.id === id ? updatedEntry : i))
      : [updatedEntry, ...all];
    saveLocal(STORAGE_KEYS.SHELF, next);
    return updatedEntry;
  },

  async deleteItem(id: string): Promise<void> {
    const user = authService.getCurrentUser();
    const all = loadLocal<ShelfEntry[]>(STORAGE_KEYS.SHELF, []);
    const target = all.find((i) => i.id === id);
    if (target && target.contributorId !== user.id) {
      throw new Error('Unauthorized: You can only remove items you recommended.');
    }

    let createdAt = target?.createdAt;
    if (isLiveSupabaseConfigured && supabase) {
      const { data: remoteRow } = await supabase
        .from('recommendations')
        .select('id, contributor_id, created_at')
        .eq('id', id)
        .maybeSingle();

      if (remoteRow && remoteRow.contributor_id !== user.id) {
        throw new Error('Unauthorized: You can only remove items you recommended.');
      }
      if (remoteRow) createdAt = remoteRow.created_at;
    }

    assertKeepsakeEditable({ id, createdAt, isShared: true, label: 'shelf item' });

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('recommendations').delete().eq('id', id).eq('contributor_id', user.id);
    }
    saveLocal(STORAGE_KEYS.SHELF, all.filter((i) => i.id !== id));
    notificationService.removeNotificationsForEntity(id);
  },
};

// ==============================================================================
// Feature D: Our Little Archive (Memories)
// ==============================================================================
const CLEANUP_KEY_V525 = 'pt_cleanup_memories_v534';

const GENERATED_OR_DUPLICATE_PHOTO_PATTERNS = [
  '/assets/dreamy_night_garden.jpg',
  '/assets/garden/tree_sunset.jpg',
  '/assets/garden/card_archive.jpg',
  'images.unsplash.com/photo-1518495973542',
];

function isGeneratedOrDuplicateArchiveMemory(m: MemoryEntry): boolean {
  if (
    m.id.startsWith('mem-solomon') ||
    m.id.startsWith('mem-seed-') ||
    m.id.startsWith('mem-179441238') ||
    m.id === 'mem-first-walk-garden' ||
    m.id === 'mem-large-tree-sunset' ||
    m.id === 'mem-3' ||
    m.id === 'mem-fresh-private-now' ||
    m.id === 'mem-private-solomon-1' ||
    m.id === 'mem-65392' ||
    m.id === 'mem-1794420983599-qc3y' ||
    m.id === 'mem-1794247710085-y0oj' ||
    m.id === 'mem-1794148113928-hy9o' ||
    m.id === 'mem-1793791572597-emdc' ||
    (m.caption && m.caption.includes('"mediaType"'))
  ) {
    return true;
  }

  const photo = (m.photoUrl || '').trim();
  return GENERATED_OR_DUPLICATE_PHOTO_PATTERNS.some((pat) => photo.includes(pat));
}

function purgeStaleBrokenMemories(entries: MemoryEntry[]): MemoryEntry[] {
  const seenIds = new Set<string>();
  const seenPhotos = new Set<string>();

  return entries
    .filter((m) => !isGeneratedOrDuplicateArchiveMemory(m))
    .map((m) => {
      let next = m;
      if (next.photoUrl === '/assets/memories/photo-balcony.jpg') {
        next = { ...next, photoUrl: '/assets/memories/photo-balcony-peace.jpg' };
      }
      // Strictly enforce private status for user's indicated private photos
      if ((next.id === 'mem-1793965972650-47nv' || next.id === 'mem-1793791450397-gsvu') && next.isShared) {
        next = { ...next, isShared: false };
      }
      // Ensure Moon photo has its requested Come 'n Go soundtrack linked
      if (next.id === 'mem-1794588860087-yzxv' && !next.musicUrl) {
        next = {
          ...next,
          musicUrl: 'https://open.spotify.com/track/2mNGL7mZILSqZHxGboJaO9',
          musicTitle: 'COMË N GO',
          musicArtist: 'Solomon 🌿',
        };
      }
      return next;
    })
    .filter((m) => {
      if (seenIds.has(m.id)) return false;
      seenIds.add(m.id);
      const photoKey = (m.photoUrl || '').trim();
      if (photoKey) {
        if (seenPhotos.has(photoKey)) return false;
        seenPhotos.add(photoKey);
      }
      return true;
    });
}

const ARCHIVE_META_COLUMNS = 'id, contributor_id, title, caption, description, date_taken, is_shared, created_at';
let inMemoryMemoriesCache: MemoryEntry[] | null = null;
let prefetchMemoriesPromise: Promise<MemoryEntry[]> | null = null;
let inFlightGetMemoriesPromise: Promise<MemoryEntry[]> | null = null;
let lastMemoriesFetchAt = 0;

function dedupeAndFilterVisibleMemories(list: MemoryEntry[]): MemoryEntry[] {
  const user = authService.getCurrentUser();
  const isAuthed = authService.isAuthenticated();
  const deletedIds = new Set(loadLocal<string[]>(STORAGE_KEYS.DELETED_MEMORY_IDS, []));
  return purgeStaleBrokenMemories(list)
    .filter((m) => !deletedIds.has(m.id))
    .filter((m) => (isAuthed ? m.contributorId === user.id || m.isShared : m.isShared));
}

function toLightLocalMemories(entries: MemoryEntry[]): MemoryEntry[] {
  return entries.map((item) =>
    typeof item.photoUrl === 'string' && item.photoUrl.startsWith('data:') && item.photoUrl.length > 35000
      ? { ...item, photoUrl: '' }
      : item
  );
}

async function persistArchiveCache(entries: MemoryEntry[]): Promise<void> {
  inMemoryMemoriesCache = entries;
  lastMemoriesFetchAt = Date.now();
  mediaStorage.saveCachedMemories(entries).catch(() => { });
  saveLocal(STORAGE_KEYS.MEMORIES, toLightLocalMemories(entries));
}

function parseCloudMemoryRow(d: any, fallbackPhotoUrl = ''): MemoryEntry {
  let videoUrl: string | undefined = d.video_url || undefined;
  let videoMediaId: string | undefined = undefined;
  let mediaType: 'photo' | 'video' = d.media_type || (videoUrl ? 'video' : 'photo');
  let description: string = d.description || '';
  let musicUrl: string | undefined = undefined;
  let musicTitle: string | undefined = undefined;
  let musicArtist: string | undefined = undefined;

  if (description && typeof description === 'string' && description.startsWith('{')) {
    try {
      const parsed = JSON.parse(description);
      if (parsed.videoUrl) {
        videoUrl = parsed.videoUrl;
        mediaType = 'video';
      }
      if (parsed.videoMediaId) {
        videoMediaId = parsed.videoMediaId;
        mediaType = 'video';
      }
      if (parsed.mediaType) mediaType = parsed.mediaType;
      if (parsed.musicUrl) musicUrl = parsed.musicUrl;
      if (parsed.musicTitle) musicTitle = parsed.musicTitle;
      if (parsed.musicArtist) musicArtist = parsed.musicArtist;
      if (parsed.note !== undefined) description = parsed.note;
    } catch { }
  }

  let caption = d.caption || '';
  if (typeof caption === 'string' && caption.startsWith('{')) {
    try {
      const parsed = JSON.parse(caption);
      caption = parsed.note || '';
    } catch { }
  }

  const isKnownVideo =
    d.id === 'mem-1794743555896-trro' ||
    d.id === 'mem-1794743648745-ay4b' ||
    mediaType === 'video' ||
    Boolean(videoUrl) ||
    Boolean(videoMediaId) ||
    (typeof description === 'string' && description.includes('"mediaType":"video"'));

  return {
    id: d.id,
    contributorId: d.contributor_id,
    contributorName: d.contributor_id === DEFAULT_PROFILES.noella.id ? 'Noella' : 'Solomon',
    title: d.title,
    caption,
    description,
    photoUrl: d.photo_url || fallbackPhotoUrl || '',
    videoUrl,
    videoMediaId,
    mediaType: isKnownVideo ? 'video' : 'photo',
    musicUrl,
    musicTitle,
    musicArtist,
    dateTaken: d.date_taken,
    isShared: d.is_shared,
    createdAt: d.created_at,
  };
}

async function resolvePlayableVideos(entries: MemoryEntry[], localMap?: Map<string, MemoryEntry>): Promise<MemoryEntry[]> {
  return Promise.all(
    entries.map(async (entry) => {
      const l = localMap?.get(entry.id);
      let videoUrl = entry.videoUrl || l?.videoUrl;
      const videoMediaId = entry.videoMediaId || l?.videoMediaId;
      const isVideo =
        entry.mediaType === 'video' ||
        l?.mediaType === 'video' ||
        entry.id === 'mem-1794743555896-trro' ||
        entry.id === 'mem-1794743648745-ay4b' ||
        Boolean(videoMediaId) ||
        Boolean(videoUrl);

      if (isVideo && (!videoUrl || videoUrl.startsWith('blob:'))) {
        try {
          if (videoMediaId) {
            const idbUrl = await mediaStorage.getMediaUrl(videoMediaId);
            if (idbUrl) videoUrl = idbUrl;
          }
          if (!videoUrl && entry.id) {
            const idbUrl = await mediaStorage.getMediaUrl(entry.id);
            if (idbUrl) videoUrl = idbUrl;
          }
        } catch { }
      }

      if (videoUrl && videoUrl.startsWith('data:video/')) {
        try {
          const blob = mediaStorage.dataUrlToBlob(videoUrl);
          videoUrl = URL.createObjectURL(blob);
        } catch (err) {
          console.warn('[Archive] Could not convert dataUrl to blob URL:', err);
        }
      }

      return {
        ...entry,
        videoUrl,
        videoMediaId,
        mediaType: isVideo ? ('video' as const) : ('photo' as const),
        musicUrl: entry.musicUrl || l?.musicUrl,
        musicTitle: entry.musicTitle || l?.musicTitle,
        musicArtist: entry.musicArtist || l?.musicArtist,
      };
    })
  );
}

export const memoryArchiveService = {
  getDeletedMemoryIds(): string[] {
    return loadLocal<string[]>(STORAGE_KEYS.DELETED_MEMORY_IDS, []);
  },

  getCachedMemories(): MemoryEntry[] {
    if (typeof window !== 'undefined' && !localStorage.getItem(CLEANUP_KEY_V525)) {
      try {
        const raw = loadLocal<MemoryEntry[]>(STORAGE_KEYS.MEMORIES, []);
        const cleaned = purgeStaleBrokenMemories(raw);
        saveLocal(STORAGE_KEYS.MEMORIES, toLightLocalMemories(cleaned));
        localStorage.setItem(CLEANUP_KEY_V525, 'true');
      } catch { }
    }

    if (inMemoryMemoriesCache && inMemoryMemoriesCache.length > 0) {
      return dedupeAndFilterVisibleMemories(inMemoryMemoriesCache);
    }

    const localAll = loadLocal<MemoryEntry[]>(STORAGE_KEYS.MEMORIES, []);
    return dedupeAndFilterVisibleMemories(localAll).filter((m) => Boolean(m.photoUrl));
  },

  async getFastCachedMemories(): Promise<MemoryEntry[]> {
    if (inMemoryMemoriesCache && inMemoryMemoriesCache.length > 0) {
      return dedupeAndFilterVisibleMemories(inMemoryMemoriesCache);
    }
    const idbCached = await mediaStorage.getCachedMemories<MemoryEntry>();
    if (idbCached && idbCached.length > 0) {
      inMemoryMemoriesCache = idbCached;
      return dedupeAndFilterVisibleMemories(idbCached);
    }
    return this.getCachedMemories();
  },

  prefetchArchiveCache(): void {
    if (typeof window === 'undefined' || prefetchMemoriesPromise) return;
    prefetchMemoriesPromise = this.getMemories()
      .catch(() => [])
      .finally(() => {
        window.setTimeout(() => {
          prefetchMemoriesPromise = null;
        }, 15000);
      });
  },

  async getMemories(): Promise<MemoryEntry[]> {
    if (inFlightGetMemoriesPromise) {
      return inFlightGetMemoriesPromise;
    }

    // Serve recent in-memory hydration immediately to keep tab switches & prefetches instant
    if (inMemoryMemoriesCache && inMemoryMemoriesCache.length > 0 && Date.now() - lastMemoriesFetchAt < 15000) {
      return dedupeAndFilterVisibleMemories(inMemoryMemoriesCache);
    }

    inFlightGetMemoriesPromise = (async () => {
      const user = authService.getCurrentUser();
      const deletedIds = new Set(this.getDeletedMemoryIds());
      const isAuthed = authService.isAuthenticated();

      if (typeof window !== 'undefined' && !localStorage.getItem(CLEANUP_KEY_V525)) {
        try {
          const raw = loadLocal<MemoryEntry[]>(STORAGE_KEYS.MEMORIES, []);
          const cleaned = purgeStaleBrokenMemories(raw);
          saveLocal(STORAGE_KEYS.MEMORIES, toLightLocalMemories(cleaned));
          localStorage.setItem(CLEANUP_KEY_V525, 'true');
        } catch { }
      }

      // Seed fast lookup map from in-memory cache + IndexedDB + localStorage (never drop existing photoUrl blobs)
      const idbCached = inMemoryMemoriesCache || (await mediaStorage.getCachedMemories<MemoryEntry>()) || [];
      if (!inMemoryMemoriesCache && idbCached.length > 0) {
        inMemoryMemoriesCache = idbCached;
      }
      const localAll = loadLocal<MemoryEntry[]>(STORAGE_KEYS.MEMORIES, []);
      const cachedById = new Map<string, MemoryEntry>();
      for (const item of [...localAll, ...idbCached]) {
        if (!item || !item.id || deletedIds.has(item.id)) continue;
        const existing = cachedById.get(item.id);
        if (!existing || (!existing.photoUrl && item.photoUrl)) {
          cachedById.set(item.id, item);
        }
      }
      const localVisible = Array.from(cachedById.values()).filter((m) =>
        isAuthed ? m.contributorId === user.id || m.isShared : m.isShared
      );

      if (isLiveSupabaseConfigured && supabase) {
        syncLocalDraftsToCloud().catch((err) => console.warn('Background sync error:', err));
        // Fetch lightweight metadata (~4KB) first instead of downloading 2MB+ base64 blobs on every open
        const { data: metaData, error } = await supabase
          .from('garden_memories')
          .select(ARCHIVE_META_COLUMNS)
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(metaData) && metaData.length > 0) {
          const visibleMeta = metaData.filter((d: any) => {
            if (deletedIds.has(d.id)) return false;
            return isAuthed ? d.contributor_id === user.id || d.is_shared : d.is_shared;
          });

          // Only fetch photo_url for rows that are not already cached with a full image URL
          const missingPhotoIds = visibleMeta
            .filter((d: any) => !d.photo_url && !cachedById.get(d.id)?.photoUrl)
            .map((d: any) => d.id as string);

          const photoMap = new Map<string, string>();
          if (missingPhotoIds.length > 0) {
            const firstChunk = missingPhotoIds.slice(0, 6);
            const { data: firstPhotos } = await supabase
              .from('garden_memories')
              .select('id, photo_url')
              .in('id', firstChunk);
            for (const p of firstPhotos || []) {
              if (p?.id && p.photo_url) photoMap.set(p.id, p.photo_url);
            }

            // Stream remaining missing photos concurrently (2 batches at a time) so albums populate fast
            const remainingIds = missingPhotoIds.slice(6);
            if (remainingIds.length > 0 && supabase) {
              const client = supabase;
              (async () => {
                const chunks: string[][] = [];
                for (let i = 0; i < remainingIds.length; i += 6) {
                  chunks.push(remainingIds.slice(i, i + 6));
                }
                const batchMap = new Map<string, string>();
                for (let i = 0; i < chunks.length; i += 2) {
                  const pair = chunks.slice(i, i + 2);
                  const pairResults = await Promise.all(
                    pair.map((batch) =>
                      client.from('garden_memories').select('id, photo_url').in('id', batch)
                    )
                  );
                  for (const res of pairResults) {
                    for (const bp of res.data || []) {
                      if (bp?.id && bp.photo_url) batchMap.set(bp.id, bp.photo_url);
                    }
                  }
                }
                if (batchMap.size > 0 && inMemoryMemoriesCache) {
                  inMemoryMemoriesCache = inMemoryMemoriesCache.map((m) =>
                    batchMap.has(m.id) ? { ...m, photoUrl: batchMap.get(m.id)! } : m
                  );
                  void persistArchiveCache(inMemoryMemoriesCache);
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new Event('garden-memories-updated'));
                  }
                }
              })().catch(() => { });
            }
          }

          const cloudEntries = visibleMeta.map((d: any) =>
            parseCloudMemoryRow(d, photoMap.get(d.id) || cachedById.get(d.id)?.photoUrl)
          );
          const cleanCloud = purgeStaleBrokenMemories(cloudEntries);
          const localMap = new Map<string, MemoryEntry>(localVisible.map((l) => [l.id, l]));
          const mergedCloudEntries = await resolvePlayableVideos(cleanCloud, localMap);

          const cloudIds = new Set(mergedCloudEntries.map((e) => e.id));
          const recentLocalOnly = await resolvePlayableVideos(
            localVisible.filter((m) => {
              if (cloudIds.has(m.id)) return false;
              const age = m.createdAt ? Date.now() - new Date(m.createdAt).getTime() : 0;
              return age > 0 && age < 5 * 60 * 1000;
            })
          );

          const fullEntries = purgeStaleBrokenMemories([...recentLocalOnly, ...mergedCloudEntries]);
          lastMemoriesFetchAt = Date.now();
          addKnownCloudIds(mergedCloudEntries.map((e) => e.id));
          void persistArchiveCache(fullEntries);
          return fullEntries;
        }
      }

      const fallback = await resolvePlayableVideos(localVisible);
      if (fallback.length > 0) inMemoryMemoriesCache = fallback;
      return fallback;
    })().finally(() => {
      inFlightGetMemoriesPromise = null;
    });

    return inFlightGetMemoriesPromise;
  },

  async addMemory(memory: {
    title: string;
    caption?: string;
    description?: string;
    photoUrl: string;
    videoUrl?: string;
    videoMediaId?: string;
    mediaType?: 'photo' | 'video';
    voiceNoteUrl?: string;
    audioFileName?: string;
    musicUrl?: string;
    musicTitle?: string;
    musicArtist?: string;
    dateTaken?: string;
    isShared?: boolean;
  }): Promise<MemoryEntry> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();

    // Check for recent duplicate submission within 12 seconds to prevent multi-posting
    const existingList = loadLocal<MemoryEntry[]>(STORAGE_KEYS.MEMORIES, []);
    const recentDuplicate = existingList.find((m) => {
      const isSameVideo = Boolean(memory.videoMediaId && m.videoMediaId === memory.videoMediaId);
      const isSameTitle = m.title.trim().toLowerCase() === memory.title.trim().toLowerCase() && m.contributorId === user.id;
      const isRecent = Math.abs(Date.now() - new Date(m.createdAt).getTime()) < 12000;
      return (isSameVideo || isSameTitle) && isRecent;
    });
    if (recentDuplicate) {
      console.warn('[Archive] Debounced duplicate memory submission within 12s');
      return recentDuplicate;
    }

    const entry: MemoryEntry = {
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      contributorId: user.id,
      contributorName: user.displayName,
      title: memory.title.trim(),
      caption: memory.caption?.trim(),
      description: memory.description?.trim(),
      photoUrl: memory.photoUrl.trim(),
      videoUrl: memory.videoUrl,
      videoMediaId: memory.videoMediaId,
      mediaType: memory.mediaType || (memory.videoUrl || memory.videoMediaId ? 'video' : 'photo'),
      voiceNoteUrl: memory.voiceNoteUrl,
      audioFileName: memory.audioFileName,
      musicUrl: memory.musicUrl,
      musicTitle: memory.musicTitle,
      musicArtist: memory.musicArtist,
      dateTaken: memory.dateTaken?.trim() || 'Keepsake Date',
      isShared: memory.isShared !== undefined ? memory.isShared : true,
      createdAt: new Date().toISOString(),
    };

    if (isLiveSupabaseConfigured && supabase) {
      try {
        let descriptionToSave = entry.description || entry.caption || '';
        if (
          entry.mediaType === 'video' ||
          entry.videoUrl ||
          entry.videoMediaId ||
          entry.musicUrl ||
          entry.musicTitle
        ) {
          // Never sync dead blob URLs or giant base64 video URLs (> 50KB) to Supabase description
          const syncableVideoUrl =
            entry.videoUrl && !entry.videoUrl.startsWith('blob:') && entry.videoUrl.length < 50000
              ? entry.videoUrl
              : undefined;

          descriptionToSave = JSON.stringify({
            note: entry.description || entry.caption || '',
            videoUrl: syncableVideoUrl,
            videoMediaId: entry.videoMediaId,
            mediaType: entry.mediaType,
            musicUrl: entry.musicUrl,
            musicTitle: entry.musicTitle,
            musicArtist: entry.musicArtist,
          });
        }

        const { error: insertError } = await supabase.from('garden_memories').insert({
          id: entry.id,
          contributor_id: user.id,
          title: entry.title,
          caption: entry.caption,
          description: descriptionToSave,
          photo_url: entry.photoUrl,
          date_taken: entry.dateTaken,
          is_shared: entry.isShared,
        });
        if (insertError) {
          console.warn('[Archive] Supabase insert failed, saving to localStorage only:', insertError.message);
        }
      } catch (err) {
        console.warn('[Archive] Supabase insert error:', err);
      }
    }

    // Always save to localStorage as a reliable local cache
    // Strip giant base64 dataUrls so localStorage never throws QuotaExceededError
    try {
      const baseList = inMemoryMemoriesCache || loadLocal<MemoryEntry[]>(STORAGE_KEYS.MEMORIES, []);
      const storageEntry: MemoryEntry = {
        ...entry,
        videoUrl: entry.videoUrl && entry.videoUrl.length > 500000 ? undefined : entry.videoUrl,
      };
      const filtered = baseList.filter(
        (m) =>
          m.id !== entry.id &&
          (!entry.videoMediaId || m.videoMediaId !== entry.videoMediaId)
      );
      filtered.unshift(storageEntry);
      await persistArchiveCache(filtered);
    } catch (storageErr) {
      console.warn('[Archive] memory cache save failed:', storageErr);
    }

    if (entry.isShared) {
      notificationService.sendNotification({
        type: 'memory',
        title: entry.mediaType === 'video' ? 'New Video Memory' : 'New Photo Memory',
        message: entry.title,
        targetTab: 'archive',
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: entry.id,
      });
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('garden-memories-updated'));
      window.dispatchEvent(new Event('garden-memory-added'));
    }

    return entry;
  },

  async updateMemory(
    id: string,
    updates: {
      title: string;
      caption?: string;
      description?: string;
      dateTaken?: string;
      isShared?: boolean;
    }
  ): Promise<MemoryEntry> {
    const user = authService.getCurrentUser();
    const cachedList =
      inMemoryMemoriesCache ||
      (await mediaStorage.getCachedMemories<MemoryEntry>()) ||
      loadLocal<MemoryEntry[]>(STORAGE_KEYS.MEMORIES, []);
    const target = cachedList.find((m) => m.id === id);

    const { isShared: existingShared } = await assertAuthorEditableRecord({
      id,
      table: 'garden_memories',
      ownerField: 'contributor_id',
      localOwnerId: target?.contributorId,
      localCreatedAt: target?.createdAt,
      localIsShared: target?.isShared,
      label: 'photo or video',
    });

    const nextShared = updates.isShared ?? target?.isShared ?? existingShared;
    if (!existingShared && nextShared) {
      recordSharedTransition(id);
    }

    const cleanTitle = updates.title.trim();
    const cleanCaption = updates.caption?.trim() || '';
    const cleanDescription = updates.description?.trim() ?? cleanCaption;
    const cleanDate = updates.dateTaken?.trim() || target?.dateTaken || 'Special Day';

    const updatedEntry: MemoryEntry = {
      ...(target || {
        id,
        contributorId: user.id,
        contributorName: user.displayName,
        photoUrl: '/assets/garden/card_archive.jpg',
        createdAt: new Date().toISOString(),
      }),
      title: cleanTitle,
      caption: cleanCaption,
      description: cleanDescription,
      dateTaken: cleanDate,
      isShared: nextShared,
    };

    if (isLiveSupabaseConfigured && supabase) {
      let descriptionToSave = cleanDescription || cleanCaption;
      if (
        updatedEntry.mediaType === 'video' ||
        updatedEntry.videoUrl ||
        updatedEntry.videoMediaId ||
        updatedEntry.musicUrl ||
        updatedEntry.musicTitle
      ) {
        const syncableVideoUrl =
          updatedEntry.videoUrl && !updatedEntry.videoUrl.startsWith('blob:') && updatedEntry.videoUrl.length < 50000
            ? updatedEntry.videoUrl
            : undefined;
        descriptionToSave = JSON.stringify({
          note: cleanDescription || cleanCaption,
          videoUrl: syncableVideoUrl,
          videoMediaId: updatedEntry.videoMediaId,
          mediaType: updatedEntry.mediaType,
          musicUrl: updatedEntry.musicUrl,
          musicTitle: updatedEntry.musicTitle,
          musicArtist: updatedEntry.musicArtist,
        });
      }

      await supabase
        .from('garden_memories')
        .update({
          title: updatedEntry.title,
          caption: updatedEntry.caption,
          description: descriptionToSave,
          date_taken: updatedEntry.dateTaken,
          is_shared: updatedEntry.isShared,
        })
        .eq('id', id)
        .eq('contributor_id', user.id);
    }

    const nextList = cachedList.some((m) => m.id === id)
      ? cachedList.map((m) => (m.id === id ? updatedEntry : m))
      : [updatedEntry, ...cachedList];
    await persistArchiveCache(nextList);

    if (!existingShared && nextShared) {
      const partner = authService.getPartner();
      notificationService.sendNotification({
        type: 'memory',
        title: updatedEntry.mediaType === 'video' ? 'New Video Memory' : 'New Photo Memory',
        message: updatedEntry.title,
        targetTab: 'archive',
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: updatedEntry.id,
      });
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('garden-memories-updated'));
    }

    return updatedEntry;
  },

  async deleteMemory(id: string, memoryFallback?: MemoryEntry): Promise<void> {
    const user = authService.getCurrentUser();
    // 1. Locate the item being deleted from memory cache, local storage, or cloud
    const localActive = inMemoryMemoriesCache || loadLocal<MemoryEntry[]>(STORAGE_KEYS.MEMORIES, []);
    let target = memoryFallback || localActive.find((m) => m.id === id);

    // If still not found, fetch from Supabase
    if (!target && isLiveSupabaseConfigured && supabase) {
      try {
        const { data } = await supabase.from('garden_memories').select('*').eq('id', id).maybeSingle();
        if (data) {
          target = {
            id: data.id,
            contributorId: data.contributor_id,
            contributorName: data.contributor_id === DEFAULT_PROFILES.noella.id ? 'Noella' : 'Solomon',
            title: data.title,
            caption: data.caption,
            description: data.description,
            photoUrl: data.photo_url,
            videoUrl: data.video_url,
            dateTaken: data.date_taken,
            isShared: data.is_shared,
            createdAt: data.created_at,
          };
        }
      } catch (err) {
        console.warn('[Archive] Could not fetch target memory before delete:', err);
      }
    }

    // Strict ownership: Neither partner can EVER delete a memory posted by the other!
    if (target && target.contributorId && target.contributorId !== user.id) {
      console.warn('[Archive] Unauthorized: You can only move memories you personally posted to the bin.');
      return;
    }

    // Enforce 30-minute lock on shared keepsakes
    if (target) {
      assertKeepsakeEditable({
        id,
        createdAt: target.createdAt,
        isShared: target.isShared,
        label: 'photo or video',
      });
    }

    // 2. Add ID to DELETED_MEMORY_IDS so it immediately disappears everywhere
    const deletedIds = loadLocal<string[]>(STORAGE_KEYS.DELETED_MEMORY_IDS, []);
    if (!deletedIds.includes(id)) {
      deletedIds.push(id);
      saveLocal(STORAGE_KEYS.DELETED_MEMORY_IDS, deletedIds);
    }

    // 3. Move into Garden Recycle Bin with user attribution (Private on either side)
    const binItems = loadLocal<DeletedMemoryItem[]>(STORAGE_KEYS.DELETED_MEMORIES, []);
    const alreadyInBin = binItems.some((b) => b.id === id);
    if (!alreadyInBin) {
      const deletedEntry: DeletedMemoryItem = {
        id,
        originalMemory: target || {
          id,
          contributorId: user.id,
          contributorName: user.displayName,
          title: 'Treasured Keepsake ♡',
          caption: 'Memories kept in bloom',
          photoUrl: '/assets/memories/photo-holding-hands.jpg',
          isShared: true,
          createdAt: new Date().toISOString(),
        },
        deletedAt: new Date().toISOString(),
        deletedBy: user.id,
      };
      binItems.unshift(deletedEntry);
      saveLocal(STORAGE_KEYS.DELETED_MEMORIES, binItems);
    }

    // 4. Remove from active cache & IndexedDB
    await persistArchiveCache(localActive.filter((m) => m.id !== id));

    // 5. Delete from cloud database if available
    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('garden_memories').delete().eq('id', id).eq('contributor_id', user.id);
      } catch (err) {
        console.warn('[Archive] Cloud delete failed:', err);
      }
    }

    // 6. Broadcast event so Archive, Scrapbook and More Tab Bin update instantly
    notificationService.removeNotificationsForEntity(id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('garden-memories-updated'));
      window.dispatchEvent(new Event('garden-memory-deleted'));
      window.dispatchEvent(new Event('garden-bin-updated'));
    }
  },

  async toggleMemoryPrivacy(id: string): Promise<MemoryEntry> {
    const user = authService.getCurrentUser();
    const cachedList =
      inMemoryMemoriesCache ||
      (await mediaStorage.getCachedMemories<MemoryEntry>()) ||
      loadLocal<MemoryEntry[]>(STORAGE_KEYS.MEMORIES, []);
    const idx = cachedList.findIndex((m) => m.id === id);
    const target = idx !== -1 ? cachedList[idx] : null;
    if (target && target.contributorId !== user.id) {
      throw new Error('Unauthorized: Only the contributor can change keepsake privacy.');
    }
    if (target?.isShared) {
      assertKeepsakeEditable({
        id,
        createdAt: target.createdAt,
        isShared: true,
        label: 'photo or video',
      });
    }
    const newShared = target ? !target.isShared : true;
    if (target && !target.isShared && newShared) {
      recordSharedTransition(id);
    }

    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('garden_memories').update({ is_shared: newShared }).eq('id', id);
      } catch (err) {
        console.warn('Supabase toggle memory privacy error:', err);
      }
    }

    if (target) {
      const updatedTarget = { ...target, isShared: newShared };
      const nextList = cachedList.map((m, i) => (i === idx ? updatedTarget : m));
      await persistArchiveCache(nextList);

      // Send real-time notification to partner when memory is made public/shared
      if (newShared) {
        const user = authService.getCurrentUser();
        const partner = authService.getPartner();
        notificationService.sendNotification({
          type: 'memory',
          title: 'Shared a Keepsake',
          message: updatedTarget.title,
          targetTab: 'archive',
          senderId: user.id,
          senderName: user.displayName,
          recipientId: partner.id,
          isPrivate: false,
          entityId: updatedTarget.id,
        });
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('garden-memories-updated'));
      }
      return updatedTarget;
    }
    throw new Error('Memory not found');
  },

  // -------------------------------------------------------------
  // Private Garden Recycle Bin Methods (Private per user)
  // -------------------------------------------------------------
  getDeletedMemories(userId?: string): DeletedMemoryItem[] {
    const user = authService.getCurrentUser();
    const targetUserId = userId || user.id;
    const allDeleted = loadLocal<DeletedMemoryItem[]>(STORAGE_KEYS.DELETED_MEMORIES, []);
    const activeMemories = loadLocal<MemoryEntry[]>(STORAGE_KEYS.MEMORIES, []);

    // Heal any legacy bin items where photoUrl fell back to dreamy_night_garden
    let hasHealed = false;
    const healed = allDeleted.map((item) => {
      if (item.originalMemory && item.originalMemory.photoUrl === '/assets/dreamy_night_garden.jpg') {
        const found = activeMemories.find((m) => m.id === item.id);
        if (found && found.photoUrl && found.photoUrl !== '/assets/dreamy_night_garden.jpg') {
          hasHealed = true;
          return {
            ...item,
            originalMemory: {
              ...item.originalMemory,
              photoUrl: found.photoUrl,
              title: found.title || item.originalMemory.title,
              caption: found.caption || item.originalMemory.caption,
            },
          };
        }
      }
      return item;
    });

    if (hasHealed) {
      saveLocal(STORAGE_KEYS.DELETED_MEMORIES, healed);
    }

    // Completely private! Solomon only sees items deleted by Solomon; Noella sees items deleted by Noella.
    return healed.filter(
      (item) =>
        item.deletedBy === targetUserId ||
        (user.username && item.deletedBy === user.username) ||
        (targetUserId === 'user-solomon-uuid' && item.deletedBy === 'solomon') ||
        (targetUserId === 'user-noella-uuid' && (item.deletedBy === 'noella' || item.deletedBy === 'ella'))
    );
  },

  getDeletedCount(userId?: string): number {
    return this.getDeletedMemories(userId).length;
  },

  async restoreMemory(id: string): Promise<boolean> {
    const allDeleted = loadLocal<DeletedMemoryItem[]>(STORAGE_KEYS.DELETED_MEMORIES, []);
    const item = allDeleted.find((b) => b.id === id);
    if (!item) return false;

    // Remove from bin
    saveLocal(
      STORAGE_KEYS.DELETED_MEMORIES,
      allDeleted.filter((b) => b.id !== id)
    );

    // Remove from deleted IDs
    const deletedIds = loadLocal<string[]>(STORAGE_KEYS.DELETED_MEMORY_IDS, []);
    saveLocal(
      STORAGE_KEYS.DELETED_MEMORY_IDS,
      deletedIds.filter((did) => did !== id)
    );

    // Add back to active memories
    const active = loadLocal<MemoryEntry[]>(STORAGE_KEYS.MEMORIES, []);
    if (!active.some((m) => m.id === item.originalMemory.id)) {
      active.unshift(item.originalMemory);
      saveLocal(STORAGE_KEYS.MEMORIES, active);
    }
    inMemoryMemoriesCache = null;
    lastMemoriesFetchAt = 0;

    // Cloud re-add if available
    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('garden_memories').upsert({
          id: item.originalMemory.id,
          contributor_id: item.originalMemory.contributorId,
          title: item.originalMemory.title,
          caption: item.originalMemory.caption,
          description: item.originalMemory.description,
          photo_url: item.originalMemory.photoUrl,
          date_taken: item.originalMemory.dateTaken,
          is_shared: item.originalMemory.isShared,
        });
      } catch (e) {
        console.warn('Cloud restore error', e);
      }
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('garden-memories-updated'));
      window.dispatchEvent(new Event('garden-memory-added'));
      window.dispatchEvent(new Event('garden-bin-updated'));
    }

    return true;
  },

  async permanentlyDelete(id: string): Promise<void> {
    const allDeleted = loadLocal<DeletedMemoryItem[]>(STORAGE_KEYS.DELETED_MEMORIES, []);
    saveLocal(
      STORAGE_KEYS.DELETED_MEMORIES,
      allDeleted.filter((b) => b.id !== id)
    );
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('garden-bin-updated'));
    }
  },

  async emptyBin(userId: string): Promise<void> {
    const allDeleted = loadLocal<DeletedMemoryItem[]>(STORAGE_KEYS.DELETED_MEMORIES, []);
    // Keep other partner's deleted items untouched
    const kept = allDeleted.filter((b) => b.deletedBy !== userId);
    saveLocal(STORAGE_KEYS.DELETED_MEMORIES, kept);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('garden-bin-updated'));
    }
  },
};

// ==============================================================================
// Feature E: Petal Notes (Short Messages)
// ==============================================================================
export const petalNotesService = {
  getCachedPetals(): PetalNoteEntry[] {
    const user = authService.getCurrentUser();
    const local = loadLocal<PetalNoteEntry[]>(STORAGE_KEYS.PETALS, DEFAULT_INITIAL_PETALS);
    return local.filter((p) => {
      if (p.authorId === user.id) return true;
      return p.isShared && (!p.recipientId || p.recipientId === user.id);
    });
  },

  async getPetals(): Promise<PetalNoteEntry[]> {
    const user = authService.getCurrentUser();
    const local = loadLocal<PetalNoteEntry[]>(STORAGE_KEYS.PETALS, DEFAULT_INITIAL_PETALS);
    const localVisible = local.filter((p) => {
      // Author always sees their own petals; partner sees shared ones
      if (p.authorId === user.id) return true;
      return p.isShared && (!p.recipientId || p.recipientId === user.id);
    });

    if (isLiveSupabaseConfigured && supabase) {
      try {
        syncLocalDraftsToCloud().catch((err) => console.warn('Background sync error:', err));
        const { data, error } = await supabase
          .from('petal_notes')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          const cloudEntries: PetalNoteEntry[] = data
            .map((d: any) => ({
              id: d.id,
              authorId: d.author_id,
              authorName: d.author_id === DEFAULT_PROFILES.noella.id ? 'Noella' : 'Solomon',
              recipientId: d.recipient_id,
              body: d.body,
              color: d.color,
              emoji: d.emoji,
              isShared: d.is_shared,
              createdAt: d.created_at,
            }))
            .filter((p) => {
              if (p.authorId === user.id) return true;
              return p.isShared && (!p.recipientId || p.recipientId === user.id);
            });

          const cloudIds = new Set(cloudEntries.map((c) => c.id));
          const localOnly = localVisible.filter((l) => !cloudIds.has(l.id));
          return [...cloudEntries, ...localOnly];
        }
      } catch (err) {
        console.warn('Background petal fetch error:', err);
      }
    }
    return localVisible;
  },

  async addPetal(petal: { body: string; color: string; emoji: string; isShared: boolean }): Promise<PetalNoteEntry> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const entry: PetalNoteEntry = {
      id: `petal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorId: user.id,
      authorName: user.displayName,
      recipientId: partner.id,
      body: petal.body.trim(),
      color: petal.color,
      emoji: petal.emoji,
      isShared: petal.isShared,
      createdAt: new Date().toISOString(),
    };

    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('petal_notes').insert({
          id: entry.id,
          author_id: user.id,
          recipient_id: partner.id,
          body: entry.body,
          color: entry.color,
          emoji: entry.emoji,
          is_shared: entry.isShared,
        });
      } catch (err) {
        console.warn('Supabase insert petal error:', err);
      }
    }

    const all = loadLocal<PetalNoteEntry[]>(STORAGE_KEYS.PETALS, DEFAULT_INITIAL_PETALS);
    all.unshift(entry);
    saveLocal(STORAGE_KEYS.PETALS, all);

    if (entry.isShared) {
      notificationService.sendNotification({
        type: 'petal',
        title: 'New Petal Note',
        message: `${entry.body.slice(0, 65)}${entry.body.length > 65 ? '...' : ''}`,
        targetTab: 'petals',
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: entry.id,
      });
    }

    return entry;
  },

  async updatePetal(
    id: string,
    updates: { body: string; color: string; emoji: string; isShared: boolean }
  ): Promise<PetalNoteEntry> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const all = loadLocal<PetalNoteEntry[]>(STORAGE_KEYS.PETALS, DEFAULT_INITIAL_PETALS);
    const target = all.find((p) => p.id === id);

    const { isShared: existingShared } = await assertAuthorEditableRecord({
      id,
      table: 'petal_notes',
      ownerField: 'author_id',
      localOwnerId: target?.authorId,
      localCreatedAt: target?.createdAt,
      localIsShared: target?.isShared,
      label: 'petal note',
    });

    if (!existingShared && updates.isShared) {
      recordSharedTransition(id);
    }

    const updatedEntry: PetalNoteEntry = {
      ...(target || {
        id,
        authorId: user.id,
        authorName: user.displayName,
        recipientId: partner.id,
        createdAt: new Date().toISOString(),
      }),
      body: updates.body.trim(),
      color: updates.color,
      emoji: updates.emoji,
      isShared: updates.isShared,
    };

    if (isLiveSupabaseConfigured && supabase) {
      await supabase
        .from('petal_notes')
        .update({
          body: updatedEntry.body,
          color: updatedEntry.color,
          emoji: updatedEntry.emoji,
          is_shared: updatedEntry.isShared,
        })
        .eq('id', id)
        .eq('author_id', user.id);
    }

    const next = all.some((p) => p.id === id)
      ? all.map((p) => (p.id === id ? updatedEntry : p))
      : [updatedEntry, ...all];
    saveLocal(STORAGE_KEYS.PETALS, next);

    if (!existingShared && updatedEntry.isShared) {
      notificationService.sendNotification({
        type: 'petal',
        title: 'New Petal Note',
        message: `${updatedEntry.body.slice(0, 65)}${updatedEntry.body.length > 65 ? '...' : ''}`,
        targetTab: 'petals',
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: updatedEntry.id,
      });
    }

    return updatedEntry;
  },

  async deletePetal(id: string): Promise<void> {
    const user = authService.getCurrentUser();
    const all = loadLocal<PetalNoteEntry[]>(STORAGE_KEYS.PETALS, DEFAULT_INITIAL_PETALS);
    const target = all.find((p) => p.id === id);
    if (target && target.authorId !== user.id) {
      throw new Error('Unauthorized: You can only remove your own petal notes.');
    }

    let lockTarget: { createdAt?: string; isShared?: boolean } | null = target
      ? { createdAt: target.createdAt, isShared: target.isShared }
      : null;

    if (isLiveSupabaseConfigured && supabase) {
      const { data: remoteRow } = await supabase
        .from('petal_notes')
        .select('id, author_id, is_shared, created_at')
        .eq('id', id)
        .maybeSingle();

      if (remoteRow && remoteRow.author_id !== user.id) {
        throw new Error('Unauthorized: You can only remove your own petal notes.');
      }
      if (remoteRow) {
        lockTarget = { createdAt: remoteRow.created_at, isShared: remoteRow.is_shared };
      }
    }

    if (lockTarget) {
      assertKeepsakeEditable({
        id,
        createdAt: lockTarget.createdAt,
        isShared: lockTarget.isShared,
        label: 'petal note',
      });
    }

    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('petal_notes').delete().eq('id', id).eq('author_id', user.id);
      } catch (err) {
        console.warn('Supabase delete petal error:', err);
      }
    }
    saveLocal(STORAGE_KEYS.PETALS, all.filter((p) => p.id !== id));
    notificationService.removeNotificationsForEntity(id);
  },

  async togglePetalPrivacy(id: string): Promise<PetalNoteEntry> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const all = loadLocal<PetalNoteEntry[]>(STORAGE_KEYS.PETALS, DEFAULT_INITIAL_PETALS);
    const targetIndex = all.findIndex((p) => p.id === id);
    let target = targetIndex !== -1 ? all[targetIndex] : null;
    if (target && target.authorId !== user.id) {
      throw new Error('Unauthorized: You can only update your own petal notes.');
    }
    if (target?.isShared) {
      assertKeepsakeEditable({
        id,
        createdAt: target.createdAt,
        isShared: true,
        label: 'petal note',
      });
    }

    const newShared = target ? !target.isShared : true;
    if (target && !target.isShared && newShared) {
      recordSharedTransition(id);
    }

    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase
          .from('petal_notes')
          .update({ is_shared: newShared })
          .eq('id', id);
      } catch (err) {
        console.warn('Supabase toggle petal privacy error:', err);
      }
    }

    if (target) {
      target = { ...target, isShared: newShared };
      all[targetIndex] = target;
      saveLocal(STORAGE_KEYS.PETALS, all);

      // Send real-time notification to partner when note is made public/shared
      if (newShared) {
        notificationService.sendNotification({
          type: 'petal',
          title: 'Shared a Petal Note',
          message: `${(target.body || '').slice(0, 65)}${(target.body || '').length > 65 ? '...' : ''}`,
          targetTab: 'petals',
          senderId: user.id,
          senderName: user.displayName,
          recipientId: partner.id,
          isPrivate: false,
          entityId: target.id,
        });
      }

      return target;
    }

    const entry: PetalNoteEntry = {
      id,
      authorId: user.id,
      authorName: user.displayName,
      recipientId: partner.id,
      body: '',
      color: '#f472b6',
      emoji: '🌸',
      isShared: newShared,
      createdAt: new Date().toISOString(),
    };
    all.unshift(entry);
    saveLocal(STORAGE_KEYS.PETALS, all);
    return entry;
  },
};

// ==============================================================================
// Feature F: Our Time (Hangout & Activity Planning)
// ==============================================================================
export const hangoutService = {
  getCachedHangouts(): HangoutEntry[] {
    return loadLocal<HangoutEntry[]>(STORAGE_KEYS.HANGOUTS, DEFAULT_INITIAL_HANGOUTS).filter(
      (h) => !String(h.id || '').startsWith('hang-verify-')
    );
  },

  async getHangouts(): Promise<HangoutEntry[]> {
    const local = loadLocal<HangoutEntry[]>(STORAGE_KEYS.HANGOUTS, DEFAULT_INITIAL_HANGOUTS).filter(
      (h) => !String(h.id || '').startsWith('hang-verify-')
    );
    if (isLiveSupabaseConfigured && supabase) {
      syncLocalDraftsToCloud().catch((err) => console.warn('Background sync error:', err));
      const { data, error } = await supabase
        .from('hangout_suggestions')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        const cloudEntries: HangoutEntry[] = data
          .filter((d: any) => !String(d.id || '').startsWith('hang-verify-'))
          .map((d: any) => ({
          id: d.id,
          suggestedBy: d.suggested_by,
          suggestedByName: d.suggested_by === DEFAULT_PROFILES.noella.id ? 'Noella' : 'Solomon',
          title: d.title,
          description: d.idea || d.description || '',
          proposedDate: d.date || d.proposed_date || '',
          location: d.location || '',
          reminderEnabled: true,
          status: d.status as HangoutStatus,
          createdAt: d.created_at,
        }));
        const cloudIds = new Set(cloudEntries.map((c) => c.id));
        const localOnly = local.filter((l) => !cloudIds.has(l.id) && !l.id.startsWith('seed-'));
        const combined = [...cloudEntries, ...localOnly];
        saveLocal(STORAGE_KEYS.HANGOUTS, combined);
        return combined;
      }
    }
    return local;
  },

  async addHangout(plan: {
    title: string;
    description?: string;
    proposedDate?: string;
    location?: string;
    reminderEnabled?: boolean;
    reminderTime?: string;
  }): Promise<HangoutEntry> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const entry: HangoutEntry = {
      id: `hang-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      suggestedBy: user.id,
      suggestedByName: user.displayName,
      title: plan.title.trim(),
      description: plan.description?.trim(),
      proposedDate: plan.proposedDate?.trim(),
      location: plan.location?.trim(),
      reminderEnabled: plan.reminderEnabled ?? true,
      reminderTime: plan.reminderTime,
      status: 'proposed',
      createdAt: new Date().toISOString(),
    };

    if (isLiveSupabaseConfigured && supabase) {
      const { error: insertErr } = await supabase.from('hangout_suggestions').insert({
        id: entry.id,
        suggested_by: user.id,
        title: entry.title,
        idea: entry.description || entry.title || 'Hangout plan',
        location: entry.location || null,
        date: entry.proposedDate || null,
        status: entry.status,
        is_shared: true,
      });
      if (insertErr) {
        console.error('Failed to save date suggestion to Supabase:', insertErr);
      }
    }

    const all = loadLocal<HangoutEntry[]>(STORAGE_KEYS.HANGOUTS, []);
    all.unshift(entry);
    saveLocal(STORAGE_KEYS.HANGOUTS, all);

    notificationService.sendNotification({
      type: 'date',
      title: 'Date Idea',
      message: `${entry.title}${entry.proposedDate ? ` · ${entry.proposedDate}` : ''}`,
      targetTab: 'time',
      senderId: user.id,
      senderName: user.displayName,
      recipientId: partner.id,
      isPrivate: false,
      entityId: entry.id,
    });

    return entry;
  },

  async updateHangoutStatus(id: string, status: HangoutStatus): Promise<void> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('hangout_suggestions').update({ status }).eq('id', id);
    }
    const all = loadLocal<HangoutEntry[]>(STORAGE_KEYS.HANGOUTS, []);
    const plan = all.find((h) => h.id === id);
    saveLocal(STORAGE_KEYS.HANGOUTS, all.map((h) => (h.id === id ? { ...h, status } : h)));

    if (plan && status === 'confirmed') {
      notificationService.sendNotification({
        type: 'date',
        title: 'Date Confirmed',
        message: `${plan.title}${plan.proposedDate ? ` · ${plan.proposedDate}` : ''}`,
        targetTab: 'time',
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: `confirmed-${plan.id}`,
      });
    }
  },

  async updateHangout(
    id: string,
    updates: { title: string; description?: string; proposedDate?: string; location?: string }
  ): Promise<HangoutEntry> {
    const user = authService.getCurrentUser();
    const all = loadLocal<HangoutEntry[]>(STORAGE_KEYS.HANGOUTS, []);
    const target = all.find((h) => h.id === id);

    await assertAuthorEditableRecord({
      id,
      table: 'hangout_suggestions',
      ownerField: 'suggested_by',
      localOwnerId: target?.suggestedBy,
      localCreatedAt: target?.createdAt,
      localIsShared: true,
      label: 'date plan',
    });

    const updatedEntry: HangoutEntry = {
      ...(target || {
        id,
        suggestedBy: user.id,
        suggestedByName: user.displayName,
        status: 'proposed',
        reminderEnabled: true,
        createdAt: new Date().toISOString(),
      }),
      title: updates.title.trim(),
      description: updates.description?.trim() || '',
      proposedDate: updates.proposedDate?.trim() || '',
      location: updates.location?.trim() || '',
    };

    if (isLiveSupabaseConfigured && supabase) {
      await supabase
        .from('hangout_suggestions')
        .update({
          title: updatedEntry.title,
          idea: updatedEntry.description || updatedEntry.title || 'Hangout plan',
          date: updatedEntry.proposedDate || null,
          location: updatedEntry.location || null,
        })
        .eq('id', id)
        .eq('suggested_by', user.id);
    }

    const next = all.some((h) => h.id === id)
      ? all.map((h) => (h.id === id ? updatedEntry : h))
      : [updatedEntry, ...all];
    saveLocal(STORAGE_KEYS.HANGOUTS, next);
    return updatedEntry;
  },

  async deleteHangout(id: string): Promise<void> {
    const user = authService.getCurrentUser();
    const all = loadLocal<HangoutEntry[]>(STORAGE_KEYS.HANGOUTS, []);
    const target = all.find((h) => h.id === id);
    if (target && target.suggestedBy !== user.id) {
      throw new Error('Unauthorized: You can only remove plans you suggested.');
    }

    let createdAt = target?.createdAt;
    if (isLiveSupabaseConfigured && supabase) {
      const { data: remoteRow } = await supabase
        .from('hangout_suggestions')
        .select('id, suggested_by, created_at')
        .eq('id', id)
        .maybeSingle();

      if (remoteRow && remoteRow.suggested_by !== user.id) {
        throw new Error('Unauthorized: You can only remove plans you suggested.');
      }
      if (remoteRow) createdAt = remoteRow.created_at;
    }

    assertKeepsakeEditable({ id, createdAt, isShared: true, label: 'date plan' });

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('hangout_suggestions').delete().eq('id', id).eq('suggested_by', user.id);
    }
    saveLocal(STORAGE_KEYS.HANGOUTS, all.filter((h) => h.id !== id));
    notificationService.removeNotificationsForEntity(id);
  },
};

// ==============================================================================
// Feature G: Little Questions (Conversation Prompts)
// ==============================================================================
export const CONVERSATION_PROMPTS: { id: string; question: string; category: string }[] = [
  { id: 'q-1', question: 'What is a song that instantly shifts your mood, no matter what?', category: 'Sound' },
  { id: 'q-2', question: 'What is your absolute favorite way to spend an unexpected free afternoon?', category: 'Vibe' },
  { id: 'q-3', question: 'If we took a spontaneous road trip right now, where is our first stop?', category: 'Adventure' },
  { id: 'q-4', question: 'What is a small, quiet moment recently that made you smile?', category: 'Reflection' },
  { id: 'q-5', question: 'What food craving are you never ready to turn down?', category: 'Treat' },
  { id: 'q-6', question: 'What is something you’re really looking forward to this season?', category: 'Looking Ahead' },
];

export const questionsService = {
  getCachedResponses(): QuestionResponseEntry[] {
    const user = authService.getCurrentUser();
    const isAuthed = authService.isAuthenticated();
    const all = loadLocal<QuestionResponseEntry[]>(STORAGE_KEYS.QUESTIONS, []);
    return all
      .filter((r) => !String(r.questionId || '').startsWith('__garden_'))
      .filter((r) => (isAuthed ? r.userId === user.id || r.isShared : r.isShared));
  },

  async getResponses(): Promise<QuestionResponseEntry[]> {
    const user = authService.getCurrentUser();
    const isAuthed = authService.isAuthenticated();

    if (isLiveSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('question_responses')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        const allMapped: QuestionResponseEntry[] = data
          .filter((d: any) => !String(d.question_id || '').startsWith('__garden_'))
          .map((d: any) => ({
            id: d.id,
            questionId: d.question_id,
            userId: d.user_id,
            userName: d.user_id === DEFAULT_PROFILES.noella.id ? 'Noella' : 'Solomon',
            answer: d.response || d.answer || '',
            isShared: d.is_shared,
            createdAt: d.created_at,
          }));
        saveLocal(STORAGE_KEYS.QUESTIONS, allMapped);
        return allMapped.filter((r) => (isAuthed ? r.userId === user.id || r.isShared : r.isShared));
      }
    }
    return this.getCachedResponses();
  },

  async saveResponse(questionId: string, answer: string, isShared: boolean): Promise<QuestionResponseEntry> {
    const user = authService.getCurrentUser();
    const entryId = `ans-${questionId}-${user.id}`;
    const all = loadLocal<QuestionResponseEntry[]>(STORAGE_KEYS.QUESTIONS, []);
    const existingLocal = all.find((r) => r.questionId === questionId && r.userId === user.id);

    let existingCreatedAt = existingLocal?.createdAt;
    let existingShared = existingLocal?.isShared ?? false;

    if (isLiveSupabaseConfigured && supabase) {
      const { data: remoteRow } = await supabase
        .from('question_responses')
        .select('id, user_id, is_shared, created_at')
        .eq('id', entryId)
        .maybeSingle();
      if (remoteRow) {
        if (remoteRow.user_id && remoteRow.user_id !== user.id) {
          throw new Error('Unauthorized: You can only edit your own answer.');
        }
        existingCreatedAt = remoteRow.created_at;
        existingShared = Boolean(remoteRow.is_shared);
      }
    }

    if (existingCreatedAt && existingShared) {
      assertKeepsakeEditable({
        id: entryId,
        createdAt: existingCreatedAt,
        isShared: true,
        label: 'answer',
      });
    } else if (existingCreatedAt && !existingShared && isShared) {
      recordSharedTransition(entryId);
    }

    const entry: QuestionResponseEntry = {
      id: entryId,
      questionId,
      userId: user.id,
      userName: user.displayName,
      answer: answer.trim(),
      isShared,
      createdAt: existingCreatedAt || new Date().toISOString(),
    };

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').upsert({
        id: entry.id,
        question_id: questionId,
        user_id: user.id,
        response: entry.answer,
        is_shared: entry.isShared,
      });
    }

    const filtered = all.filter((r) => !(r.questionId === questionId && r.userId === user.id));
    filtered.unshift(entry);
    saveLocal(STORAGE_KEYS.QUESTIONS, filtered);

    if (entry.isShared && !existingShared) {
      const partner = authService.getPartner();
      notificationService.sendNotification({
        type: 'letter',
        title: 'Answered a Question',
        message: `${entry.answer.slice(0, 60)}${entry.answer.length > 60 ? '...' : ''}`,
        targetTab: 'questions',
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: entry.id,
      });
    }
    return entry;
  },

  async deleteResponse(id: string): Promise<void> {
    const user = authService.getCurrentUser();
    const all = loadLocal<QuestionResponseEntry[]>(STORAGE_KEYS.QUESTIONS, []);
    const target = all.find((r) => r.id === id);

    await assertAuthorEditableRecord({
      id,
      table: 'question_responses',
      ownerField: 'user_id',
      localOwnerId: target?.userId,
      localCreatedAt: target?.createdAt,
      localIsShared: target?.isShared,
      label: 'answer',
    });

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').delete().eq('id', id).eq('user_id', user.id);
    }
    saveLocal(STORAGE_KEYS.QUESTIONS, all.filter((r) => r.id !== id));
    notificationService.removeNotificationsForEntity(id);
  },
};

// ==============================================================================
// Feature H: Time Capsule (Controlled Server Release Dates)
// ==============================================================================
export const timeCapsuleService = {
  getCachedCapsules(): TimeCapsuleEntry[] {
    const user = authService.getCurrentUser();
    const now = new Date();
    const isAuthed = authService.isAuthenticated();
    if (!isAuthed) return [];
    const all = loadLocal<TimeCapsuleEntry[]>(STORAGE_KEYS.CAPSULES, DEFAULT_INITIAL_CAPSULES);
    return all
      .filter((c) => {
        if (c.authorId === user.id) return true;
        if (c.isShared && (!c.recipientId || c.recipientId === user.id)) return true;
        return false;
      })
      .map((c) => {
        const isLocked = parseCapsuleReleaseDate(c.releaseAt) > now;
        if (c.authorId !== user.id && isLocked) {
          return {
            ...c,
            body: '[LOCKED UNTIL RELEASE DATE]',
          };
        }
        return c;
      });
  },

  async getCapsules(): Promise<TimeCapsuleEntry[]> {
    const user = authService.getCurrentUser();
    const now = new Date();
    const isAuthed = authService.isAuthenticated();

    if (isLiveSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('time_capsules')
        .select('*')
        .order('unlock_date', { ascending: true });

      if (!error && data) {
        if (!isAuthed) return [];
        const visible = data
          .map((d: any) => ({
            id: d.id,
            authorId: d.author_id,
            authorName: d.author_id === DEFAULT_PROFILES.noella.id ? 'Noella' : 'Solomon',
            recipientId: d.recipient_id,
            title: d.title,
            body: d.message || d.body || '',
            releaseAt: d.unlock_date || d.release_at || d.created_at,
            isShared: d.is_shared,
            createdAt: d.created_at,
          }))
          .filter((c: TimeCapsuleEntry) => {
            if (c.authorId === user.id) return true;
            if (c.isShared && (!c.recipientId || c.recipientId === user.id)) return true;
            return false;
          })
          .map((c: TimeCapsuleEntry) => {
            const isLocked = parseCapsuleReleaseDate(c.releaseAt) > now;
            if (c.authorId !== user.id && isLocked) {
              return {
                ...c,
                body: '[LOCKED UNTIL RELEASE DATE]',
              };
            }
            return c;
          });
        saveLocal(STORAGE_KEYS.CAPSULES, visible);
        return visible;
      }
    }

    // Local simulated RLS rule:
    // 1. Author sees all their capsules (including previewing the message).
    // 2. Intended recipient sees capsule ONLY IF isShared is true.
    // 3. If releaseAt > now and viewer is NOT the author, the body is completely locked/redacted!
    return this.getCachedCapsules();
  },

  async createCapsule(capsule: {
    title: string;
    body: string;
    releaseAt: string;
    isShared: boolean;
  }): Promise<TimeCapsuleEntry> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const entry: TimeCapsuleEntry = {
      id: `cap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorId: user.id,
      authorName: user.displayName,
      recipientId: partner.id,
      title: capsule.title.trim(),
      body: capsule.body.trim(),
      releaseAt: capsule.releaseAt,
      isShared: capsule.isShared,
      createdAt: new Date().toISOString(),
    };

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('time_capsules').insert({
        id: entry.id,
        author_id: user.id,
        recipient_id: partner.id,
        title: entry.title,
        message: entry.body,
        unlock_date: entry.releaseAt,
        is_shared: entry.isShared,
      });
    }

    const all = loadLocal<TimeCapsuleEntry[]>(STORAGE_KEYS.CAPSULES, []);
    all.unshift(entry);
    saveLocal(STORAGE_KEYS.CAPSULES, all);

    if (entry.isShared) {
      notificationService.sendNotification({
        type: 'letter',
        title: 'New Time Capsule',
        message: `Opens on ${new Date(entry.releaseAt).toLocaleDateString()}`,
        targetTab: 'capsule',
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: entry.id,
      });
    }

    return entry;
  },

  async updateCapsule(
    id: string,
    updates: { title: string; body: string; releaseAt: string; isShared: boolean }
  ): Promise<TimeCapsuleEntry> {
    const user = authService.getCurrentUser();
    const partner = authService.getPartner();
    const all = loadLocal<TimeCapsuleEntry[]>(STORAGE_KEYS.CAPSULES, []);
    const target = all.find((c) => c.id === id);

    const { isShared: existingShared } = await assertAuthorEditableRecord({
      id,
      table: 'time_capsules',
      ownerField: 'author_id',
      localOwnerId: target?.authorId,
      localCreatedAt: target?.createdAt,
      localIsShared: target?.isShared,
      label: 'time capsule',
    });

    if (!existingShared && updates.isShared) {
      recordSharedTransition(id);
    }

    const updatedEntry: TimeCapsuleEntry = {
      ...(target || {
        id,
        authorId: user.id,
        authorName: user.displayName,
        recipientId: partner.id,
        createdAt: new Date().toISOString(),
      }),
      title: updates.title.trim(),
      body: updates.body.trim(),
      releaseAt: updates.releaseAt,
      isShared: updates.isShared,
    };

    if (isLiveSupabaseConfigured && supabase) {
      await supabase
        .from('time_capsules')
        .update({
          title: updatedEntry.title,
          message: updatedEntry.body,
          unlock_date: updatedEntry.releaseAt,
          is_shared: updatedEntry.isShared,
        })
        .eq('id', id)
        .eq('author_id', user.id);
    }

    const next = all.some((c) => c.id === id)
      ? all.map((c) => (c.id === id ? updatedEntry : c))
      : [updatedEntry, ...all];
    saveLocal(STORAGE_KEYS.CAPSULES, next);

    if (!existingShared && updatedEntry.isShared) {
      notificationService.sendNotification({
        type: 'letter',
        title: 'New Time Capsule',
        message: `Opens on ${new Date(updatedEntry.releaseAt).toLocaleDateString()}`,
        targetTab: 'capsule',
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: updatedEntry.id,
      });
    }

    return updatedEntry;
  },

  async deleteCapsule(id: string): Promise<void> {
    const user = authService.getCurrentUser();
    const all = loadLocal<TimeCapsuleEntry[]>(STORAGE_KEYS.CAPSULES, []);
    const target = all.find((c) => c.id === id);
    if (target && target.authorId !== user.id) {
      throw new Error('Unauthorized: You can only delete capsules you authored.');
    }

    let lockTarget: { createdAt?: string; isShared?: boolean } | null = target
      ? { createdAt: target.createdAt, isShared: target.isShared }
      : null;

    if (isLiveSupabaseConfigured && supabase) {
      const { data: remoteRow } = await supabase
        .from('time_capsules')
        .select('id, author_id, is_shared, created_at')
        .eq('id', id)
        .maybeSingle();

      if (remoteRow && remoteRow.author_id !== user.id) {
        throw new Error('Unauthorized: You can only delete capsules you authored.');
      }
      if (remoteRow) {
        lockTarget = { createdAt: remoteRow.created_at, isShared: remoteRow.is_shared };
      }
    }

    if (lockTarget) {
      assertKeepsakeEditable({
        id,
        createdAt: lockTarget.createdAt,
        isShared: lockTarget.isShared,
        label: 'time capsule',
      });
    }

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('time_capsules').delete().eq('id', id).eq('author_id', user.id);
    }
    saveLocal(STORAGE_KEYS.CAPSULES, all.filter((c) => c.id !== id));
    notificationService.removeNotificationsForEntity(id);
  },
};

// ==============================================================================
// Feature I: Mood Garden (Optional Mood Check-ins)
// ==============================================================================
export const MOOD_OPTIONS = [
  { key: 'happy', label: 'Happy', emoji: '😊' },
  { key: 'in_love', label: 'In Love', emoji: '😍' },
  { key: 'calm', label: 'Calm', emoji: '😌' },
  { key: 'sad', label: 'Sad', emoji: '🥺' },
  { key: 'thoughtful', label: 'Thoughtful', emoji: '🤔' },
  { key: 'excited', label: 'Excited', emoji: '🤩' },
  { key: 'peaceful', label: 'Peaceful', emoji: '🌿' },
  { key: 'tired', label: 'Tired', emoji: '🌙' },
  { key: 'listening', label: 'Looking for Music', emoji: '🎧' },
];

export const moodGardenService = {
  getCachedMoods(): MoodEntry[] {
    const user = authService.getCurrentUser();
    const isAuthed = authService.isAuthenticated();
    const all = loadLocal<MoodEntry[]>(STORAGE_KEYS.MOODS, []);
    return all.filter((m) => (isAuthed ? m.userId === user.id || m.isShared : m.isShared));
  },

  async getMoods(): Promise<MoodEntry[]> {
    const user = authService.getCurrentUser();
    const isAuthed = authService.isAuthenticated();

    if (isLiveSupabaseConfigured && supabase) {
      syncLocalDraftsToCloud().catch((err) => console.warn('Background sync error:', err));
      const { data, error } = await supabase
        .from('mood_entries')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        const mapped: MoodEntry[] = data.map((d: any) => {
          const opt = MOOD_OPTIONS.find((m) => m.key === d.mood_key);
          return {
            id: d.id,
            userId: d.user_id,
            userName: d.user_id === DEFAULT_PROFILES.noella.id ? 'Noella' : 'Solomon',
            moodKey: d.mood_key,
            moodLabel: d.mood_label,
            emoji: opt ? opt.emoji : '✨',
            note: d.note,
            isShared: d.is_shared,
            createdAt: d.created_at,
          };
        });
        saveLocal(STORAGE_KEYS.MOODS, mapped);
        return mapped.filter((m) => (isAuthed ? m.userId === user.id || m.isShared : m.isShared));
      }
    }
    return this.getCachedMoods();
  },

  async setMood(moodKey: string, note?: string, isShared: boolean = false): Promise<MoodEntry> {
    const user = authService.getCurrentUser();
    const opt = MOOD_OPTIONS.find((m) => m.key === moodKey) || MOOD_OPTIONS[0];

    const entry: MoodEntry = {
      id: `mood-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: user.id,
      userName: user.displayName,
      moodKey,
      moodLabel: opt.label,
      emoji: opt.emoji,
      note: note?.trim(),
      isShared,
      createdAt: new Date().toISOString(),
    };

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('mood_entries').insert({
        id: entry.id,
        user_id: user.id,
        mood_key: entry.moodKey,
        mood_label: entry.moodLabel,
        note: entry.note,
        is_shared: entry.isShared,
      });
    }

    const all = loadLocal<MoodEntry[]>(STORAGE_KEYS.MOODS, []);
    all.unshift(entry);
    saveLocal(STORAGE_KEYS.MOODS, all);

    if (entry.isShared) {
      notificationService.sendNotification({
        type: 'mood',
        title: 'Mood Check-In',
        message: `Feeling ${entry.moodLabel}${entry.note ? ` · ${entry.note}` : ''}`,
        targetTab: 'moods',
        senderId: user.id,
        senderName: user.displayName,
        recipientId: authService.getPartner().id,
        isPrivate: false,
        entityId: entry.id,
      });
    }

    return entry;
  },

  async updateMood(
    id: string,
    updates: { moodKey: string; note?: string; isShared: boolean }
  ): Promise<MoodEntry> {
    const user = authService.getCurrentUser();
    const all = loadLocal<MoodEntry[]>(STORAGE_KEYS.MOODS, []);
    const target = all.find((m) => m.id === id);

    const { isShared: existingShared } = await assertAuthorEditableRecord({
      id,
      table: 'mood_entries',
      ownerField: 'user_id',
      localOwnerId: target?.userId,
      localCreatedAt: target?.createdAt,
      localIsShared: target?.isShared,
      label: 'mood check-in',
    });

    if (!existingShared && updates.isShared) {
      recordSharedTransition(id);
    }

    const opt = MOOD_OPTIONS.find((m) => m.key === updates.moodKey) || MOOD_OPTIONS[0];
    const updatedEntry: MoodEntry = {
      ...(target || {
        id,
        userId: user.id,
        userName: user.displayName,
        createdAt: new Date().toISOString(),
      }),
      moodKey: opt.key,
      moodLabel: opt.label,
      emoji: opt.emoji,
      note: updates.note?.trim() || '',
      isShared: updates.isShared,
    };

    if (isLiveSupabaseConfigured && supabase) {
      await supabase
        .from('mood_entries')
        .update({
          mood_key: updatedEntry.moodKey,
          mood_label: updatedEntry.moodLabel,
          note: updatedEntry.note,
          is_shared: updatedEntry.isShared,
        })
        .eq('id', id)
        .eq('user_id', user.id);
    }

    const next = all.some((m) => m.id === id)
      ? all.map((m) => (m.id === id ? updatedEntry : m))
      : [updatedEntry, ...all];
    saveLocal(STORAGE_KEYS.MOODS, next);
    return updatedEntry;
  },

  async deleteMood(id: string): Promise<void> {
    const user = authService.getCurrentUser();
    const all = loadLocal<MoodEntry[]>(STORAGE_KEYS.MOODS, []);
    const target = all.find((m) => m.id === id);

    await assertAuthorEditableRecord({
      id,
      table: 'mood_entries',
      ownerField: 'user_id',
      localOwnerId: target?.userId,
      localCreatedAt: target?.createdAt,
      localIsShared: target?.isShared,
      label: 'mood check-in',
    });

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('mood_entries').delete().eq('id', id).eq('user_id', user.id);
    }
    saveLocal(STORAGE_KEYS.MOODS, all.filter((m) => m.id !== id));
    notificationService.removeNotificationsForEntity(id);
  },
};

// The World Around Us service
type WorldListener = () => void;
const worldListeners = new Set<WorldListener>();
const notifyWorldSubscribers = () => {
  worldListeners.forEach((l) => {
    try {
      l();
    } catch (e) {
      console.error(e);
    }
  });
};

export const worldAroundUsService = {
  subscribe(listener: WorldListener): () => void {
    worldListeners.add(listener);
    return () => worldListeners.delete(listener);
  },

  async getCauses(): Promise<WorldCause[]> {
    return loadLocal<WorldCause[]>(STORAGE_KEYS.WORLD_CAUSES, DEFAULT_INITIAL_WORLD_CAUSES);
  },

  async addCause(data: {
    title: string;
    category: string;
    description: string;
    whyItMatters: string;
    resourceLink?: string;
    resourceName?: string;
  }): Promise<WorldCause> {
    const user = authService.getCurrentUser();
    const entry: WorldCause = {
      id: `cause-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: data.title.trim(),
      category: data.category.trim() || 'General Awareness',
      description: data.description.trim(),
      whyItMatters: data.whyItMatters.trim(),
      resourceLink: data.resourceLink?.trim() || undefined,
      resourceName: data.resourceName?.trim() || undefined,
      addedBy: user.id,
      addedByName: user.displayName,
      createdAt: new Date().toISOString(),
    };

    const all = loadLocal<WorldCause[]>(STORAGE_KEYS.WORLD_CAUSES, DEFAULT_INITIAL_WORLD_CAUSES);
    all.unshift(entry);
    saveLocal(STORAGE_KEYS.WORLD_CAUSES, all);
    notifyWorldSubscribers();
    return entry;
  },

  async deleteCause(id: string): Promise<boolean> {
    const all = loadLocal<WorldCause[]>(STORAGE_KEYS.WORLD_CAUSES, DEFAULT_INITIAL_WORLD_CAUSES);
    const filtered = all.filter((c) => c.id !== id);
    saveLocal(STORAGE_KEYS.WORLD_CAUSES, filtered);
    notifyWorldSubscribers();
    return true;
  },

  async getArticles(): Promise<WorldArticle[]> {
    return loadLocal<WorldArticle[]>(STORAGE_KEYS.WORLD_ARTICLES, DEFAULT_INITIAL_WORLD_ARTICLES);
  },

  async addArticle(data: {
    title: string;
    source: string;
    link: string;
    type: 'article' | 'video' | 'post' | 'book';
    whyItMatters: string;
    isShared?: boolean;
  }): Promise<WorldArticle> {
    const user = authService.getCurrentUser();
    const entry: WorldArticle = {
      id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: data.title.trim(),
      source: data.source.trim() || 'Curated Resource',
      link: data.link.trim(),
      type: data.type,
      whyItMatters: data.whyItMatters.trim(),
      addedBy: user.id,
      addedByName: user.displayName,
      createdAt: new Date().toISOString(),
      isShared: data.isShared !== undefined ? data.isShared : true,
    };

    const all = loadLocal<WorldArticle[]>(STORAGE_KEYS.WORLD_ARTICLES, DEFAULT_INITIAL_WORLD_ARTICLES);
    all.unshift(entry);
    saveLocal(STORAGE_KEYS.WORLD_ARTICLES, all);
    notifyWorldSubscribers();
    return entry;
  },

  async deleteArticle(id: string): Promise<boolean> {
    const all = loadLocal<WorldArticle[]>(STORAGE_KEYS.WORLD_ARTICLES, DEFAULT_INITIAL_WORLD_ARTICLES);
    const filtered = all.filter((a) => a.id !== id);
    saveLocal(STORAGE_KEYS.WORLD_ARTICLES, filtered);
    notifyWorldSubscribers();
    return true;
  },

  async getPrompts(): Promise<WorldPrompt[]> {
    return loadLocal<WorldPrompt[]>(STORAGE_KEYS.WORLD_PROMPTS, DEFAULT_INITIAL_WORLD_PROMPTS);
  },

  async addPromptReflection(promptId: string, reflection: string): Promise<WorldPromptResponse> {
    const user = authService.getCurrentUser();
    const response: WorldPromptResponse = {
      id: `resp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorId: user.id,
      authorName: user.displayName,
      reflection: reflection.trim(),
      createdAt: new Date().toISOString(),
    };

    const all = loadLocal<WorldPrompt[]>(STORAGE_KEYS.WORLD_PROMPTS, DEFAULT_INITIAL_WORLD_PROMPTS);
    const prompt = all.find((p) => p.id === promptId);
    if (prompt) {
      if (!prompt.responses) prompt.responses = [];
      prompt.responses.push(response);
      saveLocal(STORAGE_KEYS.WORLD_PROMPTS, all);
      notifyWorldSubscribers();
    }
    return response;
  },

  async addCustomPrompt(promptText: string, category: string, contextNote?: string): Promise<WorldPrompt> {
    const entry: WorldPrompt = {
      id: `prompt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      promptText: promptText.trim(),
      category: category.trim() || 'Reflection',
      contextNote: contextNote?.trim() || undefined,
      responses: [],
    };

    const all = loadLocal<WorldPrompt[]>(STORAGE_KEYS.WORLD_PROMPTS, DEFAULT_INITIAL_WORLD_PROMPTS);
    all.push(entry);
    saveLocal(STORAGE_KEYS.WORLD_PROMPTS, all);
    notifyWorldSubscribers();
    return entry;
  },

  async getSmallActions(): Promise<WorldSmallAction[]> {
    return loadLocal<WorldSmallAction[]>(STORAGE_KEYS.WORLD_ACTIONS, DEFAULT_INITIAL_WORLD_ACTIONS);
  },

  async toggleHeartAction(actionId: string): Promise<number> {
    const all = loadLocal<WorldSmallAction[]>(STORAGE_KEYS.WORLD_ACTIONS, DEFAULT_INITIAL_WORLD_ACTIONS);
    const item = all.find((a) => a.id === actionId);
    if (item) {
      if (item.hasHeartedByMe) {
        item.hasHeartedByMe = false;
        item.heartsCount = Math.max(0, item.heartsCount - 1);
      } else {
        item.hasHeartedByMe = true;
        item.heartsCount = (item.heartsCount || 0) + 1;
      }
      saveLocal(STORAGE_KEYS.WORLD_ACTIONS, all);
      notifyWorldSubscribers();
      return item.heartsCount;
    }
    return 0;
  },

  async addSmallAction(
    title: string,
    description: string,
    category: WorldSmallAction['category']
  ): Promise<WorldSmallAction> {
    const user = authService.getCurrentUser();
    const entry: WorldSmallAction = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      description: description.trim(),
      category,
      suggestedBy: user.id,
      suggestedByName: user.displayName,
      heartsCount: 1,
      hasHeartedByMe: true,
      createdAt: new Date().toISOString(),
    };

    const all = loadLocal<WorldSmallAction[]>(STORAGE_KEYS.WORLD_ACTIONS, DEFAULT_INITIAL_WORLD_ACTIONS);
    all.unshift(entry);
    saveLocal(STORAGE_KEYS.WORLD_ACTIONS, all);
    notifyWorldSubscribers();
    return entry;
  },
};
