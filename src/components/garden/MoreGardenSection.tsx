import React, { Suspense, useState, useEffect } from 'react';
import {
  Heart,
  Sparkles,
  PenLine,
  Gift,
  Clock,
  Smile,
  HelpCircle,
  Hourglass,
  Globe,
  Camera,
  KeyRound,
  ShieldCheck,
  RotateCw,
  Download,
  Bell,
  Share2,
  Copy,
  Check,
  Send,
  Smartphone,
} from 'lucide-react';
import { forceAppSync } from '../../utils/appSync';
import { lazyNamedWithRetry } from '../../utils/lazyRecovery';
import {
  subscribePwaState,
  getPwaStateSnapshot,
  promptNativeInstall,
  requestPhoneAlertPermission,
  dispatchLocalAlert,
  getPartnerInviteDetails,
  sharePartnerInvite,
  copyPartnerInvite,
  getWhatsAppInviteUrl,
  type PwaStateSnapshot,
} from '../../utils/pwaSetup';
import { soundEngine } from '../../utils/audio';
import { authService } from '../../services/authService';
import {
  ensurePushSubscription,
  getPushStatusSummary,
  type PushRegistrationStatus,
} from '../../services/pushService';
import { ChapterUnlockControl } from './ChapterUnlockControl';
import type { UserProfile } from '../../types/garden';
import styles from './MoreGardenPanel.module.css';

const ChangeProfilePhotoModal = lazyNamedWithRetry<any>(
  () => import('./ChangeProfilePhotoModal'),
  'ChangeProfilePhotoModal'
);
const ChangePasscodeModal = lazyNamedWithRetry<any>(
  () => import('./ChangePasscodeModal'),
  'ChangePasscodeModal'
);
const AuthModal = lazyNamedWithRetry<any>(() => import('./AuthModal'), 'AuthModal');

interface MoreGardenSectionProps {
  currentUser: UserProfile;
  onSelectTab: (tab: any) => void;
  onJumpToHome?: () => void;
  onSelectChapter?: (chapterId: string) => void;
}

