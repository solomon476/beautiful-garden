import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Plus,
  Lock,
  Globe2,
  X,
  Trash2,
  Edit3,
} from 'lucide-react';
import { petalNotesService, authService } from '../../services/gardenService';
import type { PetalNoteEntry, UserProfile } from '../../types/garden';
import { soundEngine } from '../../utils/audio';
import { DecoratedPrivacyToggle } from './DecoratedPrivacyToggle';
import { GardenHeartButton } from './GardenHeartButton';
import { KeepsakeLockBadge } from './KeepsakeLockBadge';
import { getKeepsakeLockStatus } from '../../utils/keepsakeLock';
import { useChapterOwnership } from '../../hooks/useChapterOwnership';
import { filterItemsForChapter, resolveItemChapterId } from '../../utils/chapterOwnership';
import { ChapterItemBadges, ChapterScopeBar, ChapterTargetSelect } from './ChapterOwnershipControls';
import styles from './PetalNotesSpace.module.css';

interface PetalNotesSpaceProps {
  activeChapterId?: string;
  activeChapterLabel?: string;
}

const PALETTE = [
  { color: '#f472b6', bgGradient: 'from-pink-500/25 via-rose-500/15 to-transparent', emoji: '🌸', name: 'Cherry Blossom' },
  { color: '#fb7185', bgGradient: 'from-rose-500/25 via-red-500/15 to-transparent', emoji: '🌹', name: 'Velvet Rose' },
  { color: '#f59e0b', bgGradient: 'from-amber-500/25 via-yellow-500/15 to-transparent', emoji: '🌼', name: 'Golden Daisy' },
  { color: '#c084fc', bgGradient: 'from-purple-500/25 via-fuchsia-500/15 to-transparent', emoji: '🪻', name: 'Twilight Lavender' },
  { color: '#38bdf8', bgGradient: 'from-sky-500/25 via-cyan-500/15 to-transparent', emoji: '🪷', name: 'Water Lily' },
  { color: '#34d399', bgGradient: 'from-emerald-500/25 via-teal-500/15 to-transparent', emoji: '🌿', name: 'Fresh Fern' },
];

