import React, { Suspense, useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Compass,
  ImagePlus,
  Mail,
  Music,
  PenLine,
  Sparkles,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import type { GardenChapter } from '../../data/chapters';
import type { MemoryEntry } from '../../types/garden';
import { memoryArchiveService } from '../../services/gardenService';
import { chapterHeroService } from '../../services/chapterHeroService';
import { chapterStateService } from '../../services/chapterStateService';
import { chapterSoundtrackService } from '../../services/chapterSoundtrackService';
import { useChapterOwnership } from '../../hooks/useChapterOwnership';
import { filterItemsForChapter } from '../../utils/chapterOwnership';
import { soundEngine } from '../../utils/audio';
import { lazyNamedWithRetry } from '../../utils/lazyRecovery';
import { ChapterSelectorStrip } from '../ChapterSelectorStrip';
import { MoonlitShorelineBackdrop } from '../MoonlitShorelineBackdrop';
import { HiddenSurpriseSection } from '../HiddenSurpriseSection';
import { FinalLetterSection } from '../FinalLetterSection';
import type {
  ShorelineCameraPreset,
  ShorelineLandmarkId,
} from './MoonlitShoreline3D';
import styles from './ShorelineChapterExperience.module.css';

const LazyMoonlitShoreline3D = lazyNamedWithRetry<any>(
  () => import('./MoonlitShoreline3D'),
  'MoonlitShoreline3D'
);

type ShorelineTab = 'cove' | 'keepsake' | 'invites' | 'sound';

interface ShorelineChapterExperienceProps {
  chapter: GardenChapter;
  chapters: GardenChapter[];
  selectedChapterId: string;
  onSelectChapter: (chapterId: string) => void;
  onOpenOurGardenTab: (
    tab: 'garden' | 'letters' | 'sound' | 'archive' | 'petals' | 'time'
  ) => void;
  onScrollToTop: () => void;
}

export const ShorelineChapterExperience: React.FC<ShorelineChapterExperienceProps> = ({
  chapter,
  chapters,
  selectedChapterId,
  onSelectChapter,
  onOpenOurGardenTab,
  onScrollToTop,
}) => {
  const [activeTab, setActiveTab] = useState<ShorelineTab>('cove');
  const [cameraPreset, setCameraPreset] = useState<ShorelineCameraPreset>('overview');
  const [memories, setMemories] = useState<MemoryEntry[]>(() =>
    memoryArchiveService.getCachedMemories()
  );
  const [uiState, setUiState] = useState(() => chapterStateService.getState());
  const [soundtrackMap, setSoundtrackMap] = useState(() =>
    chapterSoundtrackService.getSoundtrackMap()
  );
  const [isPlayingAudio, setIsPlayingAudio] = useState(() => soundEngine.getIsPlaying());
  const [heroFeedback, setHeroFeedback] = useState<string | null>(null);

  const { shares, ownershipMap } = useChapterOwnership();

  useEffect(() => {
    void memoryArchiveService.getMemories().then(setMemories).catch(() => {});
    const onMemUpdate = () => {
      void memoryArchiveService.getMemories().then(setMemories).catch(() => {});
    };
    window.addEventListener('garden-memories-updated', onMemUpdate);
    const unsubState = chapterStateService.subscribe(() => {
      setUiState(chapterStateService.getState());
    });
    const unsubTrack = chapterSoundtrackService.subscribe(() => {
      setSoundtrackMap(chapterSoundtrackService.getSoundtrackMap());
    });
    const unsubSound = soundEngine.subscribe((playing) => {
      setIsPlayingAudio(playing);
    });
    return () => {
      window.removeEventListener('garden-memories-updated', onMemUpdate);
      unsubState();
      unsubTrack();
      unsubSound();
    };
  }, []);

  const scopedMemories = filterItemsForChapter(
    memories,
    chapter.id,
    shares,
    'memory',
    ownershipMap,
    'chapter'
  );
  const realArchivePhotos = memories.filter(
    (m) => Boolean(m.photoUrl && m.photoUrl.trim())
  );

  const heroPhotoUrl = chapter.welcome.backdropPhoto?.url || '';
  const activeSoundtrack = soundtrackMap[chapter.id];
  const hasSoundtrack = Boolean(activeSoundtrack?.audioUrl?.trim());
  const unlockedNoteIds = uiState.unlockedFlowersByChapter[chapter.id] || [];

  const handleInspectLandmark = (landmark: ShorelineLandmarkId) => {
    soundEngine.playSparkle();
    if (landmark === 'notes') {
      setActiveTab('cove');
      setCameraPreset('overview');
    } else if (landmark === 'memories') {
      setActiveTab('keepsake');
      setCameraPreset('frame');
    } else if (landmark === 'letter') {
      setActiveTab('invites');
      setCameraPreset('water');
    } else if (landmark === 'sound') {
      setActiveTab('sound');
      setCameraPreset('moon');
    }
  };

  const handleToggleAmbientSound = () => {
    soundEngine.playSparkle();
    if (!hasSoundtrack) {
      setActiveTab('sound');
      onOpenOurGardenTab('sound');
      return;
    }
    const nextPlaying = soundEngine.toggle();
    setIsPlayingAudio(nextPlaying);
  };

  const handleChooseHeroPhoto = async (photoUrl: string, memoryId?: string) => {
    soundEngine.playChime(659.25, 0.9, 0.08);
    await chapterHeroService.setChapterHeroPhoto(chapter.id, photoUrl, { memoryId });
    setHeroFeedback('Updated the 3D Shoreline Keepsake Frame with your selected Archive photo.');
    window.setTimeout(() => setHeroFeedback(null), 3500);
  };

  const handleClearHeroPhoto = async () => {
    soundEngine.playSparkle();
    await chapterHeroService.resetChapterHero(chapter.id);
    setHeroFeedback('Cleared the 3D Shoreline Keepsake Frame.');
    window.setTimeout(() => setHeroFeedback(null), 3000);
  };

  return (
    <div id="welcome" className={styles.shorelinePage} data-chapter-layout="shoreline-sanctuary">
      {/* 1. Coastal Chapter Sanctuary Header */}
      <header className={styles.coastalHeaderCard}>
        <ChapterSelectorStrip
          chapters={chapters}
          selectedChapterId={selectedChapterId}
          onSelectChapter={onSelectChapter}
        />

        <div className={styles.headerTopRow}>
          <span className={styles.badgePill}>
            <Waves className="w-3.5 h-3.5 text-sky-300" />
            <span>{chapter.welcome.badge}</span>
          </span>

          <div className={styles.statusControlsRow}>
            <button
              type="button"
              onClick={handleToggleAmbientSound}
              className={`${styles.pillBtn} ${hasSoundtrack && isPlayingAudio ? styles.pillBtnAccent : ''}`}
            >
              {hasSoundtrack ? (
                !isPlayingAudio ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-slate-300" />
                    <span>Paused: {activeSoundtrack.title}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-sky-300" />
                    <span>Playing: {activeSoundtrack.title}</span>
                  </>
                )
              ) : (
                <>
                  <Music className="w-3.5 h-3.5 text-sky-300" />
                  <span>Soundtrack: Not chosen yet · Pick</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenOurGardenTab('garden')}
              className={styles.pillBtn}
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              <span>Our Garden</span>
            </button>
          </div>
        </div>

        <div className={styles.titleGroup}>
          <h1 className={styles.heroTitle}>{chapter.title || chapter.shortLabel}</h1>
          <p className={styles.heroSub}>{chapter.welcome.subtitle}</p>
        </div>

        {/* Interactive Landmark Quick Controls synced with 3D raycast objects */}
        <div className={styles.landmarkBar} aria-label="Shoreline 3D landmarks">
          <button
            type="button"
            onClick={() => handleInspectLandmark('notes')}
            className={styles.landmarkChip}
          >
            <span>🏮</span>
            <span>Shore Lantern · Notes</span>
          </button>
          <button
            type="button"
            onClick={() => handleInspectLandmark('memories')}
            className={styles.landmarkChip}
          >
            <span>🖼️</span>
            <span>
              Keepsake Frame · {heroPhotoUrl ? 'Photo Set' : 'No Photo Selected'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleInspectLandmark('letter')}
            className={styles.landmarkChip}
          >
            <span>✉️</span>
            <span>Tide Buoy · Open Note</span>
          </button>
          <button
            type="button"
            onClick={() => handleInspectLandmark('sound')}
            className={styles.landmarkChip}
          >
            <span>🐚</span>
            <span>Tide Shell · Audio</span>
          </button>
        </div>
      </header>

      {/* 2. Genuine Lazy-Loaded WebGL Three.js 3D Shoreline Stage */}
      <section aria-label="Interactive 3D Moonlit Shoreline Stage">
        <Suspense fallback={<MoonlitShorelineBackdrop contained />}>
          <LazyMoonlitShoreline3D
            mode="stage"
            heroPhotoUrl={heroPhotoUrl}
            activePreset={cameraPreset}
            onPresetChange={setCameraPreset}
            onInspectLandmark={handleInspectLandmark}
          />
        </Suspense>
      </section>

      {/* 3. Spatial Shoreline Tabs */}
      <nav className={styles.tabBar} aria-label="Moonlit Shoreline sections">
        <button
          type="button"
          onClick={() => setActiveTab('cove')}
          className={`${styles.tabBtn} ${activeTab === 'cove' ? styles.tabBtnActive : ''}`}
        >
          <Compass className="w-4 h-4" />
          <span>Cove & Whispers</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('keepsake')}
          className={`${styles.tabBtn} ${activeTab === 'keepsake' ? styles.tabBtnActive : ''}`}
        >
          <Camera className="w-4 h-4" />
          <span>Shoreline Gallery ({scopedMemories.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('invites')}
          className={`${styles.tabBtn} ${activeTab === 'invites' ? styles.tabBtnActive : ''}`}
        >
          <Mail className="w-4 h-4" />
          <span>Invites & Open Note</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('sound')}
          className={`${styles.tabBtn} ${activeTab === 'sound' ? styles.tabBtnActive : ''}`}
        >
          <Music className="w-4 h-4" />
          <span>Nighttide Audio</span>
        </button>
      </nav>

      {/* 4. Active Tab Workspace */}
      {activeTab === 'cove' && (
        <section id="timing" className={styles.panelCard}>
          <div className={styles.panelHeadingRow}>
            <div>
              <h2 className={styles.panelHeading}>{chapter.timing.cardTitle}</h2>
              <p className="text-xs text-slate-300/80 mt-1">{chapter.timing.originalContext}</p>
            </div>
            <div className={styles.statusControlsRow}>
              <button
                type="button"
                onClick={() => onOpenOurGardenTab('letters')}
                className={`${styles.pillBtn} ${styles.pillBtnAccent}`}
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>Write Ch.2 Letter</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenOurGardenTab('petals')}
                className={styles.pillBtn}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ch.2 Petal Whispers</span>
              </button>
            </div>
          </div>

          <div className={styles.twoColGrid}>
            <div className={styles.subCard}>
              {chapter.timing.journalExcerpt.map((para, idx) => (
                <p key={idx} className="text-sm text-slate-200/90 leading-relaxed m-0">
                  {para}
                </p>
              ))}
              <p className="text-xs text-sky-200/80 italic m-0 pt-2 border-t border-sky-400/15">
                {chapter.timing.reflection}
              </p>
            </div>

            <div className={styles.subCard}>
              <h3 className="text-sm font-semibold text-sky-100 m-0">Chapter Themes</h3>
              <div className="flex flex-col gap-2">
                {chapter.timing.coreThemes.map((t) => (
                  <div
                    key={t.label}
                    className="p-2.5 rounded-xl bg-slate-950/40 border border-sky-400/15"
                  >
                    <div className="text-xs font-semibold text-sky-100">
                      {t.icon} {t.label}
                    </div>
                    <div className="text-[11px] text-slate-300/80 mt-0.5">{t.description}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div id="notes" className="space-y-3 pt-2 border-t border-sky-400/15">
            <div className={styles.panelHeadingRow}>
              <h3 className="text-base font-serif text-sky-50 m-0">{chapter.flowerNotes.title}</h3>
              <span className="text-xs font-mono text-sky-200/80">
                {unlockedNoteIds.length} / {chapter.flowerNotes.notes.length} opened
              </span>
            </div>
            <div className={styles.shellNoteGrid}>
              {chapter.flowerNotes.notes.map((note) => {
                const isOpened = unlockedNoteIds.includes(note.id);
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playSparkle();
                      chapterStateService.unlockFlower(chapter.id, note.id);
                    }}
                    className={styles.shellCard}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-lg">{note.emoji}</span>
                      {isOpened && <CheckCircle2 className="w-4 h-4 text-emerald-300" />}
                    </div>
                    <strong className="text-sm text-sky-100">{note.name}</strong>
                    <span className="text-xs text-sky-300/85">{note.title}</span>
                    {isOpened ? (
                      <p className="text-xs text-slate-200/90 leading-relaxed m-0 pt-1">
                        {note.note}
                      </p>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">Tap to read note</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'keepsake' && (
        <section id="memories" className={styles.panelCard}>
          <div className={styles.panelHeadingRow}>
            <div>
              <h2 className={styles.panelHeading}>Shoreline Keepsake Frame & Gallery</h2>
              <p className="text-xs text-slate-300/80 mt-1">
                {chapter.memoriesSpotlight.sectionSubtitle ||
                  'Select a real Archive photograph for the shoreline keepsake frame, or add Chapter 2 memories below.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenOurGardenTab('archive')}
              className={`${styles.pillBtn} ${styles.pillBtnAccent}`}
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Open Our Archive</span>
            </button>
          </div>

          {/* 3D Keepsake Frame Selection Panel (Never auto-selects unapproved photos) */}
          <div className={styles.subCard}>
            <div className={styles.panelHeadingRow}>
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-sky-300">
                  3D Keepsake Frame on Shore
                </div>
                <div className="text-sm text-slate-100 mt-0.5">
                  {heroPhotoUrl
                    ? 'Displaying your manually chosen real Archive photograph in 3D.'
                    : 'No hero photograph selected yet — choose one below from Our Archive when ready.'}
                </div>
              </div>
              {heroPhotoUrl && (
                <button
                  type="button"
                  onClick={() => void handleClearHeroPhoto()}
                  className={styles.pillBtn}
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear Frame</span>
                </button>
              )}
            </div>

            {heroFeedback && (
              <p className="text-xs text-emerald-300 m-0">{heroFeedback}</p>
            )}

            {realArchivePhotos.length > 0 && (
              <div className={styles.photoGrid}>
                {realArchivePhotos.map((mem) => {
                  const isCurrentHero = heroPhotoUrl === mem.photoUrl;
                  return (
                    <div key={mem.id} className={styles.photoTile}>
                      <img
                        src={mem.photoUrl}
                        alt={mem.title}
                        className={styles.photoImg}
                      />
                      <div className={styles.photoCaptionBox}>
                        <span className="text-xs font-semibold text-slate-100 truncate">
                          {mem.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleChooseHeroPhoto(mem.photoUrl!, mem.id)}
                          className={`${styles.pillBtn} ${
                            isCurrentHero ? styles.pillBtnAccent : ''
                          }`}
                          style={{ justifyContent: 'center', fontSize: '11px', padding: '5px 8px' }}
                        >
                          {isCurrentHero ? '✓ Shown in 3D Frame' : 'Place in 3D Frame'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Chapter 2 Owned or Shared Memories */}
          {scopedMemories.length === 0 ? (
            <div className={styles.emptyBox}>
              <Camera className="w-7 h-7 text-sky-300/80" />
              <strong className="text-sm text-sky-100">
                No photographs placed in Chapter 2 yet
              </strong>
              <p className="text-xs text-slate-300/85 max-w-md m-0">
                Chapter 1 birthday photos stay preserved in Chapter 1 unless you upload a new photo to Chapter 2 or intentionally share an Archive photo across chapters.
              </p>
              <button
                type="button"
                onClick={() => onOpenOurGardenTab('archive')}
                className={`${styles.pillBtn} ${styles.pillBtnAccent}`}
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Add or Share a Photo for Ch.2</span>
              </button>
            </div>
          ) : (
            <div className={styles.photoGrid}>
              {scopedMemories.map(({ item: mem, isSharedReference }) => (
                <div key={mem.id} className={styles.photoTile}>
                  {mem.photoUrl && (
                    <img src={mem.photoUrl} alt={mem.title} className={styles.photoImg} />
                  )}
                  <div className={styles.photoCaptionBox}>
                    <span className="text-xs font-semibold text-slate-100">{mem.title}</span>
                    <span className="text-[11px] text-sky-300/85">
                      {isSharedReference ? 'Shared from another chapter' : 'Chapter 2 original'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'invites' && (
        <div className="space-y-6">
          <HiddenSurpriseSection chapter={chapter} />
          <FinalLetterSection
            chapter={chapter}
            chapters={chapters}
            selectedChapterId={selectedChapterId}
            onSelectChapter={onSelectChapter}
            onScrollToTop={onScrollToTop}
            onWriteBack={() => onOpenOurGardenTab('letters')}
          />
        </div>
      )}

      {activeTab === 'sound' && (
        <section id="sound" className={styles.panelCard}>
          <div className={styles.panelHeadingRow}>
            <div>
              <h2 className={styles.panelHeading}>Nighttide Chapter Soundtrack</h2>
              <p className="text-xs text-slate-300/80 mt-1">
                Chapter 1 always keeps “Flying” by Tom Odell. Chapter 2 stays quiet or plays the track you choose specifically for this shore.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenOurGardenTab('sound')}
              className={`${styles.pillBtn} ${styles.pillBtnAccent}`}
            >
              <Music className="w-3.5 h-3.5" />
              <span>Configure in Sound Garden</span>
            </button>
          </div>

          <div className={styles.subCard}>
            <div className="text-xs font-mono uppercase tracking-wider text-sky-300">
              Active Chapter 2 Theme
            </div>
            <div className="text-sm text-slate-100">
              {hasSoundtrack ? (
                <span>
                  <strong>{activeSoundtrack.title}</strong> — {activeSoundtrack.artist}
                </span>
              ) : (
                'Not chosen yet. Pick an uploaded audio file or link in Sound Garden whenever you want a theme song here.'
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
