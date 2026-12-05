import { useState } from "react";
import { Activity, ShieldAlert, Wind } from "lucide-react";
import { LiveCameraCoach } from "./components/LiveCameraCoach";
import { PelvicBreathworkTab } from "./components/PelvicBreathworkTab";
import type { AppTab, MaternalStage } from "./types";

const STAGES: MaternalStage[] = [
  "Trimester 1",
  "Trimester 2",
  "Trimester 3",
  "Postpartum Recovery",
];

const STAGE_CONTEXT: Record<MaternalStage, string> = {
  "Trimester 1":
    "Gentle breath-led movement and early pelvic awareness.",
  "Trimester 2":
    "Pelvic girdle stability and lumbar decompression.",
  "Trimester 3":
    "Left-side sciatica relief, upright pelvic floor mobility, and edema-reducing ankle circulation.",
  "Postpartum Recovery":
    "Diastasis-safe core reconnection and gentle pelvic floor rehabilitation.",
};

export default function App() {
  const [stage, setStage] = useState<MaternalStage>("Trimester 2");
  const [activeTab, setActiveTab] = useState<AppTab>("pose-coach");

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1E293B]">
      {/* Clean Top Navigation Header */}
      <header className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          {/* Brand Wordmark + Stage Selector */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-lg font-bold tracking-tight text-[#0F4C5C] whitespace-nowrap shrink-0">
              ManoMaatru Wellness &amp; Physio Studio
            </span>

            {/* Trimester / Stage Selector */}
            <div
              role="group"
              aria-label="Maternal Stage Selector"
              className="flex items-center gap-1 p-1 bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg overflow-x-auto max-w-full"
            >
              {STAGES.map((item) => {
                const active = stage === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setStage(item)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? "bg-[#0F4C5C] text-white"
                        : "text-[#475569] hover:text-[#1E293B] hover:bg-[#E8F1EF]/60"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2 Primary Navigation Tabs */}
          <nav
            aria-label="Studio Sections"
            className="flex items-center gap-2 sm:gap-5 border-t xl:border-t-0 pt-2.5 xl:pt-0 border-[#E5E7EB] overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => setActiveTab("pose-coach")}
              className={`inline-flex items-center gap-2 pb-1.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "pose-coach"
                  ? "border-[#0F4C5C] text-[#0F4C5C]"
                  : "border-transparent text-[#475569] hover:text-[#1E293B]"
              }`}
            >
              <Activity className="w-4 h-4" />
              Live Camera Yoga &amp; Physio
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("pelvic-breathwork")}
              className={`inline-flex items-center gap-2 pb-1.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "pelvic-breathwork"
                  ? "border-[#0F4C5C] text-[#0F4C5C]"
                  : "border-transparent text-[#475569] hover:text-[#1E293B]"
              }`}
            >
              <Wind className="w-4 h-4" />
              Guided Pelvic Floor &amp; Breathwork
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Stage Context Bar */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#E5E7EB]">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#1E293B]">
              {activeTab === "pose-coach" && "Live Camera Yoga & Physiotherapy Coach"}
              {activeTab === "pelvic-breathwork" &&
                "Pelvic Floor Rehabilitation, Breathwork & Pain Relief"}
            </h1>
            <p className="text-sm text-[#475569] mt-0.5">
              {stage} · {STAGE_CONTEXT[stage]}
            </p>
          </div>
        </div>

        {/* Active Tab Viewport */}
        {activeTab === "pose-coach" && <LiveCameraCoach stage={stage} />}
        {activeTab === "pelvic-breathwork" && <PelvicBreathworkTab stage={stage} />}
      </main>

      {/* Persistent Clinical Safety Banner Footer */}
      <footer className="mt-10 bg-white border-t border-[#E5E7EB]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="bg-[#FDF3F1] border border-[#E9C5BD] rounded-lg px-4 py-3 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#C84B31] shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-[#8F2D18] leading-relaxed">
              Preventive physiotherapy and yoga guidance only — consult your OB-GYN or pelvic floor physiotherapist before starting any exercise routine, especially after a C-section or high-risk pregnancy diagnosis.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
