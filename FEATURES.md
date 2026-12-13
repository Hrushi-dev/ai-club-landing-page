# RUAS AI Club — Features & UI Overview

This document summarizes the visual design system, interactive UI sections, public attendee flows, staff/faculty portal tools, and Cloudflare edge backend currently implemented on `hrushi/branch`.

---

## 1. Visual Design System & Global UI

- **Typography (`src/index.css`):**
  - **Display / Headings:** `Bricolage Grotesque`
  - **Editorial Intro Captions:** `Instrument Serif`
  - **Body Copy:** `Instrument Sans`
  - **Labels / Technical Metadata:** `JetBrains Mono`
- **Midnight Black + Electric Cobalt + Acid Lime Aesthetic (`src/App.tsx`, `src/index.css`):**
  - 70% Midnight Black to Electric Cobalt base (`#000000` -> `#050816`, `#2563eb` per-section radial glows across `.bg-page-about`, `.bg-page-events`, `.bg-page-team`, `.bg-page-archive`), SVG `feTurbulence` noise overlay (`opacity: 0.08`), cool ivory ink (`#eef4ff`), and 30% Acid Lime accent (`#b8ff2c`).
  - Portal and utility pages share the same midnight/cobalt/acid-lime `.ui-page` tokens and offset-shadow `.ui-card` styling.
- **Floating Glass Navigation (`src/components/Navbar.tsx`):**
  - Fixed pill navbar with scroll-aware glassmorphism (`backdrop-blur-md`).
  - `IntersectionObserver` scroll-spy underline indicator across `#about`, `#events`, `#team`, `#projects`, `#archive`, and `#join`.
  - Brand emblem scroll-to-top action and context-aware `Sign in` / `@username` portal button.
- **Interactive Cursor Trail (`src/components/CursorTrail.tsx`):** Canvas pointer trail overlay layered in hero and auth views.
- **Accessibility & Print (`src/index.css`):** `prefers-reduced-motion` fallbacks and dedicated `@media print` rules (`.no-print`, `.print-sheet`) for clean PDF exports of event reports.

---

## 2. Landing Page Interactive Sections

1. **3D Neural Network Intro & Scroll-Driven Story (`src/components/NeuralNetworkCanvas.tsx`, `src/components/HeroAboutScroll.tsx`):**
   - **Cinematic 3D Neural Network Fly-Through:** Scroll-driven Three.js particle + bloom shader journey through glowing neurons, dendrites, and golden axon tracts with narrative captions, top progress hairline, and a `Skip intro` control.
   - **ASCII-to-Logo Canvas:** Once the NN fly-through finishes, interactive ASCII particles drop and crystallize into crisp Ramaiah University (NAAC A+) and RUAS AI Club logos over the dimmed network, complete with a `Replay` trigger.
   - **State A (Hero):** Recruiting strip, `Learn. Build. Belong` / `AI Club` headline, and offset application CTA card.
   - **State B (`01 / Applied Intelligence · RUAS`):** Scroll-choreographed transition revealing line-by-line animated typography, animated club metrics, a live `TeamConstellation` network clustered around President & Vice President, and a continuous domain marquee.

2. **Mission, Domains & Activities (`src/components/MissionSection.tsx`):**
   - Editorial Mission & Vision breakdown with highlighted club motto.
   - Interactive domain tracks list (`DOMAINS`) with hover indicators and numbered activity cards (`01`–`04`).

3. **Upcoming Events Showcase (`src/components/EventsSection.tsx`):**
   - Cards display either uploaded cover imagery or generated geometric typographic covers.
   - Live seat utilization progress bar, `Solo / Team` registration mode label, venue or external `Online Session Link`, waitlist badge (`Waitlist Open • Full Capacity`), and direct `/register/:id` CTA.

4. **3D Team Archive Bookshelf (`src/components/TeamArchiveSection.tsx`):**
   - Five interactive 3D hardcover department books arranged on a responsive curved shelf (`pointer` drag, arrow buttons, and a bounded gliding-dot department ruler).
   - Clicking a book opens an animated expanding hardcover book reader with wing taglines, member profiles, roles, GitHub/LinkedIn links, and club leadership details.

5. **3D Project Exhibition (`src/components/ProjectExhibitionSection.tsx`):**
   - **Orbit View:** Floating 3D hardcover project books orbiting a superellipse path with pointer repulsion, drag-and-drop, and inside-page summaries.
   - **Grid View Toggle:** Classic card layout switchable at any time.
   - Real-time search input, category filters, and a detail inspection view with screenshot lightbox.

6. **3D Past Events Hallway & Archive (`src/components/CompletedArchiveSection.tsx`, `src/components/EventHallway3D.tsx`):**
   - **3D Museum Hallway (`Three.js`):** Walkable virtual gallery with procedural terrazzo flooring, framed archival event posters, keyboard/button navigation, and fullscreen toggle.
   - **Grid View & Archival Monograph Modal:** Click any exhibit to view event metadata, full summary, and an inspectable photography gallery with lightbox.
   - **Event Studio Trigger (`src/components/AdminEventStudioModal.tsx`):** Staff can open an inline studio modal to create, edit, upload covers/photos for, or delete events and jump straight to an exhibit.

