# MASTER PROMPT: AI Club Official Website + Event Management Platform

## Role
You are a senior full-stack engineer and product designer. Build a production-ready website and event management platform for a university AI Club. Work in phases. After each phase, run the app, fix errors, and summarize what exists before moving on. Do not leave placeholder code, fake data in production paths, or TODO stubs.

## Stack (free-tier friendly)
- Next.js (App Router) + TypeScript + Tailwind
- Supabase: Postgres, Auth, Storage, Row Level Security, pg_cron
- Resend for email (confirmation, reminders, certificates)
- Libraries: `qrcode` (generate), `html5-qrcode` (scan), `exceljs` (Excel export), `pdf-lib` (certificates), `zod` (validation)
- Deploy: Vercel. Provide `.env.example` and a README with setup steps.

## Global rules
1. **Register number is the primary identity.** Every student record, registration, ticket, attendance row, certificate, score, report table and Excel export must include the register number. Enforce uniqueness and format validation.
2. **Roles and permissions** (enforce in RLS and in server actions, not only the UI):
   - Super Admin: all access
   - Faculty: approve or reject events, approve certificate batches, view reports
   - Organizer: create events, manage registrations and attendance
   - Judge: score only assigned competitions
   - Participant: register, view own tickets and certificates
   - **Report Editor:** only ONE email address, stored in env var `REPORT_EDITOR_EMAIL=aiclub.ruas@gmail.com` (put this value in `.env.example`), may edit post-event reports. Login via Google OAuth so the email is verified by Google. Everyone else gets read-only. Check the email server-side on every report write, never only in the UI.
3. Every approval, rejection, check-in, certificate issue and report edit goes into an `audit_log` table (who, what, when).
4. Mobile first. Check-in and scoring screens must work well on a phone.
5. Accessibility: keyboard navigable, visible focus states, AA contrast, `prefers-reduced-motion` respected.

## Modules

### 1. Event creation
- Fields: title, description, poster upload, date and time, venue OR online link, seat limit, type (workshop, talk, hackathon, competition), registration mode (individual, team, both), team size limits.
- Status flow: `draft → pending_approval → approved (live) | rejected (with reason) → completed`.
- Faculty approval screen. Only approved events appear publicly.
- Public Events page: Upcoming and Past, with poster, date, seats left, and a register button.

### 2. Registration
- Individual and team registration (team lead plus members, each with register number).
- Duplicate check: same register number cannot register twice for one event; same member cannot be in two teams for one event.
- Seat limit with automatic waiting list. When a seat frees up, promote the next person and email them.
- Confirmation email with a QR ticket (QR encodes a signed token, not raw personal data).
- Excel download of the participant list (register number, name, email, department, year, team, status, attendance).
- Reminder emails 24 hours and 2 hours before the event via scheduled job.

### 3. Attendance
- Organizer scanner page: scan QR, validate signature, mark present, show participant name and register number, reject duplicate scans clearly.
- Manual attendance backup: search by register number or name, mark present, log the reason.
- Live counter: checked in vs registered.

### 4. Certificates
- Admin uploads or configures a template (background image, name position, font, register number, event, date, QR position).
- Types: Participation, Winner, Volunteer, Speaker.
- Eligibility: participation requires attendance. Winner, volunteer and speaker are assigned manually.
- Faculty approves a certificate batch, then the system generates PDFs and emails them automatically.
- Every certificate carries a unique ID and a QR linking to a public `/verify/[id]` page showing name, register number, event, type, date and a valid or revoked status.
- Ability to revoke and reissue.

### 5. Competitions
- Team project submission: title, description, GitHub link, demo link, optional file upload, deadline lock.
- Judge scoring: configurable rubric (criteria and weights), one score sheet per judge per team, scores locked on final submit.
- Live leaderboard with weighted totals. Admin controls when it becomes public.

### 6. Feedback and reports
- Feedback form unlocked after the event (ratings plus free text), tied to register number, one response per attendee.
- Dashboard: registrations vs attendance, department and year breakdown, no-show rate, feedback averages.
- Post-event report generated from data, exportable to PDF for the department.
- **Report editing:** the Report Editor can edit text sections, upload and arrange photos with captions, and save versions. Others see read-only.

### 7. Club website
- Animated landing page, Team, Faculty, Projects, Gallery, Membership application (stored, reviewed by admin, status emailed).
- Team, faculty, projects and gallery are managed from an admin panel, not hardcoded.

## Design direction (strict: this must NOT look AI-generated)
**Banned:** purple-to-blue or neon gradients, glassmorphism and blurred glow orbs, generic Inter-on-dark-card layouts, emoji as icons, identical rounded cards in a 3-column grid, stock "futuristic robot" imagery, floating particle backgrounds, gradient text, fake testimonials and fake stats.

**Direction: "research lab notebook meets printed zine."**
- Palette: paper `#EEEAE1`, ink `#12110E`, muted rule `#CFC9BC`, single signal accent `#C8F031` used sparingly (highlights, active states, one hero element). Dark sections use ink background with paper text. Nothing else.
- Type: display `Bricolage Grotesque` (tight, large, confident), body `Instrument Sans`, data and labels `JetBrains Mono`. Strong scale contrast, oversized headings, small mono metadata (dates, register numbers, seat counts).
- Layout: strict grid, visible hairline rules, asymmetric compositions, generous whitespace, numbered sections (01, 02, 03). Square or barely-rounded corners. Real photos of the club in the gallery with a mild grain treatment.
- Motion: purposeful only. Hero headline reveals line by line with clip-path, a slow typographic or data-grid element on the hero, scroll-based reveals, magnetic hover on the primary button, smooth page transitions. No bouncing, no parallax overload. Keep 60fps and respect reduced motion.
- Icons: a single consistent line set (Lucide), used rarely. Prefer text labels.
- Copy: plain, specific, human. No "revolutionizing", "cutting-edge" or "unleash".

## Data model (starting point)
`profiles(register_no unique, name, email, dept, year, role)`, `events`, `event_approvals`, `registrations`, `teams`, `team_members`, `waitlist`, `attendance`, `certificate_templates`, `certificates`, `submissions`, `rubrics`, `scores`, `feedback`, `reports`, `report_versions`, `report_media`, `members`, `projects`, `gallery`, `membership_applications`, `audit_log`.

## Build order
1. Project setup, design system (tokens, type, components), auth and roles
2. Landing page and public pages
3. Event creation and faculty approval
4. Registration, QR tickets, waiting list, emails, Excel export
5. Attendance scanner and manual backup
6. Certificates and verification page
7. Competitions and leaderboard
8. Feedback, stats, report editor
9. Admin panel for team, projects, gallery and membership
10. Security review (RLS tests, rate limits on public forms, input validation), performance pass, README

## Definition of done
- Every requirement above works end to end with seeded demo data kept separate from production.
- RLS verified: a participant cannot read other people's data; only `REPORT_EDITOR_EMAIL` can write reports.
- Lighthouse 90+ on landing and events pages on mobile.
- README with env vars, Supabase migration steps, and a short admin guide.

Start with Phase 1 now. Ask me only if something blocks you; otherwise make a reasonable decision and note it.