export const MoreGardenSection: React.FC<MoreGardenSectionProps> = ({
  currentUser: propUser,
  onSelectTab,
  onJumpToHome,
  onSelectChapter,
}) => {
  const [currentUser, setCurrentUser] = useState<UserProfile>(() =>
    authService.getCurrentUser() || propUser
  );
  const [isChangePhotoOpen, setIsChangePhotoOpen] = useState(false);
  const [isChangePasscodeOpen, setIsChangePasscodeOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [pwaState, setPwaState] = useState<PwaStateSnapshot>(() => getPwaStateSnapshot());
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);
  const [pushStatus, setPushStatus] = useState<PushRegistrationStatus>('permission_default');

  useEffect(() => {
    let active = true;
    const refreshPushStatus = () => {
      void getPushStatusSummary().then((s) => {
        if (active) setPushStatus(s);
      });
    };
    refreshPushStatus();

    const unsub = authService.subscribeUser((u) => {
      setCurrentUser(u);
      refreshPushStatus();
    });
    const unsubPwa = subscribePwaState((snap) => {
      setPwaState(snap);
      refreshPushStatus();
    });
    const handleAvatarUpdate = () => setCurrentUser(authService.getCurrentUser());
    window.addEventListener('garden-profile-updated', handleAvatarUpdate);
    return () => {
      active = false;
      unsub();
      unsubPwa();
      window.removeEventListener('garden-profile-updated', handleAvatarUpdate);
    };
  }, []);

  const partnerInvite = getPartnerInviteDetails(currentUser.username);
  const whatsappInviteUrl = getWhatsAppInviteUrl(currentUser.username);

  const handleInstallPhoneApp = async () => {
    const res = await promptNativeInstall();
    if (res === 'unavailable') {
      setShowInstallGuide((prev) => !prev);
    }
  };

  const handlePhoneAlertSetup = async () => {
    if (pwaState.notificationPermission === 'granted') {
      soundEngine.playChime(587.33, 1.0, 0.08);
      const nextStatus = await ensurePushSubscription(true);
      setPushStatus(nextStatus);
      await dispatchLocalAlert(
        'Perfect Time 🌷 Test Alert',
        `Alerts are working on your phone for ${currentUser.displayName}!`
      );
      setAlertFeedback(
        nextStatus === 'subscribed'
          ? 'Test alert sent & closed-app push synced!'
          : nextStatus === 'unauthenticated'
          ? 'Test alert sent! Sign in first to link closed-app alerts to your account.'
          : nextStatus === 'ios_install_required'
          ? 'Open from Home Screen first on iPhone for closed-app push.'
          : 'Test alert sent to your phone!'
      );
      setTimeout(() => setAlertFeedback(null), 4000);
      return;
    }

    const perm = await requestPhoneAlertPermission();
    const nextStatus = await getPushStatusSummary();
    setPushStatus(nextStatus);
    if (perm === 'denied') {
      setAlertFeedback('Blocked in browser settings — allow Notifications for this site in Chrome/Safari settings.');
    }
  };

  const handleCopyInviteLink = async () => {
    soundEngine.playSparkle();
    const ok = await copyPartnerInvite(currentUser.username, 'link');
    if (ok) {
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2500);
    }
  };

  const handleNativeShareInvite = async () => {
    soundEngine.playSparkle();
    const res = await sharePartnerInvite(currentUser.username);
    if (res === 'copied') {
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2500);
    }
  };

  const moreFeatures = [
    { id: 'petals', label: 'Petal Notes', icon: Sparkles, desc: 'Sweet little whispers' },
    { id: 'letters', label: 'Letters', icon: PenLine, desc: 'From the heart' },
    { id: 'shelf', label: 'Exchange Shelf', icon: Gift, desc: 'Books, films & favorite spots' },
    { id: 'time', label: 'Our Time', icon: Clock, desc: 'Dates & special days' },
    { id: 'moods', label: 'How We Feel', icon: Smile, desc: 'Share your mood' },
    { id: 'questions', label: 'Questions', icon: HelpCircle, desc: 'Talks & dreams' },
    { id: 'capsule', label: 'Time Capsule', icon: Hourglass, desc: 'Notes for our future' },
    { id: 'world', label: 'Our World', icon: Globe, desc: 'Causes we care about' },
  ];

  return (
    <div className={styles.gardenPanel}>
      {/* Panel Heading */}
      <div className={styles.panelHeading}>
        <div className={styles.panelHeadingTitle}>
          <Heart className="w-5 h-5 text-pink-400 fill-pink-400/20" />
          <span>Your Corner</span>
        </div>
        <p className="text-xs text-pink-200/75 hidden sm:block">
          Profile, phone alerts, and all our garden spaces
        </p>
      </div>

      {/* Profile Card */}
      <div className={styles.profileCard}>
        <div className={styles.profileTop}>
          <div className={styles.profileInformation}>
            <div className={styles.profileAvatarWrapper}>
              <span className={styles.profileCrown} role="img" aria-label="crown">👑</span>
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.displayName}
                className={styles.profileImage}
                onClick={() => {
                  soundEngine.playSparkle();
                  setIsChangePhotoOpen(true);
                }}
                title="Change photo"
              />
            </div>
            <div>
              <h3 className={styles.profileName}>
                <span>{currentUser.displayName}</span>
              </h3>
              <p className={styles.profileSubtitle}>Your Garden Profile</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSparkle();
              setIsChangePhotoOpen(true);
            }}
            className={styles.photoButton}
          >
            <Camera className="w-3.5 h-3.5 text-pink-300" />
            <span>Photo 📷</span>
          </button>
        </div>

        {/* Account Controls */}
        <div className={styles.accountActions}>
          <button
            type="button"
            onClick={() => {
              soundEngine.playSparkle();
              setIsChangePasscodeOpen(true);
            }}
            className={styles.accountButton}
          >
            <KeyRound className="w-4 h-4 text-pink-300" />
            <span>Passcode 🔑</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSparkle();
              setIsAuthModalOpen(true);
            }}
            className={styles.accountButton}
          >
            <ShieldCheck className="w-4 h-4 text-purple-300" />
            <span>Switch Account</span>
          </button>
        </div>
      </div>

      {/* App Version & 1-Tap Sync Card */}
      <div className={styles.syncCard}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-pink-500/20 border border-pink-400/30 flex items-center justify-center text-pink-300 shrink-0">
            <RotateCw className="w-5 h-5 text-pink-300" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
              <span>App Updates</span>
              <span className={styles.hubBadge}>v5.56.0</span>
            </h4>
            <p className="text-xs text-pink-200/75 mt-0.5">
              Tap refresh anytime if anything feels out of date
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.playSparkle();
            forceAppSync();
          }}
          className={styles.syncBtn}
        >
          Refresh ✨
        </button>
      </div>

      {/* Story Chapter Manager & Dynamic Creator */}
      <ChapterUnlockControl onJumpToHome={onJumpToHome} onSelectChapter={onSelectChapter} />

      {/* Phone App Install, Alerts & Partner Invite Hub */}
      <div className={styles.shareHubCard}>
        <div className={styles.shareHubHeader}>
          <div className={styles.shareHubLead}>
            <img
              src="/icon-192.png"
              alt="Perfect Time App"
              className={styles.hubAppIcon}
            />
            <div>
              <h4 className={styles.hubTitle}>
                <span>On Our Phones</span>
                <span className={styles.hubBadge}>Solomon &amp; Noella</span>
              </h4>
              <p className={styles.hubSubtitle}>
                Keep Perfect Time handy on your home screen, turn on alerts, or share it with {partnerInvite.partnerShortName}.
              </p>
            </div>
          </div>
        </div>

        <div className={styles.hubGrid}>
          {/* Install / Reinstall on This Phone */}
          <div className={styles.hubActionBox}>
            <div className={styles.hubBoxLabel}>
              <span>This Phone (App Mode)</span>
              {pwaState.isStandalone && <span className={styles.hubStatusOk}>Installed ✓</span>}
            </div>
            {pwaState.isStandalone ? (
              <p className={styles.hubSubtitle}>
                You are already using Perfect Time in full-screen app mode ✨
              </p>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleInstallPhoneApp}
                  className={styles.hubActionBtn}
                >
                  {pwaState.canOneTapInstall ? (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      <span>Install / Reinstall App ✨</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>{showInstallGuide ? 'Hide Install Steps' : 'How to Install App on Phone'}</span>
                    </>
                  )}
                </button>
                {showInstallGuide && (
                  <div className={styles.guideSteps}>
                    {pwaState.env.isIos
                      ? 'On iPhone Safari: tap Share ⎋ → "Add to Home Screen".'
                      : 'On Android Chrome: tap the ⋮ menu (top right) → "Add to Home screen" or "Install app".'}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Lock Screen Alerts */}
          <div className={styles.hubActionBox}>
            <div className={styles.hubBoxLabel}>
              <span>Lock Screen Alerts</span>
              {pwaState.notificationPermission === 'granted' && (
                <span className={styles.hubStatusOk}>Active 🔔</span>
              )}
            </div>
            <button
              type="button"
              onClick={handlePhoneAlertSetup}
              className={
                pwaState.notificationPermission === 'granted'
                  ? styles.hubSecondaryBtn
                  : styles.hubActionBtn
              }
            >
              <Bell className="w-3.5 h-3.5" />
              <span>
                {pwaState.notificationPermission === 'granted'
                  ? 'Send Test Phone Alert 🔔'
                  : 'Turn On Phone Alerts ♡'}
              </span>
            </button>
            <p className={styles.hubSubtitle}>
              {pushStatus === 'subscribed'
                ? 'Closed-app push active even when app is closed ✓'
                : pushStatus === 'unauthenticated'
                ? 'Log in with your passcode so closed-app alerts know who you are.'
                : pushStatus === 'ios_install_required'
                ? 'On iPhone: install to Home Screen first for closed-app push.'
                : pushStatus === 'unconfigured'
                ? 'Background push awaiting server VAPID keys.'
                : 'Enable alerts to receive messages in or outside the app.'}
            </p>
            {alertFeedback && <p className={styles.hubSubtitle}>{alertFeedback}</p>}
          </div>
        </div>

        {/* Send App to Partner Card */}
        <div className={styles.partnerInviteBox}>
          <div className={styles.partnerHeaderRow}>
            <img
              src={partnerInvite.partnerProfile.avatarUrl}
              alt={partnerInvite.partnerProfile.displayName}
              className={styles.partnerMiniAvatar}
            />
            <div>
              <div className={styles.hubBoxLabel}>
                <span>Send App to {partnerInvite.partnerProfile.displayName}</span>
              </div>
              <p className={styles.hubSubtitle}>
                This personal link opens straight to {partnerInvite.partnerShortName}’s phone install & login screen.
              </p>
            </div>
          </div>

          <div className={styles.inviteUrlBar}>{partnerInvite.inviteUrl}</div>

          <div className={styles.shareBtnsRow}>
            <a
              href={whatsappInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => soundEngine.playSparkle()}
              className={`${styles.hubSecondaryBtn} ${styles.shareBtnFlex} ${styles.whatsappBtn}`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send on WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleNativeShareInvite}
              className={`${styles.hubActionBtn} ${styles.shareBtnFlex}`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share App Link</span>
            </button>

            <button
              type="button"
              onClick={handleCopyInviteLink}
              className={`${styles.hubSecondaryBtn} ${styles.shareBtnFlex}`}
            >
              {copiedInvite ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedInvite ? 'Copied Link ✓' : 'Copy Invite Link'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 8 Features Grid */}
      <div className={styles.gardenGrid}>
        {moreFeatures.map((feat) => {
          const Icon = feat.icon;
          return (
            <button
              key={feat.id}
              type="button"
              onClick={() => {
                soundEngine.playSparkle();
                onSelectTab(feat.id);
              }}
              className={styles.gardenFeature}
            >
              <div className={styles.featureIcon}>
                <Icon className="w-5 h-5" />
              </div>
              <div className={styles.featureContent}>
                <h3>{feat.label}</h3>
                <p>{feat.desc}</p>
              </div>
              <span className={styles.featureArrow}>›</span>
            </button>
          );
        })}
      </div>

      {/* Sub-modals for Profile & Account Management */}
      {(isChangePhotoOpen || isChangePasscodeOpen || isAuthModalOpen) && (
        <Suspense fallback={null}>
          {isChangePhotoOpen && (
            <ChangeProfilePhotoModal
              isOpen={isChangePhotoOpen}
              onClose={() => setIsChangePhotoOpen(false)}
              currentUser={currentUser}
            />
          )}
          {isChangePasscodeOpen && (
            <ChangePasscodeModal
              isOpen={isChangePasscodeOpen}
              onClose={() => setIsChangePasscodeOpen(false)}
              currentUser={currentUser}
            />
          )}
          {isAuthModalOpen && (
            <AuthModal
              isOpen={isAuthModalOpen}
              onClose={() => setIsAuthModalOpen(false)}
              initialUser={currentUser.username === 'solomon' ? 'noella' : 'solomon'}
              onSuccess={(newUser: UserProfile) => {
                setCurrentUser(newUser);
                setIsAuthModalOpen(false);
              }}
            />
          )}
        </Suspense>
      )}
    </div>
  );
};
