import { useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroAboutScroll } from './components/HeroAboutScroll';
import { EventsSection } from './components/EventsSection';
import { TeamArchiveSection } from './components/TeamArchiveSection';
import { ProjectExhibitionSection } from './components/ProjectExhibitionSection';
import { CompletedArchiveSection } from './components/CompletedArchiveSection';
import { JoinClubSection } from './components/JoinClubSection';
import { MemberPortalModal } from './components/MemberPortalModal';
import { INITIAL_PROJECTS, type ClubProject } from './data/projects';

export function App() {
  const [projects, setProjects] = useState<ClubProject[]>(INITIAL_PROJECTS);
  const [portalOpen, setPortalOpen] = useState(false);
  const [memberUsername, setMemberUsername] = useState<string | null>(null);

  const handleAddProject = (project: ClubProject) => {
    setProjects((prev) => [project, ...prev]);
  };

  return (
    <div className="min-h-screen bg-white text-[#141414] overflow-x-clip">
      <Navbar
        memberUsername={memberUsername}
        onOpenPortal={() => setPortalOpen(true)}
      />

      <main>
        <HeroAboutScroll />
        <EventsSection />
        <TeamArchiveSection />
        <ProjectExhibitionSection projects={projects} />
        <CompletedArchiveSection />
        <JoinClubSection />
      </main>

      <footer className="bg-[#141414] text-[#FAF9F5] border-t border-black/10 py-14 px-5 sm:px-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-end justify-between gap-8">
          <div className="space-y-2.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-blue-400 font-semibold">
              RUAS AI Club
            </p>
            <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Ramaiah University of Applied Sciences
            </p>
            <p className="font-mono text-xs text-white/55 uppercase tracking-[0.16em]">
              Learn • Build • Share
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-5 font-mono text-xs uppercase tracking-[0.14em] text-white/70"
          >
            <a href="#about" className="hover:text-white transition-colors">
              About
            </a>
            <a href="#events" className="hover:text-white transition-colors">
              Events
            </a>
            <a href="#team" className="hover:text-white transition-colors">
              Team
            </a>
            <a href="#projects" className="hover:text-white transition-colors">
              Projects
            </a>
            <a href="#archive" className="hover:text-white transition-colors">
              Archive
            </a>
            <a href="#join" className="hover:text-white transition-colors">
              Join
            </a>
          </nav>
        </div>
      </footer>

      <MemberPortalModal
        isOpen={portalOpen}
        memberUsername={memberUsername}
        onClose={() => setPortalOpen(false)}
        onSignIn={(user) => setMemberUsername(user)}
        onSignOut={() => setMemberUsername(null)}
        onAddProject={handleAddProject}
      />
    </div>
  );
}

export default App;
