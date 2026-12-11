export interface EventRegistration {
  id: string;
  eventId: string;
  eventTitle: string;
  registrationType: 'individual' | 'team';
  attendeeName: string;
  registerNo: string;
  email: string;
  teamName?: string;
  teamMembers: string[];
  seatsUsed: number;
  isWaitlist: boolean;
  ticketId: string;
  createdAt: string;
  attendanceStatus?: 'present' | 'absent';
  checkedInAt?: string;
  checkInMethod?: 'qr' | 'manual';
}

const DB_NAME = 'ruas_ai_club_db';
const DB_VERSION = 4;
const STORE_NAME = 'registrations_store';
const REGISTRATIONS_KEY = 'event_registrations_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains('events_store')) {
        db.createObjectStore('events_store');
      }
      if (!db.objectStoreNames.contains('competition_submissions_store')) {
        db.createObjectStore('competition_submissions_store');
      }
      if (!db.objectStoreNames.contains('event_reports_store')) {
        db.createObjectStore('event_reports_store');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadRegistrations(): Promise<EventRegistration[]> {
  try {
    const db = await openDb();
    return await new Promise<EventRegistration[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(REGISTRATIONS_KEY);
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveRegistrations(
  registrations: EventRegistration[],
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(registrations, REGISTRATIONS_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save registrations'));
    });
  } catch {
    // Registration storage is best-effort in restricted browser contexts.
  }
}
