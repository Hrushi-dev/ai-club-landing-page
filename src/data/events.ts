export interface ClubEvent {
  id: string;
  title: string;
  category: 'Workshop' | 'Hackathon' | 'Talk' | 'Competition';
  status: 'upcoming' | 'past';
  approvalStatus?: 'pending' | 'approved';
  date: string;
  time: string;
  venue: string;
  isOnline?: boolean;
  seatsTotal: number;
  seatsRemaining: number;
  registrationMode: 'individual' | 'team' | 'both';
  maxTeamSize?: number;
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
}

export const CLUB_EVENTS: ClubEvent[] = [
  {
    id: 'EVT-2026-01',
    title: 'Applied Transformers & Local LLM Lab',
    category: 'Workshop',
    status: 'upcoming',
    approvalStatus: 'approved',
    date: '14 Mar 2026',
    time: '10:00 AM – 01:30 PM',
    venue: 'RUAS Engineering Block, Seminar Hall 2',
    seatsTotal: 60,
    seatsRemaining: 14,
    registrationMode: 'individual',
    summary:
      'Hands-on session covering quantization, structured tool calling, and deploying open-weights models on student hardware.',
    accentLabel: 'WS-01',
  },
  {
    id: 'EVT-2026-02',
    title: 'RUAS BuildSprint: Autonomous Campus Agents',
    category: 'Hackathon',
    status: 'upcoming',
    approvalStatus: 'approved',
    date: '28 Mar 2026',
    time: '09:00 AM – 06:00 PM',
    venue: 'Innovation & Incubation Centre, Peenya Campus',
    seatsTotal: 80,
    seatsRemaining: 0,
    registrationMode: 'team',
    summary:
      'Full-day team build sprint focused on multi-step agent workflows, campus utilities, and reproducible evaluation.',
    accentLabel: 'HK-02',
  },
  {
    id: 'EVT-2026-03',
    title: 'Computer Vision on Edge Devices',
    category: 'Workshop',
    status: 'upcoming',
    approvalStatus: 'approved',
    date: '11 Apr 2026',
    time: '02:00 PM – 05:00 PM',
    venue: 'https://meet.ruas-aiclub.org/edge-cv',
    isOnline: true,
    seatsTotal: 100,
    seatsRemaining: 37,
    registrationMode: 'both',
    summary:
      'Real-time object detection pipelines, ONNX export, and latency benchmarking for embedded robotics.',
    accentLabel: 'CV-03',
  },
  {
    id: 'EVT-2025-04',
    title: 'Foundations of Neural Architectures',
    category: 'Talk',
    status: 'past',
    approvalStatus: 'approved',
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
    approvalStatus: 'approved',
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
