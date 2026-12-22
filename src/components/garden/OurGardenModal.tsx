import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  PenLine,
  Headphones,
  Layers,
  Camera,
  CalendarDays,
  HelpCircle,
  Hourglass,
  Heart,
  ShieldCheck,
  CheckCircle2,
  Lock,
  Globe,
  Flower2,
  ArrowLeft,
  Moon,
} from 'lucide-react';
import type { ChapterAccentTheme } from '../../data/chapters';
import { authService, memoryArchiveService } from '../../services/gardenService';
import type { UserProfile } from '../../types/garden';
import type { PrivacyTestResult } from '../../utils/privacyTests';
import { soundEngine } from '../../utils/audio';
import { UserSwitcher } from './UserSwitcher';
import { GardenNotificationBell } from './GardenNotificationBell';
import { QuickAddStudioModal, type QuickAddType } from './QuickAddStudioModal';
import { MobileBottomNav } from './MobileBottomNav';
import { GardenErrorBoundary } from '../GardenErrorBoundary';
import { GardenDashboardOverview } from './GardenDashboardOverview';
import { LettersSection } from './LettersSection';
import { SoundGardenSection } from './SoundGardenSection';
import { ExchangeShelfSection } from './ExchangeShelfSection';
import { LittleArchiveSection } from './LittleArchiveSection';
import { PetalNotesSpace } from './PetalNotesSpace';
import { OurTimeSection, type PlannedDateDraft } from './OurTimeSection';
import { LittleQuestionsSection } from './LittleQuestionsSection';
import { TimeCapsuleSection } from './TimeCapsuleSection';
import { MoodGardenSection } from './MoodGardenSection';
import { WorldAroundUsSection } from './WorldAroundUsSection';
import { MoreGardenSection } from './MoreGardenSection';

interface OurGardenModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateSection?: (sectionTarget: string) => void;
  initialTab?: TabKey;
  activeChapterId?: string;
  activeChapterLabel?: string;
  accentTheme?: ChapterAccentTheme;
}

type TabKey =
  | 'garden'
  | 'letters'
  | 'sound'
  | 'shelf'
  | 'archive'
  | 'petals'
  | 'time'
  | 'questions'
  | 'capsule'
  | 'moods'
  | 'world'
  | 'security'
  | 'more';

const TABS: { id: TabKey; label: string; icon: any; color: string }[] = [
  { id: 'garden', label: 'Our Garden', icon: Flower2, color: 'from-pink-500 to-rose-400' },
  { id: 'letters', label: 'Letters', icon: PenLine, color: 'from-pink-500 to-rose-400' },
  { id: 'sound', label: 'Sound Garden', icon: Headphones, color: 'from-purple-500 to-indigo-400' },
  { id: 'shelf', label: 'Exchange Shelf', icon: Layers, color: 'from-amber-400 to-orange-400' },
  { id: 'archive', label: 'Our Archive', icon: Camera, color: 'from-pink-400 to-purple-400' },
  { id: 'petals', label: 'Petal Notes', icon: Sparkles, color: 'from-rose-400 to-pink-500' },
  { id: 'time', label: 'Our Time', icon: CalendarDays, color: 'from-teal-400 to-emerald-400' },
  { id: 'questions', label: 'Questions', icon: HelpCircle, color: 'from-sky-400 to-indigo-400' },
  { id: 'capsule', label: 'Time Capsule', icon: Hourglass, color: 'from-amber-300 to-yellow-500' },
  { id: 'moods', label: 'Mood Garden', icon: Heart, color: 'from-fuchsia-400 to-pink-400' },
  { id: 'world', label: 'The World Around Us', icon: Globe, color: 'from-blue-400 to-teal-400' },
  { id: 'more', label: 'More Spaces', icon: Sparkles, color: 'from-pink-500 to-purple-500' },
  { id: 'security', label: 'Privacy Test', icon: ShieldCheck, color: 'from-emerald-400 to-teal-400' },
];

