import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Trophy, X } from 'lucide-react';
import type { ClubEvent } from '../data/events';
import {
  getSubmissionScore,
  loadCompetitionSubmissions,
  saveCompetitionSubmissions,
  type CompetitionSubmission,
} from '../lib/competitionStore';
import {
  loadRegistrations,
  type EventRegistration,
} from '../lib/registrationStore';
import {
  isValidRegisterNumber,
  normalizeRegisterNumber,
} from '../lib/registrationNumber';

interface CompetitionPortalModalProps {
  event: ClubEvent;
  onClose: () => void;
}

export function CompetitionPortalModal({
  event,
  onClose,
}: CompetitionPortalModalProps) {
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [submissions, setSubmissions] = useState<CompetitionSubmission[]>([]);
  const [teamName, setTeamName] = useState('');
  const [leadRegisterNo, setLeadRegisterNo] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [repositoryUrl, setRepositoryUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [activeView, setActiveView] = useState<'submit' | 'leaderboard'>('submit');

  useEffect(() => {
    let active = true;
    Promise.all([loadRegistrations(), loadCompetitionSubmissions()]).then(
      ([loadedRegistrations, loadedSubmissions]) => {
        if (!active) return;
        setRegistrations(loadedRegistrations);
        setSubmissions(loadedSubmissions);
      },
    );
    const onKeyDown = (keyboardEvent: KeyboardEvent) => {
      if (keyboardEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [event.id, onClose]);

  const teams = useMemo(
    () =>
      registrations.filter(
        (registration) =>
          registration.eventId === event.id &&
          registration.registrationType === 'team' &&
          !registration.isWaitlist,
      ),
    [event.id, registrations],
  );
  const leaderboard = useMemo(
    () =>
      submissions
        .filter((submission) => submission.eventId === event.id)
        .sort((a, b) => {
          const aScore = getSubmissionScore(a);
          const bScore = getSubmissionScore(b);
          if (aScore === null) return bScore === null ? 0 : 1;
          if (bScore === null) return -1;
          return bScore - aScore;
        }),
    [event.id, submissions],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTeamName = teamName.trim();
    const cleanLeadReg = normalizeRegisterNumber(leadRegisterNo);
    if (!isValidRegisterNumber(cleanLeadReg)) {
      setMessage('Enter a valid university register number.');
      return;
    }
    const registeredTeam = teams.find(
      (team) =>
        team.teamName?.trim().toLowerCase() === cleanTeamName.toLowerCase() &&
        normalizeRegisterNumber(team.registerNo) === cleanLeadReg,
    );
    if (!registeredTeam) {
      setMessage(
        'Register this team for the competition first, then submit using the team name and lead register number from that registration.',
      );
      return;
    }

    const existing = submissions.some(
      (submission) =>
        submission.eventId === event.id &&
        (submission.teamName.trim().toLowerCase() === cleanTeamName.toLowerCase() ||
          normalizeRegisterNumber(submission.leadRegisterNo) === cleanLeadReg),
    );
    if (existing) {
      setMessage('This team already has a submission for this competition.');
      return;
    }

    const submission: CompetitionSubmission = {
      id: `SUB-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      eventId: event.id,
      eventTitle: event.title,
      teamName: cleanTeamName,
      leadRegisterNo: cleanLeadReg,
      projectTitle: projectTitle.trim(),
      summary: summary.trim(),
      repositoryUrl: repositoryUrl.trim(),
      demoUrl: demoUrl.trim(),
      submittedAt: new Date().toISOString(),
      judgments: [],
    };
    const next = [...submissions, submission];
    setSubmissions(next);
    void saveCompetitionSubmissions(next);
    setSubmitted(true);
    setMessage('Team entry submitted successfully.');
    setActiveView('leaderboard');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="competition-modal-title"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-black/10 bg-[#FAF9F5] p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close competition submissions"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-[#ECE8E0] hover:bg-[#141414] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-600">
          Team Competition
        </p>
        <h2
          id="competition-modal-title"
          className="mt-1 pr-10 text-2xl font-bold tracking-tight"
        >
          {event.title}
        </h2>
        <div className="mt-5 flex gap-2 border-b border-black/10 pb-3">
          {([
            ['submit', 'Submit Entry'],
            ['leaderboard', 'Leaderboard'],
          ] as const).map(([view, label]) => (
            <button
              key={view}
              type="button"
              onClick={() => setActiveView(view)}
              className={`rounded-full px-4 py-2 text-xs font-medium ${
                activeView === view
                  ? 'bg-[#141414] text-white'
                  : 'bg-[#ECE8E0] text-[#141414]/70'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {message && (
          <p
            role="status"
            className={`mt-4 rounded-xl px-4 py-3 text-sm ${
              submitted
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border border-blue-200 bg-blue-50 text-blue-900'
            }`}
          >
            {submitted && <CheckCircle2 className="mr-1 inline h-4 w-4" />}
            {message}
          </p>
        )}

        {activeView === 'submit' ? (
          <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs leading-relaxed text-blue-950">
              Only teams already registered for this event can submit. Use the team name and lead register number from the registration.
            </div>
            <label className="space-y-1 text-xs font-medium">
              <span>Registered team name</span>
              <input
                required
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm"
              />
            </label>
            <label className="space-y-1 text-xs font-medium">
              <span>Team lead register number</span>
              <input
                required
                value={leadRegisterNo}
                onChange={(e) => setLeadRegisterNo(e.target.value)}
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-mono"
              />
            </label>
            <label className="space-y-1 text-xs font-medium sm:col-span-2">
              <span>Project title</span>
              <input
                required
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm"
              />
            </label>
            <label className="space-y-1 text-xs font-medium sm:col-span-2">
              <span>Project summary</span>
              <textarea
                required
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full resize-y rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm"
              />
            </label>
            <label className="space-y-1 text-xs font-medium">
              <span>Repository URL (optional)</span>
              <input
                type="url"
                value={repositoryUrl}
                onChange={(e) => setRepositoryUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm"
              />
            </label>
            <label className="space-y-1 text-xs font-medium">
              <span>Demo URL (optional)</span>
              <input
                type="url"
                value={demoUrl}
                onChange={(e) => setDemoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm"
              />
            </label>
            <button
              type="submit"
              className="sm:col-span-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Submit team project
            </button>
          </form>
        ) : leaderboard.length > 0 ? (
          <div className="mt-5 space-y-3">
            {leaderboard.map((submission, index) => {
              const score = getSubmissionScore(submission);
              return (
                <article
                  key={submission.id}
                  className="flex items-start gap-4 rounded-2xl border border-black/10 bg-white p-4"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ECE8E0] font-mono text-sm font-bold">
                    {score === null ? '—' : index + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold">{submission.projectTitle}</h3>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-blue-700">
                        <Trophy className="h-3.5 w-3.5" />
                        {score === null ? 'Awaiting judging' : `${score.toFixed(1)} / 10`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#141414]/55">
                      {submission.teamName} · Lead {submission.leadRegisterNo}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[#141414]/75">
                      {submission.summary}
                    </p>
                    <div className="mt-2 flex gap-3 text-xs">
                      {submission.repositoryUrl && (
                        <a className="text-blue-600 hover:underline" href={submission.repositoryUrl} target="_blank" rel="noreferrer">Repository</a>
                      )}
                      {submission.demoUrl && (
                        <a className="text-blue-600 hover:underline" href={submission.demoUrl} target="_blank" rel="noreferrer">Demo</a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-8 rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-[#141414]/55">
            No team entries yet. The leaderboard will appear here after teams submit.
          </p>
        )}
      </div>
    </div>
  );
}
