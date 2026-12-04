import PostalMime from 'postal-mime';
import { eventsApi, sendReminders } from './events';
import { studentsApi } from './students';
import { teamsApi } from './teams';
import {
  ACCOUNT_ROLES,
  DAILY_SEND_LIMIT,
  EMAIL_RE,
  HttpError,
  MAIL_ROLES,
  REGISTER_NO_RE,
  ROLES,
  STAFF_ROLES,
  currentUser,
  deliver,
  flushQueue,
  json,
  randomHex,
  readBody,
  readCookie,
  requireRole,
  sentToday,
  sha256,
  str,
  type Env,
  type Role,
  type User,
} from './util';

const SESSION_MS = 1000 * 60 * 60 * 12;
const MAX_BODY = 200_000;

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function addressList(v: unknown): string[] {
  const list = str(v, 1000)
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const a of list) if (!EMAIL_RE.test(a)) throw new HttpError(400, `Not a valid email address: ${a}`);
  return list;
}

function sessionCookie(req: Request, token: string, maxAge: number) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `ruas_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

/* ---------- mail helpers ---------- */

const htmlToText = (html: string) =>
  html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const baseSubject = (s: string) => s.replace(/^(\s*(re|fwd?|fw)\s*:\s*)+/i, '').trim().toLowerCase();

async function findThread(env: Env, inReplyTo: string, subject: string, counterpart: string) {
  if (inReplyTo) {
    const hit = await env.DB.prepare('SELECT thread_id FROM mail WHERE message_id = ? LIMIT 1')
      .bind(inReplyTo)
      .first<{ thread_id: string }>();
    if (hit) return hit.thread_id;
  }
  const base = baseSubject(subject);
  if (base && /^\s*(re|fwd?|fw)\s*:/i.test(subject)) {
    const { results } = await env.DB.prepare(
      `SELECT thread_id, subject FROM mail WHERE (lower(from_addr) = ?1 OR instr(lower(to_addr), ?1) > 0)
       ORDER BY created_at DESC LIMIT 50`,
    )
      .bind(counterpart.toLowerCase())
      .all<{ thread_id: string; subject: string }>();
    const hit = results.find((r) => baseSubject(r.subject) === base);
    if (hit) return hit.thread_id;
  }
  return crypto.randomUUID();
}

/** Stores one incoming message. Every address at the domain lands here; `alias` records which one. */
export async function storeInbound(env: Env, envelopeFrom: string, envelopeTo: string, raw: ArrayBuffer) {
  const parsed = await PostalMime.parse(raw);
  const fromAddr = parsed.from?.address || envelopeFrom;
  const alias = envelopeTo.split('@')[0].toLowerCase().slice(0, 64);
  const subject = (parsed.subject ?? '').slice(0, 500);
  const body = (parsed.text?.trim() || htmlToText(parsed.html ?? '')).slice(0, MAX_BODY);
  const attachments = (parsed.attachments ?? []).map((a) => a.filename || 'unnamed file').slice(0, 20);
  const thread = await findThread(env, parsed.inReplyTo ?? '', subject, fromAddr);
  await env.DB.prepare(
    `INSERT INTO mail (id, thread_id, direction, alias, from_addr, from_name, to_addr, cc, subject, body,
       message_id, attachments, status, created_at)
     VALUES (?, ?, 'in', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received', ?)`,
  )
    .bind(
      crypto.randomUUID(),
      thread,
      alias,
      fromAddr.slice(0, 320),
      (parsed.from?.name ?? '').slice(0, 200),
      envelopeTo.slice(0, 320),
      (parsed.cc ?? []).map((c) => c.address).filter(Boolean).join(', ').slice(0, 1000),
      subject,
      body,
      (parsed.messageId ?? '').slice(0, 500),
      JSON.stringify(attachments),
      Date.now(),
    )
    .run();
}

