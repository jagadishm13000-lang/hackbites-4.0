import {
  BenefitDistributionRecord,
  EscalationRecord,
  PatientRecord,
  ScheduledVisit,
} from '../types/portal';

export interface ReportFilterOptions {
  startDate: string;
  endDate: string;
  villageCluster: string; // 'all' or specific village
}

export interface FieldworkAggregateReport {
  totalBeneficiariesManaged: number;
  visitsCompleted: number;
  visitsPending: number;
  visitsMissed: number;
  followUpsCompleted: number;
  followUpsPending: number;
  referralsPending: number;
  referralsTotal: number;
  benefitsTotalRecords: number;
  benefitsReceived: number;
  benefitsPartial: number;
  benefitsNotReceived: number;
  villageBreakdown: {
    village: string;
    beneficiaries: number;
    visitsCompleted: number;
    visitsPending: number;
    referralsOpen: number;
  }[];
}

function inDateRange(dateStr: string, startDate: string, endDate: string): boolean {
  if (!dateStr) return false;
  if (startDate && dateStr < startDate) return false;
  if (endDate && dateStr > endDate) return false;
  return true;
}

/**
 * Computes aggregate fieldwork KPIs strictly excluding restricted personal info (PII)
 * or itemized EPDS clinical responses so general reports remain safe to view and export.
 */
export function computeFieldworkReport(
  patients: PatientRecord[],
  scheduledVisits: ScheduledVisit[],
  escalations: EscalationRecord[],
  benefitDistributions: BenefitDistributionRecord[],
  filters: ReportFilterOptions
): FieldworkAggregateReport {
  const matchesVillage = (village: string) =>
    filters.villageCluster === 'all' || village === filters.villageCluster;

  const scopedPatients = patients.filter((p) => matchesVillage(p.villageCluster));
  const patientVillageMap = new Map(patients.map((p) => [p.id, p.villageCluster]));
  const scopedPatientIds = new Set(scopedPatients.map((p) => p.id));

  const scopedVisits = scheduledVisits.filter(
    (v) =>
      matchesVillage(v.villageCluster) &&
      inDateRange(v.scheduledDate, filters.startDate, filters.endDate)
  );

  // Also count completed ad-hoc visits in patient visitHistory within date range
  let adHocCompletedVisits = 0;
  const scheduledVisitSignatures = new Set(
    scopedVisits.filter((v) => v.status === 'Completed').map((v) => `${v.patientId}:${v.scheduledDate}`)
  );

  for (const p of scopedPatients) {
    for (const vh of p.visitHistory) {
      if (
        vh.status === 'Completed' &&
        inDateRange(vh.date, filters.startDate, filters.endDate) &&
        !scheduledVisitSignatures.has(`${p.id}:${vh.date}`)
      ) {
        adHocCompletedVisits += 1;
      }
    }
  }

  const visitsCompleted =
    scopedVisits.filter((v) => v.status === 'Completed').length + adHocCompletedVisits;
  const visitsPending = scopedVisits.filter(
    (v) => v.status === 'Scheduled' || v.status === 'Rescheduled'
  ).length;
  const visitsMissed = scopedVisits.filter((v) => v.status === 'Missed').length;

  let followUpsCompleted = 0;
  let followUpsPending = 0;
  for (const p of scopedPatients) {
    for (const fu of p.pendingFollowUps) {
      if (inDateRange(fu.dueDate, filters.startDate, filters.endDate)) {
        if (fu.completed) followUpsCompleted += 1;
        else followUpsPending += 1;
      }
    }
  }

  const scopedEscalations = escalations.filter(
    (e) =>
      scopedPatientIds.has(e.patientId) &&
      inDateRange(e.referralDate, filters.startDate, filters.endDate)
  );
  const referralsPending = scopedEscalations.filter((e) => e.status !== 'Resolved').length;

  const scopedBenefits = benefitDistributions.filter((b) => {
    const v = patientVillageMap.get(b.patientId) || '';
    return (
      (filters.villageCluster === 'all' || v === filters.villageCluster) &&
      inDateRange(b.distributionDate, filters.startDate, filters.endDate)
    );
  });

  const villages = Array.from(new Set(scopedPatients.map((p) => p.villageCluster))).sort();
  const villageBreakdown = villages.map((village) => {
    const vPatients = scopedPatients.filter((p) => p.villageCluster === village);
    const vPatIds = new Set(vPatients.map((p) => p.id));
    const vScheduled = scopedVisits.filter((v) => v.villageCluster === village);
    const vCompleted = vScheduled.filter((v) => v.status === 'Completed').length;
    const vPending = vScheduled.filter(
      (v) => v.status === 'Scheduled' || v.status === 'Rescheduled'
    ).length;
    const vRefOpen = scopedEscalations.filter(
      (e) => vPatIds.has(e.patientId) && e.status !== 'Resolved'
    ).length;

    return {
      village,
      beneficiaries: vPatients.length,
      visitsCompleted: vCompleted,
      visitsPending: vPending,
      referralsOpen: vRefOpen,
    };
  });

  return {
    totalBeneficiariesManaged: scopedPatients.length,
    visitsCompleted,
    visitsPending,
    visitsMissed,
    followUpsCompleted,
    followUpsPending,
    referralsPending,
    referralsTotal: scopedEscalations.length,
    benefitsTotalRecords: scopedBenefits.length,
    benefitsReceived: scopedBenefits.filter((b) => b.status === 'Received').length,
    benefitsPartial: scopedBenefits.filter((b) => b.status === 'Partial').length,
    benefitsNotReceived: scopedBenefits.filter((b) => b.status === 'Not Received').length,
    villageBreakdown,
  };
}

/**
 * Generates an anonymized, aggregate CSV report safe for supervisory review.
 * Never includes phone numbers, addresses, full names, or EPDS item answers.
 */
export function buildSafeReportCsv(
  report: FieldworkAggregateReport,
  filters: ReportFilterOptions
): string {
  const lines: string[] = [
    'MaatriCare ASHA Saathi - Aggregate Fieldwork Summary (Non-PII)',
    `Date Range,${filters.startDate || 'All'},to,${filters.endDate || 'All'}`,
    `Village Scope,${filters.villageCluster === 'all' ? 'All Assigned Villages' : filters.villageCluster}`,
    '',
    'Metric,Count',
    `Total Beneficiaries Managed,${report.totalBeneficiariesManaged}`,
    `Visits Completed,${report.visitsCompleted}`,
    `Visits Pending,${report.visitsPending}`,
    `Visits Missed,${report.visitsMissed}`,
    `Follow-ups Completed,${report.followUpsCompleted}`,
    `Follow-ups Pending,${report.followUpsPending}`,
    `Referrals Pending,${report.referralsPending}`,
    `Government Benefits - Received,${report.benefitsReceived}`,
    `Government Benefits - Partial,${report.benefitsPartial}`,
    `Government Benefits - Not Received,${report.benefitsNotReceived}`,
    '',
    'Village / Hamlet,Beneficiaries,Visits Completed,Visits Pending,Open Referrals',
    ...report.villageBreakdown.map(
      (row) =>
        `"${row.village}",${row.beneficiaries},${row.visitsCompleted},${row.visitsPending},${row.referralsOpen}`
    ),
  ];
  return lines.join('\n');
}
