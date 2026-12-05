import test from 'node:test';
import assert from 'node:assert/strict';
import {
  approveSuggestedReschedule,
  buildMonthlyCalendarGrid,
  buildWeeklyCalendarDates,
  computeSuggestedVisitOrder,
  detectSchedulingConflicts,
  filterCalendarVisits,
  generateUrgentScheduleSuggestions,
  getUpcomingVisitsChronological,
  shiftCalendarMonth,
  shiftIsoDateDays,
  summarizeVisitsByDate,
} from './scheduling';
import { PatientRecord, ScheduledVisit } from '../types/portal';

const sampleVisits: ScheduledVisit[] = [
  {
    id: 'v-routine-near',
    patientId: 'p1',
    householdCode: 'HH-101',
    patientAlias: 'Patient R.',
    scheduledDate: '2026-12-05',
    scheduledTime: '09:30',
    category: 'Routine',
    status: 'Scheduled',
    purpose: 'ANC 3',
    patientAvailability: 'Morning 9-11 AM',
    villageCluster: 'North',
    distanceKm: 0.8,
    hasReliableLocation: true,
  },
  {
    id: 'v-urgent-noloc',
    patientId: 'p2',
    householdCode: 'HH-102',
    patientAlias: 'Patient U2',
    scheduledDate: '2026-12-05',
    scheduledTime: '11:00',
    category: 'Urgent',
    status: 'Scheduled',
    purpose: 'BP Re-check',
    patientAvailability: 'Morning',
    villageCluster: 'Outer Hamlet',
    distanceKm: null,
    hasReliableLocation: false,
  },
  {
    id: 'v-urgent-far',
    patientId: 'p3',
    householdCode: 'HH-103',
    patientAlias: 'Patient U1',
    scheduledDate: '2026-12-05',
    scheduledTime: '14:00',
    category: 'Urgent',
    status: 'Scheduled',
    purpose: 'Q10 Follow-up',
    patientAvailability: 'Afternoon',
    villageCluster: 'East',
    distanceKm: 2.4,
    hasReliableLocation: true,
  },
];

test('computeSuggestedVisitOrder places Urgent before Follow-up and Routine, and reliable locations before missing locations', () => {
  const withFollowUp: ScheduledVisit[] = [
    ...sampleVisits,
    {
      id: 'v-followup',
      patientId: 'p4',
      householdCode: 'HH-104',
      patientAlias: 'Patient F.',
      scheduledDate: '2026-12-05',
      scheduledTime: '10:30',
      category: 'Follow-up',
      status: 'Scheduled',
      purpose: 'Repeat EPDS',
      patientAvailability: 'Morning',
      villageCluster: 'Central',
      distanceKm: 0.5,
      hasReliableLocation: true,
    },
  ];
  const { orderedVisits, unreliableLocationCount } = computeSuggestedVisitOrder(withFollowUp);
  assert.equal(unreliableLocationCount, 1);
  assert.deepEqual(
    orderedVisits.map((v) => v.id),
    ['v-urgent-far', 'v-urgent-noloc', 'v-followup', 'v-routine-near']
  );
  assert.equal(orderedVisits[0].visitOrderIndex, 1);
  assert.equal(orderedVisits[3].visitOrderIndex, 4);
});

test('generateUrgentScheduleSuggestions proposes earlier appointment without auto-mutating scheduledDate', () => {
  const futureUrgentVisit: ScheduledVisit = {
    ...sampleVisits[2],
    id: 'v-future-urgent',
    scheduledDate: '2026-12-10',
  };
  const patient = {
    id: 'p3',
    followUpPriority: 'urgent',
    homeAvailability: 'Morning 9-11 AM',
  } as PatientRecord;

  const suggested = generateUrgentScheduleSuggestions([futureUrgentVisit], [patient], '2026-12-05');
  assert.equal(suggested[0].scheduledDate, '2026-12-10');
  assert.equal(suggested[0].suggestedEarlierDate, '2026-12-05');

  const approved = approveSuggestedReschedule(suggested, 'v-future-urgent');
  assert.equal(approved[0].scheduledDate, '2026-12-05');
  assert.equal(approved[0].status, 'Rescheduled');
  assert.equal(approved[0].suggestedEarlierDate, undefined);

  // Also verify approving directly from raw visit state + patients + todayStr
  const approvedFromRaw = approveSuggestedReschedule([futureUrgentVisit], 'v-future-urgent', [patient], '2026-12-05');
  assert.equal(approvedFromRaw[0].scheduledDate, '2026-12-05');
  assert.equal(approvedFromRaw[0].status, 'Rescheduled');
});

