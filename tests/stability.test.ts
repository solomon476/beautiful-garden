import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseHangoutDate,
  getHangoutTimingState,
  formatGoogleCalendarDateRange,
  parseCapsuleReleaseDate,
} from '../src/utils/dateParser.ts';
import {
  formatMemoryDisplayTitle,
  isVideoMoment,
  formatMemoryDisplayCaption,
} from '../src/utils/memoryFormat.ts';
import { getUpcomingCelebrations } from '../src/services/celebrationService.ts';
import {
  hasRecentAutoSync,
  markAutoSyncedVersion,
  AUTO_SYNC_COOLDOWN_MS,
  AUTH_SESSION_STORAGE_KEY,
  clearSessionStoragePreservingAuth,
  isStoredSessionRecordValid,
} from '../src/utils/appSync.ts';
import {
  isChunkLoadError,
  triggerSafeChunkRecovery,
  CHUNK_RECOVERY_COOLDOWN_MS,
} from '../src/utils/lazyRecovery.ts';
import {
  cleanDisplayName,
  formatSenderLabel,
  formatRelativeTime,
  isRelevantNotification,
  curateNotifications,
  CURATED_NOTIF_WINDOW_MS,
  TESTING_NOTIF_CUTOFF_MS,
} from '../src/utils/notificationHelpers.ts';
import {
  getCaptionDictionaryStats,
  generateRomanticMetadata,
  isRawMachineName,
} from '../src/services/aiCaptionService.ts';
import {
  KEEPSAKE_EDIT_WINDOW_MS,
  getKeepsakeLockStatus,
  assertKeepsakeEditable,
  recordSharedTransition,
  clearSharedTransitionForTest,
} from '../src/utils/keepsakeLock.ts';
import {
  AmbientSoundEngine,
  AMBIENT_TRACKS,
} from '../src/utils/audio.ts';
import {
  urlBase64ToUint8Array,
  uint8ArrayToUrlBase64,
  hashEndpoint,
} from '../src/utils/pushHelpers.ts';
import { handlePushRequest } from '../api/push.ts';
import {
  prioritizeChapterMemories,
  resolveChapterGalleryView,
  resolveMemoryDate,
  CHAPTER_2_AUTO_UNLOCK_ISO,
  canUserControlChapterUnlock,
  isChapterActivated,
  isDecember12Date,
  isStalePreResetUnlock,
  mergeChapterUnlockRecords,
  filterUnlockedChapters,
  mergeChapterHeroRecords,
  resolveChapterHeroBackdrop,
} from '../src/utils/chapterHelpers.ts';
import {
  CHAPTER_2_RECAP_PROMPTS,
  mergeChapter2RecapEntries,
  mergeChapter2BottleNotes,
  mergeChapter2PassClaims,
} from '../src/utils/chapter2Helpers.ts';
import {
  normalizeGardenUsername,
  mergeProfileAvatarRecords,
  resolvePendingLocalAvatarToPush,
} from '../src/utils/profileAvatarHelpers.ts';
import {
  SECRET_SANTA_CATEGORIES,
  SECRET_SANTA_GIFT_STARTERS,
  getSecretSantaCountdown,
  getSecretSantaSummaryStats,
  mergeSecretSantaGifts,
  mergeSecretSantaWishlists,
  reconcileSecretSantaGiftsWithCloud,
  isSecretSantaGiftOpenable,
} from '../src/utils/secretSantaHelpers.ts';
import {
  chapter2Audio,
  CHAPTER_2_DEDICATION_SONGS,
  getDedicationEmbedUrl,
  getDedicationExternalUrl,
} from '../src/utils/chapter2Dedications.ts';
import {
  CHAPTER_3_ACTIVATE_ISO,
  CHAPTER_3_CONSTELLATION_STARS,
  CHAPTER_3_ID,
  getChapter3Progress,
  getDaysSinceMilestone,
  getMidnightCountdown2027,
  getThisOrThatPairStatus,
  mergeChapter3Answers,
  mergeChapter3Plans,
  mergeChapter3Voices,
  mergeThisOrThatVotes,
  pickRandomMemoryItem,
  pickRandomQuestion,
  reconcileChapter3PlansWithCloud,
  reconcileChapter3VoicesWithCloud,
} from '../src/utils/chapter3Helpers.ts';

test('dateParser parses flexible hangout date strings and arrival phases', () => {
  const ref = new Date(2026, 10, 27, 15, 0, 0); // Nov 27 2026 15:00

  const ymd = parseHangoutDate('2026-11-29 19:30', ref);
  if (!ymd) assert.fail('Expected ymd to parse');
  assert.equal(ymd.getFullYear(), 2026);
  assert.equal(ymd.getMonth(), 10);
  assert.equal(ymd.getDate(), 29);
  assert.equal(ymd.getHours(), 19);
  assert.equal(ymd.getMinutes(), 30);

  const tonight = parseHangoutDate('Tonight 8:15pm', ref);
  if (!tonight) assert.fail('Expected tonight to parse');
  assert.equal(tonight.getDate(), 27);
  assert.equal(tonight.getHours(), 20);
  assert.equal(tonight.getMinutes(), 15);

  const dayMonth = parseHangoutDate('6th nov 2pm', ref);
  if (!dayMonth) assert.fail('Expected dayMonth to parse');
  assert.equal(dayMonth.getMonth(), 10);
  assert.equal(dayMonth.getDate(), 6);
  assert.equal(dayMonth.getHours(), 14);

  const twelfthOfDec = parseHangoutDate('12th of december', ref);
  if (!twelfthOfDec) assert.fail('Expected 12th of december to parse');
  assert.equal(twelfthOfDec.getMonth(), 11);
  assert.equal(twelfthOfDec.getDate(), 12);
  assert.equal(getHangoutTimingState('12th of december', ref).phase, 'upcoming');

  assert.equal(getHangoutTimingState('2026-11-29 18:00', ref).phase, 'upcoming');
  assert.equal(getHangoutTimingState('2026-11-27 14:45', ref).phase, 'happening_now');
  assert.equal(getHangoutTimingState('2026-11-08 17:30', ref).phase, 'past');
  assert.equal(getHangoutTimingState('Someday soon', ref).phase, 'unscheduled');

  // Standalone time like "2pm" should inherit its title date ("6th nov") or createdAt instead of repeating daily
  assert.equal(
    getHangoutTimingState('2pm', ref, { title: '6th nov', createdAt: '2026-11-06T09:00:00Z' }).phase,
    'past'
  );
  assert.equal(
    getHangoutTimingState('2pm', ref, { title: 'Coffee meetup', createdAt: '2026-11-12T09:00:00Z' }).phase,
    'past'
  );

  const gcal = formatGoogleCalendarDateRange(new Date('2026-11-28T15:00:00.000Z'));
  assert.equal(gcal, '20261128T150000Z/20261128T160000Z');

  const cap = parseCapsuleReleaseDate('2026-12-25');
  assert.equal(cap.getFullYear(), 2026);
  assert.equal(cap.getMonth(), 11);
  assert.equal(cap.getDate(), 25);
  assert.equal(cap.getHours(), 0);
});

test('memoryFormat cleans machine names and detects video moments', () => {
  assert.equal(formatMemoryDisplayTitle('WhatsApp Image 2026-10-01 at 14.51.24(1)'), 'Special Day • 2026-10-01');
  assert.equal(formatMemoryDisplayTitle('65645', 'Balcony Sunset'), 'Balcony Sunset');
  assert.equal(formatMemoryDisplayTitle('IMG_20261001.jpg'), 'IMG 20261001');
  assert.equal(isVideoMoment({ mediaType: 'video' }), true);
  assert.equal(isVideoMoment({ mediaType: 'photo' }), false);
  assert.equal(formatMemoryDisplayCaption('{"mediaType":"video","note":"Walk together"}'), 'Walk together');
  assert.equal(formatMemoryDisplayCaption('{"mediaType":"video"}'), 'A timeless moment in our story.');
});

