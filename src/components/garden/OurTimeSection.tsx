import React, { useState, useEffect, useMemo } from 'react';
import {
  CalendarDays,
  Plus,
  Trash2,
  Edit3,
  X,
  Sparkles,
  MapPin,
  Clock,
  Bell,
  CalendarPlus,
  Gift,
  CheckCircle2,
} from 'lucide-react';
import { hangoutService, authService } from '../../services/gardenService';
import {
  getUpcomingCelebrations,
  type UpcomingCelebration,
} from '../../services/celebrationService';
import type { HangoutEntry, HangoutStatus, UserProfile } from '../../types/garden';
import { soundEngine } from '../../utils/audio';
import {
  parseHangoutDate,
  getHangoutTimingState,
  formatGoogleCalendarDateRange,
} from '../../utils/dateParser';
import { GardenHeartButton } from './GardenHeartButton';
import { KeepsakeLockBadge } from './KeepsakeLockBadge';
import { getKeepsakeLockStatus } from '../../utils/keepsakeLock';
import { useChapterOwnership } from '../../hooks/useChapterOwnership';
import { filterItemsForChapter, resolveItemChapterId } from '../../utils/chapterOwnership';
import { ChapterItemBadges, ChapterScopeBar, ChapterTargetSelect } from './ChapterOwnershipControls';
import styles from './OurTimeSection.module.css';

const STATUS_MAP: Record<HangoutStatus, { label: string; icon: string; badge: string }> = {
  proposed: {
    label: 'Proposed',
    icon: '💡',
    badge: 'bg-amber-500/25 border-amber-400/50 text-amber-200',
  },
  interested: {
    label: 'Interested!',
    icon: '🙋‍♀️',
    badge: 'bg-sky-500/25 border-sky-400/50 text-sky-200',
  },
  confirmed: {
    label: 'Confirmed',
    icon: '✨',
    badge: 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200 shadow-sm shadow-emerald-500/20',
  },
  completed: {
    label: 'Completed',
    icon: '💖',
    badge: 'bg-purple-500/25 border-purple-400/50 text-purple-200',
  },
  declined: {
    label: 'Maybe Later',
    icon: '☕',
    badge: 'bg-white/10 border-white/20 text-slate-300',
  },
};

export interface PlannedDateDraft {
  id: string;
  title: string;
  description?: string;
  location?: string;
  sourceLabel?: string;
}

interface OurTimeSectionProps {
  pendingDraft?: PlannedDateDraft | null;
  onDraftConsumed?: () => void;
  activeChapterId?: string;
  activeChapterLabel?: string;
}

