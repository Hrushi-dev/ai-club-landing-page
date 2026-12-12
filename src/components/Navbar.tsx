import { useEffect, useState, type MouseEvent } from 'react';

const NAV_LINKS = [
  { id: 'about', label: 'About', href: '#about' },
  { id: 'events', label: 'Events', href: '#events' },
  { id: 'team', label: 'Team', href: '#team' },
  { id: 'projects', label: 'Projects', href: '#projects' },
  { id: 'archive', label: 'Archive', href: '#archive' },
  { id: 'join', label: 'Join', href: '#join' },
] as const;

interface NavbarProps {
  memberUsername: string | null;
  onOpenPortal: () => void;
  visible?: boolean;
}

export function Navbar({ memberUsername, onOpenPortal, visible = true }: NavbarProps) {
  const [activeId, setActiveId] = useState<string>('');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const sections = NAV_LINKS.map((l) => document.getElementById(l.id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        }
      },
      { rootMargin: '-35% 0px -50% 0px', threshold: 0.01 },
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, []);

  const handleScrollTop = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setActiveId('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 flex justify-center pt-3.5 sm:pt-5 px-3 sm:px-6 pointer-events-none transition-all duration-500 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
        }`}
      aria-hidden={!visible}
    >
      <div
        className={`${visible ? 'pointer-events-auto' : 'pointer-events-none'} flex items-center justify-between gap-2 sm:gap-6 rounded-full px-2.5 sm:px-3.5 py-1.5 transition-all duration-300 ${scrolled
          ? 'bg-[#FAF9F5]/85 backdrop-blur-md border border-black/[0.08] shadow-[0_6px_28px_rgba(20,20,20,0.06)]'
          : 'bg-white/55 backdrop-blur-md border border-black/[0.06] shadow-[0_2px_16px_rgba(20,20,20,0.03)]'
          }`}
      >
        {/* Brand Emblem */}
        <a
          href="#top"
          onClick={handleScrollTop}
          aria-label="RUAS AI Club — Back to top"
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center hover:bg-[#f4efe8]/[0.08] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffb347]"
        >
          <img src="/ai-club-mark.png" alt="" className="h-9 w-auto" />
        </a>

        {/* Primary Links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-2.5 sm:gap-7 px-0.5 sm:px-2"
        >
          {NAV_LINKS.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.href}
                href={item.href}
                className={`relative py-1 text-[11px] sm:text-[13.5px] font-medium tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffb347] rounded ${item.id === 'about' ? 'hidden sm:inline-block' : ''
                  } ${isActive
                    ? 'text-[#ffb347]'
                    : 'text-[#f4efe8]/70 hover:text-[#ffb347]'
                  }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#ffb347] rounded-full transition-transform duration-200 origin-center ${isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                />
              </a>
            );
          })}
        </nav>

        {/* Member Portal Action */}
        <button
          type="button"
          onClick={onOpenPortal}
          className="rounded-full px-3 sm:px-4 py-1.5 bg-[#ffb347] hover:brightness-105 text-[#0c0704] text-[11px] sm:text-[12px] font-semibold tracking-tight transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4efe8] whitespace-nowrap"
        >
          {memberUsername ? `@${memberUsername}` : 'Sign in'}
        </button>
      </div>
    </header>
  );
}
