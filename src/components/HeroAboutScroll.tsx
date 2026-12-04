import { useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import {
  AI_CLUB_LOGO,
  RAMAIAH_LOGO,
  type AsciiLogoGrid,
} from '../data/ascii-logos';

const HERO_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260508_215831_c6a8989c-d716-4d8d-8745-e972a2eec711.mp4';

interface AsciiParticle {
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
}

function buildGridParticles(
  grid: AsciiLogoGrid,
  boxX: number,
  boxY: number,
  boxW: number,
  step: number,
  seedOffset: number,
): { particles: AsciiParticle[]; boxH: number } {
  const boxH = boxW * (grid.srcH / grid.srcW);
  const targetCols = Math.max(16, Math.round(boxW / step));
  const targetRows = Math.max(8, Math.round(boxH / step));

  // Deduplicate onto a clean monospace grid of spacing `step` so characters never overlap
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

    const hx = boxX + gx * step + step * 0.5;
    const hy = boxY + gy * step + step * 0.5;
    const angle = ((gx * 37 + gy * 17 + seedOffset) % 360) * (Math.PI / 180);
    const speed = 130 + ((gx * 13 + gy * 29) % 190);

    particles.push({
      hx,
      hy,
      x: hx,
      y: hy,
      vx: 0,
      vy: 0,
      sx: Math.cos(angle) * speed,
      sy: Math.sin(angle) * speed - 40,
      char: ch,
      alpha: Math.min(1, 0.5 + (lum / 255) * 0.5),
    });
  });

  return { particles, boxH };
}

