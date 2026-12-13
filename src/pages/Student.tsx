import { useCallback, useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { api, fetchMe, isStaff, logout, RUAS_COLLEGE, type SessionUser } from '../lib/api';
import { Heading, Shell } from '../ui/kit';
import { YEARS } from './SignIn';

export interface Profile { name: string; email: string; registerNo: string; college: string; department: string; year: string }
export interface Ticket {
  token: string;
  status: string;
  eventId: string;
  present: boolean;
  teamName: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  category: string;
  over: boolean;
  certificates: Array<{ id: string; type: string }>;
  claim: null | { id: string; status: string; reason: string };
  canClaim: boolean;
}

/** Sends visitors who are not signed in to the sign-in screen, then brings them back. */
export function useSignedIn() {
  const [state, setState] = useState<{ user: SessionUser; profile: Profile | null } | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    const user = await fetchMe();
    if (!user) return window.location.replace(`/signin?next=${encodeURIComponent(window.location.pathname)}`);
    try {
      setState({ user, profile: (await api<{ profile: Profile | null }>('/me/profile')).profile });
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { state, error, reload };
}

export function ProfileForm({ user, profile, onSaved }: { user: SessionUser; profile: Profile | null; onSaved: () => void }) {
  const [f, setF] = useState({ name: profile?.name ?? user.name, registerNo: profile?.registerNo ?? '', college: profile?.college ?? '', department: profile?.department ?? '', year: profile?.year ?? '1st Year' });
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api('/me/profile', 'POST', f);
      setError('');
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    }
  };
  return (
    <form onSubmit={submit} className="ui-card grid gap-4 sm:grid-cols-2">
      <label className="ui-label sm:col-span-2">Full name<input className="ui-field" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="ui-label sm:col-span-2">School or college{profile && ' (fixed)'}<input className="ui-field disabled:opacity-50" required disabled={!!profile} list="colleges" value={f.college} onChange={(e) => setF({ ...f, college: e.target.value })} /></label>
      <datalist id="colleges"><option value={RUAS_COLLEGE} /></datalist>
      <label className="ui-label">Registration / roll no.{profile && ' (fixed)'}<input className="ui-field disabled:opacity-50" required disabled={!!profile} value={f.registerNo} onChange={(e) => setF({ ...f, registerNo: e.target.value.toUpperCase() })} /></label>
      <label className="ui-label">Class or year<select className="ui-field" value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select></label>
      <label className="ui-label sm:col-span-2">Department or stream<input className="ui-field" required value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })} /></label>
      {error && <p role="alert" className="ui-error sm:col-span-2">{error}</p>}
      <button className="ui-btn sm:col-span-2">Save profile</button>
    </form>
  );
}

function Qr({ token }: { token: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => { void QRCode.toDataURL(`${window.location.origin}/ticket/${token}`, { margin: 1, width: 300 }).then(setSrc); }, [token]);
  return src ? <a href={`/ticket/${token}`}><img src={src} alt="QR ticket" className="h-28 w-28 rounded-[3px] bg-[#eef4ff] p-1" /></a> : null;
}

function TicketCard({ t, onClaim }: { t: Ticket; onClaim: () => void }) {
  return (
    <li className="ui-panel flex flex-wrap items-start justify-between gap-4 p-4">
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg font-bold">{t.title}</p>
        <p className="text-sm text-white/55">{t.date} · {t.time} · {t.venue}</p>
        <p className="mt-2 flex flex-wrap gap-2"><span className="ui-chip">{t.category}</span><span className="ui-chip">{t.present ? 'attended ✓' : t.status === 'waitlist' ? 'waiting list' : t.over ? 'completed' : 'confirmed'}</span>{t.teamName && <span className="ui-chip">team {t.teamName}</span>}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a className="ui-ghost" href={`/ticket/${t.token}`}>Open ticket</a>
          {t.certificates.map((c) => <a key={c.id} className="ui-btn capitalize" href={`/verify/${c.id}`}>{c.type} certificate</a>)}
          {t.canClaim && !t.claim && <button type="button" className="ui-btn" onClick={onClaim}>Claim attendance</button>}
          {t.claim?.status === 'requested' && <span className="ui-chip self-center !border-[#b8ff2c]/55 !text-[#b8ff2c]">attendance claim waiting for faculty</span>}
          {t.claim?.status === 'approved' && <a className="ui-btn" href={`/verify/${t.claim.id}`}>Signed attendance letter</a>}
          {t.claim?.status === 'rejected' && <><span className="ui-error self-center">Claim not approved{t.claim.reason && `: ${t.claim.reason}`}</span><button type="button" className="ui-ghost" onClick={onClaim}>Ask again</button></>}
        </div>
        {t.present && !t.certificates.length && <p className="mt-2 text-xs text-white/45">Your certificate appears here after faculty approves it.</p>}
      </div>
      {t.status === 'confirmed' && !t.over && !t.present && <Qr token={t.token} />}
    </li>
  );
}

