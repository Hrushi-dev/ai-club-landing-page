import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, RotateCcw } from 'lucide-react';
import {
  AI_CLUB_LOGO,
  RAMAIAH_LOGO,
  type AsciiLogoGrid,
} from '../data/ascii-logos';
import { CLUB_LEADERSHIP, TEAM_BOOKS } from '../data/team';
import { DOMAINS } from '../data/club';
import { CursorTrail } from './CursorTrail';
import { NeuralNetworkCanvas } from './NeuralNetworkCanvas';
import { TeamConstellation } from './TeamConstellation';

const ACCENT = '#b8ff2c';

const CORE_TEAMS = TEAM_BOOKS.filter((b) => b.name !== "President's Archive");
const MEMBER_COUNT = new Set([
  ...CLUB_LEADERSHIP.map((l) => l.name),
  ...CORE_TEAMS.flatMap((b) => b.members.map((m) => m.name)),
]).size;
const TEAM_CLUSTERS = CORE_TEAMS.map((b) => ({ name: b.name, count: b.members.length }));
const IMPACT_STATS: Array<[number | string, string]> = [
  [MEMBER_COUNT, 'core members'],
  [CORE_TEAMS.length, 'teams'],
  [DOMAINS.length, 'AI domains'],
  ['Every', 'faculty welcome'],
];

/** Counts from 0 to `target` once `start` turns true. */
function useCountUp(target: number, start: boolean, ms = 1200) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!start) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, start, ms]);
  return value;
}

function CountStat({ value, label, start }: { value: number | string; label: string; start: boolean }) {
  const n = useCountUp(typeof value === 'number' ? value : 0, start);
  return (
    <div className="flex items-baseline gap-2">
      <dt className="font-display text-[20px] sm:text-[24px] font-bold tabular-nums">
        {typeof value === 'number' ? n : value}
      </dt>
      <dd className="text-white/55">{label}</dd>
    </div>
  );
}

const MORPH_GLYPHS = '.:;-~=+*!?#%@';

interface LogoBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface LogoLayout {
  ramaiah: LogoBox;
  club: LogoBox;
}

interface AsciiParticle {
  logo: 'ramaiah' | 'club';
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  sx: number;
  sy: number;
  char: string;
  alpha: number;
  radial: number;
  dropDelay: number;
  seed: number;
}

