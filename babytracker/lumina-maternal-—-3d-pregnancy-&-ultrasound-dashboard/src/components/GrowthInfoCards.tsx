import { Activity, Calendar, HeartPulse, Ruler, Scale } from 'lucide-react';
import type { PregnancyProfile, UltrasoundReport } from '../types/pregnancy';
import {
  calculateGrowthPercentile,
  formatDateDisplay,
  getEstimatedLengthForWeek,
  getTrimesterLabel,
} from '../lib/clinical';

interface GrowthInfoCardsProps {
  profile: PregnancyProfile;
  latestReport: UltrasoundReport | null;
}

export default function GrowthInfoCards({
  profile,
  latestReport,
}: GrowthInfoCardsProps) {
  const m = latestReport?.measurements ?? null;

  const activeGaWeeks = m?.gestationalAgeWeeks ?? profile.gestationalWeeks;
  const activeGaDays =
    m?.gestationalAgeWeeks !== null && m?.gestationalAgeWeeks !== undefined
      ? (m.gestationalAgeDays ?? 0)
      : profile.gestationalDays;

  const reportDateText = latestReport
    ? m?.scanDate
      ? formatDateDisplay(m.scanDate)
      : formatDateDisplay(latestReport.uploadDate)
    : 'Awaiting scan';

  const efwGrams = m?.efwGrams ?? null;
  const efwKg = efwGrams !== null ? (efwGrams / 1000).toFixed(2) : null;

  const lengthRef = getEstimatedLengthForWeek(activeGaWeeks);
  const measuredCrlCm = m?.crlMm != null ? Number((m.crlMm / 10).toFixed(1)) : null;

  const percentileData = calculateGrowthPercentile(
    efwGrams,
    m?.gestationalAgeWeeks ?? null,
    m?.gestationalAgeDays ?? 0,
  );

  return (
    <section aria-label="Baby growth summary metrics">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {/* CARD 1: Estimated Baby Weight */}
        <article className="glass-surface rounded-[24px] p-5 flex flex-col justify-between min-h-[164px]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0">
              <Scale className="w-4 h-4 text-[#F04E75]" />
            </div>
            <span className="text-xs font-medium text-[#5E4D57]">Baby Weight</span>
          </div>

          <div className="mt-4">
            {efwGrams !== null ? (
              <>
                <p className="text-2xl font-display font-semibold text-[#221A20] tabular-nums tracking-tight">
                  {efwGrams.toLocaleString()} <span className="text-sm font-medium text-[#6E5D67]">g</span>
                </p>
                <p className="text-xs font-mono text-[#7A6973] tabular-nums mt-0.5">
                  {efwKg} kg · ±10–15%
                </p>
              </>
            ) : (
              <>
                <p className="text-base font-medium text-[#8C7B85]">Not available</p>
                <p className="text-xs text-[#8C7B85] mt-0.5">
                  {latestReport ? 'Not in report' : 'Upload ultrasound'}
                </p>
              </>
            )}
          </div>

          <p className="text-[11px] text-[#7A6973] pt-3 mt-3 border-t border-white/75 truncate">
            {efwGrams !== null
              ? `${m?.efwSource === 'calculated_hadlock' ? 'Hadlock calc' : 'From report'} · ${reportDateText}`
              : reportDateText}
          </p>
        </article>

        {/* CARD 2: Estimated Baby Length */}
        <article className="glass-surface rounded-[24px] p-5 flex flex-col justify-between min-h-[164px]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0">
              <Ruler className="w-4 h-4 text-[#9B6BD1]" />
            </div>
            <span className="text-xs font-medium text-[#5E4D57]">Baby Length</span>
          </div>

          <div className="mt-4">
            {measuredCrlCm !== null ? (
              <>
                <p className="text-2xl font-display font-semibold text-[#221A20] tabular-nums tracking-tight">
                  {measuredCrlCm} <span className="text-sm font-medium text-[#6E5D67]">cm</span>
                </p>
                <p className="text-xs font-mono text-[#7A6973] tabular-nums mt-0.5">
                  {(measuredCrlCm / 2.54).toFixed(1)} in · CRL
                </p>
              </>
            ) : lengthRef ? (
              <>
                <p className="text-2xl font-display font-semibold text-[#221A20] tabular-nums tracking-tight">
                  ~{lengthRef.cm} <span className="text-sm font-medium text-[#6E5D67]">cm</span>
                </p>
                <p className="text-xs font-mono text-[#7A6973] tabular-nums mt-0.5">
                  ~{lengthRef.inches} in · {lengthRef.measureType === 'Crown-Rump Length (CRL)' ? 'CRL' : 'Crown-Heel'}
                </p>
              </>
            ) : (
              <p className="text-base font-medium text-[#8C7B85]">Not available</p>
            )}
          </div>

          <p className="text-[11px] text-[#7A6973] pt-3 mt-3 border-t border-white/75 truncate">
            {measuredCrlCm !== null ? 'Measured in report' : `Estimated · Wk ${activeGaWeeks} ref`}
          </p>
        </article>

        {/* CARD 3: Gestational Age */}
        <article className="glass-surface rounded-[24px] p-5 flex flex-col justify-between min-h-[164px]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0">
              <Calendar className="w-4 h-4 text-[#E66A87]" />
            </div>
            <span className="text-xs font-medium text-[#5E4D57]">Gestational Age</span>
          </div>

          <div className="mt-4">
            <p className="text-2xl font-display font-semibold text-[#221A20] tabular-nums tracking-tight">
              {activeGaWeeks}w {activeGaDays}d
            </p>
            <p className="text-xs text-[#6E5D67] mt-0.5">{getTrimesterLabel(activeGaWeeks)}</p>
          </div>

          <p className="text-[11px] text-[#7A6973] pt-3 mt-3 border-t border-white/75 truncate">
            {m?.gestationalAgeWeeks !== null && m?.gestationalAgeWeeks !== undefined
              ? `From report · ${reportDateText}`
              : 'From pregnancy schedule'}
          </p>
        </article>

        {/* CARD 4: Baby Heart Rate */}
        <article className="glass-surface rounded-[24px] p-5 flex flex-col justify-between min-h-[164px]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0">
              <HeartPulse className="w-4 h-4 text-[#F04E75]" />
            </div>
            <span className="text-xs font-medium text-[#5E4D57]">Heart Rate</span>
          </div>

          <div className="mt-4">
            {m?.fhrBpm !== null && m?.fhrBpm !== undefined ? (
              <>
                <p className="text-2xl font-display font-semibold text-[#221A20] tabular-nums tracking-tight">
                  {m.fhrBpm} <span className="text-sm font-medium text-[#6E5D67]">BPM</span>
                </p>
                <p className="text-xs text-[#7A6973] mt-0.5">Beats per minute</p>
              </>
            ) : (
              <>
                <p className="text-base font-medium text-[#8C7B85]">Not available</p>
                <p className="text-xs text-[#8C7B85] mt-0.5">
                  {latestReport ? 'Not in report' : 'Awaiting scan'}
                </p>
              </>
            )}
          </div>

          <p className="text-[11px] text-[#7A6973] pt-3 mt-3 border-t border-white/75 truncate">
            {m?.fhrBpm !== null && m?.fhrBpm !== undefined
              ? `From report · ${reportDateText}`
              : 'Shown when measured'}
          </p>
        </article>

        {/* CARD 5: Growth Percentile */}
        <article className="glass-surface rounded-[24px] p-5 flex flex-col justify-between min-h-[164px]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0">
              <Activity className="w-4 h-4 text-[#8B68C4]" />
            </div>
            <span className="text-xs font-medium text-[#5E4D57]">Growth Percentile</span>
          </div>

          <div className="mt-4">
            {percentileData ? (
              <>
                <p className="text-2xl font-display font-semibold text-[#221A20] tabular-nums tracking-tight">
                  {percentileData.percentile}
                  <span className="text-sm font-medium text-[#6E5D67] ml-0.5">th</span>
                </p>
                <p className="text-xs font-mono text-[#7A6973] tabular-nums mt-0.5">
                  50th: {percentileData.p50.toLocaleString()} g
                </p>
              </>
            ) : (
              <>
                <p className="text-base font-medium text-[#8C7B85]">Not calculated</p>
                <p className="text-xs text-[#8C7B85] mt-0.5">Needs EFW &amp; GA</p>
              </>
            )}
          </div>

          <p className="text-[11px] text-[#7A6973] pt-3 mt-3 border-t border-white/75 truncate">
            Hadlock et al. (1991)
          </p>
        </article>
      </div>
    </section>
  );
}
