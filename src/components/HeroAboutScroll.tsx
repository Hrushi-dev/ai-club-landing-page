import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, RotateCcw } from 'lucide-react';
import {
  AI_CLUB_LOGO,
  RAMAIAH_LOGO,
  type AsciiLogoGrid,
} from '../data/ascii-logos';

const HERO_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260508_215831_c6a8989c-d716-4d8d-8745-e972a2eec711.mp4';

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
    const ramW = Math.min(width * 0.48, 195);
    const ramH = ramW * (RAMAIAH_LOGO.srcH / RAMAIAH_LOGO.srcW);
    const clubW = Math.min(width * 0.78, 300);
    const clubH = clubW * (AI_CLUB_LOGO.srcH / AI_CLUB_LOGO.srcW);

    return {
      ramaiah: {
        x: width - ramW - 16,
        y: 76,
        w: ramW,
        h: ramH,
      },
      club: {
        x: (width - clubW) / 2,
        y: (height - clubH) / 2,
        w: clubW,
        h: clubH,
      },
    };
  }

  const ramW = Math.min(width * 0.23, 255);
  const ramH = ramW * (RAMAIAH_LOGO.srcH / RAMAIAH_LOGO.srcW);
  const clubW = Math.min(width * 0.36, height * 0.56, 440);
  const clubH = clubW * (AI_CLUB_LOGO.srcH / AI_CLUB_LOGO.srcW);

  return {
    ramaiah: {
      x: width - ramW - 36,
      y: 88, // Positioned cleanly below the fixed top navbar
      w: ramW,
      h: ramH,
    },
    club: {
      x: (width - clubW) / 2,
      y: (height - clubH) / 2,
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

export function HeroAboutScroll() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ramaiahImgRef = useRef<HTMLImageElement>(null);
  const clubImgRef = useRef<HTMLImageElement>(null);
  const targetProgressRef = useRef(0);
  const startTimeRef = useRef<number>(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isResolved, setIsResolved] = useState(false);
  const [layout, setLayout] = useState<LogoLayout>(() =>
    typeof window !== 'undefined'
      ? getLogoLayout(window.innerWidth, window.innerHeight)
      : getLogoLayout(1280, 800),
  );

  const replayTransition = useCallback(() => {
    startTimeRef.current = performance.now();
    setIsResolved(false);
  }, []);

  // Track scroll progress within the 400vh sticky container
  useEffect(() => {
    const updateScroll = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = Math.min(1, Math.max(0, -rect.top / totalScrollable));
      targetProgressRef.current = raw;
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
        img.style.filter = `blur(${blurPx.toFixed(2)}px)`;
      } else {
        img.style.maskImage = '';
        img.style.webkitMaskImage = '';
        img.style.filter = '';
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
      const scatterT = clamp01((p - 0.15) / 0.25);
      const globalFade = Math.max(0, 1 - scatterT);

      const elapsed = reducedMotion ? 10 : Math.max(0, (now - startTimeRef.current) / 1000);
      // Phase 2: 1.05s -> 2.45s organic center-out crystallization from ASCII to sharp PNG
      const resolveT = reducedMotion ? 1 : smootherstep(1.05, 2.45, elapsed);
      const ramResolveT = reducedMotion ? 1 : smootherstep(0.95, 2.25, elapsed);

      if (resolveT >= 0.995 !== lastResolvedState) {
        lastResolvedState = resolveT >= 0.995;
        setIsResolved(lastResolvedState);
      }

      applySharpLogoStyle(ramaiahImgRef.current, ramResolveT, globalFade, scatterT);
      applySharpLogoStyle(clubImgRef.current, resolveT, globalFade, scatterT);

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

          ctx.fillStyle = onWaveEdge ? '#1d4ed8' : '#1f2937';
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

  // State B (0.68..0.88): Dissolve the robotic hand while preserving the hero backdrop
  const aboutT = smootherstep(0.70, 0.88, scrollProgress);
  const veilOpacity = smootherstep(0.66, 0.85, scrollProgress);
  const heroHintOpacity = Math.max(0, 1 - scrollProgress / 0.14);
  const videoScale = 1 + Math.min(1, scrollProgress / 0.72) * 0.08;
  const videoOpacity =
    0.38 + (1 - smootherstep(0.68, 0.88, scrollProgress)) * 0.25;

  return (
    <section
      id="top"
      ref={containerRef}
      aria-label="RUAS AI Club Hero and About"
      className="relative h-[400vh] w-full bg-[#F8FAFC]"
    >
      {/* Anchor positioned so clicking #about lands cleanly in State B */}
      <div id="about" className="absolute top-[76%] left-0 w-px h-px pointer-events-none" />

      <div className="sticky top-0 h-screen w-full overflow-hidden bg-[#FFF8F5]">
        {/* Soft coral abstract backdrop inspired by the hero reference */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 overflow-hidden"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_8%,rgba(255,194,188,0.95),transparent_22%),radial-gradient(circle_at_12%_76%,rgba(255,186,125,0.78),transparent_25%),radial-gradient(circle_at_66%_62%,rgba(255,224,216,0.82),transparent_30%),linear-gradient(135deg,#FFFDFC_0%,#FFF7F4_48%,#FFEDE9_100%)]" />
          <svg
            viewBox="0 0 1600 900"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id="coralLeft" x1="0" y1="0" x2="1" y2="0.9">
                <stop offset="0%" stopColor="#FFB7A9" />
                <stop offset="55%" stopColor="#F45F64" />
                <stop offset="100%" stopColor="#F9A9AE" />
              </linearGradient>
              <linearGradient id="peachRight" x1="0" y1="0" x2="1" y2="0.5">
                <stop offset="0%" stopColor="#FFD39B" />
                <stop offset="55%" stopColor="#F6A35E" />
                <stop offset="100%" stopColor="#FF8C8A" />
              </linearGradient>
            </defs>
            <path
              d="M-120 730 C 140 420, 390 930, 780 690 C 1040 530, 1190 820, 1720 470 L1720 920 L-120 920Z"
              fill="url(#coralLeft)"
              opacity="0.82"
            />
            <path
              d="M-160 590 C 100 220, 390 760, 780 630 C 1180 500, 1260 720, 1760 330 L1760 720 C 1260 820, 1000 620, 760 760 C 390 980, 150 560,-160 760Z"
              fill="#FFEBCB"
              opacity="0.92"
            />
            <path
              d="M-120 760 C 180 620, 380 820, 690 760 C 1010 695, 1210 510, 1720 650 L1720 920 L-120 920Z"
              fill="url(#peachRight)"
              opacity="0.9"
            />
            <path
              d="M-120 520 C 130 360, 210 720, 560 680 C 930 640, 1120 420, 1720 520"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="5"
              opacity="0.96"
            />
            <path
              d="M-120 820 C 170 630, 420 830, 760 760 C 1120 684, 1250 520, 1720 620"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="5"
              opacity="0.92"
            />
            <path
              d="M-100 270 C 40 130, 210 100, 330 190 C 450 280, 430 390, 560 430"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4"
              opacity="0.9"
            />
            <g fill="#FFFFFF" opacity="0.75">
              {Array.from({ length: 8 }).map((_, i) => (
                <circle key={`tl-${i}`} cx={40 + i * 18} cy={92 + (i % 3) * 18} r="3" />
              ))}
              {Array.from({ length: 8 }).map((_, i) => (
                <circle key={`bl-${i}`} cx={40 + i * 18} cy={808 + (i % 3) * 18} r="3" />
              ))}
              {Array.from({ length: 8 }).map((_, i) => (
                <circle key={`br-${i}`} cx={1490 + i * 18} cy={790 + (i % 3) * 18} r="3" />
              ))}
            </g>
          </svg>
        </div>
        {/* Native autoplaying robotic hand background video */}
        <video
          autoPlay
          muted
          loop
          playsInline
          src={HERO_VIDEO_URL}
          style={{
            transform: `scale(${videoScale.toFixed(4)})`,
            opacity: videoOpacity,
          }}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none will-change-transform"
        />

        {/* Transparent scroll veil: video fades out without covering the persistent backdrop */}
        <div
          aria-hidden="true"
          style={{ opacity: veilOpacity }}
          className="absolute inset-0 bg-transparent pointer-events-none"
        />

        {/* Sharp Logo Layer (exact pixel lock to ASCII grid boxes) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none z-[9]"
        >
          <img
            ref={ramaiahImgRef}
            src="/ramaiah-logo.png"
            alt=""
            draggable={false}
            style={{
              left: `${layout.ramaiah.x}px`,
              top: `${layout.ramaiah.y}px`,
              width: `${layout.ramaiah.w}px`,
              height: `${layout.ramaiah.h}px`,
              opacity: 0,
            }}
            className="absolute object-contain select-none will-change-transform drop-shadow-[0_4px_14px_rgba(15,23,42,0.10)]"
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
            className="absolute object-contain select-none will-change-transform drop-shadow-[0_10px_28px_rgba(15,23,42,0.18)]"
          />
        </div>

        {/* State A: Interactive ASCII Canvas that crystallizes into the sharp logos */}
        <canvas
          ref={canvasRef}
          aria-label="Interactive ASCII art transitioning into Ramaiah University of Applied Sciences and AI Club logos"
          className="absolute inset-0 w-full h-full pointer-events-none z-10"
        />

        {/* State A bottom scroll cue + subtle Replay ASCII button */}
        <div
          style={{
            opacity: heroHintOpacity,
            pointerEvents: heroHintOpacity > 0.2 ? 'auto' : 'none',
          }}
          className="absolute bottom-8 left-0 right-0 z-20 flex flex-col items-center gap-2.5"
        >
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#141414]/80 bg-white/85 backdrop-blur-sm px-3.5 py-1 rounded-full border border-black/8 shadow-xs pointer-events-none">
              RUAS AI Club • Scroll to Explore
            </span>
            {isResolved && (
              <button
                type="button"
                onClick={replayTransition}
                className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#141414]/75 hover:text-[#141414] bg-white/85 hover:bg-white backdrop-blur-sm px-3 py-1 rounded-full border border-black/10 shadow-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Replay ASCII
              </button>
            )}
          </div>
          <ArrowDown className="w-4 h-4 text-[#141414]/70 animate-bounce pointer-events-none" aria-hidden="true" />
        </div>

        {/* State B: Clean Open Editorial About Composition on Pure White */}
        <div
          style={{
            opacity: aboutT,
            transform: `translateY(${((1 - aboutT) * 28).toFixed(1)}px)`,
            pointerEvents: aboutT > 0.35 ? 'auto' : 'none',
          }}
          className="relative z-20 h-full w-full flex items-center justify-center px-5 sm:px-10"
        >
          <div className="max-w-4xl w-full border-t border-black/10 pt-8 sm:pt-10">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <p className="font-mono text-[11px] sm:text-xs font-semibold tracking-[0.22em] uppercase text-blue-600">
                01 / Applied Intelligence • RUAS
              </p>
              <span className="font-mono text-[11px] tracking-[0.18em] uppercase text-[#141414]/50">
                Learn • Build • Share
              </span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-[#141414] leading-[1.04] mb-6">
              Applied Intelligence, Built by Students at Ramaiah University.
            </h1>

            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-8 items-end pt-2">
              <p className="text-base sm:text-xl text-[#141414]/70 leading-relaxed max-w-2xl">
                The RUAS AI Club brings together engineers, researchers, and designers across
                Ramaiah University of Applied Sciences to study modern machine learning, ship
                open-source systems, and host hands-on build sprints every semester.
              </p>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <a
                  href="#events"
                  className="inline-flex items-center justify-center rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-6 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  Explore Events →
                </a>
                <a
                  href="#team"
                  className="inline-flex items-center justify-center rounded-full bg-transparent hover:bg-black/[0.04] text-[#141414] text-sm font-medium px-6 py-3 border border-black/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  Meet the Archive
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
