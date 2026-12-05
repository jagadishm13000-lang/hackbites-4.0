import test from 'node:test';
import assert from 'node:assert/strict';
import { getMentalWellnessIndicator, sortPatientsByPriority } from './triage';
import { PatientRecord } from '../types/portal';

function makePatient(overrides: Partial<PatientRecord>): PatientRecord {
  return {
    id: 'p-1',
    householdCode: 'HH-001',
    pseudonym: 'Patient A',
    firstName: 'Asha',
    fullName: 'Asha Devi',
    age: 26,
    phone: '9800000001',
    guardianName: 'Ramesh',
    addressDetail: 'Lane 1',
    villageCluster: 'East Hamlet',
    distanceKm: 1.2,
    hasReliableLocation: true,
    pregnancyStage: '30 weeks',
    phase: 'Antenatal',
    gestationWeeksOrPostpartumDays: 30,
    lmpOrDeliveryDate: '2026-05-01',
    eddOrNextMilestoneDate: '2027-02-05',
    lastVisitDate: '2026-11-28',
    nextScheduledVisit: '2026-12-07',
    homeAvailability: '9-11 AM',
    availabilityDays: ['Mon', 'Wed'],
    followUpPriority: 'routine',
    obstetricRisk: 'low',
    obstetricNotes: 'Normal',
    adminStatus: 'on_track',
    updatedAt: '2026-12-01T10:00:00.000Z',
    journeyTimeline: [],
    visitHistory: [],
    epdsHistory: [],
    pendingFollowUps: [],
    ...overrides,
  };
}

test('sortPatientsByPriority orders Urgent -> Follow-up -> Routine strictly', () => {
  const routine = makePatient({ id: 'r', householdCode: 'HH-003', followUpPriority: 'routine', nextScheduledVisit: '2026-12-05' });
  const urgent = makePatient({ id: 'u', householdCode: 'HH-002', followUpPriority: 'urgent', nextScheduledVisit: '2026-12-09' });
  const followUp = makePatient({ id: 'f', householdCode: 'HH-001', followUpPriority: 'follow_up', nextScheduledVisit: '2026-12-06' });

  const sorted = sortPatientsByPriority([routine, followUp, urgent]);
  assert.deepEqual(sorted.map((p) => p.id), ['u', 'f', 'r']);
});

test('getMentalWellnessIndicator keeps Q10 safety alert distinct from unscreened and normal', () => {
  const unscreened = makePatient({ epdsHistory: [] });
  assert.equal(getMentalWellnessIndicator(unscreened).tier, 'unscreened');

  const safety = makePatient({
    epdsHistory: [
      {
        id: 'e1',
        patientId: 'p-1',
        date: '2026-12-02',
        answers: [0, 0, 3, 0, 3, 3, 3, 3, 3, 2],
        itemScores: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        totalScore: 1,
        q10Score: 1,
        safetyAlertTriggered: true,
        riskTier: 'safety_alert',
        recommendedFollowUp: 'Immediate check-in',
        followUpDate: '2026-12-03',
        administeredBy: 'Sunita ASHA',
      },
    ],
  });
  const indicator = getMentalWellnessIndicator(safety);
  assert.equal(indicator.tier, 'safety_alert');
  assert.equal(indicator.safetyAlert, true);
});
