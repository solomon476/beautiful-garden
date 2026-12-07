import React, { useState, useEffect } from 'react';
import { Volume2, VolumeX, Heart, Disc3, Sparkles, Moon } from 'lucide-react';
import {
  soundEngine,
  type AmbientTrackId,
} from '../utils/audio';
import { notificationService } from '../services/notificationService';
import { authService } from '../services/gardenService';
import type { ChapterAccentTheme } from '../data/chapters';
import styles from './GardenHeader.module.css';

interface GardenHeaderProps {
  onScrollTo: (sectionId: string) => void;
  activeSection: string;
  onOpenOurGarden: () => void;
  accentTheme?: ChapterAccentTheme;
}

export const GardenHeader: React.FC<GardenHeaderProps> = ({
  onScrollTo,
  activeSection,
  onOpenOurGarden,
  accentTheme = 'rose',
}) => {
  const [isPlaying, setIsPlaying] = useState<boolean>(soundEngine.getIsPlaying());
  const [track, setTrack] = useState<AmbientTrackId>(soundEngine.getCurrentTrack());
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    const refreshCount = () => {
      const u = authService.getCurrentUser();
      setUnreadCount(notificationService.getUnreadCount(u.id));
    };
    refreshCount();
    const initialUser = authService.getCurrentUser();
    let activeId = initialUser.id;
    notificationService.syncCloudNotifications(initialUser.id);
    let cleanupRealtime = notificationService.initRealtime(initialUser.id);

    const unsubNotif = notificationService.subscribe(refreshCount);
    const unsubUser = authService.subscribeUser((newUser) => {
      refreshCount();
      if (newUser.id !== activeId) {
        activeId = newUser.id;
        cleanupRealtime();
        cleanupRealtime = notificationService.initRealtime(newUser.id);
        notificationService.syncCloudNotifications(newUser.id);
      }
    });
    return () => {
      unsubNotif();
      unsubUser();
      cleanupRealtime();
    };
  }, []);

  useEffect(() => {
    const unsubPlay = soundEngine.subscribe((playing) => {
      setIsPlaying(playing);
    });
    const unsubTrack = soundEngine.subscribeTrack((next) => {
      setTrack(next);
    });
    return () => {
      unsubPlay();
      unsubTrack();
    };
  }, []);

  const handleToggleSound = () => {
    soundEngine.toggle();
  };

  const handleCycleTrack = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextTrack = soundEngine.cycleTrack();
    setTrack(nextTrack);
    if (!soundEngine.getIsPlaying()) {
      void soundEngine.start();
    }
  };

  const trackMeta = soundEngine.getTrackMeta(track);

  const isMoonlit = accentTheme === 'moonlit-shoreline';

  const navItems = isMoonlit
    ? [
        { id: 'timing', label: 'Cove' },
        { id: 'memories', label: 'Gallery' },
        { id: 'shoreline-bottle', label: 'Bottle' },
        { id: 'notes', label: 'Flip Cards' },
        { id: 'surprise', label: 'Passes' },
        { id: 'letter', label: 'Letter' },
      ]
    : [
        { id: 'timing', label: 'Timing' },
        { id: 'memories', label: 'Memories' },
        { id: 'notes', label: 'Petal Notes' },
        { id: 'surprise', label: 'VIP Pass' },
        { id: 'letter', label: 'Keepsake' },
      ];

  return (
    <header className={`${styles.headerWrapper} ${isMoonlit ? styles.headerMoonlit : ''}`}>
      <div className={styles.headerPill}>
        {/* Brand / Title */}
        <button
          type="button"
          onClick={() => onScrollTo('welcome')}
          className={styles.brandBtn}
          aria-label="Return to top"
        >
          <div className={styles.brandIcon}>
            {isMoonlit ? (
              <Moon className="w-4 h-4 fill-white" />
            ) : (
              <Heart className="w-4 h-4 fill-white" />
            )}
          </div>
          <span className={styles.brandTitle}>
            <span className={styles.brandTitleText}>Perfect Time</span>
            <span className={styles.brandTulip} aria-hidden="true">
              {isMoonlit ? '🌙' : '🌷'}
            </span>
          </span>
        </button>

        {/* Quick Section Jump Pills (Desktop >= 920px) */}
        <nav className={styles.desktopNav} aria-label="Garden sections">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onScrollTo(item.id)}
                className={`${styles.navBtn} ${isActive ? styles.navBtnActive : ''}`}
              >
                {item.label}
              </button>
            );
          })}

          {/* Dedicated Our Garden Access */}
          <button
            type="button"
            onClick={onOpenOurGarden}
            className={styles.gardenDesktopBtn}
          >
            <Sparkles className={`w-3 h-3 shrink-0 ${isMoonlit ? 'text-amber-200' : 'text-pink-300'}`} />
            <span>{isMoonlit ? 'Shoreline Hub 🌙' : 'Our Garden 🌿'}</span>
            {unreadCount > 0 && <span className={styles.unreadDot} />}
          </button>
        </nav>

        {/* Background Music Toggle & Track Switcher + Mobile Garden Access */}
        <div className={styles.controlsGroup}>
          <button
            type="button"
            onClick={onOpenOurGarden}
            className={`mobile-garden-btn ${styles.gardenMobileBtn}`}
            aria-label="Open Our Garden"
          >
            <Sparkles className={`w-3 h-3 shrink-0 ${isMoonlit ? 'text-amber-200' : 'text-pink-300'}`} />
            <span>Garden</span>
            {unreadCount > 0 && <span className={styles.unreadDot} />}
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            className={`${styles.soundToggleBtn} ${isPlaying ? styles.soundToggleBtnPlaying : ''}`}
            title={
              isPlaying
                ? `Pause ${trackMeta.artist} — ${trackMeta.label}`
                : `Play ${trackMeta.artist} — ${trackMeta.label}`
            }
            aria-label={isPlaying ? 'Pause music' : 'Play music'}
          >
            {isPlaying ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className={styles.soundLabel}>
                  <span className={styles.soundLabelFull}>
                    {trackMeta.label} {trackMeta.icon}
                  </span>
                  <span className={styles.soundLabelCompact}>On</span>
                </span>
                <span className={styles.eqBars} aria-hidden="true">
                  <span className={styles.eqBar} style={{ animationDelay: '0s' }} />
                  <span className={styles.eqBar} style={{ animationDelay: '0.25s' }} />
                  <span className={styles.eqBar} style={{ animationDelay: '0.12s' }} />
                </span>
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5 shrink-0" />
                <span className={styles.soundLabel}>
                  <span className={styles.soundLabelFull}>Play {trackMeta.shortLabel}</span>
                  <span className={styles.soundLabelCompact}>Play</span>
                </span>
              </>
            )}
          </button>

          {/* Track Switcher Button: Cycles Piano -> Vocal -> Music Box */}
          <button
            type="button"
            onClick={handleCycleTrack}
            className={styles.trackBtn}
            title={`Soundtrack: ${trackMeta.label} (${trackMeta.description}). Tap to switch mode.`}
            aria-label="Switch background music mode"
          >
            <Disc3
              className={`w-3 h-3 text-pink-400 shrink-0 ${isPlaying ? styles.spinDisc : ''}`}
            />
            <span>{trackMeta.shortLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
