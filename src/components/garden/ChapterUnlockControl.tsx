import React, { useState, useEffect } from 'react';
import { Sparkles, Lock, Unlock, ArrowRight } from 'lucide-react';
import confetti from 'canvas-confetti';
import { chapterUnlockService, type ChapterUnlockRecord } from '../../services/chapterUnlockService';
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
  const [isSolomonOwner, setIsSolomonOwner] = useState<boolean>(() => {
    const authed = authService.getAuthenticatedUser();
    return Boolean(authed && authed.username === 'solomon');
  });
  const [isConfirmingActivate, setIsConfirmingActivate] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);

  useEffect(() => {
    const refresh = () => setUnlockMap(chapterUnlockService.getUnlockMap());
    const unsub = chapterUnlockService.subscribe(refresh);
    const unsubAuth = authService.subscribeUser(() => {
      const authed = authService.getAuthenticatedUser();
      setIsSolomonOwner(Boolean(authed && authed.username === 'solomon'));
    });
    void chapterUnlockService.syncFromCloud();
    return () => {
      unsub();
      unsubAuth();
    };
  }, []);

  // Only Solomon sees unreleased Chapter 2 controls; Noella only sees Chapter 2 once live.
  if (!isSolomonOwner) {
    return null;
  }

  const record = unlockMap[TARGET_CHAPTER_ID];
  const isChapter2Live = Boolean(record?.unlocked);

  const handleToggleChapter2 = async () => {
    if (isBusy) return;
    if (!isChapter2Live && !isConfirmingActivate) {
      soundEngine.playSparkle();
      setIsConfirmingActivate(true);
      return;
    }

    setIsBusy(true);
    try {
      const nextState = !isChapter2Live;
      await chapterUnlockService.setChapterUnlocked(TARGET_CHAPTER_ID, nextState);
      setIsConfirmingActivate(false);
      if (nextState) {
        soundEngine.playHarpStrum();
        confetti({
          particleCount: 70,
          spread: 78,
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
                {isChapter2Live ? 'Chapter 2 is Live' : 'Chapter 2 · Private Solomon Control'}
              </h4>
              <span className={`${styles.statusPill} ${isChapter2Live ? styles.statusPillLive : ''}`}>
                {isChapter2Live ? 'Active' : 'Hidden'}
              </span>
            </div>

            <p className={styles.desc}>
              {isChapter2Live
                ? `Activated${record?.updatedByName ? ` by ${record.updatedByName}` : ''} — Chapter 2 story, 5 notes & photo pictorial are open for both of you while Chapter 1 stays saved.`
                : isConfirmingActivate
                ? 'Ready to bloom? Only reveal Chapter 2 once a real shared moment has happened.'
                : 'Completely hidden from Noella until you choose to activate it here after you link up.'}
            </p>
          </div>
        </div>

        <div className={styles.actions}>
          {isConfirmingActivate && !isChapter2Live ? (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleToggleChapter2}
                className={styles.activateBtn}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isBusy ? 'Revealing...' : 'Yes, Reveal Chapter 2 ✨'}</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setIsConfirmingActivate(false)}
                className={`${styles.activateBtn} ${styles.lockBtn}`}
              >
                <span>Not Yet</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleToggleChapter2}
              className={`${styles.activateBtn} ${isChapter2Live ? styles.lockBtn : ''}`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isChapter2Live ? 'Hide Back to Ch. 1' : 'Activate Chapter 2 ✨'}</span>
            </button>
          )}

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
