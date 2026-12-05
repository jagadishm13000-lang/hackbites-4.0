import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CloudOff,
  GitMerge,
  Lock,
  RefreshCw,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  FollowUpPriority,
  ObstetricRiskLevel,
  OfflineDraft,
  PatientRecord,
  PendingFollowUpTask,
  PortalNotification,
  VisitRecord,
} from '../types/portal';
import { ASHA_PROFILE, DEMO_TODAY } from '../data/seedData';
import { ConflictResolutionStrategy } from '../utils/sync';
import { useLanguage } from '../i18n/LanguageContext';
import {
  buildSharedPatientIdentifier,
  MAATRICARE_API_CONTRACTS,
} from '../services/apiContracts';

/* 1. Register Patient Modal */
interface RegisterPatientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegister: (patient: PatientRecord) => void;
  isOnline: boolean;
}

export const RegisterPatientModal: React.FC<RegisterPatientModalProps> = ({
  isOpen,
  onClose,
  onRegister,
  isOnline,
}) => {
  const { t } = useLanguage();
  const [householdCode, setHouseholdCode] = useState('HH-KLP-160');
  const [firstName, setFirstName] = useState('');
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('24');
  const [phone, setPhone] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [villageCluster, setVillageCluster] = useState('East Hamlet');
  const [addressDetail, setAddressDetail] = useState('');
  const [distanceKm, setDistanceKm] = useState('1.3');
  const [phase, setPhase] = useState<'Antenatal' | 'Postpartum'>('Antenatal');
  const [stageWeeks, setStageWeeks] = useState('20');
  const [homeAvailability, setHomeAvailability] = useState('Morning 9:30 AM – 11:30 AM (Mon, Thu)');
  const [priority, setPriority] = useState<FollowUpPriority>('routine');
  const [obstetricRisk, setObstetricRisk] = useState<ObstetricRiskLevel>('low');
  const [obstetricNotes, setObstetricNotes] = useState('');
  const [nextVisit, setNextVisit] = useState('2026-12-10');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!householdCode.trim() || !firstName.trim() || !fullName.trim()) {
      setErrorMsg('Please enter household code, first name, and full name.');
      return;
    }
    const parsedAge = Number(age);
    if (Number.isNaN(parsedAge) || parsedAge < 15 || parsedAge > 55) {
      setErrorMsg('Please enter a valid maternal age (15–55).');
      return;
    }

    const numVal = Number(stageWeeks) || 12;
    const distNum = distanceKm.trim() === '' ? null : Number(distanceKm);
    const hasLocation = distNum !== null && !Number.isNaN(distNum);
    const id = `pat-${Date.now()}`;
    const code = householdCode.trim().toUpperCase();
    const first = firstName.trim();
    const pseudoSuffix = code.split('-').pop() || 'NEW';

    const phoneVal = phone.trim() || '+91 98390 00000';

    const newPatient: PatientRecord = {
      id,
      sharedPatientId: buildSharedPatientIdentifier(code, phoneVal),
      householdCode: code,
      pseudonym: `Patient ${first.charAt(0).toUpperCase()}-${pseudoSuffix} (${first})`,
      firstName: first,
      fullName: fullName.trim(),
      age: parsedAge,
      phone: phoneVal,
      guardianName: guardianName.trim() || 'Family Guardian',
      addressDetail: addressDetail.trim() || `${villageCluster}, Kalyanpur`,
      villageCluster,
      distanceKm: hasLocation ? distNum : null,
      hasReliableLocation: hasLocation,
      registrationDate: DEMO_TODAY,
      assignedAshaId: ASHA_PROFILE.workerId,
      assignedAshaName: ASHA_PROFILE.name,
      pregnancyStage:
        phase === 'Antenatal'
          ? `${numVal} weeks · ${numVal < 13 ? '1st' : numVal < 28 ? '2nd' : '3rd'} Trimester`
          : `Postpartum · Day ${numVal}`,
      phase,
      gestationWeeksOrPostpartumDays: numVal,
      lmpOrDeliveryDate: DEMO_TODAY,
      eddOrNextMilestoneDate: nextVisit,
      lastVisitDate: DEMO_TODAY,
      nextScheduledVisit: nextVisit,
      homeAvailability: homeAvailability.trim() || 'Morning 9:00 AM – 12:00 PM',
      availabilityDays: ['Mon', 'Thu'],
      followUpPriority: priority,
      obstetricRisk,
      obstetricNotes: obstetricNotes.trim() || 'Newly registered maternal household.',
      adminStatus: priority === 'urgent' ? 'due_today' : 'on_track',
      updatedAt: new Date().toISOString(),
      journeyTimeline: [
        {
          id: `tl-${Date.now()}-1`,
          label: phase === 'Antenatal' ? 'Household Registration & ANC 1' : 'Postpartum Registration',
          stage: phase === 'Antenatal' ? `${numVal} wks` : `Day ${numVal}`,
          targetDate: DEMO_TODAY,
          status: 'completed',
        },
        {
          id: `tl-${Date.now()}-2`,
          label: 'Next Scheduled Home Check',
          stage: 'Follow-up',
          targetDate: nextVisit,
          status: 'current',
        },
      ],
      visitHistory: [],
      epdsHistory: [],
      pendingFollowUps: [
        {
          id: `pf-${Date.now()}`,
          title: 'Complete baseline EPDS wellness screening & MCP verification',
          category: 'Mental Wellness',
          dueDate: nextVisit,
          priority,
          completed: false,
        },
      ],
    };

    onRegister(newPatient);
    setFirstName('');
    setFullName('');
    setPhone('');
    setAddressDetail('');
    setObstetricNotes('');
    setErrorMsg('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-patient-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-stone-200 rounded-xl max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-lg my-8"
      >
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <div>
            <h2 id="register-patient-title" className="text-lg font-semibold text-slate-900">
              {t('registerPatient')}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {isOnline
                ? 'Online mode: saves immediately to MaatriCare roster.'
                : 'Offline mode: saves locally as a queued registration draft until connectivity returns.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close registration modal"
            className="w-10 h-10 rounded-lg hover:bg-stone-100 flex items-center justify-center text-stone-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="reg-hh" className="block text-xs font-medium text-stone-600 mb-1">
              Household Code *
            </label>
            <input
              id="reg-hh"
              type="text"
              value={householdCode}
              onChange={(e) => setHouseholdCode(e.target.value)}
              required
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label htmlFor="reg-first" className="block text-xs font-medium text-stone-600 mb-1">
              First Name (for Pseudonymous ID) *
            </label>
            <input
              id="reg-first"
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
              placeholder="e.g., Radha"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="reg-full" className="block text-xs font-medium text-stone-600 mb-1">
              Full Name (Protected PII) *
            </label>
            <input
              id="reg-full"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              placeholder="e.g., Radha Devi Maurya"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="reg-age" className="block text-xs font-medium text-stone-600 mb-1">
                Age (yrs)
              </label>
              <input
                id="reg-age"
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                min={15}
                max={55}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label htmlFor="reg-dist" className="block text-xs font-medium text-stone-600 mb-1">
                Distance (km)
              </label>
              <input
                id="reg-dist"
                type="text"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                placeholder="1.5"
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-phone" className="block text-xs font-medium text-stone-600 mb-1">
              Phone (Protected)
            </label>
            <input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98390 ..."
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label htmlFor="reg-village" className="block text-xs font-medium text-stone-600 mb-1">
              Village / Hamlet Cluster
            </label>
            <select
              id="reg-village"
              value={villageCluster}
              onChange={(e) => setVillageCluster(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="East Hamlet">East Hamlet</option>
              <option value="West Hamlet">West Hamlet</option>
              <option value="North Hamlet">North Hamlet</option>
              <option value="South Hamlet">South Hamlet</option>
              <option value="Central Kalyanpur">Central Kalyanpur</option>
              <option value="Outer Hamlet">Outer Hamlet</option>
            </select>
          </div>

          <div>
            <label htmlFor="reg-phase" className="block text-xs font-medium text-stone-600 mb-1">
              Maternity Phase
            </label>
            <select
              id="reg-phase"
              value={phase}
              onChange={(e) => setPhase(e.target.value as 'Antenatal' | 'Postpartum')}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="Antenatal">Antenatal (Pregnant)</option>
              <option value="Postpartum">Postpartum (Delivered)</option>
            </select>
          </div>
          <div>
            <label htmlFor="reg-weeks" className="block text-xs font-medium text-stone-600 mb-1">
              {phase === 'Antenatal' ? 'Gestation (Weeks)' : 'Postpartum (Days)'}
            </label>
            <input
              id="reg-weeks"
              type="number"
              value={stageWeeks}
              onChange={(e) => setStageWeeks(e.target.value)}
              min={1}
              max={42}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label htmlFor="reg-priority" className="block text-xs font-medium text-stone-600 mb-1">
              Follow-up Priority
            </label>
            <select
              id="reg-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as FollowUpPriority)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="urgent">Urgent Attention</option>
              <option value="follow_up">Follow-up Required</option>
              <option value="routine">Routine Monitoring</option>
            </select>
          </div>
          <div>
            <label htmlFor="reg-risk" className="block text-xs font-medium text-stone-600 mb-1">
              Obstetric Risk Level
            </label>
            <select
              id="reg-risk"
              value={obstetricRisk}
              onChange={(e) => setObstetricRisk(e.target.value as ObstetricRiskLevel)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="low">Low Obstetric Risk</option>
              <option value="moderate">Moderate Risk</option>
              <option value="high">High Obstetric Risk</option>
            </select>
          </div>

          <div>
            <label htmlFor="reg-avail" className="block text-xs font-medium text-stone-600 mb-1">
              Patient-Reported Home Availability
            </label>
            <input
              id="reg-avail"
              type="text"
              value={homeAvailability}
              onChange={(e) => setHomeAvailability(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="reg-next" className="block text-xs font-medium text-stone-600 mb-1">
              Next Scheduled Visit
            </label>
            <input
              id="reg-next"
              type="date"
              value={nextVisit}
              onChange={(e) => setNextVisit(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-notes" className="block text-xs font-medium text-stone-600 mb-1">
            Clinical / Registration Notes
          </label>
          <input
            id="reg-notes"
            type="text"
            value={obstetricNotes}
            onChange={(e) => setObstetricNotes(e.target.value)}
            placeholder="Baseline Hb, BP, previous delivery notes..."
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 rounded-lg"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg"
          >
            {isOnline ? 'Register Patient' : 'Save Registration Draft Offline'}
          </button>
        </div>
      </form>
    </div>
  );
};

/* 2. Quick Visit Log Modal (supports Online Save & Offline Drafts) */
interface QuickVisitModalProps {
  patient: PatientRecord | null;
  scheduledVisitId?: string;
  isOnline: boolean;
  onClose: () => void;
  onSaveVisit: (params: {
    patientId: string;
    scheduledVisitId?: string;
    visitRecord: VisitRecord;
    nextScheduledVisit: string;
    saveAsOfflineDraft: boolean;
  }) => void;
}

export const QuickVisitModal: React.FC<QuickVisitModalProps> = ({
  patient,
  scheduledVisitId,
  isOnline,
  onClose,
  onSaveVisit,
}) => {
  const [visitType, setVisitType] = useState<VisitRecord['type']>(
    patient?.followUpPriority === 'urgent' ? 'Urgent Follow-up' : 'Routine ANC'
  );
  const [bp, setBp] = useState('120/78');
  const [hb, setHb] = useState('');
  const [weight, setWeight] = useState('');
  const [nextVisit, setNextVisit] = useState('2026-12-12');
  const [notes, setNotes] = useState('');

  if (!patient) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) return;

    const visitRecord: VisitRecord = {
      id: `vis-${Date.now()}`,
      patientId: patient.id,
      date: DEMO_TODAY,
      type: visitType,
      status: 'Completed',
      bloodPressure: bp.trim() || undefined,
      hemoglobin: hb.trim() || undefined,
      weightKg: weight ? Number(weight) : undefined,
      notes: notes.trim(),
      recordedBy: ASHA_PROFILE.name,
      syncStatus: isOnline ? 'synced' : 'offline_draft',
      createdAt: new Date().toISOString(),
    };

    onSaveVisit({
      patientId: patient.id,
      scheduledVisitId,
      visitRecord,
      nextScheduledVisit: nextVisit,
      saveAsOfflineDraft: !isOnline,
    });
    setNotes('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-visit-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-stone-200 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-lg"
      >
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <div>
            <h2 id="quick-visit-title" className="text-base font-semibold text-slate-900">
              Quick Visit Log · {patient.householdCode}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {patient.pseudonym} · {patient.pregnancyStage}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick visit dialog"
            className="w-9 h-9 rounded-lg hover:bg-stone-100 flex items-center justify-center text-stone-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isOnline && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2">
            <CloudOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              You are currently offline. This visit will be saved locally as an Offline Draft and queued for safe synchronization.
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="qv-type" className="block text-xs font-medium text-stone-600 mb-1">
              Visit Type
            </label>
            <select
              id="qv-type"
              value={visitType}
              onChange={(e) => setVisitType(e.target.value as VisitRecord['type'])}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="Urgent Follow-up">Urgent Follow-up</option>
              <option value="Routine ANC">Routine ANC</option>
              <option value="Postpartum Check">Postpartum Check</option>
              <option value="Mental Wellness Check">Mental Wellness Check</option>
            </select>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="qv-next" className="block text-xs font-medium text-stone-600 mb-1">
              Next Scheduled Visit
            </label>
            <input
              id="qv-next"
              type="date"
              value={nextVisit}
              onChange={(e) => setNextVisit(e.target.value)}
              required
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label htmlFor="qv-bp" className="block text-xs font-medium text-stone-600 mb-1">
              Blood Pressure
            </label>
            <input
              id="qv-bp"
              type="text"
              value={bp}
              onChange={(e) => setBp(e.target.value)}
              placeholder="120/80"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label htmlFor="qv-hb" className="block text-xs font-medium text-stone-600 mb-1">
              Hemoglobin / Weight
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                id="qv-hb"
                type="text"
                value={hb}
                onChange={(e) => setHb(e.target.value)}
                placeholder="Hb g/dL"
                className="w-full min-h-[44px] px-2.5 py-2 text-xs border border-stone-300 rounded-lg font-mono"
              />
              <input
                aria-label="Weight in kg"
                type="number"
                step="0.1"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="Wt kg"
                className="w-full min-h-[44px] px-2.5 py-2 text-xs border border-stone-300 rounded-lg font-mono"
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="qv-notes" className="block text-xs font-medium text-stone-600 mb-1">
            Home Visit Observations & Counseling Notes *
          </label>
          <textarea
            id="qv-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            required
            placeholder="IFA adherence, danger sign check, fetal movements, or supportive check-in..."
            className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 rounded-lg"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg"
          >
            {isOnline ? 'Complete & Sync Visit' : 'Save Offline Draft'}
          </button>
        </div>
      </form>
    </div>
  );
};

/* 3. Authorized Access PIN Unlock Modal */
interface AuthUnlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AuthUnlockModal: React.FC<AuthUnlockModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim() === ASHA_PROFILE.authorizedPin) {
      setError('');
      setPin('');
      onSuccess();
      onClose();
    } else {
      setError('Incorrect ASHA authorization PIN. Use 1234 for this synthetic demo session.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-unlock-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-stone-200 rounded-xl max-w-sm w-full p-5 space-y-4 shadow-lg"
      >
        <div className="flex items-center justify-between">
          <h2 id="auth-unlock-title" className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Lock className="w-4 h-4 text-teal-800" aria-hidden="true" />
            Authorized ASHA Access
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authorization dialog"
            className="w-9 h-9 rounded-lg hover:bg-stone-100 flex items-center justify-center text-stone-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-stone-600 leading-relaxed">
          Full personal contact details and itemized EPDS mental wellness records are restricted to verified ASHA workers. Enter your worker PIN (<span className="font-mono font-semibold">1234</span> for demo).
        </p>

        <div>
          <label htmlFor="asha-pin" className="block text-xs font-medium text-stone-600 mb-1">
            4-Digit Worker PIN
          </label>
          <input
            id="asha-pin"
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            required
            placeholder="••••"
            className="w-full min-h-[44px] px-3 py-2 text-base border border-stone-300 rounded-lg font-mono tracking-widest"
          />
        </div>

        {error && <p className="text-xs text-red-700">{error}</p>}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 rounded-lg"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg"
          >
            Verify & Unlock
          </button>
        </div>
      </form>
    </div>
  );
};

/* 4. Sync Queue & Conflict Resolution Modal */
interface SyncDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isOnline: boolean;
  onToggleOnline: () => void;
  drafts: OfflineDraft[];
  lastSuccessfulSyncAt: string | null;
  onSyncNow: (simulateFailureId?: string) => void;
  onResolveConflict: (draftId: string, strategy: ConflictResolutionStrategy) => void;
  onDiscardDraft: (draftId: string) => void;
}

export const SyncConflictDrawer: React.FC<SyncDrawerProps> = ({
  isOpen,
  onClose,
  isOnline,
  onToggleOnline,
  drafts,
  lastSuccessfulSyncAt,
  onSyncNow,
  onResolveConflict,
  onDiscardDraft,
}) => {
  const { t } = useLanguage();
  if (!isOpen) return null;

  const conflictCount = drafts.filter((d) => d.status === 'conflict').length;
  const failedCount = drafts.filter((d) => d.status === 'failed').length;
  const queuedOrFailedCount = drafts.filter((d) => d.status === 'queued' || d.status === 'failed').length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
    >
      <div className="bg-white border border-stone-200 rounded-xl max-w-2xl w-full p-5 sm:p-6 space-y-5 shadow-lg my-8">
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <div>
            <h2 id="sync-modal-title" className="text-lg font-semibold text-slate-900">
              {t('syncManagerTitle')}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">{t('syncManagerSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-9 h-9 rounded-lg hover:bg-stone-100 flex items-center justify-center text-stone-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sync Health Summary Strip */}
        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
            <span className="text-stone-500 block">{t('lastSyncedLabel')}</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 block">
              {lastSuccessfulSyncAt ? lastSuccessfulSyncAt.slice(0, 16).replace('T', ' ') : 'Local Session'}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
            <span className="text-stone-500 block">{t('pendingSyncLabel')}</span>
            <span className="font-mono tabular-nums font-semibold text-amber-800 mt-0.5 block">
              {queuedOrFailedCount}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
            <span className="text-stone-500 block">{t('failedSyncLabel')}</span>
            <span className="font-mono tabular-nums font-semibold text-red-700 mt-0.5 block">
              {failedCount + conflictCount}
            </span>
          </div>
        </div>

        {/* Connectivity Control Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-stone-50 border border-stone-200">
          <div className="flex items-center gap-2.5 text-sm">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            )}
            <span className="font-medium text-slate-900">
              {isOnline ? t('online') : t('offline')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleOnline}
              className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-stone-300 hover:bg-stone-100 rounded-lg"
            >
              {isOnline ? t('simulateOffline') : t('reconnectOnline')}
            </button>

            <button
              type="button"
              onClick={() => onSyncNow()}
              disabled={!isOnline || queuedOrFailedCount === 0}
              className="min-h-[40px] px-4 py-1.5 text-xs font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] disabled:opacity-40 rounded-lg inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              {t('syncQueuedBtn')} ({queuedOrFailedCount})
            </button>
          </div>
        </div>

        {/* Drafts & Conflicts List */}
        {drafts.length === 0 ? (
          <div className="p-8 text-center space-y-2 border border-dashed border-stone-200 rounded-lg">
            <CheckCircle2 className="w-7 h-7 text-teal-700 mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-900">All local records are synchronized</p>
            <p className="text-xs text-stone-500">
              Switch to Offline Mode to test saving field visit drafts without internet connectivity.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {conflictCount > 0 && (
              <div className="text-xs font-semibold text-red-800 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                {conflictCount} version conflict(s) require manual decision
              </div>
            )}

            {drafts.map((draft) => (
              <div
                key={draft.id}
                data-testid={`sync-draft-${draft.id}`}
                className={`border rounded-xl p-4 space-y-3 ${
                  draft.status === 'conflict'
                    ? 'border-red-300 bg-red-50/40'
                    : draft.status === 'failed'
                    ? 'border-amber-300 bg-amber-50/40'
                    : 'border-stone-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {draft.householdCode} · {draft.kind.replace('_', ' ')}
                  </span>
                  <span
                    className={`font-semibold uppercase tracking-wide ${
                      draft.status === 'conflict'
                        ? 'text-red-700'
                        : draft.status === 'failed'
                        ? 'text-amber-700'
                        : 'text-stone-600'
                    }`}
                  >
                    {draft.status}
                  </span>
                </div>

                <p className="text-sm font-medium text-slate-900">{draft.summary}</p>
                {draft.errorReason && <p className="text-xs text-red-800">{draft.errorReason}</p>}

                {/* Side-by-side Conflict Comparison */}
                {draft.status === 'conflict' && draft.serverRecordSnapshot && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 bg-white border border-stone-200 rounded-lg space-y-1">
                      <span className="font-semibold text-teal-900 block">
                        Newer Server Record ({draft.serverRecordSnapshot.updatedAt.slice(0, 10)})
                      </span>
                      <p className="text-stone-600">{draft.serverRecordSnapshot.summary}</p>
                      {draft.serverRecordSnapshot.obstetricNotes && (
                        <p className="text-stone-700">{draft.serverRecordSnapshot.obstetricNotes}</p>
                      )}
                    </div>
                    <div className="p-3 bg-white border border-stone-200 rounded-lg space-y-1">
                      <span className="font-semibold text-amber-900 block">
                        Local Offline Draft ({draft.createdAt.slice(0, 10)})
                      </span>
                      <p className="text-stone-700">
                        {(draft.payload.visitRecord as VisitRecord | undefined)?.notes || draft.summary}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {draft.status === 'conflict' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onResolveConflict(draft.id, 'merge_notes')}
                        className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center gap-1.5"
                      >
                        <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
                        Merge Notes & Keep Newer Server
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveConflict(draft.id, 'keep_server')}
                        className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-stone-300 hover:bg-stone-100 rounded-lg"
                      >
                        Keep Server Record
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveConflict(draft.id, 'apply_offline')}
                        className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-red-800 bg-red-50 hover:bg-red-100 rounded-lg"
                      >
                        Apply My Offline Draft
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onSyncNow()}
                        disabled={!isOnline}
                        className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] disabled:opacity-40 rounded-lg"
                      >
                        Retry Sync
                      </button>
                      {draft.status === 'queued' && (
                        <button
                          type="button"
                          onClick={() => onSyncNow(draft.id)}
                          disabled={!isOnline}
                          className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 disabled:opacity-40 rounded-lg"
                        >
                          Test Failed Sync
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDiscardDraft(draft.id)}
                        className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-lg"
                      >
                        Discard Draft
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* MaatriCare Integration API Contracts Overview */}
        <details className="border-t border-stone-100 pt-3 text-xs">
          <summary className="font-semibold text-slate-800 cursor-pointer select-none">
            {t('integrationBridgeTitle')} ({MAATRICARE_API_CONTRACTS.length} endpoints ready)
          </summary>
          <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {MAATRICARE_API_CONTRACTS.map((ep) => (
              <div key={ep.group} className="p-2.5 rounded-lg bg-stone-50 border border-stone-200/80 space-y-0.5">
                <div className="font-mono font-semibold text-[#0F6B5E]">{ep.group}</div>
                <div className="text-stone-600">{ep.purpose}</div>
              </div>
            ))}
          </div>
        </details>
      </div>
    </div>
  );
};

/* 5. Notifications Drawer */
interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: PortalNotification[];
  onMarkAllRead: () => void;
  onOpenNotification: (notification: PortalNotification) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAllRead,
  onOpenNotification,
}) => {
  const { t } = useLanguage();
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifications-title"
    >
      <div className="bg-white border-l border-stone-200 w-full max-w-md h-full p-5 flex flex-col justify-between shadow-xl overflow-y-auto">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h2 id="notifications-title" className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-teal-800" aria-hidden="true" />
              {t('notificationsTitle')}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('close')}
              className="w-9 h-9 rounded-lg hover:bg-stone-100 flex items-center justify-center text-stone-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-stone-500 font-mono tabular-nums">
              {notifications.filter((n) => !n.read).length} {t('unreadCount')}
            </span>
            <button
              type="button"
              onClick={onMarkAllRead}
              className="font-medium text-teal-800 hover:underline"
            >
              {t('markAllRead')}
            </button>
          </div>

          <ul className="space-y-2.5">
            {notifications.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => onOpenNotification(n)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors space-y-1 ${
                    n.read
                      ? 'bg-stone-50 border-stone-200/70'
                      : 'bg-teal-50/40 border-teal-200 hover:bg-teal-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`font-semibold ${
                        n.category === 'Safety Alert'
                          ? 'text-red-700'
                          : n.category === 'Sync'
                          ? 'text-amber-700'
                          : 'text-teal-800'
                      }`}
                    >
                      {n.category}
                    </span>
                    <span className="font-mono tabular-nums text-stone-400">{n.timestamp}</span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                  <p className="text-xs text-stone-600">{n.message}</p>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

/* 6. Add Follow-Up Task Modal */
interface AddFollowUpModalProps {
  isOpen: boolean;
  patients: PatientRecord[];
  isAuthorizedUnlocked: boolean;
  isOnline: boolean;
  onClose: () => void;
  onSaveFollowUp: (params: {
    patientId: string;
    task: PendingFollowUpTask;
    saveAsOfflineDraft: boolean;
  }) => void;
}

export const AddFollowUpModal: React.FC<AddFollowUpModalProps> = ({
  isOpen,
  patients,
  isAuthorizedUnlocked,
  isOnline,
  onClose,
  onSaveFollowUp,
}) => {
  const { lang, t } = useLanguage();
  const [patientId, setPatientId] = useState(patients[0]?.id || '');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PendingFollowUpTask['category']>('Obstetric');
  const [dueDate, setDueDate] = useState(DEMO_TODAY);
  const [priority, setPriority] = useState<FollowUpPriority>('follow_up');

  if (!isOpen) return null;

  const activePatientId = patients.some((p) => p.id === patientId)
    ? patientId
    : patients[0]?.id || '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatientId || !title.trim()) return;

    const newTask: PendingFollowUpTask = {
      id: `pf-${Date.now()}`,
      title: title.trim(),
      category,
      dueDate,
      priority,
      completed: false,
    };

    onSaveFollowUp({
      patientId: activePatientId,
      task: newTask,
      saveAsOfflineDraft: !isOnline,
    });
    setTitle('');
    setDueDate(DEMO_TODAY);
    setPriority('follow_up');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-followup-title"
      data-testid="add-followup-modal"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-stone-200 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-lg"
      >
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <h2 id="add-followup-title" className="text-base font-semibold text-slate-900">
            {t('addFollowUpTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-9 h-9 rounded-lg hover:bg-stone-100 flex items-center justify-center text-stone-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isOnline && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2">
            <CloudOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('followUpSavedOffline')}</span>
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label htmlFor="fu-patient" className="block text-xs font-medium text-stone-600 mb-1">
              {t('beneficiaryLabel')}
            </label>
            <select
              id="fu-patient"
              value={activePatientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.householdCode} — {isAuthorizedUnlocked ? p.fullName : p.pseudonym}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="fu-title" className="block text-xs font-medium text-stone-600 mb-1">
              {t('followUpTitleLabel')}
            </label>
            <input
              id="fu-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder={
                lang === 'kn'
                  ? 'ಉದಾ., ಹಿಮೋಗ್ಲೋಬಿನ್ ಮರುಪರೀಕ್ಷೆ ಮತ್ತು IFA ಕೌನ್ಸೆಲಿಂಗ್'
                  : 'e.g., Repeat Hb lab check & IFA adherence verification'
              }
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="fu-cat" className="block text-xs font-medium text-stone-600 mb-1">
                {t('followUpCategoryLabel')}
              </label>
              <select
                id="fu-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as PendingFollowUpTask['category'])}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                <option value="Obstetric">Obstetric</option>
                <option value="Mental Wellness">Mental Wellness</option>
                <option value="Nutrition">Nutrition</option>
                <option value="Immunization">Immunization</option>
                <option value="Referral">Referral</option>
              </select>
            </div>

            <div>
              <label htmlFor="fu-due" className="block text-xs font-medium text-stone-600 mb-1">
                {t('followUpDueDateLabel')}
              </label>
              <input
                id="fu-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
              />
            </div>

            <div>
              <label htmlFor="fu-prio" className="block text-xs font-medium text-stone-600 mb-1">
                {t('visitPriorityLabel')}
              </label>
              <select
                id="fu-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as FollowUpPriority)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                <option value="urgent">{t('urgentOnly')}</option>
                <option value="follow_up">{t('followUpFilter')}</option>
                <option value="routine">{t('routineOnly')}</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 rounded-lg"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            data-testid="save-followup-btn"
            className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg"
          >
            {t('save')}
          </button>
        </div>
      </form>
    </div>
  );
};

