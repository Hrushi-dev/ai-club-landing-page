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
import { type ClubEvent } from '../data/events';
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
}: {
  event: ClubEvent;
  aspectClass?: string;
}) {
  if (event.coverImage) {
    return (
      <div className={`relative ${aspectClass} w-full overflow-hidden bg-[#1C1E22]`}>
        <img
          src={event.coverImage}
          alt={event.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent"
        />
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] px-2.5 py-1 rounded-full bg-white/95 text-[#141414]">
            {event.category}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] px-2 py-0.5 rounded bg-black/55 text-white/90">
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
        className={`relative ${aspectClass} w-full overflow-hidden bg-[#FAF7F0] text-[#141619] p-6 sm:p-8 flex flex-col justify-between border-b border-black/8`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 400 240"
          className="absolute right-0 top-0 h-full w-3/4 opacity-25 pointer-events-none"
        >
          <path
            d="M 180 20 C 310 60, 310 180, 180 220"
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.2"
          />
          <circle cx="180" cy="40" r="5" fill="#141619" />
          <circle cx="245" cy="120" r="5" fill="#141619" />
          <circle cx="180" cy="200" r="5" fill="#141619" />
          <line x1="120" y1="70" x2="245" y2="120" stroke="#141619" strokeWidth="1" />
          <line x1="120" y1="170" x2="245" y2="120" stroke="#141619" strokeWidth="1" />
        </svg>

        <div className="relative z-10 flex items-center justify-between border-b border-black/12 pb-3">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em]">
            Exhibition {event.accentLabel}
          </span>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-blue-600 font-semibold">
            {event.category}
          </span>
        </div>

        <div className="relative z-10 space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#141619]/55">
            Archival Monograph
          </p>
          <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {event.date}
          </p>
          <p className="font-mono text-[10.5px] text-[#141619]/65">{event.venue}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative ${aspectClass} w-full overflow-hidden bg-[#1C1E22] text-[#FAF7F0] p-6 sm:p-8 flex flex-col justify-between`}
    >
      <div
        aria-hidden="true"
        className="absolute top-0 left-0 right-0 h-1.5 bg-[#D97736]"
      />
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
            stroke={i === 2 ? '#2563EB' : '#D97736'}
            strokeWidth={i === 2 ? '1.8' : '1'}
          />
        ))}
      </svg>

      <div className="relative z-10 flex items-center justify-between pt-2">
        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#FAF7F0]/80">
          Archive // {event.accentLabel}
        </span>
        <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#D97736] font-semibold">
          {event.category}
        </span>
      </div>

      <div className="relative z-10 space-y-1">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#FAF7F0]/55">
          Topographic Record
        </p>
        <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
          {event.date}
        </p>
        <p className="font-mono text-[10.5px] text-[#FAF7F0]/65">{event.venue}</p>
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
    () => events.filter((ev) => ev.status === 'past'),
    [events],
  );

  useEffect(() => {
    if (!archiveEvent && lightboxIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxIdx !== null) {
          setLightboxIdx(null);
        } else {
          setArchiveEvent(null);
        }
      } else if (lightboxIdx !== null && archiveEvent?.gallery?.length) {
        if (e.key === 'ArrowRight') {
          setLightboxIdx((i) =>
            i === null ? 0 : (i + 1) % archiveEvent.gallery!.length,
          );
        } else if (e.key === 'ArrowLeft') {
          setLightboxIdx((i) =>
            i === null
              ? 0
              : (i - 1 + archiveEvent.gallery!.length) %
                archiveEvent.gallery!.length,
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
      className="bg-[#F4F2EC] text-[#141414] border-t border-black/10 py-20 sm:py-28 px-5 sm:px-8"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 mb-10 border-b border-black/10">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-blue-600 font-semibold mb-2.5">
              05 / Past Events Archive
            </p>
            <h2
              id="archive-heading"
              className="text-3xl sm:text-5xl font-bold tracking-tight text-[#141414]"
            >
              Exhibition Pavilion
            </h2>
            <p className="text-sm sm:text-base text-[#141414]/65 mt-2 max-w-xl">
              Walk through past RUAS AI Club talks and competitions inside the sunlit 3D pavilion, or browse each curated exhibit in the archive grid.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-blue-600 text-[#141414] hover:text-white border border-black/12 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] font-medium transition-colors cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Event &amp; Photos
              </button>
            )}

            <div
              role="tablist"
              aria-label="Past events view mode"
              className="inline-flex p-1 rounded-full bg-[#E6E2D8] border border-black/8"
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
                    className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      active
                        ? 'bg-[#141414] text-white shadow-xs'
                        : 'text-[#141414]/65 hover:text-[#141414]'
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
                  className="group bg-white border border-black/10 rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_2px_14px_rgba(20,20,20,0.03)] hover:shadow-[0_20px_44px_rgba(20,20,20,0.08)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <div>
                    <ArchiveCover event={event} aspectClass="h-64 sm:h-72" />
                    <div className="p-6 sm:p-7 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#141414]/55">
                        <span>
                          {event.date} • {event.venue}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#141414]/50">
                          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                          {photoCount > 0 ? `${photoCount} Photos` : 'Curated Exhibit'}
                        </span>
                      </div>

                      <h3 className="text-2xl font-bold text-[#141414] leading-tight tracking-tight group-hover:text-blue-600 transition-colors">
                        {event.title}
                      </h3>

                      <p className="text-sm sm:text-base text-[#141414]/70 leading-relaxed">
                        {event.summary}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 sm:px-7 pb-6 pt-4 border-t border-black/8 flex items-center justify-between">
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#141414]/50">
                      Completed • {event.accentLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-blue-600">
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
          className="fixed inset-0 z-[110] bg-[#F4F2EC] text-[#141414] overflow-y-auto"
        >
          <div className="max-w-5xl mx-auto px-5 sm:px-10 py-8 sm:py-12 space-y-10">
            <div className="flex items-center justify-between border-b border-black/10 pb-5">
              <button
                type="button"
                onClick={() => {
                  setArchiveEvent(null);
                  setLightboxIdx(null);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-[#E6E2D8] hover:bg-[#141414] hover:text-white px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Back to Pavilion
              </button>
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-blue-600 font-semibold">
                {archiveEvent.category} • {archiveEvent.accentLabel}
              </span>
            </div>

            <div className="space-y-4">
              <p className="font-mono text-xs text-[#141414]/60 uppercase tracking-[0.16em]">
                {archiveEvent.date} • {archiveEvent.time} • {archiveEvent.venue}
              </p>
              <h3
                id="archive-detail-title"
                className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]"
              >
                {archiveEvent.title}
              </h3>
              <p className="text-base sm:text-lg text-[#141414]/75 leading-relaxed max-w-3xl">
                {archiveEvent.summary}
              </p>
            </div>

            <div className="rounded-2xl overflow-hidden border border-black/10 shadow-sm">
              <ArchiveCover event={archiveEvent} aspectClass="h-72 sm:h-[420px]" />
            </div>

            {/* Event Photography Gallery */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-black/10 pb-3">
                <h4 className="font-mono text-xs uppercase tracking-[0.18em] text-[#141414]/75 font-semibold">
                  Event Photography
                </h4>
                <span className="font-mono text-[11px] text-[#141414]/50">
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
                      className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-black/10 bg-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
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
                <div className="rounded-2xl border border-dashed border-black/15 bg-white/70 p-10 text-center space-y-2">
                  <Camera className="w-6 h-6 mx-auto text-[#141414]/35" aria-hidden="true" />
                  <p className="text-sm font-medium text-[#141414]/75">
                    Event photographs have not been uploaded yet.
                  </p>
                  <p className="font-mono text-[11px] text-[#141414]/50">
                    Real event photographs will display in this gallery once uploaded.
                  </p>
                </div>
              )}
            </div>

            {(archiveEvent.highlights?.length || archiveEvent.outcomes?.length) ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {archiveEvent.highlights && archiveEvent.highlights.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="font-mono text-xs uppercase tracking-[0.18em] text-[#141414]/75 font-semibold">
                      Highlights
                    </h4>
                    <ul className="space-y-2.5">
                      {archiveEvent.highlights.map((item) => (
                        <li
                          key={item}
                          className="rounded-xl bg-white border border-black/10 px-4 py-3 text-sm text-[#141414]/80"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {archiveEvent.outcomes && archiveEvent.outcomes.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="font-mono text-xs uppercase tracking-[0.18em] text-[#141414]/75 font-semibold">
                      Outcomes
                    </h4>
                    <ul className="space-y-2.5">
                      {archiveEvent.outcomes.map((item) => (
                        <li
                          key={item}
                          className="rounded-xl bg-white border border-black/10 px-4 py-3 text-sm text-[#141414]/80"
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
                <h4 className="font-mono text-xs uppercase tracking-[0.18em] text-[#141414]/75 font-semibold">
                  Team &amp; Organizers
                </h4>
                <div className="flex flex-wrap gap-2">
                  {[
                    ...(archiveEvent.teamMembers ?? []),
                    ...(archiveEvent.organizers ?? []),
                  ].map((person) => (
                    <span
                      key={person}
                      className="font-mono text-xs px-3 py-1.5 rounded-full bg-white border border-black/10 text-[#141414]"
                    >
                      {person}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {archiveEvent.links && archiveEvent.links.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-mono text-xs uppercase tracking-[0.18em] text-[#141414]/75 font-semibold">
                  Links &amp; Resources
                </h4>
                <div className="flex flex-wrap gap-3">
                  {archiveEvent.links.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#141414] hover:bg-blue-600 text-white px-4 py-2 text-xs font-medium transition-colors"
                    >
                      {link.label}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Full-Resolution Lightbox */}
          {lightboxIdx !== null && archiveEvent.gallery?.[lightboxIdx] && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Full-resolution event photo"
              className="fixed inset-0 z-[130] bg-black/90 flex items-center justify-center p-4 sm:p-10"
              onClick={(e) => {
                if (e.target === e.currentTarget) setLightboxIdx(null);
              }}
            >
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Close photo lightbox"
                className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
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
                    className="absolute left-4 sm:left-8 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx(
                        (lightboxIdx + 1) % archiveEvent.gallery!.length,
                      )
                    }
                    aria-label="Next photo"
                    className="absolute right-4 sm:right-8 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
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
