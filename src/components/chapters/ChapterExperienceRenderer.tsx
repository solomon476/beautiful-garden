import React from 'react';
import { BookOpen, Camera, Layers, Music, PenLine, Sparkles } from 'lucide-react';
import type { GardenChapter } from '../../data/chapters';
import type { ChapterSectionKey } from '../../utils/chapterOwnership';
import type { InviteUserKey } from '../../utils/pwaSetup';
import { ChapterSelectorStrip } from '../ChapterSelectorStrip';
import { WelcomeScreen } from '../WelcomeScreen';
import { TimingSection } from '../TimingSection';
import { ScrapbookSection } from '../ScrapbookSection';
import { FlowerNotesSection } from '../FlowerNotesSection';
import { HiddenSurpriseSection } from '../HiddenSurpriseSection';
import { FinalLetterSection } from '../FinalLetterSection';
import { ShorelineChapterExperience } from '../shoreline/ShorelineChapterExperience';
import styles from './ChapterExperienceRenderer.module.css';

type GardenTabKey =
  | 'garden'
  | 'letters'
  | 'sound'
  | 'archive'
  | 'petals'
  | 'time'
  | 'more';

interface ChapterExperienceRendererProps {
  chapter: GardenChapter;
  chapters: GardenChapter[];
  selectedChapterId: string;
  onSelectChapter: (chapterId: string) => void;
  onScrollToSection: (sectionId: string) => void;
  onOpenOurGardenTab: (tab: GardenTabKey) => void;
  referenceDate: Date;
  invitedUser: InviteUserKey | null;
  currentUsername: string;
  isAuthenticated: boolean;
  onUnlockInvitedUser: (target: InviteUserKey) => void;
  onDismissInvite: () => void;
}

const MinimalBlankChapterStage: React.FC<{
  chapter: GardenChapter;
  chapters: GardenChapter[];
  selectedChapterId: string;
  onSelectChapter: (chapterId: string) => void;
  onOpenOurGardenTab: (tab: GardenTabKey) => void;
}> = ({
  chapter,
  chapters,
  selectedChapterId,
  onSelectChapter,
  onOpenOurGardenTab,
}) => (
  <section
    id="welcome"
    data-chapter-layout="minimal-blank"
    className={styles.blankSection}
  >
    <div className={styles.blankCard}>
      <ChapterSelectorStrip
        chapters={chapters}
        selectedChapterId={selectedChapterId}
        onSelectChapter={onSelectChapter}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <span className={styles.blankBadge}>
          <BookOpen className="w-3.5 h-3.5 text-sky-300" />
          <span>{chapter.welcome.badge}</span>
        </span>
        <h1 className={styles.blankTitle}>{chapter.title || chapter.shortLabel}</h1>
        <p className={styles.blankSubtitle}>
          {chapter.description ||
            chapter.welcome.subtitle ||
            'A fresh blank chapter ready for photos, letters, songs, and shared memories.'}
        </p>
      </div>

      <div className={styles.actionGrid}>
        <button
          type="button"
          onClick={() => onOpenOurGardenTab('archive')}
          className={styles.actionTile}
        >
          <Camera className="w-5 h-5 shrink-0 mt-0.5" style={{ color: '#7dd3fc' }} />
          <div>
            <div className={styles.actionTileTitle}>Add or Share Photos</div>
            <div className={styles.actionTileDesc}>
              Upload new moments to {chapter.shortLabel} or share from earlier chapters
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenOurGardenTab('letters')}
          className={styles.actionTile}
        >
          <PenLine className="w-5 h-5 shrink-0 mt-0.5" style={{ color: '#f9a8d4' }} />
          <div>
            <div className={styles.actionTileTitle}>Write a Chapter Letter</div>
            <div className={styles.actionTileDesc}>
              Saved directly to {chapter.shortLabel} without altering Chapter 1
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenOurGardenTab('sound')}
          className={styles.actionTile}
        >
          <Music className="w-5 h-5 shrink-0 mt-0.5" style={{ color: '#6ee7b7' }} />
          <div>
            <div className={styles.actionTileTitle}>Choose Chapter Soundtrack</div>
            <div className={styles.actionTileDesc}>
              Set an independent background track for {chapter.shortLabel}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenOurGardenTab('more')}
          className={styles.actionTile}
        >
          <Layers className="w-5 h-5 shrink-0 mt-0.5" style={{ color: '#fcd34d' }} />
          <div>
            <div className={styles.actionTileTitle}>Configure Chapter Sections</div>
            <div className={styles.actionTileDesc}>
              Switch layout, enable sections, or edit title in Chapter Builder
            </div>
          </div>
        </button>
      </div>

      <div className={styles.blankFooter}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>Blank chapter canvas — configure sections whenever ready</span>
        </span>
        <span>
          {chapter.occasionLabel} • {chapter.eventDateLabel}
        </span>
      </div>
    </div>
  </section>
);

