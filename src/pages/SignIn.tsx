import { useEffect, useState, type FormEvent } from 'react';
import { api, deriveKey, fetchMe, login, RUAS_COLLEGE, type SessionUser } from '../lib/api';
import { CursorTrail } from '../components/CursorTrail';
import { Heading, Shell } from '../ui/kit';

export const YEARS = ['Class 8', 'Class 9', 'Class 10', 'PU 1st Year', 'PU 2nd Year', '1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgraduate'];

/** Staff and judges always land in the admin portal; students go back to what they were doing. */
function nextPath(user: SessionUser) {
  if (user.role !== 'student' && user.role !== 'member') return '/portal';
  let next = new URLSearchParams(window.location.search).get('next');
  try {
    if (next) localStorage.setItem('ruas_next', next);
    else next = localStorage.getItem('ruas_next');
  } catch { /* private window */ }
  // Only same-site paths, so a crafted link cannot send someone elsewhere after signing in.
  return next && /^\/(?!\/)[\w\-/]*$/.test(next) && !next.startsWith('/portal') ? next : '/account';
}

type Mode = 'signin' | 'create' | 'forgot';

function SignInForm() {
  const [mode, setMode] = useState<Mode>(window.location.hash === '#create' ? 'create' : 'signin');
  const [f, setF] = useState({ name: '', college: '', registerNo: '', department: '', year: '1st Year', email: '', password: '', again: '' });
  const [error, setError] = useState('');
  const [sent, setSent] = useState<{ text: string; link?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const go = (m: Mode) => {
    setMode(m);
    setError('');
    setSent(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSent(null);
    if (mode === 'create') {
      if (f.password.length < 10) return setError('Use at least 10 characters for your password.');
      if (f.password !== f.again) return setError('The two passwords do not match.');
    }
    setBusy(true);
    try {
      if (mode === 'forgot') {
        const r = await api<{ devLink?: string }>('/auth/forgot', 'POST', { email: f.email });
        setSent({ text: 'If that account exists, a reset link has been emailed.', link: r.devLink });
      } else if (mode === 'create') {
        const r = await api<{ confirm: boolean; devLink?: string }>('/auth/signup', 'POST', {
          name: f.name, college: f.college, registerNo: f.registerNo, department: f.department, year: f.year, email: f.email,
          key: await deriveKey(f.email, f.password),
        });
        if (r.confirm) setSent({ text: `Profile created. Open the link emailed to ${f.email} to confirm it.`, link: r.devLink });
        else window.location.href = nextPath(await login(f.email, f.password));
      } else {
        window.location.href = nextPath(await login(f.email, f.password));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      <div className="mb-7 flex flex-wrap gap-1" role="tablist">
        <button type="button" role="tab" className="ui-tab" aria-current={mode !== 'create'} onClick={() => go('signin')}>Sign in</button>
        <button type="button" role="tab" className="ui-tab" aria-current={mode === 'create'} onClick={() => go('create')}>Create profile</button>
      </div>
      <h1 className="ui-title text-[34px] sm:text-[42px]">
        {mode === 'create' ? 'Create your profile.' : mode === 'forgot' ? 'Reset password.' : 'Welcome back.'}
      </h1>
      <p className="mt-2 text-sm text-white/60">
        {mode === 'create' ? 'Fill this once. After that, registering for an event takes one tap.' : mode === 'forgot' ? 'We will email you a link to choose a new one.' : 'Students and the club team sign in here.'}
      </p>

      {sent ? (
        <div className="ui-card mt-7 space-y-4">
          <p>{sent.text}</p>
          {sent.link && <p className="text-sm text-[#ffb347]">Test mode on this computer, no email is sent. <a className="underline" href={sent.link}>Open the link here</a>.</p>}
          <button type="button" className="ui-ghost" onClick={() => go('signin')}>Back to sign in</button>
        </div>
      ) : (
        <form onSubmit={submit} className="ui-card mt-7 space-y-4">
          {mode === 'create' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="ui-label sm:col-span-2">Full name<input className="ui-field" required autoComplete="name" value={f.name} onChange={set('name')} /></label>
              <label className="ui-label sm:col-span-2">School or college<input className="ui-field" required list="colleges" placeholder="Type your school or college" value={f.college} onChange={set('college')} /></label>
              <datalist id="colleges"><option value={RUAS_COLLEGE} /></datalist>
              <label className="ui-label">Registration / roll no.<input className="ui-field" required value={f.registerNo} onChange={(e) => setF({ ...f, registerNo: e.target.value.toUpperCase() })} /></label>
              <label className="ui-label">Class or year<select className="ui-field" value={f.year} onChange={set('year')}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select></label>
              <label className="ui-label sm:col-span-2">Department or stream<input className="ui-field" required value={f.department} onChange={set('department')} /></label>
            </div>
          )}
          <label className="ui-label">Email<input className="ui-field" type="email" required autoComplete="username" value={f.email} onChange={set('email')} /></label>
          {mode !== 'forgot' && <label className="ui-label">Password<input className="ui-field" type="password" required autoComplete={mode === 'create' ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} /></label>}
          {mode === 'create' && <label className="ui-label">Password again<input className="ui-field" type="password" required autoComplete="new-password" value={f.again} onChange={set('again')} /></label>}
          {error && <p role="alert" className="ui-error">{error}</p>}
          <button className="ui-btn w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'create' ? 'Create profile →' : mode === 'forgot' ? 'Email me a link' : 'Sign in →'}</button>
          {mode === 'signin' && <button type="button" className="text-xs text-white/55 underline hover:text-white cursor-pointer" onClick={() => go('forgot')}>Forgot password?</button>}
        </form>
      )}
    </div>
  );
}

/** The one sign-in screen for the whole site. */
export function SignInPage() {
  useEffect(() => {
    document.title = 'Sign in · RUAS AI Club';
    const wanted = new URLSearchParams(window.location.search).get('next');
    try { if (wanted) localStorage.setItem('ruas_next', wanted); } catch { /* private window */ }
    void fetchMe().then((u) => u && window.location.replace(nextPath(u)));
  }, []);
  return (
    <div className="ui-page grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-[#f4efe8]/12 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute inset-0"><CursorTrail /></div>
        <img src="/ramaiah-naac.webp" alt="Ramaiah University of Applied Sciences, accredited A+ by NAAC" className="relative h-14 w-auto self-start" />
        <div className="ui-rise relative flex flex-col items-center">
          <img src="/ai-club-logo.png" alt="RUAS AI Club" className="w-full max-w-[380px] saturate-110 drop-shadow-[0_0_40px_rgba(255,179,71,0.22)]" />
        </div>
        <div className="relative">
          <p className="ui-title text-5xl">Learn. Build. Belong<br /><span className="text-[#ffb347]">AI</span> Club</p>
          <p className="mt-3 text-sm italic text-[#f4efe8]/75">Student-run AI community at Ramaiah University of Applied Sciences</p>
        </div>
      </aside>
      <main className="flex min-h-screen flex-col px-5 py-6 sm:px-10">
        <a href="/" className="self-start font-mono text-[11px] uppercase tracking-[0.18em] text-[#f4efe8]/60 hover:text-[#ffb347]">← Back to website</a>
        <div className="flex flex-1 items-center justify-center py-10"><div className="ui-rise w-full max-w-md"><SignInForm /></div></div>
        <img src="/ramaiah-naac.webp" alt="" className="mx-auto h-10 w-auto lg:hidden" />
      </main>
    </div>
  );
}

/** Pages opened from confirmation and reset emails. */
export function LinkPage({ token }: { token: string }) {
  const [info, setInfo] = useState<{ email: string; purpose: string } | null>(null);
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    api<{ email: string; purpose: string }>(`/auth/token/${token}`).then(setInfo).catch((e: Error) => setError(e.message));
  }, [token]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!info) return;
    if (info.purpose === 'reset' && password.length < 10) return setError('Use at least 10 characters.');
    try {
      await api(`/auth/token/${token}`, 'POST', info.purpose === 'reset' ? { key: await deriveKey(info.email, password) } : {});
      setError('');
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    }
  };
  const reset = info?.purpose === 'reset';
  return (
    <Shell>
      <Heading eyebrow="Your account" title={done ? 'All set.' : reset ? 'Choose a new password.' : 'Confirm your account.'} sub={info?.email} />
      {done ? <a className="ui-btn" href="/signin">Sign in →</a> : info ? (
        <form onSubmit={submit} className="ui-card max-w-md space-y-4">
          {reset && <label className="ui-label">New password<input className="ui-field" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>}
          {error && <p role="alert" className="ui-error">{error}</p>}
          <button className="ui-btn w-full">{reset ? 'Save password' : 'Confirm my account'}</button>
        </form>
      ) : <p className={error ? 'ui-error' : 'ui-eyebrow'}>{error || 'Loading…'}</p>}
    </Shell>
  );
}
