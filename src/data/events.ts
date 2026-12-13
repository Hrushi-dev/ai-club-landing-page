export interface ClubEvent {
  id: string;
  title: string;
  category: 'Workshop' | 'Hackathon' | 'Talk' | 'Competition';
  status: 'upcoming' | 'past';
  date: string;
  time: string;
  venue: string;
  isOnline?: boolean;
  seatsTotal: number;
  seatsRemaining: number;
  registrationMode: 'individual' | 'team' | 'both';
  teamMin?: number;
  teamMax?: number;
  summary: string;
  accentLabel: string;
  coverImage?: string;
  gallery?: string[];
  highlights?: string[];
  outcomes?: string[];
  teamMembers?: string[];
  organizers?: string[];
  links?: Array<{ label: string; url: string }>;
  videoUrl?: string;
  createdAt?: number;
}

const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Parses date + optional end clock (IST) to determine if an event has already ended. */
export function isEventExpired(ev: Pick<ClubEvent, 'date' | 'time'>, now = Date.now()): boolean {
  const day = Date.parse(`${ev.date} 00:00:00 GMT`);
  if (Number.isNaN(day)) return false;
  const matches = [...(ev.time ?? '').matchAll(/(\d{1,2}):(\d{2})\s*([AP]M)?/gi)];
  const last = matches[matches.length - 1];
  let mins = 23 * 60 + 59;
  if (last) {
    let h = Number(last[1]);
    if (last[3]) h = (h % 12) + (last[3].toUpperCase() === 'PM' ? 12 : 0);
    mins = h * 60 + Number(last[2]);
  }
  const endTs = day + mins * 60_000 - IST_OFFSET_MS;
  return now > endTs;
}

export function isPastEvent(ev: ClubEvent, now = Date.now()): boolean {
  return ev.status === 'past' || isEventExpired(ev, now);
}

export function isEventNew(ev: ClubEvent, now = Date.now()): boolean {
  return typeof ev.createdAt === 'number' && now >= ev.createdAt && now - ev.createdAt < DAY_MS;
}

export const CLUB_EVENTS: ClubEvent[] = [
  {
    id: 'EVT-2026-DOOMSDAY',
    title: 'DoomsDay protocol',
    category: 'Hackathon',
    status: 'upcoming',
    date: '17 Dec 2026',
    time: '09:00 AM – 05:00 PM',
    venue: 'A206',
    seatsTotal: 100,
    seatsRemaining: 100,
    registrationMode: 'both',
    teamMin: 2,
    teamMax: 4,
    videoUrl: '/events/doomsday-protocol.mp4',
    summary:
      'High-stakes AI crisis simulation and build sprint. Enter solo or as a squad, adapt to live system failures and shifting objectives, and ship a resilient solution before the countdown ends.',
    accentLabel: 'DP-01',
  },
  {
    id: 'EVT-2025-04',
    title: 'Foundations of Neural Architectures',
    category: 'Talk',
    status: 'past',
    date: '18 Nov 2025',
    time: '03:00 PM – 05:00 PM',
    venue: 'Main Auditorium, RUAS',
    seatsTotal: 120,
    seatsRemaining: 0,
    registrationMode: 'individual',
    summary:
      'Deep-dive seminar tracing residual connections, attention mechanisms, and modern scaling laws.',
    accentLabel: 'TK-04',
  },
  {
    id: 'EVT-2025-05',
    title: 'Winter Kaggle & Data Modeling Jam',
    category: 'Competition',
    status: 'past',
    date: '06 Dec 2025',
    time: '10:00 AM – 04:00 PM',
    venue: 'CS Lab 304, RUAS',
    seatsTotal: 50,
    seatsRemaining: 0,
    registrationMode: 'team',
    summary:
      'Feature engineering and tabular ensemble competition with live leaderboard evaluation.',
    accentLabel: 'CP-05',
  },
];
