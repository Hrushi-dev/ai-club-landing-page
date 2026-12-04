export const DOMAINS = [
  'Machine Learning',
  'Deep Learning',
  'Computer Vision',
  'Natural Language Processing',
  'Generative AI & LLMs',
  'AI Agents',
  'Data Science',
  'Robotics & Edge AI',
  'MLOps',
  'AI Research',
  'AI for Social Good',
  'Kaggle & Competitions',
] as const;

export const ACTIVITIES = [
  {
    title: 'Workshops',
    label: 'Hands-on labs',
    body: 'Sessions where you write the code yourself, from Python basics to fine-tuning and deploying models.',
  },
  {
    title: 'Hackathons',
    label: 'AI Fest & build sprints',
    body: 'Timed challenges with mixed-faculty teams, judges and real problem statements.',
  },
  {
    title: 'Paper Club',
    label: 'Research reading',
    body: 'We read one paper at a time, then try to reproduce the key result together.',
  },
  {
    title: 'Projects',
    label: 'Ship it',
    body: 'Small teams build tools that students and faculty at RUAS actually use.',
  },
] as const;

export const LINKS = {
  instagram: 'https://www.instagram.com/aiclub.msruas/',
  university: 'https://www.msruas.ac.in/',
} as const;
