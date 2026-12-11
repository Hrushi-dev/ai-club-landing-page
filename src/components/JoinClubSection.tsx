import { useState, type FormEvent } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import {
  isValidRegisterNumber,
  normalizeRegisterNumber,
} from '../lib/registrationNumber';

const WING_OPTIONS = [
  'Technical',
  'Design',
  'Media',
  'Marketing',
  'Event Management',
  'Open to Anything',
] as const;

const YEAR_OPTIONS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Postgraduate',
] as const;

interface JoinSubmission {
  id: string;
  fullName: string;
  registerNo: string;
  email: string;
  branch: string;
  year: string;
  wings: string[];
  note: string;
  portfolioUrl: string;
  submittedAt: string;
}

export function JoinClubSection() {
  const [fullName, setFullName] = useState('');
  const [registerNo, setRegisterNo] = useState('');
  const [email, setEmail] = useState('');
  const [branch, setBranch] = useState('');
  const [year, setYear] = useState<string>('2nd Year');
  const [selectedWings, setSelectedWings] = useState<string[]>(['Technical']);
  const [note, setNote] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [submission, setSubmission] = useState<JoinSubmission | null>(null);
  const [formError, setFormError] = useState('');

  const toggleWing = (wing: string) => {
    setSelectedWings((prev) =>
      prev.includes(wing)
        ? prev.length > 1
          ? prev.filter((w) => w !== wing)
          : prev
        : [...prev, wing],
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanRegisterNo = normalizeRegisterNumber(registerNo);
    if (!isValidRegisterNumber(cleanRegisterNo)) {
      setFormError('Enter a valid university register number.');
      return;
    }
    const record: JoinSubmission = {
      id: `JOIN-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
      fullName: fullName.trim(),
      registerNo: cleanRegisterNo,
      email: email.trim(),
      branch: branch.trim(),
      year,
      wings: selectedWings,
      note: note.trim(),
      portfolioUrl: portfolioUrl.trim(),
      submittedAt: new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    };

    try {
      const prevRaw = localStorage.getItem('ruas_ai_club_applications');
      const prevList: JoinSubmission[] = prevRaw ? JSON.parse(prevRaw) : [];
      if (prevList.some(
        (item) => normalizeRegisterNumber(item.registerNo) === cleanRegisterNo,
      )) {
        setFormError('An application already exists for this register number.');
        return;
      }
      localStorage.setItem(
        'ruas_ai_club_applications',
        JSON.stringify([record, ...prevList].slice(0, 20)),
      );
    } catch {
      // Ignore storage quota errors in private browsing
    }

    setFormError('');
    setSubmission(record);
  };

  const resetForm = () => {
    setFullName('');
    setRegisterNo('');
    setEmail('');
    setBranch('');
    setYear('2nd Year');
    setSelectedWings(['Technical']);
    setNote('');
    setPortfolioUrl('');
    setSubmission(null);
    setFormError('');
  };

  return (
    <section
      id="join"
      aria-labelledby="join-heading"
      className="bg-[#F8FAFC] border-t border-black/10 py-20 sm:py-28 px-5 sm:px-8"
    >
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-12 lg:gap-16 items-start">
        {/* Left Column: Welcoming Editorial Pitch */}
        <div className="space-y-6 lg:sticky lg:top-28">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-blue-600 font-semibold">
            06 / Join RUAS AI Club
          </p>

          <h2
            id="join-heading"
            className="text-4xl sm:text-5xl font-bold tracking-tight text-[#141414] leading-[1.06]"
          >
            Want to join our club and build cool, valuable stuff like this?
          </h2>

          <p className="text-base sm:text-lg text-[#141414]/75 leading-relaxed max-w-xl">
            We welcome everyone—whether you are training your first model, designing interfaces,
            shooting event reels, or organizing campus build sprints. No gatekeeping, just curious
            students shipping things together.
          </p>

          <div className="pt-2 space-y-3 border-t border-black/10">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#141414]/55">
              Open to every department &amp; skill level
            </p>
            <div className="flex flex-wrap gap-2">
              {['Beginners Welcome', 'Cross-Department Teams', 'Hands-On Projects', 'All Years'].map(
                (tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/80 border border-black/10 px-3.5 py-1.5 font-mono text-[11px] text-[#141414]"
                  >
                    <Sparkles className="w-3 h-3 text-blue-600" aria-hidden="true" />
                    {tag}
                  </span>
                ),
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Application Card */}
        <div className="bg-white border border-black/10 rounded-3xl p-6 sm:p-9 shadow-[0_12px_40px_rgba(20,20,20,0.05)]">
          {!submission ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="pb-4 border-b border-black/8">
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-[#141414]">
                  Drop Your Details
                </h3>
                <p className="text-xs sm:text-sm text-[#141414]/60 mt-1">
                  Tell us who you are and what you would love to explore with the club.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="join-name"
                    className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="join-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aarav Kulkarni"
                    className="w-full rounded-xl bg-[#FAF9F5] border border-black/12 px-3.5 py-2.5 text-sm text-[#141414] placeholder:text-[#141414]/35 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="join-reg"
                    className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1.5"
                  >
                    RUAS Register Number
                  </label>
                  <input
                    id="join-reg"
                    type="text"
                    required
                    value={registerNo}
                    onChange={(e) => setRegisterNo(e.target.value)}
                    placeholder="e.g. 23ETCS042"
                    className="w-full rounded-xl bg-[#FAF9F5] border border-black/12 px-3.5 py-2.5 text-sm font-mono text-[#141414] placeholder:text-[#141414]/35 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  {formError && (
                    <p role="alert" className="mt-1 text-xs text-red-600">
                      {formError}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="join-email"
                    className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="join-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@msruas.ac.in"
                    className="w-full rounded-xl bg-[#FAF9F5] border border-black/12 px-3.5 py-2.5 text-sm text-[#141414] placeholder:text-[#141414]/35 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="join-branch"
                      className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1.5"
                    >
                      Branch
                    </label>
                    <input
                      id="join-branch"
                      type="text"
                      required
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      placeholder="AI & ML"
                      className="w-full rounded-xl bg-[#FAF9F5] border border-black/12 px-3 py-2.5 text-sm text-[#141414] placeholder:text-[#141414]/35 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="join-year"
                      className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1.5"
                    >
                      Year
                    </label>
                    <select
                      id="join-year"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="w-full rounded-xl bg-[#FAF9F5] border border-black/12 px-2.5 py-2.5 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      {YEAR_OPTIONS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-2">
                  Which wing(s) interest you?
                </p>
                <div className="flex flex-wrap gap-2">
                  {WING_OPTIONS.map((wing) => {
                    const active = selectedWings.includes(wing);
                    return (
                      <button
                        key={wing}
                        type="button"
                        onClick={() => toggleWing(wing)}
                        aria-pressed={active}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#141414] text-white'
                            : 'bg-[#FAF9F5] text-[#141414]/75 hover:bg-[#ECE8E0] border border-black/10'
                        }`}
                      >
                        {wing}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="join-note"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1.5"
                >
                  What do you want to build or learn?
                </label>
                <textarea
                  id="join-note"
                  rows={3}
                  required
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Share an idea, skill you want to pick up, or anything you're curious about..."
                  className="w-full rounded-xl bg-[#FAF9F5] border border-black/12 px-3.5 py-2.5 text-sm text-[#141414] placeholder:text-[#141414]/35 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                />
              </div>

              <div>
                <label
                  htmlFor="join-link"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-[#141414]/70 mb-1.5"
                >
                  GitHub / LinkedIn / Portfolio (optional)
                </label>
                <input
                  id="join-link"
                  type="text"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://github.com/username"
                  className="w-full rounded-xl bg-[#FAF9F5] border border-black/12 px-3.5 py-2.5 text-sm text-[#141414] placeholder:text-[#141414]/35 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-3.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                Submit Application →
              </button>
            </form>
          ) : (
            <div className="space-y-6 py-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 px-3 py-1 font-mono text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Application Received
                </span>
                <span className="font-mono text-xs text-[#141414]/50">
                  {submission.id} • {submission.submittedAt}
                </span>
              </div>

              <div className="space-y-2">
                <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141414]">
                  Welcome, {submission.fullName}!
                </h3>
                <p className="text-sm text-[#141414]/70 leading-relaxed">
                  We have recorded your interest for{' '}
                  <strong className="text-[#141414]">
                    {submission.wings.join(', ')}
                  </strong>
                  . Our team will reach out at{' '}
                  <span className="font-mono text-xs text-blue-600">
                    {submission.email}
                  </span>{' '}
                  before the next club onboarding.
                </p>
              </div>

              <div className="rounded-2xl bg-[#FAF9F5] border border-black/10 p-4 space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="font-mono text-[#141414]/50 uppercase">Register No</span>
                  <span className="font-mono font-semibold text-[#141414]">
                    {submission.registerNo}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="font-mono text-[#141414]/50 uppercase">Branch &amp; Year</span>
                  <span className="text-[#141414]">
                    {submission.branch} · {submission.year}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={resetForm}
                className="w-full rounded-full bg-[#141414] hover:bg-blue-600 text-white text-sm font-medium py-3 transition-colors cursor-pointer"
              >
                Submit Another Response
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
