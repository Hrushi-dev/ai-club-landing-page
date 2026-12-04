import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Github, Linkedin, User, X } from 'lucide-react';
import { CLUB_LEADERSHIP, TEAM_BOOKS, type TeamBook } from '../data/team';

const NUM_DEPTS = TEAM_BOOKS.length; // 5 unique department books, never duplicated

const PAPER_GRAIN_BG =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.06'/%3E%3C/svg%3E\")";

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

interface ShelfMetrics {
  H: number;
  ws: number;
  d: number;
  gap: number;
  U: number;
  xsTable: Float32Array;
}

function computeMetrics(): ShelfMetrics {
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const h = typeof window !== 'undefined' ? window.innerHeight : 800;
  const isPhone = w <= 767;
  const H = isPhone
    ? Math.min(w * 0.72, h * 0.42, 300)
    : Math.min(h * 0.46, w * 0.28, 360);
  const ws = H * 0.175;
  const d = H * 0.66; // Generous book cover width so long titles wrap cleanly
  const gap = H * 0.05;
  const U = isPhone ? H * 1.15 : H * 1.35;

  const maxU = Math.ceil(U * 3);
  const steps = Math.ceil(maxU / 2) + 2;
  const xsTable = new Float32Array(steps);
  let acc = 0;
  for (let i = 1; i < steps; i++) {
    const u = i * 2;
    acc += 2 / (1 + Math.pow(u / U, 1.55));
    xsTable[i] = acc;
  }
  return { H, ws, d, gap, U, xsTable };
}

function xsc(u: number, xsTable: Float32Array): number {
  const absU = Math.abs(u);
  const idx = Math.min(xsTable.length - 1, Math.floor(absU / 2));
  return Math.sign(u) * xsTable[idx];
}

function arcLengthF(r: number, ws: number, d: number, gap: number): number {
  const b =
    Math.abs(r) < 1
      ? (r + Math.sin(Math.PI * r) / Math.PI) / 2
      : Math.sign(r) * 0.5;
  return r * (ws + gap) + (d - ws + 1.4 * gap) * b;
}

function clampDeptIndex(val: number): number {
  return Math.max(0, Math.min(NUM_DEPTS - 1, val));
}

