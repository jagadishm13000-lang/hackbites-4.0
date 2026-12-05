import {
  BenefitAuditEntry,
  BenefitDistributionRecord,
  BenefitDistributionStatus,
  BenefitSchemeItem,
  PatientRecord,
} from '../types/portal';

/**
 * Configurable local maternal benefit scheme catalog (Karnataka / National ICDS & NHM norms).
 * Quantities & eligibility remain editable per local PHC/Anganwadi allocation.
 */
export const BENEFIT_SCHEME_CATALOG: BenefitSchemeItem[] = [
  {
    id: 'ben-eggs',
    nameEn: 'Boiled / Fresh Eggs (Matru Purna)',
    nameKn: 'ಮೊಟ್ಟೆ ವಿತರಣೆ (ಮಾತೃಪೂರ್ಣ ಯೋಜನೆ)',
    unitEn: 'eggs',
    unitKn: 'ಮೊಟ್ಟೆಗಳು',
    defaultQuantity: 25,
    frequencyEn: 'Monthly',
    frequencyKn: 'ಮಾಸಿಕ',
    applicablePhases: ['Antenatal', 'Postpartum'],
    schemeReference: 'Karnataka Matru Purna / ICDS Supplementary Nutrition',
  },
  {
    id: 'ben-rice',
    nameEn: 'Fortified Rice & Pulses Ration',
    nameKn: 'ಪೌಷ್ಟಿಕ ಅಕ್ಕಿ ಮತ್ತು ಬೇಳೆ ಪಡಿತರ',
    unitEn: 'kg',
    unitKn: 'ಕೆ.ಜಿ',
    defaultQuantity: 5,
    frequencyEn: 'Monthly',
    frequencyKn: 'ಮಾಸಿಕ',
    applicablePhases: ['Antenatal', 'Postpartum'],
    schemeReference: 'POSHAN 2.0 Take-Home Ration (THR)',
  },
  {
    id: 'ben-milk',
    nameEn: 'Pasteurized Milk / Milk Powder',
    nameKn: 'ಹಾಲು / ಹಾಲಿನ ಪುಡಿ ವಿತರಣೆ',
    unitEn: 'liters',
    unitKn: 'ಲೀಟರ್',
    defaultQuantity: 6,
    frequencyEn: 'Monthly',
    frequencyKn: 'ಮಾಸಿಕ',
    applicablePhases: ['Antenatal', 'Postpartum'],
    schemeReference: 'Ksheera Bhagya / Maternal Nutrition Support',
  },
  {
    id: 'ben-ifa',
    nameEn: 'Iron-Folic Acid & Calcium Kit',
    nameKn: 'ಕಬ್ಬಿಣಾಂಶ (IFA) ಮತ್ತು ಕ್ಯಾಲ್ಸಿಯಂ ಮಾತ್ರೆಗಳು',
    unitEn: 'tablets',
    unitKn: 'ಮಾತ್ರೆಗಳು',
    defaultQuantity: 30,
    frequencyEn: 'Monthly',
    frequencyKn: 'ಮಾಸಿಕ',
    applicablePhases: ['Antenatal', 'Postpartum'],
    schemeReference: 'Anemia Mukt Bharat (MoHFW)',
  },
  {
    id: 'ben-pmmvy',
    nameEn: 'PMMVY / Mathru Vandana Installment Verification',
    nameKn: 'ಪ್ರಧಾನ ಮಂತ್ರಿ ಮಾತೃ ವಂದನಾ ಯೋಜನೆ (PMMVY)',
    unitEn: 'installment',
    unitKn: 'ಕಂತು',
    defaultQuantity: 1,
    frequencyEn: 'Milestone-based',
    frequencyKn: 'ಹಂತದ ಆಧಾರಿತ',
    applicablePhases: ['Antenatal', 'Postpartum'],
    schemeReference: 'MWCD PMMVY 2.0 Direct Benefit Transfer',
  },
];

export interface BenefitDashboardSummary {
  totalEligibleBeneficiaries: number;
  receivedFullCount: number;
  partialCount: number;
  pendingOrNotReceivedCount: number;
  overdueCount: number;
}

export interface BenefitEligibilityResult {
  eligible: boolean;
  reasonEn: string;
  reasonKn: string;
}

/**
 * Evaluates whether a beneficiary meets scheme eligibility rules for a given item.
 * Never assumes every beneficiary is automatically eligible for every benefit item
 * (for example, IFA tablets start from week 14 onward under Anemia Mukt Bharat, and
 * certain nutrition rations depend on active pregnancy or up-to-6-months postpartum status).
 */
