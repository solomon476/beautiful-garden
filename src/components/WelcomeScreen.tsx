import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Sparkles, Heart, ChevronDown, Music2, CalendarDays } from 'lucide-react';
import confetti from 'canvas-confetti';
import { giftContent } from '../data/giftContent';
import {
  getActiveChapter,
  type GardenChapter,
} from '../data/chapters';
import {
  soundEngine,
  type AmbientTrackId,
} from '../utils/audio';
import { hangoutService } from '../services/gardenService';
import type { HangoutEntry } from '../types/garden';
import { getHangoutTimingState } from '../utils/dateParser';
import { PwaInstallPrompt } from './garden/PwaInstallPrompt';
import { ChapterSelectorStrip } from './ChapterSelectorStrip';
import { isDecember12Date } from '../utils/chapterHelpers';
import { MoonlitShorelineStage } from './moonlit/MoonlitShorelineStage';
import { FirstLightStage } from './firstlight/FirstLightStage';
import { type InviteUserKey } from '../utils/pwaSetup';
import styles from './WelcomeScreen.module.css';

interface WelcomeScreenProps {
  onEnter: () => void;
  onScrollToSection?: (sectionId: string) => void;
  onOpenOurGarden?: () => void;
  onOpenArchive?: () => void;
  onOpenTime?: () => void;
  onOpenSound?: () => void;
  onOpenCapsule?: () => void;
  chapter?: GardenChapter;
  chapters?: GardenChapter[];
  selectedChapterId?: string;
  onSelectChapter?: (chapterId: string) => void;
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
  onScrollToSection,
  onOpenOurGarden,
  onOpenArchive,
  onOpenTime,
  onOpenSound,
  onOpenCapsule,
  chapter = getActiveChapter(),
  chapters = [],
  selectedChapterId = chapter.id,
  onSelectChapter,
  invitedUser = null,
  currentUsername = 'solomon',
  isAuthenticated = false,
  onUnlockInvitedUser,
  onDismissInvite,
}) => {
  const [isPlaying, setIsPlaying] = useState<boolean>(soundEngine.getIsPlaying());
  const [track, setTrack] = useState<AmbientTrackId>(soundEngine.getCurrentTrack());
  const [hangouts, setHangouts] = useState<HangoutEntry[]>(() =>
    hangoutService.getCachedHangouts()
  );
  const [renderNowMs] = useState<number>(() => Date.now());
  const [bloomChapterId, setBloomChapterId] = useState<string | null>(null);
  const showChapter2Bloom =
    chapter.id === 'december-linkup-2026' && bloomChapterId === 'december-linkup-2026';
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Trigger a one-time Velvet & Gold Bloom curtain the first time Chapter 2 opens
  useEffect(() => {
    if (chapter.id !== 'december-linkup-2026' || typeof window === 'undefined') {
      return;
    }
    const REVEAL_KEY = 'pt_ch2_reveal_seen_v1';
    let alreadySeen = false;
    try {
      alreadySeen = window.localStorage.getItem(REVEAL_KEY) === '1';
      if (!alreadySeen) {
        window.localStorage.setItem(REVEAL_KEY, '1');
      }
    } catch {
      alreadySeen = true;
    }
    if (alreadySeen) return;

    const startTimer = window.setTimeout(() => {
      setBloomChapterId('december-linkup-2026');
      try {
        confetti({
          particleCount: 55,
          spread: 85,
          origin: { y: 0.42 },
          colors: ['#fbbf24', '#f472b6', '#fda4af', '#ffffff'],
        });
      } catch {
        // ignore headless environments without canvas
      }
    }, 20);
    const endTimer = window.setTimeout(() => setBloomChapterId(null), 2650);
    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(endTimer);
    };
  }, [chapter.id]);

  // Smooth 3D card perspective parallax via CSS custom properties (no re-renders per frame)
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const applyTilt = (normX: number, normY: number) => {
      const clampedX = Math.max(-1, Math.min(1, normX));
      const clampedY = Math.max(-1, Math.min(1, normY));
      el.style.setProperty('--tilt-x', `${(-clampedY * 3.4).toFixed(2)}deg`);
      el.style.setProperty('--tilt-y', `${(clampedX * 3.8).toFixed(2)}deg`);
      el.style.setProperty('--bg-shift-x', `${(-clampedX * 10).toFixed(1)}px`);
      el.style.setProperty('--bg-shift-y', `${(-clampedY * 8).toFixed(1)}px`);
      el.style.setProperty('--glow-x', `${(50 + clampedX * 26).toFixed(1)}%`);
      el.style.setProperty('--glow-y', `${(35 + clampedY * 22).toFixed(1)}%`);
    };

    const handleDeviceOrientation = (ev: DeviceOrientationEvent) => {
      if (ev.gamma == null || ev.beta == null) return;
      const nx = Math.max(-25, Math.min(25, ev.gamma)) / 25;
      const ny = Math.max(-25, Math.min(25, ev.beta - 38)) / 25;
      applyTilt(nx, ny);
    };

    window.addEventListener('deviceorientation', handleDeviceOrientation, { passive: true });
    return () => window.removeEventListener('deviceorientation', handleDeviceOrientation);
  }, []);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el || e.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    el.style.setProperty('--tilt-x', `${(-ny * 3.4).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${(nx * 3.8).toFixed(2)}deg`);
    el.style.setProperty('--bg-shift-x', `${(-nx * 10).toFixed(1)}px`);
    el.style.setProperty('--bg-shift-y', `${(-ny * 8).toFixed(1)}px`);
    el.style.setProperty('--glow-x', `${(50 + nx * 28).toFixed(1)}%`);
    el.style.setProperty('--glow-y', `${(38 + ny * 24).toFixed(1)}%`);
  };

  const handleStagePointerLeave = () => {
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
    el.style.setProperty('--bg-shift-x', '0px');
    el.style.setProperty('--bg-shift-y', '0px');
    el.style.setProperty('--glow-x', '50%');
    el.style.setProperty('--glow-y', '35%');
  };

  useEffect(() => {
    const unsubPlay = soundEngine.subscribe(setIsPlaying);
    const unsubTrack = soundEngine.subscribeTrack(setTrack);
    let mounted = true;

    const refreshHangouts = () => {
      hangoutService
        .getHangouts()
        .then((list) => {
          if (mounted) setHangouts(list);
        })
        .catch(() => {});
    };
    refreshHangouts();
    window.addEventListener('garden-hangouts-updated', refreshHangouts);

    return () => {
      mounted = false;
      unsubPlay();
      unsubTrack();
      window.removeEventListener('garden-hangouts-updated', refreshHangouts);
    };
  }, []);

  const upcomingDateTeaser = useMemo(() => {
    const now = new Date(renderNowMs);
    const candidates = hangouts
      .filter((h) => !h.id.startsWith('seed-') && (h.status === 'confirmed' || h.status === 'interested'))
      .map((h) => ({
        hangout: h,
        timing: getHangoutTimingState(h.proposedDate, now, {
          title: h.title,
          createdAt: h.createdAt,
        }),
      }))
      .filter((item) => item.timing.phase === 'happening_now' || item.timing.phase === 'upcoming')
      .sort(
        (a, b) =>
          (a.timing.targetDate?.getTime() || Number.MAX_SAFE_INTEGER) -
          (b.timing.targetDate?.getTime() || Number.MAX_SAFE_INTEGER)
      );

    if (candidates.length === 0) return null;
    const next = candidates[0];
    if (next.timing.phase === 'happening_now') {
      return { title: next.hangout.title, whenLabel: 'Today ✨' };
    }
    const target = next.timing.targetDate;
    const daysLeft = target
      ? Math.max(0, Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
      : null;
    const dateShort = target
      ? target.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
      : next.hangout.proposedDate || '';
    return {
      title: next.hangout.title,
      whenLabel: daysLeft === 0 ? 'Today ✨' : daysLeft === 1 ? 'Tomorrow' : `${dateShort}${daysLeft ? ` • in ${daysLeft}d` : ''}`,
    };
  }, [hangouts, renderNowMs]);

  const handleEnterClick = async () => {
    await soundEngine.start();
    soundEngine.playSparkle();
    onEnter();
  };

  const handleOpenGardenClick = () => {
    soundEngine.playSparkle();
    onOpenOurGarden?.();
  };

  const trackMeta = soundEngine.getTrackMeta(track);
  const backdropPhoto = chapter.welcome.backdropPhoto;
  const isVelvetTheme = chapter.accentTheme === 'velvet-date';
  const showDec12Pill = chapter.id === 'birthday-2026' && isDecember12Date();

  if (chapter.accentTheme === 'first-light') {
    return (
      <FirstLightStage
        chapter={chapter}
        chapters={chapters}
        selectedChapterId={selectedChapterId}
        onSelectChapter={onSelectChapter}
        onEnter={onEnter}
        onScrollToSection={onScrollToSection}
        onOpenCapsule={onOpenCapsule}
        invitedUser={invitedUser}
        currentUsername={currentUsername}
        isAuthenticated={isAuthenticated}
        onUnlockInvitedUser={onUnlockInvitedUser}
        onDismissInvite={onDismissInvite}
      />
    );
  }

  if (chapter.accentTheme === 'moonlit-shoreline') {
    return (
      <MoonlitShorelineStage
        chapter={chapter}
        chapters={chapters}
        onSelectChapter={onSelectChapter}
        onEnter={onEnter}
        onScrollToSection={onScrollToSection}
        onOpenOurGarden={onOpenOurGarden}
        onOpenArchive={onOpenArchive}
        onOpenSound={onOpenSound}
        invitedUser={invitedUser}
        currentUsername={currentUsername}
        isAuthenticated={isAuthenticated}
        onUnlockInvitedUser={onUnlockInvitedUser}
        onDismissInvite={onDismissInvite}
      />
    );
  }

  return (
    <section id="welcome" className={styles.section}>
      <div className={styles.container}>
        <div className={styles.sanctuaryPerspectiveWrap}>
          <div
            ref={stageRef}
            onPointerMove={handleStagePointerMove}
            onPointerLeave={handleStagePointerLeave}
            className={`${styles.sanctuaryStage} ${
              isVelvetTheme ? styles.themeVelvetDate : ''
            }`}
          >
            {backdropPhoto && (
              <div className={styles.heroBackdropLayer} aria-hidden="true">
                <img
                  src={backdropPhoto.url}
                  alt=""
                  className={`${styles.heroBackdropImg} ${
                    backdropPhoto.monochrome !== false
                      ? styles.heroBackdropMonochrome
                      : styles.heroBackdropSoft
                  }`}
                  style={{ objectPosition: backdropPhoto.objectPosition || 'center center' }}
                />
                <div className={styles.heroBackdropVignette} />
              </div>
            )}
            <div className={styles.stageGlintOverlay} aria-hidden="true" />
            {showChapter2Bloom && (
              <div className={styles.chapterBloomReveal} aria-hidden="true">
                <span className={styles.chapterBloomTag}>✨ Chapter 2 Has Bloomed</span>
              </div>
            )}
            <div className={styles.topHalo} aria-hidden="true" />
            <CornerVineFlourish className={styles.cornerFlourishTopLeft} />
            <CornerVineFlourish className={styles.cornerFlourishBottomRight} />

          {chapter.newChapterBanner && chapters.length > 1 && (
            <div className={styles.newChapterBanner}>{chapter.newChapterBanner}</div>
          )}

          {showDec12Pill && (
            <div className={styles.dec12NoticePill}>
              ✨ Dec 12 · Hoping for a quiet lunch together if the day aligns
            </div>
          )}

          {/* Chapter / Sanctuary Badge */}
          <div className={styles.celebrationBadge}>
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>{chapter.welcome.badge}</span>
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
          <p className={styles.subtitle}>{chapter.welcome.subtitle}</p>

          {/* Compact Chapter & Shared Moments Feature Ribbon */}
          <div className={styles.highlightsStrip}>
            {chapter.welcome.chips.map((chip, idx) => (
              <span key={idx} className={styles.highlightChip}>
                {chip}
              </span>
            ))}
          </div>

          {/* Grand Entry & Quick Garden Actions */}
          <div className={styles.ctaRow}>
            <button
              type="button"
              onClick={handleEnterClick}
              className={styles.primaryCta}
            >
              <Heart className="w-5 h-5 fill-white/85 shrink-0" />
              <span>{chapter.welcome.enterButtonText}</span>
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
            {chapter.welcome.featuredSongHint && onOpenSound && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onOpenSound();
                }}
                className={styles.soundSwitchLink}
                title={chapter.welcome.featuredSongHint.note}
              >
                • {chapter.welcome.featuredSongHint.title} 🎵
              </button>
            )}
          </div>

          {/* Dynamic Pre-Event Next Date Teaser (only shown when a real upcoming plan exists in Our Time) */}
          {upcomingDateTeaser && onOpenTime && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playSparkle();
                onOpenTime();
              }}
              className={styles.upcomingTeaserBtn}
              title="View upcoming date in Our Time"
            >
              <CalendarDays className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>
                Next Up: <strong>{upcomingDateTeaser.title}</strong> ({upcomingDateTeaser.whenLabel})
              </span>
            </button>
          )}

          {/* Multi-Chapter Switcher (activates automatically once Chapter 2+ is added) */}
          {onSelectChapter && (
            <ChapterSelectorStrip
              chapters={chapters}
              selectedChapterId={selectedChapterId}
              onSelectChapter={onSelectChapter}
              compact
            />
          )}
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