export const ChapterExperienceRenderer: React.FC<ChapterExperienceRendererProps> = ({
  chapter,
  chapters,
  selectedChapterId,
  onSelectChapter,
  onScrollToSection,
  onOpenOurGardenTab,
  referenceDate,
  invitedUser,
  currentUsername,
  isAuthenticated,
  onUnlockInvitedUser,
  onDismissInvite,
}) => {
  const layoutMode =
    chapter.layoutMode ||
    (chapter.id === 'birthday-2026'
      ? 'birthday-story'
      : chapter.accentTheme === 'shoreline'
      ? 'shoreline-sanctuary'
      : 'curated-sections');

  if (layoutMode === 'shoreline-sanctuary') {
    return (
      <ShorelineChapterExperience
        chapter={chapter}
        chapters={chapters}
        selectedChapterId={selectedChapterId}
        onSelectChapter={onSelectChapter}
        onOpenOurGardenTab={(tab) => onOpenOurGardenTab(tab)}
        onScrollToTop={() => onScrollToSection('welcome')}
      />
    );
  }

  if (layoutMode === 'minimal-blank') {
    return (
      <MinimalBlankChapterStage
        chapter={chapter}
        chapters={chapters}
        selectedChapterId={selectedChapterId}
        onSelectChapter={onSelectChapter}
        onOpenOurGardenTab={onOpenOurGardenTab}
      />
    );
  }

  const enabledSections: ChapterSectionKey[] =
    chapter.enabledSections && chapter.enabledSections.length > 0
      ? chapter.enabledSections
      : ['welcome', 'story', 'memories', 'notes', 'surprise', 'letter'];

  return (
    <>
      {enabledSections.includes('welcome') && (
        <WelcomeScreen
          onEnter={() => onScrollToSection(enabledSections.includes('story') ? 'timing' : 'memories')}
          onScrollToSection={onScrollToSection}
          onOpenOurGarden={() => onOpenOurGardenTab('garden')}
          onOpenArchive={() => onOpenOurGardenTab('archive')}
          onOpenTime={() => onOpenOurGardenTab('time')}
          onOpenSound={() => onOpenOurGardenTab('sound')}
          referenceDate={referenceDate}
          chapter={chapter}
          chapters={chapters}
          selectedChapterId={selectedChapterId}
          onSelectChapter={onSelectChapter}
          invitedUser={invitedUser}
          currentUsername={currentUsername}
          isAuthenticated={isAuthenticated}
          onUnlockInvitedUser={onUnlockInvitedUser}
          onDismissInvite={onDismissInvite}
        />
      )}

      {!enabledSections.includes('welcome') && chapters.length > 1 && (
        <div className="max-w-3xl mx-auto px-4 pt-24 pb-4">
          <ChapterSelectorStrip
            chapters={chapters}
            selectedChapterId={selectedChapterId}
            onSelectChapter={onSelectChapter}
          />
        </div>
      )}

      {enabledSections.includes('story') && (
        <TimingSection
          chapter={chapter}
          chapters={chapters}
          selectedChapterId={selectedChapterId}
          onSelectChapter={onSelectChapter}
        />
      )}

      {enabledSections.includes('memories') && (
        <ScrapbookSection
          chapter={chapter}
          onOpenArchive={() => onOpenOurGardenTab('archive')}
        />
      )}

      {enabledSections.includes('notes') && <FlowerNotesSection chapter={chapter} />}

      {enabledSections.includes('surprise') && <HiddenSurpriseSection chapter={chapter} />}

      {enabledSections.includes('letter') && (
        <FinalLetterSection
          chapter={chapter}
          chapters={chapters}
          selectedChapterId={selectedChapterId}
          onSelectChapter={onSelectChapter}
          onScrollToTop={() => onScrollToSection('welcome')}
          onWriteBack={() => onOpenOurGardenTab('letters')}
        />
      )}
    </>
  );
};

