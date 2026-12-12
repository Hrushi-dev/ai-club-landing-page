import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { Heading, Shell } from '../ui/kit';
import { ProfileForm, useSignedIn, type Ticket } from './Student';

interface PublicEvent {
  title: string;
  category: string;
  date: string;
  time: string;
  venue: string;
  summary: string;
  registrationMode: 'individual' | 'team' | 'both';
}
interface EventInfo { event: PublicEvent; seatsLeft: number; seatsTotal: number }
interface Member { id: string; name: string; registerNo: string; college: string; leader: boolean; me: boolean }
interface TeamState {
  min: number;
  max: number;
  team: null | { name: string; code: string; submitted: boolean; isLeader: boolean; members: Member[] };
}

export function RegisterPage({ id, invite }: { id: string; invite?: string }) {
  const [data, setData] = useState<EventInfo | null>(null);
  const [loadError, setLoadError] = useState('');
  const load = useCallback(() => api<EventInfo>(`/events/${id}/public`).then(setData).catch((e: Error) => setLoadError(e.message)), [id]);
  useEffect(() => { void load(); }, [load]);
  if (!data) {
    return <Shell>{loadError ? <div className="ui-card"><p className="ui-eyebrow">Sorry</p><p className="mt-3 text-lg">{loadError}</p><a href="/" className="ui-btn mt-5">Back to the website</a></div> : <p className="ui-eyebrow">Loading…</p>}</Shell>;
  }
  return <Register id={id} invite={invite} info={data} refresh={load} />;
}

