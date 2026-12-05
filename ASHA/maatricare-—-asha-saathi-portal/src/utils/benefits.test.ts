import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBenefitCorrectionWithAudit,
  computeBenefitDashboardSummary,
  evaluateBenefitEligibility,
  validateBenefitDistributionInput,
} from './benefits';
import { BenefitDistributionRecord, PatientRecord } from '../types/portal';

const sampleRecords: BenefitDistributionRecord[] = [
  {
    id: 'bd-1',
    patientId: 'pat-1',
    householdCode: 'HH-001',
    patientAlias: 'Patient A',
    schemeItemId: 'ben-eggs',
    itemNameEn: 'Eggs',
    itemNameKn: 'ಮೊಟ್ಟೆ',
    unitEn: 'eggs',
    eligibleQuantity: 25,
    receivedQuantity: 25,
    distributionDate: '2026-12-01',
    status: 'Received',
    remarks: '',
    verificationMethod: 'Beneficiary Signature',
    recordedBy: 'Sunita Verma',
    syncStatus: 'synced',
    auditHistory: [],
  },
  {
    id: 'bd-2',
    patientId: 'pat-2',
    householdCode: 'HH-002',
    patientAlias: 'Patient B',
    schemeItemId: 'ben-milk',
    itemNameEn: 'Milk',
    itemNameKn: 'ಹಾಲು',
    unitEn: 'liters',
    eligibleQuantity: 6,
    receivedQuantity: 3,
    distributionDate: '2026-12-02',
    dueDate: '2026-12-03',
    status: 'Partial',
    remarks: 'Stock short at AWC',
    verificationMethod: 'MCP Card Entry',
    recordedBy: 'Sunita Verma',
    syncStatus: 'synced',
    auditHistory: [],
  },
  {
    id: 'bd-3',
    patientId: 'pat-3',
    householdCode: 'HH-003',
    patientAlias: 'Patient C',
    schemeItemId: 'ben-rice',
    itemNameEn: 'Rice',
    itemNameKn: 'ಅಕ್ಕಿ',
    unitEn: 'kg',
    eligibleQuantity: 5,
    receivedQuantity: 0,
    distributionDate: '2026-12-01',
    dueDate: '2026-12-02',
    status: 'Not Received',
    remarks: 'Household unavailable',
    verificationMethod: 'ASHA Verification',
    recordedBy: 'Sunita Verma',
    syncStatus: 'synced',
    auditHistory: [],
  },
];

test('validateBenefitDistributionInput prevents auto-Received when quantity is 0', () => {
  const bad = validateBenefitDistributionInput({
    eligibleQuantity: 25,
    receivedQuantity: 0,
    status: 'Received',
  });
  assert.equal(bad.valid, false);

  const ok = validateBenefitDistributionInput({
    eligibleQuantity: 25,
    receivedQuantity: 0,
    status: 'Not Received',
  });
  assert.equal(ok.valid, true);
});

test('computeBenefitDashboardSummary accurately tallies full, partial, pending, and overdue records', () => {
  const patients = [
    { id: 'pat-1', phase: 'Antenatal', gestationWeeksOrPostpartumDays: 24 },
    { id: 'pat-2', phase: 'Postpartum', gestationWeeksOrPostpartumDays: 14 },
    { id: 'pat-3', phase: 'Antenatal', gestationWeeksOrPostpartumDays: 30 },
    { id: 'pat-4', phase: 'Antenatal', gestationWeeksOrPostpartumDays: 18 },
  ] as PatientRecord[];
  const summary = computeBenefitDashboardSummary(sampleRecords, patients, '2026-12-05');
  assert.equal(summary.totalEligibleBeneficiaries, 4);
  assert.equal(summary.receivedFullCount, 1);
  assert.equal(summary.partialCount, 1);
  assert.equal(summary.pendingOrNotReceivedCount, 1);
  assert.equal(summary.overdueCount, 2);
});

test('evaluateBenefitEligibility checks gestational age and postpartum cutoff accurately', () => {
  const earlyAnc = {
    id: 'p-early',
    phase: 'Antenatal',
    gestationWeeksOrPostpartumDays: 10,
  } as PatientRecord;
  const latePostpartum = {
    id: 'p-late',
    phase: 'Postpartum',
    gestationWeeksOrPostpartumDays: 210,
  } as PatientRecord;

  assert.equal(evaluateBenefitEligibility(earlyAnc, 'ben-ifa').eligible, false);
  assert.equal(evaluateBenefitEligibility(earlyAnc, 'ben-eggs').eligible, true);
  assert.equal(evaluateBenefitEligibility(latePostpartum, 'ben-eggs').eligible, false);
});

test('applyBenefitCorrectionWithAudit updates status and preserves immutable audit log', () => {
  const corrected = applyBenefitCorrectionWithAudit(sampleRecords[1], {
    receivedQuantity: 6,
    status: 'Received',
    remarks: 'Remaining 3 liters delivered on Dec 5',
    reason: 'Follow-up AWC delivery completed',
    actor: 'Sunita Verma',
    timestamp: '2026-12-05T10:00:00.000Z',
  });
  assert.equal(corrected.status, 'Received');
  assert.equal(corrected.receivedQuantity, 6);
  assert.equal(corrected.auditHistory.length, 1);
  assert.equal(corrected.auditHistory[0].previousStatus, 'Partial');
  assert.equal(corrected.auditHistory[0].previousReceivedQuantity, 3);
});
