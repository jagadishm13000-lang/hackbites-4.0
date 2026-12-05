import { useEffect, useRef, useState } from "react";
import {
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";
import { PAIN_PROTOCOLS } from "../data/routines";
import type { MaternalStage, VoiceLanguage } from "../types";
import { ClinicalIllustration } from "./ClinicalIllustration";

interface PelvicBreathworkTabProps {
  stage: MaternalStage;
}

interface KegelPreset {
  id: string;
  label: string;
  stageTag: string;
  contractSec: number;
  relaxSec: number;
  reps: number;
  guidance: string;
}

const KEGEL_PRESETS: KegelPreset[] = [
  {
    id: "pregnancy-slow",
    label: "Pregnancy Slow-Hold",
    stageTag: "Trimester 1–3 · 5s lift / 5s release",
    contractSec: 5,
    relaxSec: 5,
    reps: 8,
    guidance:
      "Exhale as you gently lift the pelvic floor inward; inhale fully to let muscles soften completely between reps.",
  },
  {
    id: "postpartum-vaginal",
    label: "Postpartum Vaginal Recovery",
    stageTag: "Postpartum · 4s lift / 6s release",
    contractSec: 4,
    relaxSec: 6,
    reps: 10,
    guidance:
      "Focus on gentle endurance without squeezing thighs or glutes. Extended 6s release prevents pelvic floor tightness.",
  },
  {
    id: "postpartum-csection",
    label: "Postpartum C-Section Gentle",
    stageTag: "Postpartum · 3s soft lift / 7s release",
    contractSec: 3,
    relaxSec: 7,
    reps: 6,
    guidance:
      "Breath-led soft pelvic reconnection with zero abdominal straining. Stop immediately if incision pulls.",
  },
  {
    id: "quick-flick",
    label: "Quick-Flick Reflex",
    stageTag: "All Cleared Stages · 1s lift / 2s release",
    contractSec: 1,
    relaxSec: 2,
    reps: 10,
    guidance:
      "Builds fast-twitch reflex support before sneezing, coughing, or lifting baby.",
  },
];

interface BreathPattern {
  id: string;
  label: string;
  inhale: number;
  hold: number;
  exhale: number;
  rest: number;
  description: string;
}

const BREATH_PATTERNS: BreathPattern[] = [
  {
    id: "4-7-8",
    label: "4-7-8 Antenatal Calm",
    inhale: 4,
    hold: 7,
    exhale: 8,
    rest: 0,
    description:
      "Slows heart rate and calms antenatal anxiety or evening restlessness. Switch to 4-2-6 if the 7s hold feels strenuous.",
  },
  {
    id: "box",
    label: "Box Breathing (4-4-4-4)",
    inhale: 4,
    hold: 4,
    exhale: 4,
    rest: 4,
    description:
      "Steady rhythmic focus to lower postpartum cortisol and prepare for rest.",
  },
  {
    id: "gentle-4-2-6",
    label: "4-2-6 Pregnancy-Safe Calm",
    inhale: 4,
    hold: 2,
    exhale: 6,
    rest: 0,
    description:
      "Minimal breath retention with an extended soothing exhale—ideal for Trimester 3.",
  },
];

export function PelvicBreathworkTab({ stage }: PelvicBreathworkTabProps) {
  // Kegel Pacer State
  const defaultPresetId =
    stage === "Postpartum Recovery" ? "postpartum-vaginal" : "pregnancy-slow";
  const [presetId, setPresetId] = useState<string>(defaultPresetId);
  const preset =
    KEGEL_PRESETS.find((p) => p.id === presetId) ?? KEGEL_PRESETS[0];

  const [kegelRunning, setKegelRunning] = useState(false);
  const [kegelPhase, setKegelPhase] = useState<"contract" | "relax">("contract");
  const [kegelSecLeft, setKegelSecLeft] = useState<number>(preset.contractSec);
  const [kegelRep, setKegelRep] = useState<number>(1);
  const [kegelAudio, setKegelAudio] = useState<boolean>(false);
  const [kegelLang, setKegelLang] = useState<VoiceLanguage>("en-IN");

  // Breathwork Timer State
  const [breathId, setBreathId] = useState<string>(
    stage === "Trimester 3" ? "gentle-4-2-6" : "4-7-8"
  );
  const breathPattern =
    BREATH_PATTERNS.find((b) => b.id === breathId) ?? BREATH_PATTERNS[0];

  const [breathRunning, setBreathRunning] = useState(false);
  const [breathPhase, setBreathPhase] = useState<
    "Inhale" | "Hold" | "Exhale" | "Rest"
  >("Inhale");
  const [breathSecLeft, setBreathSecLeft] = useState<number>(
    breathPattern.inhale
  );
  const [breathCycles, setBreathCycles] = useState<number>(0);

  const kegelLastRef = useRef<number>(performance.now());
  const breathLastRef = useRef<number>(performance.now());

  const speakCue = (text: string) => {
    if (!kegelAudio || typeof window === "undefined" || !("speechSynthesis" in window))
      return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = kegelLang;
      u.rate = 0.92;
      window.speechSynthesis.speak(u);
    } catch {
      // Ignore speech block
    }
  };

  const getCuePhrase = (phase: "contract" | "relax") => {
    if (kegelLang === "kn-IN") {
      return phase === "contract"
        ? "ಉಸಿರು ಬಿಡುತ್ತಾ ನಿಧಾನವಾಗಿ ಮೇಲಕ್ಕೆ ಎತ್ತಿ"
        : "ಉಸಿರು ತೆಗೆದುಕೊಳ್ಳುತ್ತಾ ಸಂಪೂರ್ಣವಾಗಿ ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ";
    }
    if (kegelLang === "hi-IN") {
      return phase === "contract"
        ? "सांस छोड़ते हुए धीरे से ऊपर उठाएं"
        : "सांस लेते हुए पूरी तरह ढीला छोड़ें";
    }
    return phase === "contract" ? "Exhale and gently lift" : "Inhale and relax fully";
  };

  // Sync Kegel preset if user changes preset
  useEffect(() => {
    setKegelRunning(false);
    setKegelPhase("contract");
    setKegelSecLeft(preset.contractSec);
    setKegelRep(1);
  }, [preset]);

  // Sync Breath pattern when user changes pattern
  useEffect(() => {
    setBreathRunning(false);
    setBreathPhase("Inhale");
    setBreathSecLeft(breathPattern.inhale);
    setBreathCycles(0);
  }, [breathPattern]);

  // Kegel Timer Effect
  useEffect(() => {
    if (!kegelRunning) return;
    kegelLastRef.current = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - kegelLastRef.current) / 1000;
      kegelLastRef.current = now;

      setKegelSecLeft((prev) => {
        const next = prev - dt;
        if (next > 0) return next;

        if (kegelPhase === "contract") {
          setKegelPhase("relax");
          speakCue(getCuePhrase("relax"));
          return preset.relaxSec;
        } else {
          if (kegelRep >= preset.reps) {
            setKegelRunning(false);
            setKegelPhase("contract");
            setKegelRep(1);
            return preset.contractSec;
          }
          setKegelRep((r) => r + 1);
          setKegelPhase("contract");
          speakCue(getCuePhrase("contract"));
          return preset.contractSec;
        }
      });
    }, 80);

    return () => window.clearInterval(interval);
  }, [kegelRunning, kegelPhase, kegelRep, preset, kegelAudio, kegelLang]);

  // Breathwork Timer Effect
  useEffect(() => {
    if (!breathRunning) return;
    breathLastRef.current = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - breathLastRef.current) / 1000;
      breathLastRef.current = now;

      setBreathSecLeft((prev) => {
        const next = prev - dt;
        if (next > 0) return next;

        if (breathPhase === "Inhale") {
          if (breathPattern.hold > 0) {
            setBreathPhase("Hold");
            return breathPattern.hold;
          }
          setBreathPhase("Exhale");
          return breathPattern.exhale;
        }
        if (breathPhase === "Hold") {
          setBreathPhase("Exhale");
          return breathPattern.exhale;
        }
        if (breathPhase === "Exhale") {
          if (breathPattern.rest > 0) {
            setBreathPhase("Rest");
            return breathPattern.rest;
          }
          setBreathCycles((c) => c + 1);
          setBreathPhase("Inhale");
          return breathPattern.inhale;
        }
        setBreathCycles((c) => c + 1);
        setBreathPhase("Inhale");
        return breathPattern.inhale;
      });
    }, 80);

    return () => window.clearInterval(interval);
  }, [breathRunning, breathPhase, breathPattern]);

  // Compute ring progress & scale for Kegel pacer
  const kegelTotal =
    kegelPhase === "contract" ? preset.contractSec : preset.relaxSec;
  const kegelProgress = Math.max(0, Math.min(1, 1 - kegelSecLeft / kegelTotal));
  const kegelRingScale =
    kegelPhase === "contract"
      ? 0.72 + kegelProgress * 0.24
      : 0.96 - kegelProgress * 0.24;

  // Compute scale for Breath circle
  const breathTotal =
    breathPhase === "Inhale"
      ? breathPattern.inhale
      : breathPhase === "Hold"
      ? breathPattern.hold
      : breathPhase === "Exhale"
      ? breathPattern.exhale
      : breathPattern.rest || 1;
  const breathProgress = Math.max(0, Math.min(1, 1 - breathSecLeft / breathTotal));
  const breathScale =
    breathPhase === "Inhale"
      ? 0.68 + breathProgress * 0.3
      : breathPhase === "Hold"
      ? 0.98
      : breathPhase === "Exhale"
      ? 0.98 - breathProgress * 0.3
      : 0.68;

  return (
    <div className="space-y-8">
      {/* Top 2-Column Interactive Pacer & Breathwork Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Card 1: Interactive Pelvic Floor (Kegel) Pacer */}
        <section className="bg-white border border-[#E5E7EB] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#0F4C5C]">
                  Pelvic Floor Rehabilitation · {stage}
                </p>
                <h2 className="text-xl font-semibold text-[#1E293B] mt-0.5">
                  Interactive Pelvic Floor (Kegel) Pacer
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setKegelAudio((a) => !a)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    kegelAudio
                      ? "bg-[#0F4C5C] text-white border-[#0F4C5C]"
                      : "bg-[#FAF9F6] text-[#1E293B] border-[#E5E7EB]"
                  }`}
                >
                  {kegelAudio ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  Audio
                </button>
                <select
                  aria-label="Kegel voice language"
                  value={kegelLang}
                  onChange={(e) => setKegelLang(e.target.value as VoiceLanguage)}
                  className="text-xs bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg px-2.5 py-1.5 text-[#1E293B]"
                >
                  <option value="en-IN">English</option>
                  <option value="kn-IN">ಕನ್ನಡ</option>
                  <option value="hi-IN">हिंदी</option>
                </select>
              </div>
            </div>

            {/* Preset Selector */}
            <div className="mt-4 grid grid-cols-2 gap-2">
              {KEGEL_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetId(p.id)}
                  className={`text-left p-2.5 rounded-lg border transition-colors ${
                    p.id === preset.id
                      ? "bg-[#E8F1EF] border-[#0F4C5C] text-[#1E293B]"
                      : "bg-[#FAF9F6] border-[#E5E7EB] text-[#475569] hover:text-[#1E293B]"
                  }`}
                >
                  <p className="text-xs font-semibold truncate">{p.label}</p>
                  <p className="text-[11px] text-[#64748B] mt-0.5 truncate">
                    {p.stageTag}
                  </p>
                </button>
              ))}
            </div>

            {/* Visual Expanding/Contracting Ring Timer */}
            <div className="my-6 flex flex-col items-center justify-center">
              <div className="relative w-48 h-48 flex items-center justify-center">
                <div
                  className={`absolute inset-0 rounded-full border-2 transition-transform duration-150 ${
                    kegelPhase === "contract"
                      ? "bg-[#E8F1EF] border-[#0F4C5C]"
                      : "bg-[#FAF9F6] border-[#94A3B8]"
                  }`}
                  style={{ transform: `scale(${kegelRingScale})` }}
                />
                <div className="relative z-10 text-center">
                  <p className="text-xs font-semibold tracking-wide text-[#0F4C5C]">
                    {kegelPhase === "contract"
                      ? "Gently Lift & Hold"
                      : "Soften & Relax"}
                  </p>
                  <p className="text-4xl font-semibold font-mono tabular-nums text-[#1E293B] mt-1">
                    {Math.ceil(kegelSecLeft)}s
                  </p>
                  <p className="text-xs font-mono tabular-nums text-[#475569] mt-1">
                    Rep {kegelRep} of {preset.reps}
                  </p>
                </div>
              </div>
            </div>

            <p className="text-sm text-[#475569] leading-relaxed bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg p-3.5">
              {preset.guidance}
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !kegelRunning;
                  setKegelRunning(next);
                  if (next) speakCue(getCuePhrase(kegelPhase));
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[#0F4C5C] text-white hover:bg-[#0B3A47] transition-colors whitespace-nowrap shrink-0"
              >
                {kegelRunning ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                {kegelRunning ? "Pause Pacer" : "Start Pacer"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setKegelRunning(false);
                  setKegelPhase("contract");
                  setKegelSecLeft(preset.contractSec);
                  setKegelRep(1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-[#E5E7EB] bg-white text-[#1E293B] hover:bg-[#FAF9F6] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {preset.contractSec}s / {preset.relaxSec}s
            </span>
          </div>
        </section>

        {/* Card 2: Calming Breathwork & Seated Spinal Release */}
        <section className="bg-white border border-[#E5E7EB] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#0F4C5C]">
                  Antenatal & Postpartum Stress Relief
                </p>
                <h2 className="text-xl font-semibold text-[#1E293B] mt-0.5">
                  Calming Breathwork Studio
                </h2>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#475569]">
                Cycles: {breathCycles}
              </span>
            </div>

            {/* Breath Pattern Tabs */}
            <div className="mt-4 flex flex-wrap gap-2">
              {BREATH_PATTERNS.map((pattern) => (
                <button
                  key={pattern.id}
                  type="button"
                  onClick={() => setBreathId(pattern.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    pattern.id === breathPattern.id
                      ? "bg-[#0F4C5C] text-white border-[#0F4C5C]"
                      : "bg-[#FAF9F6] text-[#1E293B] border-[#E5E7EB] hover:bg-[#E8F1EF]"
                  }`}
                >
                  {pattern.label}
                </button>
              ))}
            </div>

            {/* Paired Seated Spinal Twist & Breathing Illustration + Live Visualizer */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="rounded-xl overflow-hidden border border-[#E5E7EB] aspect-[4/3]">
                <ClinicalIllustration
                  src="/src/assets/images/seated_spinal_breathwork_1796474166853.jpg"
                  alt="Trimester-safe seated spinal twist and diaphragmatic breathing illustration"
                  title="Seated Spinal Twist & Breathwork"
                  className="w-full h-full"
                />
              </div>

              <div className="flex flex-col items-center justify-center py-4">
                <div className="relative w-40 h-40 flex items-center justify-center">
                  <div
                    className="absolute inset-0 rounded-full bg-[#E8F1EF] border-2 border-[#0F4C5C] transition-transform duration-150"
                    style={{ transform: `scale(${breathScale})` }}
                  />
                  <div className="relative z-10 text-center">
                    <Wind className="w-4 h-4 text-[#0F4C5C] mx-auto mb-1" />
                    <p className="text-xs font-semibold text-[#0F4C5C]">
                      {breathPhase}
                    </p>
                    <p className="text-3xl font-semibold font-mono tabular-nums text-[#1E293B]">
                      {Math.ceil(breathSecLeft)}s
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-4 text-sm text-[#475569] leading-relaxed bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg p-3.5">
              {breathPattern.description}
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBreathRunning((r) => !r)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[#0F4C5C] text-white hover:bg-[#0B3A47] transition-colors whitespace-nowrap shrink-0"
              >
                {breathRunning ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                {breathRunning ? "Pause Breathwork" : "Start Breathwork"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setBreathRunning(false);
                  setBreathPhase("Inhale");
                  setBreathSecLeft(breathPattern.inhale);
                  setBreathCycles(0);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-[#E5E7EB] bg-white text-[#1E293B] hover:bg-[#FAF9F6] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {breathPattern.inhale}-{breathPattern.hold}-{breathPattern.exhale}
              {breathPattern.rest > 0 ? `-${breathPattern.rest}` : ""}
            </span>
          </div>
        </section>
      </div>

      {/* Targeted Pain-Relief Protocols (4 Unique Nano Banana Cards) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-[#1E293B]">
              Targeted Pain-Relief Protocols
            </h2>
            <p className="text-sm text-[#475569] mt-0.5">
              Evidence-based step-by-step physiotherapy relief guides with red-flag clinical stop criteria.
            </p>
          </div>
          <span className="text-xs text-[#64748B]">
            Tailored for {stage}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {PAIN_PROTOCOLS.map((protocol) => (
            <article
              key={protocol.id}
              className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] w-full bg-[#FAF9F6] border-b border-[#E5E7EB]">
                  <ClinicalIllustration
                    src={protocol.imagePath}
                    alt={protocol.imageAlt}
                    title={protocol.title}
                    className="w-full h-full"
                  />
                </div>
                <div className="p-5 space-y-3">
                  <div>
                    <p className="text-xs text-[#0F4C5C] font-medium">
                      {protocol.duration} · {protocol.subtitle}
                    </p>
                    <h3 className="text-lg font-semibold text-[#1E293B] mt-1">
                      {protocol.title}
                    </h3>
                  </div>

                  <ol className="space-y-2 text-sm text-[#334155]">
                    {protocol.steps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="font-mono text-xs font-semibold text-[#0F4C5C] mt-0.5 tabular-nums">
                          0{i + 1}.
                        </span>
                        <span className="leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="px-5 pb-5">
                <div className="bg-[#FDF3F1] border border-[#E9C5BD] rounded-lg p-3.5 flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-[#C84B31] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#8F2D18] leading-relaxed">
                    <strong className="font-semibold">Red-Flag Warning: </strong>
                    {protocol.redFlagWarning}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
