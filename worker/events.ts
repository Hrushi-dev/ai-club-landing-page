/** Events: approval, registration, tickets, attendance, certificates, feedback, report, competitions. */
import {
  FACULTY,
  HttpError,
  ROLES,
  EVENT_ROLES,
  currentUser,
  json,
  queueMail,
  randomHex,
  readBody,
  requireRole,
  str,
  type Env,
  type Role,
} from './util';
import { getProfile } from './students';

const JUDGES: Role[] = [...EVENT_ROLES, 'judge'];
const CERT_TYPES = ['participation', 'winner', 'volunteer', 'speaker'];

export interface EventData {
  id: string;
  title: string;
  category: string;
  date: string;
  time: string;
  venue: string;
  seatsTotal: number;
  seatsRemaining: number;
  registrationMode: 'individual' | 'team' | 'both';
  summary: string;
  [key: string]: unknown;
}

interface EventRow {
  id: string;
  data: string;
  approval: string;
  reason: string;
  starts_at: number;
  leaderboard_public: number;
}

interface Attendee {
  id: string;
  registration_id: string;
  event_id: string;
  register_no: string;
  college: string;
  name: string;
  email: string;
  department: string;
  year: string;
  token: string;
  status: string;
  checked_in_at: number | null;
}

const site = (env: Env, req?: Request) => (env.SITE_URL || (req ? new URL(req.url).origin : 'https://ruasai.club')).replace(/\/$/, '');

async function getEvent(env: Env, id: string) {
  const row = await env.DB.prepare('SELECT * FROM events WHERE id = ?').bind(id).first<EventRow>();
  if (!row) throw new HttpError(404, 'Event not found.');
  return { row, data: JSON.parse(row.data) as EventData };
}

async function seatsTaken(env: Env, eventId: string) {
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM attendees WHERE event_id = ? AND status = 'confirmed'")
    .bind(eventId)
    .first<{ n: number }>();
  return r?.n ?? 0;
}

/** Start of the event in India time, or 0 if the date cannot be read. */
function startsAt(date: string, time: string) {
  const clock = time.match(/(\d{1,2}):(\d{2})\s*([AP]M)?/i);
  const day = Date.parse(`${date} 00:00:00 GMT`);
  if (Number.isNaN(day)) return 0;
  let h = clock ? Number(clock[1]) : 9;
  if (clock?.[3]) h = (h % 12) + (clock[3].toUpperCase() === 'PM' ? 12 : 0);
  return day + (h * 60 + (clock ? Number(clock[2]) : 0) - 330) * 60_000;
}

const ticketMail = (env: Env, req: Request, a: { name: string; email: string; register_no: string; token: string }, ev: EventData, status: string) =>
  queueMail(
    env,
    a.email,
    status === 'waitlist' ? `Waiting list: ${ev.title}` : `Your ticket: ${ev.title}`,
    `Hello ${a.name},\n\n` +
      (status === 'waitlist'
        ? `The event is full, so you are on the waiting list. We will email you if a seat opens.`
        : `Your seat is confirmed.`) +
      `\n\nEvent: ${ev.title}\nDate: ${ev.date}, ${ev.time}\nVenue: ${ev.venue}\nRegistration number: ${a.register_no}\n\n` +
      `Your ticket (show the QR code at the venue):\n${site(env, req)}/ticket/${a.token}\n\nRUAS AI Club`,
  );

/** An approved event that is still taking registrations (pass false to allow closed ones). */
export async function getOpenEvent(env: Env, eventId: string, mustBeOpen = true) {
  const { row, data } = await getEvent(env, eventId);
  if (row.approval !== 'approved') throw new HttpError(404, 'Event not found.');
  if (mustBeOpen && (data.status === 'past' || (row.starts_at && row.starts_at + 24 * 3600_000 < Date.now()))) {
    throw new HttpError(409, 'Registration for this event has closed.');
  }
  return { row, data };
}

