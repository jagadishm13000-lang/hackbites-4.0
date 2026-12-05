import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Home,
  Lock,
  LogOut,
  Menu,
  PackageCheck,
  RefreshCw,
  Settings as SettingsIcon,
  Unlock,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ASHA_PROFILE,
  DEMO_TODAY,
  INITIAL_BENEFIT_DISTRIBUTIONS,
  INITIAL_ESCALATIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_OFFLINE_DRAFTS,
  INITIAL_PATIENTS,
  INITIAL_SCHEDULED_VISITS,
} from './data/seedData';
import {
  BenefitDistributionRecord,
  EpdsScreeningRecord,
  EscalationRecord,
  EscalationStatus,
  OfflineDraft,
  PatientRecord,
  PendingFollowUpTask,
  PortalNotification,
  PortalSettings,
  ScheduledVisit,
  VisitNotificationRecord,
  VisitRecord,
} from './types/portal';
import { AshaHome, QuickActionKind } from './components/AshaHome';
import { PriorityDashboard } from './components/PriorityDashboard';
import { PatientProfile } from './components/PatientProfile';
import { EpdsWorkflow } from './components/EpdsWorkflow';
import { SmartCalendar } from './components/SmartCalendar';
import { BenefitTracker } from './components/BenefitTracker';
import { EscalationsView } from './components/EscalationsView';
import { GovernmentInfoCentre } from './components/GovernmentInfoCentre';
import { ReportsView } from './components/ReportsView';
import { HelpSupportView } from './components/HelpSupportView';
import { SettingsView } from './components/SettingsView';
import { VisitChecklistModal } from './components/VisitChecklistModal';
import { AshaLoginScreen } from './components/AshaLoginScreen';
import {
  AddFollowUpModal,
  AuthUnlockModal,
  NotificationsDrawer,
  RegisterPatientModal,
  SyncConflictDrawer,
} from './components/Modals';
import {
  RescheduleVisitModal,
  ScheduleEditVisitModal,
} from './components/CalendarModals';
import { AshaTodayTask } from './utils/homeTasks';
import {
  approveSuggestedReschedule,
  dismissSuggestedReschedule,
} from './utils/scheduling';
import {
  ConflictResolutionStrategy,
  processOfflineSyncQueue,
  resolveSyncConflict,
} from './utils/sync';
import {
  loadStateFromOfflineStore,
  loadStateSyncFallback,
  PersistedPortalState,
  saveStateToOfflineStore,
} from './utils/offlineDb';
import { useLanguage } from './i18n/LanguageContext';

type ActiveView =
  | 'home'
  | 'beneficiaries'
  | 'dashboard'
  | 'patients'
  | 'calendar'
  | 'benefits'
  | 'escalations'
  | 'info'
  | 'reports'
  | 'help'
  | 'settings'
  | 'patient_profile'
  | 'epds';

const DEFAULT_SETTINGS: PortalSettings = {
  sidebarCollapsed: false,
  defaultCalendarView: 'monthly',
  includeNutritionStepInChecklist: true,
  includeReferralStepInChecklist: true,
};

function getSeedState(): PersistedPortalState {
  const cached = loadStateSyncFallback();
  if (cached) {
    return {
      ...cached,
      benefitDistributions: cached.benefitDistributions || INITIAL_BENEFIT_DISTRIBUTIONS,
      lastSuccessfulSyncAt: cached.lastSuccessfulSyncAt ?? null,
      settings: { ...DEFAULT_SETTINGS, ...(cached.settings || {}) },
    };
  }
  return {
    patients: INITIAL_PATIENTS,
    scheduledVisits: INITIAL_SCHEDULED_VISITS,
    escalations: INITIAL_ESCALATIONS,
    notifications: INITIAL_NOTIFICATIONS,
    offlineDrafts: INITIAL_OFFLINE_DRAFTS,
    benefitDistributions: INITIAL_BENEFIT_DISTRIBUTIONS,
    lastSuccessfulSyncAt: '2026-12-05T08:00:00.000Z',
    settings: DEFAULT_SETTINGS,
  };
}