test('celebrationService detects today celebrations and chronological ordering', () => {
  const bdayRef = new Date(2026, 8, 11, 10, 0, 0); // Sep 11 (Noella Birthday)
  const list = getUpcomingCelebrations(bdayRef);
  assert.ok(list.length >= 5);
  assert.equal(list[0].id, 'noella-bday');
  assert.equal(list[0].isToday, true);
  assert.equal(list[0].daysUntil, 0);
});

test('appSync auto-sync cooldown guard prevents infinite reload loops', () => {
  const store = new Map<string, string>();
  const now = 1_700_000_000_000;

  assert.equal(hasRecentAutoSync('5.37.0', now, AUTO_SYNC_COOLDOWN_MS, (k) => store.get(k) ?? null), false);

  markAutoSyncedVersion('5.37.0', now, (k, v) => store.set(k, v));
  assert.equal(hasRecentAutoSync('5.37.0', now + 10_000, AUTO_SYNC_COOLDOWN_MS, (k) => store.get(k) ?? null), true);
  assert.equal(
    hasRecentAutoSync('5.37.0', now + AUTO_SYNC_COOLDOWN_MS + 1, AUTO_SYNC_COOLDOWN_MS, (k) => store.get(k) ?? null),
    false
  );

  // forceAppSync session cleanup preserves active sign-in session across updates
  const sessionMap = new Map<string, string>([
    [AUTH_SESSION_STORAGE_KEY, JSON.stringify({ user: { username: 'noella' }, expiresAt: now + 60_000 })],
    ['transient_flag', '1'],
  ]);
  const fakeSessionStorage = {
    getItem: (k: string) => sessionMap.get(k) ?? null,
    setItem: (k: string, v: string) => {
      sessionMap.set(k, v);
    },
    clear: () => {
      sessionMap.clear();
    },
  };
  clearSessionStoragePreservingAuth(fakeSessionStorage);
  assert.equal(sessionMap.get('transient_flag'), undefined);
  assert.equal(isStoredSessionRecordValid(sessionMap.get(AUTH_SESSION_STORAGE_KEY) ?? null, now), true);
  assert.equal(isStoredSessionRecordValid(sessionMap.get(AUTH_SESSION_STORAGE_KEY) ?? null, now + 120_000), false);
  assert.equal(isStoredSessionRecordValid('not-json', now), false);
});

