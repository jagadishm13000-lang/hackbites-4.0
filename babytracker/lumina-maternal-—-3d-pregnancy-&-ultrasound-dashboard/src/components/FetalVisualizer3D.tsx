import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  getDevelopmentalMilestone,
  getEstimatedLengthForWeek,
  getHadlockWeightReference,
} from '../lib/clinical';

interface FetalVisualizer3DProps {
  currentWeek: number;
  currentDay: number;
  extractedWeightGrams: number | null;
  extractedFhrBpm: number | null;
  extractedCrlMm: number | null;
  compact?: boolean;
  onWeekExploreChange?: (week: number) => void;
}

type CameraPreset = 'profile' | 'front' | 'sanctuary';

interface DevelopmentalStageVisual {
  id: string;
  minWeek: number;
  maxWeek: number;
  jumpWeek: number;
  shortLabel: string;
  stageTitle: string;
  imageUrl: string;
  baseScale: number;
}

const STAGE_VISUALS: DevelopmentalStageVisual[] = [
  {
    id: 'wk4',
    minWeek: 4,
    maxWeek: 5,
    jumpWeek: 4,
    shortLabel: 'Wk 4',
    stageTitle: 'Early Embryo & Yolk Sac (Weeks 4–5)',
    imageUrl: '/src/assets/images/fetus_stage_week_4_1796475824110.jpg',
    baseScale: 0.96,
  },
  {
    id: 'wk7',
    minWeek: 6,
    maxWeek: 9,
    jumpWeek: 7,
    shortLabel: 'Wk 7',
    stageTitle: 'Embryonic Bud Stage (Weeks 6–9)',
    imageUrl: '/src/assets/images/fetus_stage_week_7_1796475824687.jpg',
    baseScale: 0.98,
  },
  {
    id: 'wk12',
    minWeek: 10,
    maxWeek: 14,
    jumpWeek: 12,
    shortLabel: 'Wk 12',
    stageTitle: 'Early Fetal Transition (Weeks 10–14)',
    imageUrl: '/src/assets/images/fetus_stage_week_12_1796475826343.jpg',
    baseScale: 0.99,
  },
  {
    id: 'wk17',
    minWeek: 15,
    maxWeek: 20,
    jumpWeek: 17,
    shortLabel: 'Wk 17',
    stageTitle: 'Mid-Second Trimester (Weeks 15–20)',
    imageUrl: '/src/assets/images/fetus_stage_week_17_1796475828263.jpg',
    baseScale: 1.0,
  },
  {
    id: 'wk24',
    minWeek: 21,
    maxWeek: 29,
    jumpWeek: 24,
    shortLabel: 'Wk 24',
    stageTitle: 'Late Second Trimester (Weeks 21–29)',
    imageUrl: '/assets/aistudio/image_1ee45b00.png',
    baseScale: 1.02,
  },
  {
    id: 'wk36',
    minWeek: 30,
    maxWeek: 42,
    jumpWeek: 36,
    shortLabel: 'Wk 36',
    stageTitle: 'Third Trimester & Term (Weeks 30–40)',
    imageUrl: '/src/assets/images/fetus_stage_week_36_1796475828330.jpg',
    baseScale: 1.04,
  },
];

function getStageForWeek(week: number): DevelopmentalStageVisual {
  return (
    STAGE_VISUALS.find((s) => week >= s.minWeek && week <= s.maxWeek) ??
    STAGE_VISUALS[STAGE_VISUALS.length - 1]
  );
}

