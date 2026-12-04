/** Student accounts: sign-up, email confirmation, password reset, profile and "my tickets". */
import {
  EMAIL_RE,
  HttpError,
  REGISTER_NO_RE,
  ROLES,
  RUAS_COLLEGE,
  deliver,
  json,
  randomHex,
  readBody,
  requireRole,
  sha256,
  str,
  type Env,
} from './util';

export interface Profile {
  user_id: string;
  register_no: string;
  college: string;
  department: string;
  year: string;
}

export const getProfile = (env: Env, userId: string) =>
  env.DB.prepare('SELECT * FROM profiles WHERE user_id = ?').bind(userId).first<Profile>();

const site = (env: Env, req: Request) => (env.SITE_URL || new URL(req.url).origin).replace(/\/$/, '');

/** True when a confirmation link can actually reach someone (or be shown during local testing). */
const canEmail = (env: Env) => Boolean(env.RESEND_API_KEY) || env.DEV_MODE === '1';

/**
 * Creates a single-use link and emails it. These messages are sent directly and never stored,
 * so nobody reading the shared club inbox can see another person's link.
 */
async function sendLink(req: Request, env: Env, userId: string, email: string, purpose: 'confirm' | 'reset') {
  const recent = await env.DB.prepare('SELECT 1 FROM email_tokens WHERE user_id = ? AND purpose = ? AND created_at > ?')
    .bind(userId, purpose, Date.now() - 60_000)
    .first();
  if (recent) throw new HttpError(429, 'A link was just sent. Wait a minute before asking again.');
  const token = randomHex(24);
  const life = purpose === 'confirm' ? 48 * 3600_000 : 3600_000;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM email_tokens WHERE (user_id = ? AND purpose = ?) OR expires_at < ?').bind(userId, purpose, Date.now()),
    env.DB.prepare('INSERT INTO email_tokens (token_hash, user_id, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(await sha256(token), userId, purpose, Date.now() + life, Date.now()),
  ]);
  const link = `${site(env, req)}/${purpose}/${token}`;
  const result = await deliver(env, {
    from: `hello@${env.MAIL_DOMAIN}`,
    fromLabel: 'RUAS AI Club',
    to: [email],
    subject: purpose === 'confirm' ? 'Confirm your RUAS AI Club account' : 'Reset your RUAS AI Club password',
    body:
      (purpose === 'confirm' ? 'Open this link to confirm your account:' : 'Open this link to choose a new password (valid for one hour):') +
      `\n\n${link}\n\nIf you did not ask for this, ignore this email.`,
  });
  if (result.status === 'failed') throw new HttpError(502, 'The email could not be sent. Try again later.');
  return env.DEV_MODE === '1' && !env.RESEND_API_KEY ? link : undefined;
}

async function readToken(env: Env, token: string) {
  const row = await env.DB.prepare(
    `SELECT t.user_id, t.purpose, u.email FROM email_tokens t JOIN users u ON u.id = t.user_id
     WHERE t.token_hash = ? AND t.expires_at > ?`,
  )
    .bind(await sha256(token), Date.now())
    .first<{ user_id: string; purpose: string; email: string }>();
  if (!row) throw new HttpError(404, 'This link has expired or was already used.');
  return row;
}

function profileInput(input: Record<string, unknown>) {
  const name = str(input.name, 120);
  const department = str(input.department, 120);
  const year = str(input.year, 40);
  const college = str(input.college, 160).replace(/\s+/g, ' ');
  if (!name || !college || !department || !year) throw new HttpError(400, 'Fill in your name, college, department or stream, and class or year.');
  return { name, college, department, year };
}