7. **Join the Club Form (`src/components/JoinClubSection.tsx`):**
   - Interactive wing multi-select (`Technical`, `Design`, `Media`, `Marketing`, `Event Management`, `Open to Anything`), academic details, portfolio URL, and application submission returning a `JOIN-...` reference ID.

8. **Site Footer (`src/components/SiteFooter.tsx`):**
   - Directory links, certificate verification shortcut (`/verify`), Ramaiah University & Instagram links, and portal sign-in trigger.

---

## 3. Public Flows & Student Account

- **Sign In, Sign Up & Password Reset (`/signin`, `/confirm/:token`, `/reset/:token` — `src/pages/SignIn.tsx`):**
  - Tabbed Sign In / Create Profile / Forgot Password flows with school/college autocomplete (`M S Ramaiah University of Applied Sciences`).
  - Client-side PBKDF2 (`310,000` iterations, SHA-256) key derivation (`src/lib/api.ts`) so plaintext passwords never leave the browser.
- **Event Registration & Team Formation (`/register/:id`, `/join/:eventId/:invite` — `src/pages/Register.tsx`):**
  - Individual registration, automatic waitlist handling, and team creation/joining via `RUAS-XXXXXX` invite codes or shareable invite links with 5-second live roster updates.
- **Student Dashboard (`/account` — `src/pages/Student.tsx`):**
  - One-time academic profile lock (`registerNo`, `college`), upcoming/past ticket list with live **QR Code** (`qrcode`), certificate links, and **Attendance Claim** requests for eligible RUAS attendees.
- **Digital Tickets, Submissions & Feedback (`/ticket/:token`, `/submit/:token`, `/feedback/:token` — `src/pages/PublicPages.tsx`):**
  - Digital QR pass showing check-in and team status.
  - Project submission form (title, description, code repo URL, demo URL) for hackathons/competitions.
  - 5-point post-event feedback form unlocked after check-in.
- **Certificate & Attendance Verification + Leaderboards (`/verify`, `/verify/:id`, `/leaderboard/:id` — `src/pages/PublicPages.tsx`, `src/lib/certificate.ts`):**
  - Public ID lookup for issued/revoked certificates (`RUAS-...`) and faculty-signed attendance letters (`ATT-...`), with instant client-side **PDF generation (`pdf-lib`)** embedding verification QR codes.
  - Animated public competition leaderboard displaying judge-averaged scores (`/30`).

---

## 4. Staff, Faculty & Judge Portal (`/portal`)

Managed in `src/portal/Portal.tsx` with role-based permissions (`admin`, `president`, `vice_president`, `faculty`, `organiser`, `judge`):

- **Events Management (`src/portal/EventsAdmin.tsx`):**
  - Create/edit events with faculty approval workflow (`pending` -> `approved` / `rejected`) and one-click registration link copy.
  - **QR & Manual Check-In:** Built-in live camera QR scanner (`jsQR`) plus instant search check-in/undo and attendance progress bar.
  - **Competition Judging:** Judges score teams on Innovation, Technical, and Presentation (`/10` each, averaged `/30`); staff can publish or hide `/leaderboard/:id`.
  - **Certificates Studio:** Upload custom A4 landscape PNG/JPG templates (or use the built-in club design), adjust Y-coordinates and ink color, preview PDFs, batch-prepare (`participation`, `winner`, `volunteer`, `speaker`), and let faculty approve/email or revoke certificates.
  - **Attendance Claims:** Faculty can upload a signature image, individually approve/reject requests, or bulk **Approve all** waiting claims.
  - **Event Report Builder:** Auto-calculated registration, attendance, and department breakdown metrics; editable text sections; multi-photo upload with captioning and reordering; faculty approve-and-lock toggle; **Save as PDF** and **Download Word (`.doc`)** export.
- **Shared Club Mail (`src/portal/MailView.tsx`):**
  - Multi-folder email client (`Inbox`, `Sent`, `Archived`) for President, Vice President, and Faculty with `@ruasai.club` alias switching/creation, unread counts, search, and threaded replies.
- **Join Applications & Account Admin (`src/portal/Portal.tsx`):**
  - Review club applications, change statuses (`new`, `shortlisted`, `accepted`, `rejected`), and download formula-injection-safe Excel CSV exports.
  - Create and enable/disable staff, judge, organiser, and member accounts, plus password rotation.

---

## 5. Edge Backend & Automation (`worker/`, `wrangler.toml`)

- **Cloudflare Workers + D1 (`worker/index.ts`, `worker/schema.sql`):** Serves static SPA assets and `/api/*` endpoints backed by D1 SQLite tables across events, registrations, teams, submissions, scores, certificates, claims, mail, and applications.
- **Scheduled Cron (`*/15 * * * *`):** Automatically sends event reminders and flushes queued emails.
- **Cloudflare Email Routing (`postal-mime`):** Ingests catch-all inbound mail at the domain, matches reply threads, stores attachments metadata, and optionally forwards backups (`BACKUP_FORWARD`).
