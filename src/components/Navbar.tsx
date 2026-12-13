import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';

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
  const pillRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = pillRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--gx', `${(e.clientX - rect.left).toFixed(1)}px`);
    el.style.setProperty('--gy', `${(e.clientY - rect.top).toFixed(1)}px`);
    el.style.setProperty('--go', '1');
  };

  const handlePointerLeave = () => {
    pillRef.current?.style.setProperty('--go', '0');
  };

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
        ref={pillRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`${visible ? 'pointer-events-auto' : 'pointer-events-none'} liquid-glass-pill ${scrolled ? 'liquid-glass-pill--scrolled' : ''
          } flex items-center justify-between gap-2 sm:gap-6 rounded-full px-2.5 sm:px-3.5 py-1.5 transition-all duration-300`}
      >
        {/* Pointer-following liquid specular highlight */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full transition-opacity duration-300"
          style={{
            opacity: 'var(--go, 0)',
            background:
              'radial-gradient(150px circle at var(--gx, 50%) var(--gy, 50%), rgba(255, 255, 255, 0.18), transparent 70%)',
          }}
        />

        {/* Brand Emblem */}
        <a
          href="#top"
          onClick={handleScrollTop}
          aria-label="RUAS AI Club — Back to top"
          className="relative z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8ff2c]"
        >
          <img src="/ai-club-mark.png" alt="" className="h-9 w-auto drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]" />
        </a>

        {/* Primary Links */}
        <nav
          aria-label="Primary navigation"
          className="relative z-10 flex items-center gap-2.5 sm:gap-7 px-0.5 sm:px-2"
        >
          {NAV_LINKS.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.href}
                href={item.href}
                className={`relative py-1 text-[11px] sm:text-[13.5px] font-medium tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8ff2c] rounded drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)] ${item.id === 'about' ? 'hidden sm:inline-block' : ''
                  } ${isActive
                    ? 'text-[#b8ff2c]'
                    : 'text-[#eef4ff]/85 hover:text-[#b8ff2c]'
                  }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#b8ff2c] rounded-full transition-transform duration-200 origin-center ${isActive ? 'scale-x-100' : 'scale-x-0'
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
          className="relative z-10 rounded-full px-3 sm:px-4 py-1.5 bg-[#b8ff2c]/90 hover:bg-[#b8ff2c] text-[#050816] text-[11px] sm:text-[12px] font-semibold tracking-tight transition-all cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_2px_10px_rgba(184,255,44,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eef4ff] whitespace-nowrap"
        >
          {memberUsername ? `@${memberUsername}` : 'Sign in'}
        </button>
      </div>
    </header>
  );
}
