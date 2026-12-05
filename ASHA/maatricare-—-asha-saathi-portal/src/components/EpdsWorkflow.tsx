import React, { useState } from 'react';
import {
  AlertOctagon,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
} from 'lucide-react';
import {
  EpdsScreeningRecord,
  EscalationRecord,
  PatientRecord,
  PendingFollowUpTask,
} from '../types/portal';
import {
  addDaysToDate,
  EPDS_QUESTIONS,
  EpdsEvaluationResult,
  evaluateEpdsResponses,
} from '../utils/epds';
import { ASHA_PROFILE, DEMO_TODAY } from '../data/seedData';
import { getLatestEpds } from '../utils/triage';
import { useLanguage } from '../i18n/LanguageContext';

interface EpdsWorkflowProps {
  patient: PatientRecord;
  onCancel: () => void;
  onCompleteScreening: (params: {
    patientId: string;
    screening: EpdsScreeningRecord;
    newFollowUpTask: PendingFollowUpTask;
    escalationToCreate?: Omit<EscalationRecord, 'id' | 'history'>;
  }) => void;
}

export const EpdsWorkflow: React.FC<EpdsWorkflowProps> = ({
  patient,
  onCancel,
  onCompleteScreening,
}) => {
  const { lang, t } = useLanguage();
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(Array(10).fill(null));
  const [phase, setPhase] = useState<'questions' | 'review' | 'result'>('questions');
  const [evaluation, setEvaluation] = useState<EpdsEvaluationResult | null>(null);
  const [screeningNotes, setScreeningNotes] = useState('');
  const [createReferral, setCreateReferral] = useState(true);
  const [referralFacility, setReferralFacility] = useState('CHC Kalyanpur · Medical Officer & Tele-MANAS Desk');
  const [followUpDate, setFollowUpDate] = useState('');

  const previousEpds = getLatestEpds(patient);
  const currentQ = EPDS_QUESTIONS[currentIdx];
  const selectedForCurrent = answers[currentIdx];

  // Immediate Q10 safety alert check whenever Question 10 has any non-zero answer
  const q10SelectedIdx = answers[9];
  const q10ScoreLive = q10SelectedIdx !== null ? EPDS_QUESTIONS[9].options[q10SelectedIdx].score : 0;
  const showImmediateSafetyAlert = q10ScoreLive > 0;

  const handleSelectOption = (optionIdx: number) => {
    const next = [...answers];
    next[currentIdx] = optionIdx;
    setAnswers(next);
  };

  const handleNext = () => {
    if (selectedForCurrent === null) return;
    if (currentIdx < 9) {
      setCurrentIdx((i) => i + 1);
    } else {
      setPhase('review');
    }
  };

  const handlePrev = () => {
    if (phase === 'review') {
      setPhase('questions');
      setCurrentIdx(9);
      return;
    }
    if (currentIdx > 0) {
      setCurrentIdx((i) => i - 1);
    }
  };

  const handleSubmitScreening = () => {
    const result = evaluateEpdsResponses(answers);
    setEvaluation(result);
    setCreateReferral(result.recommendReferral);
    setFollowUpDate(addDaysToDate(DEMO_TODAY, result.recommendedFollowUpDays));
    setPhase('result');
  };

  const handleFinalizeAndSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evaluation) return;

    const concreteAnswers = answers.map((a) => a ?? 0);
    const screeningId = `epds-${Date.now()}`;
    const shouldRefer = evaluation.recommendReferral && createReferral;

    const screening: EpdsScreeningRecord = {
      id: screeningId,
      patientId: patient.id,
      date: DEMO_TODAY,
      answers: concreteAnswers,
      itemScores: evaluation.itemScores,
      totalScore: evaluation.totalScore,
      q10Score: evaluation.q10Score,
      safetyAlertTriggered: evaluation.safetyAlertTriggered,
      riskTier: evaluation.riskTier,
      recommendedFollowUp: evaluation.recommendedFollowUpText,
      followUpDate: followUpDate || addDaysToDate(DEMO_TODAY, evaluation.recommendedFollowUpDays),
      administeredBy: ASHA_PROFILE.name,
      notes: screeningNotes.trim() || undefined,
    };

    const newFollowUpTask: PendingFollowUpTask = {
      id: `pf-epds-${Date.now()}`,
      title: evaluation.safetyAlertTriggered
        ? 'URGENT Q10 Safety Follow-up & Medical Officer confirmation'
        : `EPDS Follow-up (${evaluation.totalScore}/30): ${evaluation.recommendedFollowUpText}`,
      category: 'Mental Wellness',
      dueDate: screening.followUpDate,
      priority: evaluation.safetyAlertTriggered || evaluation.totalScore >= 13 ? 'urgent' : evaluation.totalScore >= 10 ? 'follow_up' : 'routine',
      completed: false,
    };

    const escalationToCreate = shouldRefer
      ? {
          patientId: patient.id,
          householdCode: patient.householdCode,
          patientAlias: patient.pseudonym,
          reason: evaluation.safetyAlertTriggered
            ? `EPDS Question 10 Safety Alert (Q10=${evaluation.q10Score}/3, Total=${evaluation.totalScore}/30)`
            : `Elevated EPDS Mental Wellness Indicator (Score ${evaluation.totalScore}/30)`,
          referralDate: DEMO_TODAY,
          priority: (evaluation.safetyAlertTriggered ? 'Urgent' : 'High') as 'Urgent' | 'High',
          facility: referralFacility,
          status: 'Pending' as const,
          followUpNotes:
            screeningNotes.trim() ||
            `Created during guided EPDS screening. ${evaluation.recommendedFollowUpText}`,
        }
      : undefined;

    onCompleteScreening({
      patientId: patient.id,
      screening,
      newFollowUpTask,
      escalationToCreate,
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-3 py-2 text-sm font-medium text-slate-700 hover:bg-stone-200/70 rounded-lg inline-flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {lang === 'kn' ? 'ಪರೀಕ್ಷೆಯಿಂದ ನಿರ್ಗಮಿಸಿ' : 'Exit Screening'}
        </button>

        <div className="text-right text-xs font-mono tabular-nums text-stone-600">
          <span className="font-semibold text-slate-900">{patient.householdCode}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span>{patient.pseudonym}</span>
          <div className="text-[11px] font-sans text-stone-500 mt-0.5">{t('screeningDisclaimer')}</div>
        </div>
      </div>

      {/* Immediate Question 10 Safety Alert Banner */}
      {showImmediateSafetyAlert && (
        <div
          role="alert"
          data-testid="q10-safety-alert"
          className="bg-red-50 border border-red-300 rounded-xl p-4 sm:p-5 space-y-2"
        >
          <div className="flex items-start gap-3">
            <AlertOctagon className="w-6 h-6 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1.5">
              <h3 className="text-base font-semibold text-red-900">
                Immediate Safety Alert — Question 10 Non-Zero Response
              </h3>
              <p className="text-sm text-red-800 leading-relaxed">
                Any non-zero response regarding self-harm thoughts requires immediate supportive listening.
                Stay calm, ensure a trusted family member is with the mother, contact the PHC/CHC Medical Officer today, and offer Tele-MANAS (24x7 toll-free: <span className="font-mono font-semibold">14416</span>).
              </p>
              <p className="text-xs font-medium text-red-900">
                Note: This is an urgent screening indicator for clinical assessment — not a diagnosis.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 1: One-Question-At-A-Time Interface */}
      {phase === 'questions' && (
        <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-7 space-y-6">
          {/* Progress Header */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-stone-600">
              <span>Edinburgh Postnatal Depression Scale (EPDS)</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900" data-testid="epds-progress">
                Question {currentIdx + 1} of 10
              </span>
            </div>
            <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0F6B5E] transition-all duration-200"
                style={{ width: `${((currentIdx + 1) / 10) * 100}%` }}
              />
            </div>
            <p className="text-xs text-stone-500 pt-1">
              In the past 7 days, please select the response closest to how you have felt:
            </p>
          </div>

          {/* Question Prompt */}
          <div className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 leading-snug text-balance">
              {currentQ.number}. {currentQ.prompt}
            </h2>

            {/* Four Large Touch-Friendly Answer Buttons */}
            <div className="space-y-3" role="radiogroup" aria-label={`Question ${currentQ.number}`}>
              {currentQ.options.map((opt, optIdx) => {
                const isSelected = selectedForCurrent === optIdx;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handleSelectOption(optIdx)}
                    className={`w-full min-h-[56px] px-4 py-3.5 text-left rounded-xl border text-base font-medium transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-teal-50 border-[#0F6B5E] text-teal-950 ring-2 ring-[#0F6B5E]/20'
                        : 'bg-white border-stone-200 text-slate-800 hover:bg-stone-50 hover:border-stone-300'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        isSelected ? 'border-[#0F6B5E] bg-[#0F6B5E]' : 'border-stone-300'
                      }`}
                    >
                      {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentIdx === 0}
              className="min-h-[48px] px-4 py-2 text-sm font-medium text-slate-700 bg-stone-100 hover:bg-stone-200 disabled:opacity-40 disabled:pointer-events-none rounded-lg inline-flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Previous
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={selectedForCurrent === null}
              className="min-h-[48px] px-5 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] disabled:opacity-40 disabled:pointer-events-none rounded-lg inline-flex items-center gap-2"
            >
              {currentIdx === 9 ? 'Review Answers' : 'Next Question'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* PHASE 2: Review Answers Before Submission */}
      {phase === 'review' && (
        <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Review EPDS Responses</h2>
              <p className="text-sm text-stone-500 mt-0.5">
                Tap any question below to change a response before scoring and saving.
              </p>
            </div>
            <ClipboardCheck className="w-6 h-6 text-teal-800 shrink-0" aria-hidden="true" />
          </div>

          <ul className="divide-y divide-stone-100">
            {EPDS_QUESTIONS.map((q, idx) => {
              const selIdx = answers[idx];
              const opt = selIdx !== null ? q.options[selIdx] : null;
              return (
                <li key={q.number} className="py-3 flex items-start justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-slate-900">
                      {q.number}. {q.prompt}
                    </div>
                    <div className="text-sm text-teal-800 font-medium">
                      {opt ? opt.label : 'Unanswered'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentIdx(idx);
                      setPhase('questions');
                    }}
                    className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-stone-100 hover:bg-stone-200 rounded-lg shrink-0"
                  >
                    Edit
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={handlePrev}
              className="min-h-[48px] px-4 py-2 text-sm font-medium text-slate-700 bg-stone-100 hover:bg-stone-200 rounded-lg inline-flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Back to Q10
            </button>

            <button
              type="button"
              onClick={handleSubmitScreening}
              className="min-h-[48px] px-6 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center gap-2"
            >
              Calculate Score & Continue
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* PHASE 3: Validated Score Result, Referral & Follow-up Reminder */}
      {phase === 'result' && evaluation && (
        <form onSubmit={handleFinalizeAndSave} className="bg-white border border-stone-200 rounded-xl p-5 sm:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100">
            <div>
              <span className="text-xs font-medium text-stone-500 block">EPDS Screening Result</span>
              <h2 className="text-2xl font-semibold text-slate-900 mt-0.5 flex items-center gap-2">
                {evaluation.safetyAlertTriggered && (
                  <ShieldAlert className="w-6 h-6 text-red-700 shrink-0" aria-hidden="true" />
                )}
                {evaluation.indicatorLabel}
              </h2>
            </div>

            <div className="text-left sm:text-right">
              <div
                data-testid="epds-total-score"
                className={`text-3xl font-semibold font-mono tabular-nums ${
                  evaluation.safetyAlertTriggered || evaluation.totalScore >= 13
                    ? 'text-red-700'
                    : evaluation.totalScore >= 10
                    ? 'text-amber-700'
                    : 'text-teal-800'
                }`}
              >
                {evaluation.totalScore} / 30
              </div>
              {previousEpds && (
                <div className="text-xs text-stone-500 font-mono tabular-nums">
                  Previous: {previousEpds.totalScore}/30 ({previousEpds.date})
                </div>
              )}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-stone-50 border border-stone-200 text-sm text-slate-800 leading-relaxed">
            {evaluation.guidanceText}
          </div>

          {/* Referral Workflow & Follow-up Reminder */}
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Follow-up Reminder & Clinical Escalation</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="epds-followup-date" className="block text-xs font-medium text-stone-600 mb-1">
                  Recommended Follow-up Date
                </label>
                <input
                  id="epds-followup-date"
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
                />
              </div>

              <div className="flex items-end">
                <label className="flex items-center gap-2.5 min-h-[44px] cursor-pointer text-sm font-medium text-slate-900">
                  <input
                    type="checkbox"
                    checked={createReferral}
                    onChange={(e) => setCreateReferral(e.target.checked)}
                    className="w-5 h-5 accent-[#0F6B5E] rounded"
                  />
                  Create Pending Escalation / Referral
                </label>
              </div>
            </div>

            {createReferral && (
              <div>
                <label htmlFor="epds-facility" className="block text-xs font-medium text-stone-600 mb-1">
                  Referred Healthcare Facility
                </label>
                <select
                  id="epds-facility"
                  value={referralFacility}
                  onChange={(e) => setReferralFacility(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  <option value="CHC Kalyanpur · Medical Officer & Tele-MANAS Desk">
                    CHC Kalyanpur · Medical Officer & Tele-MANAS Desk
                  </option>
                  <option value="PHC Kalyanpur · Medical Officer OPD">
                    PHC Kalyanpur · Medical Officer OPD
                  </option>
                  <option value="District Hospital · Maternal Mental Health / DMHP">
                    District Hospital · Maternal Mental Health / DMHP
                  </option>
                </select>
              </div>
            )}

            <div>
              <label htmlFor="epds-notes" className="block text-xs font-medium text-stone-600 mb-1">
                ASHA Supportive Visit Notes
              </label>
              <textarea
                id="epds-notes"
                rows={3}
                value={screeningNotes}
                onChange={(e) => setScreeningNotes(e.target.value)}
                placeholder="Document context shared by mother, family support observed, or safety plan agreed..."
                className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setPhase('review')}
              className="min-h-[48px] px-4 py-2 text-sm font-medium text-slate-700 hover:bg-stone-100 rounded-lg"
            >
              Back to Review
            </button>
            <button
              type="submit"
              className="min-h-[48px] px-6 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg"
            >
              Save Screening{createReferral ? ' & Create Referral' : ''}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
