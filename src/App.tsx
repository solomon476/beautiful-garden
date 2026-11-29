import React, { Suspense, useState, useEffect } from 'react';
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
import { lazyNamedWithRetry } from './utils/lazyRecovery';

const OurGardenModal = lazyNamedWithRetry<any>(
  () => import('./components/garden/OurGardenModal'),
  'OurGardenModal'
);
const AuthModal = lazyNamedWithRetry<any>(
  () => import('./components/garden/AuthModal'),
  'AuthModal'
);
import { authService } from './services/authService';
import { memoryArchiveService } from './services/gardenService';
import { notificationService } from './services/notificationService';
import {
  syncInviteParamFromUrl,
  clearRememberedInviteUser,
  type InviteUserKey,
} from './utils/pwaSetup';
import { giftContent } from './data/giftContent';
import { Sparkles } from 'lucide-react';

export const App: React.FC = () => {
  const [activeSection, setActiveSection] = useState<string>('welcome');
  const [isOurGardenOpen, setIsOurGardenOpen] = useState<boolean>(false);
  const [gardenInitialTab, setGardenInitialTab] = useState<any>('garden');
  const [invitedUser, setInvitedUser] = useState<InviteUserKey | null>(() => syncInviteParamFromUrl());
  const [currentUser, setCurrentUser] = useState(() => authService.getCurrentUser());
  const [isAuthenticated, setIsAuthenticated] = useState(() => authService.isAuthenticated());
  const [inviteAuthTarget, setInviteAuthTarget] = useState<InviteUserKey | null>(null);
  const [isInviteAuthOpen, setIsInviteAuthOpen] = useState(false);

  useEffect(() => {
    const cleanupAutoAlerts = notificationService.enableAutoNotifications();
    const unsub = authService.subscribeUser((user) => {
      setCurrentUser(user);
      const authed = authService.isAuthenticated();
      setIsAuthenticated(authed);
      if (authed) {
        clearRememberedInviteUser();
        setInvitedUser(null);
      }
    });
    return () => {
      unsub();
      cleanupAutoAlerts();
    };
  }, []);

  // Background pre-warm Archive cache & key modal chunks shortly after first paint so tapping tabs opens immediately
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const warm = () => {
      import('./components/garden/OurGardenModal').catch(() => {});
      import('./components/garden/GardenDashboardOverview').catch(() => {});
      import('./components/garden/LittleArchiveSection').catch(() => {});
      memoryArchiveService.prefetchArchiveCache();
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const idleId = w.requestIdleCallback(warm, { timeout: 350 });
      return () => w.cancelIdleCallback?.(idleId);
    }
    const timer = window.setTimeout(warm, 250);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam) {
        setGardenInitialTab(tabParam);
        setIsOurGardenOpen(true);
      }
    } catch {
      // ignore
    }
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

  return (
    <div className="relative min-h-screen text-slate-100 flex flex-col selection:bg-pink-500/30 selection:text-pink-100">
      {/* Visual Ambiance: Background + Particles */}
      <ParticleBackdrop />

      {/* Floating Header */}
      <GardenHeader
        onScrollTo={scrollToSection}
        activeSection={activeSection}
        onOpenOurGarden={() => {
          setGardenInitialTab('garden');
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

      {/* Our Garden Collaborative Suite Modal (Lazy loaded for fast initial load) */}
      {isOurGardenOpen && (
        <Suspense
          fallback={
            <div
              className="fixed inset-0 z-[1000] flex items-center justify-center text-pink-200/80 text-xs font-mono"
              style={{ backgroundColor: '#070311' }}
            >
              Opening Our Garden... ✨
            </div>
          }
        >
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
          />
        </Suspense>
      )}

      {/* Main Experience Stream */}
      <main className="relative z-10 flex-grow pb-4 sm:pb-8">
        {/* Step 1: The Welcome Portal */}
        <WelcomeScreen
          onEnter={() => scrollToSection('timing')}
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

        {/* Step 2: Timing Section — Journal Message */}
        <TimingSection />

        {/* Step 3: The Memories Scrapbook */}
        <ScrapbookSection
          onOpenArchive={() => {
            setGardenInitialTab('archive');
            setIsOurGardenOpen(true);
          }}
        />

        {/* Step 4: Interactive Flower Notes */}
        <FlowerNotesSection />

        {/* Step 5: Playful VIP Perk Card */}
        <HiddenSurpriseSection />

        {/* Step 6: The Final Letter */}
        <FinalLetterSection onScrollToTop={() => scrollToSection('welcome')} />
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
