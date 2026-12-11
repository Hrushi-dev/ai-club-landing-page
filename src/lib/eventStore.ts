import { CLUB_EVENTS, type ClubEvent } from '../data/events';

const DB_NAME = 'ruas_ai_club_db';
const DB_VERSION = 4;
const STORE_NAME = 'events_store';
const EVENTS_KEY = 'club_events_v1';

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
      if (!db.objectStoreNames.contains('registrations_store')) {
        db.createObjectStore('registrations_store');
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

export async function loadStoredEvents(): Promise<ClubEvent[]> {
  try {
    const db = await openDb();
    return await new Promise<ClubEvent[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(EVENTS_KEY);
      req.onsuccess = () => {
        const val = req.result;
        if (Array.isArray(val) && val.length > 0) {
          resolve(
            (val as ClubEvent[]).map((event) => ({
              ...event,
              approvalStatus: event.approvalStatus ?? 'approved',
            })),
          );
        } else {
          resolve(CLUB_EVENTS);
        }
      };
      req.onerror = () => resolve(CLUB_EVENTS);
    });
  } catch {
    return CLUB_EVENTS;
  }
}

export async function saveStoredEvents(events: ClubEvent[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(events, EVENTS_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save events'));
    });
  } catch {
    // Gracefully ignore storage errors in restricted browsing contexts
  }
}

export async function resetStoredEvents(): Promise<ClubEvent[]> {
  await saveStoredEvents(CLUB_EVENTS);
  return CLUB_EVENTS;
}

/**
 * Reads an uploaded image file and resizes/compresses large photos (max 1600px)
 * into a crisp Data URL so exhibitions stay fast in WebGL & IndexedDB.
 */
export function readImageFileAsDataUrl(
  file: File,
  maxDim = 1600,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const rawUrl = String(reader.result ?? '');
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        if (scale >= 0.99 && file.size < 450_000) {
          resolve(rawUrl);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
