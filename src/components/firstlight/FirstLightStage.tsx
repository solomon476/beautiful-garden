import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarCheck2,
  Clock,
  Hourglass,
  Mail,
  MessageCircle,
  Mic,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { GardenChapter } from '../../data/chapters';
import { soundEngine } from '../../utils/audio';
import { getMidnightCountdown2027 } from '../../utils/chapter3Helpers';
import { ChapterSelectorStrip } from '../ChapterSelectorStrip';
import { PwaInstallPrompt } from '../garden/PwaInstallPrompt';
import { type InviteUserKey } from '../../utils/pwaSetup';
import styles from './FirstLight.module.css';

interface FirstLightStageProps {
  chapter: GardenChapter;
  chapters: GardenChapter[];
  selectedChapterId: string;
  onSelectChapter?: (chapterId: string) => void;
  onEnter: () => void;
  onScrollToSection?: (sectionId: string) => void;
  onOpenCapsule?: () => void;
  invitedUser?: InviteUserKey | null;
  currentUsername?: string;
  isAuthenticated?: boolean;
  onUnlockInvitedUser?: (userKey: InviteUserKey) => void;
  onDismissInvite?: () => void;
}

function fireMidnightFireworks(): void {
  try {
    const colors = ['#fde68a', '#f59e0b', '#fbbf24', '#ffffff', '#e2e8f0'];
    confetti({ particleCount: 70, spread: 80, origin: { x: 0.25, y: 0.42 }, colors });
    window.setTimeout(() => {
      confetti({ particleCount: 70, spread: 85, origin: { x: 0.75, y: 0.38 }, colors });
    }, 220);
    window.setTimeout(() => {
      confetti({ particleCount: 95, spread: 110, origin: { x: 0.5, y: 0.32 }, colors });
    }, 480);
  } catch {
    // ignore headless envs without canvas
  }
}

