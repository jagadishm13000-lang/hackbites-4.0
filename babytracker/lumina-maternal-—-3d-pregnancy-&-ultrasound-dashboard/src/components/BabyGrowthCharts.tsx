import { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileUp, TrendingUp } from 'lucide-react';
import type { UltrasoundReport } from '../types/pregnancy';
import {
  formatDateDisplay,
  getHadlockWeightReference,
  getIntergrowthBiometryReference,
} from '../lib/clinical';

interface BabyGrowthChartsProps {
  reports: UltrasoundReport[];
  onNavigateToUpload?: () => void;
}

type ChartMetric = 'efwGrams' | 'hcMm' | 'acMm' | 'flMm';

const METRIC_META: Record<
  ChartMetric,
  {
    label: string;
    shortLabel: string;
    unit: string;
    referenceCitation: string;
    color: string;
  }
> = {
  efwGrams: {
    label: 'Estimated Fetal Weight',
    shortLabel: 'Fetal Weight (EFW)',
    unit: 'g',
    referenceCitation: 'Hadlock et al. (1991) Fetal Weight Reference (10th–90th percentile)',
    color: '#F04E75',
  },
  hcMm: {
    label: 'Head Circumference',
    shortLabel: 'Head Circumference (HC)',
    unit: 'mm',
    referenceCitation: 'INTERGROWTH-21st International Standards (10th–90th percentile)',
    color: '#7D669E',
  },
  acMm: {
    label: 'Abdominal Circumference',
    shortLabel: 'Abdominal Circumference (AC)',
    unit: 'mm',
    referenceCitation: 'INTERGROWTH-21st International Standards (10th–90th percentile)',
    color: '#B86E7F',
  },
  flMm: {
    label: 'Femur Length',
    shortLabel: 'Femur Length (FL)',
    unit: 'mm',
    referenceCitation: 'INTERGROWTH-21st International Standards (10th–90th percentile)',
    color: '#6B7E9E',
  },
};

interface ChartPoint {
  week: number;
  weekLabel: string;
  measuredValue: number | null;
  reportName?: string;
  scanDate?: string;
  p10: number | null;
  p50: number | null;
  p90: number | null;
  bandBase: number | null;
  bandRange: number | null;
}