function getRelativeSizeComparison(week: number): string {
  if (week <= 4) return 'Poppy seed (~2 mm)';
  if (week === 5) return 'Sesame seed (~4 mm)';
  if (week === 6) return 'Sweet pea (~6 mm)';
  if (week <= 7) return 'Blueberry (~1.0 cm)';
  if (week <= 8) return 'Raspberry (~1.6 cm)';
  if (week <= 9) return 'Cherry (~2.3 cm)';
  if (week <= 11) return 'Strawberry (~3–4 cm)';
  if (week <= 13) return 'Plum (~5–7 cm)';
  if (week <= 16) return 'Avocado (~15–19 cm)';
  if (week <= 20) return 'Banana (~20–26 cm)';
  if (week <= 25) return 'Ear of corn (~27–34 cm)';
  if (week <= 29) return 'Eggplant (~35–39 cm)';
  if (week <= 34) return 'Cantaloupe (~40–45 cm)';
  if (week <= 37) return 'Honeydew melon (~46–49 cm)';
  return 'Small watermelon (~50–51 cm)';
}

const VIEW_PRESETS: Record<
  CameraPreset,
  { zoom: number; tiltX: number; tiltY: number; offsetX: number; offsetY: number }
> = {
  profile: { zoom: 1.02, tiltX: 0, tiltY: 0, offsetX: 0, offsetY: 0 },
  front: { zoom: 1.24, tiltX: 2, tiltY: -4, offsetX: -2, offsetY: 1 },
  sanctuary: { zoom: 0.94, tiltX: -2, tiltY: 4, offsetX: 0, offsetY: 0 },
};

const FLOATING_MOTES = [
  { id: 1, left: '14%', top: '24%', size: 6, delay: 0 },
  { id: 2, left: '26%', top: '72%', size: 4, delay: 1.1 },
  { id: 3, left: '76%', top: '22%', size: 5, delay: 0.6 },
  { id: 4, left: '84%', top: '64%', size: 7, delay: 1.8 },
  { id: 5, left: '62%', top: '80%', size: 4, delay: 2.3 },
  { id: 6, left: '38%', top: '16%', size: 5, delay: 1.4 },
  { id: 7, left: '18%', top: '52%', size: 4, delay: 2.8 },
  { id: 8, left: '88%', top: '38%', size: 5, delay: 0.9 },
];

