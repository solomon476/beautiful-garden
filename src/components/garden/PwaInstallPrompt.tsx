import React, { useState, useEffect } from 'react';
import { Download, X, Share, Smartphone, Lock } from 'lucide-react';
import {
  subscribePwaState,
  promptNativeInstall,
  isInstallBannerDismissed,
  dismissInstallBanner,
  clearRememberedInviteUser,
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
  onDismissInvite?: () => void;
}

export const PwaInstallPrompt: React.FC<PwaInstallPromptProps> = ({
  invitedUser = null,
  currentUsername: _currentUsername = 'solomon',
  isAuthenticated = false,
  onUnlockInvitedUser,
  onDismissInvite,
}) => {
  const [pwaState, setPwaState] = useState<PwaStateSnapshot>(() => getPwaStateSnapshot());
  const [installDismissed, setInstallDismissed] = useState<boolean>(() => isInstallBannerDismissed());
  const [inviteDismissed, setInviteDismissed] = useState<boolean>(false);
  const [showManualSteps, setShowManualSteps] = useState<boolean>(false);

  useEffect(() => {
    return subscribePwaState(setPwaState);
  }, []);

  const showInviteCard =
    Boolean(invitedUser) &&
    !inviteDismissed &&
    !isAuthenticated;

  const showInstallBtn = !pwaState.isStandalone && !installDismissed;
  const showUnifiedCard = pwaState.env.isMobile && showInstallBtn;

  if (!showInviteCard && !showUnifiedCard) return null;

  const invitedProfile = invitedUser ? AUTHORIZED_PROFILES[invitedUser] : null;
  const invitedName = invitedUser === 'noella' ? 'Noella' : 'Solomon';

  const handleInstall = async () => {
    const res = await promptNativeInstall();
    if (res === 'accepted') {
      dismissInstallBanner();
      setInstallDismissed(true);
      setShowManualSteps(false);
    } else if (res === 'unavailable' || res === 'dismissed') {
      setShowManualSteps(true);
    }
  };

  const handleDismissCard = () => {
    dismissInstallBanner();
    setInstallDismissed(true);
    setShowManualSteps(false);
  };

  const handleDismissInvite = () => {
    clearRememberedInviteUser();
    setInviteDismissed(true);
    onDismissInvite?.();
  };

  const dockClass = showInviteCard
    ? styles.setupDock
    : `${styles.setupDock} ${styles.setupDockMobileOnly}`;

  return (
    <div className={dockClass} aria-label="Phone app setup and partner invite">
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
                  Tap below to unlock your account after adding to your phone.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismissInvite}
              className={styles.closeBtn}
              aria-label="Dismiss invite"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className={styles.buttonsRow}>
            <button
              type="button"
              onClick={() => onUnlockInvitedUser?.(invitedUser)}
              className={styles.actionBtn}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Enter as {invitedName} ✨</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Single Compact Unified Phone App & Alerts Bar */}
      {showUnifiedCard && (
        <div className={`${styles.card} ${styles.setupCard}`}>
          <div className={styles.cardTop}>
            <div className={styles.cardLead}>
              <img
                src="/icon-192.png"
                alt="Perfect Time Icon"
                className={styles.appIcon}
              />
              <div className={styles.textBlock}>
                <div className={styles.titleRow}>
                  <h4 className={styles.title}>Phone App Mode</h4>
                  <span className={styles.pillTag}>Home Screen</span>
                </div>
                <p className={styles.subtitle}>
                  Add to Home Screen for full-screen app mode.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismissCard}
              className={styles.closeBtn}
              aria-label="Dismiss phone setup card"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className={styles.buttonsRow}>
            {showInstallBtn && (
              pwaState.canOneTapInstall && !pwaState.env.isInAppBrowser ? (
                <button
                  type="button"
                  onClick={handleInstall}
                  className={styles.actionBtn}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Install App ✨</span>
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
                      <span>{showManualSteps ? 'Hide iPhone Steps' : 'Add to Home Screen'}</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>{showManualSteps ? 'Hide Steps' : 'Install / Reinstall'}</span>
                    </>
                  )}
                </button>
              )
            )}
          </div>

          {showManualSteps && showInstallBtn && (
            <div className={styles.stepsBox}>
              {pwaState.env.isInAppBrowser ? (
                <>
                  <span>
                    1. Tap the menu (<span className={styles.stepHighlight}>⋮</span> or Safari icon) and choose{' '}
                    <span className={styles.stepHighlight}>Open in Chrome / Safari</span>.
                  </span>
                  <span>
                    2. Then tap <span className={styles.stepHighlight}>Install app / Add to Home screen</span>.
                  </span>
                </>
              ) : pwaState.env.isIos ? (
                <>
                  <span>
                    1. Tap <span className={styles.stepHighlight}>Share ⎋</span> in Safari’s bottom bar.
                  </span>
                  <span>
                    2. Tap <span className={styles.stepHighlight}>Add to Home Screen</span>.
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
      )}
    </div>
  );
};
