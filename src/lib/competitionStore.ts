export interface CompetitionJudgment {
  id: string;
  judgeName: string;
  innovation: number;
  impact: number;
  execution: number;
  presentation: number;
  comments: string;
  scoredAt: string;
}

export interface CompetitionSubmission {
  id: string;
  eventId: string;
  eventTitle: string;
  teamName: string;
  leadRegisterNo: string;
  projectTitle: string;
  summary: string;
  repositoryUrl: string;
  demoUrl: string;
  submittedAt: string;
  judgments: CompetitionJudgment[];
}

const DB_NAME = 'ruas_ai_club_db';
const DB_VERSION = 4;
const STORE_NAME = 'competition_submissions_store';
const SUBMISSIONS_KEY = 'competition_submissions_v1';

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
        STORE_NAME,
        'event_reports_store',
      ]) {
        if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadCompetitionSubmissions(): Promise<
  CompetitionSubmission[]
> {
  try {
    const db = await openDb();
    return await new Promise<CompetitionSubmission[]>((resolve) => {
      const request = db
        .transaction(STORE_NAME, 'readonly')
        .objectStore(STORE_NAME)
        .get(SUBMISSIONS_KEY);
      request.onsuccess = () =>
        resolve(Array.isArray(request.result) ? request.result : []);
      request.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveCompetitionSubmissions(
  submissions: CompetitionSubmission[],
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(submissions, SUBMISSIONS_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('Failed to save competition entries'));
    });
  } catch {
    // Keep the UI usable when browser storage is restricted.
  }
}

export function getSubmissionScore(submission: CompetitionSubmission): number | null {
  if (submission.judgments.length === 0) return null;
  const total = submission.judgments.reduce(
    (sum, judgment) =>
      sum +
      (judgment.innovation +
        judgment.impact +
        judgment.execution +
        judgment.presentation) /
        4,
    0,
  );
  return total / submission.judgments.length;
}
