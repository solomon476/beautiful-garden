import React, { Suspense, useState, useEffect, useRef } from 'react';
import { ParticleBackdrop } from './components/ParticleBackdrop';
import { GardenHeader } from './components/GardenHeader';
import { WelcomeScreen } from './components/WelcomeScreen';
import { TimingSection } from './components/TimingSection';
import { ScrapbookSection } from './components/ScrapbookSection';
import { FlowerNotesSection } from './components/FlowerNotesSection';
import { HiddenSurpriseSection } from './components/HiddenSurpriseSection';
import { FinalLetterSection } from './components/FinalLetterSection';
import { MobileBottomNav } from './components/garden/MobileBottomNav';
import { LiveNotificationToast } from './components/garden/LiveNotificationToast';
import { ShorelineBottleAndAudio } from './components/moonlit/ShorelineBottleAndAudio';
import { SecretSantaSection } from './components/moonlit/SecretSantaSection';
import { FirstLightPlansBoard } from './components/firstlight/FirstLightPlansBoard';
import { FirstLightVoiceExchange } from './components/firstlight/FirstLightVoiceExchange';
import { FirstLightConstellation } from './components/firstlight/FirstLightConstellation';
import { FirstLightGames } from './components/firstlight/FirstLightGames';
import { lazyNamedWithRetry } from './utils/lazyRecovery';
import { OurGardenModal } from './components/garden/OurGardenModal';

const AuthModal = lazyNamedWithRetry<any>(
  () => import('./components/garden/AuthModal'),
  'AuthModal'
);
import { authService } from './services/authService';
import { memoryArchiveService } from './services/gardenService';
import { notificationService } from './services/notificationService';
import { ensurePushSubscription } from './services/pushService';
import { chapterUnlockService } from './services/chapterUnlockService';
import { chapterHeroService, type ChapterHeroRecord } from './services/chapterHeroService';
import { soundEngine } from './utils/audio';
import { chapter2Audio } from './utils/chapter2Dedications';
import {
  syncInviteParamFromUrl,
  clearRememberedInviteUser,
  type InviteUserKey,
} from './utils/pwaSetup';
import { giftContent } from './data/giftContent';
import {
  getActiveChapter,
  getChapterById,
  getChaptersNewestFirst,
  getVisibleChapters,
  type GardenChapter,
} from './data/chapters';
import { resolveChapterHeroBackdrop, isDecember12Date } from './utils/chapterHelpers';

function syncChapterSoundtrack(chapter: GardenChapter) {
  if (chapter.accentTheme === 'moonlit-shoreline') {
    soundEngine.stop();
    return;
  }
  chapter2Audio.stop();
  soundEngine.setChapterMusic(
    chapter.welcome.customMusic ?? null,
    chapter.welcome.recommendedTrackId ?? 'piano',
    true
  );
}
import { Sparkles } from 'lucide-react';

function getDevPreviewChapterId(): string | null {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null;
  try {
    return new URLSearchParams(window.location.search).get('previewChapter');
  } catch {
    return null;
  }
}

function getEffectiveUnlockLists(
  baseUnlocked: string[],
  baseLocked: string[],
  devPreviewId: string | null
): { unlockedIds: string[]; lockedIds: string[]; forceIncludeIds: string[] } {
  if (!devPreviewId) {
    return { unlockedIds: baseUnlocked, lockedIds: baseLocked, forceIncludeIds: [] };
  }
  return {
    unlockedIds: baseUnlocked.includes(devPreviewId)
      ? baseUnlocked
      : [...baseUnlocked, devPreviewId],
    lockedIds: baseLocked.filter((id) => id !== devPreviewId),
    forceIncludeIds: import.meta.env.DEV ? [devPreviewId] : [],
  };
}

function getResetPathPreservingPreview(devPreviewId: string | null): string {
  if (typeof window === 'undefined') return '/';
  if (import.meta.env.DEV && devPreviewId) {
    return `${window.location.pathname}?previewChapter=${encodeURIComponent(devPreviewId)}`;
  }
  return window.location.pathname;
}

function mapTargetToChapterSectionId(tab?: string | null): string | null {
  if (!tab) return null;
  if (tab === 'secret-santa') return 'secret-santa';
  if (tab === 'shoreline-bottle') return 'shoreline-bottle';
  if (tab === 'ch2-passes') return 'surprise';
  if (tab === 'first-light-plans') return 'first-light-plans';
  if (tab === 'first-light-voices') return 'first-light-voices';
  if (tab === 'first-light-universe') return 'first-light-universe';
  if (tab === 'first-light-games') return 'first-light-games';
  return null;
}

