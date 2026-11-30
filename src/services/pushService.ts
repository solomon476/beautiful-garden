import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
import { authService, AUTHORIZED_PROFILES } from './authService';
import {
  urlBase64ToUint8Array,
  uint8ArrayToUrlBase64,
  hashEndpoint,
} from '../utils/pushHelpers';

export { urlBase64ToUint8Array, uint8ArrayToUrlBase64, hashEndpoint };

export const PUSH_SUBSCRIPTION_QUESTION_ID = '__garden_push_sub__';

export type PushRegistrationStatus =
  | 'subscribed'
  | 'unauthenticated'
  | 'unsupported'
  | 'ios_install_required'
  | 'permission_default'
  | 'denied'
  | 'unconfigured'
  | 'error';

export function isIosNonStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const navStandalone = Boolean((navigator as { standalone?: boolean }).standalone);
  const displayStandalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  return !navStandalone && !displayStandalone;
}

let cachedVapidPublicKey: string | null = null;
let lastSyncedSubscriptionKey: string | null = null;
let inFlightSubscribe: Promise<PushRegistrationStatus> | null = null;

export async function fetchVapidPublicKey(): Promise<string | null> {
  if (cachedVapidPublicKey) return cachedVapidPublicKey;

  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
  const envKey = (metaEnv?.VITE_VAPID_PUBLIC_KEY || '').trim();
  if (envKey) {
    cachedVapidPublicKey = envKey;
    return envKey;
  }

  if (typeof window === 'undefined') return null;

  try {
    const res = await fetch('/api/push', { method: 'GET', cache: 'no-store' });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) return null;
    const data = (await res.json()) as { configured?: boolean; publicKey?: string | null };
    if (data?.configured && data.publicKey) {
      cachedVapidPublicKey = data.publicKey;
      return data.publicKey;
    }
    return null;
  } catch {
    return null;
  }
}

export async function getPushStatusSummary(): Promise<PushRegistrationStatus> {
  if (typeof window === 'undefined') return 'unsupported';
  if (isIosNonStandalone()) return 'ios_install_required';
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return 'unsupported';
  }
  if (!authService.isAuthenticated()) return 'unauthenticated';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission === 'default') return 'permission_default';

  const key = await fetchVapidPublicKey();
  if (!key) return 'unconfigured';

  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    return sub ? 'subscribed' : 'permission_default';
  } catch {
    return 'error';
  }
}

export async function ensurePushSubscription(force = false): Promise<PushRegistrationStatus> {
  if (inFlightSubscribe && !force) return inFlightSubscribe;

  const run = async (): Promise<PushRegistrationStatus> => {
    if (typeof window === 'undefined') return 'unsupported';
    if (isIosNonStandalone()) return 'ios_install_required';
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      return 'unsupported';
    }
    if (!authService.isAuthenticated()) return 'unauthenticated';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission !== 'granted') return 'permission_default';
    if (!isLiveSupabaseConfigured || !supabase) return 'unconfigured';

    const activeUser = authService.getAuthenticatedUser();
    if (!activeUser) return 'unauthenticated';

    const vapidPublicKey = await fetchVapidPublicKey();
    if (!vapidPublicKey) return 'unconfigured';

    try {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Service worker not ready')), 4000)
        ),
      ]);

      let sub = await reg.pushManager.getSubscription();

      // Re-subscribe cleanly if VAPID key changed
      if (sub?.options?.applicationServerKey) {
        const currentKey = uint8ArrayToUrlBase64(sub.options.applicationServerKey);
        if (currentKey && currentKey !== vapidPublicKey) {
          await sub.unsubscribe().catch(() => {});
          sub = null;
        }
      }

      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const endpointHash = hashEndpoint(sub.endpoint);
      const syncCacheKey = `${activeUser.id}:${endpointHash}`;
      if (!force && lastSyncedSubscriptionKey === syncCacheKey) {
        return 'subscribed';
      }

      const subJson = sub.toJSON();
      const rowId = `push-${activeUser.id}-${endpointHash}`;
      const otherUserId =
        activeUser.id === AUTHORIZED_PROFILES.noella.id
          ? AUTHORIZED_PROFILES.solomon.id
          : AUTHORIZED_PROFILES.noella.id;
      const otherRowId = `push-${otherUserId}-${endpointHash}`;

      // Remove stale subscription row if this same browser was previously logged in as the other user
      await supabase
        .from('question_responses')
        .delete()
        .eq('id', otherRowId)
        .eq('question_id', PUSH_SUBSCRIPTION_QUESTION_ID);

      const { error } = await supabase.from('question_responses').upsert({
        id: rowId,
        question_id: PUSH_SUBSCRIPTION_QUESTION_ID,
        user_id: activeUser.id,
        response: JSON.stringify({
          endpoint: sub.endpoint,
          keys: subJson.keys || {},
          userId: activeUser.id,
          userName: activeUser.displayName,
          platform: typeof navigator !== 'undefined' ? navigator.platform || '' : '',
          updatedAt: new Date().toISOString(),
        }),
        is_shared: true,
      });

      if (error) {
        console.warn('Could not persist push subscription:', error);
        return 'error';
      }

      lastSyncedSubscriptionKey = syncCacheKey;
      return 'subscribed';
    } catch (err) {
      console.warn('Web Push subscription setup notice:', err);
      return 'error';
    }
  };

  inFlightSubscribe = run().finally(() => {
    inFlightSubscribe = null;
  });
  return inFlightSubscribe;
}

export async function sendRemoteWebPush(params: {
  recipientId: string;
  senderId: string;
  title: string;
  message: string;
  targetTab: string;
  tag?: string;
}): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!params.recipientId || params.recipientId === params.senderId) return;

  try {
    await fetch('/api/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify(params),
    });
  } catch {
    // Non-blocking network fallback: Realtime + 48h cloud sync remain active
  }
}
