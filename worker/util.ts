export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  MAIL_DOMAIN: string;
  /** Public address used in links inside emails. */
  SITE_URL?: string;
  BACKUP_FORWARD?: string;
  /** Secret. Without it nothing can be sent to the outside world. */
  RESEND_API_KEY?: string;
  /** Local development only (.dev.vars). Enables test sending and the fake inbound endpoint. */
  DEV_MODE?: string;
}

export type Role = 'admin' | 'president' | 'vice_president' | 'faculty' | 'member' | 'judge' | 'student' | 'organiser';
export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export const ROLES: Role[] = ['admin', 'president', 'vice_president', 'faculty', 'member', 'judge', 'student', 'organiser'];
/** Who may read and send the shared club mail. */
export const MAIL_ROLES: Role[] = ['president', 'vice_president', 'faculty'];
/** Who may run events and see student records. */
export const STAFF_ROLES: Role[] = ['admin', 'president', 'vice_president', 'faculty'];
/** Who may run events (participants, check-in, certificates, reports). Open to all club team members. */
export const EVENT_ROLES: Role[] = [...STAFF_ROLES, 'organiser', 'member'];
/** Who may create and disable accounts. */
export const ACCOUNT_ROLES: Role[] = ['admin', 'president', 'faculty'];
/** Who approves events, certificates and reports. */
export const FACULTY: Role[] = ['faculty'];

export const DAILY_SEND_LIMIT = 100;
export const RUAS_COLLEGE = 'M S Ramaiah University of Applied Sciences';
export const REGISTER_NO_RE = /^[A-Z0-9/-]{5,40}$/;
export const EMAIL_RE = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  });

export const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
export const randomHex = (bytes = 32) => hex(crypto.getRandomValues(new Uint8Array(bytes)).buffer as ArrayBuffer);
export const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const data = await req.json();
    if (data && typeof data === 'object') return data as Record<string, unknown>;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, 'Invalid request body');
}

export function readCookie(req: Request, name: string) {
  const match = (req.headers.get('cookie') ?? '').match(new RegExp(`(?:^|; )${name}=([^;]+)`));
  return match?.[1] ?? '';
}

export async function currentUser(req: Request, env: Env): Promise<User | null> {
  const token = readCookie(req, 'ruas_session');
  if (!token) return null;
  return env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`,
  )
    .bind(await sha256(token), Date.now())
    .first<User>();
}

export async function requireRole(req: Request, env: Env, roles: Role[]): Promise<User> {
  const user = await currentUser(req, env);
  if (!user) throw new HttpError(401, 'Please sign in.');
  if (!roles.includes(user.role)) throw new HttpError(403, 'Your account does not have access to this.');
  return user;
}

/* ---------- outgoing mail ---------- */

export async function sentToday(env: Env) {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM mail WHERE direction = 'out' AND status = 'sent' AND created_at > ?",
  )
    .bind(Date.now() - 24 * 60 * 60 * 1000)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export interface Outgoing {
  from: string;
  fromLabel: string;
  to: string[];
  cc?: string[];
  subject: string;
  body: string;
  inReplyTo?: string;
}

/** Hands one message to the mail provider. */
export async function deliver(env: Env, m: Outgoing): Promise<{ status: 'sent' | 'test' | 'failed' | 'queued'; error: string }> {
  if (!env.RESEND_API_KEY) return { status: env.DEV_MODE === '1' ? 'test' : 'queued', error: '' };
  const headers: Record<string, string> = {};
  if (m.inReplyTo) {
    headers['In-Reply-To'] = m.inReplyTo;
    headers['References'] = m.inReplyTo;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: `${m.fromLabel} <${m.from}>`,
      to: m.to,
      cc: m.cc?.length ? m.cc : undefined,
      subject: m.subject,
      text: m.body,
      reply_to: m.from,
      headers,
    }),
  });
  return res.ok ? { status: 'sent', error: '' } : { status: 'failed', error: (await res.text()).slice(0, 500) };
}

/** Automatic mail (tickets, certificates, reminders) goes into a queue so the daily limit is never lost. */
export function queueMail(env: Env, to: string, subject: string, body: string) {
  const id = crypto.randomUUID();
  return env.DB.prepare(
    `INSERT INTO mail (id, thread_id, direction, alias, from_addr, from_name, to_addr, subject, body, message_id,
       status, is_read, sent_by, created_at)
     VALUES (?, ?, 'out', 'events', ?, 'Events, RUAS AI Club', ?, ?, ?, ?, 'queued', 1, 'Automatic', ?)`,
  ).bind(id, crypto.randomUUID(), `events@${env.MAIL_DOMAIN}`, to, subject, body, `<${id}@${env.MAIL_DOMAIN}>`, Date.now());
}

export async function flushQueue(env: Env, max = 20) {
  if (!env.RESEND_API_KEY && env.DEV_MODE !== '1') return;
  const room = env.RESEND_API_KEY ? DAILY_SEND_LIMIT - (await sentToday(env)) : max;
  if (room <= 0) return;
  const { results } = await env.DB.prepare("SELECT * FROM mail WHERE status = 'queued' ORDER BY created_at LIMIT ?")
    .bind(Math.min(max, room))
    .all<{ id: string; from_addr: string; from_name: string; to_addr: string; subject: string; body: string }>();
  for (const m of results) {
    const r = await deliver(env, { from: m.from_addr, fromLabel: m.from_name, to: [m.to_addr], subject: m.subject, body: m.body });
    await env.DB.prepare('UPDATE mail SET status = ?, error = ?, created_at = ? WHERE id = ?')
      .bind(r.status, r.error, Date.now(), m.id)
      .run();
  }
}
