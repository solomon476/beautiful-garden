import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Lock,
  Globe2,
  Clock,
  BarChart3,
  PenLine,
  X,
  ChevronDown,
  ArrowRight,
  Trash2,
  Edit3,
} from 'lucide-react';
import {
  moodGardenService,
  authService,
} from '../../services/gardenService';
import type { MoodEntry, UserProfile } from '../../types/garden';
import { soundEngine } from '../../utils/audio';
import { GardenHeartButton } from './GardenHeartButton';
import { KeepsakeLockBadge } from './KeepsakeLockBadge';
import { getKeepsakeLockStatus } from '../../utils/keepsakeLock';
import { useChapterOwnership } from '../../hooks/useChapterOwnership';
import {
  filterItemsForChapter,
  resolveItemChapterId,
  type ChapterScopedResult,
} from '../../utils/chapterOwnership';
import { ChapterItemBadges, ChapterScopeBar, ChapterTargetSelect } from './ChapterOwnershipControls';
import styles from './MoodGardenSection.module.css';

interface MoodGardenSectionProps {
  activeChapterId?: string;
  activeChapterLabel?: string;
}

interface MoodOptionConfig {
  key: string;
  label: string;
  subtitle: string;
  emoji: string;
  artUrl: string;
}

const ENHANCED_MOODS: MoodOptionConfig[] = [
  {
    key: 'happy',
    label: 'Happy',
    subtitle: 'Grateful & Smiling',
    emoji: '😊',
    artUrl: '/assets/garden/moods/fluent/happy.png',
  },
  {
    key: 'calm',
    label: 'Calm',
    subtitle: 'Peaceful & Calm',
    emoji: '🪷',
    artUrl: '/assets/garden/moods/fluent/calm.png',
  },
  {
    key: 'in_love',
    label: 'Loved',
    subtitle: 'Warm & Special',
    emoji: '❤️',
    artUrl: '/assets/garden/moods/fluent/in_love.png',
  },
  {
    key: 'thoughtful',
    label: 'Thinking',
    subtitle: 'Deep in Thoughts',
    emoji: '💭',
    artUrl: '/assets/garden/moods/fluent/thoughtful.png',
  },
  {
    key: 'sad',
    label: 'Sad',
    subtitle: 'A Little Down',
    emoji: '💧',
    artUrl: '/assets/garden/moods/fluent/sad.png',
  },
  {
    key: 'excited',
    label: 'Excited',
    subtitle: 'Full of Energy',
    emoji: '⭐',
    artUrl: '/assets/garden/moods/fluent/excited.png',
  },
];

const DEFAULT_SAMPLE_MOODS: MoodEntry[] = [
  {
    id: 'sample-mood-excited',
    userId: 'user-solomon',
    userName: 'Solomon',
    moodKey: 'excited',
    moodLabel: 'Excited',
    emoji: '⭐',
    note: 'Big plans ahead for us! 💕',
    isShared: true,
    createdAt: new Date().toISOString(),
  },
];

const formatHistoryDate = (dateStr: string) => {
  try {
    const d = new Date(dateStr);
    const dateFormatted = d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const timeFormatted = d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return `${dateFormatted} • ${timeFormatted}`;
  } catch {
    return dateStr;
  }
};

