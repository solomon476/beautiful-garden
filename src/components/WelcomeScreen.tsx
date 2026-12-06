import React, { useState, useEffect, useMemo } from 'react';
import { Sparkles, Heart, ChevronDown, Music2, CalendarDays, Camera } from 'lucide-react';
import { giftContent } from '../data/giftContent';
import {
  getActiveChapter,
  type GardenChapter,
} from '../data/chapters';
import {
  soundEngine,
  type AmbientTrackId,
} from '../utils/audio';
import { isDecember12Date } from '../utils/chapterHelpers';
import { hangoutService } from '../services/gardenService';
import type { HangoutEntry } from '../types/garden';
import { getHangoutTimingState } from '../utils/dateParser';
import { PwaInstallPrompt } from './garden/PwaInstallPrompt';
import { ChapterSelectorStrip } from './ChapterSelectorStrip';
import { type InviteUserKey } from '../utils/pwaSetup';
import styles from './WelcomeScreen.module.css';

interface WelcomeScreenProps {
  onEnter: () => void;
  onOpenOurGarden?: () => void;
  onOpenArchive?: () => void;
  onOpenTime?: () => void;
  onOpenSound?: () => void;
  onScrollToSection?: (sectionId: string) => void;
  chapter?: GardenChapter;
  chapters?: GardenChapter[];
  selectedChapterId?: string;
  onSelectChapter?: (chapterId: string) => void;
  referenceDate?: Date;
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
  onOpenArchive,
  onOpenTime,
  onOpenSound,
  onScrollToSection,
  chapter = getActiveChapter(),
  chapters = [],
  selectedChapterId = chapter.id,
  onSelectChapter,
  referenceDate,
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
      .filter((h) => !h.id.startsWith('seed-') && h.status !== 'completed' && h.status !== 'declined')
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
    if (!soundEngine.isTrackUnconfigured()) {
      await soundEngine.start();
    }
    soundEngine.playSparkle();
    onEnter();
  };

  const handleOpenGardenClick = () => {
    soundEngine.playSparkle();
    onOpenOurGarden?.();
  };

  const trackMeta = soundEngine.getTrackMeta(track);
  const backdropPhoto = chapter.welcome.backdropPhoto;
  const isShorelineTheme = chapter.accentTheme === 'shoreline';
  const isVelvetTheme = chapter.accentTheme === 'velvet-date';
  const isDec12 = isDecember12Date(referenceDate ?? new Date(renderNowMs));
  const isTrackUnconfigured = track === 'unconfigured' || Boolean(chapter.welcome.requireExplicitSoundtrack && track !== 'chapter');
  const stageThemeClass = isShorelineTheme
    ? styles.themeShoreline
    : isVelvetTheme
    ? styles.themeVelvetDate
    : '';

  return (
    <section id="welcome" className={styles.section}>
      <div className={styles.container}>
        <div className={`${styles.sanctuaryStage} ${stageThemeClass}`}>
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
          <div className={styles.topHalo} aria-hidden="true" />
          <CornerVineFlourish className={styles.cornerFlourishTopLeft} />
          <CornerVineFlourish className={styles.cornerFlourishBottomRight} />

          {chapter.newChapterBanner && chapters.length > 1 && (
            <div className={styles.newChapterBanner}>{chapter.newChapterBanner}</div>
          )}

          {/* Chapter / Sanctuary Badge */}
          <div className={styles.celebrationBadge}>
            <Sparkles
              className={`w-3.5 h-3.5 ${isShorelineTheme ? 'text-sky-200' : 'text-amber-300'} shrink-0`}
            />
            <span>{chapter.welcome.badge}</span>
            <Sparkles
              className={`w-3.5 h-3.5 ${isShorelineTheme ? 'text-cyan-200' : 'text-pink-300'} shrink-0`}
            />
          </div>

          {/* Subtle Dec 12 anticipated lunch note ONLY on December 12 without altering Ch.1 */}
          {isDec12 && chapter.id === 'birthday-2026' && (
            <div className={styles.dec12NoticePill} role="status">
              <span>🕯️</span>
              <span>December 12 · Looking forward to today’s planned lunch — no rush, just saving the thought ✨</span>
            </div>
          )}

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

          {/* Chapter 2 Integrated Shared Photograph Frame (uses real archive/wallpaper photo) */}
          {isShorelineTheme && backdropPhoto && (
            <div className={styles.shorelinePhotoFrame}>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onScrollToSection?.('memories');
                }}
                className={styles.shorelinePhotoThumbBtn}
                title="View shared moments along the shore"
              >
                <img
                  src={backdropPhoto.url}
                  alt="Selected shared photo in Chapter 2"
                  className={styles.shorelinePhotoThumbImg}
                  style={{ objectPosition: backdropPhoto.objectPosition || 'center center' }}
                />
              </button>
              <div className={styles.shorelinePhotoMeta}>
                <p className={styles.shorelinePhotoLabel}>Selected Shoreline Photo</p>
                <p className={styles.shorelinePhotoCaption}>
                  Real shared keepsake framed inside this nighttide chapter.
                </p>
                {onOpenArchive && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playSparkle();
                      onOpenArchive();
                    }}
                    className={styles.shorelinePhotoBtn}
                  >
                    <Camera className="w-3 h-3 shrink-0" />
                    <span>Pick Photo from Our Archive</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Chapter 2 Interactive Shoreline Locations */}
          {isShorelineTheme && (
            <nav className={styles.shorelineLandmarks} aria-label="Shoreline interactive spots">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onScrollToSection?.('memories');
                }}
                className={styles.shorelineLandmarkBtn}
              >
                <span className={styles.shorelineLandmarkIcon} aria-hidden="true">🌊</span>
                <span className={styles.shorelineLandmarkTitle}>Water’s Edge</span>
                <span className={styles.shorelineLandmarkSub}>Photos & moments</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onScrollToSection?.('notes');
                }}
                className={styles.shorelineLandmarkBtn}
              >
                <span className={styles.shorelineLandmarkIcon} aria-hidden="true">🐚</span>
                <span className={styles.shorelineLandmarkTitle}>Tide Notes</span>
                <span className={styles.shorelineLandmarkSub}>Five whispers</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onScrollToSection?.('letter');
                }}
                className={styles.shorelineLandmarkBtn}
              >
                <span className={styles.shorelineLandmarkIcon} aria-hidden="true">🌕</span>
                <span className={styles.shorelineLandmarkTitle}>Moonlit Note</span>
                <span className={styles.shorelineLandmarkSub}>Chapter letter</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onOpenSound?.();
                }}
                className={styles.shorelineLandmarkBtn}
              >
                <span className={styles.shorelineLandmarkIcon} aria-hidden="true">🎶</span>
                <span className={styles.shorelineLandmarkTitle}>Nighttide Sound</span>
                <span className={styles.shorelineLandmarkSub}>Music & voice</span>
              </button>
            </nav>
          )}

          {/* Interactive Live Soundtrack Pill */}
          <div className={styles.soundDock}>
            <Music2
              className={`w-3.5 h-3.5 ${isShorelineTheme ? 'text-sky-300' : 'text-pink-300'} shrink-0`}
            />
            {isTrackUnconfigured ? (
              <>
                <span>Chapter 2 Soundtrack: Not chosen yet 🌙</span>
                {onOpenSound && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playSparkle();
                      onOpenSound();
                    }}
                    className={styles.soundDockBtn}
                  >
                    Choose Song
                  </button>
                )}
              </>
            ) : (
              <>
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
                {track === 'chapter' && onOpenSound ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playSparkle();
                      onOpenSound();
                    }}
                    className={styles.soundSwitchLink}
                  >
                    Configure in Sound Garden
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => soundEngine.cycleTrack()}
                    className={styles.soundSwitchLink}
                  >
                    Switch track
                  </button>
                )}
              </>
            )}
            {chapter.welcome.featuredSongHint && onOpenSound && !isTrackUnconfigured && (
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
