import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardPlus,
  Clock,
  Edit3,
  HeartHandshake,
  Lock,
  PackageCheck,
  Phone,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Unlock,
} from 'lucide-react';
import {
  BenefitDistributionRecord,
  EscalationRecord,
  FollowUpPriority,
  ObstetricRiskLevel,
  PatientRecord,
} from '../types/portal';
import {
  getAdminFollowUpLabel,
  getLatestEpds,
  getMentalWellnessIndicator,
  getObstetricRiskLabel,
  getPreviousEpds,
  getPriorityLabel,
} from '../utils/triage';
import { useLanguage } from '../i18n/LanguageContext';

interface PatientProfileProps {
  patient: PatientRecord;
  escalations: EscalationRecord[];
  benefitDistributions: BenefitDistributionRecord[];
  isAuthorizedUnlocked: boolean;
  onUnlockRequest: () => void;
  onLockPrivacy: () => void;
  onBack: () => void;
  onQuickVisit: (patient: PatientRecord) => void;
  onStartEpds: (patient: PatientRecord) => void;
  onUpdatePatient: (patientId: string, patch: Partial<PatientRecord>) => void;
  onToggleFollowUp: (patientId: string, followUpId: string) => void;
  onCreateReferral: (patient: PatientRecord, defaultReason?: string) => void;
  onRecordBenefit: (patientId: string) => void;
}