function mapTargetToChapterId(tab?: string | null): string | null {
  if (!tab) return null;
  if (tab === 'secret-santa' || tab === 'shoreline-bottle' || tab === 'ch2-passes') {
    return 'december-linkup-2026';
  }
  if (
    tab === 'first-light-plans' ||
    tab === 'first-light-voices' ||
    tab === 'first-light-universe' ||
    tab === 'first-light-games'
  ) {
    return 'new-year-2027';
  }
  return null;
}

function getInitialUrlState(devPreviewId: string | null): {
  chapterId: string;
  openGarden: boolean;
  initialTab: string;
  initialSectionId: string | null;
} {
  const { unlockedIds, lockedIds, forceIncludeIds } = getEffectiveUnlockLists(
    chapterUnlockService.getUnlockedChapterIds(),
    chapterUnlockService.getLockedChapterIds(),
    devPreviewId
  );
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const chapterParam = devPreviewId || params.get('chapter');
      const tabParam = params.get('tab');
      const sectionTarget = mapTargetToChapterSectionId(tabParam);
      const sectionChapterId = mapTargetToChapterId(tabParam);
      const visible = getVisibleChapters(new Date(), unlockedIds, lockedIds, forceIncludeIds);
      const validChapter =
        sectionChapterId && visible.some((c) => c.id === sectionChapterId)
          ? sectionChapterId
          : chapterParam && visible.some((c) => c.id === chapterParam)
          ? chapterParam
          : getActiveChapter(new Date(), unlockedIds, lockedIds, forceIncludeIds).id;
      return {
        chapterId: validChapter,
        openGarden: Boolean(tabParam && !sectionTarget),
        initialTab: tabParam || 'garden',
        initialSectionId: sectionTarget,
      };
    } catch {
      // ignore
    }
  }
  return {
    chapterId: getActiveChapter(new Date(), unlockedIds, lockedIds, forceIncludeIds).id,
    openGarden: false,
    initialTab: 'garden',
    initialSectionId: null,
  };
}