export default function BabyGrowthCharts({
  reports,
  onNavigateToUpload,
}: BabyGrowthChartsProps) {
  const [activeMetric, setActiveMetric] = useState<ChartMetric>('efwGrams');
  const [showReferenceRange, setShowReferenceRange] = useState<boolean>(true);

  const meta = METRIC_META[activeMetric];

  // Collect ONLY actual confirmed report points that contain both GA and the selected metric
  const actualPoints = useMemo(() => {
    return reports
      .filter((r) => {
        const val = r.measurements[activeMetric];
        return r.measurements.gestationalAgeWeeks !== null && val !== null;
      })
      .map((r) => {
        const w = r.measurements.gestationalAgeWeeks!;
        const d = r.measurements.gestationalAgeDays ?? 0;
        const decimalWeek = Number((w + d / 7).toFixed(2));
        return {
          week: decimalWeek,
          weekLabel: `${w}w${d > 0 ? ` ${d}d` : ''}`,
          measuredValue: r.measurements[activeMetric]!,
          reportName: r.reportName,
          scanDate: r.measurements.scanDate
            ? formatDateDisplay(r.measurements.scanDate)
            : formatDateDisplay(r.uploadDate),
        };
      })
      .sort((a, b) => a.week - b.week);
  }, [reports, activeMetric]);

  // Build chart dataset: if reference range is toggled on, span relevant weeks 14–40 for reference curves
  // WITHOUT fabricating any measuredValue on non-scan weeks (strictly null unless real scan exists!)
  const chartData = useMemo<ChartPoint[]>(() => {
    if (actualPoints.length === 0) return [];

    const getRef = (week: number) => {
      if (activeMetric === 'efwGrams') {
        const ref = getHadlockWeightReference(week);
        return ref ? { p10: ref.p10, p50: ref.p50, p90: ref.p90 } : null;
      }
      return getIntergrowthBiometryReference(activeMetric, week);
    };

    if (!showReferenceRange) {
      return actualPoints.map((pt) => ({
        week: pt.week,
        weekLabel: pt.weekLabel,
        measuredValue: pt.measuredValue,
        reportName: pt.reportName,
        scanDate: pt.scanDate,
        p10: null,
        p50: null,
        p90: null,
        bandBase: null,
        bandRange: null,
      }));
    }

    const minMeasured = Math.floor(actualPoints[0].week);
    const maxMeasured = Math.ceil(actualPoints[actualPoints.length - 1].week);
    const startW = Math.max(14, Math.min(minMeasured - 2, 18));
    const endW = Math.min(40, Math.max(maxMeasured + 4, 36));

    const pointsMap = new Map<number, ChartPoint>();

    for (let w = startW; w <= endW; w += 2) {
      const ref = getRef(w);
      pointsMap.set(w, {
        week: w,
        weekLabel: `Wk ${w}`,
        measuredValue: null,
        p10: ref?.p10 ?? null,
        p50: ref?.p50 ?? null,
        p90: ref?.p90 ?? null,
        bandBase: ref?.p10 ?? null,
        bandRange: ref ? Number((ref.p90 - ref.p10).toFixed(1)) : null,
      });
    }

    // Insert exact actual report points
    for (const pt of actualPoints) {
      const ref = getRef(pt.week);
      pointsMap.set(pt.week, {
        week: pt.week,
        weekLabel: pt.weekLabel,
        measuredValue: pt.measuredValue,
        reportName: pt.reportName,
        scanDate: pt.scanDate,
        p10: ref?.p10 ?? null,
        p50: ref?.p50 ?? null,
        p90: ref?.p90 ?? null,
        bandBase: ref?.p10 ?? null,
        bandRange: ref ? Number((ref.p90 - ref.p10).toFixed(1)) : null,
      });
    }

    return Array.from(pointsMap.values()).sort((a, b) => a.week - b.week);
  }, [actualPoints, activeMetric, showReferenceRange]);

  const sortedReports = useMemo(() => {
    return [...reports].sort((a, b) => {
      const gaA = (a.measurements.gestationalAgeWeeks ?? 0) * 7 + (a.measurements.gestationalAgeDays ?? 0);
      const gaB = (b.measurements.gestationalAgeWeeks ?? 0) * 7 + (b.measurements.gestationalAgeDays ?? 0);
      return gaB - gaA;
    });
  }, [reports]);

  return (
    <div className="space-y-6">
      <div className="glass-surface rounded-[28px] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#F04E75]">Biometric Tracking</p>
            <h2 className="text-2xl font-display font-medium text-[#261E2D] mt-1">
              Baby Growth Analysis
            </h2>
            <p className="text-sm text-[#6B5D73] mt-1">
              Plots only actual measurements confirmed from your uploaded ultrasound reports — missing weeks are never fabricated.
            </p>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#5A4C63] cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={showReferenceRange}
              onChange={(e) => setShowReferenceRange(e.target.checked)}
              className="rounded border-[#D8C5D2] accent-[#F04E75] w-4 h-4"
            />
            <span>Overlay validated clinical reference range (10th–90th)</span>
          </label>
        </div>

        {/* Metric Switcher Segmented Control */}
        <div className="flex flex-wrap items-center gap-1.5 bg-[#F6EEF3] p-1.5 rounded-2xl w-fit max-w-full">
          {(Object.keys(METRIC_META) as ChartMetric[]).map((metricKey) => {
            const m = METRIC_META[metricKey];
            const isActive = activeMetric === metricKey;
            return (
              <button
                key={metricKey}
                type="button"
                onClick={() => setActiveMetric(metricKey)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#261E2D] shadow-xs'
                    : 'text-[#6B5D73] hover:text-[#261E2D]'
                }`}
              >
                {m.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Chart Area or Empty State */}
        {actualPoints.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E4D3DE] bg-[#FCF8FA] py-14 px-6 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#F5E6EE] text-[#F04E75] flex items-center justify-center mx-auto">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-[#261E2D]">
              No {meta.label} readings recorded yet
            </h3>
            <p className="text-sm text-[#6B5D73] max-w-md mx-auto">
              Upload and confirm an ultrasound report containing Gestational Age and {meta.label} to view your real growth curve here.
            </p>
            {onNavigateToUpload && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onNavigateToUpload}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F04E75] hover:bg-[#DD3E65] text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  Upload Ultrasound Report
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="h-[340px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={{ top: 14, right: 20, left: 6, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="4 4" stroke="#EFE2EA" vertical={false} />
                  <XAxis
                    dataKey="week"
                    type="number"
                    domain={['dataMin', 'dataMax']}
                    tickFormatter={(v) => `Wk ${Math.round(v)}`}
                    tick={{ fontSize: 12, fill: '#6B5D73' }}
                    stroke="#E4D3DE"
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#6B5D73' }}
                    stroke="#E4D3DE"
                    unit={` ${meta.unit}`}
                    width={72}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0].payload as ChartPoint;
                      return (
                        <div className="rounded-2xl bg-white border border-[#E5D5E0] shadow-lg px-4 py-3 text-xs space-y-1">
                          <p className="font-semibold text-[#261E2D]">
                            Gestational Age: {pt.weekLabel}
                          </p>
                          {pt.measuredValue !== null ? (
                            <>
                              <p className="font-mono font-semibold text-[#F04E75] tabular-nums">
                                Recorded {meta.label}: {pt.measuredValue.toLocaleString()} {meta.unit}
                              </p>
                              {pt.reportName && (
                                <p className="text-[#6B5D73]">
                                  {pt.reportName} · {pt.scanDate}
                                </p>
                              )}
                            </>
                          ) : (
                            <p className="text-[#887A91] italic">No scan recorded at this week</p>
                          )}
                          {showReferenceRange && pt.p50 !== null && (
                            <p className="text-[#6B5D73] pt-1 border-t border-[#F2E6EE] tabular-nums">
                              Clinical reference: 10th {pt.p10} · 50th {pt.p50} · 90th {pt.p90}{' '}
                              {meta.unit}
                            </p>
                          )}
                        </div>
                      );
                    }}
                  />

                  {showReferenceRange && (
                    <>
                      <Area
                        type="monotone"
                        dataKey="bandBase"
                        stackId="refBand"
                        stroke="none"
                        fill="transparent"
                        isAnimationActive={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="bandRange"
                        stackId="refBand"
                        stroke="none"
                        fill="#E8DCF4"
                        fillOpacity={0.48}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="p50"
                        stroke="#A893C4"
                        strokeWidth={1.5}
                        strokeDasharray="5 5"
                        dot={false}
                        isAnimationActive={false}
                      />
                    </>
                  )}

                  <Line
                    type="monotone"
                    dataKey="measuredValue"
                    connectNulls
                    stroke={meta.color}
                    strokeWidth={2.5}
                    dot={{ r: 5.5, fill: meta.color, stroke: '#FFFFFF', strokeWidth: 2 }}
                    activeDot={{ r: 7, fill: meta.color, stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5D73] pt-2 border-t border-[#F1E6ED]">
              <span>
                Plotted from {actualPoints.length} confirmed ultrasound{' '}
                {actualPoints.length === 1 ? 'report' : 'reports'}.
              </span>
              {showReferenceRange && <span>Reference band: {meta.referenceCitation}</span>}
            </div>
          </div>
        )}
      </div>

      {/* Measurement History Table */}
      <div className="glass-surface rounded-[28px] p-6 sm:p-8 space-y-4">
        <div>
          <h3 className="text-lg font-display font-medium text-[#261E2D]">
            Recorded Measurement History
          </h3>
          <p className="text-xs text-[#6B5D73] mt-0.5">
            Chronological biometric readings confirmed from your saved ultrasound reports.
          </p>
        </div>

        {sortedReports.length === 0 ? (
          <p className="text-sm text-[#7D6F86] py-6">
            No confirmed reports yet. Measurements will appear in this table once you upload and confirm a scan.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EAE0E7] text-[#6B5D73]">
                  <th className="py-2.5 pr-4 font-medium">Report &amp; Scan Date</th>
                  <th className="py-2.5 px-3 font-medium">GA</th>
                  <th className="py-2.5 px-3 font-medium text-right">EFW (g)</th>
                  <th className="py-2.5 px-3 font-medium text-right">BPD (mm)</th>
                  <th className="py-2.5 px-3 font-medium text-right">HC (mm)</th>
                  <th className="py-2.5 px-3 font-medium text-right">AC (mm)</th>
                  <th className="py-2.5 px-3 font-medium text-right">FL (mm)</th>
                  <th className="py-2.5 pl-3 font-medium text-right">FHR (BPM)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3E9F0] tabular-nums">
                {sortedReports.map((r) => {
                  const m = r.measurements;
                  return (
                    <tr key={r.id} className="hover:bg-[#FCF8FA] transition-colors">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#261E2D]">{r.reportName}</p>
                        <p className="text-[11px] text-[#7D6F86]">
                          {m.scanDate ? formatDateDisplay(m.scanDate) : formatDateDisplay(r.uploadDate)}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-[#261E2D] whitespace-nowrap">
                        {m.gestationalAgeWeeks !== null
                          ? `${m.gestationalAgeWeeks}w ${m.gestationalAgeDays ?? 0}d`
                          : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[#261E2D]">
                        {m.efwGrams !== null ? m.efwGrams.toLocaleString() : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[#261E2D]">
                        {m.bpdMm !== null ? m.bpdMm : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[#261E2D]">
                        {m.hcMm !== null ? m.hcMm : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[#261E2D]">
                        {m.acMm !== null ? m.acMm : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[#261E2D]">
                        {m.flMm !== null ? m.flMm : '—'}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono text-[#261E2D]">
                        {m.fhrBpm !== null ? m.fhrBpm : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
