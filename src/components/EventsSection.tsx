import { useEffect, useMemo, useState } from 'react';
import { Calendar, Expand, ExternalLink, MapPin, RotateCcw, Users, X } from 'lucide-react';
import { isEventNew, isPastEvent, type ClubEvent } from '../data/events';
import TiltedCard, { TiltedCardLayer } from './TiltedCard';

interface EventsSectionProps {
  events: ClubEvent[];
}

const POSTER_SUBTITLES: Record<ClubEvent['category'], string> = {
  Workshop: 'Hands-On Technical Lab',
  Hackathon: 'Full-Day Build Sprint',
  Talk: 'Research Seminar',
  Competition: 'Applied Modeling Challenge',
};

function FallbackPoster({ event }: { event: ClubEvent }) {
  return (
    <div className="absolute inset-0 bg-page-events p-5 flex flex-col justify-between text-[#eef4ff]">
      <div
        aria-hidden="true"
        className="absolute -right-10 -bottom-10 w-40 h-40 rounded-full border border-[#eef4ff]/[0.08] pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute right-6 bottom-6 w-20 h-20 rounded-full border border-[#b8ff2c]/30 pointer-events-none"
      />
      <img
        src="/ai-club-mark.png"
        alt=""
        className="absolute right-4 top-14 h-14 w-auto opacity-85 pointer-events-none"
      />
      <div className="mt-auto space-y-1.5">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#b8ff2c]">
          {POSTER_SUBTITLES[event.category]}
        </p>
        <p className="font-display text-xl font-bold tracking-tight leading-tight">
          {event.date}
        </p>
      </div>
    </div>
  );
}