test('lazyRecovery identifies chunk errors and enforces recovery cooldown', () => {
  assert.equal(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /assets/Foo.js')), true);
  assert.equal(isChunkLoadError(new Error('ChunkLoadError: Loading chunk 12 failed.')), true);
  assert.equal(isChunkLoadError(new Error('Validation error')), false);

  const mem = new Map<string, string>();
  const fakeStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  let calls = 0;
  const now = 1_700_000_000_000;

  assert.equal(triggerSafeChunkRecovery(now, CHUNK_RECOVERY_COOLDOWN_MS, fakeStorage, () => { calls++; }), true);
  assert.equal(calls, 1);

  assert.equal(triggerSafeChunkRecovery(now + 5_000, CHUNK_RECOVERY_COOLDOWN_MS, fakeStorage, () => { calls++; }), false);
  assert.equal(calls, 1);

  assert.equal(
    triggerSafeChunkRecovery(now + CHUNK_RECOVERY_COOLDOWN_MS + 1, CHUNK_RECOVERY_COOLDOWN_MS, fakeStorage, () => { calls++; }),
    true
  );
  assert.equal(calls, 2);
});

test('notificationHelpers cleans names, formats sender labels, and relative timestamps', () => {
  assert.equal(cleanDisplayName('Noella ✨'), 'Noella');
  assert.equal(formatSenderLabel('Noella ✨', 'user-noella-uuid'), 'From Noella');
  assert.equal(formatSenderLabel('Our Time', 'garden'), 'Our Time');

  const nowIso = new Date().toISOString();
  const sixHoursAgoIso = new Date(Date.now() - 6 * 3600 * 1000).toISOString();
  assert.equal(formatRelativeTime(nowIso), 'Just now');
  assert.equal(formatRelativeTime(sixHoursAgoIso), '6h ago');
});

test('keepsakeLock enforces 30-minute window for shared entries and preserves private drafts', () => {
  clearSharedTransitionForTest();
  const baseNow = new Date('2026-11-29T12:00:00.000Z').getTime();

  // Within 30m of sharing
  const freshCreatedAt = new Date(baseNow - 20 * 60 * 1000).toISOString();
  const freshStatus = getKeepsakeLockStatus(
    { id: 'note-fresh-1', createdAt: freshCreatedAt, isShared: true },
    baseNow
  );
  assert.equal(freshStatus.isLocked, false);
  assert.equal(freshStatus.countdownLabel, '10m left');
  assert.doesNotThrow(() =>
    assertKeepsakeEditable({ id: 'note-fresh-1', createdAt: freshCreatedAt, isShared: true }, baseNow)
  );

  // At/after 30m -> permanently established
  const oldCreatedAt = new Date(baseNow - KEEPSAKE_EDIT_WINDOW_MS - 1000).toISOString();
  const lockedStatus = getKeepsakeLockStatus(
    { id: 'note-old-1', createdAt: oldCreatedAt, isShared: true },
    baseNow
  );
  assert.equal(lockedStatus.isLocked, true);
  assert.equal(lockedStatus.countdownLabel, 'Established');
  assert.throws(
    () =>
      assertKeepsakeEditable(
        { id: 'note-old-1', createdAt: oldCreatedAt, isShared: true, label: 'letter' },
        baseNow
      ),
    /over 30 minutes/
  );

  // Private draft created days ago stays editable until shared
  const oldPrivateCreatedAt = new Date(baseNow - 5 * 24 * 60 * 60 * 1000).toISOString();
  const privateStatus = getKeepsakeLockStatus(
    { id: 'note-priv-1', createdAt: oldPrivateCreatedAt, isShared: false },
    baseNow
  );
  assert.equal(privateStatus.isLocked, false);
  assert.equal(privateStatus.isPrivateDraft, true);

  // Sharing that older private draft starts a 30m grace window from shared transition time
  const sharedAt = new Date(baseNow - 5 * 60 * 1000).toISOString();
  recordSharedTransition('note-priv-1', sharedAt);
  const justSharedStatus = getKeepsakeLockStatus(
    { id: 'note-priv-1', createdAt: oldPrivateCreatedAt, isShared: true },
    baseNow
  );
  assert.equal(justSharedStatus.isLocked, false);
  assert.equal(justSharedStatus.countdownLabel, '25m left');

  clearSharedTransitionForTest();
});

test('notificationHelpers clears pre-cleanup testing likes while delivering new mutual likes and updates', () => {
  const now = TESTING_NOTIF_CUTOFF_MS + 60 * 60 * 1000;
  const sample = [
    { id: 'notif-like-memory-old', title: 'Loved Your Photo', createdAt: new Date(TESTING_NOTIF_CUTOFF_MS - 120_000).toISOString() },
    { id: 'notif-like-memory-live', title: 'Loved Your Photo', createdAt: new Date(now - 30_000).toISOString() },
    { id: 'notif-like-song-live', title: 'Loved Your Song', createdAt: new Date(now - 20_000).toISOString() },
    { id: 'notif-date-hang-verify-1793', title: 'Date Idea', entityId: 'hang-verify-1793', createdAt: new Date(now - 60_000).toISOString() },
    { id: 'notif-memory-old', title: 'New Garden Memory', createdAt: new Date(now - CURATED_NOTIF_WINDOW_MS - 3_600_000).toISOString() },
    { id: 'notif-memory-fresh', title: 'New Garden Memory', createdAt: new Date(now - 24 * 3_600_000).toISOString() },
    { id: 'notif-letter-fresh', title: 'New Love Letter', createdAt: new Date(now - 36 * 3_600_000).toISOString() },
    { id: 'rem-date-now-hang-1', title: "Today's Date", senderId: 'garden', createdAt: new Date(now - 10 * 24 * 3_600_000).toISOString() },
  ];

  assert.equal(isRelevantNotification(sample[0], now), false);
  assert.equal(isRelevantNotification(sample[1], now), true);
  assert.equal(isRelevantNotification(sample[2], now), true);
  assert.equal(isRelevantNotification(sample[3], now), false);
  assert.equal(isRelevantNotification(sample[4], now), false);
  assert.equal(isRelevantNotification(sample[5], now), true);

  const curated = curateNotifications(sample, now);
  assert.deepEqual(
    curated.map((n) => n.id),
    [
      'notif-like-memory-live',
      'notif-like-song-live',
      'notif-memory-fresh',
      'notif-letter-fresh',
      'rem-date-now-hang-1',
    ]
  );
});

test('aiCaptionService offers an expanded dictionary with varied non-repeating suggestions', async () => {
  const stats = getCaptionDictionaryStats();
  assert.ok(stats.titleCount >= 90, `Expected at least 90 titles, got ${stats.titleCount}`);
  assert.ok(stats.captionCount >= 90, `Expected at least 90 captions, got ${stats.captionCount}`);

  const results = await Promise.all([
    generateRomanticMetadata(undefined, 'IMG_1001'),
    generateRomanticMetadata(undefined, 'IMG_1002'),
    generateRomanticMetadata(undefined, 'IMG_1003'),
    generateRomanticMetadata(undefined, 'IMG_1004'),
  ]);
  const uniqueTitles = new Set(results.map((r) => r.title));
  const uniqueCaptions = new Set(results.map((r) => r.caption));
  assert.ok(uniqueTitles.size >= 3, 'Expected varied titles across consecutive calls');
  assert.ok(uniqueCaptions.size >= 3, 'Expected varied captions across consecutive calls');

  assert.equal(isRawMachineName('107752.jpg'), true);
  assert.equal(isRawMachineName('IMG_20261129.jpg'), true);
  assert.equal(isRawMachineName('Snapchat-123456.mp4'), true);
  assert.equal(isRawMachineName('Our Evening Stroll'), false);
});

test('AmbientSoundEngine cycles curated tracks and ref-counts foreground playback pauses', async () => {
  const engine = new AmbientSoundEngine();
  assert.equal(engine.getCurrentTrack(), 'piano');
  assert.equal(AMBIENT_TRACKS[engine.getCurrentTrack()].shortLabel, 'Piano');

  assert.equal(engine.cycleTrack(), 'vocal');
  assert.equal(engine.cycleTrack(), 'musicbox');
  assert.equal(engine.cycleTrack(), 'piano');

  await engine.start();
  assert.equal(engine.getIsPlaying(), true);

  engine.pauseForForeground('garden-audio-player');
  engine.pauseForForeground('archive-video');
  assert.equal(engine.getActiveForegroundCount(), 2);

  engine.resumeFromForeground('garden-audio-player');
  assert.equal(engine.getActiveForegroundCount(), 1);
  assert.equal(engine.getIsPlaying(), true);

  engine.resumeFromForeground('archive-video');
  assert.equal(engine.getActiveForegroundCount(), 0);
  assert.equal(engine.getIsPlaying(), true);

  engine.stop();
  assert.equal(engine.getIsPlaying(), false);
});

test('pushService base64url conversion and endpoint hashing are deterministic', () => {
  const sampleKey = 'BIIlHq2vd9gtTM3Bne9jB5GrH_vYjbzOkXo6ZyNDTLRs7-BpqF5GfieKX94G7hkN84e0S93gUR9tsmFcMMZnDsI';
  const bytes = urlBase64ToUint8Array(sampleKey);
  assert.equal(bytes.length, 65);
  assert.equal(uint8ArrayToUrlBase64(bytes), sampleKey);

  const ep1 = 'https://fcm.googleapis.com/fcm/send/abc123';
  const ep2 = 'https://web.push.apple.com/Q123456';
  assert.equal(hashEndpoint(ep1), hashEndpoint(ep1));
  assert.notEqual(hashEndpoint(ep1), hashEndpoint(ep2));
});

test('api/push GET returns publicKey only and POST sends & prunes expired subscriptions', async () => {
  const configOverride = {
    publicKey: 'PUB_KEY_123',
    privateKey: 'PRIV_KEY_SECRET',
    subject: 'mailto:test@example.com',
    supabaseUrl: 'https://example.supabase.co',
    supabaseKey: 'anon-key',
  };

  const makeMockRes = () => {
    const headers: Record<string, string> = {};
    let bodyText = '';
    const res = {
      statusCode: 200,
      setHeader(k: string, v: string) {
        headers[k.toLowerCase()] = v;
      },
      end(chunk?: string) {
        bodyText = chunk || '';
      },
    };
    return {
      res: res as any,
      json: () => JSON.parse(bodyText),
    };
  };

  // GET config should expose publicKey and never privateKey
  const getMock = makeMockRes();
  await handlePushRequest({ method: 'GET' } as any, getMock.res, { configOverride });
  const getJson = getMock.json();
  assert.equal(getJson.configured, true);
  assert.equal(getJson.publicKey, 'PUB_KEY_123');
  assert.equal(JSON.stringify(getJson).includes('PRIV_KEY_SECRET'), false);

  // POST should deliver to active subscription and prune 410 expired subscription
  const deletedIds: string[] = [];
  const deliveredEndpoints: string[] = [];
  const mockSupabase = {
    from() {
      return {
        select() {
          return this;
        },
        delete() {
          return this;
        },
        eq() {
          return this;
        },
        in(_col: string, ids: string[]) {
          deletedIds.push(...ids);
          return this;
        },
        then(resolve: (val: any) => void) {
          resolve({
            data: [
              {
                id: 'push-user-noella-uuid-live',
                response: JSON.stringify({
                  endpoint: 'https://push.example/live',
                  keys: { p256dh: 'p1', auth: 'a1' },
                }),
              },
              {
                id: 'push-user-noella-uuid-gone',
                response: JSON.stringify({
                  endpoint: 'https://push.example/gone',
                  keys: { p256dh: 'p2', auth: 'a2' },
                }),
              },
            ],
            error: null,
          });
        },
      };
    },
  };

  const postMock = makeMockRes();
  await handlePushRequest(
    {
      method: 'POST',
      body: {
        recipientId: 'user-noella-uuid',
        senderId: 'user-solomon-uuid',
        title: 'Solomon · New Love Letter',
        message: 'Success',
        targetTab: 'letters',
        tag: 'notif-letter-1',
      },
    } as any,
    postMock.res,
    {
      configOverride,
      supabaseClient: mockSupabase as any,
      setVapidDetails: () => {},
      sendNotification: async (sub) => {
        if (sub.endpoint.endsWith('/gone')) {
          const err = new Error('Gone') as Error & { statusCode: number };
          err.statusCode = 410;
          throw err;
        }
        deliveredEndpoints.push(sub.endpoint);
      },
    }
  );

  const postJson = postMock.json();
  assert.equal(postJson.ok, true);
  assert.equal(postJson.subscriptions, 2);
  assert.equal(postJson.sent, 1);
  assert.equal(postJson.pruned, 1);
  assert.deepEqual(deliveredEndpoints, ['https://push.example/live']);
  assert.deepEqual(deletedIds, ['push-user-noella-uuid-gone']);
});

test('chapterHelpers prioritizes event photos by date window, keyword, and pinned IDs while preserving all earlier memories', () => {
  const ref = new Date(2026, 11, 15, 12, 0, 0);
  const sample = [
    { id: 'old-1', title: 'October Coffee', dateTaken: '2026-10-14', createdAt: '2026-10-14T15:00:00Z' },
    { id: 'dec-1', title: 'Rooftop Dinner', dateTaken: '2026-12-12', createdAt: '2026-12-12T20:00:00Z' },
    { id: 'dec-2', title: 'City Lights', dateTaken: '12th of december', createdAt: '2026-12-13T09:00:00Z', caption: 'Best night' },
    { id: 'old-2', title: 'Birthday Cake', dateTaken: '2026-09-11', createdAt: '2026-09-11T19:00:00Z', tag: 'birthday' },
  ];

  const resolved = resolveMemoryDate(sample[2], ref);
  assert.ok(resolved);
  assert.equal(resolved.getMonth(), 11);
  assert.equal(resolved.getDate(), 12);

  // Without rules (Chapter 1 default), all items stay in original order with zero filtering side effects
  const plain = prioritizeChapterMemories(sample, {}, ref);
  assert.equal(plain.hasExplicitRules, false);
  assert.deepEqual(plain.featured.map((m) => m.id), ['old-1', 'dec-1', 'dec-2', 'old-2']);
  assert.deepEqual(plain.remaining, []);

  // With event date window + pinned priority + keyword
  const eventFocus = prioritizeChapterMemories(
    sample,
    {
      spotlightFromDate: '2026-12-12',
      prioritizeIds: ['old-2', 'dec-2'],
      featuredKeywords: ['rooftop'],
      strictSpotlight: true,
    },
    ref
  );
  assert.equal(eventFocus.hasSpotlightMatch, true);
  assert.deepEqual(eventFocus.featured.map((m) => m.id), ['old-2', 'dec-2', 'dec-1']);
  assert.deepEqual(eventFocus.remaining.map((m) => m.id), ['old-1']);
  assert.deepEqual(eventFocus.orderedAll.map((m) => m.id), ['old-2', 'dec-2', 'dec-1', 'old-1']);

  // Earlier archive items whose fallback date string contains "Keepsake Date" must NOT leak
  // into Chapter 2's strict Dec 12 pictorial spotlight
  const keepsakeSample = [
    ...sample,
    { id: 'old-keepsake-date', title: 'Early Smile', date: 'Keepsake Date', createdAt: '2026-11-05T12:00:00Z' },
  ];
  const dec12Spotlight = prioritizeChapterMemories(
    keepsakeSample,
    {
      spotlightFromDate: '2026-12-12',
      featuredKeywords: ['december 12', 'dec 12', 'link-up', 'linkup', 'chapter 2'],
      strictSpotlight: true,
    },
    ref
  );
  assert.equal(dec12Spotlight.hasSpotlightMatch, true);
  assert.deepEqual(dec12Spotlight.featured.map((m) => m.id), ['dec-1', 'dec-2']);
  assert.equal(dec12Spotlight.remaining.some((m) => m.id === 'old-keepsake-date'), true);

  // Fallback gracefully if no photo matches yet for an upcoming chapter
  const noMatchYet = prioritizeChapterMemories(
    sample,
    { spotlightFromDate: '2027-02-14', strictSpotlight: true },
    ref
  );
  assert.equal(noMatchYet.hasSpotlightMatch, false);
  assert.equal(noMatchYet.featured.length, 4);
  assert.equal(noMatchYet.remaining.length, 0);

  // Fresh-start chapter hides earlier memories on Home until user expands or adds new chapter photos
  const freshConfig = {
    spotlightFromDate: '2027-02-14',
    strictSpotlight: true,
    startFreshWhenEmpty: true,
  };
  const freshCollapsed = resolveChapterGalleryView(noMatchYet, freshConfig, 8, false);
  assert.equal(freshCollapsed.isFreshEmpty, true);
  assert.equal(freshCollapsed.visibleMemories.length, 0);
  assert.equal(freshCollapsed.hiddenCount, 4);

  const freshPeekEarlier = resolveChapterGalleryView(noMatchYet, freshConfig, 8, true);
  assert.equal(freshPeekEarlier.isFreshEmpty, true);
  assert.equal(freshPeekEarlier.visibleMemories.length, 4);
  assert.equal(freshPeekEarlier.hiddenCount, 0);

  const populatedFresh = resolveChapterGalleryView(
    dec12Spotlight,
    {
      spotlightFromDate: '2026-12-12',
      featuredKeywords: ['link-up', 'december'],
      strictSpotlight: true,
      startFreshWhenEmpty: true,
    },
    8,
    false
  );
  assert.equal(populatedFresh.isFreshEmpty, false);
  assert.equal(populatedFresh.isEventSpotlightActive, true);
  assert.deepEqual(
    populatedFresh.visibleMemories.map((m) => m.id),
    ['dec-1', 'dec-2']
  );
});

test('isChapterActivated gates scheduled chapters and AmbientSoundEngine supports per-chapter custom music', () => {
  assert.equal(isChapterActivated(undefined, new Date(2026, 11, 2, 10, 0)), true);
  assert.equal(isChapterActivated('2026-12-12', new Date(2026, 11, 11, 23, 59)), false);
  assert.equal(isChapterActivated('2026-12-12', new Date(2026, 11, 12, 0, 1)), true);
  assert.equal(isChapterActivated('2026-12-12T07:00:00Z', new Date('2026-12-12T06:59:59Z')), false);
  assert.equal(isChapterActivated('2026-12-12T07:00:00Z', new Date('2026-12-12T07:00:00Z')), true);

  const engine = new AmbientSoundEngine();
  engine.setChapterMusic({
    audioUrl: '/assets/chapter-2-song.mp3',
    label: 'Chapter Two Track',
    shortLabel: 'Chapter 2',
    artist: 'Featured Artist',
  });
  assert.equal(engine.getCurrentTrack(), 'chapter');
  assert.equal(engine.getCurrentTrackMeta().label, 'Chapter Two Track');
  assert.equal(engine.cycleTrack(), 'piano');
  engine.setChapterMusic(null, 'piano');
  assert.equal(engine.getCurrentTrack(), 'piano');
  engine.setChapterMusic(null, 'vocal', true);
  assert.equal(engine.getCurrentTrack(), 'vocal');

  // Dec 12 tentative note aligns whole-day count (04d left on Dec 7 07:04 -> Dec 12) and stays flagged tentative
  const dec7Morning = getUpcomingCelebrations(new Date(2026, 11, 7, 7, 4, 0));
  const dec12OnDec7 = dec7Morning.find((c) => c.id === 'december-12');
  assert.ok(dec12OnDec7);
  assert.equal(dec12OnDec7.daysUntil, 4);
  assert.equal(dec12OnDec7.isTentative, true);

  // Dec 12 celebration note activates only cleanly on Dec 12 with non-presumptive copy
  const dec12List = getUpcomingCelebrations(new Date(2026, 11, 12, 10, 0, 0));
  assert.equal(dec12List[0].id, 'december-12');
  assert.equal(dec12List[0].title, 'Dec 12 · Tentative Lunch Note');
  assert.equal(dec12List[0].isToday, true);
  assert.equal(isDecember12Date(new Date(2026, 11, 11, 23, 59)), false);
  assert.equal(isDecember12Date(new Date(2026, 11, 12, 8, 0, 0)), true);

  // Manual Chapter 2 stays inactive until explicitly unlocked after a shared moment has occurred
  const testChapters = [
    { id: 'birthday-2026' },
    { id: 'december-linkup-2026', requiresManualUnlock: true },
  ];
  assert.deepEqual(
    filterUnlockedChapters(testChapters, new Date(2026, 11, 12, 10, 0, 0), []).map((c) => c.id),
    ['birthday-2026']
  );

  // Stale pre-release/preview test unlock rows must be filtered out while fresh unlocks apply
  assert.equal(
    isStalePreResetUnlock({
      chapterId: 'december-linkup-2026',
      unlocked: true,
      updatedAt: '2026-12-02T11:33:08.623Z',
    }),
    true
  );
  assert.equal(
    isStalePreResetUnlock({
      chapterId: 'december-linkup-2026',
      unlocked: true,
      updatedAt: '2026-12-07T02:48:51.915Z',
    }),
    true
  );
  assert.equal(
    isStalePreResetUnlock({
      chapterId: 'december-linkup-2026',
      unlocked: true,
      updatedAt: '2026-12-12T18:00:00.000Z',
    }),
    false
  );
  assert.equal(
    isStalePreResetUnlock({
      chapterId: 'birthday-2026',
      unlocked: true,
      updatedAt: '2026-12-02T11:33:08.623Z',
    }),
    false
  );

  const merged = mergeChapterUnlockRecords([
    {
      chapterId: 'december-linkup-2026',
      unlocked: true,
      updatedAt: '2026-12-12T18:00:00.000Z',
      updatedBy: 'user-solomon-uuid',
      updatedByName: 'Solomon',
    },
    {
      chapterId: 'december-linkup-2026',
      unlocked: false,
      updatedAt: '2026-12-12T18:05:00.000Z',
      updatedBy: 'user-noella-uuid',
      updatedByName: 'Noella',
    },
  ]);
  assert.equal(merged['december-linkup-2026'].unlocked, false);

  const mergedUnlocked = mergeChapterUnlockRecords([
    merged['december-linkup-2026'],
    {
      chapterId: 'december-linkup-2026',
      unlocked: true,
      updatedAt: '2026-12-12T19:00:00.000Z',
      updatedBy: 'user-solomon-uuid',
      updatedByName: 'Solomon',
    },
  ]);
  const unlockedIds = Object.values(mergedUnlocked)
    .filter((r) => r.unlocked)
    .map((r) => r.chapterId);
  assert.deepEqual(
    filterUnlockedChapters(testChapters, new Date(2026, 11, 12, 19, 0, 0), unlockedIds).map(
      (c) => c.id
    ),
    ['birthday-2026', 'december-linkup-2026']
  );

  // Hybrid Chapter 2 schedule: locked before Dec 12 6:00 PM EAT, auto-opens at 6:00 PM EAT
  // if untouched, and stays hidden even after 6:00 PM if explicitly suppressed (lockedIds).
  const autoChapters = [
    { id: 'birthday-2026' },
    {
      id: 'december-linkup-2026',
      requiresManualUnlock: true,
      autoUnlockAt: CHAPTER_2_AUTO_UNLOCK_ISO,
    },
  ];
  assert.deepEqual(
    filterUnlockedChapters(autoChapters, new Date('2026-12-12T17:59:59+03:00'), [], []).map(
      (c) => c.id
    ),
    ['birthday-2026']
  );
  assert.deepEqual(
    filterUnlockedChapters(autoChapters, new Date('2026-12-12T18:00:00+03:00'), [], []).map(
      (c) => c.id
    ),
    ['birthday-2026', 'december-linkup-2026']
  );
  assert.deepEqual(
    filterUnlockedChapters(
      autoChapters,
      new Date('2026-12-12T19:00:00+03:00'),
      [],
      ['december-linkup-2026']
    ).map((c) => c.id),
    ['birthday-2026']
  );

  // Control visibility: Solomon always has control; Noella unlocks partner toggle on Dec 12+
  assert.equal(canUserControlChapterUnlock('solomon', new Date('2026-12-09T09:00:00+03:00')), true);
  assert.equal(canUserControlChapterUnlock('noella', new Date('2026-12-11T23:59:59+03:00')), false);
  assert.equal(canUserControlChapterUnlock('noella', new Date('2026-12-12T00:00:00+03:00')), true);
  assert.equal(canUserControlChapterUnlock('', new Date('2026-12-12T12:00:00+03:00')), false);

  // Dec 7+ window catches photos from whichever day Chapter 2 is activated (Dec 7, Dec 10, Dec 12...)
  const ch2Spotlight = prioritizeChapterMemories(
    [
      { id: 'old-nov', title: 'Birthday Toast', date: '2026-11-08' },
      { id: 'early-dec-meetup', title: 'Coffee Walk', date: '2026-12-10' },
    ],
    {
      spotlightFromDate: '2026-12-07',
      featuredKeywords: ['december', 'link-up', 'linkup', 'chapter 2'],
      strictSpotlight: true,
    },
    new Date(2026, 11, 10, 18, 0, 0)
  );
  assert.deepEqual(
    ch2Spotlight.featured.map((m) => m.id),
    ['early-dec-meetup']
  );

  // Chapter 1 retains its original hero photo even on Dec 12 when no scheduledBackdrop is configured
  const preDec12Backdrop = {
    url: '/assets/memories/photo-goofy-laugh.jpg',
    objectPosition: '50% 38%',
    monochrome: false,
  };
  assert.deepEqual(
    resolveChapterHeroBackdrop(
      preDec12Backdrop,
      undefined,
      undefined,
      new Date(2026, 11, 12, 8, 0, 0)
    ),
    preDec12Backdrop
  );
  const scheduledDec12Backdrop = {
    activateAt: '2026-12-12',
    backdrop: {
      url: '/assets/memories/photo-holding-hands.jpg',
      objectPosition: '34% 44%',
      monochrome: true,
    },
  };
  assert.deepEqual(
    resolveChapterHeroBackdrop(
      preDec12Backdrop,
      undefined,
      scheduledDec12Backdrop,
      new Date(2026, 11, 2, 16, 40, 0)
    ),
    preDec12Backdrop
  );
  assert.deepEqual(
    resolveChapterHeroBackdrop(
      preDec12Backdrop,
      undefined,
      scheduledDec12Backdrop,
      new Date(2026, 11, 12, 8, 0, 0)
    ),
    scheduledDec12Backdrop.backdrop
  );

  const mergedHero = mergeChapterHeroRecords([
    {
      chapterId: 'december-linkup-2026',
      photoUrl: '/assets/memories/photo-twilight-date.jpg',
      memoryId: 'mem-1',
      monochrome: false,
      updatedAt: '2026-12-12T20:00:00.000Z',
      updatedBy: 'user-solomon-uuid',
      updatedByName: 'Solomon',
    },
    {
      chapterId: 'december-linkup-2026',
      photoUrl: '/assets/memories/photo-balcony-peace.jpg',
      memoryId: 'mem-2',
      monochrome: false,
      updatedAt: '2026-12-12T20:10:00.000Z',
      updatedBy: 'user-noella-uuid',
      updatedByName: 'Noella',
    },
  ]);
  assert.equal(
    resolveChapterHeroBackdrop(
      scheduledDec12Backdrop.backdrop,
      mergedHero['december-linkup-2026']
    )?.url,
    '/assets/memories/photo-balcony-peace.jpg'
  );
  assert.equal(
    resolveChapterHeroBackdrop(
      scheduledDec12Backdrop.backdrop,
      mergedHero['december-linkup-2026']
    )?.monochrome,
    false
  );

  // Cloud/local hero overrides pointing back to the chapter's default B&W holding-hands
  // moment preserve monochrome: true even if an earlier override persisted monochrome: false.
  assert.equal(
    resolveChapterHeroBackdrop(
      {
        url: '/assets/memories/photo-holding-hands.jpg',
        objectPosition: 'center center',
        monochrome: true,
      },
      {
        chapterId: 'december-linkup-2026',
        photoUrl: '/assets/memories/photo-holding-hands.jpg',
        memoryId: 'mem-2',
        monochrome: false,
        updatedAt: '2026-12-06T22:41:02.295Z',
        updatedBy: 'user-solomon-uuid',
        updatedByName: 'Solomon',
      }
    )?.monochrome,
    true
  );

  const resetHero = mergeChapterHeroRecords([
    mergedHero['december-linkup-2026'],
    {
      chapterId: 'december-linkup-2026',
      photoUrl: '',
      monochrome: false,
      updatedAt: '2026-12-12T20:20:00.000Z',
      updatedBy: 'user-solomon-uuid',
      updatedByName: 'Solomon',
    },
  ]);
  assert.deepEqual(
    resolveChapterHeroBackdrop(
      preDec12Backdrop,
      resetHero['december-linkup-2026'],
      scheduledDec12Backdrop,
      new Date(2026, 11, 12, 20, 20, 0)
    ),
    scheduledDec12Backdrop.backdrop
  );
});

test('chapter2Helpers merges two-sided recaps, bottle notes, and cloud pass claims cleanly', () => {
  assert.equal(CHAPTER_2_RECAP_PROMPTS.length, 3);

  const recaps = mergeChapter2RecapEntries([
    {
      promptId: 'highlight',
      userId: 'user-solomon-uuid',
      userName: 'Solomon',
      answer: 'Old draft',
      updatedAt: '2026-12-12T18:00:00.000Z',
    },
    {
      promptId: 'highlight',
      userId: 'user-solomon-uuid',
      userName: 'Solomon',
      answer: 'Laughing by the coffee spot',
      updatedAt: '2026-12-12T18:10:00.000Z',
    },
    {
      promptId: 'highlight',
      userId: 'user-noella-uuid',
      userName: 'Noella',
      answer: 'Golden hour photo walk',
      updatedAt: '2026-12-12T18:05:00.000Z',
    },
  ]);
  assert.equal(recaps.length, 2);
  assert.equal(
    recaps.find((r) => r.userId === 'user-solomon-uuid')?.answer,
    'Laughing by the coffee spot'
  );

  const bottles = mergeChapter2BottleNotes([
    {
      id: 'b-1',
      authorId: 'user-solomon-uuid',
      authorName: 'Solomon',
      message: 'Earlier bottle note',
      createdAt: '2026-12-12T17:00:00.000Z',
    },
    {
      id: 'b-2',
      authorId: 'user-noella-uuid',
      authorName: 'Noella',
      message: 'Newest note',
      createdAt: '2026-12-12T19:00:00.000Z',
    },
    {
      id: 'b-1',
      authorId: 'user-solomon-uuid',
      authorName: 'Solomon',
      message: 'Earlier bottle note',
      createdAt: '2026-12-12T17:00:00.000Z',
    },
  ]);
  assert.deepEqual(
    bottles.map((b) => b.id),
    ['b-2', 'b-1']
  );

  const passes = mergeChapter2PassClaims([
    {
      passId: 'ch2-perk-2',
      perkTitle: 'First Round / Dessert On Me',
      perkDescription: 'Old pre-reset test claim',
      status: 'claimed',
      claimedBy: 'user-solomon-uuid',
      claimedByName: 'Solomon',
      claimedAt: '2026-12-07T04:00:31.794Z',
      updatedAt: '2026-12-07T04:00:31.794Z',
    },
    {
      passId: 'ch2-perk-1',
      perkTitle: 'Full Aux Control',
      perkDescription: 'Music pass',
      status: 'claimed',
      claimedBy: 'user-noella-uuid',
      claimedByName: 'Noella',
      claimedAt: '2026-12-12T19:00:00.000Z',
      updatedAt: '2026-12-12T19:00:00.000Z',
    },
    {
      passId: 'ch2-perk-1',
      perkTitle: 'Full Aux Control',
      perkDescription: 'Music pass',
      status: 'fulfilled',
      claimedBy: 'user-noella-uuid',
      claimedByName: 'Noella',
      claimedAt: '2026-12-12T19:00:00.000Z',
      updatedAt: '2026-12-12T21:00:00.000Z',
    },
  ]);
  assert.equal(passes['ch2-perk-1'].status, 'fulfilled');
  assert.equal(passes['ch2-perk-2'], undefined);
});

test('profileAvatarHelpers merges newest avatars and backfills unsynced local custom avatars', () => {
  assert.equal(normalizeGardenUsername('ella'), 'noella');
  assert.equal(normalizeGardenUsername('Solomon'), 'solomon');
  assert.equal(normalizeGardenUsername('stranger'), null);

  const merged = mergeProfileAvatarRecords([
    {
      username: 'noella',
      avatarUrl: '/assets/memories/photo-balcony-peace.jpg',
      updatedAt: '2026-12-13T10:00:00.000Z',
      updatedBy: 'user-noella-uuid',
    },
    {
      username: 'noella',
      avatarUrl: 'data:image/jpeg;base64,/9j/newerCustomAvatar',
      updatedAt: '2026-12-14T15:30:00.000Z',
      updatedBy: 'user-noella-uuid',
    },
  ]);
  assert.equal(merged.noella?.avatarUrl, 'data:image/jpeg;base64,/9j/newerCustomAvatar');

  // If Noella picked a custom local photo before cloud sync rolled out, backfill when cloud has none
  const pendingBackfill = resolvePendingLocalAvatarToPush(
    { noella: 'data:image/jpeg;base64,/9j/localPhonePhoto' },
    {},
    'noella'
  );
  assert.deepEqual(pendingBackfill, {
    username: 'noella',
    avatarUrl: 'data:image/jpeg;base64,/9j/localPhonePhoto',
  });

  // Skip backfill when cloud already holds a record or avatar is still the stock default
  assert.equal(
    resolvePendingLocalAvatarToPush(
      { noella: 'data:image/jpeg;base64,/9j/localPhonePhoto' },
      merged,
      'noella'
    ),
    null
  );
  assert.equal(
    resolvePendingLocalAvatarToPush(
      { noella: '/assets/memories/photo-sun-portrait.jpg' },
      {},
      'noella'
    ),
    null
  );
});

test('secretSantaHelpers merges gifts/wishlists and respects anytime vs Christmas reveal timing', () => {
  assert.equal(SECRET_SANTA_CATEGORIES.length, 5);

  const gifts = mergeSecretSantaGifts([
    {
      id: 'santa-1',
      senderId: 'user-solomon-uuid',
      senderName: 'Solomon 🌿',
      recipientUsername: 'noella',
      category: 'letter',
      title: 'Midnight Note',
      clue: 'For late nights',
      message: 'Secret gift text',
      revealMode: 'anytime',
      createdAt: '2026-12-15T06:00:00.000Z',
      updatedAt: '2026-12-15T06:00:00.000Z',
    },
    {
      id: 'santa-1',
      senderId: 'user-solomon-uuid',
      senderName: 'Solomon 🌿',
      recipientUsername: 'noella',
      category: 'letter',
      title: 'Midnight Note',
      clue: 'For late nights',
      message: 'Secret gift text',
      revealMode: 'anytime',
      createdAt: '2026-12-15T06:00:00.000Z',
      updatedAt: '2026-12-15T09:00:00.000Z',
      unwrappedAt: '2026-12-15T09:00:00.000Z',
      reactionEmoji: '❤️',
    },
  ]);
  assert.equal(gifts.length, 1);
  assert.equal(gifts[0].reactionEmoji, '❤️');
  assert.equal(isSecretSantaGiftOpenable({ revealMode: 'anytime' }), true);
  assert.equal(
    isSecretSantaGiftOpenable({ revealMode: 'christmas' }, new Date('2026-12-24T23:59:59+03:00')),
    false
  );
  assert.equal(
    isSecretSantaGiftOpenable({ revealMode: 'christmas' }, new Date('2026-12-25T00:00:00+03:00')),
    true
  );

  const wishes = mergeSecretSantaWishlists([
    {
      userId: 'user-noella-uuid',
      userName: 'Noella ✨',
      hints: ['Old hint'],
      updatedAt: '2026-12-15T06:00:00.000Z',
    },
    {
      userId: 'user-noella-uuid',
      userName: 'Noella ✨',
      hints: ['A song recommendation', '  ', 'Honest note'],
      updatedAt: '2026-12-15T07:00:00.000Z',
    },
  ]);
  assert.equal(wishes.length, 1);
  assert.deepEqual(wishes[0].hints, ['A song recommendation', 'Honest note']);
});

test('Chapter 2 uses Those Eyes as primary independent soundtrack with zero Tom Odell or lo-fi groove', () => {
  const chaptersSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src', 'data', 'chapters.ts'),
    'utf8'
  );
  const ch2Section = chaptersSource.slice(chaptersSource.indexOf("id: 'december-linkup-2026'"));
  const ch2Config = ch2Section.split('id: CHAPTER_3_ID')[0];
  assert.equal(chaptersSource.includes('Golden Afternoon Groove'), false);
  assert.equal(ch2Config.includes('/assets/chapter-2-song.mp3'), false);
  assert.equal(ch2Config.includes("recommendedTrackId: 'piano'"), false);
  assert.ok(ch2Config.includes('New West — Those Eyes'));

  const unwantedGroovePath = path.resolve(process.cwd(), 'public', 'assets', 'chapter-2-song.mp3');
  assert.equal(fs.existsSync(unwantedGroovePath), false);

  assert.equal(CHAPTER_2_DEDICATION_SONGS.length, 2);
  const thoseEyes = CHAPTER_2_DEDICATION_SONGS[0];
  const untilFound = CHAPTER_2_DEDICATION_SONGS[1];
  assert.equal(thoseEyes.artist, 'New West');
  assert.equal(thoseEyes.title, 'Those Eyes');
  assert.equal(untilFound.artist, 'Stephen Sanchez');
  assert.equal(untilFound.title, 'Until I Found You');

  assert.equal(chapter2Audio.getActiveSongId(), 'those-eyes');
  assert.equal(chapter2Audio.getActiveSong().title, 'Those Eyes');
  assert.equal(chapter2Audio.cycleSong(), 'until-i-found-you');
  assert.equal(chapter2Audio.cycleSong(), 'those-eyes');

  assert.equal(
    getDedicationEmbedUrl(thoseEyes, 'youtube'),
    'https://www.youtube.com/embed/GDND88fqt1o?rel=0&modestbranding=1&playsinline=1&loop=1&playlist=GDND88fqt1o&enablejsapi=1&widgetid=1'
  );
  assert.equal(
    getDedicationEmbedUrl(thoseEyes, 'spotify'),
    'https://open.spotify.com/embed/track/50x1Ic8CaXkYNvjmxe3WXy?utm_source=generator&theme=0'
  );
  assert.equal(
    getDedicationExternalUrl(thoseEyes, 'youtube'),
    'https://www.youtube.com/watch?v=GDND88fqt1o'
  );
  assert.equal(
    getDedicationExternalUrl(untilFound, 'spotify'),
    'https://open.spotify.com/track/0T5iIrXA4p5GsubkhuBIKV'
  );
});

