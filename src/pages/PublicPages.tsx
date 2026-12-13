import { useCallback, useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { api } from '../lib/api';
import { attendanceLetterPdf, certificatePdf, type CertData, type Letter } from '../lib/certificate';
import { downloadBlob, Heading, Shell } from '../ui/kit';
import { LinkPage, SignInPage } from './SignIn';
import { AccountPage } from './Student';
import { RegisterPage } from './Register';

interface PublicEvent {
  id: string;
  title: string;
  category: string;
  date: string;
  time: string;
  venue: string;
  summary: string;
  registrationMode: 'individual' | 'team' | 'both';
}

function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(
    () => api<T>(path).then((d) => { setData(d); setError(''); }).catch((e: Error) => setError(e.message)),
    [path],
  );
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, reload };
}

function Status({ error }: { error: string }) {
  return (
    <Shell>
      {error ? (
        <div className="ui-card"><p className="ui-eyebrow">Sorry</p><p className="mt-3 text-lg">{error}</p><a href="/" className="ui-btn mt-5">Back to the website</a></div>
      ) : (
        <p className="ui-eyebrow">Loading…</p>
      )}
    </Shell>
  );
}

const where = (e: PublicEvent) => `${e.date} · ${e.time} · ${e.venue}`;

function Ticket({ token }: { token: string }) {
  const { data, error } = useLoad<{ name: string; registerNo: string; department: string; status: string; present: boolean; teamName: string; event: PublicEvent; certificates: Array<{ id: string; type: string }> }>(`/ticket/${token}`);
  const [qr, setQr] = useState('');
  useEffect(() => { void QRCode.toDataURL(`${window.location.origin}/ticket/${token}`, { margin: 1, width: 520 }).then(setQr); }, [token]);
  if (!data) return <Status error={error} />;
  const confirmed = data.status === 'confirmed';
  return (
    <Shell>
      <Heading eyebrow={confirmed ? 'Event ticket' : data.status === 'waitlist' ? 'Waiting list' : 'Cancelled'} title={data.event.title} sub={where(data.event)} />
      <div className="ui-card grid gap-6 sm:grid-cols-[1fr_220px] sm:items-center">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4 sm:col-span-2">
          <img src="/ai-club-mark.png" alt="RUAS AI Club" className="h-16 w-auto" />
          <img src="/ramaiah-naac.webp" alt="Ramaiah University of Applied Sciences" className="h-11 w-auto" />
        </div>
        <dl className="space-y-3 text-sm">
          {[['Name', data.name], ['Registration number', data.registerNo], ['Department', data.department], ...(data.teamName ? [['Team', data.teamName]] : []), ['Attendance', data.present ? 'Checked in ✓' : 'Not checked in yet']].map(([k, v]) => (
            <div key={k}><dt className="ui-label">{k}</dt><dd className="mt-0.5 text-base font-semibold">{v}</dd></div>
          ))}
        </dl>
        {confirmed && qr ? <img src={qr} alt="QR code of this ticket" className="w-full max-w-[220px] justify-self-center rounded-[3px] bg-[#eef4ff] p-1" /> : <p className="text-sm text-[#eef4ff]/65">A QR code appears once your seat is confirmed.</p>}
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        {data.present && <a className="ui-btn" href={`/feedback/${token}`}>Give feedback</a>}
        {confirmed && ['Competition', 'Hackathon'].includes(data.event.category) && <a className="ui-btn" href={`/submit/${token}`}>Submit project</a>}
        {data.certificates.map((c) => <a key={c.id} className="ui-ghost" href={`/verify/${c.id}`}>{c.type} certificate →</a>)}
      </div>
    </Shell>
  );
}

function Verify({ id }: { id: string }) {
  if (/^ATT-/i.test(id)) return <AttendanceLetter id={id} />;
  return <VerifyCertificate id={id} />;
}

