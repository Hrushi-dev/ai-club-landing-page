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
  Image as ImageIcon,
  Maximize2,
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

const BOOK_W = 144;
const BOOK_H = 204;
const BOOK_D = 24;
const PAGE_INSET = 4;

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
  const [shotIndex, setShotIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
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
  const lightboxRef = useRef(false);
  lightboxRef.current = lightboxOpen;

  // Reset gallery index whenever a different project is focused
  useEffect(() => {
    setShotIndex(0);
    setLightboxOpen(false);
  }, [focusedId]);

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
        if (lightboxRef.current) {
          setLightboxOpen(false);
        } else {
          setFocusedId(null);
        }
      } else if (
        !lightboxRef.current &&
        (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
      ) {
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
      { threshold: 0.03 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Main spring physics + superellipse digital-library orbit loop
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
        const stageW = stage ? stage.clientWidth : 1280;
        const stageH = stage ? stage.clientHeight : 780;
        const cx = stageW / 2;
        const cy = stageH / 2;
        const isSmall = stageW < 768;
        const baseBookScale = isSmall ? 0.72 : stageW < 1100 ? 0.88 : 1;

        // Wide ring that lets outer books gracefully kiss/extend near the viewport edges
        const rx = isSmall ? stageW * 0.42 : Math.min(stageW * 0.45, 620);
        const ry = isSmall ? stageH * 0.36 : Math.min(stageH * 0.39, 315);

        if (!reducedMotion && !focusedRef.current) {
          orbitPhaseRef.current += dt * 0.085;
        }

        const all = projectsRef.current;
        const matching = filteredRef.current;
        const matchSet = filteredSetRef.current;
        const activeFocus = focusedRef.current;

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
              scale: baseBookScale,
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
          let targetRotY = -18 + Math.sin(i * 1.7) * 6;
          let targetRotX = Math.cos(i * 1.3) * 4;
          let targetScale = baseBookScale;
          let targetCoverAngle = 0;
          let targetOpacity = 1;

          if (isFocused) {
            targetX = cx;
            targetY = cy;
            targetRotY = 0;
            targetRotX = 0;
            targetScale = baseBookScale * 1.1;
            targetCoverAngle = 0;
            targetOpacity = 0.08;
          } else if (activeFocus) {
            const mIdx = Math.max(0, matching.findIndex((m) => m.id === proj.id));
            const angle =
              orbitPhaseRef.current +
              (mIdx / Math.max(1, matching.length)) * Math.PI * 2;
            const [sx, sy] = superellipsePoint(angle, rx * 1.25, ry * 1.22);
            targetX = cx + sx;
            targetY = cy + sy;
            targetRotY = -18;
            targetScale = baseBookScale * 0.86;
            targetOpacity = isMatch ? 0.12 : 0;
          } else if (!isMatch) {
            targetX = body.x;
            targetY = stageH + 240;
            targetScale = baseBookScale * 0.85;
            targetOpacity = 0;
          } else {
            const mIdx = matching.findIndex((m) => m.id === proj.id);
            const angle =
              orbitPhaseRef.current +
              (mIdx / Math.max(1, matching.length)) * Math.PI * 2;
            const [sx, sy] = superellipsePoint(angle, rx, ry);
            const bob = reducedMotion
              ? 0
              : Math.sin(now * 0.0014 + i * 0.85) * 6;
            targetX = cx + sx;
            targetY = cy + sy + bob;

            // Subtle cursor parallax & repel
            if (pointerRef.current.inside && !isDragged) {
              const dx = targetX - pointerRef.current.x;
              const dy = targetY - pointerRef.current.y;
              const dist = Math.hypot(dx, dy);
              const repelR = 160;
              if (dist < repelR && dist > 1) {
                const push = (1 - dist / repelR) * 26;
                targetX += (dx / dist) * push;
                targetY += (dy / dist) * push;
              }
              const normX = (pointerRef.current.x - cx) / Math.max(1, stageW);
              const normY = (pointerRef.current.y - cy) / Math.max(1, stageH);
              targetRotY =
                -18 + Math.sin(i * 1.7) * 6 + normX * 12 - dx * 0.02;
              targetRotX =
                Math.cos(i * 1.3) * 4 - normY * 9 + dy * 0.015;
            }

            if (isHovered) {
              targetY -= 14;
              targetScale = baseBookScale * 1.09;
              targetCoverAngle = -22;
              targetRotY = -8;
            }
          }

          if (isDragged) {
            targetScale = baseBookScale * 1.1;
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
          el.style.pointerEvents =
            !activeFocus && body.opacity > 0.25 ? 'auto' : 'none';
          el.style.zIndex = isDragged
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
              Math.max(0, body.opacity * 0.28),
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

    if (tooltipRef.current && hoveredRef.current && !dragRef.current.id) {
      tooltipRef.current.style.left = `${x.toFixed(1)}px`;
      tooltipRef.current.style.top = `${Math.max(16, y - 46).toFixed(1)}px`;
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

  const focusedShots = focusedProject?.screenshots ?? [];

  return (
    <section
      id="projects"
      ref={sectionRef}
      aria-labelledby="projects-heading"
      className="relative w-full min-h-screen overflow-hidden bg-page-about text-[#f4efe8] border-t border-[#f4efe8]/12 py-14 sm:py-16 select-none"
    >
      {viewMode === 'grid' ? (
        <div className="max-w-7xl mx-auto px-5 sm:px-10">
          {/* Grid Header Controls */}
          <div className="flex flex-col items-center text-center gap-4 mb-12">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#ffb347]">
              04 / Project Exhibition
            </p>
            <h2
              id="projects-heading"
              className="text-3xl sm:text-5xl font-bold tracking-tight text-[#f4efe8] uppercase"
            >
              Built by RUAS AI Club
            </h2>
            <p className="text-sm sm:text-base text-[#f4efe8]/70 max-w-md">
              Student-led systems, models, and hardware.
            </p>

            {/* Search + Category Chips + Toggle */}
            <div className="flex flex-col items-center gap-3 w-full max-w-2xl mt-2">
              <div className="relative w-full max-w-md">
                <Search
                  className="w-4 h-4 text-[#f4efe8]/50 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search project title or creator… (press /)"
                  aria-label="Search club projects"
                  className="w-full rounded-full bg-[#0c0704]/85 border border-[#f4efe8]/18 pl-10 pr-4 py-2.5 text-sm text-[#f4efe8] placeholder:text-[#f4efe8]/40 focus:outline-none focus:ring-2 focus:ring-[#ffb347]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {PROJECT_CATEGORIES.map((cat) => {
                  const active = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(active ? null : cat)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#ffb347] text-[#0c0704] font-semibold'
                          : 'bg-[#0c0704]/85 text-[#f4efe8]/75 hover:text-[#ffb347] border border-[#f4efe8]/15'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setViewMode('orbit')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#ffb347] hover:brightness-105 text-[#0c0704] px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer"
                >
                  <Orbit className="w-3.5 h-3.5" />
                  Back to Library Orbit
                </button>
              </div>
            </div>
          </div>

          {/* Responsive 2-col / 4-col Project Grid */}
          {filteredProjects.length === 0 ? (
            <div className="rounded-2xl bg-[#0c0704]/85 border border-[#f4efe8]/15 p-12 text-center text-sm text-[#f4efe8]/65">
              No projects match your current filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredProjects.map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => setFocusedId(proj.id)}
                  className="group text-left rounded-2xl bg-[#0c0704]/85 border border-[#f4efe8]/15 p-4 flex flex-col justify-between gap-4 hover:border-[#ffb347]/70 hover:shadow-[0_14px_32px_rgba(0,0,0,0.45)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffb347]"
                >
                  <div
                    style={{
                      backgroundColor: proj.coverColor,
                      backgroundImage: proj.coverImage
                        ? `url(${proj.coverImage})`
                        : undefined,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                    className="relative aspect-[3/4] w-full rounded-lg p-4 flex flex-col justify-between text-[#f4efe8] overflow-hidden shadow-md border border-[#f4efe8]/15"
                  >
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#000]/75 via-[#000]/10 to-[#000]/25 pointer-events-none"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-[#000]/50 via-[#f4efe8]/15 to-transparent pointer-events-none"
                    />
                    <span className="relative font-mono text-[9.5px] uppercase tracking-widest text-[#ffb347] pl-1.5">
                      {proj.category}
                    </span>
                    <div className="relative pl-1.5">
                      <h3 className="text-base font-bold leading-snug break-words">
                        {proj.title}
                      </h3>
                      <p className="font-mono text-[10.5px] text-[#f4efe8]/75 mt-1">
                        {proj.creatorName}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs px-0.5">
                    <span className="font-mono text-[11px] text-[#f4efe8]/60 truncate">
                      {proj.branch}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#ffb347] group-hover:translate-x-0.5 transition-transform">
                      Inspect →
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Full-Bleed Digital Library 3D Superellipse Orbit */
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
          style={{ perspective: '2000px' }}
          className="relative w-full h-[780px] sm:h-[860px] lg:h-[90vh] min-h-[760px] overflow-hidden"
        >
          {/* Prominent Central Editorial Controls */}
          <div
            className={`relative z-20 h-full flex flex-col items-center justify-center text-center px-4 pointer-events-none transition-opacity duration-300 ${focusedId ? 'opacity-0' : 'opacity-100'
              }`}
          >
            <div className="max-w-xl w-full pointer-events-auto flex flex-col items-center gap-3.5 bg-[#0c0704]/90 backdrop-blur-md rounded-3xl px-6 py-7 sm:px-9 sm:py-8 border border-[#f4efe8]/15 shadow-[0_14px_48px_rgba(0,0,0,0.45)]">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#ffb347]">
                04 / Project Exhibition
              </p>
              <h2
                id="projects-heading"
                className="text-3xl sm:text-5xl font-bold tracking-tight text-[#f4efe8] uppercase leading-[1.02]"
              >
                Built by RUAS AI Club
              </h2>
              <p className="text-sm sm:text-base text-[#f4efe8]/70">
                Student-led systems, models, and hardware.
              </p>

              {/* Prominent Pill Search Bar */}
              <div className="relative w-full max-w-md mt-1">
                <Search
                  className="w-4 h-4 text-[#f4efe8]/50 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search project title or creator… (/)"
                  aria-label="Search club projects"
                  className="w-full rounded-full bg-[#000]/65 border border-[#f4efe8]/18 pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#f4efe8] placeholder:text-[#f4efe8]/40 focus:outline-none focus:ring-2 focus:ring-[#ffb347]"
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
                      onClick={() => setActiveCategory(active ? null : cat)}
                      className={`rounded-full px-3.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#ffb347] text-[#0c0704] font-semibold'
                          : 'bg-[#000]/55 text-[#f4efe8]/75 hover:text-[#ffb347] border border-[#f4efe8]/15'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Grid View Primary Action */}
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#ffb347] hover:brightness-105 text-[#0c0704] px-5 py-2 text-xs font-semibold shadow-xs transition-all cursor-pointer"
              >
                <Grid className="w-3.5 h-3.5" />
                Grid View
              </button>
            </div>
          </div>

          {/* Large Floating 3D Hardcover Project Books */}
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
              className="absolute top-0 left-0 cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffb347] rounded-[4px]"
            >
              {/* Soft Floor Shadow */}
              <div
                ref={(el) => {
                  shadowRefs.current[proj.id] = el;
                }}
                aria-hidden="true"
                style={{
                  width: `${BOOK_W + 32}px`,
                  height: '28px',
                  left: '-16px',
                  bottom: '-24px',
                  transform: 'rotateX(82deg)',
                  background:
                    'radial-gradient(50% 50% at 50% 50%, rgba(0,0,0,0.55), transparent 72%)',
                }}
                className="absolute pointer-events-none blur-[4px]"
              />

              {/* Inside Page */}
              <div
                style={{
                  width: `${BOOK_W - PAGE_INSET}px`,
                  height: `${BOOK_H - PAGE_INSET * 2}px`,
                  top: `${PAGE_INSET}px`,
                  left: '2px',
                  transform: `translateZ(${(BOOK_D / 2 - 2).toFixed(1)}px)`,
                  backfaceVisibility: 'hidden',
                }}
                className="absolute bg-[#f4efe8] text-[#0c0704] rounded-r-[3px] p-3 flex flex-col justify-between border border-[#0c0704]/15 pointer-events-none"
              >
                <span className="font-mono text-[8px] uppercase tracking-wider text-[#ffb347] bg-[#0c0704] px-1.5 py-0.5 rounded-[2px] self-start">
                  {proj.year} • {proj.branch}
                </span>
                <p className="text-[9.5px] leading-snug text-[#0c0704]/80 line-clamp-5">
                  {proj.summary}
                </p>
                <span className="font-mono text-[7.5px] uppercase text-[#0c0704]/55">
                  RUAS AI CLUB
                </span>
              </div>

              {/* Front Cover */}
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
                  backgroundImage: proj.coverImage
                    ? `url(${proj.coverImage})`
                    : undefined,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  boxShadow:
                    '0 22px 38px -18px rgba(0,0,0,0.55), 0 4px 12px -4px rgba(0,0,0,0.3)',
                }}
                className="absolute inset-0 rounded-r-[4px] rounded-l-[1px] p-3.5 flex flex-col justify-between text-[#f4efe8] border border-[#f4efe8]/15 overflow-hidden"
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-br from-[#f4efe8]/12 via-transparent to-[#000]/35 pointer-events-none"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-[#000]/50 via-[#f4efe8]/15 to-transparent pointer-events-none"
                />

                <span className="relative font-mono text-[8.5px] uppercase tracking-[0.14em] text-[#ffb347] pl-1.5 truncate">
                  {proj.category}
                </span>

                <div className="relative pl-1.5">
                  <h3 className="text-[14px] font-bold leading-tight break-words">
                    {proj.title}
                  </h3>
                </div>

                <div className="relative flex items-center justify-between font-mono text-[8.5px] text-[#f4efe8]/75 pl-1.5">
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
                className="absolute top-0 flex items-center justify-center border-y border-[#f4efe8]/12"
              >
                <span
                  style={{ writingMode: 'vertical-rl' }}
                  className="rotate-180 font-mono text-[8px] uppercase tracking-widest text-[#f4efe8]/75 truncate max-h-[160px]"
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
                className="absolute inset-0 rounded-[3px] border border-[#f4efe8]/12"
              />

              {/* Page Fore-Edge (Right) */}
              <div
                style={{
                  width: `${BOOK_D - 4}px`,
                  height: `${BOOK_H - PAGE_INSET * 2}px`,
                  top: `${PAGE_INSET}px`,
                  right: `${(-BOOK_D / 2 + 2).toFixed(1)}px`,
                  transform: 'rotateY(90deg)',
                  backgroundImage:
                    'repeating-linear-gradient(90deg, #f4efe8 0px, #f4efe8 2px, #d8cfc2 2px, #d8cfc2 3px)',
                }}
                className="absolute border border-[#0c0704]/20"
              />

              {/* Page Top */}
              <div
                style={{
                  width: `${BOOK_W - PAGE_INSET}px`,
                  height: `${BOOK_D - 4}px`,
                  top: `${(-BOOK_D / 2 + 2).toFixed(1)}px`,
                  left: '2px',
                  transform: 'rotateX(90deg)',
                  backgroundImage:
                    'repeating-linear-gradient(0deg, #f4efe8 0px, #f4efe8 2px, #d8cfc2 2px, #d8cfc2 3px)',
                }}
                className="absolute border border-[#0c0704]/20"
              />

              {/* Page Bottom */}
              <div
                style={{
                  width: `${BOOK_W - PAGE_INSET}px`,
                  height: `${BOOK_D - 4}px`,
                  bottom: `${(-BOOK_D / 2 + 2).toFixed(1)}px`,
                  left: '2px',
                  transform: 'rotateX(-90deg)',
                  backgroundImage:
                    'repeating-linear-gradient(0deg, #ede5d8 0px, #ede5d8 2px, #cfc5b5 2px, #cfc5b5 3px)',
                }}
                className="absolute border border-[#0c0704]/20"
              />
            </div>
          ))}

          {hoveredProject && !focusedId && !dragRef.current.id && (
            <div
              ref={tooltipRef}
              className="absolute -translate-x-1/2 z-50 pointer-events-none rounded-full bg-[#0c0704] border border-[#ffb347]/40 text-[#f4efe8] px-3.5 py-1.5 font-mono text-[11px] whitespace-nowrap shadow-lg"
            >
              {hoveredProject.title} · {hoveredProject.creatorName}
            </div>
          )}
        </div>
      )}

      {/* Project Detail & Multi-Screenshot Gallery Modal */}
      {focusedProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="focused-project-title"
          className="fixed inset-0 z-[100] bg-[#000]/70 backdrop-blur-[3px] flex items-center justify-center p-4 sm:p-8"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFocusedId(null);
          }}
        >
          <div className="relative w-full max-w-5xl bg-[#0c0704] text-[#f4efe8] border border-[#f4efe8]/15 rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto grid grid-cols-1 lg:grid-cols-[1.15fr_1fr]">
            <button
              type="button"
              onClick={() => setFocusedId(null)}
              aria-label="Close project detail view"
              className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-[#ffb347] hover:brightness-105 flex items-center justify-center text-[#0c0704] transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="bg-[#000]/55 p-6 sm:p-8 flex flex-col justify-between gap-5 border-b lg:border-b-0 lg:border-r border-[#f4efe8]/12">
              {focusedShots.length > 0 ? (
                <>
                  <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#0c0704] border border-[#f4efe8]/15 shadow-md">
                    <img
                      src={focusedShots[shotIndex]}
                      alt={`${focusedProject.title} screenshot ${shotIndex + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      aria-label="View full-resolution screenshot"
                      className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-[#ffb347] hover:brightness-105 text-[#0c0704] px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider cursor-pointer"
                    >
                      <Maximize2 className="w-3 h-3" />
                      Full Resolution
                    </button>

                    {focusedShots.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setShotIndex(
                              (shotIndex - 1 + focusedShots.length) %
                              focusedShots.length,
                            )
                          }
                          aria-label="Previous screenshot"
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#ffb347] hover:brightness-105 text-[#0c0704] flex items-center justify-center shadow cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setShotIndex((shotIndex + 1) % focusedShots.length)
                          }
                          aria-label="Next screenshot"
                          className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#ffb347] hover:brightness-105 text-[#0c0704] flex items-center justify-center shadow cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>

                  {focusedShots.length > 1 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {focusedShots.map((src, idx) => (
                        <button
                          key={`${src}-${idx}`}
                          type="button"
                          onClick={() => setShotIndex(idx)}
                          className={`relative w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                            idx === shotIndex
                              ? 'border-[#ffb347]'
                              : 'border-transparent opacity-70 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={src}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4 gap-6">
                  <div
                    style={{
                      backgroundColor: focusedProject.coverColor,
                      backgroundImage: focusedProject.coverImage
                        ? `url(${focusedProject.coverImage})`
                        : undefined,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                    className="relative w-44 aspect-[3/4] rounded-r-lg rounded-l-[2px] p-4 flex flex-col justify-between text-[#f4efe8] text-left shadow-xl border border-[#f4efe8]/15"
                  >
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-[#000]/50 via-[#f4efe8]/15 to-transparent"
                    />
                    <span className="relative font-mono text-[9px] uppercase tracking-widest text-[#ffb347] pl-1.5">
                      {focusedProject.category}
                    </span>
                    <div className="relative pl-1.5">
                      <p className="font-display text-lg font-bold leading-snug">
                        {focusedProject.title}
                      </p>
                      <p className="font-mono text-[10px] text-[#f4efe8]/75 mt-1">
                        {focusedProject.creatorName}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 max-w-xs">
                    <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-[#f4efe8]/65">
                      <ImageIcon className="w-3.5 h-3.5 text-[#ffb347]" aria-hidden="true" />
                      No Screenshots Uploaded Yet
                    </div>
                    <p className="text-xs text-[#f4efe8]/60 leading-relaxed">
                      Project screenshots and demo videos added through the project portal will display in this gallery.
                    </p>
                  </div>
                </div>
              )}

              {focusedProject.videoUrl && (
                <div className="pt-2 border-t border-[#f4efe8]/12">
                  <a
                    href={focusedProject.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#ffb347] hover:underline"
                  >
                    Watch Project Demo Video →
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>

            <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#ffb347] pr-8">
                  {focusedProject.category} • {focusedProject.year}
                </p>

                <h3
                  id="focused-project-title"
                  className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f4efe8] leading-[1.08]"
                >
                  {focusedProject.title}
                </h3>

                <p className="font-mono text-xs text-[#f4efe8]/65">
                  <span className="font-semibold text-[#f4efe8]">
                    {focusedProject.creatorName}
                  </span>{' '}
                  · {focusedProject.branch}
                </p>

                <p className="text-sm sm:text-base text-[#f4efe8]/75 leading-relaxed pt-1">
                  {focusedProject.summary}
                </p>

                {focusedProject.technologies &&
                  focusedProject.technologies.length > 0 && (
                    <div className="pt-2">
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#f4efe8]/55 mb-2">
                        Technologies
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {focusedProject.technologies.map((tech) => (
                          <span
                            key={tech}
                            className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-[#000]/60 text-[#f4efe8] border border-[#f4efe8]/15"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
              </div>

              <div className="pt-5 border-t border-[#f4efe8]/12 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href={focusedProject.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#ffb347] hover:brightness-105 text-[#0c0704] text-xs font-semibold px-5 py-2.5 transition-all"
                  >
                    View on GitHub
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  {focusedProject.demoUrl && (
                    <a
                      href={focusedProject.demoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-[#000]/65 hover:border-[#ffb347] hover:text-[#ffb347] text-[#f4efe8] border border-[#f4efe8]/20 text-xs font-medium px-4 py-2.5 transition-colors"
                    >
                      Live Demo
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => cycleFocused(-1)}
                    aria-label="Previous project"
                    className="w-9 h-9 rounded-full bg-[#000]/65 hover:bg-[#ffb347] hover:text-[#0c0704] border border-[#f4efe8]/20 flex items-center justify-center text-[#f4efe8] cursor-pointer transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => cycleFocused(1)}
                    aria-label="Next project"
                    className="w-9 h-9 rounded-full bg-[#000]/65 hover:bg-[#ffb347] hover:text-[#0c0704] border border-[#f4efe8]/20 flex items-center justify-center text-[#f4efe8] cursor-pointer transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {lightboxOpen && focusedShots[shotIndex] && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Full-resolution project screenshot"
              className="fixed inset-0 z-[120] bg-[#000]/92 flex items-center justify-center p-4 sm:p-10"
              onClick={(e) => {
                if (e.target === e.currentTarget) setLightboxOpen(false);
              }}
            >
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close lightbox"
                className="absolute top-5 right-5 w-10 h-10 rounded-full bg-[#ffb347] hover:brightness-105 text-[#0c0704] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={focusedShots[shotIndex]}
                alt={`${focusedProject.title} full resolution`}
                className="max-h-[88vh] max-w-full rounded-xl object-contain"
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
