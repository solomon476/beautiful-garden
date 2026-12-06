import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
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
import { hasRecentAutoSync, markAutoSyncedVersion, AUTO_SYNC_COOLDOWN_MS } from '../src/utils/appSync.ts';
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
  CHAPTERS,
  getAllChapters,
  getVisibleChapters,
  getActiveChapter,
  getChapterById,
} from '../src/data/chapters.ts';
import {
  filterItemsForChapter,
  dedupeChapterSharedItems,
  resolveItemChapterId,
  mergeChapterItemOwnerRecords,
  mergeCustomChapterRecords,
  createEmptyChapterUiState,
  type CustomChapterRecord,
} from '../src/utils/chapterOwnership.ts';
import {
  prioritizeChapterMemories,
  resolveMemoryDate,
  isChapterActivated,
  isDecember12Date,
  mergeChapterUnlockRecords,
  filterUnlockedChapters,
  mergeChapterHeroRecords,
  mergeChapterSoundtrackRecords,
  resolveChapterHeroBackdrop,
} from '../src/utils/chapterHelpers.ts';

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
});

test('isChapterActivated gates scheduled chapters and AmbientSoundEngine isolates Chapter 1 and Chapter 2 soundtracks', async () => {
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

  // Switching into Chapter 2 without an explicit soundtrack must NEVER force Tom Odell or auto-start
  engine.configureChapterSoundtrack({
    chapterId: 'december-linkup-2026',
    customMusic: null,
    fallbackTrack: null,
    requireConfiguredTrack: true,
  });
  assert.equal(engine.getCurrentTrack(), 'unconfigured');
  assert.equal(engine.isTrackUnconfigured(), true);
  assert.equal(await engine.start(), false);

  // Configuring a Chapter 2 song enables 'chapter' cleanly, and repeated calls with identical args are no-ops
  engine.configureChapterSoundtrack({
    chapterId: 'december-linkup-2026',
    customMusic: {
      audioUrl: '/assets/custom-ch2.mp3',
      label: 'Moonlight Song',
      shortLabel: 'Moonlight',
      artist: 'Custom Pick',
    },
    fallbackTrack: null,
    requireConfiguredTrack: true,
  });
  assert.equal(engine.getCurrentTrack(), 'chapter');
  assert.equal(engine.getCurrentTrackMeta().label, 'Moonlight Song');

  // Switching back to Chapter 1 restores Tom Odell ("Flying" piano)
  let trackEvents = 0;
  const unsubTrack = engine.subscribeTrack(() => {
    trackEvents += 1;
  });
  engine.configureChapterSoundtrack({
    chapterId: 'birthday-2026',
    customMusic: null,
    fallbackTrack: 'piano',
    requireConfiguredTrack: false,
  });
  assert.equal(engine.getCurrentTrack(), 'piano');
  assert.equal(engine.getCurrentTrackMeta().artist, 'Tom Odell');
  const eventsAfterSwitch = trackEvents;

  // Identical rerender sync call MUST be a complete no-op (no track restart or extra notifications)
  engine.configureChapterSoundtrack({
    chapterId: 'birthday-2026',
    customMusic: null,
    fallbackTrack: 'piano',
    requireConfiguredTrack: false,
  });
  assert.equal(trackEvents, eventsAfterSwitch);
  assert.equal(engine.getCurrentTrack(), 'piano');
  unsubTrack();

  const mergedSoundtracks = mergeChapterSoundtrackRecords([
    {
      chapterId: 'december-linkup-2026',
      audioUrl: '/assets/first.mp3',
      title: 'First Pick',
      artist: 'Solomon',
      updatedAt: '2026-12-12T18:00:00.000Z',
      updatedBy: 'user-solomon-uuid',
      updatedByName: 'Solomon',
    },
    {
      chapterId: 'december-linkup-2026',
      audioUrl: '/assets/second.mp3',
      title: 'Chosen Together',
      artist: 'Noella Pick',
      updatedAt: '2026-12-12T18:10:00.000Z',
      updatedBy: 'user-noella-uuid',
      updatedByName: 'Noella',
    },
  ]);
  assert.equal(mergedSoundtracks['december-linkup-2026'].audioUrl, '/assets/second.mp3');
  assert.equal(mergedSoundtracks['december-linkup-2026'].title, 'Chosen Together');
});

