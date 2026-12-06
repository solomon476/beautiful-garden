import React, { useState, useEffect } from 'react';
import { Sparkles, Lock, Unlock, ArrowRight, Plus, BookOpen, Settings2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { chapterUnlockService, type ChapterUnlockRecord } from '../../services/chapterUnlockService';
import { chapterRegistryService, type CustomChapterRecord } from '../../services/chapterRegistryService';
import { getAllChapters, type ChapterAccentTheme, type GardenChapter } from '../../data/chapters';
import type {
  ChapterEnvironmentType,
  ChapterLayoutMode,
  ChapterSectionKey,
} from '../../utils/chapterOwnership';
import { authService } from '../../services/gardenService';
import { soundEngine } from '../../utils/audio';
import styles from './ChapterUnlockControl.module.css';

interface ChapterUnlockControlProps {
  compact?: boolean;
  onJumpToHome?: () => void;
  onSelectChapter?: (chapterId: string) => void;
}

const SECTION_OPTIONS: { key: ChapterSectionKey; label: string }[] = [
  { key: 'story', label: 'Story Card' },
  { key: 'memories', label: 'Memories Gallery' },
  { key: 'notes', label: 'Whisper Notes' },
  { key: 'surprise', label: 'Invite / Pass' },
  { key: 'letter', label: 'Sealed Letter' },
];

export const ChapterUnlockControl: React.FC<ChapterUnlockControlProps> = ({
  compact = false,
  onJumpToHome,
  onSelectChapter,
}) => {
  const [unlockMap, setUnlockMap] = useState<Record<string, ChapterUnlockRecord>>(() =>
    chapterUnlockService.getUnlockMap()
  );
  const [customChapters, setCustomChapters] = useState<CustomChapterRecord[]>(() =>
    chapterRegistryService.getCustomChapters()
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    authService.isAuthenticated()
  );
  const [busyChapterId, setBusyChapterId] = useState<string | null>(null);
  const [showCreator, setShowCreator] = useState<boolean>(false);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);

  const [draftTitle, setDraftTitle] = useState<string>('');
  const [draftSubtitle, setDraftSubtitle] = useState<string>('');
  const [draftOccasion, setDraftOccasion] = useState<string>('Special Chapter');
  const [draftDateLabel, setDraftDateLabel] = useState<string>('');
  const [draftEnv, setDraftEnv] = useState<ChapterEnvironmentType>('starlit-horizon');
  const [draftTheme, setDraftTheme] = useState<CustomChapterRecord['accentTheme']>('lavender-twilight');
  const [draftLayout, setDraftLayout] = useState<ChapterLayoutMode>('minimal-blank');
  const [draftSections, setDraftSections] = useState<ChapterSectionKey[]>(['welcome', 'memories']);
  const [creatorError, setCreatorError] = useState<string | null>(null);

  useEffect(() => {
    const refreshUnlocks = () => setUnlockMap(chapterUnlockService.getUnlockMap());
    const refreshCustom = () => setCustomChapters(chapterRegistryService.getCustomChapters());
    const unsubUnlock = chapterUnlockService.subscribe(refreshUnlocks);
    const unsubCustom = chapterRegistryService.subscribe(refreshCustom);
    const unsubAuth = authService.subscribeUser(() =>
      setIsAuthenticated(authService.isAuthenticated())
    );
    void chapterUnlockService.syncFromCloud();
    void chapterRegistryService.syncFromCloud();
    return () => {
      unsubUnlock();
      unsubCustom();
      unsubAuth();
    };
  }, []);

  const allChapters = getAllChapters(customChapters);
  const nextChapterNumber =
    allChapters.reduce((max, c) => Math.max(max, c.chapterNumber), 0) + 1;

  const isChapterLive = (ch: GardenChapter): boolean => {
    if (!ch.requiresManualUnlock) return true;
    return Boolean(unlockMap[ch.id]?.unlocked);
  };

  const handleToggleUnlock = async (ch: GardenChapter) => {
    if (busyChapterId) return;
    setBusyChapterId(ch.id);
    try {
      const nextState = !isChapterLive(ch);
      await chapterUnlockService.setChapterUnlocked(ch.id, nextState);
      if (nextState) {
        onSelectChapter?.(ch.id);
        soundEngine.playHarpStrum();
        confetti({
          particleCount: 45,
          spread: 65,
          origin: { y: 0.65 },
          colors: ['#7dd3fc', '#bae6fd', '#fde68a', '#ffffff'],
        });
      } else {
        soundEngine.playSparkle();
      }
    } finally {
      setBusyChapterId(null);
    }
  };

  const resetCreatorForm = () => {
    setEditingChapterId(null);
    setDraftTitle('');
    setDraftSubtitle('');
    setDraftOccasion('Special Chapter');
    setDraftDateLabel('');
    setDraftEnv('starlit-horizon');
    setDraftTheme('lavender-twilight');
    setDraftLayout('minimal-blank');
    setDraftSections(['welcome', 'memories']);
    setCreatorError(null);
  };

  const openEditCustomChapter = (rec: CustomChapterRecord) => {
    setEditingChapterId(rec.id);
    setDraftTitle(rec.title);
    setDraftSubtitle(rec.subtitle);
    setDraftOccasion(rec.occasionLabel);
    setDraftDateLabel(rec.eventDateLabel);
    setDraftEnv(rec.environmentType);
    setDraftTheme(rec.accentTheme);
    setDraftLayout(rec.layoutMode);
    setDraftSections(rec.enabledSections);
    setCreatorError(null);
    setShowCreator(true);
  };

  const toggleDraftSection = (key: ChapterSectionKey) => {
    setDraftSections((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      return next.includes('welcome') ? next : ['welcome', ...next];
    });
  };

  const handleSaveChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim()) {
      setCreatorError('Enter a chapter title first.');
      return;
    }

    const existing = editingChapterId
      ? customChapters.find((c) => c.id === editingChapterId)
      : undefined;

    const saved = await chapterRegistryService.saveCustomChapter({
      id: existing?.id,
      chapterNumber: existing?.chapterNumber ?? nextChapterNumber,
      title: draftTitle,
      shortLabel: `✨ ${draftTitle.trim()}`,
      subtitle: draftSubtitle,
      occasionLabel: draftOccasion,
      eventDateLabel: draftDateLabel,
      environmentType: draftEnv,
      accentTheme: draftTheme,
      layoutMode: draftLayout,
      enabledSections: draftLayout === 'minimal-blank' ? ['welcome'] : draftSections,
      requiresManualUnlock: true,
    });

    if (!existing) {
      await chapterUnlockService.setChapterUnlocked(saved.id, true);
    }
    soundEngine.playHarpStrum();
    setShowCreator(false);
    resetCreatorForm();
    onSelectChapter?.(saved.id);
  };

  const envLabel = (env?: string) => {
    if (env === 'moonlit-shoreline-3d') return '3D Moonlit Shoreline';
    if (env === 'night-garden') return 'Night Garden';
    if (env === 'starlit-horizon') return 'Starlit Horizon';
    if (env === 'autumn-canopy') return 'Warm Twilight Grove';
    return 'Minimal Sanctuary';
  };

  return (
    <div className={`${styles.card} ${compact ? styles.cardCompact : ''}`}>
      <div className={styles.row}>
        <div className={styles.lead}>
          <div className={styles.iconTile}>
            <BookOpen className="w-5 h-5" />
          </div>

          <div className="min-w-0">
            <div className={styles.titleRow}>
              <h4 className={styles.title}>Garden Chapters ({allChapters.length})</h4>
              <span className={`${styles.statusPill} ${styles.statusPillLive}`}>
                Expandable
              </span>
            </div>

            <p className={styles.desc}>
              Every chapter owns its own experiences, photos, letters & soundtrack. Create new chapters anytime or toggle manual chapters live when real moments happen.
            </p>
            {!isAuthenticated && (
              <p className={styles.authHint}>
                Sign in with your passcode so chapter toggles and newly created chapters sync to both phones.
              </p>
            )}
          </div>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            onClick={() => {
              if (showCreator) {
                setShowCreator(false);
                resetCreatorForm();
              } else {
                resetCreatorForm();
                setShowCreator(true);
              }
            }}
            className={styles.newChapterBtn}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showCreator ? 'Close Form' : `Create Ch. ${nextChapterNumber}`}</span>
          </button>
        </div>
      </div>

      <div className={styles.chaptersStack}>
        {allChapters.map((ch) => {
          const live = isChapterLive(ch);
          const customRec = customChapters.find((c) => c.id === ch.id);
          return (
            <div key={ch.id} className={styles.chapterMiniRow}>
              <div className={styles.chapterMiniInfo}>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={styles.chapterMiniTitle}>
                    Ch. {ch.chapterNumber} · {ch.title || ch.shortLabel}
                  </span>
                  <span
                    className={`${styles.statusPill} ${live ? styles.statusPillLive : ''}`}
                  >
                    {live ? 'Active' : 'Waiting'}
                  </span>
                </div>
                <span className={styles.chapterMiniSub}>
                  {ch.occasionLabel} • {envLabel(ch.environmentType)}
                </span>
              </div>

              <div className={styles.actions}>
                {customRec && (
                  <button
                    type="button"
                    onClick={() => openEditCustomChapter(customRec)}
                    className={styles.newChapterBtn}
                    title="Configure chapter settings and sections"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>Configure</span>
                  </button>
                )}

                {ch.requiresManualUnlock && (
                  <button
                    type="button"
                    disabled={busyChapterId === ch.id}
                    onClick={() => handleToggleUnlock(ch)}
                    className={`${styles.activateBtn} ${live ? styles.lockBtn : ''}`}
                  >
                    {live ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    <span>
                      {live
                        ? 'Pause Chapter'
                        : `Open Chapter ${ch.chapterNumber} ${
                            ch.chapterNumber === 2 ? '🌙' : '✨'
                          }`}
                    </span>
                  </button>
                )}

                {live && onJumpToHome && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playSparkle();
                      onSelectChapter?.(ch.id);
                      onJumpToHome();
                    }}
                    className={styles.homeBtn}
                  >
                    <span>View on Home</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {showCreator && (
        <form onSubmit={handleSaveChapter} className={styles.creatorForm}>
          <h5 className="text-xs font-bold uppercase tracking-wider text-sky-200 m-0">
            {editingChapterId
              ? 'Update Chapter Configuration'
              : `Create Chapter ${nextChapterNumber} (No Fixed Cap)`}
          </h5>

          <div className={styles.creatorGrid}>
            <div className={styles.creatorField}>
              <label className={styles.creatorLabel}>Chapter Title *</label>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="e.g. Weekend Trip, Anniversary, Late-Night Talk"
                className={styles.creatorInput}
              />
            </div>

            <div className={styles.creatorField}>
              <label className={styles.creatorLabel}>Occasion Type</label>
              <input
                type="text"
                value={draftOccasion}
                onChange={(e) => setDraftOccasion(e.target.value)}
                placeholder="e.g. Trip, Holiday, Anniversary, Quiet Moment"
                className={styles.creatorInput}
              />
            </div>

            <div className={styles.creatorField}>
              <label className={styles.creatorLabel}>Optional Date Label</label>
              <input
                type="text"
                value={draftDateLabel}
                onChange={(e) => setDraftDateLabel(e.target.value)}
                placeholder="e.g. Jan 2027 or leave blank"
                className={styles.creatorInput}
              />
            </div>

            <div className={styles.creatorField}>
              <label className={styles.creatorLabel}>Visual Environment</label>
              <select
                value={draftEnv}
                onChange={(e) => setDraftEnv(e.target.value as ChapterEnvironmentType)}
                className={styles.creatorSelect}
              >
                <option value="starlit-horizon">Starlit Horizon Sanctuary</option>
                <option value="moonlit-shoreline-3d">3D Moonlit Shoreline (WebGL)</option>
                <option value="night-garden">Night Garden & Fireflies</option>
                <option value="autumn-canopy">Warm Twilight Grove</option>
                <option value="minimal-sanctuary">Quiet Minimal Sanctuary</option>
              </select>
            </div>

            <div className={styles.creatorField}>
              <label className={styles.creatorLabel}>Palette Identity</label>
              <select
                value={draftTheme}
                onChange={(e) =>
                  setDraftTheme(
                    e.target.value as Extract<
                      ChapterAccentTheme,
                      'rose' | 'shoreline' | 'amber-dusk' | 'emerald-meadow' | 'lavender-twilight'
                    >
                  )
                }
                className={styles.creatorSelect}
              >
                <option value="lavender-twilight">Lavender Twilight</option>
                <option value="shoreline">Moonlit Indigo / Seafoam</option>
                <option value="amber-dusk">Warm Amber Dusk</option>
                <option value="emerald-meadow">Emerald Meadow</option>
                <option value="rose">Rose Petal Blossom</option>
              </select>
            </div>

            <div className={styles.creatorField}>
              <label className={styles.creatorLabel}>Starting Structure</label>
              <select
                value={draftLayout}
                onChange={(e) => setDraftLayout(e.target.value as ChapterLayoutMode)}
                className={styles.creatorSelect}
              >
                <option value="minimal-blank">Start Blank (Welcome + Progressive Setup)</option>
                <option value="curated-sections">Curated Experience (Selected Sections)</option>
              </select>
            </div>
          </div>

          <div className={styles.creatorField}>
            <label className={styles.creatorLabel}>Description / Intro (Optional)</label>
            <input
              type="text"
              value={draftSubtitle}
              onChange={(e) => setDraftSubtitle(e.target.value)}
              placeholder="Write a brief intro or leave blank to add later..."
              className={styles.creatorInput}
            />
          </div>

          {draftLayout !== 'minimal-blank' && (
            <div className={styles.creatorField}>
              <label className={styles.creatorLabel}>Active Interactions & Sections</label>
              <div className={styles.sectionsChecks}>
                {SECTION_OPTIONS.map((opt) => {
                  const active = draftSections.includes(opt.key);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => toggleDraftSection(opt.key)}
                      className={`${styles.sectionChipToggle} ${
                        active ? styles.sectionChipToggleActive : ''
                      }`}
                    >
                      {active ? `✓ ${opt.label}` : `+ ${opt.label}`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {creatorError && <p className="text-xs text-rose-300 m-0">{creatorError}</p>}

          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={() => {
                setShowCreator(false);
                resetCreatorForm();
              }}
              className={`${styles.activateBtn} ${styles.lockBtn}`}
            >
              Cancel
            </button>
            <button type="submit" className={styles.activateBtn}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>{editingChapterId ? 'Save Chapter Changes' : 'Create & Open Chapter'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
