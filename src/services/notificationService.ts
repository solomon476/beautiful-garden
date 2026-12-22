import type { GardenNotification } from '../types/garden';
import { AUTHORIZED_PROFILES as DEFAULT_PROFILES } from './authService';
import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
import { soundEngine } from '../utils/audio';
import { getUpcomingCelebrations } from './celebrationService';
import { getHangoutTimingState } from '../utils/dateParser';
import { cleanDisplayName, curateNotifications, isRelevantNotification } from '../utils/notificationHelpers';
import {
  ensurePushSubscription,
  sendRemoteWebPush,
  PUSH_SUBSCRIPTION_QUESTION_ID,
} from './pushService';

const STORAGE_KEY = 'perfect_time_notifications_v2';
const READ_IDS_KEY = 'perfect_time_read_notification_ids_v2';
const CLEARED_AT_KEY = 'perfect_time_notifications_cleared_at';
const DELETED_IDS_KEY = 'perfect_time_deleted_notif_ids';
const V2_INIT_KEY = 'perfect_time_notifs_fresh_v2';
const CLEARED_AT_FIX_KEY = 'pt_cleared_at_fix_v3';
const ALERTED_IDS_KEY = 'pt_alerted_notif_ids_v1';
const CURATED_V549_KEY = 'pt_notif_curated_v549';

function getAlertedNotificationIds(userId?: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const key = userId ? `${ALERTED_IDS_KEY}_${userId}` : ALERTED_IDS_KEY;
    const raw = localStorage.getItem(key) || (userId ? localStorage.getItem(ALERTED_IDS_KEY) : null);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function markNotificationAlerted(id: string, userId?: string): void {
  if (typeof window === 'undefined' || !id) return;
  try {
    const ids = getAlertedNotificationIds(userId);
    ids.add(id);
    const trimmed = Array.from(ids).slice(-250);
    if (userId) {
      localStorage.setItem(`${ALERTED_IDS_KEY}_${userId}`, JSON.stringify(trimmed));
    }
    localStorage.setItem(ALERTED_IDS_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore quota issues
  }
}

// Clear legacy clearedAt timestamp if it was prematurely set by older build
if (typeof window !== 'undefined') {
  try {
    if (!localStorage.getItem(CLEARED_AT_FIX_KEY)) {
      localStorage.setItem(CLEARED_AT_FIX_KEY, 'true');
      localStorage.removeItem(CLEARED_AT_KEY);
      localStorage.removeItem(`${CLEARED_AT_KEY}_${DEFAULT_PROFILES.solomon.id}`);
      localStorage.removeItem(`${CLEARED_AT_KEY}_${DEFAULT_PROFILES.noella.id}`);
    }
  } catch {}
}

export function deduplicateNotifications(list: GardenNotification[]): GardenNotification[] {
  const seenIds = new Set<string>();
  const seenFingerprints = new Set<string>();
  const deduped: GardenNotification[] = [];

  for (const n of list) {
    if (!n || !n.id) continue;
    if (seenIds.has(n.id)) continue;

    // Build fingerprint by normalizing message and title to eliminate duplicated notifications
    // across local action generation, Supabase sync, and Realtime broadcasts
    const normMsg = (n.message || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 45);
    const normTitle = (n.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 25);
    const fingerprint = `${n.type || ''}-${n.senderId || ''}-${n.recipientId || ''}-${normTitle}-${normMsg}`;

    if (seenFingerprints.has(fingerprint)) {
      continue;
    }

    seenIds.add(n.id);
    seenFingerprints.add(fingerprint);
    deduped.push(n);
  }

  return deduped;
}

function getClearedAt(userId?: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const key = userId ? `${CLEARED_AT_KEY}_${userId}` : CLEARED_AT_KEY;
    const raw = localStorage.getItem(key);
    return raw ? parseInt(raw, 10) : 0;
  } catch {
    return 0;
  }
}

function setClearedAt(userId?: string, timestamp: number = Date.now()): void {
  if (typeof window === 'undefined') return;
  try {
    if (userId) {
      localStorage.setItem(`${CLEARED_AT_KEY}_${userId}`, timestamp.toString());
    }
    localStorage.setItem(CLEARED_AT_KEY, timestamp.toString());
  } catch (err) {
    console.error('Failed to set cleared at timestamp', err);
  }
}

function getDeletedNotificationIds(userId?: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const key = userId ? `${DELETED_IDS_KEY}_${userId}` : DELETED_IDS_KEY;
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveDeletedNotificationIds(ids: Set<string>, userId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const arr = Array.from(ids);
    if (userId) {
      localStorage.setItem(`${DELETED_IDS_KEY}_${userId}`, JSON.stringify(arr));
    }
    localStorage.setItem(DELETED_IDS_KEY, JSON.stringify(arr));
  } catch (err) {
    console.error('Failed to save deleted notification IDs', err);
  }
}

function getReadNotificationIds(userId?: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const key = userId ? `${READ_IDS_KEY}_${userId}` : READ_IDS_KEY;
    const raw = localStorage.getItem(key) || (userId ? localStorage.getItem(READ_IDS_KEY) : null);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveReadNotificationIds(ids: Set<string>, userId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const arr = Array.from(ids);
    if (userId) {
      localStorage.setItem(`${READ_IDS_KEY}_${userId}`, JSON.stringify(arr));
    }
    localStorage.setItem(READ_IDS_KEY, JSON.stringify(arr));
  } catch (err) {
    console.error('Failed to save read notification IDs', err);
  }
}

function loadNotifications(): GardenNotification[] {
  if (typeof window === 'undefined') return [];
  try {
    const isFreshV2 = localStorage.getItem(V2_INIT_KEY);
    if (!isFreshV2) {
      // Clear out all historical seed notifications for clean slate
      localStorage.setItem(V2_INIT_KEY, 'true');
      localStorage.setItem(CURATED_V549_KEY, 'true');
      localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
      return [];
    }

    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(CURATED_V549_KEY, 'true');
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleaned = curateNotifications(
      deduplicateNotifications(
        parsed.filter((n: any) => n && typeof n.id === 'string')
      ),
      Date.now(),
      8
    );

    if (!localStorage.getItem(CURATED_V549_KEY)) {
      localStorage.setItem(CURATED_V549_KEY, 'true');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    }

    return cleaned;
  } catch {
    return [];
  }
}

function saveNotifications(data: GardenNotification[]): void {
  if (typeof window === 'undefined') return;
  try {
    const curated = curateNotifications(deduplicateNotifications(data), Date.now(), 12);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(curated));
  } catch (err) {
    console.error('Failed to save notifications', err);
  }
}

const listeners = new Set<() => void>();
let realtimeChannel: any = null;
let isChannelSubscribed = false;
let realtimeSubscribersCount = 0;
let activeRealtimeUserId: string | null = null;
let lastVisibilitySyncAt = 0;
let visibilityListenerAttached = false;
let foregroundPollTimer: number | null = null;

function triggerSystemNotification(
  title: string,
  body: string,
  targetTab?: string,
  tag?: string
): void {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return;
  }

  const url = window.location.origin + (targetTab ? `/?tab=${targetTab}` : '');
  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: tag || `garden-${Date.now()}`,
    renotify: true,
    silent: false,
    vibrate: [160, 80, 160],
    data: { url },
  };

  const fallbackNotification = () => {
    try {
      new Notification(title, options);
    } catch (e) {
      console.warn('System notification fallback failed:', e);
    }
  };

  if ('serviceWorker' in navigator) {
    // Race ready with a short timeout so PWA startup never hangs notifications silently
    const swReadyWithTimeout = Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('SW ready timeout')), 1200)),
    ]);

    swReadyWithTimeout
      .then((reg) => reg.showNotification(title, options))
      .catch(() => {
        fallbackNotification();
      });
  } else {
    fallbackNotification();
  }
}

