import React, { Suspense, useState, useEffect, useMemo } from 'react';
import { DynamicChapterEnvironment } from './components/chapters/DynamicChapterEnvironment';
import { ChapterExperienceRenderer } from './components/chapters/ChapterExperienceRenderer';
import { GardenHeader } from './components/GardenHeader';
import { MobileBottomNav } from './components/garden/MobileBottomNav';
import { LiveNotificationToast } from './components/garden/LiveNotificationToast';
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
import { chapterRegistryService } from './services/chapterRegistryService';
import { chapterHeroService, type ChapterHeroRecord } from './services/chapterHeroService';
import {
  chapterSoundtrackService,
  type ChapterSoundtrackRecord,
} from './services/chapterSoundtrackService';
import { useChapterOwnership } from './hooks/useChapterOwnership';
import { soundEngine } from './utils/audio';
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
import { isDecember12Date, resolveChapterHeroBackdrop } from './utils/chapterHelpers';

const SELECTED_CHAPTER_STORAGE_KEY = 'perfect_time_selected_chapter_v1';

function readPersistedSelectedChapterId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(SELECTED_CHAPTER_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writePersistedSelectedChapterId(chapterId: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SELECTED_CHAPTER_STORAGE_KEY, chapterId);
  } catch {
    // ignore storage errors cleanly
  }
}

function buildResolvedChapterMusic(
  chapter: GardenChapter,
  soundtrackOverride?: ChapterSoundtrackRecord
) {
  if (soundtrackOverride && soundtrackOverride.audioUrl.trim()) {
    return {
      audioUrl: soundtrackOverride.audioUrl.trim(),
      label: soundtrackOverride.title || chapter.shortLabel,
      shortLabel: soundtrackOverride.title || 'Ch.2 Track',
      artist: soundtrackOverride.artist || 'Custom Pick',
      icon: chapter.accentTheme === 'shoreline' ? '🌙' : '🎶',
    };
  }
  return chapter.welcome.customMusic ?? null;
}

function syncChapterSoundtrack(
  chapter: GardenChapter,
  soundtrackOverride?: ChapterSoundtrackRecord
) {
  soundEngine.configureChapterSoundtrack({
    chapterId: chapter.id,
    customMusic: buildResolvedChapterMusic(chapter, soundtrackOverride),
    fallbackTrack: chapter.welcome.recommendedTrackId ?? null,
    requireConfiguredTrack: Boolean(chapter.welcome.requireExplicitSoundtrack),
  });
}
import { Sparkles } from 'lucide-react';

function getInitialUrlState(): { chapterId: string; openGarden: boolean; initialTab: string } {
  const unlockedIds = chapterUnlockService.getUnlockedChapterIds();
  const customRecords = chapterRegistryService.getCustomChapters();
  const visibleChapters = getVisibleChapters(new Date(), unlockedIds, customRecords);
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const chapterParam = params.get('chapter');
      const tabParam = params.get('tab');
      const storedChapter = readPersistedSelectedChapterId();
      const preferred = chapterParam || storedChapter;
      const validChapter =
        preferred && visibleChapters.some((c) => c.id === preferred)
          ? preferred
          : getActiveChapter(new Date(), unlockedIds, customRecords).id;
      return {
        chapterId: validChapter,
        openGarden: Boolean(tabParam),
        initialTab: tabParam || 'garden',
      };
    } catch {
      // ignore
    }
  }
  return {
    chapterId: getActiveChapter(new Date(), unlockedIds, customRecords).id,
    openGarden: false,
    initialTab: 'garden',
  };
}