export function TeamArchiveSection() {
  const [metrics, setMetrics] = useState<ShelfMetrics>(() => computeMetrics());
  const startSlot = 2; // Center on Media (index 2 of 0..4)
  const [activeDept, setActiveDept] = useState(startSlot);
  const [openBook, setOpenBook] = useState<TeamBook | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [clipExpanded, setClipExpanded] = useState(false);
  const [clipInset, setClipInset] = useState('inset(20% 30% 20% 30% round 4px)');
  const [inkReady, setInkReady] = useState(false);

  const shelfRef = useRef<HTMLDivElement>(null);
  const bookRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const coverRefs = useRef<Array<HTMLDivElement | null>>([]);
  const spineShadeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const coverShadeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dotRef = useRef<HTMLDivElement>(null);

  const sRef = useRef(startSlot);
  const tRef = useRef(startSlot);
  const activeDeptRef = useRef(startSlot);
  const liftRefs = useRef<number[]>(Array(NUM_DEPTS).fill(0));
  const hoveredSlotRef = useRef<number | null>(null);
  const tiltRef = useRef({ x: 0, y: 0 });
  const pointerRef = useRef({ x: 0, y: 0, inside: false });
  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    startT: startSlot,
    moved: false,
  });
  const pointerDownPosRef = useRef({ x: 0, y: 0 });
  const openBookRef = useRef<TeamBook | null>(null);
  openBookRef.current = openBook;

  useEffect(() => {
    const onResize = () => setMetrics(computeMetrics());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Bounded 5-book curved arc physics (single requestAnimationFrame loop)
  useEffect(() => {
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    let lastTime = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const { H, ws, d, gap, U, xsTable } = metrics;
      const P = 1400;

      if (reducedMotion) {
        sRef.current = tRef.current;
      } else {
        const kSpring = dragRef.current.active ? 18 : 6.2;
        sRef.current +=
          (tRef.current - sRef.current) * (1 - Math.exp(-kSpring * dt));
      }

      const s = sRef.current;
      const deptIdx = clampDeptIndex(Math.round(s));
      if (deptIdx !== activeDeptRef.current) {
        activeDeptRef.current = deptIdx;
        setActiveDept(deptIdx);
      }

      // Active cover pointer tilt
      const shelfRect = shelfRef.current?.getBoundingClientRect();
      let targetTiltX = 0;
      let targetTiltY = 0;
      if (shelfRect && pointerRef.current.inside && !openBookRef.current) {
        const cx = shelfRect.left + shelfRect.width / 2;
        const cy = shelfRect.top + shelfRect.height / 2;
        const dx = pointerRef.current.x - cx;
        const dy = pointerRef.current.y - cy;
        const settled = Math.abs(tRef.current - s) < 0.3;
        const onCover =
          settled && Math.abs(dx) < d * 0.55 && Math.abs(dy) < H * 0.55;

        if (onCover) {
          targetTiltY = (dx / (d * 0.55)) * 7;
          targetTiltX = -(dy / (H / 2)) * 4.5;
        } else {
          targetTiltY = (dx / Math.max(1, shelfRect.width)) * 3.5;
          targetTiltX = 0;
        }
      }

      const tiltFactor = reducedMotion ? 1 : 1 - Math.exp(-7 * dt);
      tiltRef.current.x += (targetTiltX - tiltRef.current.x) * tiltFactor;
      tiltRef.current.y += (targetTiltY - tiltRef.current.y) * tiltFactor;

      // Transform & shading for ONLY the 5 unique books (no duplication)
      for (let v = 0; v < NUM_DEPTS; v++) {
        const r = v - s;
        const absR = Math.abs(r);
        const o = smoothstep(Math.max(0, 1 - absR));
        const u = arcLengthF(r, ws, d, gap);

        const isHoveredNonActive = hoveredSlotRef.current === v && absR > 0.5;
        const targetLift = isHoveredNonActive ? 1 : 0;
        const liftFactor = reducedMotion ? 1 : 1 - Math.exp(-12 * dt);
        liftRefs.current[v] += (targetLift - liftRefs.current[v]) * liftFactor;
        const lift = liftRefs.current[v];

        const el = bookRefs.current[v];
        if (!el) continue;

        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';

        const sc = 1 / (1 + Math.pow(Math.abs(u) / U, 1.55));
        const k = 1 / sc;
        const z = P * (1 - k) + o * H * 0.12;
        const x = xsc(u, xsTable) * k;
        const y =
          (H * 0.45 * (1 - sc) * 0.38 + o * H * 0.01 - lift * H * 0.045) * k;

        const rotY =
          Math.sign(u) * Math.min(1, Math.abs(u) / U) * 24 * (1 - o) -
          90 * o +
          tiltRef.current.y * o;
        const rotX = tiltRef.current.x * o;

        el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
        el.style.zIndex = String(Math.round(3000 + z));

        const spShade = spineShadeRefs.current[v];
        if (spShade) {
          spShade.style.opacity = String(
            Math.min(0.45, o * 0.42 + (1 - sc) * 0.28),
          );
        }
        const cvShade = coverShadeRefs.current[v];
        if (cvShade) {
          cvShade.style.opacity = String((1 - o) * 0.65);
        }
      }

      // Bounded department ruler dot (0..4)
      if (dotRef.current) {
        const norm = Math.max(0, Math.min(1, s / (NUM_DEPTS - 1)));
        dotRef.current.style.left = `${(norm * 100).toFixed(2)}%`;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [metrics]);

  // Keyboard navigation when Detail Book Sheet is open
  useEffect(() => {
    if (!openBook) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeDetailSheet();
      } else if (e.key === 'ArrowRight') {
        setPageIndex((p) => Math.min(openBook.members.length - 1, p + 1));
      } else if (e.key === 'ArrowLeft') {
        setPageIndex((p) => Math.max(0, p - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openBook]);

  const stepBy = (delta: number) => {
    tRef.current = clampDeptIndex(Math.round(tRef.current) + delta);
  };

  const jumpToDept = (targetDept: number) => {
    tRef.current = clampDeptIndex(targetDept);
  };

  const handleShelfPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startT: tRef.current,
      moved: false,
    };
  };

  const handleShelfPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointerRef.current = { x: e.clientX, y: e.clientY, inside: true };
    if (!dragRef.current.active) return;

    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) >= 8) {
      dragRef.current.moved = true;
      const stepPx = metrics.ws + metrics.gap;
      const next = dragRef.current.startT - dx / Math.max(32, stepPx);
      tRef.current = Math.max(-0.2, Math.min(NUM_DEPTS - 1 + 0.2, next));
    }
  };

  const handleShelfPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;

    const dragDist = Math.hypot(
      e.clientX - pointerDownPosRef.current.x,
      e.clientY - pointerDownPosRef.current.y,
    );

    if (dragDist < 8) {
      const targetEl = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        '[data-book-index]',
      );
      let clickedIdx: number | null =
        targetEl?.dataset.bookIndex !== undefined
          ? Number(targetEl.dataset.bookIndex)
          : null;

      // Bounding-rect fallback for active 3D cover so clicking anywhere on the cover always works
      if (clickedIdx === null) {
        const activeCover = coverRefs.current[activeDeptRef.current];
        if (activeCover) {
          const r = activeCover.getBoundingClientRect();
          if (
            e.clientX >= r.left &&
            e.clientX <= r.right &&
            e.clientY >= r.top &&
            e.clientY <= r.bottom
          ) {
            clickedIdx = activeDeptRef.current;
          }
        }
      }

      if (clickedIdx !== null && !Number.isNaN(clickedIdx)) {
        const r = clickedIdx - sRef.current;
        if (clickedIdx === activeDeptRef.current || Math.abs(r) < 0.45) {
          openDetailSheet(TEAM_BOOKS[clickedIdx], clickedIdx);
          return;
        }
        tRef.current = clampDeptIndex(clickedIdx);
        return;
      }
    }

    tRef.current = clampDeptIndex(Math.round(tRef.current));
  };

  const openDetailSheet = (book: TeamBook, slotIndex: number) => {
    tRef.current = slotIndex;
    sRef.current = slotIndex;
    const coverEl = coverRefs.current[slotIndex] ?? bookRefs.current[slotIndex];
    let initialInset = 'inset(22% 36% 22% 36% round 6px)';
    if (coverEl) {
      const r = coverEl.getBoundingClientRect();
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      if (r.width > 12 && r.height > 12) {
        const top = Math.min(90, Math.max(0, (r.top / vh) * 100));
        const right = Math.min(90, Math.max(0, ((vw - r.right) / vw) * 100));
        const bottom = Math.min(90, Math.max(0, ((vh - r.bottom) / vh) * 100));
        const left = Math.min(90, Math.max(0, (r.left / vw) * 100));
        initialInset = `inset(${top.toFixed(2)}% ${right.toFixed(2)}% ${bottom.toFixed(2)}% ${left.toFixed(2)}% round 4px)`;
      }
    }
    setClipInset(initialInset);
    setClipExpanded(false);
    setInkReady(false);
    setPageIndex(0);
    setOpenBook(book);

    window.setTimeout(() => {
      setClipExpanded(true);
    }, 20);
    window.setTimeout(() => {
      setInkReady(true);
    }, 360);
  };

  const closeDetailSheet = () => {
    setClipExpanded(false);
    setInkReady(false);
    window.setTimeout(() => {
      setOpenBook(null);
    }, 850);
  };

  const activeBook = TEAM_BOOKS[activeDept];
  const { H, ws, d } = metrics;
  const pageInset = Math.max(4, ws * 0.1);
  const pageDepth = Math.max(10, d - pageInset);

  return (
    <section
      id="team"
      aria-labelledby="team-heading"
      style={{ backgroundColor: '#ffffff', colorScheme: 'light' }}
      className="relative bg-white py-20 sm:py-28 px-4 sm:px-8 select-none"
    >
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-600 mb-2">
              03 / Core Team Archive
            </p>
            <h2
              id="team-heading"
              className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141414]"
            >
              Five Wings, Core Team
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {CLUB_LEADERSHIP.map((leader) => (
                <span
                  key={leader.role}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#EDEDED] border border-black/8 px-3 py-1 font-mono text-[11px] text-[#141414]"
                >
                  <span className="text-gray-500 uppercase">{leader.role}:</span>
                  <span className="font-semibold">{leader.name}</span>
                </span>
              ))}
            </div>
          </div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gray-500">
            Click, drag, or use arrows • Open center book
          </p>
        </div>

        {/* Curved Book Shelf Stage (Leon Vasari Warm Paper #ECE8E0 + Paper Grain + Halftone Columns + Floor Shadow, NO wheel hijack) */}
        <div
          style={{ backgroundColor: '#ECE8E0' }}
          className="relative bg-[#ECE8E0] pt-10 pb-8 px-4 sm:px-8 rounded-3xl overflow-hidden border border-black/10"
        >
          {/* Leon Vasari SVG Paper Grain Layer */}
          <div
            aria-hidden="true"
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='matrix' values='0 0 0 0 0.45 0 0 0 0 0.42 0 0 0 0 0.38 0 0 0 0.22 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E\")",
              backgroundSize: '220px 220px',
              mixBlendMode: 'multiply',
              opacity: 0.6,
            }}
            className="absolute inset-0 pointer-events-none z-[1]"
          />

          {/* Giant Vertical Halftone Columns Behind the Shelf */}
          <div
            aria-hidden="true"
            style={{
              writingMode: 'vertical-rl',
              fontSize: 'clamp(64px, 11vw, 150px)',
              lineHeight: 1.02,
              letterSpacing: '0.02em',
              backgroundImage:
                'radial-gradient(circle at 50% 50%, rgba(64,82,138,0.48) 0 36%, transparent 40%), linear-gradient(rgba(110,122,160,0.22), rgba(110,122,160,0.22))',
              backgroundSize: '3px 3px, 100% 100%',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
            className="absolute left-[2.4vw] top-[8%] font-extrabold uppercase select-none pointer-events-none z-0"
          >
            RUAS
          </div>
          <div
            aria-hidden="true"
            style={{
              writingMode: 'vertical-rl',
              fontSize: 'clamp(64px, 11vw, 150px)',
              lineHeight: 1.02,
              letterSpacing: '0.02em',
              backgroundImage:
                'radial-gradient(circle at 50% 50%, rgba(64,82,138,0.48) 0 36%, transparent 40%), linear-gradient(rgba(110,122,160,0.22), rgba(110,122,160,0.22))',
              backgroundSize: '3px 3px, 100% 100%',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
            className="absolute right-[2.4vw] top-[5%] font-extrabold uppercase select-none pointer-events-none z-0"
          >
            AI CLUB
          </div>

          {/* Soft Floor Shadow beneath the books */}
          <div
            aria-hidden="true"
            style={{
              top: `calc(46% + ${(H * 0.42).toFixed(0)}px)`,
              width: `min(96vw, ${(H * 3.6).toFixed(0)}px)`,
              height: `${(H * 0.26).toFixed(0)}px`,
              background:
                'radial-gradient(50% 50% at 50% 40%, rgba(40,32,20,0.30), rgba(40,32,20,0.10) 55%, transparent 72%)',
            }}
            className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-[2]"
          />

          {/* 3D Perspective Shelf */}
          <div
            ref={shelfRef}
            onPointerDown={handleShelfPointerDown}
            onPointerMove={handleShelfPointerMove}
            onPointerUp={handleShelfPointerUp}
            onPointerLeave={() => {
              if (dragRef.current.active) {
                dragRef.current.active = false;
                tRef.current = clampDeptIndex(Math.round(tRef.current));
              }
              pointerRef.current.inside = false;
              hoveredSlotRef.current = null;
            }}
            style={{
              height: `${Math.round(H + 80)}px`,
              perspective: '1400px',
              perspectiveOrigin: '50% 50%',
              touchAction: 'pan-y',
            }}
            className="relative w-full z-10 cursor-grab active:cursor-grabbing flex items-center justify-center"
          >
            <div
              style={{ transformStyle: 'preserve-3d' }}
              className="relative w-0 h-0 flex items-center justify-center"
            >
              {TEAM_BOOKS.map((book, v) => {
                const isActive = v === activeDept;
                const borderClass = isActive
                  ? 'border-blue-500/80'
                  : book.isDark
                    ? 'border-white/15'
                    : 'border-black/15';
                const innerPlateBg = book.isDark
                  ? 'bg-white/[0.04] border-white/10'
                  : 'bg-black/[0.03] border-black/10';

                return (
                  <button
                    key={book.id}
                    ref={(el) => {
                      bookRefs.current[v] = el;
                    }}
                    data-book-index={v}
                    type="button"
                    aria-label={`${book.coverLabel} — ${isActive ? 'Open team book' : 'Select team book'}`}
                    aria-pressed={isActive}
                    onPointerEnter={() => {
                      hoveredSlotRef.current = v;
                    }}
                    onPointerLeave={() => {
                      if (hoveredSlotRef.current === v) {
                        hoveredSlotRef.current = null;
                      }
                    }}
                    onClick={(e) => {
                      // Pointer clicks are handled deterministically in handleShelfPointerUp;
                      // keep onClick for keyboard Enter/Space activation (detail === 0).
                      if (e.detail !== 0) return;
                      if (isActive) {
                        openDetailSheet(book, v);
                      } else {
                        tRef.current = clampDeptIndex(v);
                      }
                    }}
                    style={{
                      transformStyle: 'preserve-3d',
                    }}
                    className="absolute w-0 h-0 border-0 p-0 bg-transparent cursor-pointer pointer-events-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    {/* 1. Book Spine */}
                    <div
                      style={{
                        width: `${ws.toFixed(1)}px`,
                        height: `${H.toFixed(1)}px`,
                        top: `${(-H / 2).toFixed(1)}px`,
                        left: `${(-ws / 2).toFixed(1)}px`,
                        transform: `translateZ(${(d / 2).toFixed(1)}px)`,
                        backfaceVisibility: 'hidden',
                        backgroundColor: book.surfaceHex,
                        color: book.inkHex,
                        backgroundImage: `${PAPER_GRAIN_BG}, linear-gradient(90deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.02) 38%, rgba(0,0,0,0.22) 100%)`,
                      }}
                      className={`absolute rounded-[3px] overflow-hidden flex flex-col items-center justify-between py-4 px-1 border shadow-md pointer-events-auto ${borderClass}`}
                    >
                      <div className="w-full flex flex-col items-center gap-1.5">
                        <span
                          className={`w-4/5 h-[2px] ${
                            isActive
                              ? 'bg-blue-500'
                              : book.isDark
                                ? 'bg-white/25'
                                : 'bg-black/20'
                          }`}
                        />
                        <span
                          style={{ color: book.mutedHex }}
                          className="font-mono text-[8px] tracking-[0.14em] uppercase"
                        >
                          {book.code.replace('VOL. ', '')}
                        </span>
                      </div>

                      <span
                        style={{ writingMode: 'vertical-rl' }}
                        className="rotate-180 font-semibold text-[11px] sm:text-xs tracking-[0.08em] uppercase text-center leading-none"
                      >
                        {book.name}
                      </span>

                      <div className="w-full flex flex-col items-center gap-1.5">
                        <span
                          style={{ color: book.mutedHex }}
                          className={`font-mono text-[7.5px] px-1 py-0.5 rounded-[2px] tracking-wider border ${
                            book.isDark ? 'border-white/20' : 'border-black/20'
                          }`}
                        >
                          RUAS
                        </span>
                        <span
                          className={`w-4/5 h-[2px] ${
                            isActive
                              ? 'bg-blue-500'
                              : book.isDark
                                ? 'bg-white/25'
                                : 'bg-black/20'
                          }`}
                        />
                      </div>

                      <div
                        ref={(el) => {
                          spineShadeRefs.current[v] = el;
                        }}
                        aria-hidden="true"
                        className="absolute inset-0 bg-black pointer-events-none"
                      />
                    </div>

                    {/* 2. Book Front Cover */}
                    <div
                      ref={(el) => {
                        coverRefs.current[v] = el;
                      }}
                      data-book-index={v}
                      style={{
                        width: `${d.toFixed(1)}px`,
                        height: `${H.toFixed(1)}px`,
                        top: `${(-H / 2).toFixed(1)}px`,
                        left: `${(-d / 2).toFixed(1)}px`,
                        transform: `rotateY(90deg) translateZ(${(ws / 2).toFixed(1)}px)`,
                        backfaceVisibility: 'hidden',
                        boxShadow:
                          '0 28px 50px -24px rgba(20, 20, 20, 0.38), 0 6px 16px -6px rgba(20, 20, 20, 0.14)',
                        backgroundColor: book.surfaceHex,
                        color: book.inkHex,
                        backgroundImage: `url(${book.coverImage})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }}
                      className={`absolute rounded-[3px] overflow-hidden flex flex-col justify-between p-3.5 sm:p-4 text-left border pointer-events-auto ${borderClass}`}
                    >
                      {/* Subtle editorial readability scrim over cover artwork */}
                      <div
                        aria-hidden="true"
                        className={`absolute inset-0 pointer-events-none ${
                          book.isDark
                            ? 'bg-gradient-to-b from-black/35 via-transparent to-black/45'
                            : 'bg-gradient-to-b from-[#EAEAE6]/45 via-transparent to-[#EAEAE6]/55'
                        }`}
                      />

                      {/* Spine Hinge Crease (French groove) */}
                      <div
                        aria-hidden="true"
                        className={`absolute inset-y-0 left-0 w-3 bg-gradient-to-r pointer-events-none ${
                          book.isDark
                            ? 'from-black/55 via-white/10 to-transparent border-r border-white/10'
                            : 'from-black/15 via-white/40 to-transparent border-r border-black/10'
                        }`}
                      />

                      {/* Top Overlaid Team Label + Sub-Metadata */}
                      <div className="relative pl-1.5 space-y-1.5 overflow-hidden">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-mono text-[10.5px] sm:text-xs font-bold tracking-[0.12em] uppercase leading-snug break-words">
                            {book.coverLabel}
                          </h3>
                          <span
                            className={`shrink-0 font-mono text-[9px] tracking-[0.12em] uppercase ${
                              isActive ? 'text-blue-500 font-semibold' : 'text-gray-400'
                            }`}
                          >
                            {book.code}
                          </span>
                        </div>

                        <p className="font-mono text-[9px] tracking-[0.1em] uppercase text-gray-400">
                          RUAS AI CLUB • {book.members.length} MEMBERS
                        </p>
                      </div>

                      {/* Center / Lower Editorial Plate */}
                      <div
                        className={`relative my-auto ml-1.5 rounded-[2px] px-2.5 py-2 overflow-hidden border backdrop-blur-[1px] ${innerPlateBg}`}
                      >
                        <p className="text-[10.5px] sm:text-[11px] font-medium leading-snug line-clamp-2 break-words">
                          {book.tagline}
                        </p>
                      </div>

                      {/* Bottom Edge Footer: Sub-metadata + OPEN Anchor on Active Cover */}
                      <div className="relative flex items-center justify-between gap-2 whitespace-nowrap font-mono text-[9.5px] tracking-[0.12em] uppercase pl-1.5">
                        <span className="text-gray-400">ARCHIVE EDITION</span>
                        {isActive ? (
                          <span className="text-blue-500 font-bold">OPEN →</span>
                        ) : (
                          <span className="text-gray-400">SELECT</span>
                        )}
                      </div>

                      <div
                        ref={(el) => {
                          coverShadeRefs.current[v] = el;
                        }}
                        aria-hidden="true"
                        className="absolute inset-0 bg-black pointer-events-none"
                      />
                    </div>

                    {/* 3. Book Back Cover */}
                    <div
                      style={{
                        width: `${d.toFixed(1)}px`,
                        height: `${H.toFixed(1)}px`,
                        top: `${(-H / 2).toFixed(1)}px`,
                        left: `${(-d / 2).toFixed(1)}px`,
                        transform: `rotateY(-90deg) translateZ(${(ws / 2).toFixed(1)}px)`,
                        backfaceVisibility: 'hidden',
                        backgroundColor: book.surfaceHex,
                        backgroundImage: PAPER_GRAIN_BG,
                      }}
                      className={`absolute rounded-[3px] border brightness-95 ${borderClass}`}
                    />

                    {/* 4. Book Fore-edge Pages */}
                    <div
                      style={{
                        width: `${(ws - pageInset * 2).toFixed(1)}px`,
                        height: `${(H - pageInset * 2).toFixed(1)}px`,
                        top: `${(-H / 2 + pageInset).toFixed(1)}px`,
                        left: `${(-ws / 2 + pageInset).toFixed(1)}px`,
                        transform: `rotateY(180deg) translateZ(${(d / 2 - 2).toFixed(1)}px)`,
                        backfaceVisibility: 'hidden',
                        backgroundImage:
                          'repeating-linear-gradient(90deg, #F4F3EF 0px, #F4F3EF 2px, #DCDAD3 2px, #DCDAD3 3px)',
                      }}
                      className="absolute border border-black/10"
                    />

                    {/* 5. Book Top Page Block */}
                    <div
                      style={{
                        width: `${(ws - pageInset * 2).toFixed(1)}px`,
                        height: `${pageDepth.toFixed(1)}px`,
                        top: `${(-pageDepth / 2).toFixed(1)}px`,
                        left: `${(-ws / 2 + pageInset).toFixed(1)}px`,
                        transform: `rotateX(90deg) translateZ(${(H / 2 - pageInset).toFixed(1)}px)`,
                        backfaceVisibility: 'hidden',
                        backgroundImage:
                          'repeating-linear-gradient(90deg, #F4F3EF 0px, #F4F3EF 2px, #DCDAD3 2px, #DCDAD3 3px)',
                      }}
                      className="absolute border border-black/10"
                    />

                    {/* 6. Book Bottom Page Block */}
                    <div
                      style={{
                        width: `${(ws - pageInset * 2).toFixed(1)}px`,
                        height: `${pageDepth.toFixed(1)}px`,
                        top: `${(-pageDepth / 2).toFixed(1)}px`,
                        left: `${(-ws / 2 + pageInset).toFixed(1)}px`,
                        transform: `rotateX(-90deg) translateZ(${(H / 2 - pageInset).toFixed(1)}px)`,
                        backfaceVisibility: 'hidden',
                        backgroundImage:
                          'repeating-linear-gradient(90deg, #ECEAE4 0px, #ECEAE4 2px, #D2CFC6 2px, #D2CFC6 3px)',
                      }}
                      className="absolute border border-black/10"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Caption + Left/Right Arrows */}
          <div className="relative flex flex-col items-center text-center mt-2 mb-8">
            <div className="relative w-full max-w-[600px] flex items-center justify-center">
              <button
                type="button"
                onClick={() => stepBy(-1)}
                disabled={activeDept === 0}
                aria-label="Previous department book"
                className="w-11 h-11 flex items-center justify-center text-[#141414] hover:text-blue-600 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-full"
              >
                <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
                  <path
                    d="M6 1L1 6l5 5M1 6h23"
                    stroke="currentColor"
                    strokeWidth="1.3"
                  />
                </svg>
              </button>

              <div className="flex-1 overflow-hidden px-4">
                <h3
                  key={activeBook.id}
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141414] leading-tight"
                >
                  {activeBook.name}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => stepBy(1)}
                disabled={activeDept === NUM_DEPTS - 1}
                aria-label="Next department book"
                className="w-11 h-11 flex items-center justify-center text-[#141414] hover:text-blue-600 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-full"
              >
                <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
                  <path
                    d="M18 1l5 5-5 5M23 6H0"
                    stroke="currentColor"
                    strokeWidth="1.3"
                  />
                </svg>
              </button>
            </div>

            <p className="font-mono text-[10px] font-semibold tracking-[0.2em] uppercase text-blue-600 mt-2">
              {activeBook.code} • {activeBook.members.length} MEMBERS
            </p>
            <div className="w-5 h-px bg-blue-500 my-2.5" />
            <p className="font-mono text-[11px] font-medium tracking-[0.06em] uppercase text-gray-500 max-w-md">
              {activeBook.tagline}
            </p>
            <button
              type="button"
              onClick={() => openDetailSheet(activeBook, activeDept)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#EDEDED] hover:bg-blue-600 hover:text-white text-[#141414] font-mono text-[11px] font-semibold uppercase tracking-[0.14em] px-4 py-2 border border-black/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Open {activeBook.name} Book →
            </button>
          </div>

          {/* Bounded Department Ruler */}
          <div className="relative max-w-3xl mx-auto h-10 px-2">
            <div className="relative w-full h-full">
              <div className="absolute left-0 right-0 top-3 h-px bg-black/15" />

              {/* Gliding Blue Dot */}
              <div
                ref={dotRef}
                aria-hidden="true"
                className="absolute top-3 -translate-x-1/2 -translate-y-1/2 w-[9px] h-[9px] rounded-full bg-blue-500 pointer-events-none"
              />

              <div className="relative flex justify-between items-start">
                {TEAM_BOOKS.map((book, idx) => {
                  const isSelected = idx === activeDept;
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => jumpToDept(idx)}
                      className="group flex flex-col items-center cursor-pointer pt-1.5 focus-visible:outline-none"
                    >
                      <span
                        className={`w-px transition-all ${
                          isSelected
                            ? 'h-3.5 bg-blue-500'
                            : 'h-2.5 bg-black/25 group-hover:bg-blue-500/60'
                        }`}
                      />
                      <span
                        className={`mt-1.5 font-mono text-[9.5px] tracking-wider uppercase transition-colors ${
                          isSelected
                            ? 'text-blue-600 font-semibold'
                            : 'text-gray-500 group-hover:text-[#141414]'
                        }`}
                      >
                        {book.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen Detail Book Sheet (clip-path grow + 6-page member viewer) */}
      {openBook && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-book-title"
          style={{
            clipPath: clipExpanded ? 'inset(0% 0% 0% 0% round 0px)' : clipInset,
            transition: 'clip-path 850ms cubic-bezier(.76,0,.18,1)',
          }}
          className="fixed inset-0 z-[100] bg-white text-[#141414] overflow-y-auto flex flex-col justify-between"
        >
          {/* Top Bar */}
          <div className="w-full px-6 sm:px-9 py-6 flex items-center justify-between border-b border-black/10">
            <button
              type="button"
              onClick={closeDetailSheet}
              className="inline-flex items-center gap-2 h-8 px-3 rounded-lg bg-[#EDEDED] border border-black/10 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#141414] hover:bg-[#141414] hover:text-[#f0f0ee] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Close
            </button>

            <div className="flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-600">
              <span>RUAS AI CLUB</span>
              <span className="w-6 h-px bg-blue-500" />
              <span>{openBook.code}</span>
            </div>
          </div>

          {/* Two-Column Detail Body */}
          {(() => {
            const member = openBook.members[pageIndex];
            return (
              <div className="max-w-6xl w-full mx-auto px-6 sm:px-14 py-10 flex-1 grid grid-cols-1 md:grid-cols-[1fr_360px] gap-10 items-center">
                {/* Left Column */}
                <div className="max-w-[520px] space-y-4">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-blue-600">
                    {openBook.name} • {member.role}
                  </p>
                  <h3
                    id="detail-book-title"
                    className="text-4xl sm:text-5xl font-bold tracking-tight text-[#141414] leading-[1.05]"
                  >
                    {member.name}
                  </h3>
                  <p className="font-mono text-xs text-gray-500 uppercase tracking-[0.12em]">
                    Page {pageIndex + 1} of {openBook.members.length} / {openBook.code}
                  </p>
                  <p className="text-[16px] leading-[1.6] text-gray-700 max-w-[44ch]">
                    {member.bio}
                  </p>

                  <div className="pt-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-gray-500 mb-2">
                      Key Projects
                    </p>
                    <ul className="flex flex-wrap gap-2">
                      {member.projects.map((proj) => (
                        <li
                          key={proj}
                          className="font-mono text-xs px-3 py-1.5 rounded-md border border-black/10 bg-[#EAEAE6] text-[#141414]"
                        >
                          {proj}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 flex items-center gap-3">
                    <a
                      href={member.linkedin}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-blue-500 text-blue-600 hover:bg-blue-600 hover:text-white font-mono text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors"
                    >
                      <Linkedin className="w-4 h-4" />
                      LinkedIn
                    </a>
                    <a
                      href={member.github}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-black/20 text-[#141414] hover:bg-[#141414] hover:text-[#f0f0ee] font-mono text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors"
                    >
                      <Github className="w-4 h-4" />
                      GitHub
                    </a>
                  </div>
                </div>

                {/* Right Column: Member Photo Placeholder with Clip Reveal */}
                <div className="flex justify-center">
                  <div
                    style={{
                      backgroundColor: openBook.surfaceHex,
                      color: openBook.inkHex,
                      backgroundImage: PAPER_GRAIN_BG,
                      clipPath: inkReady
                        ? 'circle(95% at 50% 50%)'
                        : 'circle(0% at 50% 50%)',
                      transition: 'clip-path 1100ms cubic-bezier(.2,.8,.2,1)',
                    }}
                    className={`w-full max-w-[330px] aspect-[4/5] rounded-[4px] p-5 flex flex-col justify-between shadow-xl border ${
                      openBook.isDark ? 'border-white/15' : 'border-black/15'
                    }`}
                  >
                    <div
                      style={{ color: openBook.mutedHex }}
                      className="flex items-center justify-between font-mono text-[10px] tracking-[0.16em] uppercase"
                    >
                      <span>{openBook.name}</span>
                      <span className="text-blue-500">{member.id.toUpperCase()}</span>
                    </div>

                    <div
                      className={`flex-1 my-4 rounded-[2px] flex flex-col items-center justify-center gap-3 border ${
                        openBook.isDark
                          ? 'bg-white/[0.04] border-white/10'
                          : 'bg-[#f0f0ee] border-black/10'
                      }`}
                    >
                      <div className="w-20 h-20 rounded-full border-2 border-blue-500 text-blue-500 flex items-center justify-center font-bold text-2xl bg-[#f0f0ee]">
                        {member.initials}
                      </div>
                      <div
                        style={{ color: openBook.mutedHex }}
                        className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest"
                      >
                        <User className="w-3.5 h-3.5" />
                        <span>Member Portrait</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.14em] uppercase">
                      <span>{member.name}</span>
                      <span style={{ color: openBook.mutedHex }}>RUAS AI</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Bottom 6-Page Controls */}
          <div className="w-full px-6 sm:px-9 py-5 border-t border-black/10 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
              disabled={pageIndex === 0}
              className="h-10 px-4 rounded-lg border border-black/20 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] hover:bg-[#141414] hover:text-[#f0f0ee] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              ← Prev
            </button>

            <span className="font-mono text-xs font-semibold tracking-[0.18em] text-blue-600">
              {pageIndex + 1} / {openBook.members.length}
            </span>

            <button
              type="button"
              onClick={() =>
                setPageIndex((p) =>
                  Math.min(openBook.members.length - 1, p + 1),
                )
              }
              disabled={pageIndex === openBook.members.length - 1}
              className="h-10 px-4 rounded-lg bg-blue-600 text-white font-mono text-[11px] font-semibold uppercase tracking-[0.14em] hover:bg-blue-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