test('Secret Santa Vault countdown, media attachments, deletion tombstones, and summary stats work cleanly', () => {
  assert.ok(SECRET_SANTA_GIFT_STARTERS.length >= 4);

  const dec15Countdown = getSecretSantaCountdown(new Date('2026-12-15T14:30:00+03:00'));
  assert.equal(dec15Countdown.isChristmasArrived, false);
  assert.equal(dec15Countdown.days, 9);
  assert.ok(dec15Countdown.label.includes('9d'));

  const christmasCountdown = getSecretSantaCountdown(new Date('2026-12-25T00:00:00+03:00'));
  assert.equal(christmasCountdown.isChristmasArrived, true);

  const gifts = mergeSecretSantaGifts(
    [
      {
        id: 'santa-voice-1',
        senderId: 'user-solomon-uuid',
        senderName: 'Solomon 🌿',
        recipientUsername: 'noella',
        category: 'wish',
        title: 'Midnight Voice Box',
        clue: 'Use earphones',
        message: 'Voice surprise',
        voiceDataUrl: 'data:audio/webm;base64,AAA=',
        voiceDuration: 18,
        revealMode: 'christmas',
        createdAt: '2026-12-15T10:00:00Z',
        updatedAt: '2026-12-15T10:00:00Z',
      },
      {
        id: 'santa-deleted-2',
        senderId: 'user-solomon-uuid',
        senderName: 'Solomon 🌿',
        recipientUsername: 'noella',
        category: 'letter',
        title: 'Draft',
        clue: 'Draft',
        message: 'Removed draft',
        revealMode: 'anytime',
        createdAt: '2026-12-15T10:05:00Z',
        updatedAt: '2026-12-15T10:05:00Z',
      },
      {
        id: 'santa-photo-3',
        senderId: 'user-solomon-uuid',
        senderName: 'Solomon 🌿',
        recipientUsername: 'noella',
        category: 'pass',
        title: 'Secret Shot',
        clue: 'From Dec 12',
        message: 'Photo note',
        photoDataUrl: 'data:image/jpeg;base64,BBB=',
        revealMode: 'anytime',
        createdAt: '2026-12-15T10:10:00Z',
        updatedAt: '2026-12-15T10:10:00Z',
      },
    ],
    ['santa-deleted-2']
  );

  assert.equal(gifts.length, 2);
  assert.equal(gifts[0].photoDataUrl, 'data:image/jpeg;base64,BBB=');
  assert.equal(gifts[1].voiceDuration, 18);

  const noellaStats = getSecretSantaSummaryStats(
    gifts,
    'noella',
    new Date('2026-12-15T14:30:00+03:00')
  );
  assert.equal(noellaStats.totalGifts, 2);
  assert.equal(noellaStats.sealedForMe, 2);
  assert.equal(noellaStats.openableForMe, 1);
  assert.equal(noellaStats.heldUntilChristmasForMe, 1);
  assert.equal(noellaStats.wrappedByMe, 0);

  const solomonStats = getSecretSantaSummaryStats(
    gifts,
    'solomon',
    new Date('2026-12-15T14:30:00+03:00')
  );
  assert.equal(solomonStats.wrappedByMe, 2);
  assert.equal(solomonStats.sealedForMe, 0);

  // Cloud reconciliation prunes previously synced gifts deleted on server while preserving local unsynced drafts
  const reconciled = reconcileSecretSantaGiftsWithCloud({
    localGifts: [
      ...gifts,
      {
        id: 'santa-unsynced-draft',
        senderId: 'user-solomon-uuid',
        senderName: 'Solomon 🌿',
        recipientUsername: 'noella',
        category: 'letter',
        title: 'Offline Draft',
        clue: 'Pending',
        message: 'Still sending',
        revealMode: 'anytime',
        createdAt: '2026-12-22T09:00:00Z',
        updatedAt: '2026-12-22T09:00:00Z',
      },
    ],
    remoteGifts: [gifts[0]], // gifts[1] (`santa-voice-1`) removed from server
    knownCloudIds: ['santa-photo-3', 'santa-voice-1'],
  });
  assert.deepEqual(reconciled.prunedIds, ['santa-voice-1']);
  assert.equal(reconciled.mergedGifts.some((g) => g.id === 'santa-voice-1'), false);
  assert.equal(reconciled.mergedGifts.some((g) => g.id === 'santa-unsynced-draft'), true);
  assert.equal(reconciled.mergedGifts.some((g) => g.id === 'santa-photo-3'), true);

  // Sealed Secret Santa notifications stay relevant even if wrapped >72h before Dec 25
  assert.equal(
    isRelevantNotification(
      {
        id: 'notif-santa-sealed-santa-voice-1',
        title: 'Christmas Box Held Till Dec 25 🎄',
        createdAt: '2026-12-15T10:00:00Z',
      },
      new Date('2026-12-22T10:00:00Z').getTime()
    ),
    true
  );
});

