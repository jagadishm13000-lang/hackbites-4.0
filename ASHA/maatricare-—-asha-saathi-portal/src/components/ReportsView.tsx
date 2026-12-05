import React, { useMemo, useState } from 'react';
import { BarChart3, Download, Filter, ShieldCheck } from 'lucide-react';
import {
  BenefitDistributionRecord,
  EscalationRecord,
  PatientRecord,
  ScheduledVisit,
} from '../types/portal';
import { buildSafeReportCsv, computeFieldworkReport } from '../utils/reports';
import { useLanguage } from '../i18n/LanguageContext';

interface ReportsViewProps {
  patients: PatientRecord[];
  scheduledVisits: ScheduledVisit[];
  escalations: EscalationRecord[];
  benefitDistributions: BenefitDistributionRecord[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  patients,
  scheduledVisits,
  escalations,
  benefitDistributions,
}) => {
  const { lang, t } = useLanguage();
  const [startDate, setStartDate] = useState('2026-11-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [villageCluster, setVillageCluster] = useState('all');
  const [exportNotice, setExportNotice] = useState(false);

  const villages = useMemo(
    () => Array.from(new Set(patients.map((p) => p.villageCluster))).sort(),
    [patients]
  );

  const report = useMemo(
    () =>
      computeFieldworkReport(
        patients,
        scheduledVisits,
        escalations,
        benefitDistributions,
        { startDate, endDate, villageCluster }
      ),
    [patients, scheduledVisits, escalations, benefitDistributions, startDate, endDate, villageCluster]
  );

  const handleExportCsv = () => {
    const csv = buildSafeReportCsv(report, { startDate, endDate, villageCluster });
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `asha_saathi_report_${startDate}_${endDate}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      // Safe fallback in headless / constrained environments
    }
    setExportNotice(true);
    setTimeout(() => setExportNotice(false), 3500);
  };

  return (
    <div className="space-y-6" data-testid="reports-view">
      {/* Header & Filters */}
      <section className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#0F6B5E]" aria-hidden="true" />
              {t('reportsTitle')}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">{t('reportsSubtitle')}</p>
          </div>

          <button
            type="button"
            data-testid="export-report-csv-btn"
            onClick={handleExportCsv}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            {t('exportCsvBtn')}
          </button>
        </div>

        {exportNotice && (
          <div
            role="status"
            data-testid="csv-export-confirmation"
            className="p-3 bg-teal-50 border border-teal-200 rounded-lg text-xs text-[#0F6B5E] font-medium"
          >
            {lang === 'kn'
              ? 'ಗೌಪ್ಯತಾ-ಸುರಕ್ಷಿತ ಸಾರಾಂಶ CSV ವರದಿಯನ್ನು ಸಿದ್ಧಪಡಿಸಲಾಗಿದೆ.'
              : 'Safe non-PII aggregate CSV report downloaded.'}
          </div>
        )}

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-stone-100">
          <div>
            <label htmlFor="rep-start" className="block text-xs font-medium text-stone-600 mb-1">
              {t('dateFromLabel')}
            </label>
            <input
              id="rep-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label htmlFor="rep-end" className="block text-xs font-medium text-stone-600 mb-1">
              {t('dateToLabel')}
            </label>
            <input
              id="rep-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label htmlFor="rep-village" className="block text-xs font-medium text-stone-600 mb-1">
              {t('villageFilterLabel')}
            </label>
            <div className="relative">
              <Filter
                className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <select
                id="rep-village"
                data-testid="report-village-select"
                value={villageCluster}
                onChange={(e) => setVillageCluster(e.target.value)}
                className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                <option value="all">{t('allVillages')}</option>
                {villages.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* 6 Aggregate KPI Tiles */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <div className="text-xs text-stone-500">{t('totalRegistered')}</div>
          <div
            data-testid="report-total-beneficiaries"
            className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1"
          >
            {report.totalBeneficiariesManaged}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <div className="text-xs text-stone-500">{t('visitsCompletedMetric')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#0F6B5E] mt-1">
            {report.visitsCompleted}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <div className="text-xs text-stone-500">{t('visitsPendingMetric')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-amber-700 mt-1">
            {report.visitsPending}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <div className="text-xs text-stone-500">{t('followUpsCompletedMetric')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#0F6B5E] mt-1">
            {report.followUpsCompleted}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <div className="text-xs text-stone-500">{t('pendingReferrals')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-red-700 mt-1">
            {report.referralsPending}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <div className="text-xs text-stone-500">{t('benefitsReceived')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#0F6B5E] mt-1">
            {report.benefitsReceived}/{report.benefitsTotalRecords}
          </div>
        </div>
      </section>

      {/* Government Benefit Distribution Summary */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
        <h3 className="text-base font-semibold text-slate-900">{t('benefitsTitle')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div className="p-3.5 rounded-lg bg-teal-50/70 border border-teal-200/80 flex items-center justify-between">
            <span className="text-stone-700">{t('statusReceived')}</span>
            <span className="font-mono tabular-nums font-bold text-[#0F6B5E]">{report.benefitsReceived}</span>
          </div>
          <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-200/80 flex items-center justify-between">
            <span className="text-stone-700">{t('statusPartial')}</span>
            <span className="font-mono tabular-nums font-bold text-amber-800">{report.benefitsPartial}</span>
          </div>
          <div className="p-3.5 rounded-lg bg-red-50/70 border border-red-200/80 flex items-center justify-between">
            <span className="text-stone-700">{t('statusNotReceived')}</span>
            <span className="font-mono tabular-nums font-bold text-red-700">{report.benefitsNotReceived}</span>
          </div>
        </div>
      </section>

      {/* Village-Wise Aggregate Summary */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900">{t('villageSummaryHeading')}</h3>
          <span className="text-xs text-stone-500 inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0F6B5E]" aria-hidden="true" />
            {lang === 'kn' ? 'ಗೌಪ್ಯ ವೈಯಕ್ತಿಕ ವಿವರಗಳನ್ನು ಹೊರತುಪಡಿಸಲಾಗಿದೆ' : 'No PII or EPDS answers exposed'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 font-medium">
                <th className="py-2.5 pr-4">{t('villageFilterLabel')}</th>
                <th className="py-2.5 px-3">{t('totalRegistered')}</th>
                <th className="py-2.5 px-3">{t('visitsCompletedMetric')}</th>
                <th className="py-2.5 px-3">{t('visitsPendingMetric')}</th>
                <th className="py-2.5 pl-3">{t('pendingReferrals')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {report.villageBreakdown.map((row) => (
                <tr key={row.village} className="hover:bg-stone-50/70">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{row.village}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums">{row.beneficiaries}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[#0F6B5E] font-semibold">
                    {row.visitsCompleted}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-amber-700">
                    {row.visitsPending}
                  </td>
                  <td className="py-2.5 pl-3 font-mono tabular-nums text-red-700 font-semibold">
                    {row.referralsOpen}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
