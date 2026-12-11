export interface EventFeedback {
  id: string;
  eventId: string;
  eventTitle: string;
  attendeeName: string;
  registerNo: string;
  rating: number;
  comments: string;
  createdAt: string;
}

export interface DepartmentReport {
  id: string;
  department: string;
  title: string;
  reportingPeriod: string;
  summary: string;
  highlights: string[];
  photos: string[];
  updatedAt: string;
}

const DB_NAME = 'ruas_ai_club_db';
const DB_VERSION = 4;
const STORE_NAME = 'event_reports_store';
const FEEDBACK_KEY = 'event_feedback_v1';
const REPORTS_KEY = 'department_reports_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of [
        'events_store',
        'registrations_store',
        'competition_submissions_store',
        STORE_NAME,
      ]) {
        if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function loadList<T>(key: string): Promise<T[]> {
  try {
    const db = await openDb();
    return await new Promise<T[]>((resolve) => {
      const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(key);
      request.onsuccess = () =>
        resolve(Array.isArray(request.result) ? request.result : []);
      request.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function saveList<T>(key: string, values: T[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(values, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('Failed to save report data'));
    });
  } catch {
    // Keep reports available when browser storage is restricted.
  }
}

export const loadEventFeedback = () => loadList<EventFeedback>(FEEDBACK_KEY);
export const saveEventFeedback = (feedback: EventFeedback[]) =>
  saveList(FEEDBACK_KEY, feedback);
export const loadDepartmentReports = () =>
  loadList<DepartmentReport>(REPORTS_KEY);
export const saveDepartmentReports = (reports: DepartmentReport[]) =>
  saveList(REPORTS_KEY, reports);
