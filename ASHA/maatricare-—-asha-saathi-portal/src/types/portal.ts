export type Language = 'en' | 'kn';

export type FollowUpPriority = 'urgent' | 'follow_up' | 'routine';
export type ObstetricRiskLevel = 'high' | 'moderate' | 'low';
export type MentalWellnessTier = 'safety_alert' | 'elevated' | 'watch' | 'normal' | 'unscreened';
export type AdminFollowUpStatus = 'overdue' | 'due_today' | 'referral_pending' | 'on_track';

export interface JourneyMilestone {
  id: string;
  label: string;
  stage: string;
  targetDate: string;
  status: 'completed' | 'current' | 'upcoming' | 'missed';
  notes?: string;
}

export interface VisitChecklistItem {
  id: string;
  labelEn: string;
  labelKn: string;
  completed: boolean;
  isCustom?: boolean;
}

export interface VisitRecord {
  id: string;
  patientId: string;
  date: string;
  type: 'Routine ANC' | 'Urgent Follow-up' | 'Postpartum Check' | 'Mental Wellness Check';
  status: 'Completed' | 'Missed' | 'Rescheduled';
  bloodPressure?: string;
  hemoglobin?: string;
  weightKg?: number;
  notes: string;
  questionsOrConcerns?: string;
  referralRequired?: boolean;
  checklistResponses?: VisitChecklistItem[];
  recordedBy: string;
  syncStatus: 'synced' | 'offline_draft' | 'conflict' | 'failed';
  createdAt: string;
}

export interface EpdsScreeningRecord {
  id: string;
  patientId: string;
  date: string;
  answers: number[];
  itemScores: number[];
  totalScore: number;
  q10Score: number;
  safetyAlertTriggered: boolean;
  riskTier: 'low' | 'moderate' | 'elevated' | 'safety_alert';
  recommendedFollowUp: string;
  followUpDate: string;
  referralCreatedId?: string;
  administeredBy: string;
  notes?: string;
}

export interface PendingFollowUpTask {
  id: string;
  title: string;
  category: 'Obstetric' | 'Mental Wellness' | 'Nutrition' | 'Immunization' | 'Referral';
  dueDate: string;
  priority: FollowUpPriority;
  completed: boolean;
}

export type EscalationStatus = 'Pending' | 'Reviewed' | 'Resolved';

export interface EscalationHistoryEntry {
  id: string;
  date: string;
  status: EscalationStatus;
  note: string;
  actor: string;
}

export interface EscalationRecord {
  id: string;
  patientId: string;
  householdCode: string;
  patientAlias: string;
  reason: string;
  referralDate: string;
  priority: 'Urgent' | 'High' | 'Standard';
  facility: string;
  responsibleClinician?: string;
  status: EscalationStatus;
  followUpNotes: string;
  history: EscalationHistoryEntry[];
}

export type NotificationDeliveryStatus =
  | 'Not Sent'
  | 'Preview Confirmed (Manual Send)'
  | 'In-App Queued';

export interface VisitNotificationRecord {
  status: NotificationDeliveryStatus;
  channel: 'In-App' | 'Manual SMS' | 'WhatsApp (Unconfigured)';
  consentConfirmed: boolean;
  preparedAt?: string;
  messageEn: string;
  messageKn: string;
}

export interface ScheduledVisit {
  id: string;
  patientId: string;
  householdCode: string;
  patientAlias: string;
  scheduledDate: string;
  scheduledTime: string;
  category: 'Urgent' | 'Follow-up' | 'Routine';
  status: 'Scheduled' | 'Completed' | 'Missed' | 'Rescheduled' | 'Cancelled';
  purpose: string;
  notes?: string;
  patientAvailability: string;
  villageCluster: string;
  distanceKm: number | null;
  hasReliableLocation: boolean;
  assignedAshaId?: string;
  assignedAshaName?: string;
  notification?: VisitNotificationRecord;
  suggestedEarlierDate?: string;
  suggestedEarlierTime?: string;
  suggestionReason?: string;
  suggestionDismissed?: boolean;
  visitOrderIndex?: number;
}

export type BenefitDistributionStatus = 'Received' | 'Partial' | 'Not Received';

