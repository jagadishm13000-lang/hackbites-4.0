import { BookOpen, FileCheck2, RefreshCw, Stethoscope } from 'lucide-react';
import type { UltrasoundReport } from '../types/pregnancy';
import { formatDateDisplay } from '../lib/clinical';

interface AIReportExplanationCardProps {
  report: UltrasoundReport;
  isRegenerating?: boolean;
  onRegenerate?: (reportId: string) => void;
}

export default function AIReportExplanationCard({
  report,
  isRegenerating = false,
  onRegenerate,
}: AIReportExplanationCardProps) {
  const m = report.measurements;
  const exp = report.aiExplanation;

  const extractedFactRows = [
    {
      label: 'Gestational Age (GA)',
      value:
        m.gestationalAgeWeeks !== null
          ? `${m.gestationalAgeWeeks} weeks, ${m.gestationalAgeDays ?? 0} days`
          : 'Not available in report',
    },
    {
      label: 'Estimated Fetal Weight (EFW)',
      value:
        m.efwGrams !== null
          ? `${m.efwGrams.toLocaleString()} g (${(m.efwGrams / 1000).toFixed(2)} kg)${
              m.efwSource === 'calculated_hadlock' ? ' · Calculated (Hadlock)' : ''
            }`
          : 'Not available in report',
    },
    {
      label: 'Biparietal Diameter (BPD)',
      value: m.bpdMm !== null ? `${m.bpdMm} mm` : 'Not available in report',
    },
    {
      label: 'Head Circumference (HC)',
      value: m.hcMm !== null ? `${m.hcMm} mm` : 'Not available in report',
    },
    {
      label: 'Abdominal Circumference (AC)',
      value: m.acMm !== null ? `${m.acMm} mm` : 'Not available in report',
    },
    {
      label: 'Femur Length (FL)',
      value: m.flMm !== null ? `${m.flMm} mm` : 'Not available in report',
    },
    {
      label: 'Fetal Heart Rate (FHR)',
      value: m.fhrBpm !== null ? `${m.fhrBpm} BPM` : 'Not available in report',
    },
    {
      label: 'Placental Position',
      value: m.placentalPosition ?? 'Not available in report',
    },
    {
      label: 'Amniotic Fluid',
      value: m.amnioticFluid ?? 'Not available in report',
    },
  ];

  return (
    <div className="glass-surface rounded-[28px] p-6 sm:p-8 space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE2EA] pb-5">
        <div>
          <p className="text-xs font-medium text-[#F04E75]">
            Ultrasound Report Guide · {report.reportName}
          </p>
          <h3 className="text-2xl font-display font-medium text-[#261E2D] mt-1">
            Extracted Measurements & Plain-Language Explanation
          </h3>
          <p className="text-xs text-[#6B5D73] mt-1">
            Scan date: {formatDateDisplay(m.scanDate)} · Uploaded {formatDateDisplay(report.uploadDate)}
          </p>
        </div>

        {onRegenerate && (
          <button
            type="button"
            disabled={isRegenerating}
            onClick={() => onRegenerate(report.id)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E4D3DE] bg-white text-xs font-medium text-[#4E3F58] hover:bg-[#FAF4F7] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
            {isRegenerating ? 'Refreshing Explanation…' : 'Refresh AI Summary'}
          </button>
        )}
      </div>

      {/* Section A: Verified Extracted Facts (Clearly separated from AI interpretation) */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <FileCheck2 className="w-4 h-4 text-[#F04E75]" />
          <h4 className="text-sm font-semibold text-[#261E2D]">
            Verified Facts Recorded From Your Report
          </h4>
        </div>
        <p className="text-xs text-[#6B5D73]">
          These values reflect only what you confirmed from your uploaded document. Missing items are explicitly marked as not available.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3 pt-2">
          {extractedFactRows.map((row) => {
            const isMissing = row.value === 'Not available in report';
            return (
              <div
                key={row.label}
                className="flex flex-col py-2.5 border-b border-[#F1E6ED]"
              >
                <span className="text-xs text-[#6B5D73]">{row.label}</span>
                <span
                  className={`text-sm mt-0.5 tabular-nums ${
                    isMissing ? 'text-[#9B8DA3] italic' : 'font-semibold text-[#261E2D]'
                  }`}
                >
                  {row.value}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section B: Plain-Language AI Explanation */}
      <div className="space-y-6 pt-2 border-t border-[#EFE2EA]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#7D669E]" />
            <h4 className="text-sm font-semibold text-[#261E2D]">
              AI-Generated Educational Explanation
            </h4>
          </div>
          <span className="text-xs text-[#7D6F86]">
            Informational only · Non-diagnostic
          </span>
        </div>

        {!exp ? (
          <div className="rounded-2xl bg-[#FAF5F8] border border-[#EDE0E8] p-5 text-sm text-[#5A4C63]">
            An AI explanation has not been generated for this report yet. Click &ldquo;Refresh AI Summary&rdquo; above to generate a friendly breakdown of your confirmed measurements.
          </div>
        ) : (
          <div className="space-y-6">
            {/* Summary */}
            <div className="rounded-2xl bg-[#FCF7FA] border border-[#EFE2EA] p-5 space-y-2">
              <p className="text-xs font-semibold text-[#F04E75]">Report Summary</p>
              <p className="text-sm text-[#352A3E] leading-relaxed">{exp.summary}</p>
            </div>

            {/* Key Context Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-1.5">
                <h5 className="text-xs font-semibold text-[#261E2D]">Gestational Age</h5>
                <p className="text-sm text-[#564860] leading-relaxed">
                  {exp.gestationalAgeContext}
                </p>
              </div>
              <div className="space-y-1.5">
                <h5 className="text-xs font-semibold text-[#261E2D]">Estimated Fetal Weight</h5>
                <p className="text-sm text-[#564860] leading-relaxed">{exp.weightContext}</p>
              </div>
              <div className="space-y-1.5">
                <h5 className="text-xs font-semibold text-[#261E2D]">Baby Growth Context</h5>
                <p className="text-sm text-[#564860] leading-relaxed">
                  {exp.growthInformation}
                </p>
              </div>
            </div>

            {/* What Each Measurement Means */}
            {exp.measurementsExplained.length > 0 && (
              <div className="space-y-3">
                <h5 className="text-sm font-semibold text-[#261E2D]">
                  What Each Measurement Means
                </h5>
                <div className="divide-y divide-[#F1E6ED] border-t border-b border-[#F1E6ED]">
                  {exp.measurementsExplained.map((item, idx) => (
                    <div
                      key={`${item.term}-${idx}`}
                      className="py-3 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4"
                    >
                      <div className="md:col-span-4">
                        <p className="text-sm font-medium text-[#261E2D]">{item.term}</p>
                        <p className="text-xs text-[#F04E75] font-mono tabular-nums mt-0.5">
                          {item.valueDisplay}
                        </p>
                      </div>
                      <p className="md:col-span-8 text-sm text-[#564860] leading-relaxed">
                        {item.meaning}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Simple Terminology Glossary */}
            {exp.terminology.length > 0 && (
              <div className="space-y-3">
                <h5 className="text-sm font-semibold text-[#261E2D]">
                  Key Ultrasound Terms in Simple Language
                </h5>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {exp.terminology.map((t, idx) => (
                    <div
                      key={`${t.term}-${idx}`}
                      className="rounded-2xl bg-[#FAF7FC] border border-[#EBE3F2] p-4"
                    >
                      <p className="text-sm font-semibold text-[#261E2D]">{t.term}</p>
                      <p className="text-xs text-[#5B4D65] leading-relaxed mt-1">
                        {t.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Doctor Consultation & Non-Diagnostic Safeguard */}
            <div className="rounded-2xl bg-[#FDF6F2] border border-[#F0DFD3] p-5 flex items-start gap-3.5">
              <Stethoscope className="w-5 h-5 text-[#F04E75] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-[#261E2D]">
                  Discuss With Your Obstetrician or Midwife
                </p>
                <p className="text-sm text-[#564860] leading-relaxed">
                  {exp.doctorDiscussionNote}
                </p>
                <p className="text-xs text-[#7D6C78] pt-1">
                  Important medical notice: AI-generated explanations are educational tools only and do not constitute a medical diagnosis or confirm fetal health. Only a qualified clinician evaluating your full clinical history and imaging can interpret your scan results.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