export function EventsSection({ events }: EventsSectionProps) {
  const [selectedEvent, setSelectedEvent] = useState<ClubEvent | null>(null);
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});

  const upcomingEvents = useMemo(
    () => events.filter((ev) => !isPastEvent(ev)),
    [events],
  );

  useEffect(() => {
    if (!selectedEvent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedEvent(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEvent]);

  const getRemainingSeats = (ev: ClubEvent) => Math.max(0, ev.seatsRemaining);

  return (
    <section
      id="events"
      aria-labelledby="events-heading"
      className="bg-page-events text-[#eef4ff] border-t border-[#eef4ff]/10 py-20 sm:py-28 px-5 sm:px-8"
    >
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 mb-12 border-b border-[#eef4ff]/12">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#b8ff2c] font-semibold mb-2.5">
              02 / Upcoming Events
            </p>
            <h2
              id="events-heading"
              className="text-3xl sm:text-5xl font-bold tracking-tight text-[#eef4ff]"
            >
              Sessions, Sprints &amp; Seminars
            </h2>
          </div>

          <a
            href="#archive"
            className="inline-flex items-center gap-2 rounded-full bg-[#050816]/85 hover:bg-[#b8ff2c] hover:text-[#050816] text-[#eef4ff] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] border border-[#2563eb]/45 transition-colors self-start sm:self-auto"
          >
            3D Past Events Hallway →
          </a>
        </div>

        {upcomingEvents.length === 0 ? (
          <div className="rounded-2xl border border-[#2563eb]/35 bg-[#050816]/80 p-10 text-center max-w-lg mx-auto">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#b8ff2c]">
              No active registrations
            </p>
            <p className="mt-2 text-sm text-[#eef4ff]/70">
              Completed events move automatically into the Exhibition Pavilion below.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap justify-center gap-7 sm:gap-8">
            {upcomingEvents.map((event, idx) => {
              const remaining = getRemainingSeats(event);
              const isWaitlist = remaining === 0;
              const isNew = isEventNew(event);
              const fillPct = Math.min(
                100,
                Math.max(
                  6,
                  Math.round(
                    ((event.seatsTotal - remaining) / Math.max(1, event.seatsTotal)) * 100,
                  ),
                ),
              );
              const isFlipped = Boolean(flippedIds[event.id]);

              return (
                <div key={event.id} className="w-[260px] shrink-0">
                  <TiltedCard
                    videoSrc={event.videoUrl}
                    imageSrc={!event.videoUrl ? event.coverImage : undefined}
                    altText={event.title}
                    captionText="Click to flip & register"
                    containerWidth="260px"
                    containerHeight="462px"
                    imageWidth="260px"
                    imageHeight="462px"
                    rotateAmplitude={11}
                    scaleOnHover={1.03}
                    glare={0.45}
                    glareColor="#b8ff2c"
                    shadow={0.55}
                    radius={18}
                    introDelay={idx * 90}
                    flipped={isFlipped}
                    onFlip={(next) =>
                      setFlippedIds((prev) => ({ ...prev, [event.id]: next }))
                    }
                    backContent={
                      <div className="w-full h-full bg-[#050816] bg-[radial-gradient(85%_60%_at_50%_100%,rgba(37,99,235,0.28),transparent_70%)] p-5 flex flex-col justify-between text-[#eef4ff]">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] px-2 py-0.5 rounded-full bg-[#b8ff2c] text-[#050816]">
                              {event.category} • {event.accentLabel}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setFlippedIds((prev) => ({ ...prev, [event.id]: false }));
                              }}
                              aria-label="Flip back to cover"
                              className="inline-flex items-center gap-1 rounded-full border border-[#eef4ff]/20 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-[#eef4ff]/75 hover:border-[#b8ff2c] hover:text-[#b8ff2c] transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                              Front
                            </button>
                          </div>

                          <div>
                            <h3 className="font-display text-xl font-bold tracking-tight text-[#eef4ff] leading-tight">
                              {event.title}
                            </h3>
                            <p className="mt-1 font-mono text-[10.5px] text-[#b8ff2c]">
                              {event.date} · {event.time}
                            </p>
                          </div>

                          <p className="text-xs text-[#eef4ff]/75 leading-relaxed line-clamp-5">
                            {event.summary}
                          </p>
                        </div>

                        <div className="space-y-3 pt-3 border-t border-[#eef4ff]/12">
                          <div className="flex items-center justify-between text-[11px] text-[#eef4ff]/70 gap-2">
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 text-[#b8ff2c] shrink-0" />
                              {event.isOnline ? 'Online' : event.venue}
                            </span>
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[#eef4ff]/60 shrink-0">
                              {event.registrationMode === 'both'
                                ? 'Solo / Team'
                                : event.registrationMode}
                            </span>
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between font-mono text-[10.5px]">
                              {isWaitlist ? (
                                <span className="font-semibold text-[#b8ff2c]">Waitlist Open</span>
                              ) : (
                                <span className="text-[#eef4ff]/75">
                                  <strong className="text-[#eef4ff]">{remaining}</strong>/{event.seatsTotal} left
                                </span>
                              )}
                              <span className="text-[#eef4ff]/50">{fillPct}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[#eef4ff]/12 overflow-hidden">
                              <div
                                style={{ width: `${fillPct}%` }}
                                className="h-full rounded-full transition-all duration-300 bg-[#b8ff2c]"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedEvent(event);
                              }}
                              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2563eb]/60 bg-[#2563eb]/15 hover:bg-[#2563eb]/30 text-[#eef4ff] px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Expand className="w-3.5 h-3.5 text-[#b8ff2c]" />
                              Video &amp; Full Details
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                window.location.href = `/register/${event.id}`;
                              }}
                              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#b8ff2c] hover:brightness-105 text-[#050816] px-3 py-2.5 text-xs font-bold transition-all cursor-pointer"
                            >
                              {isWaitlist ? 'Join Waitlist →' : 'Register Now →'}
                            </button>
                          </div>
                        </div>
                      </div>
                    }
                  >
                    {!event.videoUrl && !event.coverImage && <FallbackPoster event={event} />}

                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#050816] via-[#050816]/40 to-[#050816]/25 pointer-events-none"
                    />

                    <TiltedCardLayer depth={30} className="p-4 flex flex-col justify-between pointer-events-none">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] px-2.5 py-1 rounded-full bg-[#b8ff2c] text-[#050816]">
                          {event.category}
                        </span>
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] px-2 py-0.5 rounded-full bg-[#050816]/80 text-[#eef4ff] border border-[#2563eb]/50">
                          {event.accentLabel}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] text-[#eef4ff]/80">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-[#b8ff2c]" />
                            {event.date}
                          </span>
                          <span className="text-[#eef4ff]/40">•</span>
                          <span>{event.venue}</span>
                        </div>

                        <h3 className="font-display text-xl font-bold tracking-tight text-[#eef4ff] leading-tight">
                          {event.title}
                        </h3>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#eef4ff]/15 font-mono text-[10px] uppercase tracking-[0.14em]">
                          <span className="text-[#eef4ff]/80">
                            {isWaitlist ? 'Waitlist' : `${remaining} seats`} · Flip ↻
                          </span>
                          {isNew && (
                            <span className="px-2 py-0.5 rounded-full bg-[#b8ff2c] text-[#050816] font-extrabold tracking-[0.18em] shadow-[0_0_14px_rgba(184,255,44,0.45)]">
                              NEW
                            </span>
                          )}
                        </div>
                      </div>
                    </TiltedCardLayer>
                  </TiltedCard>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Split Video + Event Details & Registration Modal */}
      {selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="event-detail-title"
          onClick={() => setSelectedEvent(null)}
          className="fixed inset-0 z-[110] bg-[#050816]/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl rounded-2xl border border-[#2563eb]/50 bg-[#050816] shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden grid grid-cols-1 lg:grid-cols-[315px_1fr]"
          >
            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              aria-label="Close event details"
              className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-[#050816]/85 border border-[#eef4ff]/20 hover:border-[#b8ff2c] hover:text-[#b8ff2c] text-[#eef4ff] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Left: Looping 9:16 Video Showcase */}
            <div className="relative bg-[#000] aspect-[9/16] max-h-[560px] w-full mx-auto flex items-center justify-center border-b lg:border-b-0 lg:border-r border-[#eef4ff]/12 overflow-hidden">
              {selectedEvent.videoUrl ? (
                <video
                  src={selectedEvent.videoUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  controls
                  className="w-full h-full object-cover"
                />
              ) : selectedEvent.coverImage ? (
                <img
                  src={selectedEvent.coverImage}
                  alt={selectedEvent.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <FallbackPoster event={selectedEvent} />
              )}
            </div>

            {/* Right: Description, Schedule & Register CTA */}
            <div className="p-6 sm:p-8 flex flex-col justify-between gap-6 bg-[radial-gradient(90%_70%_at_90%_100%,rgba(37,99,235,0.22),transparent_70%)]">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 pr-10">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] px-2.5 py-1 rounded-full bg-[#b8ff2c] text-[#050816]">
                    {selectedEvent.category}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] px-2.5 py-1 rounded-full border border-[#2563eb]/50 text-[#eef4ff]/80">
                    {selectedEvent.accentLabel}
                  </span>
                  {isEventNew(selectedEvent) && (
                    <span className="font-mono text-[10px] font-extrabold uppercase tracking-[0.18em] px-2.5 py-1 rounded-full bg-[#b8ff2c]/15 border border-[#b8ff2c]/60 text-[#b8ff2c]">
                      NEW
                    </span>
                  )}
                </div>

                <h3
                  id="event-detail-title"
                  className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#eef4ff] leading-[1.05]"
                >
                  {selectedEvent.title}
                </h3>

                <p className="text-sm sm:text-base text-[#eef4ff]/75 leading-relaxed">
                  {selectedEvent.summary}
                </p>

                <dl className="grid grid-cols-2 gap-3 pt-2">
                  <div className="rounded-xl border border-[#eef4ff]/12 bg-[#0b122b]/70 p-3">
                    <dt className="font-mono text-[10px] uppercase tracking-wider text-[#eef4ff]/50">
                      Date
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-[#eef4ff]">
                      {selectedEvent.date}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-[#eef4ff]/12 bg-[#0b122b]/70 p-3">
                    <dt className="font-mono text-[10px] uppercase tracking-wider text-[#eef4ff]/50">
                      Time
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-[#eef4ff]">
                      {selectedEvent.time}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-[#eef4ff]/12 bg-[#0b122b]/70 p-3">
                    <dt className="font-mono text-[10px] uppercase tracking-wider text-[#eef4ff]/50">
                      Venue
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-[#eef4ff] truncate">
                      {selectedEvent.isOnline ? (
                        <a
                          href={selectedEvent.venue}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#b8ff2c] hover:underline"
                        >
                          Online <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        selectedEvent.venue
                      )}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-[#eef4ff]/12 bg-[#0b122b]/70 p-3">
                    <dt className="font-mono text-[10px] uppercase tracking-wider text-[#eef4ff]/50">
                      Entry
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-[#eef4ff] inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#b8ff2c]" />
                      {selectedEvent.registrationMode === 'both'
                        ? `Solo or Team (${selectedEvent.teamMin ?? 2}–${selectedEvent.teamMax ?? 4})`
                        : selectedEvent.registrationMode === 'team'
                          ? `Team (${selectedEvent.teamMin ?? 2}–${selectedEvent.teamMax ?? 4})`
                          : 'Individual'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="space-y-4 pt-4 border-t border-[#eef4ff]/12">
                {(() => {
                  const rem = getRemainingSeats(selectedEvent);
                  const pct = Math.min(
                    100,
                    Math.max(
                      6,
                      Math.round(
                        ((selectedEvent.seatsTotal - rem) /
                          Math.max(1, selectedEvent.seatsTotal)) *
                          100,
                      ),
                    ),
                  );
                  return (
                    <>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="text-[#eef4ff]/75">
                            <strong className="text-[#eef4ff]">{rem}</strong> of{' '}
                            {selectedEvent.seatsTotal} seats remaining
                          </span>
                          <span className="text-[#eef4ff]/50">{pct}% filled</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#eef4ff]/12 overflow-hidden">
                          <div
                            style={{ width: `${pct}%` }}
                            className="h-full rounded-full bg-[#b8ff2c]"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          window.location.href = `/register/${selectedEvent.id}`;
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#b8ff2c] hover:brightness-105 text-[#050816] px-5 py-3.5 text-sm font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eef4ff]"
                      >
                        {rem === 0 ? 'Join Waitlist →' : 'Register Now →'}
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
