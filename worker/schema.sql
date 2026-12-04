CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','president','vice_president','faculty','member','judge','student','organiser')),
  salt TEXT NOT NULL,
  pass_hash TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  verified INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS login_attempts (
  email TEXT PRIMARY KEY,
  fails INTEGER NOT NULL,
  locked_until INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS aliases (
  address TEXT PRIMARY KEY,
  label TEXT NOT NULL
);

INSERT OR IGNORE INTO aliases (address, label) VALUES
  ('hello', 'RUAS AI Club'),
  ('president', 'President, RUAS AI Club'),
  ('vicepresident', 'Vice President, RUAS AI Club'),
  ('faculty', 'Faculty, RUAS AI Club'),
  ('careers', 'Careers, RUAS AI Club'),
  ('sponsorship', 'Sponsorship, RUAS AI Club'),
  ('events', 'Events, RUAS AI Club'),
  ('support', 'Support, RUAS AI Club');

CREATE TABLE IF NOT EXISTS mail (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('in','out')),
  alias TEXT NOT NULL,
  from_addr TEXT NOT NULL,
  from_name TEXT NOT NULL DEFAULT '',
  to_addr TEXT NOT NULL,
  cc TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  message_id TEXT NOT NULL DEFAULT '',
  attachments TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL,
  error TEXT NOT NULL DEFAULT '',
  is_read INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  sent_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS mail_created ON mail (created_at DESC);
CREATE INDEX IF NOT EXISTS mail_thread ON mail (thread_id);
CREATE INDEX IF NOT EXISTS mail_message_id ON mail (message_id);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  register_no TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  branch TEXT NOT NULL,
  year TEXT NOT NULL,
  wings TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  portfolio_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  ip_hash TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  approval TEXT NOT NULL DEFAULT 'pending',
  reason TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT '',
  starts_at INTEGER NOT NULL DEFAULT 0,
  leaderboard_public INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS registrations (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  team_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS attendees (
  id TEXT PRIMARY KEY,
  registration_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  register_no TEXT NOT NULL,
  college TEXT NOT NULL DEFAULT 'M S Ramaiah University of Applied Sciences',
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  department TEXT NOT NULL,
  year TEXT NOT NULL DEFAULT '',
  is_lead INTEGER NOT NULL DEFAULT 0,
  token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  checked_in_at INTEGER,
  check_method TEXT NOT NULL DEFAULT '',
  reminded INTEGER NOT NULL DEFAULT 0
);
-- One seat per registration number per event.
CREATE UNIQUE INDEX IF NOT EXISTS attendee_once ON attendees (event_id, register_no, college) WHERE status != 'cancelled';
CREATE INDEX IF NOT EXISTS attendee_reg ON attendees (registration_id);

CREATE TABLE IF NOT EXISTS cert_templates (
  event_id TEXT PRIMARY KEY,
  background TEXT NOT NULL DEFAULT '',
  ink TEXT NOT NULL DEFAULT '#14161c',
  name_y REAL NOT NULL DEFAULT 46,
  reg_y REAL NOT NULL DEFAULT 56,
  signatory TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS certificates (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  register_no TEXT NOT NULL,
  college TEXT NOT NULL DEFAULT 'M S Ramaiah University of Applied Sciences',
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  type TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  issued_at INTEGER,
  UNIQUE (event_id, register_no, college, type)
);

CREATE TABLE IF NOT EXISTS feedback (
  event_id TEXT NOT NULL,
  register_no TEXT NOT NULL,
  college TEXT NOT NULL DEFAULT 'M S Ramaiah University of Applied Sciences',
  rating INTEGER NOT NULL,
  liked TEXT NOT NULL DEFAULT '',
  improve TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  PRIMARY KEY (event_id, register_no, college)
);

CREATE TABLE IF NOT EXISTS reports (
  event_id TEXT PRIMARY KEY,
  sections TEXT NOT NULL,
  status TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS report_photos (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  registration_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  repo TEXT NOT NULL DEFAULT '',
  demo TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS scores (
  submission_id TEXT NOT NULL,
  judge_id TEXT NOT NULL,
  innovation REAL NOT NULL,
  technical REAL NOT NULL,
  presentation REAL NOT NULL,
  PRIMARY KEY (submission_id, judge_id)
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY,
  register_no TEXT NOT NULL,
  college TEXT NOT NULL DEFAULT 'M S Ramaiah University of Applied Sciences',
  department TEXT NOT NULL,
  year TEXT NOT NULL,
  ip_hash TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  UNIQUE (register_no, college)
);

CREATE TABLE IF NOT EXISTS email_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  purpose TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  registration_id TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  UNIQUE (event_id, code)
);

CREATE TABLE IF NOT EXISTS team_members (
  team_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (event_id, user_id)
);

CREATE TABLE IF NOT EXISTS attendance_claims (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  attendee_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  requested_at INTEGER NOT NULL,
  decided_at INTEGER,
  decided_by TEXT NOT NULL DEFAULT '',
  decided_by_id TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS signatures (
  user_id TEXT PRIMARY KEY,
  data TEXT NOT NULL
);