const inFlightCloudSyncs = new Map<string, Promise<void>>();
const lastCloudSyncByUser = new Map<string, number>();
let lastSyncedHangoutSignature: string | null = null;

export const notificationService = {
  subscribe(callback: () => void): () => void {
    listeners.add(callback);
    return () => listeners.delete(callback);
  },

  notifyListeners(): void {
    listeners.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error('Error in notification listener', err);
      }
    });
  },

  getNotificationsForUser(userId: string): GardenNotification[] {
    const all = loadNotifications();
    const readIds = getReadNotificationIds(userId);

    return deduplicateNotifications(all)
      .filter((n) => n.recipientId === userId && !n.isPrivate)
      .map((n) => (readIds.has(n.id) ? { ...n, isRead: true } : n))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  getUnreadCount(userId: string): number {
    return this.getNotificationsForUser(userId).filter((n) => !n.isRead).length;
  },

  hasBeenAlerted(id: string, userId?: string): boolean {
    return getAlertedNotificationIds(userId).has(id);
  },

  /**
   * Initializes persistent Supabase Realtime broadcast and change stream
   */
  initRealtime(currentUserId: string): () => void {
    activeRealtimeUserId = currentUserId;

    if (typeof window === 'undefined' || !isLiveSupabaseConfigured || !supabase) {
      return () => {};
    }

    realtimeSubscribersCount++;

    const cleanup = () => {
      realtimeSubscribersCount = Math.max(0, realtimeSubscribersCount - 1);
      if (realtimeSubscribersCount === 0) {
        if (foregroundPollTimer !== null) {
          window.clearInterval(foregroundPollTimer);
          foregroundPollTimer = null;
        }
        if (supabase && realtimeChannel) {
          try {
            supabase.removeChannel(realtimeChannel);
          } catch (e) {
            console.warn('Error unsubscribing realtime channel', e);
          }
          realtimeChannel = null;
          isChannelSubscribed = false;
        }
      }
    };

    if (foregroundPollTimer === null) {
      foregroundPollTimer = window.setInterval(() => {
        if (
          typeof document !== 'undefined' &&
          document.visibilityState === 'visible' &&
          activeRealtimeUserId
        ) {
          this.syncCloudNotifications(activeRealtimeUserId, true);
        }
      }, 25000);
    }

    if (!visibilityListenerAttached && typeof document !== 'undefined') {
      visibilityListenerAttached = true;
      const syncOnResume = () => {
        if (
          document.visibilityState === 'visible' &&
          activeRealtimeUserId &&
          Date.now() - lastVisibilitySyncAt > 4000
        ) {
          lastVisibilitySyncAt = Date.now();
          this.syncCloudNotifications(activeRealtimeUserId, true);
        }
      };
      document.addEventListener('visibilitychange', syncOnResume);
      window.addEventListener('focus', syncOnResume);
      window.addEventListener('online', syncOnResume);
    }

    if (realtimeChannel && isChannelSubscribed) {
      return cleanup;
    }

    try {
      realtimeChannel = supabase.channel('garden_notifications_stream');

      // 1. Listen for instant cross-device broadcast messages
      realtimeChannel.on('broadcast', { event: 'garden_notification' }, ({ payload }: any) => {
        if (!payload) return;
        const targetUserId = activeRealtimeUserId || currentUserId;
        if (payload.recipientId === targetUserId) {
          this.handleIncomingNotification(payload);
        }
      });

      // 2. Listen for Postgres INSERT / UPDATE / DELETE changes across all shared garden tables
      const handleDbChange = (table: string, row: any, eventType?: string) => {
        if (table === 'question_responses' && row?.question_id === PUSH_SUBSCRIPTION_QUESTION_ID) {
          return;
        }
        if (table === 'notes' && typeof window !== 'undefined') {
          window.dispatchEvent(new Event('garden-notes-updated'));
        }
        if (!row) return;
        const targetUserId = activeRealtimeUserId || currentUserId;
        const authorId = row.suggested_by || row.author_id || row.added_by || row.contributor_id || row.user_id;
        // For date confirmations or song reactions, partner updates YOUR own row — never drop those UPDATEs
        const isPartnerUpdateOnOwnItem =
          eventType === 'UPDATE' && (table === 'hangout_suggestions' || table === 'songs');
        if (eventType !== 'DELETE' && authorId === targetUserId && !isPartnerUpdateOnOwnItem) return;

        // Sync cloud notifications and alert immediately for genuine new/shared partner rows (or prune deletions)
        this.syncCloudNotifications(targetUserId, eventType !== 'DELETE');
      };

      realtimeChannel
        .on('postgres_changes', { event: '*', schema: 'public', table: 'hangout_suggestions' }, (p: any) =>
          handleDbChange('hangout_suggestions', p.new, p.eventType)
        )
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notes' }, (p: any) =>
          handleDbChange('notes', p.new, p.eventType)
        )
        .on('postgres_changes', { event: '*', schema: 'public', table: 'petal_notes' }, (p: any) =>
          handleDbChange('petal_notes', p.new, p.eventType)
        )
        .on('postgres_changes', { event: '*', schema: 'public', table: 'songs' }, (p: any) =>
          handleDbChange('songs', p.new, p.eventType)
        )
        .on('postgres_changes', { event: '*', schema: 'public', table: 'garden_memories' }, (p: any) =>
          handleDbChange('garden_memories', p.new, p.eventType)
        )
        .on('postgres_changes', { event: '*', schema: 'public', table: 'mood_entries' }, (p: any) =>
          handleDbChange('mood_entries', p.new, p.eventType)
        )
        .on('postgres_changes', { event: '*', schema: 'public', table: 'recommendations' }, (p: any) =>
          handleDbChange('recommendations', p.new, p.eventType)
        )
        .on('postgres_changes', { event: '*', schema: 'public', table: 'time_capsules' }, (p: any) =>
          handleDbChange('time_capsules', p.new, p.eventType)
        )
        .on('postgres_changes', { event: '*', schema: 'public', table: 'question_responses' }, (p: any) =>
          handleDbChange('question_responses', p.new, p.eventType)
        );

      realtimeChannel.subscribe((status: string) => {
        if (status === 'SUBSCRIBED') {
          isChannelSubscribed = true;
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          isChannelSubscribed = false;
        }
      });

      return cleanup;
    } catch (err) {
      console.warn('Realtime subscription initialization error', err);
      return cleanup;
    }
  },

  /**
   * Handles incoming notification received over the wire
   */
  handleIncomingNotification(notif: GardenNotification): void {
    if (!isRelevantNotification(notif)) return;
    const all = loadNotifications();
    const readIds = getReadNotificationIds(notif.recipientId);

    // Check duplicate by id
    const exists = all.some((n) => n.id === notif.id);

    // Check duplicate by content fingerprint to prevent broadcast vs db echo
    const normMsg = (notif.message || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 45);
    const normTitle = (notif.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 25);
    const fingerprint = `${notif.type || ''}-${notif.senderId || ''}-${notif.recipientId || ''}-${normTitle}-${normMsg}`;
    const hasDuplicateContent = all.some((n) => {
      const m = (n.message || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 45);
      const t = (n.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 25);
      return `${n.type || ''}-${n.senderId || ''}-${n.recipientId || ''}-${t}-${m}` === fingerprint;
    });

    if (!exists && !hasDuplicateContent) {
      const entry: GardenNotification = {
        ...notif,
        isRead: readIds.has(notif.id) ? true : Boolean(notif.isRead),
      };
      all.unshift(entry);
      const deduped = deduplicateNotifications(all);
      if (deduped.length > 100) deduped.length = 100;
      saveNotifications(deduped);
      markNotificationAlerted(entry.id, entry.recipientId);
      if (typeof window !== 'undefined' && entry.recipientId) {
        try {
          sessionStorage.setItem(`pt_sys_alerted_${entry.recipientId}_${entry.id}`, 'true');
        } catch {
          // ignore session storage limits
        }
      }

      // Play crisp incoming chime & trigger live toast + OS banner
      try {
        soundEngine.playMessagePop();
      } catch {
        // Audio autoplay policy fallback
      }

      // Trigger in-app live toast pop
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('garden-toast-notification', { detail: entry }));
      }

      // Trigger browser/system banner if permitted
      triggerSystemNotification(notif.title, notif.message, notif.targetTab, notif.id);

      this.notifyListeners();
    }
  },

  /**
   * Synchronizes recent partner activities from Supabase into notifications
   * (Ensures offline / missed notifications are never lost!)
   */
  async syncCloudNotifications(userId: string, triggerAlertsForFresh = false): Promise<void> {
    if (typeof window === 'undefined' || !isLiveSupabaseConfigured || !supabase) return;

    const existingPromise = inFlightCloudSyncs.get(userId);
    if (existingPromise) {
      return existingPromise;
    }

    const lastSyncedAt = lastCloudSyncByUser.get(userId) || 0;
    if (!triggerAlertsForFresh && Date.now() - lastSyncedAt < 3000) {
      return;
    }

    const client = supabase;
    const task = (async () => {
      try {
        const partner = userId === DEFAULT_PROFILES.noella.id ? DEFAULT_PROFILES.solomon : DEFAULT_PROFILES.noella;
        const partnerName = cleanDisplayName(partner.displayName);

        // Query lightweight partner activity metadata across all shared tables (never pull image/audio/file blobs here)
        const [hangouts, notes, petals, songs, ownSongsWithReaction, memories, moods, shelf, capsules, questions, santaRows, ch3Rows] = await Promise.all([
          client
            .from('hangout_suggestions')
            .select('id, created_at, title, date, status, suggested_by')
            .order('created_at', { ascending: false })
            .limit(20),
          client
            .from('notes')
            .select('id, created_at, title, body, author_id')
            .neq('author_id', userId)
            .eq('is_shared', true)
            .order('created_at', { ascending: false })
            .limit(15),
          client
            .from('petal_notes')
            .select('id, created_at, body, author_id')
            .neq('author_id', userId)
            .eq('is_shared', true)
            .order('created_at', { ascending: false })
            .limit(15),
          client
            .from('songs')
            .select('id, created_at, title, artist, added_by')
            .neq('added_by', userId)
            .eq('is_shared', true)
            .order('created_at', { ascending: false })
            .limit(15),
          client
            .from('songs')
            .select('id, created_at, title, artist, added_by, reaction')
            .eq('added_by', userId)
            .eq('is_shared', true)
            .not('reaction', 'is', null)
            .order('created_at', { ascending: false })
            .limit(15),
          client
            .from('garden_memories')
            .select('id, created_at, title, contributor_id')
            .neq('contributor_id', userId)
            .eq('is_shared', true)
            .order('created_at', { ascending: false })
            .limit(15),
          client
            .from('mood_entries')
            .select('id, created_at, mood_label, note, user_id')
            .neq('user_id', userId)
            .eq('is_shared', true)
            .order('created_at', { ascending: false })
            .limit(15),
          client
            .from('recommendations')
            .select('id, created_at, title, contributor_id')
            .neq('contributor_id', userId)
            .eq('is_shared', true)
            .order('created_at', { ascending: false })
            .limit(15),
          client
            .from('time_capsules')
            .select('id, created_at, title, unlock_date, author_id')
            .neq('author_id', userId)
            .eq('is_shared', true)
            .order('created_at', { ascending: false })
            .limit(10),
          client
            .from('question_responses')
            .select('id, created_at, question_id, response, user_id')
            .neq('user_id', userId)
            .eq('is_shared', true)
            .order('created_at', { ascending: false })
            .limit(50),
          client
            .from('question_responses')
            .select('id, created_at, question_id, response, user_id')
            .in('question_id', ['__garden_secret_santa_gift__', '__garden_secret_santa_wish__'])
            .order('created_at', { ascending: false })
            .limit(60),
          client
            .from('question_responses')
            .select('id, created_at, question_id, response, user_id')
            .in('question_id', [
              '__garden_ch3_firsts__',
              '__garden_ch3_voices__',
              '__garden_ch3_thisthat__',
              '__garden_ch3_qna__',
            ])
            .order('created_at', { ascending: false })
            .limit(80),
        ]);

      const cloudNotifs: GardenNotification[] = [];
      const readIds = getReadNotificationIds(userId);
      const clearedAt = getClearedAt(userId);
      const deletedIds = getDeletedNotificationIds(userId);
      const preExisting = loadNotifications();
      const preExistingById = new Map(preExisting.map((n) => [n.id, n]));

      const shouldInclude = (id: string, createdAt: string, entityId?: string, title?: string) => {
        if (deletedIds.has(id)) return false;
        if (clearedAt > 0 && new Date(createdAt).getTime() <= clearedAt) return false;
        return isRelevantNotification({ id, createdAt, entityId, title });
      };

      // 1. Hangouts / Date Proposals & Partner Confirmations
      if (hangouts.data) {
        for (const h of hangouts.data) {
          if (h.id?.startsWith('hang-verify-') || h.id?.startsWith('seed-')) continue;
          if (h.suggested_by === userId) {
            if (h.status === 'confirmed') {
              const confirmId = `notif-date-confirmed-${h.id}`;
              const confirmCreatedAt =
                preExistingById.get(confirmId)?.createdAt || new Date().toISOString();
              if (shouldInclude(confirmId, confirmCreatedAt, h.id, 'Date Confirmed')) {
                cloudNotifs.push({
                  id: confirmId,
                  type: 'date',
                  title: 'Date Confirmed',
                  message: `${h.title}${h.date ? ` · ${h.date}` : ''}`,
                  targetTab: 'time',
                  senderId: partner.id,
                  senderName: partnerName,
                  recipientId: userId,
                  isRead: readIds.has(confirmId),
                  createdAt: confirmCreatedAt,
                  isPrivate: false,
                  entityId: h.id,
                });
              }
            }
            continue;
          }
          const id = `notif-date-${h.id}`;
          if (!shouldInclude(id, h.created_at, h.id, h.title)) continue;
          cloudNotifs.push({
            id,
            type: 'date',
            title: 'Date Idea',
            message: `${h.title}${h.date ? ` · ${h.date}` : ''}`,
            targetTab: 'time',
            senderId: h.suggested_by,
            senderName: partnerName,
            recipientId: userId,
            isRead: readIds.has(id),
            createdAt: h.created_at,
            isPrivate: false,
            entityId: h.id,
          });
        }
      }

      // 2. Letters
      if (notes.data) {
        for (const n of notes.data) {
          const id = `notif-letter-${n.id}`;
          if (!shouldInclude(id, n.created_at)) continue;
          const preview = n.title || (n.body ? `${n.body.slice(0, 50)}${n.body.length > 50 ? '...' : ''}` : 'A quiet note from the heart');
          cloudNotifs.push({
            id,
            type: 'letter',
            title: 'New Love Letter',
            message: preview,
            targetTab: 'letters',
            senderId: n.author_id,
            senderName: partnerName,
            recipientId: userId,
            isRead: readIds.has(id),
            createdAt: n.created_at,
            isPrivate: false,
            entityId: n.id,
          });
        }
      }

      // 3. Petal Notes
      if (petals.data) {
        for (const p of petals.data) {
          const id = `notif-petal-${p.id}`;
          if (!shouldInclude(id, p.created_at)) continue;
          cloudNotifs.push({
            id,
            type: 'petal',
            title: 'New Petal Note',
            message: `${p.body.slice(0, 65)}${p.body.length > 65 ? '...' : ''}`,
            targetTab: 'petals',
            senderId: p.author_id,
            senderName: partnerName,
            recipientId: userId,
            isRead: readIds.has(id),
            createdAt: p.created_at,
            isPrivate: false,
            entityId: p.id,
          });
        }
      }

      // 4. Songs / Music (partner additions + partner love reactions on user's songs)
      if (songs.data) {
        for (const s of songs.data) {
          const id = `notif-song-${s.id}`;
          if (!shouldInclude(id, s.created_at)) continue;
          cloudNotifs.push({
            id,
            type: 'song',
            title: 'Shared a Song',
            message: `${s.title}${s.artist ? ` — ${s.artist}` : ''}`,
            targetTab: 'sound',
            senderId: s.added_by,
            senderName: partnerName,
            recipientId: userId,
            isRead: readIds.has(id),
            createdAt: s.created_at,
            isPrivate: false,
            entityId: s.id,
          });
        }
      }

      if (ownSongsWithReaction.data) {
        const nowSongMs = Date.now();
        for (const s of ownSongsWithReaction.data) {
          const reactionText = String(s.reaction || '');
          if (!reactionText || !/(love|💖|❤️|heartfelt)/i.test(reactionText)) continue;
          const songCreatedMs = new Date(s.created_at).getTime();
          if (Number.isFinite(songCreatedMs) && nowSongMs - songCreatedMs > 72 * 60 * 60 * 1000) continue;
          const reactionSlug = reactionText.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16) || 'loved';
          const reactionId = `notif-like-song-reaction-${s.id}-${reactionSlug}`;
          const reactionCreatedAt =
            preExistingById.get(reactionId)?.createdAt || new Date().toISOString();
          if (!shouldInclude(reactionId, reactionCreatedAt, s.id, 'Loved Your Song')) continue;
          cloudNotifs.push({
            id: reactionId,
            type: 'song',
            title: 'Loved Your Song',
            message: `${s.title}${s.artist ? ` — ${s.artist}` : ''}`,
            targetTab: 'sound',
            senderId: partner.id,
            senderName: partnerName,
            recipientId: userId,
            isRead: readIds.has(reactionId),
            createdAt: reactionCreatedAt,
            isPrivate: false,
            entityId: s.id,
          });
        }
      }

      // 5. Memories (cap cloud backfill to newest 5 relevant items so multi-photo uploads sync reliably without historical floods)
      if (memories.data) {
        for (const m of memories.data.slice(0, 5)) {
          const id = `notif-memory-${m.id}`;
          if (!shouldInclude(id, m.created_at, m.id, m.title)) continue;
          cloudNotifs.push({
            id,
            type: 'memory',
            title: 'New Garden Memory',
            message: m.title,
            targetTab: 'archive',
            senderId: m.contributor_id,
            senderName: partnerName,
            recipientId: userId,
            isRead: readIds.has(id),
            createdAt: m.created_at,
            isPrivate: false,
            entityId: m.id,
          });
        }
      }

      // 6. Moods
      if (moods.data) {
        for (const md of moods.data) {
          const id = `notif-mood-${md.id}`;
          if (!shouldInclude(id, md.created_at)) continue;
          cloudNotifs.push({
            id,
            type: 'mood',
            title: 'Mood Check-In',
            message: `Feeling ${md.mood_label}${md.note ? ` · ${md.note}` : ''}`,
            targetTab: 'moods',
            senderId: md.user_id,
            senderName: partnerName,
            recipientId: userId,
            isRead: readIds.has(id),
            createdAt: md.created_at,
            isPrivate: false,
            entityId: md.id,
          });
        }
      }

      // 7. Shelf
      if (shelf.data) {
        for (const sh of shelf.data) {
          const id = `notif-shelf-${sh.id}`;
          if (!shouldInclude(id, sh.created_at)) continue;
          cloudNotifs.push({
            id,
            type: 'shelf',
            title: 'Added to Our Shelf',
            message: sh.title,
            targetTab: 'shelf',
            senderId: sh.contributor_id,
            senderName: partnerName,
            recipientId: userId,
            isRead: readIds.has(id),
            createdAt: sh.created_at,
            isPrivate: false,
            entityId: sh.id,
          });
        }
      }

      // 8. Time Capsules
      if (capsules.data) {
        for (const cap of capsules.data) {
          const id = `notif-letter-${cap.id}`;
          if (!shouldInclude(id, cap.created_at)) continue;
          const openDateStr = cap.unlock_date ? new Date(cap.unlock_date).toLocaleDateString() : '';
          cloudNotifs.push({
            id,
            type: 'letter',
            title: 'New Time Capsule',
            message: openDateStr ? `Opens on ${openDateStr}` : cap.title,
            targetTab: 'capsule',
            senderId: cap.author_id,
            senderName: partnerName,
            recipientId: userId,
            isRead: readIds.has(id),
            createdAt: cap.created_at,
            isPrivate: false,
            entityId: cap.id,
          });
        }
      }

      // 9. Little Questions Answers & Cloud-Persisted Likes/Reactions
      if (questions.data) {
        const kindToType: Record<string, GardenNotification['type']> = {
          memory: 'memory',
          letter: 'letter',
          petal: 'petal',
          flower: 'petal',
          shelf: 'shelf',
          date: 'date',
          mood: 'mood',
          question: 'letter',
          capsule: 'letter',
          song: 'song',
        };
        const kindToLabel: Record<string, string> = {
          memory: 'Photo',
          letter: 'Letter',
          petal: 'Petal Note',
          flower: 'Flower Note',
          shelf: 'Exchange Gem',
          date: 'Date Idea',
          mood: 'Mood',
          question: 'Answer',
          capsule: 'Time Capsule',
          song: 'Song',
        };

        for (const q of questions.data) {
          if (q.question_id === '__garden_like__' || q.question_id === '__garden_react__') {
            try {
              const payload = JSON.parse(q.response || '{}');
              if (payload.recipientId && payload.recipientId !== userId) continue;
              const kind = String(payload.kind || 'memory');
              const entityId = String(payload.entityId || q.id);
              const label = kindToLabel[kind] || 'Memory';
              const notifType = kindToType[kind] || 'memory';
              const title = payload.reaction ? `Reacted to Your ${label}` : `Loved Your ${label}`;
              const cleanTitle = String(payload.title || label);
              const message = payload.reaction ? `${cleanTitle} · ${payload.reaction}` : cleanTitle;
              const likeId =
                typeof payload.notifId === 'string' && payload.notifId.length > 0
                  ? payload.notifId
                  : `notif-like-${notifType}-${entityId}`;
              const createdAt = String(payload.updatedAt || q.created_at);
              if (!shouldInclude(likeId, createdAt, entityId, title)) continue;
              cloudNotifs.push({
                id: likeId,
                type: notifType,
                title,
                message,
                targetTab: String(payload.targetTab || 'archive'),
                senderId: q.user_id,
                senderName: cleanDisplayName(String(payload.senderName || partnerName)),
                recipientId: userId,
                isRead: readIds.has(likeId),
                createdAt,
                isPrivate: false,
                entityId,
              });
            } catch {
              // Ignore malformed cloud like payload
            }
            continue;
          }

          if (q.question_id === '__garden_ch2_bottle__') {
            try {
              const payload = JSON.parse(q.response || '{}');
              const noteId = String(payload.id || q.id);
              const notifId = `notif-ch2-bottle-${noteId}`;
              const createdAt = String(payload.createdAt || q.created_at);
              if (!shouldInclude(notifId, createdAt, noteId)) continue;
              cloudNotifs.push({
                id: notifId,
                type: 'petal',
                title: 'Message in a Bottle 🍾',
                message: String(payload.message || '').slice(0, 72),
                targetTab: 'shoreline-bottle',
                senderId: q.user_id,
                senderName: cleanDisplayName(String(payload.authorName || partnerName)),
                recipientId: userId,
                isRead: readIds.has(notifId),
                createdAt,
                isPrivate: false,
                entityId: noteId,
              });
            } catch {
              // ignore malformed bottle note payload
            }
            continue;
          }

          if (q.question_id === '__garden_ch2_pass__') {
            try {
              const payload = JSON.parse(q.response || '{}');
              const passId = String(payload.passId || q.id);
              const notifId = `notif-ch2-pass-${passId}-${payload.updatedAt || q.created_at}`;
              const createdAt = String(payload.updatedAt || q.created_at);
              if (!shouldInclude(notifId, createdAt, passId)) continue;
              cloudNotifs.push({
                id: notifId,
                type: 'petal',
                title:
                  payload.status === 'fulfilled'
                    ? 'Chapter 2 Pass Fulfilled ✓'
                    : 'Chapter 2 Pass Claimed ✨',
                message: `${String(payload.perkTitle || 'Pass')}${payload.note ? ` · ${payload.note}` : ''}`,
                targetTab: 'ch2-passes',
                senderId: q.user_id,
                senderName: cleanDisplayName(String(payload.claimedByName || partnerName)),
                recipientId: userId,
                isRead: readIds.has(notifId),
                createdAt,
                isPrivate: false,
                entityId: `ch2-pass-${passId}`,
              });
            } catch {
              // ignore malformed pass payload
            }
            continue;
          }

          if (q.question_id?.startsWith('__garden_')) continue;

          const id = `notif-letter-${q.id}`;
          if (!shouldInclude(id, q.created_at)) continue;
          const ans = q.response || '';
          cloudNotifs.push({
            id,
            type: 'letter',
            title: 'Answered a Question',
            message: `${ans.slice(0, 60)}${ans.length > 60 ? '...' : ''}`,
            targetTab: 'questions',
            senderId: q.user_id,
            senderName: partnerName,
            recipientId: userId,
            isRead: readIds.has(id),
            createdAt: q.created_at,
            isPrivate: false,
            entityId: q.id,
          });
        }
      }

      // 10. Secret Santa Gifts, Unwraps, Reactions & Wishlists
      const myUsername = userId === DEFAULT_PROFILES.noella.id ? 'noella' : 'solomon';
      const liveSantaGiftIds = new Set<string>();
      const santaChristmasMs = Date.parse('2026-12-25T00:00:00+03:00');
      if (santaRows.data) {
        for (const sRow of santaRows.data) {
          try {
            const payload = JSON.parse(sRow.response || '{}');
            if (sRow.question_id === '__garden_secret_santa_gift__' && payload.message) {
              const giftId = String(payload.id || sRow.id);
              liveSantaGiftIds.add(giftId);

              // A) Sealed box waiting for current user
              if (payload.recipientUsername === myUsername && !payload.unwrappedAt) {
                const sealedId = `notif-santa-sealed-${giftId}`;
                const createdAt = String(payload.createdAt || sRow.created_at);
                const isChristmasLocked =
                  payload.revealMode === 'christmas' && Date.now() < santaChristmasMs;
                const title = isChristmasLocked
                  ? 'Christmas Box Held Till Dec 25 🎄'
                  : 'Secret Santa Box Waiting 🎁';
                if (shouldInclude(sealedId, createdAt, giftId, title)) {
                  cloudNotifs.push({
                    id: sealedId,
                    type: 'petal',
                    title,
                    message: `${String(payload.title || 'Secret Santa Box')} · Hint: "${String(payload.clue || '')}"`,
                    targetTab: 'secret-santa',
                    senderId: String(payload.senderId || partner.id),
                    senderName: 'Secret Santa 🎅',
                    recipientId: userId,
                    isRead: readIds.has(sealedId),
                    createdAt,
                    isPrivate: false,
                    entityId: giftId,
                  });
                }
              }

              // B) Partner unwrapped or reacted to YOUR gift
              if (payload.senderId === userId && payload.unwrappedAt) {
                const hasReaction = Boolean(payload.reactionEmoji);
                const reactSlug = hasReaction
                  ? String(payload.reactionEmoji).codePointAt(0)?.toString(16) || 'react'
                  : 'open';
                const notifId = hasReaction
                  ? `notif-santa-react-${giftId}-${reactSlug}`
                  : `notif-santa-open-${giftId}`;
                const title = hasReaction
                  ? `Secret Santa Reaction ${payload.reactionEmoji}`
                  : 'Secret Santa Unwrapped! 🎉';
                const updatedAt = String(payload.updatedAt || payload.unwrappedAt || sRow.created_at);
                if (shouldInclude(notifId, updatedAt, giftId, title)) {
                  cloudNotifs.push({
                    id: notifId,
                    type: 'petal',
                    title,
                    message: `${String(payload.title || 'Secret Santa Surprise')}${
                      payload.thankYouNote ? ` · “${payload.thankYouNote}”` : ''
                    }`,
                    targetTab: 'secret-santa',
                    senderId: partner.id,
                    senderName: partnerName,
                    recipientId: userId,
                    isRead: readIds.has(notifId),
                    createdAt: updatedAt,
                    isPrivate: false,
                    entityId: giftId,
                  });
                }
              }
            } else if (
              sRow.question_id === '__garden_secret_santa_wish__' &&
              Array.isArray(payload.hints) &&
              payload.hints.length > 0 &&
              payload.userId !== userId
            ) {
              const updatedAt = String(payload.updatedAt || sRow.created_at);
              const wishNotifId = `notif-santa-wish-${payload.userId}-${updatedAt}`;
              if (shouldInclude(wishNotifId, updatedAt, sRow.id)) {
                cloudNotifs.push({
                  id: wishNotifId,
                  type: 'petal',
                  title: 'Secret Santa Wishlist Updated 🎄',
                  message: String(payload.hints[0]),
                  targetTab: 'secret-santa',
                  senderId: partner.id,
                  senderName: partnerName,
                  recipientId: userId,
                  isRead: readIds.has(wishNotifId),
                  createdAt: updatedAt,
                  isPrivate: false,
                  entityId: sRow.id,
                });
              }
            }
          } catch {
            // ignore malformed Secret Santa row
          }
        }
      }

      // 11. Chapter 3 (First Light 2027) Shared Plans & Voice Exchange (gated until Jan 1 2027 EAT)
      const liveCh3Ids = new Set<string>();
      const ch3UnlockedNow = Date.now() >= Date.parse('2027-01-01T00:00:00+03:00');
      if (ch3Rows.data) {
        for (const cRow of ch3Rows.data) {
          try {
            const payload = JSON.parse(cRow.response || '{}');
            const entryId = String(payload.id || cRow.id);
            liveCh3Ids.add(entryId);
            if (!ch3UnlockedNow) continue;

            if (cRow.question_id === '__garden_ch3_firsts__' && payload.title) {
              if (payload.authorId !== userId) {
                const notifId = `notif-ch3-plan-${entryId}`;
                const createdAt = String(payload.createdAt || cRow.created_at);
                if (shouldInclude(notifId, createdAt, entryId)) {
                  cloudNotifs.push({
                    id: notifId,
                    type: 'date',
                    title: 'Added to 2027 Firsts ✨',
                    message: String(payload.title),
                    targetTab: 'first-light-plans',
                    senderId: String(payload.authorId || partner.id),
                    senderName: cleanDisplayName(String(payload.authorName || partnerName)),
                    recipientId: userId,
                    isRead: readIds.has(notifId),
                    createdAt,
                    isPrivate: false,
                    entityId: entryId,
                  });
                }
              }
              if (payload.completed && payload.completedById && payload.completedById !== userId) {
                const doneAt = String(payload.completedAt || payload.updatedAt || cRow.created_at);
                const doneNotifId = `notif-ch3-done-${entryId}-${doneAt}`;
                if (shouldInclude(doneNotifId, doneAt, entryId)) {
                  cloudNotifs.push({
                    id: doneNotifId,
                    type: 'date',
                    title: '2027 First Completed! ✨',
                    message: `${cleanDisplayName(String(payload.completedByName || partnerName))} ticked off "${String(payload.title)}"`,
                    targetTab: 'first-light-plans',
                    senderId: String(payload.completedById),
                    senderName: cleanDisplayName(String(payload.completedByName || partnerName)),
                    recipientId: userId,
                    isRead: readIds.has(doneNotifId),
                    createdAt: doneAt,
                    isPrivate: false,
                    entityId: entryId,
                  });
                }
              }
            } else if (
              cRow.question_id === '__garden_ch3_voices__' &&
              payload.authorId !== userId
            ) {
              const voiceNotifId = `notif-ch3-voice-${entryId}`;
              const createdAt = String(payload.createdAt || cRow.created_at);
              if (shouldInclude(voiceNotifId, createdAt, entryId)) {
                cloudNotifs.push({
                  id: voiceNotifId,
                  type: 'song',
                  title: 'New Year Voice Note 🎙️',
                  message: `${String(payload.title || '2027 Voice Note')}${
                    payload.voiceDuration ? ` (${payload.voiceDuration}s)` : ''
                  }`,
                  targetTab: 'first-light-voices',
                  senderId: String(payload.authorId || partner.id),
                  senderName: cleanDisplayName(String(payload.authorName || partnerName)),
                  recipientId: userId,
                  isRead: readIds.has(voiceNotifId),
                  createdAt,
                  isPrivate: false,
                  entityId: entryId,
                });
              }
            } else if (
              cRow.question_id === '__garden_ch3_thisthat__' &&
              payload.userId !== userId &&
              payload.promptId
            ) {
              const updatedAt = String(payload.updatedAt || cRow.created_at);
              const totNotifId = `notif-ch3-tot-${payload.promptId}-${payload.userId}-${updatedAt}`;
              if (shouldInclude(totNotifId, updatedAt, cRow.id)) {
                cloudNotifs.push({
                  id: totNotifId,
                  type: 'petal',
                  title: 'This or That Picked ✨',
                  message: `${cleanDisplayName(String(payload.userName || partnerName))} locked in a choice — tap to match & reveal!`,
                  targetTab: 'first-light-games',
                  senderId: String(payload.userId || partner.id),
                  senderName: cleanDisplayName(String(payload.userName || partnerName)),
                  recipientId: userId,
                  isRead: readIds.has(totNotifId),
                  createdAt: updatedAt,
                  isPrivate: false,
                  entityId: cRow.id,
                });
              }
            } else if (
              cRow.question_id === '__garden_ch3_qna__' &&
              payload.userId !== userId &&
              payload.questionId
            ) {
              const updatedAt = String(payload.updatedAt || cRow.created_at);
              const qnaNotifId = `notif-ch3-qna-${payload.questionId}-${payload.userId}-${updatedAt}`;
              if (shouldInclude(qnaNotifId, updatedAt, cRow.id)) {
                cloudNotifs.push({
                  id: qnaNotifId,
                  type: 'letter',
                  title: 'Answered a 2027 Question 💬',
                  message: `${cleanDisplayName(String(payload.userName || partnerName))} sealed an answer — reply to reveal both together!`,
                  targetTab: 'first-light-games',
                  senderId: String(payload.userId || partner.id),
                  senderName: cleanDisplayName(String(payload.userName || partnerName)),
                  recipientId: userId,
                  isRead: readIds.has(qnaNotifId),
                  createdAt: updatedAt,
                  isPrivate: false,
                  entityId: cRow.id,
                });
              }
            }
          } catch {
            // ignore malformed Chapter 3 payload
          }
        }
      }

      // Prune stale partner letter, song, or memory notifications when those source rows are deleted
      const liveLetterEntityIds = new Set<string>([
        ...(notes.data || []).map((n: any) => n.id),
        ...(capsules.data || []).map((c: any) => c.id),
        ...(questions.data || [])
          .filter((q: any) => !String(q.question_id || '').startsWith('__garden_'))
          .map((q: any) => q.id),
      ]);
      const liveSongEntityIds = new Set<string>([
        ...(songs.data || []).map((s: any) => s.id),
        ...(ownSongsWithReaction.data || []).map((s: any) => s.id),
      ]);
      const liveMemoryEntityIds = new Set<string>((memories.data || []).map((m: any) => m.id));
      const canPruneDeletedLetters = !notes.error && !capsules.error && !questions.error;
      const canPruneDeletedSongs = !songs.error && !ownSongsWithReaction.error;
      const canPruneDeletedMemories = !memories.error;
      const canPruneDeletedSanta = !santaRows.error;
      const canPruneDeletedCh3 = !ch3Rows.error;

      // Merge cloud notifications with local ones and deduplicate
      const existing = preExisting.filter((n) => {
        if (
          n.entityId &&
          n.id &&
          (
            (canPruneDeletedLetters &&
              n.recipientId === userId &&
              n.senderId !== userId &&
              n.type === 'letter' &&
              n.id.startsWith('notif-letter-') &&
              !liveLetterEntityIds.has(n.entityId)) ||
            (canPruneDeletedSongs &&
              n.id.startsWith('notif-song-') &&
              !liveSongEntityIds.has(n.entityId)) ||
            (canPruneDeletedMemories &&
              n.id.startsWith('notif-memory-') &&
              !liveMemoryEntityIds.has(n.entityId)) ||
            (canPruneDeletedSanta &&
              n.entityId.startsWith('santa-gift-') &&
              !liveSantaGiftIds.has(n.entityId)) ||
            (canPruneDeletedCh3 &&
              (n.entityId.startsWith('ch3-plan-') || n.entityId.startsWith('ch3-voice-')) &&
              !liveCh3Ids.has(n.entityId)) ||
            [
              'song-1795782819402-i73b',
              'mem-1794420983599-qc3y',
              'mem-1794247710085-y0oj',
              'mem-1794148113928-hy9o',
              'mem-1793791572597-emdc',
            ].includes(n.entityId)
          )
        ) {
          return false;
        }
        return true;
      });
      const existingIds = new Set(existing.map((n) => n.id));
      const existingFingerprints = new Set(
        existing.map(
          (n) =>
            `${n.type || ''}-${n.senderId || ''}-${n.recipientId || ''}-${(n.title || '')
              .toLowerCase()
              .replace(/[^a-z0-9]/g, '')
              .slice(0, 25)}-${(n.message || '')
              .toLowerCase()
              .replace(/[^a-z0-9]/g, '')
              .slice(0, 45)}`
        )
      );

      const merged = curateNotifications(deduplicateNotifications([...cloudNotifs, ...existing]), Date.now(), 8);

      // Sort newest first
      merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      saveNotifications(merged);
      this.notifyListeners();

      // Also generate special-day (birthdays/holidays) and upcoming date reminders for the Bell
      try {
        const { data: activeDates } = await client
          .from('hangout_suggestions')
          .select('id, title, date, status, created_at')
          .order('created_at', { ascending: false })
          .limit(20);
        const mappedHangouts = (activeDates || []).map((d: any) => ({
          id: d.id,
          title: d.title,
          proposedDate: d.date,
          status: d.status,
          createdAt: d.created_at,
        }));
        const nextSignature = mappedHangouts
          .map((d: any) => `${d.id}:${d.status || ''}:${d.proposedDate || ''}:${d.title || ''}`)
          .join('|');
        if (
          typeof window !== 'undefined' &&
          lastSyncedHangoutSignature !== null &&
          nextSignature !== lastSyncedHangoutSignature
        ) {
          window.dispatchEvent(new Event('garden-hangouts-updated'));
        }
        lastSyncedHangoutSignature = nextSignature;
        this.syncSpecialDateReminders(userId, mappedHangouts);
      } catch {
        // Offline or network hiccup — local special-day reminders still work via widget
      }

      // Surface toast + OS banner for genuine unseen partner items (including items sent hours earlier while phone was closed)
      if (typeof window !== 'undefined' && cloudNotifs.length > 0) {
        const nowMs = Date.now();
        const alertedIds = getAlertedNotificationIds(userId);
        const unseenRecentWindowMs = 48 * 60 * 60 * 1000;

        const freshPartnerNotifs = cloudNotifs
          .filter((n) => {
            if (n.isRead || n.senderId === userId) return false;
            if (alertedIds.has(n.id)) return false;

            const fp = `${n.type || ''}-${n.senderId || ''}-${n.recipientId || ''}-${(n.title || '')
              .toLowerCase()
              .replace(/[^a-z0-9]/g, '')
              .slice(0, 25)}-${(n.message || '')
              .toLowerCase()
              .replace(/[^a-z0-9]/g, '')
              .slice(0, 45)}`;
            if (existingIds.has(n.id) || existingFingerprints.has(fp)) {
              return false;
            }

            const ageMs = nowMs - new Date(n.createdAt).getTime();
            const isWithin48Hours = Number.isFinite(ageMs) && ageMs >= -60000 && ageMs < unseenRecentWindowMs;
            if (triggerAlertsForFresh) return true;
            return isWithin48Hours;
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        if (freshPartnerNotifs.length > 0) {
          const newest = freshPartnerNotifs[0];
          const alertKey = `pt_sys_alerted_${userId}_${newest.id}`;
          if (!sessionStorage.getItem(alertKey)) {
            sessionStorage.setItem(alertKey, 'true');
            markNotificationAlerted(newest.id, userId);
            try {
              soundEngine.playMessagePop();
            } catch {
              // Audio autoplay policy fallback
            }
            window.dispatchEvent(new CustomEvent('garden-toast-notification', { detail: newest }));
            triggerSystemNotification(newest.title, newest.message, newest.targetTab, newest.id);
          }
        }
      }
      lastCloudSyncByUser.set(userId, Date.now());
    } catch (err) {
      console.warn('Syncing cloud notifications error:', err);
    } finally {
      inFlightCloudSyncs.delete(userId);
    }
    })();

    inFlightCloudSyncs.set(userId, task);
    return task;
  },

  sendNotification(params: {
    id?: string;
    type: 'letter' | 'petal' | 'song' | 'shelf' | 'memory' | 'date' | 'mood';
    title: string;
    message: string;
    targetTab: string;
    senderId: string;
    senderName: string;
    recipientId: string;
    isPrivate?: boolean;
    entityId?: string;
    isLike?: boolean;
  }): string {
    // If it's private, NEVER notify the partner!
    if (params.isPrivate) return '';

    // Use deterministic entity-based ID for content uploads, and unique ID for Loved/Reacted notifications
    // so liking or reacting to an existing photo/letter/song always delivers a fresh notification.
    const isLikeNotif =
      Boolean(params.isLike) ||
      params.title.includes('❤️') ||
      params.title.startsWith('Loved') ||
      params.title.startsWith('Reacted');
    const notifId = params.id
      ? params.id
      : isLikeNotif
      ? `notif-like-${params.type}-${params.entityId || 'item'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      : params.entityId
      ? `notif-${params.type}-${params.entityId}`
      : `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const notif: GardenNotification = {
      id: notifId,
      type: params.type,
      title: params.title,
      message: params.message,
      targetTab: params.targetTab,
      senderId: params.senderId,
      senderName: cleanDisplayName(params.senderName),
      recipientId: params.recipientId,
      isRead: false,
      createdAt: new Date().toISOString(),
      isPrivate: false,
      entityId: params.entityId,
    };

    const all = loadNotifications();
    const exists = all.some((n) => n.id === notif.id);
    if (!exists) {
      all.unshift(notif);
      const deduped = deduplicateNotifications(all);
      if (deduped.length > 100) deduped.length = 100;
      saveNotifications(deduped);
      this.notifyListeners();
    }

    // Broadcast across devices via Supabase Realtime channel
    if (typeof window !== 'undefined' && isLiveSupabaseConfigured && supabase) {
      try {
        const channel = realtimeChannel || supabase.channel('garden_notifications_stream');
        if (isChannelSubscribed && realtimeChannel) {
          channel
            .send({
              type: 'broadcast',
              event: 'garden_notification',
              payload: notif,
            })
            .catch((err: any) => {
              console.warn('Realtime notification broadcast error:', err);
            });
        } else if (typeof channel.httpSend === 'function') {
          channel.httpSend('garden_notification', notif).catch((err: any) => {
            console.warn('Realtime httpSend notification broadcast error:', err);
          });
        } else {
          channel
            .send({
              type: 'broadcast',
              event: 'garden_notification',
              payload: notif,
            })
            .catch((err: any) => {
              console.warn('Realtime notification broadcast error:', err);
            });
        }
      } catch (err) {
        console.warn('Failed to broadcast realtime notification:', err);
      }
    }

    // Play chime + show immediate in-app toast for sender too, across the entire app
    if (typeof window !== 'undefined') {
      try {
        soundEngine.playChime(659.25, 0.9, 0.05);
      } catch {
        // Audio autoplay policy fallback
      }
      window.dispatchEvent(new CustomEvent('garden-toast-notification', { detail: notif }));
    }

    // Only trigger OS/system notification on the sender's device for local/garden reminders;
    // partner recipients trigger their own OS banner on delivery in handleIncomingNotification / syncCloudNotifications,
    // plus background Web Push (works even when the partner's app is completely closed).
    if (notif.recipientId === notif.senderId || notif.senderId === 'garden') {
      triggerSystemNotification(params.title, params.message, params.targetTab, notif.id);
    } else if (typeof window !== 'undefined') {
      void sendRemoteWebPush({
        recipientId: notif.recipientId,
        senderId: notif.senderId,
        title: `${cleanDisplayName(params.senderName)} · ${params.title}`,
        message: params.message,
        targetTab: params.targetTab,
        tag: notif.id,
      });
    }
    return notifId;
  },

  enableAutoNotifications(): () => void {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return () => {};
    }

    const tryRequest = () => {
      if (Notification.permission === 'granted') {
        void ensurePushSubscription();
        return;
      }
      if (Notification.permission !== 'default') return;
      try {
        Notification.requestPermission()
          .then((perm) => {
            if (perm === 'granted') {
              void ensurePushSubscription(true);
            }
          })
          .catch(() => {});
      } catch {
        // ignore older signature failures
      }
    };

    tryRequest();

    const onFirstGesture = () => {
      tryRequest();
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
    };

    if (Notification.permission === 'default') {
      window.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
      window.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
    }

    return () => {
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
    };
  },

  markAsRead(id: string, userId?: string): void {
    const readIds = getReadNotificationIds(userId);
    readIds.add(id);
    saveReadNotificationIds(readIds, userId);

    const all = loadNotifications();
    const updated = all.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    saveNotifications(updated);
    this.notifyListeners();
  },

  markAllAsRead(userId: string): void {
    const all = loadNotifications();
    const readIds = getReadNotificationIds(userId);

    all.forEach((n) => {
      if (n.recipientId === userId) {
        readIds.add(n.id);
      }
    });
    saveReadNotificationIds(readIds, userId);

    const updated = all.map((n) => (n.recipientId === userId ? { ...n, isRead: true } : n));
    saveNotifications(updated);
    this.notifyListeners();
  },

  deleteNotification(id: string, userId: string): void {
    const deletedIds = getDeletedNotificationIds(userId);
    deletedIds.add(id);
    saveDeletedNotificationIds(deletedIds, userId);

    const all = loadNotifications();
    const remaining = all.filter((n) => !(n.id === id && n.recipientId === userId));
    saveNotifications(remaining);
    this.notifyListeners();
  },

  removeNotificationsForEntity(entityId: string): void {
    if (!entityId) return;
    const all = loadNotifications();
    const remaining = all.filter((n) => n.entityId !== entityId);
    if (remaining.length !== all.length) {
      saveNotifications(remaining);
      this.notifyListeners();
    }
  },

  clearAll(userId: string): void {
    setClearedAt(userId, Date.now());
    const all = loadNotifications();
    const remaining = all.filter((n) => n.recipientId !== userId);
    saveNotifications(remaining);
    this.notifyListeners();
  },

  clearRead(userId: string): void {
    const readIds = getReadNotificationIds(userId);
    const all = loadNotifications();
    const remaining = all.filter((n) => {
      if (n.recipientId !== userId) return true;
      return !n.isRead && !readIds.has(n.id);
    });
    saveNotifications(remaining);
    this.notifyListeners();
  },

  async requestPermission(): Promise<boolean> {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    try {
      const perm = await Notification.requestPermission();
      return perm === 'granted';
    } catch {
      return false;
    }
  },

  hasBrowserPermission(): boolean {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    return Notification.permission === 'granted';
  },

  /**
   * Generates warm reminders in the Bell & Toast for approaching special days (birthdays/holidays)
   * and confirmed/proposed dates within 36 hours or happening today (strictly skipping past rows like "6th nov").
   */
  syncSpecialDateReminders(
    userId: string,
    hangouts: Array<{
      id: string;
      title: string;
      proposedDate?: string;
      status?: string;
      createdAt?: string;
    }> = [],
    refNow: Date = new Date()
  ): void {
    if (typeof window === 'undefined' || !userId) return;

    const todayKey = `${refNow.getFullYear()}-${String(refNow.getMonth() + 1).padStart(2, '0')}-${String(
      refNow.getDate()
    ).padStart(2, '0')}`;
    const readIds = getReadNotificationIds(userId);
    const deletedIds = getDeletedNotificationIds(userId);
    const existing = loadNotifications();
    const existingIds = new Set(existing.map((n) => n.id));
    const additions: GardenNotification[] = [];
    const popupCandidates: GardenNotification[] = [];

    const enqueueReminder = (notif: GardenNotification, showToastAlert: boolean) => {
      if (deletedIds.has(notif.id) || existingIds.has(notif.id)) return;
      existingIds.add(notif.id);
      additions.push(notif);
      if (showToastAlert) {
        popupCandidates.push(notif);
      }
    };

    // 1. Birthdays & Special Occasions
    for (const c of getUpcomingCelebrations(refNow)) {
      const cleanCelebrationTitle = cleanDisplayName(c.title);
      const isTentativeNote = c.id === 'december-12';
      if (c.isToday) {
        enqueueReminder(
          {
            id: `rem-cel-${c.id}-${todayKey}`,
            type: 'date',
            title: isTentativeNote ? cleanCelebrationTitle : `Happy ${cleanCelebrationTitle}`,
            message: c.subtitle,
            targetTab: 'time',
            senderId: 'garden',
            senderName: isTentativeNote ? 'Gentle Note' : 'Special Day',
            recipientId: userId,
            isRead: readIds.has(`rem-cel-${c.id}-${todayKey}`),
            createdAt: refNow.toISOString(),
            isPrivate: false,
            entityId: c.id,
          },
          true
        );
      } else if (isTentativeNote) {
        continue;
      } else if (c.isTomorrow || c.daysUntil === 1) {
        enqueueReminder(
          {
            id: `rem-cel-eve-${c.id}-${todayKey}`,
            type: 'date',
            title: `${cleanCelebrationTitle} is Tomorrow`,
            message: `${c.formattedDate} · ready to celebrate together?`,
            targetTab: 'time',
            senderId: 'garden',
            senderName: 'Our Calendar',
            recipientId: userId,
            isRead: readIds.has(`rem-cel-eve-${c.id}-${todayKey}`),
            createdAt: refNow.toISOString(),
            isPrivate: false,
            entityId: c.id,
          },
          true
        );
      } else if (c.daysUntil <= 10) {
        const ymd = `${c.targetDate.getFullYear()}-${c.targetDate.getMonth() + 1}-${c.targetDate.getDate()}`;
        const id = `rem-cel-soon-${c.id}-${ymd}`;
        enqueueReminder(
          {
            id,
            type: 'date',
            title: `${cleanCelebrationTitle} in ${c.daysUntil} days`,
            message: `${c.formattedDate} · start planning something nice`,
            targetTab: 'time',
            senderId: 'garden',
            senderName: 'Our Calendar',
            recipientId: userId,
            isRead: readIds.has(id),
            createdAt: refNow.toISOString(),
            isPrivate: false,
            entityId: c.id,
          },
          false
        );
      }
    }

    // 2. Scheduled Dates (only alert automatically once a plan is interested/confirmed, not tentative proposals)
    for (const h of hangouts) {
      if (h.status !== 'confirmed' && h.status !== 'interested') continue;
      if (h.id?.startsWith('seed-')) continue;
      const timing = getHangoutTimingState(h.proposedDate, refNow, {
        title: h.title,
        createdAt: h.createdAt,
      });

      if (timing.phase === 'happening_now') {
        const id = `rem-date-now-${h.id}-${todayKey}`;
        enqueueReminder(
          {
            id,
            type: 'date',
            title: "Today's Date",
            message: `${h.title}${h.proposedDate ? ` · ${h.proposedDate}` : ''}`,
            targetTab: 'time',
            senderId: 'garden',
            senderName: 'Our Time',
            recipientId: userId,
            isRead: readIds.has(id),
            createdAt: refNow.toISOString(),
            isPrivate: false,
            entityId: h.id,
          },
          true
        );
      } else if (timing.phase === 'upcoming' && timing.diffMs > 0 && timing.diffMs <= 36 * 60 * 60 * 1000) {
        const hoursLeft = Math.max(1, Math.round(timing.diffMs / (60 * 60 * 1000)));
        const id = `rem-date-soon-${h.id}-${todayKey}`;
        enqueueReminder(
          {
            id,
            type: 'date',
            title: hoursLeft <= 12 ? 'Date Almost Here' : 'Date Coming Up',
            message: `${h.title} · in about ${hoursLeft}h`,
            targetTab: 'time',
            senderId: 'garden',
            senderName: 'Our Time',
            recipientId: userId,
            isRead: readIds.has(id),
            createdAt: refNow.toISOString(),
            isPrivate: false,
            entityId: h.id,
          },
          hoursLeft <= 18
        );
      }
    }

    if (additions.length > 0) {
      const merged = deduplicateNotifications([...additions, ...existing]);
      merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      if (merged.length > 100) merged.length = 100;
      saveNotifications(merged);
      this.notifyListeners();
    }

    if (popupCandidates.length > 0) {
      const first = popupCandidates[0];
      const guardKey = `pt_date_toast_${first.id}`;
      if (!sessionStorage.getItem(guardKey)) {
        sessionStorage.setItem(guardKey, 'true');
        window.dispatchEvent(new CustomEvent('garden-toast-notification', { detail: first }));
        triggerSystemNotification(first.title, first.message, first.targetTab, first.id);
      }
    }
  },
};