test('buildMonthlyCalendarGrid computes exact weekday offset, leap years, and today marker', () => {
  // Dec 2026 starts on Tuesday (index 2) and has 31 days -> 2 + 31 + 2 = 35 cells
  const dec2026 = buildMonthlyCalendarGrid(2026, 11, '2026-12-05');
  assert.equal(dec2026.length, 35);
  assert.equal(dec2026[0].inCurrentMonth, false);
  assert.equal(dec2026[1].inCurrentMonth, false);
  assert.equal(dec2026[2].dateStr, '2026-12-01');
  assert.equal(dec2026[6].dateStr, '2026-12-05');
  assert.equal(dec2026[6].isToday, true);
  assert.equal(dec2026[32].dateStr, '2026-12-31');

  // Feb 2024 leap year has 29 days
  const feb2024 = buildMonthlyCalendarGrid(2024, 1, '2026-12-05');
  const activeFebDays = feb2024.filter((c) => c.inCurrentMonth);
  assert.equal(activeFebDays.length, 29);

  // Month navigation across year boundary
  assert.deepEqual(shiftCalendarMonth(2026, 11, 1), { year: 2027, monthIndex0: 0 });
  assert.deepEqual(shiftCalendarMonth(2026, 0, -1), { year: 2025, monthIndex0: 11 });
});

test('summarizeVisitsByDate & filterCalendarVisits keep empty dates clean and exclude cancelled visits from active badges', () => {
  const visits: ScheduledVisit[] = [
    ...sampleVisits,
    {
      ...sampleVisits[0],
      id: 'v-cancelled',
      scheduledDate: '2026-12-12',
      status: 'Cancelled',
    },
    {
      ...sampleVisits[0],
      id: 'v-completed',
      scheduledDate: '2026-12-06',
      status: 'Completed',
    },
  ];

  const allSummary = summarizeVisitsByDate(visits, 'all');
  assert.equal(allSummary['2026-12-05'].total, 3);
  assert.equal(allSummary['2026-12-05'].urgentCount, 2);
  assert.equal(allSummary['2026-12-05'].routineCount, 1);
  assert.equal(allSummary['2026-12-12'], undefined);
  assert.equal(allSummary['2026-12-15'], undefined);

  const completedOnly = summarizeVisitsByDate(visits, 'Completed');
  assert.equal(completedOnly['2026-12-05'], undefined);
  assert.equal(completedOnly['2026-12-06'].total, 1);

  const pendingOnly = filterCalendarVisits(visits, 'Pending');
  assert.equal(pendingOnly.length, 3);
});

test('detectSchedulingConflicts flags overlapping times within 30 mins without blocking same-day visits', () => {
  const overlap = detectSchedulingConflicts(sampleVisits, '2026-12-05', '11:15');
  assert.equal(overlap.hasTimeConflict, true);
  assert.equal(overlap.conflictingVisits[0].id, 'v-urgent-noloc');
  assert.equal(overlap.sameDayVisits.length, 3);

  const nonOverlapSameDay = detectSchedulingConflicts(sampleVisits, '2026-12-05', '16:00');
  assert.equal(nonOverlapSameDay.hasTimeConflict, false);
  assert.equal(nonOverlapSameDay.sameDayVisits.length, 3);

  const selfEdit = detectSchedulingConflicts(sampleVisits, '2026-12-05', '11:00', 'v-urgent-noloc');
  assert.equal(selfEdit.hasTimeConflict, false);
});

test('getUpcomingVisitsChronological sorts upcoming Scheduled/Rescheduled visits by date then time', () => {
  const visits: ScheduledVisit[] = [
    { ...sampleVisits[2], id: 'later', scheduledDate: '2026-12-09', scheduledTime: '09:00' },
    { ...sampleVisits[0], id: 'past', scheduledDate: '2026-12-04', scheduledTime: '10:00' },
    { ...sampleVisits[1], id: 'today-early', scheduledDate: '2026-12-05', scheduledTime: '09:00' },
    { ...sampleVisits[0], id: 'today-done', scheduledDate: '2026-12-05', scheduledTime: '08:00', status: 'Completed' },
  ];
  const upcoming = getUpcomingVisitsChronological(visits, '2026-12-05', 5);
  assert.deepEqual(
    upcoming.map((v) => v.id),
    ['today-early', 'later']
  );
});

test('buildWeeklyCalendarDates builds exact Sun-Sat week and filterCalendarVisits supports Missed', () => {
  const week = buildWeeklyCalendarDates('2026-12-05', '2026-12-05');
  assert.equal(week.length, 7);
  assert.equal(week[0].dateStr, '2026-11-29');
  assert.equal(week[6].dateStr, '2026-12-05');
  assert.equal(week[6].isToday, true);
  assert.equal(shiftIsoDateDays('2026-12-05', 1), '2026-12-06');

  const withMissed: ScheduledVisit[] = [
    ...sampleVisits,
    { ...sampleVisits[0], id: 'v-missed', status: 'Missed' },
  ];
  const missed = filterCalendarVisits(withMissed, 'Missed');
  assert.equal(missed.length, 1);
  assert.equal(missed[0].id, 'v-missed');
});
