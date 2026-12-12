import { useEffect, useState, type FormEvent } from 'react';
import {
  api,
  canManageAccounts,
  canSeeApplications,
  canUseMail,
  deriveKey,
  fetchMe,
  isStaff,
  logout,
  ROLE_LABELS,
  type Role,
  type SessionUser,
} from '../lib/api';
import { MailView } from './MailView';
import { EventsAdmin } from './EventsAdmin';
import { Brand, Shell, SideLogos } from '../ui/kit';

const field = 'ui-field';
const primary = 'ui-btn';

type Tab = 'events' | 'mail' | 'applications' | 'accounts' | 'password';

function GoToSignIn() {
  useEffect(() => {
    window.location.replace('/signin?next=/portal');
  }, []);
  return <Shell><p className="ui-eyebrow">Opening sign in…</p></Shell>;
}

interface Application {
  id: string;
  full_name: string;
  register_no: string;
  email: string;
  branch: string;
  year: string;
  wings: string;
  note: string;
  portfolio_url: string;
  status: string;
  created_at: number;
}

function Applications() {
  const [rows, setRows] = useState<Application[] | null>(null);
  const [error, setError] = useState('');
  const load = () =>
    api<{ applications: Application[] }>('/applications')
      .then((r) => setRows(r.applications))
      .catch((e: Error) => setError(e.message));
  useEffect(() => {
    void load();
  }, []);

  const setStatus = async (id: string, status: string) => {
    try {
      await api(`/applications/${id}`, 'PATCH', { status });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const download = () => {
    const head = ['Reference', 'Name', 'Registration number', 'Email', 'Branch', 'Year', 'Teams', 'Status', 'Applied on', 'Portfolio', 'Note'];
    // A leading =, +, - or @ would run as a formula in Excel, so it gets a quote in front.
    const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
    const lines = (rows ?? []).map((a) =>
      [a.id, a.full_name, a.register_no, a.email, a.branch, a.year, (JSON.parse(a.wings) as string[]).join('; '), a.status, new Date(a.created_at).toLocaleDateString('en-IN'), a.portfolio_url, a.note].map(cell).join(','),
    );
    const url = URL.createObjectURL(new Blob([`﻿${[head.map(cell).join(','), ...lines].join('\r\n')}`], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ruas-ai-club-applications.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="ui-title text-3xl">Join applications {rows ? `(${rows.length})` : ''}</h2>
        <button type="button" onClick={download} disabled={!rows?.length} className={primary}>Download for Excel</button>
      </div>
      {error && <p role="alert" className="ui-error mb-3">{error}</p>}
      <div className="ui-panel overflow-x-auto">
        <table className="ui-table min-w-[760px]">
          <thead><tr>{['Name', 'Registration no.', 'Contact', 'Course', 'Teams', 'Status'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {rows?.length === 0 && <tr><td colSpan={6} className="text-white/50">No applications yet.</td></tr>}
            {rows?.map((a) => (
              <tr key={a.id}>
                <td className="font-semibold">{a.full_name}{a.note && <p className="max-w-xs text-xs font-normal text-white/55">{a.note}</p>}</td>
                <td className="font-mono text-xs">{a.register_no}</td>
                <td>{a.email}</td>
                <td>{a.branch}<br /><span className="text-xs text-white/55">{a.year}</span></td>
                <td>{(JSON.parse(a.wings) as string[]).join(', ')}</td>
                <td>
                  <select aria-label={`Status of ${a.full_name}`} className={field} value={a.status} onChange={(e) => setStatus(a.id, e.target.value)}>
                    {['new', 'shortlisted', 'accepted', 'rejected'].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface Account extends SessionUser {
  active: number;
}

function Accounts({ me }: { me: SessionUser }) {
  const empty = { name: '', email: '', role: 'member' as Role, password: '' };
  const [rows, setRows] = useState<Account[]>([]);
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const roles = (Object.keys(ROLE_LABELS) as Role[]).filter((r) => r !== 'student').filter((r) => me.role !== 'admin' || ['admin', 'member', 'judge', 'organiser'].includes(r));
  const load = () => api<{ users: Account[] }>('/users').then((r) => setRows(r.users)).catch((e: Error) => setError(e.message));
  useEffect(() => {
    void load();
  }, []);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (form.password.length < 10) return setError('Use at least 10 characters for the password.');
    try {
      const key = await deriveKey(form.email, form.password);
      await api('/users', 'POST', { name: form.name, email: form.email, role: form.role, key });
      setForm(empty);
      setMessage('Account created. Share the password privately and ask them to change it.');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const toggle = async (a: Account) => {
    try {
      await api(`/users/${a.id}`, 'PATCH', { active: !a.active });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <ul className="ui-panel divide-y divide-white/10 self-start">
        {rows.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <span className="min-w-0"><b>{a.name}</b> · {ROLE_LABELS[a.role]}<br /><span className="break-all text-xs text-white/55">{a.email}</span></span>
            {a.id !== me.id && <button type="button" onClick={() => toggle(a)} className="ui-ghost">{a.active ? 'Disable' : 'Enable'}</button>}
          </li>
        ))}
      </ul>
      <form onSubmit={create} className="ui-card space-y-3 self-start">
        <h2 className="font-bold">Add an account</h2>
        <input className={field} required aria-label="Full name" placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className={field} required type="email" aria-label="Email" placeholder="Email" autoComplete="off" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <select className={field} aria-label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
          {roles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </select>
        <input className={field} required type="password" aria-label="Temporary password" placeholder="Temporary password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {error && <p role="alert" className="ui-error">{error}</p>}
        {message && <p role="status" className="ui-ok">{message}</p>}
        <button className={primary}>Create account</button>
        <p className="text-xs text-white/55">Mail is visible to President, Vice President and Faculty only.</p>
      </form>
    </div>
  );
}

function ChangePassword({ me }: { me: SessionUser }) {
  const [oldPw, setOld] = useState('');
  const [newPw, setNew] = useState('');
  const [message, setMessage] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (newPw.length < 10) return setMessage('Use at least 10 characters.');
    try {
      await api('/auth/password', 'POST', { oldKey: await deriveKey(me.email, oldPw), newKey: await deriveKey(me.email, newPw) });
      setOld('');
      setNew('');
      setMessage('Password changed.');
    } catch (err) {
      setMessage((err as Error).message);
    }
  };
  return (
    <form onSubmit={submit} className="ui-card max-w-sm space-y-3">
      <h2 className="font-bold">Change password</h2>
      <input className={field} required type="password" aria-label="Current password" placeholder="Current password" autoComplete="current-password" value={oldPw} onChange={(e) => setOld(e.target.value)} />
      <input className={field} required type="password" aria-label="New password" placeholder="New password" autoComplete="new-password" value={newPw} onChange={(e) => setNew(e.target.value)} />
      {message && <p role="status" className="text-sm">{message}</p>}
      <button className={primary}>Save</button>
    </form>
  );
}

export function Portal() {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab | null>(null);

  useEffect(() => {
    document.title = 'Staff portal · RUAS AI Club';
    void fetchMe().then(setUser);
  }, []);

  if (user === undefined) return <Shell><p className="ui-eyebrow">Loading…</p></Shell>;
  if (!user) return <GoToSignIn />;
  if (user.role === 'student' || user.role === 'member') {
    window.location.replace('/account');
    return null;
  }

  const tabs: Array<[Tab, string]> = [
    ...(isStaff(user) || user.role === 'judge' ? [['events', 'Events'] as [Tab, string]] : []),
    ...(canUseMail(user) ? [['mail', 'Mail'] as [Tab, string]] : []),
    ...(canSeeApplications(user) ? [['applications', 'Applications'] as [Tab, string]] : []),
    ...(canManageAccounts(user) ? [['accounts', 'Accounts'] as [Tab, string]] : []),
    ['password', 'Password'],
  ];
  const current = tab ?? tabs[0][0];

  return (
    <div className="ui-page relative">
      <header className="no-print flex flex-wrap items-center gap-3 border-b border-[#f4efe8]/12 bg-[#0c0704]/90 px-4 py-3.5 sm:px-8">
        <Brand />
        <nav aria-label="Portal sections" className="order-last flex w-full gap-1 overflow-x-auto sm:order-none sm:ml-6 sm:w-auto">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)} className="ui-tab" aria-current={current === id}>{label}</button>
          ))}
        </nav>
        <img src="/ramaiah-naac.webp" alt="Ramaiah University of Applied Sciences" className="ml-auto hidden h-9 w-auto lg:block" />
        <span className="ml-auto lg:ml-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#f4efe8]/65">{user.name} · {ROLE_LABELS[user.role]}</span>
        <button type="button" onClick={() => void logout().finally(() => { setUser(null); setTab(null); })} className="ui-ghost">Sign out</button>
      </header>
      <SideLogos contentWidth={1280} />
      <main className="relative z-10 mx-auto max-w-7xl p-4 sm:p-8">
        <div key={current} className="ui-rise">
          {current === 'events' && <EventsAdmin user={user} />}
          {current === 'mail' && <MailView user={user} />}
          {current === 'applications' && <Applications />}
          {current === 'accounts' && <Accounts me={user} />}
          {current === 'password' && <ChangePassword me={user} />}
        </div>
      </main>
    </div>
  );
}
