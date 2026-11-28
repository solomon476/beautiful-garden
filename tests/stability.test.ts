import test from 'node:test';
import assert from 'node:assert/strict';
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
} from '../src/utils/notificationHelpers.ts';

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
