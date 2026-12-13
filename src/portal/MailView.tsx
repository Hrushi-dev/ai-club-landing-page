import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Archive, ArchiveRestore, ArrowLeft, Paperclip, PenSquare, RefreshCw, Reply, X } from 'lucide-react';
import { api, type SessionUser } from '../lib/api';

interface Alias {
  address: string;
  label: string;
}
interface MailItem {
  id: string;
  direction: 'in' | 'out';
  alias: string;
  from_addr: string;
  from_name: string;
  to_addr: string;
  subject: string;
  preview: string;
  status: string;
  is_read: number;
  created_at: number;
}
interface Message extends MailItem {
  cc: string;
  body: string;
  attachments: string;
  error: string;
  sent_by: string;
  archived: number;
}
interface Draft {
  alias: string;
  to: string;
  cc: string;
  subject: string;
  body: string;
  replyToId?: string;
}

type Folder = 'inbox' | 'sent' | 'archived';
const FOLDERS: Array<[Folder, string]> = [
  ['inbox', 'Inbox'],
  ['sent', 'Sent'],
  ['archived', 'Archived'],
];

const when = (t: number) =>
  new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

const STATUS: Record<string, string> = { failed: 'Not delivered', test: 'Test only, not delivered' };

const field = 'ui-field';

