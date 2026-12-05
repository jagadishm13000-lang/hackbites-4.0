import {
  AdminFollowUpStatus,
  FollowUpPriority,
  MentalWellnessTier,
  ObstetricRiskLevel,
  PatientRecord,
} from '../types/portal';

const PRIORITY_RANK: Record<FollowUpPriority, number> = {
  urgent: 0,
  follow_up: 1,
  routine: 2,
};

export function getLatestEpds(patient: PatientRecord) {
  if (!patient.epdsHistory || patient.epdsHistory.length === 0) {
    return null;
  }
  return [...patient.epdsHistory].sort((a, b) => b.date.localeCompare(a.date))[0];
}

export function getPreviousEpds(patient: PatientRecord) {
  if (!patient.epdsHistory || patient.epdsHistory.length < 2) {
    return null;
  }
  return [...patient.epdsHistory].sort((a, b) => b.date.localeCompare(a.date))[1];
}

export function getMentalWellnessIndicator(patient: PatientRecord): {
  tier: MentalWellnessTier;
  label: string;
  shortLabel: string;
  latestScore: number | null;
  safetyAlert: boolean;
} {
  const latest = getLatestEpds(patient);
  if (!latest) {
    return {
      tier: 'unscreened',
      label: 'Not Screened Yet',
      shortLabel: 'Unscreened',
      latestScore: null,
      safetyAlert: false,
    };
  }
  if (latest.safetyAlertTriggered || latest.q10Score > 0) {
    return {
      tier: 'safety_alert',
      label: `Safety Alert · EPDS ${latest.totalScore}/30`,
      shortLabel: 'Q10 Safety Alert',
      latestScore: latest.totalScore,
      safetyAlert: true,
    };
  }
  if (latest.totalScore >= 13) {
    return {
      tier: 'elevated',
      label: `Elevated Indicator · ${latest.totalScore}/30`,
      shortLabel: `Elevated (${latest.totalScore}/30)`,
      latestScore: latest.totalScore,
      safetyAlert: false,
    };
  }
  if (latest.totalScore >= 10) {
    return {
      tier: 'watch',
      label: `Watch Indicator · ${latest.totalScore}/30`,
      shortLabel: `Watch (${latest.totalScore}/30)`,
      latestScore: latest.totalScore,
      safetyAlert: false,
    };
  }
  return {
    tier: 'normal',
    label: `Low Distress · ${latest.totalScore}/30`,
    shortLabel: `Normal (${latest.totalScore}/30)`,
    latestScore: latest.totalScore,
    safetyAlert: false,
  };
}

export function getObstetricRiskLabel(level: ObstetricRiskLevel): string {
  switch (level) {
    case 'high':
      return 'High Obstetric Risk';
    case 'moderate':
      return 'Moderate Risk';
    case 'low':
      return 'Low Obstetric Risk';
  }
}

export function getAdminFollowUpLabel(status: AdminFollowUpStatus): string {
  switch (status) {
    case 'overdue':
      return 'Visit Overdue';
    case 'due_today':
      return 'Due Today';
    case 'referral_pending':
      return 'Referral Open';
    case 'on_track':
      return 'On Track';
  }
}

export function getPriorityLabel(priority: FollowUpPriority): string {
  switch (priority) {
    case 'urgent':
      return 'Urgent Attention';
    case 'follow_up':
      return 'Follow-up Required';
    case 'routine':
      return 'Routine Monitoring';
  }
}

/**
 * Sorts patients strictly by:
 * 1. Urgent attention
 * 2. Follow-up required
 * 3. Routine monitoring
 * Ties within the same tier break by next scheduled visit (earliest first), then householdCode.
 */
export function sortPatientsByPriority(patients: PatientRecord[]): PatientRecord[] {
  return [...patients].sort((a, b) => {
    const tierDiff = PRIORITY_RANK[a.followUpPriority] - PRIORITY_RANK[b.followUpPriority];
    if (tierDiff !== 0) {
      return tierDiff;
    }
    const visitDiff = a.nextScheduledVisit.localeCompare(b.nextScheduledVisit);
    if (visitDiff !== 0) {
      return visitDiff;
    }
    return a.householdCode.localeCompare(b.householdCode);
  });
}

export function formatPseudonymousDisplay(patient: PatientRecord, isAuthorizedUnlocked: boolean): string {
  if (isAuthorizedUnlocked) {
    return `${patient.fullName} (${patient.pseudonym})`;
  }
  return patient.pseudonym;
}
