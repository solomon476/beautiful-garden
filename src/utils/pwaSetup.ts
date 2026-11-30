import { soundEngine } from './audio';
import { AUTHORIZED_PROFILES } from '../services/authService';
import { ensurePushSubscription } from '../services/pushService';

export type InviteUserKey = 'solomon' | 'noella';

export interface DeviceEnvironment {
  isIos: boolean;
  isAndroid: boolean;
  isMobile: boolean;
  isInAppBrowser: boolean;
}

export interface PwaStateSnapshot {
  canOneTapInstall: boolean;
  isStandalone: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  env: DeviceEnvironment;
}

const INVITE_STORAGE_KEY = 'pt_invited_user';
const INSTALL_DISMISS_KEY = 'pt_pwa_install_dismissed';
const NOTIF_DISMISS_KEY = 'pt_pwa_notif_dismissed';

let deferredInstallPrompt: any = null;
let listenersInitialized = false;
const stateListeners = new Set<(snap: PwaStateSnapshot) => void>();

export function detectDeviceEnvironment(): DeviceEnvironment {
  if (typeof window === 'undefined') {
    return { isIos: false, isAndroid: false, isMobile: false, isInAppBrowser: false };
  }

  const ua = window.navigator.userAgent.toLowerCase();
  const platform = (window.navigator.platform || '').toLowerCase();
  const maxTouchPoints = window.navigator.maxTouchPoints || 0;

  const isIos = /iphone|ipad|ipod/.test(ua) || (platform === 'macintel' && maxTouchPoints > 1);
  const isAndroid = /android/.test(ua);
  const isMobile =
    isIos ||
    isAndroid ||
    /mobile/.test(ua) ||
    (typeof window.matchMedia !== 'undefined' && window.matchMedia('(max-width: 768px)').matches);
  const isInAppBrowser = /whatsapp|fban|fbav|instagram|line|snapchat|; wv\b/i.test(ua);

  return { isIos, isAndroid, isMobile, isInAppBrowser };
}

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    (typeof window.matchMedia !== 'undefined' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    Boolean((window.navigator as any).standalone)
  );
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function getPwaStateSnapshot(): PwaStateSnapshot {
  return {
    canOneTapInstall: Boolean(deferredInstallPrompt),
    isStandalone: isRunningStandalone(),
    notificationPermission: getNotificationPermissionState(),
    env: detectDeviceEnvironment(),
  };
}

function notifyPwaListeners(): void {
  const snap = getPwaStateSnapshot();
  stateListeners.forEach((fn) => fn(snap));
}

export function initPwaSetup(): void {
  if (typeof window === 'undefined' || listenersInitialized) return;
  listenersInitialized = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    notifyPwaListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    notifyPwaListeners();
  });

  if (typeof window.matchMedia !== 'undefined') {
    const mq = window.matchMedia('(display-mode: standalone)');
    if (mq.addEventListener) {
      mq.addEventListener('change', notifyPwaListeners);
    }
  }
}

export function subscribePwaState(listener: (snap: PwaStateSnapshot) => void): () => void {
  initPwaSetup();
  stateListeners.add(listener);
  listener(getPwaStateSnapshot());
  return () => {
    stateListeners.delete(listener);
  };
}

export async function promptNativeInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  soundEngine.playSparkle();
  if (!deferredInstallPrompt) return 'unavailable';
  const promptEvent = deferredInstallPrompt;
  deferredInstallPrompt = null;
  notifyPwaListeners();
  try {
    await promptEvent.prompt();
    const result = await promptEvent.userChoice;
    if (result?.outcome === 'accepted') {
      notifyPwaListeners();
      return 'accepted';
    }
    return 'dismissed';
  } catch {
    return 'unavailable';
  }
}

export async function requestPhoneAlertPermission(): Promise<NotificationPermission | 'unsupported'> {
  soundEngine.playSparkle();
  if (typeof window === 'undefined' || !('Notification' in window)) {
    notifyPwaListeners();
    return 'unsupported';
  }

  try {
    let permission: NotificationPermission;
    if (Notification.requestPermission.length > 0) {
      permission = await new Promise<NotificationPermission>((resolve) => {
        const maybePromise = Notification.requestPermission((perm) => resolve(perm));
        if (maybePromise && typeof (maybePromise as Promise<NotificationPermission>).then === 'function') {
          (maybePromise as Promise<NotificationPermission>).then(resolve);
        }
      });
    } else {
      permission = await Notification.requestPermission();
    }
    notifyPwaListeners();

    if (permission === 'granted') {
      soundEngine.playChime(523.25, 1.2, 0.08);
      await ensurePushSubscription(true);
      await dispatchLocalAlert(
        'Lock Screen Alerts Enabled! 💖',
        'You will now receive whispers and like alerts directly on your phone.'
      );
    }
    return permission;
  } catch {
    notifyPwaListeners();
    return getNotificationPermissionState();
  }
}