export interface BenefitSchemeItem {
  id: string;
  nameEn: string;
  nameKn: string;
  unitEn: string;
  unitKn: string;
  defaultQuantity: number;
  frequencyEn: string;
  frequencyKn: string;
  applicablePhases: ('Antenatal' | 'Postpartum')[];
  schemeReference: string;
}

export interface BenefitAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  previousStatus?: BenefitDistributionStatus;
  previousReceivedQuantity?: number;
  newStatus: BenefitDistributionStatus;
  newReceivedQuantity: number;
  reason: string;
}

export interface BenefitDistributionRecord {
  id: string;
  patientId: string;
  householdCode: string;
  patientAlias: string;
  schemeItemId: string;
  itemNameEn: string;
  itemNameKn: string;
  unitEn: string;
  eligibleQuantity: number;
  receivedQuantity: number;
  distributionDate: string;
  dueDate?: string;
  status: BenefitDistributionStatus;
  remarks: string;
  verificationMethod: string;
  recordedBy: string;
  syncStatus: 'synced' | 'offline_draft' | 'conflict' | 'failed';
  auditHistory: BenefitAuditEntry[];
}

export interface PatientRecord {
  id: string;
  sharedPatientId?: string; // Interoperable MaatriCare platform ID for Women's Module integration
  householdCode: string;
  pseudonym: string;
  firstName: string;
  fullName: string;
  age: number;
  phone: string;
  guardianName: string;
  addressDetail: string;
  villageCluster: string;
  distanceKm: number | null;
  hasReliableLocation: boolean;
  registrationDate?: string;
  assignedAshaId?: string;
  assignedAshaName?: string;
  pregnancyStage: string;
  phase: 'Antenatal' | 'Postpartum';
  gestationWeeksOrPostpartumDays: number;
  lmpOrDeliveryDate: string;
  eddOrNextMilestoneDate: string;
  lastVisitDate: string;
  nextScheduledVisit: string;
  homeAvailability: string;
  availabilityDays: string[];
  followUpPriority: FollowUpPriority;
  obstetricRisk: ObstetricRiskLevel;
  obstetricNotes: string;
  adminStatus: AdminFollowUpStatus;
  updatedAt: string;
  journeyTimeline: JourneyMilestone[];
  visitHistory: VisitRecord[];
  epdsHistory: EpdsScreeningRecord[];
  pendingFollowUps: PendingFollowUpTask[];
}

export interface PortalNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  category: 'Safety Alert' | 'Urgent Visit' | 'Escalation' | 'Sync' | 'Benefit';
  read: boolean;
  targetView?:
    | 'home'
    | 'beneficiaries'
    | 'dashboard'
    | 'patient'
    | 'calendar'
    | 'benefits'
    | 'escalations'
    | 'reports'
    | 'sync';
  targetPatientId?: string;
}

export interface OfflineDraft {
  id: string;
  idempotencyKey?: string;
  kind:
    | 'visit_log'
    | 'patient_update'
    | 'epds_screening'
    | 'patient_registration'
    | 'benefit_distribution'
    | 'checklist_completion'
    | 'followup_task';
  patientId: string;
  householdCode: string;
  summary: string;
  payload: Record<string, unknown>;
  baseUpdatedAt: string;
  createdAt: string;
  status: 'queued' | 'syncing' | 'conflict' | 'failed';
  errorReason?: string;
  serverRecordSnapshot?: {
    updatedAt: string;
    summary: string;
    obstetricNotes?: string;
    lastVisitDate?: string;
    nextScheduledVisit?: string;
  };
}

export interface PortalSettings {
  sidebarCollapsed: boolean;
  defaultCalendarView: 'monthly' | 'weekly' | 'daily';
  includeNutritionStepInChecklist: boolean;
  includeReferralStepInChecklist: boolean;
}

export type InfoCategory = 'Nutrition' | 'Financial Benefits' | 'Immunization' | 'Emergency Contacts';

export interface GovernmentInfoCard {
  id: string;
  category: InfoCategory;
  title: string;
  titleKn?: string;
  simpleExplanation: string;
  simpleExplanationKn?: string;
  eligibility: string;
  eligibilityKn?: string;
  benefits: string;
  benefitsKn?: string;
  officialSource: string;
  lastVerifiedDate: string;
  helplineNumber?: string;
}