export default function FetalVisualizer3D({
  currentWeek,
  currentDay,
  extractedWeightGrams,
  extractedCrlMm,
  compact = false,
  onWeekExploreChange,
}: FetalVisualizer3DProps) {
  const [displayWeek, setDisplayWeek] = useState<number>(Math.max(4, Math.min(40, currentWeek)));
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [showShell, setShowShell] = useState<boolean>(false);
  const [controlsCollapsed, setControlsCollapsed] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<CameraPreset>('profile');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const [zoom, setZoom] = useState<number>(VIEW_PRESETS.profile.zoom);
  const [tilt, setTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number; tiltX: number; tiltY: number } | null>(null);

  const [floatOffset, setFloatOffset] = useState<{ y: number; scale: number; rot: number }>({
    y: 0,
    scale: 1,
    rot: 0,
  });

  useEffect(() => {
    setDisplayWeek(Math.max(4, Math.min(40, currentWeek)));
  }, [currentWeek]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      setIsPlaying(false);
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const start = performance.now();

    const step = (now: number) => {
      const t = (now - start) / 1000;
      setFloatOffset({
        y: Math.sin(t * 0.95) * 5,
        scale: 1 + Math.sin(t * 1.2) * 0.01,
        rot: Math.sin(t * 0.65) * 0.9,
      });
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const applyCameraPreset = (preset: CameraPreset) => {
    const cfg = VIEW_PRESETS[preset];
    setActivePreset(preset);
    setZoom(cfg.zoom);
    setTilt({ x: cfg.tiltX, y: cfg.tiltY });
    setPanOffset({ x: cfg.offsetX, y: cfg.offsetY });
  };

  const triggerZoom = (direction: 'in' | 'out') => {
    setZoom((prev) => {
      const next = direction === 'in' ? prev + 0.16 : prev - 0.16;
      return Math.max(0.8, Math.min(2.0, Number(next.toFixed(2))));
    });
  };

  const handleWeekChange = (nextWeek: number) => {
    const clamped = Math.max(4, Math.min(40, nextWeek));
    setDisplayWeek(clamped);
    onWeekExploreChange?.(clamped);
  };

  const resetView = () => {
    handleWeekChange(currentWeek);
    applyCameraPreset('profile');
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      tiltX: tilt.x,
      tiltY: tilt.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const nextY = Math.max(-14, Math.min(14, dragStartRef.current.tiltY + dx * 0.07));
    const nextX = Math.max(-10, Math.min(10, dragStartRef.current.tiltX - dy * 0.07));
    setTilt({ x: nextX, y: nextY });
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    setIsDragging(false);
    dragStartRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    triggerZoom(e.deltaY < 0 ? 'in' : 'out');
  };

  const activeStage = getStageForWeek(displayWeek);
  // Subtle micro-growth strictly within the current stage (so stages transition via real biology, not crude zooming)
  const stageSpan = Math.max(1, activeStage.maxWeek - activeStage.minWeek);
  const progressInsideStage = Math.max(
    0,
    Math.min(1, (displayWeek - activeStage.minWeek) / stageSpan),
  );
  const microStageScale = activeStage.baseScale + progressInsideStage * 0.045;
  const combinedScale = zoom * microStageScale * floatOffset.scale;

  const isExploringDifferentWeek = displayWeek !== currentWeek;
  const milestone = getDevelopmentalMilestone(displayWeek);
  const lengthRef = getEstimatedLengthForWeek(displayWeek);
  const weightRef = getHadlockWeightReference(displayWeek);
  const remainingWeeks = Math.max(0, 40 - displayWeek);
  const sizeComparison = getRelativeSizeComparison(displayWeek);

  // Relative true-to-life growth bar percentage (Week 4 = 0.2 cm -> Week 40 = 51.2 cm)
  const currentLengthCm =
    !isExploringDifferentWeek && extractedCrlMm !== null
      ? extractedCrlMm / 10
      : lengthRef?.cm ?? 0.2;
  const trueSizePercent = Math.max(2, Math.min(100, (currentLengthCm / 51.2) * 100));

  const lengthDisplay =
    !isExploringDifferentWeek && extractedCrlMm !== null
      ? `${(extractedCrlMm / 10).toFixed(1)} cm (report)`
      : lengthRef
        ? lengthRef.cm < 1
          ? `~${Math.round(lengthRef.cm * 10)} mm (typical)`
          : `~${lengthRef.cm} cm (typical)`
        : '—';

  const weightDisplay =
    !isExploringDifferentWeek && extractedWeightGrams !== null
      ? `${extractedWeightGrams.toLocaleString()} g (report)`
      : weightRef
        ? `~${weightRef.p50.toLocaleString()} g (typical)`
        : displayWeek <= 9
          ? '< 2 g (typical)'
          : displayWeek <= 13
            ? `~${Math.round((displayWeek - 8) * 5)} g (typical)`
            : '—';

  return (
    <div className="glass-surface rounded-[28px] overflow-hidden flex flex-col">
      {/* Minimal, Clean Top Bar */}
      <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/70">
        <div>
          <h2 className="text-xl font-display font-medium text-[#221A20] tracking-tight">
            3D Baby Growth Visualizer
          </h2>
          <p className="text-xs text-[#6E5D67] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
            <span className="font-semibold text-[#E8476E]">
              Week {displayWeek}
              {!isExploringDifferentWeek ? `, Day ${currentDay}` : ' Preview'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{remainingWeeks} weeks remaining</span>
            <span aria-hidden="true">·</span>
            <span>Length {lengthDisplay}</span>
            <span aria-hidden="true">·</span>
            <span>Weight {weightDisplay}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isExploringDifferentWeek && (
            <button
              type="button"
              onClick={resetView}
              className="px-3 py-1.5 text-xs font-medium text-[#E8476E] bg-white/85 hover:bg-white rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Back to Week {currentWeek}
            </button>
          )}
          <div className="flex items-center gap-1 bg-white/75 p-1 rounded-full border border-white/85">
            <button
              type="button"
              onClick={() => triggerZoom('in')}
              aria-label="Zoom in view"
              title="Zoom in"
              className="p-1.5 rounded-full text-[#5E4D57] hover:bg-[#FCE8EE] hover:text-[#221A20] transition-colors cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => triggerZoom('out')}
              aria-label="Zoom out view"
              title="Zoom out"
              className="p-1.5 rounded-full text-[#5E4D57] hover:bg-[#FCE8EE] hover:text-[#221A20] transition-colors cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetView}
              aria-label="Reset view"
              title="Reset view"
              className="p-1.5 rounded-full text-[#5E4D57] hover:bg-[#FCE8EE] hover:text-[#221A20] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Stage-Accurate Baby Visual Viewport */}
      <div
        className={`relative w-full overflow-hidden select-none ${
          compact ? 'h-[440px] sm:h-[500px]' : 'h-[500px] sm:h-[580px]'
        }`}
        style={{
          background:
            'radial-gradient(circle at 46% 48%, #f28a72 0%, #df5b4c 48%, #c9463f 100%)',
        }}
      >
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className="relative w-full h-full flex items-center justify-center cursor-grab active:cursor-grabbing overflow-hidden"
          style={{ perspective: '1100px' }}
        >
          {/* Smoothly Cross-Faded Stage Images for True Developmental Progression (Weeks 4 -> 40) */}
          {STAGE_VISUALS.map((stage) => {
            const isActive = stage.id === activeStage.id;
            const hasError = Boolean(failedImages[stage.id]);
            if (hasError) return null;

            return (
              <img
                key={stage.id}
                src={stage.imageUrl}
                alt={`Educational developmental illustration for ${stage.stageTitle}`}
                draggable={false}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [stage.id]: true }))
                }
                aria-hidden={!isActive}
                className="absolute inset-0 w-full h-full object-cover will-change-transform"
                style={{
                  opacity: isActive ? 1 : 0,
                  pointerEvents: isActive ? 'auto' : 'none',
                  transform: `translate3d(${panOffset.x}%, calc(${panOffset.y}% + ${floatOffset.y}px), 0) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) rotateZ(${floatOffset.rot}deg) scale(${combinedScale})`,
                  transition: isDragging
                    ? 'opacity 420ms ease, transform 40ms linear'
                    : 'opacity 480ms ease, transform 420ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            );
          })}

          {failedImages[activeStage.id] && (
            <div className="relative z-10 p-8 text-center text-white/90">
              <p className="text-sm font-medium">{activeStage.stageTitle}</p>
              <p className="text-xs text-white/75 mt-1">{milestone.postureNote}</p>
            </div>
          )}

          {/* Optional Luminous Amniotic Halo & Subtle Drifting Motes */}
          {showShell && (
            <div className="pointer-events-none absolute inset-0 z-10">
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 48%, transparent 36%, rgba(255, 224, 232, 0.24) 72%, rgba(240, 175, 198, 0.48) 100%)',
                }}
              />
              {FLOATING_MOTES.map((m) => (
                <span
                  key={m.id}
                  className="absolute rounded-full bg-white/55"
                  style={{
                    left: m.left,
                    top: m.top,
                    width: `${m.size}px`,
                    height: `${m.size}px`,
                    transform: `translateY(${Math.sin(floatOffset.y * 0.4 + m.delay) * 8}px)`,
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Clean Top-Left True-to-Life Size Context */}
        <div className="pointer-events-none absolute top-4 left-4 z-10 rounded-2xl bg-white/90 border border-white px-3.5 py-2 shadow-sm max-w-[260px]">
          <p className="text-[11px] font-semibold text-[#E8476E] tabular-nums">
            Week {displayWeek} · {sizeComparison}
          </p>
          <p className="text-[11px] text-[#5E4D57] mt-0.5 leading-snug">
            {activeStage.stageTitle}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-[#F6DFE7] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#F04E75] transition-all duration-300"
                style={{ width: `${trueSizePercent}%` }}
              />
            </div>
            <span className="text-[10px] font-mono text-[#7A6973] tabular-nums shrink-0">
              {currentLengthCm < 1
                ? `${Math.round(currentLengthCm * 10)} mm`
                : `${currentLengthCm.toFixed(1)} cm`}
            </span>
          </div>
        </div>

        {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(94%,740px)] flex flex-col items-center">
          <button
            type="button"
            onClick={() => setControlsCollapsed((prev) => !prev)}
            className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/92 border border-white text-xs font-medium text-[#5E4D57] hover:text-[#221A20] shadow-sm transition-colors cursor-pointer"
          >
            {controlsCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Show Controls
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Hide Controls
              </>
            )}
          </button>

          {!controlsCollapsed && (
            <div className="w-full rounded-2xl bg-white/94 border border-white shadow-lg px-4 py-3 flex flex-col gap-2.5">
              {/* Gestational Week Slider (Week 4 to Week 40) */}
              <div className="flex items-center gap-3">
                <label
                  htmlFor="ga-3d-slider"
                  className="text-xs font-medium text-[#5E4D57] whitespace-nowrap shrink-0"
                >
                  Week Explorer
                </label>
                <input
                  id="ga-3d-slider"
                  type="range"
                  min={4}
                  max={40}
                  step={1}
                  value={displayWeek}
                  onChange={(e) => handleWeekChange(Number(e.target.value))}
                  className="w-full accent-[#F04E75] h-1.5 bg-[#F6DFE7] rounded-lg cursor-pointer"
                />
                <span className="text-xs font-mono font-medium text-[#E8476E] w-16 text-right tabular-nums shrink-0">
                  Wk {displayWeek} / 40
                </span>
              </div>

              {/* Quick Stage Milestone Buttons (Wk 4 -> Wk 36) */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F7E8EE]">
                <div className="flex flex-wrap items-center gap-1 bg-[#FAF0F4] p-1 rounded-full">
                  {STAGE_VISUALS.map((stage) => {
                    const isStageActive = stage.id === activeStage.id;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => handleWeekChange(stage.jumpWeek)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                          isStageActive
                            ? 'bg-white text-[#E8476E] shadow-xs'
                            : 'text-[#6E5D67] hover:text-[#221A20]'
                        }`}
                      >
                        {stage.shortLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <div className="hidden sm:flex items-center gap-1 bg-[#FAF0F4] p-1 rounded-full">
                    {(
                      [
                        ['profile', 'Balanced'],
                        ['front', 'Close-Up'],
                        ['sanctuary', 'Full'],
                      ] as const
                    ).map(([presetId, label]) => (
                      <button
                        key={presetId}
                        type="button"
                        onClick={() => applyCameraPreset(presetId)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          activePreset === presetId
                            ? 'bg-white text-[#221A20] shadow-xs'
                            : 'text-[#6E5D67] hover:text-[#221A20]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowShell((s) => !s)}
                    aria-label={showShell ? 'Hide Womb Halo' : 'Show Womb Halo'}
                    title={showShell ? 'Hide Womb Halo' : 'Show Womb Halo'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full bg-[#FAF0F4] text-[#5E4D57] hover:bg-[#F4E1E9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {showShell ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    Halo
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full bg-[#F04E75] text-white hover:bg-[#DD3E65] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {isPlaying ? 'Pause' : 'Animate'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Concise Educational Transparency Strip */}
      <div className="px-6 py-3.5 bg-white/55 border-t border-white/75 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <p className="text-xs text-[#6A5A64] leading-relaxed">
          <span className="font-medium text-[#221A20]">
            Educational stage visualization ({milestone.stageLabel}):
          </span>{' '}
          Illustrations are magnified at early weeks for clarity while the size bar shows relative scale (~2 mm at Week 4 to ~51 cm at Week 40). Not an individualized anatomical reconstruction of your baby.
        </p>
        {!compact && (
          <p className="text-xs text-[#6A5A64] shrink-0 lg:text-right">
            {milestone.highlights[0]}
          </p>
        )}
      </div>
    </div>
  );
}
