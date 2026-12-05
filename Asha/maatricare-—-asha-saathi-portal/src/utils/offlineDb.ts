import {
  BenefitDistributionRecord,
  EscalationRecord,
  OfflineDraft,
  PatientRecord,
  PortalNotification,
  PortalSettings,
  ScheduledVisit,
} from '../types/portal';

const DB_NAME = 'MaatriCareAshaSaathiDB';
const DB_VERSION = 1;
const STORE_NAME = 'portal_state';
const STATE_KEY = 'asha_saathi_snapshot_v2';
const FALLBACK_STORAGE_KEY = 'maatricare_asha_saathi_state_v2';

export interface PersistedPortalState {
  patients: PatientRecord[];
  scheduledVisits: ScheduledVisit[];
  escalations: EscalationRecord[];
  notifications: PortalNotification[];
  offlineDrafts: OfflineDraft[];
  benefitDistributions: BenefitDistributionRecord[];
  lastSuccessfulSyncAt: string | null;
  settings?: PortalSettings;
}

function openIndexedDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadStateFromOfflineStore(): Promise<PersistedPortalState | null> {
  const db = await openIndexedDb();
  if (db) {
    try {
      const result = await new Promise<PersistedPortalState | null>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(STATE_KEY);
        req.onsuccess = () => resolve((req.result as PersistedPortalState) || null);
        req.onerror = () => resolve(null);
      });
      if (result && Array.isArray(result.patients) && result.patients.length > 0) {
        return result;
      }
    } catch {
      // Fallback below
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedPortalState;
        if (Array.isArray(parsed.patients) && parsed.patients.length > 0) {
          return parsed;
        }
      }
    } catch {
      return null;
    }
  }
  return null;
}

export async function saveStateToOfflineStore(state: PersistedPortalState): Promise<void> {
  // Mirror to localStorage synchronously for fast synchronous reload hydration
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  const db = await openIndexedDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(state, STATE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // IndexedDB fallback handled by localStorage mirror
    }
  }
}

export function loadStateSyncFallback(): PersistedPortalState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedPortalState;
      if (Array.isArray(parsed.patients) && parsed.patients.length > 0) {
        return parsed;
      }
    }
  } catch {
    return null;
  }
  return null;
}
