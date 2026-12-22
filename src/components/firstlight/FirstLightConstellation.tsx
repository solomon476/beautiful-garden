import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  CHAPTER_3_CONSTELLATION_EDGES,
  CHAPTER_3_CONSTELLATION_STARS,
} from '../../utils/chapter3Helpers';
import { soundEngine } from '../../utils/audio';
import styles from './FirstLight.module.css';

const BG_TWINKLES = Array.from({ length: 34 }, (_, i) => ({
  cx: ((i * 29 + 11) % 96) + 2,
  cy: ((i * 19 + 7) % 48) + 3,
  r: 0.25 + ((i * 7) % 5) * 0.08,
  o: 0.25 + ((i * 13) % 6) * 0.1,
}));

export const FirstLightConstellation: React.FC = () => {
  const [activeId, setActiveId] = useState<string>(CHAPTER_3_CONSTELLATION_STARS[3].id);
  const activeStar =
    CHAPTER_3_CONSTELLATION_STARS.find((s) => s.id === activeId) ||
    CHAPTER_3_CONSTELLATION_STARS[0];

  return (
    <section id="first-light-universe" className={styles.sectionWrap}>
      <div className={styles.sectionShell}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionBadge}>
            <Sparkles className="w-3.5 h-3.5" />
            <span>Our Universe</span>
          </span>
          <h2 className={styles.sectionTitle}>Our Constellation Map ✦</h2>
          <p className={styles.sectionSub}>
            Seven real stars from our 2026 into 2027 — tap any star to open the moment behind it.
          </p>
        </div>

        <div className={styles.skyFrame}>
          <svg
            viewBox="0 0 100 50"
            className={styles.skySvg}
            role="img"
            aria-label="Interactive constellation map of Solomon and Noella memories"
          >
            <defs>
              <radialGradient id="ch3-nebula-a" cx="50%" cy="35%" r="55%">
                <stop offset="0%" stopColor="rgba(251, 191, 36, 0.18)" />
                <stop offset="100%" stopColor="rgba(251, 191, 36, 0)" />
              </radialGradient>
              <radialGradient id="ch3-star-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fffbeb" stopOpacity="1" />
                <stop offset="45%" stopColor="#fde68a" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
              </radialGradient>
            </defs>

            <rect x="0" y="0" width="100" height="50" fill="url(#ch3-nebula-a)" />

            {BG_TWINKLES.map((t, idx) => (
              <circle
                key={idx}
                cx={t.cx}
                cy={t.cy}
                r={t.r}
                fill="#fef3c7"
                opacity={t.o}
              />
            ))}

            {CHAPTER_3_CONSTELLATION_EDGES.map(([aIdx, bIdx]) => {
              const a = CHAPTER_3_CONSTELLATION_STARS[aIdx];
              const b = CHAPTER_3_CONSTELLATION_STARS[bIdx];
              const isHighlighted = a.id === activeId || b.id === activeId;
              return (
                <line
                  key={`${a.id}-${b.id}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={isHighlighted ? 'rgba(253, 230, 138, 0.85)' : 'rgba(226, 232, 240, 0.34)'}
                  strokeWidth={isHighlighted ? 0.55 : 0.32}
                  strokeDasharray={isHighlighted ? undefined : '1.2 1.2'}
                />
              );
            })}

            {CHAPTER_3_CONSTELLATION_STARS.map((star) => {
              const isSelected = star.id === activeId;
              return (
                <g
                  key={star.id}
                  onClick={() => {
                    soundEngine.playChime(isSelected ? 523.25 : 659.25, 0.7, 0.06);
                    setActiveId(star.id);
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <circle
                    cx={star.x}
                    cy={star.y}
                    r={isSelected ? star.size * 2.4 : star.size * 1.65}
                    fill="url(#ch3-star-glow)"
                    opacity={isSelected ? 0.95 : 0.55}
                  />
                  <circle
                    cx={star.x}
                    cy={star.y}
                    r={isSelected ? 1.55 : 1.1}
                    fill={isSelected ? '#fffbeb' : '#fde68a'}
                    stroke="rgba(255, 255, 255, 0.85)"
                    strokeWidth={isSelected ? 0.35 : 0.15}
                  />
                  <text
                    x={star.x}
                    y={star.y + (star.y > 30 ? 5.2 : -3.4)}
                    textAnchor="middle"
                    fill={isSelected ? '#fffbeb' : 'rgba(226, 232, 240, 0.82)'}
                    fontSize={isSelected ? 2.6 : 2.1}
                    fontFamily="ui-sans-serif, system-ui, sans-serif"
                    fontWeight={isSelected ? 700 : 500}
                  >
                    {star.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className={styles.starQuickRow}>
          {CHAPTER_3_CONSTELLATION_STARS.map((star) => (
            <button
              key={star.id}
              type="button"
              onClick={() => {
                soundEngine.playSparkle();
                setActiveId(star.id);
              }}
              className={`${styles.ideaChip} ${
                star.id === activeId ? styles.ideaChipActive : ''
              }`}
            >
              <span>✦</span>
              <span>{star.label}</span>
            </button>
          ))}
        </div>

        <div className={styles.starDetailCard}>
          {activeStar.photoUrl && (
            <div className={styles.starDetailMedia}>
              <img
                src={activeStar.photoUrl}
                alt={activeStar.label}
                className={styles.starDetailImg}
                style={{ objectPosition: activeStar.objectPosition || 'center center' }}
              />
            </div>
          )}
          <div className={styles.starDetailBody}>
            <span className={styles.timelineDate}>{activeStar.dateLabel}</span>
            <h3 className={styles.starDetailTitle}>{activeStar.label}</h3>
            <p className={styles.starDetailNote}>{activeStar.note}</p>
          </div>
        </div>
      </div>
    </section>
  );
};