export const FirstLightStage: React.FC<FirstLightStageProps> = ({
  chapter,
  chapters,
  selectedChapterId,
  onSelectChapter,
  onEnter,
  onScrollToSection,
  onOpenCapsule,
  invitedUser = null,
  currentUsername = 'solomon',
  isAuthenticated = false,
  onUnlockInvitedUser,
  onDismissInvite,
}) => {
  const [isPlaying, setIsPlaying] = useState<boolean>(soundEngine.getIsPlaying());
  const [countdown, setCountdown] = useState(() => getMidnightCountdown2027());
  const firedMidnightRef = useRef<boolean>(countdown.isArrived);

  useEffect(() => {
    const unsub = soundEngine.subscribe(setIsPlaying);
    return () => unsub();
  }, []);

  // Live 1-second midnight digital clock + automatic fireworks transition at 00:00
  useEffect(() => {
    const tick = () => {
      const next = getMidnightCountdown2027(new Date());
      setCountdown(next);
      if (next.isArrived && !firedMidnightRef.current) {
        firedMidnightRef.current = true;
        fireMidnightFireworks();
      }
    };
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // One-time golden midnight celebration curtain the first time Chapter 3 opens
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const KEY = 'pt_ch3_reveal_seen_v1';
    let seen = false;
    try {
      seen = window.localStorage.getItem(KEY) === '1';
      if (!seen) window.localStorage.setItem(KEY, '1');
    } catch {
      seen = true;
    }
    if (seen) return;

    const timer = window.setTimeout(fireMidnightFireworks, 180);
    return () => window.clearTimeout(timer);
  }, []);

  const handleToggleMusic = () => {
    if (!soundEngine.getIsPlaying()) {
      void soundEngine.start();
    } else {
      soundEngine.toggle();
    }
  };

  const handleReplayFireworks = () => {
    soundEngine.playHarpStrum();
    fireMidnightFireworks();
  };

  const jump = (sectionId: string) => {
    soundEngine.playSparkle();
    if (onScrollToSection) {
      onScrollToSection(sectionId);
    } else {
      onEnter();
    }
  };

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <section id="welcome" className={styles.stageSection}>
      <div className={styles.stageCard}>
        {chapter.welcome.backdropPhoto?.url && (
          <div className={styles.horizonPreview}>
            <img
              src={chapter.welcome.backdropPhoto.url}
              alt="Midnight indigo fading into golden dawn"
              className={styles.horizonImg}
            />
            <div className={styles.horizonOverlay}>
              <span className={styles.datePill}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Solomon × Bonnie • {chapter.welcome.badge}</span>
              </span>
            </div>
          </div>
        )}

        <h1 className={styles.stageHeadline}>{chapter.welcome.headline}</h1>
        <p className={styles.stageSubtitle}>{chapter.welcome.subtitle}</p>

        {/* Live Midnight Digital Clock / Arrival Banner */}
        <div
          className={`${styles.clockPanel} ${
            countdown.isFinalTenSeconds ? styles.clockPanelFinal : ''
          }`}
        >
          {countdown.isArrived ? (
            <div className={styles.clockArrived}>
              <span className={styles.clockArrivedTitle}>00:00. A new year. ✨</span>
              <span className={styles.clockArrivedSub}>
                Happy New Year, Bonnie. Thank you for being one of the people who made my 2026 a little more meaningful.
              </span>
              <span className={styles.clockArrivedSub}>
                Peace, growth, happiness, and everything you’ve quietly been wishing for — take care of yourself. Always.
              </span>
            </div>
          ) : countdown.isFinalTenSeconds ? (
            <div className={styles.clockArrived}>
              <span className={styles.finalTenDigit}>{countdown.totalSecondsLeft}</span>
              <span className={styles.clockArrivedSub}>Final seconds of 2026...</span>
            </div>
          ) : (
            <div className={styles.clockGrid} aria-label="Countdown to January 1, 2027">
              <div className={styles.clockUnit}>
                <span className={styles.clockDigits}>{pad(countdown.days)}</span>
                <span className={styles.clockLabel}>Days</span>
              </div>
              <div className={styles.clockUnit}>
                <span className={styles.clockDigits}>{pad(countdown.hours)}</span>
                <span className={styles.clockLabel}>Hours</span>
              </div>
              <div className={styles.clockUnit}>
                <span className={styles.clockDigits}>{pad(countdown.minutes)}</span>
                <span className={styles.clockLabel}>Mins</span>
              </div>
              <div className={styles.clockUnit}>
                <span className={styles.clockDigits}>{pad(countdown.seconds)}</span>
                <span className={styles.clockLabel}>Secs</span>
              </div>
            </div>
          )}
        </div>

        {onSelectChapter && (
          <ChapterSelectorStrip
            chapters={chapters}
            selectedChapterId={selectedChapterId}
            onSelectChapter={onSelectChapter}
            compact
          />
        )}

        <div className={styles.stageActions} style={{ marginTop: '1.35rem' }}>
          <button type="button" onClick={onEnter} className={styles.primaryGoldBtn}>
            <Sparkles className="w-4 h-4" />
            <span>{chapter.welcome.enterButtonText}</span>
          </button>

          <button type="button" onClick={handleToggleMusic} className={styles.secondaryGoldBtn}>
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isPlaying ? 'Pause Flying' : 'Play Flying — Tom Odell'}</span>
          </button>

          <button type="button" onClick={handleReplayFireworks} className={styles.secondaryGoldBtn}>
            <Sparkles className="w-4 h-4" />
            <span>Fireworks 🎆</span>
          </button>

          <a
            href="/before-the-year-turns.html"
            className={styles.secondaryGoldBtn}
            style={{ textDecoration: 'none' }}
          >
            <span>Before the Year Turns... ↗</span>
          </a>
        </div>

        <div className={styles.portalGrid}>
          <button
            type="button"
            onClick={() => jump('first-light-universe')}
            className={styles.portalCard}
          >
            <span className={styles.portalIconWrap}>
              <Sparkles className="w-4 h-4" />
            </span>
            <span className={styles.portalTitle}>Our Universe</span>
            <span className={styles.portalDesc}>Interactive star map of our moments</span>
          </button>

          <button
            type="button"
            onClick={() => jump('first-light-plans')}
            className={styles.portalCard}
          >
            <span className={styles.portalIconWrap}>
              <CalendarCheck2 className="w-4 h-4" />
            </span>
            <span className={styles.portalTitle}>2027 Firsts</span>
            <span className={styles.portalDesc}>Shared bucket list &amp; goals</span>
          </button>

          <button
            type="button"
            onClick={() => jump('first-light-games')}
            className={styles.portalCard}
          >
            <span className={styles.portalIconWrap}>
              <MessageCircle className="w-4 h-4" />
            </span>
            <span className={styles.portalTitle}>This or That</span>
            <span className={styles.portalDesc}>Sealed picks &amp; deep prompts</span>
          </button>

          <button
            type="button"
            onClick={() => jump('first-light-voices')}
            className={styles.portalCard}
          >
            <span className={styles.portalIconWrap}>
              <Mic className="w-4 h-4" />
            </span>
            <span className={styles.portalTitle}>Voice Exchange</span>
            <span className={styles.portalDesc}>Trade real New Year voice notes</span>
          </button>

          <button type="button" onClick={() => jump('timing')} className={styles.portalCard}>
            <span className={styles.portalIconWrap}>
              <Clock className="w-4 h-4" />
            </span>
            <span className={styles.portalTitle}>2026 Timeline</span>
            <span className={styles.portalDesc}>Milestones &amp; random memory</span>
          </button>

          <button type="button" onClick={() => jump('letter')} className={styles.portalCard}>
            <span className={styles.portalIconWrap}>
              <Mail className="w-4 h-4" />
            </span>
            <span className={styles.portalTitle}>Midnight Note</span>
            <span className={styles.portalDesc}>Sealed letter for Jan 1, 2027</span>
          </button>

          {onOpenCapsule && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playSparkle();
                onOpenCapsule();
              }}
              className={styles.portalCard}
            >
              <span className={styles.portalIconWrap}>
                <Hourglass className="w-4 h-4" />
              </span>
              <span className={styles.portalTitle}>Time Capsule</span>
              <span className={styles.portalDesc}>Seal letters for Dec 31, 2027</span>
            </button>
          )}
        </div>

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