export const PatientProfile: React.FC<PatientProfileProps> = ({
  patient,
  escalations,
  benefitDistributions,
  isAuthorizedUnlocked,
  onUnlockRequest,
  onLockPrivacy,
  onBack,
  onQuickVisit,
  onStartEpds,
  onUpdatePatient,
  onToggleFollowUp,
  onCreateReferral,
  onRecordBenefit,
}) => {
  const { lang, t } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const [editAvailability, setEditAvailability] = useState(patient.homeAvailability);
  const [editStage, setEditStage] = useState(patient.pregnancyStage);
  const [editObstetricRisk, setEditObstetricRisk] = useState<ObstetricRiskLevel>(patient.obstetricRisk);
  const [editPriority, setEditPriority] = useState<FollowUpPriority>(patient.followUpPriority);
  const [editObstetricNotes, setEditObstetricNotes] = useState(patient.obstetricNotes);
  const [editPhone, setEditPhone] = useState(patient.phone);

  const patientEscalations = useMemo(
    () => escalations.filter((e) => e.patientId === patient.id),
    [escalations, patient.id]
  );

  const patientBenefits = useMemo(
    () => benefitDistributions.filter((b) => b.patientId === patient.id),
    [benefitDistributions, patient.id]
  );

  const latestEpds = getLatestEpds(patient);
  const previousEpds = getPreviousEpds(patient);
  const mentalIndicator = getMentalWellnessIndicator(patient);

  const scoreDelta =
    latestEpds && previousEpds ? latestEpds.totalScore - previousEpds.totalScore : null;

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdatePatient(patient.id, {
      homeAvailability: editAvailability.trim() || patient.homeAvailability,
      pregnancyStage: editStage.trim() || patient.pregnancyStage,
      obstetricRisk: editObstetricRisk,
      followUpPriority: editPriority,
      obstetricNotes: editObstetricNotes.trim(),
      phone: editPhone.trim() || patient.phone,
    });
    setIsEditing(false);
  };

  return (
    <div className="space-y-6">
      {/* Back Navigation & Privacy Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-stone-200/70 rounded-lg inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {t('backToList')}
        </button>

        {isAuthorizedUnlocked ? (
          <button
            type="button"
            onClick={onLockPrivacy}
            className="min-h-[44px] px-3.5 py-2 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 rounded-lg inline-flex items-center gap-1.5 hover:bg-teal-100 transition-colors"
          >
            <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
            {t('unlocked')} · {t('privacyLock')}
          </button>
        ) : (
          <button
            type="button"
            onClick={onUnlockRequest}
            className="min-h-[44px] px-3.5 py-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg inline-flex items-center gap-1.5 hover:bg-amber-100 transition-colors"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            {t('unlockAuthorizedView')}
          </button>
        )}
      </div>

      {/* Patient Identity Header Card */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 font-mono tabular-nums">
              <span className="font-semibold text-slate-900">{patient.householdCode}</span>
              <span aria-hidden="true">·</span>
              <span>{patient.villageCluster}</span>
              <span aria-hidden="true">·</span>
              <span>
                {patient.hasReliableLocation && patient.distanceKm !== null
                  ? `${patient.distanceKm.toFixed(1)} km`
                  : 'Distance approximate'}
              </span>
              {patient.sharedPatientId && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-stone-500">{patient.sharedPatientId}</span>
                </>
              )}
            </div>

            <h2 className="text-2xl font-semibold text-slate-900 text-balance">
              {isAuthorizedUnlocked ? patient.fullName : patient.pseudonym}
            </h2>

            <p className="text-sm text-stone-600">
              {patient.pregnancyStage}
              <span className="mx-2 text-stone-300" aria-hidden="true">·</span>
              <span>Age {patient.age} yrs</span>
              <span className="mx-2 text-stone-300" aria-hidden="true">·</span>
              <span className="font-medium text-slate-800">{getPriorityLabel(patient.followUpPriority)}</span>
            </p>
            <p className="text-xs text-stone-500 font-mono tabular-nums">
              {lang === 'kn' ? 'ನೋಂದಣಿ ದಿನಾಂಕ' : 'Registered'}: {patient.registrationDate || patient.lmpOrDeliveryDate}
              <span className="mx-2 text-stone-300" aria-hidden="true">·</span>
              {lang === 'kn' ? 'ನಿಯೋಜಿತ ಆಶಾ' : 'Assigned ASHA'}: {patient.assignedAshaName || 'Sunita Verma'}
              <span className="mx-2 text-stone-300" aria-hidden="true">·</span>
              EDD / Milestone: {patient.eddOrNextMilestoneDate}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onQuickVisit(patient)}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <ClipboardPlus className="w-4 h-4" aria-hidden="true" />
              {t('logVisit')}
            </button>
            <button
              type="button"
              onClick={() => onStartEpds(patient)}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <HeartHandshake className="w-4 h-4" aria-hidden="true" />
              {t('guidedEpds')}
            </button>
            <button
              type="button"
              onClick={() => onRecordBenefit(patient.id)}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <PackageCheck className="w-4 h-4" aria-hidden="true" />
              {t('recordBenefit')}
            </button>
            <button
              type="button"
              onClick={() => onCreateReferral(patient)}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-stone-100 hover:bg-stone-200 rounded-lg whitespace-nowrap shrink-0"
            >
              {t('referEscalate')}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditAvailability(patient.homeAvailability);
                setEditStage(patient.pregnancyStage);
                setEditObstetricRisk(patient.obstetricRisk);
                setEditPriority(patient.followUpPriority);
                setEditObstetricNotes(patient.obstetricNotes);
                setEditPhone(patient.phone);
                setIsEditing((prev) => !prev);
              }}
              className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-700 border border-stone-200 hover:bg-stone-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Edit3 className="w-4 h-4" aria-hidden="true" />
              {isEditing ? t('cancelEdit') : t('editProfile')}
            </button>
          </div>
        </div>

        {/* Decoupled Clinical & Availability Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-stone-100 text-sm">
          <div>
            <span className="text-xs text-stone-500 block">{t('homeAvailabilityLabel')}</span>
            <span className="font-medium text-slate-900 mt-1 flex items-start gap-1.5">
              <Clock className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{patient.homeAvailability}</span>
            </span>
          </div>

          <div>
            <span className="text-xs text-stone-500 block">{t('obstetricRisk')}</span>
            <span
              className={`font-semibold mt-1 block ${
                patient.obstetricRisk === 'high'
                  ? 'text-red-700'
                  : patient.obstetricRisk === 'moderate'
                  ? 'text-amber-700'
                  : 'text-teal-800'
              }`}
            >
              {getObstetricRiskLabel(patient.obstetricRisk)}
            </span>
            <span className="text-xs text-stone-600 mt-0.5 block">{patient.obstetricNotes}</span>
          </div>

          <div>
            <span className="text-xs text-stone-500 block">{t('mentalWellness')}</span>
            <span
              className={`font-semibold mt-1 flex items-center gap-1.5 ${
                mentalIndicator.tier === 'safety_alert' || mentalIndicator.tier === 'elevated'
                  ? 'text-red-700'
                  : mentalIndicator.tier === 'watch'
                  ? 'text-amber-700'
                  : 'text-teal-800'
              }`}
            >
              {mentalIndicator.safetyAlert && <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />}
              {mentalIndicator.label}
            </span>
            <span className="text-xs text-stone-500 mt-0.5 block">{t('screeningDisclaimer')}</span>
          </div>

          <div>
            <span className="text-xs text-stone-500 block">{t('followUpStatus')}</span>
            <span className="font-medium text-slate-900 mt-1 block">
              {getAdminFollowUpLabel(patient.adminStatus)}
            </span>
            <span className="text-xs text-stone-600 font-mono tabular-nums mt-0.5 block">
              Last: {patient.lastVisitDate} · Next: {patient.nextScheduledVisit}
            </span>
          </div>
        </div>

        {/* Restricted Personal Information Block */}
        <div className="bg-stone-50 border border-stone-200/80 rounded-lg p-4">
          {isAuthorizedUnlocked ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div>
                <span className="text-xs text-stone-500 block">Authorized Full Name</span>
                <span className="font-medium text-slate-900">{patient.fullName}</span>
              </div>
              <div>
                <span className="text-xs text-stone-500 block">Phone & Guardian</span>
                <span className="font-mono tabular-nums text-slate-900 inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  {patient.phone}
                </span>
                <span className="block text-xs text-stone-600">{patient.guardianName}</span>
              </div>
              <div>
                <span className="text-xs text-stone-500 block">Verified Address</span>
                <span className="text-slate-900">{patient.addressDetail}</span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-stone-700">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-stone-500 shrink-0" aria-hidden="true" />
                <span>
                  Personal contact details (full name, phone number, guardian, house address) and itemized EPDS mental wellness responses are restricted.
                </span>
              </div>
              <button
                type="button"
                onClick={onUnlockRequest}
                className="font-semibold text-teal-800 hover:underline whitespace-nowrap shrink-0 text-left"
              >
                {t('unlockAuthorizedView')}
              </button>
            </div>
          )}
        </div>

        {/* Inline Edit Profile Form */}
        {isEditing && (
          <form onSubmit={handleSaveEdit} className="border-t border-stone-200 pt-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">{t('editProfile')}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-availability" className="block text-xs font-medium text-stone-600 mb-1">
                  {t('homeAvailabilityLabel')}
                </label>
                <input
                  id="edit-availability"
                  type="text"
                  value={editAvailability}
                  onChange={(e) => setEditAvailability(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30"
                />
              </div>
              <div>
                <label htmlFor="edit-stage" className="block text-xs font-medium text-stone-600 mb-1">
                  Pregnancy / Postpartum Stage
                </label>
                <input
                  id="edit-stage"
                  type="text"
                  value={editStage}
                  onChange={(e) => setEditStage(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30"
                />
              </div>
              <div>
                <label htmlFor="edit-priority" className="block text-xs font-medium text-stone-600 mb-1">
                  Follow-up Priority
                </label>
                <select
                  id="edit-priority"
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value as FollowUpPriority)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  <option value="urgent">{t('urgentAttention')}</option>
                  <option value="follow_up">{t('followUpRequired')}</option>
                  <option value="routine">{t('routineMonitoring')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-ob-risk" className="block text-xs font-medium text-stone-600 mb-1">
                  {t('obstetricRisk')}
                </label>
                <select
                  id="edit-ob-risk"
                  value={editObstetricRisk}
                  onChange={(e) => setEditObstetricRisk(e.target.value as ObstetricRiskLevel)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  <option value="high">High Obstetric Risk</option>
                  <option value="moderate">Moderate Risk</option>
                  <option value="low">Low Obstetric Risk</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-phone" className="block text-xs font-medium text-stone-600 mb-1">
                  Contact Phone
                </label>
                <input
                  id="edit-phone"
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="edit-notes" className="block text-xs font-medium text-stone-600 mb-1">
                  Obstetric Clinical Notes
                </label>
                <input
                  id="edit-notes"
                  type="text"
                  value={editObstetricNotes}
                  onChange={(e) => setEditObstetricNotes(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg"
              >
                {t('saveProfileChanges')}
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-stone-600 hover:text-slate-900"
              >
                {t('cancel')}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Pregnancy / Postpartum Journey Timeline */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-slate-900">{t('journeyTimelineTitle')}</h3>
          <span className="text-xs font-mono tabular-nums text-stone-500">
            {patient.phase} · {patient.eddOrNextMilestoneDate}
          </span>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {patient.journeyTimeline.map((milestone) => {
            const statusColor =
              milestone.status === 'completed'
                ? 'text-teal-800'
                : milestone.status === 'current'
                ? 'text-amber-800'
                : milestone.status === 'missed'
                ? 'text-red-700'
                : 'text-stone-500';
            const cardBg =
              milestone.status === 'current'
                ? 'bg-amber-50/60 border-amber-200'
                : milestone.status === 'missed'
                ? 'bg-red-50/50 border-red-200'
                : 'bg-stone-50 border-stone-200/80';

            return (
              <li key={milestone.id} className={`border rounded-lg p-3.5 space-y-1 ${cardBg}`}>
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="font-medium text-stone-700">{milestone.stage}</span>
                  <span className={`font-semibold capitalize ${statusColor}`}>{milestone.status}</span>
                </div>
                <div className="text-sm font-semibold text-slate-900">{milestone.label}</div>
                <div className="text-xs text-stone-500 font-mono tabular-nums">Target: {milestone.targetDate}</div>
                {milestone.notes && <p className="text-xs text-stone-600 pt-1">{milestone.notes}</p>}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Government Benefit Distribution History */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-slate-900">{t('benefitHistoryTitle')}</h3>
          <button
            type="button"
            onClick={() => onRecordBenefit(patient.id)}
            className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-[#0F6B5E] bg-teal-50 hover:bg-teal-100 rounded-lg"
          >
            + {t('recordBenefit')}
          </button>
        </div>

        {patientBenefits.length === 0 ? (
          <p className="text-sm text-stone-500">
            {lang === 'kn'
              ? 'ಈ ಫಲಾನುಭವಿಗೆ ಇನ್ನೂ ಯಾವುದೇ ಸೌಲಭ್ಯ ವಿತರಣೆ ದಾಖಲಾಗಿಲ್ಲ.'
              : 'No government benefit distributions recorded yet for this household.'}
          </p>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {patientBenefits.map((b) => (
              <li key={b.id} className="p-3.5 rounded-lg bg-stone-50 border border-stone-200/80 text-xs space-y-1.5">
                <div className="flex items-center justify-between font-mono tabular-nums">
                  <span className="text-stone-500">{b.distributionDate}</span>
                  <span
                    className={`font-semibold ${
                      b.status === 'Received'
                        ? 'text-[#0F6B5E]'
                        : b.status === 'Partial'
                        ? 'text-amber-700'
                        : 'text-red-700'
                    }`}
                  >
                    {b.status} ({b.receivedQuantity}/{b.eligibleQuantity} {b.unitEn})
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  {lang === 'kn' ? b.itemNameKn : b.itemNameEn}
                </div>
                {b.remarks && <p className="text-stone-600">{b.remarks}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Two-Column Grid: EPDS Screening Comparison & Pending Follow-Ups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* EPDS Screening History & Score Comparison */}
        <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">{t('epdsHistoryTitle')}</h3>
              <p className="text-xs text-stone-500 mt-0.5">{t('screeningDisclaimer')}</p>
            </div>
            <button
              type="button"
              onClick={() => onStartEpds(patient)}
              className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-lg whitespace-nowrap shrink-0"
            >
              {t('guidedEpds')}
            </button>
          </div>

          {!isAuthorizedUnlocked ? (
            <div className="p-4 bg-stone-50 border border-stone-200 rounded-lg space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <Lock className="w-4 h-4 text-amber-700" aria-hidden="true" />
                Mental Wellness Records Restricted
              </div>
              <p className="text-xs text-stone-600">
                Latest screening tier: <span className="font-semibold">{mentalIndicator.shortLabel}</span>.
                Verify ASHA authorized access to review score comparisons, dates, and itemized responses.
              </p>
              <button
                type="button"
                onClick={onUnlockRequest}
                className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-white bg-[#0F6B5E] rounded-lg"
              >
                {t('unlockAuthorizedView')}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3 bg-stone-50 border border-stone-200/80 rounded-lg p-3.5">
                <div>
                  <span className="text-xs text-stone-500 block">Previous Score</span>
                  <span className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-0.5 block">
                    {previousEpds ? `${previousEpds.totalScore}/30` : '—'}
                  </span>
                  <span className="text-[11px] text-stone-500 font-mono">
                    {previousEpds ? previousEpds.date : 'First screen'}
                  </span>
                </div>

                <div>
                  <span className="text-xs text-stone-500 block">Current Score</span>
                  <span
                    className={`text-lg font-semibold font-mono tabular-nums mt-0.5 block ${
                      latestEpds && (latestEpds.safetyAlertTriggered || latestEpds.totalScore >= 13)
                        ? 'text-red-700'
                        : latestEpds && latestEpds.totalScore >= 10
                        ? 'text-amber-700'
                        : 'text-teal-800'
                    }`}
                  >
                    {latestEpds ? `${latestEpds.totalScore}/30` : '—'}
                  </span>
                  <span className="text-[11px] text-stone-500 font-mono">
                    {latestEpds ? latestEpds.date : 'Not screened'}
                  </span>
                </div>

                <div>
                  <span className="text-xs text-stone-500 block">Comparison</span>
                  {scoreDelta === null ? (
                    <span className="text-sm font-medium text-stone-600 mt-1 block">Baseline</span>
                  ) : (
                    <span
                      className={`text-sm font-semibold font-mono tabular-nums mt-1 flex items-center gap-1 ${
                        scoreDelta > 0 ? 'text-red-700' : scoreDelta < 0 ? 'text-teal-800' : 'text-stone-700'
                      }`}
                    >
                      {scoreDelta > 0 ? (
                        <TrendingUp className="w-4 h-4" aria-hidden="true" />
                      ) : scoreDelta < 0 ? (
                        <TrendingDown className="w-4 h-4" aria-hidden="true" />
                      ) : null}
                      {scoreDelta > 0 ? `+${scoreDelta} pts` : scoreDelta < 0 ? `${scoreDelta} pts` : 'No change'}
                    </span>
                  )}
                </div>
              </div>

              {patient.epdsHistory.length === 0 ? (
                <p className="text-sm text-stone-500 py-3">No EPDS screenings recorded yet.</p>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {patient.epdsHistory.map((screen) => (
                    <li key={screen.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono tabular-nums font-medium text-slate-900">{screen.date}</span>
                        <span
                          className={`font-semibold font-mono tabular-nums ${
                            screen.safetyAlertTriggered || screen.totalScore >= 13
                              ? 'text-red-700'
                              : screen.totalScore >= 10
                              ? 'text-amber-700'
                              : 'text-teal-800'
                          }`}
                        >
                          Score {screen.totalScore}/30
                          {screen.safetyAlertTriggered ? ` · Q10 Alert (${screen.q10Score}/3)` : ''}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600">{screen.recommendedFollowUp}</p>
                      {screen.notes && <p className="text-xs text-stone-500">{screen.notes}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>

        {/* Pending Follow-ups */}
        <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-slate-900">{t('pendingFollowUpsTitle')}</h3>
            <span className="text-xs text-stone-500 font-mono tabular-nums">
              {patient.pendingFollowUps.filter((tItem) => !tItem.completed).length} open
            </span>
          </div>

          {patient.pendingFollowUps.length === 0 ? (
            <p className="text-sm text-stone-500">No pending follow-up tasks.</p>
          ) : (
            <ul className="space-y-2.5">
              {patient.pendingFollowUps.map((task) => (
                <li
                  key={task.id}
                  className="flex items-start gap-3 p-3 rounded-lg bg-stone-50 border border-stone-200/70"
                >
                  <button
                    type="button"
                    onClick={() => onToggleFollowUp(patient.id, task.id)}
                    aria-label={task.completed ? `Mark '${task.title}' incomplete` : `Mark '${task.title}' complete`}
                    className={`w-6 h-6 mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      task.completed
                        ? 'bg-[#0F6B5E] border-[#0F6B5E] text-white'
                        : 'bg-white border-stone-300 hover:border-teal-700'
                    }`}
                  >
                    {task.completed && <CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        task.completed ? 'line-through text-stone-400' : 'text-slate-900'
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-stone-500 mt-0.5 font-mono tabular-nums">
                      <span>{task.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>Due {task.dueDate}</span>
                      <span aria-hidden="true">·</span>
                      <span className={task.priority === 'urgent' ? 'text-red-700 font-semibold' : ''}>
                        {task.priority === 'urgent' ? t('urgentFilter') : task.priority === 'follow_up' ? t('followUpFilter') : t('routineFilter')}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Two-Column Grid: Complete Visit History & Doctor Referral History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-slate-900">{t('visitHistoryTitle')}</h3>
            <span className="text-xs text-stone-500 font-mono tabular-nums">
              {patient.visitHistory.length} visits
            </span>
          </div>

          {patient.visitHistory.length === 0 ? (
            <p className="text-sm text-stone-500">No visits logged yet.</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {patient.visitHistory.map((visit) => (
                <li key={visit.id} className="py-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono tabular-nums font-semibold text-slate-900 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                      {visit.date} · {visit.type}
                    </span>
                    <span
                      className={`font-medium ${
                        visit.status === 'Completed'
                          ? 'text-teal-800'
                          : visit.status === 'Missed'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {visit.status}
                      {visit.syncStatus === 'offline_draft' && ` (${t('draftQueued')})`}
                      {visit.syncStatus === 'conflict' && ' (Sync Conflict)'}
                    </span>
                  </div>
                  {(visit.bloodPressure || visit.hemoglobin || visit.weightKg) && (
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-stone-600">
                      {visit.bloodPressure && <span>BP: {visit.bloodPressure} mmHg</span>}
                      {visit.hemoglobin && <span>Hb: {visit.hemoglobin}</span>}
                      {visit.weightKg && <span>Wt: {visit.weightKg} kg</span>}
                    </div>
                  )}
                  <p className="text-sm text-stone-700">{visit.notes}</p>
                  {visit.questionsOrConcerns && (
                    <p className="text-xs text-stone-600 bg-stone-50 rounded px-2.5 py-1.5">
                      <span className="font-medium text-slate-800">{t('questionsConcernsLabel')}:</span>{' '}
                      {visit.questionsOrConcerns}
                    </p>
                  )}
                  {(visit.checklistResponses?.length || visit.referralRequired) && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums pt-0.5">
                      {visit.checklistResponses && visit.checklistResponses.length > 0 && (
                        <span className="px-2 py-0.5 rounded bg-teal-50 text-[#0F6B5E] border border-teal-200">
                          Checklist: {visit.checklistResponses.filter((c) => c.completed).length}/
                          {visit.checklistResponses.length}
                        </span>
                      )}
                      {visit.referralRequired && (
                        <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-semibold">
                          PHC/CHC Referral Flagged
                        </span>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-slate-900">{t('referralHistoryTitle')}</h3>
            <button
              type="button"
              onClick={() => onCreateReferral(patient)}
              className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-stone-100 hover:bg-stone-200 rounded-lg"
            >
              + {t('newReferral')}
            </button>
          </div>

          {patientEscalations.length === 0 ? (
            <p className="text-sm text-stone-500">No medical officer referrals or escalations recorded.</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {patientEscalations.map((esc) => (
                <li key={esc.id} className="py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono tabular-nums text-stone-600">
                      {esc.referralDate} · {esc.priority} Priority
                    </span>
                    <span
                      className={`font-semibold ${
                        esc.status === 'Pending'
                          ? 'text-red-700'
                          : esc.status === 'Reviewed'
                          ? 'text-amber-700'
                          : 'text-teal-800'
                      }`}
                    >
                      {esc.status}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-slate-900">{esc.reason}</div>
                  <div className="text-xs text-stone-600">Facility: {esc.facility}</div>
                  <p className="text-xs text-stone-500">{esc.followUpNotes}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
