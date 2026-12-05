import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardPlus,
  Lock,
  Search,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import {
  EscalationRecord,
  FollowUpPriority,
  PatientRecord,
} from '../types/portal';
import {
  getAdminFollowUpLabel,
  getMentalWellnessIndicator,
  getObstetricRiskLabel,
  getPriorityLabel,
  sortPatientsByPriority,
} from '../utils/triage';
import { useLanguage } from '../i18n/LanguageContext';

import { ASHA_PROFILE } from '../data/seedData';

interface PriorityDashboardProps {
  patients: PatientRecord[];
  escalations: EscalationRecord[];
  isAuthorizedUnlocked: boolean;
  onUnlockRequest: () => void;
  onSelectPatient: (patientId: string) => void;
  onQuickVisit: (patient: PatientRecord) => void;
  onStartEpds: (patient: PatientRecord) => void;
  onOpenRegister: () => void;
  mode: 'priority' | 'directory';
}

export const PriorityDashboard: React.FC<PriorityDashboardProps> = ({
  patients,
  escalations,
  isAuthorizedUnlocked,
  onUnlockRequest,
  onSelectPatient,
  onQuickVisit,
  onStartEpds,
  onOpenRegister,
  mode,
}) => {
  const { lang, t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | FollowUpPriority>('all');
  const [phaseFilter, setPhaseFilter] = useState<'all' | 'Antenatal' | 'Postpartum'>('all');
  const [villageFilter, setVillageFilter] = useState<string>('all');
  const [workerFilter, setWorkerFilter] = useState<string>('all');

  const sortedPatients = useMemo(() => sortPatientsByPriority(patients), [patients]);

  const villages = useMemo(
    () => Array.from(new Set(patients.map((p) => p.villageCluster))).sort(),
    [patients]
  );

  const workers = useMemo(
    () =>
      Array.from(
        new Set(patients.map((p) => p.assignedAshaName || ASHA_PROFILE.name))
      ).sort(),
    [patients]
  );

  const counts = useMemo(() => {
    return {
      urgent: patients.filter((p) => p.followUpPriority === 'urgent').length,
      followUp: patients.filter((p) => p.followUpPriority === 'follow_up').length,
      routine: patients.filter((p) => p.followUpPriority === 'routine').length,
      openEscalations: escalations.filter((e) => e.status !== 'Resolved').length,
    };
  }, [patients, escalations]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedPatients.filter((p) => {
      if (priorityFilter !== 'all' && p.followUpPriority !== priorityFilter) {
        return false;
      }
      if (phaseFilter !== 'all' && p.phase !== phaseFilter) {
        return false;
      }
      if (villageFilter !== 'all' && p.villageCluster !== villageFilter) {
        return false;
      }
      const workerName = p.assignedAshaName || ASHA_PROFILE.name;
      if (workerFilter !== 'all' && workerName !== workerFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      const searchable = [
        p.householdCode,
        p.sharedPatientId || '',
        p.pseudonym,
        p.firstName,
        p.villageCluster,
        p.pregnancyStage,
        workerName,
        isAuthorizedUnlocked ? p.fullName : '',
      ]
        .join(' ')
        .toLowerCase();
      return searchable.includes(q);
    });
  }, [
    sortedPatients,
    searchQuery,
    priorityFilter,
    phaseFilter,
    villageFilter,
    workerFilter,
    isAuthorizedUnlocked,
  ]);

  const translatePriority = (priority: FollowUpPriority) => {
    if (lang === 'en') return getPriorityLabel(priority);
    if (priority === 'urgent') return t('urgentAttention');
    if (priority === 'follow_up') return t('followUpRequired');
    return t('routineMonitoring');
  };

  const translateObstetricRisk = (risk: PatientRecord['obstetricRisk']) => {
    if (lang === 'en') return getObstetricRiskLabel(risk);
    if (risk === 'high') return 'ಹೆಚ್ಚಿನ ಪ್ರಸೂತಿ ಅಪಾಯ';
    if (risk === 'moderate') return 'ಮಧ್ಯಮ ಅಪಾಯ';
    return 'ಕಡಿಮೆ ಪ್ರಸೂತಿ ಅಪಾಯ';
  };

  const translateAdminStatus = (status: PatientRecord['adminStatus']) => {
    if (lang === 'en') return getAdminFollowUpLabel(status);
    if (status === 'overdue') return 'ಭೇಟಿ ವಿಳಂಬವಾಗಿದೆ';
    if (status === 'due_today') return 'ಇಂದೇ ಭೇಟಿ';
    if (status === 'referral_pending') return 'ರೆಫರಲ್ ಬಾಕಿ ಇದೆ';
    return 'ಸಮಯಕ್ಕೆ ಸರಿಯಾಗಿದೆ';
  };

  return (
    <div className="space-y-6">
      {/* Top KPI summary bar */}
      <section aria-label="Caseload Priority Summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <div className="text-xs font-medium text-stone-500">{t('urgentAttention')}</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-semibold text-red-700 font-mono tabular-nums">
              {counts.urgent}
            </span>
            <span className="text-xs font-medium text-red-700 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              {t('priority1')}
            </span>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <div className="text-xs font-medium text-stone-500">{t('followUpRequired')}</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-semibold text-amber-700 font-mono tabular-nums">
              {counts.followUp}
            </span>
            <span className="text-xs font-medium text-amber-700">{t('priority2')}</span>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <div className="text-xs font-medium text-stone-500">{t('routineMonitoring')}</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-semibold text-teal-800 font-mono tabular-nums">
              {counts.routine}
            </span>
            <span className="text-xs font-medium text-teal-800 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              {t('priority3')}
            </span>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <div className="text-xs font-medium text-stone-500">{t('openEscalations')}</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-semibold text-slate-900 font-mono tabular-nums">
              {counts.openEscalations}
            </span>
            <span className="text-xs text-stone-500">PHC / CHC</span>
          </div>
        </div>
      </section>

      {/* Search & Segmented Priority Filters */}
      <section className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <label htmlFor="patient-search" className="sr-only">
              {t('searchPlaceholder')}
            </label>
            <Search
              className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="patient-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-stone-50 border border-stone-200 rounded-lg text-slate-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenRegister}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              {t('registerPatient')}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-stone-100">
          <div
            className="grid grid-cols-2 sm:flex sm:items-center gap-1 p-1 bg-stone-100 rounded-lg"
            role="group"
            aria-label="Filter by follow-up priority"
          >
            {(
              [
                { id: 'all', label: `${t('allFilter')} (${patients.length})` },
                { id: 'urgent', label: `${t('urgentFilter')} (${counts.urgent})` },
                { id: 'follow_up', label: `${t('followUpFilter')} (${counts.followUp})` },
                { id: 'routine', label: `${t('routineFilter')} (${counts.routine})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPriorityFilter(tab.id)}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  priorityFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-stone-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg self-start sm:self-auto"
            role="group"
            aria-label="Filter by maternity phase"
          >
            {(
              [
                { id: 'all', label: t('allStages') },
                { id: 'Antenatal', label: t('antenatal') },
                { id: 'Postpartum', label: t('postpartum') },
              ] as const
            ).map((phase) => (
              <button
                key={phase.id}
                type="button"
                onClick={() => setPhaseFilter(phase.id)}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  phaseFilter === phase.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-stone-600 hover:text-slate-900'
                }`}
              >
                {phase.label}
              </button>
            ))}
          </div>
        </div>

        {/* Village & Assigned ASHA Worker Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-stone-100">
          <div>
            <label htmlFor="beneficiary-village-filter" className="block text-xs font-medium text-stone-600 mb-1">
              {t('villageFilterLabel')}
            </label>
            <select
              id="beneficiary-village-filter"
              data-testid="beneficiary-village-filter"
              value={villageFilter}
              onChange={(e) => setVillageFilter(e.target.value)}
              className="w-full min-h-[42px] px-3 py-1.5 text-xs sm:text-sm border border-stone-200 rounded-lg bg-stone-50 text-slate-900"
            >
              <option value="all">{t('allVillages')}</option>
              {villages.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="beneficiary-worker-filter" className="block text-xs font-medium text-stone-600 mb-1">
              {t('workerFilterLabel')}
            </label>
            <select
              id="beneficiary-worker-filter"
              data-testid="beneficiary-worker-filter"
              value={workerFilter}
              onChange={(e) => setWorkerFilter(e.target.value)}
              className="w-full min-h-[42px] px-3 py-1.5 text-xs sm:text-sm border border-stone-200 rounded-lg bg-stone-50 text-slate-900"
            >
              <option value="all">{t('allWorkers')}</option>
              {workers.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Privacy Notice Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 bg-stone-100/90 border border-stone-200 rounded-lg text-xs text-stone-700">
        <div className="flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-teal-800 shrink-0" aria-hidden="true" />
          <span>
            {isAuthorizedUnlocked ? t('privacyBannerUnlocked') : t('privacyBannerLocked')}
          </span>
        </div>
        {!isAuthorizedUnlocked && (
          <button
            type="button"
            onClick={onUnlockRequest}
            className="text-teal-800 font-medium hover:underline text-left sm:text-right whitespace-nowrap shrink-0"
          >
            {t('unlockAuthorizedView')}
          </button>
        )}
      </div>

      {/* Risk-Prioritized Patient Cards */}
      <section aria-label={mode === 'priority' ? t('navDashboard') : t('navPatients')}>
        {filteredPatients.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-3">
            <p className="text-base font-medium text-slate-900">{t('noPatientsMatch')}</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPriorityFilter('all');
                setPhaseFilter('all');
                setVillageFilter('all');
                setWorkerFilter('all');
              }}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
            >
              {t('resetFilters')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4" data-testid="patient-card-list">
            {filteredPatients.map((patient) => {
              const mental = getMentalWellnessIndicator(patient);
              const priorityLabel = translatePriority(patient.followUpPriority);

              const priorityTextStyle =
                patient.followUpPriority === 'urgent'
                  ? 'text-red-700'
                  : patient.followUpPriority === 'follow_up'
                  ? 'text-amber-700'
                  : 'text-teal-800';

              const obstetricStyle =
                patient.obstetricRisk === 'high'
                  ? 'text-red-700'
                  : patient.obstetricRisk === 'moderate'
                  ? 'text-amber-700'
                  : 'text-teal-800';

              const mentalStyle =
                mental.tier === 'safety_alert' || mental.tier === 'elevated'
                  ? 'text-red-700'
                  : mental.tier === 'watch'
                  ? 'text-amber-700'
                  : mental.tier === 'unscreened'
                  ? 'text-stone-600'
                  : 'text-teal-800';

              const adminStyle =
                patient.adminStatus === 'overdue'
                  ? 'text-red-700'
                  : patient.adminStatus === 'due_today' || patient.adminStatus === 'referral_pending'
                  ? 'text-amber-700'
                  : 'text-stone-700';

              return (
                <article
                  key={patient.id}
                  data-testid={`patient-card-${patient.householdCode}`}
                  className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-stone-300 transition-colors"
                >
                  <div className="space-y-3">
                    {/* Top Metadata Line */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-stone-600 font-mono tabular-nums">
                        <span className="font-semibold text-slate-900">{patient.householdCode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{patient.villageCluster}</span>
                        {patient.hasReliableLocation && patient.distanceKm !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{patient.distanceKm.toFixed(1)} km</span>
                          </>
                        )}
                      </div>
                      <span className={`font-semibold inline-flex items-center gap-1.5 ${priorityTextStyle}`}>
                        {patient.followUpPriority === 'urgent' && (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {priorityLabel}
                      </span>
                    </div>

                    {/* Pseudonymous Name & Pregnancy Stage */}
                    <div>
                      <h3 className="text-lg font-semibold text-slate-900 leading-snug">
                        {isAuthorizedUnlocked ? `${patient.firstName} · ${patient.fullName}` : patient.pseudonym}
                      </h3>
                      <p className="text-sm text-stone-600 mt-0.5">
                        {patient.pregnancyStage}
                        <span className="mx-2 text-stone-300" aria-hidden="true">·</span>
                        <span className="text-stone-500">
                          {t('availableLabel')}: {patient.homeAvailability}
                        </span>
                      </p>
                    </div>

                    {/* Visit Dates Row */}
                    <div className="grid grid-cols-2 gap-3 py-2.5 border-y border-stone-100 text-xs">
                      <div>
                        <span className="text-stone-500 block">{t('lastVisit')}</span>
                        <span className="font-mono tabular-nums font-medium text-slate-900 mt-0.5 block">
                          {patient.lastVisitDate}
                        </span>
                      </div>
                      <div>
                        <span className="text-stone-500 block">{t('nextScheduledVisit')}</span>
                        <span className="font-mono tabular-nums font-medium text-slate-900 mt-0.5 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                          {patient.nextScheduledVisit}
                        </span>
                      </div>
                    </div>

                    {/* Three Explicitly Separate Indicators */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="bg-stone-50 rounded-lg px-3 py-2">
                        <span className="text-stone-500 block">{t('obstetricRisk')}</span>
                        <span className={`font-semibold mt-0.5 block ${obstetricStyle}`}>
                          {translateObstetricRisk(patient.obstetricRisk)}
                        </span>
                      </div>

                      <div className="bg-stone-50 rounded-lg px-3 py-2">
                        <span className="text-stone-500 block">{t('mentalWellness')}</span>
                        <span className={`font-semibold mt-0.5 flex items-center gap-1 ${mentalStyle}`}>
                          {mental.safetyAlert && <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                          {isAuthorizedUnlocked || !mental.safetyAlert
                            ? mental.shortLabel
                            : lang === 'kn'
                            ? 'ಸುರಕ್ಷತಾ ಎಚ್ಚರಿಕೆ (ನಿರ್ಬಂಧಿತ)'
                            : 'Safety Alert (Restricted)'}
                        </span>
                      </div>

                      <div className="bg-stone-50 rounded-lg px-3 py-2">
                        <span className="text-stone-500 block">{t('followUpStatus')}</span>
                        <span className={`font-semibold mt-0.5 block ${adminStyle}`}>
                          {translateAdminStatus(patient.adminStatus)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onQuickVisit(patient)}
                        className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <ClipboardPlus className="w-4 h-4" aria-hidden="true" />
                        {t('quickVisitNow')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartEpds(patient)}
                        className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        {t('epdsScreen')}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectPatient(patient.id)}
                      className="min-h-[44px] px-3 py-2 text-sm font-medium text-teal-800 hover:text-teal-950 hover:bg-teal-50 rounded-lg transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      {t('viewProfile')}
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
