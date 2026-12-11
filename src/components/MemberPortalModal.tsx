import { useEffect, useState, type FormEvent } from 'react';
import { LogOut, Plus, UserCheck, X } from 'lucide-react';
import {
  PROJECT_CATEGORIES,
  type ClubProject,
  type ProjectCategory,
} from '../data/projects';
import {
  isValidRegisterNumber,
  normalizeRegisterNumber,
} from '../lib/registrationNumber';

interface MemberPortalModalProps {
  isOpen: boolean;
  memberUsername: string | null;
  onClose: () => void;
  onSignIn: (username: string) => void;
  onSignOut: () => void;
  onAddProject: (project: ClubProject) => void;
  onOpenAdminStudio: () => void;
}

const COVER_SWATCHES = [
  { cover: '#1C1C1E', spine: '#111113' },
  { cover: '#243042', spine: '#192230' },
  { cover: '#2B2F36', spine: '#1D2025' },
  { cover: '#3B4239', spine: '#282E26' },
] as const;

export function MemberPortalModal({
  isOpen,
  memberUsername,
  onClose,
  onSignIn,
  onSignOut,
  onAddProject,
  onOpenAdminStudio,
}: MemberPortalModalProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Project submission fields (when signed in)
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('NLP / LLMs');
  const [branch, setBranch] = useState('B.Tech AI & ML');
  const [summary, setSummary] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [registerNo, setRegisterNo] = useState('');
  const [projectError, setProjectError] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim();
    if (!cleanUser || !password.trim()) {
      setLoginError('Enter your member username and password.');
      return;
    }
    setLoginError('');
    setPassword('');
    onSignIn(cleanUser);
  };

  const handleProjectSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) return;
    const cleanRegisterNo = normalizeRegisterNumber(registerNo);
    if (!isValidRegisterNumber(cleanRegisterNo)) {
      setProjectError('Enter a valid university register number.');
      return;
    }
    setProjectError('');

    const swatch =
      COVER_SWATCHES[Math.floor(Math.random() * COVER_SWATCHES.length)];
    const cleanUrl = githubUrl.trim() || 'https://github.com/ruas-ai-club';

    const newProject: ClubProject = {
      id: `proj-${Date.now()}`,
      title: title.trim(),
      category,
      creatorName: memberUsername || 'RUAS Member',
      registerNo: cleanRegisterNo,
      branch: branch.trim() || 'B.Tech AI & ML',
      year: String(new Date().getFullYear()),
      summary: summary.trim(),
      githubUrl: cleanUrl.startsWith('http') ? cleanUrl : `https://${cleanUrl}`,
      coverColor: swatch.cover,
      spineColor: swatch.spine,
    };

    onAddProject(newProject);
    setTitle('');
    setSummary('');
    setGithubUrl('');
    setRegisterNo('');
    setSubmittedNotice(true);
    window.setTimeout(() => setSubmittedNotice(false), 3000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-portal-title"
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md bg-[#FAF9F5] text-[#141414] border border-black/10 rounded-3xl p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close member portal"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#ECE8E0] hover:bg-[#141414] hover:text-white flex items-center justify-center text-[#141414] cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {!memberUsername ? (
          /* Mock 36-Member Login Modal */
          <div>
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-blue-500 mb-1.5">
              RUAS AI Club • 36-Member Portal
            </p>
            <h2
              id="member-portal-title"
              className="text-2xl font-bold tracking-tight text-[#141414]"
            >
              Member Login
            </h2>
            <p className="text-xs text-gray-500 mt-1 mb-5">
              Sign in to submit a project directly to the 3D Exhibition orbit.
            </p>

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="member-username"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-gray-600 mb-1.5"
                >
                  Username
                </label>
                <input
                  id="member-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. hrushikesh"
                  className="w-full rounded-xl bg-[#EDEDED] border border-black/10 px-3.5 py-2.5 text-sm text-[#141414] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="member-password"
                  className="block font-mono text-[10.5px] uppercase tracking-wider text-gray-600 mb-1.5"
                >
                  Password
                </label>
                <input
                  id="member-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter member passphrase"
                  className="w-full rounded-xl bg-[#EDEDED] border border-black/10 px-3.5 py-2.5 text-sm text-[#141414] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {loginError && (
                <p className="text-xs text-red-600 font-medium">{loginError}</p>
              )}

              <button
                type="submit"
                className="w-full rounded-xl bg-[#141414] hover:bg-blue-600 text-white text-sm font-medium py-2.5 transition-colors cursor-pointer"
              >
                Sign In →
              </button>
            </form>
          </div>
        ) : (
          /* Signed-in Compact Member Drawer for Live Project Submission */
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-blue-600 font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em]">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Signed in as {memberUsername}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdminStudio();
                }}
                className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#ECE8E0] hover:bg-[#141414] hover:text-white transition-colors cursor-pointer"
              >
                Admin Event Studio →
              </button>
            </div>
            <h2
              id="member-portal-title"
              className="text-xl font-bold tracking-tight text-[#141414] mb-4"
            >
              Submit to 3D Orbit
            </h2>

            <form onSubmit={handleProjectSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="proj-register-no"
                  className="block font-mono text-[10px] uppercase tracking-wider text-gray-600 mb-1"
                >
                  University Register Number
                </label>
                <input
                  id="proj-register-no"
                  type="text"
                  required
                  maxLength={20}
                  value={registerNo}
                  onChange={(e) => setRegisterNo(e.target.value)}
                  placeholder="e.g. 23ETCS042"
                  className="w-full rounded-xl bg-[#EDEDED] border border-black/10 px-3.5 py-2 text-sm font-mono text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label
                  htmlFor="proj-title"
                  className="block font-mono text-[10px] uppercase tracking-wider text-gray-600 mb-1"
                >
                  Project Title
                </label>
                <input
                  id="proj-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Campus Vision Bot"
                  className="w-full rounded-xl bg-[#EDEDED] border border-black/10 px-3.5 py-2 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="proj-category"
                    className="block font-mono text-[10px] uppercase tracking-wider text-gray-600 mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="proj-category"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ProjectCategory)
                    }
                    className="w-full rounded-xl bg-[#EDEDED] border border-black/10 px-3 py-2 text-xs sm:text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {PROJECT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="proj-branch"
                    className="block font-mono text-[10px] uppercase tracking-wider text-gray-600 mb-1"
                  >
                    Branch
                  </label>
                  <input
                    id="proj-branch"
                    type="text"
                    required
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="B.Tech AI & ML"
                    className="w-full rounded-xl bg-[#EDEDED] border border-black/10 px-3 py-2 text-xs sm:text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="proj-summary"
                  className="block font-mono text-[10px] uppercase tracking-wider text-gray-600 mb-1"
                >
                  Summary
                </label>
                <textarea
                  id="proj-summary"
                  rows={3}
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Concise description of the system, model, or hardware..."
                  className="w-full rounded-xl bg-[#EDEDED] border border-black/10 px-3.5 py-2 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              <div>
                <label
                  htmlFor="proj-github"
                  className="block font-mono text-[10px] uppercase tracking-wider text-gray-600 mb-1"
                >
                  GitHub URL
                </label>
                <input
                  id="proj-github"
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/ruas-ai-club/..."
                  className="w-full rounded-xl bg-[#EDEDED] border border-black/10 px-3.5 py-2 text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {projectError && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {projectError}
                </p>
              )}

              {submittedNotice && (
                <p className="font-mono text-[11px] text-blue-600 font-semibold">
                  Added to #projects 3D orbit!
                </p>
              )}

              <div className="pt-1 flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium py-2.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Append to Orbit
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#EDEDED] hover:bg-gray-200 text-gray-700 text-xs font-medium px-3.5 py-2.5 border border-black/10 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
