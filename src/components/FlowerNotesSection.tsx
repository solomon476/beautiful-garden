import React, { useState, useEffect } from 'react';
import { Sparkles, CheckCircle2, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import { type FlowerNoteItem } from '../data/giftContent';
import { getActiveChapter, type GardenChapter } from '../data/chapters';
import { chapterStateService } from '../services/chapterStateService';
import { soundEngine } from '../utils/audio';
import { GardenHeartButton } from './garden/GardenHeartButton';
import styles from './FlowerNotesSection.module.css';

interface FlowerNotesSectionProps {
  chapter?: GardenChapter;
}

export const FlowerNotesSection: React.FC<FlowerNotesSectionProps> = ({
  chapter = getActiveChapter(),
}) => {
  const [uiState, setUiState] = useState(() => chapterStateService.getState());
  const [activeNoteState, setActiveNoteState] = useState<{
    chapterId: string;
    note: FlowerNoteItem;
  } | null>(null);

  useEffect(() => {
    return chapterStateService.subscribe(() => {
      setUiState(chapterStateService.getState());
    });
  }, []);

  const unlockedIds = uiState.unlockedFlowersByChapter[chapter.id] || [];
  const chapterNotes = chapter.flowerNotes.notes;
  const activeNote =
    activeNoteState && activeNoteState.chapterId === chapter.id ? activeNoteState.note : null;

  const handleFlowerClick = (flower: FlowerNoteItem) => {
    soundEngine.playSparkle();

    if (!unlockedIds.includes(flower.id)) {
      const nextUnlocked = chapterStateService.unlockFlower(chapter.id, flower.id);
      const unlockedInChapter = chapterNotes.filter((n) => nextUnlocked.includes(n.id)).length;
      if (unlockedInChapter === chapterNotes.length && chapterNotes.length > 0) {
        soundEngine.playHarpStrum();
        confetti({
          particleCount: 70,
          spread: 80,
          origin: { y: 0.6 },
          colors:
            chapter.accentTheme === 'shoreline'
              ? ['#7dd3fc', '#bae6fd', '#fde68a', '#ffffff']
              : ['#f472b6', '#fda4af', '#fde047', '#a855f7'],
        });
      }
    }

    setActiveNoteState({ chapterId: chapter.id, note: flower });
  };

  const handleClose = () => setActiveNoteState(null);

  const unlockedCount = chapterNotes.filter((n) => unlockedIds.includes(n.id)).length;
  const totalCount = chapterNotes.length;
  const isShoreline = chapter.accentTheme === 'shoreline';

  return (
    <section
      id="notes"
      className={`${styles.section} ${isShoreline ? styles.shorelineTheme : ''}`}
    >
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.topBadge}>
          <Sparkles className="w-3.5 h-3.5" />
          <span>{chapter.flowerNotes.badge}</span>
        </div>
        <h2 className={styles.title}>
          {chapter.flowerNotes.title}
        </h2>
        <p className={styles.subtitle}>
          {chapter.flowerNotes.subtitle}
        </p>

        {/* Discovery Tracker */}
        <div className={styles.trackerPill}>
          <span className={styles.trackerLabel}>Blossoms opened:</span>
          <span className={styles.trackerCount}>
            {unlockedCount} / {totalCount}
          </span>
          {unlockedCount === totalCount && (
            <span className={`${styles.trackerAllDone} animate-pulse`}>
              <CheckCircle2 className="w-3.5 h-3.5" /> All Bloomed!
            </span>
          )}
        </div>
      </div>

      {/* Interactive Flowers Trail */}
      <div className={styles.grid}>
        {chapterNotes.map((flower) => {
          const isUnlocked = unlockedIds.includes(flower.id);

          return (
            <div
              key={flower.id}
              onClick={() => handleFlowerClick(flower)}
              className={`${styles.card} ${isUnlocked ? styles.cardUnlocked : ''}`}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleFlowerClick(flower);
                }
              }}
              aria-label={`Open flower note: ${flower.name}`}
            >
              {/* Glow Aura */}
              <div
                className={styles.cardAura}
                style={{ backgroundColor: flower.color }}
              />

              <div className={styles.cardTop}>
                <div className={styles.emojiTile}>
                  <span className={isUnlocked ? 'animate-bounce' : 'flower-pulse'}>
                    {flower.emoji}
                  </span>
                </div>
                {isUnlocked ? (
                  <span className={styles.statusPillBloomed}>
                    Bloomed
                  </span>
                ) : (
                  <span className={styles.statusPillSealed}>
                    Tap to open
                  </span>
                )}
              </div>

              <h3 className={styles.cardTitle}>
                {flower.title}
              </h3>
              <p className={styles.cardFlowerName}>
                {flower.name}
              </p>
              <p className={styles.cardExcerpt}>
                {isUnlocked ? flower.note : 'A hidden note waiting to be read...'}
              </p>
              <div className={styles.cardFooter}>
                <GardenHeartButton
                  kind="flower"
                  itemId={flower.id}
                  title={flower.title}
                  targetTab="garden"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Flower Note Modal Dialog */}
      {activeNote && (
        <div
          className={styles.modalBackdrop}
          onClick={handleClose}
        >
          <div
            className={`${styles.modalCard} animate-scale-up`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={styles.modalTopGlow}
              style={{ backgroundColor: activeNote.color }}
            />

            {/* Close Button */}
            <button
              type="button"
              onClick={handleClose}
              className={styles.modalCloseBtn}
              aria-label="Close note"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Blossom Emoji Icon */}
            <div className={styles.modalEmojiHalo}>
              <span className="animate-pulse">{activeNote.emoji}</span>
            </div>

            <span className={styles.modalKicker}>
              {activeNote.name}
            </span>

            <h3 className={styles.modalTitle}>
              {activeNote.title}
            </h3>

            <div className={styles.quoteFrame}>
              <p className={styles.quoteText}>
                “{activeNote.note}”
              </p>
            </div>

            <div className={styles.modalActions}>
              <GardenHeartButton
                kind="flower"
                itemId={activeNote.id}
                title={activeNote.title}
                targetTab="garden"
                label="Love Note"
                likedLabel="Loved"
              />
              <button
                type="button"
                onClick={handleClose}
                className={styles.modalKeepBtn}
              >
                <span>Keep in Heart 🌸</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
