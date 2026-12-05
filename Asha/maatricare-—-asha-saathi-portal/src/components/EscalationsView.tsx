import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Plus,
  X,
} from 'lucide-react';
import {
  EscalationRecord,
  EscalationStatus,
  PatientRecord,
  ScheduledVisit,
} from '../types/portal';
import { DEMO_TODAY } from '../data/seedData';
import { useLanguage } from '../i18n/LanguageContext';

interface EscalationsViewProps {
  escalations: EscalationRecord[];
  patients: PatientRecord[];
  scheduledVisits: ScheduledVisit[];
  onUpdateEscalation: (
    escalationId: string,
    nextStatus: EscalationStatus,
    note: string
  ) => void;
  onCreateEscalation: (payload: Omit<EscalationRecord, 'id' | 'history'>) => void;
  onSelectPatient: (patientId: string) => void;
}

export const EscalationsView: React.FC<EscalationsViewProps> = ({
  escalations,
  patients,
  scheduledVisits,
  onUpdateEscalation,
  onCreateEscalation,
  onSelectPatient,
}) => {
  const { t } = useLanguage();
  const [statusFilter, setStatusFilter] = useState<'All' | EscalationStatus>('All');
  const [activeEditId, setActiveEditId] = useState<string | null>(null);
  const [statusDraft, setStatusDraft] = useState<EscalationStatus>('Reviewed');
  const [noteDraft, setNoteDraft] = useState('');
  const [historyOpenId, setHistoryOpenId] = useState<string | null>(null);

  const [showNewForm, setShowNewForm] = useState(false);
  const [newPatientId, setNewPatientId] = useState(patients[0]?.id || '');
  const [newReason, setNewReason] = useState('');
  const [newPriority, setNewPriority] = useState<'Urgent' | 'High' | 'Standard'>('High');
  const [newFacility, setNewFacility] = useState('PHC Kalyanpur · Antenatal High-Risk Clinic');
  const [newClinician, setNewClinician] = useState('Dr. Meenakshi Rao (OB-GYN / MO)');
  const [newNotes, setNewNotes] = useState('');

  const counts = useMemo(
    () => ({
      pending: escalations.filter((e) => e.status === 'Pending').length,
      reviewed: escalations.filter((e) => e.status === 'Reviewed').length,
      resolved: escalations.filter((e) => e.status === 'Resolved').length,
    }),
    [escalations]
  );

  const missedVisits = useMemo(() => {
    const list: {
      id: string;
      patientId: string;
      householdCode: string;
      patientAlias: string;
      scheduledDate: string;
      purpose: string;
    }[] = scheduledVisits
      .filter((v) => v.status === 'Missed')
      .map((v) => ({
        id: v.id,
        patientId: v.patientId,
        householdCode: v.householdCode,
        patientAlias: v.patientAlias,
        scheduledDate: v.scheduledDate,
        purpose: v.purpose,
      }));

    const seenKeys = new Set(list.map((m) => `${m.patientId}-${m.scheduledDate}`));
    for (const p of patients) {
      for (const vh of p.visitHistory) {
        const key = `${p.id}-${vh.date}`;
        if (vh.status === 'Missed' && !seenKeys.has(key)) {
          seenKeys.add(key);
          list.push({
            id: vh.id,
            patientId: p.id,
            householdCode: p.householdCode,
            patientAlias: p.pseudonym,
            scheduledDate: vh.date,
            purpose: vh.notes,
          });
        }
      }
      for (const step of p.journeyTimeline) {
        const key = `${p.id}-${step.targetDate}`;
        if (step.status === 'missed' && !seenKeys.has(key)) {
          seenKeys.add(key);
          list.push({
            id: `${p.id}-${step.id}`,
            patientId: p.id,
            householdCode: p.householdCode,
            patientAlias: p.pseudonym,
            scheduledDate: step.targetDate,
            purpose: `${step.label}${step.notes ? ` — ${step.notes}` : ''}`,
          });
        }
      }
    }
    return list;
  }, [scheduledVisits, patients]);

  const urgentFollowUps = useMemo(() => {
    const items: {
      id: string;
      patientId: string;
      householdCode: string;
      patientAlias: string;
      title: string;
      dueDate: string;
      priority: string;
    }[] = [];
    for (const p of patients) {
      for (const f of p.pendingFollowUps) {
        if (!f.completed && (f.priority === 'urgent' || f.dueDate <= DEMO_TODAY)) {
          items.push({
            id: f.id,
            patientId: p.id,
            householdCode: p.householdCode,
            patientAlias: p.pseudonym,
            title: f.title,
            dueDate: f.dueDate,
            priority: f.priority,
          });
        }
      }
    }
    return items;
  }, [patients]);

  const filtered = useMemo(() => {
    return escalations.filter((e) => (statusFilter === 'All' ? true : e.status === statusFilter));
  }, [escalations, statusFilter]);

  const handleOpenUpdate = (esc: EscalationRecord) => {
    setActiveEditId(esc.id);
    setStatusDraft(esc.status === 'Pending' ? 'Reviewed' : esc.status === 'Reviewed' ? 'Resolved' : 'Resolved');
    setNoteDraft('');
  };

  const handleSaveUpdate = (e: React.FormEvent, escalationId: string) => {
    e.preventDefault();
    if (!noteDraft.trim()) return;
    onUpdateEscalation(escalationId, statusDraft, noteDraft.trim());
    setActiveEditId(null);
    setNoteDraft('');
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pat = patients.find((p) => p.id === newPatientId);
    if (!pat || !newReason.trim()) return;

    onCreateEscalation({
      patientId: pat.id,
      householdCode: pat.householdCode,
      patientAlias: pat.pseudonym,
      reason: newReason.trim(),
      referralDate: DEMO_TODAY,
      priority: newPriority,
      facility: newFacility,
      responsibleClinician: newClinician.trim() || undefined,
      status: 'Pending',
      followUpNotes: newNotes.trim() || 'Referred by ASHA worker for clinical assessment.',
    });
    setNewReason('');
    setNewNotes('');
    setShowNewForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <section className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{t('escalationsTitle')}</h2>
            <p className="text-xs text-stone-500 mt-0.5">{t('escalationsSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewForm(true)}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('newReferral')}
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg overflow-x-auto" role="group" aria-label="Filter escalations by status">
          {(
            [
              { id: 'All', label: `${t('allFilter')} (${escalations.length})` },
              { id: 'Pending', label: `${t('statusPending')} (${counts.pending})` },
              { id: 'Reviewed', label: `${t('statusReviewed')} (${counts.reviewed})` },
              { id: 'Resolved', label: `${t('statusResolved')} (${counts.resolved})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-stone-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Escalation Cards */}
      <section className="space-y-4" aria-label="Escalation Records">
        {filtered.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-xl p-8 text-center text-sm text-stone-500">
            No escalation records in this status category.
          </div>
        ) : (
          filtered.map((esc) => {
            const statusStyle =
              esc.status === 'Pending'
                ? 'text-red-700'
                : esc.status === 'Reviewed'
                ? 'text-amber-700'
                : 'text-teal-800';

            const priorityStyle =
              esc.priority === 'Urgent'
                ? 'text-red-700'
                : esc.priority === 'High'
                ? 'text-amber-700'
                : 'text-stone-700';

            return (
              <article
                key={esc.id}
                data-testid={`escalation-card-${esc.id}`}
                className="bg-white border border-stone-200 rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-stone-600">
                    <span className="font-semibold text-slate-900">{esc.householdCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>Referred {esc.referralDate}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-semibold ${priorityStyle}`}>{esc.priority} Priority</span>
                  </div>

                  <span
                    data-testid={`escalation-status-${esc.id}`}
                    className={`font-semibold inline-flex items-center gap-1 ${statusStyle}`}
                  >
                    {esc.status === 'Pending' && <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />}
                    {esc.status === 'Reviewed' && <Clock className="w-3.5 h-3.5" aria-hidden="true" />}
                    {esc.status === 'Resolved' && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                    {esc.status}
                  </span>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => onSelectPatient(esc.patientId)}
                    className="text-sm font-medium text-teal-800 hover:underline"
                  >
                    {esc.patientAlias}
                  </button>
                  <h3 className="text-base font-semibold text-slate-900 mt-0.5">{esc.reason}</h3>
                </div>

                <div className="text-xs text-stone-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-stone-400 shrink-0" aria-hidden="true" />
                    <span>Facility: {esc.facility}</span>
                  </span>
                  {esc.responsibleClinician && (
                    <span className="font-medium text-slate-800">
                      {t('responsibleClinicianLabel')}: {esc.responsibleClinician}
                    </span>
                  )}
                </div>

                <div className="p-3 rounded-lg bg-stone-50 border border-stone-200/70 text-sm text-stone-700">
                  <span className="text-xs font-medium text-stone-500 block mb-0.5">Latest Follow-up Notes</span>
                  {esc.followUpNotes}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenUpdate(esc)}
                    className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg"
                  >
                    Update Status & Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryOpenId((cur) => (cur === esc.id ? null : esc.id))}
                    className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-stone-100 hover:bg-stone-200 rounded-lg"
                  >
                    {historyOpenId === esc.id ? 'Hide History' : `Referral History (${esc.history.length})`}
                  </button>
                </div>

                {/* Inline Status & Notes Update Form */}
                {activeEditId === esc.id && (
                  <form
                    onSubmit={(e) => handleSaveUpdate(e, esc.id)}
                    className="pt-3 border-t border-stone-200 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor={`status-${esc.id}`} className="block text-xs font-medium text-stone-600 mb-1">
                          New Status
                        </label>
                        <select
                          id={`status-${esc.id}`}
                          value={statusDraft}
                          onChange={(e) => setStatusDraft(e.target.value as EscalationStatus)}
                          className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Reviewed">Reviewed</option>
                          <option value="Resolved">Resolved</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor={`note-${esc.id}`} className="block text-xs font-medium text-stone-600 mb-1">
                          Follow-up Note (Required)
                        </label>
                        <input
                          id={`note-${esc.id}`}
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          required
                          placeholder="e.g., Confirmed PHC doctor review and counseling call completed"
                          className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="min-h-[40px] px-4 py-1.5 text-xs font-medium text-white bg-[#0F6B5E] rounded-lg"
                      >
                        Save Update
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveEditId(null)}
                        className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-stone-600"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {/* Referral History Timeline */}
                {historyOpenId === esc.id && (
                  <div className="pt-3 border-t border-stone-100 space-y-2">
                    <div className="text-xs font-semibold text-stone-700">Referral Audit History</div>
                    <ul className="space-y-2">
                      {esc.history.map((h) => (
                        <li key={h.id} className="text-xs bg-stone-50 rounded-lg p-2.5 space-y-0.5">
                          <div className="flex items-center justify-between font-mono tabular-nums text-stone-500">
                            <span>{h.date} · {h.actor}</span>
                            <span className="font-semibold text-slate-800">{h.status}</span>
                          </div>
                          <p className="text-stone-700">{h.note}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      {/* High-Priority Alerts, Missed Checkups & Pending Follow-ups */}
      <section
        aria-label={t('alertsAndMissedHeading')}
        data-testid="alerts-missed-section"
        className="bg-white border border-stone-200 rounded-xl p-5 space-y-4"
      >
        <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-700" aria-hidden="true" />
          {t('alertsAndMissedHeading')} ({missedVisits.length + urgentFollowUps.length})
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {missedVisits.map((mv) => (
            <div
              key={mv.id}
              data-testid={`missed-alert-${mv.householdCode}`}
              className="p-3.5 rounded-lg bg-red-50/60 border border-red-200 text-xs space-y-1"
            >
              <div className="flex items-center justify-between font-mono">
                <span className="font-semibold text-red-900">
                  {mv.householdCode} · {t('statusMissed')}
                </span>
                <span className="text-red-700">{mv.scheduledDate}</span>
              </div>
              <button
                type="button"
                onClick={() => onSelectPatient(mv.patientId)}
                className="font-semibold text-slate-900 hover:text-[#0F6B5E] text-left"
              >
                {mv.patientAlias}
              </button>
              <p className="text-stone-700">{mv.purpose}</p>
            </div>
          ))}

          {urgentFollowUps.map((fu) => (
            <div
              key={fu.id}
              className="p-3.5 rounded-lg bg-amber-50/60 border border-amber-200 text-xs space-y-1"
            >
              <div className="flex items-center justify-between font-mono">
                <span className="font-semibold text-amber-900">
                  {fu.householdCode} · {fu.priority === 'urgent' ? t('urgentOnly') : t('followUpLabel')}
                </span>
                <span className="text-amber-800">{fu.dueDate}</span>
              </div>
              <button
                type="button"
                onClick={() => onSelectPatient(fu.patientId)}
                className="font-semibold text-slate-900 hover:text-[#0F6B5E] text-left"
              >
                {fu.patientAlias}
              </button>
              <p className="text-stone-700">{fu.title}</p>
            </div>
          ))}
        </div>
      </section>

      {/* New Referral Modal */}
      {showNewForm && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-referral-title"
        >
          <form
            onSubmit={handleCreateSubmit}
            className="bg-white border border-stone-200 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 id="new-referral-title" className="text-base font-semibold text-slate-900">
                Create New Escalation / Referral
              </h3>
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                aria-label="Close new referral dialog"
                className="w-9 h-9 rounded-lg hover:bg-stone-100 flex items-center justify-center text-stone-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="ref-patient" className="block text-xs font-medium text-stone-600 mb-1">
                  Patient Household
                </label>
                <select
                  id="ref-patient"
                  value={newPatientId}
                  onChange={(e) => setNewPatientId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.householdCode} — {p.pseudonym}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ref-priority" className="block text-xs font-medium text-stone-600 mb-1">
                    Priority
                  </label>
                  <select
                    id="ref-priority"
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as 'Urgent' | 'High' | 'Standard')}
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    <option value="Urgent">Urgent</option>
                    <option value="High">High</option>
                    <option value="Standard">Standard</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ref-facility" className="block text-xs font-medium text-stone-600 mb-1">
                    Referred Facility
                  </label>
                  <select
                    id="ref-facility"
                    value={newFacility}
                    onChange={(e) => setNewFacility(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    <option value="PHC Kalyanpur · Antenatal High-Risk Clinic">PHC Kalyanpur</option>
                    <option value="CHC Kalyanpur · Medical Officer & Tele-MANAS Desk">CHC Kalyanpur</option>
                    <option value="District Hospital · Obstetric & Maternal Mental Health">District Hospital</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="ref-clinician" className="block text-xs font-medium text-stone-600 mb-1">
                  {t('responsibleClinicianLabel')}
                </label>
                <input
                  id="ref-clinician"
                  type="text"
                  value={newClinician}
                  onChange={(e) => setNewClinician(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="ref-reason" className="block text-xs font-medium text-stone-600 mb-1">
                  Referral Reason
                </label>
                <input
                  id="ref-reason"
                  type="text"
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  required
                  placeholder="e.g., Persistent elevated BP 146/94 or EPDS elevated distress"
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="ref-notes" className="block text-xs font-medium text-stone-600 mb-1">
                  Initial Follow-up Notes
                </label>
                <textarea
                  id="ref-notes"
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Observations, vital readings, or family instructions..."
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg"
              >
                Submit Referral
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
