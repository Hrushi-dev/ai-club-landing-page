import { useMemo } from 'react';
import { Calendar, ExternalLink, MapPin } from 'lucide-react';
import { type ClubEvent } from '../data/events';

interface EventsSectionProps {
  events: ClubEvent[];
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

      <img src="/ai-club-mark.png" alt="" className="absolute right-3 top-12 h-16 w-auto opacity-90 pointer-events-none" />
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
  const upcomingEvents = useMemo(
    () => events.filter((ev) => ev.status === 'upcoming'),
    [events],
  );

  const getRemainingSeats = (ev: ClubEvent) => Math.max(0, ev.seatsRemaining);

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
                      onClick={() => {
                        window.location.href = `/register/${event.id}`;
                      }}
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

    </section>
  );
}
