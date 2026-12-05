export interface EpdsOption {
  label: string;
  score: number;
}

export interface EpdsQuestion {
  number: number;
  prompt: string;
  options: [EpdsOption, EpdsOption, EpdsOption, EpdsOption];
  isSafetyQuestion?: boolean;
}

/**
 * Authorized Edinburgh Postnatal Depression Scale (EPDS)
 * Source: Cox, J.L., Holden, J.M., & Sagovsky, R. (1987), British Journal of Psychiatry.
 * Questions 1, 2, 4 are scored 0, 1, 2, 3.
 * Questions 3, 5, 6, 7, 8, 9, 10 are reverse-scored 3, 2, 1, 0.
 */
export const EPDS_QUESTIONS: EpdsQuestion[] = [
  {
    number: 1,
    prompt: 'I have been able to laugh and see the funny side of things',
    options: [
      { label: 'As much as I always could', score: 0 },
      { label: 'Not quite so much now', score: 1 },
      { label: 'Definitely not so much now', score: 2 },
      { label: 'Not at all', score: 3 },
    ],
  },
  {
    number: 2,
    prompt: 'I have looked forward with enjoyment to things',
    options: [
      { label: 'As much as I ever did', score: 0 },
      { label: 'Rather less than I used to', score: 1 },
      { label: 'Definitely less than I used to', score: 2 },
      { label: 'Hardly at all', score: 3 },
    ],
  },
  {
    number: 3,
    prompt: 'I have blamed myself unnecessarily when things went wrong',
    options: [
      { label: 'Yes, most of the time', score: 3 },
      { label: 'Yes, some of the time', score: 2 },
      { label: 'Not very often', score: 1 },
      { label: 'No, never', score: 0 },
    ],
  },
  {
    number: 4,
    prompt: 'I have been anxious or worried for no good reason',
    options: [
      { label: 'No, not at all', score: 0 },
      { label: 'Hardly ever', score: 1 },
      { label: 'Yes, sometimes', score: 2 },
      { label: 'Yes, very often', score: 3 },
    ],
  },
  {
    number: 5,
    prompt: 'I have felt scared or panicky for no very good reason',
    options: [
      { label: 'Yes, quite a lot', score: 3 },
      { label: 'Yes, sometimes', score: 2 },
      { label: 'No, not much', score: 1 },
      { label: 'No, not at all', score: 0 },
    ],
  },
  {
    number: 6,
    prompt: 'Things have been getting on top of me',
    options: [
      { label: "Yes, most of the time I haven't been able to cope at all", score: 3 },
      { label: "Yes, sometimes I haven't been coping as well as usual", score: 2 },
      { label: 'No, most of the time I have coped quite well', score: 1 },
      { label: 'No, I have been coping as well as ever', score: 0 },
    ],
  },
  {
    number: 7,
    prompt: 'I have been so unhappy that I have had difficulty sleeping',
    options: [
      { label: 'Yes, most of the time', score: 3 },
      { label: 'Yes, sometimes', score: 2 },
      { label: 'Not very often', score: 1 },
      { label: 'No, not at all', score: 0 },
    ],
  },
  {
    number: 8,
    prompt: 'I have felt sad or miserable',
    options: [
      { label: 'Yes, most of the time', score: 3 },
      { label: 'Yes, quite often', score: 2 },
      { label: 'Not very often', score: 1 },
      { label: 'No, not at all', score: 0 },
    ],
  },
  {
    number: 9,
    prompt: 'I have been so unhappy that I have been crying',
    options: [
      { label: 'Yes, most of the time', score: 3 },
      { label: 'Yes, quite often', score: 2 },
      { label: 'Only occasionally', score: 1 },
      { label: 'No, never', score: 0 },
    ],
  },
  {
    number: 10,
    prompt: 'The thought of harming myself has occurred to me',
    isSafetyQuestion: true,
    options: [
      { label: 'Yes, quite often', score: 3 },
      { label: 'Sometimes', score: 2 },
      { label: 'Hardly ever', score: 1 },
      { label: 'Never', score: 0 },
    ],
  },
];

