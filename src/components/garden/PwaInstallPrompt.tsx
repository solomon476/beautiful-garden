import React, { useState, useEffect } from 'react';
import { Download, Sparkles, X, Bell, Share, Smartphone, Lock } from 'lucide-react';
import {
  subscribePwaState,
  promptNativeInstall,
  requestPhoneAlertPermission,
  isInstallBannerDismissed,
  dismissInstallBanner,
  isNotifBannerDismissed,
  dismissNotifBanner,
  type InviteUserKey,
  type PwaStateSnapshot,
  getPwaStateSnapshot,
} from '../../utils/pwaSetup';
import { AUTHORIZED_PROFILES } from '../../services/authService';
import styles from './PwaInstallPrompt.module.css';

interface PwaInstallPromptProps {
  invitedUser?: InviteUserKey | null;
  currentUsername?: string;
  isAuthenticated?: boolean;
  onUnlockInvitedUser?: (userKey: InviteUserKey) => void;
}

export const PwaInstallPrompt: React.FC<PwaInstallPromptProps> = ({
  invitedUser = null,
  currentUsername = 'solomon',
  isAuthenticated = false,
  onUnlockInvitedUser,
}) => {
  const [pwaState, setPwaState] = useState<PwaStateSnapshot>(() => getPwaStateSnapshot());
  const [installDismissed, setInstallDismissed] = useState<boolean>(() => isInstallBannerDismissed());
  const [notifDismissed, setNotifDismissed] = useState<boolean>(() => isNotifBannerDismissed());
  const [inviteDismissed, setInviteDismissed] = useState<boolean>(false);
  const [showManualSteps, setShowManualSteps] = useState<boolean>(false);

  useEffect(() => {
    return subscribePwaState(setPwaState);
  }, []);

  const showInviteCard =
    Boolean(invitedUser) &&
    !inviteDismissed &&
    (!isAuthenticated || currentUsername.toLowerCase() !== invitedUser);

  const showInstallCard = !pwaState.isStandalone && !installDismissed;
  const showNotifCard = pwaState.notificationPermission === 'default' && !notifDismissed;

  if (!pwaState.env.isMobile && !showInviteCard) return null;
  if (!showInviteCard && !showInstallCard && !showNotifCard) return null;

  const invitedProfile = invitedUser ? AUTHORIZED_PROFILES[invitedUser] : null;
  const invitedName = invitedUser === 'noella' ? 'Noella' : 'Solomon';

  const handleInstall = async () => {
    const res = await promptNativeInstall();
    if (res === 'unavailable') {
      setShowManualSteps((prev) => !prev);
    }
  };

  const handleDismissInstall = () => {
    dismissInstallBanner();
    setInstallDismissed(true);
  };

  const handleEnableAlerts = async () => {
    const perm = await requestPhoneAlertPermission();
    if (perm !== 'default') {
      setNotifDismissed(true);
    }
  };

  const handleDismissNotifs = () => {
    dismissNotifBanner();
    setNotifDismissed(true);
  };

  const dockClass = showInviteCard
    ? styles.setupDock
    : `${styles.setupDock} ${styles.setupDockMobileOnly}`;

  return (
    <div className={dockClass} aria-label="Phone app setup and alerts">
      {/* 1. Personalized Partner Invite Card (when opened from 2-user share link) */}
      {showInviteCard && invitedUser && invitedProfile && (
        <div className={`${styles.card} ${styles.inviteCard}`}>
          <div className={styles.cardTop}>
            <div className={styles.cardLead}>
              <img
                src={invitedProfile.avatarUrl}
                alt={invitedProfile.displayName}
                className={styles.avatarBadge}
              />
              <div className={styles.textBlock}>
                <div className={styles.titleRow}>
                  <h4 className={styles.title}>Personal Invite for {invitedName}</h4>
                  <span className={styles.pillTag}>Private Side</span>
                </div>
                <p className={styles.subtitle}>
                  Unlock your account ({invitedProfile.displayName}) on this phone after installing.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setInviteDismissed(true)}
              className={styles.closeBtn}
              aria-label="Dismiss invite"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className={styles.actionsRow}>
            <button
              type="button"
              onClick={() => onUnlockInvitedUser?.(invitedUser)}
              className={`${styles.primaryBtn} ${styles.inviteBtn}`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Enter as {invitedName} ✨</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Install App Banner (when on phone browser & not standalone) */}
      {pwaState.env.isMobile && showInstallCard && (
        <div className={`${styles.card} ${styles.installCard}`}>
          <div className={styles.cardTop}>
            <div className={styles.cardLead}>
              <img
                src="/icon-192.png"
                alt="Perfect Time Icon"
                className={styles.appIcon}
              />
              <div className={styles.textBlock}>
                <div className={styles.titleRow}>
                  <h4 className={styles.title}>Install Perfect Time</h4>
                  <span className={styles.pillTag}>App Mode</span>
                </div>
                <p className={styles.subtitle}>
                  {pwaState.env.isInAppBrowser
                    ? 'Opened inside an in-app browser. Open in Chrome or Safari first to install.'
                    : pwaState.env.isIos
                      ? 'Add to your iPhone Home Screen for full-screen app mode.'
                      : 'Add to your phone for a full-screen app with zero browser clutter ✨'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismissInstall}
              className={styles.closeBtn}
              aria-label="Dismiss install prompt"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className={styles.actionsRow}>
            {pwaState.canOneTapInstall && !pwaState.env.isInAppBrowser ? (
              <button
                type="button"
                onClick={handleInstall}
                className={styles.primaryBtn}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install to Phone ✨</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowManualSteps((prev) => !prev)}
                className={styles.guideBtn}
              >
                {pwaState.env.isIos ? (
                  <>
                    <Share className="w-3.5 h-3.5" />
                    <span>{showManualSteps ? 'Hide iPhone Steps' : 'Share ➔ Add to Home Screen'}</span>
                  </>
                ) : (
                  <>
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>{showManualSteps ? 'Hide Install Steps' : 'How to Install / Reinstall on Phone'}</span>
                  </>
                )}
              </button>
            )}

            {showManualSteps && (
              <div className={styles.stepsBox}>
                {pwaState.env.isInAppBrowser ? (
                  <>
                    <span>
                      1. Tap the menu (<span className={styles.stepHighlight}>⋮</span> or Safari icon) and pick{' '}
                      <span className={styles.stepHighlight}>Open in Chrome / Safari</span>.
                    </span>
                    <span>
                      2. Then tap <span className={styles.stepHighlight}>Install app / Add to Home screen</span>.
                    </span>
                  </>
                ) : pwaState.env.isIos ? (
                  <>
                    <span>
                      1. Tap <span className={styles.stepHighlight}>Share ⎋</span> in Safari’s toolbar.
                    </span>
                    <span>
                      2. Scroll down and choose <span className={styles.stepHighlight}>Add to Home Screen</span>.
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      1. Tap Chrome’s <span className={styles.stepHighlight}>⋮ menu</span> in the top-right corner.
                    </span>
                    <span>
                      2. Tap <span className={styles.stepHighlight}>Add to Home screen</span> or{' '}
                      <span className={styles.stepHighlight}>Install app</span>.
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Lock Screen Alerts Banner */}
      {pwaState.env.isMobile && showNotifCard && (
        <div className={`${styles.card} ${styles.alertCard}`}>
          <div className={styles.cardTop}>
            <div className={styles.cardLead}>
              <div className={styles.iconBox}>
                <Bell className="w-4 h-4" />
              </div>
              <div className={styles.textBlock}>
                <div className={styles.titleRow}>
                  <h4 className={styles.title}>Enable Lock Screen Alerts 🔔</h4>
                </div>
                <p className={styles.subtitle}>
                  Get notified when memories are liked or new notes arrive.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismissNotifs}
              className={styles.closeBtn}
              aria-label="Dismiss alert prompt"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className={styles.actionsRow}>
            <button
              type="button"
              onClick={handleEnableAlerts}
              className={`${styles.primaryBtn} ${styles.alertBtn}`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Turn On Phone Alerts ♡</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
