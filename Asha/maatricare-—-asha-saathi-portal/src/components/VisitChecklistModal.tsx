import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckSquare,
  ClipboardCheck,
  CloudOff,
  Plus,
  X,
} from 'lucide-react';
import {
  PatientRecord,
  PortalSettings,
  VisitChecklistItem,
  VisitRecord,
} from '../types/portal';
import { ASHA_PROFILE, DEMO_TODAY } from '../data/seedData';
import {
  addCustomChecklistItem,
  buildDefaultVisitChecklist,
  countChecklistCompletion,
  toggleChecklistItem,
} from '../utils/checklist';
import { useLanguage } from '../i18n/LanguageContext';

interface VisitChecklistModalProps {
  patient: PatientRecord | null;
  scheduledVisitId?: string;
  initialPurpose?: string;
  isOnline: boolean;
  isAuthorizedUnlocked: boolean;
  settings: PortalSettings;
  onClose: () => void;
  onSaveVisit: (params: {
    patientId: string;
    scheduledVisitId?: string;
    visitRecord: VisitRecord;
    nextScheduledVisit: string;
    saveAsOfflineDraft: boolean;
    createFollowUpReferral?: boolean;
  }) => void;
}

export const VisitChecklistModal: React.FC<VisitChecklistModalProps> = ({
  patient,
  scheduledVisitId,
  initialPurpose,
  isOnline,
  isAuthorizedUnlocked,
  settings,
  onClose,
  onSaveVisit,
}) => {
  const { lang, t } = useLanguage();

  const defaultVisitType: VisitRecord['type'] =
    patient?.phase === 'Postpartum'
      ? 'Postpartum Check'
      : patient?.followUpPriority === 'urgent'
      ? 'Urgent Follow-up'
      : 'Routine ANC';

  const [visitType, setVisitType] = useState<VisitRecord['type']>(defaultVisitType);
  const [checklist, setChecklist] = useState<VisitChecklistItem[]>([]);
  const [customStepText, setCustomStepText] = useState('');
  const [bp, setBp] = useState('120/78');
  const [hb, setHb] = useState('');
  const [weight, setWeight] = useState('');
  const [nextVisit, setNextVisit] = useState('2026-12-12');
  const [notes, setNotes] = useState('');
  const [questionsOrConcerns, setQuestionsOrConcerns] = useState('');
  const [referralRequired, setReferralRequired] = useState(false);

  const buildFilteredChecklist = (type: VisitRecord['type'], phase: 'Antenatal' | 'Postpartum') => {
    const base = buildDefaultVisitChecklist(type, phase);
    return base.filter((item) => {
      if (item.id === 'chk-nutrition' && !settings.includeNutritionStepInChecklist) return false;
      if (item.id === 'chk-referral' && !settings.includeReferralStepInChecklist) return false;
      return true;
    });
  };

  useEffect(() => {
    if (!patient) return;
    const inferredType: VisitRecord['type'] =
      patient.phase === 'Postpartum'
        ? 'Postpartum Check'
        : patient.followUpPriority === 'urgent'
        ? 'Urgent Follow-up'
        : 'Routine ANC';
    setVisitType(inferredType);
    setChecklist(buildFilteredChecklist(inferredType, patient.phase));
    setCustomStepText('');
    setBp('120/78');
    setHb('');
    setWeight('');
    setNextVisit(patient.nextScheduledVisit >= DEMO_TODAY ? patient.nextScheduledVisit : '2026-12-12');
    setNotes(initialPurpose ? `${initialPurpose} — ` : '');
    setQuestionsOrConcerns('');
    setReferralRequired(false);
  }, [patient, scheduledVisitId, initialPurpose]);

  if (!patient) return null;

  const progress = countChecklistCompletion(checklist);

  const handleVisitTypeChange = (nextType: VisitRecord['type']) => {
    setVisitType(nextType);
    const customOnly = checklist.filter((c) => c.isCustom);
    const refreshed = buildFilteredChecklist(nextType, patient.phase);
    setChecklist([...refreshed, ...customOnly]);
  };

  const handleAddCustomStep = () => {
    if (!customStepText.trim()) return;
    setChecklist((prev) => addCustomChecklistItem(prev, customStepText));
    setCustomStepText('');
  };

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
      questionsOrConcerns: questionsOrConcerns.trim() || undefined,
      referralRequired,
      checklistResponses: checklist,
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
      createFollowUpReferral: referralRequired,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visit-checklist-modal-title"
      data-testid="visit-checklist-modal"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-stone-200 rounded-xl max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-lg my-6 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-3">
          <div>
            <div className="text-xs font-mono text-[#0F6B5E] font-semibold flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              {patient.householdCode} · {patient.villageCluster}
            </div>
            <h2 id="visit-checklist-modal-title" className="text-lg font-semibold text-slate-900 mt-0.5">
              {t('visitChecklistTitle')}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {isAuthorizedUnlocked ? patient.fullName : patient.pseudonym} · {patient.pregnancyStage}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-9 h-9 rounded-lg hover:bg-stone-100 flex items-center justify-center text-stone-500 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isOnline && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2">
            <CloudOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'kn'
                ? 'ಆಫ್‌ಲೈನ್ ಮೋಡ್: ಈ ಭೇಟಿ ಮತ್ತು ಚೆಕ್‌ಲಿಸ್ಟ್ ಸ್ಥಳೀಯವಾಗಿ ಉಳಿಸಿ ಸಿಂಕ್‌ಗೆ ಸರದಿಯಲ್ಲಿ ಇರಿಸಲಾಗುತ್ತದೆ.'
                : 'Offline mode: this visit and completed checklist will be saved locally as an offline draft and queued for sync.'}
            </span>
          </div>
        )}

        {/* Visit Purpose / Next Follow-up */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="vc-type" className="block text-xs font-medium text-stone-600 mb-1">
              {t('visitPurposeLabel').replace(' *', '')}
            </label>
            <select
              id="vc-type"
              value={visitType}
              onChange={(e) => handleVisitTypeChange(e.target.value as VisitRecord['type'])}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="Routine ANC">Routine ANC</option>
              <option value="Urgent Follow-up">Urgent Follow-up</option>
              <option value="Postpartum Check">Postpartum Check</option>
              <option value="Mental Wellness Check">Mental Wellness Check</option>
            </select>
          </div>

          <div>
            <label htmlFor="vc-next-date" className="block text-xs font-medium text-stone-600 mb-1">
              {t('nextScheduledVisit')}
            </label>
            <input
              id="vc-next-date"
              type="date"
              value={nextVisit}
              onChange={(e) => setNextVisit(e.target.value)}
              required
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>
        </div>

        {/* Guided Fieldwork Checklist */}
        <section className="bg-stone-50/80 border border-stone-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4 text-[#0F6B5E]" aria-hidden="true" />
              {t('checklistProgressLabel')}
            </span>
            <span
              data-testid="checklist-progress-count"
              className="font-mono tabular-nums font-semibold text-[#0F6B5E]"
            >
              {progress.completed} / {progress.total}
            </span>
          </div>

          <ul className="space-y-2">
            {checklist.map((item, idx) => (
              <li key={item.id}>
                <button
                  type="button"
                  data-testid={`checklist-step-${idx}`}
                  aria-pressed={item.completed}
                  onClick={() => setChecklist((prev) => toggleChecklistItem(prev, item.id))}
                  className={`w-full min-h-[44px] px-3 py-2.5 rounded-lg border text-left text-xs sm:text-sm flex items-start gap-3 transition-colors ${
                    item.completed
                      ? 'bg-teal-50 border-[#0F6B5E]/40 text-slate-900'
                      : 'bg-white border-stone-200 hover:border-stone-300 text-slate-800'
                  }`}
                >
                  <span
                    className={`w-5 h-5 mt-0.5 rounded border flex items-center justify-center shrink-0 ${
                      item.completed
                        ? 'bg-[#0F6B5E] border-[#0F6B5E] text-white'
                        : 'border-stone-300 bg-white'
                    }`}
                  >
                    {item.completed && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  </span>
                  <span className={item.completed ? 'line-through text-stone-500' : 'font-medium'}>
                    {lang === 'kn' ? item.labelKn : item.labelEn}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {/* Add Custom Step */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={customStepText}
              onChange={(e) => setCustomStepText(e.target.value)}
              placeholder={t('addCustomChecklistPlaceholder')}
              aria-label={t('addCustomChecklistPlaceholder')}
              className="flex-1 min-h-[40px] px-3 py-1.5 text-xs bg-white border border-stone-300 rounded-lg"
            />
            <button
              type="button"
              onClick={handleAddCustomStep}
              className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-[#0F6B5E] bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {t('addStepBtn')}
            </button>
          </div>
        </section>

        {/* Vitals & Pregnancy Updates */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label htmlFor="vc-bp" className="block text-xs font-medium text-stone-600 mb-1">
              BP (mmHg)
            </label>
            <input
              id="vc-bp"
              type="text"
              value={bp}
              onChange={(e) => setBp(e.target.value)}
              placeholder="120/78"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label htmlFor="vc-hb" className="block text-xs font-medium text-stone-600 mb-1">
              Hb (g/dL)
            </label>
            <input
              id="vc-hb"
              type="text"
              value={hb}
              onChange={(e) => setHb(e.target.value)}
              placeholder="10.8 g/dL"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label htmlFor="vc-wt" className="block text-xs font-medium text-stone-600 mb-1">
              Weight (kg)
            </label>
            <input
              id="vc-wt"
              type="number"
              step="0.1"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="54.0"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>
        </div>

        {/* Clinical Notes & Mother Questions */}
        <div>
          <label htmlFor="vc-notes" className="block text-xs font-medium text-stone-600 mb-1">
            {lang === 'kn'
              ? 'ಭೇಟಿ ವೀಕ್ಷಣೆ ಮತ್ತು ಆರೋಗ್ಯ ಟಿಪ್ಪಣಿಗಳು *'
              : 'Home Visit Observations & Pregnancy Updates *'}
          </label>
          <textarea
            id="vc-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            required
            placeholder={
              lang === 'kn'
                ? 'IFA ಮಾತ್ರೆ ಸೇವನೆ, ಪೌಷ್ಟಿಕ ಆಹಾರ, ಅಪಾಯದ ಲಕ್ಷಣಗಳು...'
                : 'IFA adherence, nutrition ration check, danger sign screening...'
            }
            className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
          />
        </div>

        <div>
          <label htmlFor="vc-concerns" className="block text-xs font-medium text-stone-600 mb-1">
            {t('questionsConcernsLabel')}
          </label>
          <input
            id="vc-concerns"
            type="text"
            value={questionsOrConcerns}
            onChange={(e) => setQuestionsOrConcerns(e.target.value)}
            placeholder={t('questionsConcernsPlaceholder')}
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
          />
        </div>

        {/* Referral Needed Toggle */}
        <label className="flex items-start gap-2.5 p-3 rounded-lg bg-stone-50 border border-stone-200 text-xs text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={referralRequired}
            onChange={(e) => setReferralRequired(e.target.checked)}
            className="w-4 h-4 mt-0.5 accent-red-700 rounded shrink-0"
          />
          <span className="flex items-center gap-1.5 font-medium">
            {referralRequired && <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />}
            {t('referralRequiredLabel')}
          </span>
        </label>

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
            data-testid="save-visit-checklist-btn"
            className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg"
          >
            {isOnline ? t('saveVisitBtn') : t('saveVisitOfflineBtn')}
          </button>
        </div>
      </form>
    </div>
  );
};
