import { useEffect, useRef } from 'react';

/**
 * Spring-physics line trail that follows the cursor (ported from the FinIntelX login page).
 * Draws only while its container is on screen; off for touch devices and reduced motion.
 */
const CONFIG = { friction: 0.5, trails: 12, size: 30, dampening: 0.25, tension: 0.98 };

interface TrailNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function CursorTrail({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !window.matchMedia('(pointer: fine)').matches
    ) {
      return;
    }

    const pos = { x: 0, y: 0 };
    let lines: Array<{ spring: number; friction: number; nodes: TrailNode[] }> = [];
    let started = false;
    let visible = true;
    let rafId = 0;
    let phase = Math.random() * Math.PI * 2;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const createLines = () => {
      lines = Array.from({ length: CONFIG.trails }, (_, i) => ({
        spring: 0.4 + (i / CONFIG.trails) * 0.025 + 0.1 * Math.random() - 0.02,
        friction: CONFIG.friction + 0.01 * Math.random() - 0.002,
        nodes: Array.from({ length: CONFIG.size }, () => ({ x: pos.x, y: pos.y, vx: 0, vy: 0 })),
      }));
    };

    const step = (line: (typeof lines)[number]) => {
      let spring = line.spring;
      let node = line.nodes[0];
      node.vx += (pos.x - node.x) * spring;
      node.vy += (pos.y - node.y) * spring;
      for (let i = 0; i < line.nodes.length; i++) {
        node = line.nodes[i];
        if (i > 0) {
          const prev = line.nodes[i - 1];
          node.vx += (prev.x - node.x) * spring;
          node.vy += (prev.y - node.y) * spring;
          node.vx += prev.vx * CONFIG.dampening;
          node.vy += prev.vy * CONFIG.dampening;
        }
        node.vx *= line.friction;
        node.vy *= line.friction;
        node.x += node.vx;
        node.y += node.vy;
        spring *= CONFIG.tension;
      }
    };

    const draw = (nodes: TrailNode[]) => {
      let x = nodes[0].x;
      let y = nodes[0].y;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let a = 1; a < nodes.length - 2; a++) {
        const e = nodes[a];
        const t = nodes[a + 1];
        x = 0.5 * (e.x + t.x);
        y = 0.5 * (e.y + t.y);
        ctx.quadraticCurveTo(e.x, e.y, x, y);
      }
      const e = nodes[nodes.length - 2];
      const t = nodes[nodes.length - 1];
      ctx.quadraticCurveTo(e.x, e.y, t.x, t.y);
      ctx.stroke();
    };

    const render = () => {
      rafId = 0;
      if (!visible) return;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.globalCompositeOperation = 'lighter';
      phase += 0.0015;
      const lightness = 50 + Math.sin((285 + Math.sin(phase) * 85) * 0.01) * 30;
      ctx.strokeStyle = `hsla(0, 0%, ${lightness}%, 0.15)`;
      ctx.lineWidth = 1;
      for (const line of lines) {
        step(line);
        draw(line.nodes);
      }
      rafId = window.requestAnimationFrame(render);
    };

    const onMove = (e: PointerEvent) => {
      pos.x = e.clientX;
      pos.y = e.clientY;
      if (!started) {
        started = true;
        createLines();
      }
      if (!rafId && visible) rafId = window.requestAnimationFrame(render);
    };

    const observer = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
      if (!visible) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      else if (started && !rafId) rafId = window.requestAnimationFrame(render);
    });
    observer.observe(canvas);

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`absolute inset-0 w-full h-full pointer-events-none ${className}`}
    />
  );
}
