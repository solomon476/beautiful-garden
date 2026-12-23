import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Image as ImageIcon,
  Mail,
  Music2,
  Pause,
  Play,
  Sparkles,
  Waves,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { GardenChapter } from '../../data/chapters';
import { soundEngine } from '../../utils/audio';
import {
  chapter2Audio,
  CHAPTER_2_DEDICATION_SONGS,
  type Chapter2DedicationId,
} from '../../utils/chapter2Dedications';
import { isDecember12Date } from '../../utils/chapterHelpers';
import { secretSantaService } from '../../services/secretSantaService';
import { getSecretSantaSummaryStats } from '../../utils/secretSantaHelpers';
import { PwaInstallPrompt } from '../garden/PwaInstallPrompt';
import { type InviteUserKey } from '../../utils/pwaSetup';
import styles from './MoonlitShorelineStage.module.css';

interface MoonlitShorelineStageProps {
  chapter: GardenChapter;
  chapters: GardenChapter[];
  onSelectChapter?: (chapterId: string) => void;
  onEnter: () => void;
  onScrollToSection?: (sectionId: string) => void;
  onOpenOurGarden?: () => void;
  onOpenArchive?: () => void;
  onOpenSound?: () => void;
  invitedUser?: InviteUserKey | null;
  currentUsername?: string;
  isAuthenticated?: boolean;
  onUnlockInvitedUser?: (userKey: InviteUserKey) => void;
  onDismissInvite?: () => void;
}

