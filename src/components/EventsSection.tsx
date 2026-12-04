import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Users,
  X,
} from 'lucide-react';
import { type ClubEvent } from '../data/events';

interface EventsSectionProps {
  events: ClubEvent[];
}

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

const POSTER_PALETTES: Record<
  ClubEvent['category'],
  { bg: string; accent: string; sub: string }
> = {
  Workshop: {
    bg: 'from-[#14171F] via-[#1B2230] to-[#0F1218]',
    accent: 'text-blue-400',
    sub: 'Hands-On Technical Lab',
  },
  Hackathon: {
    bg: 'from-[#141414] via-[#1F242D] to-[#111318]',
    accent: 'text-blue-400',
    sub: 'Full-Day Build Sprint',
  },
  Talk: {
    bg: 'from-[#1B1D24] via-[#252A36] to-[#14161C]',
    accent: 'text-blue-300',
    sub: 'Research Seminar',
  },
  Competition: {
    bg: 'from-[#161922] via-[#1E2533] to-[#10131A]',
    accent: 'text-blue-400',
    sub: 'Applied Modeling Challenge',
  },
};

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
      className="w-36 h-36 bg-white p-2 rounded-xl border border-black/10 shrink-0"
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

function EventEditorialCover({
  event,
  aspectClass = 'h-52',
}: {
  event: ClubEvent;
  aspectClass?: string;
}) {
  const palette = POSTER_PALETTES[event.category];

  if (event.coverImage) {
    return (
      <div className={`relative ${aspectClass} w-full overflow-hidden bg-[#141414]`}>
        <img
          src={event.coverImage}
          alt={event.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
        />
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] px-2.5 py-1 rounded-full bg-white/95 text-[#141414]">
            {event.category}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] px-2 py-0.5 rounded bg-black/55 text-white/90 backdrop-blur-xs">
            {event.accentLabel}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative ${aspectClass} w-full overflow-hidden bg-gradient-to-br ${palette.bg} text-white p-5 flex flex-col justify-between`}
    >
      {/* Subtle architectural line accent */}
      <div
        aria-hidden="true"
        className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full border border-white/[0.07] pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute right-6 bottom-6 w-20 h-20 rounded-full border border-blue-500/25 pointer-events-none"
      />

      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] px-2.5 py-1 rounded-full bg-white/10 text-white border border-white/15">
          {event.category}
        </span>
        <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-white/55">
          {event.accentLabel}
        </span>
      </div>

      <div className="relative z-10 space-y-1">
        <p className={`font-mono text-[10px] uppercase tracking-[0.2em] ${palette.accent}`}>
          {palette.sub}
        </p>
        <p className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white/95 leading-[1.15] line-clamp-2">
          {event.date}
        </p>
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/50">
          RUAS AI Club • {event.status === 'upcoming' ? 'Registration Open' : 'Archive Record'}
        </p>
      </div>
    </div>
  );
}

export function EventsSection({ events }: EventsSectionProps) {
  const [selectedEvent, setSelectedEvent] = useState<ClubEvent | null>(null);
  const [regType, setRegType] = useState<RegType>('individual');
  const [attendeeName, setAttendeeName] = useState('');
  const [registerNo, setRegisterNo] = useState('');
  const [email, setEmail] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamMembersText, setTeamMembersText] = useState('');
  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [claimedSeats, setClaimedSeats] = useState<Record<string, number>>({});

  const upcomingEvents = useMemo(
    () => events.filter((ev) => ev.status === 'upcoming'),
    [events],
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

  const getRemainingSeats = (ev: ClubEvent) =>
    Math.max(0, ev.seatsRemaining - (claimedSeats[ev.id] ?? 0));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;

    const cleanName = attendeeName.trim() || 'Student Member';
    const cleanReg = registerNo.trim().toUpperCase() || '23ETCS000';
    const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    const ticketId = `${selectedEvent.accentLabel}-${cleanReg.slice(-4)}-${suffix}`;
    const remainingBefore = getRemainingSeats(selectedEvent);

    const parsedMembers =
      regType === 'team'
        ? teamMembersText
            .split(',')
            .map((m) => m.trim())
            .filter(Boolean)
        : undefined;

    if (remainingBefore > 0) {
      setClaimedSeats((prev) => ({
        ...prev,
        [selectedEvent.id]: (prev[selectedEvent.id] ?? 0) + 1,
      }));
    }

    setTicket({
      ticketId,
      event: selectedEvent,
      regType,
      attendeeName: cleanName,
      registerNo: cleanReg,
      email: email.trim() || 'student@msruas.ac.in',
      teamName: regType === 'team' ? teamName.trim() || 'Team RUAS' : undefined,
      teamMembers: parsedMembers,
      isWaitlist: remainingBefore === 0,
    });
  };

  return (
    <section
      id="events"
      aria-labelledby="events-heading"
      className="bg-[#FAF9F5] border-t border-black/8 py-20 sm:py-28 px-5 sm:px-8"
    >
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 mb-10 border-b border-black/10">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-blue-600 font-semibold mb-2.5">
              02 / Upcoming Events
            </p>
            <h2
              id="events-heading"
              className="text-3xl sm:text-5xl font-bold tracking-tight text-[#141414]"
            >
              Sessions, Sprints &amp; Seminars
            </h2>
          </div>

          <a
            href="#archive"
            className="inline-flex items-center gap-2 rounded-full bg-[#ECE8E0] hover:bg-[#141414] hover:text-white text-[#141414] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] border border-black/8 transition-colors self-start sm:self-auto"
          >
            3D Past Events Hallway →
          </a>
        </div>

        {/* Upcoming Events Editorial Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {upcomingEvents.map((event) => {
              const remaining = getRemainingSeats(event);
              const isWaitlist = remaining === 0;
              const fillPct = Math.min(
                100,
                Math.max(
                  6,
                  Math.round(
                    ((event.seatsTotal - remaining) /
                      Math.max(1, event.seatsTotal)) *
                      100,
                  ),
                ),
              );

              return (
                <article
                  key={event.id}
                  className="group bg-white border border-black/10 rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_2px_14px_rgba(20,20,20,0.03)] hover:shadow-[0_18px_40px_rgba(20,20,20,0.08)] hover:-translate-y-0.5 transition-all duration-300"
                >
                  <div>
                    <EventEditorialCover event={event} aspectClass="h-48" />

                    <div className="p-6 flex flex-col gap-3.5">
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#141414]/60">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                          {event.time}
                        </span>
                        <span className="uppercase tracking-wider text-[#141414]/45">
                          {event.registrationMode === 'both'
                            ? 'Solo / Team'
                            : event.registrationMode}
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-[#141414] leading-snug tracking-tight">
                        {event.title}
                      </h3>

                      <p className="text-sm text-[#141414]/70 leading-relaxed">
                        {event.summary}
                      </p>

                      <div className="flex items-center gap-2 text-xs text-[#141414]/65 pt-1">
                        {event.isOnline ? (
                          <ExternalLink className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                        ) : (
                          <MapPin className="w-3.5 h-3.5 text-[#141414]/45 shrink-0" aria-hidden="true" />
                        )}
                        {event.isOnline ? (
                          <a
                            href={event.venue}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-600 hover:underline truncate font-medium"
                          >
                            Online Session Link
                          </a>
                        ) : (
                          <span className="truncate">{event.venue}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-4 border-t border-black/8 space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between font-mono text-[11px]">
                        {isWaitlist ? (
                          <span className="font-semibold text-amber-700">
                            Waitlist Open • Full Capacity
                          </span>
                        ) : (
                          <span className="text-[#141414]/65">
                            <strong className="text-[#141414]">{remaining}</strong> of{' '}
                            {event.seatsTotal} seats left
                          </span>
                        )}
                        <span className="text-[#141414]/45">{fillPct}% filled</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#ECE8E0] overflow-hidden">
                        <div
                          style={{ width: `${fillPct}%` }}
                          className={`h-full rounded-full transition-all duration-300 ${
                            isWaitlist ? 'bg-amber-500' : 'bg-blue-600'
                          }`}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openModal(event)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#141414] hover:bg-blue-600 text-white px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      {isWaitlist ? 'Join Waitlist →' : 'Register Now →'}
                    </button>
                  </div>
                </article>
              );
          })}
        </div>
      </div>

      {/* Registration & QR Ticket Modal */}
      {selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reg-modal-title"
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="relative w-full max-w-lg bg-[#FAF9F5] border border-black/10 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close registration modal"
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#ECE8E0] hover:bg-[#141414] hover:text-white flex items-center justify-center text-[#141414] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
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
                  className="text-xl sm:text-2xl font-bold text-[#141414] pr-8 mb-1"
                >
                  {selectedEvent.title}
                </h3>
                <p className="font-mono text-xs text-[#141414]/55 mb-5">
                  {selectedEvent.date} • {selectedEvent.venue}
                </p>

                {/* Individual vs Team Toggle */}
                <div className="flex gap-2 p-1 rounded-xl bg-[#ECE8E0] border border-black/5 mb-5">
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
                            ? 'text-[#141414]/30 cursor-not-allowed'
                            : active
                              ? 'bg-[#141414] text-white cursor-pointer'
                              : 'text-[#141414]/70 hover:text-[#141414] cursor-pointer'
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
                      className="block text-xs font-medium text-[#141414]/80 mb-1"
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
                      className="w-full rounded-xl bg-white border border-black/10 px-3.5 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="reg-no"
                        className="block text-xs font-medium text-[#141414]/80 mb-1"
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
                        className="w-full rounded-xl bg-white border border-black/10 px-3.5 py-2.5 text-sm font-mono text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-email"
                        className="block text-xs font-medium text-[#141414]/80 mb-1"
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
                        className="w-full rounded-xl bg-white border border-black/10 px-3.5 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>

                  {regType === 'team' && (
                    <>
                      <div>
                        <label
                          htmlFor="reg-team-name"
                          className="block text-xs font-medium text-[#141414]/80 mb-1"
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
                          className="w-full rounded-xl bg-white border border-black/10 px-3.5 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="reg-team-members"
                          className="block text-xs font-medium text-[#141414]/80 mb-1"
                        >
                          Team Members (comma-separated names &amp; register nos.)
                        </label>
                        <input
                          id="reg-team-members"
                          type="text"
                          value={teamMembersText}
                          onChange={(e) => setTeamMembersText(e.target.value)}
                          placeholder="Diya (23ETCS019), Rohan (23ETCS088)"
                          className="w-full rounded-xl bg-white border border-black/10 px-3.5 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </>
                  )}

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm py-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                  >
                    {getRemainingSeats(selectedEvent) === 0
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
                  <span className="font-mono text-xs text-[#141414]/55">{ticket.ticketId}</span>
                </div>

                <div>
                  <h3 id="reg-modal-title" className="text-xl font-bold text-[#141414]">
                    {ticket.event.title}
                  </h3>
                  <p className="font-mono text-xs text-[#141414]/55 mt-1">
                    {ticket.event.date} • {ticket.event.time}
                  </p>
                </div>

                <div className="bg-white border border-black/10 rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-5">
                  <MockQrSvg seed={ticket.ticketId} />

                  <div className="flex-1 w-full space-y-2 text-sm">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#141414]/50">
                        Attendee
                      </p>
                      <p className="font-semibold text-[#141414]">{ticket.attendeeName}</p>
                      <p className="font-mono text-xs text-[#141414]/70">{ticket.registerNo}</p>
                    </div>

                    {ticket.teamName && (
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#141414]/50">
                          Team
                        </p>
                        <p className="font-medium text-blue-600">{ticket.teamName}</p>
                        {ticket.teamMembers && ticket.teamMembers.length > 0 && (
                          <p className="text-xs text-[#141414]/65">
                            {ticket.teamMembers.join(', ')}
                          </p>
                        )}
                      </div>
                    )}

                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#141414]/50">
                        Venue
                      </p>
                      <p className="text-xs text-[#141414]/80 break-all">{ticket.event.venue}</p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeModal}
                  className="w-full rounded-xl bg-[#141414] hover:bg-blue-600 text-white text-sm font-medium py-2.5 transition-colors cursor-pointer"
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
