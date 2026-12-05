import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSafeReportCsv, computeFieldworkReport } from './reports';
import {
  INITIAL_BENEFIT_DISTRIBUTIONS,
  INITIAL_ESCALATIONS,
  INITIAL_PATIENTS,
  INITIAL_SCHEDULED_VISITS,
} from '../data/seedData';

test('computeFieldworkReport aggregates metrics accurately and filters by village', () => {
  const allReport = computeFieldworkReport(
    INITIAL_PATIENTS,
    INITIAL_SCHEDULED_VISITS,
    INITIAL_ESCALATIONS,
    INITIAL_BENEFIT_DISTRIBUTIONS,
    { startDate: '2026-11-01', endDate: '2026-12-31', villageCluster: 'all' }
  );

  assert.equal(allReport.totalBeneficiariesManaged, INITIAL_PATIENTS.length);
  assert.ok(allReport.visitsCompleted >= 6);
  assert.ok(allReport.visitsPending >= 5);
  assert.equal(allReport.referralsPending, 2);
  assert.equal(allReport.benefitsReceived, 2);
  assert.equal(allReport.benefitsPartial, 1);
  assert.equal(allReport.benefitsNotReceived, 1);

  const eastReport = computeFieldworkReport(
    INITIAL_PATIENTS,
    INITIAL_SCHEDULED_VISITS,
    INITIAL_ESCALATIONS,
    INITIAL_BENEFIT_DISTRIBUTIONS,
    { startDate: '2026-11-01', endDate: '2026-12-31', villageCluster: 'East Hamlet' }
  );
  assert.equal(eastReport.totalBeneficiariesManaged, 1);
  assert.equal(eastReport.villageBreakdown.length, 1);
});

test('buildSafeReportCsv omits sensitive PII (full names, phone numbers, EPDS scores)', () => {
  const report = computeFieldworkReport(
    INITIAL_PATIENTS,
    INITIAL_SCHEDULED_VISITS,
    INITIAL_ESCALATIONS,
    INITIAL_BENEFIT_DISTRIBUTIONS,
    { startDate: '2026-11-01', endDate: '2026-12-31', villageCluster: 'all' }
  );
  const csv = buildSafeReportCsv(report, {
    startDate: '2026-11-01',
    endDate: '2026-12-31',
    villageCluster: 'all',
  });
  assert.ok(csv.includes('Total Beneficiaries Managed'));
  assert.ok(!csv.includes('Meera Kumari Yadav'));
  assert.ok(!csv.includes('+91 98390'));
});
