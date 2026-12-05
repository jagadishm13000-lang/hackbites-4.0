import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  MapPin,
  MessageSquare,
  Navigation,
  Plus,
  X,
} from 'lucide-react';
import {
  PatientRecord,
  ScheduledVisit,
  VisitNotificationRecord,
} from '../types/portal';
import {
  buildMonthlyCalendarGrid,
  buildWeeklyCalendarDates,
  computeSuggestedVisitOrder,
  filterCalendarVisits,
  generateUrgentScheduleSuggestions,
  getUpcomingVisitsChronological,
  parseIsoDateParts,
  shiftCalendarMonth,
  shiftIsoDateDays,
  sortVisitsForDay,
  summarizeVisitsByDate,
  VisitCalendarFilter,
} from '../utils/scheduling';
import { DEMO_TODAY } from '../data/seedData';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatPatientDisplayName,
  getVisitCategoryMeta,
  getVisitStatusMeta,
  localizeVisitPurpose,
  RescheduleVisitModal,
  ScheduleEditVisitModal,
  VisitDetailsModal,
  VisitNotificationModal,
} from './CalendarModals';

interface SmartCalendarProps {
  visits: ScheduledVisit[];
  patients: PatientRecord[];
  isAuthorizedUnlocked: boolean;
  defaultViewMode?: 'monthly' | 'weekly' | 'daily';
  onApproveSuggestion: (visitId: string) => void;
  onDismissSuggestion: (visitId: string) => void;
  onApplyVisitOrder: (orderedIds: string[]) => void;
  onUpdateVisitStatus: (visitId: string, status: ScheduledVisit['status']) => void;
  onManualReschedule: (visitId: string, newDate: string, newTime: string) => void;
  onScheduleVisit: (newVisit: ScheduledVisit) => void;
  onEditVisit: (updatedVisit: ScheduledVisit) => void;
  onSaveVisitNotification: (visitId: string, notification: VisitNotificationRecord) => void;
  onOpenPatient: (patientId: string) => void;
  onQuickVisitForScheduled: (visit: ScheduledVisit) => void;
}

