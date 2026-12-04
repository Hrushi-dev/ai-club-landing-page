import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Grid,
  Orbit,
  Search,
  X,
} from 'lucide-react';
import {
  PROJECT_CATEGORIES,
  type ClubProject,
  type ProjectCategory,
} from '../data/projects';

interface ProjectExhibitionSectionProps {
  projects: ClubProject[];
}

interface BookBodyState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotY: number;
  rotX: number;
  scale: number;
  coverAngle: number;
  opacity: number;
}

const BOOK_W = 104;
const BOOK_H = 148;
const BOOK_D = 18;
const PAGE_INSET = 3;

function superellipsePoint(angle: number, rx: number, ry: number): [number, number] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const exp = 2 / 3.4;
  const x = Math.sign(cos) * Math.pow(Math.abs(cos), exp) * rx;
  const y = Math.sign(sin) * Math.pow(Math.abs(sin), exp) * ry;
  return [x, y];
}

export function ProjectExhibitionSection({
  projects,
}: ProjectExhibitionSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<ProjectCategory | null>(
    null,
  );
  const [viewMode, setViewMode] = useState<'orbit' | 'grid'>('orbit');
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const bookRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const coverRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const shadowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const bodiesRef = useRef<Record<string, BookBodyState>>({});
  const isVisibleRef = useRef(true);
  const orbitPhaseRef = useRef(0);
  const pointerRef = useRef({ x: -9999, y: -9999, inside: false });
  const dragRef = useRef<{
    id: string | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  }>({
    id: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    offsetX: 0,
    offsetY: 0,
    moved: false,
  });

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (activeCategory && p.category !== activeCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.creatorName.toLowerCase().includes(q) ||
        p.branch.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [projects, searchQuery, activeCategory]);

  const filteredSet = useMemo(
    () => new Set(filteredProjects.map((p) => p.id)),
    [filteredProjects],
  );

  const focusedProject = useMemo(
    () => projects.find((p) => p.id === focusedId) ?? null,
    [projects, focusedId],
  );

  const focusedRef = useRef<string | null>(null);
  focusedRef.current = focusedId;
  const hoveredRef = useRef<string | null>(null);
  hoveredRef.current = hoveredId;
  const viewModeRef = useRef<'orbit' | 'grid'>('orbit');
  viewModeRef.current = viewMode;
  const projectsRef = useRef<ClubProject[]>(projects);
  projectsRef.current = projects;
  const filteredRef = useRef<ClubProject[]>(filteredProjects);
  filteredRef.current = filteredProjects;
  const filteredSetRef = useRef<Set<string>>(filteredSet);
  filteredSetRef.current = filteredSet;

  // '/' shortcut focuses search; Esc / ArrowLeft / ArrowRight navigate Focus View
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if (e.key === '/' && !isTyping && !focusedRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (!focusedRef.current) return;

      if (e.key === 'Escape') {
        setFocusedId(null);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const list =
          filteredRef.current.length > 0
            ? filteredRef.current
            : projectsRef.current;
        const idx = list.findIndex((p) => p.id === focusedRef.current);
        if (idx === -1) return;
        const nextIdx =
          e.key === 'ArrowRight'
            ? (idx + 1) % list.length
            : (idx - 1 + list.length) % list.length;
        setFocusedId(list[nextIdx].id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Pause RAF physics when #projects is scrolled off-screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        isVisibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Main spring physics + superellipse orbit loop
  useEffect(() => {
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    let lastTime = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (isVisibleRef.current && viewModeRef.current === 'orbit') {
        const stage = stageRef.current;
        const stageW = stage ? stage.clientWidth : 1080;
        const stageH = stage ? stage.clientHeight : 660;
        const cx = stageW / 2;
        const cy = stageH / 2;
        const rx = Math.min(stageW * 0.4, 460);
        const ry = Math.min(stageH * 0.37, 255);

        if (!reducedMotion && !focusedRef.current) {
          orbitPhaseRef.current += dt * 0.095;
        }

        const all = projectsRef.current;
        const matching = filteredRef.current;
        const matchSet = filteredSetRef.current;
        const activeFocus = focusedRef.current;
        const isSmall = stageW < 768;

        for (let i = 0; i < all.length; i++) {
          const proj = all[i];
          const el = bookRefs.current[proj.id];
          if (!el) continue;

          if (!bodiesRef.current[proj.id]) {
            const initAngle = (i / Math.max(1, all.length)) * Math.PI * 2;
            const [sx, sy] = superellipsePoint(initAngle, rx, ry);
            bodiesRef.current[proj.id] = {
              x: cx + sx,
              y: cy + sy,
              vx: 0,
              vy: 0,
              rotY: -18,
              rotX: 0,
              scale: 1,
              coverAngle: 0,
              opacity: 1,
            };
          }

          const body = bodiesRef.current[proj.id];
          const isMatch = matchSet.has(proj.id);
          const isFocused = activeFocus === proj.id;
          const isHovered = hoveredRef.current === proj.id && !activeFocus;
          const isDragged = dragRef.current.id === proj.id;

          let targetX = body.x;
          let targetY = body.y;
          let targetRotY = -16;
          let targetRotX = 0;
          let targetScale = 1;
          let targetCoverAngle = 0;
          let targetOpacity = 1;

          if (isFocused) {
            targetX = isSmall ? cx : Math.max(150, stageW * 0.28);
            targetY = isSmall ? Math.max(150, stageH * 0.24) : cy + 8;
            targetRotY = 10;
            targetRotX = -4;
            targetScale = isSmall ? 1.28 : 1.58;
            targetCoverAngle = -150;
            targetOpacity = 1;
          } else if (activeFocus) {
            // Push non-focused books outward and fade
            const mIdx = Math.max(0, matching.findIndex((m) => m.id === proj.id));
            const angle =
              orbitPhaseRef.current +
              (mIdx / Math.max(1, matching.length)) * Math.PI * 2;
            const [sx, sy] = superellipsePoint(angle, rx * 1.28, ry * 1.25);
            targetX = cx + sx;
            targetY = cy + sy;
            targetRotY = -18;
            targetScale = 0.88;
            targetOpacity = isMatch ? 0.14 : 0;
          } else if (!isMatch) {
            // Drop non-matching books off the bottom
            targetX = body.x;
            targetY = stageH + 220;
            targetScale = 0.85;
            targetOpacity = 0;
          } else {
            const mIdx = matching.findIndex((m) => m.id === proj.id);
            const angle =
              orbitPhaseRef.current +
              (mIdx / Math.max(1, matching.length)) * Math.PI * 2;
            const [sx, sy] = superellipsePoint(angle, rx, ry);
            const bob = reducedMotion
              ? 0
              : Math.sin(now * 0.0016 + i * 0.85) * 5;
            targetX = cx + sx;
            targetY = cy + sy + bob;

            // Subtle cursor repel & tilt
            if (pointerRef.current.inside && !isDragged) {
              const dx = targetX - pointerRef.current.x;
              const dy = targetY - pointerRef.current.y;
              const dist = Math.hypot(dx, dy);
              const repelR = 140;
              if (dist < repelR && dist > 1) {
                const push = (1 - dist / repelR) * 24;
                targetX += (dx / dist) * push;
                targetY += (dy / dist) * push;
              }
              targetRotY = -16 + Math.max(-10, Math.min(10, -dx * 0.03));
              targetRotX = Math.max(-8, Math.min(8, dy * 0.025));
            }

            if (isHovered) {
              targetY -= 12;
              targetScale = 1.08;
              targetCoverAngle = -20;
              targetRotY = -8;
            }
          }

          if (isDragged) {
            targetScale = 1.1;
            targetRotY = Math.max(-28, Math.min(28, body.vx * 0.03));
            targetRotX = Math.max(-18, Math.min(18, -body.vy * 0.025));
            body.opacity += (1 - body.opacity) * 0.25;
          } else {
            const k = reducedMotion ? 1 : isFocused ? 0.14 : 0.095;
            const damp = 0.82;
            const ax = (targetX - body.x) * k * 14;
            const ay = (targetY - body.y) * k * 14;
            body.vx = (body.vx + ax * dt * 6) * damp;
            body.vy = (body.vy + ay * dt * 6) * damp;
            body.x += (targetX - body.x) * k + body.vx * dt * 4;
            body.y += (targetY - body.y) * k + body.vy * dt * 4;
            body.opacity += (targetOpacity - body.opacity) * 0.14;
          }

          const rotEase = reducedMotion ? 1 : 0.14;
          body.rotY += (targetRotY - body.rotY) * rotEase;
          body.rotX += (targetRotX - body.rotX) * rotEase;
          body.scale += (targetScale - body.scale) * rotEase;
          body.coverAngle += (targetCoverAngle - body.coverAngle) * rotEase;

          el.style.transform = `translate3d(${(body.x - BOOK_W / 2).toFixed(1)}px, ${(body.y - BOOK_H / 2).toFixed(1)}px, 0px) scale(${body.scale.toFixed(3)}) rotateX(${body.rotX.toFixed(2)}deg) rotateY(${body.rotY.toFixed(2)}deg)`;
          el.style.opacity = body.opacity.toFixed(3);
          el.style.pointerEvents = body.opacity > 0.25 ? 'auto' : 'none';
          el.style.zIndex = isFocused
            ? '60'
            : isDragged
              ? '50'
              : isHovered
                ? '40'
                : String(10 + Math.round(body.y * 0.02));

          const coverEl = coverRefs.current[proj.id];
          if (coverEl) {
            coverEl.style.transform = `translateZ(${(BOOK_D / 2).toFixed(1)}px) rotateY(${body.coverAngle.toFixed(2)}deg)`;
          }

          const shadowEl = shadowRefs.current[proj.id];
          if (shadowEl) {
            shadowEl.style.opacity = String(
              Math.max(0, body.opacity * (isFocused ? 0.35 : 0.22)),
            );
          }
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointerRef.current = { x, y, inside: true };

    if (hoveredId) {
      setTooltipPos({ x, y });
    }

    const activeId = dragRef.current.id;
    if (!activeId) return;

    const dist = Math.hypot(
      e.clientX - dragRef.current.startX,
      e.clientY - dragRef.current.startY,
    );
    if (dist >= 6) {
      dragRef.current.moved = true;
    }

    const body = bodiesRef.current[activeId];
    if (body) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      body.x = x - dragRef.current.offsetX;
      body.y = y - dragRef.current.offsetY;
      body.vx = dx * 18;
      body.vy = dy * 18;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    }
  };

  const handleStagePointerUp = () => {
    const activeId = dragRef.current.id;
    if (!activeId) return;
    if (!dragRef.current.moved) {
      setFocusedId(activeId);
    }
    dragRef.current.id = null;
  };

  const handleBookPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    proj: ClubProject,
  ) => {
    if (focusedId) return;
    e.stopPropagation();
    const rect = stageRef.current?.getBoundingClientRect();
    const body = bodiesRef.current[proj.id];
    const px = rect ? e.clientX - rect.left : 0;
    const py = rect ? e.clientY - rect.top : 0;
    dragRef.current = {
      id: proj.id,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      offsetX: body ? px - body.x : 0,
      offsetY: body ? py - body.y : 0,
      moved: false,
    };
  };

  const cycleFocused = (delta: number) => {
    if (!focusedId) return;
    const list = filteredProjects.length > 0 ? filteredProjects : projects;
    const idx = list.findIndex((p) => p.id === focusedId);
    if (idx === -1) return;
    const nextIdx = (idx + delta + list.length) % list.length;
    setFocusedId(list[nextIdx].id);
  };

  const hoveredProject = hoveredId
    ? projects.find((p) => p.id === hoveredId)
    : null;

  return (
    <section
      id="projects"
      ref={sectionRef}
      aria-labelledby="projects-heading"
      className="relative min-h-screen overflow-hidden bg-[#f0f0ee] py-16 sm:py-20 px-4 sm:px-8 select-none"
    >
      <div className="max-w-6xl mx-auto">
        {viewMode === 'grid' ? (
          <>
            {/* Grid Header Controls */}
            <div className="flex flex-col items-center text-center gap-4 mb-12">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-500">
                04 / Project Exhibition
              </p>
              <h2
                id="projects-heading"
                className="text-3xl sm:text-5xl font-bold tracking-tight text-[#141414]"
              >
                Built by RUAS AI Club.
              </h2>
              <p className="text-sm sm:text-base text-gray-500 max-w-md">
                Student-led systems, models, and hardware.
              </p>

              {/* Search + Category Chips + Toggle */}
              <div className="flex flex-col items-center gap-3 w-full max-w-2xl mt-2">
                <div className="relative w-full max-w-md">
                  <Search
                    className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title, creator, branch… (press /)"
                    aria-label="Search club projects"
                    className="w-full rounded-full bg-[#EDEDED] border border-black/10 pl-10 pr-4 py-2.5 text-sm text-[#141414] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {PROJECT_CATEGORIES.map((cat) => {
                    const active = activeCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          setActiveCategory(active ? null : cat)
                        }
                        className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#141414] text-white'
                            : 'bg-[#EDEDED] text-gray-700 hover:bg-gray-200 border border-black/5'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setViewMode('orbit')}
                    className="inline-flex items-center gap-1.5 rounded-full bg-blue-500 hover:bg-blue-600 text-white px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                  >
                    <Orbit className="w-3.5 h-3.5" />
                    Back to Orbit
                  </button>
                </div>
              </div>
            </div>

            {/* Responsive 2-col / 4-col Project Grid */}
            {filteredProjects.length === 0 ? (
              <div className="rounded-2xl bg-[#EDEDED] border border-black/5 p-10 text-center text-sm text-gray-500">
                No projects match your current filter.
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
                {filteredProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      setViewMode('orbit');
                      setFocusedId(proj.id);
                    }}
                    className="group text-left rounded-2xl bg-[#EDEDED] border border-black/8 p-4 flex flex-col justify-between gap-4 hover:border-blue-500/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <div
                      style={{ backgroundColor: proj.coverColor }}
                      className="relative aspect-[3/4] w-full rounded-md p-3.5 flex flex-col justify-between text-white overflow-hidden shadow-md border border-black/15"
                    >
                      <div
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/45 via-white/10 to-transparent"
                      />
                      <span className="font-mono text-[9px] uppercase tracking-widest text-blue-400 pl-1">
                        {proj.category}
                      </span>
                      <div className="pl-1">
                        <h3 className="text-sm sm:text-base font-bold leading-snug break-words">
                          {proj.title}
                        </h3>
                        <p className="font-mono text-[10px] text-gray-300 mt-1">
                          {proj.creatorName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[11px] text-gray-500 truncate">
                        {proj.branch}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-blue-500 group-hover:translate-x-0.5 transition-transform">
                        Open →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          /* 3D Superellipse Book-Orbit Stage */
          <div
            ref={stageRef}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerLeave={() => {
              pointerRef.current.inside = false;
              setHoveredId(null);
              if (dragRef.current.id) {
                dragRef.current.id = null;
              }
            }}
            style={{ perspective: '1900px' }}
            className="relative w-full h-[760px] sm:h-[780px] rounded-3xl overflow-hidden"
          >
            {/* Center Controls (Protected safe zone inside the superellipse ring) */}
            <div
              className={`relative z-20 h-full flex flex-col items-center justify-center text-center px-4 pointer-events-none transition-opacity duration-300 ${
                focusedId ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <div className="max-w-lg w-full pointer-events-auto flex flex-col items-center gap-3 bg-[#f0f0ee]/85 backdrop-blur-xs rounded-3xl p-5 sm:p-7 border border-black/5">
                <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.2em] text-blue-500">
                  04 / Project Exhibition
                </p>
                <h2
                  id="projects-heading"
                  className="text-2xl sm:text-4xl font-bold tracking-tight text-[#141414]"
                >
                  Built by RUAS AI Club.
                </h2>
                <p className="text-xs sm:text-sm text-gray-500">
                  Student-led systems, models, and hardware.
                </p>

                {/* Pill Search Bar */}
                <div className="relative w-full max-w-sm mt-1">
                  <Search
                    className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title, creator, branch… (/)"
                    aria-label="Search club projects"
                    className="w-full rounded-full bg-[#EDEDED] border border-black/10 pl-9 pr-4 py-2 text-xs sm:text-sm text-[#141414] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* 4 Category Filter Chips */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {PROJECT_CATEGORIES.map((cat) => {
                    const active = activeCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          setActiveCategory(active ? null : cat)
                        }
                        className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#141414] text-white'
                            : 'bg-[#EDEDED] text-gray-700 hover:bg-gray-200 border border-black/5'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                {/* View Grid Primary Pill */}
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-blue-500 hover:bg-blue-600 text-white px-4 py-1.5 text-xs font-medium shadow-xs transition-colors cursor-pointer"
                >
                  <Grid className="w-3.5 h-3.5" />
                  View Grid
                </button>
              </div>
            </div>

            {/* 12+ CSS-3D Hardcover Project Books */}
            {projects.map((proj) => (
              <div
                key={proj.id}
                ref={(el) => {
                  bookRefs.current[proj.id] = el;
                }}
                role="button"
                tabIndex={filteredSet.has(proj.id) ? 0 : -1}
                aria-label={`${proj.title} by ${proj.creatorName}`}
                onPointerDown={(e) => handleBookPointerDown(e, proj)}
                onPointerEnter={() => {
                  if (!focusedId) setHoveredId(proj.id);
                }}
                onPointerLeave={() => {
                  if (hoveredId === proj.id) setHoveredId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFocusedId(proj.id);
                  }
                }}
                style={{
                  width: `${BOOK_W}px`,
                  height: `${BOOK_H}px`,
                  transformStyle: 'preserve-3d',
                }}
                className="absolute top-0 left-0 cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-[3px]"
              >
                {/* Blurred Floor Shadow */}
                <div
                  ref={(el) => {
                    shadowRefs.current[proj.id] = el;
                  }}
                  aria-hidden="true"
                  style={{
                    width: `${BOOK_W + 24}px`,
                    height: '22px',
                    left: '-12px',
                    bottom: '-18px',
                    transform: 'rotateX(82deg)',
                    background:
                      'radial-gradient(50% 50% at 50% 50%, rgba(20,20,20,0.45), transparent 72%)',
                  }}
                  className="absolute pointer-events-none blur-[3px]"
                />

                {/* Inside Page (revealed when front cover swings open -150deg in Focus View) */}
                <div
                  style={{
                    width: `${BOOK_W - PAGE_INSET}px`,
                    height: `${BOOK_H - PAGE_INSET * 2}px`,
                    top: `${PAGE_INSET}px`,
                    left: '2px',
                    transform: `translateZ(${(BOOK_D / 2 - 2).toFixed(1)}px)`,
                    backfaceVisibility: 'hidden',
                  }}
                  className="absolute bg-[#F7F5EE] text-[#141414] rounded-r-[2px] p-2.5 flex flex-col justify-between border border-black/10 pointer-events-none"
                >
                  <span className="font-mono text-[6.5px] uppercase tracking-wider text-blue-500">
                    {proj.year} • {proj.branch}
                  </span>
                  <p className="text-[7.5px] leading-snug text-gray-600 line-clamp-5">
                    {proj.summary}
                  </p>
                  <span className="font-mono text-[6.5px] uppercase text-gray-400">
                    RUAS AI CLUB
                  </span>
                </div>

                {/* Front Cover (hinged on left spine edge so it swings open cleanly) */}
                <div
                  ref={(el) => {
                    coverRefs.current[proj.id] = el;
                  }}
                  style={{
                    width: `${BOOK_W}px`,
                    height: `${BOOK_H}px`,
                    transformOrigin: '0% 50%',
                    transform: `translateZ(${(BOOK_D / 2).toFixed(1)}px)`,
                    backfaceVisibility: 'hidden',
                    backgroundColor: proj.coverColor,
                  }}
                  className="absolute inset-0 rounded-r-[3px] rounded-l-[1px] p-2.5 flex flex-col justify-between text-white border border-white/10 shadow-lg overflow-hidden"
                >
                  {/* Spine Hinge Crease */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/45 via-white/15 to-transparent pointer-events-none"
                  />
                  {/* Specular Sheen */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-br from-white/12 via-transparent to-black/25 pointer-events-none"
                  />

                  <span className="relative font-mono text-[7px] uppercase tracking-[0.12em] text-blue-400 pl-1.5 truncate">
                    {proj.category}
                  </span>

                  <div className="relative pl-1.5">
                    <h3 className="text-[11px] font-bold leading-tight break-words">
                      {proj.title}
                    </h3>
                  </div>

                  <div className="relative flex items-center justify-between font-mono text-[7px] text-gray-300 pl-1.5">
                    <span className="truncate">{proj.creatorName}</span>
                    <span>{proj.year}</span>
                  </div>
                </div>

                {/* Spine (Left Edge) */}
                <div
                  style={{
                    width: `${BOOK_D}px`,
                    height: `${BOOK_H}px`,
                    left: `${(-BOOK_D / 2).toFixed(1)}px`,
                    transform: 'rotateY(-90deg)',
                    backfaceVisibility: 'hidden',
                    backgroundColor: proj.spineColor,
                  }}
                  className="absolute top-0 flex items-center justify-center border-y border-white/10"
                >
                  <span
                    style={{ writingMode: 'vertical-rl' }}
                    className="rotate-180 font-mono text-[6.5px] uppercase tracking-widest text-white/75 truncate max-h-[120px]"
                  >
                    {proj.title}
                  </span>
                </div>

                {/* Back Cover */}
                <div
                  style={{
                    width: `${BOOK_W}px`,
                    height: `${BOOK_H}px`,
                    transform: `rotateY(180deg) translateZ(${(BOOK_D / 2).toFixed(1)}px)`,
                    backfaceVisibility: 'hidden',
                    backgroundColor: proj.spineColor,
                  }}
                  className="absolute inset-0 rounded-[2px] border border-white/10"
                />

                {/* Cream Page Fore-Edge (Right) */}
                <div
                  style={{
                    width: `${BOOK_D - 4}px`,
                    height: `${BOOK_H - PAGE_INSET * 2}px`,
                    top: `${PAGE_INSET}px`,
                    right: `${(-BOOK_D / 2 + 2).toFixed(1)}px`,
                    transform: 'rotateY(90deg)',
                    backgroundImage:
                      'repeating-linear-gradient(90deg, #F6F3EA 0px, #F6F3EA 2px, #DCD6C6 2px, #DCD6C6 3px)',
                  }}
                  className="absolute border border-black/10"
                />

                {/* Cream Page Top */}
                <div
                  style={{
                    width: `${BOOK_W - PAGE_INSET}px`,
                    height: `${BOOK_D - 4}px`,
                    top: `${(-BOOK_D / 2 + 2).toFixed(1)}px`,
                    left: '2px',
                    transform: 'rotateX(90deg)',
                    backgroundImage:
                      'repeating-linear-gradient(0deg, #F6F3EA 0px, #F6F3EA 2px, #DCD6C6 2px, #DCD6C6 3px)',
                  }}
                  className="absolute border border-black/10"
                />

                {/* Cream Page Bottom */}
                <div
                  style={{
                    width: `${BOOK_W - PAGE_INSET}px`,
                    height: `${BOOK_D - 4}px`,
                    bottom: `${(-BOOK_D / 2 + 2).toFixed(1)}px`,
                    left: '2px',
                    transform: 'rotateX(-90deg)',
                    backgroundImage:
                      'repeating-linear-gradient(0deg, #EDE9DC 0px, #EDE9DC 2px, #D2CCB9 2px, #D2CCB9 3px)',
                  }}
                  className="absolute border border-black/10"
                />
              </div>
            ))}

            {/* Hover Tooltip */}
            {hoveredProject && !focusedId && !dragRef.current.id && (
              <div
                style={{
                  left: `${tooltipPos.x}px`,
                  top: `${Math.max(16, tooltipPos.y - 44)}px`,
                }}
                className="absolute -translate-x-1/2 z-50 pointer-events-none rounded-full bg-[#141414] text-white px-3 py-1 font-mono text-[10.5px] whitespace-nowrap shadow-md"
              >
                {hoveredProject.title} · {hoveredProject.creatorName}
              </div>
            )}

            {/* Focus View Backdrop + Right-Side Details Panel */}
            {focusedProject && (
              <>
                <div
                  onClick={() => setFocusedId(null)}
                  className="absolute inset-0 z-30 bg-[#f0f0ee]/60 backdrop-blur-[2px]"
                />

                {/* Top-Left Close Button */}
                <button
                  type="button"
                  onClick={() => setFocusedId(null)}
                  aria-label="Close project focus view"
                  className="absolute top-5 left-5 z-50 w-10 h-10 rounded-full bg-[#EDEDED] hover:bg-[#141414] hover:text-white text-[#141414] border border-black/10 flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>

                {/* Right-Side Detail Panel */}
                <div className="absolute right-4 sm:right-10 bottom-6 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 z-50 w-[calc(100%-2rem)] sm:w-[390px] bg-[#EDEDED]/95 border border-black/10 rounded-3xl p-6 sm:p-7 shadow-xl text-left">
                  <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-blue-500">
                    {focusedProject.category} • {focusedProject.year}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141414] mt-1.5 leading-tight">
                    {focusedProject.title}
                  </h3>
                  <p className="font-mono text-xs text-gray-600 mt-2">
                    <span className="font-semibold text-[#141414]">
                      {focusedProject.creatorName}
                    </span>{' '}
                    · {focusedProject.branch}
                  </p>
                  <p className="text-sm text-gray-600 leading-relaxed mt-4">
                    {focusedProject.summary}
                  </p>

                  <div className="mt-6 flex items-center justify-between gap-3">
                    <a
                      href={focusedProject.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#141414] hover:bg-blue-600 text-white text-xs font-medium px-4 py-2.5 transition-colors"
                    >
                      View on GitHub →
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => cycleFocused(-1)}
                        aria-label="Previous project"
                        className="w-9 h-9 rounded-full bg-white hover:bg-gray-200 border border-black/10 flex items-center justify-center text-[#141414] cursor-pointer transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => cycleFocused(1)}
                        aria-label="Next project"
                        className="w-9 h-9 rounded-full bg-white hover:bg-gray-200 border border-black/10 flex items-center justify-center text-[#141414] cursor-pointer transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
