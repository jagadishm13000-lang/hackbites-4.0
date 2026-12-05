import {
  BenefitDistributionRecord,
  EpdsScreeningRecord,
  EscalationRecord,
  OfflineDraft,
  PatientRecord,
  ScheduledVisit,
  VisitNotificationRecord,
  VisitRecord,
} from '../types/portal';

/**
 * MaatriCare Platform Integration Contracts
 * Decouples ASHA Saathi frontend components from backend storage so the
 * Women's Healthcare Module and ASHA Worker Module can share a unified API layer.
 */

export interface UserAuthRecord {
  userId: string;
  role: 'asha_worker' | 'medical_officer' | 'beneficiary';
  workerCode?: string;
  assignedArea?: string;
  displayName: string;
}

export interface ApiContractEndpoint {
  group:
    | '/api/auth'
    | '/api/patients'
    | '/api/pregnancy'
    | '/api/visits'
    | '/api/benefits'
    | '/api/referrals'
    | '/api/notifications'
    | '/api/sync';
  purpose: string;
  sharedKey: string;
  status: 'Client Contract Ready · Pending Shared Backend';
}

export const MAATRICARE_API_CONTRACTS: ApiContractEndpoint[] = [
  {
    group: '/api/auth',
    purpose: 'Role-based worker/beneficiary authentication, separated from patient clinical records',
    sharedKey: 'userId + role',
    status: 'Client Contract Ready · Pending Shared Backend',
  },
  {
    group: '/api/patients',
    purpose: 'Unified beneficiary registration & deduplication across Women & ASHA modules',
    sharedKey: 'sharedPatientId + householdCode',
    status: 'Client Contract Ready · Pending Shared Backend',
  },
  {
    group: '/api/pregnancy',
    purpose: 'Antenatal/postpartum stage, EDD, vitals updates, and journey milestones',
    sharedKey: 'sharedPatientId',
    status: 'Client Contract Ready · Pending Shared Backend',
  },
  {
    group: '/api/visits',
    purpose: 'Home visit logs, scheduled visits, and manual reschedule approvals',
    sharedKey: 'visitId + sharedPatientId',
    status: 'Client Contract Ready · Pending Shared Backend',
  },
  {
    group: '/api/benefits',
    purpose: 'Government nutritional & scheme benefit distribution + audit history',
    sharedKey: 'distributionId + householdCode',
    status: 'Client Contract Ready · Pending Shared Backend',
  },
  {
    group: '/api/referrals',
    purpose: 'EPDS & obstetric escalations across PHC, CHC, and District Hospital',
    sharedKey: 'escalationId + sharedPatientId',
    status: 'Client Contract Ready · Pending Shared Backend',
  },
  {
    group: '/api/notifications',
    purpose: 'Consent-verified household visit reminders (SMS / WhatsApp provider / In-App)',
    sharedKey: 'visitId + householdCode',
    status: 'Client Contract Ready · Pending Shared Backend',
  },
  {
    group: '/api/sync',
    purpose: 'Idempotent offline draft upload and optimistic timestamp conflict detection',
    sharedKey: 'idempotencyKey + baseUpdatedAt',
    status: 'Client Contract Ready · Pending Shared Backend',
  },
];

export interface MaatriCareApiService {
  auth: {
    signInWorker(workerId: string, pin: string): Promise<UserAuthRecord>;
  };
  patients: {
    list(): Promise<PatientRecord[]>;
    upsert(patient: PatientRecord): Promise<PatientRecord>;
  };
  pregnancy: {
    appendScreening(patientId: string, screening: EpdsScreeningRecord): Promise<void>;
  };
  visits: {
    listScheduled(): Promise<ScheduledVisit[]>;
    logCompleted(visit: VisitRecord): Promise<VisitRecord>;
  };
  benefits: {
    listDistributions(): Promise<BenefitDistributionRecord[]>;
    saveDistribution(record: BenefitDistributionRecord): Promise<BenefitDistributionRecord>;
  };
  referrals: {
    listEscalations(): Promise<EscalationRecord[]>;
    upsertEscalation(record: EscalationRecord): Promise<EscalationRecord>;
  };
  notifications: {
    recordHouseholdNotification(visitId: string, notification: VisitNotificationRecord): Promise<void>;
  };
  sync: {
    pushDrafts(drafts: OfflineDraft[]): Promise<{ syncedIds: string[]; conflictIds: string[] }>;
  };
}

/**
 * Generates deterministic deduplication identifier shared across MaatriCare modules
 * to prevent duplicate patient records when Women's Healthcare & ASHA modules integrate.
 */
export function buildSharedPatientIdentifier(householdCode: string, phone: string): string {
  const cleanHh = householdCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const phoneTail = phone.replace(/\D/g, '').slice(-4) || '0000';
  return `MC-${cleanHh}-${phoneTail}`;
}
