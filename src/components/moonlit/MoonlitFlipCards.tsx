import React, { useState } from 'react';
import { Sparkles, CheckCircle2, RotateCw } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { FlowerNoteItem } from '../../data/giftContent';
import type { GardenChapter } from '../../data/chapters';
import { soundEngine } from '../../utils/audio';
import { GardenHeartButton } from '../garden/GardenHeartButton';
import styles from './ShorelineInteractive.module.css';

interface MoonlitFlipCardsProps {
  chapter: GardenChapter;
}

export const MoonlitFlipCards: React.FC<MoonlitFlipCardsProps> = ({ chapter }) => {
  const notes: FlowerNoteItem[] = chapter.flowerNotes.notes;
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [openedAllCelebrated, setOpenedAllCelebrated] = useState(false);

  const toggleCard = (item: FlowerNoteItem) => {
    soundEngine.playSparkle();
    setFlippedIds((prev) => {
      const exists = prev.includes(item.id);
      const next = exists ? prev.filter((id) => id !== item.id) : [...prev, item.id];
      if (!exists && next.length === notes.length && !openedAllCelebrated) {
        setOpenedAllCelebrated(true);
        soundEngine.playHarpStrum();
        confetti({
          particleCount: 75,
          spread: 85,
          origin: { y: 0.6 },
          colors: ['#fbbf24', '#7dd3fc', '#fda4af', '#ffffff'],
        });
      }
      return next;
    });
  };

  return (
    <section id="notes" className={styles.wrap}>
      <div className={styles.sectionHeader}>
        <span className={styles.badge}>
          <Sparkles className="w-3.5 h-3.5" />
          <span>{chapter.flowerNotes.badge}</span>
        </span>
        <h2 className={styles.heading}>{chapter.flowerNotes.title}</h2>
        <p className={styles.sub}>{chapter.flowerNotes.subtitle}</p>
        <div className="mt-3 inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-slate-900/75 border border-sky-300/25 text-xs text-sky-200">
          <span>Cards revealed: {flippedIds.length} / {notes.length}</span>
          {flippedIds.length === notes.length && (
            <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> All Unsealed!
            </span>
          )}
        </div>
      </div>

      <div className={styles.flipGrid}>
        {notes.map((item, idx) => {
          const isFlipped = flippedIds.includes(item.id);
          return (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => toggleCard(item)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleCard(item);
                }
              }}
              className={styles.flipContainer}
              aria-label={`Flip keepsake card: ${item.title}`}
            >
              <div className={`${styles.flipInner} ${isFlipped ? styles.flipInnerFlipped : ''}`}>
                <div className={`${styles.flipFace} ${styles.flipFront}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-sky-200">
                      Keepsake {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xl">{item.emoji}</span>
                  </div>
                  <div className="my-auto text-center">
                    <div className="font-serif text-lg font-bold text-white">{item.title}</div>
                    <div className="text-xs text-amber-200/80 mt-1">{item.name}</div>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-sky-200/80">
                    <RotateCw className="w-3 h-3" />
                    <span>Tap to flip open</span>
                  </div>
                </div>

                <div className={`${styles.flipFace} ${styles.flipBack}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-serif font-bold text-amber-200">
                      {item.emoji} {item.title}
                    </span>
                    <span onClick={(e) => e.stopPropagation()}>
                      <GardenHeartButton
                        kind="flower"
                        itemId={item.id}
                        title={item.title}
                        targetTab="garden"
                      />
                    </span>
                  </div>
                  <p className="text-sm text-slate-100 leading-relaxed font-light my-auto">
                    “{item.note}”
                  </p>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300/80 text-right">
                    Tap to turn back ↻
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

