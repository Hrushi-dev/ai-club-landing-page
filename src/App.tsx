import { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroAboutScroll } from './components/HeroAboutScroll';
import { EventsSection } from './components/EventsSection';
import { TeamArchiveSection } from './components/TeamArchiveSection';
import { ProjectExhibitionSection } from './components/ProjectExhibitionSection';
import { CompletedArchiveSection } from './components/CompletedArchiveSection';
import { JoinClubSection } from './components/JoinClubSection';
import { MissionSection } from './components/MissionSection';
import { SiteFooter } from './components/SiteFooter';
import { AdminEventStudioModal } from './components/AdminEventStudioModal';
import { INITIAL_PROJECTS, type ClubProject } from './data/projects';
import { CLUB_EVENTS, type ClubEvent } from './data/events';
import {
  loadStoredEvents,
  deleteEvent,
  saveEvent,
} from './lib/eventStore';
import { fetchMe, isStaff, type SessionUser } from './lib/api';

export function App() {
  const [projects] = useState<ClubProject[]>(INITIAL_PROJECTS);
  const [events, setEvents] = useState<ClubEvent[]>(CLUB_EVENTS);
  const [adminOpen, setAdminOpen] = useState(false);
  const [focusExhibitId, setFocusExhibitId] = useState<string | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [navVisible, setNavVisible] = useState(false);
  const canEdit = isStaff(user);

  useEffect(() => {
    void fetchMe().then(setUser);
  }, []);

  // Signing in happens on its own screen. Staff and judges go straight to the admin portal.
  const openAccount = () => {
    if (!user) window.location.href = '/signin';
    else window.location.href = user.role === 'student' || user.role === 'member' ? '/account' : '/portal';
  };

  const reportSaveError = (error: Error) =>
    window.alert(`Not saved for visitors: ${error.message}`);

  useEffect(() => {
    let active = true;
    loadStoredEvents().then((loaded) => {
      if (active) setEvents(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const refreshEvents = () => loadStoredEvents().then(setEvents);

  const handleSaveEvent = (nextEvent: ClubEvent) => {
    saveEvent(nextEvent)
      .then(({ approval }) => {
        if (approval === 'pending') window.alert('Saved. It goes live after faculty approval.');
        return refreshEvents();
      })
      .catch(reportSaveError);
  };

  const handleDeleteEvent = (id: string) => {
    deleteEvent(id).then(refreshEvents).catch(reportSaveError);
  };

  const handleResetEvents = () => {
    void refreshEvents();
  };

  const handleJumpToExhibit = (eventId: string) => {
    setAdminOpen(false);
    setFocusExhibitId(eventId);
    document.getElementById('archive')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-page-about text-[#f4efe8] overflow-x-clip">
      <Navbar
        memberUsername={user?.name ?? null}
        onOpenPortal={openAccount}
        visible={navVisible}
      />

      <main>
        <HeroAboutScroll onNavbarVisibleChange={setNavVisible} />
        <MissionSection />
        <EventsSection events={events} />
        <TeamArchiveSection />
        <ProjectExhibitionSection projects={projects} />
        <CompletedArchiveSection
          events={events}
          focusEventId={focusExhibitId}
          onOpenAdmin={canEdit ? () => setAdminOpen(true) : undefined}
        />
        <JoinClubSection />
      </main>

      <SiteFooter onOpenPortal={openAccount} />

      <AdminEventStudioModal
        isOpen={adminOpen && canEdit}
        events={events}
        onClose={() => setAdminOpen(false)}
        onSaveEvent={handleSaveEvent}
        onDeleteEvent={handleDeleteEvent}
        onResetDefaults={handleResetEvents}
        onJumpToExhibit={handleJumpToExhibit}
      />
    </div>
  );
}

export default App;
