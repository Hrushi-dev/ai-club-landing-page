import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import jsQR from 'jsqr';
import { ArrowDown, ArrowLeft, ArrowUp, Trash2 } from 'lucide-react';
import { api, isStaff, type SessionUser } from '../lib/api';
import { certificatePdf, type CertTemplate } from '../lib/certificate';
import { readImageFileAsDataUrl, saveEvent } from '../lib/eventStore';
import type { ClubEvent } from '../data/events';
import { downloadBlob, downloadCsv } from '../ui/kit';
import { SakugaCoverDropzone } from '../components/SakugaCoverDropzone';

interface Row {
  event: ClubEvent;
  approval: 'pending' | 'approved' | 'rejected';
  reason: string;
  taken: number;
  waiting: number;
  leaderboardPublic: boolean;
}
interface Person {
  id: string;
  register_no: string;
  college: string;
  name: string;
  email: string;
  department: string;
  year: string;
  status: string;
  checked_in_at: number | null;
  check_method: string;
  team_name: string;
}

/** Runs an action, reports its error, and refreshes. */
function useAction(reload: () => Promise<unknown>) {
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const run = async (fn: () => Promise<unknown>, success = '') => {
    setError('');
    setOk('');
    try {
      await fn();
      setOk(success);
      await reload();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  };
  const note = (
    <>
      {error && <p role="alert" className="ui-error my-3">{error}</p>}
      {ok && <p role="status" className="ui-ok my-3">{ok}</p>}
    </>
  );
  return { run, note, setError };
}

function useData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(
    () => api<T>(path).then((d) => { setData(d); setError(''); }).catch((e: Error) => setError(e.message)),
    [path],
  );
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, reload };
}

const toDisplayDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const toIsoDate = (d: string) => {
  const t = new Date(`${d} 12:00:00`);
  return Number.isNaN(t.getTime()) ? '' : t.toISOString().slice(0, 10);
};
const to12h = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};
const to24h = (s: string) => {
  const m = s.match(/(\d{1,2}):(\d{2})\s*([AP]M)?/i);
  if (!m) return '10:00';
  let h = Number(m[1]);
  if (m[3]) h = (h % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${m[2]}`;
};
const toEnd24h = (s: string) => {
  const matches = [...s.matchAll(/(\d{1,2}):(\d{2})\s*([AP]M)?/gi)];
  if (matches.length < 2) return '';
  const m = matches[matches.length - 1];
  let h = Number(m[1]);
  if (m[3]) h = (h % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${m[2]}`;
};

function EventForm({ event, onDone }: { event: ClubEvent | null; onDone: (message: string) => void }) {
  const [f, setF] = useState({
    title: event?.title ?? '',
    category: event?.category ?? 'Workshop',
    date: event ? toIsoDate(event.date) : '',
    time: event ? to24h(event.time) : '10:00',
    endTime: event ? toEnd24h(event.time) : '',
    venue: event?.venue ?? '',
    seats: event?.seatsTotal ?? 60,
    teamMin: event?.teamMin ?? 2,
    teamMax: event?.teamMax ?? 4,
    mode: event?.registrationMode ?? 'both',
    status: event?.status ?? 'upcoming',
    summary: event?.summary ?? '',
    cover: event?.coverImage ?? '',
    videoUrl: event?.videoUrl ?? '',
  });
  const [error, setError] = useState('');
  const [busyCover, setBusyCover] = useState(false);
  const [droppedFileName, setDroppedFileName] = useState('');

  const handleCoverFile = async (file: File) => {
    setError('');
    setBusyCover(true);
    try {
      const isVideo = file.type === 'video/mp4' || /\.mp4$/i.test(file.name);
      if (isVideo) {
        if (file.size > 680_000) {
          setError('MP4 clip must be under 650 KB for direct upload (use a 2–3s 9:16 clip or paste a link below).');
          return;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onerror = () => reject(new Error('Could not read video file'));
          r.onload = () => resolve(String(r.result ?? ''));
          r.readAsDataURL(file);
        });
        setF((prev) => ({ ...prev, videoUrl: dataUrl, cover: '' }));
      } else {
        const dataUrl = await readImageFileAsDataUrl(file, 1200);
        setF((prev) => ({ ...prev, cover: dataUrl, videoUrl: '' }));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyCover(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const formattedTime = f.endTime ? `${to12h(f.time)} – ${to12h(f.endTime)}` : to12h(f.time);
    const trimmedVenue = f.venue.trim();
    const next: ClubEvent = {
      ...(event ?? ({ id: `EVT-${Date.now().toString(36).toUpperCase()}`, accentLabel: `${f.category.slice(0, 2).toUpperCase()}-01`, createdAt: Date.now() } as ClubEvent)),
      title: f.title.trim(),
      category: f.category as ClubEvent['category'],
      date: toDisplayDate(f.date),
      time: formattedTime,
      venue: trimmedVenue,
      isOnline: /^https?:\/\//i.test(trimmedVenue),
      seatsTotal: Number(f.seats),
      seatsRemaining: event?.seatsRemaining ?? Number(f.seats),
      registrationMode: f.mode as ClubEvent['registrationMode'],
      teamMin: Number(f.teamMin),
      teamMax: Number(f.teamMax),
      status: f.status as ClubEvent['status'],
      summary: f.summary.trim(),
      coverImage: f.cover || undefined,
      videoUrl: f.videoUrl.trim() || undefined,
    };
    try {
      await saveEvent(next);
      onDone('Event published directly to the Events page.');
    } catch (err) {
      setError((err as Error).message);
    }
  };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form onSubmit={submit} className="ui-card grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <p className="ui-eyebrow">{event ? 'Edit event' : 'Post new event'}</p>
        <p className="mt-1 text-xs text-white/60">Published immediately to the Events page (marked NEW for 24h; auto-moves to 3D Pavilion after expiry).</p>
      </div>
      <label className="ui-label sm:col-span-2">Event title<input className="ui-field" required placeholder="e.g. DoomsDay protocol" value={f.title} onChange={set('title')} /></label>
      <label className="ui-label">Category<select className="ui-field" value={f.category} onChange={set('category')}>{['Workshop', 'Talk', 'Hackathon', 'Competition'].map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="ui-label">Registration mode<select className="ui-field" value={f.mode} onChange={set('mode')}><option value="individual">Individual</option><option value="team">Team</option><option value="both">Individual or team</option></select></label>
      {f.mode !== 'individual' && <>
        <label className="ui-label">Smallest team<input className="ui-field" type="number" min={2} max={10} value={f.teamMin} onChange={(e) => setF({ ...f, teamMin: Number(e.target.value) })} /></label>
        <label className="ui-label">Largest team<input className="ui-field" type="number" min={2} max={10} value={f.teamMax} onChange={(e) => setF({ ...f, teamMax: Number(e.target.value) })} /></label>
      </>}
      <label className="ui-label">Date<input className="ui-field" type="date" required value={f.date} onChange={set('date')} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="ui-label">Start time (IST)<input className="ui-field" type="time" required value={f.time} onChange={set('time')} /></label>
        <label className="ui-label">End time (optional)<input className="ui-field" type="time" value={f.endTime} onChange={set('endTime')} /></label>
      </div>
      <label className="ui-label">Venue or online link<input className="ui-field" required placeholder="e.g. A206 or https://..." value={f.venue} onChange={set('venue')} /></label>
      <label className="ui-label">Seat limit<input className="ui-field" type="number" min={1} max={5000} required value={f.seats} onChange={set('seats')} /></label>
      <label className="ui-label">Listing<select className="ui-field" value={f.status} onChange={set('status')}><option value="upcoming">Upcoming</option><option value="past">Past (3D Pavilion)</option></select></label>
      <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center gap-6 rounded-[3px] border border-[#2563eb]/35 bg-[#0b122b]/50 p-4">
        <div className="shrink-0 flex justify-center">
          <SakugaCoverDropzone
            onFile={(file) => void handleCoverFile(file)}
            onDroppedName={(name) => setDroppedFileName(name)}
            onClear={() => {
              setDroppedFileName('');
              setF((prev) => ({ ...prev, cover: '', videoUrl: '' }));
            }}
          />
        </div>
        <div className="flex-1 space-y-3 min-w-0">
          <div>
            <p className="ui-label">Cover media (9:16 portrait pic or MP4 clip)</p>
            <p className="mt-1 text-xs text-white/60">
              Drag &amp; drop or click the Sakuga dropzone to attach PNG, JPG, WEBP, or an MP4 loop (&lt; 650 KB). Displays on the 9:16 event card and the 3D Pavilion.
            </p>
            {droppedFileName && (
              <p className="mt-1.5 font-mono text-[11px] text-[#b8ff2c] truncate">
                Selected: {droppedFileName}
              </p>
            )}
          </div>
          <label className="ui-label block">
            Or paste video link (optional MP4 URL)
            <input
              className="ui-field"
              type="text"
              placeholder="/events/your-clip.mp4 or https://..."
              value={f.videoUrl.startsWith('data:') ? '' : f.videoUrl}
              onChange={(e) => setF((prev) => ({ ...prev, videoUrl: e.target.value }))}
            />
          </label>
        </div>
      </div>
      <label className="ui-label sm:col-span-2">Description<textarea className="ui-field min-h-24" required placeholder="What participants will build, learn, or compete on..." value={f.summary} onChange={set('summary')} /></label>
      {busyCover && <p className="text-xs text-white/60 sm:col-span-2">Processing cover media…</p>}
      {(f.cover || f.videoUrl) && (
        <div className="sm:col-span-2 flex items-center gap-4 rounded-[3px] border border-white/15 bg-black/40 p-3">
          {f.videoUrl ? (
            <video src={f.videoUrl} autoPlay loop muted playsInline className="w-[72px] h-[128px] object-cover rounded-[4px] border border-white/15 bg-black" />
          ) : (
            <img src={f.cover} alt="9:16 card cover preview" className="w-[72px] h-[128px] object-cover rounded-[4px] border border-white/15" />
          )}
          <div className="space-y-2">
            <p className="text-xs text-white/75">{f.videoUrl ? 'Cover video ready for the 9:16 event card.' : 'Cover picture ready for the 9:16 event card.'}</p>
            <button type="button" className="ui-ghost !py-1 !px-2.5 text-xs" onClick={() => setF({ ...f, cover: '', videoUrl: '' })}>Remove cover</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="ui-error sm:col-span-2">{error}</p>}
      <button className="ui-btn sm:col-span-2" disabled={busyCover}>{event ? 'Save & update live event' : 'Publish to Events page'}</button>
    </form>
  );
}

function People({ event }: { event: ClubEvent }) {
  const { data, error, reload } = useData<{ attendees: Person[] }>(`/events/${event.id}/attendees`);
  const { run, note } = useAction(reload);
  const rows = data?.attendees ?? [];
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-white/60">{rows.filter((r) => r.status === 'confirmed').length} confirmed · {rows.filter((r) => r.status === 'waitlist').length} waiting</p>
        <button type="button" className="ui-btn" disabled={!rows.length} onClick={() => downloadCsv(`${event.id}-participants.csv`, ['Registration number', 'Name', 'School or college', 'Email', 'Department', 'Year', 'Team', 'Status', 'Present', 'Checked in at', 'Method'], rows.map((r) => [r.register_no, r.name, r.college, r.email, r.department, r.year, r.team_name, r.status, r.checked_in_at ? 'Yes' : 'No', r.checked_in_at ? new Date(r.checked_in_at).toLocaleString('en-IN') : '', r.check_method]))}>Download for Excel</button>
      </div>
      {error && <p className="ui-error">{error}</p>}
      {note}
      <div className="ui-panel overflow-x-auto">
        <table className="ui-table min-w-[720px]">
          <thead><tr>{['Registration no.', 'Name', 'Department', 'Team', 'Status', ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
          <tbody>
            {!rows.length && <tr><td colSpan={6} className="text-white/50">No registrations yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className={r.status === 'cancelled' ? 'opacity-40' : ''}>
                <td className="font-mono text-xs">{r.register_no}</td>
                <td>{r.name}<div className="text-xs text-white/45">{r.email}<br />{r.college}</div></td>
                <td>{r.department}<div className="text-xs text-white/45">{r.year}</div></td>
                <td>{r.team_name || '–'}</td>
                <td><span className="ui-chip">{r.checked_in_at ? 'present' : r.status}</span></td>
                <td>{r.status !== 'cancelled' && <button type="button" className="text-xs text-white/50 underline hover:text-white cursor-pointer" onClick={() => window.confirm(`Cancel the registration of ${r.name}${r.team_name ? ' and their team' : ''}?`) && run(() => api(`/attendees/${r.id}/cancel`, 'POST', {}), 'Cancelled. The waiting list moves up automatically.')}>Cancel</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CheckIn({ event }: { event: ClubEvent }) {
  const { data, reload } = useData<{ attendees: Person[] }>(`/events/${event.id}/attendees`);
  const { run, note, setError } = useAction(reload);
  const [search, setSearch] = useState('');
  const [scanning, setScanning] = useState(false);
  const [last, setLast] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const seen = useRef({ code: '', at: 0 });

  const check = useCallback(
    (body: Record<string, unknown>) =>
      run(async () => {
        const r = await api<{ name: string; registerNo: string }>(`/events/${event.id}/checkin`, 'POST', body);
        setLast(`${r.name} · ${r.registerNo} · ${body.undo ? 'check-in undone' : 'checked in ✓'}`);
      }),
    [event.id, run],
  );
  const checkRef = useRef(check);
  checkRef.current = check;

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    const canvas = document.createElement('canvas');
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'environment' } })
      .then(async (s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const v = video.current!;
        v.srcObject = s;
        await v.play();
        timer = window.setInterval(() => {
          if (!v.videoWidth) return;
          canvas.width = v.videoWidth;
          canvas.height = v.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
          ctx.drawImage(v, 0, 0);
          const code = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data;
          if (code && (code !== seen.current.code || Date.now() - seen.current.at > 5000)) {
            seen.current = { code, at: Date.now() };
            void checkRef.current({ token: code });
          }
        }, 250);
      })
      .catch(() => {
        setError('The camera could not be opened. Allow camera access, or use the search below.');
        setScanning(false);
      });
    return () => {
      stopped = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scanning, setError]);

  const confirmed = (data?.attendees ?? []).filter((a) => a.status === 'confirmed');
  const present = confirmed.filter((a) => a.checked_in_at).length;
  const q = search.trim().toLowerCase();
  const matches = q ? confirmed.filter((a) => `${a.register_no} ${a.name}`.toLowerCase().includes(q)).slice(0, 12) : [];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <p className="ui-title text-5xl">{present}<span className="text-white/35"> / {confirmed.length}</span></p>
        <p className="ui-eyebrow mt-1">checked in</p>
        <div className="mt-3 h-1 bg-[#eef4ff]/12"><div className="h-1 bg-[#b8ff2c] transition-all duration-500" style={{ width: `${confirmed.length ? (present / confirmed.length) * 100 : 0}%` }} /></div>
        <button type="button" className="ui-btn mt-5 w-full" onClick={() => setScanning(!scanning)}>{scanning ? 'Stop camera' : 'Scan QR tickets'}</button>
        {scanning && <video ref={video} playsInline muted className="mt-4 aspect-square w-full rounded-[3px] border border-white/15 object-cover" />}
        {last && <p role="status" className="ui-card mt-5 font-semibold">{last}</p>}
        {note}
      </div>
      <div>
        <label className="ui-label">Manual attendance: registration number or name<input className="ui-field" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <ul className="mt-3 space-y-2">
          {matches.map((a) => (
            <li key={a.id} className="ui-panel flex items-center justify-between gap-3 p-3 text-sm">
              <span><b>{a.name}</b><br /><span className="font-mono text-xs text-white/55">{a.register_no}</span></span>
              <button type="button" className={a.checked_in_at ? 'ui-ghost' : 'ui-btn'} onClick={() => check({ attendeeId: a.id, undo: !!a.checked_in_at })}>{a.checked_in_at ? 'Undo' : 'Mark present'}</button>
            </li>
          ))}
          {q && !matches.length && <li className="text-sm text-white/50">No confirmed participant matches.</li>}
        </ul>
      </div>
    </div>
  );
}

interface Cert { id: string; register_no: string; name: string; type: string; status: string }

function Certificates({ event, user }: { event: ClubEvent; user: SessionUser }) {
  const { data, error, reload } = useData<{ certificates: Cert[]; template: CertTemplate | null }>(`/events/${event.id}/certificates`);
  const { run, note } = useAction(reload);
  const [type, setType] = useState('participation');
  const [regs, setRegs] = useState('');
  const [t, setT] = useState<CertTemplate>({ background: '', ink: '#050816', name_y: 46, reg_y: 56, signatory: '' });
  useEffect(() => { if (data?.template) setT(data.template); }, [data?.template]);
  const certs = data?.certificates ?? [];
  const pending = certs.filter((c) => c.status === 'pending').length;
  const preview = async () => {
    const blob = await certificatePdf({ id: 'RUAS-SAMPLE', name: 'Student Name', registerNo: '00XX000000', type, event, template: t }, `${window.location.origin}/verify/RUAS-SAMPLE`);
    downloadBlob('certificate-preview.pdf', blob);
  };
  return (
    <div className="grid gap-8 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="space-y-6">
        <div className="ui-panel space-y-3 p-4">
          <p className="ui-eyebrow">1 · Template</p>
          <label className="ui-label">Approved design (A4 landscape, PNG/JPG)<input className="ui-field" type="file" accept="image/png,image/jpeg" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setT({ ...t, background: await readImageFileAsDataUrl(f, 1600) }); }} /></label>
          {t.background ? <><img src={t.background} alt="Template" className="rounded-[3px]" /><button type="button" className="text-xs text-white/55 underline cursor-pointer" onClick={() => setT({ ...t, background: '' })}>Use the built-in design instead</button></> : <p className="text-xs text-white/50">No image: the built-in club design is used.</p>}
          <label className="ui-label">Name position from top: {t.name_y}%<input className="w-full accent-[#b8ff2c]" type="range" min={15} max={85} value={t.name_y} onChange={(e) => setT({ ...t, name_y: Number(e.target.value) })} /></label>
          <label className="ui-label">Registration no. position: {t.reg_y}%<input className="w-full accent-[#b8ff2c]" type="range" min={15} max={90} value={t.reg_y} onChange={(e) => setT({ ...t, reg_y: Number(e.target.value) })} /></label>
          <label className="ui-label">Text colour<input className="ui-field h-11" type="color" value={t.ink} onChange={(e) => setT({ ...t, ink: e.target.value })} /></label>
          <label className="ui-label">Signatory line (built-in design)<input className="ui-field" value={t.signatory} onChange={(e) => setT({ ...t, signatory: e.target.value })} /></label>
          <div className="flex gap-2"><button type="button" className="ui-ghost" onClick={preview}>Preview PDF</button><button type="button" className="ui-btn" onClick={() => run(() => api(`/events/${event.id}/certificate-template`, 'POST', t), 'Template saved.')}>Save</button></div>
        </div>
        <div className="ui-panel space-y-3 p-4">
          <p className="ui-eyebrow">2 · Prepare</p>
          <label className="ui-label">Type<select className="ui-field" value={type} onChange={(e) => setType(e.target.value)}><option value="participation">Participation (everyone present)</option><option value="winner">Winner</option><option value="volunteer">Volunteer</option><option value="speaker">Speaker</option></select></label>
          {type !== 'participation' && <label className="ui-label">Registration numbers, comma separated<input className="ui-field" value={regs} onChange={(e) => setRegs(e.target.value)} /></label>}
          <button type="button" className="ui-btn" onClick={() => run(() => api(`/events/${event.id}/certificates`, 'POST', { type, registerNos: regs.split(/[\s,]+/).filter(Boolean) }), 'Prepared. Waiting for faculty approval.')}>Prepare certificates</button>
        </div>
      </div>
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="ui-eyebrow">3 · Faculty approval · {pending} pending</p>
          <button type="button" className="ui-btn" disabled={!pending || user.role !== 'faculty'} onClick={() => run(() => api(`/events/${event.id}/certificates/approve`, 'POST', {}), 'Approved. Emails are on their way.')}>Approve and email</button>
        </div>
        {user.role !== 'faculty' && pending > 0 && <p className="mb-3 text-sm text-white/55">Only a faculty account can approve.</p>}
        {error && <p className="ui-error">{error}</p>}
        {note}
        <div className="ui-panel overflow-x-auto">
          <table className="ui-table min-w-[560px]">
            <thead><tr>{['Registration no.', 'Name', 'Type', 'Status', ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
            <tbody>
              {!certs.length && <tr><td colSpan={5} className="text-white/50">No certificates yet.</td></tr>}
              {certs.map((c) => (
                <tr key={c.id}>
                  <td className="font-mono text-xs">{c.register_no}</td><td>{c.name}</td><td className="capitalize">{c.type}</td><td><span className="ui-chip">{c.status}</span></td>
                  <td className="space-x-3 text-xs">{c.status !== 'pending' && <a className="underline" href={`/verify/${c.id}`} target="_blank" rel="noreferrer">View</a>}{c.status === 'issued' && user.role === 'faculty' && <button type="button" className="text-white/50 underline cursor-pointer" onClick={() => window.confirm(`Revoke the certificate of ${c.name}?`) && run(() => api(`/certificates/${c.id}/revoke`, 'POST', {}))}>Revoke</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface Stats { registered: number; waitlisted: number; present: number; byDepartment: Record<string, number>; feedbackCount: number; rating: number; comments: string[]; attendance: Array<{ register_no: string; name: string; department: string; year: string }> }
interface ReportData { event: ClubEvent; sections: Array<{ title: string; text: string }> | null; status: string; updatedBy: string; stats: Stats; photos: Array<{ id: string; caption: string; data: string }> }

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function Report({ event, user }: { event: ClubEvent; user: SessionUser }) {
  const { data, error, reload } = useData<ReportData>(`/events/${event.id}/report`);
  const { run, note } = useAction(reload);
  const [sections, setSections] = useState<Array<{ title: string; text: string }> | null>(null);
  useEffect(() => {
    if (!data || sections) return;
    const s = data.stats;
    setSections(data.sections ?? [
      { title: 'Objectives', text: '' },
      { title: 'Event summary', text: `${data.event.title} was held on ${data.event.date} at ${data.event.venue}. ${s.registered} students registered and ${s.present} attended.\n\n${data.event.summary}` },
      { title: 'Guest and speaker details', text: '' },
      { title: 'Outcomes', text: '' },
      { title: 'Feedback summary', text: s.feedbackCount ? `${s.feedbackCount} responses, average rating ${s.rating} out of 5.\n${s.comments.slice(0, 8).map((c) => `• ${c}`).join('\n')}` : 'No feedback received yet.' },
    ]);
  }, [data, sections]);
  if (error) return <p className="ui-error">{error}</p>;
  if (!data || !sections) return <p className="ui-eyebrow">Loading…</p>;
  const locked = data.status === 'approved';
  const s = data.stats;
  const edit = (i: number, k: 'title' | 'text', v: string) => setSections(sections.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const save = () => run(() => api(`/events/${event.id}/report`, 'POST', { sections }), 'Report saved.');

  const addPhotos = (files: FileList | null) =>
    run(async () => {
      for (const file of Array.from(files ?? [])) await api(`/events/${event.id}/report/photos`, 'POST', { data: await readImageFileAsDataUrl(file, 1300), caption: '' });
    }, 'Photos added.');

  const word = async () => {
    const inline = (path: string) =>
      fetch(path)
        .then((r) => r.blob())
        .then((b) => new Promise<string>((resolve) => { const f = new FileReader(); f.onload = () => resolve(String(f.result)); f.readAsDataURL(b); }))
        .catch(() => '');
    const [university, club] = await Promise.all([inline('/ramaiah-logo.png'), inline('/ai-club-mark-on-light.png')]);
    const html = `<html><head><meta charset="utf-8"></head><body style="font-family:Calibri,Arial">
<table width="100%"><tr><td><img src="${university}" width="220"></td><td align="right" width="90"><img src="${club}" width="80"></td></tr></table>
<h2>Ramaiah University of Applied Sciences — RUAS AI Club</h2><h1>${escapeHtml(data.event.title)}</h1>
<p>${escapeHtml(`${data.event.date} · ${data.event.time} · ${data.event.venue}`)}</p>
<p>Registered: ${s.registered} · Attended: ${s.present}${s.feedbackCount ? ` · Rating: ${s.rating}/5` : ''}</p>
${sections.map((x) => `<h3>${escapeHtml(x.title)}</h3><p>${escapeHtml(x.text).replace(/\n/g, '<br>')}</p>`).join('')}
${data.photos.length ? `<h3>Photographs</h3>${data.photos.map((p) => `<p><img src="${p.data}" width="520"><br><i>${escapeHtml(p.caption)}</i></p>`).join('')}` : ''}
<h3>Attendance</h3><table border="1" cellpadding="4" style="border-collapse:collapse"><tr><th>Registration number</th><th>Name</th><th>Department</th></tr>
${s.attendance.map((a) => `<tr><td>${escapeHtml(a.register_no)}</td><td>${escapeHtml(a.name)}</td><td>${escapeHtml(a.department)}</td></tr>`).join('')}</table></body></html>`;
    downloadBlob(`${event.id}-report.doc`, new Blob([`﻿${html}`], { type: 'application/msword' }));
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
      <article className="ui-panel print-sheet space-y-6 p-5 sm:p-8">
        <header>
          <div className="mb-4 flex items-center justify-between gap-4">
            <img src="/ramaiah-naac.webp" alt="Ramaiah University of Applied Sciences" className="h-12 w-auto print:hidden" />
            <img src="/ramaiah-logo.png" alt="" className="hidden h-12 w-auto print:block" />
            <img src="/ai-club-mark.png" alt="RUAS AI Club" className="h-16 w-auto print:hidden" />
            <img src="/ai-club-mark-on-light.png" alt="" className="hidden h-16 w-auto print:block" />
          </div>
          <p className="ui-eyebrow">Ramaiah University of Applied Sciences · RUAS AI Club</p>
          <h2 className="ui-title mt-2 text-3xl">{data.event.title}</h2>
          <p className="mt-1 text-sm opacity-70">{data.event.date} · {data.event.time} · {data.event.venue}</p>
        </header>
        <dl className="grid grid-cols-2 gap-px border border-white/12 sm:grid-cols-4">
          {[['Registered', s.registered], ['Attended', s.present], ['Waiting list', s.waitlisted], ['Rating', s.feedbackCount ? `${s.rating}/5` : '–']].map(([k, v]) => <div key={k} className="p-3"><dd className="font-display text-2xl font-bold">{v}</dd><dt className="text-xs opacity-60">{k}</dt></div>)}
        </dl>
        {Object.keys(s.byDepartment).length > 0 && (
          <div className="space-y-1.5">
            <p className="ui-eyebrow">Attendance by department</p>
            {Object.entries(s.byDepartment).map(([d, n]) => <div key={d} className="grid grid-cols-[110px_1fr_30px] items-center gap-2 text-xs"><span className="truncate">{d}</span><span className="h-1.5 bg-[#b8ff2c]" style={{ width: `${(n / s.present) * 100}%` }} /><span>{n}</span></div>)}
          </div>
        )}
        {sections.map((x, i) => (
          <section key={i}>
            <input className="no-print ui-field mb-2 font-semibold" aria-label="Section title" value={x.title} disabled={locked} onChange={(e) => edit(i, 'title', e.target.value)} />
            <textarea className="no-print ui-field min-h-28 leading-relaxed" aria-label={x.title} value={x.text} disabled={locked} onChange={(e) => edit(i, 'text', e.target.value)} />
            <div className="hidden print:block"><h3 className="font-bold">{x.title}</h3><p className="whitespace-pre-wrap text-sm">{x.text}</p></div>
          </section>
        ))}
        {!locked && <button type="button" className="ui-ghost no-print" onClick={() => setSections([...sections, { title: 'New section', text: '' }])}>+ Add section</button>}
        <section>
          <p className="ui-eyebrow mb-3">Photographs</p>
          {!locked && <input className="ui-field no-print mb-4" type="file" accept="image/png,image/jpeg" multiple onChange={(e) => { void addPhotos(e.target.files); e.target.value = ''; }} />}
          <div className="grid gap-4 sm:grid-cols-2">
            {data.photos.map((p, i) => (
              <figure key={p.id} className="break-inside-avoid">
                <img src={p.data} alt={p.caption || `Event photo ${i + 1}`} className="aspect-[4/3] w-full rounded-[3px] object-cover" />
                <input className="ui-field no-print mt-2" placeholder="Caption" defaultValue={p.caption} disabled={locked} onBlur={(e) => e.target.value !== p.caption && run(() => api(`/photos/${p.id}`, 'PATCH', { caption: e.target.value }))} />
                <figcaption className="hidden text-xs print:block">{p.caption}</figcaption>
                {!locked && <div className="no-print mt-1 flex gap-1">
                  <button type="button" aria-label="Move earlier" className="ui-ghost !px-2 !py-1" disabled={i === 0} onClick={() => run(() => api(`/photos/${p.id}`, 'PATCH', { move: -1 }))}><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label="Move later" className="ui-ghost !px-2 !py-1" disabled={i === data.photos.length - 1} onClick={() => run(() => api(`/photos/${p.id}`, 'PATCH', { move: 1 }))}><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label="Remove photo" className="ui-ghost !px-2 !py-1" onClick={() => window.confirm('Remove this photo?') && run(() => api(`/photos/${p.id}`, 'DELETE', {}))}><Trash2 className="h-3.5 w-3.5" /></button>
                </div>}
              </figure>
            ))}
          </div>
        </section>
        <section className="hidden print:block">
          <h3 className="font-bold">Attendance</h3>
          <table className="w-full text-left text-xs"><thead><tr><th>Registration number</th><th>Name</th><th>Department</th></tr></thead><tbody>{s.attendance.map((a) => <tr key={a.register_no}><td>{a.register_no}</td><td>{a.name}</td><td>{a.department}</td></tr>)}</tbody></table>
        </section>
      </article>
      <aside className="no-print space-y-3 self-start">
        <p className="ui-eyebrow">{locked ? 'Approved and locked' : 'Draft'}</p>
        {data.updatedBy && <p className="text-xs text-white/50">Last saved by {data.updatedBy}</p>}
        <button type="button" className="ui-btn w-full" disabled={locked} onClick={save}>Save report</button>
        {user.role === 'faculty' && <button type="button" className="ui-ghost w-full" disabled={!data.sections} onClick={() => run(() => api(`/events/${event.id}/report/approval`, 'POST', { approve: !locked }))}>{locked ? 'Reopen for editing' : 'Approve and lock'}</button>}
        <button type="button" className="ui-ghost w-full" onClick={() => window.print()}>Save as PDF</button>
        <button type="button" className="ui-ghost w-full" onClick={word}>Download Word</button>
        <p className="text-xs text-white/45">Save before downloading. Feedback form link is on each attendee's ticket.</p>
        {note}
      </aside>
    </div>
  );
}

interface Entry { id: string; title: string; description: string; repo: string; demo: string; team_name: string; register_nos: string; members: string; judges: number; score: number | null }

function Competition({ row, user, onChange }: { row: Row; user: SessionUser; onChange: () => void }) {
  const id = row.event.id;
  const { data, error, reload } = useData<{ submissions: Entry[]; mine: Array<{ submission_id: string; innovation: number; technical: number; presentation: number }> }>(`/events/${id}/submissions`);
  const { run, note } = useAction(reload);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-white/60">Teams submit through the link on their ticket. Score is the judges' average out of 30.</p>
        {isStaff(user) && <div className="flex gap-2"><a className="ui-ghost" href={`/leaderboard/${id}`} target="_blank" rel="noreferrer">Open leaderboard</a><button type="button" className="ui-btn" onClick={() => run(async () => { await api(`/events/${id}/leaderboard`, 'POST', { public: !row.leaderboardPublic }); onChange(); })}>{row.leaderboardPublic ? 'Hide from public' : 'Publish results'}</button></div>}
      </div>
      {error && <p className="ui-error">{error}</p>}
      {note}
      <div className="space-y-4">
        {data && !data.submissions.length && <p className="ui-panel p-6 text-white/55">No submissions yet.</p>}
        {data?.submissions.map((e, i) => {
          const mine = data.mine.find((m) => m.submission_id === e.id);
          return (
            <form key={e.id} className="ui-panel grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_330px]" onSubmit={(ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget); void run(() => api(`/submissions/${e.id}/score`, 'POST', { innovation: f.get('innovation'), technical: f.get('technical'), presentation: f.get('presentation') }), 'Marks saved.'); }}>
              <div className="min-w-0">
                <p><span className="ui-eyebrow mr-2">{String(i + 1).padStart(2, '0')}</span><b>{e.title}</b>{e.team_name && <span className="text-white/50"> · {e.team_name}</span>}</p>
                <p className="mt-1 text-xs text-white/55">{e.members} · <span className="font-mono">{e.register_nos}</span></p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-white/75">{e.description}</p>
                <p className="mt-2 space-x-3 text-sm">{e.repo && <a className="underline" href={e.repo} target="_blank" rel="noreferrer">Code</a>}{e.demo && <a className="underline" href={e.demo} target="_blank" rel="noreferrer">Demo</a>}</p>
              </div>
              <div>
                <p className="font-display text-3xl font-bold">{e.score ?? '–'}<span className="text-sm text-white/40"> /30 · {e.judges} judge{e.judges === 1 ? '' : 's'}</span></p>
                <div className="mt-2 grid grid-cols-3 gap-2">{(['innovation', 'technical', 'presentation'] as const).map((k) => <label key={k} className="ui-label !text-[9px]">{k}<input className="ui-field" name={k} type="number" min={0} max={10} step={0.5} required defaultValue={mine?.[k]} /></label>)}</div>
                <button className="ui-btn mt-3 w-full">Save my marks</button>
              </div>
            </form>
          );
        })}
      </div>
    </div>
  );
}

interface Claim { id: string; status: string; reason: string; decided_by: string; name: string; register_no: string; department: string; year: string; checked_in_at: number }

function Claims({ event, user }: { event: ClubEvent; user: SessionUser }) {
  const { data, error, reload } = useData<{ claims: Claim[] }>(`/events/${event.id}/claims`);
  const { run, note } = useAction(reload);
  const faculty = user.role === 'faculty';
  const [signature, setSignature] = useState('');
  useEffect(() => { if (faculty) void api<{ signature: string }>('/me/signature').then((r) => setSignature(r.signature)).catch(() => { }); }, [faculty]);
  const saveSignature = (value: string) => run(async () => { await api('/me/signature', 'POST', { signature: value }); setSignature(value); }, value ? 'Signature saved.' : 'Signature removed.');
  const waiting = data?.claims.filter((c) => c.status === 'requested') ?? [];
  const decide = (c: Claim, approve: boolean, reason = '') => api(`/claims/${c.id}/decision`, 'POST', { approve, reason });
  return (
    <div>
      {faculty && (
        <div className="ui-panel mb-5 flex flex-wrap items-center gap-4 p-4">
          <label className="ui-label flex-1">My signature (printed on letters I approve)<input className="ui-field" type="file" accept="image/png,image/jpeg" onChange={async (e) => { const f = e.target.files?.[0]; if (f) void saveSignature(await readImageFileAsDataUrl(f, 500)); }} /></label>
          {signature ? <><img src={signature} alt="My signature" className="h-14 rounded-[3px] bg-[#eef4ff] p-1" /><button type="button" className="ui-ghost" onClick={() => void saveSignature('')}>Remove</button></> : <p className="text-xs text-[#eef4ff]/55">Without an image, the letter shows your name only.</p>}
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-white/60">{waiting.length} waiting. Only students of Ramaiah University who were checked in can ask.</p>
        {faculty && waiting.length > 1 && <button type="button" className="ui-btn" onClick={() => window.confirm(`Approve and sign all ${waiting.length} requests?`) && run(async () => { for (const c of waiting) await decide(c, true); }, 'All approved.')}>Approve all</button>}
      </div>
      {error && <p className="ui-error">{error}</p>}
      {note}
      <div className="ui-panel overflow-x-auto">
        <table className="ui-table min-w-[640px]">
          <thead><tr>{['Registration no.', 'Name', 'Department', 'Status', ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
          <tbody>
            {data && !data.claims.length && <tr><td colSpan={5} className="text-white/50">No requests yet.</td></tr>}
            {data?.claims.map((c) => (
              <tr key={c.id}>
                <td className="font-mono text-xs">{c.register_no}</td><td>{c.name}</td><td>{c.department}<div className="text-xs text-white/45">{c.year}</div></td>
                <td><span className="ui-chip">{c.status}</span>{c.decided_by && <div className="mt-1 text-xs text-white/45">by {c.decided_by}</div>}</td>
                <td className="whitespace-nowrap">{faculty && c.status === 'requested' && <span className="flex gap-2"><button type="button" className="ui-btn" onClick={() => run(() => decide(c, true), 'Approved and signed.')}>Approve and sign</button><button type="button" className="ui-ghost" onClick={() => { const reason = window.prompt('Reason?'); if (reason !== null) void run(() => decide(c, false, reason)); }}>Reject</button></span>}{c.status === 'approved' && <a className="text-sm underline" href={`/verify/${c.id}`} target="_blank" rel="noreferrer">View letter</a>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function EventsAdmin({ user }: { user: SessionUser }) {
  const { data, error, reload } = useData<{ events: Row[] }>('/events/all');
  const { run, note } = useAction(reload);
  const [openId, setOpenId] = useState('');
  const [tab, setTab] = useState('people');
  const [editing, setEditing] = useState<ClubEvent | 'new' | null>(null);
  const [saved, setSaved] = useState('');
  const staff = isStaff(user);
  const rows = data?.events ?? [];
  const open = rows.find((r) => r.event.id === openId);

  if (editing) {
    return (
      <div className="mx-auto max-w-3xl">
        <button type="button" className="ui-ghost mb-5" onClick={() => setEditing(null)}><ArrowLeft className="h-4 w-4" /> Events</button>
        <EventForm event={editing === 'new' ? null : editing} onDone={(m) => { setEditing(null); setSaved(m); void reload(); }} />
      </div>
    );
  }

  if (open) {
    const tabs = [...(staff ? [['people', 'Participants'], ['checkin', 'Check-in'], ['claims', 'Attendance claims'], ['certificates', 'Certificates'], ['report', 'Report']] : []), ...(['Competition', 'Hackathon'].includes(open.event.category) || !staff ? [['competition', 'Competition']] : [])];
    const current = tabs.some(([t]) => t === tab) ? tab : tabs[0]?.[0];
    return (
      <div>
        <button type="button" className="ui-ghost no-print mb-5" onClick={() => setOpenId('')}><ArrowLeft className="h-4 w-4" /> Events</button>
        <div className="no-print mb-6">
          <p className="ui-eyebrow">{open.event.category} · {open.event.date}</p>
          <h2 className="ui-title mt-2 text-3xl sm:text-4xl">{open.event.title}</h2>
          <nav aria-label="Event sections" className="mt-4 flex gap-1 overflow-x-auto border-b border-white/10 pb-3">{tabs.map(([t, label]) => <button key={t} type="button" className="ui-tab" aria-current={current === t} onClick={() => setTab(t)}>{label}</button>)}</nav>
        </div>
        {!tabs.length && <p className="text-white/55">This event has no competition.</p>}
        {current === 'people' && <People event={open.event} />}
        {current === 'checkin' && <CheckIn event={open.event} />}
        {current === 'claims' && <Claims event={open.event} user={user} />}
        {current === 'certificates' && <Certificates event={open.event} user={user} />}
        {current === 'report' && <Report event={open.event} user={user} />}
        {current === 'competition' && <Competition row={open} user={user} onChange={() => void reload()} />}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="ui-title text-3xl">Events</h2>
        {staff && <button type="button" className="ui-btn" onClick={() => { setSaved(''); setEditing('new'); }}>+ New event</button>}
      </div>
      {saved && <p role="status" className="ui-ok mb-3">{saved}</p>}
      {error && <p className="ui-error">{error}</p>}
      {note}
      <ul className="grid gap-5 md:grid-cols-2">
        {data && !rows.length && <li className="ui-panel p-6 text-white/55 md:col-span-2">No events yet. The website shows sample events until you add real ones.</li>}
        {rows.map((r) => (
          <li key={r.event.id} className="ui-panel ui-rise flex flex-col p-5">
            <div className="flex flex-wrap items-center gap-2"><span className="ui-chip">{r.event.category}</span><span className={`ui-chip ${r.approval === 'approved' ? '!border-[#b8ff2c]/60 !text-[#b8ff2c]' : ''}`}>{r.approval === 'pending' ? 'awaiting faculty' : r.approval}</span></div>
            <h3 className="mt-3 font-display text-xl font-bold">{r.event.title}</h3>
            <p className="mt-1 text-sm text-white/55">{r.event.date} · {r.event.time} · {r.event.venue}</p>
            <p className="mt-2 text-sm">{r.taken} / {r.event.seatsTotal} seats{r.waiting ? ` · ${r.waiting} waiting` : ''}</p>
            {r.reason && <p className="ui-error mt-2">Rejected: {r.reason}</p>}
            <div className="mt-4 flex flex-wrap gap-2 pt-1">
              <button type="button" className="ui-btn" onClick={() => setOpenId(r.event.id)}>Manage</button>
              {staff && <button type="button" className="ui-ghost" onClick={() => { setSaved(''); setEditing(r.event); }}>Edit</button>}
              {staff && r.approval === 'approved' && <button type="button" className="ui-ghost" onClick={() => { void navigator.clipboard.writeText(`${window.location.origin}/register/${r.event.id}`); setSaved('Registration link copied.'); }}>Copy registration link</button>}
              {user.role === 'faculty' && r.approval !== 'approved' && <button type="button" className="ui-ghost" onClick={() => run(() => api(`/events/${r.event.id}/approval`, 'POST', { approve: true }), 'Approved. The event is now live.')}>Approve</button>}
              {user.role === 'faculty' && r.approval === 'pending' && <button type="button" className="ui-ghost" onClick={() => { const reason = window.prompt('Reason for rejecting?'); if (reason !== null) void run(() => api(`/events/${r.event.id}/approval`, 'POST', { approve: false, reason })); }}>Reject</button>}
              {staff && r.taken === 0 && r.waiting === 0 && <button type="button" className="ui-ghost" aria-label="Delete event" onClick={() => window.confirm(`Delete "${r.event.title}"?`) && run(() => api(`/events/${r.event.id}`, 'DELETE', {}))}><Trash2 className="h-4 w-4" /></button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