export const MoodGardenSection: React.FC<MoodGardenSectionProps> = ({
  activeChapterId = 'birthday-2026',
  activeChapterLabel = 'Ch.1',
}) => {
  const [moods, setMoods] = useState<MoodEntry[]>(() => moodGardenService.getCachedMoods());
  const [, setLoading] = useState<boolean>(false);
  const [selectedMoodKey, setSelectedMoodKey] = useState<string>('happy');
  const [note, setNote] = useState<string>('');
  const [isShared, setIsShared] = useState<boolean>(true);
  const [editingMoodId, setEditingMoodId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile>(authService.getCurrentUser());
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const { shares, ownershipMap, allChapters, assignChapter, shareToChapter, unshareFromChapter } =
    useChapterOwnership();
  const [chapterScope, setChapterScope] = useState<'chapter' | 'all'>('chapter');
  const [targetChapterOverride, setTargetChapterOverride] = useState<string | null>(null);
  const effectiveTargetChapterId = targetChapterOverride || activeChapterId;

  const partner = authService.getPartner();

  const loadMoods = async () => {
    try {
      const list = await moodGardenService.getMoods();
      setMoods(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMoods();
    const unsubscribe = authService.subscribeUser((u) => {
      setCurrentUser(u);
      loadMoods();
    });
    return unsubscribe;
  }, []);

  const handleSetMood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    try {
      setIsSaving(true);
      setSaveError(null);
      if (editingMoodId) {
        await moodGardenService.updateMood(editingMoodId, {
          moodKey: selectedMoodKey,
          note,
          isShared,
        });
        await assignChapter('mood', editingMoodId, effectiveTargetChapterId);
        setEditingMoodId(null);
      } else {
        const created = await moodGardenService.setMood(selectedMoodKey, note, isShared);
        await assignChapter('mood', created.id, effectiveTargetChapterId);
      }
      soundEngine.playChime(659.25, 1.0, 0.08);
      setNote('');
      setTargetChapterOverride(null);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3500);
      await loadMoods();
    } catch (err: any) {
      setSaveError(err?.message || 'Could not record check-in.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditMood = (item: MoodEntry) => {
    if (item.userId !== currentUser.id) return;
    const lock = getKeepsakeLockStatus({
      id: item.id,
      createdAt: item.createdAt,
      isShared: item.isShared,
    });
    if (item.isShared && lock.isLocked) {
      window.alert('This shared mood has been established for over 30 minutes and is permanently kept.');
      return;
    }

    soundEngine.playSparkle();
    setEditingMoodId(item.id);
    setSelectedMoodKey(item.moodKey || 'happy');
    setNote(item.note || '');
    setIsShared(item.isShared);
    setTargetChapterOverride(resolveItemChapterId(item, ownershipMap));
    setSaveError(null);
    setShowHistoryModal(false);
  };

  const handleDeleteMood = async (item: MoodEntry) => {
    if (item.userId !== currentUser.id) return;
    if (!window.confirm(`Remove "${item.moodLabel}" check-in?`)) return;
    try {
      await moodGardenService.deleteMood(item.id);
      if (editingMoodId === item.id) {
        setEditingMoodId(null);
        setNote('');
      }
      await loadMoods();
    } catch (err: any) {
      window.alert(err?.message || 'Could not remove mood check-in.');
    }
  };

  const chapterMoods = filterItemsForChapter(
    moods,
    activeChapterId,
    shares,
    'mood',
    ownershipMap,
    'chapter'
  );
  const scopedMoods = filterItemsForChapter(
    moods,
    activeChapterId,
    shares,
    'mood',
    ownershipMap,
    chapterScope
  );
  const sampleFallbackList: ChapterScopedResult<MoodEntry>[] = DEFAULT_SAMPLE_MOODS.map((item) => ({
    item,
    ownerChapterId: 'birthday-2026',
    isSharedReference: false,
    sharedInChapterIds: [],
  }));
  const displayList: ChapterScopedResult<MoodEntry>[] =
    scopedMoods.length > 0
      ? scopedMoods
      : activeChapterId === 'birthday-2026' && chapterScope === 'chapter'
      ? sampleFallbackList
      : [];

  return (
    <div className={styles.moodSection}>
      {/* 1. Panoramic Enchanted Twilight Hero Banner */}
      <section className={styles.heroBanner}>
        <div className={styles.heroAmbientGlow} />

        <div className={styles.heroContent}>
          <div className={styles.heroTagline}>
            <span>Our Sacred Sanctuary</span>
            <span className={styles.heroTagDot}>✦</span>
            <span>Emotional Pulse</span>
          </div>

          <h1 className={styles.heroTitle}>
            <span>Mood Garden</span>
            <span className={styles.heroTitleHeart}>♡</span>
          </h1>

          <p className={styles.heroVerbs}>Express · Reflect · Bloom</p>

          <p className={styles.heroSubtitle}>
            How are you feeling today? ♡
          </p>
        </div>

        {/* 3D Glowing Fairy Jar Artwork Frame */}
        <div className={styles.heroArtworkContainer}>
          <img
            src="/assets/garden/card_mood.jpg"
            alt="Glowing fairy lights jar with hearts"
            className={styles.heroArtworkImg}
            onError={(e) => {
              (e.currentTarget as HTMLElement).style.display = 'none';
            }}
          />
        </div>
      </section>

      {/* 2. Main Interactive Sanctuary Panel */}
      <div className={styles.mainPanel}>
        <div className={styles.panelHeader}>
          <div className={styles.panelTitleGroup}>
            <h2 className={styles.panelTitle}>
              <span className={styles.panelTitleIcon}>🌸</span>
              <span>How are you feeling today?</span>
            </h2>
            <p className={styles.panelSubtitle}>
              Choose a mood that best reflects your heart right now...
            </p>
          </div>

          <div className={styles.panelHeaderActions}>
            {/* Privacy toggle pill */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playSparkle();
                setIsShared(!isShared);
              }}
              className={styles.privacyToggleBtn}
              title="Toggle privacy for check-in"
            >
              {isShared ? (
                <>
                  <Globe2 className="w-3.5 h-3.5 text-pink-300" />
                  <span>Shared with {partner.displayName} 🌸</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-purple-300" />
                  <span>Private to you 🔒</span>
                </>
              )}
            </button>

            {/* View history toggle */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playSparkle();
                setShowHistoryModal(!showHistoryModal);
              }}
              className={styles.historyToggleBtn}
              title="View past mood check-ins"
            >
              <BarChart3 className="w-3.5 h-3.5 text-pink-300" />
              <span>History</span>
              <ChevronDown
                className="w-3.5 h-3.5 transition-transform"
                style={{
                  transform: showHistoryModal ? 'rotate(180deg)' : 'none',
                }}
              />
            </button>
          </div>
        </div>

        {/* 6 Mood Cards in 3x2 Grid */}
        <div className={styles.moodGrid}>
          {ENHANCED_MOODS.map((card) => {
            const isSelected = selectedMoodKey === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  setSelectedMoodKey(card.key);
                }}
                className={`${styles.moodCard} ${isSelected ? styles.moodCardActive : ''}`}
                aria-pressed={isSelected}
              >
                {/* 3D Icon / Emoji */}
                <div className={styles.moodCardArt}>
                  <img
                    src={card.artUrl}
                    alt={card.label}
                    className={styles.moodCardImg}
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                    }}
                  />
                  <span
                    className={styles.moodCardEmoji}
                    style={{
                      display: 'none', // Handled if img fails
                    }}
                  >
                    {card.emoji}
                  </span>
                </div>

                {/* Body Text */}
                <div className={styles.moodCardBody}>
                  <span className={styles.moodCardTitle}>{card.label}</span>
                  <span className={styles.moodCardSubtitle}>{card.subtitle}</span>
                </div>

                {/* Radio selection circle */}
                <div className={styles.moodCardIndicator}>
                  {isSelected && <div className={styles.moodCardIndicatorInner} />}
                </div>
              </button>
            );
          })}
        </div>

        {/* 3. Bottom Input Row & Action Form */}
        <form onSubmit={handleSetMood} className={styles.actionForm}>
          <div className={styles.inputRow}>
            <div className={styles.noteInputWrapper}>
              <span className={styles.noteInputIcon}>
                <PenLine className="w-4 h-4" />
              </span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 500))}
                placeholder="✏️ Add a Note (Optional)..."
                className={styles.noteInput}
              />
              <span className={styles.charCount}>{note.length}/500</span>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className={styles.submitBtn}
            >
              {isSaving ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <span>{editingMoodId ? 'Save Mood Changes' : 'Save My Mood'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
            {editingMoodId && (
              <button
                type="button"
                onClick={() => {
                  setEditingMoodId(null);
                  setTargetChapterOverride(null);
                  setNote('');
                }}
                className="px-3 py-2 text-xs text-purple-200/80 hover:text-white cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <ChapterTargetSelect
            value={effectiveTargetChapterId}
            onChange={setTargetChapterOverride}
            chapters={allChapters}
            label="Save Mood to Chapter"
          />

          {/* Feedback alerts */}
          {saveSuccess && (
            <div className={`${styles.feedbackBanner} ${styles.feedbackSuccess}`}>
              <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>Your mood has been lovingly recorded in Our Garden. 🌿</span>
            </div>
          )}

          {saveError && (
            <div className={`${styles.feedbackBanner} ${styles.feedbackError}`}>
              <span>{saveError}</span>
            </div>
          )}
        </form>
      </div>

      {/* 4. Mood History Drawer */}
      {showHistoryModal && (
        <div className={styles.historyDrawer}>
          <div className={styles.historyHeader}>
            <div className={styles.historyTitleGroup}>
              <Clock className="w-5 h-5 text-pink-300" />
              <div>
                <h3 className={styles.historyTitle}>Our Mood History</h3>
                <p className={styles.historySubtitle}>
                  A tender timeline of emotional reflections shared together.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowHistoryModal(false)}
              className={styles.historyCloseBtn}
              title="Close history"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className={styles.historyList}>
            <ChapterScopeBar
              scope={chapterScope}
              onScopeChange={setChapterScope}
              activeChapterLabel={activeChapterLabel}
              itemCount={chapterMoods.length}
              totalCount={moods.length}
            />
            {displayList.length === 0 ? (
              <p className="text-xs text-purple-200/75 py-4 text-center">
                No mood check-ins recorded in {activeChapterLabel} yet.
              </p>
            ) : displayList.map((scoped) => {
              const item = scoped.item;
              return (
              <div key={item.id} className={styles.historyItem}>
                <div className={styles.historyItemLeft}>
                  <span className={styles.historyItemEmoji}>{item.emoji}</span>
                  <span className={styles.historyItemLabel}>{item.moodLabel}</span>
                  <span className="text-purple-400/40 select-none">•</span>
                  <span className={styles.historyItemDate}>
                    {formatHistoryDate(item.createdAt)}
                  </span>
                  {item.note && (
                    <>
                      <span className="text-purple-400/40 select-none hidden sm:inline">•</span>
                      <span className={styles.historyItemNote}>“{item.note}”</span>
                    </>
                  )}
                  {!item.id.startsWith('sample-') && (
                    <ChapterItemBadges
                      entityType="mood"
                      entityId={item.id}
                      ownerChapterId={scoped.ownerChapterId}
                      isSharedReference={scoped.isSharedReference}
                      sharedInChapterIds={scoped.sharedInChapterIds}
                      activeChapterId={activeChapterId}
                      chapters={allChapters}
                      onShareToChapter={shareToChapter}
                      onUnshareFromChapter={unshareFromChapter}
                    />
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap justify-end">
                  {(() => {
                    const isAuthor = item.userId === currentUser.id;
                    const lock = getKeepsakeLockStatus({
                      id: item.id,
                      createdAt: item.createdAt,
                      isShared: item.isShared,
                    });
                    return (
                      <>
                        <KeepsakeLockBadge
                          id={item.id}
                          createdAt={item.createdAt}
                          isShared={item.isShared}
                          isAuthor={isAuthor}
                          compact
                        />
                        {isAuthor && !lock.isLocked && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleEditMood(item)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '4px 9px',
                                borderRadius: '9999px',
                                background: 'rgba(245, 158, 11, 0.18)',
                                border: '1px solid rgba(251, 191, 36, 0.4)',
                                color: '#fde68a',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                              title="Edit check-in"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMood(item)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '4px 9px',
                                borderRadius: '9999px',
                                background: 'rgba(244, 63, 94, 0.18)',
                                border: '1px solid rgba(244, 63, 94, 0.38)',
                                color: '#fda4af',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                              title="Remove check-in"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </>
                        )}
                      </>
                    );
                  })()}
                  <GardenHeartButton
                    kind="mood"
                    itemId={item.id}
                    title={item.moodLabel}
                    targetTab="moods"
                    isPrivate={!item.isShared}
                  />
                  <span
                    className={`${styles.historyItemPrivacy} ${
                      item.isShared ? styles.historyItemShared : styles.historyItemPrivate
                    }`}
                  >
                    {item.isShared ? (
                      <>
                        <Globe2 className="w-3 h-3 text-pink-300" />
                        <span>Shared 🌸</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3 text-purple-300" />
                        <span>Private 🔒</span>
                      </>
                    )}
                  </span>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