test('Chapter 3 First Light stays hidden until Jan 1 2027 EAT, supports dev preview override, and reconciles shared plans/voices', () => {
  const sampleChapters = [
    { id: 'birthday-2026', chapterNumber: 1 },
    { id: 'december-linkup-2026', chapterNumber: 2, requiresManualUnlock: true },
    { id: CHAPTER_3_ID, chapterNumber: 3, activateAt: CHAPTER_3_ACTIVATE_ISO },
  ];

  // Hidden through Dec 31 2026 23:59:59+03:00
  const eveVisible = filterUnlockedChapters(
    sampleChapters,
    new Date('2026-12-31T23:59:59+03:00'),
    ['december-linkup-2026']
  );
  assert.deepEqual(
    eveVisible.map((c) => c.id),
    ['birthday-2026', 'december-linkup-2026']
  );

  // Dev preview override reveals Chapter 3 early without altering schedule gating
  const previewVisible = filterUnlockedChapters(
    sampleChapters,
    new Date('2026-12-22T13:00:00+03:00'),
    ['december-linkup-2026'],
    [],
    [CHAPTER_3_ID]
  );
  assert.deepEqual(
    previewVisible.map((c) => c.id),
    ['birthday-2026', 'december-linkup-2026', CHAPTER_3_ID]
  );

  // Auto-unlocks strictly at 2027-01-01T00:00:00+03:00
  const newYearVisible = filterUnlockedChapters(
    sampleChapters,
    new Date('2027-01-01T00:00:00+03:00'),
    ['december-linkup-2026']
  );
  assert.deepEqual(
    newYearVisible.map((c) => c.id),
    ['birthday-2026', 'december-linkup-2026', CHAPTER_3_ID]
  );

  // Shared 2027 Firsts board merge, completion sort, progress, and cloud deletion pruning
  const p1 = {
    id: 'ch3-plan-1',
    title: 'Sunset walk',
    authorId: 'user-solomon-uuid',
    authorName: 'Solomon',
    completed: false,
    createdAt: '2027-01-01T00:05:00Z',
    updatedAt: '2027-01-01T00:05:00Z',
  };
  const p2 = {
    id: 'ch3-plan-2',
    title: 'Fresh photo roll',
    authorId: 'user-noella-uuid',
    authorName: 'Noella',
    completed: true,
    completedById: 'user-noella-uuid',
    completedByName: 'Noella',
    completedAt: '2027-01-02T12:00:00Z',
    createdAt: '2027-01-01T00:10:00Z',
    updatedAt: '2027-01-02T12:00:00Z',
  };
  const pDeleted = {
    id: 'ch3-plan-deleted',
    title: 'Old draft',
    authorId: 'user-solomon-uuid',
    authorName: 'Solomon',
    completed: false,
    createdAt: '2027-01-01T00:01:00Z',
    updatedAt: '2027-01-01T00:01:00Z',
  };
  const mergedPlans = mergeChapter3Plans([p2, p1]);
  assert.equal(mergedPlans[0].id, 'ch3-plan-1');
  assert.equal(mergedPlans[1].id, 'ch3-plan-2');
  assert.deepEqual(getChapter3Progress(mergedPlans), {
    total: 2,
    done: 1,
    remaining: 1,
    percent: 50,
  });

  const planSync = reconcileChapter3PlansWithCloud({
    localPlans: [p1, p2, pDeleted],
    remotePlans: [p1, p2],
    knownCloudIds: ['ch3-plan-1', 'ch3-plan-deleted'],
  });
  assert.deepEqual(planSync.prunedIds, ['ch3-plan-deleted']);
  assert.equal(planSync.mergedPlans.length, 2);

  // Voice exchange rejects non-audio URLs and prunes server-deleted entries
  const vLive = {
    id: 'ch3-voice-live',
    authorId: 'user-noella-uuid',
    authorName: 'Noella',
    title: 'Happy 2027',
    voiceDataUrl: 'data:audio/webm;base64,AAA=',
    voiceDuration: 12,
    createdAt: '2027-01-01T00:20:00Z',
    updatedAt: '2027-01-01T00:20:00Z',
  };
  const vBad = { ...vLive, id: 'ch3-voice-bad', voiceDataUrl: 'javascript:alert(1)' };
  const vGone = { ...vLive, id: 'ch3-voice-gone' };
  assert.equal(mergeChapter3Voices([vLive, vBad]).length, 1);

  const voiceSync = reconcileChapter3VoicesWithCloud({
    localVoices: [vLive, vGone],
    remoteVoices: [vLive],
    knownCloudIds: ['ch3-voice-live', 'ch3-voice-gone'],
  });
  assert.deepEqual(voiceSync.prunedIds, ['ch3-voice-gone']);
  assert.equal(voiceSync.mergedVoices.length, 1);

  // Midnight countdown (normal, final 10s, arrived), elapsed counter & constellation stars
  assert.equal(CHAPTER_3_CONSTELLATION_STARS.length, 7);
  const tenSec = getMidnightCountdown2027(new Date('2026-12-31T23:59:51+03:00'));
  assert.equal(tenSec.isArrived, false);
  assert.equal(tenSec.isFinalTenSeconds, true);
  assert.equal(tenSec.totalSecondsLeft, 9);
  const arrived = getMidnightCountdown2027(new Date('2027-01-01T00:00:00+03:00'));
  assert.equal(arrived.isArrived, true);
  assert.equal(getDaysSinceMilestone('2026-12-12T12:00:00+03:00', new Date('2026-12-22T12:00:00+03:00')), 10);

  // This or That mutual reveal & match detection
  const totVotes = mergeThisOrThatVotes([
    { promptId: 'tot-1', userId: 'user-solomon-uuid', userName: 'Solomon', choice: 'B', updatedAt: '2027-01-01T00:01:00Z' },
    { promptId: 'tot-1', userId: 'user-noella-uuid', userName: 'Noella', choice: 'B', updatedAt: '2027-01-01T00:02:00Z' },
  ]);
  const pairMatched = getThisOrThatPairStatus('tot-1', totVotes, 'user-solomon-uuid');
  assert.equal(pairMatched.bothAnswered, true);
  assert.equal(pairMatched.isMatch, true);

  const pairPending = getThisOrThatPairStatus('tot-1', [totVotes[0]], 'user-noella-uuid');
  assert.equal(pairPending.bothAnswered, false);
  assert.equal(pairPending.mine, null);
  assert.equal(Boolean(pairPending.partner), true);

  // Questions randomizer & random memory exclude current item when alternatives exist
  const q1 = pickRandomQuestion('deep', 'q-d1', () => 0);
  assert.equal(q1.id, 'q-d2');
  const qAnswers = mergeChapter3Answers([
    { questionId: 'q-d2', userId: 'user-solomon-uuid', userName: 'Solomon', answer: 'Calm', updatedAt: '2027-01-01T00:00:00Z' },
    { questionId: 'q-d2', userId: 'user-solomon-uuid', userName: 'Solomon', answer: 'Updated', updatedAt: '2027-01-01T00:05:00Z' },
  ]);
  assert.equal(qAnswers.length, 1);
  assert.equal(qAnswers[0].answer, 'Updated');
  assert.equal(pickRandomMemoryItem([{ id: 'a' }, { id: 'b' }], 'a', () => 0)?.id, 'b');

  // Chapter 3 notifications must stay suppressed before 2027-01-01T00:00:00+03:00
  assert.equal(
    isRelevantNotification(
      { id: 'notif-ch3-plan-1', title: 'Added to 2027 Firsts ✨', createdAt: '2026-12-22T10:00:00Z' },
      new Date('2026-12-22T12:00:00+03:00').getTime()
    ),
    false
  );
  assert.equal(
    isRelevantNotification(
      { id: 'notif-ch3-plan-1', title: 'Added to 2027 Firsts ✨', createdAt: '2027-01-01T00:05:00+03:00' },
      new Date('2027-01-01T01:00:00+03:00').getTime()
    ),
    true
  );
});
