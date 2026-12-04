import { CLUB_EVENTS, type ClubEvent } from '../data/events';
import { api } from './api';

/** Events live on the server, so every visitor sees the same approved list. */
export async function loadStoredEvents(): Promise<ClubEvent[]> {
  try {
    return (await api<{ events: ClubEvent[] | null }>('/events')).events ?? CLUB_EVENTS;
  } catch {
    return CLUB_EVENTS;
  }
}

/** Staff only. Unless faculty saves it, the event waits for faculty approval. */
export const saveEvent = (event: ClubEvent) =>
  api<{ approval: 'approved' | 'pending' }>('/events/item', 'POST', { event });

export const deleteEvent = (id: string) => api(`/events/${id}`, 'DELETE', {});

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