test('December 12 subtle acknowledgment never auto-activates Chapter 2 and preserves Chapter 1 intact', () => {
  const ch1 = CHAPTERS.find((c) => c.id === 'birthday-2026');
  const ch2 = CHAPTERS.find((c) => c.id === 'december-linkup-2026');
  assert.ok(ch1);
  assert.ok(ch2);

  // Chapter 1 retains Tom Odell "Flying", its existing homepage photo, and zero forced Dec 12 photo swap
  assert.equal(ch1.welcome.recommendedTrackId, 'piano');
  assert.equal(ch1.welcome.backdropPhoto?.url, '/assets/memories/photo-goofy-laugh.jpg');
  assert.equal(ch1.welcome.scheduledBackdrop, undefined);

  // Chapter 2 uses the Moonlit Shoreline 3D theme, unset default hero photo until user selects one,
  // manual unlock only (no activateAt date gate), and no forced song
  assert.equal(ch2.accentTheme, 'shoreline');
  assert.equal(ch2.environmentType, 'moonlit-shoreline-3d');
  assert.equal(ch2.layoutMode, 'shoreline-sanctuary');
  assert.equal(ch2.activateAt, undefined);
  assert.equal(ch2.requiresManualUnlock, true);
  assert.equal(ch2.welcome.recommendedTrackId, undefined);
  assert.equal(ch2.welcome.requireExplicitSoundtrack, true);
  assert.equal(ch2.welcome.backdropPhoto, undefined);

  // Dec 12 helper activates only on Dec 12 and never opens Chapter 2
  const dec6 = new Date(2026, 11, 6, 12, 0, 0);
  const dec12 = new Date(2026, 11, 12, 12, 30, 0);
  const dec13 = new Date(2026, 11, 13, 12, 0, 0);
  assert.equal(isDecember12Date(dec6), false);
  assert.equal(isDecember12Date(dec12), true);
  assert.equal(isDecember12Date(dec13), false);

  const dec12List = getUpcomingCelebrations(dec12);
  assert.equal(dec12List[0].id, 'december-12');
  assert.equal(dec12List[0].isToday, true);
  assert.equal(dec12List[0].subtitle.toLowerCase().includes('looking forward'), true);

  // On Dec 12 and Dec 13 without manual unlock, ONLY Chapter 1 is visible/active
  assert.deepEqual(getVisibleChapters(dec12, []).map((c) => c.id), ['birthday-2026']);
  assert.equal(getActiveChapter(dec12, []).id, 'birthday-2026');
  assert.equal(getActiveChapter(dec13, []).id, 'birthday-2026');

  // Manual activation unlocks Chapter 2 regardless of calendar date while keeping Chapter 1 accessible
  const merged = mergeChapterUnlockRecords([
    {
      chapterId: 'december-linkup-2026',
      unlocked: true,
      updatedAt: '2026-12-06T18:00:00.000Z',
      updatedBy: 'user-solomon-uuid',
      updatedByName: 'Solomon',
    },
    {
      chapterId: 'december-linkup-2026',
      unlocked: false,
      updatedAt: '2026-12-06T18:05:00.000Z',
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
      updatedAt: '2026-12-06T19:00:00.000Z',
      updatedBy: 'user-solomon-uuid',
      updatedByName: 'Solomon',
    },
  ]);
  const unlockedIds = Object.values(mergedUnlocked)
    .filter((r) => r.unlocked)
    .map((r) => r.chapterId);
  assert.deepEqual(
    filterUnlockedChapters(CHAPTERS, dec6, unlockedIds).map((c) => c.id),
    ['birthday-2026', 'december-linkup-2026']
  );
  assert.equal(getActiveChapter(dec6, unlockedIds).id, 'december-linkup-2026');
  assert.equal(getChapterById('birthday-2026', dec6, unlockedIds).id, 'birthday-2026');

  // Gallery Set as Hero override replaces Chapter 2 photo and resets back to unset cleanly
  const defaultCh2Backdrop = ch2.welcome.backdropPhoto;
  assert.equal(defaultCh2Backdrop, undefined);
  assert.equal(
    ch2.timing.cardTitle.toLowerCase().includes('after we linked up'),
    false
  );
  assert.equal(
    ch2.welcome.headline.toLowerCase().includes('still smiling about today'),
    false
  );
  const mergedHero = mergeChapterHeroRecords([
    {
      chapterId: 'december-linkup-2026',
      photoUrl: '/assets/memories/photo-holding-hands.jpg',
      memoryId: 'mem-1',
      monochrome: false,
      updatedAt: '2026-12-06T20:00:00.000Z',
      updatedBy: 'user-solomon-uuid',
      updatedByName: 'Solomon',
    },
    {
      chapterId: 'december-linkup-2026',
      photoUrl: '/assets/memories/photo-balcony-peace.jpg',
      memoryId: 'mem-2',
      monochrome: false,
      updatedAt: '2026-12-06T20:10:00.000Z',
      updatedBy: 'user-noella-uuid',
      updatedByName: 'Noella',
    },
  ]);
  assert.equal(
    resolveChapterHeroBackdrop(
      defaultCh2Backdrop,
      mergedHero['december-linkup-2026']
    )?.url,
    '/assets/memories/photo-balcony-peace.jpg'
  );

  const resetHero = mergeChapterHeroRecords([
    mergedHero['december-linkup-2026'],
    {
      chapterId: 'december-linkup-2026',
      photoUrl: '',
      monochrome: false,
      updatedAt: '2026-12-06T20:20:00.000Z',
      updatedBy: 'user-solomon-uuid',
      updatedByName: 'Solomon',
    },
  ]);
  assert.deepEqual(
    resolveChapterHeroBackdrop(defaultCh2Backdrop, resetHero['december-linkup-2026']),
    defaultCh2Backdrop
  );
});