export const OurGardenModal: React.FC<OurGardenModalProps> = ({
  isOpen,
  onClose,
  onNavigateSection,
  initialTab = 'garden',
  activeChapterId = 'birthday-2026',
  activeChapterLabel = 'Ch.1',
  accentTheme = 'rose',
}) => {
  const isMoonlit = accentTheme === 'moonlit-shoreline';
  const isFirstLight = accentTheme === 'first-light';
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [currentUser, setCurrentUser] = useState<UserProfile>(authService.getCurrentUser());
  const [auditResults, setAuditResults] = useState<PrivacyTestResult[] | null>(null);
  const [testingAudit, setTestingAudit] = useState<boolean>(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState<boolean>(false);
  const [quickAddType, setQuickAddType] = useState<QuickAddType>('photo');
  const [plannedDateDraft, setPlannedDateDraft] = useState<PlannedDateDraft | null>(null);
  const mainScrollRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (initialTab && isOpen) {
      let normalized: string = typeof initialTab === 'string' ? (initialTab as string) : 'garden';
      if (normalized === 'mood') normalized = 'moods';
      if (normalized === 'question') normalized = 'questions';
      if (normalized === 'capsules' || normalized === 'timecapsule') normalized = 'capsule';
      if (normalized === 'theworld' || normalized === 'worldaroundus') normalized = 'world';
      const validIds = new Set<string>(TABS.map((t) => t.id));
      setActiveTab((validIds.has(normalized) ? normalized : 'garden') as TabKey);
    }
  }, [initialTab, isOpen]);

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  const handleOpenQuickAdd = (type: QuickAddType = 'photo') => {
    soundEngine.playSparkle();
    setQuickAddType(type);
    setIsQuickAddOpen(true);
  };

  useEffect(() => {
    const unsub = authService.subscribeUser((u) => setCurrentUser(u));
    return unsub;
  }, []);

  // Warm Archive media cache silently on open so photo hydration stays fresh
  useEffect(() => {
    if (!isOpen) return;
    memoryArchiveService.prefetchArchiveCache();
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const onCloseRef = React.useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handleGoHome = () => {
    soundEngine.playSparkle();
    setPlannedDateDraft(null);
    if (typeof window !== 'undefined') {
      try {
        if (window.history.state?.gardenModal) {
          window.history.back();
          return;
        }
      } catch {}
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    onCloseRef.current();
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        if (activeTab !== 'garden') {
          setPlannedDateDraft(null);
          setActiveTab('garden');
        } else if (typeof window !== 'undefined' && window.history.state?.gardenModal) {
          setPlannedDateDraft(null);
          try {
            window.history.back();
          } catch {
            onCloseRef.current();
          }
        } else {
          setPlannedDateDraft(null);
          onCloseRef.current();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeTab]);

  // Phone Back Button & Browser History Handling (StrictMode-safe: never fire async history.back in cleanup)
  useEffect(() => {
    if (!isOpen) return;

    if (typeof window !== 'undefined') {
      try {
        if (!window.history.state?.gardenModal) {
          window.history.pushState({ gardenModal: true, tab: activeTab }, '');
        }
      } catch {}
    }

    const handlePopState = (e: PopStateEvent) => {
      if (!e.state || !e.state.gardenModal) {
        // Phone back button or explicit history.back() -> close modal cleanly
        setPlannedDateDraft(null);
        onCloseRef.current();
      } else if (e.state.tab) {
        if (e.state.tab !== 'time') {
          setPlannedDateDraft(null);
        }
        setActiveTab(e.state.tab);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSelectTab = (tab: TabKey) => {
    soundEngine.playSparkle();
    if (tab !== 'time') {
      setPlannedDateDraft(null);
    }
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      try {
        // Use replaceState to NEVER trap the user with endless history entries
        window.history.replaceState({ gardenModal: true, tab }, '');
      } catch {}
    }
  };

  const handlePlanDateFromShelf = (draft: PlannedDateDraft) => {
    setPlannedDateDraft(draft);
    handleSelectTab('time');
  };

  const handleGoBackToSanctuary = () => {
    soundEngine.playSparkle();
    setPlannedDateDraft(null);
    setActiveTab('garden');
    if (typeof window !== 'undefined') {
      try {
        window.history.replaceState({ gardenModal: true, tab: 'garden' }, '');
      } catch {}
    }
  };

  const handleRunSecurityAudit = async () => {
    setTestingAudit(true);
    soundEngine.playChime(587.33, 1.2, 0.08);
    try {
      const { runPrivacyAndSecurityAudit } = await import('../../utils/privacyTests');
      const results = await runPrivacyAndSecurityAudit();
      setAuditResults(results);
    } catch (e) {
      console.error(e);
    } finally {
      setTestingAudit(false);
    }
  };

  return (
    <div
      data-chapter-theme={accentTheme}
      className="fixed inset-0 z-modal flex flex-col bg-garden-canvas animate-fade-in overflow-hidden font-body"
      style={{
        zIndex: 1000,
        backgroundColor: isFirstLight ? '#060916' : isMoonlit ? '#040918' : '#090514',
      }}
    >
      <div
        className="relative w-full h-full flex flex-col min-h-0 overflow-hidden bg-garden-canvas"
        style={{
          minHeight: 0,
          backgroundColor: isFirstLight ? '#080c1f' : isMoonlit ? '#050b1e' : '#0b0518',
          background: isFirstLight
            ? 'radial-gradient(circle at 50% 8%, rgba(251, 191, 36, 0.15) 0%, transparent 48%), radial-gradient(circle at 12% 84%, rgba(217, 119, 6, 0.1) 0%, transparent 48%), linear-gradient(180deg, #0e132c 0%, #060917 100%)'
            : isMoonlit
            ? 'radial-gradient(circle at 50% 8%, rgba(56, 189, 248, 0.16) 0%, transparent 48%), radial-gradient(circle at 12% 84%, rgba(245, 158, 11, 0.12) 0%, transparent 48%), linear-gradient(180deg, #071026 0%, #040917 100%)'
            : 'radial-gradient(circle at 50% 10%, rgba(236, 72, 153, 0.14) 0%, transparent 48%), radial-gradient(circle at 12% 85%, rgba(168, 85, 247, 0.12) 0%, transparent 50%), linear-gradient(180deg, #130824 0%, #090414 100%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Floating Ambient Background Orbs */}
        <div className="garden-glow-orb-top" />
        <div className="garden-glow-orb-bottom" />

        {/* Top Header — Refined Obsidian Glass */}
        <header
          className={`relative z-40 px-3 sm:px-8 py-2.5 sm:py-3.5 border-b flex items-center justify-between gap-2 sm:gap-4 backdrop-blur-xl shrink-0 ${
            isFirstLight
              ? 'border-amber-300/20'
              : isMoonlit
              ? 'border-sky-400/20'
              : 'border-purple-400/15'
          }`}
          style={{
            backgroundColor: isFirstLight
              ? 'rgba(11, 15, 34, 0.94)'
              : isMoonlit
              ? 'rgba(6, 12, 30, 0.94)'
              : 'rgba(11, 6, 24, 0.94)',
          }}
        >
          {/* Logo & Brand Title */}
          <button
            type="button"
            onClick={handleGoHome}
            className="flex items-center gap-2 sm:gap-3 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer group transition-transform active:scale-95"
            title="Return to Home page"
          >
            <div
              className={`hidden sm:flex w-9 h-9 sm:w-10 sm:h-10 rounded-2xl items-center justify-center text-white shadow-md shrink-0 border border-white/20 group-hover:scale-105 transition-transform ${
                isFirstLight
                  ? 'bg-gradient-to-tr from-amber-600 via-amber-500 to-yellow-300 shadow-amber-500/25'
                  : isMoonlit
                  ? 'bg-gradient-to-tr from-sky-600 via-indigo-600 to-amber-400 shadow-sky-500/25'
                  : 'bg-gradient-to-tr from-pink-500 via-rose-500 to-purple-600 shadow-pink-500/25'
              }`}
            >
              {isFirstLight ? (
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 fill-white text-white" />
              ) : isMoonlit ? (
                <Moon className="w-4 h-4 sm:w-5 sm:h-5 fill-white text-white" />
              ) : (
                <Flower2 className="w-4 h-4 sm:w-5 sm:h-5 fill-white text-white" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl md:text-3xl text-white font-script tracking-wide flex items-center gap-1.5 truncate drop-shadow-[0_2px_10px_rgba(236,72,153,0.4)] group-hover:text-pink-100 transition-colors">
                <span>Perfect Time</span>
                <span className={`font-sans text-sm sm:text-base font-light ${isFirstLight || isMoonlit ? 'text-amber-300' : 'text-pink-300'}`}>
                  {isFirstLight ? '✨' : isMoonlit ? '🌙' : '♡'}
                </span>
              </h2>
              <p className={`text-[11px] sm:text-xs font-serif italic tracking-wide leading-none pt-0.5 ${
                isFirstLight ? 'text-amber-200/90' : isMoonlit ? 'text-sky-200/90' : 'text-pink-200/90'
              }`}>
                {isFirstLight
                  ? 'Chapter 3 • First Light 2027'
                  : isMoonlit
                  ? 'Chapter 2 • Moonlit Shoreline'
                  : 'Together... always'}
              </p>
            </div>
          </button>

          {/* Right Header Area */}
          <div
            className="flex items-center gap-2.5 sm:gap-3.5 shrink-0 pr-1"
            style={{ display: 'flex', alignItems: 'center', alignSelf: 'center' }}
          >
            {/* Quick Add Studio Launcher Button */}
            {activeTab === 'garden' && (
              <button
                onClick={() => handleOpenQuickAdd('photo')}
                className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-white font-semibold text-xs shadow-md hover:scale-105 active:scale-95 transition-all border border-white/20 shrink-0"
                style={{
                  background: isFirstLight
                    ? 'linear-gradient(90deg, #d97706, #f59e0b)'
                    : isMoonlit
                    ? 'linear-gradient(90deg, #0284c7, #d97706)'
                    : 'linear-gradient(90deg, #ec4899, #9333ea)',
                }}
                aria-label="Add to Our Garden"
                title="Add photos, suggest a date, upload audio/book, write letter"
              >
                <Sparkles className="w-3.5 h-3.5 fill-white text-white" />
                <span>Add to Garden</span>
              </button>
            )}

            {/* Notification Bell Dropdown */}
            <GardenNotificationBell
              currentUser={currentUser}
              onSelectTab={(tab) => {
                if (
                  tab === 'secret-santa' ||
                  tab === 'shoreline-bottle' ||
                  tab === 'ch2-passes' ||
                  tab === 'first-light-plans' ||
                  tab === 'first-light-voices' ||
                  tab === 'first-light-universe' ||
                  tab === 'first-light-games'
                ) {
                  onNavigateSection?.(tab);
                  return;
                }
                handleSelectTab(tab);
              }}
            />

            {/* Partner Avatar */}
            <UserSwitcher currentUser={currentUser} compact={true} />
          </div>
        </header>

        {/* Feature Tab Navigation Bar — Desktop / Tablet Bar */}
        <nav
          className={`relative z-10 px-3 sm:px-8 py-2 sm:py-2.5 border-b hidden sm:flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none shrink-0 ${
            isFirstLight
              ? 'border-amber-300/15 bg-[#0a0e22]/85'
              : isMoonlit
              ? 'border-sky-400/15 bg-[#050b1e]/85'
              : 'border-purple-400/10 bg-[#090514]/80'
          }`}
          style={{ WebkitOverflowScrolling: 'touch' }}
          aria-label="Garden feature sections"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => handleSelectTab(tab.id)}
                className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all duration-200 shrink-0 focus-visible:ring-2 focus-visible:ring-pink-400/50 outline-none ${
                  isActive ? 'nav-tab-active' : 'nav-tab-inactive'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    isActive
                      ? isFirstLight || isMoonlit
                        ? 'text-amber-300'
                        : 'text-pink-300'
                      : isFirstLight
                      ? 'text-amber-200/70'
                      : isMoonlit
                      ? 'text-sky-200/70'
                      : 'text-purple-300/70'
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Tab Content Canvas */}
        <main
          ref={mainScrollRef}
          className={`relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3.5 sm:px-8 lg:px-10 py-5 sm:py-8 space-y-6 sm:space-y-8 mx-auto w-full ${
            activeTab === 'garden' ? 'max-w-7xl' : 'max-w-6xl'
          }`}
          style={{
            minHeight: 0,
            paddingBottom: 'calc(130px + env(safe-area-inset-bottom, 24px))',
          }}
        >
          {/* Quick Back to Sanctuary Bar */}
          {activeTab !== 'garden' && (
            <div className="flex items-center justify-between pb-2.5 border-b border-purple-400/15 gap-2">
              <button
                onClick={handleGoBackToSanctuary}
                className="inline-flex items-center gap-2 rounded-full border border-pink-400/35 text-pink-200 text-xs font-medium backdrop-blur-md transition-all hover:scale-105 active:scale-95 shadow-sm shrink-0"
                style={{
                  padding: '7px 14px',
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <ArrowLeft className="w-3.5 h-3.5 text-pink-300" />
                <span>Back to Sanctuary</span>
              </button>
            </div>
          )}

          <GardenErrorBoundary
            level="section"
            resetKey={activeTab}
            sectionLabel={TABS.find((t) => t.id === activeTab)?.label || 'Garden space'}
          >
            {activeTab === 'garden' && (
              <GardenDashboardOverview
                onSelectTab={(tab: TabKey) => handleSelectTab(tab)}
                currentUser={currentUser}
                onOpenAddStudio={handleOpenQuickAdd}
                accentTheme={accentTheme}
              />
            )}

            {activeTab === 'letters' && <LettersSection />}
            {activeTab === 'sound' && <SoundGardenSection />}
            {activeTab === 'shelf' && <ExchangeShelfSection onPlanDate={handlePlanDateFromShelf} />}
            {activeTab === 'archive' && (
              <LittleArchiveSection
                activeChapterId={activeChapterId}
                activeChapterLabel={activeChapterLabel}
              />
            )}
            {activeTab === 'petals' && <PetalNotesSpace />}
            {activeTab === 'time' && (
              <OurTimeSection
                pendingDraft={plannedDateDraft}
                onDraftConsumed={() => setPlannedDateDraft(null)}
              />
            )}
            {activeTab === 'questions' && <LittleQuestionsSection />}
            {activeTab === 'capsule' && <TimeCapsuleSection />}
            {activeTab === 'moods' && <MoodGardenSection />}
            {activeTab === 'world' && <WorldAroundUsSection />}
            {activeTab === 'more' && (
              <MoreGardenSection
                currentUser={currentUser}
                onSelectTab={(tab: TabKey) => handleSelectTab(tab)}
                onJumpToHome={handleGoHome}
              />
            )}
          </GardenErrorBoundary>

          {/* Privacy & Security Audit Tab */}
          {activeTab === 'security' && (
            <div className="space-y-6 max-w-2xl mx-auto py-6 animate-fade-in">
              <div className="text-center space-y-3">
                <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-tr from-emerald-500/20 via-teal-500/20 to-lavender-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shadow-xl shadow-emerald-500/10">
                  <ShieldCheck className="w-8 h-8" />
                </div>
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-widest text-emerald-300">
                    Live Security Protocol
                  </span>
                  <h3 className="font-serif text-2xl sm:text-3xl font-bold text-white mt-1">
                    Row Level Security & Privacy Verification
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-300/90 max-w-lg mx-auto font-light leading-relaxed">
                  Verify cryptographic user isolation, private draft concealment, author-controlled deletions, and server-enforced time capsule release dates.
                </p>

                <div className="pt-2">
                  <button
                    onClick={handleRunSecurityAudit}
                    disabled={testingAudit}
                    className="inline-flex items-center gap-2 px-7 py-3 rounded-full text-white text-xs font-semibold uppercase tracking-wider shadow-lg hover:scale-105 active:scale-95 transition-all disabled:opacity-50 border border-white/20"
                    style={{ background: 'linear-gradient(90deg, #10b981, #0d9488)' }}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{testingAudit ? 'Executing Verification...' : 'Run Automated Security Test'}</span>
                  </button>
                </div>
              </div>

              {auditResults && (
                <div className="space-y-3.5 pt-4 animate-scale-up">
                  {auditResults.map((res, i) => (
                    <div
                      key={i}
                      className={`p-4 sm:p-5 rounded-2xl border flex items-start gap-3.5 backdrop-blur-md transition-all ${
                        res.passed
                          ? 'glass-mint-card text-emerald-100'
                          : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                      }`}
                    >
                      <div className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 shrink-0 mt-0.5">
                        {res.passed ? <CheckCircle2 className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                            {res.name}
                          </h4>
                          <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shrink-0">
                            {res.passed ? 'PASSED (RLS Active)' : 'FAILED'}
                          </span>
                        </div>
                        <p className="text-xs font-light mt-1 text-slate-300 leading-relaxed">
                          {res.details}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>

        {/* Mobile Fixed Bottom Navigation Bar */}
        <MobileBottomNav
          currentView={activeTab}
          isGardenOpen={true}
          accentTheme={accentTheme}
          onNavigate={(target) => {
            if (target === 'home') {
              handleGoHome();
            } else if (target === 'garden') {
              handleSelectTab('garden');
            } else if (target === 'music') {
              handleSelectTab('sound');
            } else if (target === 'archive') {
              handleSelectTab('archive');
            } else if (target === 'more') {
              handleSelectTab('more');
            } else {
              handleSelectTab(target as TabKey);
            }
          }}
        />
      </div>

      {/* Global Quick Add Studio Modal */}
      {isQuickAddOpen && (
        <QuickAddStudioModal
          isOpen={isQuickAddOpen}
          initialType={quickAddType}
          onClose={() => setIsQuickAddOpen(false)}
          onSuccess={(type: QuickAddType) => {
            if (type === 'photo') setActiveTab('archive');
            else if (type === 'date') setActiveTab('time');
            else if (type === 'song') setActiveTab('sound');
            else if (type === 'book') setActiveTab('shelf');
            else if (type === 'letter') setActiveTab('letters');
          }}
        />
      )}
    </div>
  );
};
