/** Teams joined by code, the final team submission, and attendance claims signed by faculty. */
import {
  EVENT_ROLES,
  HttpError,
  ROLES,
  RUAS_COLLEGE,
  json,
  queueMail,
  randomHex,
  readBody,
  requireRole,
  str,
  type Env,
  type User,
} from './util';
import { getOpenEvent, createRegistration, type EventData } from './events';
import { getProfile, type Profile } from './students';

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () =>
  `RUAS-${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => CODE_LETTERS[b % CODE_LETTERS.length]).join('')}`;
/** Accepts a code however it is typed: with or without "RUAS-", any case, stray spaces. */
const readCode = (value: unknown) => {
  const clean = str(value, 30).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `RUAS-${clean.length === 10 && clean.startsWith('RUAS') ? clean.slice(4) : clean}`;
};

export function teamLimits(data: EventData) {
  const max = Math.max(2, Math.min(10, Number(data.teamMax) || 5));
  return { min: Math.max(2, Math.min(max, Number(data.teamMin) || 2)), max };
}

interface Team {
  id: string;
  event_id: string;
  code: string;
  name: string;
  leader_id: string;
  registration_id: string;
}

const myTeam = (env: Env, eventId: string, userId: string) =>
  env.DB.prepare('SELECT t.* FROM teams t JOIN team_members m ON m.team_id = t.id WHERE t.event_id = ? AND m.user_id = ?')
    .bind(eventId, userId)
    .first<Team>();

const teamUsers = async (env: Env, teamId: string) =>
  (
    await env.DB.prepare(
      `SELECT u.id, u.name, p.register_no, p.college FROM team_members m
       JOIN users u ON u.id = m.user_id JOIN profiles p ON p.user_id = u.id WHERE m.team_id = ? ORDER BY m.joined_at`,
    )
      .bind(teamId)
      .all<{ id: string; name: string; register_no: string; college: string }>()
  ).results;

/** A signed-in person with a profile who is not yet registered or in a team for this event. */
async function freeStudent(req: Request, env: Env, eventId: string): Promise<{ me: User; profile: Profile }> {
  const me = await requireRole(req, env, ROLES);
  const profile = await getProfile(env, me.id);
  if (!profile) throw new HttpError(409, 'Complete your profile first.');
  if (await myTeam(env, eventId, me.id)) throw new HttpError(409, 'You are already in a team for this event.');
  const registered = await env.DB.prepare(
    "SELECT 1 FROM attendees WHERE event_id = ? AND register_no = ? AND college = ? AND status != 'cancelled'",
  )
    .bind(eventId, profile.register_no, profile.college)
    .first();
  if (registered) throw new HttpError(409, 'You are already registered for this event.');
  return { me, profile };
}

function requireTeamEvent(data: EventData) {
  if (data.registrationMode === 'individual') throw new HttpError(400, 'This event takes individual registrations only.');
}

