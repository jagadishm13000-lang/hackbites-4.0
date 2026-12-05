import { PatientRecord, ScheduledVisit } from '../types/portal';

export type VisitCalendarFilter =
  | 'all'
  | 'Upcoming'
  | 'Completed'
  | 'Missed'
  | 'Urgent'
  | 'Follow-up'
  | 'Routine'
  | 'Pending';

export interface CalendarDayCell {
  dateStr: string | null;
  dayNumber: number | null;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export interface DayVisitSummary {
  total: number;
  urgentCount: number;
  followUpCount: number;
  routineCount: number;
  completedCount: number;
  pendingCount: number;
}

export interface SchedulingConflictResult {
  hasTimeConflict: boolean;
  conflictingVisits: ScheduledVisit[];
  sameDayVisits: ScheduledVisit[];
}

const CATEGORY_RANK: Record<ScheduledVisit['category'], number> = {
  Urgent: 0,
  'Follow-up': 1,
  Routine: 2,
};

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatIsoDate(year: number, monthIndex0: number, day: number): string {
  return `${year}-${pad2(monthIndex0 + 1)}-${pad2(day)}`;
}

export function parseIsoDateParts(dateStr: string): { year: number; monthIndex0: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex0 = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIndex0 < 0 || monthIndex0 > 11 || day < 1 || day > 31) return null;
  return { year, monthIndex0, day };
}

/**
 * Builds a clean 7-column monthly calendar grid (Sunday to Saturday) using UTC date math
 * so local timezones never shift dates. Leading and trailing padding slots remain clean nulls.
 */
