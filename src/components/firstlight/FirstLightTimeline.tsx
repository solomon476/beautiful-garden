import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { CHAPTER_3_TIMELINE_STOPS } from '../../utils/chapter3Helpers';
import { soundEngine } from '../../utils/audio';
import styles from './FirstLight.module.css';

interface FirstLightTimelineProps {
  onSelectChapter?: (chapterId: string) => void;
}

export const FirstLightTimeline: React.FC<FirstLightTimelineProps> = ({
  onSelectChapter,
}) => {
  return (
    <div className={styles.sectionShell} style={{ marginTop: '1.5rem' }}>
      <div className={styles.sectionHeader} style={{ marginBottom: '1rem' }}>
        <span className={styles.sectionBadge}>
          <Sparkles className="w-3.5 h-3.5" />
          <span>Our Story So Far</span>
        </span>
        <h3 className={styles.sectionTitle}>2026 → 2027 Timeline</h3>
        <p className={styles.sectionSub}>
          Every chapter stays saved right where it happened — tap any earlier stop to revisit.
        </p>
      </div>

      <div className={styles.timelineStrip}>
        {CHAPTER_3_TIMELINE_STOPS.map((stop) => (
          <div key={stop.id} className={styles.timelineStop}>
            <div className={styles.timelineTop}>
              <span className={styles.timelineDate}>{stop.dateLabel}</span>
              <span aria-hidden="true" style={{ fontSize: '1.25rem' }}>
                {stop.icon}
              </span>
            </div>
            <h4 className={styles.timelineTitle}>{stop.title}</h4>
            <p className={styles.timelineSummary}>{stop.summary}</p>
            {stop.targetChapterId && onSelectChapter && (
              <button
                type="button"
                className={styles.timelineJumpBtn}
                onClick={() => {
                  soundEngine.playSparkle();
                  onSelectChapter(stop.targetChapterId!);
                }}
              >
                <span>Revisit chapter</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
