export type ProjectCategory =
  | 'NLP / LLMs'
  | 'Computer Vision'
  | 'Agents'
  | 'Hardware / IoT';

export const PROJECT_CATEGORIES: readonly ProjectCategory[] = [
  'NLP / LLMs',
  'Computer Vision',
  'Agents',
  'Hardware / IoT',
] as const;

export interface ClubProject {
  id: string;
  title: string;
  category: ProjectCategory;
  creatorName: string;
  registerNo?: string;
  branch: string;
  year: string;
  summary: string;
  githubUrl: string;
  coverColor: string;
  spineColor: string;
  coverImage?: string;
  screenshots?: string[];
  technologies?: string[];
  demoUrl?: string;
  videoUrl?: string;
}

export const INITIAL_PROJECTS: ClubProject[] = [
  {
    id: 'proj-1',
    title: 'RUAS Campus RAG',
    category: 'NLP / LLMs',
    creatorName: 'Hrushikesh',
    branch: 'B.Tech AI & ML',
    year: '2026',
    summary:
      'Local retrieval-augmented assistant indexing RUAS syllabi, lab manuals, and academic calendars with quantized Qwen inference and citation grounding.',
    githubUrl: 'https://github.com/ruas-ai-club/campus-rag',
    coverColor: '#1C1C1E',
    spineColor: '#111113',
  },
  {
    id: 'proj-2',
    title: 'Lab Safety Vision',
    category: 'Computer Vision',
    creatorName: 'Shashank',
    branch: 'B.Tech CSE',
    year: '2026',
    summary:
      'Real-time ONNX edge detector verifying PPE compliance and solder-station safety in university robotics and electronics labs at 30 FPS.',
    githubUrl: 'https://github.com/ruas-ai-club/lab-safety-vision',
    coverColor: '#243042',
    spineColor: '#192230',
  },
  {
    id: 'proj-3',
    title: 'PaperSprint Agent',
    category: 'Agents',
    creatorName: 'Harsha',
    branch: 'B.Tech AI & ML',
    year: '2026',
    summary:
      'Multi-step research agent that parses arXiv preprints, extracts benchmark tables, and scaffolds minimal PyTorch reproduction notebooks.',
    githubUrl: 'https://github.com/ruas-ai-club/papersprint-agent',
    coverColor: '#2B2F36',
    spineColor: '#1D2025',
  },
  {
    id: 'proj-4',
    title: 'Rover Nav Node',
    category: 'Hardware / IoT',
    creatorName: 'Rohit',
    branch: 'B.Tech ECE',
    year: '2025',
    summary:
      'ROS 2 + Jetson Orin Nano autonomous rover stack combining LiDAR SLAM with lightweight monocular obstacle avoidance.',
    githubUrl: 'https://github.com/ruas-ai-club/rover-nav-node',
    coverColor: '#3B4239',
    spineColor: '#282E26',
  },
  {
    id: 'proj-5',
    title: 'Kannada Speech ASR',
    category: 'NLP / LLMs',
    creatorName: 'Sanjana',
    branch: 'B.Tech AI & ML',
    year: '2025',
    summary:
      'Fine-tuned Whisper-small checkpoint for low-resource Kannada-English code-switched lecture transcription and keyword indexing.',
    githubUrl: 'https://github.com/ruas-ai-club/kannada-asr',
    coverColor: '#1E293B',
    spineColor: '#0F172A',
  },
  {
    id: 'proj-6',
    title: 'Drone Marker Track',
    category: 'Computer Vision',
    creatorName: 'Bhakthi',
    branch: 'B.Tech CSE',
    year: '2026',
    summary:
      'Sub-centimeter AprilTag pose estimator and Kalman smoother enabling precision indoor drone landing on moving platforms.',
    githubUrl: 'https://github.com/ruas-ai-club/drone-marker-track',
    coverColor: '#342E37',
    spineColor: '#231F26',
  },
  {
    id: 'proj-7',
    title: 'EvalHarness CLI',
    category: 'Agents',
    creatorName: 'Fuzail',
    branch: 'B.Tech AI & ML',
    year: '2026',
    summary:
      'Deterministic tool-use evaluation runner for testing student-built LLM agents against sandboxed API mocks and latency budgets.',
    githubUrl: 'https://github.com/ruas-ai-club/eval-harness-cli',
    coverColor: '#2C2A29',
    spineColor: '#1C1B1A',
  },
  {
    id: 'proj-8',
    title: 'Smart Hydroponics',
    category: 'Hardware / IoT',
    creatorName: 'Madhumitha',
    branch: 'B.Tech ECE',
    year: '2025',
    summary:
      'ESP32 sensor array with TinyML anomaly detection predicting pH drift and nutrient depletion in rooftop campus grow beds.',
    githubUrl: 'https://github.com/ruas-ai-club/smart-hydroponics',
    coverColor: '#25332E',
    spineColor: '#17211D',
  },
  {
    id: 'proj-9',
    title: 'Syllabi Graph LLM',
    category: 'NLP / LLMs',
    creatorName: 'Pragna',
    branch: 'B.Tech CSE',
    year: '2026',
    summary:
      'Interactive prerequisite knowledge graph built by extracting concept dependencies across 140+ RUAS engineering course PDFs.',
    githubUrl: 'https://github.com/ruas-ai-club/syllabi-graph',
    coverColor: '#1F242D',
    spineColor: '#13171D',
  },
  {
    id: 'proj-10',
    title: 'SignFlow Vision',
    category: 'Computer Vision',
    creatorName: 'Anushka',
    branch: 'B.Tech AI & ML',
    year: '2025',
    summary:
      'MediaPipe hand-landmark sequence transformer translating Indian Sign Language gestures into real-time captions in the browser.',
    githubUrl: 'https://github.com/ruas-ai-club/signflow-vision',
    coverColor: '#332C27',
    spineColor: '#221D1A',
  },
  {
    id: 'proj-11',
    title: 'SprintOps Planner',
    category: 'Agents',
    creatorName: 'Sumanth',
    branch: 'B.Tech CSE',
    year: '2026',
    summary:
      'Autonomous hackathon triage assistant that matches team skill profiles, tracks milestone blockers, and drafts demo-day briefs.',
    githubUrl: 'https://github.com/ruas-ai-club/sprintops-planner',
    coverColor: '#29303B',
    spineColor: '#1B2028',
  },
  {
    id: 'proj-12',
    title: 'Edge Acoustic Node',
    category: 'Hardware / IoT',
    creatorName: 'Arnav',
    branch: 'B.Tech ECE',
    year: '2026',
    summary:
      'Solar-powered STM32 acoustic classifier monitoring campus biodiversity and bird-call patterns using quantized spectrogram CNNs.',
    githubUrl: 'https://github.com/ruas-ai-club/edge-acoustic-node',
    coverColor: '#2D2832',
    spineColor: '#1E1A22',
  },
];
