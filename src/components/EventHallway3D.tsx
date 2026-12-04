import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowLeft, ArrowRight, Expand, Minimize2 } from 'lucide-react';
import type { ClubEvent } from '../data/events';

interface EventHallway3DProps {
  events: ClubEvent[];
  onSelectEvent: (event: ClubEvent) => void;
  onSwitchToList?: () => void;
}

interface PrintSlotMeta {
  mesh: THREE.Mesh;
  event: ClubEvent;
  angle: number;
  isOuter: boolean;
}

interface Pose {
  th: number;
  r: number;
  yaw: number;
  y: number;
  pitch: number;
}

const R_OUTER = 18;
const R_INNER = 12.2;
const WALL_H = 6.2;
const PW = 1.36;
const PH = (1.36 * 763) / 567;
const PY = 1.95;

// Bounded curved corridor angles (forward = decreasing th)
const TH_BACK = 0.45;
const TH_END = -2.35;
const TH_WALK_MAX = 0.28;
const TH_WALK_MIN = TH_END + 0.22; // Stops player cleanly in front of the End Wall
const STEP_ANGLE = 0.22;

const POSTER_THEMES: Record<
  ClubEvent['category'],
  { bgTop: string; bgBot: string; ink: string; accent: string; sub: string }
> = {
  Workshop: {
    bgTop: '#161B26',
    bgBot: '#0E1118',
    ink: '#FBF8F1',
    accent: '#60A5FA',
    sub: 'COMPLETED WORKSHOP',
  },
  Hackathon: {
    bgTop: '#141414',
    bgBot: '#212631',
    ink: '#FAF9F5',
    accent: '#3B82F6',
    sub: 'COMPLETED HACKATHON',
  },
  Talk: {
    bgTop: '#FAF5E8',
    bgBot: '#EFE4CE',
    ink: '#3A3550',
    accent: '#2563EB',
    sub: 'COMPLETED SEMINAR',
  },
  Competition: {
    bgTop: '#1D2432',
    bgBot: '#121722',
    ink: '#FAF9F5',
    accent: '#93C5FD',
    sub: 'COMPLETED CHALLENGE',
  },
};

function isSmallScreen(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia(
    '(max-width: 819px), (orientation: portrait) and (max-width: 1100px), (orientation: landscape) and (max-height: 500px)',
  ).matches;
}

function makeVerticalGradientTexture(
  stops: Array<[number, string]>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [pos, col] of stops) grad.addColorStop(pos, col);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    512,
    512,
    (512 * R_INNER) / R_OUTER,
    512,
    512,
    512,
  );
  grad.addColorStop(0, '#EDD6B0');
  grad.addColorStop(0.55, '#F3E1C3');
  grad.addColorStop(1, '#EFDAB8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRadialDiscTexture(
  stops: Array<[number, string]>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [pos, col] of stops) grad.addColorStop(pos, col);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function drawEventPosterCanvas(
  canvas: HTMLCanvasElement,
  event: ClubEvent,
  loadedImage?: HTMLImageElement,
) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const theme = POSTER_THEMES[event.category];

  ctx.clearRect(0, 0, w, h);

  if (loadedImage) {
    const imgRatio = loadedImage.width / Math.max(1, loadedImage.height);
    const boxRatio = w / h;
    let dw = w;
    let dh = h;
    let dx = 0;
    let dy = 0;
    if (imgRatio > boxRatio) {
      dw = h * imgRatio;
      dx = (w - dw) / 2;
    } else {
      dh = w / imgRatio;
      dy = (h - dh) / 2;
    }
    ctx.drawImage(loadedImage, dx, dy, dw, dh);

    const scrim = ctx.createLinearGradient(0, h * 0.45, 0, h);
    scrim.addColorStop(0, 'rgba(14, 16, 22, 0)');
    scrim.addColorStop(1, 'rgba(14, 16, 22, 0.88)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 22px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`COMPLETED • ${event.accentLabel}`, 44, h - 138);

    ctx.font = '700 40px "Bricolage Grotesque", "Instrument Sans", sans-serif';
    const lines = wrapLines(ctx, event.title, w - 88, 2);
    lines.forEach((line, idx) => {
      ctx.fillText(line, 44, h - 86 + idx * 46);
    });
    return;
  }

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle =
    event.category === 'Talk'
      ? 'rgba(58, 53, 80, 0.12)'
      : 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.3, 185, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.3, 112, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.strokeStyle =
    event.category === 'Talk'
      ? 'rgba(58, 53, 80, 0.18)'
      : 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  ctx.fillStyle = theme.accent;
  ctx.font = '600 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(theme.sub, 56, 86);

  ctx.textAlign = 'right';
  ctx.fillStyle = theme.ink;
  ctx.globalAlpha = 0.65;
  ctx.fillText(event.accentLabel, w - 56, 86);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  ctx.fillStyle =
    event.category === 'Talk'
      ? 'rgba(58, 53, 80, 0.08)'
      : 'rgba(255, 255, 255, 0.1)';
  ctx.fillRect(56, 118, 224, 36);
  ctx.fillStyle = theme.ink;
  ctx.font = '500 17px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('ARCHIVE EDITION', 74, 142);

  ctx.fillStyle = theme.ink;
  ctx.globalAlpha = 0.08;
  ctx.font = '800 200px "Bricolage Grotesque", sans-serif';
  ctx.fillText(event.accentLabel.slice(-2), 48, h * 0.56);
  ctx.globalAlpha = 1;

  ctx.fillStyle = theme.ink;
  ctx.font = '700 46px "Bricolage Grotesque", "Instrument Sans", sans-serif';
  const titleLines = wrapLines(ctx, event.title, w - 112, 3);
  const startY = h - 255;
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 56, startY + idx * 54);
  });

  ctx.fillStyle = theme.ink;
  ctx.globalAlpha = 0.2;
  ctx.fillRect(56, h - 135, w - 112, 1.5);
  ctx.globalAlpha = 1;

  ctx.fillStyle = theme.accent;
  ctx.font = '600 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`${event.date.toUpperCase()}  •  ${event.time}`, 56, h - 94);

  ctx.fillStyle = theme.ink;
  ctx.globalAlpha = 0.72;
  ctx.font = '400 20px "Instrument Sans", sans-serif';
  const venueLabel = event.isOnline ? 'Online Session' : event.venue;
  const venueLines = wrapLines(ctx, venueLabel, w - 112, 1);
  if (venueLines[0]) ctx.fillText(venueLines[0], 56, h - 58);
  ctx.globalAlpha = 1;
}

