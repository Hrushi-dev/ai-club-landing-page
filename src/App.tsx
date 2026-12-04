import { useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroAboutScroll } from './components/HeroAboutScroll';
import { EventsSection } from './components/EventsSection';
import { TeamArchiveSection } from './components/TeamArchiveSection';
import { ProjectExhibitionSection } from './components/ProjectExhibitionSection';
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
      </main>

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
