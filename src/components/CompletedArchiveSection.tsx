import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Plus,
  X,
} from 'lucide-react';
import { isPastEvent, type ClubEvent } from '../data/events';
import { EventHallway3D } from './EventHallway3D';

interface CompletedArchiveSectionProps {
  events: ClubEvent[];
  focusEventId?: string | null;
  onOpenAdmin?: () => void;
}

type ArchiveViewMode = 'hallway' | 'grid';

function ArchiveCover({
  event,
  aspectClass = 'h-64 sm:h-72',
  controls = false,
}: {
  event: ClubEvent;
  aspectClass?: string;
  controls?: boolean;
}) {
  if (event.videoUrl || event.coverImage) {
    return (
      <div className={`relative ${aspectClass} w-full overflow-hidden bg-[#050816]`}>
        {event.videoUrl ? (
          <video
            src={event.videoUrl}
            autoPlay
            loop
            muted
            playsInline
            controls={controls}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <img
            src={event.coverImage}
            alt={event.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#050816]/85 via-[#050816]/20 to-transparent pointer-events-none"
        />
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 pointer-events-none">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] px-2.5 py-1 rounded-full bg-[#b8ff2c] text-[#050816]">
            {event.category}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] px-2 py-0.5 rounded bg-[#050816]/80 text-[#eef4ff] border border-[#eef4ff]/15">
            {event.accentLabel}
          </span>
        </div>
      </div>
    );
  }

  const isTalk = event.id === 'EVT-2025-04' || event.category === 'Talk';

  if (isTalk) {
    return (
      <div
        className={`relative ${aspectClass} w-full overflow-hidden bg-page-archive text-[#eef4ff] p-6 sm:p-8 flex flex-col justify-between border-b border-[#eef4ff]/12`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 400 240"
          className="absolute right-0 top-0 h-full w-3/4 opacity-30 pointer-events-none"
        >
          <path d="M 180 20 C 310 60, 310 180, 180 220" fill="none" stroke="#b8ff2c" strokeWidth="2.2" />
          <circle cx="180" cy="40" r="5" fill="#eef4ff" />
          <circle cx="245" cy="120" r="5" fill="#b8ff2c" />
          <circle cx="180" cy="200" r="5" fill="#eef4ff" />
          <line x1="120" y1="70" x2="245" y2="120" stroke="#eef4ff" strokeWidth="1" />
          <line x1="120" y1="170" x2="245" y2="120" stroke="#eef4ff" strokeWidth="1" />
        </svg>

        <div className="relative z-10 flex items-center justify-between border-b border-[#eef4ff]/15 pb-3">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em]">
            Exhibition {event.accentLabel}
          </span>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#b8ff2c] font-semibold">
            {event.category}
          </span>
        </div>

        <div className="relative z-10 space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#eef4ff]/60">
            Archival Monograph
          </p>
          <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {event.date}
          </p>
          <p className="font-mono text-[10.5px] text-[#eef4ff]/70">{event.venue}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative ${aspectClass} w-full overflow-hidden bg-page-archive text-[#eef4ff] p-6 sm:p-8 flex flex-col justify-between border-b border-[#eef4ff]/12`}
    >
      <div aria-hidden="true" className="absolute top-0 left-0 right-0 h-1.5 bg-[#b8ff2c]" />
      <svg
        aria-hidden="true"
        viewBox="0 0 360 220"
        className="absolute right-4 bottom-2 w-60 h-44 opacity-40 pointer-events-none"
      >
        {[24, 42, 60, 78, 96].map((r, i) => (
          <ellipse
            key={r}
            cx="210"
            cy="120"
            rx={r * 1.3}
            ry={r * 0.85}
            fill="none"
            stroke={i === 2 ? '#b8ff2c' : 'rgba(238,244,255,0.45)'}
            strokeWidth={i === 2 ? '1.8' : '1'}
          />
        ))}
      </svg>

      <div className="relative z-10 flex items-center justify-between pt-2">
        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#eef4ff]/85">
          Archive // {event.accentLabel}
        </span>
        <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#b8ff2c] font-semibold">
          {event.category}
        </span>
      </div>

      <div className="relative z-10 space-y-1">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#eef4ff]/60">
          Topographic Record
        </p>
        <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
          {event.date}
        </p>
        <p className="font-mono text-[10.5px] text-[#eef4ff]/70">{event.venue}</p>
      </div>
    </div>
  );
}

export function CompletedArchiveSection({
  events,
  focusEventId,
  onOpenAdmin,
}: CompletedArchiveSectionProps) {
  const [viewMode, setViewMode] = useState<ArchiveViewMode>('hallway');
  const [archiveEvent, setArchiveEvent] = useState<ClubEvent | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const pastEvents = useMemo(
    () => events.filter((ev) => isPastEvent(ev)),
    [events],
  );

  useEffect(() => {
    if (!archiveEvent && lightboxIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxIdx !== null) setLightboxIdx(null);
        else setArchiveEvent(null);
      } else if (lightboxIdx !== null && archiveEvent?.gallery?.length) {
        if (e.key === 'ArrowRight') {
          setLightboxIdx((i) => (i === null ? 0 : (i + 1) % archiveEvent.gallery!.length));
        } else if (e.key === 'ArrowLeft') {
          setLightboxIdx((i) =>
            i === null ? 0 : (i - 1 + archiveEvent.gallery!.length) % archiveEvent.gallery!.length,
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [archiveEvent, lightboxIdx]);

  return (
    <section
      id="archive"
      aria-labelledby="archive-heading"
      className="bg-page-archive text-[#eef4ff] border-t border-[#eef4ff]/12 py-20 sm:py-28 px-5 sm:px-8"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 mb-10 border-b border-[#eef4ff]/12">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#b8ff2c] font-semibold mb-2.5">
              05 / Past Events Archive
            </p>
            <h2
              id="archive-heading"
              className="text-3xl sm:text-5xl font-bold tracking-tight text-[#eef4ff]"
            >
              Exhibition Pavilion
            </h2>
            <p className="text-sm sm:text-base text-[#eef4ff]/70 mt-2 max-w-xl">
              Walk through past RUAS AI Club talks and competitions inside the 3D pavilion, or browse each curated exhibit in the archive grid.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#b8ff2c] hover:brightness-105 text-[#050816] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] font-semibold transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Event &amp; Photos
              </button>
            )}

            <div
              role="tablist"
              aria-label="Past events view mode"
              className="inline-flex p-1 rounded-full bg-[#050816]/90 border border-[#eef4ff]/15"
            >
              {([
                { id: 'hallway', label: '3D Pavilion' },
                { id: 'grid', label: 'Archive Grid' },
              ] as const).map((tab) => {
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setViewMode(tab.id)}
                    className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8ff2c] ${
                      active
                        ? 'bg-[#b8ff2c] text-[#050816] font-semibold'
                        : 'text-[#eef4ff]/70 hover:text-[#b8ff2c]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {viewMode === 'hallway' ? (
          <EventHallway3D
            events={pastEvents}
            focusEventId={focusEventId}
            onSelectEvent={(ev) => {
              setArchiveEvent(ev);
              setLightboxIdx(null);
            }}
            onSwitchToList={() => setViewMode('grid')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {pastEvents.map((event) => {
              const photoCount = event.gallery?.length ?? 0;
              return (
                <article
                  key={event.id}
                  onClick={() => {
                    setArchiveEvent(event);
                    setLightboxIdx(null);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setArchiveEvent(event);
                      setLightboxIdx(null);
                    }
                  }}
                  className="group bg-[#050816]/90 border border-[#eef4ff]/15 rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_8px_32px_rgba(0,0,0,0.4)] hover:border-[#b8ff2c]/60 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8ff2c]"
                >
                  <div>
                    <ArchiveCover event={event} aspectClass="h-64 sm:h-72" />
                    <div className="p-6 sm:p-7 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#eef4ff]/60">
                        <span>
                          {event.date} • {event.venue}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#eef4ff]/55">
                          <Camera className="w-3.5 h-3.5 text-[#b8ff2c]" aria-hidden="true" />
                          {photoCount > 0 ? `${photoCount} Photos` : 'Curated Exhibit'}
                        </span>
                      </div>

                      <h3 className="text-2xl font-bold text-[#eef4ff] leading-tight tracking-tight group-hover:text-[#b8ff2c] transition-colors">
                        {event.title}
                      </h3>

                      <p className="text-sm sm:text-base text-[#eef4ff]/70 leading-relaxed">
                        {event.summary}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 sm:px-7 pb-6 pt-4 border-t border-[#eef4ff]/12 flex items-center justify-between">
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#eef4ff]/55">
                      Completed • {event.accentLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#b8ff2c]">
                      Open Exhibition
                      <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Full-Screen Past Event Exhibition Detail Modal */}
      {archiveEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="archive-detail-title"
          className="fixed inset-0 z-[110] bg-page-archive text-[#eef4ff] overflow-y-auto"
        >
          <div className="max-w-5xl mx-auto px-5 sm:px-10 py-8 sm:py-12 space-y-10">
            <div className="flex items-center justify-between border-b border-[#eef4ff]/12 pb-5">
              <button
                type="button"
                onClick={() => {
                  setArchiveEvent(null);
                  setLightboxIdx(null);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-[#b8ff2c] hover:brightness-105 text-[#050816] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] transition-all cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Back to Pavilion
              </button>
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#b8ff2c] font-semibold">
                {archiveEvent.category} • {archiveEvent.accentLabel}
              </span>
            </div>

            <div className="space-y-4">
              <p className="font-mono text-xs text-[#eef4ff]/65 uppercase tracking-[0.16em]">
                {archiveEvent.date} • {archiveEvent.time} • {archiveEvent.venue}
              </p>
              <h3
                id="archive-detail-title"
                className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]"
              >
                {archiveEvent.title}
              </h3>
              <p className="text-base sm:text-lg text-[#eef4ff]/75 leading-relaxed max-w-3xl">
                {archiveEvent.summary}
              </p>
            </div>

            <div className="rounded-2xl overflow-hidden border border-[#eef4ff]/15 shadow-sm">
              <ArchiveCover event={archiveEvent} aspectClass="h-72 sm:h-[420px]" controls />
            </div>

            {/* Event Photography Gallery */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#eef4ff]/12 pb-3">
                <h4 className="font-mono text-xs uppercase tracking-[0.18em] text-[#eef4ff]/80 font-semibold">
                  Event Photography
                </h4>
                <span className="font-mono text-[11px] text-[#eef4ff]/55">
                  {archiveEvent.gallery?.length
                    ? `${archiveEvent.gallery.length} photos — click to inspect`
                    : 'No photos uploaded yet'}
                </span>
              </div>

              {archiveEvent.gallery && archiveEvent.gallery.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {archiveEvent.gallery.map((src, idx) => (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-[#eef4ff]/15 bg-[#050816] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8ff2c]"
                    >
                      <img
                        src={src}
                        alt={`${archiveEvent.title} photo ${idx + 1}`}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#eef4ff]/20 bg-[#050816]/70 p-10 text-center space-y-2">
                  <Camera className="w-6 h-6 mx-auto text-[#b8ff2c]/70" aria-hidden="true" />
                  <p className="text-sm font-medium text-[#eef4ff]/80">
                    Event photographs have not been uploaded yet.
                  </p>
                  <p className="font-mono text-[11px] text-[#eef4ff]/55">
                    Real event photographs will display in this gallery once uploaded.
                  </p>
                </div>
              )}
            </div>

            {(archiveEvent.highlights?.length || archiveEvent.outcomes?.length) ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {archiveEvent.highlights && archiveEvent.highlights.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="font-mono text-xs uppercase tracking-[0.18em] text-[#eef4ff]/80 font-semibold">
                      Highlights
                    </h4>
                    <ul className="space-y-2.5">
                      {archiveEvent.highlights.map((item) => (
                        <li
                          key={item}
                          className="rounded-xl bg-[#050816]/85 border border-[#eef4ff]/15 px-4 py-3 text-sm text-[#eef4ff]/85"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {archiveEvent.outcomes && archiveEvent.outcomes.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="font-mono text-xs uppercase tracking-[0.18em] text-[#eef4ff]/80 font-semibold">
                      Outcomes
                    </h4>
                    <ul className="space-y-2.5">
                      {archiveEvent.outcomes.map((item) => (
                        <li
                          key={item}
                          className="rounded-xl bg-[#050816]/85 border border-[#eef4ff]/15 px-4 py-3 text-sm text-[#eef4ff]/85"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : null}

            {(archiveEvent.teamMembers?.length || archiveEvent.organizers?.length) ? (
              <div className="space-y-2">
                <h4 className="font-mono text-xs uppercase tracking-[0.18em] text-[#eef4ff]/80 font-semibold">
                  Team &amp; Organizers
                </h4>
                <div className="flex flex-wrap gap-2">
                  {[
                    ...(archiveEvent.teamMembers ?? []),
                    ...(archiveEvent.organizers ?? []),
                  ].map((person) => (
                    <span
                      key={person}
                      className="font-mono text-xs px-3 py-1.5 rounded-full bg-[#050816]/85 border border-[#eef4ff]/15 text-[#eef4ff]"
                    >
                      {person}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {archiveEvent.links && archiveEvent.links.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-mono text-xs uppercase tracking-[0.18em] text-[#eef4ff]/80 font-semibold">
                  Links &amp; Resources
                </h4>
                <div className="flex flex-wrap gap-3">
                  {archiveEvent.links.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#b8ff2c] hover:brightness-105 text-[#050816] px-4 py-2 text-xs font-semibold transition-all"
                    >
                      {link.label}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {lightboxIdx !== null && archiveEvent.gallery?.[lightboxIdx] && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Full-resolution event photo"
              className="fixed inset-0 z-[130] bg-[#000]/92 flex items-center justify-center p-4 sm:p-10"
              onClick={(e) => {
                if (e.target === e.currentTarget) setLightboxIdx(null);
              }}
            >
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Close photo lightbox"
                className="absolute top-5 right-5 w-10 h-10 rounded-full bg-[#b8ff2c] hover:brightness-105 text-[#050816] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              {archiveEvent.gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx(
                        (lightboxIdx - 1 + archiveEvent.gallery!.length) %
                        archiveEvent.gallery!.length,
                      )
                    }
                    aria-label="Previous photo"
                    className="absolute left-4 sm:left-8 w-10 h-10 rounded-full bg-[#b8ff2c] hover:brightness-105 text-[#050816] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((lightboxIdx + 1) % archiveEvent.gallery!.length)
                    }
                    aria-label="Next photo"
                    className="absolute right-4 sm:right-8 w-10 h-10 rounded-full bg-[#b8ff2c] hover:brightness-105 text-[#050816] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <img
                src={archiveEvent.gallery[lightboxIdx]}
                alt={`${archiveEvent.title} full view`}
                className="max-h-[85vh] max-w-full rounded-xl object-contain"
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