export async function teamsApi(req: Request, env: Env, path: string): Promise<Response | null> {
  const method = req.method;
  let m: RegExpMatchArray | null;

  if ((m = path.match(/^\/events\/([\w-]+)\/team$/))) {
    const eventId = m[1];
    if (method === 'GET') {
      const me = await requireRole(req, env, ROLES);
      const { data } = await getOpenEvent(env, eventId, false);
      const team = await myTeam(env, eventId, me.id);
      const limits = teamLimits(data);
      if (!team) return json({ team: null, ...limits });
      const members = await teamUsers(env, team.id);
      return json({
        ...limits,
        team: {
          name: team.name,
          code: team.code,
          submitted: !!team.registration_id,
          isLeader: team.leader_id === me.id,
          members: members.map((u) => ({ id: u.id, name: u.name, registerNo: u.register_no, college: u.college, leader: u.id === team.leader_id, me: u.id === me.id })),
        },
      });
    }
    if (method === 'POST') {
      const { data } = await getOpenEvent(env, eventId);
      requireTeamEvent(data);
      const { me } = await freeStudent(req, env, eventId);
      const name = str((await readBody(req)).name, 60);
      if (!name) throw new HttpError(400, 'Give your team a name.');
      if (await env.DB.prepare('SELECT 1 FROM teams WHERE event_id = ? AND lower(name) = lower(?)').bind(eventId, name).first()) {
        throw new HttpError(409, 'A team with this name already exists. Pick another.');
      }
      const id = crypto.randomUUID();
      await env.DB.batch([
        env.DB.prepare("INSERT INTO teams (id, event_id, code, name, leader_id, registration_id, created_at) VALUES (?, ?, ?, ?, ?, '', ?)").bind(id, eventId, newCode(), name, me.id, Date.now()),
        env.DB.prepare('INSERT INTO team_members (team_id, event_id, user_id, joined_at) VALUES (?, ?, ?, ?)').bind(id, eventId, me.id, Date.now()),
      ]);
      return json({ ok: true }, 201);
    }
  }

  if ((m = path.match(/^\/events\/([\w-]+)\/team\/(join|leave|remove|submit)$/)) && method === 'POST') {
    const [, eventId, action] = m;
    const { data } = await getOpenEvent(env, eventId);
    requireTeamEvent(data);
    const { max, min } = teamLimits(data);

    if (action === 'join') {
      const { me } = await freeStudent(req, env, eventId);
      const code = readCode((await readBody(req)).code);
      const team = await env.DB.prepare('SELECT * FROM teams WHERE event_id = ? AND code = ?').bind(eventId, code).first<Team>();
      if (!team) throw new HttpError(404, 'No team has this code for this event.');
      if (team.registration_id) throw new HttpError(409, 'This team has already been submitted.');
      // The size check is part of the insert, so two people cannot take the last place at once.
      const r = await env.DB.prepare(
        'INSERT INTO team_members (team_id, event_id, user_id, joined_at) SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM team_members WHERE team_id = ?) < ?',
      )
        .bind(team.id, eventId, me.id, Date.now(), team.id, max)
        .run();
      if (!r.meta.changes) throw new HttpError(409, `This team is full (${max} members).`);
      return json({ ok: true }, 201);
    }

    const me = await requireRole(req, env, ROLES);
    const team = await myTeam(env, eventId, me.id);
    if (!team) throw new HttpError(404, 'You are not in a team for this event.');
    if (team.registration_id) throw new HttpError(409, 'The team is already submitted. Ask the organisers to make changes.');
    const leader = team.leader_id === me.id;

    if (action === 'leave') {
      await env.DB.batch(
        leader
          ? [env.DB.prepare('DELETE FROM team_members WHERE team_id = ?').bind(team.id), env.DB.prepare('DELETE FROM teams WHERE id = ?').bind(team.id)]
          : [env.DB.prepare('DELETE FROM team_members WHERE team_id = ? AND user_id = ?').bind(team.id, me.id)],
      );
      return json({ ok: true });
    }
    if (!leader) throw new HttpError(403, 'Only the team leader can do this.');
    if (action === 'remove') {
      const userId = str((await readBody(req)).userId, 64);
      if (userId === me.id) throw new HttpError(400, 'Use "Disband team" instead.');
      await env.DB.prepare('DELETE FROM team_members WHERE team_id = ? AND user_id = ?').bind(team.id, userId).run();
      return json({ ok: true });
    }
    const members = await teamUsers(env, team.id);
    if (members.length < min) throw new HttpError(409, `A team needs at least ${min} members. Share your team code.`);
    const ids = [team.leader_id, ...members.map((u) => u.id).filter((id) => id !== team.leader_id)];
    const result = await createRegistration(req, env, eventId, data, team.name, ids);
    await env.DB.prepare('UPDATE teams SET registration_id = ? WHERE id = ?').bind(result.registrationId, team.id).run();
    return json({ status: result.status }, 201);
  }

  if (path === '/me/teams' && method === 'GET') {
    const me = await requireRole(req, env, ROLES);
    const { results } = await env.DB.prepare(
      `SELECT t.event_id, t.name, t.code, e.data, (SELECT COUNT(*) FROM team_members x WHERE x.team_id = t.id) AS size
       FROM teams t JOIN team_members m ON m.team_id = t.id JOIN events e ON e.id = t.event_id
       WHERE m.user_id = ? AND t.registration_id = ''`,
    )
      .bind(me.id)
      .all<{ event_id: string; name: string; code: string; data: string; size: number }>();
    return json({ teams: results.map((r) => ({ eventId: r.event_id, name: r.name, code: r.code, size: r.size, title: (JSON.parse(r.data) as EventData).title })) });
  }

  /* ---- attendance claims: our own students ask faculty to sign for the classes they missed ---- */
  if (path === '/me/claims' && method === 'POST') {
    const me = await requireRole(req, env, ROLES);
    const profile = await getProfile(env, me.id);
    const eventId = str((await readBody(req)).eventId, 80);
    if (!profile || profile.college !== RUAS_COLLEGE) throw new HttpError(403, `Attendance claims are only for students of ${RUAS_COLLEGE}.`);
    const a = await env.DB.prepare(
      'SELECT id, checked_in_at FROM attendees WHERE event_id = ? AND register_no = ? AND college = ? AND email = ? AND checked_in_at IS NOT NULL',
    )
      .bind(eventId, profile.register_no, profile.college, me.email)
      .first<{ id: string }>();
    if (!a) throw new HttpError(409, 'You can claim attendance only after you are checked in at the event.');
    await env.DB.prepare(
      `INSERT INTO attendance_claims (id, event_id, attendee_id, status, requested_at) VALUES (?, ?, ?, 'requested', ?)
       ON CONFLICT(attendee_id) DO UPDATE SET status = 'requested', reason = '', requested_at = excluded.requested_at
       WHERE attendance_claims.status = 'rejected'`,
    )
      .bind(`ATT-${randomHex(6).toUpperCase()}`, eventId, a.id, Date.now())
      .run();
    return json({ ok: true }, 201);
  }
  if ((m = path.match(/^\/events\/([\w-]+)\/claims$/)) && method === 'GET') {
    await requireRole(req, env, EVENT_ROLES);
    const { results } = await env.DB.prepare(
      `SELECT c.id, c.status, c.reason, c.decided_by, c.requested_at, a.name, a.register_no, a.department, a.year, a.checked_in_at
       FROM attendance_claims c JOIN attendees a ON a.id = c.attendee_id WHERE c.event_id = ? ORDER BY c.status = 'requested' DESC, a.register_no`,
    )
      .bind(m[1])
      .all();
    return json({ claims: results });
  }
  if ((m = path.match(/^\/claims\/(ATT-[A-F0-9]+)\/decision$/)) && method === 'POST') {
    const me = await requireRole(req, env, ['faculty']);
    const input = await readBody(req);
    const c = await env.DB.prepare(
      'SELECT c.id, a.name, a.email, e.data FROM attendance_claims c JOIN attendees a ON a.id = c.attendee_id JOIN events e ON e.id = c.event_id WHERE c.id = ?',
    )
      .bind(m[1])
      .first<{ id: string; name: string; email: string; data: string }>();
    if (!c) throw new HttpError(404, 'Request not found.');
    const approve = !!input.approve;
    const title = (JSON.parse(c.data) as EventData).title;
    const site = (env.SITE_URL || new URL(req.url).origin).replace(/\/$/, '');
    await env.DB.batch([
      env.DB.prepare('UPDATE attendance_claims SET status = ?, reason = ?, decided_by = ?, decided_by_id = ?, decided_at = ? WHERE id = ?').bind(
        approve ? 'approved' : 'rejected', approve ? '' : str(input.reason, 300), me.name, me.id, Date.now(), c.id,
      ),
      queueMail(env, c.email, `Attendance claim ${approve ? 'approved' : 'not approved'}: ${title}`, `Hello ${c.name},\n\nYour attendance claim for ${title} was ${approve ? `approved by ${me.name}.\n\nDownload the signed letter:\n${site}/verify/${c.id}` : `not approved. ${str(input.reason, 300)}`}\n\nRUAS AI Club`),
    ]);
    return json({ ok: true });
  }
  if ((m = path.match(/^\/verify\/(ATT-[A-F0-9]+)$/i)) && method === 'GET') {
    const c = await env.DB.prepare(
      `SELECT c.id, c.decided_by, c.decided_at, a.name, a.register_no, a.department, a.year, a.college, e.data, s.data AS signature
       FROM attendance_claims c JOIN attendees a ON a.id = c.attendee_id JOIN events e ON e.id = c.event_id
       LEFT JOIN signatures s ON s.user_id = c.decided_by_id WHERE c.id = ? AND c.status = 'approved'`,
    )
      .bind(m[1].toUpperCase())
      .first<{ id: string; decided_by: string; decided_at: number; name: string; register_no: string; department: string; year: string; college: string; data: string; signature: string | null }>();
    if (!c) throw new HttpError(404, 'No approved attendance letter has this ID.');
    const d = JSON.parse(c.data) as EventData;
    return json({ id: c.id, name: c.name, registerNo: c.register_no, department: c.department, year: c.year, college: c.college, approvedBy: c.decided_by, approvedAt: c.decided_at, signature: c.signature ?? '', event: { title: d.title, date: d.date, time: d.time, venue: d.venue } });
  }
  if (path === '/me/signature') {
    const me = await requireRole(req, env, ['faculty']);
    if (method === 'GET') return json({ signature: (await env.DB.prepare('SELECT data FROM signatures WHERE user_id = ?').bind(me.id).first<{ data: string }>())?.data ?? '' });
    if (method === 'POST') {
      const data = str((await readBody(req)).signature, 300_001);
      if (data && (!/^data:image\/(png|jpeg);base64,/.test(data) || data.length > 300_000)) throw new HttpError(400, 'Use a small PNG or JPG of your signature.');
      await (data
        ? env.DB.prepare('INSERT OR REPLACE INTO signatures (user_id, data) VALUES (?, ?)').bind(me.id, data)
        : env.DB.prepare('DELETE FROM signatures WHERE user_id = ?').bind(me.id)
      ).run();
      return json({ ok: true });
    }
  }
  return null;
}
