import type { MouseEvent } from 'react';

const NAV_LINKS = [
  { label: 'About', href: '#about' },
  { label: 'Events', href: '#events' },
  { label: 'Team', href: '#team' },
  { label: 'Projects', href: '#projects' },
] as const;

interface NavbarProps {
  memberUsername: string | null;
  onOpenPortal: () => void;
}

export function Navbar({ memberUsername, onOpenPortal }: NavbarProps) {
  const handleScrollTop = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="fixed top-0 left-0 right-0 flex items-center justify-center pt-4 sm:pt-6 px-4 gap-2 sm:gap-3 z-50 pointer-events-none">
      <a
        href="#top"
        onClick={handleScrollTop}
        aria-label="RUAS AI Club — Back to top"
        className="pointer-events-auto w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/65 backdrop-blur-md flex items-center justify-center border border-white/70 ring-1 ring-black/5 shadow-[0_8px_30px_rgb(0,0,0,0.06)] hover:bg-white/80 hover:scale-105 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 256 256"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            fill="rgb(84, 84, 84)"
            d="M 160 88 L 194 34 L 216 0 L 256 0 L 256 40 L 221.5 93.5 L 200 128 L 256 128 L 256 256 L 96 256 L 96 168 L 64.246 220 L 40 256 L 0 256 L 0 216 L 34 162 L 56 128 L 0 128 L 0 0 L 160 0 Z"
          />
        </svg>
      </a>

      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto rounded-full px-5 sm:px-8 py-2.5 sm:py-3 bg-white/65 backdrop-blur-md flex items-center gap-4 sm:gap-10 border border-white/70 ring-1 ring-black/5 shadow-[0_8px_30px_rgb(0,0,0,0.06)]"
      >
        {NAV_LINKS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="text-[12px] sm:text-[14px] font-medium text-gray-700 hover:text-gray-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            {item.label}
          </a>
        ))}
      </nav>

      <button
        type="button"
        onClick={onOpenPortal}
        className="pointer-events-auto rounded-full px-3.5 sm:px-4 py-2 sm:py-2.5 bg-white/65 backdrop-blur-md border border-white/70 ring-1 ring-black/5 shadow-[0_8px_30px_rgb(0,0,0,0.06)] text-[11px] sm:text-[12px] font-medium text-gray-700 hover:text-gray-900 hover:bg-white/85 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap"
      >
        {memberUsername ? `Member: ${memberUsername}` : 'Member Login'}
      </button>
    </header>
  );
}