function AttendanceLetter({ id }: { id: string }) {
  const { data, error } = useLoad<Letter>(`/verify/${id}`);
  const [busy, setBusy] = useState(false);
  if (!data) return <Status error={error} />;
  const download = async () => {
    setBusy(true);
    try {
      downloadBlob(`${data.id}.pdf`, await attendanceLetterPdf(data, `${window.location.origin}/verify/${data.id}`));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell>
      <Heading eyebrow="Attendance letter · approved ✓" title={data.name} sub={`Approved by ${data.approvedBy} on ${new Date(data.approvedAt).toLocaleDateString('en-IN')}`} />
      <dl className="ui-card grid gap-4 sm:grid-cols-2">
        {[['Registration number', data.registerNo], ['Department', `${data.department} · ${data.year}`], ['Event', data.event.title], ['Date and time', `${data.event.date}, ${data.event.time}`], ['Venue', data.event.venue], ['Letter ID', data.id]].map(([k, v]) => <div key={k}><dt className="ui-label">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>)}
      </dl>
      <button type="button" className="ui-btn mt-8" onClick={download} disabled={busy}>{busy ? 'Preparing…' : 'Download signed letter'}</button>
    </Shell>
  );
}

function VerifyCertificate({ id }: { id: string }) {
  const { data, error } = useLoad<CertData & { status: string; issuedAt: number }>(id ? `/verify/${id}` : '/verify/none');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const search = (
    <form className="mt-8 flex gap-2" onSubmit={(e) => { e.preventDefault(); window.location.href = `/verify/${query.trim().toUpperCase()}`; }}>
      <input className="ui-field" aria-label="Certificate ID" placeholder="RUAS-XXXXXXXXXXXX" required value={query} onChange={(e) => setQuery(e.target.value)} />
      <button className="ui-btn">Verify</button>
    </form>
  );
  if (!id) return <Shell><Heading eyebrow="Certificate check" title="Verify a certificate." sub="Type the ID printed on the certificate." />{search}</Shell>;
  if (!data && !error) return <Status error="" />;
  if (!data) return <Shell><Heading eyebrow="Not found" title="No such certificate." sub={error} />{search}</Shell>;
  const valid = data.status === 'issued';
  const download = async () => {
    setBusy(true);
    try {
      downloadBlob(`${data.id}.pdf`, await certificatePdf(data, `${window.location.origin}/verify/${data.id}`));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell>
      <Heading eyebrow={valid ? 'Genuine certificate ✓' : 'Revoked'} title={data.name} sub={valid ? 'Issued by the RUAS AI Club.' : 'This certificate was withdrawn and is no longer valid.'} />
      <dl className="ui-card grid gap-4 sm:grid-cols-2">
        {[['Registration number', data.registerNo], ['School or college', data.college ?? ''], ['Certificate', data.type], ['Event', data.event.title], ['Event date', data.event.date], ['Certificate ID', data.id], ['Issued', new Date(data.issuedAt).toLocaleDateString('en-IN')]].map(([k, v]) => (
          <div key={k}><dt className="ui-label">{k}</dt><dd className="mt-0.5 font-semibold capitalize">{v}</dd></div>
        ))}
      </dl>
      {valid && <button type="button" className="ui-btn mt-8" onClick={download} disabled={busy}>{busy ? 'Preparing…' : 'Download PDF'}</button>}
      {search}
    </Shell>
  );
}

function Feedback({ token }: { token: string }) {
  const { data, error, reload } = useLoad<{ name: string; registerNo: string; event: PublicEvent; eligible: boolean; done: boolean }>(`/feedback/${token}`);
  const [rating, setRating] = useState(0);
  const [liked, setLiked] = useState('');
  const [improve, setImprove] = useState('');
  const [message, setMessage] = useState('');
  if (!data) return <Status error={error} />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try { await api(`/feedback/${token}`, 'POST', { rating, liked, improve }); await reload(); } catch (err) { setMessage((err as Error).message); }
  };
  return (
    <Shell>
      <Heading eyebrow="Feedback" title={data.event.title} sub={`${data.name} · ${data.registerNo}`} />
      {data.done ? <p className="ui-card text-lg">Thank you, your feedback has been received.</p> : !data.eligible ? <p className="ui-card">Feedback opens after you check in at the event.</p> : (
        <form onSubmit={submit} className="ui-card space-y-5">
          <fieldset><legend className="ui-label mb-2">Your rating</legend><div className="flex gap-2">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={rating === n} onClick={() => setRating(n)} className={`h-12 w-12 rounded-[3px] border text-lg font-bold cursor-pointer ${rating >= n ? 'border-[#b8ff2c] bg-[#b8ff2c] text-[#050816]' : 'border-[#eef4ff]/25 text-[#eef4ff]'}`}>{n}</button>)}</div></fieldset>
          <label className="ui-label">What worked well<textarea className="ui-field min-h-24" value={liked} onChange={(e) => setLiked(e.target.value)} /></label>
          <label className="ui-label">What should improve<textarea className="ui-field min-h-24" value={improve} onChange={(e) => setImprove(e.target.value)} /></label>
          {message && <p role="alert" className="ui-error">{message}</p>}
          <button className="ui-btn" disabled={!rating}>Send feedback</button>
        </form>
      )}
    </Shell>
  );
}

