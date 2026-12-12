import { LINKS } from '../data/club';

const ACCENT = '#ffb347';

interface SiteFooterProps {
  onOpenPortal: () => void;
}

const COLUMNS: Array<{ title: string; links: Array<{ label: string; href: string; external?: boolean }> }> = [
  {
    title: 'Club',
    links: [
      { label: 'About', href: '#about' },
      { label: 'Mission', href: '#mission' },
      { label: 'Team', href: '#team' },
      { label: 'Join', href: '#join' },
    ],
  },
  {
    title: 'Work',
    links: [
      { label: 'Events', href: '#events' },
      { label: 'Projects', href: '#projects' },
      { label: 'Archive', href: '#archive' },
      { label: 'Verify a certificate', href: '/verify' },
    ],
  },
  {
    title: 'Elsewhere',
    links: [
      { label: 'Ramaiah University', href: LINKS.university, external: true },
      { label: 'Instagram', href: LINKS.instagram, external: true },
    ],
  },
];

export function SiteFooter({ onOpenPortal }: SiteFooterProps) {
  return (
    <footer className="bg-page-about text-[#f4efe8] border-t border-[#f4efe8]/12 px-5 sm:px-10 pt-14 sm:pt-16 pb-8">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))] gap-x-6 gap-y-10">
          <div className="col-span-2 md:col-span-1 max-w-xs">
            <img src="/ai-club-mark.png" alt="RUAS AI Club logo" className="mb-3 h-24 w-auto" />
            <p className="font-display text-[20px] font-bold tracking-tight">
              <span style={{ color: ACCENT }}>RUAS</span> AI Club
            </p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#f4efe8]/65">
              Student-run AI community at Ramaiah University of Applied Sciences, Bengaluru.
            </p>
            <a
              href="#join"
              className="mt-5 inline-flex rounded-[3px] px-4 py-2.5 text-[13px] font-semibold text-[#0c0704] hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4efe8]"
              style={{ backgroundColor: ACCENT }}
            >
              Apply to join
            </a>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="text-[12.5px] text-[#f4efe8]/50">{col.title}</p>
              <ul className="mt-3 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <a
                      href={l.href}
                      {...(l.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                      className="text-[14px] font-medium text-[#f4efe8]/90 hover:text-[#ffb347] hover:underline underline-offset-4"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div>
            <p className="text-[12.5px] text-[#f4efe8]/50">Account</p>
            <ul className="mt-3 space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="text-[14px] font-medium text-[#f4efe8]/90 hover:text-[#ffb347] hover:underline underline-offset-4 cursor-pointer"
                >
                  Sign in
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-[#f4efe8]/12 pt-6">
          <img src="/ramaiah-naac.webp" alt="Ramaiah University of Applied Sciences, accredited A+ by NAAC" className="h-14 w-auto" />
        </div>
        <p className="mt-6 font-mono text-[11px] text-[#f4efe8]/45">
          © {new Date().getFullYear()} RUAS AI Club · Learn · Build · Share
        </p>
      </div>
    </footer>
  );
}
