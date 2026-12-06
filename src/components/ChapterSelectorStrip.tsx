import React from 'react';
import { BookOpen, Sparkles } from 'lucide-react';
import { ACTIVE_CHAPTER_ID, type GardenChapter } from '../data/chapters';
import { soundEngine } from '../utils/audio';

interface ChapterSelectorStripProps {
  chapters: GardenChapter[];
  selectedChapterId: string;
  onSelectChapter: (chapterId: string) => void;
  compact?: boolean;
}

export const ChapterSelectorStrip: React.FC<ChapterSelectorStripProps> = ({
  chapters,
  selectedChapterId,
  onSelectChapter,
  compact = false,
}) => {
  if (chapters.length <= 1) {
    return null;
  }

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-2 ${
        compact ? 'mt-3' : 'mt-5 mb-2'
      }`}
      aria-label="Switch between story chapters"
    >
      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-300/85 mr-1">
        <BookOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span>Chapters:</span>
      </span>
      {chapters.map((ch) => {
        const isSelected = ch.id === selectedChapterId;
        const isCurrentSpotlight = ch.id === (chapters[0]?.id ?? ACTIVE_CHAPTER_ID);
        return (
          <button
            key={ch.id}
            type="button"
            onClick={() => {
              soundEngine.playSparkle();
              onSelectChapter(ch.id);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${
              isSelected
                ? ch.accentTheme === 'shoreline'
                  ? 'bg-gradient-to-r from-sky-500/35 to-cyan-500/25 border-sky-300/60 text-white shadow-sm'
                  : 'bg-gradient-to-r from-pink-500/35 to-amber-500/25 border-pink-300/60 text-white shadow-sm'
                : 'bg-white/[0.06] hover:bg-white/[0.14] border-white/15 text-slate-200'
            }`}
          >
            <span>Ch.{ch.chapterNumber}: {ch.shortLabel}</span>
            {isCurrentSpotlight && (
              <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-200 font-semibold">
                <Sparkles className="w-2.5 h-2.5" />
                Current
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