export default function App() {
  const { lang, setLang, t } = useLanguage();
  const initial = useMemo(() => getSeedState(), []);

  const [patients, setPatients] = useState<PatientRecord[]>(initial.patients);
  const [scheduledVisits, setScheduledVisits] = useState<ScheduledVisit[]>(initial.scheduledVisits);
  const [escalations, setEscalations] = useState<EscalationRecord[]>(initial.escalations);
  const [notifications, setNotifications] = useState<PortalNotification[]>(initial.notifications);
  const [offlineDrafts, setOfflineDrafts] = useState<OfflineDraft[]>(initial.offlineDrafts);
  const [benefitDistributions, setBenefitDistributions] = useState<BenefitDistributionRecord[]>(
    initial.benefitDistributions
  );
  const [lastSuccessfulSyncAt, setLastSuccessfulSyncAt] = useState<string | null>(
    initial.lastSuccessfulSyncAt
  );
  const [settings, setSettings] = useState<PortalSettings>(
    initial.settings || DEFAULT_SETTINGS
  );

  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [selectedPatientId, setSelectedPatientId] = useState<string>(initial.patients[0]?.id || '');
  const [benefitPreselectPatientId, setBenefitPreselectPatientId] = useState<string | undefined>(
    undefined
  );
  const [isSignedIn, setIsSignedIn] = useState(true);
  const [isAuthorizedUnlocked, setIsAuthorizedUnlocked] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Modals & Drawers
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showAddFollowUpModal, setShowAddFollowUpModal] = useState(false);
  const [showHomeScheduleModal, setShowHomeScheduleModal] = useState(false);
  const [homeRescheduleTarget, setHomeRescheduleTarget] = useState<ScheduledVisit | null>(null);
  const [checklistTarget, setChecklistTarget] = useState<{
    patient: PatientRecord;
    scheduledVisitId?: string;
    initialPurpose?: string;
  } | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showSyncDrawer, setShowSyncDrawer] = useState(false);
  const [showNotificationsDrawer, setShowNotificationsDrawer] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const hydratedRef = useRef(false);

  // Hydrate asynchronously from IndexedDB on initial mount
  useEffect(() => {
    let active = true;
    loadStateFromOfflineStore().then((stored) => {
      if (!active) return;
      hydratedRef.current = true;
      if (stored && Array.isArray(stored.patients) && stored.patients.length > 0) {
        setPatients(stored.patients);
        setScheduledVisits(stored.scheduledVisits || INITIAL_SCHEDULED_VISITS);
        setEscalations(stored.escalations || INITIAL_ESCALATIONS);
        setNotifications(stored.notifications || INITIAL_NOTIFICATIONS);
        setOfflineDrafts(stored.offlineDrafts || []);
        setBenefitDistributions(stored.benefitDistributions || INITIAL_BENEFIT_DISTRIBUTIONS);
        setLastSuccessfulSyncAt(stored.lastSuccessfulSyncAt ?? null);
        if (stored.settings) {
          setSettings({ ...DEFAULT_SETTINGS, ...stored.settings });
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist changes to IndexedDB + localStorage mirror
  useEffect(() => {
    saveStateToOfflineStore({
      patients,
      scheduledVisits,
      escalations,
      notifications,
      offlineDrafts,
      benefitDistributions,
      lastSuccessfulSyncAt,
      settings,
    });
  }, [
    patients,
    scheduledVisits,
    escalations,
    notifications,
    offlineDrafts,
    benefitDistributions,
    lastSuccessfulSyncAt,
    settings,
  ]);

  // Listen to real browser connectivity changes
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) || patients[0],
    [patients, selectedPatientId]
  );

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const openEscalationCount = useMemo(
    () => escalations.filter((e) => e.status !== 'Resolved').length,
    [escalations]
  );

  const pendingBenefitCount = useMemo(
    () => benefitDistributions.filter((b) => b.status !== 'Received').length,
    [benefitDistributions]
  );

  const conflictDraftCount = useMemo(
    () => offlineDrafts.filter((d) => d.status === 'conflict' || d.status === 'failed').length,
    [offlineDrafts]
  );

  const notifyBanner = (message: string) => {
    setStatusBanner(message);
    setTimeout(() => {
      setStatusBanner((cur) => (cur === message ? null : cur));
    }, 4500);
  };

  const navigateTo = (view: ActiveView) => {
    if (view === 'benefits') setBenefitPreselectPatientId(undefined);
    setActiveView(view);
    setMobileDrawerOpen(false);
  };

  const handleUpdateSettings = (patch: Partial<PortalSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  /* Patient & Clinical Handlers */
  const handleSelectPatient = (patientId: string) => {
    setSelectedPatientId(patientId);
    setActiveView('patient_profile');
    setMobileDrawerOpen(false);
  };

  const handleStartEpds = (patient: PatientRecord) => {
    setSelectedPatientId(patient.id);
    setActiveView('epds');
  };

  const handleRegisterPatient = (newPatient: PatientRecord) => {
    if (isOnline) {
      setPatients((prev) => [newPatient, ...prev]);
      notifyBanner(`Registered ${newPatient.householdCode} (${newPatient.pseudonym}).`);
    } else {
      const draft: OfflineDraft = {
        id: `draft-reg-${Date.now()}`,
        idempotencyKey: `reg-${newPatient.householdCode}-${Date.now()}`,
        kind: 'patient_registration',
        patientId: newPatient.id,
        householdCode: newPatient.householdCode,
        summary: `Offline patient registration: ${newPatient.pseudonym}`,
        baseUpdatedAt: newPatient.updatedAt,
        createdAt: new Date().toISOString(),
        status: 'queued',
        payload: { patient: newPatient },
      };
      setPatients((prev) => [newPatient, ...prev]);
      setOfflineDrafts((prev) => [draft, ...prev]);
      notifyBanner(`Saved ${newPatient.householdCode} locally while offline. Queued for sync.`);
    }
  };

  const handleSaveChecklistVisit = ({
    patientId,
    scheduledVisitId,
    visitRecord,
    nextScheduledVisit,
    saveAsOfflineDraft,
    createFollowUpReferral,
  }: {
    patientId: string;
    scheduledVisitId?: string;
    visitRecord: VisitRecord;
    nextScheduledVisit: string;
    saveAsOfflineDraft: boolean;
    createFollowUpReferral?: boolean;
  }) => {
    const targetPatient = patients.find((p) => p.id === patientId);
    if (!targetPatient) return;

    if (saveAsOfflineDraft) {
      const draft: OfflineDraft = {
        id: `draft-chk-${Date.now()}`,
        idempotencyKey: `chk-${visitRecord.id}`,
        kind: 'checklist_completion',
        patientId,
        householdCode: targetPatient.householdCode,
        summary: `Offline visit checklist: ${visitRecord.type} · ${visitRecord.notes.slice(0, 50)}`,
        baseUpdatedAt: targetPatient.updatedAt,
        createdAt: new Date().toISOString(),
        status: 'queued',
        payload: {
          visitRecord,
          nextScheduledVisit,
        },
      };
      setOfflineDrafts((prev) => [draft, ...prev]);
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patientId
            ? {
                ...p,
                visitHistory: [visitRecord, ...p.visitHistory],
              }
            : p
        )
      );
      notifyBanner(`Offline visit & checklist draft saved locally for ${targetPatient.householdCode}.`);
    } else {
      const nowIso = new Date().toISOString();
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patientId
            ? {
                ...p,
                lastVisitDate: visitRecord.date,
                nextScheduledVisit,
                adminStatus: createFollowUpReferral ? 'referral_pending' : 'on_track',
                updatedAt: nowIso,
                visitHistory: [visitRecord, ...p.visitHistory],
              }
            : p
        )
      );
      setLastSuccessfulSyncAt(nowIso);
      notifyBanner(`Visit checklist saved and synced for ${targetPatient.householdCode}.`);
    }

    if (scheduledVisitId) {
      setScheduledVisits((prev) =>
        prev.map((v) => (v.id === scheduledVisitId ? { ...v, status: 'Completed' } : v))
      );
    }

    if (createFollowUpReferral) {
      const newEsc: EscalationRecord = {
        id: `esc-${Date.now()}`,
        patientId: targetPatient.id,
        householdCode: targetPatient.householdCode,
        patientAlias: targetPatient.pseudonym,
        reason: `Flagged during ASHA home visit checklist (${visitRecord.type})`,
        referralDate: DEMO_TODAY,
        priority: 'High',
        facility: 'PHC Kalyanpur · Antenatal High-Risk Clinic',
        responsibleClinician: 'Dr. Meenakshi Rao (OB-GYN / MO)',
        status: 'Pending',
        followUpNotes: visitRecord.notes,
        history: [
          {
            id: `eh-${Date.now()}`,
            date: `${DEMO_TODAY} Created`,
            status: 'Pending',
            note: visitRecord.notes,
            actor: `${ASHA_PROFILE.name} (ASHA)`,
          },
        ],
      };
      setEscalations((prev) => [newEsc, ...prev]);
    }
  };

  const handleSaveFollowUp = ({
    patientId,
    task,
    saveAsOfflineDraft,
  }: {
    patientId: string;
    task: PendingFollowUpTask;
    saveAsOfflineDraft: boolean;
  }) => {
    const targetPatient = patients.find((p) => p.id === patientId);
    if (!targetPatient) return;

    if (saveAsOfflineDraft) {
      const draft: OfflineDraft = {
        id: `draft-fu-${Date.now()}`,
        idempotencyKey: `fu-${task.id}`,
        kind: 'followup_task',
        patientId,
        householdCode: targetPatient.householdCode,
        summary: `Offline follow-up task: ${task.title.slice(0, 60)}`,
        baseUpdatedAt: targetPatient.updatedAt,
        createdAt: new Date().toISOString(),
        status: 'queued',
        payload: { followUpTask: task },
      };
      setOfflineDrafts((prev) => [draft, ...prev]);
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patientId
            ? { ...p, pendingFollowUps: [task, ...p.pendingFollowUps] }
            : p
        )
      );
      notifyBanner(`${t('followUpSavedOffline')} (${targetPatient.householdCode})`);
    } else {
      const nowIso = new Date().toISOString();
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patientId
            ? {
                ...p,
                updatedAt: nowIso,
                pendingFollowUps: [task, ...p.pendingFollowUps],
              }
            : p
        )
      );
      setLastSuccessfulSyncAt(nowIso);
      notifyBanner(`${t('followUpSavedOnline')} (${targetPatient.householdCode})`);
    }
  };

  const handleUpdatePatient = (patientId: string, patch: Partial<PatientRecord>) => {
    const target = patients.find((p) => p.id === patientId);
    if (!target) return;

    if (!isOnline) {
      const draft: OfflineDraft = {
        id: `draft-upd-${Date.now()}`,
        idempotencyKey: `upd-${patientId}-${Date.now()}`,
        kind: 'patient_update',
        patientId,
        householdCode: target.householdCode,
        summary: `Offline profile update for ${target.householdCode}`,
        baseUpdatedAt: target.updatedAt,
        createdAt: new Date().toISOString(),
        status: 'queued',
        payload: patch as Record<string, unknown>,
      };
      setOfflineDrafts((prev) => [draft, ...prev]);
      setPatients((prev) => prev.map((p) => (p.id === patientId ? { ...p, ...patch } : p)));
      notifyBanner(`Profile update saved locally as offline draft for ${target.householdCode}.`);
      return;
    }

    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
      )
    );
    notifyBanner(`Updated profile for ${target.householdCode}.`);
  };

  const handleToggleFollowUp = (patientId: string, followUpId: string) => {
    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId
          ? {
              ...p,
              pendingFollowUps: p.pendingFollowUps.map((tItem) =>
                tItem.id === followUpId ? { ...tItem, completed: !tItem.completed } : tItem
              ),
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );
  };

  const handleCompleteEpds = ({
    patientId,
    screening,
    newFollowUpTask,
    escalationToCreate,
  }: {
    patientId: string;
    screening: EpdsScreeningRecord;
    newFollowUpTask: PendingFollowUpTask;
    escalationToCreate?: Omit<EscalationRecord, 'id' | 'history'>;
  }) => {
    let createdEscId: string | undefined;

    if (escalationToCreate) {
      createdEscId = `esc-${Date.now()}`;
      const newEsc: EscalationRecord = {
        ...escalationToCreate,
        responsibleClinician:
          escalationToCreate.responsibleClinician || 'Tele-MANAS / PHC Medical Officer',
        id: createdEscId,
        history: [
          {
            id: `eh-${Date.now()}`,
            date: `${DEMO_TODAY} 10:00`,
            status: 'Pending',
            note: escalationToCreate.followUpNotes,
            actor: `${ASHA_PROFILE.name} (ASHA)`,
          },
        ],
      };
      setEscalations((prev) => [newEsc, ...prev]);

      if (screening.safetyAlertTriggered) {
        const alertNotif: PortalNotification = {
          id: `not-${Date.now()}`,
          title: `EPDS Q10 Safety Alert · ${escalationToCreate.householdCode}`,
          message: `Immediate escalation created for ${escalationToCreate.facility}. Follow up within 24 hours.`,
          timestamp: `${DEMO_TODAY} Now`,
          category: 'Safety Alert',
          read: false,
          targetView: 'escalations',
          targetPatientId: patientId,
        };
        setNotifications((prev) => [alertNotif, ...prev]);
      }
    }

    const finalScreening: EpdsScreeningRecord = {
      ...screening,
      referralCreatedId: createdEscId,
    };

    setPatients((prev) =>
      prev.map((p) => {
        if (p.id !== patientId) return p;
        const nextPriority =
          screening.safetyAlertTriggered || screening.totalScore >= 13
            ? 'urgent'
            : screening.totalScore >= 10 && p.followUpPriority === 'routine'
            ? 'follow_up'
            : p.followUpPriority;

        return {
          ...p,
          followUpPriority: nextPriority,
          adminStatus: createdEscId ? 'referral_pending' : p.adminStatus,
          updatedAt: new Date().toISOString(),
          epdsHistory: [finalScreening, ...p.epdsHistory],
          pendingFollowUps: [newFollowUpTask, ...p.pendingFollowUps],
        };
      })
    );

    setActiveView('patient_profile');
    notifyBanner(
      createdEscId
        ? `EPDS saved (${screening.totalScore}/30) and Pending Escalation created.`
        : `EPDS screening saved (${screening.totalScore}/30) with follow-up reminder.`
    );
  };

  /* Home Task Action Handlers */
  const handleStartHomeTaskVisit = (task: AshaTodayTask) => {
    const patient = patients.find((p) => p.id === task.patientId);
    if (!patient) return;
    setChecklistTarget({
      patient,
      scheduledVisitId: task.sourceKind === 'scheduled_visit' ? task.sourceId : undefined,
      initialPurpose: task.description,
    });
  };

  const handleCompleteHomeTask = (task: AshaTodayTask) => {
    if (task.sourceKind === 'scheduled_visit') {
      handleUpdateVisitStatus(task.sourceId, 'Completed');
      setPatients((prev) =>
        prev.map((p) =>
          p.id === task.patientId ? { ...p, lastVisitDate: DEMO_TODAY, adminStatus: 'on_track' } : p
        )
      );
    } else {
      handleToggleFollowUp(task.patientId, task.sourceId);
      notifyBanner(`Follow-up task completed for ${task.householdCode}.`);
    }
  };

  const handleQuickAction = (action: QuickActionKind) => {
    if (action === 'register') {
      setShowRegisterModal(true);
    } else if (action === 'schedule') {
      setShowHomeScheduleModal(true);
    } else if (action === 'benefit') {
      setBenefitPreselectPatientId(undefined);
      setActiveView('benefits');
    } else if (action === 'followup') {
      setShowAddFollowUpModal(true);
    } else if (action === 'referral') {
      setActiveView('escalations');
    }
  };

  /* Benefit Distribution Handlers */
  const handleRecordBenefitDistribution = (
    record: BenefitDistributionRecord,
    saveAsOfflineDraft: boolean
  ) => {
    setBenefitDistributions((prev) => [record, ...prev]);
    if (saveAsOfflineDraft) {
      const targetPatient = patients.find((p) => p.id === record.patientId);
      const draft: OfflineDraft = {
        id: `draft-ben-${Date.now()}`,
        idempotencyKey: record.id,
        kind: 'benefit_distribution',
        patientId: record.patientId,
        householdCode: record.householdCode,
        summary: `Offline benefit entry: ${record.itemNameEn} (${record.receivedQuantity}/${record.eligibleQuantity})`,
        baseUpdatedAt: targetPatient?.updatedAt || new Date().toISOString(),
        createdAt: new Date().toISOString(),
        status: 'queued',
        payload: { distributionRecord: record },
      };
      setOfflineDrafts((prev) => [draft, ...prev]);
      notifyBanner(`Benefit entry saved locally offline for ${record.householdCode}.`);
    } else {
      setLastSuccessfulSyncAt(new Date().toISOString());
      notifyBanner(`Recorded benefit distribution for ${record.householdCode}.`);
    }
  };

  const handleCorrectBenefitDistribution = (updatedRecord: BenefitDistributionRecord) => {
    setBenefitDistributions((prev) =>
      prev.map((b) => (b.id === updatedRecord.id ? updatedRecord : b))
    );
    notifyBanner(`Updated benefit record (${updatedRecord.householdCode}) with audit log.`);
  };

  /* Calendar & Notification Handlers */
  const handleApproveSuggestion = (visitId: string) => {
    setScheduledVisits((prev) =>
      approveSuggestedReschedule(prev, visitId, patients, DEMO_TODAY)
    );
    notifyBanner('Reschedule approved and calendar updated.');
  };

  const handleDismissSuggestion = (visitId: string) => {
    setScheduledVisits((prev) => dismissSuggestedReschedule(prev, visitId));
  };

  const handleApplyVisitOrder = (orderedIds: string[]) => {
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx + 1]));
    setScheduledVisits((prev) =>
      prev.map((v) =>
        orderMap.has(v.id) ? { ...v, visitOrderIndex: orderMap.get(v.id) } : v
      )
    );
    notifyBanner('Urgency-first proximity visit order applied.');
  };

  const handleUpdateVisitStatus = (visitId: string, status: ScheduledVisit['status']) => {
    const target = scheduledVisits.find((v) => v.id === visitId);
    setScheduledVisits((prev) => prev.map((v) => (v.id === visitId ? { ...v, status } : v)));
    if (status === 'Missed' && target) {
      setNotifications((prev) => [
        {
          id: `not-miss-${Date.now()}`,
          title: `Missed Visit Marked · ${target.householdCode}`,
          message: `${target.patientAlias} missed ${target.scheduledDate} visit. Please reschedule.`,
          timestamp: `${DEMO_TODAY} Now`,
          category: 'Urgent Visit',
          read: false,
          targetView: 'calendar',
        },
        ...prev,
      ]);
      notifyBanner(`Visit for ${target.householdCode} marked as Missed.`);
    } else if (status === 'Completed' && target) {
      notifyBanner(`Visit for ${target.householdCode} marked as Completed.`);
    } else if (status === 'Cancelled' && target) {
      notifyBanner(`Visit for ${target.householdCode} cancelled.`);
    }
  };

  const handleManualReschedule = (visitId: string, newDate: string, newTime: string) => {
    setScheduledVisits((prev) =>
      prev.map((v) =>
        v.id === visitId
          ? {
              ...v,
              scheduledDate: newDate,
              scheduledTime: newTime,
              status: 'Rescheduled',
              suggestedEarlierDate: undefined,
              suggestedEarlierTime: undefined,
              suggestionReason: undefined,
            }
          : v
      )
    );
    notifyBanner(`Visit rescheduled to ${newDate} at ${newTime}.`);
  };

  const handleScheduleVisit = (newVisit: ScheduledVisit) => {
    setScheduledVisits((prev) => [newVisit, ...prev]);
    notifyBanner(`Scheduled home visit for ${newVisit.householdCode} on ${newVisit.scheduledDate}.`);
  };

  const handleEditVisit = (updatedVisit: ScheduledVisit) => {
    setScheduledVisits((prev) =>
      prev.map((v) => (v.id === updatedVisit.id ? updatedVisit : v))
    );
    notifyBanner(`Updated visit details for ${updatedVisit.householdCode} (${updatedVisit.scheduledDate}).`);
  };

  const handleSaveVisitNotification = (
    visitId: string,
    notification: VisitNotificationRecord
  ) => {
    setScheduledVisits((prev) =>
      prev.map((v) => (v.id === visitId ? { ...v, notification } : v))
    );
    notifyBanner(`Household visit notification status: ${notification.status}.`);
  };

  /* Escalation Handlers */
  const handleUpdateEscalation = (
    escalationId: string,
    nextStatus: EscalationStatus,
    note: string
  ) => {
    setEscalations((prev) =>
      prev.map((e) =>
        e.id === escalationId
          ? {
              ...e,
              status: nextStatus,
              followUpNotes: note,
              history: [
                {
                  id: `eh-${Date.now()}`,
                  date: `${DEMO_TODAY} Updated`,
                  status: nextStatus,
                  note,
                  actor: `${ASHA_PROFILE.name} (ASHA)`,
                },
                ...e.history,
              ],
            }
          : e
      )
    );
    notifyBanner(`Escalation updated to ${nextStatus}.`);
  };

  const handleCreateEscalation = (payload: Omit<EscalationRecord, 'id' | 'history'>) => {
    const newEsc: EscalationRecord = {
      ...payload,
      id: `esc-${Date.now()}`,
      history: [
        {
          id: `eh-${Date.now()}`,
          date: `${DEMO_TODAY} Created`,
          status: payload.status,
          note: payload.followUpNotes,
          actor: `${ASHA_PROFILE.name} (ASHA)`,
        },
      ],
    };
    setEscalations((prev) => [newEsc, ...prev]);
    setPatients((prev) =>
      prev.map((p) =>
        p.id === payload.patientId ? { ...p, adminStatus: 'referral_pending' } : p
      )
    );
    notifyBanner(`Created ${payload.priority} referral for ${payload.householdCode}.`);
  };

  /* Offline Sync Handlers */
  const handleSyncNow = (simulateFailureForId?: string) => {
    const nowIso = new Date().toISOString();
    const outcome = processOfflineSyncQueue(offlineDrafts, patients, {
      isOnline,
      simulateNetworkFailureForId: simulateFailureForId,
      nowIso,
      benefitDistributions,
    });
    setPatients(outcome.updatedPatients);
    setBenefitDistributions(outcome.updatedBenefits);
    setOfflineDrafts(outcome.updatedDrafts);

    if (outcome.syncedDraftIds.length > 0) {
      setLastSuccessfulSyncAt(nowIso);
    }

    if (outcome.conflictCount > 0 || outcome.failedCount > 0) {
      notifyBanner(
        `Sync paused for ${outcome.conflictCount} conflict(s) and ${outcome.failedCount} failed draft(s). Review safely.`
      );
    } else if (outcome.syncedDraftIds.length > 0) {
      notifyBanner(`Synchronized ${outcome.syncedDraftIds.length} offline draft(s) cleanly.`);
    }
  };

  const handleResolveConflict = (draftId: string, strategy: ConflictResolutionStrategy) => {
    const draft = offlineDrafts.find((d) => d.id === draftId);
    if (!draft) return;
    const nowIso = new Date().toISOString();
    const updatedPatients = resolveSyncConflict(draft, patients, strategy, nowIso);
    setPatients(updatedPatients);
    setOfflineDrafts((prev) => prev.filter((d) => d.id !== draftId));
    setLastSuccessfulSyncAt(nowIso);
    notifyBanner(`Conflict resolved using "${strategy.replace('_', ' ')}" without silent data loss.`);
  };

  const handleDiscardDraft = (draftId: string) => {
    setOfflineDrafts((prev) => prev.filter((d) => d.id !== draftId));
  };

  const handleOpenNotification = (notif: PortalNotification) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
    );
    setShowNotificationsDrawer(false);
    if (notif.targetView === 'sync') {
      setShowSyncDrawer(true);
    } else if (notif.targetView === 'calendar') {
      setActiveView('calendar');
    } else if (notif.targetView === 'escalations') {
      setActiveView('escalations');
    } else if (notif.targetView === 'benefits') {
      setActiveView('benefits');
    } else if (notif.targetView === 'reports') {
      setActiveView('reports');
    } else if (notif.targetPatientId) {
      setSelectedPatientId(notif.targetPatientId);
      setActiveView('patient_profile');
    }
  };

  // Exact 7 Primary Sidebar Items per Part 1
  const primaryNavItems: {
    id: 'home' | 'beneficiaries' | 'calendar' | 'benefits' | 'escalations' | 'info' | 'reports';
    label: string;
    icon: React.FC<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'home', label: t('navHome'), icon: Home },
    { id: 'beneficiaries', label: t('navPatients'), icon: Users, count: patients.length },
    { id: 'calendar', label: t('navCalendar'), icon: Calendar },
    { id: 'benefits', label: t('navBenefits'), icon: PackageCheck, count: pendingBenefitCount },
    { id: 'escalations', label: t('navEscalations'), icon: AlertTriangle, count: openEscalationCount },
    { id: 'info', label: t('navInfo'), icon: BookOpen },
    { id: 'reports', label: t('navReports'), icon: BarChart3 },
  ];

  const pageTitleMap: Record<ActiveView, string> = {
    home: t('homeTitle'),
    beneficiaries: t('navPatients'),
    dashboard: t('navDashboard'),
    patients: t('navPatients'),
    calendar: t('calendarTitle'),
    benefits: t('benefitsTitle'),
    escalations: t('escalationsTitle'),
    info: t('infoTitle'),
    reports: t('reportsTitle'),
    help: t('helpTitle'),
    settings: t('settingsTitle'),
    patient_profile: t('patientProfileTitle'),
    epds: t('guidedEpds'),
  };

  if (!isSignedIn) {
    return (
      <AshaLoginScreen
        onSignIn={(unlockPii) => {
          setIsSignedIn(true);
          setIsAuthorizedUnlocked(unlockPii);
          setActiveView('home');
        }}
      />
    );
  }

  const collapsed = settings.sidebarCollapsed;
  const isRegisterView =
    activeView === 'beneficiaries' ||
    activeView === 'dashboard' ||
    activeView === 'patients';

  return (
    <div className="min-h-screen flex bg-[#F6F5F2] text-slate-900">
      {/* Mobile Slide-In Backdrop */}
      {mobileDrawerOpen && (
        <button
          type="button"
          aria-label={t('closeNavDrawer')}
          onClick={() => setMobileDrawerOpen(false)}
          className="lg:hidden fixed inset-0 z-30 bg-black/40"
        />
      )}

      {/* Unified Collapsible Left Sidebar (Desktop Fixed + Mobile Slide-in Drawer) */}
      <aside
        data-testid="app-sidebar"
        aria-label="ASHA Saathi Sidebar"
        className={`fixed inset-y-0 left-0 z-40 bg-white border-r border-stone-200 flex flex-col transition-all duration-200 ${
          mobileDrawerOpen ? 'translate-x-0 w-72 shadow-2xl' : '-translate-x-full w-72'
        } lg:translate-x-0 ${collapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        {/* Brand & Collapse / Mobile Close Controls */}
        <div className="p-4 border-b border-stone-100 flex items-center justify-between gap-2 min-h-[64px]">
          <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
            <div className="text-lg font-bold tracking-tight text-[#0F6B5E] font-display truncate">
              {t('brandName')}
            </div>
            <div className="text-[11px] text-stone-500 truncate">{t('platformSubtitle')}</div>
          </div>

          {collapsed && (
            <div className="hidden lg:flex w-full justify-center">
              <span className="text-sm font-bold text-[#0F6B5E] font-display">AS</span>
            </div>
          )}

          {/* Desktop Collapse Button */}
          <button
            type="button"
            data-testid="sidebar-collapse-btn"
            onClick={() => handleUpdateSettings({ sidebarCollapsed: !collapsed })}
            aria-label={collapsed ? t('expandSidebar') : t('collapseSidebar')}
            title={collapsed ? t('expandSidebar') : t('collapseSidebar')}
            className="hidden lg:flex w-8 h-8 rounded-lg hover:bg-stone-100 text-stone-500 hover:text-slate-900 items-center justify-center shrink-0"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {/* Mobile Drawer Close Button */}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label={t('closeNavDrawer')}
            className="lg:hidden w-9 h-9 rounded-lg hover:bg-stone-100 text-stone-500 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Primary Navigation (Exact 7 Items) */}
        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto" aria-label="Main Portal Navigation">
          {primaryNavItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeView === item.id ||
              (item.id === 'beneficiaries' &&
                (activeView === 'dashboard' ||
                  activeView === 'patients' ||
                  activeView === 'patient_profile' ||
                  activeView === 'epds'));

            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-${item.id}`}
                title={item.label}
                aria-label={item.label}
                onClick={() => navigateTo(item.id)}
                className={`w-full min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium flex items-center transition-colors ${
                  collapsed ? 'lg:justify-center' : 'justify-between'
                } ${
                  isActive
                    ? 'bg-teal-50 text-[#0F6B5E] font-semibold'
                    : 'text-slate-700 hover:bg-stone-100'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`text-xs font-mono tabular-nums text-stone-500 ${
                      collapsed ? 'lg:hidden' : ''
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Sidebar Section: Language, Sync Status, Help, Settings, Logout */}
        <div className="p-3 border-t border-stone-100 space-y-2">
          {/* Language Switcher EN / ಕನ್ನಡ */}
          <div
            className={`flex items-center gap-1 p-1 bg-stone-100 border border-stone-200 rounded-lg ${
              collapsed ? 'lg:flex-col' : ''
            }`}
            role="group"
            aria-label="Language selector"
          >
            <button
              type="button"
              data-testid="lang-toggle-en"
              onClick={() => setLang('en')}
              className={`flex-1 w-full min-h-[34px] px-2 py-1 text-xs font-medium rounded-md transition-colors ${
                lang === 'en' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-stone-600'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              data-testid="lang-toggle-kn"
              onClick={() => setLang('kn')}
              className={`flex-1 w-full min-h-[34px] px-2 py-1 text-xs font-medium rounded-md transition-colors ${
                lang === 'kn' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-stone-600'
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>

          {/* Synchronization Status Button */}
          <button
            type="button"
            onClick={() => {
              setMobileDrawerOpen(false);
              setShowSyncDrawer(true);
            }}
            data-testid="sidebar-sync-btn"
            title={isOnline ? t('online') : t('offline')}
            aria-label="Open offline synchronization status"
            className={`w-full min-h-[42px] px-3 py-2 rounded-lg border text-xs transition-colors flex items-center gap-2 ${
              collapsed ? 'lg:justify-center' : 'justify-between'
            } ${
              conflictDraftCount > 0
                ? 'bg-red-50 border-red-200 text-red-900'
                : !isOnline || offlineDrafts.length > 0
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            <span className="flex items-center gap-2 font-medium min-w-0">
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
              )}
              <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>
                {conflictDraftCount > 0
                  ? `${conflictDraftCount} ${t('syncAttention')}`
                  : !isOnline
                  ? `${t('offline')} · ${offlineDrafts.length}`
                  : offlineDrafts.length > 0
                  ? `${offlineDrafts.length} ${t('draftQueued')}`
                  : t('allSynced')}
              </span>
            </span>
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 opacity-70 ${collapsed ? 'lg:hidden' : ''}`}
              aria-hidden="true"
            />
          </button>

          {/* Help & Support + Settings */}
          <div className="space-y-1">
            <button
              type="button"
              data-testid="nav-help"
              title={t('navHelp')}
              onClick={() => navigateTo('help')}
              className={`w-full min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors ${
                collapsed ? 'lg:justify-center' : ''
              } ${
                activeView === 'help'
                  ? 'bg-teal-50 text-[#0F6B5E] font-semibold'
                  : 'text-slate-700 hover:bg-stone-100'
              }`}
            >
              <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{t('navHelp')}</span>
            </button>

            <button
              type="button"
              data-testid="nav-settings"
              title={t('navSettings')}
              onClick={() => navigateTo('settings')}
              className={`w-full min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors ${
                collapsed ? 'lg:justify-center' : ''
              } ${
                activeView === 'settings'
                  ? 'bg-teal-50 text-[#0F6B5E] font-semibold'
                  : 'text-slate-700 hover:bg-stone-100'
              }`}
            >
              <SettingsIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{t('navSettings')}</span>
            </button>
          </div>

          {/* Worker Mini Card & Logout */}
          <div
            className={`flex items-center gap-2 pt-2 border-t border-stone-100 ${
              collapsed ? 'lg:flex-col' : 'justify-between'
            }`}
          >
            <div className={`flex items-center gap-2.5 min-w-0 ${collapsed ? 'lg:justify-center' : ''}`}>
              <img
                src={ASHA_PROFILE.avatarPath}
                alt={ASHA_PROFILE.name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-stone-200 shrink-0 bg-stone-100"
              />
              <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
                <div className="text-xs font-semibold text-slate-900 truncate">{ASHA_PROFILE.name}</div>
                <div className="text-[11px] text-stone-500 truncate">{ASHA_PROFILE.workerId}</div>
              </div>
            </div>
            <button
              type="button"
              data-testid="logout-btn"
              onClick={() => {
                setMobileDrawerOpen(false);
                setIsSignedIn(false);
                setIsAuthorizedUnlocked(false);
              }}
              aria-label={t('logoutBtn')}
              title={t('logoutBtn')}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg hover:bg-stone-100 text-stone-600 hover:text-slate-900 inline-flex items-center gap-1.5 text-xs font-medium shrink-0"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span className={collapsed ? 'lg:hidden' : ''}>{t('logoutBtn')}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div
        className={`flex-1 flex flex-col min-h-screen pb-8 transition-all duration-200 ${
          collapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        {/* Clean Minimal Sticky Top Header (Mobile Hamburger + Page Title + Privacy & Alerts) */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-stone-200 px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              data-testid="mobile-menu-btn"
              aria-label={t('openNavDrawer')}
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden w-10 h-10 -ml-1 rounded-lg hover:bg-stone-100 text-slate-700 flex items-center justify-center shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <span className="hidden lg:inline text-sm text-stone-400" aria-hidden="true">
              MaatriCare /
            </span>
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              {pageTitleMap[activeView]}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Compact Mobile-Only Language Quick Pill (mirrors sidebar switcher on <lg screens) */}
            <div
              className="lg:hidden flex items-center gap-0.5 p-0.5 bg-stone-100 border border-stone-200 rounded-lg shrink-0"
              role="group"
              aria-label="Mobile language quick selector"
            >
              <button
                type="button"
                data-testid="mobile-lang-en"
                onClick={() => setLang('en')}
                className={`min-h-[32px] px-2 py-0.5 text-[11px] font-medium rounded-md ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-stone-600'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                data-testid="mobile-lang-kn"
                onClick={() => setLang('kn')}
                className={`min-h-[32px] px-2 py-0.5 text-[11px] font-medium rounded-md ${
                  lang === 'kn' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-stone-600'
                }`}
              >
                ಕನ್ನಡ
              </button>
            </div>

            {/* Authorized Access Toggle */}
            <button
              type="button"
              data-testid="header-privacy-btn"
              onClick={() =>
                isAuthorizedUnlocked ? setIsAuthorizedUnlocked(false) : setShowAuthModal(true)
              }
              aria-label={isAuthorizedUnlocked ? 'Lock authorized access' : 'Unlock authorized access'}
              className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                isAuthorizedUnlocked
                  ? 'bg-teal-50 border-teal-200 text-teal-900'
                  : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
              }`}
            >
              {isAuthorizedUnlocked ? (
                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {isAuthorizedUnlocked ? t('unlocked') : t('privacyLock')}
              </span>
            </button>

            {/* Functional Notifications Bell */}
            <button
              type="button"
              data-testid="header-notifications-btn"
              onClick={() => setShowNotificationsDrawer(true)}
              aria-label={`${t('notificationsTitle')} (${unreadNotifCount})`}
              className="min-h-[38px] min-w-[38px] px-2 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-slate-700 inline-flex items-center justify-center gap-1 relative"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadNotifCount > 0 && (
                <span className="text-[11px] font-mono font-semibold text-red-700 tabular-nums">
                  {unreadNotifCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Feedback Toast / Banner */}
        {statusBanner && (
          <div
            role="status"
            data-testid="status-banner"
            className="mx-4 sm:mx-6 mt-4 px-4 py-2.5 bg-teal-900 text-white text-xs sm:text-sm rounded-lg flex items-center justify-between gap-2"
          >
            <span>{statusBanner}</span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-teal-200 hover:text-white text-xs font-medium shrink-0"
            >
              {t('dismiss')}
            </button>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeView === 'home' && (
            <AshaHome
              patients={patients}
              scheduledVisits={scheduledVisits}
              benefitDistributions={benefitDistributions}
              escalations={escalations}
              isAuthorizedUnlocked={isAuthorizedUnlocked}
              onNavigate={(dest) => navigateTo(dest)}
              onOpenPatient={handleSelectPatient}
              onStartVisit={handleStartHomeTaskVisit}
              onCompleteTask={handleCompleteHomeTask}
              onRescheduleTask={(visit) => setHomeRescheduleTarget(visit)}
              onQuickAction={handleQuickAction}
            />
          )}

          {isRegisterView && (
            <PriorityDashboard
              mode={activeView === 'patients' ? 'directory' : 'priority'}
              patients={patients}
              escalations={escalations}
              isAuthorizedUnlocked={isAuthorizedUnlocked}
              onUnlockRequest={() => setShowAuthModal(true)}
              onSelectPatient={handleSelectPatient}
              onQuickVisit={(patient) => setChecklistTarget({ patient })}
              onStartEpds={handleStartEpds}
              onOpenRegister={() => setShowRegisterModal(true)}
            />
          )}

          {activeView === 'patient_profile' && selectedPatient && (
            <PatientProfile
              patient={selectedPatient}
              escalations={escalations}
              benefitDistributions={benefitDistributions}
              isAuthorizedUnlocked={isAuthorizedUnlocked}
              onUnlockRequest={() => setShowAuthModal(true)}
              onLockPrivacy={() => setIsAuthorizedUnlocked(false)}
              onBack={() => setActiveView('beneficiaries')}
              onQuickVisit={(patient) => setChecklistTarget({ patient })}
              onStartEpds={handleStartEpds}
              onUpdatePatient={handleUpdatePatient}
              onToggleFollowUp={handleToggleFollowUp}
              onCreateReferral={() => setActiveView('escalations')}
              onRecordBenefit={(patientId) => {
                setBenefitPreselectPatientId(patientId);
                setActiveView('benefits');
              }}
            />
          )}

          {activeView === 'epds' && selectedPatient && (
            <EpdsWorkflow
              patient={selectedPatient}
              onCancel={() => setActiveView('patient_profile')}
              onCompleteScreening={handleCompleteEpds}
            />
          )}

          {activeView === 'calendar' && (
            <SmartCalendar
              key={settings.defaultCalendarView}
              visits={scheduledVisits}
              patients={patients}
              isAuthorizedUnlocked={isAuthorizedUnlocked}
              defaultViewMode={settings.defaultCalendarView}
              onApproveSuggestion={handleApproveSuggestion}
              onDismissSuggestion={handleDismissSuggestion}
              onApplyVisitOrder={handleApplyVisitOrder}
              onUpdateVisitStatus={handleUpdateVisitStatus}
              onManualReschedule={handleManualReschedule}
              onScheduleVisit={handleScheduleVisit}
              onEditVisit={handleEditVisit}
              onSaveVisitNotification={handleSaveVisitNotification}
              onOpenPatient={handleSelectPatient}
              onQuickVisitForScheduled={(visit) => {
                const pat = patients.find((p) => p.id === visit.patientId);
                if (pat) {
                  setChecklistTarget({
                    patient: pat,
                    scheduledVisitId: visit.id,
                    initialPurpose: visit.purpose,
                  });
                }
              }}
            />
          )}

          {activeView === 'benefits' && (
            <BenefitTracker
              distributions={benefitDistributions}
              patients={patients}
              isOnline={isOnline}
              preselectedPatientId={benefitPreselectPatientId}
              onRecordDistribution={handleRecordBenefitDistribution}
              onCorrectDistribution={handleCorrectBenefitDistribution}
              onOpenPatient={handleSelectPatient}
            />
          )}

          {activeView === 'escalations' && (
            <EscalationsView
              escalations={escalations}
              patients={patients}
              scheduledVisits={scheduledVisits}
              onUpdateEscalation={handleUpdateEscalation}
              onCreateEscalation={handleCreateEscalation}
              onSelectPatient={handleSelectPatient}
            />
          )}

          {activeView === 'info' && <GovernmentInfoCentre />}

          {activeView === 'reports' && (
            <ReportsView
              patients={patients}
              scheduledVisits={scheduledVisits}
              escalations={escalations}
              benefitDistributions={benefitDistributions}
            />
          )}

          {activeView === 'help' && <HelpSupportView />}

          {activeView === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              isAuthorizedUnlocked={isAuthorizedUnlocked}
              onRequestUnlock={() => setShowAuthModal(true)}
              onLockPrivacy={() => setIsAuthorizedUnlocked(false)}
              isOnline={isOnline}
              onToggleOnline={() => setIsOnline((prev) => !prev)}
              pendingDraftCount={offlineDrafts.length}
              lastSuccessfulSyncAt={lastSuccessfulSyncAt}
              onOpenSyncManager={() => setShowSyncDrawer(true)}
            />
          )}

          {/* Synthetic Data Disclaimer Footer */}
          <footer className="mt-10 pt-4 border-t border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-stone-500">
            <span>
              {t('brandName')} · {lang === 'kn' ? ASHA_PROFILE.blockKn : ASHA_PROFILE.block}
            </span>
            <span>{t('screeningDisclaimer')}</span>
          </footer>
        </main>
      </div>

      {/* Modals & Drawers */}
      <RegisterPatientModal
        isOpen={showRegisterModal}
        onClose={() => setShowRegisterModal(false)}
        onRegister={handleRegisterPatient}
        isOnline={isOnline}
      />

      <VisitChecklistModal
        patient={checklistTarget?.patient || null}
        scheduledVisitId={checklistTarget?.scheduledVisitId}
        initialPurpose={checklistTarget?.initialPurpose}
        isOnline={isOnline}
        isAuthorizedUnlocked={isAuthorizedUnlocked}
        settings={settings}
        onClose={() => setChecklistTarget(null)}
        onSaveVisit={handleSaveChecklistVisit}
      />

      <AddFollowUpModal
        isOpen={showAddFollowUpModal}
        patients={patients}
        isAuthorizedUnlocked={isAuthorizedUnlocked}
        isOnline={isOnline}
        onClose={() => setShowAddFollowUpModal(false)}
        onSaveFollowUp={handleSaveFollowUp}
      />

      <ScheduleEditVisitModal
        isOpen={showHomeScheduleModal}
        editingVisit={null}
        initialDate={DEMO_TODAY}
        patients={patients}
        existingVisits={scheduledVisits}
        isAuthorizedUnlocked={isAuthorizedUnlocked}
        onClose={() => setShowHomeScheduleModal(false)}
        onSaveNew={(newVisit) => {
          handleScheduleVisit(newVisit);
          setShowHomeScheduleModal(false);
        }}
        onSaveEdit={handleEditVisit}
      />

      <RescheduleVisitModal
        visit={homeRescheduleTarget}
        existingVisits={scheduledVisits}
        onClose={() => setHomeRescheduleTarget(null)}
        onSave={(visitId, newDate, newTime) => {
          handleManualReschedule(visitId, newDate, newTime);
          setHomeRescheduleTarget(null);
        }}
      />

      <AuthUnlockModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={() => {
          setIsAuthorizedUnlocked(true);
          notifyBanner('Authorized ASHA view unlocked.');
        }}
      />

      <SyncConflictDrawer
        isOpen={showSyncDrawer}
        onClose={() => setShowSyncDrawer(false)}
        isOnline={isOnline}
        onToggleOnline={() => setIsOnline((prev) => !prev)}
        drafts={offlineDrafts}
        lastSuccessfulSyncAt={lastSuccessfulSyncAt}
        onSyncNow={handleSyncNow}
        onResolveConflict={handleResolveConflict}
        onDiscardDraft={handleDiscardDraft}
      />

      <NotificationsDrawer
        isOpen={showNotificationsDrawer}
        onClose={() => setShowNotificationsDrawer(false)}
        notifications={notifications}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onOpenNotification={handleOpenNotification}
      />
    </div>
  );
}