export const SmartCalendar: React.FC<SmartCalendarProps> = ({
  visits,
  patients,
  isAuthorizedUnlocked,
  defaultViewMode = 'monthly',
  onApproveSuggestion,
  onDismissSuggestion,
  onApplyVisitOrder,
  onUpdateVisitStatus,
  onManualReschedule,
  onScheduleVisit,
  onEditVisit,
  onSaveVisitNotification,
  onOpenPatient,
  onQuickVisitForScheduled,
}) => {
  const { lang, t } = useLanguage();

  const todayParts = useMemo(
    () => parseIsoDateParts(DEMO_TODAY) || { year: 2026, monthIndex0: 11, day: 5 },
    []
  );

  const [viewYear, setViewYear] = useState<number>(todayParts.year);
  const [viewMonth0, setViewMonth0] = useState<number>(todayParts.monthIndex0);
  const [selectedDate, setSelectedDate] = useState<string>(DEMO_TODAY);
  const [activeFilter, setActiveFilter] = useState<VisitCalendarFilter>('all');
  const [calendarViewMode, setCalendarViewMode] = useState<'monthly' | 'weekly' | 'daily'>(
    defaultViewMode
  );

  // Interactive Modals
  const [detailVisitId, setDetailVisitId] = useState<string | null>(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [editingVisit, setEditingVisit] = useState<ScheduledVisit | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<ScheduledVisit | null>(null);
  const [notifyTarget, setNotifyTarget] = useState<ScheduledVisit | null>(null);
  const [routeApprovedNotice, setRouteApprovedNotice] = useState(false);

  const patientMap = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);

  const monthNames = useMemo(() => t('monthNamesCsv').split(','), [t]);
  const weekdayLabels = useMemo(() => t('weekdayShortCsv').split(','), [t]);

  // Generate non-destructive earlier appointment suggestions for urgent follow-ups
  const visitsWithSuggestions = useMemo(
    () => generateUrgentScheduleSuggestions(visits, patients, DEMO_TODAY),
    [visits, patients]
  );

  const pendingSuggestions = useMemo(
    () => visitsWithSuggestions.filter((v) => Boolean(v.suggestedEarlierDate)),
    [visitsWithSuggestions]
  );

  // Filtered visits drive both calendar indicators and selected-day list
  const filteredVisits = useMemo(
    () => filterCalendarVisits(visitsWithSuggestions, activeFilter),
    [visitsWithSuggestions, activeFilter]
  );

  const daySummaryMap = useMemo(
    () => summarizeVisitsByDate(visitsWithSuggestions, activeFilter),
    [visitsWithSuggestions, activeFilter]
  );

  const calendarCells = useMemo(
    () => buildMonthlyCalendarGrid(viewYear, viewMonth0, DEMO_TODAY),
    [viewYear, viewMonth0]
  );

  const weeklyDays = useMemo(
    () => buildWeeklyCalendarDates(selectedDate, DEMO_TODAY),
    [selectedDate]
  );

  const selectedDayVisits = useMemo(
    () => sortVisitsForDay(filteredVisits.filter((v) => v.scheduledDate === selectedDate)),
    [filteredVisits, selectedDate]
  );

  const upcomingVisits = useMemo(
    () => getUpcomingVisitsChronological(visitsWithSuggestions, DEMO_TODAY, 6),
    [visitsWithSuggestions]
  );

  const suggestedOrderInfo = useMemo(() => {
    const scope = visitsWithSuggestions.filter((v) => v.scheduledDate === selectedDate);
    return computeSuggestedVisitOrder(scope.length > 0 ? scope : visitsWithSuggestions);
  }, [visitsWithSuggestions, selectedDate]);

  // Keep detail modal reactive to state changes (status update, edit, notification)
  const activeDetailVisit = useMemo(
    () => visitsWithSuggestions.find((v) => v.id === detailVisitId) || null,
    [visitsWithSuggestions, detailVisitId]
  );

  const handleNavigateMonth = (delta: number) => {
    const next = shiftCalendarMonth(viewYear, viewMonth0, delta);
    setViewYear(next.year);
    setViewMonth0(next.monthIndex0);
  };

  const handleGoToday = () => {
    setViewYear(todayParts.year);
    setViewMonth0(todayParts.monthIndex0);
    setSelectedDate(DEMO_TODAY);
  };

  const handleSelectDate = (dateStr: string) => {
    setSelectedDate(dateStr);
  };

  const handleOpenNewSchedule = (targetDate?: string) => {
    if (targetDate) setSelectedDate(targetDate);
    setEditingVisit(null);
    setShowScheduleModal(true);
  };

  const handleOpenEditVisit = (visit: ScheduledVisit) => {
    setDetailVisitId(null);
    setEditingVisit(visit);
    setShowScheduleModal(true);
  };

  const filterButtons: { id: VisitCalendarFilter; label: string }[] = [
    { id: 'all', label: t('allVisits') },
    { id: 'Upcoming', label: t('upcomingAll') },
    { id: 'Completed', label: t('filterCompleted') },
    { id: 'Missed', label: t('filterMissed') },
    { id: 'Urgent', label: t('urgentOnly') },
    { id: 'Follow-up', label: t('followUpLabel') },
    { id: 'Routine', label: t('routineOnly') },
  ];

  return (
    <div className="space-y-6" data-testid="visits-calendar-view">
      {/* Top Action & Filter Bar */}
      <section className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="hidden sm:block text-lg font-semibold text-slate-900">{t('calendarTitle')}</h2>
            <p className="text-xs text-stone-500 sm:mt-0.5">{t('calendarSubtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Monthly / Weekly / Daily Switcher */}
            <div
              className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg"
              role="group"
              aria-label="Calendar view mode"
            >
              {(
                [
                  { id: 'monthly', label: t('monthlyView') },
                  { id: 'weekly', label: t('weeklyView') },
                  { id: 'daily', label: t('dailyView') },
                ] as const
              ).map((modeOption) => (
                <button
                  key={modeOption.id}
                  type="button"
                  data-testid={`calendar-mode-${modeOption.id}`}
                  onClick={() => setCalendarViewMode(modeOption.id)}
                  className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    calendarViewMode === modeOption.id
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-stone-600 hover:text-slate-900'
                  }`}
                >
                  {modeOption.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleOpenNewSchedule(selectedDate)}
              data-testid="schedule-new-visit-btn"
              className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('scheduleNewVisit')}
            </button>
          </div>
        </div>

        {/* Simple Filter Bar */}
        <div
          className="flex flex-wrap items-center gap-1.5 p-1 bg-stone-100 rounded-lg w-fit max-w-full"
          role="group"
          aria-label="Calendar visits filter"
        >
          {filterButtons.map((f) => (
            <button
              key={f.id}
              type="button"
              data-testid={`calendar-filter-${f.id}`}
              onClick={() => setActiveFilter(f.id)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeFilter === f.id
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-stone-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* PRIMARY COMPONENT: Interactive Calendar (Monthly Default / Weekly / Daily) */}
      {calendarViewMode === 'monthly' && (
      <section
        aria-label={t('calendarTitle')}
        data-testid="monthly-calendar-card"
        className="bg-white border border-stone-200 rounded-xl p-4 sm:p-6 space-y-4"
      >
        {/* Month Header, Navigation & Legend */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-3">
            <h3
              data-testid="calendar-month-year"
              className="text-lg sm:text-xl font-bold text-slate-900 font-display min-w-[170px]"
            >
              {monthNames[viewMonth0]} {viewYear}
            </h3>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="prev-month-btn"
                onClick={() => handleNavigateMonth(-1)}
                aria-label={t('prevMonth')}
                title={t('prevMonth')}
                className="w-10 h-10 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-slate-700 flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-testid="today-btn"
                onClick={handleGoToday}
                className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[#0F6B5E] transition-colors whitespace-nowrap"
              >
                {t('todayBtn')}
              </button>

              <button
                type="button"
                data-testid="next-month-btn"
                onClick={() => handleNavigateMonth(1)}
                aria-label={t('nextMonth')}
                title={t('nextMonth')}
                className="w-10 h-10 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-slate-700 flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Priority Color Legend */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-stone-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600" aria-hidden="true" />
              {t('urgentOnly')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500" aria-hidden="true" />
              {t('followUpLabel')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0F6B5E]" aria-hidden="true" />
              {t('routineOnly')}
            </span>
          </div>
        </div>

        {/* 7-Column Weekday Header */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center border-b border-stone-100 pb-2">
          {weekdayLabels.map((dayLabel) => (
            <div
              key={dayLabel}
              className="text-[11px] sm:text-xs font-semibold uppercase tracking-wide text-stone-500 py-1"
            >
              {dayLabel}
            </div>
          ))}
        </div>

        {/* 7-Column Monthly Grid Cells */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2" data-testid="calendar-grid">
          {calendarCells.map((cell, idx) => {
            if (!cell.inCurrentMonth || !cell.dateStr || cell.dayNumber === null) {
              return (
                <div
                  key={`pad-${idx}`}
                  aria-hidden="true"
                  className="min-h-[60px] sm:min-h-[88px] rounded-xl bg-stone-50/50 border border-stone-100/80"
                />
              );
            }

            const dateStr = cell.dateStr;
            const summary = daySummaryMap[dateStr];
            const hasVisits = Boolean(summary && summary.total > 0);
            const isSelected = selectedDate === dateStr;
            const dayVisitsForPreview = hasVisits
              ? sortVisitsForDay(filteredVisits.filter((v) => v.scheduledDate === dateStr))
              : [];

            return (
              <button
                key={dateStr}
                type="button"
                data-testid={`calendar-day-${dateStr}`}
                data-has-visits={hasVisits ? 'true' : 'false'}
                aria-pressed={isSelected}
                aria-label={`${dateStr}${hasVisits ? `, ${summary.total} visits` : ''}`}
                onClick={() => handleSelectDate(dateStr)}
                className={`min-h-[62px] sm:min-h-[88px] p-1 sm:p-2.5 rounded-xl border text-left flex flex-col justify-between transition-colors overflow-hidden ${
                  isSelected
                    ? 'bg-teal-50/90 border-2 border-[#0F6B5E]'
                    : cell.isToday
                    ? 'bg-stone-50 border-2 border-[#0F6B5E]/50 hover:border-[#0F6B5E]'
                    : 'bg-white border-stone-200 hover:border-stone-400 hover:bg-stone-50/70'
                }`}
              >
                {/* Top Row: Day Number + Today or Visit Count */}
                <div className="flex items-center justify-between gap-0.5 sm:gap-1 w-full">
                  <span
                    className={`text-[11px] sm:text-sm font-mono tabular-nums leading-none shrink-0 ${
                      cell.isToday
                        ? 'inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#0F6B5E] text-white font-bold'
                        : isSelected
                        ? 'font-bold text-[#0F6B5E]'
                        : 'font-semibold text-slate-900'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>

                  {/* Visit Count Badge — ONLY when scheduled visits exist */}
                  {hasVisits && (
                    <span
                      data-testid={`day-count-${dateStr}`}
                      className="text-[10px] sm:text-[11px] font-mono tabular-nums font-bold px-1 sm:px-1.5 py-0.5 rounded-md bg-stone-100 text-slate-800 leading-none shrink-0"
                    >
                      {summary.total}
                    </span>
                  )}
                </div>

                {/* Bottom Row: Priority Dots + Compact Desktop Preview (Clean when empty!) */}
                {hasVisits ? (
                  <div className="space-y-1 w-full mt-1">
                    {dayVisitsForPreview[0] && (
                      <div className="hidden md:block text-[10px] font-mono truncate text-stone-700 leading-tight">
                        {dayVisitsForPreview[0].scheduledTime} {dayVisitsForPreview[0].householdCode}
                      </div>
                    )}
                    <div
                      className="flex items-center gap-1 flex-wrap"
                      data-testid={`day-dots-${dateStr}`}
                    >
                      {summary.urgentCount > 0 && (
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-red-600 shrink-0"
                          title={`${summary.urgentCount} ${t('urgentOnly')}`}
                        />
                      )}
                      {summary.followUpCount > 0 && (
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0"
                          title={`${summary.followUpCount} ${t('followUpLabel')}`}
                        />
                      )}
                      {summary.routineCount > 0 && (
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-[#0F6B5E] shrink-0"
                          title={`${summary.routineCount} ${t('routineOnly')}`}
                        />
                      )}
                      {cell.isToday && (
                        <span className="hidden sm:inline text-[10px] font-medium text-[#0F6B5E] ml-auto">
                          {t('todayBadge')}
                        </span>
                      )}
                    </div>
                  </div>
                ) : cell.isToday ? (
                  <div className="hidden sm:block text-[10px] font-medium text-[#0F6B5E] mt-auto">
                    {t('todayBadge')}
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>
      )}

      {calendarViewMode === 'weekly' && (
        <section
          aria-label={t('weeklyView')}
          data-testid="weekly-calendar-card"
          className="bg-white border border-stone-200 rounded-xl p-4 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-slate-900 font-display">
              {t('weeklyView')} · <span className="font-mono">{weeklyDays[0]?.dateStr}</span> –{' '}
              <span className="font-mono">{weeklyDays[6]?.dateStr}</span>
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftIsoDateDays(d, -7))}
                aria-label={t('prevMonth')}
                className="w-10 h-10 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-slate-700 flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleGoToday}
                className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[#0F6B5E]"
              >
                {t('todayBtn')}
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftIsoDateDays(d, 7))}
                aria-label={t('nextMonth')}
                className="w-10 h-10 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-slate-700 flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
            {weeklyDays.map((day) => {
              const dayVisits = sortVisitsForDay(
                filteredVisits.filter((v) => v.scheduledDate === day.dateStr)
              );
              const isSelected = selectedDate === day.dateStr;
              return (
                <div
                  key={day.dateStr}
                  className={`rounded-xl border p-3 space-y-2 transition-colors ${
                    isSelected
                      ? 'bg-teal-50/70 border-2 border-[#0F6B5E]'
                      : day.isToday
                      ? 'bg-stone-50 border-[#0F6B5E]/50'
                      : 'bg-white border-stone-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectDate(day.dateStr)}
                    className="w-full flex items-center justify-between text-left"
                  >
                    <span className="text-xs font-semibold text-stone-500">
                      {weekdayLabels[day.weekdayIndex]}
                    </span>
                    <span
                      className={`text-sm font-mono tabular-nums font-bold ${
                        day.isToday
                          ? 'px-1.5 py-0.5 rounded bg-[#0F6B5E] text-white'
                          : 'text-slate-900'
                      }`}
                    >
                      {day.dayNumber}
                    </span>
                  </button>

                  {dayVisits.length === 0 ? (
                    <p className="text-[11px] text-stone-400 py-2">—</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {dayVisits.map((v) => {
                        const catMeta = getVisitCategoryMeta(v.category, t);
                        return (
                          <li key={v.id}>
                            <button
                              type="button"
                              onClick={() => {
                                handleSelectDate(day.dateStr);
                                setDetailVisitId(v.id);
                              }}
                              className="w-full text-left p-2 rounded-lg bg-white border border-stone-200 hover:border-[#0F6B5E] text-[11px] space-y-0.5"
                            >
                              <div className="flex items-center justify-between font-mono">
                                <span className="font-semibold text-slate-900">{v.scheduledTime}</span>
                                <span className={`w-2 h-2 rounded-full ${catMeta.dotClass}`} />
                              </div>
                              <div className="font-medium text-slate-800 truncate">{v.householdCode}</div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {calendarViewMode === 'daily' && (
        <section
          aria-label={t('dailyView')}
          data-testid="daily-calendar-card"
          className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <div className="text-xs text-stone-500">{t('dailyView')}</div>
            <h3 className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900">
              {selectedDate}
              {selectedDate === DEMO_TODAY && (
                <span className="ml-2 text-xs font-sans font-semibold text-[#0F6B5E]">
                  ({t('todayBadge')})
                </span>
              )}
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftIsoDateDays(d, -1))}
              aria-label={t('prevMonth')}
              className="w-10 h-10 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-slate-700 flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleGoToday}
              className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[#0F6B5E]"
            >
              {t('todayBtn')}
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftIsoDateDays(d, 1))}
              aria-label={t('nextMonth')}
              className="w-10 h-10 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-slate-700 flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* SELECTED DATE VISITS SECTION (Directly below Monthly Calendar) */}
      <section
        aria-label={`${t('selectedDateVisitsTitle')} ${selectedDate}`}
        data-testid="selected-day-section"
        className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-[#0F6B5E]" aria-hidden="true" />
              <span>
                {t('selectedDateVisitsTitle')}{' '}
                <span className="font-mono tabular-nums">{selectedDate}</span>
                {selectedDate === DEMO_TODAY && (
                  <span className="ml-2 text-xs font-medium text-[#0F6B5E]">
                    ({t('todayBadge')})
                  </span>
                )}
              </span>
            </h3>
          </div>

          <button
            type="button"
            onClick={() => handleOpenNewSchedule(selectedDate)}
            className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-[#0F6B5E] bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {t('scheduleNewVisit')}
          </button>
        </div>

        {selectedDayVisits.length === 0 ? (
          <div
            data-testid="empty-day-state"
            className="py-8 px-4 text-center bg-stone-50/70 border border-dashed border-stone-200 rounded-xl space-y-3"
          >
            <p className="text-sm font-medium text-slate-800">{t('noVisitsForDay')}</p>
            <button
              type="button"
              data-testid="empty-day-schedule-btn"
              onClick={() => handleOpenNewSchedule(selectedDate)}
              className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('scheduleNewVisit')}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {selectedDayVisits.map((visit) => {
              const patient = patientMap.get(visit.patientId);
              const displayName = formatPatientDisplayName(visit, patient, isAuthorizedUnlocked);
              const catMeta = getVisitCategoryMeta(visit.category, t);
              const statusMeta = getVisitStatusMeta(visit.status, t);

              return (
                <article
                  key={visit.id}
                  data-testid={`day-visit-card-${visit.householdCode}`}
                  className="border border-stone-200 rounded-xl p-4 space-y-3 bg-white hover:border-stone-300 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-stone-600">
                      <span className="font-semibold text-slate-900">{visit.scheduledTime}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-900">{visit.householdCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`inline-flex items-center gap-1 ${catMeta.textClass}`}>
                        <span className={`w-2 h-2 rounded-full ${catMeta.dotClass}`} aria-hidden="true" />
                        {catMeta.label}
                      </span>
                    </div>

                    <span
                      data-testid={`visit-status-${visit.householdCode}`}
                      className={`text-xs px-2 py-0.5 rounded-md border ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => setDetailVisitId(visit.id)}
                        className="text-base font-semibold text-slate-900 hover:text-[#0F6B5E] text-left transition-colors"
                      >
                        {displayName}
                      </button>
                      <p className="text-sm text-stone-600 mt-0.5">
                        {localizeVisitPurpose(visit.purpose, lang)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {visit.status !== 'Completed' && visit.status !== 'Cancelled' && (
                        <button
                          type="button"
                          data-testid={`calendar-start-visit-${visit.householdCode}`}
                          onClick={() => onQuickVisitForScheduled(visit)}
                          className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center gap-1.5"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          {t('startVisitBtn')}
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid={`open-details-${visit.householdCode}`}
                        onClick={() => setDetailVisitId(visit.id)}
                        className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-slate-800 bg-stone-100 hover:bg-stone-200 rounded-lg"
                      >
                        {t('viewDetails')}
                      </button>
                      <button
                        type="button"
                        data-testid={`quick-notify-${visit.householdCode}`}
                        onClick={() => setNotifyTarget(visit)}
                        className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-[#0F6B5E] bg-teal-50 hover:bg-teal-100 rounded-lg inline-flex items-center gap-1.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        {t('notifyHousehold')}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500 pt-1 border-t border-stone-100">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                      {visit.villageCluster}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#0F6B5E]" aria-hidden="true" />
                      {t('availableLabel')}: {visit.patientAvailability}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <BellRing className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                      {visit.notification?.status || t('notifNotSent')}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Suggested Earlier Appointments (Urgency-First, Manual Approval Required) */}
      {pendingSuggestions.length > 0 && (
        <section
          aria-label={t('suggestedEarlierTitle')}
          className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-amber-950 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              {t('suggestedEarlierTitle')} ({pendingSuggestions.length})
            </h3>
            <span className="text-xs text-amber-800">{t('neverAutoRescheduled')}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {pendingSuggestions.map((s) => {
              const patient = patientMap.get(s.patientId);
              const displayName = formatPatientDisplayName(s, patient, isAuthorizedUnlocked);
              return (
                <div
                  key={s.id}
                  data-testid={`suggestion-card-${s.householdCode}`}
                  className="bg-white border border-amber-200 rounded-lg p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="font-semibold text-slate-900">
                      {s.householdCode} · {displayName}
                    </span>
                    <span className="text-red-700 font-semibold">{t('urgentOnly')}</span>
                  </div>
                  <p className="text-xs text-stone-700">{s.suggestionReason}</p>
                  <div className="text-xs font-mono tabular-nums text-slate-800">
                    {s.scheduledDate} {s.scheduledTime} →{' '}
                    <span className="font-semibold text-[#0F6B5E]">
                      {s.suggestedEarlierDate} {s.suggestedEarlierTime}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onApproveSuggestion(s.id)}
                      className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      {t('approveReschedule')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDismissSuggestion(s.id)}
                      className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-lg inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      {t('keepExisting')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Bottom Two-Column Section: Compact Upcoming Visits + Suggested Proximity Order */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Compact Upcoming Scheduled Visits */}
        <section
          aria-label={t('upcomingVisitsTitle')}
          data-testid="upcoming-visits-section"
          className="xl:col-span-2 bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
            <h3 className="text-base font-semibold text-slate-900">{t('upcomingVisitsTitle')}</h3>
            <span className="text-xs font-mono tabular-nums text-stone-500">
              {upcomingVisits.length}
            </span>
          </div>

          {upcomingVisits.length === 0 ? (
            <p className="text-xs text-stone-500 py-4">{t('noUpcomingVisits')}</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {upcomingVisits.map((v) => {
                const patient = patientMap.get(v.patientId);
                const displayName = formatPatientDisplayName(v, patient, isAuthorizedUnlocked);
                const catMeta = getVisitCategoryMeta(v.category, t);
                const statusMeta = getVisitStatusMeta(v.status, t);

                return (
                  <li key={v.id} className="py-2.5 first:pt-1 last:pb-1">
                    <button
                      type="button"
                      onClick={() => {
                        const parts = parseIsoDateParts(v.scheduledDate);
                        if (parts) {
                          setViewYear(parts.year);
                          setViewMonth0(parts.monthIndex0);
                        }
                        setSelectedDate(v.scheduledDate);
                        setDetailVisitId(v.id);
                      }}
                      className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 rounded-lg hover:bg-stone-50 transition-colors"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {v.scheduledDate} · {v.scheduledTime}
                        </span>
                        <span aria-hidden="true" className="text-stone-300">
                          |
                        </span>
                        <span className="font-medium text-slate-800">
                          {v.householdCode} · {displayName}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 text-xs shrink-0">
                        <span className={`inline-flex items-center gap-1 ${catMeta.textClass}`}>
                          <span className={`w-2 h-2 rounded-full ${catMeta.dotClass}`} aria-hidden="true" />
                          {catMeta.label}
                        </span>
                        <span className={`px-2 py-0.5 rounded border ${statusMeta.badgeClass}`}>
                          {statusMeta.label}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Suggested Proximity Visit Order Panel (Urgency-First) */}
        <aside className="bg-white border border-stone-200 rounded-xl p-5 space-y-4 h-fit">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Navigation className="w-4 h-4 text-[#0F6B5E]" aria-hidden="true" />
              {t('suggestedVisitOrder')}
            </h3>
            <p className="text-xs text-stone-500">
              {lang === 'kn'
                ? 'ಮೊದಲು ತುರ್ತು ಭೇಟಿಗಳು, ನಂತರ ಲಭ್ಯವಿರುವ ದೂರದ ಆಧಾರದಲ್ಲಿ ಕ್ರಮಬದ್ಧ ಭೇಟಿಗಳು.'
                : 'Urgent visits first, then nearest proximity where reliable village coordinates exist.'}
            </p>
          </div>

          {suggestedOrderInfo.unreliableLocationCount > 0 && (
            <div className="p-3 bg-stone-50 border border-stone-200 rounded-lg text-xs text-stone-700">
              {suggestedOrderInfo.unreliableLocationCount} household(s) lack verified GPS coordinates and are placed after localized stops in their priority tier.
            </div>
          )}

          <ol className="space-y-2.5">
            {suggestedOrderInfo.orderedVisits.map((v) => {
              const catMeta = getVisitCategoryMeta(v.category, t);
              return (
                <li key={v.id} className="p-3 rounded-lg bg-stone-50 border border-stone-200/80 text-xs space-y-1">
                  <div className="flex items-center justify-between font-mono tabular-nums">
                    <span className="font-semibold text-slate-900">
                      {v.visitOrderIndex}. {v.householdCode}
                    </span>
                    <span className={catMeta.textClass}>{catMeta.label}</span>
                  </div>
                  <div className="text-stone-700 font-medium">
                    {formatPatientDisplayName(v, patientMap.get(v.patientId), isAuthorizedUnlocked)}
                  </div>
                  <div className="text-stone-500 font-mono tabular-nums">
                    {v.villageCluster} ·{' '}
                    {v.hasReliableLocation && v.distanceKm !== null
                      ? `${v.distanceKm.toFixed(1)} km`
                      : 'No GPS — verify landmark'}
                  </div>
                </li>
              );
            })}
          </ol>

          <button
            type="button"
            onClick={() => {
              onApplyVisitOrder(suggestedOrderInfo.orderedVisits.map((v) => v.id));
              setRouteApprovedNotice(true);
              setTimeout(() => setRouteApprovedNotice(false), 3000);
            }}
            disabled={suggestedOrderInfo.orderedVisits.length === 0}
            className="w-full min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] disabled:opacity-40 rounded-lg transition-colors"
          >
            {t('approveVisitOrder')}
          </button>

          {routeApprovedNotice && (
            <p className="text-xs font-medium text-[#0F6B5E] text-center">
              Visit order approved and applied to schedule.
            </p>
          )}
        </aside>
      </div>

      {/* Modals */}
      <VisitDetailsModal
        visit={activeDetailVisit}
        patient={activeDetailVisit ? patientMap.get(activeDetailVisit.patientId) : undefined}
        isAuthorizedUnlocked={isAuthorizedUnlocked}
        onClose={() => setDetailVisitId(null)}
        onOpenPatient={onOpenPatient}
        onEditVisit={handleOpenEditVisit}
        onReschedule={(v) => {
          setDetailVisitId(null);
          setRescheduleTarget(v);
        }}
        onUpdateStatus={onUpdateVisitStatus}
        onOpenNotify={(v) => {
          setDetailVisitId(null);
          setNotifyTarget(v);
        }}
        onQuickVisitForScheduled={onQuickVisitForScheduled}
      />

      <ScheduleEditVisitModal
        isOpen={showScheduleModal}
        editingVisit={editingVisit}
        initialDate={selectedDate}
        patients={patients}
        existingVisits={visits}
        isAuthorizedUnlocked={isAuthorizedUnlocked}
        onClose={() => {
          setShowScheduleModal(false);
          setEditingVisit(null);
        }}
        onSaveNew={(newVisit) => {
          const parts = parseIsoDateParts(newVisit.scheduledDate);
          if (parts) {
            setViewYear(parts.year);
            setViewMonth0(parts.monthIndex0);
          }
          setSelectedDate(newVisit.scheduledDate);
          onScheduleVisit(newVisit);
        }}
        onSaveEdit={(updated) => {
          const parts = parseIsoDateParts(updated.scheduledDate);
          if (parts) {
            setViewYear(parts.year);
            setViewMonth0(parts.monthIndex0);
          }
          setSelectedDate(updated.scheduledDate);
          onEditVisit(updated);
        }}
      />

      <RescheduleVisitModal
        visit={rescheduleTarget}
        existingVisits={visits}
        onClose={() => setRescheduleTarget(null)}
        onSave={(visitId, newDate, newTime) => {
          const parts = parseIsoDateParts(newDate);
          if (parts) {
            setViewYear(parts.year);
            setViewMonth0(parts.monthIndex0);
          }
          setSelectedDate(newDate);
          onManualReschedule(visitId, newDate, newTime);
        }}
      />

      <VisitNotificationModal
        visit={notifyTarget}
        patients={patients}
        isAuthorizedUnlocked={isAuthorizedUnlocked}
        onClose={() => setNotifyTarget(null)}
        onSaveNotification={onSaveVisitNotification}
      />
    </div>
  );
};
