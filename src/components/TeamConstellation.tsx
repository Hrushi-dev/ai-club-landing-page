import { useEffect, useRef } from 'react';

/**
 * One dot per core member, grouped into team clusters around a central "leadership" node.
 * Pulses travel along the links; dots drift and lean slightly toward the cursor.
 */
interface Cluster {
  name: string;
  count: number;
}

interface Props {
  clusters: Cluster[];
  leaders: number;
  active: boolean;
  accent: string;
  className?: string;
}

interface Dot {
  cluster: number; // -1 = leadership
  bx: number;
  by: number;
  x: number;
  y: number;
  phase: number;
  r: number;
}

export function TeamConstellation({ clusters, leaders, active, accent, className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 0;
    let h = 0;
    let dots: Dot[] = [];
    let centers: Array<{ x: number; y: number }> = [];
    let rafId = 0;
    let onScreen = true;
    let reveal = 0; // 0..1 build-up when the section becomes active
    const pointer = { x: -9999, y: -9999 };
    const pulses: Array<{ from: number; t: number; speed: number }> = [];

    const layout = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cx = w / 2;
      const cy = h / 2;
      const ring = Math.min(w, h) * 0.34;
      const spread = Math.min(w, h) * 0.11;
      centers = clusters.map((_, i) => {
        const a = (i / clusters.length) * Math.PI * 2 - Math.PI / 2;
        return { x: cx + Math.cos(a) * ring, y: cy + Math.sin(a) * ring };
      });

      dots = [];
      for (let i = 0; i < leaders; i++) {
        const a = (i / Math.max(1, leaders)) * Math.PI * 2;
        dots.push({ cluster: -1, bx: cx + Math.cos(a) * 10, by: cy + Math.sin(a) * 10, x: cx, y: cy, phase: i, r: 4.5 });
      }
      clusters.forEach((c, ci) => {
        for (let k = 0; k < c.count; k++) {
          const a = (k / c.count) * Math.PI * 2 + ci;
          const d = spread * (0.45 + ((k * 37) % 10) / 18);
          const bx = centers[ci].x + Math.cos(a) * d;
          const by = centers[ci].y + Math.sin(a) * d;
          dots.push({ cluster: ci, bx, by, x: bx, y: by, phase: ci * 1.7 + k, r: 2.6 });
        }
      });
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    };

    let last = performance.now();
    const tick = (now: number) => {
      rafId = 0;
      if (!onScreen) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const target = activeRef.current ? 1 : 0;
      reveal += (target - reveal) * (reduced ? 1 : Math.min(1, dt * 2.2));
      const time = now / 1000;

      ctx.clearRect(0, 0, w, h);
      if (reveal < 0.01) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      // positions: gentle drift + slight pull toward the cursor
      for (const d of dots) {
        const drift = reduced ? 0 : 3.2;
        let tx = d.bx + Math.sin(time * 0.6 + d.phase) * drift;
        let ty = d.by + Math.cos(time * 0.5 + d.phase * 1.3) * drift;
        const dx = pointer.x - tx;
        const dy = pointer.y - ty;
        const dist = Math.hypot(dx, dy);
        if (!reduced && dist < 140) {
          const pull = (1 - dist / 140) * 14;
          tx += (dx / (dist || 1)) * pull;
          ty += (dy / (dist || 1)) * pull;
        }
        d.x += (tx - d.x) * 0.12;
        d.y += (ty - d.y) * 0.12;
      }

      const lead = dots.filter((d) => d.cluster === -1);
      const leadX = lead.reduce((s, d) => s + d.x, 0) / Math.max(1, lead.length);
      const leadY = lead.reduce((s, d) => s + d.y, 0) / Math.max(1, lead.length);

      // links: members -> cluster hub, hubs -> leadership
      ctx.lineWidth = 1;
      clusters.forEach((_, ci) => {
        const members = dots.filter((d) => d.cluster === ci);
        const hx = members.reduce((s, d) => s + d.x, 0) / members.length;
        const hy = members.reduce((s, d) => s + d.y, 0) / members.length;
        const grow = Math.min(1, Math.max(0, reveal * 1.6 - ci * 0.1));
        ctx.strokeStyle = `rgba(244,239,232,${0.12 * grow})`;
        for (const m of members) {
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx + (m.x - hx) * grow, hy + (m.y - hy) * grow);
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(255,179,71,${0.22 * grow})`;
        ctx.setLineDash([3, 6]);
        ctx.beginPath();
        ctx.moveTo(leadX, leadY);
        ctx.lineTo(leadX + (hx - leadX) * grow, leadY + (hy - leadY) * grow);
        ctx.stroke();
        ctx.setLineDash([]);
        centers[ci] = { x: hx, y: hy };
      });

      // pulses travelling from a team hub to the leadership node
      if (!reduced && reveal > 0.9 && Math.random() < dt * 1.4) {
        pulses.push({ from: Math.floor(Math.random() * clusters.length), t: 0, speed: 0.5 + Math.random() * 0.4 });
      }
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.t += dt * p.speed;
        if (p.t >= 1) {
          pulses.splice(i, 1);
          continue;
        }
        const c = centers[p.from];
        const px = c.x + (leadX - c.x) * p.t;
        const py = c.y + (leadY - c.y) * p.t;
        ctx.fillStyle = accent;
        ctx.globalAlpha = Math.sin(p.t * Math.PI);
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // dots
      dots.forEach((d, i) => {
        const appear = Math.min(1, Math.max(0, reveal * 1.4 - (i / dots.length) * 0.4));
        if (appear <= 0) return;
        const isLead = d.cluster === -1;
        ctx.globalAlpha = appear;
        ctx.fillStyle = isLead ? accent : '#f4efe8';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * (0.6 + appear * 0.4), 0, Math.PI * 2);
        ctx.fill();
        if (isLead) {
          ctx.strokeStyle = accent;
          ctx.globalAlpha = appear * (0.35 + 0.25 * Math.sin(time * 2 + d.phase));
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r + 6, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;

      // team labels
      ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      clusters.forEach((c, ci) => {
        const hub = centers[ci];
        const out = { x: hub.x - leadX, y: hub.y - leadY };
        const len = Math.hypot(out.x, out.y) || 1;
        const lx = hub.x + (out.x / len) * 58;
        const ly = hub.y + (out.y / len) * 58 + 3;
        ctx.fillStyle = `rgba(244,239,232,${0.62 * reveal})`;
        ctx.fillText(c.name.toUpperCase(), lx, ly);
        ctx.fillStyle = `rgba(255,179,71,${0.48 * reveal})`;
        ctx.fillText(`${c.count} MEMBERS`, lx, ly + 13);
      });

      rafId = window.requestAnimationFrame(tick);
    };

    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(canvas);
    window.addEventListener('pointermove', onMove, { passive: true });
    const io = new IntersectionObserver((entries) => {
      onScreen = entries[0]?.isIntersecting ?? true;
      if (onScreen && !rafId) {
        last = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    });
    io.observe(canvas);
    rafId = window.requestAnimationFrame(tick);
    return () => {
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [clusters, leaders, accent]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`Club structure: ${clusters.map((c) => `${c.name} ${c.count}`).join(', ')}, led by the President and Vice President`}
      className={className}
    />
  );
}