export const App: React.FC = () => {
  const [devPreviewChapterId] = useState<string | null>(getDevPreviewChapterId);
  const [referenceDate, setReferenceDate] = useState<Date>(() => new Date());
  const [initialUrlState] = useState(() => getInitialUrlState(devPreviewChapterId));
  const [activeSection, setActiveSection] = useState<string>('welcome');
  const [unlockedManualIds, setUnlockedManualIds] = useState<string[]>(() =>
    chapterUnlockService.getUnlockedChapterIds()
  );
  const [lockedManualIds, setLockedManualIds] = useState<string[]>(() =>
    chapterUnlockService.getLockedChapterIds()
  );
  const unlockedManualIdsRef = useRef<string[]>(unlockedManualIds);
  const lockedManualIdsRef = useRef<string[]>(lockedManualIds);
  const referenceDateRef = useRef<Date>(referenceDate);
  const prevVisibleIdsRef = useRef<string[]>(
    (() => {
      const { unlockedIds, lockedIds, forceIncludeIds } = getEffectiveUnlockLists(
        unlockedManualIds,
        lockedManualIds,
        devPreviewChapterId
      );
      return getVisibleChapters(referenceDate, unlockedIds, lockedIds, forceIncludeIds).map((c) => c.id);
    })()
  );
  const [heroOverrides, setHeroOverrides] = useState<Record<string, ChapterHeroRecord>>(() =>
    chapterHeroService.getHeroMap()
  );
  const [selectedChapterId, setSelectedChapterId] = useState<string>(initialUrlState.chapterId);
  const [isOurGardenOpen, setIsOurGardenOpen] = useState<boolean>(initialUrlState.openGarden);
  const [gardenInitialTab, setGardenInitialTab] = useState<any>(initialUrlState.initialTab);
  const [invitedUser, setInvitedUser] = useState<InviteUserKey | null>(() => syncInviteParamFromUrl());
  const [currentUser, setCurrentUser] = useState(() => authService.getCurrentUser());
  const [isAuthenticated, setIsAuthenticated] = useState(() => authService.isAuthenticated());
  const [inviteAuthTarget, setInviteAuthTarget] = useState<InviteUserKey | null>(null);
  const [isInviteAuthOpen, setIsInviteAuthOpen] = useState(false);

  useEffect(() => {
    const cleanupAutoAlerts = notificationService.enableAutoNotifications();
    void chapterUnlockService.syncFromCloud();
    void chapterHeroService.syncFromCloud();
    void authService.syncAvatarsFromCloud();
    const cleanupChapterRealtime = chapterUnlockService.initRealtime();
    const cleanupHeroRealtime = chapterHeroService.initRealtime();
    const cleanupAvatarRealtime = authService.initAvatarRealtime();

    const unsubHero = chapterHeroService.subscribe(() => {
      setHeroOverrides(chapterHeroService.getHeroMap());
    });

    const unsubChapters = chapterUnlockService.subscribe(() => {
      const nextUnlocked = chapterUnlockService.getUnlockedChapterIds();
      const nextLocked = chapterUnlockService.getLockedChapterIds();
      const prevUnlocked = unlockedManualIdsRef.current;
      unlockedManualIdsRef.current = nextUnlocked;
      lockedManualIdsRef.current = nextLocked;
      setUnlockedManualIds(nextUnlocked);
      setLockedManualIds(nextLocked);

      const { unlockedIds, lockedIds, forceIncludeIds } = getEffectiveUnlockLists(
        nextUnlocked,
        nextLocked,
        devPreviewChapterId
      );
      const now = new Date();
      const visible = getVisibleChapters(now, unlockedIds, lockedIds, forceIncludeIds);
      const visibleIds = visible.map((c) => c.id);
      const newlyVisible = visibleIds.find((id) => !prevVisibleIdsRef.current.includes(id));
      prevVisibleIdsRef.current = visibleIds;

      const newlyAdded = nextUnlocked.find((id) => !prevUnlocked.includes(id));
      const candidateId = newlyAdded || newlyVisible;
      setSelectedChapterId((currentSelected) => {
        if (!visible.some((c) => c.id === currentSelected)) {
          return getActiveChapter(now, unlockedIds, lockedIds, forceIncludeIds).id;
        }
        if (devPreviewChapterId || !candidateId) {
          return currentSelected;
        }
        const currentMeta = visible.find((c) => c.id === currentSelected);
        const candidateMeta = visible.find((c) => c.id === candidateId);
        if (
          currentMeta &&
          candidateMeta &&
          candidateMeta.chapterNumber < currentMeta.chapterNumber
        ) {
          return currentSelected;
        }
        return candidateId;
      });
    });

    if (authService.isAuthenticated()) {
      void ensurePushSubscription();
    }
    const unsub = authService.subscribeUser((user) => {
      setCurrentUser(user);
      const authed = authService.isAuthenticated();
      setIsAuthenticated(authed);
      if (authed) {
        clearRememberedInviteUser();
        setInvitedUser(null);
        void ensurePushSubscription(true);
        void chapterUnlockService.syncFromCloud();
        void chapterHeroService.syncFromCloud();
        void authService.syncAvatarsFromCloud();
      }
    });
    const checkScheduleBoundary = () => {
      const next = new Date();
      const prev = referenceDateRef.current;
      const { unlockedIds, lockedIds, forceIncludeIds } = getEffectiveUnlockLists(
        unlockedManualIdsRef.current,
        lockedManualIdsRef.current,
        devPreviewChapterId
      );
      const nextVisible = getVisibleChapters(next, unlockedIds, lockedIds, forceIncludeIds).map(
        (c) => c.id
      );
      const newlyScheduled = nextVisible.find((id) => !prevVisibleIdsRef.current.includes(id));
      const dayChanged =
        prev.getFullYear() !== next.getFullYear() ||
        prev.getMonth() !== next.getMonth() ||
        prev.getDate() !== next.getDate();

      if (dayChanged || newlyScheduled) {
        referenceDateRef.current = next;
        setReferenceDate(next);
        prevVisibleIdsRef.current = nextVisible;
        if (newlyScheduled && !devPreviewChapterId) {
          setSelectedChapterId(newlyScheduled);
        }
      }
    };
    const dateTimer = window.setInterval(checkScheduleBoundary, 30_000);
    document.addEventListener('visibilitychange', checkScheduleBoundary);
    return () => {
      unsub();
      unsubChapters();
      unsubHero();
      cleanupChapterRealtime();
      cleanupHeroRealtime();
      cleanupAvatarRealtime();
      cleanupAutoAlerts();
      window.clearInterval(dateTimer);
      document.removeEventListener('visibilitychange', checkScheduleBoundary);
    };
  }, [devPreviewChapterId]);

  // Background pre-warm Archive cache right after first paint so opening any tab is instant
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const warm = () => {
      memoryArchiveService.prefetchArchiveCache();
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const idleId = w.requestIdleCallback(warm, { timeout: 200 });
      return () => w.cancelIdleCallback?.(idleId);
    }
    const timer = window.setTimeout(warm, 120);
    return () => window.clearTimeout(timer);
  }, []);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      const headerOffset = 84;
      const elementPosition = el.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
      window.scrollTo({
        top: Math.max(0, offsetPosition),
        behavior: 'smooth',
      });
      setActiveSection(sectionId);
    }
  };

  const navigateToChapterSection = (target: string) => {
    const sectionId = mapTargetToChapterSectionId(target) || target;
    const chapterId = mapTargetToChapterId(target) || 'december-linkup-2026';
    setIsOurGardenOpen(false);
    const { unlockedIds, lockedIds, forceIncludeIds } = getEffectiveUnlockLists(
      unlockedManualIds,
      lockedManualIds,
      devPreviewChapterId
    );
    const targetChapter = getVisibleChapters(
      referenceDate,
      unlockedIds,
      lockedIds,
      forceIncludeIds
    ).find((c) => c.id === chapterId);
    if (targetChapter && selectedChapterId !== targetChapter.id) {
      setSelectedChapterId(targetChapter.id);
      syncChapterSoundtrack(targetChapter);
    }
    window.setTimeout(() => scrollToSection(sectionId), 90);
  };

  useEffect(() => {
    if (!initialUrlState.initialSectionId) return;
    const timer = window.setTimeout(() => {
      scrollToSection(initialUrlState.initialSectionId!);
    }, 180);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const sections = [
        'welcome',
        'timing',
        'first-light-universe',
        'memories',
        'shoreline-bottle',
        'shoreline-audio',
        'first-light-plans',
        'first-light-games',
        'first-light-voices',
        'notes',
        'surprise',
        'secret-santa',
        'letter',
      ];
      const scrollPos = window.scrollY + 200;

      for (const s of sections) {
        const el = document.getElementById(s);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveSection(s);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const {
    unlockedIds: effectiveUnlockedIds,
    lockedIds: effectiveLockedIds,
    forceIncludeIds: effectiveForceIncludeIds,
  } = getEffectiveUnlockLists(unlockedManualIds, lockedManualIds, devPreviewChapterId);

  const chaptersList = getChaptersNewestFirst(
    referenceDate,
    effectiveUnlockedIds,
    effectiveLockedIds,
    effectiveForceIncludeIds
  );
  const rawActiveChapter = getChapterById(
    selectedChapterId,
    referenceDate,
    effectiveUnlockedIds,
    effectiveLockedIds,
    effectiveForceIncludeIds
  );
  const resolvedBackdrop = resolveChapterHeroBackdrop(
    rawActiveChapter.welcome.backdropPhoto,
    heroOverrides[rawActiveChapter.id],
    rawActiveChapter.welcome.scheduledBackdrop,
    referenceDate
  );
  const activeChapter: GardenChapter =
    resolvedBackdrop !== rawActiveChapter.welcome.backdropPhoto
      ? {
          ...rawActiveChapter,
          welcome: {
            ...rawActiveChapter.welcome,
            backdropPhoto: resolvedBackdrop,
          },
        }
      : rawActiveChapter;
  const activeTheme = activeChapter.accentTheme ?? 'rose';

  // Trigger chapter soundtrack change synchronously inside the tap gesture so mobile browsers
  // allow immediate track switching, while useEffect below handles initial mount & cloud sync.
  const handleSelectChapter = (chapterId: string) => {
    setSelectedChapterId(chapterId);
    const nextChapter = getChapterById(
      chapterId,
      referenceDate,
      effectiveUnlockedIds,
      effectiveLockedIds,
      effectiveForceIncludeIds
    );
    syncChapterSoundtrack(nextChapter);
  };

  const activeChapterId = rawActiveChapter.id;
  const activeCustomMusic = rawActiveChapter.welcome.customMusic ?? null;
  const activeCustomMusicUrl = activeCustomMusic?.audioUrl ?? '';
  const activeRecommendedTrack = rawActiveChapter.welcome.recommendedTrackId ?? 'piano';
  const activeChapterTheme = rawActiveChapter.accentTheme ?? 'rose';

  useEffect(() => {
    if (activeChapterTheme === 'moonlit-shoreline') {
      soundEngine.stop();
      return;
    }
    chapter2Audio.stop();
    soundEngine.setChapterMusic(activeCustomMusic, activeRecommendedTrack, true);
    // Re-sync only when chapter id or configured soundtrack identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChapterId, activeChapterTheme, activeCustomMusicUrl, activeRecommendedTrack]);

  return (
    <div
      data-chapter-theme={activeTheme}
      className="relative min-h-screen text-slate-100 flex flex-col selection:bg-pink-500/30 selection:text-pink-100"
    >
      {/* Visual Ambiance: Background + Particles */}
      <ParticleBackdrop
        theme={activeTheme}
        isDec12={activeChapter.id === 'birthday-2026' && isDecember12Date(referenceDate)}
      />

      {/* Floating Header */}
      <GardenHeader
        onScrollTo={scrollToSection}
        activeSection={activeSection}
        accentTheme={activeTheme}
        onOpenOurGarden={() => {
          setGardenInitialTab('garden');
          setIsOurGardenOpen(true);
        }}
      />

      {/* Floating Live Notification Toast (Pops for new & unread messages) */}
      <LiveNotificationToast
        onOpenTab={(tab) => {
          if (mapTargetToChapterSectionId(tab)) {
            navigateToChapterSection(tab);
            return;
          }
          setGardenInitialTab(tab);
          setIsOurGardenOpen(true);
        }}
      />

      {/* Our Garden Collaborative Suite Modal (Static import for synchronous direct open) */}
      {isOurGardenOpen && (
          <OurGardenModal
            isOpen={isOurGardenOpen}
            onNavigateSection={(sectionTarget) => {
              navigateToChapterSection(sectionTarget);
            }}
            onClose={() => {
              setIsOurGardenOpen(false);
              if (typeof window !== 'undefined') {
                try {
                  window.history.replaceState(
                    null,
                    '',
                    getResetPathPreservingPreview(devPreviewChapterId)
                  );
                } catch {
                  // ignore
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
              setActiveSection('welcome');
            }}
            initialTab={gardenInitialTab}
            activeChapterId={activeChapter.id}
            activeChapterLabel={`Ch.${activeChapter.chapterNumber}`}
            accentTheme={activeTheme}
          />
      )}

      {/* Main Experience Stream */}
      <main className="relative z-10 flex-grow pb-4 sm:pb-8">
        {/* Step 1: The Welcome Portal */}
        <WelcomeScreen
          onEnter={() => scrollToSection('timing')}
          onScrollToSection={scrollToSection}
          onOpenOurGarden={() => {
            setGardenInitialTab('garden');
            setIsOurGardenOpen(true);
          }}
          onOpenArchive={() => {
            setGardenInitialTab('archive');
            setIsOurGardenOpen(true);
          }}
          onOpenTime={() => {
            setGardenInitialTab('time');
            setIsOurGardenOpen(true);
          }}
          onOpenSound={() => {
            setGardenInitialTab('sound');
            setIsOurGardenOpen(true);
          }}
          onOpenCapsule={() => {
            setGardenInitialTab('capsule');
            setIsOurGardenOpen(true);
          }}
          chapter={activeChapter}
          chapters={chaptersList}
          selectedChapterId={selectedChapterId}
          onSelectChapter={handleSelectChapter}
          invitedUser={invitedUser}
          currentUsername={currentUser.username}
          isAuthenticated={isAuthenticated}
          onUnlockInvitedUser={(target) => {
            setInviteAuthTarget(target);
            setIsInviteAuthOpen(true);
          }}
          onDismissInvite={() => {
            clearRememberedInviteUser();
            setInvitedUser(null);
          }}
        />

        {/* Step 2: Timing Section — Chapter Story / Journal Message */}
        <TimingSection
          chapter={activeChapter}
          chapters={chaptersList}
          selectedChapterId={selectedChapterId}
          onSelectChapter={handleSelectChapter}
        />

        {/* Chapter 3 Exclusive: Interactive Constellation Map */}
        {activeChapter.accentTheme === 'first-light' && (
          <FirstLightConstellation key={`ch3-universe-${activeChapter.id}`} />
        )}

        {/* Step 3: The Memories Scrapbook (Chapter Spotlight + Archive Fallback) */}
        <ScrapbookSection
          chapter={activeChapter}
          onOpenArchive={() => {
            setGardenInitialTab('archive');
            setIsOurGardenOpen(true);
          }}
        />

        {/* Chapter 2 Exclusive: Message-in-a-Bottle & Nighttide Audio / Voice Echoes */}
        {activeChapter.accentTheme === 'moonlit-shoreline' && (
          <ShorelineBottleAndAudio
            onOpenSoundGarden={() => {
              setGardenInitialTab('sound');
              setIsOurGardenOpen(true);
            }}
          />
        )}

        {/* Chapter 3 Exclusive: 2027 Firsts, Mutual-Reveal Prompts & Voice Exchange */}
        {activeChapter.accentTheme === 'first-light' && (
          <>
            <FirstLightPlansBoard
              key={`ch3-plans-${activeChapter.id}`}
              onOpenCapsule={() => {
                setGardenInitialTab('capsule');
                setIsOurGardenOpen(true);
              }}
            />
            <FirstLightGames key={`ch3-games-${activeChapter.id}`} />
            <FirstLightVoiceExchange key={`ch3-voices-${activeChapter.id}`} />
          </>
        )}

        {/* Step 4 & 5: Interactive Cards & Passes (Chapters 1 & 2) */}
        {activeChapter.accentTheme !== 'first-light' && (
          <>
            <FlowerNotesSection key={`notes-${activeChapter.id}`} chapter={activeChapter} />
            <HiddenSurpriseSection key={`surprise-${activeChapter.id}`} chapter={activeChapter} />
          </>
        )}

        {/* Chapter 2 Exclusive: App-Synced Secret Santa Exchange */}
        {activeChapter.accentTheme === 'moonlit-shoreline' && (
          <SecretSantaSection key={`santa-${activeChapter.id}`} />
        )}

        {/* Step 6: The Final Letter */}
        <FinalLetterSection
          key={`letter-${activeChapter.id}`}
          chapter={activeChapter}
          chapters={chaptersList}
          selectedChapterId={selectedChapterId}
          onSelectChapter={handleSelectChapter}
          onScrollToTop={() => scrollToSection('welcome')}
          onWriteBack={() => {
            setGardenInitialTab('letters');
            setIsOurGardenOpen(true);
          }}
        />
      </main>

      {/* Garden Footer */}
      <footer className="garden-site-footer relative z-10 text-center border-t border-white/10 bg-slate-950/80 backdrop-blur-md">
        <div className="max-w-md mx-auto space-y-1.5">
          <p className="text-xs text-slate-200 flex items-center justify-center gap-1.5 font-normal">
            <span>Crafted for</span>
            <span
              className={`font-semibold ${
                activeTheme === 'first-light'
                  ? 'text-amber-200'
                  : activeTheme === 'moonlit-shoreline'
                  ? 'text-sky-200'
                  : 'text-pink-300'
              }`}
            >
              {giftContent.recipientName}
            </span>
            <span className="text-slate-400">•</span>
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-amber-100 font-medium">{giftContent.senderName}</span>
          </p>
          <p className="text-[11px] text-slate-300 font-mono tracking-wide">
            {activeTheme === 'first-light'
              ? 'Perfect Time ✨ • Chapter 3: First Light 2027'
              : activeTheme === 'moonlit-shoreline'
              ? 'Perfect Time 🌙 • Chapter 2: Moonlit Shoreline'
              : 'Perfect Time ✨ • A Private Corner'}
          </p>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (Main Site) */}
      {!isOurGardenOpen && (
        <MobileBottomNav
          currentView={activeSection}
          isGardenOpen={false}
          accentTheme={activeTheme}
          onNavigate={(target) => {
            if (target === 'home') {
              if (typeof window !== 'undefined') {
                try {
                  window.history.replaceState(
                    null,
                    '',
                    getResetPathPreservingPreview(devPreviewChapterId)
                  );
                } catch {
                  // ignore
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
              setActiveSection('welcome');
            } else if (target === 'garden') {
              setGardenInitialTab('garden');
              setIsOurGardenOpen(true);
            } else if (target === 'music') {
              setGardenInitialTab('sound');
              setIsOurGardenOpen(true);
            } else if (target === 'archive') {
              setGardenInitialTab('archive');
              setIsOurGardenOpen(true);
            } else if (target === 'more') {
              setGardenInitialTab('more');
              setIsOurGardenOpen(true);
            } else {
              setGardenInitialTab(target);
              setIsOurGardenOpen(true);
            }
          }}
        />
      )}

      {/* Auth Modal for Invited Partner Onboarding */}
      {isInviteAuthOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={isInviteAuthOpen}
            initialUser={inviteAuthTarget || invitedUser || 'noella'}
            onClose={() => setIsInviteAuthOpen(false)}
            onSuccess={() => {
              setIsInviteAuthOpen(false);
              setInvitedUser(null);
            }}
          />
        </Suspense>
      )}
    </div>
  );
};

export default App;