export const OurTimeSection: React.FC<OurTimeSectionProps> = ({
  pendingDraft = null,
  onDraftConsumed,
  activeChapterId = 'birthday-2026',
  activeChapterLabel = 'Ch.1',
}) => {
  const [plans, setPlans] = useState<HangoutEntry[]>(() => hangoutService.getCachedHangouts());
  const [, setLoading] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<UserProfile>(authService.getCurrentUser());
  const { shares, ownershipMap, allChapters, assignChapter, shareToChapter, unshareFromChapter } =
    useChapterOwnership();
  const [chapterScope, setChapterScope] = useState<'chapter' | 'all'>('chapter');
  const [targetChapterOverride, setTargetChapterOverride] = useState<string | null>(null);
  const effectiveTargetChapterId = targetChapterOverride || activeChapterId;

  // Filter state
  const [activeFilter, setActiveFilter] = useState<'all' | HangoutStatus>('all');

  // Modal states
  const [isAdding, setIsAdding] = useState<boolean>(() => Boolean(pendingDraft));
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<HangoutEntry | null>(null);
  const [draftSourceLabel, setDraftSourceLabel] = useState<string | null>(
    () => pendingDraft?.sourceLabel || null
  );

  // Form
  const [title, setTitle] = useState<string>(() => pendingDraft?.title || '');
  const [description, setDescription] = useState<string>(() => pendingDraft?.description || '');
  const [proposedDate, setProposedDate] = useState<string>('');
  const [location, setLocation] = useState<string>(() => pendingDraft?.location || '');
  const [reminderEnabled, setReminderEnabled] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  const partner = authService.getPartner();

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const loadPlans = async () => {
    try {
      const list = await hangoutService.getHangouts();
      setPlans(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
    const unsubscribe = authService.subscribeUser((u) => {
      setCurrentUser(u);
      loadPlans();
    });
    return unsubscribe;
  }, []);

  const handleCloseFormModal = () => {
    setIsAdding(false);
    setEditingPlanId(null);
    setDraftSourceLabel(null);
    setErrorMsg(null);
    onDraftConsumed?.();
  };

  const handleOpenAdd = () => {
    soundEngine.playSparkle();
    setEditingPlanId(null);
    setDraftSourceLabel(null);
    setTitle('');
    setDescription('');
    setProposedDate('');
    setLocation('');
    setReminderEnabled(true);
    setTargetChapterOverride(null);
    setErrorMsg(null);
    onDraftConsumed?.();
    setIsAdding(true);
  };

  const celebrations = useMemo(() => getUpcomingCelebrations(now), [now]);

  const handlePlanCelebration = (c: UpcomingCelebration) => {
    soundEngine.playSparkle();
    setEditingPlanId(null);
    setDraftSourceLabel(null);
    setTitle(`${c.title} Date 🌹`);
    setDescription(`Special celebration for ${c.title}! ${c.subtitle}`);
    setProposedDate(`${c.formattedDate}, ${c.targetDate.getFullYear()} 6:00 PM`);
    setLocation('');
    setReminderEnabled(true);
    setErrorMsg(null);
    onDraftConsumed?.();
    setIsAdding(true);
  };

  const handleEditPlan = (plan: HangoutEntry) => {
    if (plan.suggestedBy !== currentUser.id) return;
    const lock = getKeepsakeLockStatus({
      id: plan.id,
      createdAt: plan.createdAt,
      isShared: true,
    });
    if (lock.isLocked) {
      window.alert('This date plan has been established for over 30 minutes and is permanently kept.');
      return;
    }

    soundEngine.playSparkle();
    setEditingPlanId(plan.id);
    setTitle(plan.title || '');
    setDescription(plan.description || '');
    setProposedDate(plan.proposedDate || '');
    setLocation(plan.location || '');
    setReminderEnabled(plan.reminderEnabled !== false);
    setTargetChapterOverride(resolveItemChapterId(plan, ownershipMap));
    setErrorMsg(null);
    setSelectedPlan(null);
    setIsAdding(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please specify an activity or place.');
      return;
    }

    try {
      if (editingPlanId) {
        await hangoutService.updateHangout(editingPlanId, {
          title,
          description,
          proposedDate,
          location,
        });
        await assignChapter('hangout', editingPlanId, effectiveTargetChapterId);
        soundEngine.playChime(587.33, 1.2, 0.08);
        setEditingPlanId(null);
        setTargetChapterOverride(null);
        setIsAdding(false);
        await loadPlans();
        window.dispatchEvent(new Event('garden-hangouts-updated'));
        return;
      }

      const created = await hangoutService.addHangout({
        title,
        description,
        proposedDate,
        location,
        reminderEnabled,
      });
      await assignChapter('hangout', created.id, effectiveTargetChapterId);

      soundEngine.playChime(587.33, 1.2, 0.08);
      setTargetChapterOverride(null);
      setIsAdding(false);
      setDraftSourceLabel(null);
      onDraftConsumed?.();
      await loadPlans();
      window.dispatchEvent(new Event('garden-hangouts-updated'));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save suggestion.');
    }
  };

  const handleStatusChange = async (id: string, newStatus: HangoutStatus) => {
    soundEngine.playSparkle();
    await hangoutService.updateHangoutStatus(id, newStatus);
    await loadPlans();
    if (selectedPlan && selectedPlan.id === id) {
      setSelectedPlan({ ...selectedPlan, status: newStatus });
    }
    window.dispatchEvent(new Event('garden-hangouts-updated'));
  };

  const handleDelete = async (plan: HangoutEntry) => {
    if (plan.suggestedBy !== currentUser.id) return;
    if (window.confirm(`Delete activity suggestion "${plan.title}"?`)) {
      try {
        await hangoutService.deleteHangout(plan.id);
        setSelectedPlan(null);
        await loadPlans();
        window.dispatchEvent(new Event('garden-hangouts-updated'));
      } catch (err: any) {
        window.alert(err?.message || 'Could not remove date plan.');
      }
    }
  };

  // Google Calendar Link generator (includes exact &dates= window when parseable)
  const getGoogleCalendarUrl = (plan: HangoutEntry) => {
    const text = encodeURIComponent(`Date with ${partner.displayName}: ${plan.title}`);
    const details = encodeURIComponent(
      `${plan.description || ''}\n\nPlanned in Our Garden Sanctuary ♡`
    );
    const loc = encodeURIComponent(plan.location || '');
    const parsedStart = parseHangoutDate(plan.proposedDate, now, {
      title: plan.title,
      createdAt: plan.createdAt,
    });
    const datesParam = parsedStart ? `&dates=${formatGoogleCalendarDateRange(parsedStart)}` : '';
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}${datesParam}&details=${details}&location=${loc}`;
  };

  const formatTimingLabel = (plan: HangoutEntry): { text: string; phase: string } | null => {
    const state = getHangoutTimingState(plan.proposedDate, now, {
      title: plan.title,
      createdAt: plan.createdAt,
    });
    if (state.phase === 'happening_now') {
      return { text: '🎉 Today!', phase: state.phase };
    }
    if (state.phase === 'upcoming' && state.diffMs > 0) {
      const totalHours = Math.floor(state.diffMs / (1000 * 60 * 60));
      const days = Math.floor(totalHours / 24);
      const hours = totalHours % 24;
      const label = days > 0 ? `in ${days}d ${hours}h` : hours > 0 ? `in ${hours}h` : 'in < 1h';
      return { text: `⏳ ${label}`, phase: state.phase };
    }
    if (state.phase === 'past') {
      return { text: 'Passed', phase: state.phase };
    }
    return null;
  };

  // Spotlight prioritizes active arrived dates -> upcoming dates -> unscheduled ideas
  const spotlightEntry = useMemo(() => {
    const active = plans.filter((p) => p.status === 'confirmed' || p.status === 'proposed');
    const evaluated = active.map((plan) => ({
      plan,
      timing: getHangoutTimingState(plan.proposedDate, now, {
        title: plan.title,
        createdAt: plan.createdAt,
      }),
    }));
    const arrived = evaluated
      .filter((e) => e.timing.phase === 'happening_now')
      .sort((a, b) => (a.timing.targetDate?.getTime() || 0) - (b.timing.targetDate?.getTime() || 0));
    if (arrived.length > 0) return arrived[0];

    const upcoming = evaluated
      .filter((e) => e.timing.phase === 'upcoming' && e.timing.targetDate !== null)
      .sort((a, b) => a.timing.targetDate!.getTime() - b.timing.targetDate!.getTime());
    if (upcoming.length > 0) return upcoming[0];

    return evaluated.find((e) => e.timing.phase === 'unscheduled') || null;
  }, [plans, now]);

  const upcomingDate = spotlightEntry?.plan || null;
  const upcomingPhase = spotlightEntry?.timing.phase || null;

  const chapterPlans = filterItemsForChapter(
    plans,
    activeChapterId,
    shares,
    'hangout',
    ownershipMap,
    'chapter'
  );
  const scopedPlans = filterItemsForChapter(
    plans,
    activeChapterId,
    shares,
    'hangout',
    ownershipMap,
    chapterScope
  );

  const filteredPlans = scopedPlans.filter(({ item: p }) => {
    if (activeFilter === 'all') return true;
    return p.status === activeFilter;
  });

  return (
    <div className={styles.ourTimeSection}>
      {/* 1. Panoramic Themed Hero Banner */}
      <section className={styles.heroBanner}>
        <div className={styles.heroAmbientBg} />
        <div className={styles.heroRadialGlow} />

        <div className={styles.heroContent}>
          {/* Left Decorative Artwork & Details */}
          <div className={styles.heroLeft}>
            <div className={styles.heroArtwork}>
              <img
                src="/assets/garden/card_time.jpg"
                alt="Our Time Calendar"
              />
              <div className={styles.heroArtworkOverlay}>
                <CalendarDays className="w-7 h-7 sm:w-8 sm:h-8" />
              </div>
            </div>

            <div className={styles.heroText}>
              <div className={styles.heroTag}>
                <span>〰️ Our Time Planning</span>
                <span>✦</span>
              </div>

              <h2 className={styles.heroTitle}>
                <span>Our Time</span>
                <span className={styles.heroTitleHeart}>♡</span>
              </h2>

              <p className={styles.heroSubtitle}>
                Hangout ideas, date nights, and sweet adventures with zero pressure.
              </p>

              <div className={styles.heroSubmeta}>
                Plan • Remind • Experience • Cherish
              </div>
            </div>
          </div>

          {/* Right Action Button Inside Hero Banner */}
          <div className={styles.heroRightBtnWrapper}>
            <button
              type="button"
              onClick={handleOpenAdd}
              className={styles.heroRightActionBtn}
            >
              <CalendarDays className="w-4 h-4 text-white" />
              <span>Suggest a Date or Hangout 📅</span>
            </button>
          </div>
        </div>
      </section>

      {/* Spotlight: Next Upcoming Date or Arrived Alert */}
      {upcomingDate && (
        <div className={styles.spotlightCard}>
          <div className={styles.spotlightLeft}>
            <div className={styles.spotlightIcon}>
              <Sparkles className="w-5 h-5 animate-spin" />
            </div>
            <div className={styles.spotlightMeta}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{
                  fontSize: '10px',
                  fontFamily: 'ui-monospace, monospace',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: upcomingPhase === 'happening_now' ? '#fde68a' : 'var(--tim-teal-light)',
                  fontWeight: 'bold',
                }}>
                  {upcomingPhase === 'happening_now'
                    ? upcomingDate.status === 'confirmed'
                      ? 'Happening Today • It’s Date Time! 🎉'
                      : 'Tentative Idea • Noted for Today'
                    : upcomingDate.status === 'confirmed'
                    ? 'Confirmed Plan ✨'
                    : 'Tentative Garden Idea ✨'}
                </span>
                <span style={{ fontSize: '12px' }}>{STATUS_MAP[upcomingDate.status]?.icon}</span>
              </div>
              <h4 className={styles.spotlightTitle}>
                {upcomingDate.title}
              </h4>
              <p className={styles.spotlightSub}>
                {upcomingDate.proposedDate
                  ? `${upcomingDate.status === 'confirmed' ? 'Scheduled for:' : 'Tentatively noted for:'} ${upcomingDate.proposedDate}`
                  : 'Idea in planning'}
                {upcomingDate.location ? ` • ${upcomingDate.location}` : ''}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {upcomingPhase === 'happening_now' && (
              <button
                type="button"
                onClick={() => handleStatusChange(upcomingDate.id, 'completed')}
                className={styles.calendarLinkBtn}
                style={{ cursor: 'pointer' }}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                <span>Mark Completed 💖</span>
              </button>
            )}
            <a
              href={getGoogleCalendarUrl(upcomingDate)}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.calendarLinkBtn}
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>Add to Phone Calendar</span>
            </a>
          </div>
        </div>
      )}

      {/* Special Celebrations & Birthdays Radar */}
      <div className={styles.celebrationsPanel}>
        <div className={styles.celebrationsHeader}>
          <div className="flex items-center gap-2 min-w-0">
            <div className={styles.celebrationsIconBox}>
              <Gift className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif text-sm font-bold text-white flex items-center gap-1.5">
                <span>Upcoming Birthdays & Special Days</span>
                <span className="text-pink-300">🎂 ✨</span>
              </h3>
              <p className="text-[11px] text-pink-200/80 font-serif italic">
                Never miss a celebration for each other ♡
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono text-purple-200 px-2 py-0.5 rounded-full bg-white/5 border border-white/10 shrink-0">
            {celebrations.length} Occasions
          </span>
        </div>

        <div className={styles.celebrationsGrid}>
          {celebrations.map((c) => (
            <div
              key={c.id}
              className={styles.celebrationRow}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-base">{c.emoji}</span>
                  <h4 className="text-xs font-bold text-white truncate">{c.title}</h4>
                </div>
                <div className="flex items-center gap-2 mt-1 text-[11px] text-pink-200/80">
                  <span className="font-semibold text-pink-300">{c.formattedDate}</span>
                  <span className="opacity-40">•</span>
                  <span className="font-mono text-purple-200">
                    {c.isToday ? 'Today! 🎉' : `in ${c.daysUntil} days`}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handlePlanCelebration(c)}
                className={styles.planDateBtn}
                title={`Plan a date for ${c.title}`}
              >
                + Plan Date
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Filter Row */}
      <div className={styles.filterRow}>
        <button
          type="button"
          onClick={() => {
            soundEngine.playSparkle();
            setActiveFilter('all');
          }}
          className={`${styles.filterPill} ${
            activeFilter === 'all' ? styles.filterPillActive : ''
          }`}
        >
          All Dates & Ideas
        </button>
        {(['proposed', 'interested', 'confirmed', 'completed'] as HangoutStatus[]).map((statusKey) => {
          const st = STATUS_MAP[statusKey];
          return (
            <button
              key={statusKey}
              type="button"
              onClick={() => {
                soundEngine.playSparkle();
                setActiveFilter(statusKey);
              }}
              className={`${styles.filterPill} ${
                activeFilter === statusKey ? styles.filterPillActive : ''
              }`}
            >
              <span>{st.icon}</span>
              <span>{st.label}</span>
            </button>
          );
        })}
      </div>

      {/* 2. Hangout Ideas Grid */}
      <ChapterScopeBar
        scope={chapterScope}
        onScopeChange={setChapterScope}
        activeChapterLabel={activeChapterLabel}
        itemCount={chapterPlans.length}
        totalCount={plans.length}
      />

      {filteredPlans.length === 0 ? (
        <div className={styles.emptyStateCard}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '20px',
            background: 'rgba(20, 184, 166, 0.16)',
            border: '1px solid var(--tim-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--tim-teal-light)',
          }}>
            <CalendarDays className="w-6 h-6 animate-pulse" />
          </div>
          <h4 style={{ fontFamily: '"Playfair Display", Georgia, serif', fontSize: '1.5rem', color: '#ffffff', margin: 0 }}>
            No plans in this view yet
          </h4>
          <p style={{ fontSize: '0.85rem', color: 'var(--tim-muted)', margin: 0, maxWidth: '440px', lineHeight: 1.6 }}>
            Suggest spontaneous hangouts, dinner runs, or weekend dates with zero pressure.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className={styles.heroTriggerBtn}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Propose an Idea 🌷</span>
          </button>
        </div>
      ) : (
        <div className={styles.plansGrid}>
          {filteredPlans.map((scoped) => {
            const plan = scoped.item;
            const isSuggestedByMe = plan.suggestedBy === currentUser.id;
            const statusInfo = STATUS_MAP[plan.status] || STATUS_MAP.proposed;
            const timingTag =
              plan.status !== 'completed' && plan.status !== 'declined'
                ? formatTimingLabel(plan)
                : null;

            return (
              <div key={plan.id} className={styles.planCard}>
                {/* Upper Details */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className={styles.planHeaderRow}>
                    <h3
                      onClick={() => setSelectedPlan(plan)}
                      className={styles.planTitle}
                    >
                      {plan.title}
                    </h3>

                    <span className={`${styles.statusBadge} ${statusInfo.badge}`}>
                      <span>{statusInfo.icon}</span>
                      <span>{statusInfo.label}</span>
                    </span>
                  </div>

                  {/* Proposed Date & Location */}
                  <div className={styles.metaRow}>
                    {plan.proposedDate && (
                      <span className={styles.metaItem}>
                        <Clock className="w-3.5 h-3.5 text-teal-400" />
                        <span>{plan.proposedDate}</span>
                      </span>
                    )}
                    {timingTag && (
                      <span
                        className={styles.reminderTag}
                        style={
                          timingTag.phase === 'happening_now'
                            ? { borderColor: 'rgba(251, 191, 36, 0.5)', color: '#fde68a', background: 'rgba(245, 158, 11, 0.16)' }
                            : timingTag.phase === 'past'
                            ? { borderColor: 'rgba(245, 158, 11, 0.3)', color: '#fcd34d', background: 'rgba(120, 53, 15, 0.25)' }
                            : undefined
                        }
                      >
                        <span>{timingTag.text}</span>
                      </span>
                    )}
                    {plan.location && (
                      <span className={styles.metaItem}>
                        <MapPin className="w-3.5 h-3.5 text-teal-400" />
                        <span>{plan.location}</span>
                      </span>
                    )}
                    {plan.reminderEnabled && (
                      <span className={styles.reminderTag}>
                        <Bell className="w-3 h-3" />
                        <span>Reminders On</span>
                      </span>
                    )}
                  </div>

                  {plan.description && (
                    <p className={styles.planDesc}>
                      “{plan.description}” ♡
                    </p>
                  )}

                  <ChapterItemBadges
                    entityType="hangout"
                    entityId={plan.id}
                    ownerChapterId={scoped.ownerChapterId}
                    isSharedReference={scoped.isSharedReference}
                    sharedInChapterIds={scoped.sharedInChapterIds}
                    activeChapterId={activeChapterId}
                    chapters={allChapters}
                    onShareToChapter={shareToChapter}
                    onUnshareFromChapter={unshareFromChapter}
                  />
                </div>

                {/* Footer Row */}
                <div className={styles.planFooter}>
                  <div className={styles.authorRow}>
                    <span className={styles.authorAvatar}>
                      👤
                    </span>
                    <span className={styles.authorName}>
                      By: {isSuggestedByMe ? 'You' : plan.suggestedByName || partner.displayName}
                    </span>
                  </div>

                  <div className={styles.cardActionBtns}>
                    <GardenHeartButton
                      kind="date"
                      itemId={plan.id}
                      title={plan.title}
                      targetTab="time"
                    />

                    <a
                      href={getGoogleCalendarUrl(plan)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.calIconBtn}
                      title="Add to Google Calendar"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                    </a>

                    <button
                      type="button"
                      onClick={() => setSelectedPlan(plan)}
                      className={styles.detailsBtn}
                    >
                      <span>Details & Status</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. Details Modal */}
      {selectedPlan && (
        <div
          className={styles.modalBackdrop}
          onClick={() => setSelectedPlan(null)}
        >
          <div
            className={styles.modalCard}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalHeaderLeft}>
                <CalendarDays className="w-4 h-4 text-teal-300" />
                <span style={{ fontSize: '11px', fontFamily: 'ui-monospace, monospace', textTransform: 'uppercase', color: 'var(--tim-teal-light)' }}>
                  Date & Adventure Details
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className={styles.modalCloseBtn}
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <h3 style={{ fontFamily: '"Playfair Display", Georgia, serif', fontSize: '1.4rem', fontWeight: 700, color: '#ffffff', margin: 0 }}>
                  {selectedPlan.title}
                </h3>
                <span
                  className={`${styles.statusBadge} ${STATUS_MAP[selectedPlan.status]?.badge || ''}`}
                >
                  <span>{STATUS_MAP[selectedPlan.status]?.icon}</span>
                  <span>{STATUS_MAP[selectedPlan.status]?.label}</span>
                </span>
              </div>

              {selectedPlan.proposedDate && (
                <div style={{ fontSize: '12px', fontFamily: 'ui-monospace, monospace', color: 'var(--tim-teal-light)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Clock className="w-3.5 h-3.5" />
                  <span>Proposed for: {selectedPlan.proposedDate}</span>
                </div>
              )}

              {selectedPlan.location && (
                <div style={{ fontSize: '12px', fontFamily: 'ui-monospace, monospace', color: 'var(--tim-teal-light)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Location: {selectedPlan.location}</span>
                </div>
              )}

              {selectedPlan.description && (
                <div style={{
                  padding: '14px 16px',
                  borderRadius: '16px',
                  background: 'rgba(20, 184, 166, 0.12)',
                  border: '1px solid var(--tim-border)',
                }}>
                  <div style={{ fontSize: '10px', fontFamily: 'ui-monospace, monospace', textTransform: 'uppercase', color: 'var(--tim-teal-light)', opacity: 0.8, marginBottom: '4px' }}>
                    Vibe & Thoughts
                  </div>
                  <p style={{ fontFamily: '"Playfair Display", Georgia, serif', fontStyle: 'italic', fontSize: '0.95rem', color: '#fff0f9', margin: 0, lineHeight: 1.6 }}>
                    “{selectedPlan.description}” ♡
                  </p>
                </div>
              )}

              {/* Status Update Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '4px' }}>
                <label style={{ fontSize: '11px', fontFamily: 'ui-monospace, monospace', textTransform: 'uppercase', color: 'var(--tim-teal-light)', fontWeight: 600 }}>
                  Change Response
                </label>
                <div className={styles.statusChangeGrid}>
                  {(['interested', 'confirmed', 'completed'] as HangoutStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleStatusChange(selectedPlan.id, st)}
                      className={`${styles.statusChoiceBtn} ${
                        selectedPlan.status === st ? styles.statusChoiceActive : ''
                      }`}
                    >
                      {st === 'interested' && '🙋‍♀️ Interested'}
                      {st === 'confirmed' && '✨ Confirmed'}
                      {st === 'completed' && '💖 Done'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div style={{
              paddingTop: '16px',
              borderTop: '1px solid rgba(20, 184, 166, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
            }}>
              {(() => {
                const isAuthor = selectedPlan.suggestedBy === currentUser.id;
                const lock = getKeepsakeLockStatus({
                  id: selectedPlan.id,
                  createdAt: selectedPlan.createdAt,
                  isShared: true,
                });
                return (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {isAuthor && !lock.isLocked ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleEditPlan(selectedPlan)}
                          style={{
                            padding: '8px 14px',
                            borderRadius: '12px',
                            background: 'rgba(245, 158, 11, 0.18)',
                            border: '1px solid rgba(251, 191, 36, 0.42)',
                            color: '#fde68a',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(selectedPlan)}
                          style={{
                            padding: '8px 16px',
                            borderRadius: '12px',
                            background: 'rgba(244, 63, 94, 0.18)',
                            border: '1px solid rgba(244, 63, 94, 0.4)',
                            color: '#fda4af',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove Idea</span>
                        </button>
                      </>
                    ) : !isAuthor ? (
                      <span style={{ fontSize: '12px', fontFamily: 'ui-monospace, monospace', color: 'var(--tim-muted)' }}>
                        Suggested by {selectedPlan.suggestedByName || partner.displayName}
                      </span>
                    ) : null}

                    <KeepsakeLockBadge
                      id={selectedPlan.id}
                      createdAt={selectedPlan.createdAt}
                      isShared={true}
                      isAuthor={isAuthor}
                      compact
                    />
                  </div>
                );
              })()}

              <GardenHeartButton
                kind="date"
                itemId={selectedPlan.id}
                title={selectedPlan.title}
                targetTab="time"
              />

              <a
                href={getGoogleCalendarUrl(selectedPlan)}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.calendarLinkBtn}
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>Save to Calendar</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* 4. Add Date Suggestion Form */}
      {isAdding && (
        <div
          className={styles.modalBackdrop}
          onClick={handleCloseFormModal}
        >
          <div
            className={styles.modalCard}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalHeaderLeft}>
                <span style={{
                  padding: '8px',
                  borderRadius: '12px',
                  background: 'rgba(20, 184, 166, 0.2)',
                  border: '1px solid var(--tim-border)',
                  color: 'var(--tim-teal-light)',
                  display: 'flex',
                }}>
                  <CalendarDays className="w-4 h-4" />
                </span>
                <div>
                  <h4 style={{ fontFamily: '"Playfair Display", Georgia, serif', fontSize: '1.25rem', fontWeight: 700, color: '#ffffff', margin: 0 }}>
                    {editingPlanId ? 'Edit Date Idea' : 'Plan an Adventure or Date'}
                  </h4>
                  <p style={{ fontSize: '11px', fontFamily: 'ui-monospace, monospace', textTransform: 'uppercase', color: 'var(--tim-teal-light)', opacity: 0.8, margin: '2px 0 0 0' }}>
                    {editingPlanId
                      ? 'Editable within your 30-minute window'
                      : draftSourceLabel
                        ? `Pre-filled from ${draftSourceLabel} ✨`
                        : 'Suggest a cozy date, dinner, or road trip'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseFormModal}
                className={styles.modalCloseBtn}
                aria-label="Cancel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  <span>Activity or Date Idea *</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Sunset walk & gelato, or weekend road trip"
                  className={styles.formInput}
                />
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>
                    <span>Proposed Date or Timing</span>
                  </label>
                  <input
                    type="text"
                    value={proposedDate}
                    onChange={(e) => setProposedDate(e.target.value)}
                    placeholder="e.g. Tomorrow 6:00 PM or 2026-12-05 19:00"
                    className={styles.formInput}
                  />
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                    <input
                      type="datetime-local"
                      aria-label="Pick exact date and time"
                      onChange={(e) => {
                        if (e.target.value) {
                          setProposedDate(e.target.value.replace('T', ' '));
                        }
                      }}
                      className={styles.formInput}
                      style={{ flex: '1 1 160px', padding: '6px 10px', fontSize: '12px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setProposedDate('Tonight 7:00 PM')}
                      className={styles.filterPill}
                      style={{ padding: '5px 10px', fontSize: '11px' }}
                    >
                      Tonight 7pm
                    </button>
                    <button
                      type="button"
                      onClick={() => setProposedDate('Tomorrow 6:00 PM')}
                      className={styles.filterPill}
                      style={{ padding: '5px 10px', fontSize: '11px' }}
                    >
                      Tomorrow 6pm
                    </button>
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>
                    <span>Location / Place</span>
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Beachside cafe or park"
                    className={styles.formInput}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  <span>Notes / Why It'll Be Fun</span>
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Cozy booths, great pastries, relaxing music"
                  className={styles.formInput}
                />
              </div>

              {/* Reminder Checkbox */}
              <div className={styles.reminderBox}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Bell className="w-4 h-4 text-teal-300" />
                  <span style={{ fontSize: '12px', color: 'var(--tim-text)' }}>
                    Send reminder notification to partner
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--tim-teal)' }}
                />
              </div>

              <ChapterTargetSelect
                value={effectiveTargetChapterId}
                onChange={setTargetChapterOverride}
                chapters={allChapters}
                label="Save to Chapter"
              />

              {errorMsg && (
                <p style={{
                  padding: '10px 14px',
                  borderRadius: '12px',
                  background: 'rgba(159, 18, 57, 0.4)',
                  border: '1px solid rgba(244, 63, 94, 0.4)',
                  color: '#fda4af',
                  fontSize: '12px',
                  margin: 0,
                }}>
                  {errorMsg}
                </p>
              )}

              <div className={styles.formFooter}>
                <button
                  type="button"
                  onClick={handleCloseFormModal}
                  className={styles.cancelBtn}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn}>
                  <Sparkles className="w-4 h-4" />
                  <span>{editingPlanId ? 'Save Date Changes ✨' : 'Propose Date ✨'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