test('unlimited dynamic chapter creation scales across Ch.3, Ch.4, and blank chapters', () => {
  const dec20 = new Date(2026, 11, 20, 14, 0, 0);
  const customCh3: CustomChapterRecord = {
    id: 'chapter-3-coastal-trip',
    chapterNumber: 3,
    title: 'First Coastal Train Trip',
    shortLabel: '🚆 Ch.3',
    subtitle: 'Started blank and configured on the way.',
    occasionLabel: 'Weekend Escape',
    eventDateLabel: 'Chapter 3',
    environmentType: 'starlit-horizon',
    accentTheme: 'amber-dusk',
    layoutMode: 'minimal-blank',
    enabledSections: ['welcome'],
    requiresManualUnlock: false,
    updatedAt: '2026-12-20T12:00:00.000Z',
    createdBy: 'user-solomon-uuid',
    createdByName: 'Solomon',
  };
  const customCh4: CustomChapterRecord = {
    id: 'chapter-4-new-year',
    chapterNumber: 4,
    title: 'New Year Midnight',
    shortLabel: '🎆 Ch.4',
    subtitle: 'Locked until we both open it together.',
    occasionLabel: 'New Year',
    eventDateLabel: 'Chapter 4',
    environmentType: 'autumn-canopy',
    accentTheme: 'lavender-twilight',
    layoutMode: 'curated-sections',
    enabledSections: ['welcome', 'memories', 'letter'],
    requiresManualUnlock: true,
    updatedAt: '2026-12-20T12:05:00.000Z',
    createdBy: 'user-noella-uuid',
    createdByName: 'Noella',
  };

  const mergedCustom = mergeCustomChapterRecords([customCh3, customCh4]);
  const all = getAllChapters(mergedCustom);
  assert.equal(all.length, 4);
  assert.deepEqual(
    all.map((c) => c.chapterNumber),
    [1, 2, 3, 4]
  );

  // Ch.3 starts unlocked (requiresManualUnlock: false), Ch.4 stays gated until manual unlock
  const visibleBeforeCh4 = getVisibleChapters(dec20, ['december-linkup-2026'], mergedCustom);
  assert.deepEqual(
    visibleBeforeCh4.map((c) => c.id),
    ['birthday-2026', 'december-linkup-2026', 'chapter-3-coastal-trip']
  );

  const visibleAfterCh4 = getVisibleChapters(
    dec20,
    ['december-linkup-2026', 'chapter-4-new-year'],
    mergedCustom
  );
  assert.equal(visibleAfterCh4.length, 4);
  assert.equal(
    getActiveChapter(dec20, ['december-linkup-2026', 'chapter-4-new-year'], mergedCustom).id,
    'chapter-4-new-year'
  );
  assert.equal(
    getChapterById('chapter-3-coastal-trip', dec20, ['december-linkup-2026'], mergedCustom).layoutMode,
    'minimal-blank'
  );
});

