import React, { useState, useEffect } from 'react';
import { Sparkles, Lock, Unlock, ArrowRight } from 'lucide-react';
import confetti from 'canvas-confetti';
import { chapterUnlockService, type ChapterUnlockRecord } from '../../services/chapterUnlockService';
import { CHAPTERS } from '../../data/chapters';
import { isChapterActivated } from '../../utils/chapterHelpers';
import { authService } from '../../services/gardenService';
import { soundEngine } from '../../utils/audio';
import styles from './ChapterUnlockControl.module.css';

const TARGET_CHAPTER_ID = 'december-linkup-2026';

interface ChapterUnlockControlProps {
  compact?: boolean;
  onJumpToHome?: () => void;
}

export const ChapterUnlockControl: React.FC<ChapterUnlockControlProps> = ({
  compact = false,
  onJumpToHome,
}) => {
  const [unlockMap, setUnlockMap] = useState<Record<string, ChapterUnlockRecord>>(() =>
    chapterUnlockService.getUnlockMap()
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    authService.isAuthenticated()
  );
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const refresh = () => setUnlockMap(chapterUnlockService.getUnlockMap());
    const unsub = chapterUnlockService.subscribe(refresh);
    const unsubAuth = authService.subscribeUser(() =>
      setIsAuthenticated(authService.isAuthenticated())
    );
    const refreshDate = () => setNow(new Date());
    const timer = window.setInterval(refreshDate, 60_000);
    document.addEventListener('visibilitychange', refreshDate);
    void chapterUnlockService.syncFromCloud();
    return () => {
      unsub();
      unsubAuth();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshDate);
    };
  }, []);

  const targetChapter = CHAPTERS.find((c) => c.id === TARGET_CHAPTER_ID);
  if (!isChapterActivated(targetChapter?.activateAt, now)) {
    return null;
  }

  const record = unlockMap[TARGET_CHAPTER_ID];
  const isChapter2Live = Boolean(record?.unlocked);

  const handleToggleChapter2 = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const nextState = !isChapter2Live;
      await chapterUnlockService.setChapterUnlocked(TARGET_CHAPTER_ID, nextState);
      if (nextState) {
        soundEngine.playHarpStrum();
        confetti({
          particleCount: 55,
          spread: 70,
          origin: { y: 0.65 },
          colors: ['#f472b6', '#fbbf24', '#ffffff'],
        });
      } else {
        soundEngine.playSparkle();
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className={`${styles.card} ${compact ? styles.cardCompact : ''} ${
        isChapter2Live ? styles.cardLive : ''
      }`}
    >
      <div className={styles.row}>
        <div className={styles.lead}>
          <div className={`${styles.iconTile} ${isChapter2Live ? styles.iconTileLive : ''}`}>
            {isChapter2Live ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>

          <div className="min-w-0">
            <div className={styles.titleRow}>
              <h4 className={styles.title}>
                {isChapter2Live ? 'Chapter 2 is Live' : 'Chapter 2 · Ready When You Link Up'}
              </h4>
              <span className={`${styles.statusPill} ${isChapter2Live ? styles.statusPillLive : ''}`}>
                {isChapter2Live ? 'Active' : 'Locked'}
              </span>
            </div>

            <p className={styles.desc}>
              {isChapter2Live
                ? `Activated${record?.updatedByName ? ` by ${record.updatedByName}` : ''} — Chapter 2 story, 5 notes & photo pictorial are open while Chapter 1 stays saved.`
                : 'Dec 12 date sparkle triggers automatically, while Chapter 2 waits until either of you taps to unlock it together.'}
            </p>
            {!isAuthenticated && (
              <p className={styles.authHint}>
                Previewing locally — sign in with your passcode so activating Chapter 2 syncs to both phones.
              </p>
            )}
          </div>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            disabled={isBusy}
            onClick={handleToggleChapter2}
            className={`${styles.activateBtn} ${isChapter2Live ? styles.lockBtn : ''}`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isChapter2Live ? 'Lock Back to Ch. 1' : 'Activate Chapter 2 ✨'}</span>
          </button>

          {isChapter2Live && onJumpToHome && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playSparkle();
                onJumpToHome();
              }}
              className={styles.homeBtn}
            >
              <span>View on Home</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
