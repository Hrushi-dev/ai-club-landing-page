import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  ImagePlus,
  Mail,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ClubEvent } from '../data/events';
import { readImageFileAsDataUrl } from '../lib/eventStore';
import {
  loadRegistrations,
  saveRegistrations,
  type EventRegistration,
} from '../lib/registrationStore';
import {
  getSubmissionScore,
  loadCompetitionSubmissions,
  saveCompetitionSubmissions,
  type CompetitionJudgment,
  type CompetitionSubmission,
} from '../lib/competitionStore';
import {
  loadDepartmentReports,
  loadEventFeedback,
  saveDepartmentReports,
  type DepartmentReport,
  type EventFeedback,
} from '../lib/eventReportsStore';
import { normalizeRegisterNumber } from '../lib/registrationNumber';

interface JudgeDraft {
  judgeName: string;
  innovation: string;
  impact: string;
  execution: string;
  presentation: string;
  comments: string;
}

const EMPTY_JUDGE_DRAFT: JudgeDraft = {
  judgeName: '',
  innovation: '',
  impact: '',
  execution: '',
  presentation: '',
  comments: '',
};

interface AdminEventStudioModalProps {
  isOpen: boolean;
  events: ClubEvent[];
  onClose: () => void;
  onSaveEvent: (event: ClubEvent) => void;
  onDeleteEvent: (id: string) => void;
  onResetDefaults: () => void;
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
  const [maxTeamSize, setMaxTeamSize] = useState(4);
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
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [competitionSubmissions, setCompetitionSubmissions] = useState<CompetitionSubmission[]>([]);
  const [actionMessage, setActionMessage] = useState('');
  const [checkInValue, setCheckInValue] = useState('');
  const [activeTab, setActiveTab] = useState<'events' | 'attendance' | 'judging' | 'reports'>('events');
  const [attendanceEventId, setAttendanceEventId] = useState('');
  const [judgingEventId, setJudgingEventId] = useState('');
  const [judgeDrafts, setJudgeDrafts] = useState<Record<string, JudgeDraft>>({});
  const [departmentReports, setDepartmentReports] = useState<DepartmentReport[]>([]);
  const [eventFeedback, setEventFeedback] = useState<EventFeedback[]>([]);
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [reportDepartment, setReportDepartment] = useState('');
  const [reportTitle, setReportTitle] = useState('');
  const [reportingPeriod, setReportingPeriod] = useState('');
  const [reportSummary, setReportSummary] = useState('');
  const [reportHighlights, setReportHighlights] = useState('');
  const [reportPhotos, setReportPhotos] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    void loadRegistrations().then(setRegistrations);
    void loadCompetitionSubmissions().then(setCompetitionSubmissions);
    void loadDepartmentReports().then(setDepartmentReports);
    void loadEventFeedback().then(setEventFeedback);
  }, [isOpen]);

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
    setMaxTeamSize(4);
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
    setMaxTeamSize(ev.maxTeamSize ?? 4);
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
      approvalStatus: 'pending',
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
      maxTeamSize: status === 'upcoming'
        ? Math.max(2, Math.min(20, Number(maxTeamSize) || 4))
        : existing?.maxTeamSize,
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

  const exportRegistrations = () => {
    const competitionEvents = events.filter((event) => event.category === 'Competition');
    const selectedEventId = activeTab === 'attendance'
      ? attendanceEventId || events[0]?.id
      : activeTab === 'judging'
        ? judgingEventId || competitionEvents[0]?.id
        : editingId;
    const selected = selectedEventId
      ? events.find((event) => event.id === selectedEventId)
      : null;
    const rows = selected
      ? registrations.filter((registration) => registration.eventId === selected.id)
      : registrations;

    const headers = [
      'Ticket ID',
      'Event',
      'Status',
      'Registration Type',
      'Attendee',
      'Register Number',
      'Email',
      'Team Name',
      'Team Members',
      'Seats Used',
      'Registered At',
      'Attendance',
      'Check-In Method',
      'Checked In At',
    ];
    const escapeCsv = (value: string | number) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.map(escapeCsv).join(','),
      ...rows.map((row) =>
        [
          row.ticketId,
          row.eventTitle,
          row.isWaitlist ? 'Waitlist' : 'Confirmed',
          row.registrationType,
          row.attendeeName,
          row.registerNo,
          row.email,
          row.teamName ?? '',
          row.teamMembers.join('; '),
          row.seatsUsed,
          row.createdAt,
          row.attendanceStatus === 'present' ? 'Present' : 'Not Checked In',
          row.checkInMethod ?? '',
          row.checkedInAt ?? '',
        ].map(escapeCsv).join(','),
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    document.body.appendChild(link);
    link.href = url;
    link.download = `${selected?.accentLabel ?? 'all-events'}-registrations.csv`;
    link.style.display = 'none';
    link.click();
    window.setTimeout(() => {
      link.remove();
      URL.revokeObjectURL(url);
    }, 1000);
    setActionMessage(
      rows.length > 0
        ? `Downloaded ${rows.length} registration${rows.length === 1 ? '' : 's'} as CSV for Excel.`
        : 'Downloaded an empty CSV template. No registrations exist for this selection.',
    );
  };

  const getSelectedEventRegistrations = () => {
    const eventId = attendanceEventId || events[0]?.id;
    if (!eventId) return [];
    return registrations.filter((registration) => registration.eventId === eventId);
  };

  const checkInRegistration = (
    registration: EventRegistration,
    method: 'qr' | 'manual',
  ) => {
    if (registration.isWaitlist) {
      setActionMessage('Waitlisted participants cannot be checked in.');
      return;
    }
    const nextRegistrations = registrations.map((item) =>
      item.id === registration.id
        ? {
            ...item,
            attendanceStatus: 'present' as const,
            checkedInAt: new Date().toISOString(),
            checkInMethod: method,
          }
        : item,
    );
    setRegistrations(nextRegistrations);
    void saveRegistrations(nextRegistrations);
    setActionMessage(
      `${registration.attendeeName} checked in via ${method === 'qr' ? 'QR ticket' : 'manual attendance'}.`,
    );
  };

  const handleTicketCheckIn = () => {
    const normalized = checkInValue.trim().toUpperCase();
    if (!normalized) {
      setActionMessage('Enter or scan a ticket ID or register number.');
      return;
    }
    const selectedRows = getSelectedEventRegistrations();
    const match = selectedRows.find((registration) =>
      registration.ticketId.toUpperCase() === normalized ||
      normalizeRegisterNumber(registration.registerNo) === normalizeRegisterNumber(normalized) ||
      registration.attendeeName.toUpperCase() === normalized ||
      registration.teamName?.toUpperCase() === normalized,
    );
    if (!match) {
      setActionMessage('No confirmed registration matched that ticket or register number.');
      return;
    }
    if (match.attendanceStatus === 'present') {
      setActionMessage(`${match.attendeeName} is already checked in.`);
      return;
    }
    checkInRegistration(match, 'qr');
  };

  const saveJudgment = (submission: CompetitionSubmission) => {
    const draft = judgeDrafts[submission.id] ?? EMPTY_JUDGE_DRAFT;
    const criteria = [
      draft.innovation,
      draft.impact,
      draft.execution,
      draft.presentation,
    ].map(Number);
    if (!draft.judgeName.trim() || criteria.some((score) => !Number.isFinite(score) || score < 0 || score > 10)) {
      setActionMessage('Enter the judge name and a score from 0 to 10 for every criterion.');
      return;
    }

    const judgment: CompetitionJudgment = {
      id: `JDG-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      judgeName: draft.judgeName.trim(),
      innovation: criteria[0],
      impact: criteria[1],
      execution: criteria[2],
      presentation: criteria[3],
      comments: draft.comments.trim(),
      scoredAt: new Date().toISOString(),
    };
    const next = competitionSubmissions.map((entry) =>
      entry.id === submission.id
        ? { ...entry, judgments: [...entry.judgments, judgment] }
        : entry,
    );
    setCompetitionSubmissions(next);
    void saveCompetitionSubmissions(next);
    setJudgeDrafts((current) => ({ ...current, [submission.id]: EMPTY_JUDGE_DRAFT }));
    setActionMessage(`Score saved for ${submission.teamName}.`);
  };

  const resetReportForm = () => {
    setEditingReportId(null);
    setReportDepartment('');
    setReportTitle('');
    setReportingPeriod('');
    setReportSummary('');
    setReportHighlights('');
    setReportPhotos([]);
  };

  const loadReportForEdit = (report: DepartmentReport) => {
    setEditingReportId(report.id);
    setReportDepartment(report.department);
    setReportTitle(report.title);
    setReportingPeriod(report.reportingPeriod);
    setReportSummary(report.summary);
    setReportHighlights(report.highlights.join('\n'));
    setReportPhotos(report.photos);
    setActionMessage('');
  };

  const saveDepartmentReport = (e: FormEvent) => {
    e.preventDefault();
    const report: DepartmentReport = {
      id: editingReportId ?? `RPT-${Date.now()}`,
      department: reportDepartment.trim(),
      title: reportTitle.trim(),
      reportingPeriod: reportingPeriod.trim(),
      summary: reportSummary.trim(),
      highlights: reportHighlights.split('\n').map((item) => item.trim()).filter(Boolean),
      photos: reportPhotos,
      updatedAt: new Date().toISOString(),
    };
    const next = editingReportId
      ? departmentReports.map((item) => item.id === editingReportId ? report : item)
      : [report, ...departmentReports];
    setDepartmentReports(next);
    void saveDepartmentReports(next);
    resetReportForm();
    setActionMessage(`Saved department report: ${report.title}.`);
  };

  const uploadReportPhotos = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const photos = await Promise.all(
        files.map((file) => readImageFileAsDataUrl(file, 1400)),
      );
      setReportPhotos((current) => [...current, ...photos]);
      setActionMessage(`${photos.length} report photo${photos.length === 1 ? '' : 's'} added.`);
    } catch (error) {
      setActionMessage(
        error instanceof Error ? `Could not upload photo: ${error.message}` : 'Could not upload photo.',
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const deleteDepartmentReport = (id: string) => {
    const next = departmentReports.filter((report) => report.id !== id);
    setDepartmentReports(next);
    void saveDepartmentReports(next);
    if (editingReportId === id) resetReportForm();
    setActionMessage('Department report deleted.');
  };

  const sendReminder = () => {
    const competitionEvents = events.filter((event) => event.category === 'Competition');
    const selectedEventId = activeTab === 'attendance'
      ? attendanceEventId || events[0]?.id
      : activeTab === 'judging'
        ? judgingEventId || competitionEvents[0]?.id
        : editingId;
    const selected = selectedEventId
      ? events.find((event) => event.id === selectedEventId)
      : null;
    const rows = selected
      ? registrations.filter(
          (registration) =>
            registration.eventId === selected.id && !registration.isWaitlist,
        )
      : registrations.filter((registration) => !registration.isWaitlist);
    if (rows.length === 0) {
      setActionMessage(
        'No confirmed participants have an email address for this selection.',
      );
      return;
    }

    const subject = encodeURIComponent(
      selected ? `Reminder: ${selected.title}` : 'RUAS AI Club Event Reminder',
    );
    const body = encodeURIComponent(
      selected
        ? `Hello,\n\nReminder: ${selected.title} is on ${selected.date} at ${selected.time}.\nVenue: ${selected.venue}\n\nPlease bring your university register number and ticket QR.\n\nRUAS AI Club`
        : 'Hello,\n\nThis is a reminder about your upcoming RUAS AI Club event. Please check your ticket for the date, time, and venue.\n\nRUAS AI Club',
    );
    const recipients = [...new Set(rows.map((row) => row.email))]
      .filter(Boolean)
      .join(',');
    const mailtoUrl = `mailto:?bcc=${recipients}&subject=${subject}&body=${body}`;
    window.location.assign(mailtoUrl);
    setActionMessage(
      `Opened the email app for ${rows.length} confirmed participant${rows.length === 1 ? '' : 's'}. If it did not open, allow mail links in your browser.`,
    );
  };

  const togglePublishStatus = (ev: ClubEvent) => {
    const nextStatus: ClubEvent['status'] =
      ev.status === 'past' ? 'upcoming' : 'past';
    onSaveEvent({
      ...ev,
      status: nextStatus,
      seatsRemaining: nextStatus === 'past' ? 0 : ev.seatsTotal,
      approvalStatus: 'pending',
    });
  };

  const toggleFacultyApproval = (ev: ClubEvent) => {
    onSaveEvent({
      ...ev,
      approvalStatus:
        ev.approvalStatus === 'approved' ? 'pending' : 'approved',
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-studio-title"
      className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-6xl bg-[#FAF9F5] text-[#141414] border border-black/12 rounded-3xl shadow-2xl max-h-[92vh] overflow-hidden flex flex-col">
        {/* Top Header */}
        <div className="px-6 sm:px-8 py-5 border-b border-black/10 flex items-center justify-between gap-4 bg-white">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-blue-600 font-semibold">
              Admin Exhibition Studio
            </p>
            <h2
              id="admin-studio-title"
              className="text-xl sm:text-2xl font-bold tracking-tight text-[#141414]"
            >
              Add Events &amp; Photos — Faculty Approval Required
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
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#ECE8E0] hover:bg-[#141414] hover:text-white px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-wider transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Studio"
              className="w-9 h-9 rounded-full bg-[#ECE8E0] hover:bg-[#141414] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 border-b border-black/10 bg-[#F4F2EC] px-5 sm:px-8 py-3">
          {([
            ['events', 'Event Management'],
            ['attendance', 'Attendance'],
            ['judging', 'Competition Judging'],
            ['reports', 'Reports & Feedback'],
          ] as const).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => {
                setActiveTab(tab);
                setActionMessage('');
              }}
              className={`rounded-full px-4 py-2 font-mono text-[10px] sm:text-[11px] uppercase tracking-wider transition-colors ${
                activeTab === tab
                  ? 'bg-[#141414] text-white'
                  : 'text-[#141414]/65 hover:bg-white hover:text-[#141414]'
              }`}
            >
              {label}
              {tab === 'attendance' && (
                <span className="ml-2 rounded-full bg-white/15 px-1.5 py-0.5">
                  {registrations.filter((registration) => registration.attendanceStatus === 'present').length}
                </span>
              )}
              {tab === 'judging' && (
                <span className="ml-2 rounded-full bg-white/15 px-1.5 py-0.5">
                  {competitionSubmissions.length}
                </span>
              )}
              {tab === 'reports' && (
                <span className="ml-2 rounded-full bg-white/15 px-1.5 py-0.5">
                  {departmentReports.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {activeTab === 'events' ? (
        /* Body: Left Event List + Right Form */
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-[340px_1fr]">
          {/* Left Sidebar: Existing Events */}
          <aside className="bg-[#F4F2EC] border-b lg:border-b-0 lg:border-r border-black/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#141414]/65 font-semibold">
                All Events ({events.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={exportRegistrations}
                  title="Export registrations to Excel-compatible CSV"
                  className="inline-flex items-center gap-1 rounded-full bg-white border border-black/10 hover:border-blue-600 hover:text-blue-600 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={sendReminder}
                  title="Open an email draft for confirmed participants"
                  className="inline-flex items-center gap-1 rounded-full bg-white border border-black/10 hover:border-blue-600 hover:text-blue-600 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <Mail className="w-3 h-3" />
                  Reminder
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center gap-1 rounded-full bg-[#141414] hover:bg-blue-600 text-white px-3 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  New
                </button>
              </div>
            </div>

            {actionMessage && (
              <div
                role="status"
                className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs leading-relaxed text-blue-900"
              >
                {actionMessage}
                <button
                  type="button"
                  onClick={() => setActionMessage('')}
                  className="ml-2 font-semibold underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="space-y-2.5 max-h-[360px] lg:max-h-[64vh] overflow-y-auto pr-1">
              {events.map((ev) => {
                const selected = ev.id === editingId;
                const isExhibit = ev.status === 'past';
                const isApproved = ev.approvalStatus !== 'pending';
                return (
                  <div
                    key={ev.id}
                    className={`rounded-2xl border p-3.5 transition-all ${
                      selected
                        ? 'bg-white border-blue-600 shadow-sm'
                        : 'bg-white/75 border-black/10 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span
                            className={`font-mono text-[9.5px] uppercase tracking-wider px-2 py-0.5 rounded-full font-semibold ${
                              isExhibit
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {isExhibit ? 'In 3D Pavilion' : 'Upcoming'}
                          </span>
                          <span className="font-mono text-[9.5px] text-[#141414]/45">
                            {ev.accentLabel}
                          </span>
                        </div>
                        <span
                          className={`inline-flex mt-1 font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            isApproved
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {isApproved ? 'Faculty Approved' : 'Awaiting Approval'}
                        </span>
                        <p className="text-sm font-semibold text-[#141414] leading-snug truncate">
                          {ev.title}
                        </p>
                        <p className="font-mono text-[10px] text-[#141414]/55 mt-0.5">
                          {ev.date} · {ev.gallery?.length ?? 0} photos
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-black/8 flex items-center justify-between gap-2">
                      <div className="flex flex-col items-start gap-1">
                        <button
                          type="button"
                          onClick={() => togglePublishStatus(ev)}
                          className="font-mono text-[10px] uppercase tracking-wider text-blue-600 hover:underline cursor-pointer"
                        >
                          {isExhibit ? 'Move to Upcoming' : 'Move to 3D Exhibit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFacultyApproval(ev)}
                          className={`font-mono text-[10px] uppercase tracking-wider hover:underline cursor-pointer ${
                            isApproved ? 'text-[#141414]/55' : 'text-emerald-700'
                          }`}
                        >
                          {isApproved ? 'Revoke Approval' : 'Approve Event'}
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => loadForEdit(ev)}
                          aria-label={`Edit ${ev.title}`}
                          className="w-7 h-7 rounded-full hover:bg-[#ECE8E0] flex items-center justify-center text-[#141414]/70 hover:text-[#141414] cursor-pointer"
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
                          className="w-7 h-7 rounded-full hover:bg-red-50 flex items-center justify-center text-[#141414]/50 hover:text-red-600 cursor-pointer"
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
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-emerald-900">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div className="text-xs sm:text-sm">
                    <strong>{savedEvent.title}</strong> was saved and is awaiting
                    faculty approval before going live.
                  </div>
                </div>
              </div>
            )}

            {/* Status Switcher */}
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
            Faculty approval is required. Approved events appear publicly;
            pending events remain hidden until they are approved below.
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-black/10">
              <div className="inline-flex p-1 rounded-full bg-[#ECE8E0] border border-black/8">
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
                        ? 'bg-[#141414] text-white'
                        : 'text-[#141414]/65 hover:text-[#141414]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#141414]/45">
                Persists locally in browser IndexedDB
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="admin-ev-title"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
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
                  className="w-full rounded-xl bg-white border border-black/12 px-3.5 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-ev-cat"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
                >
                  Category
                </label>
                <select
                  id="admin-ev-cat"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ClubEvent['category'])
                  }
                  className="w-full rounded-xl bg-white border border-black/12 px-3 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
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
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
                >
                  Exhibition Code (optional)
                </label>
                <input
                  id="admin-ev-code"
                  type="text"
                  value={accentLabel}
                  onChange={(e) => setAccentLabel(e.target.value)}
                  placeholder="Auto e.g. WS-06"
                  className="w-full rounded-xl bg-white border border-black/12 px-3.5 py-2.5 text-sm font-mono text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-ev-date"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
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
                  className="w-full rounded-xl bg-white border border-black/12 px-3.5 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-ev-time"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
                >
                  Time
                </label>
                <input
                  id="admin-ev-time"
                  type="text"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="10:00 AM – 04:00 PM"
                  className="w-full rounded-xl bg-white border border-black/12 px-3.5 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
                <div>
                  <label
                    htmlFor="admin-ev-venue"
                    className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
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
                    className="w-full rounded-xl bg-white border border-black/12 px-3.5 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-black/12 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isOnline}
                    onChange={(e) => setIsOnline(e.target.checked)}
                    className="rounded border-black/20"
                  />
                  Online Event
                </label>
              </div>

              {status === 'upcoming' && (
                <>
                  <div>
                    <label
                      htmlFor="admin-ev-seats"
                      className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
                    >
                      Total Seats
                    </label>
                    <input
                      id="admin-ev-seats"
                      type="number"
                      min={1}
                      value={seatsTotal}
                      onChange={(e) => setSeatsTotal(Number(e.target.value))}
                      className="w-full rounded-xl bg-white border border-black/12 px-3.5 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-ev-mode"
                      className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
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
                      className="w-full rounded-xl bg-white border border-black/12 px-3 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="individual">Individual</option>
                      <option value="team">Team</option>
                      <option value="both">Both</option>
                    </select>
                  </div>
                  {(registrationMode === 'team' || registrationMode === 'both') && (
                    <div>
                      <label
                        htmlFor="admin-ev-team-size"
                        className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
                      >
                        Maximum Team Size
                      </label>
                      <input
                        id="admin-ev-team-size"
                        type="number"
                        min={2}
                        max={20}
                        value={maxTeamSize}
                        onChange={(e) => setMaxTeamSize(Number(e.target.value))}
                        className="w-full rounded-xl bg-white border border-black/12 px-3.5 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  )}
                </>
              )}

              <div className="sm:col-span-2">
                <label
                  htmlFor="admin-ev-summary"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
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
                  className="w-full rounded-xl bg-white border border-black/12 px-3.5 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                />
              </div>
            </div>

            {/* Cover Photo & Multi-Photo Exhibition Gallery Upload */}
            <div className="rounded-2xl bg-white border border-black/10 p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#141414]">
                    Exhibition Cover &amp; Event Photography
                  </h3>
                  <p className="text-xs text-[#141414]/60">
                    The cover image renders directly on the 3D monolith poster in the Pavilion.
                  </p>
                </div>
                {uploading && (
                  <span className="font-mono text-[10.5px] text-blue-600">
                    Processing images…
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 items-center">
                <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#F4F2EC] border border-black/10 flex items-center justify-center">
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
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#141414]/45 text-center px-3">
                      Auto-generated Swiss Poster
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  <label className="inline-flex items-center gap-2 rounded-full bg-[#141414] hover:bg-blue-600 text-white px-4 py-2 text-xs font-medium transition-colors cursor-pointer">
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
                      className="block font-mono text-[10px] uppercase tracking-wider text-[#141414]/55 mb-1"
                    >
                      Or paste Cover Image URL
                    </label>
                    <input
                      id="admin-ev-cover-url"
                      type="text"
                      value={coverImage.startsWith('data:') ? '' : coverImage}
                      onChange={(e) => setCoverImage(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-xl bg-[#FAF9F5] border border-black/10 px-3 py-2 text-xs text-[#141414]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-black/8 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 font-semibold">
                    Event Photo Gallery ({gallery.length})
                  </span>
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-[#ECE8E0] hover:bg-[#141414] hover:text-white px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer">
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
                        className="relative aspect-[4/3] rounded-lg overflow-hidden border border-black/10 bg-[#F4F2EC]"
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
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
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
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
                >
                  Highlights (one per line, optional)
                </label>
                <textarea
                  id="admin-ev-highlights"
                  rows={2}
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                  placeholder="Keynote on tool-calling agents&#10;Live latency benchmark"
                  className="w-full rounded-xl bg-white border border-black/12 px-3 py-2 text-xs text-[#141414] resize-none"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-ev-outcomes"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
                >
                  Outcomes (one per line, optional)
                </label>
                <textarea
                  id="admin-ev-outcomes"
                  rows={2}
                  value={outcomesText}
                  onChange={(e) => setOutcomesText(e.target.value)}
                  placeholder="14 open-source student prototypes&#10;Published benchmark dataset"
                  className="w-full rounded-xl bg-white border border-black/12 px-3 py-2 text-xs text-[#141414] resize-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="admin-ev-orgs"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1"
                >
                  Organizers / Team Members (comma-separated, optional)
                </label>
                <input
                  id="admin-ev-orgs"
                  type="text"
                  value={organizersText}
                  onChange={(e) => setOrganizersText(e.target.value)}
                  placeholder="Dhruva, Hrushikesh, Madhumitha"
                  className="w-full rounded-xl bg-white border border-black/12 px-3.5 py-2 text-xs text-[#141414]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-full bg-[#ECE8E0] hover:bg-gray-200 px-5 py-2.5 text-xs font-medium text-[#141414] cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                disabled={uploading}
                className="rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-7 py-2.5 text-sm font-medium transition-colors cursor-pointer"
              >
                {editingId
                  ? 'Submit Changes for Faculty Approval'
                  : status === 'past'
                    ? 'Submit Past Event for Approval →'
                    : 'Submit Upcoming Event for Approval →'}
              </button>
            </div>
          </form>
        </div>
        ) : activeTab === 'attendance' ? (
          <section className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-blue-600 font-semibold">
                  Attendance Management
                </p>
                <h3 className="mt-1 text-2xl font-bold tracking-tight">
                  Event Check-In
                </h3>
                <p className="mt-1 text-sm text-[#141414]/60">
                  Scan or enter a ticket ID for QR check-in, or mark attendance manually below.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={exportRegistrations}
                  className="inline-flex items-center gap-2 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs font-medium hover:border-blue-600 hover:text-blue-600"
                >
                  <Download className="h-4 w-4" />
                  Export attendance
                </button>
                <button
                  type="button"
                  onClick={sendReminder}
                  className="inline-flex items-center gap-2 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs font-medium hover:border-blue-600 hover:text-blue-600"
                >
                  <Mail className="h-4 w-4" />
                  Email participants
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)] gap-5">
              <div className="rounded-2xl border border-black/10 bg-white p-5 space-y-4">
                <label
                  htmlFor="attendance-event"
                  className="block font-mono text-[10px] uppercase tracking-wider text-[#141414]/60"
                >
                  Select event
                </label>
                <select
                  id="attendance-event"
                  value={attendanceEventId || events[0]?.id || ''}
                  onChange={(e) => {
                    setAttendanceEventId(e.target.value);
                    setActionMessage('');
                    setCheckInValue('');
                  }}
                  className="w-full rounded-xl border border-black/10 bg-[#FAF9F5] px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {events.map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.title} — {event.date}
                    </option>
                  ))}
                </select>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={checkInValue}
                    onChange={(e) => setCheckInValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleTicketCheckIn();
                      }
                    }}
                    placeholder="Scan or enter ticket ID / register number"
                    className="min-w-0 flex-1 rounded-xl border border-black/10 px-3.5 py-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                    aria-label="Scan or enter ticket ID or register number"
                  />
                  <button
                    type="button"
                    onClick={handleTicketCheckIn}
                    className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Check In
                  </button>
                </div>

                {actionMessage && (
                  <p role="status" className="rounded-xl bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
                    {actionMessage}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  {
                    label: 'Registrations',
                    value: getSelectedEventRegistrations().filter((registration) => !registration.isWaitlist).length,
                  },
                  {
                    label: 'Checked In',
                    value: getSelectedEventRegistrations().filter((registration) => registration.attendanceStatus === 'present').length,
                  },
                  {
                    label: 'Waitlist',
                    value: getSelectedEventRegistrations().filter((registration) => registration.isWaitlist).length,
                  },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-2xl border border-black/10 bg-white p-4">
                    <p className="font-mono text-[9px] uppercase tracking-wider text-[#141414]/50">
                      {stat.label}
                    </p>
                    <p className="mt-2 text-2xl font-bold">{stat.value}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-black/10 bg-white">
              <div className="flex items-center justify-between border-b border-black/8 px-5 py-4">
                <div>
                  <h4 className="font-semibold">Participant list</h4>
                  <p className="mt-0.5 text-xs text-[#141414]/55">
                    Manual attendance is saved immediately in this browser.
                  </p>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#141414]/50">
                  {getSelectedEventRegistrations().length} records
                </span>
              </div>
              {getSelectedEventRegistrations().length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-[#141414]/55">
                  No registrations for this event yet.
                </p>
              ) : (
                <div className="max-h-[42vh] overflow-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="sticky top-0 bg-[#F4F2EC] font-mono text-[9px] uppercase tracking-wider text-[#141414]/55">
                      <tr>
                        <th className="px-5 py-3">Participant</th>
                        <th className="px-5 py-3">Register No.</th>
                        <th className="px-5 py-3">Ticket</th>
                        <th className="px-5 py-3">Attendance</th>
                        <th className="px-5 py-3 text-right">Manual Check-In</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/5">
                      {getSelectedEventRegistrations().map((registration) => (
                        <tr key={registration.id}>
                          <td className="px-5 py-3">
                            <p className="font-medium">{registration.attendeeName}</p>
                            <p className="text-xs text-[#141414]/50">
                              {registration.teamName || registration.email}
                            </p>
                          </td>
                          <td className="px-5 py-3 font-mono text-xs">
                            {registration.registerNo}
                          </td>
                          <td className="px-5 py-3 font-mono text-[10px]">
                            {registration.ticketId}
                          </td>
                          <td className="px-5 py-3">
                            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                              registration.isWaitlist
                                ? 'bg-amber-50 text-amber-800'
                                : registration.attendanceStatus === 'present'
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-[#ECE8E0] text-[#141414]/65'
                            }`}>
                              {registration.isWaitlist
                                ? 'Waitlist'
                                : registration.attendanceStatus === 'present'
                                  ? `Present · ${registration.checkInMethod ?? 'manual'}`
                                  : 'Not checked in'}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            {!registration.isWaitlist && (
                              <button
                                type="button"
                                onClick={() => checkInRegistration(registration, 'manual')}
                                disabled={registration.attendanceStatus === 'present'}
                                className="rounded-full border border-black/10 px-3 py-1.5 font-mono text-[9px] uppercase tracking-wider text-blue-600 hover:bg-blue-50 disabled:cursor-default disabled:text-emerald-700"
                              >
                                {registration.attendanceStatus === 'present' ? 'Present' : 'Mark Present'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        ) : activeTab === 'judging' ? (
          <section className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-blue-600 font-semibold">
                  Competition Judging
                </p>
                <h3 className="mt-1 text-2xl font-bold tracking-tight">
                  Score Team Projects
                </h3>
                <p className="mt-1 text-sm text-[#141414]/60">
                  Each judge scores innovation, impact, execution, and presentation from 0 to 10.
                </p>
              </div>
              <select
                aria-label="Select competition to judge"
                value={judgingEventId || events.find((event) => event.category === 'Competition')?.id || ''}
                onChange={(e) => {
                  setJudgingEventId(e.target.value);
                  setActionMessage('');
                }}
                className="min-w-[220px] rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm"
              >
                {events.filter((event) => event.category === 'Competition').map((event) => (
                  <option key={event.id} value={event.id}>{event.title}</option>
                ))}
              </select>
            </div>

            {actionMessage && (
              <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                {actionMessage}
              </p>
            )}

            {events.some((event) => event.category === 'Competition') ? (
              <div className="space-y-4">
                {competitionSubmissions
                  .filter((submission) =>
                    submission.eventId ===
                    (judgingEventId || events.find((event) => event.category === 'Competition')?.id),
                  )
                  .map((submission) => {
                    const draft = judgeDrafts[submission.id] ?? EMPTY_JUDGE_DRAFT;
                    const scoreFields = [
                      ['innovation', 'Innovation'],
                      ['impact', 'Impact'],
                      ['execution', 'Execution'],
                      ['presentation', 'Presentation'],
                    ] as const;
                    const average = getSubmissionScore(submission);
                    return (
                      <article key={submission.id} className="rounded-2xl border border-black/10 bg-white p-5 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div>
                            <h4 className="font-semibold">{submission.projectTitle}</h4>
                            <p className="mt-0.5 text-xs text-[#141414]/55">
                              {submission.teamName} · Lead {submission.leadRegisterNo} · {submission.judgments.length} judge score{submission.judgments.length === 1 ? '' : 's'}
                            </p>
                            <p className="mt-2 text-sm leading-relaxed text-[#141414]/75">{submission.summary}</p>
                            <div className="mt-2 flex gap-3 text-xs">
                              {submission.repositoryUrl && <a className="text-blue-600 hover:underline" href={submission.repositoryUrl} target="_blank" rel="noreferrer">Repository</a>}
                              {submission.demoUrl && <a className="text-blue-600 hover:underline" href={submission.demoUrl} target="_blank" rel="noreferrer">Demo</a>}
                            </div>
                          </div>
                          <div className="shrink-0 rounded-xl bg-[#F4F2EC] px-4 py-3 text-center">
                            <p className="font-mono text-[9px] uppercase tracking-wider text-[#141414]/50">Average</p>
                            <p className="mt-1 text-xl font-bold">{average === null ? '—' : `${average.toFixed(1)} / 10`}</p>
                          </div>
                        </div>

                        {submission.judgments.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {submission.judgments.map((judgment) => (
                              <span key={judgment.id} className="rounded-full bg-emerald-50 px-3 py-1 font-mono text-[9px] text-emerald-800">
                                {judgment.judgeName}: {((judgment.innovation + judgment.impact + judgment.execution + judgment.presentation) / 4).toFixed(1)}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="border-t border-black/8 pt-4 space-y-3">
                          <label className="block text-xs font-medium">
                            Judge name
                            <input
                              value={draft.judgeName}
                              onChange={(e) => setJudgeDrafts((current) => ({
                                ...current,
                                [submission.id]: { ...draft, judgeName: e.target.value },
                              }))}
                              className="mt-1 w-full rounded-lg border border-black/10 px-3 py-2 text-sm"
                              placeholder="Enter your name"
                            />
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {scoreFields.map(([field, label]) => (
                              <label key={field} className="text-xs font-medium">
                                {label} (0–10)
                                <input
                                  type="number"
                                  min={0}
                                  max={10}
                                  step={0.5}
                                  value={draft[field]}
                                  onChange={(e) => setJudgeDrafts((current) => ({
                                    ...current,
                                    [submission.id]: { ...draft, [field]: e.target.value },
                                  }))}
                                  className="mt-1 w-full rounded-lg border border-black/10 px-3 py-2 text-sm"
                                />
                              </label>
                            ))}
                          </div>
                          <textarea
                            rows={2}
                            value={draft.comments}
                            onChange={(e) => setJudgeDrafts((current) => ({
                              ...current,
                              [submission.id]: { ...draft, comments: e.target.value },
                            }))}
                            placeholder="Judge comments (optional)"
                            className="w-full rounded-lg border border-black/10 px-3 py-2 text-sm"
                          />
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => saveJudgment(submission)}
                              className="rounded-xl bg-[#141414] px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-600"
                            >
                              Save judge score
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                {competitionSubmissions.filter((submission) =>
                  submission.eventId ===
                  (judgingEventId || events.find((event) => event.category === 'Competition')?.id),
                ).length === 0 && (
                  <p className="rounded-2xl border border-dashed border-black/15 bg-white p-10 text-center text-sm text-[#141414]/55">
                    No team submissions for this competition yet.
                  </p>
                )}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-black/15 bg-white p-10 text-center text-sm text-[#141414]/55">
                Add an event and set its category to Competition to start receiving team entries.
              </p>
            )}
          </section>
        ) : (
          <section className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-7">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-blue-600 font-semibold">
                Event Analytics &amp; Department Reports
              </p>
              <h3 className="mt-1 text-2xl font-bold tracking-tight">
                Reports &amp; Feedback
              </h3>
            </div>

            {actionMessage && (
              <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                {actionMessage}
              </p>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'Events', value: events.length },
                { label: 'Registrations', value: registrations.filter((item) => !item.isWaitlist).length },
                { label: 'Checked In', value: registrations.filter((item) => item.attendanceStatus === 'present').length },
                { label: 'Feedback', value: eventFeedback.length },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-black/10 bg-white p-4">
                  <p className="font-mono text-[9px] uppercase tracking-wider text-[#141414]/50">{stat.label}</p>
                  <p className="mt-2 text-2xl font-bold">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="overflow-hidden rounded-2xl border border-black/10 bg-white">
              <div className="border-b border-black/8 px-5 py-4">
                <h4 className="font-semibold">Registration &amp; attendance by event</h4>
                <p className="mt-0.5 text-xs text-[#141414]/55">Attendance rate is checked-in participants divided by confirmed registrations.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-[#F4F2EC] font-mono text-[9px] uppercase tracking-wider text-[#141414]/55">
                    <tr>
                      <th className="px-5 py-3">Event</th>
                      <th className="px-5 py-3">Confirmed</th>
                      <th className="px-5 py-3">Waitlist</th>
                      <th className="px-5 py-3">Attended</th>
                      <th className="px-5 py-3">Attendance Rate</th>
                      <th className="px-5 py-3">Feedback</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {events.map((event) => {
                      const eventRegistrations = registrations.filter((item) => item.eventId === event.id);
                      const confirmed = eventRegistrations.filter((item) => !item.isWaitlist);
                      const attended = confirmed.filter((item) => item.attendanceStatus === 'present').length;
                      const feedback = eventFeedback.filter((item) => item.eventId === event.id);
                      const averageRating = feedback.length
                        ? feedback.reduce((total, item) => total + item.rating, 0) / feedback.length
                        : null;
                      return (
                        <tr key={event.id}>
                          <td className="px-5 py-3">
                            <p className="font-medium">{event.title}</p>
                            <p className="text-xs text-[#141414]/50">{event.date}</p>
                          </td>
                          <td className="px-5 py-3">{confirmed.length}</td>
                          <td className="px-5 py-3">{eventRegistrations.length - confirmed.length}</td>
                          <td className="px-5 py-3">{attended}</td>
                          <td className="px-5 py-3">{confirmed.length ? `${Math.round((attended / confirmed.length) * 100)}%` : '—'}</td>
                          <td className="px-5 py-3">{averageRating === null ? '—' : `${averageRating.toFixed(1)} / 5 (${feedback.length})`}</td>
                        </tr>
                      );
                    })}
                    {events.length === 0 && (
                      <tr><td colSpan={6} className="px-5 py-8 text-center text-sm text-[#141414]/55">No events available.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-5">
              <form onSubmit={saveDepartmentReport} className="rounded-2xl border border-black/10 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold">{editingReportId ? 'Edit Department Report' : 'New Department Report'}</h4>
                  {editingReportId && (
                    <button type="button" onClick={resetReportForm} className="text-xs text-blue-600 hover:underline">
                      Cancel edit
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs font-medium">
                    Department
                    <input required value={reportDepartment} onChange={(e) => setReportDepartment(e.target.value)} placeholder="AI &amp; ML" className="w-full rounded-lg border border-black/10 px-3 py-2.5 text-sm" />
                  </label>
                  <label className="space-y-1 text-xs font-medium">
                    Reporting period
                    <input required value={reportingPeriod} onChange={(e) => setReportingPeriod(e.target.value)} placeholder="2026–27" className="w-full rounded-lg border border-black/10 px-3 py-2.5 text-sm" />
                  </label>
                </div>
                <label className="block space-y-1 text-xs font-medium">
                  Report title
                  <input required value={reportTitle} onChange={(e) => setReportTitle(e.target.value)} className="w-full rounded-lg border border-black/10 px-3 py-2.5 text-sm" />
                </label>
                <label className="block space-y-1 text-xs font-medium">
                  Summary
                  <textarea required rows={3} value={reportSummary} onChange={(e) => setReportSummary(e.target.value)} className="w-full resize-y rounded-lg border border-black/10 px-3 py-2.5 text-sm" />
                </label>
                <label className="block space-y-1 text-xs font-medium">
                  Highlights (one per line)
                  <textarea rows={3} value={reportHighlights} onChange={(e) => setReportHighlights(e.target.value)} className="w-full resize-y rounded-lg border border-black/10 px-3 py-2.5 text-sm" />
                </label>
                <div>
                  <label className="block text-xs font-medium">Report photos</label>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploading}
                    onChange={uploadReportPhotos}
                    className="mt-2 block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#ECE8E0] file:px-3 file:py-2"
                  />
                  {reportPhotos.length > 0 && (
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {reportPhotos.map((photo, index) => (
                        <div key={`${index}-${photo.slice(0, 20)}`} className="relative aspect-video overflow-hidden rounded-lg bg-[#ECE8E0]">
                          <img src={photo} alt={`Report photo ${index + 1}`} className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setReportPhotos((current) => current.filter((_, photoIndex) => photoIndex !== index))}
                            aria-label={`Remove report photo ${index + 1}`}
                            className="absolute right-1 top-1 rounded-full bg-black/70 px-2 py-1 text-[9px] text-white"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <button type="submit" disabled={uploading} className="w-full rounded-xl bg-[#141414] px-4 py-3 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50">
                  {editingReportId ? 'Save report changes' : 'Save department report'}
                </button>
              </form>

              <div className="space-y-3">
                <h4 className="font-semibold">Saved department reports ({departmentReports.length})</h4>
                {departmentReports.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-[#141414]/55">
                    No department reports yet. Create one using the form.
                  </p>
                ) : departmentReports.map((report) => (
                  <article key={report.id} className="rounded-2xl border border-black/10 bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[9px] uppercase tracking-wider text-blue-600">{report.department} · {report.reportingPeriod}</p>
                        <h5 className="mt-1 font-semibold">{report.title}</h5>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => loadReportForEdit(report)} className="text-xs text-blue-600 hover:underline">Edit</button>
                        <button type="button" onClick={() => deleteDepartmentReport(report.id)} className="text-xs text-red-600 hover:underline">Delete</button>
                      </div>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#141414]/70">{report.summary}</p>
                    {report.highlights.length > 0 && (
                      <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-[#141414]/65">
                        {report.highlights.map((highlight, index) => <li key={`${report.id}-${index}`}>{highlight}</li>)}
                      </ul>
                    )}
                    {report.photos.length > 0 && (
                      <div className="mt-3 flex gap-2 overflow-x-auto">
                        {report.photos.map((photo, index) => (
                          <img key={`${report.id}-${index}`} src={photo} alt={`${report.title} photo ${index + 1}`} className="h-20 w-28 shrink-0 rounded-lg object-cover" />
                        ))}
                      </div>
                    )}
                    <p className="mt-3 font-mono text-[9px] text-[#141414]/40">Updated {new Date(report.updatedAt).toLocaleString()}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
