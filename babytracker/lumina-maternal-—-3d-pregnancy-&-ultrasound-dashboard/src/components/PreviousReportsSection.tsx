import { useState } from 'react';
import {
  ArrowLeftRight,
  Eye,
  FileText,
  FileUp,
  Trash2,
  X,
} from 'lucide-react';
import type { UltrasoundReport } from '../types/pregnancy';
import { formatDateDisplay } from '../lib/clinical';
import ReportDocumentPreview from './ReportDocumentPreview';
import AIReportExplanationCard from './AIReportExplanationCard';

interface PreviousReportsSectionProps {
  reports: UltrasoundReport[];
  regeneratingReportId: string | null;
  onRegenerateExplanation: (reportId: string) => void;
  onDeleteReport: (reportId: string) => Promise<void>;
  onNavigateToUpload: () => void;
}

export default function PreviousReportsSection({
  reports,
  regeneratingReportId,
  onRegenerateExplanation,
  onDeleteReport,
  onNavigateToUpload,
}: PreviousReportsSectionProps) {
  const [selectedReportId, setSelectedReportId] = useState<string | null>(
    reports[0]?.id ?? null,
  );
  const [viewingFileReport, setViewingFileReport] = useState<UltrasoundReport | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const selectedReport =
    reports.find((r) => r.id === selectedReportId) ?? reports[0] ?? null;

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const comparedReports = reports.filter((r) => compareIds.includes(r.id));

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteReport(id);
      setCompareIds((prev) => prev.filter((item) => item !== id));
      if (selectedReportId === id) setSelectedReportId(null);
      if (viewingFileReport?.id === id) setViewingFileReport(null);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  if (reports.length === 0) {
    return (
      <div className="glass-surface rounded-[28px] p-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#F8E4EC] text-[#F04E75] flex items-center justify-center mx-auto">
          <FileText className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-display font-medium text-[#261E2D]">
          No Saved Ultrasound Reports Yet
        </h2>
        <p className="text-sm text-[#6B5D73] max-w-md mx-auto">
          Once you upload and confirm an ultrasound report, your original document, verified measurements, and AI explanation will be stored here for easy review and comparison.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onNavigateToUpload}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F04E75] hover:bg-[#DD3E65] text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <FileUp className="w-4 h-4" />
            Upload Your First Report
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Report History List */}
      <div className="glass-surface rounded-[28px] p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#F04E75]">Secure Report Archive</p>
            <h2 className="text-2xl font-display font-medium text-[#261E2D] mt-1">
              Previous Ultrasound Reports
            </h2>
            <p className="text-sm text-[#6B5D73] mt-0.5">
              Select up to 3 scans to compare measurements side-by-side, inspect original files, or permanently delete saved data.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToUpload}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F04E75] hover:bg-[#DD3E65] text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileUp className="w-3.5 h-3.5" />
            Upload New Report
          </button>
        </div>

        <div className="divide-y divide-[#F1E6ED] border-t border-b border-[#F1E6ED]">
          {reports.map((report) => {
            const m = report.measurements;
            const isSelected = selectedReport?.id === report.id;
            const isCompared = compareIds.includes(report.id);

            return (
              <div
                key={report.id}
                className={`py-4 px-3 -mx-3 rounded-2xl flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 transition-colors ${
                  isSelected ? 'bg-[#FCF5F8]' : 'hover:bg-[#FDF9FB]'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <button
                      type="button"
                      onClick={() => setSelectedReportId(report.id)}
                      className="text-base font-semibold text-[#261E2D] hover:text-[#F04E75] transition-colors text-left cursor-pointer"
                    >
                      {report.reportName}
                    </button>
                    <span className="text-xs text-[#7D6F86]">
                      {report.originalFileName}
                    </span>
                  </div>

                  <p className="text-xs text-[#6B5D73] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                    <span>
                      GA:{' '}
                      {m.gestationalAgeWeeks !== null
                        ? `${m.gestationalAgeWeeks}w ${m.gestationalAgeDays ?? 0}d`
                        : 'Not available'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      EFW:{' '}
                      {m.efwGrams !== null ? `${m.efwGrams.toLocaleString()} g` : 'Not available'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Scan date: {formatDateDisplay(m.scanDate)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Uploaded {formatDateDisplay(report.uploadDate)}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedReportId(report.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#F04E75] text-white'
                        : 'bg-white border border-[#E3D3DE] text-[#4E3F58] hover:bg-[#FAF4F7]'
                    }`}
                  >
                    View Summary
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewingFileReport(report)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E3D3DE] text-xs font-medium text-[#4E3F58] hover:bg-[#FAF4F7] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Original File
                  </button>

                  {reports.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => toggleCompare(report.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isCompared
                          ? 'bg-[#EBE3F5] text-[#4C386E]'
                          : 'bg-white border border-[#E3D3DE] text-[#4E3F58] hover:bg-[#FAF4F7]'
                      }`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      {isCompared ? 'Comparing' : 'Compare'}
                    </button>
                  )}

                  {confirmDeleteId === report.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === report.id}
                        onClick={() => void handleConfirmDelete(report.id)}
                        className="px-3 py-1.5 rounded-xl bg-[#B92E4F] text-white text-xs font-medium hover:bg-[#9E2340] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {deletingId === report.id ? 'Deleting…' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#F5EDF2] text-xs text-[#5A4C63] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(report.id)}
                      aria-label={`Delete ${report.reportName}`}
                      title="Delete report permanently"
                      className="p-2 rounded-xl text-[#8C6D7B] hover:text-[#B92E4F] hover:bg-[#FFF0F3] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Side-by-Side Comparison Matrix when 2+ scans selected */}
      {comparedReports.length >= 2 && (
        <div className="glass-surface rounded-[28px] p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-display font-medium text-[#261E2D]">
                Side-by-Side Scan Comparison
              </h3>
              <p className="text-xs text-[#6B5D73]">
                Comparing {comparedReports.length} selected ultrasound reports.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-medium text-[#F04E75] hover:underline cursor-pointer"
            >
              Clear Comparison
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EAE0E7] text-[#6B5D73]">
                  <th className="py-2.5 pr-4 font-medium">Measurement</th>
                  {comparedReports.map((r) => (
                    <th key={r.id} className="py-2.5 px-4 font-semibold text-[#261E2D]">
                      <div>{r.reportName}</div>
                      <div className="text-[11px] font-normal text-[#7D6F86]">
                        {formatDateDisplay(r.measurements.scanDate ?? r.uploadDate)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2E7EE] tabular-nums">
                {(
                  [
                    [
                      'Gestational Age',
                      (r: UltrasoundReport) =>
                        r.measurements.gestationalAgeWeeks !== null
                          ? `${r.measurements.gestationalAgeWeeks}w ${r.measurements.gestationalAgeDays ?? 0}d`
                          : 'Not available',
                    ],
                    [
                      'Estimated Fetal Weight (EFW)',
                      (r: UltrasoundReport) =>
                        r.measurements.efwGrams !== null
                          ? `${r.measurements.efwGrams.toLocaleString()} g`
                          : 'Not available',
                    ],
                    [
                      'Biparietal Diameter (BPD)',
                      (r: UltrasoundReport) =>
                        r.measurements.bpdMm !== null ? `${r.measurements.bpdMm} mm` : 'Not available',
                    ],
                    [
                      'Head Circumference (HC)',
                      (r: UltrasoundReport) =>
                        r.measurements.hcMm !== null ? `${r.measurements.hcMm} mm` : 'Not available',
                    ],
                    [
                      'Abdominal Circumference (AC)',
                      (r: UltrasoundReport) =>
                        r.measurements.acMm !== null ? `${r.measurements.acMm} mm` : 'Not available',
                    ],
                    [
                      'Femur Length (FL)',
                      (r: UltrasoundReport) =>
                        r.measurements.flMm !== null ? `${r.measurements.flMm} mm` : 'Not available',
                    ],
                    [
                      'Fetal Heart Rate (FHR)',
                      (r: UltrasoundReport) =>
                        r.measurements.fhrBpm !== null ? `${r.measurements.fhrBpm} BPM` : 'Not available',
                    ],
                    [
                      'Placental Position',
                      (r: UltrasoundReport) => r.measurements.placentalPosition ?? 'Not available',
                    ],
                    [
                      'Amniotic Fluid',
                      (r: UltrasoundReport) => r.measurements.amnioticFluid ?? 'Not available',
                    ],
                  ] as const
                ).map(([label, getter]) => (
                  <tr key={label}>
                    <td className="py-2.5 pr-4 text-[#6B5D73] font-medium">{label}</td>
                    {comparedReports.map((r) => {
                      const val = getter(r);
                      return (
                        <td
                          key={r.id}
                          className={`py-2.5 px-4 ${
                            val === 'Not available' ? 'text-[#9B8DA3] italic' : 'text-[#261E2D] font-mono'
                          }`}
                        >
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Selected Report Full Extracted Measurements & AI Explanation */}
      {selectedReport && (
        <AIReportExplanationCard
          report={selectedReport}
          isRegenerating={regeneratingReportId === selectedReport.id}
          onRegenerate={onRegenerateExplanation}
        />
      )}

      {/* Original PDF / Image Viewer Modal */}
      {viewingFileReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Original file: ${viewingFileReport.originalFileName}`}
          className="fixed inset-0 z-50 bg-[#241B2B]/45 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-[28px] border border-[#EAE0E7] shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EFE2EA] flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-[#261E2D]">
                  {viewingFileReport.reportName}
                </h3>
                <p className="text-xs text-[#6B5D73]">
                  Original document · {viewingFileReport.originalFileName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={viewingFileReport.fileUrl}
                  download={viewingFileReport.originalFileName}
                  className="px-3 py-1.5 rounded-xl border border-[#E2D4DE] text-xs font-medium text-[#4E3F58] hover:bg-[#FAF4F7] transition-colors"
                >
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setViewingFileReport(null)}
                  aria-label="Close document preview"
                  className="p-2 rounded-xl text-[#5A4C63] hover:bg-[#F5EBF1] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-y-auto">
              <ReportDocumentPreview
                url={viewingFileReport.fileUrl}
                mimeType={viewingFileReport.mimeType}
                fileName={viewingFileReport.originalFileName}
                maxHeightClass="max-h-[72vh]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
