import React, { useState } from 'react';
import { BookOpen, Share2, X } from 'lucide-react';
import type { GardenChapter } from '../../data/chapters';
import type { ShareableEntityType } from '../../types/garden';
import styles from './ChapterOwnershipControls.module.css';

interface ChapterScopeBarProps {
  activeChapterLabel: string;
  scope: 'chapter' | 'all';
  onScopeChange: (scope: 'chapter' | 'all') => void;
  itemCount: number;
  totalCount: number;
}

export const ChapterScopeBar: React.FC<ChapterScopeBarProps> = ({
  activeChapterLabel,
  scope,
  onScopeChange,
  itemCount,
  totalCount,
}) => (
  <div className={styles.scopeBar}>
    <div className={styles.scopeLabelGroup}>
      <BookOpen className="w-3.5 h-3.5 text-sky-300 shrink-0" />
      <span>
        {scope === 'chapter'
          ? `${activeChapterLabel} items (${itemCount})`
          : `All Garden items (${totalCount})`}
      </span>
    </div>
    <div className={styles.scopePills} role="group" aria-label="Chapter filter">
      <button
        type="button"
        onClick={() => onScopeChange('chapter')}
        className={`${styles.scopeBtn} ${scope === 'chapter' ? styles.scopeBtnActive : ''}`}
      >
        This Chapter ({activeChapterLabel})
      </button>
      <button
        type="button"
        onClick={() => onScopeChange('all')}
        className={`${styles.scopeBtn} ${scope === 'all' ? styles.scopeBtnActive : ''}`}
      >
        All Chapters ({totalCount})
      </button>
    </div>
  </div>
);

interface ChapterTargetSelectProps {
  chapters: GardenChapter[];
  value: string;
  onChange: (chapterId: string) => void;
  label?: string;
}

export const ChapterTargetSelect: React.FC<ChapterTargetSelectProps> = ({
  chapters,
  value,
  onChange,
  label = 'Save to Chapter',
}) => (
  <div className={styles.targetWrap}>
    <label className={styles.targetLabel}>
      <BookOpen className="w-3.5 h-3.5 text-sky-300" />
      <span>{label}</span>
    </label>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={styles.targetSelect}
      aria-label={label}
    >
      {chapters.map((c) => (
        <option key={c.id} value={c.id}>
          Ch. {c.chapterNumber}: {c.title || c.shortLabel}
        </option>
      ))}
    </select>
  </div>
);

interface ChapterItemBadgesProps {
  entityType: ShareableEntityType;
  entityId: string;
  ownerChapterId: string;
  isSharedReference: boolean;
  sharedInChapterIds: string[];
  activeChapterId: string;
  chapters: GardenChapter[];
  onShareToChapter: (
    entityType: ShareableEntityType,
    entityId: string,
    targetChapterId: string
  ) => Promise<unknown> | void;
  onUnshareFromChapter: (
    entityType: ShareableEntityType,
    entityId: string,
    targetChapterId: string
  ) => Promise<unknown> | void;
}

export const ChapterItemBadges: React.FC<ChapterItemBadgesProps> = ({
  entityType,
  entityId,
  ownerChapterId,
  isSharedReference,
  sharedInChapterIds,
  activeChapterId,
  chapters,
  onShareToChapter,
  onUnshareFromChapter,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const ownerChapter = chapters.find((c) => c.id === ownerChapterId);
  const activeChapter = chapters.find((c) => c.id === activeChapterId);
  const shareCandidates = chapters.filter((c) => c.id !== ownerChapterId);

  return (
    <div
      className={styles.badgesRow}
      onClick={(e) => e.stopPropagation()}
    >
      <span className={styles.ownerPill}>
        Ch.{ownerChapter?.chapterNumber ?? 1}
      </span>

      {isSharedReference && (
        <span className={styles.sharedRefPill}>
          Shared in Ch.{activeChapter?.chapterNumber ?? ''}
        </span>
      )}

      {isSharedReference && (
        <button
          type="button"
          onClick={() => {
            void onUnshareFromChapter(entityType, entityId, activeChapterId);
          }}
          className={styles.unshareBtn}
          title="Remove shared reference from this chapter without deleting original item"
        >
          <X className="w-3 h-3" />
          <span>Unshare from Ch.{activeChapter?.chapterNumber ?? ''}</span>
        </button>
      )}

      {shareCandidates.length > 0 && (
        <button
          type="button"
          onClick={() => setPickerOpen((prev) => !prev)}
          className={styles.shareToggleBtn}
          title="Share reference into another chapter without duplicating"
        >
          <Share2 className="w-3 h-3" />
          <span>{pickerOpen ? 'Close Share' : 'Share to Chapter'}</span>
        </button>
      )}

      {pickerOpen && shareCandidates.length > 0 && (
        <div className={styles.sharePickerPanel}>
          <span className="text-[11px] text-slate-300">Link reference to:</span>
          {shareCandidates.map((ch) => {
            const isLinked = sharedInChapterIds.includes(ch.id);
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  if (isLinked) {
                    void onUnshareFromChapter(entityType, entityId, ch.id);
                  } else {
                    void onShareToChapter(entityType, entityId, ch.id);
                  }
                }}
                className={`${styles.shareTargetBtn} ${
                  isLinked ? styles.shareTargetBtnActive : ''
                }`}
              >
                {isLinked ? `✓ Ch.${ch.chapterNumber}` : `+ Ch.${ch.chapterNumber}`}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

