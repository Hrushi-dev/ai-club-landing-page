import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Users,
  X,
} from 'lucide-react';
import { CLUB_EVENTS, type ClubEvent } from '../data/events';

type TabMode = 'upcoming' | 'past';
type RegType = 'individual' | 'team';

interface TicketData {
  ticketId: string;
  event: ClubEvent;
  regType: RegType;
  attendeeName: string;
  registerNo: string;
  email: string;
  teamName?: string;
  teamMembers?: string[];
  isWaitlist: boolean;
}

function MockQrSvg({ seed }: { seed: string }) {
  const size = 21;
  const cells = useMemo(() => {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const grid: boolean[][] = Array.from({ length: size }, () =>
      Array(size).fill(false),
    );

    const drawFinder = (ox: number, oy: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[oy + r][ox + c] = border || inner;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(size - 7, 0);
    drawFinder(0, size - 7);

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder =
          (r < 8 && c < 8) ||
          (r < 8 && c >= size - 8) ||
          (r >= size - 8 && c < 8);
        if (inFinder) continue;
        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid[r][c] = (hash >>> 0) % 3 !== 0;
      }
    }
    return grid;
  }, [seed]);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-36 h-36 bg-white p-2 rounded-xl border border-gray-200 shrink-0"
      role="img"
      aria-label={`QR code for ticket ${seed}`}
    >
      {cells.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect
              key={`${r}-${c}`}
              x={c}
              y={r}
              width={1}
              height={1}
              fill="#141414"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}

function EventPosterPlaceholder({ event }: { event: ClubEvent }) {
  return (
    <div className="relative h-44 w-full rounded-xl bg-[#f0f0ee] border border-black/5 overflow-hidden flex flex-col justify-between p-4">
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full opacity-40"
        viewBox="0 0 320 180"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id={`grid-${event.id}`}
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke="#9ca3af"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>
        <rect width="320" height="180" fill={`url(#grid-${event.id})`} />
        <circle cx="270" cy="42" r="36" fill="none" stroke="#3b82f6" strokeWidth="1.2" />
        <line x1="24" y1="150" x2="140" y2="150" stroke="#141414" strokeWidth="1.5" />
      </svg>

      <div className="relative z-10 flex items-center justify-between">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md bg-white/90 text-gray-900 border border-black/5">
          {event.accentLabel}
        </span>
        <span className="font-mono text-[11px] uppercase tracking-wider text-gray-600 bg-white/80 px-2 py-0.5 rounded">
          {event.category}
        </span>
      </div>

      <div className="relative z-10">
        <p className="font-mono text-[11px] text-gray-500 uppercase tracking-widest">
          RUAS AI CLUB • {event.status === 'upcoming' ? 'OPEN' : 'ARCHIVE'}
        </p>
      </div>
    </div>
  );
}

