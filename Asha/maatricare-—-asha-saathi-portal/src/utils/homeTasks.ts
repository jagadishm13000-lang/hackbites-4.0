import { FollowUpPriority, PatientRecord, ScheduledVisit } from '../types/portal';

export interface AshaTodayTask {
  id: string;
  sourceKind: 'scheduled_visit' | 'follow_up_task';
  sourceId: string;
  patientId: string;
  householdCode: string;
  patientDisplayName: string;
  scheduledTime: string;
  villageCluster: string;
  priority: FollowUpPriority;
  priorityCategory: ScheduledVisit['category'];
  description: string;
  status: 'Pending' | 'Completed' | 'Missed' | 'Rescheduled';
  scheduledVisit?: ScheduledVisit;
}

const PRIORITY_WEIGHT: Record<FollowUpPriority, number> = {
  urgent: 0,
  follow_up: 1,
  routine: 2,
};

/**
 * Builds today's chronological task list for the ASHA Home dashboard from:
 * 1) Scheduled home visits for `todayStr` (excluding cancelled)
 * 2) Pending follow-up tasks due on or before `todayStr` when not already paired with a visit today
 * Sorted chronologically by scheduled time, then urgency.
 */
export function buildTodayTasks(
  scheduledVisits: ScheduledVisit[],
  patients: PatientRecord[],
  todayStr: string,
  isAuthorizedUnlocked: boolean
): AshaTodayTask[] {
  const patientMap = new Map(patients.map((p) => [p.id, p]));
  const tasks: AshaTodayTask[] = [];
  const patientsWithVisitToday = new Set<string>();

  for (const visit of scheduledVisits) {
    if (visit.scheduledDate !== todayStr || visit.status === 'Cancelled') {
      continue;
    }
    patientsWithVisitToday.add(visit.patientId);
    const patient = patientMap.get(visit.patientId);
    const displayName =
      isAuthorizedUnlocked && patient?.fullName
        ? patient.fullName
        : patient?.pseudonym || visit.patientAlias;

    const priority: FollowUpPriority =
      visit.category === 'Urgent'
        ? 'urgent'
        : visit.category === 'Follow-up'
        ? 'follow_up'
        : 'routine';

    const status: AshaTodayTask['status'] =
      visit.status === 'Completed'
        ? 'Completed'
        : visit.status === 'Missed'
        ? 'Missed'
        : visit.status === 'Rescheduled'
        ? 'Rescheduled'
        : 'Pending';

    tasks.push({
      id: `task-visit-${visit.id}`,
      sourceKind: 'scheduled_visit',
      sourceId: visit.id,
      patientId: visit.patientId,
      householdCode: visit.householdCode,
      patientDisplayName: displayName,
      scheduledTime: visit.scheduledTime,
      villageCluster: visit.villageCluster,
      priority,
      priorityCategory: visit.category,
      description: visit.purpose,
      status,
      scheduledVisit: visit,
    });
  }

  for (const patient of patients) {
    const displayName = isAuthorizedUnlocked ? patient.fullName : patient.pseudonym;
    for (const fu of patient.pendingFollowUps) {
      if (fu.dueDate !== todayStr && fu.dueDate > todayStr) continue;
      // Avoid duplicating if already completed & archived on prior days, or keep today's tasks visible
      if (fu.dueDate < todayStr && fu.completed) continue;
      // Only include follow-ups due today (or overdue open ones) that aren't redundant with an active today visit unless overdue
      if (patientsWithVisitToday.has(patient.id) && fu.dueDate === todayStr) continue;

      tasks.push({
        id: `task-fu-${fu.id}`,
        sourceKind: 'follow_up_task',
        sourceId: fu.id,
        patientId: patient.id,
        householdCode: patient.householdCode,
        patientDisplayName: displayName,
        scheduledTime: fu.dueDate < todayStr ? 'Overdue' : '16:30',
        villageCluster: patient.villageCluster,
        priority: fu.priority,
        priorityCategory:
          fu.priority === 'urgent' ? 'Urgent' : fu.priority === 'follow_up' ? 'Follow-up' : 'Routine',
        description: fu.title,
        status: fu.completed ? 'Completed' : 'Pending',
      });
    }
  }

  return tasks.sort((a, b) => {
    // Pending tasks before Completed tasks on the home action list
    const aDone = a.status === 'Completed' ? 1 : 0;
    const bDone = b.status === 'Completed' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    if (a.scheduledTime !== b.scheduledTime) {
      if (a.scheduledTime === 'Overdue') return -1;
      if (b.scheduledTime === 'Overdue') return 1;
      return a.scheduledTime.localeCompare(b.scheduledTime);
    }
    return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
  });
}
