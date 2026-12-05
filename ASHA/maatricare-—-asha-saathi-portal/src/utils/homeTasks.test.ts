import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTodayTasks } from './homeTasks';
import { INITIAL_PATIENTS, INITIAL_SCHEDULED_VISITS, DEMO_TODAY } from '../data/seedData';

test('buildTodayTasks sorts today scheduled visits chronologically and respects privacy lock', () => {
  const lockedTasks = buildTodayTasks(
    INITIAL_SCHEDULED_VISITS,
    INITIAL_PATIENTS,
    DEMO_TODAY,
    false
  );
  assert.ok(lockedTasks.length >= 3);
  // First pending timed visit on 2026-12-05 should be HH-KLP-118 overdue or 10:15 HH-KLP-122
  const timedVisits = lockedTasks.filter((t) => t.sourceKind === 'scheduled_visit');
  assert.equal(timedVisits[0].scheduledTime, '10:15');
  assert.equal(timedVisits[0].householdCode, 'HH-KLP-122');
  assert.ok(timedVisits[0].patientDisplayName.includes('Patient S-122'));

  const unlockedTasks = buildTodayTasks(
    INITIAL_SCHEDULED_VISITS,
    INITIAL_PATIENTS,
    DEMO_TODAY,
    true
  );
  const unlockedVisit = unlockedTasks.find((t) => t.householdCode === 'HH-KLP-122');
  assert.equal(unlockedVisit?.patientDisplayName, 'Sunaina Kumari');
});

test('buildTodayTasks returns clean empty array when no tasks match date', () => {
  const empty = buildTodayTasks([], [], '2026-12-30', false);
  assert.deepEqual(empty, []);
});