/** Books seats for one person or a whole team. The first id is the leader. */
export async function createRegistration(req: Request, env: Env, eventId: string, data: EventData, teamName: string, userIds: string[]) {
  const found = (
    await env.DB.prepare(
      `SELECT u.id, u.name, u.email, p.register_no, p.college, p.department, p.year FROM profiles p JOIN users u ON u.id = p.user_id
       WHERE u.active = 1 AND u.id IN (${userIds.map(() => '?').join(',')})`,
    )
      .bind(...userIds)
      .all<{ id: string; name: string; email: string; register_no: string; college: string; department: string; year: string }>()
  ).results;
  if (found.length !== userIds.length) throw new HttpError(409, 'Every member needs a complete profile.');
  const people = userIds.map((id) => ({ ...found.find((f) => f.id === id)!, attendeeId: crypto.randomUUID(), token: randomHex(16) }));

  const free = data.seatsTotal - (await seatsTaken(env, eventId));
  const status = free >= people.length ? 'confirmed' : 'waitlist';
  const registrationId = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO registrations (id, event_id, team_name, status, created_at) VALUES (?, ?, ?, ?, ?)').bind(registrationId, eventId, teamName, status, Date.now()),
      ...people.map((p, i) =>
        env.DB.prepare(
          `INSERT INTO attendees (id, registration_id, event_id, register_no, college, name, email, department, year, is_lead, token, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(p.attendeeId, registrationId, eventId, p.register_no, p.college, p.name, p.email, p.department, p.year, i === 0 ? 1 : 0, p.token, status),
      ),
      ...people.map((p) => ticketMail(env, req, p, data, status)),
    ]);
  } catch (e) {
    if (String(e).includes('UNIQUE')) throw new HttpError(409, 'Someone in this registration is already registered for this event.');
    throw e;
  }
  return { registrationId, status, token: people[0].token };
}

/** One-tap registration for a single person. Teams go through the team code flow. */
async function register(req: Request, env: Env, eventId: string) {
  const me = await requireRole(req, env, ROLES);
  const { data } = await getOpenEvent(env, eventId);
  if (data.registrationMode === 'team') throw new HttpError(400, 'This is a team event: create a team or join one with its code.');
  if (!(await getProfile(env, me.id))) throw new HttpError(409, 'Complete your profile first.');
  if (await env.DB.prepare('SELECT 1 FROM team_members WHERE event_id = ? AND user_id = ?').bind(eventId, me.id).first()) {
    throw new HttpError(409, 'You are in a team for this event. Leave it to register alone.');
  }
  const r = await createRegistration(req, env, eventId, data, '', [me.id]);
  return json({ status: r.status, token: r.token }, 201);
}

/** Cancels a whole registration, then moves people up from the waiting list. */
async function cancel(req: Request, env: Env, attendeeId: string) {
  const a = await env.DB.prepare('SELECT * FROM attendees WHERE id = ?').bind(attendeeId).first<Attendee>();
  if (!a) throw new HttpError(404, 'Registration not found.');
  await env.DB.batch([
    env.DB.prepare("UPDATE registrations SET status = 'cancelled' WHERE id = ?").bind(a.registration_id),
    env.DB.prepare("UPDATE attendees SET status = 'cancelled' WHERE registration_id = ?").bind(a.registration_id),
    env.DB.prepare('DELETE FROM team_members WHERE team_id IN (SELECT id FROM teams WHERE registration_id = ?)').bind(a.registration_id),
    env.DB.prepare('DELETE FROM teams WHERE registration_id = ?').bind(a.registration_id),
  ]);
  const { data } = await getEvent(env, a.event_id);
  let free = data.seatsTotal - (await seatsTaken(env, a.event_id));
  const { results } = await env.DB.prepare("SELECT * FROM registrations WHERE event_id = ? AND status = 'waitlist' ORDER BY created_at")
    .bind(a.event_id)
    .all<{ id: string }>();
  for (const reg of results) {
    const team = (await env.DB.prepare('SELECT * FROM attendees WHERE registration_id = ?').bind(reg.id).all<Attendee>()).results;
    if (team.length > free) break;
    free -= team.length;
    await env.DB.batch([
      env.DB.prepare("UPDATE registrations SET status = 'confirmed' WHERE id = ?").bind(reg.id),
      env.DB.prepare("UPDATE attendees SET status = 'confirmed' WHERE registration_id = ?").bind(reg.id),
      ...team.map((p) => ticketMail(env, req, p, data, 'confirmed')),
    ]);
  }
  return json({ ok: true });
}

async function reportStats(env: Env, eventId: string) {
  const people = (await env.DB.prepare("SELECT department, year, status, checked_in_at FROM attendees WHERE event_id = ? AND status != 'cancelled'").bind(eventId).all<Attendee>()).results;
  const confirmed = people.filter((p) => p.status === 'confirmed');
  const present = confirmed.filter((p) => p.checked_in_at);
  const byDepartment: Record<string, number> = {};
  for (const p of present) byDepartment[p.department] = (byDepartment[p.department] ?? 0) + 1;
  const feedback = (await env.DB.prepare('SELECT rating, liked, improve FROM feedback WHERE event_id = ?').bind(eventId).all<{ rating: number; liked: string; improve: string }>()).results;
  const attendance = (await env.DB.prepare("SELECT register_no, name, college, department, year FROM attendees WHERE event_id = ? AND checked_in_at IS NOT NULL ORDER BY register_no").bind(eventId).all()).results;
  return {
    registered: confirmed.length,
    waitlisted: people.length - confirmed.length,
    present: present.length,
    byDepartment,
    feedbackCount: feedback.length,
    rating: feedback.length ? Math.round((feedback.reduce((s, f) => s + f.rating, 0) / feedback.length) * 10) / 10 : 0,
    comments: feedback.flatMap((f) => [f.liked, f.improve]).filter(Boolean).slice(0, 40),
    attendance,
  };
}

async function leaderboard(env: Env, eventId: string) {
  const { results } = await env.DB.prepare(
    `SELECT s.id, s.title, s.description, s.repo, s.demo, r.team_name,
       (SELECT group_concat(register_no, ', ') FROM attendees a WHERE a.registration_id = r.id) AS register_nos,
       (SELECT group_concat(name, ', ') FROM attendees a WHERE a.registration_id = r.id) AS members,
       COUNT(sc.judge_id) AS judges,
       ROUND(AVG(sc.innovation + sc.technical + sc.presentation), 2) AS score
     FROM submissions s JOIN registrations r ON r.id = s.registration_id
     LEFT JOIN scores sc ON sc.submission_id = s.id
     WHERE s.event_id = ? GROUP BY s.id ORDER BY score DESC NULLS LAST, s.updated_at`,
  )
    .bind(eventId)
    .all();
  return results;
}

async function attendeeByToken(env: Env, token: string) {
  const a = await env.DB.prepare('SELECT * FROM attendees WHERE token = ?').bind(token).first<Attendee>();
  if (!a) throw new HttpError(404, 'This ticket link is not valid.');
  return a;
}

const publicEvent = (d: EventData) => ({ id: d.id, title: d.title, category: d.category, date: d.date, time: d.time, venue: d.venue, summary: d.summary, registrationMode: d.registrationMode, coverImage: d.coverImage, status: d.status, teamMin: d.teamMin, teamMax: d.teamMax });

export async function eventsApi(req: Request, env: Env, url: URL, path: string): Promise<Response | null> {
  const method = req.method;
  let m: RegExpMatchArray | null;

  /* ---- events and approval ---- */
  if (path === '/events' && method === 'GET') {
    const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM events').first<{ n: number }>();
    if (!total?.n) return json({ events: null });
    const { results } = await env.DB.prepare(
      `SELECT e.data, e.updated_at, (SELECT COUNT(*) FROM attendees a WHERE a.event_id = e.id AND a.status = 'confirmed') AS taken
       FROM events e WHERE e.approval = 'approved' ORDER BY e.position, e.starts_at DESC`,
    ).all<{ data: string; updated_at: number; taken: number }>();
    return json({
      events: results.map((r) => {
        const d = JSON.parse(r.data) as EventData;
        return {
          ...d,
          seatsRemaining: Math.max(0, d.seatsTotal - r.taken),
          createdAt: typeof d.createdAt === 'number' ? d.createdAt : r.updated_at,
        };
      }),
    });
  }
  if (path === '/events/all' && method === 'GET') {
    await requireRole(req, env, JUDGES);
    const { results } = await env.DB.prepare(
      `SELECT e.*, (SELECT COUNT(*) FROM attendees a WHERE a.event_id = e.id AND a.status = 'confirmed') AS taken,
         (SELECT COUNT(*) FROM attendees a WHERE a.event_id = e.id AND a.status = 'waitlist') AS waiting
       FROM events e ORDER BY e.updated_at DESC`,
    ).all<EventRow & { taken: number; waiting: number }>();
    return json({ events: results.map((r) => ({ event: JSON.parse(r.data), approval: r.approval, reason: r.reason, taken: r.taken, waiting: r.waiting, leaderboardPublic: !!r.leaderboard_public })) });
  }
  if (path === '/events/item' && method === 'POST') {
    const me = await requireRole(req, env, EVENT_ROLES);
    const event = (await readBody(req)).event as EventData | undefined;
    const id = str(event?.id, 80);
    if (!event || !/^[\w-]+$/.test(id) || !str(event.title, 200) || !str(event.date, 40)) throw new HttpError(400, 'An event needs a title and a date.');
    event.seatsTotal = Math.max(1, Math.min(5000, Math.round(Number(event.seatsTotal) || 0)));
    if (!['individual', 'team', 'both'].includes(event.registrationMode)) event.registrationMode = 'individual';
    const old = await env.DB.prepare('SELECT data, approval, updated_at FROM events WHERE id = ?').bind(id).first<{ data: string; approval: string; updated_at: number }>();
    const oldData = old ? (JSON.parse(old.data) as EventData) : null;
    if (typeof event.createdAt !== 'number') {
      event.createdAt = typeof oldData?.createdAt === 'number' ? oldData.createdAt : (old?.updated_at ?? Date.now());
    }
    const data = JSON.stringify(event);
    if (data.length > 900_000) throw new HttpError(413, 'This event has too many large photos. Use fewer or smaller images.');
    const strip = (s: string) => JSON.stringify({ ...JSON.parse(s), seatsRemaining: 0 });
    if (old && strip(old.data) === strip(data)) return json({ approval: old.approval });
    // Events published by club team members & admins go live immediately on the events page.
    const approval = 'approved';
    await env.DB.prepare(
      `INSERT INTO events (id, position, data, approval, created_by, starts_at, updated_at) VALUES (?, 0, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET data = excluded.data, approval = excluded.approval, reason = '', starts_at = excluded.starts_at, updated_at = excluded.updated_at`,
    )
      .bind(id, data, approval, me.name, startsAt(event.date, event.time ?? ''), Date.now())
      .run();
    return json({ approval });
  }
  if ((m = path.match(/^\/events\/([\w-]+)$/)) && method === 'DELETE') {
    await requireRole(req, env, EVENT_ROLES);
    if (await env.DB.prepare('SELECT 1 FROM registrations WHERE event_id = ? LIMIT 1').bind(m[1]).first()) {
      throw new HttpError(409, 'This event has registrations, so it cannot be deleted. Mark it as past instead.');
    }
    await env.DB.prepare('DELETE FROM events WHERE id = ?').bind(m[1]).run();
    return json({ ok: true });
  }
  if ((m = path.match(/^\/events\/([\w-]+)\/approval$/)) && method === 'POST') {
    await requireRole(req, env, FACULTY);
    const input = await readBody(req);
    await getEvent(env, m[1]);
    await env.DB.prepare('UPDATE events SET approval = ?, reason = ? WHERE id = ?')
      .bind(input.approve ? 'approved' : 'rejected', input.approve ? '' : str(input.reason, 500), m[1])
      .run();
    return json({ ok: true });
  }

  /* ---- registration, tickets, attendance ---- */
  if ((m = path.match(/^\/events\/([\w-]+)\/public$/)) && method === 'GET') {
    const row = await env.DB.prepare("SELECT * FROM events WHERE id = ? AND approval = 'approved'").bind(m[1]).first<EventRow>();
    if (!row) throw new HttpError(404, 'Registration is not open for this event.');
    const d = JSON.parse(row.data) as EventData;
    return json({ event: publicEvent(d), seatsLeft: Math.max(0, d.seatsTotal - (await seatsTaken(env, m[1]))), seatsTotal: d.seatsTotal });
  }
  if ((m = path.match(/^\/events\/([\w-]+)\/register$/)) && method === 'POST') return register(req, env, m[1]);
  if ((m = path.match(/^\/ticket\/([a-f0-9]{32})$/)) && method === 'GET') {
    const a = await attendeeByToken(env, m[1]);
    const { data } = await getEvent(env, a.event_id);
    const team = await env.DB.prepare('SELECT team_name FROM registrations WHERE id = ?').bind(a.registration_id).first<{ team_name: string }>();
    const certs = (await env.DB.prepare("SELECT id, type FROM certificates WHERE event_id = ? AND register_no = ? AND college = ? AND status = 'issued'").bind(a.event_id, a.register_no, a.college).all()).results;
    return json({ name: a.name, registerNo: a.register_no, college: a.college, department: a.department, status: a.status, present: !!a.checked_in_at, teamName: team?.team_name ?? '', event: publicEvent(data), certificates: certs });
  }
  if ((m = path.match(/^\/events\/([\w-]+)\/attendees$/)) && method === 'GET') {
    await requireRole(req, env, EVENT_ROLES);
    const { results } = await env.DB.prepare(
      `SELECT a.id, a.register_no, a.college, a.name, a.email, a.department, a.year, a.status, a.checked_in_at, a.check_method, r.team_name
       FROM attendees a JOIN registrations r ON r.id = a.registration_id WHERE a.event_id = ? ORDER BY r.created_at, a.is_lead DESC`,
    )
      .bind(m[1])
      .all();
    return json({ attendees: results });
  }
  if ((m = path.match(/^\/events\/([\w-]+)\/checkin$/)) && method === 'POST') {
    await requireRole(req, env, EVENT_ROLES);
    const input = await readBody(req);
    const token = str(input.token, 200).split('/').pop() ?? '';
    const a = token
      ? await env.DB.prepare('SELECT * FROM attendees WHERE token = ?').bind(token).first<Attendee>()
      : await env.DB.prepare('SELECT * FROM attendees WHERE id = ?').bind(str(input.attendeeId, 64)).first<Attendee>();
    if (!a) throw new HttpError(404, 'Ticket not recognised.');
    if (a.event_id !== m[1]) throw new HttpError(409, 'This ticket is for a different event.');
    if (a.status !== 'confirmed') throw new HttpError(409, `${a.name} (${a.register_no}) is ${a.status === 'waitlist' ? 'on the waiting list' : 'cancelled'}.`);
    if (input.undo) {
      await env.DB.prepare("UPDATE attendees SET checked_in_at = NULL, check_method = '' WHERE id = ?").bind(a.id).run();
    } else {
      if (a.checked_in_at) throw new HttpError(409, `${a.name} (${a.register_no}) is already checked in.`);
      await env.DB.prepare('UPDATE attendees SET checked_in_at = ?, check_method = ? WHERE id = ?').bind(Date.now(), token ? 'qr' : 'manual', a.id).run();
    }
    return json({ name: a.name, registerNo: a.register_no });
  }
  if ((m = path.match(/^\/attendees\/([\w-]+)\/cancel$/)) && method === 'POST') {
    await requireRole(req, env, EVENT_ROLES);
    return cancel(req, env, m[1]);
  }

  /* ---- certificates ---- */
  if ((m = path.match(/^\/events\/([\w-]+)\/certificates$/))) {
    await requireRole(req, env, EVENT_ROLES);
    if (method === 'GET') {
      const certificates = (await env.DB.prepare('SELECT * FROM certificates WHERE event_id = ? ORDER BY type, register_no').bind(m[1]).all()).results;
      const template = await env.DB.prepare('SELECT * FROM cert_templates WHERE event_id = ?').bind(m[1]).first();
      return json({ certificates, template });
    }
    if (method === 'POST') {
      const input = await readBody(req);
      const type = str(input.type, 20);
      if (!CERT_TYPES.includes(type)) throw new HttpError(400, 'Choose a certificate type.');
      const regNos = Array.isArray(input.registerNos) ? input.registerNos.map((r) => str(r, 40).toUpperCase()).filter(Boolean) : [];
      if (type !== 'participation' && !regNos.length) throw new HttpError(400, 'Enter the registration numbers to receive this certificate.');
      let people = (await env.DB.prepare("SELECT * FROM attendees WHERE event_id = ? AND status = 'confirmed'").bind(m[1]).all<Attendee>()).results;
      people = type === 'participation' ? people.filter((p) => p.checked_in_at) : people.filter((p) => regNos.includes(p.register_no));
      const missing = regNos.filter((r) => !people.some((p) => p.register_no === r));
      if (type !== 'participation' && missing.length) throw new HttpError(404, `Not registered for this event: ${missing.join(', ')}`);
      if (!people.length) throw new HttpError(409, 'Nobody is eligible yet. Participation certificates need attendance.');
      const eventId = m[1];
      const results = await env.DB.batch(
        people.map((p) =>
          env.DB.prepare(
            "INSERT OR IGNORE INTO certificates (id, event_id, register_no, college, name, email, type, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)",
          ).bind(`RUAS-${randomHex(6).toUpperCase()}`, eventId, p.register_no, p.college, p.name, p.email, type, Date.now()),
        ),
      );
      return json({ added: results.reduce((s, r) => s + (r.meta.changes ?? 0), 0) }, 201);
    }
  }
  if ((m = path.match(/^\/events\/([\w-]+)\/certificate-template$/)) && method === 'POST') {
    await requireRole(req, env, EVENT_ROLES);
    const input = await readBody(req);
    const background = str(input.background, 900_001);
    if (background.length > 900_000) throw new HttpError(413, 'The template image is too large.');
    if (background && !/^data:image\/(png|jpeg);base64,/.test(background)) throw new HttpError(400, 'Use a PNG or JPG image.');
    const pct = (v: unknown, d: number) => Math.max(0, Math.min(100, Number(v) || d));
    const ink = /^#[0-9a-f]{6}$/i.test(String(input.ink)) ? String(input.ink) : '#14161c';
    await env.DB.prepare(
      'INSERT OR REPLACE INTO cert_templates (event_id, background, ink, name_y, reg_y, signatory) VALUES (?, ?, ?, ?, ?, ?)',
    )
      .bind(m[1], background, ink, pct(input.name_y, 46), pct(input.reg_y, 56), str(input.signatory, 120))
      .run();
    return json({ ok: true });
  }
  if ((m = path.match(/^\/events\/([\w-]+)\/certificates\/approve$/)) && method === 'POST') {
    await requireRole(req, env, FACULTY);
    const { data } = await getEvent(env, m[1]);
    const pending = (await env.DB.prepare("SELECT * FROM certificates WHERE event_id = ? AND status = 'pending'").bind(m[1]).all<{ id: string; name: string; email: string; type: string; register_no: string }>()).results;
    for (let i = 0; i < pending.length; i += 40) {
      await env.DB.batch(
        pending.slice(i, i + 40).flatMap((c) => [
          env.DB.prepare("UPDATE certificates SET status = 'issued', issued_at = ? WHERE id = ?").bind(Date.now(), c.id),
          queueMail(env, c.email, `Your certificate: ${data.title}`, `Hello ${c.name},\n\nYour ${c.type} certificate for ${data.title} is ready.\nRegistration number: ${c.register_no}\n\nView, download and verify it here:\n${site(env, req)}/verify/${c.id}\n\nRUAS AI Club`),
        ]),
      );
    }
    return json({ issued: pending.length });
  }
  if ((m = path.match(/^\/certificates\/(RUAS-[A-F0-9]+)\/revoke$/)) && method === 'POST') {
    await requireRole(req, env, FACULTY);
    await env.DB.prepare("UPDATE certificates SET status = 'revoked' WHERE id = ?").bind(m[1]).run();
    return json({ ok: true });
  }
  if ((m = path.match(/^\/verify\/(RUAS-[A-F0-9]+)$/i)) && method === 'GET') {
    const c = await env.DB.prepare("SELECT * FROM certificates WHERE id = ? AND status != 'pending'").bind(m[1].toUpperCase()).first<{ id: string; event_id: string; name: string; register_no: string; college: string; type: string; status: string; issued_at: number }>();
    if (!c) throw new HttpError(404, 'No certificate exists with this ID.');
    const { data } = await getEvent(env, c.event_id);
    const template = c.status === 'issued' ? await env.DB.prepare('SELECT * FROM cert_templates WHERE event_id = ?').bind(c.event_id).first() : null;
    return json({ id: c.id, name: c.name, registerNo: c.register_no, college: c.college, type: c.type, status: c.status, issuedAt: c.issued_at, event: { title: data.title, date: data.date }, template });
  }

  /* ---- feedback ---- */
  if ((m = path.match(/^\/feedback\/([a-f0-9]{32})$/))) {
    const a = await attendeeByToken(env, m[1]);
    const { data } = await getEvent(env, a.event_id);
    const done = !!(await env.DB.prepare('SELECT 1 FROM feedback WHERE event_id = ? AND register_no = ? AND college = ?').bind(a.event_id, a.register_no, a.college).first());
    if (method === 'GET') return json({ name: a.name, registerNo: a.register_no, event: publicEvent(data), eligible: !!a.checked_in_at, done });
    if (method === 'POST') {
      if (!a.checked_in_at) throw new HttpError(403, 'Feedback opens after you have checked in at the event.');
      if (done) throw new HttpError(409, 'You have already sent feedback.');
      const input = await readBody(req);
      const rating = Math.round(Number(input.rating));
      if (!(rating >= 1 && rating <= 5)) throw new HttpError(400, 'Choose a rating from 1 to 5.');
      await env.DB.prepare('INSERT INTO feedback (event_id, register_no, college, rating, liked, improve, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(a.event_id, a.register_no, a.college, rating, str(input.liked, 1000), str(input.improve, 1000), Date.now())
        .run();
      return json({ ok: true }, 201);
    }
  }

  /* ---- editable post-event report ---- */
  if ((m = path.match(/^\/events\/([\w-]+)\/report(\/photos|\/approval)?$/))) {
    const me = await requireRole(req, env, EVENT_ROLES);
    const eventId = m[1];
    const saved = await env.DB.prepare('SELECT * FROM reports WHERE event_id = ?').bind(eventId).first<{ sections: string; status: string; updated_by: string; updated_at: number }>();
    if (!m[2] && method === 'GET') {
      const { data } = await getEvent(env, eventId);
      const photos = (await env.DB.prepare('SELECT id, caption, data FROM report_photos WHERE event_id = ? ORDER BY position').bind(eventId).all()).results;
      return json({ event: publicEvent(data), sections: saved ? JSON.parse(saved.sections) : null, status: saved?.status ?? 'draft', updatedBy: saved?.updated_by ?? '', stats: await reportStats(env, eventId), photos });
    }
    if (m[2] === '/approval' && method === 'POST') {
      if (me.role !== 'faculty') throw new HttpError(403, 'Only faculty can approve or reopen a report.');
      if (!saved) throw new HttpError(409, 'Save the report first.');
      await env.DB.prepare('UPDATE reports SET status = ? WHERE event_id = ?').bind((await readBody(req)).approve ? 'approved' : 'draft', eventId).run();
      return json({ ok: true });
    }
    if (saved?.status === 'approved') throw new HttpError(409, 'This report is approved and locked. Faculty can reopen it.');
    if (!m[2] && method === 'POST') {
      const sections = (await readBody(req)).sections;
      if (!Array.isArray(sections) || sections.length > 20) throw new HttpError(400, 'Invalid report.');
      const clean = (sections as Array<Record<string, unknown>>).map((s) => ({ title: str(s.title, 120), text: str(s.text, 8000) }));
      await env.DB.prepare(
        `INSERT INTO reports (event_id, sections, status, updated_by, updated_at) VALUES (?, ?, 'draft', ?, ?)
         ON CONFLICT(event_id) DO UPDATE SET sections = excluded.sections, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
      )
        .bind(eventId, JSON.stringify(clean), me.name, Date.now())
        .run();
      return json({ ok: true });
    }
    if (m[2] === '/photos' && method === 'POST') {
      const input = await readBody(req);
      const data = str(input.data, 900_001);
      if (!/^data:image\/(png|jpeg|webp);base64,/.test(data) || data.length > 900_000) throw new HttpError(400, 'Use a PNG or JPG photo.');
      const n = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(position), 0) AS top FROM report_photos WHERE event_id = ?').bind(eventId).first<{ n: number; top: number }>();
      if ((n?.n ?? 0) >= 24) throw new HttpError(409, 'A report can hold 24 photos.');
      await env.DB.prepare('INSERT INTO report_photos (id, event_id, position, caption, data) VALUES (?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), eventId, (n?.top ?? 0) + 1, str(input.caption, 300), data)
        .run();
      return json({ ok: true }, 201);
    }
  }
  if ((m = path.match(/^\/photos\/([\w-]+)$/)) && (method === 'PATCH' || method === 'DELETE')) {
    await requireRole(req, env, EVENT_ROLES);
    const p = await env.DB.prepare(
      'SELECT p.*, r.status AS report_status FROM report_photos p LEFT JOIN reports r ON r.event_id = p.event_id WHERE p.id = ?',
    )
      .bind(m[1])
      .first<{ id: string; event_id: string; position: number; report_status: string | null }>();
    if (!p) throw new HttpError(404, 'Photo not found.');
    if (p.report_status === 'approved') throw new HttpError(409, 'This report is approved and locked.');
    if (method === 'DELETE') await env.DB.prepare('DELETE FROM report_photos WHERE id = ?').bind(p.id).run();
    else {
      const input = await readBody(req);
      if (typeof input.caption === 'string') await env.DB.prepare('UPDATE report_photos SET caption = ? WHERE id = ?').bind(str(input.caption, 300), p.id).run();
      if (input.move === -1 || input.move === 1) {
        const other = await env.DB.prepare(
          `SELECT id, position FROM report_photos WHERE event_id = ? AND position ${input.move < 0 ? '<' : '>'} ? ORDER BY position ${input.move < 0 ? 'DESC' : 'ASC'} LIMIT 1`,
        )
          .bind(p.event_id, p.position)
          .first<{ id: string; position: number }>();
        if (other) {
          await env.DB.batch([
            env.DB.prepare('UPDATE report_photos SET position = ? WHERE id = ?').bind(other.position, p.id),
            env.DB.prepare('UPDATE report_photos SET position = ? WHERE id = ?').bind(p.position, other.id),
          ]);
        }
      }
    }
    return json({ ok: true });
  }

  /* ---- competitions ---- */
  if ((m = path.match(/^\/submit\/([a-f0-9]{32})$/))) {
    const a = await attendeeByToken(env, m[1]);
    const { data } = await getEvent(env, a.event_id);
    const current = await env.DB.prepare('SELECT title, description, repo, demo FROM submissions WHERE registration_id = ?').bind(a.registration_id).first();
    const open = a.status === 'confirmed' && ['Competition', 'Hackathon'].includes(data.category) && data.status !== 'past';
    if (method === 'GET') return json({ name: a.name, registerNo: a.register_no, event: publicEvent(data), open, submission: current });
    if (method === 'POST') {
      if (!open) throw new HttpError(409, 'Submissions are closed for this event.');
      const input = await readBody(req);
      const link = (v: unknown) => {
        const s = str(v, 300);
        if (s && !/^https:\/\//i.test(s)) throw new HttpError(400, 'Links must start with https://');
        return s;
      };
      if (!str(input.title, 120) || !str(input.description, 3000)) throw new HttpError(400, 'Add a title and description.');
      await env.DB.prepare(
        `INSERT INTO submissions (id, event_id, registration_id, title, description, repo, demo, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(registration_id) DO UPDATE SET title = excluded.title, description = excluded.description, repo = excluded.repo, demo = excluded.demo, updated_at = excluded.updated_at`,
      )
        .bind(crypto.randomUUID(), a.event_id, a.registration_id, str(input.title, 120), str(input.description, 3000), link(input.repo), link(input.demo), Date.now())
        .run();
      return json({ ok: true }, 201);
    }
  }
  if ((m = path.match(/^\/events\/([\w-]+)\/submissions$/)) && method === 'GET') {
    const me = await requireRole(req, env, JUDGES);
    const mine = (await env.DB.prepare('SELECT * FROM scores WHERE judge_id = ?').bind(me.id).all()).results;
    return json({ submissions: await leaderboard(env, m[1]), mine });
  }
  if ((m = path.match(/^\/submissions\/([\w-]+)\/score$/)) && method === 'POST') {
    const me = await requireRole(req, env, JUDGES);
    const input = await readBody(req);
    const marks = ['innovation', 'technical', 'presentation'].map((k) => Number(input[k]));
    if (marks.some((v) => !(v >= 0 && v <= 10))) throw new HttpError(400, 'Each mark must be from 0 to 10.');
    if (!(await env.DB.prepare('SELECT 1 FROM submissions WHERE id = ?').bind(m[1]).first())) throw new HttpError(404, 'Submission not found.');
    await env.DB.prepare('INSERT OR REPLACE INTO scores (submission_id, judge_id, innovation, technical, presentation) VALUES (?, ?, ?, ?, ?)')
      .bind(m[1], me.id, ...marks)
      .run();
    return json({ ok: true });
  }
  if ((m = path.match(/^\/events\/([\w-]+)\/leaderboard$/))) {
    const { row, data } = await getEvent(env, m[1]);
    if (method === 'POST') {
      await requireRole(req, env, EVENT_ROLES);
      await env.DB.prepare('UPDATE events SET leaderboard_public = ? WHERE id = ?').bind((await readBody(req)).public ? 1 : 0, m[1]).run();
      return json({ ok: true });
    }
    if (!row.leaderboard_public && !(await currentUser(req, env))) throw new HttpError(403, 'The results have not been published yet.');
    // Public results show team names and scores only, never registration numbers.
    const rows = (await leaderboard(env, m[1])) as Array<{ title: string; team_name: string; score: number | null }>;
    return json({ event: publicEvent(data), rows: rows.map((r) => ({ title: r.title, team: r.team_name, score: r.score })) });
  }

  return null;
}

/** Runs on a schedule: reminders a day before and two hours before. */
export async function sendReminders(env: Env) {
  const now = Date.now();
  for (const [level, ahead, when] of [[1, 24 * 3600_000, 'tomorrow'], [2, 2 * 3600_000, 'in about two hours']] as const) {
    const { results } = await env.DB.prepare(
      `SELECT a.id, a.name, a.email, a.register_no, a.token, e.data FROM attendees a JOIN events e ON e.id = a.event_id
       WHERE a.status = 'confirmed' AND a.reminded < ? AND e.approval = 'approved' AND e.starts_at > ? AND e.starts_at <= ? LIMIT 40`,
    )
      .bind(level, now, now + ahead)
      .all<{ id: string; name: string; email: string; register_no: string; token: string; data: string }>();
    if (!results.length) continue;
    await env.DB.batch(
      results.flatMap((r) => {
        const ev = JSON.parse(r.data) as EventData;
        return [
          queueMail(env, r.email, `Reminder: ${ev.title}`, `Hello ${r.name},\n\n${ev.title} starts ${when}.\n${ev.date}, ${ev.time} at ${ev.venue}\nRegistration number: ${r.register_no}\n\nTicket: ${site(env)}/ticket/${r.token}\n\nRUAS AI Club`),
          env.DB.prepare('UPDATE attendees SET reminded = ? WHERE id = ?').bind(level, r.id),
        ];
      }),
    );
  }
}
