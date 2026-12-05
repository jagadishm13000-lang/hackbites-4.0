import type { BiometricMeasurements } from '../types/pregnancy';

/**
 * Normal Cumulative Distribution Function (Abramowitz & Stegun 7.1.26 approximation).
 */
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const prob =
    d *
    t *
    (0.31938153 +
      t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - prob : prob;
}

/**
 * Computes gestational weeks/days from an Estimated Delivery Date (EDD) relative to today.
 * Standard 40 weeks = 280 days.
 */
export function computeGestationFromDueDate(dueDateStr: string): {
  weeks: number;
  days: number;
  daysRemaining: number;
  progressPercent: number;
  trimester: 'First Trimester' | 'Second Trimester' | 'Third Trimester';
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = dueDateStr.split('-').map(Number);
  const dueDate = new Date(y, (m || 1) - 1, d || 1);
  dueDate.setHours(0, 0, 0, 0);

  const msPerDay = 86_400_000;
  const daysRemainingRaw = Math.round((dueDate.getTime() - today.getTime()) / msPerDay);
  const totalElapsedDays = Math.max(0, Math.min(294, 280 - daysRemainingRaw));
  const weeks = Math.floor(totalElapsedDays / 7);
  const days = totalElapsedDays % 7;
  const daysRemaining = Math.max(0, daysRemainingRaw);
  const progressPercent = Math.max(0, Math.min(100, (totalElapsedDays / 280) * 100));

  let trimester: 'First Trimester' | 'Second Trimester' | 'Third Trimester' = 'First Trimester';
  if (weeks >= 28) {
    trimester = 'Third Trimester';
  } else if (weeks >= 14) {
    trimester = 'Second Trimester';
  }

  return { weeks, days, daysRemaining, progressPercent, trimester };
}

/**
 * Computes an Estimated Delivery Date (YYYY-MM-DD) from current weeks and days.
 */