function Register({ id, invite, info, refresh }: { id: string; invite?: string; info: EventInfo; refresh: () => void }) {
  const { state, error, reload } = useSignedIn();
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [team, setTeam] = useState<TeamState | null>(null);
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const tried = useRef(false);
  const { event, seatsLeft, seatsTotal } = info;
  const teamEvent = event.registrationMode !== 'individual';
  const profile = state?.profile;

  const sync = useCallback(async () => {
    const mine = (await api<{ tickets: Ticket[] }>('/me/tickets')).tickets;
    setTickets(mine);
    if (teamEvent) setTeam(await api<TeamState>(`/events/${id}/team`));
  }, [id, teamEvent]);

  const act = async (fn: () => Promise<unknown>, success = '') => {
    setBusy(true);
    setMessage('');
    setNotice('');
    try {
      await fn();
      setNotice(success);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      await sync().catch(() => { });
      refresh();
      setBusy(false);
    }
  };

  useEffect(() => {
    if (profile) void sync().catch((e: Error) => setMessage(e.message));
  }, [profile, sync]);

  // Teammates appear on the leader's screen without reloading.
  useEffect(() => {
    if (!team?.team || team.team.submitted) return;
    const timer = window.setInterval(() => void sync().catch(() => { }), 5000);
    return () => window.clearInterval(timer);
  }, [team?.team, sync]);

  const existing = tickets?.find((t) => t.eventId === id);

  // Opened from an invite link: join as soon as we know who this is.
  useEffect(() => {
    if (!invite || tried.current || !profile || !team || tickets === null) return;
    tried.current = true;
    try { localStorage.removeItem('ruas_next'); } catch { /* private window */ }
    if (existing) return;
    if (team.team) {
      if (team.team.code !== invite.toUpperCase()) setMessage('You are already in another team for this event. Leave it first to use this invite.');
      return;
    }
    void act(() => api(`/events/${id}/team/join`, 'POST', { code: invite }), 'You joined the team.');
  }, [invite, profile, team, tickets, existing]); // eslint-disable-line react-hooks/exhaustive-deps

  const heading = <Heading eyebrow={`${invite ? 'Team invite' : 'Register'} · ${event.category}`} title={event.title} sub={<>{event.date} · {event.time} · {event.venue}<br />{event.summary}</>} />;
  if (!state) return <Shell><p className={error ? 'ui-error' : 'ui-eyebrow'}>{error || 'Loading…'}</p></Shell>;
  if (!profile) {
    return <Shell>{heading}<p className="mb-4 text-white/70">Save your details once to register.</p><ProfileForm user={state.user} profile={null} onSaved={() => void reload()} /></Shell>;
  }
  if (tickets === null || (teamEvent && !team)) return <Shell>{heading}<p className={message ? 'ui-error' : 'ui-eyebrow'}>{message || 'Loading…'}</p></Shell>;

  const messages = (
    <>
      {message && <p role="alert" className="ui-error">{message}</p>}
      {notice && <p role="status" className="ui-ok">{notice}</p>}
    </>
  );

  if (existing) {
    return (
      <Shell>
        {heading}
        <div className="ui-card space-y-4">
          <p className="ui-eyebrow">{existing.status === 'waitlist' ? 'Waiting list' : 'Registered ✓'}</p>
          <p className="text-lg">{existing.status === 'waitlist' ? 'You are on the waiting list. We will tell you if a seat opens.' : `Your seat is confirmed${existing.teamName ? ` with team ${existing.teamName}` : ''}.`}</p>
          <div className="flex flex-wrap gap-3"><a className="ui-btn" href={`/ticket/${existing.token}`}>Show my QR ticket →</a><a className="ui-ghost" href="/account">My account</a></div>
          {messages}
        </div>
      </Shell>
    );
  }

  const seats = (
    <div className="mb-6">
      <p className="font-mono text-[11px] uppercase tracking-widest text-[#f4efe8]/65">{seatsLeft > 0 ? `${seatsLeft} of ${seatsTotal} seats left` : 'Full · joining the waiting list'}</p>
      <div className="mt-2 h-1 bg-[#f4efe8]/12"><div className="h-1 bg-[#ffb347] transition-all duration-700" style={{ width: `${Math.min(100, (1 - seatsLeft / seatsTotal) * 100)}%` }} /></div>
    </div>
  );
  const who = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="ui-eyebrow">You</p><p className="mt-2 text-lg font-semibold">{profile.name}</p><p className="font-mono text-xs text-white/60">{profile.registerNo} · {profile.college} · {profile.year}</p></div>
      <a className="text-xs text-white/55 underline hover:text-white" href="/account">Edit profile</a>
    </div>
  );

  const current = team?.team;
  if (current) {
    const link = `${window.location.origin}/join/${id}/${current.code}`;
    const copy = (text: string, done: string) => navigator.clipboard.writeText(text).then(() => setNotice(done)).catch(() => setMessage('Copy it by hand: ' + text));
    const share = () => {
      const payload = { title: `Join team ${current.name}`, text: `Join my team "${current.name}" for ${event.title}. Code: ${current.code}`, url: link };
      if (navigator.share) void navigator.share(payload).catch(() => { });
      else void copy(link, 'Invite link copied.');
    };
    const short = team!.min - current.members.length;
    return (
      <Shell>
        {heading}
        {seats}
        <div className="ui-card space-y-6">
          <div>
            <p className="ui-eyebrow">Team {current.name}</p>
            <p className="ui-title mt-3 select-all break-all text-[34px] sm:text-[44px]">{current.code}</p>
            <p className="mt-1 text-sm text-white/60">Share the link: your friend signs in and joins automatically.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="ui-btn" onClick={share}>Share invite link</button>
              <button type="button" className="ui-ghost" onClick={() => void copy(link, 'Invite link copied.')}>Copy link</button>
              <button type="button" className="ui-ghost" onClick={() => void copy(current.code, 'Code copied.')}>Copy code</button>
              <a className="ui-ghost" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Join my team "${current.name}" for ${event.title}: ${link}`)}`}>WhatsApp</a>
            </div>
          </div>
          <div className="border-t border-white/10 pt-4">
            <p className="ui-label mb-3">Members {current.members.length} / {team!.max} (at least {team!.min})</p>
            <ul className="space-y-2">
              {current.members.map((m) => (
                <li key={m.id} className="ui-panel ui-rise flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0"><p className="font-semibold">{m.name}{m.me && <span className="text-white/45"> (you)</span>} {m.leader && <span className="ui-chip ml-1">leader</span>}</p><p className="truncate font-mono text-xs text-white/55">{m.registerNo} · {m.college}</p></div>
                  {current.isLeader && !m.leader && <button type="button" className="ui-ghost" disabled={busy} onClick={() => act(() => api(`/events/${id}/team/remove`, 'POST', { userId: m.id }))}>Remove</button>}
                </li>
              ))}
              {Array.from({ length: Math.max(0, short) }, (_, i) => <li key={i} className="rounded-[3px] border border-dashed border-white/15 p-3 text-sm text-white/40">Waiting for a teammate…</li>)}
            </ul>
          </div>
          {messages}
          {current.isLeader ? (
            <button type="button" className="ui-btn w-full !py-4 !text-base" disabled={busy || short > 0} onClick={() => window.confirm('Submit this team? Members cannot be changed afterwards.') && act(() => api(`/events/${id}/team/submit`, 'POST', {}), 'Team submitted.')}>
              {short > 0 ? `Need ${short} more to submit` : 'Submit team and confirm registration →'}
            </button>
          ) : <p className="text-sm text-white/70">Your team leader submits the team to confirm the registration.</p>}
          <button type="button" className="text-xs text-white/50 underline hover:text-white cursor-pointer" disabled={busy} onClick={() => window.confirm(current.isLeader ? 'Disband the whole team?' : 'Leave this team?') && act(() => api(`/events/${id}/team/leave`, 'POST', {}))}>{current.isLeader ? 'Disband team' : 'Leave team'}</button>
        </div>
      </Shell>
    );
  }

  const create = (e: FormEvent) => { e.preventDefault(); void act(() => api(`/events/${id}/team`, 'POST', { name }), 'Team created. Share the code.'); };
  const join = (e: FormEvent) => { e.preventDefault(); void act(() => api(`/events/${id}/team/join`, 'POST', { code }), 'You joined the team.'); };

  return (
    <Shell>
      {heading}
      {seats}
      <div className="ui-card space-y-6">
        {who}
        {event.registrationMode !== 'team' && (
          <button type="button" className="ui-btn w-full !py-4 !text-base" disabled={busy} onClick={() => act(() => api(`/events/${id}/register`, 'POST', {}))}>{seatsLeft > 0 ? 'Register in one tap →' : 'Join waiting list →'}</button>
        )}
        {teamEvent && (
          <div className="grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
            <form onSubmit={create} className="ui-panel flex flex-col gap-3 p-4">
              <p className="ui-eyebrow">Create a team</p>
              <label className="ui-label">Team name<input className="ui-field" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
              <button className="ui-btn mt-auto" disabled={busy}>Create team</button>
            </form>
            <form onSubmit={join} className="ui-panel flex flex-col gap-3 p-4">
              <p className="ui-eyebrow">Join a team</p>
              <label className="ui-label">Team code<input className="ui-field" required placeholder="RUAS-XXXXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></label>
              <button className="ui-btn mt-auto" disabled={busy}>Join team</button>
            </form>
          </div>
        )}
        {messages}
        <p className="text-xs text-white/45">Students of any school or college can take part. Your details are shared only with the organisers and your team.</p>
      </div>
    </Shell>
  );
}