function Submit({ token }: { token: string }) {
  const { data, error } = useLoad<{ name: string; registerNo: string; event: PublicEvent; open: boolean; submission: Record<string, string> | null }>(`/submit/${token}`);
  const [form, setForm] = useState({ title: '', description: '', repo: '', demo: '' });
  const [message, setMessage] = useState('');
  const [ok, setOk] = useState('');
  useEffect(() => { if (data?.submission) setForm({ title: data.submission.title, description: data.submission.description, repo: data.submission.repo, demo: data.submission.demo }); }, [data]);
  if (!data) return <Status error={error} />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(''); setOk('');
    try { await api(`/submit/${token}`, 'POST', form); setOk('Saved. You can edit it until submissions close.'); } catch (err) { setMessage((err as Error).message); }
  };
  return (
    <Shell>
      <Heading eyebrow="Project submission" title={data.event.title} sub={`${data.name} · ${data.registerNo}`} />
      {!data.open ? <p className="ui-card">Submissions are closed.</p> : (
        <form onSubmit={submit} className="ui-card space-y-4">
          <label className="ui-label">Project title<input className="ui-field" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
          <label className="ui-label">Description<textarea className="ui-field min-h-32" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <label className="ui-label">Code link<input className="ui-field" type="url" placeholder="https://github.com/…" value={form.repo} onChange={(e) => setForm({ ...form, repo: e.target.value })} /></label>
          <label className="ui-label">Demo link<input className="ui-field" type="url" placeholder="https://…" value={form.demo} onChange={(e) => setForm({ ...form, demo: e.target.value })} /></label>
          {message && <p role="alert" className="ui-error">{message}</p>}
          {ok && <p role="status" className="ui-ok">{ok}</p>}
          <button className="ui-btn">Save submission</button>
        </form>
      )}
    </Shell>
  );
}

function Leaderboard({ id }: { id: string }) {
  const { data, error } = useLoad<{ event: PublicEvent; rows: Array<{ title: string; team: string; score: number | null }> }>(`/events/${id}/leaderboard`);
  if (!data) return <Status error={error} />;
  const top = Math.max(1, ...data.rows.map((r) => r.score ?? 0));
  return (
    <Shell>
      <Heading eyebrow="Leaderboard" title={data.event.title} />
      <ol className="space-y-3">
        {data.rows.map((r, i) => (
          <li key={i} className="ui-panel ui-rise p-4" style={{ animationDelay: `${i * 80}ms` }}>
            <div className="flex items-baseline justify-between gap-4"><p><span className="ui-eyebrow mr-3">{String(i + 1).padStart(2, '0')}</span><b>{r.title}</b>{r.team && <span className="text-[#eef4ff]/60"> · {r.team}</span>}</p><p className="font-display text-2xl font-bold">{r.score ?? '–'}<span className="text-sm text-[#eef4ff]/50"> /30</span></p></div>
            <div className="mt-2 h-1 bg-[#eef4ff]/12"><div className="h-1 bg-[#b8ff2c]" style={{ width: `${((r.score ?? 0) / top) * 100}%` }} /></div>
          </li>
        ))}
        {!data.rows.length && <li className="ui-panel p-6 text-[#eef4ff]/65">No submissions yet.</li>}
      </ol>
    </Shell>
  );
}

/** Returns the page for a public link, or null for the landing page. */
export function publicRoute(path: string) {
  const [, page, id = '', extra = ''] = path.split('/');
  if (page === 'signin') return <SignInPage />;
  if (page === 'account') return <AccountPage />;
  if ((page === 'confirm' || page === 'reset') && id) return <LinkPage token={id} />;
  if (page === 'register' && id) return <RegisterPage id={id} />;
  if (page === 'join' && id && extra) return <RegisterPage id={id} invite={extra} />;
  if (page === 'ticket' && id) return <Ticket token={id} />;
  if (page === 'verify') return <Verify id={id} />;
  if (page === 'feedback' && id) return <Feedback token={id} />;
  if (page === 'submit' && id) return <Submit token={id} />;
  if (page === 'leaderboard' && id) return <Leaderboard id={id} />;
  return null;
}