export async function dispatchLocalAlert(title: string, body: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return;
  }
  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: 'garden-alert',
    renotify: true,
    silent: false,
    vibrate: [160, 80, 160],
    data: { url: window.location.origin },
  };

  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(title, options);
      return;
    } catch {
      // Fallback below
    }
  }

  try {
    new Notification(title, options);
  } catch {
    // Ignore on browsers requiring ServiceWorker-only notifications
  }
}

export function normalizeInviteUser(raw?: string | null): InviteUserKey | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'solomon') return 'solomon';
  if (cleaned === 'noella' || cleaned === 'ella') return 'noella';
  return null;
}

export function syncInviteParamFromUrl(): InviteUserKey | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const parsed = normalizeInviteUser(params.get('invite') || params.get('for') || params.get('user'));
    if (parsed) {
      localStorage.setItem(INVITE_STORAGE_KEY, parsed);
      return parsed;
    }
    return normalizeInviteUser(localStorage.getItem(INVITE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function getRememberedInviteUser(): InviteUserKey | null {
  if (typeof window === 'undefined') return null;
  try {
    return normalizeInviteUser(localStorage.getItem(INVITE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearRememberedInviteUser(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(INVITE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function isInstallBannerDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(INSTALL_DISMISS_KEY);
    return Boolean(raw && Date.now() - parseInt(raw, 10) < 7 * 24 * 60 * 60 * 1000);
  } catch {
    return false;
  }
}

export function dismissInstallBanner(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(INSTALL_DISMISS_KEY, Date.now().toString());
  } catch {
    // ignore
  }
}

export function isNotifBannerDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(NOTIF_DISMISS_KEY) === 'true';
  } catch {
    return false;
  }
}

export function dismissNotifBanner(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(NOTIF_DISMISS_KEY, 'true');
  } catch {
    // ignore
  }
}

export function getPartnerKey(currentUsername?: string): InviteUserKey {
  return currentUsername?.toLowerCase() === 'solomon' ? 'noella' : 'solomon';
}

export function getPartnerInviteDetails(currentUsername?: string) {
  const partnerKey = getPartnerKey(currentUsername);
  const partnerProfile = AUTHORIZED_PROFILES[partnerKey];
  const partnerShortName = partnerKey === 'noella' ? 'Noella' : 'Solomon';
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://beautiful-garden.vercel.app';
  const inviteUrl = `${origin}/?invite=${partnerKey}`;
  const shareText = `Hey ${partnerShortName} ✨ Come open our Perfect Time garden on your phone:\n${inviteUrl}\n\n1. Open in Chrome (Android) or Safari (iPhone)\n2. Tap "Install to Phone" or "Add to Home Screen"\n3. Tap "Enter as ${partnerShortName}" & enter your passcode to turn on alerts 🌷`;

  return {
    partnerKey,
    partnerProfile,
    partnerShortName,
    inviteUrl,
    shareText,
  };
}

export async function sharePartnerInvite(
  currentUsername?: string
): Promise<'shared' | 'copied' | 'cancelled'> {
  const { partnerShortName, inviteUrl, shareText } = getPartnerInviteDetails(currentUsername);
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `Perfect Time 🌷 — For ${partnerShortName}`,
        text: shareText,
        url: inviteUrl,
      });
      return 'shared';
    } catch (err: any) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }

  await copyPartnerInvite(currentUsername, 'link');
  return 'copied';
}

export async function copyPartnerInvite(
  currentUsername?: string,
  mode: 'link' | 'message' = 'link'
): Promise<boolean> {
  const { inviteUrl, shareText } = getPartnerInviteDetails(currentUsername);
  const payload = mode === 'message' ? shareText : inviteUrl;

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload);
      return true;
    }
  } catch {
    // Fallback below
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = payload;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function getWhatsAppInviteUrl(currentUsername?: string): string {
  const { shareText } = getPartnerInviteDetails(currentUsername);
  return `https://wa.me/?text=${encodeURIComponent(shareText)}`;
}

// Initialize listeners eagerly on module load
initPwaSetup();

