const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

function applyTimeFromText(target: Date, lower: string, defaultHour = 18): void {
  const timeMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (timeMatch) {
    if (timeMatch[1]) {
      let hours = parseInt(timeMatch[1], 10);
      const mins = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
      const ampm = timeMatch[3];
      if (ampm === 'pm' && hours < 12) hours += 12;
      if (ampm === 'am' && hours === 12) hours = 0;
      target.setHours(hours, mins, 0, 0);
      return;
    }
    if (timeMatch[4]) {
      target.setHours(parseInt(timeMatch[4], 10), parseInt(timeMatch[5], 10), 0, 0);
      return;
    }
  }
  target.setHours(defaultHour, 0, 0, 0);
}

export interface HangoutParseContext {
  title?: string;
  createdAt?: string;
}

/**
 * Resolves flexible user date/time text ("2026-11-28 18:30", "12 Nov", "This Saturday @ 5:30 PM", "Today 7pm", "2pm")
 * without silently shifting past dates into next year or treating old standalone times as today.
 */
export function parseHangoutDate(
  dateStr?: string,
  refNow: Date = new Date(),
  context?: HangoutParseContext
): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  // Handle strict YYYY-MM-DD[ HH:mm] as local date/time cleanly
  const ymdMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2}):(\d{2}))?/);
  if (ymdMatch) {
    const target = new Date(
      parseInt(ymdMatch[1], 10),
      parseInt(ymdMatch[2], 10) - 1,
      parseInt(ymdMatch[3], 10),
      ymdMatch[4] ? parseInt(ymdMatch[4], 10) : 18,
      ymdMatch[5] ? parseInt(ymdMatch[5], 10) : 0,
      0,
      0
    );
    if (!isNaN(target.getTime())) return target;
  }

  const lower = trimmed.toLowerCase();

  // Handle relative "Today" / "Tonight" / "Tomorrow"
  if (lower.includes('today') || lower.includes('tonight')) {
    const target = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate());
    applyTimeFromText(target, lower, lower.includes('tonight') ? 19 : 18);
    return target;
  }
  if (lower.includes('tomorrow')) {
    const target = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate() + 1);
    applyTimeFromText(target, lower, 18);
    return target;
  }

  // Handle day-month or month-day phrases like "6th nov", "12th of december", "Nov 28, 2026 6pm"
  const dmMatch = lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(\d{4}))?\b/);
  const mdMatch = lower.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/);
  if (dmMatch || mdMatch) {
    const day = parseInt(dmMatch ? dmMatch[1] : mdMatch![2], 10);
    const monthName = dmMatch ? dmMatch[2] : mdMatch![1];
    const year = parseInt((dmMatch ? dmMatch[3] : mdMatch![3]) || String(refNow.getFullYear()), 10);
    const monthIdx = MONTHS[monthName];
    if (monthIdx !== undefined && day >= 1 && day <= 31) {
      const target = new Date(year, monthIdx, day);
      applyTimeFromText(target, lower, 18);
      return target;
    }
  }

  // Handle weekday strings like "This Saturday @ 5:30 PM" or "Friday 7pm"
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  for (let i = 0; i < days.length; i++) {
    if (lower.includes(days[i])) {
      const currentDay = refNow.getDay();
      let diff = i - currentDay;
      if (diff < 0 || (diff === 0 && lower.includes('next '))) {
        diff += 7;
      }
      const target = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate() + diff);
      applyTimeFromText(target, lower, 18);
      if (diff === 0 && target.getTime() + 6 * 3600 * 1000 < refNow.getTime() && !lower.includes('today')) {
        target.setDate(target.getDate() + 7);
      }
      return target;
    }
  }

  // Handle explicit full parseable timestamps (with explicit year)
  const direct = new Date(trimmed);
  if (!isNaN(direct.getTime()) && direct.getFullYear() > 2000 && /\d{4}/.test(trimmed)) {
    return direct;
  }

  // Handle standalone time like "2pm" or "18:30": anchor to context.title date or context.createdAt before falling back to refNow
  if (/^\s*(\d{1,2}(:\d{2})?\s*(am|pm)|([01]?\d|2[0-3]):[0-5]\d)\s*$/i.test(trimmed)) {
    if (context?.title) {
      const titleAnchor = parseHangoutDate(context.title, refNow);
      if (titleAnchor) {
        applyTimeFromText(titleAnchor, lower, 18);
        return titleAnchor;
      }
    }
    if (context?.createdAt) {
      const created = new Date(context.createdAt);
      if (!isNaN(created.getTime())) {
        const anchor = new Date(created.getFullYear(), created.getMonth(), created.getDate());
        applyTimeFromText(anchor, lower, 18);
        return anchor;
      }
    }
    const target = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate());
    applyTimeFromText(target, lower, 18);
    return target;
  }

  return null;
}

export type HangoutArrivalPhase = 'upcoming' | 'happening_now' | 'past' | 'unscheduled';

export interface HangoutTimingState {
  phase: HangoutArrivalPhase;
  targetDate: Date | null;
  diffMs: number;
}

export function getHangoutTimingState(
  proposedDate?: string,
  refNow: Date = new Date(),
  context?: HangoutParseContext
): HangoutTimingState {
  const target = parseHangoutDate(proposedDate, refNow, context);
  if (!target) {
    return { phase: 'unscheduled', targetDate: null, diffMs: 0 };
  }

  const diffMs = target.getTime() - refNow.getTime();
  const isSameDay =
    target.getFullYear() === refNow.getFullYear() &&
    target.getMonth() === refNow.getMonth() &&
    target.getDate() === refNow.getDate();

  if (diffMs > 0) {
    return { phase: 'upcoming', targetDate: target, diffMs };
  }

  // Arrived now if within 6 hours of start time or still the same calendar day
  if (isSameDay || diffMs >= -6 * 60 * 60 * 1000) {
    return { phase: 'happening_now', targetDate: target, diffMs: 0 };
  }

  return { phase: 'past', targetDate: target, diffMs };
}

export function formatGoogleCalendarDateRange(startDate: Date): string {
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
  const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
  return `${fmt(startDate)}/${fmt(endDate)}`;
}

export function parseCapsuleReleaseDate(releaseAt: string): Date {
  const ymd = releaseAt.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymd) {
    return new Date(parseInt(ymd[1], 10), parseInt(ymd[2], 10) - 1, parseInt(ymd[3], 10), 0, 0, 0, 0);
  }
  return new Date(releaseAt);
}

