import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  LayoutDashboard,
  MapPin,
  PackageCheck,
  Plus,
  RefreshCw,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  BenefitDistributionRecord,
  EscalationRecord,
  PatientRecord,
  ScheduledVisit,
} from '../types/portal';
import { ASHA_PROFILE, DEMO_TODAY } from '../data/seedData';
import { AshaTodayTask, buildTodayTasks } from '../utils/homeTasks';
import { useLanguage } from '../i18n/LanguageContext';

export type HomeDestination =
  | 'beneficiaries'
  | 'dashboard'
  | 'calendar'
  | 'benefits'
  | 'escalations'
  | 'info'
  | 'reports';

export type QuickActionKind = 'register' | 'schedule' | 'benefit' | 'followup' | 'referral';

interface AshaHomeProps {
  patients: PatientRecord[];
  scheduledVisits: ScheduledVisit[];
  benefitDistributions: BenefitDistributionRecord[];
  escalations: EscalationRecord[];
  isAuthorizedUnlocked: boolean;
  onNavigate: (view: HomeDestination) => void;
  onOpenPatient: (patientId: string) => void;
  onStartVisit: (task: AshaTodayTask) => void;
  onCompleteTask: (task: AshaTodayTask) => void;
  onRescheduleTask: (visit: ScheduledVisit) => void;
  onQuickAction: (action: QuickActionKind) => void;
}

