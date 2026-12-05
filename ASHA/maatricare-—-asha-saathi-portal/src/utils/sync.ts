import {
  BenefitDistributionRecord,
  OfflineDraft,
  PatientRecord,
} from '../types/portal';

export interface SyncAttemptOutcome {
  syncedDraftIds: string[];
  updatedDrafts: OfflineDraft[];
  updatedPatients: PatientRecord[];
  updatedBenefits: BenefitDistributionRecord[];
  conflictCount: number;
  failedCount: number;
}

/**
 * Checks whether an offline draft conflicts with a newer server record.
 * Never silently overwrites newer patient records: if patient.updatedAt > draft.baseUpdatedAt,
 * the draft is flagged as 'conflict' with a snapshot of the newer server record.
 */
export function detectVersionConflict(
  draft: OfflineDraft,
  currentPatient: PatientRecord | undefined
): boolean {
  if (!currentPatient) {
    return false;
  }
  return currentPatient.updatedAt > draft.baseUpdatedAt;
}

export function processOfflineSyncQueue(
  drafts: OfflineDraft[],
  patients: PatientRecord[],
  options: {
    isOnline: boolean;
    simulateNetworkFailureForId?: string;
    nowIso: string;
    benefitDistributions?: BenefitDistributionRecord[];
  }
): SyncAttemptOutcome {
  const currentBenefits = options.benefitDistributions || [];

  if (!options.isOnline) {
    return {
      syncedDraftIds: [],
      updatedDrafts: drafts,
      updatedPatients: patients,
      updatedBenefits: currentBenefits,
      conflictCount: drafts.filter((d) => d.status === 'conflict').length,
      failedCount: drafts.filter((d) => d.status === 'failed').length,
    };
  }

  const syncedDraftIds: string[] = [];
  const seenIdempotencyKeys = new Set<string>();
  const nextDrafts: OfflineDraft[] = [];
  let nextPatients = [...patients];
  let nextBenefits = [...currentBenefits];
  let conflictCount = 0;
  let failedCount = 0;

  for (const draft of drafts) {
    const idempKey = draft.idempotencyKey || draft.id;
    if (seenIdempotencyKeys.has(idempKey)) {
      // Prevent duplicate processing of identical offline draft
      syncedDraftIds.push(draft.id);
      continue;
    }

    if (options.simulateNetworkFailureForId && draft.id === options.simulateNetworkFailureForId) {
      failedCount += 1;
      nextDrafts.push({
        ...draft,
        status: 'failed',
        errorReason: 'Temporary gateway timeout while uploading draft. Record preserved locally.',
      });
      continue;
    }

    const existingPatient = nextPatients.find((p) => p.id === draft.patientId);

    if (
      draft.kind !== 'patient_registration' &&
      draft.kind !== 'benefit_distribution' &&
      draft.kind !== 'followup_task' &&
      detectVersionConflict(draft, existingPatient)
    ) {
      conflictCount += 1;
      nextDrafts.push({
        ...draft,
        status: 'conflict',
        errorReason: `Newer server record (${existingPatient!.updatedAt.slice(0, 16).replace('T', ' ')}) exists. Manual review required before applying offline draft.`,
        serverRecordSnapshot: {
          updatedAt: existingPatient!.updatedAt,
          summary: `Last visit: ${existingPatient!.lastVisitDate} · Next visit: ${existingPatient!.nextScheduledVisit}`,
          obstetricNotes: existingPatient!.obstetricNotes,
          lastVisitDate: existingPatient!.lastVisitDate,
          nextScheduledVisit: existingPatient!.nextScheduledVisit,
        },
      });
      continue;
    }

    seenIdempotencyKeys.add(idempKey);

    if ((draft.kind === 'visit_log' || draft.kind === 'checklist_completion') && existingPatient) {
      const visitPayload = draft.payload as {
        visitRecord: PatientRecord['visitHistory'][number];
        nextScheduledVisit?: string;
      };
      nextPatients = nextPatients.map((p) =>
        p.id === existingPatient.id
          ? {
              ...p,
              lastVisitDate: visitPayload.visitRecord.date,
              nextScheduledVisit: visitPayload.nextScheduledVisit || p.nextScheduledVisit,
              adminStatus: 'on_track',
              updatedAt: options.nowIso,
              visitHistory: [
                { ...visitPayload.visitRecord, syncStatus: 'synced' },
                ...p.visitHistory.filter((v) => v.id !== visitPayload.visitRecord.id),
              ],
            }
          : p
      );
      syncedDraftIds.push(draft.id);
    } else if (draft.kind === 'followup_task' && existingPatient) {
      const fuTask = draft.payload.followUpTask as PatientRecord['pendingFollowUps'][number] | undefined;
      if (fuTask) {
        nextPatients = nextPatients.map((p) =>
          p.id === existingPatient.id
            ? {
                ...p,
                updatedAt: options.nowIso,
                pendingFollowUps: [
                  fuTask,
                  ...p.pendingFollowUps.filter((tItem) => tItem.id !== fuTask.id),
                ],
              }
            : p
        );
      }
      syncedDraftIds.push(draft.id);
    } else if (draft.kind === 'benefit_distribution') {
      const distRecord = draft.payload.distributionRecord as BenefitDistributionRecord | undefined;
      if (distRecord) {
        const exists = nextBenefits.some((b) => b.id === distRecord.id);
        if (exists) {
          nextBenefits = nextBenefits.map((b) =>
            b.id === distRecord.id ? { ...distRecord, syncStatus: 'synced' } : b
          );
        } else {
          nextBenefits = [{ ...distRecord, syncStatus: 'synced' }, ...nextBenefits];
        }
      }
      syncedDraftIds.push(draft.id);
    } else if (draft.kind === 'patient_update' && existingPatient) {
      const patch = draft.payload as Partial<PatientRecord>;
      nextPatients = nextPatients.map((p) =>
        p.id === existingPatient.id
          ? {
              ...p,
              ...patch,
              updatedAt: options.nowIso,
            }
          : p
      );
      syncedDraftIds.push(draft.id);
    } else if (draft.kind === 'patient_registration') {
      const newPatient = draft.payload.patient as PatientRecord | undefined;
      if (
        newPatient &&
        !nextPatients.some(
          (p) => p.id === newPatient.id || p.householdCode === newPatient.householdCode
        )
      ) {
        nextPatients = [{ ...newPatient, updatedAt: options.nowIso }, ...nextPatients];
      }
      syncedDraftIds.push(draft.id);
    } else {
      syncedDraftIds.push(draft.id);
    }
  }

  return {
    syncedDraftIds,
    updatedDrafts: nextDrafts,
    updatedPatients: nextPatients,
    updatedBenefits: nextBenefits,
    conflictCount,
    failedCount,
  };
}