export const PetalNotesSpace: React.FC<PetalNotesSpaceProps> = ({
  activeChapterId = 'birthday-2026',
  activeChapterLabel = 'Ch.1',
}) => {
  const [petals, setPetals] = useState<PetalNoteEntry[]>(() => petalNotesService.getCachedPetals());
  const [, setLoading] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<UserProfile>(authService.getCurrentUser());
  const { shares, ownershipMap, allChapters, assignChapter, shareToChapter, unshareFromChapter } =
    useChapterOwnership();
  const [chapterScope, setChapterScope] = useState<'chapter' | 'all'>('chapter');
  const [targetChapterOverride, setTargetChapterOverride] = useState<string | null>(null);

  // Form state
  const [isComposing, setIsComposing] = useState<boolean>(false);
  const [editingPetalId, setEditingPetalId] = useState<string | null>(null);
  const [body, setBody] = useState<string>('');
  const [selectedTheme, setSelectedTheme] = useState(PALETTE[0]);
  const [isShared, setIsShared] = useState<boolean>(true); // Shared with partner by default
  const [activePetal, setActivePetal] = useState<PetalNoteEntry | null>(null);

  const composePanelRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const partner = authService.getPartner();

  const loadPetals = async () => {
    try {
      const list = await petalNotesService.getPetals();
      setPetals(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPetals();
    const unsubscribe = authService.subscribeUser((u) => {
      setCurrentUser(u);
      loadPetals();
    });
    return unsubscribe;
  }, []);

  const handleOpenCompose = () => {
    soundEngine.playSparkle();
    setEditingPetalId(null);
    setBody('');
    setSelectedTheme(PALETTE[0]);
    setIsShared(true);
    setTargetChapterOverride(null);
    setIsComposing(true);

    setTimeout(() => {
      composePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      textareaRef.current?.focus();
    }, 120);
  };

  const handleEditPetal = (petal: PetalNoteEntry) => {
    if (petal.authorId !== currentUser.id) return;
    const lock = getKeepsakeLockStatus({
      id: petal.id,
      createdAt: petal.createdAt,
      isShared: petal.isShared,
    });
    if (petal.isShared && lock.isLocked) {
      window.alert('This keepsake petal note has been established for over 30 minutes and is permanently kept.');
      return;
    }

    soundEngine.playSparkle();
    setEditingPetalId(petal.id);
    setBody(petal.body || '');
    const matchedTheme =
      PALETTE.find((p) => p.color === petal.color || p.emoji === petal.emoji) || PALETTE[0];
    setSelectedTheme(matchedTheme);
    setIsShared(petal.isShared);
    setTargetChapterOverride(resolveItemChapterId(petal, ownershipMap));
    setActivePetal(null);
    setIsComposing(true);
    setTimeout(() => {
      composePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      textareaRef.current?.focus();
    }, 120);
  };

  const effectiveTargetChapterId = targetChapterOverride || activeChapterId;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;

    try {
      const savedEntry = editingPetalId
        ? await petalNotesService.updatePetal(editingPetalId, {
            body,
            color: selectedTheme.color,
            emoji: selectedTheme.emoji,
            isShared,
          })
        : await petalNotesService.addPetal({
            body,
            color: selectedTheme.color,
            emoji: selectedTheme.emoji,
            isShared,
          });
      await assignChapter('petal', savedEntry.id, effectiveTargetChapterId);

      soundEngine.playChime(659.25, 1.0, 0.08);
      setEditingPetalId(null);
      setIsComposing(false);
      setBody('');
      setTargetChapterOverride(null);
      // Instantly bloom on screen
      setPetals((prev) => [savedEntry, ...prev.filter((p) => p.id !== savedEntry.id)]);
      await loadPetals();
    } catch (err: any) {
      console.error('Failed to bloom petal note:', err);
      alert(err?.message || 'Could not save petal note.');
    }
  };

  const handleTogglePrivacy = async (petal: PetalNoteEntry, e: React.MouseEvent) => {
    e.stopPropagation();
    const lock = getKeepsakeLockStatus({
      id: petal.id,
      createdAt: petal.createdAt,
      isShared: petal.isShared,
    });
    if (petal.authorId !== currentUser.id || (petal.isShared && lock.isLocked)) {
      return;
    }
    soundEngine.playSparkle();
    const updatedShared = !petal.isShared;
    setPetals((prev) =>
      prev.map((p) => (p.id === petal.id ? { ...p, isShared: updatedShared } : p))
    );
    try {
      await petalNotesService.togglePetalPrivacy(petal.id);
    } catch (err: any) {
      console.warn('Could not toggle petal privacy:', err);
      setPetals((prev) =>
        prev.map((p) => (p.id === petal.id ? { ...p, isShared: petal.isShared } : p))
      );
      if (err?.message) window.alert(err.message);
    }
  };

  const handleDeletePetal = async (petal: PetalNoteEntry) => {
    if (petal.authorId !== currentUser.id) return;
    if (window.confirm('Remove this petal note?')) {
      try {
        await petalNotesService.deletePetal(petal.id);
        setActivePetal(null);
        await loadPetals();
      } catch (err: any) {
        window.alert(err?.message || 'Could not remove petal note.');
      }
    }
  };

  const handleViewPetal = (p: PetalNoteEntry) => {
    soundEngine.playSparkle();
    setActivePetal(p);
  };

  const chapterPetals = filterItemsForChapter(
    petals,
    activeChapterId,
    shares,
    'petal',
    ownershipMap,
    'chapter'
  );
  const displayedPetals = filterItemsForChapter(
    petals,
    activeChapterId,
    shares,
    'petal',
    ownershipMap,
    chapterScope
  );

  return (
    <div className={styles.petalsSection}>
      {/* 1. Top Banner Button — Quick Action across Mobile & Desktop */}
      <div
        onClick={handleOpenCompose}
        className="add-memory-banner group"
        title="Leave a Petal Note"
        style={{ cursor: 'pointer' }}
      >
        <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center text-white border border-white/30 shrink-0 group-hover:scale-105 transition-transform shadow-sm">
          <Sparkles className="w-5 h-5 text-pink-200" />
        </div>
        <div className="min-w-0 text-left">
          <h3 className="font-bold text-base text-white tracking-wide leading-tight flex items-center gap-1.5">
            <span>Plant a Petal Note</span>
            <span className="text-pink-300">🌸</span>
          </h3>
          <p className="text-xs text-pink-200/90 font-serif italic mt-0.5 leading-relaxed truncate">
            Leave a sweet whisper, compliment, or secret love note for {partner.displayName} ✨
          </p>
        </div>
      </div>

      {/* 2. Panoramic Themed Hero Banner */}
      <section className={styles.heroBanner}>
        <div className={styles.heroAmbientBg} />
        <div className={styles.heroRadialGlow} />

        <div className={styles.heroContent}>
          {/* Left Decorative Illuminated Artwork */}
          <div className={styles.heroLeft}>
            <div className={styles.heroArtwork}>
              <img
                src="/assets/garden/card_petals.jpg"
                alt="Petal Notes"
              />
              <div className={styles.heroArtworkOverlay}>
                <Sparkles className="w-7 h-7 sm:w-8 sm:h-8" />
              </div>
            </div>

            {/* Title & Romantic Subtitles */}
            <div className={styles.heroText}>
              <div className={styles.heroTag}>
                <span>〰️ The Petal Garden</span>
                <span>✦</span>
              </div>

              <h2 className={styles.heroTitle}>
                <span>Petal Notes</span>
                <span className={styles.heroTitleHeart}>♡</span>
              </h2>

              <p className={styles.heroSubtitle}>
                Little whispers, compliments, and sweet feelings that unfurl like petals.
              </p>

              <div className={styles.heroSubmeta}>
                Whisper • Unfurl • Cherish • Bloom
              </div>
            </div>
          </div>

          {/* Right Action Button Inside Hero Banner (Mobile & Desktop) */}
          <div className={styles.heroRightBtnWrapper}>
            <button
              type="button"
              onClick={handleOpenCompose}
              className={styles.heroRightActionBtn}
            >
              <Plus className="w-4 h-4 text-white" />
              <span>Leave a Petal Note 🌸</span>
            </button>
          </div>
        </div>
      </section>

      {/* Composing Note */}
      {isComposing && (
        <div ref={composePanelRef} className={styles.composePanel}>
          <div className={styles.composeHeader}>
            <div className={styles.composeHeaderLeft}>
              <div className={styles.composeHeaderIcon}>
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h4 className={styles.composeHeaderTitle}>
                  {editingPetalId ? 'Edit Flower Petal Note' : 'Craft a Flower Petal Note'}
                </h4>
                <p className={styles.composeHeaderSubtitle}>
                  {editingPetalId ? 'Editable within your 30-minute window' : 'Delicate whispers, encouragement, and smiles'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsComposing(false)}
              className={styles.closeIconBtn}
              aria-label="Cancel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <label style={{
                fontSize: '11px',
                fontFamily: 'ui-monospace, monospace',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: 'var(--pet-rose-light)',
                display: 'block',
                marginBottom: '8px',
              }}>
                Choose Floral Essence
              </label>
              <div className={styles.paletteRow}>
                {PALETTE.map((p) => {
                  const isSelected = selectedTheme.name === p.name;
                  return (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setSelectedTheme(p)}
                      className={`${styles.paletteBtn} ${isSelected ? styles.paletteBtnSelected : ''}`}
                    >
                      <span style={{ fontSize: '1.1rem' }}>{p.emoji}</span>
                      <span>{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <label style={{
                  fontSize: '11px',
                  fontFamily: 'ui-monospace, monospace',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--pet-rose-light)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Petal Whisper (Up to 240 characters)</span>
                </label>
                <span style={{
                  fontSize: '11px',
                  fontFamily: 'ui-monospace, monospace',
                  color: 'var(--pet-rose-light)',
                  opacity: 0.8,
                }}>
                  {body.length} / 240
                </span>
              </div>
              <textarea
                ref={textareaRef}
                rows={4}
                required
                maxLength={240}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="A sweet compliment, gentle observation, or warm whisper for the day..."
                className={styles.petalTextarea}
              />
            </div>

            {/* Decorated Privacy Switch */}
            <DecoratedPrivacyToggle
              isShared={isShared}
              onToggle={setIsShared}
              partnerName={partner.displayName}
              sharedTitle={`Bloom Petal for ${partner.displayName}`}
              sharedSubtitle={`Floating softly into ${partner.displayName}'s petal garden where they can read and smile ✨`}
              privateTitle="Keep Petal in Private Journal"
              privateSubtitle="Saved secretly on your profile. Hidden from partner until you choose to bloom it 🔒"
            />

            <ChapterTargetSelect
              value={effectiveTargetChapterId}
              onChange={setTargetChapterOverride}
              chapters={allChapters}
              label="Plant in Chapter"
            />

            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '12px',
              paddingTop: '16px',
              borderTop: '1px solid rgba(244, 114, 182, 0.2)',
            }}>
              <button
                type="button"
                onClick={() => setIsComposing(false)}
                style={{
                  padding: '10px 22px',
                  borderRadius: '9999px',
                  background: 'transparent',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  color: 'var(--pet-muted)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.heroTriggerBtn}
              >
                <Sparkles className="w-4 h-4 text-white" />
                <span>{editingPetalId ? 'Save Petal Changes 🌸' : 'Bloom Petal Note 🌸'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Grid of Petals */}
      <ChapterScopeBar
        scope={chapterScope}
        onScopeChange={setChapterScope}
        activeChapterLabel={activeChapterLabel}
        itemCount={chapterPetals.length}
        totalCount={petals.length}
      />

      {displayedPetals.length === 0 ? (
        <div className={styles.invitationCard} style={{ maxWidth: '440px', margin: '40px auto' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '16px',
            background: 'rgba(244, 114, 182, 0.16)',
            border: '1px solid var(--pet-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--pet-rose)',
          }}>
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <h4 style={{ fontFamily: '"Playfair Display", Georgia, serif', fontSize: '1.25rem', color: '#ffffff', margin: 0 }}>
            No Added Petal Notes Yet
          </h4>
          <p style={{ fontSize: '0.85rem', color: 'var(--pet-muted)', margin: 0 }}>
            Leave a spontaneous sweet note, funny observation, or encouragement for {partner.displayName}.
          </p>
          <button
            type="button"
            onClick={handleOpenCompose}
            className={styles.heroTriggerBtn}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Leave First Note 🌸</span>
          </button>
        </div>
      ) : (
        <>
          <div className={styles.petalsGrid}>
            {displayedPetals.map((scoped) => {
              const petal = scoped.item;
              const isMine = petal.authorId === currentUser.id;

              return (
                <div
                  key={petal.id}
                  onClick={() => handleViewPetal(petal)}
                  className={styles.petalCard}
                >
                  {/* Glow Aura */}
                  <div
                    className={styles.petalGlowAura}
                    style={{ backgroundColor: petal.color }}
                  />

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div
                        className={styles.petalEmojiBadge}
                        style={{
                          backgroundColor: `${petal.color}25`,
                          borderColor: `${petal.color}55`,
                        }}
                      >
                        <span>{petal.emoji}</span>
                      </div>
                      {(() => {
                        const petalLock = getKeepsakeLockStatus({
                          id: petal.id,
                          createdAt: petal.createdAt,
                          isShared: petal.isShared,
                        });
                        const canToggle = isMine && (!petal.isShared || !petalLock.isLocked);
                        return canToggle ? (
                          <button
                            type="button"
                            onClick={(e) => handleTogglePrivacy(petal, e)}
                            className={`${styles.privacyBadge} ${
                              petal.isShared ? styles.privacyBadgeShared : styles.privacyBadgePrivate
                            }`}
                            title={petal.isShared ? 'Tap to make private' : 'Tap to share with your love'}
                          >
                            {petal.isShared ? <Globe2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            <span>{petal.isShared ? 'Shared 💌' : 'Private 🔒'}</span>
                          </button>
                        ) : (
                          <span
                            className={`${styles.privacyBadge} ${
                              petal.isShared ? styles.privacyBadgeShared : styles.privacyBadgePrivate
                            }`}
                            title={petal.isShared ? 'Shared & established in Our Garden' : 'Private'}
                          >
                            {petal.isShared ? <Globe2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            <span>{petal.isShared ? 'Shared 🔒' : 'Private 🔒'}</span>
                          </span>
                        );
                      })()}
                    </div>

                    <p className={styles.petalBody}>
                      “{petal.body}”
                    </p>
                  </div>

                  <ChapterItemBadges
                    entityType="petal"
                    entityId={petal.id}
                    ownerChapterId={scoped.ownerChapterId}
                    isSharedReference={scoped.isSharedReference}
                    sharedInChapterIds={scoped.sharedInChapterIds}
                    activeChapterId={activeChapterId}
                    chapters={allChapters}
                    onShareToChapter={shareToChapter}
                    onUnshareFromChapter={unshareFromChapter}
                  />

                  <div className={styles.petalFooter} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span className={styles.petalAuthorSignature}>
                      From: {isMine ? 'You 🌸' : (petal.authorName || partner.displayName) + ' ✨'}
                    </span>
                    <GardenHeartButton
                      kind="petal"
                      itemId={petal.id}
                      title={petal.body.slice(0, 32)}
                      targetTab="petals"
                      isPrivate={!petal.isShared}
                    />
                  </div>
                </div>
              );
            })}

            {/* Invitation Card */}
            {petals.length < 4 && (
              <div
                onClick={handleOpenCompose}
                className={styles.invitationCard}
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '16px',
                  background: 'rgba(244, 114, 182, 0.16)',
                  border: '1px solid var(--pet-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--pet-rose)',
                }}>
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h4 style={{ fontFamily: '"Playfair Display", Georgia, serif', fontSize: '1.15rem', fontWeight: 700, color: '#ffffff', margin: 0 }}>
                    Plant a New Petal
                  </h4>
                  <p style={{ fontSize: '0.8rem', color: 'var(--pet-muted)', margin: '4px 0 0 0' }}>
                    Leave a spontaneous whisper, flower note, or sweet thought...
                  </p>
                </div>
                <span className={styles.heroTriggerBtn} style={{ padding: '8px 16px', fontSize: '0.8rem' }}>
                  <Plus className="w-3.5 h-3.5" /> Plant Petal 🌸
                </span>
              </div>
            )}
          </div>

          {/* Bottom Floating Action Button */}
          <div className="flex justify-center pt-4">
            <button
              type="button"
              onClick={handleOpenCompose}
              className="add-new-moment-btn"
            >
              <Sparkles className="w-4 h-4" />
              <span>Plant a Petal Whisper 🌸</span>
            </button>
          </div>
        </>
      )}

      {/* Read Petal Dialog */}
      {activePetal && (
        <div
          className={styles.modalBackdrop}
          onClick={() => setActivePetal(null)}
        >
          <div
            className={styles.readModalCard}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActivePetal(null)}
              className={styles.closeIconBtn}
              style={{ position: 'absolute', top: '16px', right: '16px' }}
            >
              <X className="w-4 h-4" />
            </button>

            <div
              className={styles.readEmojiStage}
              style={{ backgroundColor: `${activePetal.color}35` }}
            >
              <span>{activePetal.emoji}</span>
            </div>

            <div className={styles.readQuoteBox}>
              <p className={styles.readQuoteText}>
                “{activePetal.body}”
              </p>
            </div>

            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              fontSize: '11px',
              fontFamily: 'ui-monospace, monospace',
              color: 'var(--pet-muted)',
              paddingTop: '10px',
              borderTop: '1px solid rgba(244, 114, 182, 0.2)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span>From: {activePetal.authorId === currentUser.id ? 'You' : activePetal.authorName || partner.displayName}</span>
                <KeepsakeLockBadge
                  id={activePetal.id}
                  createdAt={activePetal.createdAt}
                  isShared={activePetal.isShared}
                  isAuthor={activePetal.authorId === currentUser.id}
                  compact
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {activePetal.authorId === currentUser.id &&
                  !getKeepsakeLockStatus({
                    id: activePetal.id,
                    createdAt: activePetal.createdAt,
                    isShared: activePetal.isShared,
                  }).isLocked && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleEditPetal(activePetal)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '4px 10px',
                          borderRadius: '9999px',
                          background: 'rgba(245, 158, 11, 0.18)',
                          border: '1px solid rgba(251, 191, 36, 0.4)',
                          color: '#fde68a',
                          fontSize: '11px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePetal(activePetal)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '4px 10px',
                          borderRadius: '9999px',
                          background: 'rgba(244, 63, 94, 0.18)',
                          border: '1px solid rgba(244, 63, 94, 0.38)',
                          color: '#fda4af',
                          fontSize: '11px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    </>
                  )}
                <GardenHeartButton
                  kind="petal"
                  itemId={activePetal.id}
                  title={activePetal.body.slice(0, 32)}
                  targetTab="petals"
                  isPrivate={!activePetal.isShared}
                />
                <span>{new Date(activePetal.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