export function MailView({ user }: { user: SessionUser }) {
  const [aliases, setAliases] = useState<Alias[]>([]);
  const [domain, setDomain] = useState('ruasai.club');
  const [mode, setMode] = useState<'live' | 'test' | 'off'>('off');
  const [folder, setFolder] = useState<Folder>('inbox');
  const [alias, setAlias] = useState('');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<MailItem[]>([]);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [thread, setThread] = useState<Message[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);
  const [newAlias, setNewAlias] = useState<Alias | null>(null);

  const defaultAlias = user.role === 'president' ? 'president' : user.role === 'vice_president' ? 'vicepresident' : 'faculty';

  const loadAliases = useCallback(async () => {
    const r = await api<{ aliases: Alias[]; domain: string; canSend: boolean; testMode: boolean }>('/aliases');
    setAliases(r.aliases);
    setDomain(r.domain);
    setMode(r.canSend ? 'live' : r.testMode ? 'test' : 'off');
  }, []);

  const loadList = useCallback(async () => {
    const params = new URLSearchParams({ folder, alias, q: search });
    const r = await api<{ mail: MailItem[]; unread: Array<{ alias: string; n: number }> }>(`/mail?${params}`);
    setItems(r.mail);
    setUnread(Object.fromEntries(r.unread.map((u) => [u.alias, u.n])));
  }, [folder, alias, search]);

  useEffect(() => {
    loadAliases().catch((e: Error) => setError(e.message));
  }, [loadAliases]);

  useEffect(() => {
    const run = () => loadList().catch((e: Error) => setError(e.message));
    const first = window.setTimeout(run, 150);
    const every = window.setInterval(run, 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(every);
    };
  }, [loadList]);

  const open = async (id: string) => {
    setError('');
    try {
      setThread((await api<{ thread: Message[] }>(`/mail/${id}`)).thread);
      await loadList();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const reply = () => {
    if (!thread) return;
    const last = [...thread].reverse().find((m) => m.direction === 'in') ?? thread[thread.length - 1];
    const known = aliases.some((a) => a.address === last.alias);
    setError('');
    setDraft({
      alias: known ? last.alias : defaultAlias,
      to: last.direction === 'in' ? last.from_addr : last.to_addr,
      cc: '',
      subject: /^re:/i.test(last.subject) ? last.subject : `Re: ${last.subject}`,
      body: `\n\nOn ${when(last.created_at)}, ${last.from_name || last.from_addr} wrote:\n${last.body
        .split('\n')
        .map((l) => `> ${l}`)
        .join('\n')}`,
      replyToId: last.id,
    });
  };

  const archive = async (archived: boolean) => {
    if (!thread) return;
    try {
      await api(`/mail/${thread[0].id}`, 'PATCH', { archived });
      setThread(null);
      await loadList();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setSending(true);
    setError('');
    try {
      const r = await api<{ status: string }>('/mail/send', 'POST', draft);
      setDraft(null);
      setNotice(r.status === 'test' ? 'Saved in Sent. Test mode, so nothing was delivered.' : 'Message sent.');
      window.setTimeout(() => setNotice(''), 5000);
      await loadList();
      if (draft.replyToId) await open(draft.replyToId);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  const addAlias = async (e: FormEvent) => {
    e.preventDefault();
    if (!newAlias) return;
    try {
      await api('/aliases', 'POST', newAlias);
      setNewAlias(null);
      await loadAliases();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const filterButton = (active: boolean) =>
    `ui-tab flex items-center justify-between gap-3 ${active ? '!bg-[#b8ff2c] !text-[#050816] font-semibold' : ''}`;

  return (
    <div>
      {mode !== 'live' && (
        <p className="mb-4 rounded-[3px] border border-[#b8ff2c]/40 bg-[#b8ff2c]/10 px-4 py-2.5 text-sm text-[#b8ff2c]">
          {mode === 'test'
            ? 'Test mode on this computer: sent messages are saved but not delivered.'
            : 'Sending is not set up yet. Incoming mail still appears here.'}
        </p>
      )}
      {notice && <p role="status" className="mb-4 rounded-[3px] border border-[#b8ff2c]/40 bg-[#b8ff2c]/10 px-4 py-2.5 text-sm text-[#b8ff2c]">{notice}</p>}
      {error && !draft && <p role="alert" className="mb-4 rounded-[3px] border border-[#b8ff2c]/50 bg-[#b8ff2c]/12 px-4 py-2.5 text-sm text-[#b8ff2c]">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-[200px_minmax(0,340px)_minmax(0,1fr)]">
        {/* folders and addresses */}
        <aside className="min-w-0 space-y-4">
          <button
            type="button"
            onClick={() => {
              setError('');
              setDraft({ alias: alias || defaultAlias, to: '', cc: '', subject: '', body: '' });
            }}
            className="ui-btn w-full"
          >
            <PenSquare className="h-4 w-4" aria-hidden="true" /> Compose
          </button>
          <nav aria-label="Folders" className="flex gap-1 overflow-x-auto lg:flex-col">
            {FOLDERS.map(([id, label]) => (
              <button key={id} type="button" className={filterButton(folder === id)} onClick={() => { setFolder(id); setThread(null); }}>
                {label}
              </button>
            ))}
          </nav>
          <div>
            <p className="ui-eyebrow px-3 pb-1">Addresses</p>
            <nav aria-label="Addresses" className="flex gap-1 overflow-x-auto lg:flex-col">
              <button type="button" className={filterButton(!alias)} onClick={() => setAlias('')}>
                All mail
              </button>
              {aliases.map((a) => (
                <button key={a.address} type="button" className={filterButton(alias === a.address)} onClick={() => setAlias(a.address)}>
                  <span>{a.address}@</span>
                  {unread[a.address] ? <span className="rounded-[2px] bg-[#b8ff2c] px-1.5 text-[11px] font-semibold text-[#050816]">{unread[a.address]}</span> : null}
                </button>
              ))}
              <button type="button" className="whitespace-nowrap px-3 py-2 text-left text-sm text-[#b8ff2c] hover:underline cursor-pointer" onClick={() => setNewAlias({ address: '', label: '' })}>
                + New address
              </button>
            </nav>
            {newAlias && (
              <form onSubmit={addAlias} className="ui-panel mt-2 space-y-2 p-3">
                <input className={field} aria-label="Address before the @" placeholder="media" value={newAlias.address} onChange={(e) => setNewAlias({ ...newAlias, address: e.target.value })} />
                <input className={field} aria-label="Sender name" placeholder="Media, RUAS AI Club" value={newAlias.label} onChange={(e) => setNewAlias({ ...newAlias, label: e.target.value })} />
                <div className="flex gap-2">
                  <button className="ui-btn !px-3 !py-1.5 !text-xs">Add</button>
                  <button type="button" onClick={() => setNewAlias(null)} className="px-2 text-xs cursor-pointer">Cancel</button>
                </div>
              </form>
            )}
          </div>
        </aside>

        {/* list */}
        <section aria-label="Messages" className={`min-w-0 ${thread ? 'hidden lg:block' : ''}`}>
          <div className="mb-2 flex gap-2">
            <input className={field} type="search" aria-label="Search mail" placeholder="Search mail" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button type="button" aria-label="Refresh" onClick={() => loadList().catch((e: Error) => setError(e.message))} className="ui-ghost">
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
          <ul className="ui-panel max-h-[70vh] divide-y divide-white/10 overflow-y-auto">
            {items.length === 0 && <li className="p-6 text-center text-sm text-white/50">No messages here.</li>}
            {items.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => open(m.id)} className={`block w-full px-4 py-3 text-left hover:bg-[#eef4ff]/5 cursor-pointer ${thread?.some((t) => t.id === m.id) ? 'bg-[#b8ff2c]/15' : ''}`}>
                  <span className="flex justify-between gap-2 text-sm">
                    <span className={`truncate ${!m.is_read ? 'font-bold' : ''}`}>{m.direction === 'in' ? m.from_name || m.from_addr : `To ${m.to_addr}`}</span>
                    <span className="shrink-0 text-xs text-white/45">{when(m.created_at)}</span>
                  </span>
                  <span className={`block truncate text-sm ${!m.is_read ? 'font-semibold' : 'text-white/80'}`}>{m.subject || '(no subject)'}</span>
                  <span className="block truncate text-xs text-white/50">{m.preview}</span>
                  <span className="mt-1 inline-flex gap-1.5">
                    <span className="ui-chip !lowercase">{m.alias}@</span>
                    {STATUS[m.status] && <span className="ui-chip !border-[#b8ff2c]/45 !text-[#b8ff2c]">{STATUS[m.status]}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* reading pane */}
        <section aria-label="Conversation" className={`min-w-0 ${thread ? '' : 'hidden lg:block'}`}>
          {!thread ? (
            <p className="rounded-[3px] border border-dashed border-white/15 p-10 text-center text-sm text-white/45">Select a message to read it.</p>
          ) : (
            <div className="ui-panel">
              <div className="flex flex-wrap items-center gap-2 border-b border-white/10 p-3">
                <button type="button" onClick={() => setThread(null)} aria-label="Back to list" className="rounded-[3px] p-2 hover:bg-white/10 lg:hidden cursor-pointer"><ArrowLeft className="h-4 w-4" /></button>
                <h2 className="mr-auto min-w-0 break-words text-lg font-bold">{thread[0].subject || '(no subject)'}</h2>
                <button type="button" onClick={reply} className="ui-btn"><Reply className="h-4 w-4" aria-hidden="true" /> Reply</button>
                <button type="button" onClick={() => archive(!thread[0].archived)} className="ui-ghost">
                  {thread[0].archived ? <ArchiveRestore className="h-4 w-4" aria-hidden="true" /> : <Archive className="h-4 w-4" aria-hidden="true" />}
                  {thread[0].archived ? 'Restore' : 'Archive'}
                </button>
              </div>
              <div className="max-h-[66vh] divide-y divide-white/10 overflow-y-auto">
                {thread.map((m) => {
                  const files = JSON.parse(m.attachments || '[]') as string[];
                  return (
                    <article key={m.id} className="p-4">
                      <p className="text-sm font-semibold break-words">{m.from_name || m.from_addr} <span className="font-normal text-white/50">&lt;{m.from_addr}&gt;</span></p>
                      <p className="text-xs text-white/50 break-words">To {m.to_addr}{m.cc ? ` · Cc ${m.cc}` : ''} · {when(m.created_at)}{m.sent_by ? ` · sent by ${m.sent_by}` : ''}</p>
                      {STATUS[m.status] && <p className="mt-1 text-xs font-semibold text-[#b8ff2c]">{STATUS[m.status]}{m.error ? `: ${m.error}` : ''}</p>}
                      <div className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">{m.body}</div>
                      {files.length > 0 && (
                        <p className="mt-3 flex items-start gap-1.5 text-xs text-white/60"><Paperclip className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {files.join(', ')} (attachments are not stored here yet)</p>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {draft && (
        <div role="dialog" aria-modal="true" aria-label="Compose message" className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-4">
          <form onSubmit={send} className="ui-card max-h-[94vh] w-full max-w-2xl space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{draft.replyToId ? 'Reply' : 'New message'}</h2>
              <button type="button" aria-label="Close" onClick={() => setDraft(null)} className="rounded-[3px] p-1.5 hover:bg-white/10 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <label className="ui-label">From
              <select className={field} value={draft.alias} onChange={(e) => setDraft({ ...draft, alias: e.target.value })}>
                {aliases.map((a) => <option key={a.address} value={a.address}>{a.label} &lt;{a.address}@{domain}&gt;</option>)}
              </select>
            </label>
            <label className="ui-label">To
              <input className={field} required value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} placeholder="name@company.com, second@company.com" />
            </label>
            <label className="ui-label">Cc
              <input className={field} value={draft.cc} onChange={(e) => setDraft({ ...draft, cc: e.target.value })} />
            </label>
            <label className="ui-label">Subject
              <input className={field} required value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
            </label>
            <label className="ui-label">Message
              <textarea className={`${field} min-h-56`} required value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
            </label>
            {error && <p role="alert" className="ui-error">{error}</p>}
            <button disabled={sending} className="ui-btn">{sending ? 'Sending…' : 'Send'}</button>
          </form>
        </div>
      )}
    </div>
  );
}