test('chapter ownership isolation supports retroactive Ch.1 edits, non-duplicating shares, and safe unshare', () => {
  const ownershipMap = mergeChapterItemOwnerRecords([
    {
      entityType: 'note',
      entityId: 'note-retro-ch1',
      chapterId: 'birthday-2026',
      updatedAt: '2026-12-20T14:00:00.000Z',
      updatedBy: 'user-solomon-uuid',
    },
    {
      entityType: 'note',
      entityId: 'note-ch3-only',
      chapterId: 'chapter-3',
      updatedAt: '2026-12-20T14:01:00.000Z',
      updatedBy: 'user-noella-uuid',
    },
  ]);

  const notes = [
    { id: 'note-legacy-untagged', title: 'Birthday Legacy Note' },
    { id: 'note-retro-ch1', title: 'Added to Ch.1 while in Ch.3' },
    { id: 'note-ch3-only', title: 'Ch.3 Note' },
  ];

  // Legacy items without chapter_id backfill cleanly to Ch.1
  assert.equal(resolveItemChapterId(notes[0], ownershipMap), 'birthday-2026');

  // Duplicate share entries deduplicate cleanly into 1 reference
  const shares = dedupeChapterSharedItems([
    {
      id: 'share-1',
      chapterId: 'chapter-3',
      entityType: 'note',
      entityId: 'note-retro-ch1',
      sharedBy: 'user-solomon-uuid',
      createdAt: '2026-12-20T14:05:00.000Z',
    },
    {
      id: 'share-1-dup',
      chapterId: 'chapter-3',
      entityType: 'note',
      entityId: 'note-retro-ch1',
      sharedBy: 'user-solomon-uuid',
      createdAt: '2026-12-20T14:06:00.000Z',
    },
  ]);
  assert.equal(shares.length, 1);

  // Viewing Ch.3 shows Ch.3 owned note + shared reference to retro Ch.1 note (marked as reference)
  const ch3Scoped = filterItemsForChapter(notes, 'chapter-3', shares, 'note', ownershipMap, 'chapter');
  assert.equal(ch3Scoped.length, 2);
  const sharedEntry = ch3Scoped.find((x) => x.item.id === 'note-retro-ch1');
  assert.ok(sharedEntry);
  assert.equal(sharedEntry.ownerChapterId, 'birthday-2026');
  assert.equal(sharedEntry.isSharedReference, true);

  // Removing the share from Ch.3 leaves original Ch.1 note untouched!
  const afterUnshare = filterItemsForChapter(notes, 'chapter-3', [], 'note', ownershipMap, 'chapter');
  assert.deepEqual(
    afterUnshare.map((x) => x.item.id),
    ['note-ch3-only']
  );
  const ch1StillIntact = filterItemsForChapter(notes, 'birthday-2026', [], 'note', ownershipMap, 'chapter');
  assert.deepEqual(
    ch1StillIntact.map((x) => x.item.id),
    ['note-legacy-untagged', 'note-retro-ch1']
  );

  // UI state helper isolates interactive states per chapter cleanly
  const emptyState = createEmptyChapterUiState();
  assert.deepEqual(emptyState.unlockedFlowersByChapter, {});
  assert.deepEqual(emptyState.openedLettersByChapter, {});
});

test('SQL migration backfill, unique share index, and non-destructive unshare semantics verify cleanly in SQLite', () => {
  const migrationSql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20261207_chapter_ownership_and_sharing.sql'),
    'utf8'
  );
  for (const requiredToken of [
    'CREATE TABLE IF NOT EXISTS public.chapters',
    'ALTER TABLE public.notes',
    'ALTER TABLE public.garden_memories',
    'ALTER TABLE public.songs',
    'ALTER TABLE public.hangout_suggestions',
    'CREATE TABLE IF NOT EXISTS public.chapter_shared_items',
    'uq_chapter_shared_item UNIQUE (chapter_id, entity_type, entity_id)',
    'ROLLBACK REFERENCE',
  ]) {
    assert.ok(migrationSql.includes(requiredToken), `Missing token in SQL migration: ${requiredToken}`);
  }

  // Execute equivalent schema + backfill + unique constraint + unshare flow against local in-memory sqlite3
  const sqlScript = `
    CREATE TABLE chapters (id TEXT PRIMARY KEY, chapter_number INT NOT NULL, title TEXT NOT NULL);
    INSERT INTO chapters VALUES ('birthday-2026', 1, 'Birthday Sanctuary'), ('december-linkup-2026', 2, 'Moonlit Shoreline'), ('chapter-3', 3, 'Custom Trip');
    CREATE TABLE notes (id TEXT PRIMARY KEY, body TEXT NOT NULL, chapter_id TEXT);
    INSERT INTO notes (id, body, chapter_id) VALUES ('n1', 'Legacy Birthday Note', NULL), ('n2', 'Shoreline Note', 'december-linkup-2026');
    UPDATE notes SET chapter_id = 'birthday-2026' WHERE chapter_id IS NULL;
    CREATE TABLE chapter_shared_items (
      id TEXT PRIMARY KEY,
      chapter_id TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      UNIQUE (chapter_id, entity_type, entity_id)
    );
    INSERT INTO chapter_shared_items VALUES ('s1', 'chapter-3', 'note', 'n1');
    INSERT OR IGNORE INTO chapter_shared_items VALUES ('s2', 'chapter-3', 'note', 'n1');
    SELECT count(*) || ':' || (SELECT chapter_id FROM notes WHERE id='n1') FROM chapter_shared_items;
    DELETE FROM chapter_shared_items WHERE chapter_id = 'chapter-3' AND entity_id = 'n1';
    SELECT (SELECT count(*) FROM notes WHERE id='n1') || ':' || (SELECT count(*) FROM chapter_shared_items);
  `;
  const output = execFileSync('sqlite3', [':memory:', sqlScript], { encoding: 'utf8' })
    .trim()
    .split(/\r?\n/);
  assert.deepEqual(output, ['1:birthday-2026', '1:0']);
});
