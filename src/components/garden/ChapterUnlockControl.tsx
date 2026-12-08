import React, { useState, useEffect } from 'react';
import { Sparkles, Lock, Unlock, ArrowRight } from 'lucide-react';
import confetti from 'canvas-confetti';
import { getVisibleChapters } from '../../data/chapters';
import { chapterUnlockService, type ChapterUnlockRecord } from '../../services/chapterUnlockService';
import { authService } from '../../services/gardenService';
import { soundEngine } from '../../utils/audio';
import { canUserControlChapterUnlock } from '../../utils/chapterHelpers';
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
  const [authedUsername, setAuthedUsername] = useState<string>(() =>
    (authService.getAuthenticatedUser()?.username || '').toLowerCase()
  );
  const [referenceDate, setReferenceDate] = useState<Date>(() => new Date());
  const [isConfirmingActivate, setIsConfirmingActivate] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);

  useEffect(() => {
    const refresh = () => setUnlockMap(chapterUnlockService.getUnlockMap());
    const unsub = chapterUnlockService.subscribe(refresh);
    const unsubAuth = authService.subscribeUser(() => {
      setAuthedUsername((authService.getAuthenticatedUser()?.username || '').toLowerCase());
    });
    const timer = window.setInterval(() => setReferenceDate(new Date()), 30_000);
    void chapterUnlockService.syncFromCloud();
    return () => {
      unsub();
      unsubAuth();
      window.clearInterval(timer);
    };
  }, []);

  // Hidden from Noella prior to Dec 12 so the chapter remains a surprise until event day;
  // starting Dec 12 both Solomon and Noella can toggle it (with 6:00 PM auto-open fallback).
  if (!canUserControlChapterUnlock(authedUsername, referenceDate)) {
    return null;
  }

  const record = unlockMap[TARGET_CHAPTER_ID];
  const unlockedIds = Object.values(unlockMap)
    .filter((r) => Boolean(r.unlocked))
    .map((r) => r.chapterId);
  const lockedIds = Object.values(unlockMap)
    .filter((r) => r.unlocked === false)
    .map((r) => r.chapterId);
  const isChapter2Live = getVisibleChapters(referenceDate, unlockedIds, lockedIds).some(
    (c) => c.id === TARGET_CHAPTER_ID
  );
  const isAutoLive = isChapter2Live && record?.unlocked !== true;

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
                {isChapter2Live
                  ? 'Chapter 2 is Live'
                  : authedUsername === 'solomon'
                    ? 'Chapter 2 · Shared Switch (Auto 6 PM)'
                    : 'Chapter 2 · Moonlit Shoreline'}
              </h4>
              <span className={`${styles.statusPill} ${isChapter2Live ? styles.statusPillLive : ''}`}>
                {isChapter2Live ? 'Active' : 'Dec 12 · 6 PM'}
              </span>
            </div>

            <p className={styles.desc}>
              {isChapter2Live
                ? isAutoLive
                  ? 'Auto-opened at 6:00 PM for Dec 12 evening — Chapter 2 is live for both of you while Chapter 1 stays saved.'
                  : `Activated${record?.updatedByName ? ` by ${record.updatedByName}` : ''} — Chapter 2 story, gallery & passes are open for both of you while Chapter 1 stays saved.`
                : isConfirmingActivate
                  ? 'Ready to bloom? Chapter 2 will open right now for both of you.'
                  : authedUsername === 'solomon'
                    ? 'Stays hidden until Dec 12 · 6:00 PM (auto-opens then if untouched). On Dec 12 both you and Noella can also toggle it early.'
                    : 'Opens automatically at 6:00 PM tonight — or tap Activate whenever you & Solomon are ready ✨'}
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
