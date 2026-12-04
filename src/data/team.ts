export interface TeamMember {
  id: string;
  name: string;
  role: string;
  initials: string;
  bio: string;
  projects: string[];
  linkedin: string;
  github: string;
  photoUrl?: string;
}

export interface TeamBook {
  id: string;
  name:
    | 'Technical'
    | 'Marketing'
    | 'Media'
    | 'Event Management'
    | 'Design'
    | "President's Archive";
  coverLabel:
    | 'TECHNICAL TEAM'
    | 'MARKETING TEAM'
    | 'MEDIA TEAM'
    | 'EVENT MANAGEMENT'
    | 'DESIGN TEAM'
    | "PRESIDENT'S ARCHIVE";
  coverImage: string;
  code: string;
  tagline: string;
  surfaceHex: '#EAEAE6' | '#1C1C1E' | '#2D3138' | '#1E1B3A';
  inkHex: '#141414' | '#F0F0EE';
  mutedHex: string;
  isDark: boolean;
  members: TeamMember[];
}

export const CLUB_LEADERSHIP = [
  { role: 'President', name: 'Dhruva' },
  { role: 'Vice President', name: 'Nishitha' },
] as const;

export const TEAM_BOOKS: TeamBook[] = [
  {
    id: 'technical',
    name: 'Technical',
    coverLabel: 'TECHNICAL TEAM',
    coverImage: '/covers/technical-hd.webp',
    code: 'VOL. 01',
    tagline: 'Systems, ML research & open-source tooling',
    surfaceHex: '#1C1C1E',
    inkHex: '#F0F0EE',
    mutedHex: '#9CA3AF',
    isDark: true,
    members: [
      {
        id: 'tech-1',
        name: 'Hrushikesh',
        role: 'Technical Core',
        initials: 'HR',
        bio: 'Builds applied machine learning systems, local LLM tooling, and reproducible evaluation harnesses for club projects.',
        projects: ['RUAS Campus RAG Engine', 'Edge-VLM Benchmark Suite'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'tech-2',
        name: 'Rohit',
        role: 'Technical Core',
        initials: 'RO',
        bio: 'Works on data pipelines, model fine-tuning workflows, and academic document indexing tools.',
        projects: ['Syllabus Semantic Search', 'PyTorch Eval CLI'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'tech-3',
        name: 'Shashank',
        role: 'Technical Core',
        initials: 'SH',
        bio: 'Focuses on computer vision, real-time inference, and lightweight ONNX models for student hardware builds.',
        projects: ['Lab Safety Vision Node', 'Drone Marker Tracker'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'tech-4',
        name: 'Bhakthi',
        role: 'Technical Core',
        initials: 'BH',
        bio: 'Architects full-stack web experiences, registration workflows, and automated club tooling.',
        projects: ['RUAS AI Club Portal', 'QR Attendance Scanner'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'tech-5',
        name: 'Harsha',
        role: 'Technical Core',
        initials: 'HA',
        bio: 'Organizes technical workshops, paper reading sessions, and hands-on coding sprints.',
        projects: ['Paper-to-Code Archive', 'Attention Visualizer'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'tech-6',
        name: 'Sanjana',
        role: 'Technical Core',
        initials: 'SA',
        bio: 'Maintains dataset versioning, experiment tracking, and evaluation benchmarks for club hackathons.',
        projects: ['Hackathon Eval Runner', 'Dataset Registry'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
    ],
  },
  {
    id: 'marketing',
    name: 'Marketing',
    coverLabel: 'MARKETING TEAM',
    coverImage: '/covers/marketing-hd.webp',
    code: 'VOL. 02',
    tagline: 'Campus outreach, partnerships & growth',
    surfaceHex: '#EAEAE6',
    inkHex: '#141414',
    mutedHex: '#6B7280',
    isDark: false,
    members: [
      {
        id: 'mkt-1',
        name: 'Sumanth',
        role: 'Marketing Core',
        initials: 'SU',
        bio: 'Leads inter-departmental outreach and builds partnerships with Bengaluru AI startups and student communities.',
        projects: ['BuildSprint Partner Deck', 'Freshers AI Orientation'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'mkt-2',
        name: 'Vaibhavi',
        role: 'Marketing Core',
        initials: 'VA',
        bio: 'Coordinates sponsor outreach, industry mentor invites, and campus visibility campaigns.',
        projects: ['Compute Grant Initiative', 'Industry Mentor Network'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'mkt-3',
        name: 'Sambal',
        role: 'Marketing Core',
        initials: 'SA',
        bio: 'Crafts event announcements, community newsletters, and student project spotlights across campus.',
        projects: ['Monthly AI Dispatch', 'Workshop Copy Playbook'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'mkt-4',
        name: 'Namratha',
        role: 'Marketing Core',
        initials: 'NA',
        bio: 'Connects engineering, design, and management cohorts at RUAS to form cross-disciplinary build teams.',
        projects: ['Cross-Dept Team Mixer', 'Campus Booth Ops'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'mkt-5',
        name: 'Ragavan',
        role: 'Marketing Core',
        initials: 'RA',
        bio: 'Tracks workshop attendance trends and post-event feedback to shape upcoming club sessions.',
        projects: ['Attendance Funnel Study', 'Member Onboarding Survey'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'mkt-6',
        name: 'Niharikha',
        role: 'Marketing Core',
        initials: 'NI',
        bio: 'Manages collaborations with neighboring university AI clubs for joint hackathons and demo days.',
        projects: ['Bengaluru Inter-Club Sync', 'Open Demo Day'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
    ],
  },
  {
    id: 'media',
    name: 'Media',
    coverLabel: 'MEDIA TEAM',
    coverImage: '/covers/media-hd.webp',
    code: 'VOL. 03',
    tagline: 'Social media, LinkedIn & visual storytelling',
    surfaceHex: '#2D3138',
    inkHex: '#F0F0EE',
    mutedHex: '#9CA3AF',
    isDark: true,
    members: [
      {
        id: 'med-1',
        name: 'Geethika',
        role: 'Social Media',
        initials: 'GE',
        bio: 'Directs social media coverage, event reels, and community storytelling across club channels.',
        projects: ['BuildSprint Aftermovie', 'Campus Reel Series'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'med-2',
        name: 'Varsharani',
        role: 'Social Media',
        initials: 'VA',
        bio: 'Captures candid workshop moments, speaker sessions, and live event recaps.',
        projects: ['RUAS Lab Photo Archive', 'Speaker Portrait Set'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'med-3',
        name: 'Shreya P',
        role: 'Social Media',
        initials: 'SP',
        bio: 'Curates release calendars, live-threads hackathons, and produces short-form visual recaps.',
        projects: ['Live Hackathon Feed', 'Weekly Build Highlights'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'med-4',
        name: 'Shreya K M',
        role: 'LinkedIn',
        initials: 'SK',
        bio: 'Leads club LinkedIn editorial updates, industry recaps, and member spotlight posts.',
        projects: ['LinkedIn Editorial Series', 'Partner Spotlight Posts'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
    ],
  },
  {
    id: 'event-management',
    name: 'Event Management',
    coverLabel: 'EVENT MANAGEMENT',
    coverImage: '/covers/events-hd.webp',
    code: 'VOL. 04',
    tagline: 'Logistics, workshops & hackathon operations',
    surfaceHex: '#EAEAE6',
    inkHex: '#141414',
    mutedHex: '#6B7280',
    isDark: false,
    members: [
      {
        id: 'evt-1',
        name: 'Madhumitha',
        role: 'Event Management',
        initials: 'MA',
        bio: 'Oversees venue approvals, run-of-show timelines, and cross-team coordination for all semester events.',
        projects: ['BuildSprint Ops Plan', 'Semester Event Calendar'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'evt-2',
        name: 'Anushka',
        role: 'Event Management',
        initials: 'AN',
        bio: 'Handles lab bookings, power/network readiness, and registration desk check-ins.',
        projects: ['Check-In Desk SOP', 'Lab Hardware Checklist'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'evt-3',
        name: 'Honesh',
        role: 'Event Management',
        initials: 'HO',
        bio: 'Coordinates guest speakers, faculty reviewers, and judging rubrics for competitions.',
        projects: ['Jury Scoring Sheet', 'Speaker Hospitality Guide'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'evt-4',
        name: 'Arnav',
        role: 'Event Management',
        initials: 'AR',
        bio: 'Recruits and briefs student volunteers to keep multi-track workshops running on schedule.',
        projects: ['Volunteer Shift Matrix', 'Floor Ops Playbook'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'evt-5',
        name: 'Sai Niketh',
        role: 'Event Management',
        initials: 'SN',
        bio: 'Manages waitlist promotions, team verification, and QR ticket validation at entry.',
        projects: ['QR Gate Workflow', 'Waitlist Auto-Promo'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'evt-6',
        name: 'Chintamani',
        role: 'Event Management',
        initials: 'CH',
        bio: 'Prepares post-event attendance summaries and university activity reports for faculty sign-off.',
        projects: ['Post-Event Report Pack', 'Faculty Approval Dossier'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
    ],
  },
  {
    id: 'design',
    name: 'Design',
    coverLabel: 'DESIGN TEAM',
    coverImage: '/covers/design-hd.webp',
    code: 'VOL. 05',
    tagline: 'Visual identity, UI systems & print craft',
    surfaceHex: '#1C1C1E',
    inkHex: '#F0F0EE',
    mutedHex: '#9CA3AF',
    isDark: true,
    members: [
      {
        id: 'des-1',
        name: 'Fuzail',
        role: 'Design Core',
        initials: 'FU',
        bio: 'Defines the club visual language, typographic hierarchy, and component systems across web and print.',
        projects: ['RUAS AI Design System', 'Club Identity Guidelines'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'des-2',
        name: 'Pragna',
        role: 'Design Core',
        initials: 'PR',
        bio: 'Prototypes interactive web experiences, layout systems, and accessible registration modals.',
        projects: ['3D Team Archive UI', 'Event Ticket Modal'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'des-3',
        name: 'Shravanya',
        role: 'Design Core',
        initials: 'SH',
        bio: 'Creates event posters, physical badges, and stage backdrops with strict grid discipline.',
        projects: ['BuildSprint Poster Series', 'Lanyard & Badge Kit'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'des-4',
        name: 'Srisha',
        role: 'Design Core',
        initials: 'SR',
        bio: 'Crafts micro-interactions, social carousels, and presentation title cards.',
        projects: ['Keynote Motion Pack', 'Social Grid Templates'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'des-5',
        name: 'Prathiksha',
        role: 'Design Core',
        initials: 'PT',
        bio: 'Designs technical diagrams, editorial plates, and print-ready club collateral.',
        projects: ['Technical Diagram Kit', 'Editorial Print Pack'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
    ],
  },
  {
    id: 'presidents-archive',
    name: "President's Archive",
    coverLabel: "PRESIDENT'S ARCHIVE",
    coverImage: '/covers/presidents-archive-hd.webp',
    code: 'VOL. 06',
    tagline: 'Lead • Inspire • Build',
    surfaceHex: '#1E1B3A',
    inkHex: '#F0F0EE',
    mutedHex: '#9CA3AF',
    isDark: true,
    members: [
      {
        id: 'pres-1',
        name: 'Dhruva',
        role: 'President',
        initials: 'DH',
        bio: 'Directs club vision, faculty and industry collaborations, and cross-wing technical initiatives across RUAS.',
        projects: ['RUAS AI Club Charter', 'Annual BuildSprint'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
      {
        id: 'pres-2',
        name: 'Nishitha',
        role: 'Vice President',
        initials: 'NI',
        bio: 'Coordinates wing leads across Technical, Marketing, Media, Events, and Design to ship semester programs.',
        projects: ['Cross-Wing Operations', 'Semester Showcase'],
        linkedin: 'https://linkedin.com',
        github: 'https://github.com',
      },
    ],
  },
];
