import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudOff,
  Edit3,
  History,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  BenefitDistributionRecord,
  BenefitDistributionStatus,
  PatientRecord,
} from '../types/portal';
import {
  applyBenefitCorrectionWithAudit,
  BENEFIT_SCHEME_CATALOG,
  computeBenefitDashboardSummary,
  evaluateBenefitEligibility,
  validateBenefitDistributionInput,
} from '../utils/benefits';
import { ASHA_PROFILE, DEMO_TODAY } from '../data/seedData';
import { useLanguage } from '../i18n/LanguageContext';

interface BenefitTrackerProps {
  distributions: BenefitDistributionRecord[];
  patients: PatientRecord[];
  isOnline: boolean;
  preselectedPatientId?: string;
  onRecordDistribution: (record: BenefitDistributionRecord, saveAsOfflineDraft: boolean) => void;
  onCorrectDistribution: (updatedRecord: BenefitDistributionRecord) => void;
  onOpenPatient: (patientId: string) => void;
}

export const BenefitTracker: React.FC<BenefitTrackerProps> = ({
  distributions,
  patients,
  isOnline,
  preselectedPatientId,
  onRecordDistribution,
  onCorrectDistribution,
  onOpenPatient,
}) => {
  const { lang, t } = useLanguage();

  const [statusFilter, setStatusFilter] = useState<'all' | BenefitDistributionStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(Boolean(preselectedPatientId));

  // Add Distribution Form State (never auto-marks Received when qty is 0)
  const [patientId, setPatientId] = useState(preselectedPatientId || patients[0]?.id || '');
  const [schemeItemId, setSchemeItemId] = useState(BENEFIT_SCHEME_CATALOG[0].id);
  const [eligibleQuantity, setEligibleQuantity] = useState(
    String(BENEFIT_SCHEME_CATALOG[0].defaultQuantity)
  );
  const [receivedQuantity, setReceivedQuantity] = useState('0');
  const [distributionDate, setDistributionDate] = useState(DEMO_TODAY);
  const [status, setStatus] = useState<BenefitDistributionStatus>('Not Received');
  const [verificationMethod, setVerificationMethod] = useState('MCP Card Entry & Beneficiary Sign');
  const [remarks, setRemarks] = useState('');
  const [formError, setFormError] = useState('');

  // Correction Modal State
  const [correctTarget, setCorrectTarget] = useState<BenefitDistributionRecord | null>(null);
  const [corrQty, setCorrQty] = useState('');
  const [corrStatus, setCorrStatus] = useState<BenefitDistributionStatus>('Received');
  const [corrRemarks, setCorrRemarks] = useState('');
  const [corrReason, setCorrReason] = useState('');
  const [corrError, setCorrError] = useState('');

  // Expanded Audit History IDs
  const [openAuditId, setOpenAuditId] = useState<string | null>(null);

  const summary = useMemo(
    () => computeBenefitDashboardSummary(distributions, patients, DEMO_TODAY),
    [distributions, patients]
  );

  const selectedPatientObj = useMemo(
    () => patients.find((p) => p.id === patientId),
    [patients, patientId]
  );

  const selectedEligibility = useMemo(
    () => evaluateBenefitEligibility(selectedPatientObj, schemeItemId),
    [selectedPatientObj, schemeItemId]
  );

  const filteredDistributions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return distributions.filter((rec) => {
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        rec.householdCode,
        rec.patientAlias,
        rec.itemNameEn,
        rec.itemNameKn,
        rec.remarks,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [distributions, statusFilter, searchQuery]);

  const handleSelectItem = (nextId: string) => {
    setSchemeItemId(nextId);
    const catalogItem = BENEFIT_SCHEME_CATALOG.find((c) => c.id === nextId);
    if (catalogItem) {
      setEligibleQuantity(String(catalogItem.defaultQuantity));
    }
  };

  const handleQtyChange = (val: string) => {
    setReceivedQuantity(val);
    const numRec = Number(val);
    const numElig = Number(eligibleQuantity);
    if (val === '' || numRec === 0) {
      setStatus('Not Received');
    } else if (!Number.isNaN(numRec) && !Number.isNaN(numElig) && numRec < numElig) {
      setStatus('Partial');
    } else if (!Number.isNaN(numRec) && !Number.isNaN(numElig) && numRec >= numElig) {
      setStatus('Received');
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const patient = patients.find((p) => p.id === patientId);
    const item = BENEFIT_SCHEME_CATALOG.find((c) => c.id === schemeItemId);
    if (!patient || !item) return;

    const eligNum = Number(eligibleQuantity);
    const recNum = Number(receivedQuantity);
    const validation = validateBenefitDistributionInput({
      eligibleQuantity: eligNum,
      receivedQuantity: recNum,
      status,
    });

    if (!validation.valid) {
      setFormError(validation.error || 'Invalid quantities or status.');
      return;
    }

    const newRecord: BenefitDistributionRecord = {
      id: `bd-${Date.now()}`,
      patientId: patient.id,
      householdCode: patient.householdCode,
      patientAlias: patient.pseudonym,
      schemeItemId: item.id,
      itemNameEn: item.nameEn,
      itemNameKn: item.nameKn,
      unitEn: item.unitEn,
      eligibleQuantity: eligNum,
      receivedQuantity: recNum,
      distributionDate,
      dueDate: status === 'Received' ? undefined : DEMO_TODAY,
      status,
      remarks: remarks.trim() || (status === 'Received' ? 'Verified distribution completed.' : 'Pending follow-up.'),
      verificationMethod,
      recordedBy: ASHA_PROFILE.name,
      syncStatus: isOnline ? 'synced' : 'offline_draft',
      auditHistory: [
        {
          id: `aud-${Date.now()}`,
          timestamp: `${distributionDate} ${new Date().toTimeString().slice(0, 5)}`,
          actor: ASHA_PROFILE.name,
          newStatus: status,
          newReceivedQuantity: recNum,
          reason: isOnline ? 'Initial distribution recorded' : 'Recorded offline as local draft',
        },
      ],
    };

    onRecordDistribution(newRecord, !isOnline);
    setFormError('');
    setRemarks('');
    setReceivedQuantity('0');
    setStatus('Not Received');
    setShowAddForm(false);
  };

  const handleOpenCorrection = (rec: BenefitDistributionRecord) => {
    setCorrectTarget(rec);
    setCorrQty(String(rec.receivedQuantity));
    setCorrStatus(rec.status);
    setCorrRemarks(rec.remarks);
    setCorrReason('');
    setCorrError('');
  };

  const handleSaveCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctTarget) return;
    if (!corrReason.trim()) {
      setCorrError('Please provide a reason for this correction.');
      return;
    }

    const recNum = Number(corrQty);
    const validation = validateBenefitDistributionInput({
      eligibleQuantity: correctTarget.eligibleQuantity,
      receivedQuantity: recNum,
      status: corrStatus,
    });
    if (!validation.valid) {
      setCorrError(validation.error || 'Invalid correction values.');
      return;
    }

    const updated = applyBenefitCorrectionWithAudit(correctTarget, {
      receivedQuantity: recNum,
      status: corrStatus,
      remarks: corrRemarks.trim() || correctTarget.remarks,
      reason: corrReason.trim(),
      actor: ASHA_PROFILE.name,
      timestamp: `${DEMO_TODAY} ${new Date().toTimeString().slice(0, 5)}`,
    });

    onCorrectDistribution(updated);
    setCorrectTarget(null);
  };

  const translateStatus = (s: BenefitDistributionStatus) => {
    if (s === 'Received') return t('statusReceived');
    if (s === 'Partial') return t('statusPartial');
    return t('statusNotReceived');
  };

  return (
    <div className="space-y-6" data-testid="benefit-tracker-view">
      {/* Header */}
      <section className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{t('benefitsTitle')}</h2>
            <p className="text-xs text-stone-500 mt-0.5">{t('benefitsSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('recordNewDistribution')}
          </button>
        </div>

        {/* Distribution Dashboard 5 Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="bg-stone-50 border border-stone-200/80 rounded-lg p-3.5">
            <div className="text-xs text-stone-500">{t('eligibleBeneficiaries')}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {summary.totalEligibleBeneficiaries}
            </div>
          </div>

          <div className="bg-stone-50 border border-stone-200/80 rounded-lg p-3.5">
            <div className="text-xs text-stone-500">{t('benefitsReceived')}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#0F6B5E] mt-1">
              {summary.receivedFullCount}
            </div>
          </div>

          <div className="bg-stone-50 border border-stone-200/80 rounded-lg p-3.5">
            <div className="text-xs text-stone-500">{t('partialDistributions')}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-amber-700 mt-1">
              {summary.partialCount}
            </div>
          </div>

          <div className="bg-stone-50 border border-stone-200/80 rounded-lg p-3.5">
            <div className="text-xs text-stone-500">{t('pendingDistributions')}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-red-700 mt-1">
              {summary.pendingOrNotReceivedCount}
            </div>
          </div>

          <div className="bg-stone-50 border border-stone-200/80 rounded-lg p-3.5 col-span-2 sm:col-span-1">
            <div className="text-xs text-stone-500">{t('overdueDistributions')}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-red-800 mt-1">
              {summary.overdueCount}
            </div>
          </div>
        </div>

        {/* Search & Status Filter */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-stone-100">
          <div className="relative flex-1">
            <label htmlFor="benefit-search" className="sr-only">
              Search benefit distributions
            </label>
            <Search
              className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="benefit-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-stone-50 border border-stone-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-1 p-1 bg-stone-100 rounded-lg" role="group">
            {(
              [
                { id: 'all', label: t('allFilter') },
                { id: 'Received', label: t('statusReceived') },
                { id: 'Partial', label: t('statusPartial') },
                { id: 'Not Received', label: t('statusNotReceived') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-stone-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Record New Distribution Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateSubmit}
          data-testid="benefit-create-form"
          className="bg-white border border-stone-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h3 className="text-base font-semibold text-slate-900">{t('recordNewDistribution')}</h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="w-9 h-9 rounded-lg hover:bg-stone-100 flex items-center justify-center text-stone-500"
              aria-label={t('close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!isOnline && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
              <CloudOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'kn'
                  ? 'ನೀವು ಪ್ರಸ್ತುತ ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ. ಈ ವಿತರಣೆಯನ್ನು ಸ್ಥಳೀಯವಾಗಿ ಉಳಿಸಿ ಸಿಂಕ್‌ಗಾಗಿ ಸರದಿಯಲ್ಲಿ ಇರಿಸಲಾಗುತ್ತದೆ.'
                  : 'Offline mode: this distribution record will be saved locally as an offline draft and queued for sync.'}
              </span>
            </div>
          )}

          {formError && (
            <p role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              {formError}
            </p>
          )}

          {/* Beneficiary Eligibility Check Banner */}
          <div
            data-testid="benefit-eligibility-check"
            className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
              selectedEligibility.eligible
                ? 'bg-teal-50/70 border-teal-200 text-[#0F6B5E]'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {selectedEligibility.eligible ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <span className="font-semibold">
                {t('eligibilityCheckLabel')}:{' '}
                {selectedEligibility.eligible ? t('eligibleBadge') : t('ineligibleNotice')}
              </span>
              <p className="mt-0.5">
                {lang === 'kn' ? selectedEligibility.reasonKn : selectedEligibility.reasonEn}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="ben-patient" className="block text-xs font-medium text-stone-600 mb-1">
                {t('beneficiaryLabel')}
              </label>
              <select
                id="ben-patient"
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.householdCode} — {p.pseudonym}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ben-item" className="block text-xs font-medium text-stone-600 mb-1">
                {t('benefitItemLabel')}
              </label>
              <select
                id="ben-item"
                value={schemeItemId}
                onChange={(e) => handleSelectItem(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                {BENEFIT_SCHEME_CATALOG.map((item) => (
                  <option key={item.id} value={item.id}>
                    {lang === 'kn' ? item.nameKn : item.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ben-date" className="block text-xs font-medium text-stone-600 mb-1">
                {t('distributionDateLabel')}
              </label>
              <input
                id="ben-date"
                type="date"
                value={distributionDate}
                onChange={(e) => setDistributionDate(e.target.value)}
                required
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
              />
            </div>

            <div>
              <label htmlFor="ben-elig" className="block text-xs font-medium text-stone-600 mb-1">
                {t('eligibleQtyLabel')}
              </label>
              <input
                id="ben-elig"
                type="number"
                min={1}
                value={eligibleQuantity}
                onChange={(e) => setEligibleQuantity(e.target.value)}
                required
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
              />
            </div>

            <div>
              <label htmlFor="ben-rec" className="block text-xs font-medium text-stone-600 mb-1">
                {t('receivedQtyLabel')}
              </label>
              <input
                id="ben-rec"
                type="number"
                min={0}
                value={receivedQuantity}
                onChange={(e) => handleQtyChange(e.target.value)}
                required
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
              />
            </div>

            <div>
              <label htmlFor="ben-status" className="block text-xs font-medium text-stone-600 mb-1">
                {t('distributionStatusLabel')}
              </label>
              <select
                id="ben-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as BenefitDistributionStatus)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                <option value="Not Received">{t('statusNotReceived')}</option>
                <option value="Partial">{t('statusPartial')}</option>
                <option value="Received">{t('statusReceived')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="ben-verify" className="block text-xs font-medium text-stone-600 mb-1">
                {t('verificationLabel')}
              </label>
              <select
                id="ben-verify"
                value={verificationMethod}
                onChange={(e) => setVerificationMethod(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                <option value="MCP Card Entry & Beneficiary Sign">MCP Card Entry & Beneficiary Sign</option>
                <option value="Beneficiary Thumb / Sign">Beneficiary Thumb / Sign</option>
                <option value="ASHA Field Verification">ASHA Field Verification</option>
                <option value="AWC Register Cross-check">AWC Register Cross-check</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="ben-remarks" className="block text-xs font-medium text-stone-600 mb-1">
                {t('remarksLabel')}
              </label>
              <input
                id="ben-remarks"
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={
                  lang === 'kn'
                    ? 'ಉದಾ. ಅಂಗನವಾಡಿ ಕೇಂದ್ರದಲ್ಲಿ ಉಳಿದ ಮೊಟ್ಟೆಗಳು ಬಾಕಿ ಇವೆ'
                    : 'e.g., Remaining items awaiting Anganwadi restock'
                }
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 rounded-lg"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg"
            >
              {t('saveDistribution')}
            </button>
          </div>
        </form>
      )}

      {/* Distribution Records List */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4" aria-label={t('benefitsTitle')}>
        {filteredDistributions.map((rec) => {
          const pct = Math.min(100, Math.round((rec.receivedQuantity / rec.eligibleQuantity) * 100));
          const isFull = rec.status === 'Received';
          const isPartial = rec.status === 'Partial';
          const linkedPatient = patients.find((p) => p.id === rec.patientId);
          const recEligibility = evaluateBenefitEligibility(linkedPatient, rec.schemeItemId);

          return (
            <article
              key={rec.id}
              data-testid={`benefit-card-${rec.id}`}
              className="bg-white border border-stone-200 rounded-xl p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-mono tabular-nums text-stone-600">
                  <span className="font-semibold text-slate-900">{rec.householdCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{rec.distributionDate}</span>
                  {rec.syncStatus === 'offline_draft' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-800 font-semibold">{t('draftQueued')}</span>
                    </>
                  )}
                </div>

                <span
                  className={`font-semibold inline-flex items-center gap-1 ${
                    isFull ? 'text-[#0F6B5E]' : isPartial ? 'text-amber-700' : 'text-red-700'
                  }`}
                >
                  {isFull ? (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : isPartial ? (
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {translateStatus(rec.status)}
                </span>
              </div>

              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {lang === 'kn' ? rec.itemNameKn : rec.itemNameEn}
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenPatient(rec.patientId)}
                  className="text-xs font-medium text-[#0F6B5E] hover:underline mt-0.5"
                >
                  {rec.patientAlias}
                </button>
              </div>

              {/* Progress Quantity Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-stone-600">
                    {rec.receivedQuantity} / {rec.eligibleQuantity} {rec.unitEn}
                  </span>
                  <span className="font-semibold text-slate-900">{pct}%</span>
                </div>
                <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${
                      isFull ? 'bg-[#0F6B5E]' : isPartial ? 'bg-amber-600' : 'bg-red-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="text-xs text-stone-600 space-y-1">
                <div>
                  <span className="font-medium text-stone-700">{t('verificationLabel')}:</span>{' '}
                  {rec.verificationMethod}
                </div>
                <div className="text-[11px] font-medium text-[#0F6B5E]">
                  {t('eligibilityCheckLabel')}:{' '}
                  {recEligibility.eligible ? t('eligibleBadge') : t('ineligibleNotice')}
                </div>
                {rec.remarks && <p className="text-stone-600">{rec.remarks}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => handleOpenCorrection(rec)}
                  className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-slate-800 bg-stone-100 hover:bg-stone-200 rounded-lg inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('correctEntry')}
                </button>

                <button
                  type="button"
                  onClick={() => setOpenAuditId((cur) => (cur === rec.id ? null : rec.id))}
                  className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-[#0F6B5E] bg-teal-50 hover:bg-teal-100 rounded-lg inline-flex items-center gap-1.5"
                >
                  <History className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('auditHistory')} ({rec.auditHistory.length})
                </button>
              </div>

              {openAuditId === rec.id && (
                <div className="pt-3 border-t border-stone-100 space-y-2">
                  {rec.auditHistory.length === 0 ? (
                    <p className="text-xs text-stone-500">No corrections logged yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {rec.auditHistory.map((aud) => (
                        <li key={aud.id} className="text-xs bg-stone-50 rounded-lg p-2.5 space-y-0.5">
                          <div className="flex items-center justify-between font-mono tabular-nums text-stone-500">
                            <span>{aud.timestamp} · {aud.actor}</span>
                            <span className="font-semibold text-slate-800">
                              {aud.previousStatus ? `${aud.previousStatus} → ` : ''}
                              {aud.newStatus} ({aud.newReceivedQuantity})
                            </span>
                          </div>
                          <p className="text-stone-700">{aud.reason}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </section>

      {/* Correction with Required Reason Modal */}
      {correctTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="correct-benefit-title"
        >
          <form
            onSubmit={handleSaveCorrection}
            className="bg-white border border-stone-200 rounded-xl max-w-md w-full p-5 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 id="correct-benefit-title" className="text-base font-semibold text-slate-900">
                {t('correctEntry')} · {correctTarget.householdCode}
              </h3>
              <button
                type="button"
                onClick={() => setCorrectTarget(null)}
                aria-label={t('close')}
                className="w-9 h-9 rounded-lg hover:bg-stone-100 flex items-center justify-center text-stone-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {corrError && (
              <p role="alert" className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                {corrError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="corr-qty" className="block text-xs font-medium text-stone-600 mb-1">
                  {t('receivedQtyLabel')} (/{correctTarget.eligibleQuantity})
                </label>
                <input
                  id="corr-qty"
                  type="number"
                  min={0}
                  value={corrQty}
                  onChange={(e) => setCorrQty(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label htmlFor="corr-status" className="block text-xs font-medium text-stone-600 mb-1">
                  {t('distributionStatusLabel')}
                </label>
                <select
                  id="corr-status"
                  value={corrStatus}
                  onChange={(e) => setCorrStatus(e.target.value as BenefitDistributionStatus)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  <option value="Not Received">{t('statusNotReceived')}</option>
                  <option value="Partial">{t('statusPartial')}</option>
                  <option value="Received">{t('statusReceived')}</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="corr-remarks" className="block text-xs font-medium text-stone-600 mb-1">
                {t('remarksLabel')}
              </label>
              <input
                id="corr-remarks"
                type="text"
                value={corrRemarks}
                onChange={(e) => setCorrRemarks(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="corr-reason" className="block text-xs font-medium text-stone-600 mb-1">
                {t('distributionReasonLabel')} *
              </label>
              <input
                id="corr-reason"
                type="text"
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
                required
                placeholder="e.g., Delivered remaining 10 eggs after AWC restock"
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setCorrectTarget(null)}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 rounded-lg"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg"
              >
                {t('save')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