export function EventsSection() {
  const [activeTab, setActiveTab] = useState<TabMode>('upcoming');
  const [selectedEvent, setSelectedEvent] = useState<ClubEvent | null>(null);
  const [regType, setRegType] = useState<RegType>('individual');
  const [attendeeName, setAttendeeName] = useState('');
  const [registerNo, setRegisterNo] = useState('');
  const [email, setEmail] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamMembersText, setTeamMembersText] = useState('');
  const [ticket, setTicket] = useState<TicketData | null>(null);

  const filteredEvents = useMemo(
    () => CLUB_EVENTS.filter((ev) => ev.status === activeTab),
    [activeTab],
  );

  useEffect(() => {
    if (!selectedEvent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedEvent(null);
        setTicket(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEvent]);

  const openModal = (event: ClubEvent) => {
    setSelectedEvent(event);
    setRegType(event.registrationMode === 'team' ? 'team' : 'individual');
    setAttendeeName('');
    setRegisterNo('');
    setEmail('');
    setTeamName('');
    setTeamMembersText('');
    setTicket(null);
  };

  const closeModal = () => {
    setSelectedEvent(null);
    setTicket(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;

    const cleanName = attendeeName.trim() || 'Student Member';
    const cleanReg = registerNo.trim().toUpperCase() || '23ETCS000';
    const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    const ticketId = `${selectedEvent.accentLabel}-${cleanReg.slice(-4)}-${suffix}`;

    const parsedMembers =
      regType === 'team'
        ? teamMembersText
            .split(',')
            .map((m) => m.trim())
            .filter(Boolean)
        : undefined;

    setTicket({
      ticketId,
      event: selectedEvent,
      regType,
      attendeeName: cleanName,
      registerNo: cleanReg,
      email: email.trim() || 'student@msruas.ac.in',
      teamName: regType === 'team' ? teamName.trim() || 'Team RUAS' : undefined,
      teamMembers: parsedMembers,
      isWaitlist: selectedEvent.seatsRemaining === 0,
    });
  };

  return (
    <section
      id="events"
      aria-labelledby="events-heading"
      className="py-20 sm:py-28 px-4 sm:px-8 max-w-6xl mx-auto"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-blue-600 font-semibold mb-2">
            02 / Events &amp; Workshops
          </p>
          <h2
            id="events-heading"
            className="text-3xl sm:text-4xl font-bold tracking-tight text-gray-900"
          >
            Sessions, Sprints &amp; Seminars
          </h2>
        </div>

        {/* Upcoming / Past Toggle */}
        <div
          role="tablist"
          aria-label="Event status filter"
          className="inline-flex p-1 rounded-xl bg-[#EDEDED] border border-black/5 self-start sm:self-auto"
        >
          {(['upcoming', 'past'] as const).map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-gray-900 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* Event Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredEvents.map((event) => {
          const isWaitlist = event.status === 'upcoming' && event.seatsRemaining === 0;
          const isPast = event.status === 'past';

          return (
            <article
              key={event.id}
              className="bg-[#EDEDED] border border-black/8 rounded-2xl p-5 flex flex-col justify-between gap-5 hover:border-blue-500/40 transition-colors"
            >
              <div className="flex flex-col gap-4">
                <EventPosterPlaceholder event={event} />

                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-lg font-semibold text-gray-900 leading-snug">
                    {event.title}
                  </h3>
                </div>

                <p className="text-sm text-gray-600 leading-relaxed">
                  {event.summary}
                </p>

                <div className="flex flex-col gap-2 text-xs text-gray-600 pt-1">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-gray-500 shrink-0" aria-hidden="true" />
                    <span className="font-mono">
                      {event.date} • {event.time}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {event.isOnline ? (
                      <ExternalLink className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <MapPin className="w-3.5 h-3.5 text-gray-500 shrink-0" aria-hidden="true" />
                    )}
                    {event.isOnline ? (
                      <a
                        href={event.venue}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline truncate"
                      >
                        Online Session Link
                      </a>
                    ) : (
                      <span className="truncate">{event.venue}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-black/8 flex items-center justify-between gap-3">
                {isPast ? (
                  <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-gray-200 text-gray-600">
                    Completed
                  </span>
                ) : isWaitlist ? (
                  <span className="font-mono text-xs font-medium px-2.5 py-1 rounded-md bg-amber-100 text-amber-800 border border-amber-200">
                    Waitlist Open
                  </span>
                ) : (
                  <span className="font-mono text-xs text-gray-600">
                    <strong className="text-gray-900">{event.seatsRemaining}</strong> /{' '}
                    {event.seatsTotal} seats left
                  </span>
                )}

                <button
                  type="button"
                  disabled={isPast}
                  onClick={() => openModal(event)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isPast
                      ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
                  }`}
                >
                  {isPast ? 'Archived' : 'Register →'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Registration & QR Ticket Modal */}
      {selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reg-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="relative w-full max-w-lg bg-[#f0f0ee] border border-black/10 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close registration modal"
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#EDEDED] hover:bg-gray-200 flex items-center justify-center text-gray-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <X className="w-4 h-4" />
            </button>

            {!ticket ? (
              <>
                <p className="font-mono text-xs uppercase tracking-widest text-blue-600 mb-1">
                  {selectedEvent.accentLabel} • Registration
                </p>
                <h3
                  id="reg-modal-title"
                  className="text-xl sm:text-2xl font-bold text-gray-900 pr-8 mb-1"
                >
                  {selectedEvent.title}
                </h3>
                <p className="font-mono text-xs text-gray-500 mb-5">
                  {selectedEvent.date} • {selectedEvent.venue}
                </p>

                {/* Individual vs Team Toggle */}
                <div className="flex gap-2 p-1 rounded-xl bg-[#EDEDED] border border-black/5 mb-5">
                  {(['individual', 'team'] as const).map((mode) => {
                    const allowed =
                      selectedEvent.registrationMode === 'both' ||
                      selectedEvent.registrationMode === mode;
                    const active = regType === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        disabled={!allowed}
                        onClick={() => setRegType(mode)}
                        className={`flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-medium capitalize transition-colors flex items-center justify-center gap-1.5 ${
                          !allowed
                            ? 'text-gray-400 cursor-not-allowed'
                            : active
                              ? 'bg-gray-900 text-white cursor-pointer'
                              : 'text-gray-700 hover:text-gray-900 cursor-pointer'
                        }`}
                      >
                        {mode === 'team' && <Users className="w-3.5 h-3.5" aria-hidden="true" />}
                        {mode}
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="reg-name"
                      className="block text-xs font-medium text-gray-700 mb-1"
                    >
                      {regType === 'team' ? 'Team Lead Full Name' : 'Full Name'}
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={attendeeName}
                      onChange={(e) => setAttendeeName(e.target.value)}
                      placeholder="e.g. Aarav Kulkarni"
                      className="w-full rounded-xl bg-white border border-black/10 px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="reg-no"
                        className="block text-xs font-medium text-gray-700 mb-1"
                      >
                        RUAS Register Number
                      </label>
                      <input
                        id="reg-no"
                        type="text"
                        required
                        value={registerNo}
                        onChange={(e) => setRegisterNo(e.target.value)}
                        placeholder="e.g. 23ETCS042"
                        className="w-full rounded-xl bg-white border border-black/10 px-3.5 py-2.5 text-sm font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-email"
                        className="block text-xs font-medium text-gray-700 mb-1"
                      >
                        University Email
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@msruas.ac.in"
                        className="w-full rounded-xl bg-white border border-black/10 px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>

                  {regType === 'team' && (
                    <>
                      <div>
                        <label
                          htmlFor="reg-team-name"
                          className="block text-xs font-medium text-gray-700 mb-1"
                        >
                          Team Name
                        </label>
                        <input
                          id="reg-team-name"
                          type="text"
                          required
                          value={teamName}
                          onChange={(e) => setTeamName(e.target.value)}
                          placeholder="e.g. TensorSquad"
                          className="w-full rounded-xl bg-white border border-black/10 px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="reg-team-members"
                          className="block text-xs font-medium text-gray-700 mb-1"
                        >
                          Team Members (comma-separated names &amp; register nos.)
                        </label>
                        <input
                          id="reg-team-members"
                          type="text"
                          value={teamMembersText}
                          onChange={(e) => setTeamMembersText(e.target.value)}
                          placeholder="Diya (23ETCS019), Rohan (23ETCS088)"
                          className="w-full rounded-xl bg-white border border-black/10 px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </>
                  )}

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm py-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                  >
                    {selectedEvent.seatsRemaining === 0
                      ? 'Join Waitlist & Generate Pass'
                      : 'Confirm Registration & Generate QR'}
                  </button>
                </form>
              </>
            ) : (
              /* Instant QR Ticket View */
              <div className="space-y-5">
                <div className="flex items-center justify-between pr-8">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {ticket.isWaitlist ? 'Waitlisted / Pass Issued' : 'Verified / Registered'}
                  </span>
                  <span className="font-mono text-xs text-gray-500">{ticket.ticketId}</span>
                </div>

                <div>
                  <h3 id="reg-modal-title" className="text-xl font-bold text-gray-900">
                    {ticket.event.title}
                  </h3>
                  <p className="font-mono text-xs text-gray-500 mt-1">
                    {ticket.event.date} • {ticket.event.time}
                  </p>
                </div>

                <div className="bg-[#EDEDED] border border-black/8 rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-5">
                  <MockQrSvg seed={ticket.ticketId} />

                  <div className="flex-1 w-full space-y-2 text-sm">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-gray-500">
                        Attendee
                      </p>
                      <p className="font-semibold text-gray-900">{ticket.attendeeName}</p>
                      <p className="font-mono text-xs text-gray-600">{ticket.registerNo}</p>
                    </div>

                    {ticket.teamName && (
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-gray-500">
                          Team
                        </p>
                        <p className="font-medium text-blue-600">{ticket.teamName}</p>
                        {ticket.teamMembers && ticket.teamMembers.length > 0 && (
                          <p className="text-xs text-gray-600">
                            {ticket.teamMembers.join(', ')}
                          </p>
                        )}
                      </div>
                    )}

                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-gray-500">
                        Venue
                      </p>
                      <p className="text-xs text-gray-700 break-all">{ticket.event.venue}</p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeModal}
                  className="w-full rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-medium py-2.5 transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