export type ConflictResolutionStrategy = 'keep_server' | 'apply_offline' | 'merge_notes';

export function resolveSyncConflict(
  draft: OfflineDraft,
  patients: PatientRecord[],
  strategy: ConflictResolutionStrategy,
  nowIso: string
): PatientRecord[] {
  if (strategy === 'keep_server') {
    return patients;
  }

  const existing = patients.find((p) => p.id === draft.patientId);
  if (!existing) {
    return patients;
  }

  if (
    strategy === 'apply_offline' &&
    (draft.kind === 'visit_log' || draft.kind === 'checklist_completion')
  ) {
    const visitPayload = draft.payload as {
      visitRecord: PatientRecord['visitHistory'][number];
      nextScheduledVisit?: string;
    };
    return patients.map((p) =>
      p.id === existing.id
        ? {
            ...p,
            lastVisitDate: visitPayload.visitRecord.date,
            nextScheduledVisit: visitPayload.nextScheduledVisit || p.nextScheduledVisit,
            updatedAt: nowIso,
            visitHistory: [
              { ...visitPayload.visitRecord, syncStatus: 'synced' },
              ...p.visitHistory.filter((v) => v.id !== visitPayload.visitRecord.id),
            ],
          }
        : p
    );
  }

  if (
    strategy === 'merge_notes' &&
    (draft.kind === 'visit_log' || draft.kind === 'checklist_completion')
  ) {
    const visitPayload = draft.payload as {
      visitRecord: PatientRecord['visitHistory'][number];
    };
    return patients.map((p) =>
      p.id === existing.id
        ? {
            ...p,
            obstetricNotes: `${p.obstetricNotes} | [Merged Offline Note ${visitPayload.visitRecord.date}]: ${visitPayload.visitRecord.notes}`,
            updatedAt: nowIso,
            visitHistory: [
              { ...visitPayload.visitRecord, syncStatus: 'synced' },
              ...p.visitHistory.filter((v) => v.id !== visitPayload.visitRecord.id),
            ],
          }
        : p
    );
  }

  if (draft.kind === 'patient_update') {
    const patch = draft.payload as Partial<PatientRecord>;
    if (strategy === 'merge_notes') {
      return patients.map((p) =>
        p.id === existing.id
          ? {
              ...p,
              obstetricNotes: patch.obstetricNotes
                ? `${p.obstetricNotes} | [Merged]: ${patch.obstetricNotes}`
                : p.obstetricNotes,
              updatedAt: nowIso,
            }
          : p
      );
    }
    return patients.map((p) =>
      p.id === existing.id ? { ...p, ...patch, updatedAt: nowIso } : p
    );
  }

  return patients;
}