export function AccountPage() {
  const { state, error, reload } = useSignedIn();
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [teams, setTeams] = useState<Array<{ eventId: string; name: string; code: string; size: number; title: string }>>([]);
  const [events, setEvents] = useState<Array<{ id: string; title: string; date: string; status: string }>>([]);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState('');
  const load = useCallback(() => {
    void api<{ tickets: Ticket[] }>('/me/tickets').then((r) => setTickets(r.tickets)).catch(() => setTickets([]));
    void api<{ teams: typeof teams }>('/me/teams').then((r) => setTeams(r.teams)).catch(() => { });
  }, []);
  useEffect(() => {
    document.title = 'My account · RUAS AI Club';
    load();
    void api<{ events: Array<{ id: string; title: string; date: string; status: string }> | null }>('/events').then((r) => setEvents(r.events ?? [])).catch(() => { });
  }, [load]);
  if (!state) return <Shell><p className={error ? 'ui-error' : 'ui-eyebrow'}>{error || 'Loading…'}</p></Shell>;
  const { user, profile } = state;
  const coming = tickets?.filter((t) => !t.present && !t.over) ?? [];
  const done = tickets?.filter((t) => t.present || t.over) ?? [];
  const open = events.filter((e) => e.status === 'upcoming' && !tickets?.some((t) => t.eventId === e.id) && !teams.some((t) => t.eventId === e.id));
  const claim = (eventId: string) =>
    api('/me/claims', 'POST', { eventId }).then(() => { setMessage(''); load(); }).catch((e: Error) => setMessage(e.message));

  return (
    <Shell wide>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <Heading eyebrow="My account" title={`Hi, ${user.name.split(' ')[0]}.`} sub={user.email} />
        <div className="flex gap-2">
          {(isStaff(user) || user.role === 'judge') && <a className="ui-btn" href="/portal">Admin portal →</a>}
          <button type="button" className="ui-ghost" onClick={() => void logout().finally(() => { window.location.href = '/'; })}>Sign out</button>
        </div>
      </div>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <section>
          <p className="ui-eyebrow mb-3">My profile</p>
          {!profile || editing ? (
            <ProfileForm user={user} profile={profile} onSaved={() => { setEditing(false); void reload(); }} />
          ) : (
            <div className="ui-card">
              <dl className="space-y-3">
                {[['Name', profile.name], ['School or college', profile.college], ['Registration / roll no.', profile.registerNo], ['Department or stream', profile.department], ['Class or year', profile.year]].map(([k, v]) => <div key={k}><dt className="ui-label">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>)}
              </dl>
              <button type="button" className="ui-ghost mt-5" onClick={() => setEditing(true)}>Edit profile</button>
            </div>
          )}
        </section>
        <section className="min-w-0 space-y-10">
          {message && <p role="alert" className="ui-error">{message}</p>}
          {teams.length > 0 && (
            <div>
              <p className="ui-eyebrow mb-3">Teams not yet submitted</p>
              <ul className="space-y-3">{teams.map((t) => <li key={t.eventId} className="ui-panel flex flex-wrap items-center justify-between gap-3 border-[#b8ff2c]/35 p-4"><div><p className="font-semibold">{t.name} · {t.title}</p><p className="text-sm text-[#eef4ff]/65"><span className="font-mono">{t.code}</span> · {t.size} member{t.size === 1 ? '' : 's'}</p></div><a className="ui-btn" href={`/register/${t.eventId}`}>Open team →</a></li>)}</ul>
            </div>
          )}
          <div>
            <p className="ui-eyebrow mb-3">My upcoming tickets</p>
            <ul className="space-y-3">
              {tickets && !coming.length && <li className="ui-panel p-5 text-sm text-white/55">No upcoming registrations.</li>}
              {coming.map((t) => <TicketCard key={t.token} t={t} onClaim={() => void claim(t.eventId)} />)}
            </ul>
          </div>
          <div>
            <p className="ui-eyebrow mb-3">My participation and certificates</p>
            <ul className="space-y-3">
              {tickets && !done.length && <li className="ui-panel p-5 text-sm text-white/55">Events you attend will be listed here with your certificates.</li>}
              {done.map((t) => <TicketCard key={t.token} t={t} onClaim={() => void claim(t.eventId)} />)}
            </ul>
          </div>
          <div>
            <p className="ui-eyebrow mb-3">Open events</p>
            <ul className="space-y-3">
              {!open.length && <li className="ui-panel p-5 text-sm text-white/55">Nothing new to register for right now.</li>}
              {open.map((e) => <li key={e.id} className="ui-panel flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">{e.title}</p><p className="text-sm text-white/55">{e.date}</p></div><a className="ui-btn" href={`/register/${e.id}`}>Register →</a></li>)}
            </ul>
          </div>
        </section>
      </div>
    </Shell>
  );
}