export function buildMonthlyCalendarGrid(
  year: number,
  monthIndex0: number,
  todayStr: string
): CalendarDayCell[] {
  const firstWeekday = new Date(Date.UTC(year, monthIndex0, 1)).getUTCDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();

  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push({
      dateStr: null,
      dayNumber: null,
      inCurrentMonth: false,
      isToday: false,
    });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateStr = formatIsoDate(year, monthIndex0, day);
    cells.push({
      dateStr,
      dayNumber: day,
      inCurrentMonth: true,
      isToday: dateStr === todayStr,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({
      dateStr: null,
      dayNumber: null,
      inCurrentMonth: false,
      isToday: false,
    });
  }

  return cells;
}

export function shiftCalendarMonth(
  year: number,
  monthIndex0: number,
  deltaMonths: number
): { year: number; monthIndex0: number } {
  const d = new Date(Date.UTC(year, monthIndex0 + deltaMonths, 1));
  return {
    year: d.getUTCFullYear(),
    monthIndex0: d.getUTCMonth(),
  };
}

export function shiftIsoDateDays(dateStr: string, deltaDays: number): string {
  const parts = parseIsoDateParts(dateStr);
  if (!parts) return dateStr;
  const d = new Date(Date.UTC(parts.year, parts.monthIndex0, parts.day + deltaDays));
  return formatIsoDate(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * Returns the 7 YYYY-MM-DD dates (Sun–Sat) containing `anchorDateStr`.
 */
export function buildWeeklyCalendarDates(
  anchorDateStr: string,
  todayStr: string
): { dateStr: string; dayNumber: number; weekdayIndex: number; isToday: boolean }[] {
  const parts = parseIsoDateParts(anchorDateStr) || parseIsoDateParts(todayStr)!;
  const anchor = new Date(Date.UTC(parts.year, parts.monthIndex0, parts.day));
  const weekday = anchor.getUTCDay(); // 0=Sun..6=Sat
  const sunday = new Date(Date.UTC(parts.year, parts.monthIndex0, parts.day - weekday));

  const days: { dateStr: string; dayNumber: number; weekdayIndex: number; isToday: boolean }[] = [];
  for (let i = 0; i < 7; i += 1) {
    const cur = new Date(
      Date.UTC(sunday.getUTCFullYear(), sunday.getUTCMonth(), sunday.getUTCDate() + i)
    );
    const iso = formatIsoDate(cur.getUTCFullYear(), cur.getUTCMonth(), cur.getUTCDate());
    days.push({
      dateStr: iso,
      dayNumber: cur.getUTCDate(),
      weekdayIndex: i,
      isToday: iso === todayStr,
    });
  }
  return days;
}

/**
 * Applies the selected calendar filter to visit records.
 */
export function filterCalendarVisits(
  visits: ScheduledVisit[],
  filter: VisitCalendarFilter
): ScheduledVisit[] {
  return visits.filter((v) => {
    if (filter === 'all') return true;
    if (filter === 'Upcoming') return v.status === 'Scheduled' || v.status === 'Rescheduled';
    if (filter === 'Urgent') return v.category === 'Urgent' && v.status !== 'Cancelled';
    if (filter === 'Follow-up') return v.category === 'Follow-up' && v.status !== 'Cancelled';
    if (filter === 'Routine') return v.category === 'Routine' && v.status !== 'Cancelled';
    if (filter === 'Completed') return v.status === 'Completed';
    if (filter === 'Missed') return v.status === 'Missed';
    if (filter === 'Pending') return v.status === 'Scheduled' || v.status === 'Rescheduled';
    return true;
  });
}

/**
 * Summarizes visits per YYYY-MM-DD date string for calendar cell indicators.
 * Only dates with actual matching non-cancelled (or filtered Completed) visits receive entries.
 */
export function summarizeVisitsByDate(
  visits: ScheduledVisit[],
  filter: VisitCalendarFilter
): Record<string, DayVisitSummary> {
  const filtered = filterCalendarVisits(visits, filter);
  const map: Record<string, DayVisitSummary> = {};

  for (const visit of filtered) {
    // In 'all' mode, cancelled visits are kept in the day's detail list for audit clarity
    // but do not render active urgency dots on the month grid.
    if (filter === 'all' && visit.status === 'Cancelled') {
      continue;
    }

    if (!map[visit.scheduledDate]) {
      map[visit.scheduledDate] = {
        total: 0,
        urgentCount: 0,
        followUpCount: 0,
        routineCount: 0,
        completedCount: 0,
        pendingCount: 0,
      };
    }

    const bucket = map[visit.scheduledDate];
    bucket.total += 1;
    if (visit.category === 'Urgent') bucket.urgentCount += 1;
    else if (visit.category === 'Follow-up') bucket.followUpCount += 1;
    else bucket.routineCount += 1;

    if (visit.status === 'Completed') bucket.completedCount += 1;
    if (visit.status === 'Scheduled' || visit.status === 'Rescheduled') bucket.pendingCount += 1;
  }

  return map;
}

export function sortVisitsForDay(visits: ScheduledVisit[]): ScheduledVisit[] {
  return [...visits].sort((a, b) => {
    if (a.visitOrderIndex !== undefined && b.visitOrderIndex !== undefined) {
      return a.visitOrderIndex - b.visitOrderIndex;
    }
    if (a.category !== b.category) {
      return CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category];
    }
    return a.scheduledTime.localeCompare(b.scheduledTime);
  });
}

export function getUpcomingVisitsChronological(
  visits: ScheduledVisit[],
  todayStr: string,
  limit = 6
): ScheduledVisit[] {
  return visits
    .filter(
      (v) =>
        (v.status === 'Scheduled' || v.status === 'Rescheduled') &&
        v.scheduledDate >= todayStr
    )
    .sort((a, b) => {
      if (a.scheduledDate !== b.scheduledDate) {
        return a.scheduledDate.localeCompare(b.scheduledDate);
      }
      if (a.scheduledTime !== b.scheduledTime) {
        return a.scheduledTime.localeCompare(b.scheduledTime);
      }
      return CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category];
    })
    .slice(0, limit);
}

function toMinutes(timeStr: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(timeStr);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Checks whether a candidate date/time overlaps with existing active visits (within 30 mins).
 * Never mutates or blocks multiple visits on the same date—returns warning metadata only.
 */
export function detectSchedulingConflicts(
  visits: ScheduledVisit[],
  candidateDate: string,
  candidateTime: string,
  excludeVisitId?: string
): SchedulingConflictResult {
  const sameDayVisits = visits.filter(
    (v) =>
      v.id !== excludeVisitId &&
      v.scheduledDate === candidateDate &&
      v.status !== 'Cancelled' &&
      v.status !== 'Completed' &&
      v.status !== 'Missed'
  );

  const candidateMins = toMinutes(candidateTime);
  const conflictingVisits =
    candidateMins === null
      ? []
      : sameDayVisits.filter((v) => {
          const existingMins = toMinutes(v.scheduledTime);
          return existingMins !== null && Math.abs(existingMins - candidateMins) <= 30;
        });

  return {
    hasTimeConflict: conflictingVisits.length > 0,
    conflictingVisits,
    sameDayVisits,
  };
}

/**
 * Suggests an earlier appointment for urgent patients whose scheduled visit
 * is more than 1 day after the reference date (todayStr).
 * Never mutates the original ScheduledVisit array—returns non-destructive suggestions for manual approval.
 */
export function generateUrgentScheduleSuggestions(
  visits: ScheduledVisit[],
  patients: PatientRecord[],
  todayStr: string
): ScheduledVisit[] {
  const patientMap = new Map(patients.map((p) => [p.id, p]));

  return visits.map((visit) => {
    if (visit.status !== 'Scheduled' && visit.status !== 'Rescheduled') {
      return visit;
    }
    if (visit.suggestionDismissed) {
      return visit;
    }

    const patient = patientMap.get(visit.patientId);
    const isUrgent = visit.category === 'Urgent' || patient?.followUpPriority === 'urgent';
    if (!isUrgent) {
      return visit;
    }

    if (visit.scheduledDate > todayStr) {
      const todayDate = new Date(`${todayStr}T00:00:00Z`);
      const schedDate = new Date(`${visit.scheduledDate}T00:00:00Z`);
      const diffDays = Math.round((schedDate.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 2) {
        const availabilityHint = patient?.homeAvailability || visit.patientAvailability;
        const suggestedTime = availabilityHint.toLowerCase().includes('afternoon') ? '14:30' : '10:00';
        return {
          ...visit,
          suggestedEarlierDate: todayStr,
          suggestedEarlierTime: suggestedTime,
          suggestionReason: `Urgent priority patient scheduled ${diffDays} days out (${visit.scheduledDate}). Patient reports home availability: ${availabilityHint}.`,
        };
      }
    }

    return visit;
  });
}

/**
 * Computes a suggested visit order for active visits:
 * 1. Urgency-first: Urgent -> Follow-up -> Routine.
 * 2. Proximity order: Within the same urgency tier, visits with reliable location data
 *    are ordered nearest-first (ascending distanceKm). Visits lacking reliable location
 *    data are placed after localized visits in that tier and flagged explicitly.
 */
export function computeSuggestedVisitOrder(visits: ScheduledVisit[]): {
  orderedVisits: ScheduledVisit[];
  unreliableLocationCount: number;
} {
  const active = visits.filter((v) => v.status === 'Scheduled' || v.status === 'Rescheduled');
  let unreliableLocationCount = 0;

  const sorted = [...active].sort((a, b) => {
    if (a.category !== b.category) {
      return CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category];
    }

    if (a.hasReliableLocation !== b.hasReliableLocation) {
      return a.hasReliableLocation ? -1 : 1;
    }

    if (a.hasReliableLocation && b.hasReliableLocation) {
      const distA = a.distanceKm ?? Number.MAX_SAFE_INTEGER;
      const distB = b.distanceKm ?? Number.MAX_SAFE_INTEGER;
      if (distA !== distB) {
        return distA - distB;
      }
    }

    return a.scheduledTime.localeCompare(b.scheduledTime);
  });

  const orderedVisits = sorted.map((v, index) => {
    if (!v.hasReliableLocation || v.distanceKm === null) {
      unreliableLocationCount += 1;
    }
    return {
      ...v,
      visitOrderIndex: index + 1,
    };
  });

  return { orderedVisits, unreliableLocationCount };
}

/**
 * Applies manual ASHA worker approval to reschedule a suggested earlier visit.
 * Works whether `suggestedEarlierDate` is already attached on the visit object or
 * needs to be derived from `patients` + `todayStr`.
 */
export function approveSuggestedReschedule(
  visits: ScheduledVisit[],
  visitId: string,
  patients?: PatientRecord[],
  todayStr?: string
): ScheduledVisit[] {
  return visits.map((v) => {
    if (v.id !== visitId) {
      return v;
    }

    let targetDate = v.suggestedEarlierDate;
    let targetTime = v.suggestedEarlierTime;

    if (!targetDate && patients && todayStr) {
      const [enriched] = generateUrgentScheduleSuggestions([v], patients, todayStr);
      targetDate = enriched?.suggestedEarlierDate;
      targetTime = enriched?.suggestedEarlierTime;
    }

    if (!targetDate) {
      return v;
    }

    return {
      ...v,
      scheduledDate: targetDate,
      scheduledTime: targetTime || v.scheduledTime,
      status: 'Rescheduled',
      suggestedEarlierDate: undefined,
      suggestedEarlierTime: undefined,
      suggestionReason: undefined,
    };
  });
}

export function dismissSuggestedReschedule(
  visits: ScheduledVisit[],
  visitId: string
): ScheduledVisit[] {
  return visits.map((v) => {
    if (v.id !== visitId) {
      return v;
    }
    return {
      ...v,
      suggestedEarlierDate: undefined,
      suggestedEarlierTime: undefined,
      suggestionReason: undefined,
      suggestionDismissed: true,
    };
  });
}