async function sendMail(req: Request, env: Env, user: User) {
  const input = await readBody(req);
  const aliasName = str(input.alias, 64).toLowerCase();
  const alias = await env.DB.prepare('SELECT address, label FROM aliases WHERE address = ?')
    .bind(aliasName)
    .first<{ address: string; label: string }>();
  if (!alias) throw new HttpError(400, 'Choose a valid "From" address.');
  const to = addressList(input.to);
  const cc = addressList(input.cc);
  const subject = str(input.subject, 500);
  const body = str(input.body, MAX_BODY);
  if (!to.length) throw new HttpError(400, 'Add at least one recipient.');
  if (to.length + cc.length > 20) throw new HttpError(400, 'At most 20 recipients per message.');
  if (!subject) throw new HttpError(400, 'Add a subject.');
  if (!body) throw new HttpError(400, 'Write a message.');

  if ((await sentToday(env)) >= DAILY_SEND_LIMIT) throw new HttpError(429, 'Daily sending limit reached. Try again tomorrow.');
  if (!env.RESEND_API_KEY && env.DEV_MODE !== '1') throw new HttpError(503, 'Sending is not set up yet: the RESEND_API_KEY secret is missing.');

  const replyToId = str(input.replyToId, 64);
  const parent = replyToId
    ? await env.DB.prepare('SELECT thread_id, message_id FROM mail WHERE id = ?')
        .bind(replyToId)
        .first<{ thread_id: string; message_id: string }>()
    : null;

  const from = `${alias.address}@${env.MAIL_DOMAIN}`;
  const id = crypto.randomUUID();
  const messageId = `<${id}@${env.MAIL_DOMAIN}>`;
  const { status, error } = await deliver(env, { from, fromLabel: alias.label, to, cc, subject, body, inReplyTo: parent?.message_id });

  await env.DB.prepare(
    `INSERT INTO mail (id, thread_id, direction, alias, from_addr, from_name, to_addr, cc, subject, body,
       message_id, status, error, is_read, sent_by, created_at)
     VALUES (?, ?, 'out', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  )
    .bind(
      id,
      parent?.thread_id ?? crypto.randomUUID(),
      alias.address,
      from,
      alias.label,
      to.join(', '),
      cc.join(', '),
      subject,
      body,
      messageId,
      status,
      error,
      user.name,
      Date.now(),
    )
    .run();

  if (status === 'failed') throw new HttpError(502, `The mail service rejected the message: ${error}`);
  return json({ id, status });
}

/* ---------- API ---------- */

async function api(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.replace(/^\/api/, '');
  const method = req.method;

  // Local development only: feed a raw email in, as Cloudflare Email Routing would.
  if (path === '/dev/inbound' && method === 'POST') {
    if (env.DEV_MODE !== '1') throw new HttpError(404, 'Not found');
    await storeInbound(env, url.searchParams.get('from') ?? '', url.searchParams.get('to') ?? '', await req.arrayBuffer());
    return json({ ok: true });
  }

  // Cross-site pages cannot add this header without a CORS preflight, which we never approve.
  if (method !== 'GET' && req.headers.get('x-ruas') !== '1') throw new HttpError(403, 'Request blocked.');

  /* auth */
  if (path === '/auth/login' && method === 'POST') {
    const input = await readBody(req);
    const email = str(input.email, 320).toLowerCase();
    const key = str(input.key, 128);
    const attempt = await env.DB.prepare('SELECT fails, locked_until FROM login_attempts WHERE email = ?')
      .bind(email)
      .first<{ fails: number; locked_until: number }>();
    if (attempt && attempt.locked_until > Date.now()) {
      throw new HttpError(429, 'Too many wrong attempts. Try again in 15 minutes.');
    }
    const row = await env.DB.prepare('SELECT * FROM users WHERE email = ? AND active = 1')
      .bind(email)
      .first<User & { salt: string; pass_hash: string }>();
    const ok = row ? safeEqual(await sha256(row.salt + key), row.pass_hash) : false;
    if (!row || !ok) {
      const fails = (attempt?.fails ?? 0) + 1;
      await env.DB.prepare(
        'INSERT INTO login_attempts (email, fails, locked_until) VALUES (?, ?, ?) ON CONFLICT(email) DO UPDATE SET fails = excluded.fails, locked_until = excluded.locked_until',
      )
        .bind(email, fails >= 5 ? 0 : fails, fails >= 5 ? Date.now() + 15 * 60 * 1000 : 0)
        .run();
      throw new HttpError(401, 'Wrong email or password.');
    }
    if (!(row as unknown as { verified: number }).verified) {
      throw new HttpError(403, 'Confirm your email first. Use "Forgot password" if the link is lost.');
    }
    const token = randomHex();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM login_attempts WHERE email = ?').bind(email),
      env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()),
      env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(
        await sha256(token),
        row.id,
        Date.now() + SESSION_MS,
      ),
    ]);
    return json({ user: { id: row.id, email: row.email, name: row.name, role: row.role } }, 200, {
      'set-cookie': sessionCookie(req, token, SESSION_MS / 1000),
    });
  }
  if (path === '/auth/me' && method === 'GET') return json({ user: await currentUser(req, env) });
  if (path === '/auth/logout' && method === 'POST') {
    const token = readCookie(req, 'ruas_session');
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie(req, '', 0) });
  }

  const student = await studentsApi(req, env, path);
  if (student) return student;

  if (path === '/auth/password' && method === 'POST') {
    const me = await requireRole(req, env, ROLES);
    const input = await readBody(req);
    const row = await env.DB.prepare('SELECT salt, pass_hash FROM users WHERE id = ?')
      .bind(me.id)
      .first<{ salt: string; pass_hash: string }>();
    if (!row || !safeEqual(await sha256(row.salt + str(input.oldKey, 128)), row.pass_hash)) {
      throw new HttpError(400, 'Your current password is wrong.');
    }
    const newKey = str(input.newKey, 128);
    if (newKey.length !== 64) throw new HttpError(400, 'Choose a new password.');
    const salt = randomHex(16);
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET salt = ?, pass_hash = ? WHERE id = ?').bind(salt, await sha256(salt + newKey), me.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').bind(me.id, await sha256(readCookie(req, 'ruas_session'))),
    ]);
    return json({ ok: true });
  }

  /* accounts */
  if (path === '/users') {
    const me = await requireRole(req, env, ACCOUNT_ROLES);
    if (method === 'GET') {
      const { results } = await env.DB.prepare(
        "SELECT id, email, name, role, active FROM users WHERE role != 'student' ORDER BY created_at",
      ).all();
      return json({ users: results });
    }
    if (method === 'POST') {
      const input = await readBody(req);
      const email = str(input.email, 320).toLowerCase();
      const name = str(input.name, 120);
      const role = str(input.role, 20) as Role;
      const key = str(input.key, 128);
      if (!EMAIL_RE.test(email) || !name || !ROLES.includes(role) || role === 'student' || key.length !== 64) {
        throw new HttpError(400, 'Fill in name, email, role and a password.');
      }
      // A technical admin has no mail access, so cannot grant it to a new account either.
      if (me.role === 'admin' && MAIL_ROLES.includes(role)) {
        throw new HttpError(403, 'Only the President or faculty can create mail accounts.');
      }
      const salt = randomHex(16);
      try {
        await env.DB.prepare(
          'INSERT INTO users (id, email, name, role, salt, pass_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        )
          .bind(crypto.randomUUID(), email, name, role, salt, await sha256(salt + key), Date.now())
          .run();
      } catch {
        throw new HttpError(409, 'An account with that email already exists.');
      }
      return json({ ok: true }, 201);
    }
  }
  const userMatch = path.match(/^\/users\/([\w-]+)$/);
  if (userMatch && method === 'PATCH') {
    const me = await requireRole(req, env, ACCOUNT_ROLES);
    if (userMatch[1] === me.id) throw new HttpError(400, 'You cannot disable your own account.');
    const target = await env.DB.prepare('SELECT role FROM users WHERE id = ?').bind(userMatch[1]).first<{ role: Role }>();
    if (!target) throw new HttpError(404, 'Account not found.');
    if (me.role === 'admin' && MAIL_ROLES.includes(target.role)) {
      throw new HttpError(403, 'Only the President or faculty can change mail accounts.');
    }
    const active = (await readBody(req)).active ? 1 : 0;
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET active = ? WHERE id = ?').bind(active, userMatch[1]),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userMatch[1]),
    ]);
    return json({ ok: true });
  }

  /* mail */
  if (path === '/aliases') {
    await requireRole(req, env, MAIL_ROLES);
    if (method === 'GET') {
      const { results } = await env.DB.prepare('SELECT address, label FROM aliases ORDER BY rowid').all();
      return json({ aliases: results, domain: env.MAIL_DOMAIN, canSend: Boolean(env.RESEND_API_KEY), testMode: env.DEV_MODE === '1' });
    }
    if (method === 'POST') {
      const input = await readBody(req);
      const address = str(input.address, 64).toLowerCase();
      const label = str(input.label, 80).replace(/[<>"\r\n]/g, '');
      if (!/^[a-z0-9][a-z0-9._-]*$/.test(address) || !label) throw new HttpError(400, 'Use letters, numbers, dot or dash, and give it a name.');
      await env.DB.prepare('INSERT OR REPLACE INTO aliases (address, label) VALUES (?, ?)').bind(address, label).run();
      return json({ ok: true }, 201);
    }
  }
  if (path === '/mail' && method === 'GET') {
    await requireRole(req, env, MAIL_ROLES);
    const folder = url.searchParams.get('folder') ?? 'inbox';
    const alias = url.searchParams.get('alias') ?? '';
    const q = (url.searchParams.get('q') ?? '').slice(0, 100).toLowerCase();
    const where = [folder === 'sent' ? "direction = 'out' AND archived = 0" : folder === 'archived' ? 'archived = 1' : "direction = 'in' AND archived = 0"];
    const args: string[] = [];
    if (alias) {
      where.push('alias = ?');
      args.push(alias);
    }
    if (q) {
      where.push('instr(lower(subject || \' \' || from_addr || \' \' || from_name || \' \' || to_addr || \' \' || body), ?) > 0');
      args.push(q);
    }
    const { results } = await env.DB.prepare(
      `SELECT id, direction, alias, from_addr, from_name, to_addr, subject, substr(body, 1, 140) AS preview,
         status, is_read, created_at FROM mail WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 100`,
    )
      .bind(...args)
      .all();
    const unread = await env.DB.prepare(
      "SELECT alias, COUNT(*) AS n FROM mail WHERE direction = 'in' AND is_read = 0 AND archived = 0 GROUP BY alias",
    ).all<{ alias: string; n: number }>();
    return json({ mail: results, unread: unread.results });
  }
  if (path === '/mail/send' && method === 'POST') {
    return sendMail(req, env, await requireRole(req, env, MAIL_ROLES));
  }
  const mailMatch = path.match(/^\/mail\/([\w-]+)$/);
  if (mailMatch) {
    await requireRole(req, env, MAIL_ROLES);
    const row = await env.DB.prepare('SELECT thread_id FROM mail WHERE id = ?').bind(mailMatch[1]).first<{ thread_id: string }>();
    if (!row) throw new HttpError(404, 'Message not found.');
    if (method === 'GET') {
      await env.DB.prepare('UPDATE mail SET is_read = 1 WHERE thread_id = ?').bind(row.thread_id).run();
      const { results } = await env.DB.prepare('SELECT * FROM mail WHERE thread_id = ? ORDER BY created_at').bind(row.thread_id).all();
      return json({ thread: results });
    }
    if (method === 'PATCH') {
      const archived = (await readBody(req)).archived ? 1 : 0;
      await env.DB.prepare('UPDATE mail SET archived = ? WHERE thread_id = ?').bind(archived, row.thread_id).run();
      return json({ ok: true });
    }
  }

  /* join applications */
  if (path === '/applications' && method === 'POST') {
    const input = await readBody(req);
    if (str(input.website, 200)) return json({ ok: true }, 201); // honeypot field, bots fill it
    const fullName = str(input.fullName, 120);
    const registerNo = str(input.registerNo, 40).toUpperCase();
    const email = str(input.email, 320).toLowerCase();
    const branch = str(input.branch, 120);
    const year = str(input.year, 40);
    const wings = Array.isArray(input.wings) ? input.wings.map((w) => str(w, 40)).filter(Boolean).slice(0, 6) : [];
    const portfolio = str(input.portfolioUrl, 300);
    if (!fullName || !REGISTER_NO_RE.test(registerNo) || !EMAIL_RE.test(email) || !branch || !wings.length) {
      throw new HttpError(400, 'Check your name, registration number, email, branch and team choice.');
    }
    const ipHash = await sha256(`ip:${req.headers.get('cf-connecting-ip') ?? 'local'}`);
    const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM applications WHERE ip_hash = ? AND created_at > ?')
      .bind(ipHash, Date.now() - 60 * 60 * 1000)
      .first<{ n: number }>();
    // Campus Wi-Fi shares one address, so this stays generous.
    if ((recent?.n ?? 0) >= 60) throw new HttpError(429, 'Too many applications from this network. Try again later.');
    const id = `JOIN-${randomHex(4).toUpperCase()}`;
    try {
      await env.DB.prepare(
        `INSERT INTO applications (id, full_name, register_no, email, branch, year, wings, note, portfolio_url, ip_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(id, fullName, registerNo, email, branch, year, JSON.stringify(wings), str(input.note, 2000), portfolio, ipHash, Date.now())
        .run();
    } catch {
      throw new HttpError(409, 'An application with this registration number already exists.');
    }
    return json({ id }, 201);
  }
  if (path === '/applications' && method === 'GET') {
    await requireRole(req, env, STAFF_ROLES);
    const { results } = await env.DB.prepare(
      'SELECT id, full_name, register_no, email, branch, year, wings, note, portfolio_url, status, created_at FROM applications ORDER BY created_at DESC LIMIT 500',
    ).all();
    return json({ applications: results });
  }
  const appMatch = path.match(/^\/applications\/(JOIN-[A-F0-9]+)$/);
  if (appMatch && method === 'PATCH') {
    await requireRole(req, env, STAFF_ROLES);
    const status = str((await readBody(req)).status, 20);
    if (!['new', 'shortlisted', 'accepted', 'rejected'].includes(status)) throw new HttpError(400, 'Unknown status.');
    await env.DB.prepare('UPDATE applications SET status = ? WHERE id = ?').bind(status, appMatch[1]).run();
    return json({ ok: true });
  }

  const team = await teamsApi(req, env, path);
  if (team) return team;

  const handled = await eventsApi(req, env, url, path);
  if (handled) return handled;

  throw new HttpError(404, 'Not found');
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      const response = await api(req, env, url);
      // Send tickets and certificates just queued, without making the visitor wait.
      if (req.method === 'POST' && response.ok) ctx.waitUntil(flushQueue(env, 10));
      return response;
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      console.error(err);
      return json({ error: 'Something went wrong on the server.' }, 500);
    }
  },

  async scheduled(_event: ScheduledController, env: Env): Promise<void> {
    await sendReminders(env);
    await flushQueue(env, 40);
  },

  // Cloudflare Email Routing: point the domain's catch-all rule at this Worker.
  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    if (message.rawSize > 5_000_000) {
      message.setReject('Message too large (limit 5 MB).');
      return;
    }
    const raw = await new Response(message.raw).arrayBuffer();
    await storeInbound(env, message.from, message.to, raw);
    if (env.BACKUP_FORWARD) await message.forward(env.BACKUP_FORWARD);
  },
};