function drawWallPlaqueCanvas(canvas: HTMLCanvasElement, event: ClubEvent) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#3A3550';
  ctx.font = '500 42px "Instrument Sans", Georgia, serif';
  ctx.fillText(`${event.category} • Completed`, 18, 66);

  ctx.font = 'italic 500 46px Georgia, "Newsreader", serif';
  const shortTitle =
    event.title.length > 26 ? `${event.title.slice(0, 24)}…` : event.title;
  ctx.fillText(shortTitle, 18, 134);

  ctx.fillStyle = 'rgba(58, 53, 80, 0.7)';
  ctx.font = '400 28px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`${event.date.toUpperCase()} · ${event.accentLabel}`, 18, 200);
}

function drawEndWallPlaqueCanvas(canvas: HTMLCanvasElement) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#FFFDF7');
  grad.addColorStop(1, '#F6ECD8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(58, 53, 80, 0.18)';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#2563EB';
  ctx.font = '600 28px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('END OF ARCHIVE CORRIDOR', w / 2, 165);

  ctx.fillStyle = '#3A3550';
  ctx.font = '700 108px "Bricolage Grotesque", "Instrument Sans", sans-serif';
  ctx.fillText('MORE EVENTS', w / 2, 315);
  ctx.fillText('COMING SOON', w / 2, 425);

  ctx.fillStyle = 'rgba(58, 53, 80, 0.25)';
  ctx.fillRect(w / 2 - 120, 480, 240, 2);

  ctx.fillStyle = 'rgba(58, 53, 80, 0.72)';
  ctx.font = '400 30px "Instrument Sans", sans-serif';
  ctx.fillText(
    'Future RUAS AI Club sprints, talks, and workshops will be framed here.',
    w / 2,
    555,
  );

  ctx.fillStyle = 'rgba(58, 53, 80, 0.55)';
  ctx.font = '500 24px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('USE S TO WALK BACK  •  ESC TO EXIT FULLSCREEN', w / 2, 625);
  ctx.textAlign = 'left';
}