export function evaluateBenefitEligibility(
  patient: PatientRecord | undefined,
  schemeItemId: string
): BenefitEligibilityResult {
  if (!patient) {
    return {
      eligible: false,
      reasonEn: 'Beneficiary record not found.',
      reasonKn: 'ಫಲಾನುಭವಿ ದಾಖಲೆ ಕಂಡುಬಂದಿಲ್ಲ.',
    };
  }

  const item = BENEFIT_SCHEME_CATALOG.find((c) => c.id === schemeItemId);
  if (!item) {
    return {
      eligible: false,
      reasonEn: 'Unknown benefit scheme item.',
      reasonKn: 'ತಿಳಿದಿಲ್ಲದ ಯೋಜನೆಯ ವಸ್ತು.',
    };
  }

  if (!item.applicablePhases.includes(patient.phase)) {
    return {
      eligible: false,
      reasonEn: `Scheme applies only to ${item.applicablePhases.join(' / ')} phase.`,
      reasonKn: `ಈ ಯೋಜನೆಯು ${item.applicablePhases.join(' / ')} ಹಂತಕ್ಕೆ ಮಾತ್ರ ಅನ್ವಯಿಸುತ್ತದೆ.`,
    };
  }

  if (
    schemeItemId === 'ben-ifa' &&
    patient.phase === 'Antenatal' &&
    patient.gestationWeeksOrPostpartumDays < 14
  ) {
    return {
      eligible: false,
      reasonEn: `IFA + Calcium kit begins from 14 weeks gestation (currently ${patient.gestationWeeksOrPostpartumDays} wks). Folic acid only before week 14.`,
      reasonKn: `IFA + ಕ್ಯಾಲ್ಸಿಯಂ ಮಾತ್ರೆಗಳು 14 ವಾರಗಳ ನಂತರ ಪ್ರಾರಂಭವಾಗುತ್ತವೆ (ಪ್ರಸ್ತುತ ${patient.gestationWeeksOrPostpartumDays} ವಾರಗಳು).`,
    };
  }

  if (
    patient.phase === 'Postpartum' &&
    patient.gestationWeeksOrPostpartumDays > 180
  ) {
    return {
      eligible: false,
      reasonEn: 'Lactating maternal nutrition eligibility covers up to 180 days postpartum.',
      reasonKn: 'ಬಾಣಂತಿ ಪೌಷ್ಟಿಕ ಆಹಾರ ಸೌಲಭ್ಯವು ಪ್ರಸವದ ನಂತರ 180 ದಿನಗಳವರೆಗೆ ಮಾತ್ರ ಲಭ್ಯ.',
    };
  }

  return {
    eligible: true,
    reasonEn: `Eligible (${patient.phase} · ${item.schemeReference})`,
    reasonKn: `ಅರ್ಹರು (${patient.phase === 'Antenatal' ? 'ಗರ್ಭಾವಸ್ಥೆ' : 'ಪ್ರಸವ ನಂತರ'})`,
  };
}

export function computeBenefitDashboardSummary(
  records: BenefitDistributionRecord[],
  patients: PatientRecord[],
  todayStr: string
): BenefitDashboardSummary {
  const eligibleIds = new Set<string>();
  for (const p of patients) {
    const eligibleForAny = BENEFIT_SCHEME_CATALOG.some(
      (item) => evaluateBenefitEligibility(p, item.id).eligible
    );
    if (eligibleForAny) {
      eligibleIds.add(p.id);
    }
  }
  for (const r of records) {
    eligibleIds.add(r.patientId);
  }

  let receivedFullCount = 0;
  let partialCount = 0;
  let pendingOrNotReceivedCount = 0;
  let overdueCount = 0;

  for (const rec of records) {
    if (rec.status === 'Received') {
      receivedFullCount += 1;
    } else if (rec.status === 'Partial') {
      partialCount += 1;
      if (rec.dueDate && rec.dueDate < todayStr) {
        overdueCount += 1;
      }
    } else {
      pendingOrNotReceivedCount += 1;
      if (rec.dueDate && rec.dueDate < todayStr) {
        overdueCount += 1;
      }
    }
  }

  return {
    totalEligibleBeneficiaries: eligibleIds.size,
    receivedFullCount,
    partialCount,
    pendingOrNotReceivedCount,
    overdueCount,
  };
}

/**
 * Validates and derives distribution status consistency when manually recorded.
 * Never defaults to Received automatically when receivedQuantity is 0.
 */
export function validateBenefitDistributionInput(input: {
  eligibleQuantity: number;
  receivedQuantity: number;
  status: BenefitDistributionStatus;
}): { valid: boolean; error?: string } {
  if (input.eligibleQuantity <= 0 || Number.isNaN(input.eligibleQuantity)) {
    return { valid: false, error: 'Eligible quantity must be greater than zero.' };
  }
  if (input.receivedQuantity < 0 || Number.isNaN(input.receivedQuantity)) {
    return { valid: false, error: 'Received quantity cannot be negative.' };
  }
  if (input.status === 'Received' && input.receivedQuantity === 0) {
    return { valid: false, error: 'Cannot mark as Received when actual received quantity is 0.' };
  }
  if (input.status === 'Not Received' && input.receivedQuantity > 0) {
    return { valid: false, error: 'Use Partial or Received when received quantity is greater than 0.' };
  }
  return { valid: true };
}

/**
 * Applies a correction to an existing benefit distribution record while preserving
 * an immutable audit history entry.
 */
export function applyBenefitCorrectionWithAudit(
  record: BenefitDistributionRecord,
  correction: {
    receivedQuantity: number;
    status: BenefitDistributionStatus;
    remarks: string;
    reason: string;
    actor: string;
    timestamp: string;
  }
): BenefitDistributionRecord {
  const auditEntry: BenefitAuditEntry = {
    id: `baud-${Date.now()}`,
    timestamp: correction.timestamp,
    actor: correction.actor,
    previousStatus: record.status,
    previousReceivedQuantity: record.receivedQuantity,
    newStatus: correction.status,
    newReceivedQuantity: correction.receivedQuantity,
    reason: correction.reason,
  };

  return {
    ...record,
    receivedQuantity: correction.receivedQuantity,
    status: correction.status,
    remarks: correction.remarks,
    auditHistory: [auditEntry, ...record.auditHistory],
  };
}