export const App: React.FC = () => {
  const [referenceDate, setReferenceDate] = useState<Date>(() => new Date());
  const [initialUrlState] = useState(getInitialUrlState);
  const [activeSection, setActiveSection] = useState<string>('welcome');
  const [unlockedManualIds, setUnlockedManualIds] = useState<string[]>(() =>
    chapterUnlockService.getUnlockedChapterIds()
  );
  const [heroOverrides, setHeroOverrides] = useState<Record<string, ChapterHeroRecord>>(() =>
    chapterHeroService.getHeroMap()
  );
  const [chapterSoundtracks, setChapterSoundtracks] = useState<
    Record<string, ChapterSoundtrackRecord>
  >(() => chapterSoundtrackService.getSoundtrackMap());
  const { customChapters } = useChapterOwnership();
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
    void chapterSoundtrackService.syncFromCloud();
    const cleanupChapterRealtime = chapterUnlockService.initRealtime();
    const cleanupHeroRealtime = chapterHeroService.initRealtime();
    const cleanupSoundtrackRealtime = chapterSoundtrackService.initRealtime();

    const unsubHero = chapterHeroService.subscribe(() => {
      setHeroOverrides(chapterHeroService.getHeroMap());
    });
    const unsubSoundtracks = chapterSoundtrackService.subscribe(() => {
      setChapterSoundtracks(chapterSoundtrackService.getSoundtrackMap());
    });

    const unsubChapters = chapterUnlockService.subscribe(() => {
      const nextUnlocked = chapterUnlockService.getUnlockedChapterIds();
      const latestCustom = chapterRegistryService.getCustomChapters();
      setUnlockedManualIds(nextUnlocked);
      setSelectedChapterId((currentSelected) => {
        const visible = getVisibleChapters(new Date(), nextUnlocked, latestCustom);
        if (visible.some((c) => c.id === currentSelected)) {
          return currentSelected;
        }
        const nextId = getActiveChapter(new Date(), nextUnlocked, latestCustom).id;
        writePersistedSelectedChapterId(nextId);
        return nextId;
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
        void chapterSoundtrackService.syncFromCloud();
      }
    });
    const checkDateBoundary = () => {
      const next = new Date();
      setReferenceDate((prev) =>
        prev.getFullYear() === next.getFullYear() &&
        prev.getMonth() === next.getMonth() &&
        prev.getDate() === next.getDate()
          ? prev
          : next
      );
    };
    const dateTimer = window.setInterval(checkDateBoundary, 60_000);
    document.addEventListener('visibilitychange', checkDateBoundary);
    return () => {
      unsub();
      unsubChapters();
      unsubHero();
      unsubSoundtracks();
      cleanupChapterRealtime();
      cleanupHeroRealtime();
      cleanupSoundtrackRealtime();
      cleanupAutoAlerts();
      window.clearInterval(dateTimer);
      document.removeEventListener('visibilitychange', checkDateBoundary);
    };
  }, []);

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

  useEffect(() => {
    const handleScroll = () => {
      const sections = ['welcome', 'timing', 'memories', 'notes', 'surprise', 'letter'];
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

  const chaptersList = getChaptersNewestFirst(referenceDate, unlockedManualIds, customChapters);
  const rawActiveChapter = getChapterById(
    selectedChapterId,
    referenceDate,
    unlockedManualIds,
    customChapters
  );
  const activeSoundtrackOverride = chapterSoundtracks[rawActiveChapter.id];
  const resolvedBackdrop = resolveChapterHeroBackdrop(
    rawActiveChapter.welcome.backdropPhoto,
    heroOverrides[rawActiveChapter.id],
    rawActiveChapter.welcome.scheduledBackdrop,
    referenceDate
  );
  const activeChapter: GardenChapter = useMemo(() => {
    const customMusic = buildResolvedChapterMusic(rawActiveChapter, activeSoundtrackOverride);
    const hasBackdropChange = resolvedBackdrop !== rawActiveChapter.welcome.backdropPhoto;
    const hasMusicChange = customMusic !== (rawActiveChapter.welcome.customMusic ?? null);
    if (!hasBackdropChange && !hasMusicChange) {
      return rawActiveChapter;
    }
    return {
      ...rawActiveChapter,
      welcome: {
        ...rawActiveChapter.welcome,
        backdropPhoto: resolvedBackdrop,
        customMusic: customMusic ?? undefined,
      },
    };
  }, [rawActiveChapter, resolvedBackdrop, activeSoundtrackOverride]);

  const isDec12 = isDecember12Date(referenceDate);
  const isShorelineChapter = activeChapter.accentTheme === 'shoreline';

  // Trigger chapter soundtrack change synchronously inside the tap gesture so mobile browsers
  // allow immediate track switching, while useEffect below syncs strictly on primitive track keys.
  const handleSelectChapter = (chapterId: string) => {
    setSelectedChapterId(chapterId);
    writePersistedSelectedChapterId(chapterId);
    const nextChapter = getChapterById(
      chapterId,
      referenceDate,
      unlockedManualIds,
      customChapters
    );
    syncChapterSoundtrack(nextChapter, chapterSoundtracks[chapterId]);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  };

  const activeChapterIdKey = rawActiveChapter.id;
  const activeCustomAudioUrl = activeSoundtrackOverride?.audioUrl?.trim() || rawActiveChapter.welcome.customMusic?.audioUrl || '';
  const activeCustomAudioTitle = activeSoundtrackOverride?.title || rawActiveChapter.welcome.customMusic?.label || '';
  const activeCustomAudioArtist = activeSoundtrackOverride?.artist || rawActiveChapter.welcome.customMusic?.artist || '';
  const activeFallbackTrack = rawActiveChapter.welcome.recommendedTrackId ?? null;
  const activeRequireTrack = Boolean(rawActiveChapter.welcome.requireExplicitSoundtrack);

  useEffect(() => {
    soundEngine.configureChapterSoundtrack({
      chapterId: activeChapterIdKey,
      customMusic: activeCustomAudioUrl
        ? {
            audioUrl: activeCustomAudioUrl,
            label: activeCustomAudioTitle || 'Chapter Soundtrack',
            shortLabel: activeCustomAudioTitle || 'Ch.2 Track',
            artist: activeCustomAudioArtist || 'Custom Pick',
          }
        : null,
      fallbackTrack: activeFallbackTrack,
      requireConfiguredTrack: activeRequireTrack,
    });
  }, [
    activeChapterIdKey,
    activeCustomAudioUrl,
    activeCustomAudioTitle,
    activeCustomAudioArtist,
    activeFallbackTrack,
    activeRequireTrack,
  ]);

  return (
    <div
      className={`relative min-h-screen text-slate-100 flex flex-col ${
        isShorelineChapter
          ? 'selection:bg-sky-500/30 selection:text-sky-100'
          : 'selection:bg-pink-500/30 selection:text-pink-100'
      }`}
    >
      {/* Visual Ambiance: Chapter 1 Night Garden, Chapter 2 3D Shoreline, or Chapter 3+ Atmosphere */}
      <DynamicChapterEnvironment chapter={activeChapter} isDec12={isDec12} />

      {/* Floating Header */}
      <GardenHeader
        onScrollTo={scrollToSection}
        activeSection={activeSection}
        chapterTheme={activeChapter.accentTheme}
        onOpenOurGarden={() => {
          setGardenInitialTab('garden');
          setIsOurGardenOpen(true);
        }}
        onOpenSound={() => {
          setGardenInitialTab('sound');
          setIsOurGardenOpen(true);
        }}
      />

      {/* Floating Live Notification Toast (Pops for new & unread messages) */}
      <LiveNotificationToast
        onOpenTab={(tab) => {
          setGardenInitialTab(tab);
          setIsOurGardenOpen(true);
        }}
      />

      {/* Our Garden Collaborative Suite Modal (Static import for synchronous direct open) */}
      {isOurGardenOpen && (
          <OurGardenModal
            isOpen={isOurGardenOpen}
            onClose={() => {
              setIsOurGardenOpen(false);
              if (typeof window !== 'undefined') {
                try {
                  window.history.replaceState(null, '', window.location.pathname);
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
            onSelectChapter={handleSelectChapter}
          />
      )}

      {/* Main Experience Stream (Dispatches per chapter layout without forcing a single template) */}
      <main className="relative z-10 flex-grow pb-4 sm:pb-8">
        <ChapterExperienceRenderer
          chapter={activeChapter}
          chapters={chaptersList}
          selectedChapterId={activeChapter.id}
          onSelectChapter={handleSelectChapter}
          onScrollToSection={scrollToSection}
          onOpenOurGardenTab={(tab) => {
            setGardenInitialTab(tab);
            setIsOurGardenOpen(true);
          }}
          referenceDate={referenceDate}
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
      </main>

      {/* Garden Footer */}
      <footer className="garden-site-footer relative z-10 text-center border-t border-white/10 bg-slate-950/80 backdrop-blur-md">
        <div className="max-w-md mx-auto space-y-1.5">
          <p className="text-xs text-slate-200 flex items-center justify-center gap-1.5 font-normal">
            <span>Crafted for</span>
            <span className="text-pink-300 font-semibold">{giftContent.recipientName}</span>
            <span className="text-slate-400">•</span>
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-amber-100 font-medium">{giftContent.senderName}</span>
          </p>
          <p className="text-[11px] text-slate-300 font-mono tracking-wide">
            Perfect Time ✨ • A Private Corner
          </p>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (Main Site) */}
      {!isOurGardenOpen && (
        <MobileBottomNav
          currentView={activeSection}
          isGardenOpen={false}
          onNavigate={(target) => {
            if (target === 'home') {
              if (typeof window !== 'undefined') {
                try {
                  window.history.replaceState(null, '', window.location.pathname);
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