export function HeroAboutScroll() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetProgressRef = useRef(0);
  const [scrollProgress, setScrollProgress] = useState(0);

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

  // (Removed separate IntersectionObserver; handled inside ASCII canvas effect)

  // Crisp dark-charcoal (#1f2937) ASCII Canvas on a clean step=6 monospace grid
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

    const rebuild = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isMobile = width < 768;

      if (isMobile) {
        // Ramaiah logo in top-right
        const ramW = Math.min(width * 0.42, 170);
        const ramPadX = 16;
        const ramPadY = 76;

        // AI Club logo centered in the middle
        const clubW = Math.min(width * 0.78, 300);
        const clubH = clubW * (AI_CLUB_LOGO.srcH / AI_CLUB_LOGO.srcW);

        const ram = buildGridParticles(
          RAMAIAH_LOGO,
          width - ramW - ramPadX,
          ramPadY,
          ramW,
          step,
          11,
        );
        const club = buildGridParticles(
          AI_CLUB_LOGO,
          (width - clubW) / 2,
          (height - clubH) / 2,
          clubW,
          step,
          73,
        );
        particles = [...ram.particles, ...club.particles];
      } else {
        // Ramaiah logo cleanly in the top-right corner
        const ramW = Math.min(width * 0.22, 240);
        const ramPadX = 36;
        const ramPadY = 28;

        // AI Club logo centered in the middle of the viewport
        const clubW = Math.min(width * 0.36, height * 0.56, 440);
        const clubH = clubW * (AI_CLUB_LOGO.srcH / AI_CLUB_LOGO.srcW);

        const ram = buildGridParticles(
          RAMAIAH_LOGO,
          width - ramW - ramPadX,
          ramPadY,
          ramW,
          step,
          11,
        );
        const club = buildGridParticles(
          AI_CLUB_LOGO,
          (width - clubW) / 2,
          (height - clubH) / 2,
          clubW,
          step,
          73,
        );
        particles = [...ram.particles, ...club.particles];
      }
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

    const tick = () => {
      if (!isVisible) {
        rafId = 0;
        return;
      }

      // 100% transparent clear every frame
      ctx.clearRect(0, 0, width, height);

      const p = targetProgressRef.current;
      const scatterT = Math.min(1, Math.max(0, (p - 0.15) / 0.25));
      const globalFade = Math.max(0, 1 - scatterT);

      if (globalFade > 0.01 && particles.length > 0) {
        ctx.font =
          'bold 8px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#1f2937';

        const radius = 85;
        const radiusSq = radius * radius;

        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i];
          const targetX = pt.hx + pt.sx * scatterT;
          const targetY = pt.hy + pt.sy * scatterT;

          if (!reducedMotion) {
            if (pointer.active && scatterT < 0.4) {
              const dx = pt.x - pointer.x;
              const dy = pt.y - pointer.y;
              const distSq = dx * dx + dy * dy;
              if (distSq < radiusSq && distSq > 0.01) {
                const dist = Math.sqrt(distSq);
                const force = (1 - dist / radius) * 4.8;
                pt.vx += (dx / dist) * force;
                pt.vy += (dy / dist) * force;
              }
            }

            pt.vx += (targetX - pt.x) * 0.15;
            pt.vy += (targetY - pt.y) * 0.15;
            pt.vx *= 0.78;
            pt.vy *= 0.78;
            pt.x += pt.vx;
            pt.y += pt.vy;
          } else {
            pt.x = targetX;
            pt.y = targetY;
          }

          ctx.globalAlpha = pt.alpha * globalFade;
          ctx.fillText(pt.char, pt.x, pt.y);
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

  // State B (0.72..0.90): About reveals only after the full video finishes
  const aboutT = Math.min(1, Math.max(0, (scrollProgress - 0.72) / 0.18));
  const heroHintOpacity = Math.max(0, 1 - scrollProgress / 0.14);
  const videoScale = 1 + Math.min(1, scrollProgress / 0.72) * 0.08;
  const videoOpacity = Math.max(0.25, 1 - aboutT * 0.75);

  return (
    <section
      id="top"
      ref={containerRef}
      aria-label="RUAS AI Club Hero and About"
      className="relative h-[400vh] w-full bg-white"
    >
      {/* Anchor positioned so clicking #about lands in State B after video ends */}
      <div id="about" className="absolute top-[75%] left-0 w-px h-px pointer-events-none" />

      <div className="sticky top-0 h-screen w-full overflow-hidden bg-white">
        {/* Native autoplaying robotic hand background video (no currentTime scrubbing) */}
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

        {/* White veil only in State B when About content reveals */}
        <div
          aria-hidden="true"
          style={{ opacity: aboutT * 0.85 }}
          className="absolute inset-0 bg-white pointer-events-none"
        />

        {/* State A: Transparent Interactive Charcoal (#1f2937) ASCII Canvas */}
        <canvas
          ref={canvasRef}
          aria-label="Interactive ASCII art of Ramaiah University of Applied Sciences and AI Club logos"
          className="absolute inset-0 w-full h-full pointer-events-none z-10"
        />

        {/* State A bottom scroll cue */}
        <div
          style={{ opacity: heroHintOpacity }}
          className="absolute bottom-8 left-0 right-0 z-20 flex flex-col items-center gap-2 pointer-events-none"
        >
          <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-gray-800 bg-[#EDEDED]/95 px-3.5 py-1 rounded-full border border-black/8 shadow-xs">
            RUAS AI Club • Scroll to Explore
          </span>
          <ArrowDown className="w-4 h-4 text-gray-800 animate-bounce" aria-hidden="true" />
        </div>

        {/* State B: About Section Reveal */}
        <div
          style={{
            opacity: aboutT,
            transform: `translateY(${((1 - aboutT) * 28).toFixed(1)}px)`,
            pointerEvents: aboutT > 0.35 ? 'auto' : 'none',
          }}
          className="relative z-20 h-full w-full flex items-center justify-center px-4 sm:px-8"
        >
          <div className="max-w-3xl w-full bg-[#EDEDED]/95 border border-black/10 rounded-3xl p-7 sm:p-12 shadow-sm">
            <p className="font-mono text-xs sm:text-sm font-semibold tracking-[0.25em] uppercase text-blue-600 mb-4">
              LEARN • BUILD • SHARE
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-gray-900 leading-[1.1] mb-5">
              Applied Intelligence, Built by Students at Ramaiah University.
            </h1>
            <p className="text-base sm:text-lg text-gray-600 leading-relaxed mb-7">
              The RUAS AI Club brings together engineers, researchers, and designers across Ramaiah
              University of Applied Sciences to study modern machine learning, ship open-source
              tools, and host hands-on workshops and build sprints every semester.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#events"
                className="inline-flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-5 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                Explore Events →
              </a>
              <a
                href="#team"
                className="inline-flex items-center justify-center rounded-xl bg-[#f0f0ee] hover:bg-gray-200 text-gray-900 text-sm font-medium px-5 py-2.5 border border-black/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Meet the Archive
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