function getLogoLayout(width: number, height: number): LogoLayout {
  const isMobile = width < 768;

  if (isMobile) {
    const ramW = Math.min(width * 0.5, 190);
    const ramH = ramW * (RAMAIAH_LOGO.srcH / RAMAIAH_LOGO.srcW);
    const clubW = Math.min(width * 0.5, height * 0.22, 210);
    const clubH = clubW * (AI_CLUB_LOGO.srcH / AI_CLUB_LOGO.srcW);

    return {
      ramaiah: {
        x: width - ramW - 16,
        y: 120,
        w: ramW,
        h: ramH,
      },
      club: {
        x: (width - clubW) / 2,
        y: Math.max(height * 0.27 - clubH / 2, 160),
        w: clubW,
        h: clubH,
      },
    };
  }

  // Desktop: club ASCII/logo on the left over the dimmed neural network, headline column on the right, Ramaiah mark top-right.
  const ramW = Math.min(width * 0.17, 220);
  const ramH = ramW * (RAMAIAH_LOGO.srcH / RAMAIAH_LOGO.srcW);
  const clubW = Math.min(width * 0.28, height * 0.5, 380);
  const clubH = clubW * (AI_CLUB_LOGO.srcH / AI_CLUB_LOGO.srcW);

  return {
    ramaiah: {
      x: width - ramW - Math.max(24, width * 0.03),
      y: width >= 1100 ? 20 : 108,
      w: ramW,
      h: ramH,
    },
    club: {
      x: width * 0.27 - clubW / 2,
      y: (height - clubH) / 2 + 24,
      w: clubW,
      h: clubH,
    },
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function buildGridParticles(
  logo: 'ramaiah' | 'club',
  grid: AsciiLogoGrid,
  box: LogoBox,
  step: number,
  seedOffset: number,
): AsciiParticle[] {
  const targetCols = Math.max(16, Math.round(box.w / step));
  const targetRows = Math.max(8, Math.round(box.h / step));
  const cx = box.x + box.w * 0.5;
  const cy = box.y + box.h * 0.5;
  const maxRadius = Math.max(1, Math.hypot(box.w * 0.5, box.h * 0.5));

  const occupied = new Map<
    string,
    { gx: number; gy: number; charIdx: number; lum: number }
  >();

  for (let i = 0; i < grid.cells.length; i++) {
    const [col, row, charIdx, lum] = grid.cells[i];
    if (charIdx <= 0) continue;

    const gx = Math.min(
      targetCols - 1,
      Math.max(0, Math.round((col / Math.max(1, grid.cols - 1)) * (targetCols - 1))),
    );
    const gy = Math.min(
      targetRows - 1,
      Math.max(0, Math.round((row / Math.max(1, grid.rows - 1)) * (targetRows - 1))),
    );

    const key = `${gx},${gy}`;
    const prev = occupied.get(key);
    if (!prev || lum > prev.lum) {
      occupied.set(key, { gx, gy, charIdx, lum });
    }
  }

  const particles: AsciiParticle[] = [];
  occupied.forEach(({ gx, gy, charIdx, lum }) => {
    const ch = grid.ramp[charIdx] ?? '#';
    if (ch === ' ') return;

    const hx = box.x + ((gx + 0.5) / targetCols) * box.w;
    const hy = box.y + ((gy + 0.5) / targetRows) * box.h;
    const hash = Math.abs(Math.sin(gx * 12.9898 + gy * 78.233 + seedOffset) * 43758.5453) % 1;
    const angle = ((gx * 37 + gy * 17 + seedOffset) % 360) * (Math.PI / 180);
    const speed = 130 + ((gx * 13 + gy * 29) % 190);
    const radial = clamp01(Math.hypot(hx - cx, hy - cy) / maxRadius + (hash - 0.5) * 0.08);
    const rowFrac = gy / Math.max(1, targetRows - 1);

    particles.push({
      logo,
      hx,
      hy,
      x: hx,
      y: hy,
      vx: 0,
      vy: 0,
      sx: Math.cos(angle) * speed,
      sy: Math.sin(angle) * speed - 40,
      char: ch,
      alpha: Math.min(1, 0.55 + (lum / 255) * 0.45),
      radial,
      dropDelay: rowFrac * 0.36 + hash * 0.14,
      seed: hash,
    });
  });

  return particles;
}

interface HeroAboutScrollProps {
  onNavbarVisibleChange?: (visible: boolean) => void;
}

const NN_END_P = 0.78;
const HERO_TRIGGER_P = 0.75;

export function HeroAboutScroll({ onNavbarVisibleChange }: HeroAboutScrollProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ramaiahImgRef = useRef<HTMLImageElement>(null);
  const clubImgRef = useRef<HTMLImageElement>(null);
  const targetProgressRef = useRef(0);
  const nnProgressRef = useRef(0);
  const nnVisibleRef = useRef(true);
  const heroActiveRef = useRef(false);
  const startTimeRef = useRef<number>(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isResolved, setIsResolved] = useState(false);
  const [isIntroDone, setIsIntroDone] = useState(false);
  const [layout, setLayout] = useState<LogoLayout>(() =>
    typeof window !== 'undefined'
      ? getLogoLayout(window.innerWidth, window.innerHeight)
      : getLogoLayout(1280, 800),
  );

  const replayTransition = useCallback(() => {
    startTimeRef.current = performance.now();
    setIsResolved(false);
  }, []);

  const skipIntro = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const totalScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetTop = el.offsetTop + totalScrollable * (NN_END_P + 0.01);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: targetTop, behavior: reduced ? 'auto' : 'smooth' });
  }, []);

  const nnP = clamp01(scrollProgress / NN_END_P);
  const heroActive = scrollProgress >= HERO_TRIGGER_P;

  // Reveal the headline and card once the logos start crystallizing after the NN finishes
  useEffect(() => {
    if (!heroActive) {
      setIsIntroDone(false);
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setIsIntroDone(true);
      return;
    }
    const id = window.setTimeout(() => setIsIntroDone(true), 700);
    return () => window.clearTimeout(id);
  }, [heroActive]);

  // Notify parent when the NN fly-through finishes so Navbar reveals cleanly
  useEffect(() => {
    onNavbarVisibleChange?.(heroActive);
  }, [heroActive, onNavbarVisibleChange]);

  // Track scroll progress within the 1000vh sticky container
  useEffect(() => {
    const updateScroll = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = Math.min(1, Math.max(0, -rect.top / totalScrollable));
      targetProgressRef.current = raw;
      nnProgressRef.current = clamp01(raw / NN_END_P);
      const nextHeroActive = raw >= HERO_TRIGGER_P;
      if (nextHeroActive && !heroActiveRef.current) {
        startTimeRef.current = performance.now();
      }
      heroActiveRef.current = nextHeroActive;
      setScrollProgress(raw);
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, []);

  // ASCII Materialization -> Wavefront Crystallization into Sharp PNG Logos
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let particles: AsciiParticle[] = [];
    let rafId = 0;
    let isVisible = true;
    const pointer = { x: -9999, y: -9999, active: false };
    const step = 6;

    if (!startTimeRef.current) {
      startTimeRef.current = performance.now();
    }

    const rebuild = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const nextLayout = getLogoLayout(width, height);
      setLayout(nextLayout);

      const ramParticles = buildGridParticles(
        'ramaiah',
        RAMAIAH_LOGO,
        nextLayout.ramaiah,
        step,
        11,
      );
      const clubParticles = buildGridParticles(
        'club',
        AI_CLUB_LOGO,
        nextLayout.club,
        step,
        73,
      );
      particles = [...ramParticles, ...clubParticles];
    };

    rebuild();

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const applySharpLogoStyle = (
      img: HTMLImageElement | null,
      resolveT: number,
      globalFade: number,
      scatterT: number,
      baseFilter = '',
    ) => {
      if (!img) return;

      if (globalFade <= 0.01 || resolveT <= 0.001) {
        img.style.opacity = '0';
        return;
      }

      img.style.opacity = (resolveT * globalFade).toFixed(3);
      const liftY = -scatterT * 18;
      const settleScale = 1.018 - resolveT * 0.018;
      img.style.transform = `translate3d(0, ${liftY.toFixed(1)}px, 0) scale(${settleScale.toFixed(4)})`;

      if (resolveT < 0.995) {
        const inner = Math.max(0, resolveT * 135 - 22);
        const outer = resolveT * 145;
        const mask = `radial-gradient(circle at 50% 50%, #000 ${inner.toFixed(1)}%, transparent ${outer.toFixed(1)}%)`;
        img.style.maskImage = mask;
        img.style.webkitMaskImage = mask;
        const blurPx = (1 - resolveT) * 2.4;
        img.style.filter = `${baseFilter} blur(${blurPx.toFixed(2)}px)`.trim();
      } else {
        img.style.maskImage = '';
        img.style.webkitMaskImage = '';
        img.style.filter = baseFilter;
      }
    };

    let lastResolvedState = false;

    const tick = (now: number) => {
      if (!isVisible) {
        rafId = 0;
        return;
      }

      ctx.clearRect(0, 0, width, height);

      const p = targetProgressRef.current;
      const active = reducedMotion || heroActiveRef.current;
      const heroIn = reducedMotion ? 1 : smootherstep(HERO_TRIGGER_P, NN_END_P, p);
      const scatterT = clamp01((p - 0.86) / 0.07);
      const globalFade = active ? Math.max(0, heroIn * (1 - scatterT)) : 0;

      if (!active || globalFade <= 0.005) {
        applySharpLogoStyle(ramaiahImgRef.current, 0, 0, 0);
        applySharpLogoStyle(clubImgRef.current, 0, 0, 0);
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const startedAt = startTimeRef.current || now;
      const elapsed = reducedMotion ? 10 : Math.max(0, (now - startedAt) / 1000);
      // Phase 2: 1.05s -> 2.45s organic center-out crystallization from ASCII to sharp PNG
      const resolveT = reducedMotion ? 1 : smootherstep(1.05, 2.45, elapsed);
      const ramResolveT = reducedMotion ? 1 : smootherstep(0.95, 2.25, elapsed);

      if (resolveT >= 0.995 !== lastResolvedState) {
        lastResolvedState = resolveT >= 0.995;
        setIsResolved(lastResolvedState);
      }

      applySharpLogoStyle(
        ramaiahImgRef.current,
        ramResolveT,
        globalFade,
        scatterT,
      );
      applySharpLogoStyle(
        clubImgRef.current,
        resolveT,
        globalFade,
        scatterT,
        'saturate(1.15) brightness(1.05) drop-shadow(0 0 24px rgba(184,255,44,0.28))',
      );

      if (globalFade > 0.01 && particles.length > 0) {
        ctx.font =
          'bold 8px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';

        const radius = 85;
        const radiusSq = radius * radius;
        const clubWave = resolveT * 1.26 - 0.12;
        const ramWave = ramResolveT * 1.26 - 0.12;

        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i];
          const wavePos = pt.logo === 'ramaiah' ? ramWave : clubWave;

          // Phase 1: top-to-bottom drop materialization (0.0s .. 0.85s)
          const dropP = reducedMotion ? 1 : smootherstep(pt.dropDelay, pt.dropDelay + 0.36, elapsed);
          if (dropP <= 0.01) continue;

          const dropOffsetY = (1 - dropP) * -(16 + pt.seed * 22);
          const targetX = pt.hx + pt.sx * scatterT;
          const targetY = pt.hy + dropOffsetY + pt.sy * scatterT;

          let hoverWake = 0;
          if (!reducedMotion) {
            if (pointer.active && scatterT < 0.4) {
              const dx = pt.x - pointer.x;
              const dy = pt.y - pointer.y;
              const distSq = dx * dx + dy * dy;
              if (distSq < radiusSq && distSq > 0.01) {
                const dist = Math.sqrt(distSq);
                const prox = 1 - dist / radius;
                hoverWake = prox * prox;
                const force = prox * 4.2;
                pt.vx += (dx / dist) * force;
                pt.vy += (dy / dist) * force;
              }
            }

            pt.vx += (targetX - pt.x) * 0.18;
            pt.vy += (targetY - pt.y) * 0.18;
            pt.vx *= 0.76;
            pt.vy *= 0.76;
            pt.x += pt.vx;
            pt.y += pt.vy;
          } else {
            pt.x = targetX;
            pt.y = targetY;
          }

          // Wavefront dissolution: 1 before wave -> shimmer at edge -> 0 behind wave (unless woken by cursor)
          const waveDelta = wavePos - pt.radial;
          const baseAsciiAlpha =
            waveDelta <= -0.12
              ? 1
              : waveDelta >= 0.18
                ? 0
                : 1 - smootherstep(-0.12, 0.18, waveDelta);

          const effectiveAlpha = Math.max(baseAsciiAlpha, hoverWake * 0.92) * dropP * globalFade;
          if (effectiveAlpha <= 0.015) continue;

          // Subtle glyph cycling while materializing or right on the crystallization wavefront
          let ch = pt.char;
          const onWaveEdge = waveDelta > -0.08 && waveDelta < 0.12;
          if (!reducedMotion && (dropP < 0.85 || onWaveEdge || hoverWake > 0.35)) {
            const gIdx =
              Math.floor(elapsed * 18 + pt.seed * 19) % MORPH_GLYPHS.length;
            if (dropP < 0.7 || onWaveEdge) {
              ch = MORPH_GLYPHS[gIdx];
            }
          }

          ctx.fillStyle = onWaveEdge ? '#b8ff2c' : '#eef4ff';
          ctx.globalAlpha = pt.alpha * effectiveAlpha;
          ctx.fillText(ch, pt.x, pt.y);
        }
        ctx.globalAlpha = 1;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const nextVisible = entries[0]?.isIntersecting ?? true;
        nnVisibleRef.current = nextVisible;
        if (nextVisible && !isVisible) {
          isVisible = true;
          if (!rafId) rafId = window.requestAnimationFrame(tick);
        } else if (!nextVisible && isVisible) {
          isVisible = false;
          if (rafId) {
            window.cancelAnimationFrame(rafId);
            rafId = 0;
          }
        }
      },
      { threshold: 0.01 },
    );
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', rebuild);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);

    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', rebuild);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  // NN fly-through (0..0.78) -> Hero State A plateau (0.78..0.86) -> State B About (0.89..1.0)
  const nnOpacity =
    (1 - smootherstep(HERO_TRIGGER_P, NN_END_P + 0.02, scrollProgress) * 0.68) *
    (1 - smootherstep(0.86, 0.93, scrollProgress));
  const nnStage =
    nnP < 0.14
      ? {
          tag: '01 / RUAS AI CLUB',
          lead: 'One',
          accent: 'curious mind.',
          sub: 'Any faculty, any year — no prior AI needed.',
        }
      : nnP < 0.38
        ? {
            tag: `02 / ${CORE_TEAMS.length} CORE WINGS`,
            lead: 'Five',
            accent: 'specialised teams.',
            sub: 'Technical · Design · Media · Marketing · Events',
          }
        : nnP < 0.62
          ? {
              tag: '03 / REAL CRAFT',
              lead: 'Papers, sprints',
              accent: '& open-source.',
              sub: 'From first principles to running student projects.',
            }
          : nnP < 0.86
            ? {
                tag: '04 / FACULTY & PEERS',
                lead: 'Guided by',
                accent: 'faculty & mentors.',
                sub: 'Students leading, teachers backing every build.',
              }
            : null;
  const nnHintOpacity = 1 - smootherstep(0, 0.035, nnP);

  const heroFadeIn = smootherstep(HERO_TRIGGER_P, NN_END_P, scrollProgress);
  const stateAOpacity = heroFadeIn * (1 - smootherstep(0.86, 0.91, scrollProgress));
  const heroHintOpacity =
    smootherstep(HERO_TRIGGER_P + 0.02, NN_END_P + 0.01, scrollProgress) *
    (1 - smootherstep(0.83, 0.88, scrollProgress));
  const aboutT = smootherstep(0.89, 0.96, scrollProgress);
  const veilOpacity = smootherstep(0.87, 0.94, scrollProgress);
  const introClass = isIntroDone
    ? 'opacity-100 translate-y-0'
    : 'opacity-0 translate-y-4';

  return (
    <section
      id="top"
      ref={containerRef}
      aria-label="RUAS AI Club Neural Network Intro, Hero and About"
      className="relative h-[1000vh] w-full bg-[#050816] text-[#eef4ff]"
    >
      {/* Anchor positioned so clicking #about lands cleanly in State B */}
      <div id="about" className="absolute top-[94%] left-0 w-px h-px pointer-events-none" />

      <div className="sticky top-0 h-screen w-full overflow-hidden bg-[#050816]">
        {/* Top NN scroll progress hairline */}
        <div
          aria-hidden="true"
          style={{
            transform: `scaleX(${nnP.toFixed(4)})`,
            opacity: scrollProgress < NN_END_P + 0.02 ? 1 : 0,
          }}
          className="fixed left-0 right-0 top-0 h-[2px] origin-left z-50 pointer-events-none bg-[linear-gradient(90deg,#2563eb,#b8ff2c)] transition-opacity duration-300"
        />

        {/* Skip intro button visible only during the NN fly-through */}
        {nnP < 0.9 && (
          <button
            type="button"
            onClick={skipIntro}
            className="liquid-glass-pill fixed left-[5vw] top-[max(16px,env(safe-area-inset-top,16px))] z-50 rounded-full px-4 py-2 text-[12px] font-medium text-[#eef4ff] hover:text-[#b8ff2c] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8ff2c]"
          >
            Skip intro
          </button>
        )}

        {/* Cinematic Three.js Neural Network fly-through */}
        <NeuralNetworkCanvas
          progressRef={nnProgressRef}
          isVisibleRef={nnVisibleRef}
          opacity={nnOpacity}
        />

        {/* NN narrative captions */}
        <div
          aria-live="polite"
          style={{ opacity: nnStage ? 1 : 0 }}
          className="absolute left-[6vw] bottom-[10vh] max-w-[88vw] z-[15] pointer-events-none transition-opacity duration-500"
        >
          {nnStage && (
            <div>
              <p className="font-mono text-[10.5px] sm:text-xs font-semibold uppercase tracking-[0.26em] text-[#b8ff2c] mb-2.5 [text-shadow:0_2px_16px_#050816]">
                {nnStage.tag}
              </p>
              <p className="font-display font-bold text-[clamp(32px,5.6vw,68px)] leading-[1.02] tracking-[-0.03em] text-[#eef4ff] [text-shadow:0_4px_32px_#050816]">
                {nnStage.lead}{' '}
                <span className="text-[#b8ff2c]">{nnStage.accent}</span>
              </p>
              <p className="mt-2.5 text-[13px] sm:text-[15px] font-medium text-[#eef4ff]/70 [text-shadow:0_2px_18px_#050816]">
                {nnStage.sub}
              </p>
            </div>
          )}
        </div>

        {/* NN early scroll cue */}
        <div
          style={{ opacity: nnHintOpacity }}
          className="absolute left-0 right-0 bottom-[max(2.2vh,16px)] z-[15] text-center font-mono text-[10.5px] uppercase tracking-[0.22em] text-[#eef4ff]/65 pointer-events-none transition-opacity duration-300"
        >
          Scroll to explore
        </div>

        <div
          aria-hidden="true"
          style={{ opacity: veilOpacity }}
          className="absolute inset-0 bg-page-about pointer-events-none z-[12]"
        />

        {/* Dark halo behind the club logo */}
        <div
          aria-hidden="true"
          style={{
            left: `${layout.club.x - layout.club.w * 0.22}px`,
            top: `${layout.club.y - layout.club.h * 0.3}px`,
            width: `${layout.club.w * 1.44}px`,
            height: `${layout.club.h * 1.6}px`,
            opacity: stateAOpacity * (isIntroDone ? 1 : 0),
          }}
          className="absolute z-[13] pointer-events-none rounded-full bg-[radial-gradient(closest-side,rgba(1,2,8,0.92)_55%,rgba(1,2,8,0.65)_74%,transparent)] transition-opacity duration-700"
        />

        {/* Sharp Logo Layer (exact pixel lock to ASCII grid boxes) */}
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none z-[14]">
          <img
            ref={ramaiahImgRef}
            src="/ramaiah-naac.webp"
            alt="Ramaiah University of Applied Sciences, accredited A+ by NAAC"
            draggable={false}
            style={{
              left: `${layout.ramaiah.x}px`,
              top: `${layout.ramaiah.y}px`,
              width: `${layout.ramaiah.w}px`,
              height: `${layout.ramaiah.h}px`,
              opacity: 0,
            }}
            className="absolute object-contain select-none will-change-transform"
          />
          <img
            ref={clubImgRef}
            src="/ai-club-logo.png"
            alt="RUAS AI Club Logo"
            draggable={false}
            style={{
              left: `${layout.club.x}px`,
              top: `${layout.club.y}px`,
              width: `${layout.club.w}px`,
              height: `${layout.club.h}px`,
              opacity: 0,
            }}
            className="absolute object-contain select-none will-change-transform"
          />
        </div>

        <CursorTrail className="z-[16]" />

        <canvas
          ref={canvasRef}
          aria-label="Interactive ASCII art transitioning into Ramaiah University of Applied Sciences and AI Club logos"
          className="absolute inset-0 w-full h-full pointer-events-none z-[17]"
        />

        {/* State A: recruiting strip, headline and announcement card */}
        <div
          style={{
            opacity: stateAOpacity,
            pointerEvents: stateAOpacity > 0.4 ? 'auto' : 'none',
          }}
          className="absolute inset-0 z-20"
        >
          <p
            className={`absolute top-[68px] sm:top-[78px] inset-x-0 px-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[12px] sm:text-[13px] transition-all duration-700 ${introClass}`}
          >
            <span
              className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.28em]"
              style={{ color: ACCENT }}
            >
              Recruiting
            </span>
            <span aria-hidden="true" className="hidden sm:inline h-3.5 w-px bg-white/25" />
            <span className="text-[#eef4ff]/80">Any faculty, any year. No AI experience needed.</span>
            <a
              href="#join"
              className="font-semibold text-[#eef4ff] underline decoration-2 underline-offset-4 hover:text-[#b8ff2c]"
              style={{ textDecorationColor: ACCENT }}
            >
              Apply now
            </a>
          </p>

          <div className="absolute inset-x-0 bottom-20 sm:bottom-auto sm:top-[50%] md:top-[54%] sm:-translate-y-1/2 px-5 sm:px-0 md:left-[54%] md:right-[5%] sm:left-[8%] sm:right-[8%]">
            <div className={`transition-all duration-700 delay-150 ${introClass}`}>
              <h1 className="font-display font-extrabold tracking-[-0.035em] leading-[0.98] text-[28px] sm:text-[42px] md:text-[36px] lg:text-[44px] xl:text-[54px]">
                <span className="block whitespace-nowrap text-[#eef4ff]">Learn. Build. Belong</span>
                <span className="block">
                  <span style={{ color: ACCENT }}>AI</span> Club
                </span>
              </h1>
              <p className="mt-3 sm:mt-4 text-[14px] sm:text-[17px] italic font-medium text-[#eef4ff]/85">
                Student-run AI community at Ramaiah University of Applied Sciences
              </p>
            </div>

            {/* Offset announcement card */}
            <div
              className={`relative mt-6 sm:mt-9 max-w-[460px] transition-all duration-700 delay-300 ${introClass}`}
            >
              <div
                aria-hidden="true"
                className="absolute inset-0 translate-x-2 translate-y-2 rounded-[3px]"
                style={{ backgroundColor: ACCENT }}
              />
              <div className="relative rounded-[3px] border border-[#2563eb]/45 bg-[#050816]/95 px-5 py-4 sm:px-6 sm:py-5">
                <p
                  className="font-mono text-[10px] font-semibold uppercase tracking-[0.26em]"
                  style={{ color: ACCENT }}
                >
                  Now open · core team applications
                </p>
                <p className="mt-1.5 font-display text-[19px] sm:text-[22px] font-bold tracking-tight text-[#eef4ff]">
                  Join the RUAS AI Club
                </p>
                <p className="mt-1 text-[13px] sm:text-[14px] text-[#eef4ff]/70">
                  Technical, Events, Marketing, Design and Media teams.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <a
                    href="#join"
                    className="inline-flex items-center rounded-[3px] px-4 py-2.5 text-[13px] font-semibold text-[#050816] transition-transform hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eef4ff]"
                    style={{ backgroundColor: ACCENT }}
                  >
                    Apply to join
                  </a>
                  <a
                    href="#events"
                    className="text-[13px] font-semibold text-[#eef4ff] underline underline-offset-4 decoration-[#eef4ff]/40 hover:text-[#b8ff2c] hover:decoration-[#b8ff2c]"
                  >
                    See upcoming events
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Scroll cue + Replay ASCII */}
        <div
          style={{
            opacity: heroHintOpacity,
            pointerEvents: heroHintOpacity > 0.2 ? 'auto' : 'none',
          }}
          className="absolute bottom-6 left-0 right-0 z-20 flex flex-col items-center gap-2"
        >
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-[#eef4ff]/60 pointer-events-none">
              Scroll to explore
            </span>
            {isResolved && (
              <button
                type="button"
                onClick={replayTransition}
                className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#eef4ff]/65 hover:text-[#b8ff2c] px-2 py-1 rounded transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8ff2c]"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Replay
              </button>
            )}
          </div>
          <ArrowDown className="w-4 h-4 text-[#eef4ff]/55 animate-bounce pointer-events-none" aria-hidden="true" />
        </div>

        {/* State B: impact statement + team network */}
        <div
          style={{
            opacity: aboutT,
            pointerEvents: aboutT > 0.35 ? 'auto' : 'none',
          }}
          className="absolute inset-0 z-20 flex items-center px-5 sm:px-10 pb-16"
        >
          <div className="max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-8 lg:gap-12 items-center">
            <div>
              <p
                className="font-mono text-[11px] sm:text-xs font-semibold tracking-[0.22em] uppercase mb-6"
                style={{ color: ACCENT }}
              >
                01 / Applied Intelligence · RUAS
              </p>

              <h2 className="font-display font-bold tracking-[-0.03em] leading-[1.04] text-[34px] sm:text-[52px] xl:text-[62px]">
                {[
                  <>
                    <span style={{ color: ACCENT }}>{MEMBER_COUNT} students</span>,{' '}
                    <span style={{ color: ACCENT }}>{CORE_TEAMS.length} teams</span>,
                  </>,
                  <>one club building AI</>,
                  <>across every faculty at Ramaiah.</>,
                ].map((line, i) => {
                  const t = clamp01((aboutT - i * 0.14) / 0.58);
                  return (
                    <span key={i} className="block overflow-hidden pb-[0.08em]">
                      <span
                        className="block will-change-transform"
                        style={{ transform: `translateY(${((1 - t) * 105).toFixed(1)}%)` }}
                      >
                        {line}
                      </span>
                    </span>
                  );
                })}
              </h2>

              <dl className="mt-8 flex flex-wrap gap-x-9 gap-y-3 text-[14px]">
                {IMPACT_STATS.map(([value, label]) => (
                  <CountStat key={label} value={value} label={label} start={aboutT > 0.6} />
                ))}
              </dl>

              <div
                className="mt-9 flex flex-col sm:flex-row sm:items-end gap-6 border-t border-[#eef4ff]/12 pt-7"
                style={{
                  opacity: clamp01((aboutT - 0.45) / 0.4),
                  transform: `translateY(${((1 - clamp01((aboutT - 0.45) / 0.4)) * 16).toFixed(1)}px)`,
                }}
              >
                <p className="text-[15px] sm:text-base text-[#eef4ff]/70 leading-relaxed max-w-xl">
                  The RUAS AI Club brings together engineers, researchers and designers to study
                  modern machine learning, ship open-source systems, and host hands-on build
                  sprints every semester.
                </p>
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <a
                    href="#events"
                    className="inline-flex items-center justify-center rounded-[3px] text-[#050816] text-sm font-semibold px-6 py-3 transition-transform hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eef4ff]"
                    style={{ backgroundColor: ACCENT }}
                  >
                    Explore events →
                  </a>
                  <a
                    href="#team"
                    className="inline-flex items-center justify-center rounded-[3px] text-[#eef4ff] text-sm font-semibold px-6 py-3 border border-[#eef4ff]/25 hover:border-[#b8ff2c] hover:text-[#b8ff2c] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8ff2c]"
                  >
                    Meet the team
                  </a>
                </div>
              </div>
            </div>

            {/* Team network: one dot per member, clustered by team */}
            <div className="hidden lg:block relative aspect-square max-h-[68vh] w-full">
              <div aria-hidden="true" className="absolute inset-[6%] rounded-full border border-[#eef4ff]/[0.08]" />
              <div aria-hidden="true" className="absolute inset-[24%] rounded-full border border-dashed border-[#b8ff2c]/[0.12]" />
              <TeamConstellation
                clusters={TEAM_CLUSTERS}
                leaders={CLUB_LEADERSHIP.length}
                active={aboutT > 0.5}
                accent={ACCENT}
                className="absolute inset-0 w-full h-full"
              />
              <p className="absolute bottom-0 left-0 right-0 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-[#eef4ff]/45">
                President &amp; Vice President at the centre
              </p>
            </div>
          </div>

          {/* Domains strip */}
          <div
            aria-hidden="true"
            className="absolute bottom-0 inset-x-0 border-t border-[#eef4ff]/12 py-4 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
          >
            <div className="flex w-max gap-10 animate-[marquee_38s_linear_infinite] motion-reduce:animate-none font-mono text-[11px] uppercase tracking-[0.2em] text-[#eef4ff]/55">
              {[...DOMAINS, ...DOMAINS].map((d, i) => (
                <span key={i} className="flex items-center gap-10 whitespace-nowrap">
                  {d}
                  <span className="h-1 w-1 rounded-full" style={{ backgroundColor: ACCENT }} />
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
