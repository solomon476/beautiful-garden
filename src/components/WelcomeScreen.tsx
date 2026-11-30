import React, { useState, useEffect } from 'react';
import { Sparkles, Heart, ChevronDown, Music2 } from 'lucide-react';
import { giftContent } from '../data/giftContent';
import {
  soundEngine,
  AMBIENT_TRACKS,
  type AmbientTrackId,
} from '../utils/audio';
import { PwaInstallPrompt } from './garden/PwaInstallPrompt';
import { type InviteUserKey } from '../utils/pwaSetup';
import styles from './WelcomeScreen.module.css';

interface WelcomeScreenProps {
  onEnter: () => void;
  onOpenOurGarden?: () => void;
  invitedUser?: InviteUserKey | null;
  currentUsername?: string;
  isAuthenticated?: boolean;
  onUnlockInvitedUser?: (userKey: InviteUserKey) => void;
  onDismissInvite?: () => void;
}

const CornerVineFlourish: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 80 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M6 54C6 28 24 8 54 6"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <path
      d="M12 40C18 30 28 20 40 13"
      stroke="currentColor"
      strokeWidth="0.85"
      strokeLinecap="round"
      strokeDasharray="2 3"
    />
    <circle cx="56" cy="7" r="2.2" fill="currentColor" opacity="0.85" />
    <circle cx="7" cy="56" r="2.2" fill="currentColor" opacity="0.85" />
    <path
      d="M19 19C23 13 28 11 32 14C28 19 23 22 19 19Z"
      fill="currentColor"
      opacity="0.35"
    />
  </svg>
);

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onEnter,
  onOpenOurGarden,
  invitedUser = null,
  currentUsername = 'solomon',
  isAuthenticated = false,
  onUnlockInvitedUser,
  onDismissInvite,
}) => {
  const [isPlaying, setIsPlaying] = useState<boolean>(soundEngine.getIsPlaying());
  const [track, setTrack] = useState<AmbientTrackId>(soundEngine.getCurrentTrack());

  useEffect(() => {
    const unsubPlay = soundEngine.subscribe(setIsPlaying);
    const unsubTrack = soundEngine.subscribeTrack(setTrack);
    return () => {
      unsubPlay();
      unsubTrack();
    };
  }, []);

  const handleEnterClick = async () => {
    await soundEngine.start();
    soundEngine.playSparkle();
    onEnter();
  };

  const handleOpenGardenClick = () => {
    soundEngine.playSparkle();
    onOpenOurGarden?.();
  };

  const trackMeta = AMBIENT_TRACKS[track];

  return (
    <section id="welcome" className={styles.section}>
      <div className={styles.container}>
        <div className={styles.sanctuaryStage}>
          <div className={styles.topHalo} aria-hidden="true" />
          <CornerVineFlourish className={styles.cornerFlourishTopLeft} />
          <CornerVineFlourish className={styles.cornerFlourishBottomRight} />

          {/* Celebratory Birthday & Keepsake Badge */}
          <div className={styles.celebrationBadge}>
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>🎂 Birthday Sanctuary • {giftContent.welcome.badge}</span>
            <Sparkles className="w-3.5 h-3.5 text-pink-300 shrink-0" />
          </div>

          {/* Main Shimmering Title */}
          <h1 className={styles.heroTitle}>
            <span className="text-shimmer">{giftContent.giftTitle}</span>
          </h1>

          {/* Ornate Dedication Line */}
          <div className={styles.dedicationRow}>
            <span className={styles.dividerRule} aria-hidden="true" />
            <p className={styles.dedicationText}>For {giftContent.recipientName}</p>
            <span className={styles.dividerRule} aria-hidden="true" />
          </div>

          {/* Welcoming Copy */}
          <p className={styles.subtitle}>{giftContent.welcome.subtitle}</p>

          {/* Compact Birthday & Shared Moments Feature Ribbon */}
          <div className={styles.highlightsStrip}>
            <span className={styles.highlightChip}>🎂 Birthday Keepsake</span>
            <span className={styles.highlightChip}>📸 Shared Moments</span>
            <span className={styles.highlightChip}>💌 Private Letters</span>
          </div>

          {/* Grand Entry & Quick Garden Actions */}
          <div className={styles.ctaRow}>
            <button
              type="button"
              onClick={handleEnterClick}
              className={styles.primaryCta}
            >
              <Heart className="w-5 h-5 fill-white/85 shrink-0" />
              <span>{giftContent.welcome.enterButtonText}</span>
            </button>

            {onOpenOurGarden && (
              <button
                type="button"
                onClick={handleOpenGardenClick}
                className={styles.secondaryCta}
              >
                <span>Open Our Garden 🌿</span>
              </button>
            )}
          </div>

          {/* Interactive Live Soundtrack Pill */}
          <div className={styles.soundDock}>
            <Music2 className="w-3.5 h-3.5 text-pink-300 shrink-0" />
            <span>
              {trackMeta.artist} — {trackMeta.label} {trackMeta.icon}
            </span>
            <button
              type="button"
              onClick={() => soundEngine.toggle()}
              className={styles.soundDockBtn}
            >
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => soundEngine.cycleTrack()}
              className={styles.soundSwitchLink}
            >
              Switch track
            </button>
          </div>
        </div>

        {/* Down indicator */}
        <div className={styles.scrollPrompt}>
          <span className="text-xs font-serif italic tracking-wide">Scroll gently</span>
          <ChevronDown className="w-4 h-4 text-pink-300" />
        </div>

        {/* Non-overlapping Phone Install, Alerts & 2-User Invite Dock */}
        <PwaInstallPrompt
          invitedUser={invitedUser}
          currentUsername={currentUsername}
          isAuthenticated={isAuthenticated}
          onUnlockInvitedUser={onUnlockInvitedUser}
          onDismissInvite={onDismissInvite}
        />
      </div>
    </section>
  );
};
