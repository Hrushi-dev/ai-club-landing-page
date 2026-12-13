export type Role = 'admin' | 'president' | 'vice_president' | 'faculty' | 'member' | 'judge' | 'student' | 'organiser';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export const RUAS_COLLEGE = 'M S Ramaiah University of Applied Sciences';

export const ROLE_LABELS: Record<Role, string> = {
  president: 'President',
  vice_president: 'Vice President',
  faculty: 'Faculty',
  admin: 'Admin',
  member: 'Team Member',
  judge: 'Judge',
  student: 'Student',
  organiser: 'Organising Team',
};

export const canUseMail = (u: SessionUser | null) =>
  !!u && ['president', 'vice_president', 'faculty'].includes(u.role);
export const isStaff = (u: SessionUser | null) =>
  !!u && ['admin', 'president', 'vice_president', 'faculty', 'organiser', 'member'].includes(u.role);
/** Membership applications are for club leadership, faculty and admin. */
export const canSeeApplications = (u: SessionUser | null) =>
  !!u && ['admin', 'president', 'vice_president', 'faculty'].includes(u.role);
export const canManageAccounts = (u: SessionUser | null) =>
  !!u && ['admin', 'president', 'faculty'].includes(u.role);

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: method === 'GET' ? undefined : { 'content-type': 'application/json', 'x-ruas': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection.');
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error ?? 'The server is not available right now.');
  return data;
}

/**
 * The password is stretched in the browser (PBKDF2), so it never leaves the device.
 * The server only stores a salted hash of the result. Keep in step with scripts/create-user.mjs.
 */
export async function deriveKey(email: string, password: string): Promise<string> {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 310_000, salt: enc.encode(`ruasai:v1:${email.trim().toLowerCase()}`) },
    base,
    256,
  );
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function login(email: string, password: string): Promise<SessionUser> {
  const key = await deriveKey(email, password);
  return (await api<{ user: SessionUser }>('/auth/login', 'POST', { email: email.trim(), key })).user;
}

export async function fetchMe(): Promise<SessionUser | null> {
  try {
    return (await api<{ user: SessionUser | null }>('/auth/me')).user;
  } catch {
    return null;
  }
}

export const logout = () => api('/auth/logout', 'POST', {});
