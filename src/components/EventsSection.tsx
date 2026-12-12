import { useMemo } from 'react';
import { Calendar, ExternalLink, MapPin } from 'lucide-react';
import { type ClubEvent } from '../data/events';

interface EventsSectionProps {
  events: ClubEvent[];
}

const POSTER_SUBTITLES: Record<ClubEvent['category'], string> = {
  Workshop: 'Hands-On Technical Lab',
  Hackathon: 'Full-Day Build Sprint',
  Talk: 'Research Seminar',
  Competition: 'Applied Modeling Challenge',
};

function EventEditorialCover({
  event,
  aspectClass = 'h-52',
}: {
  event: ClubEvent;
  aspectClass?: string;
}) {
  if (event.coverImage) {
    return (
      <div className={`relative ${aspectClass} w-full overflow-hidden bg-[#0c0704]`}>
        <img
          src={event.coverImage}
          alt={event.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0c0704]/85 via-[#0c0704]/20 to-transparent"
        />
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] px-2.5 py-1 rounded-full bg-[#ffb347] text-[#0c0704]">
            {event.category}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] px-2 py-0.5 rounded bg-[#0c0704]/80 text-[#f4efe8] border border-[#f4efe8]/15">
            {event.accentLabel}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative ${aspectClass} w-full overflow-hidden bg-page-events border-b border-[#f4efe8]/12 text-[#f4efe8] p-5 flex flex-col justify-between`}
    >
      <div
        aria-hidden="true"
        className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full border border-[#f4efe8]/[0.08] pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute right-6 bottom-6 w-20 h-20 rounded-full border border-[#ffb347]/30 pointer-events-none"
      />

      <img src="/ai-club-mark.png" alt="" className="absolute right-3 top-12 h-16 w-auto opacity-90 pointer-events-none" />
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] px-2.5 py-1 rounded-full bg-[#0c0704]/80 text-[#f4efe8] border border-[#f4efe8]/15">
          {event.category}
        </span>
        <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#f4efe8]/60">
          {event.accentLabel}
        </span>
      </div>

      <div className="relative z-10 space-y-1">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#ffb347]">
          {POSTER_SUBTITLES[event.category]}
        </p>
        <p className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#f4efe8] leading-[1.15] line-clamp-2">
          {event.date}
        </p>
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#f4efe8]/55">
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
      className="bg-page-events text-[#f4efe8] border-t border-[#f4efe8]/10 py-20 sm:py-28 px-5 sm:px-8"
    >
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 mb-10 border-b border-[#f4efe8]/12">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#ffb347] font-semibold mb-2.5">
              02 / Upcoming Events
            </p>
            <h2
              id="events-heading"
              className="text-3xl sm:text-5xl font-bold tracking-tight text-[#f4efe8]"
            >
              Sessions, Sprints &amp; Seminars
            </h2>
          </div>

          <a
            href="#archive"
            className="inline-flex items-center gap-2 rounded-full bg-[#0c0704]/85 hover:bg-[#ffb347] hover:text-[#0c0704] text-[#f4efe8] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] border border-[#f4efe8]/20 transition-colors self-start sm:self-auto"
          >
            3D Past Events Hallway →
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {upcomingEvents.map((event) => {
            const remaining = getRemainingSeats(event);
            const isWaitlist = remaining === 0;
            const fillPct = Math.min(
              100,
              Math.max(
                6,
                Math.round(
                  ((event.seatsTotal - remaining) / Math.max(1, event.seatsTotal)) * 100,
                ),
              ),
            );

            return (
              <article
                key={event.id}
                className="group bg-[#0c0704]/90 border border-[#f4efe8]/15 rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_8px_32px_rgba(0,0,0,0.4)] hover:border-[#ffb347]/60 hover:-translate-y-0.5 transition-all duration-300"
              >
                <div>
                  <EventEditorialCover event={event} aspectClass="h-48" />

                  <div className="p-6 flex flex-col gap-3.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#f4efe8]/65">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#ffb347] shrink-0" aria-hidden="true" />
                        {event.time}
                      </span>
                      <span className="uppercase tracking-wider text-[#f4efe8]/50">
                        {event.registrationMode === 'both'
                          ? 'Solo / Team'
                          : event.registrationMode}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-[#f4efe8] leading-snug tracking-tight">
                      {event.title}
                    </h3>

                    <p className="text-sm text-[#f4efe8]/70 leading-relaxed">
                      {event.summary}
                    </p>

                    <div className="flex items-center gap-2 text-xs text-[#f4efe8]/65 pt-1">
                      {event.isOnline ? (
                        <ExternalLink className="w-3.5 h-3.5 text-[#ffb347] shrink-0" aria-hidden="true" />
                      ) : (
                        <MapPin className="w-3.5 h-3.5 text-[#f4efe8]/50 shrink-0" aria-hidden="true" />
                      )}
                      {event.isOnline ? (
                        <a
                          href={event.venue}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#ffb347] hover:underline truncate font-medium"
                        >
                          Online Session Link
                        </a>
                      ) : (
                        <span className="truncate">{event.venue}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-4 border-t border-[#f4efe8]/12 space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      {isWaitlist ? (
                        <span className="font-semibold text-[#ffb347]">
                          Waitlist Open • Full Capacity
                        </span>
                      ) : (
                        <span className="text-[#f4efe8]/70">
                          <strong className="text-[#f4efe8]">{remaining}</strong> of{' '}
                          {event.seatsTotal} seats left
                        </span>
                      )}
                      <span className="text-[#f4efe8]/50">{fillPct}% filled</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#f4efe8]/12 overflow-hidden">
                      <div
                        style={{ width: `${fillPct}%` }}
                        className="h-full rounded-full transition-all duration-300 bg-[#ffb347]"
                      />
                    </div>
                  </div>

                <button
                  type="button"
                  onClick={() => {
                    window.location.href = `/register/${event.id}`;
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#ffb347] hover:brightness-105 text-[#0c0704] px-4 py-2.5 text-sm font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4efe8]"
                >
                  {isWaitlist ? 'Join Waitlist →' : 'Register Now →'}
                </button>
              </div>
              </article>
        );
          })}
      </div>
    </div>
    </section >
  );
}
