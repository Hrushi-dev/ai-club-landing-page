import type { ReactNode } from 'react';
import { CursorTrail } from '../components/CursorTrail';

export const ACCENT = '#ffb347';

/** The club logo beside its name, used in every header. */
export function Brand() {
  return (
    <a href="/" className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight">
      <img src="/ai-club-mark.png" alt="" className="h-11 w-auto sm:h-12" />
      <span>
        <span style={{ color: ACCENT }}>RUAS</span> AI Club
      </span>
    </a>
  );
}

/** The club logo turned sideways in the empty margins of wide screens. Decoration only. */
export function SideLogos({ contentWidth }: { contentWidth: number }) {
  const gutter = `((100vw - ${contentWidth}px) / 2)`;
  const style = (side: 'left' | 'right') => ({
    [side]: `calc(${gutter} / 2)`,
    width: `min(calc(${gutter} * 0.85), 320px)`,
    transform: `translate(${side === 'left' ? '-50%' : '50%'}, -50%) rotate(${side === 'left' ? -90 : 90}deg)`,
  });
  return (
    <div aria-hidden="true" className="no-print pointer-events-none fixed inset-0 z-0 hidden overflow-hidden min-[1440px]:block">
      <img src="/ai-club-mark.png" alt="" style={style('left')} className="absolute top-1/2 max-w-none opacity-30" />
      <img src="/ai-club-mark.png" alt="" style={style('right')} className="absolute top-1/2 max-w-none opacity-30" />
    </div>
  );
}

/** Frame for every page outside the landing page: same black ground, grid, wordmark and cursor trail. */
export function Shell({ children, wide = false, trail = true }: { children: ReactNode; wide?: boolean; trail?: boolean }) {
  return (
    <div className="ui-page relative">
      {trail && (
        <div className="no-print pointer-events-none fixed inset-0 z-0">
          <CursorTrail />
        </div>
      )}
      <SideLogos contentWidth={wide ? 1152 : 672} />
      <header className="no-print relative z-10 flex items-center justify-between gap-4 border-b border-[#f4efe8]/12 px-4 py-4 sm:px-8">
        <Brand />
        <img src="/ramaiah-naac.webp" alt="Ramaiah University of Applied Sciences, accredited A+ by NAAC" className="h-9 w-auto sm:h-11" />
      </header>
      <main className={`relative z-10 mx-auto w-full px-4 py-10 sm:px-8 sm:py-14 ${wide ? 'max-w-6xl' : 'max-w-2xl'}`}>
        <div className="ui-rise">{children}</div>
      </main>
    </div>
  );
}

export function Heading({ eyebrow, title, sub }: { eyebrow: string; title: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-8">
      <p className="ui-eyebrow">{eyebrow}</p>
      <h1 className="ui-title mt-3 text-[34px] sm:text-[48px]">{title}</h1>
      {sub && <p className="mt-3 text-[15px] leading-relaxed text-[#f4efe8]/70">{sub}</p>}
    </div>
  );
}

/** Excel-friendly download. Values that look like formulas are neutralised. */
export function downloadCsv(name: string, head: string[], rows: Array<Array<string | number>>) {
  const cell = (v: string | number) => {
    const s = String(v ?? '');
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const body = [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  downloadBlob(name, new Blob([`﻿${body}`], { type: 'text/csv' }));
}

export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
