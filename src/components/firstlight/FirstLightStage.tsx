import React, { useEffect, useState } from 'react';
import {
  CalendarCheck2,
  Clock,
  Mail,
  Mic,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { GardenChapter } from '../../data/chapters';
import { soundEngine } from '../../utils/audio';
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
  invitedUser?: InviteUserKey | null;
  currentUsername?: string;
  isAuthenticated?: boolean;
  onUnlockInvitedUser?: (userKey: InviteUserKey) => void;
  onDismissInvite?: () => void;
}

export const FirstLightStage: React.FC<FirstLightStageProps> = ({
  chapter,
  chapters,
  selectedChapterId,
  onSelectChapter,
  onEnter,
  onScrollToSection,
  invitedUser = null,
  currentUsername = 'solomon',
  isAuthenticated = false,
  onUnlockInvitedUser,
  onDismissInvite,
}) => {
  const [isPlaying, setIsPlaying] = useState<boolean>(soundEngine.getIsPlaying());

  useEffect(() => {
    const unsub = soundEngine.subscribe(setIsPlaying);
    return () => unsub();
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

    const timer = window.setTimeout(() => {
      try {
        confetti({
          particleCount: 80,
          spread: 95,
          origin: { y: 0.42 },
          colors: ['#fde68a', '#f59e0b', '#fbbf24', '#ffffff', '#fda4af'],
        });
      } catch {
        // ignore headless envs without canvas
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, []);

  const handleToggleMusic = () => {
    if (!soundEngine.getIsPlaying()) {
      void soundEngine.start();
    } else {
      soundEngine.toggle();
    }
  };

  const jump = (sectionId: string) => {
    soundEngine.playSparkle();
    if (onScrollToSection) {
      onScrollToSection(sectionId);
    } else {
      onEnter();
    }
  };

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
                <span>{chapter.welcome.badge}</span>
              </span>
            </div>
          </div>
        )}

        <h1 className={styles.stageHeadline}>{chapter.welcome.headline}</h1>
        <p className={styles.stageSubtitle}>{chapter.welcome.subtitle}</p>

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
            <span>{isPlaying ? 'Pause Midnight Chimes' : 'Play Midnight Chimes'}</span>
          </button>
        </div>

        <div className={styles.portalGrid}>
          <button type="button" onClick={() => jump('timing')} className={styles.portalCard}>
            <span className={styles.portalIconWrap}>
              <Clock className="w-4 h-4" />
            </span>
            <span className={styles.portalTitle}>2026 Timeline</span>
            <span className={styles.portalDesc}>From Birthday to Dec 12 &amp; Christmas</span>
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
            <span className={styles.portalDesc}>Shared list of plans to tick off together</span>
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

          <button type="button" onClick={() => jump('letter')} className={styles.portalCard}>
            <span className={styles.portalIconWrap}>
              <Mail className="w-4 h-4" />
            </span>
            <span className={styles.portalTitle}>Midnight Note</span>
            <span className={styles.portalDesc}>A short grounded note for 2027</span>
          </button>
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
