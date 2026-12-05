import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type {
  PregnancyProfile,
  ReportAIExplanation,
  UltrasoundReport,
} from './types/pregnancy';
import { computeDueDateFromGestation } from './lib/clinical';
import TopHeader from './components/TopHeader';
import FetalVisualizer3D from './components/FetalVisualizer3D';
import GrowthInfoCards from './components/GrowthInfoCards';
import UltrasoundUploadPanel from './components/UltrasoundUploadPanel';
import AIReportExplanationCard from './components/AIReportExplanationCard';
import PreviousReportsSection from './components/PreviousReportsSection';

const FALLBACK_PROFILE: PregnancyProfile = {
  id: 1,
  motherName: 'Clara',
  gestationalWeeks: 24,
  gestationalDays: 3,
  dueDate: computeDueDateFromGestation(24, 3),
  updatedAt: new Date().toISOString(),
};

export default function App() {
  const uploadSectionRef = useRef<HTMLDivElement | null>(null);

  const [profile, setProfile] = useState<PregnancyProfile>(FALLBACK_PROFILE);
  const [reports, setReports] = useState<UltrasoundReport[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [regeneratingReportId, setRegeneratingReportId] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [profileRes, reportsRes] = await Promise.all([
        fetch('/api/profile'),
        fetch('/api/reports'),
      ]);
      if (!profileRes.ok || !reportsRes.ok) {
        throw new Error('Unable to connect to the maternal records service.');
      }
      const [profileData, reportsData] = (await Promise.all([
        profileRes.json(),
        reportsRes.json(),
      ])) as [PregnancyProfile, UltrasoundReport[]];

      setProfile(profileData);
      setReports(reportsData);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load dashboard data.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const latestReport = reports[0] ?? null;

  const activeWeekFor3D =
    latestReport?.measurements.gestationalAgeWeeks ?? profile.gestationalWeeks;
  const activeDayFor3D =
    latestReport?.measurements.gestationalAgeWeeks !== null &&
    latestReport?.measurements.gestationalAgeWeeks !== undefined
      ? (latestReport.measurements.gestationalAgeDays ?? 0)
      : profile.gestationalDays;

  const handleSaveProfile = async (updated: {
    motherName: string;
    gestationalWeeks: number;
    gestationalDays: number;
    dueDate: string;
  }) => {
    const res = await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not update pregnancy schedule.');
    }
    setProfile(data as PregnancyProfile);
    setStatusBanner('Pregnancy week and estimated delivery date updated.');
  };

  const handleReportSaved = (savedReport: UltrasoundReport, syncedGa: boolean) => {
    setReports((prev) => [savedReport, ...prev]);
    if (syncedGa && savedReport.measurements.gestationalAgeWeeks !== null) {
      const w = savedReport.measurements.gestationalAgeWeeks;
      const d = savedReport.measurements.gestationalAgeDays ?? 0;
      setProfile((prev) => ({
        ...prev,
        gestationalWeeks: w,
        gestationalDays: d,
        dueDate: computeDueDateFromGestation(w, d),
      }));
    }
    setStatusBanner(
      `"${savedReport.reportName}" saved. Your 3D baby model and growth metrics are now updated.`,
    );
  };

  const handleRegenerateExplanation = async (reportId: string) => {
    setRegeneratingReportId(reportId);
    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(reportId)}/explain`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to generate explanation.');
      }
      const updatedExp = data as ReportAIExplanation;
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, aiExplanation: updatedExp } : r)),
      );
      setStatusBanner('Plain-language ultrasound explanation refreshed.');
    } catch (err) {
      setStatusBanner(
        err instanceof Error ? err.message : 'Unable to refresh explanation right now.',
      );
    } finally {
      setRegeneratingReportId(null);
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    const res = await fetch(`/api/reports/${encodeURIComponent(reportId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to delete report.');
    }
    setReports((prev) => prev.filter((r) => r.id !== reportId));
    setStatusBanner('Ultrasound report and original document were permanently deleted.');
  };

  const scrollToUpload = () => {
    uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen canvas-gradient-bg text-[#221A20] flex flex-col">
      {/* Top Navigation Bar (Overview only) + Pregnancy Journey Header */}
      <TopHeader
        profile={profile}
        reports={reports}
        onSaveProfile={handleSaveProfile}
        onScrollToUpload={scrollToUpload}
      />

      {/* Main Single-Section Overview Dashboard */}
      <main className="flex-1 w-full">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {statusBanner && (
            <div className="rounded-2xl bg-white/85 border border-[#F6D3DF] px-4 py-3 flex items-center justify-between gap-3 text-xs text-[#6B273F]">
              <span>{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                aria-label="Dismiss message"
                className="p-1 rounded-full hover:bg-[#FCE8EE] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {loadError && (
            <div className="rounded-2xl bg-[#FFF0F4] border border-[#F7C6D4] p-5 flex items-center justify-between gap-4 text-sm text-[#B3284B]">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void loadDashboardData()}
                className="px-4 py-1.5 rounded-full bg-white border border-[#F0BBCB] text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-[460px] rounded-[28px] bg-white/55 border border-white/80" />
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-40 rounded-[24px] bg-white/55 border border-white/80"
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* 1. Realistic 3D Baby Growth Visualizer */}
              <FetalVisualizer3D
                currentWeek={activeWeekFor3D}
                currentDay={activeDayFor3D}
                extractedWeightGrams={latestReport?.measurements.efwGrams ?? null}
                extractedFhrBpm={latestReport?.measurements.fhrBpm ?? null}
                extractedCrlMm={latestReport?.measurements.crlMm ?? null}
                compact
              />

              {/* 2. Baby Growth Information Cards */}
              <GrowthInfoCards profile={profile} latestReport={latestReport} />

              {/* 3. Ultrasound Report Upload & Confirmation */}
              <div ref={uploadSectionRef} className="scroll-mt-20">
                <UltrasoundUploadPanel onReportSaved={handleReportSaved} />
              </div>

              {/* 4. Plain-Language AI Explanation for Latest Report */}
              {latestReport && (
                <AIReportExplanationCard
                  report={latestReport}
                  isRegenerating={regeneratingReportId === latestReport.id}
                  onRegenerate={handleRegenerateExplanation}
                />
              )}

              {/* 5. Previous Ultrasound Reports Archive */}
              {reports.length > 0 && (
                <PreviousReportsSection
                  reports={reports}
                  regeneratingReportId={regeneratingReportId}
                  onRegenerateExplanation={handleRegenerateExplanation}
                  onDeleteReport={handleDeleteReport}
                  onNavigateToUpload={scrollToUpload}
                />
              )}
            </div>
          )}
        </div>
      </main>

    </div>
  );
}
