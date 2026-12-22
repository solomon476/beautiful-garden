import React, { useMemo, useState } from 'react';
import { ArrowRight, Music2, Shuffle, Sparkles } from 'lucide-react';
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

      {/* Three Real Things Carried From 2026 */}
      <div className={styles.carryWrap}>
        <div className={styles.carryHeader}>
          <span className={styles.timelineDate}>Three things I’ll carry from 2026</span>
          <h4 className={styles.carryTitle}>Little things that stayed</h4>
        </div>
        <div className={styles.carryGrid}>
          <div className={styles.carryCard}>
            <span className={styles.carryNum}>01</span>
            <h5 className={styles.carryLabel}>A conversation I’ll remember</h5>
            <p className={styles.carryText}>
              Sitting across the table inside Shawarma Street trading stories over warm fries with no need to force a topic. It’s funny how certain conversations stay long after they’ve ended.
            </p>
          </div>
          <div className={styles.carryCard}>
            <span className={styles.carryNum}>02</span>
            <h5 className={styles.carryLabel}>A moment that made me happy</h5>
            <p className={styles.carryText}>
              Getting turned around heading into town on Dec 12 — definitely me being the lost one — then stepping outside into the afternoon sun laughing. Ordinary on paper, different in memory.
            </p>
          </div>
          <div className={styles.carryCard}>
            <span className={styles.carryNum}>03</span>
            <h5 className={styles.carryLabel}>Something about you</h5>
            <p className={styles.carryText}>
              That zero-awkwardness energy, the teasing smile outside town, and how honest you stay even in a short text. Sometimes the smallest things tell you the most about a person.
            </p>
          </div>
        </div>
      </div>

      {/* Song Dedication — Flying (Tom Odell) */}
      <div className={styles.dedicationCard}>
        <div className={styles.dedicationIcon}>
          <Music2 className="w-5 h-5" />
        </div>
        <div className={styles.dedicationBody}>
          <span className={styles.timelineDate}>After Midnight • Song Dedication</span>
          <h4 className={styles.dedicationTitle}>Flying — Tom Odell</h4>
          <p className={styles.dedicationText}>
            Some songs are just songs until a person gives them a different meaning. I think that’s what happened with this one — whenever I hear it, there’s a certain feeling I can’t quite put into words. So, here’s one for you.
          </p>
          <button
            type="button"
            onClick={() => {
              soundEngine.setTrack('piano');
              void soundEngine.start();
            }}
            className={styles.timelineJumpBtn}
          >
            <span>Play Flying</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
