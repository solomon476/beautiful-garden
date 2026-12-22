import React, { useMemo, useState } from 'react';
import { ArrowRight, Shuffle, Sparkles } from 'lucide-react';
import {
  CHAPTER_3_DEC12_ISO,
  CHAPTER_3_TIMELINE_STOPS,
  getDaysSinceMilestone,
  pickRandomMemoryItem,
} from '../../utils/chapter3Helpers';
import { CHAPTERS } from '../../data/chapters';
import { memoryArchiveService } from '../../services/gardenService';
import { soundEngine } from '../../utils/audio';
import styles from './FirstLight.module.css';

interface FirstLightTimelineProps {
  onSelectChapter?: (chapterId: string) => void;
}

interface RandomSnapshot {
  id: string;
  title: string;
  dateLabel: string;
  caption: string;
  photoUrl: string;
  objectPosition?: string;
}

export const FirstLightTimeline: React.FC<FirstLightTimelineProps> = ({
  onSelectChapter,
}) => {
  const daysSinceDec12 = useMemo(
    () => getDaysSinceMilestone(CHAPTER_3_DEC12_ISO, new Date()),
    []
  );

  const memoryPool = useMemo<RandomSnapshot[]>(() => {
    const items: RandomSnapshot[] = [];
    const seen = new Set<string>();
    const add = (snap: RandomSnapshot) => {
      if (!snap.photoUrl || seen.has(snap.id)) return;
      seen.add(snap.id);
      items.push(snap);
    };

    for (const ch of CHAPTERS) {
      for (const m of [...(ch.chapterMemories || []), ...(ch.fallbackMemories || [])]) {
        if (m.photoUrl) {
          add({
            id: m.id,
            title: m.title,
            dateLabel: m.date || ch.eventDateLabel,
            caption: m.caption || '',
            photoUrl: m.photoUrl,
            objectPosition: m.objectPosition,
          });
        }
      }
    }

    for (const cached of memoryArchiveService.getCachedMemories()) {
      if (cached.isShared && cached.photoUrl && !cached.photoUrl.startsWith('data:video/')) {
        add({
          id: cached.id,
          title: cached.title || 'Shared Memory',
          dateLabel: cached.dateTaken || 'Our Archive',
          caption: cached.caption || cached.description || '',
          photoUrl: cached.photoUrl,
        });
      }
    }

    return items;
  }, []);

  const [randomMemory, setRandomMemory] = useState<RandomSnapshot | null>(null);

  const handlePickRandom = () => {
    soundEngine.playSparkle();
    const picked = pickRandomMemoryItem(memoryPool, randomMemory?.id);
    setRandomMemory(picked);
  };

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

        <div className={styles.milestonePillRow}>
          <span className={styles.milestoneStatPill}>
            Since Dec 12: <strong>{daysSinceDec12}d</strong>
          </span>
          <span className={styles.milestoneStatPill}>
            Saved Moments: <strong>{memoryPool.length}</strong>
          </span>
          <button
            type="button"
            onClick={handlePickRandom}
            className={styles.randomBtn}
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>{randomMemory ? 'Another Random Memory' : 'Random Memory ✨'}</span>
          </button>
        </div>
      </div>

      {randomMemory && (
        <div className={styles.polaroidWrap}>
          <div className={styles.polaroidCard}>
            <div className={styles.polaroidPhotoBox}>
              <img
                src={randomMemory.photoUrl}
                alt={randomMemory.title}
                className={styles.polaroidImg}
                style={{ objectPosition: randomMemory.objectPosition || 'center center' }}
              />
            </div>
            <div className={styles.polaroidMeta}>
              <span className={styles.polaroidDate}>{randomMemory.dateLabel}</span>
              <h4 className={styles.polaroidTitle}>{randomMemory.title}</h4>
              {randomMemory.caption && (
                <p className={styles.polaroidCaption}>{randomMemory.caption}</p>
              )}
            </div>
          </div>
        </div>
      )}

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