export async function studentsApi(req: Request, env: Env, path: string): Promise<Response | null> {
  const method = req.method;

  if (path === '/auth/signup' && method === 'POST') {
    const input = await readBody(req);
    const { name, college, department, year } = profileInput(input);
    const email = str(input.email, 320).toLowerCase();
    const registerNo = str(input.registerNo, 40).toUpperCase();
    const key = str(input.key, 128);
    if (!EMAIL_RE.test(email) || !REGISTER_NO_RE.test(registerNo) || key.length !== 64) {
      throw new HttpError(400, 'Check your email, registration number and password.');
    }
    // Staff addresses at the club domain are created by the President or faculty only.
    if (email.endsWith(`@${env.MAIL_DOMAIN}`)) throw new HttpError(400, 'Sign up with your own college or personal email.');
    const ipHash = await sha256(`ip:${req.headers.get('cf-connecting-ip') ?? 'local'}`);
    const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM profiles WHERE ip_hash = ? AND created_at > ?')
      .bind(ipHash, Date.now() - 3600_000)
      .first<{ n: number }>();
    if ((recent?.n ?? 0) >= 60) throw new HttpError(429, 'Too many new accounts from this network. Try again later.');
    if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first()) {
      throw new HttpError(409, 'An account with this email exists. Sign in, or use "Forgot password".');
    }
    if (await env.DB.prepare('SELECT 1 FROM profiles WHERE register_no = ? AND college = ?').bind(registerNo, college).first()) {
      throw new HttpError(409, 'This registration number already has an account. If it is not yours, tell the organisers.');
    }
    const id = crypto.randomUUID();
    const salt = randomHex(16);
    const verified = canEmail(env) ? 0 : 1;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO users (id, email, name, role, salt, pass_hash, verified, created_at) VALUES (?, ?, ?, 'student', ?, ?, ?, ?)")
        .bind(id, email, name, salt, await sha256(salt + key), verified, Date.now()),
      env.DB.prepare('INSERT INTO profiles (user_id, register_no, college, department, year, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(id, registerNo, college, department, year, ipHash, Date.now()),
    ]);
    if (verified) return json({ confirm: false }, 201);
    return json({ confirm: true, devLink: await sendLink(req, env, id, email, 'confirm') }, 201);
  }

  if (path === '/auth/forgot' && method === 'POST') {
    const email = str((await readBody(req)).email, 320).toLowerCase();
    const user = await env.DB.prepare('SELECT id FROM users WHERE email = ? AND active = 1').bind(email).first<{ id: string }>();
    if (!canEmail(env)) throw new HttpError(503, 'Password emails are not set up yet. Ask the organisers.');
    // Same answer whether or not the account exists.
    const devLink = user ? await sendLink(req, env, user.id, email, 'reset') : undefined;
    return json({ ok: true, devLink });
  }

  let m: RegExpMatchArray | null;
  if ((m = path.match(/^\/auth\/token\/([a-f0-9]{48})$/)) && method === 'GET') {
    const t = await readToken(env, m[1]);
    return json({ email: t.email, purpose: t.purpose });
  }
  if ((m = path.match(/^\/auth\/token\/([a-f0-9]{48})$/)) && method === 'POST') {
    const t = await readToken(env, m[1]);
    const statements = [
      env.DB.prepare('UPDATE users SET verified = 1 WHERE id = ?').bind(t.user_id),
      env.DB.prepare('DELETE FROM email_tokens WHERE user_id = ? AND purpose = ?').bind(t.user_id, t.purpose),
    ];
    if (t.purpose === 'reset') {
      const key = str((await readBody(req)).key, 128);
      if (key.length !== 64) throw new HttpError(400, 'Choose a new password.');
      const salt = randomHex(16);
      statements.push(
        env.DB.prepare('UPDATE users SET salt = ?, pass_hash = ? WHERE id = ?').bind(salt, await sha256(salt + key), t.user_id),
        env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(t.user_id),
        env.DB.prepare('DELETE FROM login_attempts WHERE email = ?').bind(t.email),
      );
    }
    await env.DB.batch(statements);
    return json({ ok: true });
  }

  if (path === '/me/profile') {
    const me = await requireRole(req, env, ROLES);
    const current = await getProfile(env, me.id);
    if (method === 'GET') {
      return json({ profile: current ? { name: me.name, email: me.email, registerNo: current.register_no, college: current.college, department: current.department, year: current.year } : null });
    }
    if (method === 'POST') {
      const input = await readBody(req);
      const { name, department, year, college: wanted } = profileInput(input);
      // College and registration number is fixed once saved: tickets and certificates depend on it.
      const registerNo = current?.register_no ?? str(input.registerNo, 40).toUpperCase();
      const college = current?.college ?? wanted;
      if (!REGISTER_NO_RE.test(registerNo)) throw new HttpError(400, 'Check your registration number.');
      try {
        await env.DB.batch([
          env.DB.prepare('UPDATE users SET name = ? WHERE id = ?').bind(name, me.id),
          env.DB.prepare(
            `INSERT INTO profiles (user_id, register_no, college, department, year, created_at) VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT(user_id) DO UPDATE SET department = excluded.department, year = excluded.year`,
          ).bind(me.id, registerNo, college, department, year, Date.now()),
        ]);
      } catch (e) {
        if (String(e).includes('UNIQUE')) throw new HttpError(409, 'This registration number belongs to another account.');
        throw e;
      }
      return json({ ok: true });
    }
  }

  if (path === '/me/tickets' && method === 'GET') {
    const me = await requireRole(req, env, ROLES);
    const p = await getProfile(env, me.id);
    if (!p) return json({ tickets: [] });
    // Matching the email as well stops anyone seeing tickets by claiming another person's number.
    const { results } = await env.DB.prepare(
      `SELECT a.token, a.status, a.event_id, a.checked_in_at, e.data, e.starts_at, r.team_name,
         (SELECT group_concat(id || ':' || type) FROM certificates c WHERE c.event_id = a.event_id AND c.register_no = a.register_no AND c.college = a.college AND c.status = 'issued') AS certificates,
         k.id AS claim_id, k.status AS claim_status, k.reason AS claim_reason
       FROM attendees a JOIN events e ON e.id = a.event_id JOIN registrations r ON r.id = a.registration_id
       LEFT JOIN attendance_claims k ON k.attendee_id = a.id
       WHERE a.register_no = ? AND a.college = ? AND a.email = ? AND a.status != 'cancelled' ORDER BY e.starts_at DESC`,
    )
      .bind(p.register_no, p.college, me.email)
      .all<{ token: string; status: string; event_id: string; checked_in_at: number | null; data: string; starts_at: number; team_name: string; certificates: string | null; claim_id: string | null; claim_status: string | null; claim_reason: string | null }>();
    return json({
      tickets: results.map((r) => {
        const d = JSON.parse(r.data) as { title: string; date: string; time: string; venue: string; category: string; status: string };
        return {
          token: r.token, status: r.status, eventId: r.event_id, present: !!r.checked_in_at, teamName: r.team_name,
          title: d.title, date: d.date, time: d.time, venue: d.venue, category: d.category,
          over: d.status === 'past' || (r.starts_at > 0 && r.starts_at + 24 * 3600_000 < Date.now()),
          certificates: r.certificates?.split(',').map((c) => ({ id: c.split(':')[0], type: c.split(':')[1] })) ?? [],
          claim: r.claim_id ? { id: r.claim_id, status: r.claim_status, reason: r.claim_reason } : null,
          canClaim: !!r.checked_in_at && p.college === RUAS_COLLEGE,
        };
      }),
    });
  }

  return null;
}