export function EventHallway3D({
  events,
  onSelectEvent,
  onSwitchToList,
}: EventHallway3DProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [focusedEvent, setFocusedEvent] = useState<ClubEvent | null>(null);
  const [nearEndWall, setNearEndWall] = useState(false);
  const [veilOpacity, setVeilOpacity] = useState(1);

  const isFullscreenRef = useRef(false);
  isFullscreenRef.current = isFullscreen;
  const onSelectRef = useRef(onSelectEvent);
  onSelectRef.current = onSelectEvent;

  const controlsRef = useRef<{
    step: (dir: number) => void;
    stepBack: () => void;
  } | null>(null);

  // Lock body scroll when fullscreen player mode is active
  useEffect(() => {
    if (!isFullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isFullscreen]);

  useEffect(() => {
    const container = stageRef.current;
    if (!container || !events.length) return;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    let small = isSmallScreen();

    const walkOffset = () => (small ? 0.16 : 0.14);
    const getWalkPose = (th: number): Pose => ({
      th,
      r: small ? 15.4 : 15.6,
      yaw: small ? -0.42 : -0.3,
      y: small ? 1.9 : 1.92,
      pitch: small ? -0.1 : -0.12,
    });
    const getFocusPose = (angle: number, isOuter: boolean): Pose => ({
      th: angle,
      r: isOuter
        ? R_OUTER - (small ? 5.2 : 4.26)
        : R_INNER + (small ? 5.2 : 4.26),
      yaw: isOuter ? Math.PI / 2 : -Math.PI / 2,
      y: small ? PY - 1.05 : PY - 0.52,
      pitch: 0,
    });

    // Scene, camera, renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#FFF9EC');
    scene.fog = new THREE.Fog('#FFF9EC', 10, 46);

    const w0 = Math.max(1, container.clientWidth);
    const h0 = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(
      w0 >= h0 ? 56 : 70,
      w0 / h0,
      0.05,
      100,
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w0, h0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const disposables: Array<{ dispose: () => void }> = [];

    // Ring corridor surfaces (unlit MeshBasicMaterial + studio gradient textures)
    const outerWallTex = makeVerticalGradientTexture([
      [0, '#F5EBD8'],
      [0.2, '#FBF3E3'],
      [0.6, '#FBF3E3'],
      [0.86, '#F8EDD9'],
      [1, '#EFDFC4'],
    ]);
    const outerWallGeo = new THREE.CylinderGeometry(
      R_OUTER,
      R_OUTER,
      WALL_H,
      160,
      1,
      true,
    );
    const outerWallMat = new THREE.MeshBasicMaterial({
      map: outerWallTex,
      side: THREE.BackSide,
    });
    const outerWall = new THREE.Mesh(outerWallGeo, outerWallMat);
    outerWall.position.y = WALL_H / 2;
    scene.add(outerWall);

    const innerWallTex = makeVerticalGradientTexture([
      [0, '#F7EEDD'],
      [0.3, '#FFFAF0'],
      [0.8, '#FDF5E6'],
      [1, '#F1E1C6'],
    ]);
    const innerWallGeo = new THREE.CylinderGeometry(
      R_INNER,
      R_INNER,
      WALL_H,
      120,
      1,
      true,
    );
    const innerWallMat = new THREE.MeshBasicMaterial({
      map: innerWallTex,
      side: THREE.FrontSide,
    });
    const innerWall = new THREE.Mesh(innerWallGeo, innerWallMat);
    innerWall.position.y = WALL_H / 2;
    scene.add(innerWall);

    const floorTex = makeFloorTexture();
    const floorGeo = new THREE.CircleGeometry(R_OUTER, 160);
    const floorMat = new THREE.MeshBasicMaterial({ map: floorTex });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const ceilGeo = new THREE.CircleGeometry(R_OUTER, 160);
    const ceilMat = new THREE.MeshBasicMaterial({
      color: '#FAF1E0',
      side: THREE.BackSide,
    });
    const ceiling = new THREE.Mesh(ceilGeo, ceilMat);
    ceiling.rotation.x = -Math.PI / 2;
    ceiling.position.y = WALL_H;
    scene.add(ceiling);

    // Physical End Wall ("More Events Coming Soon") + Entrance Back Wall
    const corridorSpan = R_OUTER - R_INNER + 0.1;
    const midR = (R_OUTER + R_INNER) / 2;

    const endWallGeo = new THREE.PlaneGeometry(corridorSpan, WALL_H);
    const endWallMat = new THREE.MeshBasicMaterial({
      map: outerWallTex,
      side: THREE.DoubleSide,
    });

    const createEndCap = (angle: number, faceForward: boolean) => {
      const cap = new THREE.Group();
      const cx = midR * Math.cos(angle);
      const cz = midR * Math.sin(angle);
      cap.position.set(cx, WALL_H / 2, cz);
      // Orient perpendicular to radial chord along corridor tangent
      const tanX = Math.sin(angle) * (faceForward ? -1 : 1);
      const tanZ = -Math.cos(angle) * (faceForward ? -1 : 1);
      cap.lookAt(cx + tanX, WALL_H / 2, cz + tanZ);

      const wallMesh = new THREE.Mesh(endWallGeo, endWallMat);
      cap.add(wallMesh);
      scene.add(cap);
      return cap;
    };

    // End wall at TH_END facing back toward incoming player (+tangent direction)
    const endCap = createEndCap(TH_END, false);
    // Entrance back wall at TH_BACK facing forward along corridor
    createEndCap(TH_BACK, true);

    // End Wall Plaque ("MORE EVENTS COMING SOON")
    const endPlaqueCanvas = document.createElement('canvas');
    endPlaqueCanvas.width = 1400;
    endPlaqueCanvas.height = 740;
    drawEndWallPlaqueCanvas(endPlaqueCanvas);
    const endPlaqueTex = new THREE.CanvasTexture(endPlaqueCanvas);
    endPlaqueTex.colorSpace = THREE.SRGBColorSpace;
    const endPlaqueGeo = new THREE.PlaneGeometry(4.4, 2.32);
    const endPlaqueMat = new THREE.MeshBasicMaterial({ map: endPlaqueTex });
    const endPlaqueFrameGeo = new THREE.BoxGeometry(4.54, 2.46, 0.08);
    const endPlaqueFrameMat = new THREE.MeshBasicMaterial({ color: '#D3AA72' });

    const endFrameMesh = new THREE.Mesh(endPlaqueFrameGeo, endPlaqueFrameMat);
    endFrameMesh.position.set(0, -0.75, 0.04);
    endCap.add(endFrameMesh);

    const endPlaqueMesh = new THREE.Mesh(endPlaqueGeo, endPlaqueMat);
    endPlaqueMesh.position.set(0, -0.75, 0.09);
    endCap.add(endPlaqueMesh);

    disposables.push(
      outerWallTex,
      outerWallGeo,
      outerWallMat,
      innerWallTex,
      innerWallGeo,
      innerWallMat,
      floorTex,
      floorGeo,
      floorMat,
      ceilGeo,
      ceilMat,
      endWallGeo,
      endWallMat,
      endPlaqueTex,
      endPlaqueGeo,
      endPlaqueMat,
      endPlaqueFrameGeo,
      endPlaqueFrameMat,
    );

    // Shared frame/halo/shadow geometries & textures
    const haloTex = makeRadialDiscTexture([
      [0, 'rgba(255,255,255,0.95)'],
      [0.35, 'rgba(255,255,255,0.95)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    const shadowTex = makeRadialDiscTexture([
      [0, 'rgba(120,90,50,0.28)'],
      [0.25, 'rgba(120,90,50,0.28)'],
      [1, 'rgba(120,90,50,0)'],
    ]);
    const haloGeo = new THREE.PlaneGeometry(2.1 * PW, 1.75 * PH);
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      fog: true,
    });
    const shadowGeo = new THREE.PlaneGeometry(1.25 * PW, 1.18 * PH);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const frameGeo = new THREE.BoxGeometry(PW + 0.07, PH + 0.07, 0.06);
    const frameMat = new THREE.MeshBasicMaterial({ color: '#D3AA72' });
    const printGeo = new THREE.PlaneGeometry(PW, PH);
    const labelGeo = new THREE.PlaneGeometry(0.92, (0.92 * 260) / 640);

    disposables.push(
      haloTex,
      shadowTex,
      haloGeo,
      haloMat,
      shadowGeo,
      shadowMat,
      frameGeo,
      frameMat,
      printGeo,
      labelGeo,
    );

    // Build poster + plaque textures for completed events
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const posterTextures: THREE.CanvasTexture[] = [];
    const labelTextures: THREE.CanvasTexture[] = [];
    const plaqueData: Array<{
      canvas: HTMLCanvasElement;
      tex: THREE.CanvasTexture;
      event: ClubEvent;
    }> = [];

    events.forEach((ev, idx) => {
      const pCanvas = document.createElement('canvas');
      pCanvas.width = 600;
      pCanvas.height = 808;
      drawEventPosterCanvas(pCanvas, ev);
      const pTex = new THREE.CanvasTexture(pCanvas);
      pTex.colorSpace = THREE.SRGBColorSpace;
      pTex.anisotropy = maxAniso;
      posterTextures[idx] = pTex;
      disposables.push(pTex);

      if (ev.coverImage) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          drawEventPosterCanvas(pCanvas, ev, img);
          pTex.needsUpdate = true;
        };
        img.src = ev.coverImage;
      }

      const lCanvas = document.createElement('canvas');
      lCanvas.width = 640;
      lCanvas.height = 260;
      drawWallPlaqueCanvas(lCanvas, ev);
      const lTex = new THREE.CanvasTexture(lCanvas);
      lTex.colorSpace = THREE.SRGBColorSpace;
      lTex.anisotropy = maxAniso;
      labelTextures[idx] = lTex;
      plaqueData.push({ canvas: lCanvas, tex: lTex, event: ev });
      disposables.push(lTex);
    });

    const posterMats = posterTextures.map(
      (map) => new THREE.MeshBasicMaterial({ map }),
    );
    const labelMats = labelTextures.map(
      (map) =>
        new THREE.MeshBasicMaterial({
          map,
          transparent: true,
          depthWrite: false,
        }),
    );
    disposables.push(...posterMats, ...labelMats);

    // Mount framed completed events cleanly along the finite curved corridor
    const printMeshes: THREE.Mesh[] = [];
    const slotMap = new Map<THREE.Object3D, PrintSlotMeta>();

    const addSlot = (
      eventIdx: number,
      angle: number,
      radius: number,
      isOuter: boolean,
    ) => {
      const group = new THREE.Group();
      const px = radius * Math.cos(angle);
      const pz = radius * Math.sin(angle);
      group.position.set(px, 0, pz);
      if (isOuter) {
        group.lookAt(0, 0, 0);
      } else {
        group.lookAt(px * 2, 0, pz * 2);
      }

      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(0, PY + 0.05, 0.005);
      group.add(halo);

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.position.set(0.05, PY - 0.06, 0.01);
      group.add(shadow);

      const frame = new THREE.Mesh(frameGeo, frameMat);
      frame.position.set(0, PY, 0.045);
      group.add(frame);

      const printMesh = new THREE.Mesh(printGeo, posterMats[eventIdx]);
      printMesh.position.set(0, PY, 0.077);
      group.add(printMesh);

      const label = new THREE.Mesh(labelGeo, labelMats[eventIdx]);
      label.position.set(-PW / 2 + 0.46, PY - PH / 2 - 0.42, 0.02);
      group.add(label);

      scene.add(group);
      printMeshes.push(printMesh);
      slotMap.set(printMesh, {
        mesh: printMesh,
        event: events[eventIdx],
        angle,
        isOuter,
      });
    };

    const OUTER_COUNT = 10;
    const INNER_COUNT = 8;
    for (let s = 0; s < OUTER_COUNT; s++) {
      const angle = 0.04 - s * 0.21;
      addSlot(s % events.length, angle, 17.98, true);
    }
    for (let k = 0; k < INNER_COUNT; k++) {
      const angle = -0.06 - k * 0.24;
      addSlot((k + 1) % events.length, angle, 12.22, false);
    }

    // Re-draw text canvases once webfonts finish loading
    let alive = true;
    document.fonts?.ready.then(() => {
      if (!alive) return;
      drawEndWallPlaqueCanvas(endPlaqueCanvas);
      endPlaqueTex.needsUpdate = true;
      plaqueData.forEach(({ canvas, tex, event }) => {
        drawWallPlaqueCanvas(canvas, event);
        tex.needsUpdate = true;
      });
      events.forEach((ev, idx) => {
        if (!ev.coverImage) {
          const tex = posterTextures[idx];
          if (tex && tex.image instanceof HTMLCanvasElement) {
            drawEventPosterCanvas(tex.image, ev);
            tex.needsUpdate = true;
          }
        }
      });
    });

    // Camera & First-Person Player state
    const startTh = walkOffset();
    let targetTh = startTh;
    const pose: Pose = getWalkPose(startTh);
    let introStart = performance.now();
    let introActive = !reducedMotion;

    if (!reducedMotion) {
      pose.th = startTh + 0.14;
      pose.r -= 0.3;
    }

    // Fullscreen free-walk player state (world-space look azimuth + velocity)
    const pressedKeys = new Set<string>();
    const playerVel = { x: 0, z: 0 };
    let freeLookActive = false;
    let lookAzimuth = 0; // world yaw angle in XZ plane
    let lookPitch = -0.08;
    let walkBobPhase = 0;
    let lastEndWarning = false;

    // Focus glide state
    let focusedSlot: PrintSlotMeta | null = null;
    let glide: {
      active: boolean;
      start: number;
      dur: number;
      from: Pose;
      to: Pose;
    } | null = null;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDown = false;
    let dragMoved = false;
    let downX = 0;
    let downY = 0;
    let downTh = 0;
    let downAz = 0;
    let downPitch = 0;
    let hoverFocused = false;
    let isVisible = true;
    let rafId = 0;
    let lastTime = performance.now();

    const syncFreeLookFromPose = () => {
      const tanX = Math.sin(pose.th);
      const tanZ = -Math.cos(pose.th);
      const normX = Math.cos(pose.th);
      const normZ = Math.sin(pose.th);
      const dirX = Math.cos(pose.yaw) * tanX + Math.sin(pose.yaw) * normX;
      const dirZ = Math.cos(pose.yaw) * tanZ + Math.sin(pose.yaw) * normZ;
      lookAzimuth = Math.atan2(dirZ, dirX);
      lookPitch = pose.pitch;
      freeLookActive = true;
    };

    const setCameraFromPose = (p: Pose) => {
      const cx = p.r * Math.cos(p.th);
      const cz = p.r * Math.sin(p.th);
      camera.position.set(cx, p.y, cz);

      if (freeLookActive && isFullscreenRef.current && !focusedSlot && !glide?.active) {
        const dirX = Math.cos(lookAzimuth);
        const dirZ = Math.sin(lookAzimuth);
        camera.lookAt(cx + dirX, p.y + lookPitch, cz + dirZ);
        return;
      }

      const tanX = Math.sin(p.th);
      const tanZ = -Math.cos(p.th);
      const normX = Math.cos(p.th);
      const normZ = Math.sin(p.th);

      const dirX = Math.cos(p.yaw) * tanX + Math.sin(p.yaw) * normX;
      const dirZ = Math.cos(p.yaw) * tanZ + Math.sin(p.yaw) * normZ;
      camera.lookAt(cx + dirX, p.y + p.pitch, cz + dirZ);
    };

    const clampCorridorTh = (val: number) =>
      Math.max(TH_WALK_MIN, Math.min(TH_WALK_MAX, val));

    const shortAngleDiff = (target: number, current: number) => {
      let a = target;
      while (a - current > Math.PI) a -= Math.PI * 2;
      while (a - current < -Math.PI) a += Math.PI * 2;
      return a;
    };

    const startGlide = (to: Pose) => {
      introActive = false;
      freeLookActive = false;
      if (reducedMotion) {
        Object.assign(pose, to);
        glide = null;
        return;
      }
      glide = {
        active: true,
        start: performance.now(),
        dur: 950,
        from: { ...pose },
        to,
      };
    };

    const stepBack = () => {
      if (!focusedSlot) return;
      focusedSlot = null;
      hoverFocused = false;
      setIsFocused(false);
      setFocusedEvent(null);
      if (pillRef.current) pillRef.current.style.opacity = '0';

      const nextWalkTh = clampCorridorTh(pose.th + walkOffset());
      targetTh = nextWalkTh;
      startGlide(getWalkPose(nextWalkTh));
    };

    const focusOnSlot = (slot: PrintSlotMeta) => {
      focusedSlot = slot;
      hoverFocused = false;
      setIsFocused(true);
      setFocusedEvent(slot.event);
      const shortestTh = shortAngleDiff(slot.angle, pose.th);
      startGlide(getFocusPose(shortestTh, slot.isOuter));
    };

    const stepSlot = (dir: number) => {
      if (focusedSlot) stepBack();
      introActive = false;
      freeLookActive = false;
      const d = walkOffset();
      targetTh = clampCorridorTh(
        (Math.round((targetTh - d) / STEP_ANGLE) - dir) * STEP_ANGLE + d,
      );
    };

    controlsRef.current = { step: stepSlot, stepBack };

    const updateSize = () => {
      small = isSmallScreen();
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.fov = w >= h ? 56 : 70;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const hitTest = (clientX: number, clientY: number): PrintSlotMeta | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(printMeshes, false);
      if (!hits.length) return null;
      return slotMap.get(hits[0].object) ?? null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button > 0) return;
      pointerDown = true;
      dragMoved = false;
      downX = e.clientX;
      downY = e.clientY;
      downTh = targetTh;
      if (isFullscreenRef.current && !freeLookActive && !focusedSlot) {
        syncFreeLookFromPose();
      }
      downAz = lookAzimuth;
      downPitch = lookPitch;
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pointerDown) {
        const dx = e.clientX - downX;
        const dy = e.clientY - downY;
        if (!dragMoved && Math.hypot(dx, dy) >= 6) {
          dragMoved = true;
          introActive = false;
          if (focusedSlot) stepBack();
        }
        if (dragMoved) {
          if (isFullscreenRef.current) {
            // Free first-person mouse-look in Fullscreen Player Mode
            lookAzimuth = downAz - dx * 0.004;
            lookPitch = Math.max(-0.55, Math.min(0.55, downPitch + dy * 0.003));
            freeLookActive = true;
          } else {
            const primary = Math.abs(dx) > Math.abs(dy) ? dx : dy;
            const sens = small ? 0.0042 : 0.0022;
            targetTh = clampCorridorTh(downTh + primary * sens);
          }
        }
        return;
      }

      const hit = hitTest(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';

      if (focusedSlot && hit?.mesh === focusedSlot.mesh) {
        hoverFocused = true;
        if (pillRef.current && !small) {
          const rect = container.getBoundingClientRect();
          pillRef.current.style.left = `${e.clientX - rect.left}px`;
          pillRef.current.style.top = `${e.clientY - rect.top}px`;
          pillRef.current.style.opacity = '1';
        }
      } else {
        hoverFocused = false;
        if (pillRef.current && !small) {
          pillRef.current.style.opacity = '0';
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDown) return;
      pointerDown = false;
      renderer.domElement.style.cursor = 'grab';
      if (dragMoved) return;

      const hit = hitTest(e.clientX, e.clientY);
      if (focusedSlot) {
        if (hit && hit.mesh === focusedSlot.mesh) {
          onSelectRef.current(focusedSlot.event);
        } else if (hit) {
          focusOnSlot(hit);
        } else {
          stepBack();
        }
      } else if (hit) {
        focusOnSlot(hit);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!isFullscreenRef.current) return;
      e.preventDefault();
      introActive = false;
      freeLookActive = false;
      if (focusedSlot) stepBack();
      const mult = e.deltaMode === 1 ? 33 : 1;
      targetTh = clampCorridorTh(targetTh - e.deltaY * mult * 0.0016);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isFullscreenRef.current) return;

      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;

      const code = e.code;
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight'
      ) {
        e.preventDefault();
        pressedKeys.add(code);
        introActive = false;
        if (focusedSlot) {
          focusedSlot = null;
          setIsFocused(false);
          setFocusedEvent(null);
          if (pillRef.current) pillRef.current.style.opacity = '0';
          glide = null;
        }
        if (!freeLookActive) {
          syncFreeLookFromPose();
        }
      } else if (e.key === 'Escape') {
        if (focusedSlot) {
          stepBack();
        } else {
          setIsFullscreen(false);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.code);
    };

    const onBlur = () => {
      pressedKeys.clear();
    };

    const veilTimer = window.setTimeout(() => setVeilOpacity(0), 120);

    const animate = (now: number) => {
      if (!alive) return;
      if (!isVisible && !isFullscreenRef.current) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (glide?.active) {
        const t = Math.min(1, (now - glide.start) / glide.dur);
        const eTh = 1 - Math.pow(1 - t, 4);
        const eYaw = 1 - Math.pow(1 - t, 2);
        const eCubic = 1 - Math.pow(1 - t, 3);
        pose.th = glide.from.th + (glide.to.th - glide.from.th) * eTh;
        pose.yaw = glide.from.yaw + (glide.to.yaw - glide.from.yaw) * eYaw;
        pose.r = glide.from.r + (glide.to.r - glide.from.r) * eCubic;
        pose.y = glide.from.y + (glide.to.y - glide.from.y) * eCubic;
        pose.pitch = glide.from.pitch + (glide.to.pitch - glide.from.pitch) * eCubic;
        if (t >= 1) glide.active = false;
      } else if (introActive) {
        const t = Math.min(1, (now - introStart) / 1400);
        const ease = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
        const target = getWalkPose(startTh);
        pose.th = startTh + 0.14 * (1 - ease);
        pose.r = target.r - 0.3 * (1 - ease);
        pose.yaw = target.yaw;
        pose.y = target.y;
        pose.pitch = target.pitch;
        if (t >= 1) introActive = false;
      } else if (isFullscreenRef.current && freeLookActive && !focusedSlot) {
        // First-Person Game Player Movement (WASD + Shift sprint + Wall Collision)
        const moveFwd =
          (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp') ? 1 : 0) -
          (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown') ? 1 : 0);
        const moveRight =
          (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight') ? 1 : 0) -
          (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft') ? 1 : 0);

        const sprint =
          pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight')
            ? 1.55
            : 1;
        const speed = 4.6 * sprint;

        const fwdX = Math.cos(lookAzimuth);
        const fwdZ = Math.sin(lookAzimuth);
        const rightX = -Math.sin(lookAzimuth);
        const rightZ = Math.cos(lookAzimuth);

        let wantX = fwdX * moveFwd + rightX * moveRight;
        let wantZ = fwdZ * moveFwd + rightZ * moveRight;
        const len = Math.hypot(wantX, wantZ);
        if (len > 0.001) {
          wantX = (wantX / len) * speed;
          wantZ = (wantZ / len) * speed;
        }

        const accel = reducedMotion ? 1 : 1 - Math.exp(-dt * 11);
        playerVel.x += (wantX - playerVel.x) * accel;
        playerVel.z += (wantZ - playerVel.z) * accel;

        const px = pose.r * Math.cos(pose.th) + playerVel.x * dt;
        const pz = pose.r * Math.sin(pose.th) + playerVel.z * dt;

        // Convert back to polar (r, th) keeping th continuous and clamped to physical corridor walls
        const nextR = Math.max(
          R_INNER + 0.95,
          Math.min(R_OUTER - 0.95, Math.hypot(px, pz)),
        );
        const rawTh = Math.atan2(pz, px);
        const contTh = shortAngleDiff(rawTh, pose.th);
        const nextTh = clampCorridorTh(contTh);

        pose.r = nextR;
        pose.th = nextTh;
        targetTh = nextTh;

        const moveSpeed = Math.hypot(playerVel.x, playerVel.z);
        if (!reducedMotion && moveSpeed > 0.2) {
          walkBobPhase += dt * moveSpeed * 2.1;
          pose.y = 1.92 + Math.sin(walkBobPhase) * 0.024;
        } else {
          pose.y += (1.92 - pose.y) * 0.15;
        }
      } else if (!focusedSlot) {
        const follow = reducedMotion ? 1 : 1 - Math.exp(-dt / 0.36);
        pose.th += (targetTh - pose.th) * follow;
        const walkTarget = getWalkPose(pose.th);
        pose.r += (walkTarget.r - pose.r) * follow;
        pose.yaw += (walkTarget.yaw - pose.yaw) * follow;
        pose.y += (walkTarget.y - pose.y) * follow;
        pose.pitch += (walkTarget.pitch - pose.pitch) * follow;
      }

      // Check proximity to the "More Events Coming Soon" end wall
      const atEnd = pose.th <= TH_WALK_MIN + 0.25;
      if (atEnd !== lastEndWarning) {
        lastEndWarning = atEnd;
        setNearEndWall(atEnd);
      }

      setCameraFromPose(pose);
      renderer.render(scene, camera);

      if (pillRef.current && focusedSlot && (small || hoverFocused)) {
        if (small) {
          const p = focusedSlot.mesh.getWorldPosition(new THREE.Vector3());
          p.project(camera);
          const rect = container.getBoundingClientRect();
          pillRef.current.style.left = `${((p.x + 1) * 0.5 * rect.width).toFixed(1)}px`;
          pillRef.current.style.top = `${(((1 - p.y) * 0.5 + 0.05) * rect.height).toFixed(1)}px`;
          pillRef.current.style.opacity = '1';
        }
      } else if (pillRef.current && !hoverFocused) {
        pillRef.current.style.opacity = '0';
      }

      rafId = window.requestAnimationFrame(animate);
    };

    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);

    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        const nextVis = entries[0]?.isIntersecting ?? true;
        if (nextVis && !isVisible) {
          isVisible = true;
          lastTime = performance.now();
          if (!rafId) rafId = window.requestAnimationFrame(animate);
        } else if (!nextVis && isVisible && !isFullscreenRef.current) {
          isVisible = false;
        }
      },
      { threshold: 0.02 },
    );
    visibilityObserver.observe(container);

    const domEl = renderer.domElement;
    domEl.style.touchAction = 'none';
    domEl.style.cursor = 'grab';
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    rafId = window.requestAnimationFrame(animate);

    return () => {
      alive = false;
      window.clearTimeout(veilTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (domEl.parentNode === container) container.removeChild(domEl);
      controlsRef.current = null;
    };
  }, [events]);

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-[90] bg-[#FFF9EC] text-[#3A3550] select-none'
          : 'relative w-full h-[560px] sm:h-[680px] rounded-3xl overflow-hidden border border-black/10 bg-[#FFF9EC] text-[#3A3550] shadow-[0_14px_42px_rgba(20,20,20,0.06)] select-none'
      }
    >
      {/* WebGL Curved Passage */}
      <div ref={stageRef} className="absolute inset-0 w-full h-full" />

      {/* Entrance Veil */}
      <div
        aria-hidden="true"
        style={{ opacity: veilOpacity }}
        className="absolute inset-0 bg-[#FFF9EC] pointer-events-none transition-opacity duration-700 ease-out z-10"
      />

      {/* Top Controls & Player HUD */}
      <div className="absolute top-4 sm:top-5 left-4 sm:left-6 right-4 sm:right-6 z-20 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-[#FFF9EC]/90 backdrop-blur-md border border-[#3A3550]/15 px-3.5 py-1.5 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-blue-600" />
          <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#3A3550]">
            {isFullscreen
              ? 'WASD Move • Shift Sprint • Drag Look • Click Poster'
              : `Completed Events Hall • ${events.length} Past Editions`}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {nearEndWall && (
            <span className="hidden sm:inline-flex items-center rounded-full bg-[#3A3550] text-[#FFF9EC] px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em]">
              More Events Coming Soon
            </span>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#3A3550] hover:bg-blue-600 text-[#FFF9EC] px-4 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] transition-colors cursor-pointer shadow-xs"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                Exit Player Mode
              </>
            ) : (
              <>
                <Expand className="w-3.5 h-3.5" />
                Fullscreen Walk (WASD)
              </>
            )}
          </button>
        </div>
      </div>

      {/* Left Round Navigation Arrows */}
      <div className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-2.5 pointer-events-auto">
        <button
          type="button"
          onClick={() => controlsRef.current?.step(-1)}
          aria-label="Walk backward along corridor"
          className="w-11 h-11 rounded-full border border-[#3A3550]/80 bg-[#FFF9EC]/75 backdrop-blur-xs text-[#3A3550] hover:bg-[#3A3550] hover:text-[#FFF9EC] flex items-center justify-center transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => controlsRef.current?.step(1)}
          aria-label="Walk forward along corridor"
          className="w-11 h-11 rounded-full border border-[#3A3550]/80 bg-[#FFF9EC]/75 backdrop-blur-xs text-[#3A3550] hover:bg-[#3A3550] hover:text-[#FFF9EC] flex items-center justify-center transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Caption + Hint + List Toggle */}
      <div className="absolute bottom-4 sm:bottom-6 left-4 sm:left-6 right-4 sm:right-6 z-20 flex flex-col sm:flex-row sm:items-end justify-between gap-4 pointer-events-none">
        <div className="pointer-events-auto">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#3A3550]/75 mb-1">
            Completed Archive Corridor
          </p>
          <div className="flex flex-wrap items-end gap-4">
            <h3 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-[#3A3550] leading-[0.86] uppercase">
              Past Events
            </h3>
            {onSwitchToList && (
              <button
                type="button"
                onClick={() => {
                  setIsFullscreen(false);
                  onSwitchToList();
                }}
                className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#3A3550] border-b border-[#3A3550] pb-0.5 hover:text-blue-600 hover:border-blue-600 transition-colors cursor-pointer"
              >
                View Archive Grid →
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:items-end gap-2.5 pointer-events-auto">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#3A3550]/75 sm:text-right leading-relaxed">
            {isFocused ? (
              <>
                Click frame to open {focusedEvent?.accentLabel ?? 'story'}
                <br />
                WASD, drag, or Esc to step back
              </>
            ) : isFullscreen ? (
              <>
                WASD to walk • Drag to look around
                <br />
                Walk to the end wall • Click any poster
              </>
            ) : (
              <>
                Drag or use arrows to browse past events
                <br />
                Enter Fullscreen Walk for WASD mode
              </>
            )}
          </p>

          {onSwitchToList && (
            <div className="inline-flex p-0.5 rounded-full border border-[#3A3550]/35 bg-[#FFF9EC]/85 backdrop-blur-xs">
              <span className="px-3.5 py-1 rounded-full bg-[#3A3550] text-[#FFF9EC] font-mono text-[10px] uppercase tracking-[0.14em]">
                3D Hallway
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsFullscreen(false);
                  onSwitchToList();
                }}
                className="px-3.5 py-1 rounded-full text-[#3A3550] hover:text-blue-600 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer"
              >
                Grid
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Floating Cursor Pill on Focused Poster */}
      <div
        ref={pillRef}
        style={{ opacity: 0 }}
        className="absolute -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none rounded-full bg-[#1e1b2b] text-white font-mono text-[10px] uppercase tracking-[0.14em] px-3.5 py-2 whitespace-nowrap shadow-lg transition-opacity duration-150"
      >
        Open Event Story
      </div>
    </div>
  );
}
