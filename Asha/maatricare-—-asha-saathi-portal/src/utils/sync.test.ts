import test from 'node:test';
import assert from 'node:assert/strict';
import { processOfflineSyncQueue, resolveSyncConflict } from './sync';
import { OfflineDraft, PatientRecord } from '../types/portal';

const serverPatient: PatientRecord = {
  id: 'p-1',
  householdCode: 'HH-104',
  pseudonym: 'Patient M.',
  firstName: 'Meera',
  fullName: 'Meera Devi',
  age: 24,
  phone: '9800000002',
  guardianName: 'Suresh',
  addressDetail: 'Ward 2',
  villageCluster: 'East',
  distanceKm: 1.5,
  hasReliableLocation: true,
  pregnancyStage: '34 weeks',
  phase: 'Antenatal',
  gestationWeeksOrPostpartumDays: 34,
  lmpOrDeliveryDate: '2026-04-10',
  eddOrNextMilestoneDate: '2027-01-15',
  lastVisitDate: '2026-12-04',
  nextScheduledVisit: '2026-12-08',
  homeAvailability: 'Morning',
  availabilityDays: ['Mon'],
  followUpPriority: 'urgent',
  obstetricRisk: 'high',
  obstetricNotes: 'Server updated Hb 7.2 by MO',
  adminStatus: 'on_track',
  updatedAt: '2026-12-04T15:00:00.000Z',
  journeyTimeline: [],
  visitHistory: [],
  epdsHistory: [],
  pendingFollowUps: [],
};

test('processOfflineSyncQueue flags conflict instead of silently overwriting newer server record', () => {
  const staleDraft: OfflineDraft = {
    id: 'd-1',
    kind: 'visit_log',
    patientId: 'p-1',
    householdCode: 'HH-104',
    summary: 'Offline visit log',
    baseUpdatedAt: '2026-12-01T10:00:00.000Z', // older than serverPatient.updatedAt
    createdAt: '2026-12-04T16:00:00.000Z',
    status: 'queued',
    payload: {
      visitRecord: {
        id: 'v-off-1',
        patientId: 'p-1',
        date: '2026-12-04',
        type: 'Urgent Follow-up',
        status: 'Completed',
        notes: 'Offline home BP check',
        recordedBy: 'Sunita ASHA',
        syncStatus: 'offline_draft',
        createdAt: '2026-12-04T16:00:00.000Z',
      },
    },
  };

  const outcome = processOfflineSyncQueue([staleDraft], [serverPatient], {
    isOnline: true,
    nowIso: '2026-12-05T09:00:00.000Z',
  });

  assert.equal(outcome.conflictCount, 1);
  assert.equal(outcome.syncedDraftIds.length, 0);
  assert.equal(outcome.updatedDrafts[0].status, 'conflict');
  assert.equal(outcome.updatedPatients[0].obstetricNotes, 'Server updated Hb 7.2 by MO');

  // Resolving with merge_notes preserves server record and appends offline note
  const merged = resolveSyncConflict(
    outcome.updatedDrafts[0],
    outcome.updatedPatients,
    'merge_notes',
    '2026-12-05T09:05:00.000Z'
  );
  assert.ok(merged[0].obstetricNotes.includes('Server updated Hb 7.2 by MO'));
  assert.ok(merged[0].obstetricNotes.includes('Offline home BP check'));
});

test('processOfflineSyncQueue preserves failed drafts locally for retry', () => {
  const freshDraft: OfflineDraft = {
    id: 'd-fail',
    kind: 'visit_log',
    patientId: 'p-1',
    householdCode: 'HH-104',
    summary: 'Offline visit log',
    baseUpdatedAt: '2026-12-04T15:00:00.000Z',
    createdAt: '2026-12-05T08:00:00.000Z',
    status: 'queued',
    payload: {
      visitRecord: {
        id: 'v-off-2',
        patientId: 'p-1',
        date: '2026-12-05',
        type: 'Routine ANC',
        status: 'Completed',
        notes: 'Checked IFA tablets',
        recordedBy: 'Sunita ASHA',
        syncStatus: 'offline_draft',
        createdAt: '2026-12-05T08:00:00.000Z',
      },
    },
  };

  const outcome = processOfflineSyncQueue([freshDraft], [serverPatient], {
    isOnline: true,
    simulateNetworkFailureForId: 'd-fail',
    nowIso: '2026-12-05T09:00:00.000Z',
  });

  assert.equal(outcome.failedCount, 1);
  assert.equal(outcome.updatedDrafts[0].status, 'failed');
});

test('processOfflineSyncQueue syncs offline benefit_distribution drafts and deduplicates idempotencyKey', () => {
  const benefitRecord = {
    id: 'bd-off-1',
    patientId: 'p-1',
    householdCode: 'HH-104',
    patientAlias: 'Patient M.',
    schemeItemId: 'ben-eggs',
    itemNameEn: 'Boiled / Fresh Eggs (Matru Purna)',
    itemNameKn: 'ಮೊಟ್ಟೆ ವಿತರಣೆ',
    unitEn: 'eggs',
    eligibleQuantity: 25,
    receivedQuantity: 25,
    distributionDate: '2026-12-05',
    status: 'Received' as const,
    remarks: 'Offline verified',
    verificationMethod: 'MCP Card Entry',
    recordedBy: 'Sunita Verma',
    syncStatus: 'offline_draft' as const,
    auditHistory: [],
  };

  const draft1: OfflineDraft = {
    id: 'd-ben-1',
    idempotencyKey: 'key-ben-1',
    kind: 'benefit_distribution',
    patientId: 'p-1',
    householdCode: 'HH-104',
    summary: 'Offline eggs distribution',
    baseUpdatedAt: '2026-12-04T15:00:00.000Z',
    createdAt: '2026-12-05T08:15:00.000Z',
    status: 'queued',
    payload: { distributionRecord: benefitRecord },
  };

  const duplicateDraft: OfflineDraft = {
    ...draft1,
    id: 'd-ben-1-dup',
  };

  const outcome = processOfflineSyncQueue([draft1, duplicateDraft], [serverPatient], {
    isOnline: true,
    nowIso: '2026-12-05T09:30:00.000Z',
    benefitDistributions: [],
  });

  assert.equal(outcome.syncedDraftIds.length, 2);
  assert.equal(outcome.updatedDrafts.length, 0);
  assert.equal(outcome.updatedBenefits.length, 1);
  assert.equal(outcome.updatedBenefits[0].syncStatus, 'synced');
});