export interface EpdsEvaluationResult {
  itemScores: number[];
  totalScore: number;
  q10Score: number;
  safetyAlertTriggered: boolean;
  riskTier: 'low' | 'moderate' | 'elevated' | 'safety_alert';
  indicatorLabel: string;
  guidanceText: string;
  recommendedFollowUpDays: number;
  recommendedFollowUpText: string;
  recommendReferral: boolean;
}

export function evaluateEpdsResponses(selectedOptionIndices: (number | null)[]): EpdsEvaluationResult {
  if (selectedOptionIndices.length !== 10) {
    throw new Error('EPDS requires exactly 10 responses.');
  }

  const itemScores = selectedOptionIndices.map((optionIdx, qIdx) => {
    if (optionIdx === null || optionIdx < 0 || optionIdx > 3) {
      throw new Error(`Missing or invalid response for EPDS Question ${qIdx + 1}.`);
    }
    return EPDS_QUESTIONS[qIdx].options[optionIdx].score;
  });

  const totalScore = itemScores.reduce((sum, s) => sum + s, 0);
  const q10Score = itemScores[9];
  const safetyAlertTriggered = q10Score > 0;

  if (safetyAlertTriggered) {
    return {
      itemScores,
      totalScore,
      q10Score,
      safetyAlertTriggered: true,
      riskTier: 'safety_alert',
      indicatorLabel: 'Immediate Safety Alert (Q10 Non-Zero)',
      guidanceText:
        'Non-zero response recorded on Question 10. This is a screening indicator requiring immediate supportive safety check-in and urgent Medical Officer / Tele-MANAS escalation — not a clinical diagnosis.',
      recommendedFollowUpDays: 1,
      recommendedFollowUpText: 'Immediate same-day Medical Officer referral & 24-hour supportive home/phone check-in',
      recommendReferral: true,
    };
  }

  if (totalScore >= 13) {
    return {
      itemScores,
      totalScore,
      q10Score,
      safetyAlertTriggered: false,
      riskTier: 'elevated',
      indicatorLabel: 'Elevated Distress Indicator (13+)',
      guidanceText:
        'Score indicates elevated emotional distress over the past 7 days. This is a screening indicator for further clinical assessment by a Medical Officer or counselor, not a diagnosis.',
      recommendedFollowUpDays: 3,
      recommendedFollowUpText: 'Refer to PHC Medical Officer and schedule supportive follow-up within 3 days',
      recommendReferral: true,
    };
  }

  if (totalScore >= 10) {
    return {
      itemScores,
      totalScore,
      q10Score,
      safetyAlertTriggered: false,
      riskTier: 'moderate',
      indicatorLabel: 'Moderate Watch Indicator (10–12)',
      guidanceText:
        'Score indicates possible mild-to-moderate distress. Repeat screening in 7–14 days and offer active listening and family support guidance. Screening result is not a diagnosis.',
      recommendedFollowUpDays: 7,
      recommendedFollowUpText: 'Repeat EPDS screening and supportive check-in in 7 days',
      recommendReferral: false,
    };
  }

  return {
    itemScores,
    totalScore,
    q10Score,
    safetyAlertTriggered: false,
    riskTier: 'low',
    indicatorLabel: 'Low Distress Indicator (0–9)',
    guidanceText:
      'Score is below the standard screening threshold. Continue routine antenatal/postpartum emotional support and re-screen at the next scheduled milestone.',
    recommendedFollowUpDays: 28,
    recommendedFollowUpText: 'Continue routine check-ins and re-screen at next scheduled trimester/postpartum visit',
    recommendReferral: false,
  };
}

export function addDaysToDate(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) {
    return dateStr;
  }
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
