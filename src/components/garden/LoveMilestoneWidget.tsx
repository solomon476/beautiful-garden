import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  MapPin,
  Clock,
  ArrowRight,
  Compass,
  Gift,
  PartyPopper,
  Bell,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { hangoutService, authService } from '../../services/gardenService';
import { notificationService } from '../../services/notificationService';
import {
  getUpcomingCelebrations,
  type UpcomingCelebration,
} from '../../services/celebrationService';
import type { HangoutEntry } from '../../types/garden';
import type { ChapterAccentTheme } from '../../data/chapters';
import { soundEngine } from '../../utils/audio';
import {
  parseHangoutDate,
  getHangoutTimingState,
  type HangoutArrivalPhase,
} from '../../utils/dateParser';
import confetti from 'canvas-confetti';
import styles from './LoveMilestoneWidget.module.css';

export { parseHangoutDate };

interface LoveMilestoneWidgetProps {
  onSelectTab: (tab: any) => void;
  accentTheme?: ChapterAccentTheme;
}

export const LoveMilestoneWidget: React.FC<LoveMilestoneWidgetProps> = ({
  onSelectTab,
  accentTheme = 'rose',
}) => {
  const isMoonlit = accentTheme === 'moonlit-shoreline';
  const isFirstLight = accentTheme === 'first-light';
  // Hangout countdown state
  const [hangouts, setHangouts] = useState<HangoutEntry[]>([]);
  const [now, setNow] = useState<Date>(new Date());

  // Countdown mode auto-prioritizes whichever upcoming event arrives soonest (unless manually toggled)
  const [manualMode, setManualMode] = useState<'date' | 'celebrations' | null>(null);
  const [selectedCelebrationId, setSelectedCelebrationId] = useState<string | null>(null);

  // Tick every second for live countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch hangouts
  const loadHangouts = useCallback(async () => {
    try {
      const list = await hangoutService.getHangouts();
      setHangouts(list);
    } catch (e) {
      console.warn('Could not load hangouts for countdown:', e);
    }
  }, []);

  useEffect(() => {
    loadHangouts();
    const handleUpdate = () => {
      setManualMode(null);
      loadHangouts();
    };
    window.addEventListener('garden-hangouts-updated', handleUpdate);
    return () => window.removeEventListener('garden-hangouts-updated', handleUpdate);
  }, [loadHangouts]);

  // Celebrations list (Chronologically sorted)
  const celebrations: UpcomingCelebration[] = useMemo(() => {
    return getUpcomingCelebrations(now);
  }, [now]);

  // Active celebration (prefer non-tentative fixed occasions unless user taps a tentative chip)
  const activeCelebration: UpcomingCelebration = useMemo(() => {
    if (selectedCelebrationId) {
      const found = celebrations.find((c) => c.id === selectedCelebrationId);
      if (found) return found;
    }
    return celebrations.find((c) => !c.isTentative) || celebrations[0];
  }, [celebrations, selectedCelebrationId]);

  // Check if any confirmed celebration has an active reminder (within 14 days, tomorrow, or today)
  const reminderCelebration = useMemo(() => {
    return celebrations.find((c) => !c.isTentative && (c.daysUntil <= 14 || c.isTomorrow));
  }, [celebrations]);

  // Celebration countdown parts
  const celebrationCountdownParts = useMemo(() => {
    if (!activeCelebration) return null;
    const diffMs = activeCelebration.targetDate.getTime() - now.getTime();
    const totalSecs = Math.max(0, Math.floor(diffMs / 1000));
    const days = Math.floor(totalSecs / (3600 * 24));
    const hours = Math.floor((totalSecs % (3600 * 24)) / 3600);
    const minutes = Math.floor((totalSecs % 3600) / 60);
    const seconds = totalSecs % 60;

    return {
      days: String(days).padStart(2, '0'),
      hours: String(hours).padStart(2, '0'),
      minutes: String(minutes).padStart(2, '0'),
      seconds: String(seconds).padStart(2, '0'),
    };
  }, [activeCelebration, now]);

  // Find next hangout prioritizing: arrived today -> earliest upcoming -> unscheduled -> past
  const nextHangoutData = useMemo(() => {
    const valid = hangouts.filter(
      (h) => h.status !== 'declined' && h.status !== 'completed'
    );
    if (valid.length === 0) return null;

    const evaluated = valid.map((hangout) => ({
      hangout,
      ...getHangoutTimingState(hangout.proposedDate, now, {
        title: hangout.title,
        createdAt: hangout.createdAt,
      }),
    }));

    const arrived = evaluated
      .filter((item) => item.phase === 'happening_now')
      .sort((a, b) => (a.targetDate?.getTime() || 0) - (b.targetDate?.getTime() || 0));
    if (arrived.length > 0) {
      const first = arrived[0];
      return {
        hangout: first.hangout,
        phase: 'happening_now' as HangoutArrivalPhase,
        parsedDate: first.targetDate,
        diffMs: 0,
      };
    }

    const upcoming = evaluated
      .filter((item) => item.phase === 'upcoming' && item.targetDate !== null)
      .sort((a, b) => a.targetDate!.getTime() - b.targetDate!.getTime());
    if (upcoming.length > 0) {
      const first = upcoming[0];
      return {
        hangout: first.hangout,
        phase: 'upcoming' as HangoutArrivalPhase,
        parsedDate: first.targetDate,
        diffMs: first.diffMs,
      };
    }

    const unscheduled = evaluated.find((item) => item.phase === 'unscheduled');
    if (unscheduled) {
      return {
        hangout: unscheduled.hangout,
        phase: 'unscheduled' as HangoutArrivalPhase,
        parsedDate: null,
        diffMs: null,
      };
    }

    const past = evaluated
      .filter((item) => item.phase === 'past' && item.targetDate !== null)
      .sort((a, b) => b.targetDate!.getTime() - a.targetDate!.getTime());
    const latestPast = past[0] || evaluated[0];
    return {
      hangout: latestPast.hangout,
      phase: 'past' as HangoutArrivalPhase,
      parsedDate: latestPast.targetDate,
      diffMs: latestPast.diffMs,
    };
  }, [hangouts, now]);

  const handleMarkHangoutCompleted = async (hangoutId: string) => {
    try {
      soundEngine.playHarpStrum();
      confetti({
        particleCount: 55,
        spread: 70,
        origin: { y: 0.65 },
        colors: ['#34d399', '#f472b6', '#fcd34d', '#ffffff'],
      });
    } catch {}
    setHangouts((prev) =>
      prev.map((h) => (h.id === hangoutId ? { ...h, status: 'completed' } : h))
    );
    await hangoutService.updateHangoutStatus(hangoutId, 'completed');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('garden-hangouts-updated'));
    }
  };

  // Format hangout countdown digits
  const hangoutCountdownParts = useMemo(() => {
    if (!nextHangoutData || !nextHangoutData.diffMs || nextHangoutData.diffMs <= 0) {
      return null;
    }
    const totalSecs = Math.floor(nextHangoutData.diffMs / 1000);
    const days = Math.floor(totalSecs / (3600 * 24));
    const hours = Math.floor((totalSecs % (3600 * 24)) / 3600);
    const minutes = Math.floor((totalSecs % 3600) / 60);
    const seconds = totalSecs % 60;

    return {
      days: String(days).padStart(2, '0'),
      hours: String(hours).padStart(2, '0'),
      minutes: String(minutes).padStart(2, '0'),
      seconds: String(seconds).padStart(2, '0'),
    };
  }, [nextHangoutData]);

  // Auto-select whichever happens soonest: an arrived/closer Hangout Date vs the nearest Special Day
  const autoPreferredMode: 'date' | 'celebrations' = useMemo(() => {
    if (!nextHangoutData) return 'celebrations';
    if (nextHangoutData.phase === 'happening_now') return 'date';

    const soonestCelebration = celebrations[0];
    if (soonestCelebration?.isToday) return 'celebrations';

    if (
      nextHangoutData.phase === 'upcoming' &&
      nextHangoutData.parsedDate &&
      (!soonestCelebration || nextHangoutData.parsedDate.getTime() <= soonestCelebration.targetDate.getTime())
    ) {
      return 'date';
    }
    return 'celebrations';
  }, [nextHangoutData, celebrations]);

  const countdownMode: 'date' | 'celebrations' = manualMode ?? autoPreferredMode;

  // Switch to a celebration when tapping its chip
  const handleSelectCelebration = (id: string) => {
    soundEngine.playSparkle();
    setSelectedCelebrationId(id);
    setManualMode('celebrations');
    const celebration = celebrations.find((c) => c.id === id);
    if (celebration && celebration.isToday) {
      try {
        confetti({
          particleCount: 50,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#f472b6', '#fb7185', '#34d399', '#fcd34d', '#ffffff'],
        });
      } catch {}
    }
  };

  // Sync warm special-day & upcoming date alerts directly into Notification Bell + Toast cleanly
  useEffect(() => {
    const uid = authService.getCurrentUser().id;
    notificationService.syncSpecialDateReminders(uid, hangouts, now);
  }, [hangouts, activeCelebration?.id, activeCelebration?.isToday]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeCelebration && activeCelebration.isToday) {
      try {
        confetti({
          particleCount: 40,
          spread: 60,
          origin: { y: 0.6 },
          colors: ['#f472b6', '#fb7185', '#34d399', '#fcd34d', '#ffffff'],
        });
      } catch {}
    }
  }, [activeCelebration?.id, activeCelebration?.isToday]);

  useEffect(() => {
    if (typeof window === 'undefined' || !nextHangoutData || nextHangoutData.phase !== 'happening_now') {
      return;
    }
    const guardKey = `pt_date_confetti_${nextHangoutData.hangout.id}_${now.toISOString().slice(0, 10)}`;
    if (sessionStorage.getItem(guardKey)) return;
    sessionStorage.setItem(guardKey, 'true');
    try {
      soundEngine.playChime(659.25, 1.0, 0.08);
      confetti({
        particleCount: 45,
        spread: 65,
        origin: { y: 0.6 },
        colors: ['#f472b6', '#34d399', '#fcd34d', '#ffffff'],
      });
    } catch {}
  }, [nextHangoutData?.hangout.id, nextHangoutData?.phase]);

  return (
    <div className={styles.widgetContainer}>
      {/* CELEBRATIONS & SPECIAL OCCASIONS COUNTDOWN CARD */}
      <div
        className={`${styles.countdownCard} ${
          isFirstLight
            ? styles.countdownFirstLight
            : isMoonlit
            ? styles.countdownMoonlit
            : ''
        }`}
      >
        <div className={styles.countdownGlow} />

        {/* 1. Card Top Bar with Title, Mode Switcher & Date Badge */}
        <div className={styles.cardHeader}>
          <div className="flex items-center gap-2">
            <div className={styles.modeSwitcher}>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  setManualMode('celebrations');
                }}
                className={`${styles.modeBtn} ${countdownMode === 'celebrations' ? styles.modeBtnActive : ''}`}
              >
                <Gift className="w-3.5 h-3.5 text-pink-300" />
                <span>Special Days</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  setManualMode('date');
                }}
                className={`${styles.modeBtn} ${countdownMode === 'date' ? styles.modeBtnActive : ''}`}
              >
                <Compass className="w-3.5 h-3.5 text-purple-300" />
                <span>Next Date</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {countdownMode === 'celebrations' && (
              <span className="text-[11px] font-semibold tracking-wide px-3 py-0.5 rounded-full bg-pink-500/20 text-pink-200 border border-pink-400/30 shadow-sm">
                {activeCelebration.formattedDate}
              </span>
            )}

            {countdownMode === 'date' && nextHangoutData?.hangout && (
              <span
                className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border ${
                  nextHangoutData.phase === 'happening_now'
                    ? 'bg-pink-500/25 text-amber-200 border-amber-300/45 animate-pulse'
                    : nextHangoutData.phase === 'past'
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/35'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                }`}
              >
                {nextHangoutData.phase === 'happening_now'
                  ? '🎉 Date Time!'
                  : nextHangoutData.phase === 'past'
                  ? '⌛ Passed'
                  : nextHangoutData.hangout.status === 'confirmed'
                  ? '✨ Confirmed'
                  : '💡 Proposed'}
              </span>
            )}
          </div>
        </div>

        {/* 2. Proactive Notification Reminder Banner (if an event is within 14 days) */}
        {reminderCelebration && (
          <div
            className="mb-3 px-3 py-1.5 rounded-2xl border border-pink-400/30 flex items-center justify-between gap-2 shadow-inner"
            style={{ background: 'linear-gradient(90deg, rgba(236,72,153,0.2), rgba(168,85,247,0.2), rgba(236,72,153,0.2))' }}
          >
            <div className="flex items-center gap-1.5 text-xs text-pink-200 min-w-0">
              <Bell className="w-3.5 h-3.5 text-amber-300 animate-bounce shrink-0" />
              <span className="truncate">
                {reminderCelebration.isToday ? (
                  <strong className="text-amber-200">TODAY is {reminderCelebration.title}! 🎉</strong>
                ) : reminderCelebration.isTomorrow || reminderCelebration.daysUntil === 0 ? (
                  <>
                    <strong className="text-pink-100">{reminderCelebration.title}</strong> is{' '}
                    <span className="text-amber-300 font-bold">tomorrow</span> ✨
                  </>
                ) : (
                  <>
                    <strong className="text-pink-100">{reminderCelebration.title}</strong> is in{' '}
                    <span className="text-amber-300 font-bold">
                      {reminderCelebration.daysUntil}{' '}
                      {reminderCelebration.daysUntil === 1 ? 'day' : 'days'}
                    </span>{' '}
                    ✨
                  </>
                )}
              </span>
            </div>
            {activeCelebration.id !== reminderCelebration.id && (
              <button
                type="button"
                onClick={() => handleSelectCelebration(reminderCelebration.id)}
                className="text-[10px] font-semibold text-pink-300 hover:text-white underline shrink-0 cursor-pointer"
              >
                View
              </button>
            )}
          </div>
        )}

        {/* MODE A: CELEBRATIONS (Birthdays & Holidays) */}
        {countdownMode === 'celebrations' && (
          <div>
            {/* If Today is the celebration! */}
            {activeCelebration.isToday ? (
              <div className={styles.todayCelebrationBanner}>
                <div className="flex items-center gap-1.5 text-amber-300 font-bold text-sm">
                  <PartyPopper className="w-4 h-4 animate-bounce" />
                  <span>TODAY IS THE DAY! ✨</span>
                </div>
                <h4 className="text-base sm:text-lg font-serif font-bold text-white">
                  {activeCelebration.title}
                </h4>
                <p className="text-xs text-pink-100 font-serif italic">
                  “{activeCelebration.subtitle}”
                </p>
                <div className="mt-2 text-xl tracking-widest animate-pulse select-none">
                  🌸 🌺 🌷 💐 🌹 🎄 ❄️
                </div>
              </div>
            ) : celebrationCountdownParts ? (
              /* Live Ticking Countdown Digits to Birthday / Holiday */
              <div className={styles.countdownDigitsGrid}>
                <div className={styles.digitBox}>
                  <span className={styles.digitValue}>{celebrationCountdownParts.days}</span>
                  <span className={styles.digitLabel}>Days</span>
                </div>
                <div className={styles.digitBox}>
                  <span className={styles.digitValue}>{celebrationCountdownParts.hours}</span>
                  <span className={styles.digitLabel}>Hours</span>
                </div>
                <div className={styles.digitBox}>
                  <span className={styles.digitValue}>{celebrationCountdownParts.minutes}</span>
                  <span className={styles.digitLabel}>Mins</span>
                </div>
                <div className={styles.digitBox}>
                  <span className={styles.digitValue}>{celebrationCountdownParts.seconds}</span>
                  <span className={styles.digitLabel}>Secs</span>
                </div>
              </div>
            ) : null}

            {/* Celebration Details Bar */}
            <div className={styles.dateInfoBox}>
              <div className="min-w-0 flex-1 pr-2">
                <h4 className={styles.dateTitle}>
                  <span className="text-base">{activeCelebration.emoji}</span>
                  <span className="truncate">{activeCelebration.title.replace(/ 🎂| 🎄| 🥂| 🌹/g, '')}</span>
                </h4>
                <div className={styles.dateMeta}>
                  <span>{activeCelebration.subtitle}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onSelectTab('time');
                }}
                className={styles.viewButton}
                title="Plan something sweet together"
              >
                <span>Plan a Date</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {/* MODE B: NEXT HANGOUT COUNTDOWN & ARRIVAL STATE */}
        {countdownMode === 'date' && nextHangoutData && nextHangoutData.phase === 'happening_now' && (
          <div className="space-y-3">
            <div className={styles.todayCelebrationBanner}>
              <Sparkles className="w-6 h-6 text-amber-300 animate-bounce shrink-0" />
              <div className="text-center min-w-0 max-w-full">
                <p className="text-[11px] uppercase tracking-widest text-amber-200 font-bold">
                  It’s Date Time! 🌹
                </p>
                <p className="text-sm font-serif font-bold text-white truncate">
                  {nextHangoutData.hangout.title}
                </p>
              </div>
            </div>

            <div className={styles.dateInfoBox}>
              <div className="min-w-0 flex-1 pr-2">
                <div className={styles.dateMeta}>
                  {nextHangoutData.hangout.proposedDate && (
                    <span className="flex items-center gap-1 text-pink-200">
                      <Clock className="w-3 h-3 text-amber-300" />
                      <span>{nextHangoutData.hangout.proposedDate}</span>
                    </span>
                  )}
                  {nextHangoutData.hangout.location && (
                    <span className="flex items-center gap-1 truncate max-w-[150px]">
                      <MapPin className="w-3 h-3 text-purple-300" />
                      <span className="truncate">{nextHangoutData.hangout.location}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleMarkHangoutCompleted(nextHangoutData.hangout.id)}
                  className={styles.viewButton}
                  title="Mark this date completed"
                >
                  <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                  <span>Done 💖</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSparkle();
                    onSelectTab('time');
                  }}
                  className={styles.viewButton}
                  title="Open in Our Time"
                >
                  <span>Open</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        )}

        {countdownMode === 'date' && nextHangoutData && nextHangoutData.phase === 'upcoming' && hangoutCountdownParts && (
          <div>
            {/* Live Ticking Digits Grid */}
            <div className={styles.countdownDigitsGrid}>
              <div className={styles.digitBox}>
                <span className={styles.digitValue}>{hangoutCountdownParts.days}</span>
                <span className={styles.digitLabel}>Days</span>
              </div>
              <div className={styles.digitBox}>
                <span className={styles.digitValue}>{hangoutCountdownParts.hours}</span>
                <span className={styles.digitLabel}>Hours</span>
              </div>
              <div className={styles.digitBox}>
                <span className={styles.digitValue}>{hangoutCountdownParts.minutes}</span>
                <span className={styles.digitLabel}>Mins</span>
              </div>
              <div className={styles.digitBox}>
                <span className={styles.digitValue}>{hangoutCountdownParts.seconds}</span>
                <span className={styles.digitLabel}>Secs</span>
              </div>
            </div>

            {/* Date Details Bar */}
            <div className={styles.dateInfoBox}>
              <div className="min-w-0 flex-1 pr-2">
                <h4 className={styles.dateTitle} title={nextHangoutData.hangout.title}>
                  <span>🌹</span>
                  <span className="truncate">{nextHangoutData.hangout.title}</span>
                </h4>
                <div className={styles.dateMeta}>
                  {nextHangoutData.hangout.proposedDate && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-pink-300" />
                      <span>{nextHangoutData.hangout.proposedDate}</span>
                    </span>
                  )}
                  {nextHangoutData.hangout.location && (
                    <span className="flex items-center gap-1 truncate max-w-[150px]">
                      <MapPin className="w-3 h-3 text-purple-300" />
                      <span className="truncate">{nextHangoutData.hangout.location}</span>
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onSelectTab('time');
                }}
                className={styles.viewButton}
                title="View in Our Time"
              >
                <span>View Date</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {countdownMode === 'date' && nextHangoutData && nextHangoutData.phase === 'past' && (
          <div className="space-y-3">
            <div className="p-3 rounded-2xl bg-amber-950/35 border border-amber-400/25 text-center">
              <h4 className="text-sm font-bold text-white flex items-center justify-center gap-1.5">
                <span>🕰️</span>
                <span>{nextHangoutData.hangout.title}</span>
              </h4>
              <p className="text-xs text-amber-200/90 mt-1">
                Scheduled date passed ({nextHangoutData.hangout.proposedDate}) — mark completed or plan the next one ♡
              </p>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleMarkHangoutCompleted(nextHangoutData.hangout.id)}
                className={styles.viewButton}
              >
                <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                <span>Mark Completed 💖</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onSelectTab('time');
                }}
                className={styles.viewButton}
              >
                <span>Plan Next Date</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {countdownMode === 'date' && nextHangoutData && nextHangoutData.phase === 'unscheduled' && (
          <div className="space-y-3">
            <div className="p-3 rounded-2xl bg-purple-950/40 border border-purple-400/20 text-center">
              <h4 className="text-sm font-bold text-white flex items-center justify-center gap-1.5">
                <span>🌹</span>
                <span>{nextHangoutData.hangout.title}</span>
              </h4>
              <p className="text-xs text-pink-200/90 mt-1">
                ⏳ {nextHangoutData.hangout.proposedDate || 'Coming up soon ♡'}
              </p>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onSelectTab('time');
                }}
                className={styles.viewButton}
              >
                <span>Open in Our Time</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {countdownMode === 'date' && !nextHangoutData && (
          <div className={styles.emptyDateContainer}>
            <div className="w-9 h-9 rounded-2xl bg-white/5 border border-purple-400/20 flex items-center justify-center text-pink-300 text-base shadow-inner">
              🌷
            </div>
            <div>
              <h4 className={styles.emptyTitle}>No Upcoming Hangout Scheduled</h4>
              <p className={styles.emptyText}>
                Next celebration is {activeCelebration.title} ({activeCelebration.daysUntil} days away). Propose a sweet adventure!
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playSparkle();
                onSelectTab('time');
              }}
              className={styles.viewButton}
            >
              <span>+ Plan Next Date</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* 3. ALWAYS-VISIBLE CELEBRATIONS RADAR CHIPS (Noella, Solomon, Christmas, New Year, Valentine's) */}
        <div className={styles.celebrationsChips} title="Upcoming Birthdays & Special Days">
          {celebrations.map((c) => {
            const isSelected = countdownMode === 'celebrations' && activeCelebration.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectCelebration(c.id)}
                className={`${styles.celebrationChip} ${isSelected ? styles.celebrationChipActive : ''}`}
                title={`${c.title} • ${c.daysUntil} days away`}
              >
                <span>{c.emoji}</span>
                <span>
                  {c.id === 'noella-bday'
                    ? "Noella's Birthday"
                    : c.id === 'solomon-bday'
                    ? "Solomon's Birthday"
                    : c.title.replace(/ 🎂| 🎄| 🥂| 🌹/g, '')}
                </span>
                <span className="text-[10px] opacity-80 font-semibold tabular-nums">
                  {c.isToday
                    ? 'Today! 🎉'
                    : c.isTomorrow || c.daysUntil === 0
                    ? 'Tomorrow'
                    : `${c.daysUntil}d`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
