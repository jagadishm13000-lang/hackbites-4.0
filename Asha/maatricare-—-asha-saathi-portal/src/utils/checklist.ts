import { VisitChecklistItem, VisitRecord } from '../types/portal';

/**
 * Generates a customizable 7-step ASHA fieldwork visit checklist
 * tailored to the visit purpose and maternity phase.
 */
export function buildDefaultVisitChecklist(
  visitType: VisitRecord['type'],
  phase: 'Antenatal' | 'Postpartum'
): VisitChecklistItem[] {
  const isPostpartum = visitType === 'Postpartum Check' || phase === 'Postpartum';
  const isUrgent = visitType === 'Urgent Follow-up';
  const isWellness = visitType === 'Mental Wellness Check';

  return [
    {
      id: 'chk-identity',
      labelEn: 'Confirm beneficiary identity, household code & home availability',
      labelKn: 'ಫಲಾನುಭವಿ ಗುರುತು, ಮನೆ ಕೋಡ್ ಮತ್ತು ಲಭ್ಯತೆಯನ್ನು ದೃಢೀಕರಿಸಿ',
      completed: false,
    },
    {
      id: 'chk-clinical',
      labelEn: isPostpartum
        ? 'Record postpartum recovery updates (BP, bleeding, fever, newborn feeding)'
        : isUrgent
        ? 'Record urgent clinical vitals (BP, Hb, weight, danger signs)'
        : 'Record antenatal updates (BP, Hb, weight, fetal movement)',
      labelKn: isPostpartum
        ? 'ಪ್ರಸವ ನಂತರದ ಆರೋಗ್ಯ (ರಕ್ತದೊತ್ತಡ, ಜ್ವರ, ಹಾಲುಣಿಸುವಿಕೆ) ದಾಖಲಿಸಿ'
        : isUrgent
        ? 'ತುರ್ತು ಆರೋಗ್ಯ ತಪಾಸಣೆ (ರಕ್ತದೊತ್ತಡ, ಹಿಮೋಗ್ಲೋಬಿನ್, ತೂಕ, ಅಪಾಯದ ಲಕ್ಷಣಗಳು) ದಾಖಲಿಸಿ'
        : 'ಗರ್ಭಾವಸ್ಥೆಯ ಆರೋಗ್ಯ (ರಕ್ತದೊತ್ತಡ, ಹಿಮೋಗ್ಲೋಬಿನ್, ತೂಕ) ದಾಖಲಿಸಿ',
      completed: false,
    },
    {
      id: 'chk-appointment',
      labelEn: isPostpartum
        ? 'Check upcoming postpartum & newborn immunization schedule'
        : 'Check upcoming PHC/VHSND antenatal appointment date',
      labelKn: isPostpartum
        ? 'ಮುಂಬರುವ ಪ್ರಸವ ನಂತರದ ತಪಾಸಣೆ ಮತ್ತು ಶಿಶು ಲಸಿಕೆ ದಿನಾಂಕ ಪರಿಶೀಲಿಸಿ'
        : 'ಮುಂಬರುವ ಪಿಎಚ್‌ಸಿ / ಗ್ರಾಮ ಆರೋಗ್ಯ ದಿನದ ತಪಾಸಣೆ ಪರಿಶೀಲಿಸಿ',
      completed: false,
    },
    {
      id: 'chk-nutrition',
      labelEn: 'Review nutrition benefit receipt (eggs, ration, milk, IFA & calcium)',
      labelKn: 'ಪೌಷ್ಟಿಕ ಆಹಾರ ವಿತರಣೆ (ಮೊಟ್ಟೆ, ಅಕ್ಕಿ, ಹಾಲು, IFA ಮಾತ್ರೆಗಳು) ಪರಿಶೀಲಿಸಿ',
      completed: false,
    },
    {
      id: 'chk-concerns',
      labelEn: isWellness
        ? 'Conduct calm wellness check & record mother or family concerns'
        : 'Record any questions, danger signs, or household concerns',
      labelKn: isWellness
        ? 'ಶಾಂತವಾಗಿ ಮಾನಸಿಕ ಆರೋಗ್ಯ ವಿಚಾರಿಸಿ ಮತ್ತು ಕುಟುಂಬದ ಪ್ರಶ್ನೆಗಳನ್ನು ದಾಖಲಿಸಿ'
        : 'ತಾಯಿಯ ಅಥವಾ ಕುಟುಂಬದ ಪ್ರಶ್ನೆಗಳು ಮತ್ತು ಸಮಸ್ಯೆಗಳನ್ನು ದಾಖಲಿಸಿ',
      completed: false,
    },
    {
      id: 'chk-followup',
      labelEn: 'Confirm and set next home follow-up date',
      labelKn: 'ಮುಂದಿನ ಮನೆ ಭೇಟಿ ದಿನಾಂಕವನ್ನು ನಿಗದಿಪಡಿಸಿ',
      completed: false,
    },
    {
      id: 'chk-referral',
      labelEn: 'Assess & record whether PHC/CHC medical referral is required',
      labelKn: 'ಪಿಎಚ್‌ಸಿ / ಸಿಎಚ್‌ಸಿ ವೈದ್ಯಕೀಯ ರೆಫರಲ್ ಅಗತ್ಯವಿದೆಯೇ ಎಂದು ದಾಖಲಿಸಿ',
      completed: false,
    },
  ];
}

export function toggleChecklistItem(
  items: VisitChecklistItem[],
  itemId: string
): VisitChecklistItem[] {
  return items.map((item) =>
    item.id === itemId ? { ...item, completed: !item.completed } : item
  );
}

export function addCustomChecklistItem(
  items: VisitChecklistItem[],
  label: string
): VisitChecklistItem[] {
  const trimmed = label.trim();
  if (!trimmed) return items;
  return [
    ...items,
    {
      id: `chk-custom-${Date.now()}-${items.length}`,
      labelEn: trimmed,
      labelKn: trimmed,
      completed: false,
      isCustom: true,
    },
  ];
}

export function countChecklistCompletion(items: VisitChecklistItem[]): {
  completed: number;
  total: number;
  allCompleted: boolean;
} {
  const completed = items.filter((i) => i.completed).length;
  return {
    completed,
    total: items.length,
    allCompleted: items.length > 0 && completed === items.length,
  };
}