export const MoonlitShorelineStage: React.FC<MoonlitShorelineStageProps> = ({
  chapter,
  chapters,
  onSelectChapter,
  onEnter,
  onScrollToSection,
  onOpenOurGarden,
  onOpenArchive,
  onOpenSound,
  invitedUser = null,
  currentUsername = 'solomon',
  isAuthenticated = false,
  onUnlockInvitedUser,
  onDismissInvite,
}) => {
  const [isPlaying, setIsPlaying] = useState<boolean>(chapter2Audio.getIsPlaying());
  const [songId, setSongId] = useState<Chapter2DedicationId>(chapter2Audio.getActiveSongId());
  const [needsTapUnlock, setNeedsTapUnlock] = useState<boolean>(chapter2Audio.getNeedsTapUnlock());
  const [santaSealedCount, setSantaSealedCount] = useState<number>(() => {
    const u = currentUsername === 'noella' || currentUsername === 'solomon' ? currentUsername : null;
    return getSecretSantaSummaryStats(secretSantaService.getCachedGifts(), u).sealedForMe;
  });
  const [bloomVisible, setBloomVisible] = useState<boolean>(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const refreshSanta = () => {
      const u = currentUsername === 'noella' || currentUsername === 'solomon' ? currentUsername : null;
      setSantaSealedCount(
        getSecretSantaSummaryStats(secretSantaService.getCachedGifts(), u).sealedForMe
      );
    };
    refreshSanta();
    const unsubPlay = chapter2Audio.subscribe(setIsPlaying);
    const unsubSong = chapter2Audio.subscribeSong(setSongId);
    const unsubHint = chapter2Audio.subscribeUnlockHint(setNeedsTapUnlock);
    const unsubSanta = secretSantaService.subscribe(refreshSanta);
    return () => {
      unsubPlay();
      unsubSong();
      unsubHint();
      unsubSanta();
    };
  }, [currentUsername]);

  // One-time celebration curtain the very first time Moonlit Shoreline opens
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const REVEAL_KEY = 'pt_ch2_reveal_seen_v1';
    let alreadySeen = false;
    try {
      alreadySeen = window.localStorage.getItem(REVEAL_KEY) === '1';
      if (!alreadySeen) window.localStorage.setItem(REVEAL_KEY, '1');
    } catch {
      alreadySeen = true;
    }
    if (alreadySeen) return;

    const startTimer = window.setTimeout(() => {
      setBloomVisible(true);
      try {
        confetti({
          particleCount: 60,
          spread: 85,
          origin: { y: 0.42 },
          colors: ['#fbbf24', '#7dd3fc', '#fda4af', '#ffffff'],
        });
      } catch {
        // ignore headless env
      }
    }, 20);
    const endTimer = window.setTimeout(() => setBloomVisible(false), 2650);
    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(endTimer);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el || e.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    el.style.setProperty('--tilt-x', `${(-ny * 2.8).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${(nx * 3.2).toFixed(2)}deg`);
    el.style.setProperty('--bg-shift-x', `${(-nx * 9).toFixed(1)}px`);
    el.style.setProperty('--bg-shift-y', `${(-ny * 7).toFixed(1)}px`);
    el.style.setProperty('--glow-x', `${(50 + nx * 26).toFixed(1)}%`);
    el.style.setProperty('--glow-y', `${(36 + ny * 22).toFixed(1)}%`);
  };

  const handlePointerLeave = () => {
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
    el.style.setProperty('--bg-shift-x', '0px');
    el.style.setProperty('--bg-shift-y', '0px');
    el.style.setProperty('--glow-x', '50%');
    el.style.setProperty('--glow-y', '35%');
  };

  const jump = async (sectionId: string) => {
    chapter2Audio.start();
    soundEngine.playSparkle();
    if (onScrollToSection) {
      onScrollToSection(sectionId);
    } else {
      onEnter();
    }
  };

  const activeSong =
    CHAPTER_2_DEDICATION_SONGS.find((song) => song.id === songId) ||
    CHAPTER_2_DEDICATION_SONGS[0];
  const heroPhotoUrl =
    chapter.welcome.backdropPhoto?.url || '/assets/memories/photo-holding-hands.jpg';
  const isMonochromeHero =
    chapter.welcome.backdropPhoto?.monochrome !== false ||
    heroPhotoUrl.includes('photo-holding-hands');
  const showDec12Note = isDecember12Date();

  return (
    <section id="welcome" className={styles.section}>
      <div className={styles.container}>
        <div
          ref={stageRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className={styles.panoramicStage}
        >
          {/* Painted Moonlit Bay Layer */}
          <div className={styles.sceneArtLayer} aria-hidden="true">
            <img
              src="/assets/shoreline/moonlit_bay_backdrop.jpg"
              alt=""
              className={styles.sceneArtImg}
            />
            <div className={styles.sceneScrim} />
          </div>
          <div className={styles.stageGlintOverlay} aria-hidden="true" />

          {bloomVisible && (
            <div className={styles.chapterBloomReveal} aria-hidden="true">
              <span className={styles.chapterBloomTag}>🌙 Moonlit Shoreline Has Bloomed</span>
            </div>
          )}

          {/* Top Bar: Chapter 1 Switch + Floating Soundtrack Glass Widget */}
          <div className={styles.topBar}>
            {chapters.length > 1 && onSelectChapter ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onSelectChapter('birthday-2026');
                }}
                className={styles.backChapterPill}
              >
                <ArrowLeft className="w-3.5 h-3.5 text-amber-300" />
                <span>Chapter 1</span>
              </button>
            ) : (
              <span className={styles.backChapterPill}>
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Chapter 2</span>
              </span>
            )}

            <div className={styles.soundtrackCard}>
              <div className={styles.soundtrackRow}>
                <div className="min-w-0">
                  <div className={styles.soundtrackTitle}>
                    Chapter 2 Soundtrack
                  </div>
                  <div className={styles.soundtrackSub}>
                    {activeSong.artist} — {activeSong.title} {activeSong.icon}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => chapter2Audio.toggle()}
                  className={styles.soundPlayBtn}
                  aria-label={isPlaying ? 'Pause soundtrack' : 'Play soundtrack'}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                </button>
              </div>
              {needsTapUnlock && (
                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById('shoreline-audio')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  }
                  className="text-[11px] text-amber-200 underline underline-offset-2 text-left cursor-pointer"
                >
                  Tap ▶ inside Nighttide Audio once on phone to unlock playback
                </button>
              )}
              <div className={styles.soundActions}>
                <button
                  type="button"
                  onClick={() => chapter2Audio.cycleSong()}
                  className={styles.soundMiniLink}
                >
                  Switch song
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSparkle();
                    document
                      .getElementById('shoreline-audio')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={styles.soundMiniLink}
                >
                  Nighttide Player ▶
                </button>
                {onOpenSound && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playSparkle();
                      onOpenSound();
                    }}
                    className={styles.soundMiniLink}
                  >
                    Our Songs 🎵
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Centered Title & Subtitle */}
          <div className={styles.heroTitleWrap}>
            <h1 className={styles.heroTitle}>Chapter 2 – Moonlit Shoreline</h1>
            <p className={styles.heroTagline}>Explore • Remember • Share • Feel</p>
            <p className={styles.heroQuote}>
              “Some moments are forever... like this moonlit shoreline.”
            </p>
          </div>

          {/* Panoramic Middle: Driftwood Candlelit Frame + 4 Translucent Shoreline Portals */}
          <div className={styles.stageGrid}>
            <div className={styles.driftwoodColumn}>
              <div className={styles.woodSignPlaque}>Our Shoreline ♡</div>
              <div
                role="button"
                tabIndex={0}
                onClick={() => void jump('memories')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    void jump('memories');
                  }
                }}
                className={styles.driftwoodFrame}
                title="Open Shoreline Gallery"
              >
                <div className={styles.framedPhotoInner}>
                  <img
                    src={heroPhotoUrl}
                    alt="Our Shoreline moment"
                    className={`${styles.framedPhotoImg} ${
                      isMonochromeHero ? styles.framedPhotoLuminescent : ''
                    }`}
                    style={{
                      objectPosition: chapter.welcome.backdropPhoto?.objectPosition || 'center center',
                    }}
                  />
                  {isMonochromeHero && (
                    <div className={styles.framedPhotoAura} aria-hidden="true" />
                  )}
                </div>
              </div>
              {onOpenArchive && (
                <div className={styles.candleGlowFloor}>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playSparkle();
                      onOpenArchive();
                    }}
                    className={styles.addShotChip}
                  >
                    <Camera className="w-3 h-3" />
                    <span>Add Today’s Shot 📸</span>
                  </button>
                </div>
              )}
            </div>

            <div className={styles.portalsGrid}>
              <button
                type="button"
                onClick={() => void jump('timing')}
                className={styles.portalStone}
              >
                <img
                  src="/assets/shoreline/cove_whispers_scene.jpg"
                  alt=""
                  aria-hidden="true"
                  className={styles.portalArtPreview}
                  style={{ objectPosition: '50% 60%' }}
                />
                <div className={styles.portalIconWrap}>
                  <Waves className="w-4 h-4" />
                </div>
                <div className={styles.portalTitle}>Cove &amp; Whispers</div>
                <div className={styles.portalSub}>Both sides of our day</div>
                <span className={styles.portalArrow} aria-hidden="true">
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => void jump('memories')}
                className={styles.portalStone}
              >
                <img
                  src="/assets/shoreline/shoreline_gallery_scene.jpg"
                  alt=""
                  aria-hidden="true"
                  className={styles.portalArtPreview}
                  style={{ objectPosition: '50% 42%' }}
                />
                <div className={styles.portalIconWrap}>
                  <ImageIcon className="w-4 h-4" />
                </div>
                <div className={styles.portalTitle}>Shoreline Gallery</div>
                <div className={styles.portalSub}>Link-up photos &amp; clips</div>
                <span className={styles.portalArrow} aria-hidden="true">
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => void jump('shoreline-bottle')}
                className={styles.portalStone}
              >
                <img
                  src="/assets/shoreline/bottle_note_scene.jpg"
                  alt=""
                  aria-hidden="true"
                  className={styles.portalArtPreview}
                />
                <div className={styles.portalIconWrap}>
                  <Mail className="w-4 h-4" />
                </div>
                <div className={styles.portalTitle}>Invites &amp; Note</div>
                <div className={styles.portalSub}>Message in a bottle</div>
                <span className={styles.portalArrow} aria-hidden="true">
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => void jump('shoreline-audio')}
                className={styles.portalStone}
              >
                <img
                  src="/assets/shoreline/shells_audio_scene.jpg"
                  alt=""
                  aria-hidden="true"
                  className={styles.portalArtPreview}
                />
                <div className={styles.portalIconWrap}>
                  <Music2 className="w-4 h-4" />
                </div>
                <div className={styles.portalTitle}>Nighttide Audio</div>
                <div className={styles.portalSub}>Music &amp; voice echoes</div>
                <span className={styles.portalArrow} aria-hidden="true">
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            </div>
          </div>

          {/* Bottom Dock & Crystal Rose Orb */}
          <div className={styles.bottomRow}>
            {showDec12Note && (
              <span className={styles.dec12QuietNote}>
                ✨ Dec 12 · Looking forward to lunch if the day aligns
              </span>
            )}

            <div className={styles.bottomNavDock}>
              <button type="button" onClick={() => void jump('timing')} className={styles.dockBtn}>
                Whispers
              </button>
              <button type="button" onClick={() => void jump('memories')} className={styles.dockBtn}>
                Gallery
              </button>
              <button
                type="button"
                onClick={() => void jump('shoreline-bottle')}
                className={styles.dockBtn}
              >
                Bottle
              </button>
              <button type="button" onClick={() => void jump('notes')} className={styles.dockBtn}>
                Flip Cards
              </button>
              <button type="button" onClick={() => void jump('surprise')} className={styles.dockBtn}>
                Passes
              </button>
              <button
                type="button"
                onClick={() => void jump('secret-santa')}
                className={styles.dockBtn}
              >
                <span>Secret Santa</span>
                {santaSealedCount > 0 && (
                  <span className="ml-1 inline-flex items-center px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                    🎁 {santaSealedCount}
                  </span>
                )}
              </button>
              <button type="button" onClick={() => void jump('letter')} className={styles.dockBtn}>
                Letter
              </button>
            </div>

            <div className={styles.bottomActions}>
              {onOpenOurGarden && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSparkle();
                    onOpenOurGarden();
                  }}
                  className={styles.actionGardenBtn}
                >
                  Our Garden 🌿
                </button>
              )}

              <button
                type="button"
                onClick={() => void jump('notes')}
                className={styles.crystalRoseOrb}
              >
                <span>🌹</span>
                <span>Crystal Keepsakes</span>
              </button>
            </div>
          </div>
        </div>

        <PwaInstallPrompt
          invitedUser={invitedUser}
          currentUsername={currentUsername}
          isAuthenticated={isAuthenticated}
          onUnlockInvitedUser={onUnlockInvitedUser}
          onDismissInvite={onDismissInvite}
        />
      </div>
    </section>
  );
};