export const AshaHome: React.FC<AshaHomeProps> = ({
  patients,
  scheduledVisits,
  benefitDistributions,
  escalations,
  isAuthorizedUnlocked,
  onNavigate,
  onOpenPatient,
  onStartVisit,
  onCompleteTask,
  onRescheduleTask,
  onQuickAction,
}) => {
  const { lang, t } = useLanguage();

  const metrics = useMemo(() => {
    const urgentCount = patients.filter((p) => p.followUpPriority === 'urgent').length;
    const todaysVisitsCount = scheduledVisits.filter(
      (v) => v.scheduledDate === DEMO_TODAY && v.status !== 'Cancelled'
    ).length;
    const pendingFollowUpsCount = patients.reduce(
      (sum, p) => sum + p.pendingFollowUps.filter((f) => !f.completed).length,
      0
    );
    const pendingBenefitsCount = benefitDistributions.filter(
      (b) => b.status === 'Partial' || b.status === 'Not Received'
    ).length;
    const pendingReferralsCount = escalations.filter((e) => e.status !== 'Resolved').length;

    return {
      totalRegistered: patients.length,
      todaysVisitsCount,
      urgentCount,
      pendingFollowUpsCount,
      pendingBenefitsCount,
      pendingReferralsCount,
    };
  }, [patients, scheduledVisits, benefitDistributions, escalations]);

  const todayTasks = useMemo(
    () => buildTodayTasks(scheduledVisits, patients, DEMO_TODAY, isAuthorizedUnlocked),
    [scheduledVisits, patients, isAuthorizedUnlocked]
  );

  const quickActions: {
    id: QuickActionKind;
    label: string;
    icon: React.FC<{ className?: string }>;
    primary?: boolean;
  }[] = [
    { id: 'register', label: t('registerPatient'), icon: UserPlus, primary: true },
    { id: 'schedule', label: t('actionScheduleVisit'), icon: Calendar },
    { id: 'benefit', label: t('actionRecordBenefit'), icon: PackageCheck },
    { id: 'followup', label: t('actionAddFollowUp'), icon: Plus },
    { id: 'referral', label: t('actionCreateReferral'), icon: AlertTriangle },
  ];

  const moduleCards: {
    id: HomeDestination;
    title: string;
    desc: string;
    countLabel: string;
    icon: React.FC<{ className?: string }>;
    accentClass: string;
  }[] = [
    {
      id: 'beneficiaries',
      title: t('cardPatientsTitle'),
      desc: t('cardPatientsDesc'),
      countLabel: `${metrics.totalRegistered}`,
      icon: Users,
      accentClass: 'bg-teal-50 text-[#0F6B5E]',
    },
    {
      id: 'calendar',
      title: t('cardCalendarTitle'),
      desc: t('cardCalendarDesc'),
      countLabel: `${metrics.todaysVisitsCount} ${t('todayBadge')}`,
      icon: Calendar,
      accentClass: 'bg-teal-50 text-[#0F6B5E]',
    },
    {
      id: 'benefits',
      title: t('cardBenefitsTitle'),
      desc: t('cardBenefitsDesc'),
      countLabel: `${metrics.pendingBenefitsCount}`,
      icon: PackageCheck,
      accentClass: 'bg-amber-50 text-amber-800',
    },
    {
      id: 'escalations',
      title: t('cardEscalationsTitle'),
      desc: t('cardEscalationsDesc'),
      countLabel: `${metrics.pendingReferralsCount}`,
      icon: AlertTriangle,
      accentClass: 'bg-red-50 text-red-700',
    },
    {
      id: 'info',
      title: t('cardInfoTitle'),
      desc: t('cardInfoDesc'),
      countLabel: lang === 'kn' ? 'ಕನ್ನಡ / EN' : 'EN / ಕನ್ನಡ',
      icon: BookOpen,
      accentClass: 'bg-stone-100 text-slate-800',
    },
    {
      id: 'reports',
      title: t('navReports'),
      desc: t('reportsSubtitle'),
      countLabel: 'CSV',
      icon: LayoutDashboard,
      accentClass: 'bg-stone-100 text-[#0F6B5E]',
    },
  ];

  const getPriorityBadge = (priority: AshaTodayTask['priority']) => {
    if (priority === 'urgent') {
      return {
        label: t('urgentOnly'),
        cls: 'bg-red-50 text-red-700 border-red-200',
      };
    }
    if (priority === 'follow_up') {
      return {
        label: t('followUpFilter'),
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    }
    return {
      label: t('routineOnly'),
      cls: 'bg-teal-50 text-[#0F6B5E] border-teal-200',
    };
  };

  const getStatusBadge = (status: AshaTodayTask['status']) => {
    if (status === 'Completed') {
      return { label: t('taskStatusCompleted'), cls: 'bg-teal-50 text-[#0F6B5E] border-teal-200' };
    }
    if (status === 'Missed') {
      return { label: t('taskStatusMissed'), cls: 'bg-red-50 text-red-700 border-red-200' };
    }
    if (status === 'Rescheduled') {
      return { label: t('taskStatusRescheduled'), cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    }
    return { label: t('taskStatusPending'), cls: 'bg-stone-100 text-slate-700 border-stone-200' };
  };

  return (
    <div className="space-y-6" data-testid="asha-home-view">
      {/* 1. Personalized Welcome Banner */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={ASHA_PROFILE.avatarPath}
            alt={ASHA_PROFILE.name}
            referrerPolicy="no-referrer"
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border border-stone-200 bg-stone-100 shrink-0"
          />
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#0F6B5E]">
              {t('brandName')} · {t('platformSubtitle')}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 font-display text-balance">
              {t('welcomeGreeting')}, {ASHA_PROFILE.name}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">
              <span className="font-medium text-slate-800">{t('assignedAreaLabel')}:</span>{' '}
              {lang === 'kn' ? ASHA_PROFILE.blockKn : ASHA_PROFILE.block}
              <span className="mx-2 text-stone-300" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-stone-500">{ASHA_PROFILE.workerId}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('beneficiaries')}
          className="min-h-[44px] px-4 py-2.5 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          {t('navPatients')}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </section>

      {/* 2. Summary Overview Cards (6 clear tiles) */}
      <section aria-label={t('homeTitle')} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('beneficiaries')}
          className="bg-white border border-stone-200 hover:border-teal-700/40 rounded-xl p-4 text-left transition-colors"
        >
          <div className="text-xs text-stone-500 line-clamp-2">{t('totalRegistered')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1.5">
            {metrics.totalRegistered}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('calendar')}
          className="bg-white border border-stone-200 hover:border-teal-700/40 rounded-xl p-4 text-left transition-colors"
        >
          <div className="text-xs text-stone-500 line-clamp-2">{t('todaysScheduledVisits')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#0F6B5E] mt-1.5">
            {metrics.todaysVisitsCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('beneficiaries')}
          className="bg-white border border-stone-200 hover:border-red-300 rounded-xl p-4 text-left transition-colors"
        >
          <div className="text-xs text-stone-500 line-clamp-2">{t('urgentCases')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-red-700 mt-1.5">
            {metrics.urgentCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('escalations')}
          className="bg-white border border-stone-200 hover:border-amber-300 rounded-xl p-4 text-left transition-colors"
        >
          <div className="text-xs text-stone-500 line-clamp-2">{t('followUpsDue')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-amber-700 mt-1.5">
            {metrics.pendingFollowUpsCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('escalations')}
          className="bg-white border border-stone-200 hover:border-red-300 rounded-xl p-4 text-left transition-colors"
        >
          <div className="text-xs text-stone-500 line-clamp-2">{t('pendingReferrals')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-red-700 mt-1.5">
            {metrics.pendingReferralsCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('benefits')}
          className="bg-white border border-stone-200 hover:border-amber-300 rounded-xl p-4 text-left transition-colors"
        >
          <div className="text-xs text-stone-500 line-clamp-2">{t('pendingBenefits')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-amber-800 mt-1.5">
            {metrics.pendingBenefitsCount}
          </div>
        </button>
      </section>

      {/* 3. Quick Actions Row */}
      <section className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-3" aria-label={t('quickActionsTitle')}>
        <h3 className="text-sm font-semibold text-slate-900">{t('quickActionsTitle')}</h3>
        <div className="flex flex-wrap items-center gap-2.5">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.id}
                type="button"
                data-testid={`quick-action-${act.id}`}
                onClick={() => onQuickAction(act.id)}
                className={`min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                  act.primary
                    ? 'bg-[#0F6B5E] hover:bg-[#0C574C] text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {act.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Today's Tasks (Primary Actionable List) */}
      <section
        aria-label={t('todaysTasksTitle')}
        data-testid="todays-tasks-section"
        className="bg-white border border-stone-200 rounded-xl p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-[#0F6B5E]" aria-hidden="true" />
              {t('todaysTasksTitle')}
              <span className="text-xs font-mono tabular-nums px-2 py-0.5 rounded-md bg-stone-100 text-slate-700">
                {todayTasks.length}
              </span>
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              {t('todaysTasksSubtitle')} · <span className="font-mono">{DEMO_TODAY}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="text-xs font-medium text-[#0F6B5E] hover:underline self-start sm:self-auto"
          >
            {t('navCalendar')} →
          </button>
        </div>

        {todayTasks.length === 0 ? (
          <div
            data-testid="todays-tasks-empty"
            className="p-8 text-center bg-stone-50/70 border border-dashed border-stone-200 rounded-xl space-y-3"
          >
            <CheckCircle2 className="w-8 h-8 text-[#0F6B5E] mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-800">{t('noTasksToday')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {todayTasks.map((task) => {
              const prioMeta = getPriorityBadge(task.priority);
              const statusMeta = getStatusBadge(task.status);
              const isCompleted = task.status === 'Completed';

              return (
                <article
                  key={task.id}
                  data-testid={`today-task-${task.householdCode}`}
                  className={`border rounded-xl p-4 space-y-3 transition-colors ${
                    isCompleted ? 'bg-stone-50/80 border-stone-200/80' : 'bg-white border-stone-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-stone-600">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                        <Clock className="w-3.5 h-3.5 text-[#0F6B5E]" aria-hidden="true" />
                        {task.scheduledTime}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-900">{task.householdCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-sans">
                        <MapPin className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                        {task.villageCluster}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded border font-semibold ${prioMeta.cls}`}>
                        {prioMeta.label}
                      </span>
                      <span className={`px-2 py-0.5 rounded border font-medium ${statusMeta.cls}`}>
                        {statusMeta.label}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-base font-semibold text-slate-900">
                        {task.patientDisplayName}
                      </div>
                      <p className="text-xs sm:text-sm text-stone-600">{task.description}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!isCompleted && (
                        <button
                          type="button"
                          data-testid={`task-start-visit-${task.householdCode}`}
                          onClick={() => onStartVisit(task)}
                          className="min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center gap-1.5"
                        >
                          <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                          {t('startVisitBtn')}
                        </button>
                      )}

                      {!isCompleted && (
                        <button
                          type="button"
                          data-testid={`task-complete-${task.householdCode}`}
                          onClick={() => onCompleteTask(task)}
                          className="min-h-[42px] px-3 py-2 text-xs font-medium text-[#0F6B5E] bg-teal-50 hover:bg-teal-100 rounded-lg inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {t('completeTaskBtn')}
                        </button>
                      )}

                      {task.scheduledVisit && !isCompleted && (
                        <button
                          type="button"
                          onClick={() => onRescheduleTask(task.scheduledVisit!)}
                          className="min-h-[42px] px-3 py-2 text-xs font-medium text-slate-700 bg-stone-100 hover:bg-stone-200 rounded-lg inline-flex items-center gap-1"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          {t('reschedule')}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenPatient(task.patientId)}
                        className="min-h-[42px] px-3 py-2 text-xs font-medium text-slate-700 border border-stone-200 hover:bg-stone-50 rounded-lg"
                      >
                        {t('viewPatientBtn')}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Compact Fieldwork Modules Grid */}
      <section className="space-y-3" aria-label={t('quickModulesHeading')}>
        <h3 className="text-base font-semibold text-slate-900">{t('quickModulesHeading')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {moduleCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                data-testid={`home-card-${card.id}`}
                onClick={() => onNavigate(card.id)}
                className="bg-white border border-stone-200 hover:border-[#0F6B5E] rounded-xl p-5 text-left flex flex-col justify-between gap-4 min-h-[136px] transition-colors group"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.accentClass}`}>
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-mono tabular-nums font-semibold text-stone-500">
                    {card.countLabel}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-base font-semibold text-slate-900 group-hover:text-[#0F6B5E] transition-colors flex items-center justify-between gap-2">
                    <span>{card.title}</span>
                    <ArrowRight className="w-4 h-4 shrink-0 text-stone-400 group-hover:text-[#0F6B5E] transition-colors" aria-hidden="true" />
                  </div>
                  <p className="text-xs text-stone-600 leading-relaxed line-clamp-2">{card.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