export function computeDueDateFromGestation(weeks: number, days: number): string {
  const clampedWeeks = Math.max(4, Math.min(42, Math.round(weeks)));
  const clampedDays = Math.max(0, Math.min(6, Math.round(days)));
  const elapsedDays = clampedWeeks * 7 + clampedDays;
  const remainingDays = 280 - elapsedDays;

  const target = new Date();
  target.setHours(0, 0, 0, 0);
  target.setDate(target.getDate() + remainingDays);

  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, '0');
  const day = String(target.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTrimesterLabel(weeks: number): 'First Trimester' | 'Second Trimester' | 'Third Trimester' {
  if (weeks >= 28) return 'Third Trimester';
  if (weeks >= 14) return 'Second Trimester';
  return 'First Trimester';
}

export function formatDateDisplay(isoOrYmd: string | null): string {
  if (!isoOrYmd) return 'Not available in report';
  const parts = isoOrYmd.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoOrYmd;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Hadlock et al. (1985) Estimated Fetal Weight (EFW) formula.
 * Uses 4-parameter formula (BPD, HC, AC, FL) when all four are available,
 * or 3-parameter formula (HC, AC, FL) when BPD is absent.
 * Inputs are in millimeters; converted internally to centimeters.
 * Returns EFW in grams along with citation, or null if insufficient measurements.
 */
export function calculateHadlockEFW(
  measurements: Pick<BiometricMeasurements, 'bpdMm' | 'hcMm' | 'acMm' | 'flMm'>,
): { grams: number; formulaName: string; uncertaintyNote: string } | null {
  const { bpdMm, hcMm, acMm, flMm } = measurements;
  if (hcMm != null && acMm != null && flMm != null && hcMm > 0 && acMm > 0 && flMm > 0) {
    const hc = hcMm / 10;
    const ac = acMm / 10;
    const fl = flMm / 10;

    if (bpdMm != null && bpdMm > 0) {
      const bpd = bpdMm / 10;
      const log10Efw =
        1.3596 -
        0.00386 * ac * fl +
        0.0064 * hc +
        0.00061 * bpd * ac +
        0.0424 * ac +
        0.174 * fl;
      const grams = Math.round(Math.pow(10, log10Efw));
      if (Number.isFinite(grams) && grams >= 50 && grams <= 6500) {
        return {
          grams,
          formulaName: 'Hadlock (1985) 4-parameter (BPD, HC, AC, FL)',
          uncertaintyNote: 'Ultrasound weight estimates typically carry ±10–15% clinical uncertainty.',
        };
      }
    }

    const log10Efw =
      1.326 - 0.00326 * ac * fl + 0.0107 * hc + 0.0438 * ac + 0.158 * fl;
    const grams = Math.round(Math.pow(10, log10Efw));
    if (Number.isFinite(grams) && grams >= 50 && grams <= 6500) {
      return {
        grams,
        formulaName: 'Hadlock (1985) 3-parameter (HC, AC, FL)',
        uncertaintyNote: 'Ultrasound weight estimates typically carry ±10–15% clinical uncertainty.',
      };
    }
  }
  return null;
}

/**
 * Hadlock et al. (1991) Fetal Weight Reference Standard (Radiology 181:129–133).
 * Valid for gestational ages 14–40 weeks.
 */
export function getHadlockWeightReference(gaDecimalWeeks: number): {
  p10: number;
  p50: number;
  p90: number;
  sdGrams: number;
} | null {
  if (gaDecimalWeeks < 14 || gaDecimalWeeks > 40.9) return null;
  const lnMedian = 0.578 + 0.332 * gaDecimalWeeks - 0.00354 * gaDecimalWeeks * gaDecimalWeeks;
  const p50 = Math.exp(lnMedian);
  const sdGrams = 0.127 * p50;
  return {
    p10: Math.round(p50 - 1.28155 * sdGrams),
    p50: Math.round(p50),
    p90: Math.round(p50 + 1.28155 * sdGrams),
    sdGrams,
  };
}

/**
 * Computes fetal weight growth percentile using Hadlock et al. (1991) reference.
 * Returns null if gestational age is outside 14–40 weeks or EFW is unavailable.
 */
export function calculateGrowthPercentile(
  efwGrams: number | null,
  gaWeeks: number | null,
  gaDays: number | null = 0,
): {
  percentile: number;
  zScore: number;
  reference: string;
  p10: number;
  p50: number;
  p90: number;
} | null {
  if (efwGrams == null || gaWeeks == null || efwGrams <= 0) return null;
  const gaDecimal = gaWeeks + (gaDays ?? 0) / 7;
  const ref = getHadlockWeightReference(gaDecimal);
  if (!ref) return null;

  const zScore = (efwGrams - ref.p50) / ref.sdGrams;
  const percentile = Math.max(1, Math.min(99, Math.round(normalCdf(zScore) * 100)));

  return {
    percentile,
    zScore: Number(zScore.toFixed(2)),
    reference: 'Hadlock et al. (1991) Fetal Weight Reference',
    p10: ref.p10,
    p50: ref.p50,
    p90: ref.p90,
  };
}

/**
 * INTERGROWTH-21st International Fetal Growth Standards (Papageorghiou et al., Lancet 2014).
 * Published equations for HC, AC, and FL (mm) across gestational ages 14–40 weeks.
 */
export function getIntergrowthBiometryReference(
  metric: 'hcMm' | 'acMm' | 'flMm',
  gaWeeks: number,
): { p10: number; p50: number; p90: number } | null {
  if (gaWeeks < 14 || gaWeeks > 40) return null;
  const g = gaWeeks;

  if (metric === 'hcMm') {
    const mean = -28.2849 + 1.69267 * Math.pow(g, 2) - 0.397485 * Math.pow(g, 2) * Math.log(g);
    const sd = 1.98735 + 0.0136772 * Math.pow(g, 3) - 0.00726264 * Math.pow(g, 3) * Math.log(g) + 0.000976253 * Math.pow(g, 3) * Math.pow(Math.log(g), 2);
    return {
      p10: Number((mean - 1.28155 * sd).toFixed(1)),
      p50: Number(mean.toFixed(1)),
      p90: Number((mean + 1.28155 * sd).toFixed(1)),
    };
  }

  if (metric === 'acMm') {
    const mean = -81.3243 + 11.6772 * g - 0.000561865 * Math.pow(g, 3);
    const sd = -4.36302 + 0.121445 * Math.pow(g, 2) - 0.0130256 * Math.pow(g, 3) + 0.00282143 * Math.pow(g, 3) * Math.log(g);
    return {
      p10: Number((mean - 1.28155 * sd).toFixed(1)),
      p50: Number(mean.toFixed(1)),
      p90: Number((mean + 1.28155 * sd).toFixed(1)),
    };
  }

  // Femur Length (flMm)
  const mean = -39.9616 + 4.32298 * g - 0.0380156 * Math.pow(g, 2);
  const sd = Math.exp(0.605843 - 42.0014 * Math.pow(g, -2) + 0.00000917972 * Math.pow(g, 3));
  return {
    p10: Number((mean - 1.28155 * sd).toFixed(1)),
    p50: Number(mean.toFixed(1)),
    p90: Number((mean + 1.28155 * sd).toFixed(1)),
  };
}

/**
 * Validated typical fetal length by gestational week:
 * - Weeks 6–13: Crown-Rump Length (CRL) median reference (Hadlock / INTERGROWTH-21st, cm)
 * - Weeks 14–40: Crown-Heel Length (CHL) median reference (clinical obstetrics standard, cm)
 */
const TYPICAL_LENGTH_CM_BY_WEEK: Record<number, { cm: number; type: 'Crown-Rump Length (CRL)' | 'Crown-Heel Length (CHL)' }> = {
  4: { cm: 0.2, type: 'Crown-Rump Length (CRL)' },
  5: { cm: 0.4, type: 'Crown-Rump Length (CRL)' },
  6: { cm: 0.6, type: 'Crown-Rump Length (CRL)' },
  7: { cm: 1.0, type: 'Crown-Rump Length (CRL)' },
  8: { cm: 1.6, type: 'Crown-Rump Length (CRL)' },
  9: { cm: 2.3, type: 'Crown-Rump Length (CRL)' },
  10: { cm: 3.1, type: 'Crown-Rump Length (CRL)' },
  11: { cm: 4.1, type: 'Crown-Rump Length (CRL)' },
  12: { cm: 5.4, type: 'Crown-Rump Length (CRL)' },
  13: { cm: 7.4, type: 'Crown-Rump Length (CRL)' },
  14: { cm: 14.7, type: 'Crown-Heel Length (CHL)' },
  15: { cm: 16.7, type: 'Crown-Heel Length (CHL)' },
  16: { cm: 18.6, type: 'Crown-Heel Length (CHL)' },
  17: { cm: 20.4, type: 'Crown-Heel Length (CHL)' },
  18: { cm: 22.2, type: 'Crown-Heel Length (CHL)' },
  19: { cm: 24.0, type: 'Crown-Heel Length (CHL)' },
  20: { cm: 25.6, type: 'Crown-Heel Length (CHL)' },
  21: { cm: 26.7, type: 'Crown-Heel Length (CHL)' },
  22: { cm: 27.8, type: 'Crown-Heel Length (CHL)' },
  23: { cm: 28.9, type: 'Crown-Heel Length (CHL)' },
  24: { cm: 30.0, type: 'Crown-Heel Length (CHL)' },
  25: { cm: 34.6, type: 'Crown-Heel Length (CHL)' },
  26: { cm: 35.6, type: 'Crown-Heel Length (CHL)' },
  27: { cm: 36.6, type: 'Crown-Heel Length (CHL)' },
  28: { cm: 37.6, type: 'Crown-Heel Length (CHL)' },
  29: { cm: 38.6, type: 'Crown-Heel Length (CHL)' },
  30: { cm: 39.9, type: 'Crown-Heel Length (CHL)' },
  31: { cm: 41.1, type: 'Crown-Heel Length (CHL)' },
  32: { cm: 42.4, type: 'Crown-Heel Length (CHL)' },
  33: { cm: 43.7, type: 'Crown-Heel Length (CHL)' },
  34: { cm: 45.0, type: 'Crown-Heel Length (CHL)' },
  35: { cm: 46.2, type: 'Crown-Heel Length (CHL)' },
  36: { cm: 47.4, type: 'Crown-Heel Length (CHL)' },
  37: { cm: 48.6, type: 'Crown-Heel Length (CHL)' },
  38: { cm: 49.8, type: 'Crown-Heel Length (CHL)' },
  39: { cm: 50.7, type: 'Crown-Heel Length (CHL)' },
  40: { cm: 51.2, type: 'Crown-Heel Length (CHL)' },
  41: { cm: 51.7, type: 'Crown-Heel Length (CHL)' },
  42: { cm: 51.9, type: 'Crown-Heel Length (CHL)' },
};

export function getEstimatedLengthForWeek(gaWeeks: number): {
  cm: number;
  inches: number;
  measureType: string;
  reference: string;
} | null {
  const rounded = Math.round(gaWeeks);
  const entry = TYPICAL_LENGTH_CM_BY_WEEK[rounded];
  if (!entry) return null;
  return {
    cm: entry.cm,
    inches: Number((entry.cm / 2.54).toFixed(1)),
    measureType: entry.type,
    reference:
      rounded <= 13
        ? 'Clinical Gestational-Age CRL Reference'
        : 'Clinical Gestational-Age Crown-Heel Reference',
  };
}

export interface DevelopmentalMilestone {
  stageLabel: string;
  postureNote: string;
  highlights: string[];
}

export function getDevelopmentalMilestone(week: number): DevelopmentalMilestone {
  if (week <= 10) {
    return {
      stageLabel: 'Early Embryonic Stage',
      postureNote: 'Compact C-shaped silhouette with prominent cranial curve and early limb buds.',
      highlights: [
        'Primary organ foundations and neural structures are forming rapidly.',
        'Tiny limb buds begin elongating into distinct arm and leg segments.',
        'Gentle reflexive movements start, though still too small to feel.',
      ],
    };
  }
  if (week <= 15) {
    return {
      stageLabel: 'Early Fetal Transition',
      postureNote: 'Head accounts for a larger proportion of total length while limbs unfold and flex.',
      highlights: [
        'Facial profile contours, ears, and delicate fingers become clearly distinct.',
        'Skeletal hardening (ossification) progresses across the skull and long bones.',
        'Spontaneous stretching and swallowing practice begin in the amniotic space.',
      ],
    };
  }
  if (week <= 21) {
    return {
      stageLabel: 'Mid-Second Trimester Growth',
      postureNote: 'Balanced proportions with gently curled knees and hands resting near the chin.',
      highlights: [
        'Auditory pathways mature, allowing perception of muffled maternal heartbeat and voices.',
        'Protective vernix caseosa and fine lanugo begin forming over translucent skin.',
        'Coordinated limb movements strengthen and often become noticeable.',
      ],
    };
  }
  if (week <= 27) {
    return {
      stageLabel: 'Late Second Trimester Maturation',
      postureNote: 'More rounded cranial and torso contours in a tucked resting posture.',
      highlights: [
        'Lungs develop branching airways and begin producing surfactant.',
        'Distinct sleep-wake cycles emerge alongside regular practice breathing movements.',
        'Subcutaneous tissue begins accumulating beneath the skin.',
      ],
    };
  }
  if (week <= 34) {
    return {
      stageLabel: 'Early-to-Mid Third Trimester',
      postureNote: 'Fuller cheeks, limbs, and torso curled snugly within the amniotic sanctuary.',
      highlights: [
        'Rapid brain cortical folding and sensory integration occur each week.',
        'Steady weight gain adds insulating body fat and smoother skin contours.',
        'Bones strengthen while cranial plates remain softly pliable.',
      ],
    };
  }
  return {
    stageLabel: 'Late Third Trimester & Term Preparation',
    postureNote: 'Full term-proportion curled posture as space inside the womb becomes snug.',
    highlights: [
      'Lungs and digestive system complete final maturation for life outside the womb.',
      'Baby typically settles into a cozy head-down resting position.',
      'Weight gain continues steadily through the final weeks before delivery.',
    ],
  };
}
