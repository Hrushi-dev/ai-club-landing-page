import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ClubEvent } from '../data/events';
import { readImageFileAsDataUrl } from '../lib/eventStore';

interface AdminEventStudioModalProps {
  isOpen: boolean;
  events: ClubEvent[];
  onClose: () => void;
  onSaveEvent: (event: ClubEvent) => void;
  onDeleteEvent: (id: string) => void;
  onResetDefaults: () => void;
  onJumpToExhibit: (eventId: string) => void;
}

const CATEGORIES: ClubEvent['category'][] = [
  'Workshop',
  'Hackathon',
  'Talk',
  'Competition',
];

export function AdminEventStudioModal({
  isOpen,
  events,
  onClose,
  onSaveEvent,
  onDeleteEvent,
  onResetDefaults,
  onJumpToExhibit,
}: AdminEventStudioModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [status, setStatus] = useState<ClubEvent['status']>('past');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ClubEvent['category']>('Workshop');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00 AM – 04:00 PM');
  const [venue, setVenue] = useState('RUAS Engineering Block');
  const [isOnline, setIsOnline] = useState(false);
  const [seatsTotal, setSeatsTotal] = useState(60);
  const [registrationMode, setRegistrationMode] =
    useState<ClubEvent['registrationMode']>('both');
  const [accentLabel, setAccentLabel] = useState('');
  const [summary, setSummary] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [gallery, setGallery] = useState<string[]>([]);
  const [highlightsText, setHighlightsText] = useState('');
  const [outcomesText, setOutcomesText] = useState('');
  const [organizersText, setOrganizersText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [savedEvent, setSavedEvent] = useState<ClubEvent | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resetForm = () => {
    setEditingId(null);
    setStatus('past');
    setTitle('');
    setCategory('Workshop');
    setDate('');
    setTime('10:00 AM – 04:00 PM');
    setVenue('RUAS Engineering Block');
    setIsOnline(false);
    setSeatsTotal(60);
    setRegistrationMode('both');
    setAccentLabel('');
    setSummary('');
    setCoverImage('');
    setGallery([]);
    setHighlightsText('');
    setOutcomesText('');
    setOrganizersText('');
    setSavedEvent(null);
  };

  const loadForEdit = (ev: ClubEvent) => {
    setEditingId(ev.id);
    setStatus(ev.status);
    setTitle(ev.title);
    setCategory(ev.category);
    setDate(ev.date);
    setTime(ev.time);
    setVenue(ev.venue);
    setIsOnline(Boolean(ev.isOnline));
    setSeatsTotal(ev.seatsTotal);
    setRegistrationMode(ev.registrationMode);
    setAccentLabel(ev.accentLabel);
    setSummary(ev.summary);
    setCoverImage(ev.coverImage ?? '');
    setGallery(ev.gallery ?? []);
    setHighlightsText((ev.highlights ?? []).join('\n'));
    setOutcomesText((ev.outcomes ?? []).join('\n'));
    setOrganizersText(
      [...(ev.teamMembers ?? []), ...(ev.organizers ?? [])].join(', '),
    );
    setSavedEvent(null);
  };

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 1400);
      setCoverImage(dataUrl);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleGalleryUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploading(true);
    try {
      const urls = await Promise.all(
        files.map((f) => readImageFileAsDataUrl(f, 1600)),
      );
      setGallery((prev) => [...prev, ...urls]);
      if (!coverImage && urls[0]) {
        setCoverImage(urls[0]);
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) return;

    const codePrefix =
      category === 'Workshop'
        ? 'WS'
        : category === 'Hackathon'
          ? 'HK'
          : category === 'Talk'
            ? 'TK'
            : 'CP';
    const nextNum = String(events.length + 1).padStart(2, '0');
    const finalAccent = accentLabel.trim().toUpperCase() || `${codePrefix}-${nextNum}`;

    const parsedHighlights = highlightsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedOutcomes = outcomesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedOrganizers = organizersText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const existing = editingId ? events.find((x) => x.id === editingId) : null;
    const nextEvent: ClubEvent = {
      id: editingId ?? `EVT-${Date.now()}`,
      title: title.trim(),
      category,
      status,
      date:
        date.trim() ||
        new Date().toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
      time: time.trim() || '10:00 AM – 04:00 PM',
      venue: venue.trim() || 'RUAS Campus',
      isOnline,
      seatsTotal: Math.max(1, Number(seatsTotal) || 60),
      seatsRemaining:
        status === 'past'
          ? 0
          : existing
            ? existing.seatsRemaining
            : Math.max(1, Number(seatsTotal) || 60),
      registrationMode,
      summary: summary.trim(),
      accentLabel: finalAccent,
      coverImage: coverImage.trim() || undefined,
      gallery: gallery.length > 0 ? gallery : undefined,
      highlights: parsedHighlights.length > 0 ? parsedHighlights : undefined,
      outcomes: parsedOutcomes.length > 0 ? parsedOutcomes : undefined,
      organizers: parsedOrganizers.length > 0 ? parsedOrganizers : undefined,
    };

    onSaveEvent(nextEvent);
    setSavedEvent(nextEvent);
    if (!editingId) {
      setEditingId(nextEvent.id);
    }
  };

  const togglePublishStatus = (ev: ClubEvent) => {
    const nextStatus: ClubEvent['status'] =
      ev.status === 'past' ? 'upcoming' : 'past';
    onSaveEvent({
      ...ev,
      status: nextStatus,
      seatsRemaining: nextStatus === 'past' ? 0 : ev.seatsTotal,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-studio-title"
      className="fixed inset-0 z-[120] bg-[#000]/75 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-6xl bg-[#050816] text-[#eef4ff] border border-[#eef4ff]/15 rounded-3xl shadow-2xl max-h-[92vh] overflow-hidden flex flex-col">
        {/* Top Header */}
        <div className="px-6 sm:px-8 py-5 border-b border-[#eef4ff]/12 flex items-center justify-between gap-4 bg-[#000]/65">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#b8ff2c] font-semibold">
              Admin Exhibition Studio
            </p>
            <h2
              id="admin-studio-title"
              className="text-xl sm:text-2xl font-bold tracking-tight text-[#eef4ff]"
            >
              Add Events &amp; Photos — Auto-Publishes to 3D Pavilion
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetDefaults();
                resetForm();
              }}
              title="Reset to default events"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#050816] border border-[#eef4ff]/20 hover:border-[#b8ff2c] hover:text-[#b8ff2c] text-[#eef4ff] px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-wider transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Studio"
              className="w-9 h-9 rounded-full bg-[#b8ff2c] hover:brightness-105 text-[#050816] flex items-center justify-center transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body: Left Event List + Right Form */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-[340px_1fr]">
          {/* Left Sidebar: Existing Events */}
          <aside className="bg-[#000]/45 border-b lg:border-b-0 lg:border-r border-[#eef4ff]/12 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#eef4ff]/70 font-semibold">
                All Events ({events.length})
              </span>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-full bg-[#b8ff2c] hover:brightness-105 text-[#050816] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider transition-all cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                New Event
              </button>
            </div>

            <div className="space-y-2.5 max-h-[360px] lg:max-h-[64vh] overflow-y-auto pr-1">
              {events.map((ev) => {
                const selected = ev.id === editingId;
                const isExhibit = ev.status === 'past';
                return (
                  <div
                    key={ev.id}
                    className={`rounded-2xl border p-3.5 transition-all bg-[#050816]/90 ${
                      selected
                        ? 'border-[#b8ff2c]'
                        : 'border-[#eef4ff]/12 hover:border-[#b8ff2c]/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span
                            className={`font-mono text-[9.5px] uppercase tracking-wider px-2 py-0.5 rounded-full font-semibold ${
                              isExhibit
                                ? 'bg-[#b8ff2c]/15 text-[#b8ff2c] border border-[#b8ff2c]/40'
                                : 'bg-[#eef4ff]/10 text-[#eef4ff]/85 border border-[#eef4ff]/20'
                            }`}
                          >
                            {isExhibit ? 'In 3D Pavilion' : 'Upcoming'}
                          </span>
                          <span className="font-mono text-[9.5px] text-[#eef4ff]/50">
                            {ev.accentLabel}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#eef4ff] leading-snug truncate">
                          {ev.title}
                        </p>
                        <p className="font-mono text-[10px] text-[#eef4ff]/60 mt-0.5">
                          {ev.date} · {ev.gallery?.length ?? 0} photos
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#eef4ff]/10 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => togglePublishStatus(ev)}
                        className="font-mono text-[10px] uppercase tracking-wider text-[#b8ff2c] hover:underline cursor-pointer"
                      >
                        {isExhibit ? 'Move to Upcoming' : 'Move to 3D Exhibit'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => loadForEdit(ev)}
                          aria-label={`Edit ${ev.title}`}
                          className="w-7 h-7 rounded-full hover:bg-[#b8ff2c]/20 flex items-center justify-center text-[#eef4ff]/75 hover:text-[#b8ff2c] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteEvent(ev.id);
                            if (editingId === ev.id) resetForm();
                          }}
                          aria-label={`Delete ${ev.title}`}
                          className="w-7 h-7 rounded-full hover:bg-[#b8ff2c]/20 flex items-center justify-center text-[#eef4ff]/60 hover:text-[#b8ff2c] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Right Main Form */}
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
            {savedEvent && (
              <div className="rounded-2xl bg-[#b8ff2c]/12 border border-[#b8ff2c]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-[#eef4ff]">
                  <CheckCircle2 className="w-5 h-5 text-[#b8ff2c] shrink-0" />
                  <div className="text-xs sm:text-sm">
                    <strong>{savedEvent.title}</strong> is live{' '}
                    {savedEvent.status === 'past'
                      ? 'in the 3D Exhibition Pavilion & Archive Grid!'
                      : 'in Upcoming Events!'}
                  </div>
                </div>
                {savedEvent.status === 'past' && (
                  <button
                    type="button"
                    onClick={() => onJumpToExhibit(savedEvent.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#b8ff2c] hover:brightness-105 text-[#050816] px-4 py-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider transition-all cursor-pointer shrink-0"
                  >
                    View in 3D Pavilion
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Status Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#eef4ff]/12">
              <div className="inline-flex p-1 rounded-full bg-[#000]/65 border border-[#eef4ff]/15">
                {([
                  { id: 'past', label: 'Publish to 3D Exhibition (Past)' },
                  { id: 'upcoming', label: 'Upcoming (Registration)' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatus(opt.id)}
                    className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      status === opt.id
                        ? 'bg-[#b8ff2c] text-[#050816] font-semibold'
                        : 'text-[#eef4ff]/70 hover:text-[#b8ff2c]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#eef4ff]/50">
                Persists locally in browser IndexedDB
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="admin-ev-title"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/70 mb-1"
                >
                  Event Title
                </label>
                <input
                  id="admin-ev-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Multi-Agent Systems BuildSprint"
                  className="w-full rounded-xl bg-[#000]/65 border border-[#eef4ff]/18 px-3.5 py-2.5 text-sm text-[#eef4ff] focus:outline-none focus:ring-2 focus:ring-[#b8ff2c]"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-ev-cat"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/70 mb-1"
                >
                  Category
                </label>
                <select
                  id="admin-ev-cat"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ClubEvent['category'])
                  }
                  className="w-full rounded-xl bg-[#000]/80 border border-[#eef4ff]/18 px-3 py-2.5 text-sm text-[#eef4ff] focus:outline-none focus:ring-2 focus:ring-[#b8ff2c]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-ev-code"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/70 mb-1"
                >
                  Exhibition Code (optional)
                </label>
                <input
                  id="admin-ev-code"
                  type="text"
                  value={accentLabel}
                  onChange={(e) => setAccentLabel(e.target.value)}
                  placeholder="Auto e.g. WS-06"
                  className="w-full rounded-xl bg-[#000]/65 border border-[#eef4ff]/18 px-3.5 py-2.5 text-sm font-mono text-[#eef4ff] focus:outline-none focus:ring-2 focus:ring-[#b8ff2c]"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-ev-date"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/70 mb-1"
                >
                  Date
                </label>
                <input
                  id="admin-ev-date"
                  type="text"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  placeholder="e.g. 22 Nov 2026"
                  className="w-full rounded-xl bg-[#000]/65 border border-[#eef4ff]/18 px-3.5 py-2.5 text-sm text-[#eef4ff] focus:outline-none focus:ring-2 focus:ring-[#b8ff2c]"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-ev-time"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/70 mb-1"
                >
                  Time
                </label>
                <input
                  id="admin-ev-time"
                  type="text"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="10:00 AM – 04:00 PM"
                  className="w-full rounded-xl bg-[#000]/65 border border-[#eef4ff]/18 px-3.5 py-2.5 text-sm text-[#eef4ff] focus:outline-none focus:ring-2 focus:ring-[#b8ff2c]"
                />
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
                <div>
                  <label
                    htmlFor="admin-ev-venue"
                    className="block font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/70 mb-1"
                  >
                    {isOnline ? 'Online Session URL' : 'Venue'}
                  </label>
                  <input
                    id="admin-ev-venue"
                    type="text"
                    required
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="Main Auditorium, RUAS"
                    className="w-full rounded-xl bg-[#000]/65 border border-[#eef4ff]/18 px-3.5 py-2.5 text-sm text-[#eef4ff] focus:outline-none focus:ring-2 focus:ring-[#b8ff2c]"
                  />
                </div>
                <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#000]/65 border border-[#eef4ff]/18 text-xs font-medium text-[#eef4ff] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isOnline}
                    onChange={(e) => setIsOnline(e.target.checked)}
                    className="rounded border-[#eef4ff]/30 accent-[#b8ff2c]"
                  />
                  Online Event
                </label>
              </div>

              {status === 'upcoming' && (
                <>
                  <div>
                    <label
                      htmlFor="admin-ev-seats"
                      className="block font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/70 mb-1"
                    >
                      Total Seats
                    </label>
                    <input
                      id="admin-ev-seats"
                      type="number"
                      min={1}
                      value={seatsTotal}
                      onChange={(e) => setSeatsTotal(Number(e.target.value))}
                      className="w-full rounded-xl bg-[#000]/65 border border-[#eef4ff]/18 px-3.5 py-2.5 text-sm text-[#eef4ff] focus:outline-none focus:ring-2 focus:ring-[#b8ff2c]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-ev-mode"
                      className="block font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/70 mb-1"
                    >
                      Registration Mode
                    </label>
                    <select
                      id="admin-ev-mode"
                      value={registrationMode}
                      onChange={(e) =>
                        setRegistrationMode(
                          e.target.value as ClubEvent['registrationMode'],
                        )
                      }
                      className="w-full rounded-xl bg-[#000]/80 border border-[#eef4ff]/18 px-3 py-2.5 text-sm text-[#eef4ff] focus:outline-none focus:ring-2 focus:ring-[#b8ff2c]"
                    >
                      <option value="individual">Individual</option>
                      <option value="team">Team</option>
                      <option value="both">Both</option>
                    </select>
                  </div>
                </>
              )}

              <div className="sm:col-span-2">
                <label
                  htmlFor="admin-ev-summary"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/70 mb-1"
                >
                  Short Description
                </label>
                <textarea
                  id="admin-ev-summary"
                  rows={3}
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Describe what happened, what students built, or what the session covered..."
                  className="w-full rounded-xl bg-[#000]/65 border border-[#eef4ff]/18 px-3.5 py-2.5 text-sm text-[#eef4ff] focus:outline-none focus:ring-2 focus:ring-[#b8ff2c] resize-none"
                />
              </div>
            </div>

            {/* Cover Photo & Multi-Photo Exhibition Gallery Upload */}
            <div className="rounded-2xl bg-[#000]/45 border border-[#eef4ff]/15 p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#eef4ff]">
                    Exhibition Cover &amp; Event Photography
                  </h3>
                  <p className="text-xs text-[#eef4ff]/65">
                    The cover image renders directly on the 3D monolith poster in the Pavilion.
                  </p>
                </div>
                {uploading && (
                  <span className="font-mono text-[10.5px] text-[#b8ff2c]">
                    Processing images…
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 items-center">
                <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#050816] border border-[#eef4ff]/15 flex items-center justify-center">
                  {coverImage ? (
                    <>
                      <img
                        src={coverImage}
                        alt="Cover preview"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setCoverImage('')}
                        aria-label="Remove cover image"
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-[#b8ff2c] text-[#050816] flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#eef4ff]/45 text-center px-3">
                      Auto-generated Swiss Poster
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  <label className="inline-flex items-center gap-2 rounded-full bg-[#b8ff2c] hover:brightness-105 text-[#050816] px-4 py-2 text-xs font-semibold transition-all cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Upload Cover Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCoverUpload}
                      className="hidden"
                    />
                  </label>

                  <div>
                    <label
                      htmlFor="admin-ev-cover-url"
                      className="block font-mono text-[10px] uppercase tracking-wider text-[#eef4ff]/60 mb-1"
                    >
                      Or paste Cover Image URL
                    </label>
                    <input
                      id="admin-ev-cover-url"
                      type="text"
                      value={coverImage.startsWith('data:') ? '' : coverImage}
                      onChange={(e) => setCoverImage(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-xl bg-[#000]/65 border border-[#eef4ff]/18 px-3 py-2 text-xs text-[#eef4ff]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#eef4ff]/12 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/75 font-semibold">
                    Event Photo Gallery ({gallery.length})
                  </span>
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-[#b8ff2c] hover:brightness-105 text-[#050816] px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" />
                    Add Gallery Photos
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleGalleryUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {gallery.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    {gallery.map((src, idx) => (
                      <div
                        key={`${idx}-${src.slice(0, 24)}`}
                        className="relative aspect-[4/3] rounded-lg overflow-hidden border border-[#eef4ff]/15 bg-[#050816]"
                      >
                        <img
                          src={src}
                          alt={`Uploaded photo ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setGallery((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove gallery photo"
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#b8ff2c] text-[#050816] flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Optional Highlights / Outcomes / Organizers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="admin-ev-highlights"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/70 mb-1"
                >
                  Highlights (one per line, optional)
                </label>
                <textarea
                  id="admin-ev-highlights"
                  rows={2}
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                  placeholder="Keynote on tool-calling agents&#10;Live latency benchmark"
                  className="w-full rounded-xl bg-[#000]/65 border border-[#eef4ff]/18 px-3 py-2 text-xs text-[#eef4ff] resize-none"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-ev-outcomes"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/70 mb-1"
                >
                  Outcomes (one per line, optional)
                </label>
                <textarea
                  id="admin-ev-outcomes"
                  rows={2}
                  value={outcomesText}
                  onChange={(e) => setOutcomesText(e.target.value)}
                  placeholder="14 open-source student prototypes&#10;Published benchmark dataset"
                  className="w-full rounded-xl bg-[#000]/65 border border-[#eef4ff]/18 px-3 py-2 text-xs text-[#eef4ff] resize-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="admin-ev-orgs"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#eef4ff]/70 mb-1"
                >
                  Organizers / Team Members (comma-separated, optional)
                </label>
                <input
                  id="admin-ev-orgs"
                  type="text"
                  value={organizersText}
                  onChange={(e) => setOrganizersText(e.target.value)}
                  placeholder="Dhruva, Hrushikesh, Madhumitha"
                  className="w-full rounded-xl bg-[#000]/65 border border-[#eef4ff]/18 px-3.5 py-2 text-xs text-[#eef4ff]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-full bg-[#050816] border border-[#eef4ff]/20 hover:border-[#b8ff2c] hover:text-[#b8ff2c] px-5 py-2.5 text-xs font-medium text-[#eef4ff] cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                disabled={uploading}
                className="rounded-full bg-[#b8ff2c] hover:brightness-105 disabled:opacity-50 text-[#050816] px-7 py-2.5 text-sm font-semibold transition-all cursor-pointer"
              >
                {editingId
                  ? 'Save Changes & Sync Exhibition'
                  : status === 'past'
                    ? 'Publish Event to 3D Pavilion →'
                    : 'Publish Upcoming Event →'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
