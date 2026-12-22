import React from 'react';
import { Clock, Sparkles, BookOpen, Quote } from 'lucide-react';
import { getActiveChapter, type GardenChapter } from '../data/chapters';
import { ChapterSelectorStrip } from './ChapterSelectorStrip';
import { ShorelineRecapBoard } from './moonlit/ShorelineRecapBoard';
import { FirstLightTimeline } from './firstlight/FirstLightTimeline';
import { soundEngine } from '../utils/audio';
import styles from './TimingSection.module.css';

interface TimingSectionProps {
  chapter?: GardenChapter;
  chapters?: GardenChapter[];
  selectedChapterId?: string;
  onSelectChapter?: (chapterId: string) => void;
}

export const TimingSection: React.FC<TimingSectionProps> = ({
  chapter = getActiveChapter(),
  chapters = [],
  selectedChapterId = chapter.id,
  onSelectChapter,
}) => {
  const { timing } = chapter;

  const handleInteractiveTouch = () => {
    soundEngine.playChime(440, 1.8, 0.08);
  };

  return (
    <section
      id="timing"
      className={`${styles.section} ${
        chapter.accentTheme === 'first-light'
          ? styles.sectionFirstLight
          : chapter.accentTheme === 'moonlit-shoreline'
          ? styles.sectionMoonlit
          : ''
      }`}
    >
      {/* Section Header */}
      <div className={styles.sectionHeader}>
        <div className={styles.topBadge}>
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>{timing.badge}</span>
        </div>
        <h2 className={styles.headline}>{timing.headline}</h2>
        <p className={styles.subtitle}>{timing.originalContext}</p>
        {onSelectChapter && (
          <ChapterSelectorStrip
            chapters={chapters}
            selectedChapterId={selectedChapterId}
            onSelectChapter={onSelectChapter}
            compact
          />
        )}
      </div>

      {/* Journal Page Card */}
      <div onClick={handleInteractiveTouch} className={styles.journalCard}>
        {/* Top-right bookmark ribbon */}
        <div className={styles.bookmarkRibbon}>
          <Sparkles className="w-3 h-3 text-white" />
        </div>

        {/* Header Row */}
        <div className={styles.cardHeader}>
          <div className={styles.cardTitleGroup}>
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>{timing.cardTitle}</span>
          </div>
          <div className={styles.cardTagPill}>
            <Quote className="w-3 h-3 shrink-0" />
            <span>{timing.cardTag}</span>
          </div>
        </div>

        {/* Clean Journal Excerpt */}
        <div className={styles.excerptWrap}>
          {timing.journalExcerpt.map((line, i) => (
            <p key={i} className={styles.excerptLine}>
              “{line}”
            </p>
          ))}
        </div>

        {/* Reflection */}
        <p className={styles.reflection}>{timing.reflection}</p>

        {/* Three Core Pillars */}
        <div className={styles.pillarsGrid}>
          {timing.coreThemes.map((pillar, index) => (
            <div key={index} className={styles.pillarCard}>
              <span className={styles.pillarEmoji}>{pillar.icon}</span>
              <h4 className={styles.pillarLabel}>{pillar.label}</h4>
              <p className={styles.pillarDesc}>{pillar.description}</p>
            </div>
          ))}
        </div>
      </div>

      {chapter.accentTheme === 'moonlit-shoreline' && <ShorelineRecapBoard />}
      {chapter.accentTheme === 'first-light' && (
        <FirstLightTimeline onSelectChapter={onSelectChapter} />
      )}
    </section>
  );
};
