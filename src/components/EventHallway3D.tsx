import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowLeft, ArrowRight, Expand, Minimize2 } from 'lucide-react';
import type { ClubEvent } from '../data/events';

interface EventHallway3DProps {
  events: ClubEvent[];
  focusEventId?: string | null;
  onSelectEvent: (event: ClubEvent) => void;
  onSwitchToList?: () => void;
}

interface ExhibitSlot {
  index: number;
  mesh: THREE.Mesh;
  event: ClubEvent;
  pos: THREE.Vector3;
  rotY: number;
  collider: { minX: number; maxX: number; minZ: number; maxZ: number };
}

interface CamPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

const HALL_HALF_W = 12.6;
const HALL_Z_MAX = 11.4;
const CEIL_H = 7.8;

const PW = 1.82;
const PH = (1.82 * 763) / 567; // ~2.45 m museum poster height

function isSmallScreen(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia(
    '(max-width: 819px), (orientation: portrait) and (max-width: 1100px), (orientation: landscape) and (max-height: 500px)',
  ).matches;
}

function makeTerrazzoFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#EAE6DD';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle mineral stone / terrazzo aggregate flecks
  for (let i = 0; i < 11000; i++) {
    const rx = Math.abs((Math.sin(i * 19.31) * 43758.5453) % 1) * 1024;
    const ry = Math.abs((Math.sin(i * 47.17) * 43758.5453) % 1) * 1024;
    const tone = i % 5;
    ctx.fillStyle =
      tone === 0
        ? 'rgba(255,255,255,0.45)'
        : tone === 1
          ? 'rgba(180,174,162,0.28)'
          : 'rgba(130,126,118,0.16)';
    ctx.fillRect(rx, ry, tone === 0 ? 2 : 1.5, tone === 0 ? 2 : 1.5);
  }

  // Clean architectural limestone/terrazzo slab joints
  ctx.strokeStyle = 'rgba(145, 140, 130, 0.28)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 1024; p += 256) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(1024, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeArchitecturalPlasterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#F5F3EE');
  grad.addColorStop(0.55, '#EFECE5');
  grad.addColorStop(1, '#E3DFD6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const rx = Math.abs((Math.sin(i * 12.98) * 43758.5453) % 1) * 512;
    const ry = Math.abs((Math.sin(i * 78.23) * 43758.5453) % 1) * 512;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(140,136,128,0.06)';
    ctx.fillRect(rx, ry, 2, 2);
  }

  // Subtle architectural panel seams
  ctx.strokeStyle = 'rgba(160, 155, 145, 0.25)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= 512; x += 256) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Minimal dark anodized aluminum shadow-gap baseboard
  ctx.fillStyle = '#2B2D31';
  ctx.fillRect(0, 502, 512, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSoftShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 28, 128, 128, 128);
  grad.addColorStop(0, 'rgba(30, 32, 38, 0.28)');
  grad.addColorStop(0.55, 'rgba(30, 32, 38, 0.11)');
  grad.addColorStop(1, 'rgba(30, 32, 38, 0)');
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

function drawBespokeExhibitPoster(
  canvas: HTMLCanvasElement,
  event: ClubEvent,
  idx: number,
  loadedMedia?: HTMLImageElement | HTMLVideoElement,
) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  if (loadedMedia) {
    const mediaW =
      loadedMedia instanceof HTMLVideoElement ? loadedMedia.videoWidth : loadedMedia.width;
    const mediaH =
      loadedMedia instanceof HTMLVideoElement ? loadedMedia.videoHeight : loadedMedia.height;
    const imgRatio = mediaW / Math.max(1, mediaH);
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
    ctx.drawImage(loadedMedia, dx, dy, dw, dh);

    const scrim = ctx.createLinearGradient(0, h * 0.45, 0, h);
    scrim.addColorStop(0, 'rgba(20, 22, 26, 0)');
    scrim.addColorStop(1, 'rgba(20, 22, 26, 0.88)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#E8E3D9';
    ctx.font = '600 22px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`${event.category.toUpperCase()} • ${event.accentLabel}`, 52, h - 165);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 46px "Bricolage Grotesque", "Instrument Sans", sans-serif';
    const lines = wrapLines(ctx, event.title, w - 104, 2);
    lines.forEach((line, i) => ctx.fillText(line, 52, h - 106 + i * 52));
    return;
  }

  if (event.id === 'EVT-2025-04' || (event.category === 'Talk' && idx % 2 === 0)) {
    // Architectural Swiss Monograph (Bone paper + Neural schematic)
    ctx.fillStyle = '#FAF7F0';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#141619';
    ctx.fillRect(50, 50, w - 100, 2);
    ctx.font = '600 20px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`EXHIBIT 0${idx + 1} // ${event.accentLabel}`, 50, 90);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#b8ff2c';
    ctx.fillText(event.category.toUpperCase(), w - 50, 90);
    ctx.textAlign = 'left';

    const cx = w * 0.5;
    const cy = h * 0.41;
    const layers = [
      [cy - 135, 3],
      [cy - 45, 5],
      [cy + 45, 5],
      [cy + 135, 3],
    ];
    const layerCoords: Array<Array<[number, number]>> = layers.map(([ly, cnt]) => {
      const span = (cnt - 1) * 92;
      return Array.from({ length: cnt }, (_, k) => [cx - span / 2 + k * 92, ly]);
    });

    ctx.strokeStyle = 'rgba(20, 22, 25, 0.14)';
    ctx.lineWidth = 1.4;
    for (let l = 0; l < layerCoords.length - 1; l++) {
      for (const [x1, y1] of layerCoords[l]) {
        for (const [x2, y2] of layerCoords[l + 1]) {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
    }

    ctx.strokeStyle = '#b8ff2c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(layerCoords[0][1][0], layerCoords[0][1][1]);
    ctx.bezierCurveTo(
      cx + 225,
      cy - 90,
      cx + 225,
      cy + 90,
      layerCoords[3][1][0],
      layerCoords[3][1][1],
    );
    ctx.stroke();

    layerCoords.forEach((pts, li) => {
      pts.forEach(([nx, ny], ni) => {
        ctx.fillStyle = li === 0 || li === 3 || ni === 2 ? '#141619' : '#FAF7F0';
        ctx.strokeStyle = '#141619';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(nx, ny, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    });

    ctx.fillStyle = '#141619';
    ctx.font = 'italic 600 54px Georgia, "Newsreader", serif';
    const titleLines = wrapLines(ctx, event.title, w - 100, 3);
    titleLines.forEach((line, i) => ctx.fillText(line, 50, h - 270 + i * 58));

    ctx.fillStyle = 'rgba(20, 22, 25, 0.68)';
    ctx.font = '400 22px "Instrument Sans", sans-serif';
    const sumLines = wrapLines(ctx, event.summary, w - 100, 2);
    sumLines.forEach((line, i) => ctx.fillText(line, 50, h - 122 + i * 30));

    ctx.fillStyle = 'rgba(20, 22, 25, 0.18)';
    ctx.fillRect(50, h - 68, w - 100, 1.5);
    ctx.fillStyle = '#141619';
    ctx.font = '500 18px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`${event.date.toUpperCase()}  •  ${event.venue}`, 50, h - 40);
    return;
  }

  if (event.id === 'EVT-2025-05' || event.category === 'Competition') {
    // Contemporary Editorial Graphite & Warm Amber Topographic Poster
    ctx.fillStyle = '#1C1E22';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#D97736';
    ctx.fillRect(50, 50, w - 100, 8);

    ctx.save();
    ctx.beginPath();
    ctx.rect(50, 134, w - 100, 370);
    ctx.clip();
    ctx.fillStyle = '#141619';
    ctx.fillRect(50, 134, w - 100, 370);

    for (let ring = 1; ring <= 9; ring++) {
      ctx.strokeStyle =
        ring === 4
          ? '#b8ff2c'
          : ring % 2 === 0
            ? 'rgba(238, 244, 255, 0.24)'
            : 'rgba(184, 255, 44, 0.36)';
      ctx.lineWidth = ring === 4 ? 2.6 : 1.3;
      ctx.beginPath();
      for (let t = 0; t <= 64; t++) {
        const a = (t / 64) * Math.PI * 2;
        const wobble =
          1 +
          0.16 * Math.sin(a * 3 + ring * 0.4) +
          0.08 * Math.cos(a * 5 - ring * 0.3);
        const rx = ring * 28 * wobble;
        const ry = ring * 20 * wobble;
        const px = w * 0.54 + Math.cos(a) * rx;
        const py = 319 + Math.sin(a) * ry;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#E8E3D9';
    ctx.font = '600 20px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`EXHIBIT 0${idx + 1} // ${event.accentLabel}`, 50, 102);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#D97736';
    ctx.fillText(event.category.toUpperCase(), w - 50, 102);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#FAF7F0';
    ctx.font = '700 48px "Bricolage Grotesque", "Instrument Sans", sans-serif';
    const titleLines = wrapLines(ctx, event.title, w - 100, 3);
    titleLines.forEach((line, i) => ctx.fillText(line, 50, 578 + i * 54));

    ctx.fillStyle = 'rgba(250, 247, 240, 0.72)';
    ctx.font = '400 22px "Instrument Sans", sans-serif';
    const sumLines = wrapLines(ctx, event.summary, w - 100, 2);
    sumLines.forEach((line, i) => ctx.fillText(line, 50, 720 + i * 30));

    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(50, h - 68, w - 100, 1.5);
    ctx.fillStyle = '#E8E3D9';
    ctx.font = '500 18px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`${event.date.toUpperCase()}  •  ${event.venue}`, 50, h - 40);
    return;
  }

  // Fallback architectural Swiss poster for additional events
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#b8ff2c';
  ctx.fillRect(50, 50, 76, 8);
  ctx.fillStyle = '#141619';
  ctx.font = '700 48px "Bricolage Grotesque", sans-serif';
  wrapLines(ctx, event.title, w - 100, 3).forEach((l, i) =>
    ctx.fillText(l, 50, 220 + i * 56),
  );
  ctx.fillStyle = 'rgba(20, 22, 25, 0.72)';
  ctx.font = '400 23px "Instrument Sans", sans-serif';
  wrapLines(ctx, event.summary, w - 100, 3).forEach((l, i) =>
    ctx.fillText(l, 50, 460 + i * 32),
  );
  ctx.fillStyle = '#52525B';
  ctx.font = '500 19px "JetBrains Mono", monospace';
  ctx.fillText(`${event.date.toUpperCase()} • ${event.venue}`, 50, h - 54);
}

function drawLecternPlaque(canvas: HTMLCanvasElement, event: ClubEvent, idx: number) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FAF7F0';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(20, 22, 25, 0.15)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = '#b8ff2c';
  ctx.fillRect(36, 36, 8, 36);

  ctx.fillStyle = '#52525B';
  ctx.font = '600 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(
    `0${idx + 1}  •  ${event.category.toUpperCase()}  •  ${event.date.toUpperCase()}`,
    58,
    62,
  );

  ctx.fillStyle = '#141619';
  ctx.font = '700 40px "Bricolage Grotesque", "Instrument Sans", sans-serif';
  wrapLines(ctx, event.title, w - 72, 2).forEach((line, i) =>
    ctx.fillText(line, 36, 126 + i * 46),
  );

  ctx.fillStyle = 'rgba(20, 22, 25, 0.72)';
  ctx.font = '400 24px "Instrument Sans", sans-serif';
  wrapLines(ctx, event.summary, w - 72, 3).forEach((line, i) =>
    ctx.fillText(line, 36, 232 + i * 32),
  );

  ctx.fillStyle = '#b8ff2c';
  ctx.font = '600 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('CLICK POSTER TO INSPECT FULL ARCHIVE →', 36, h - 36);
}

function drawNorthFeatureWallCanvas(canvas: HTMLCanvasElement) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FAF7F0';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(20, 22, 25, 0.14)';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#b8ff2c';
  ctx.font = '600 24px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('RUAS AI CLUB • EXHIBITION PAVILION', w / 2, 165);

  ctx.fillStyle = '#141619';
  ctx.font = '700 94px "Bricolage Grotesque", "Instrument Sans", sans-serif';
  ctx.fillText('MORE EVENTS', w / 2, 315);
  ctx.fillText('COMING SOON', w / 2, 422);

  ctx.fillStyle = 'rgba(20, 22, 25, 0.2)';
  ctx.fillRect(w / 2 - 90, 478, 180, 2);

  ctx.fillStyle = 'rgba(20, 22, 25, 0.68)';
  ctx.font = '400 30px "Instrument Sans", sans-serif';
  ctx.fillText(
    'Future workshops, research talks, and build sprints will be curated here.',
    w / 2,
    552,
  );
  ctx.textAlign = 'left';
}

export function EventHallway3D({
  events,
  focusEventId,
  onSelectEvent,
  onSwitchToList,
}: EventHallway3DProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [focusedEvent, setFocusedEvent] = useState<ClubEvent | null>(null);
  const [activeExhibitIdx, setActiveExhibitIdx] = useState(0);
  const [veilOpacity, setVeilOpacity] = useState(1);

  const isFullscreenRef = useRef(false);
  isFullscreenRef.current = isFullscreen;
  const onSelectRef = useRef(onSelectEvent);
  onSelectRef.current = onSelectEvent;

  const controlsRef = useRef<{
    focusIndex: (idx: number) => void;
    cycleExhibit: (delta: number) => void;
    resetOverview: () => void;
  } | null>(null);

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

    // Scale Pavilion depth organically to accommodate any number of admin-added events
    const hallZMin = Math.min(
      -15.2,
      2.6 - Math.max(0, events.length - 1) * 5.8 - 6.8,
    );
    const hallD = HALL_Z_MAX - hallZMin;
    const hallCenterZ = (HALL_Z_MAX + hallZMin) / 2;

    // Warm obsidian & amber museum pavilion
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#050816');
    scene.fog = new THREE.Fog('#050816', 28, Math.max(68, hallD + 38));

    const w0 = Math.max(1, container.clientWidth);
    const h0 = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(
      w0 >= h0 ? 52 : 66,
      w0 / h0,
      0.05,
      120,
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w0, h0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const disposables: Array<{ dispose: () => void }> = [];

    // Natural White Daylight + Warm Architectural Museum Lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0xd8d3c8, 1.35);
    scene.add(hemi);

    const sunDaylight = new THREE.DirectionalLight(0xfffaf0, 0.95);
    sunDaylight.position.set(-16, 12, 6); // Streams softly from West glass curtain wall
    scene.add(sunDaylight);

    const fillLight = new THREE.DirectionalLight(0xf4f7fb, 0.45);
    fillLight.position.set(12, 8, 10);
    scene.add(fillLight);

    // Architectural Materials
    const floorTex = makeTerrazzoFloorTexture();
    const plasterTex = makeArchitecturalPlasterTexture();
    const shadowTex = makeSoftShadowTexture();

    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.34,
      metalness: 0.06,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: plasterTex,
      roughness: 0.88,
      metalness: 0.02,
    });
    const graphiteMat = new THREE.MeshStandardMaterial({
      color: '#26282C',
      roughness: 0.42,
      metalness: 0.55,
    });
    const warmOakMat = new THREE.MeshStandardMaterial({
      color: '#C7A983',
      roughness: 0.62,
      metalness: 0.04,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#eef4ff',
      transparent: true,
      opacity: 0.16,
      roughness: 0.08,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });

    disposables.push(
      floorTex,
      plasterTex,
      shadowTex,
      floorMat,
      wallMat,
      graphiteMat,
      warmOakMat,
      glassMat,
    );

    // 1. Wide Open Terrazzo Exhibition Floor (scales automatically with hallD)
    const hallW = HALL_HALF_W * 2;
    floorTex.repeat.set(6, Math.max(7, Math.round(hallD / 4)));
    plasterTex.repeat.set(Math.max(5, Math.round(hallD / 5.2)), 1);

    const floorGeo = new THREE.PlaneGeometry(hallW, hallD);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, hallCenterZ);
    scene.add(floorMesh);

    // 2. East Concrete/Plaster Wall & South Entrance Wall
    const eastWallGeo = new THREE.PlaneGeometry(hallD, CEIL_H);
    const eastWall = new THREE.Mesh(eastWallGeo, wallMat);
    eastWall.rotation.y = -Math.PI / 2;
    eastWall.position.set(HALL_HALF_W, CEIL_H / 2, hallCenterZ);
    scene.add(eastWall);

    const endWallGeo = new THREE.PlaneGeometry(hallW, CEIL_H);
    const northWall = new THREE.Mesh(endWallGeo, wallMat);
    northWall.position.set(0, CEIL_H / 2, hallZMin);
    scene.add(northWall);

    const southWall = new THREE.Mesh(endWallGeo, wallMat);
    southWall.rotation.y = Math.PI;
    southWall.position.set(0, CEIL_H / 2, HALL_Z_MAX);
    scene.add(southWall);

    // 3. West Floor-to-Ceiling Architectural Glass Curtain Wall + Courtyard Silhouettes
    const glassWallGeo = new THREE.PlaneGeometry(hallD, CEIL_H);
    const glassWall = new THREE.Mesh(glassWallGeo, glassMat);
    glassWall.rotation.y = Math.PI / 2;
    glassWall.position.set(-HALL_HALF_W, CEIL_H / 2, hallCenterZ);
    scene.add(glassWall);

    const mullionGeo = new THREE.BoxGeometry(0.14, CEIL_H, 0.18);
    for (let z = hallZMin; z <= HALL_Z_MAX + 0.01; z += 3.8) {
      const m = new THREE.Mesh(mullionGeo, graphiteMat);
      m.position.set(-HALL_HALF_W + 0.05, CEIL_H / 2, z);
      scene.add(m);
    }
    const transomGeo = new THREE.BoxGeometry(0.12, 0.12, hallD);
    const transom = new THREE.Mesh(transomGeo, graphiteMat);
    transom.position.set(-HALL_HALF_W + 0.05, 4.8, hallCenterZ);
    scene.add(transom);

    // Soft distant exterior courtyard plane outside glass so looking out feels bright & airy
    const extGroundGeo = new THREE.PlaneGeometry(40, hallD + 30);
    const extGroundMat = new THREE.MeshBasicMaterial({ color: '#140b06' });
    const extGround = new THREE.Mesh(extGroundGeo, extGroundMat);
    extGround.rotation.x = -Math.PI / 2;
    extGround.position.set(-HALL_HALF_W - 20, -0.05, hallCenterZ);
    scene.add(extGround);

    // 4. High Coffered Skylight Ceiling (7.8 m high)
    const ceilBeamGeo = new THREE.BoxGeometry(hallW, 0.36, 0.28);
    const ceilBeamMat = new THREE.MeshStandardMaterial({
      color: '#DCD8CF',
      roughness: 0.78,
      metalness: 0.08,
    });
    const skylightGeo = new THREE.PlaneGeometry(hallW - 1.2, 3.2);
    const skylightMat = new THREE.MeshBasicMaterial({ color: '#FFFDF8' });

    for (let z = hallZMin + 1.8; z <= HALL_Z_MAX - 1.0; z += 4.2) {
      const beam = new THREE.Mesh(ceilBeamGeo, ceilBeamMat);
      beam.position.set(0, CEIL_H - 0.18, z);
      scene.add(beam);

      const sky = new THREE.Mesh(skylightGeo, skylightMat);
      sky.rotation.x = Math.PI / 2;
      sky.position.set(0, CEIL_H - 0.02, z + 2.1);
      scene.add(sky);
    }

    // Structural architectural columns inside the hall framing the skylight bays
    const colGeo = new THREE.BoxGeometry(0.46, CEIL_H, 0.46);
    for (let cz = hallZMin + 4.7; cz <= HALL_Z_MAX - 3.5; cz += 8.4) {
      const colE = new THREE.Mesh(colGeo, graphiteMat);
      colE.position.set(HALL_HALF_W - 0.3, CEIL_H / 2, cz);
      scene.add(colE);
    }

    // 5. North Feature Wall ("MORE EVENTS COMING SOON") + Minimalist Gallery Bench
    const northCanvas = document.createElement('canvas');
    northCanvas.width = 1600;
    northCanvas.height = 900;
    drawNorthFeatureWallCanvas(northCanvas);
    const northTex = new THREE.CanvasTexture(northCanvas);
    northTex.colorSpace = THREE.SRGBColorSpace;

    const northFrameGeo = new THREE.BoxGeometry(5.6, 3.2, 0.08);
    const northPanelGeo = new THREE.PlaneGeometry(5.4, 3.04);
    const northPanelMat = new THREE.MeshBasicMaterial({ map: northTex });

    const northFrame = new THREE.Mesh(northFrameGeo, graphiteMat);
    northFrame.position.set(0, 2.75, hallZMin + 0.05);
    scene.add(northFrame);

    const northPanel = new THREE.Mesh(northPanelGeo, northPanelMat);
    northPanel.position.set(0, 2.75, hallZMin + 0.105);
    scene.add(northPanel);

    // Gallery lounge bench (warm oak seat + charcoal steel legs) in front of North wall
    const benchGroup = new THREE.Group();
    benchGroup.position.set(0, 0, hallZMin + 4.4);
    const benchTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.09, 0.72),
      warmOakMat,
    );
    benchTop.position.y = 0.46;
    benchGroup.add(benchTop);
    for (const lx of [-1.35, 1.35]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.42, 0.62),
        graphiteMat,
      );
      leg.position.set(lx, 0.21, 0);
      benchGroup.add(leg);
    }
    const benchShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.4),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    benchShadow.rotation.x = -Math.PI / 2;
    benchShadow.position.y = 0.005;
    benchGroup.add(benchShadow);
    scene.add(benchGroup);

    disposables.push(
      floorGeo,
      eastWallGeo,
      endWallGeo,
      glassWallGeo,
      mullionGeo,
      transomGeo,
      extGroundGeo,
      extGroundMat,
      ceilBeamGeo,
      ceilBeamMat,
      skylightGeo,
      skylightMat,
      colGeo,
      northTex,
      northFrameGeo,
      northPanelGeo,
      northPanelMat,
    );

    // 6. Freestanding Curated Exhibition Monoliths across the Open Floor
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const exhibitSlots: ExhibitSlot[] = [];
    const clickableMeshes: THREE.Mesh[] = [];
    const slotMap = new Map<THREE.Object3D, ExhibitSlot>();

    const posterGeo = new THREE.PlaneGeometry(PW, PH);
    const frameGeo = new THREE.BoxGeometry(PW + 0.14, PH + 0.14, 0.22);
    const plinthGeo = new THREE.BoxGeometry(PW + 0.64, 0.44, 0.86);
    const lecternGeo = new THREE.BoxGeometry(0.92, 0.96, 0.56);
    const lecternFaceGeo = new THREE.PlaneGeometry(0.84, 0.52);
    const amberAccentGeo = new THREE.BoxGeometry(PW + 0.14, 0.025, 0.24);
    const amberAccentMat = new THREE.MeshBasicMaterial({ color: '#b8ff2c' });

    disposables.push(
      posterGeo,
      frameGeo,
      plinthGeo,
      lecternGeo,
      lecternFaceGeo,
      amberAccentGeo,
      amberAccentMat,
    );

    const posterCanvases: Array<{
      canvas: HTMLCanvasElement;
      tex: THREE.CanvasTexture;
      event: ClubEvent;
      idx: number;
    }> = [];
    const lecternCanvases: Array<{
      canvas: HTMLCanvasElement;
      tex: THREE.CanvasTexture;
      event: ClubEvent;
      idx: number;
    }> = [];

    events.forEach((ev, idx) => {
      // Stagger exhibition islands across West and East exhibition zones
      const isLeftZone = idx % 2 === 0;
      const ex = isLeftZone ? -3.7 : 3.7;
      const ez = 2.6 - idx * 5.8;
      const rotY = isLeftZone ? 0.28 : -0.28;

      const island = new THREE.Group();
      island.position.set(ex, 0, ez);
      island.rotation.y = rotY;

      // Soft ambient shadow under the plinth
      const islandShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.5, 2.1),
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
        }),
      );
      islandShadow.rotation.x = -Math.PI / 2;
      islandShadow.position.y = 0.006;
      island.add(islandShadow);

      // Architectural Graphite Plinth Base
      const plinth = new THREE.Mesh(plinthGeo, graphiteMat);
      plinth.position.set(0, 0.22, 0);
      island.add(plinth);

      // Monolith Steel Frame + Subtle Warm Amber Architectural Cap Detail
      const monolithY = 0.44 + PH / 2 + 0.07;
      const frame = new THREE.Mesh(frameGeo, graphiteMat);
      frame.position.set(0, monolithY, 0);
      island.add(frame);

      const amberCap = new THREE.Mesh(amberAccentGeo, amberAccentMat);
      amberCap.position.set(0, 0.44 + PH + 0.14, 0);
      island.add(amberCap);

      // Warm museum spotlight pointing down onto the exhibit from above
      const spotLight = new THREE.PointLight(0xfff1dc, 2.2, 7.5, 1.5);
      spotLight.position.set(0, monolithY + PH / 2 + 1.1, 1.25);
      island.add(spotLight);

      // Bespoke Event Poster Texture (Front & Back of freestanding monolith!)
      const pCanvas = document.createElement('canvas');
      pCanvas.width = 680;
      pCanvas.height = 916;
      drawBespokeExhibitPoster(pCanvas, ev, idx);
      const pTex = new THREE.CanvasTexture(pCanvas);
      pTex.colorSpace = THREE.SRGBColorSpace;
      pTex.anisotropy = maxAniso;
      posterCanvases.push({ canvas: pCanvas, tex: pTex, event: ev, idx });
      disposables.push(pTex);

      if (ev.coverImage) {
        const img = new Image();
        if (
          !ev.coverImage.startsWith('data:') &&
          !ev.coverImage.startsWith('blob:')
        ) {
          img.crossOrigin = 'anonymous';
        }
        img.onload = () => {
          drawBespokeExhibitPoster(pCanvas, ev, idx, img);
          pTex.needsUpdate = true;
        };
        img.src = ev.coverImage;
      } else if (ev.videoUrl) {
        const vid = document.createElement('video');
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = 'metadata';
        if (
          !ev.videoUrl.startsWith('data:') &&
          !ev.videoUrl.startsWith('blob:')
        ) {
          vid.crossOrigin = 'anonymous';
        }
        vid.addEventListener(
          'loadeddata',
          () => {
            if (vid.videoWidth > 0) {
              drawBespokeExhibitPoster(pCanvas, ev, idx, vid);
              pTex.needsUpdate = true;
            }
          },
          { once: true },
        );
        vid.src = ev.videoUrl;
      }

      const pMat = new THREE.MeshBasicMaterial({ map: pTex });
      disposables.push(pMat);

      const frontPoster = new THREE.Mesh(posterGeo, pMat);
      frontPoster.position.set(0, monolithY, 0.116);
      island.add(frontPoster);

      const backPoster = new THREE.Mesh(posterGeo, pMat);
      backPoster.rotation.y = Math.PI;
      backPoster.position.set(0, monolithY, -0.116);
      island.add(backPoster);

      // Companion Architectural Info Lectern beside the monolith
      const lCanvas = document.createElement('canvas');
      lCanvas.width = 720;
      lCanvas.height = 445;
      drawLecternPlaque(lCanvas, ev, idx);
      const lTex = new THREE.CanvasTexture(lCanvas);
      lTex.colorSpace = THREE.SRGBColorSpace;
      lTex.anisotropy = maxAniso;
      lecternCanvases.push({ canvas: lCanvas, tex: lTex, event: ev, idx });
      disposables.push(lTex);

      const lecternX = isLeftZone ? PW / 2 + 0.85 : -(PW / 2 + 0.85);
      const lectern = new THREE.Mesh(lecternGeo, graphiteMat);
      lectern.position.set(lecternX, 0.48, 0.25);
      island.add(lectern);

      const lecternPlate = new THREE.Mesh(
        lecternFaceGeo,
        new THREE.MeshBasicMaterial({ map: lTex }),
      );
      lecternPlate.position.set(lecternX, 0.97, 0.25);
      lecternPlate.rotation.x = -Math.PI / 2 + 0.24;
      island.add(lecternPlate);

      scene.add(island);

      const slot: ExhibitSlot = {
        index: idx,
        mesh: frontPoster,
        event: ev,
        pos: new THREE.Vector3(ex, monolithY, ez),
        rotY,
        collider: {
          minX: ex - 1.6,
          maxX: ex + 1.6,
          minZ: ez - 0.85,
          maxZ: ez + 0.85,
        },
      };
      exhibitSlots.push(slot);
      clickableMeshes.push(frontPoster, backPoster);
      slotMap.set(frontPoster, slot);
      slotMap.set(backPoster, slot);
    });

    // Redraw canvases once fonts finish loading
    let alive = true;
    document.fonts?.ready.then(() => {
      if (!alive) return;
      drawNorthFeatureWallCanvas(northCanvas);
      northTex.needsUpdate = true;
      posterCanvases.forEach(({ canvas, tex, event, idx }) => {
        if (!event.coverImage) {
          drawBespokeExhibitPoster(canvas, event, idx);
          tex.needsUpdate = true;
        }
      });
      lecternCanvases.forEach(({ canvas, tex, event, idx }) => {
        drawLecternPlaque(canvas, event, idx);
        tex.needsUpdate = true;
      });
    });

    // Camera & Player Navigation State
    const OVERVIEW_POSE: CamPose = {
      x: 0,
      y: small ? 2.1 : 2.15,
      z: small ? 9.8 : 8.8,
      yaw: 0, // Looking straight down -Z across the sunlit exhibition pavilion
      pitch: -0.05,
    };

    const pose: CamPose = { ...OVERVIEW_POSE };
    const targetOverview: CamPose = { ...OVERVIEW_POSE };
    let focusedSlot: ExhibitSlot | null = null;

    const getFocusPose = (slot: ExhibitSlot): CamPose => {
      const dist = small ? 3.8 : 3.15;
      // Stand directly in front of the angled monolith
      const nx = Math.sin(slot.rotY);
      const nz = Math.cos(slot.rotY);
      return {
        x: slot.pos.x + nx * dist,
        y: slot.pos.y - 0.1,
        z: slot.pos.z + nz * dist,
        yaw: slot.rotY,
        pitch: -0.02,
      };
    };

    let glide: {
      active: boolean;
      start: number;
      dur: number;
      from: CamPose;
      to: CamPose;
    } | null = null;

    const pressedKeys = new Set<string>();
    const playerVel = { x: 0, z: 0 };
    let walkBobPhase = 0;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDown = false;
    let dragMoved = false;
    let downX = 0;
    let downY = 0;
    let downYaw = 0;
    let downPitch = 0;
    let downCamX = 0;
    let hoverFocused = false;
    let isVisible = true;
    let rafId = 0;
    let lastTime = performance.now();

    const shortAngle = (target: number, current: number) => {
      let a = target;
      while (a - current > Math.PI) a -= Math.PI * 2;
      while (a - current < -Math.PI) a += Math.PI * 2;
      return a;
    };

    const startGlide = (to: CamPose) => {
      if (reducedMotion) {
        Object.assign(pose, to);
        glide = null;
        return;
      }
      glide = {
        active: true,
        start: performance.now(),
        dur: 900,
        from: { ...pose },
        to: { ...to, yaw: shortAngle(to.yaw, pose.yaw) },
      };
    };

    const focusExhibit = (slot: ExhibitSlot) => {
      focusedSlot = slot;
      hoverFocused = false;
      setIsFocused(true);
      setFocusedEvent(slot.event);
      setActiveExhibitIdx(slot.index);
      startGlide(getFocusPose(slot));
    };

    const resetOverview = () => {
      focusedSlot = null;
      hoverFocused = false;
      setIsFocused(false);
      setFocusedEvent(null);
      if (pillRef.current) pillRef.current.style.opacity = '0';
      startGlide(OVERVIEW_POSE);
    };

    const cycleExhibit = (delta: number) => {
      if (!exhibitSlots.length) return;
      const nextIdx = focusedSlot
        ? (focusedSlot.index + delta + exhibitSlots.length) % exhibitSlots.length
        : delta > 0
          ? 0
          : exhibitSlots.length - 1;
      focusExhibit(exhibitSlots[nextIdx]);
    };

    controlsRef.current = {
      focusIndex: (idx: number) => {
        const s = exhibitSlots[idx];
        if (s) focusExhibit(s);
      },
      cycleExhibit,
      resetOverview,
    };

    const updateSize = () => {
      small = isSmallScreen();
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.fov = w >= h ? 52 : 66;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const hitTest = (clientX: number, clientY: number): ExhibitSlot | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (!hits.length) return null;
      return slotMap.get(hits[0].object) ?? null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button > 0) return;
      pointerDown = true;
      dragMoved = false;
      downX = e.clientX;
      downY = e.clientY;
      downYaw = pose.yaw;
      downPitch = pose.pitch;
      downCamX = targetOverview.x;
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pointerDown) {
        const dx = e.clientX - downX;
        const dy = e.clientY - downY;
        if (!dragMoved && Math.hypot(dx, dy) >= 6) {
          dragMoved = true;
          glide = null;
          if (focusedSlot) {
            focusedSlot = null;
            setIsFocused(false);
            setFocusedEvent(null);
            if (pillRef.current) pillRef.current.style.opacity = '0';
          }
        }
        if (dragMoved) {
          if (isFullscreenRef.current) {
            pose.yaw = downYaw + dx * 0.0038;
            pose.pitch = Math.max(-0.55, Math.min(0.55, downPitch + dy * 0.003));
          } else {
            pose.yaw = Math.max(-0.55, Math.min(0.55, downYaw + dx * 0.0022));
            targetOverview.x = Math.max(
              -3.5,
              Math.min(3.5, downCamX - dx * 0.008),
            );
          }
        }
        return;
      }

      const hit = hitTest(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';

      if (focusedSlot && hit?.event.id === focusedSlot.event.id) {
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
        if (hit && hit.event.id === focusedSlot.event.id) {
          onSelectRef.current(focusedSlot.event);
        } else if (hit) {
          focusExhibit(hit);
        } else {
          resetOverview();
        }
      } else if (hit) {
        focusExhibit(hit);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isFullscreenRef.current && !focusedSlot) return;
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;

      const code = e.code;

      // Cycle between exhibits
      if (
        code === 'KeyQ' ||
        code === 'BracketLeft' ||
        (!isFullscreenRef.current && (code === 'ArrowLeft' || code === 'ArrowUp'))
      ) {
        e.preventDefault();
        cycleExhibit(-1);
        return;
      }
      if (
        code === 'KeyE' ||
        code === 'BracketRight' ||
        (!isFullscreenRef.current && (code === 'ArrowRight' || code === 'ArrowDown'))
      ) {
        e.preventDefault();
        cycleExhibit(1);
        return;
      }
      if (code === 'Enter' && focusedSlot) {
        e.preventDefault();
        onSelectRef.current(focusedSlot.event);
        return;
      }

      if (!isFullscreenRef.current) {
        if (e.key === 'Escape' && focusedSlot) resetOverview();
        return;
      }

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
        glide = null;
        if (focusedSlot) {
          focusedSlot = null;
          setIsFocused(false);
          setFocusedEvent(null);
          if (pillRef.current) pillRef.current.style.opacity = '0';
        }
      } else if (e.key === 'Escape') {
        if (focusedSlot) {
          resetOverview();
        } else {
          setIsFullscreen(false);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => pressedKeys.delete(e.code);
    const onBlur = () => pressedKeys.clear();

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
        const ease = 1 - Math.pow(1 - t, 3);
        pose.x = glide.from.x + (glide.to.x - glide.from.x) * ease;
        pose.y = glide.from.y + (glide.to.y - glide.from.y) * ease;
        pose.z = glide.from.z + (glide.to.z - glide.from.z) * ease;
        pose.yaw = glide.from.yaw + (glide.to.yaw - glide.from.yaw) * ease;
        pose.pitch = glide.from.pitch + (glide.to.pitch - glide.from.pitch) * ease;
        if (t >= 1) glide.active = false;
      } else if (isFullscreenRef.current && !focusedSlot) {
        // First-Person Free Movement across the Open Pavilion (WASD + Shift)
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

        // Forward is (-sin(yaw), -cos(yaw)); Right is (cos(yaw), -sin(yaw))
        const fwdX = -Math.sin(pose.yaw);
        const fwdZ = -Math.cos(pose.yaw);
        const rightX = Math.cos(pose.yaw);
        const rightZ = -Math.sin(pose.yaw);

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

        let nx = Math.max(
          -HALL_HALF_W + 1.1,
          Math.min(HALL_HALF_W - 1.1, pose.x + playerVel.x * dt),
        );
        let nz = Math.max(
          hallZMin + 1.2,
          Math.min(HALL_Z_MAX - 1.2, pose.z + playerVel.z * dt),
        );

        // Soft collision around exhibit plinths
        for (const s of exhibitSlots) {
          const c = s.collider;
          if (nx > c.minX && nx < c.maxX && nz > c.minZ && nz < c.maxZ) {
            const dxMin = Math.abs(nx - c.minX);
            const dxMax = Math.abs(c.maxX - nx);
            const dzMin = Math.abs(nz - c.minZ);
            const dzMax = Math.abs(c.maxZ - nz);
            const minD = Math.min(dxMin, dxMax, dzMin, dzMax);
            if (minD === dxMin) nx = c.minX;
            else if (minD === dxMax) nx = c.maxX;
            else if (minD === dzMin) nz = c.minZ;
            else nz = c.maxZ;
          }
        }

        pose.x = nx;
        pose.z = nz;

        const moveSpeed = Math.hypot(playerVel.x, playerVel.z);
        if (!reducedMotion && moveSpeed > 0.2) {
          walkBobPhase += dt * moveSpeed * 2.1;
          pose.y = 2.05 + Math.sin(walkBobPhase) * 0.02;
        } else {
          pose.y += (2.05 - pose.y) * 0.15;
        }
      } else if (!focusedSlot && !pointerDown) {
        pose.x += (targetOverview.x - pose.x) * 0.08;
      }

      camera.position.set(pose.x, pose.y, pose.z);
      const lookX = pose.x - Math.sin(pose.yaw);
      const lookZ = pose.z - Math.cos(pose.yaw);
      camera.lookAt(lookX, pose.y + pose.pitch, lookZ);

      renderer.render(scene, camera);

      if (pillRef.current && focusedSlot && (small || hoverFocused)) {
        if (small) {
          const p = focusedSlot.pos.clone().project(camera);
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
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (domEl.parentNode === container) container.removeChild(domEl);
      controlsRef.current = null;
    };
  }, [events]);

  useEffect(() => {
    if (!focusEventId) return;
    const idx = events.findIndex((e) => e.id === focusEventId);
    if (idx === -1) return;
    const timer = window.setTimeout(() => {
      controlsRef.current?.focusIndex(idx);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [focusEventId, events]);

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-[90] bg-page-archive text-[#eef4ff] select-none'
          : 'relative w-full h-[560px] sm:h-[680px] rounded-2xl overflow-hidden border border-[#eef4ff]/15 bg-page-archive text-[#eef4ff] shadow-[0_14px_42px_rgba(0,0,0,0.45)] select-none'
      }
    >
      {/* WebGL Open Architectural Exhibition Pavilion */}
      <div ref={stageRef} className="absolute inset-0 w-full h-full" />

      {/* Entrance Veil */}
      <div
        aria-hidden="true"
        style={{ opacity: veilOpacity }}
        className="absolute inset-0 bg-[#050816] pointer-events-none transition-opacity duration-700 ease-out z-10"
      />

      {/* Minimal Architectural Header Controls */}
      <div className="absolute top-4 sm:top-5 left-4 sm:left-6 right-4 sm:right-6 z-20 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center gap-2.5 rounded-full bg-[#050816]/90 backdrop-blur-md border border-[#eef4ff]/15 px-3.5 py-1.5 shadow-xs">
          <span className="w-1.5 h-1.5 rounded-full bg-[#b8ff2c]" />
          <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#eef4ff]/90">
            {isFullscreen
              ? 'WASD Move • Drag Look • Q / E Switch Exhibit • Click Poster'
              : `RUAS Exhibition Pavilion • ${events.length} Curated Displays`}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {isFocused && (
            <button
              type="button"
              onClick={() => controlsRef.current?.resetOverview()}
              className="rounded-full bg-[#050816]/90 hover:bg-[#b8ff2c] hover:text-[#050816] backdrop-blur-md border border-[#eef4ff]/20 px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#eef4ff] transition-colors cursor-pointer"
            >
              Gallery Overview
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#b8ff2c] hover:brightness-105 text-[#050816] px-4 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] font-semibold transition-all cursor-pointer shadow-xs"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                Exit Pavilion
              </>
            ) : (
              <>
                <Expand className="w-3.5 h-3.5" />
                Enter Fullscreen
              </>
            )}
          </button>
        </div>
      </div>

      {/* Left Exhibit Cycle Arrows */}
      <div className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={() => controlsRef.current?.cycleExhibit(-1)}
          aria-label="Previous exhibition"
          className="w-10 h-10 rounded-full border border-[#eef4ff]/20 bg-[#050816]/90 backdrop-blur-xs text-[#eef4ff] hover:bg-[#b8ff2c] hover:text-[#050816] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => controlsRef.current?.cycleExhibit(1)}
          aria-label="Next exhibition"
          className="w-10 h-10 rounded-full border border-[#eef4ff]/20 bg-[#050816]/90 backdrop-blur-xs text-[#eef4ff] hover:bg-[#b8ff2c] hover:text-[#050816] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Exhibit Selector + Legend + Grid Toggle */}
      <div className="absolute bottom-4 sm:bottom-6 left-4 sm:left-6 right-4 sm:right-6 z-20 flex flex-col sm:flex-row sm:items-end justify-between gap-4 pointer-events-none">
        <div className="pointer-events-auto space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {events.map((ev, idx) => {
              const active = idx === activeExhibitIdx && isFocused;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => controlsRef.current?.focusIndex(idx)}
                  className={`px-3 py-1 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] border transition-colors cursor-pointer shadow-xs ${
                    active
                      ? 'bg-[#b8ff2c] border-[#b8ff2c] text-[#050816] font-semibold'
                      : 'bg-[#050816]/90 border-[#eef4ff]/20 text-[#eef4ff]/80 hover:border-[#b8ff2c] hover:text-[#b8ff2c]'
                  }`}
                >
                  0{idx + 1} · {ev.title.split(' ').slice(0, 2).join(' ')}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <h3 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#eef4ff] leading-[0.9]">
              Past Events
            </h3>
            {onSwitchToList && (
              <button
                type="button"
                onClick={() => {
                  setIsFullscreen(false);
                  onSwitchToList();
                }}
                className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#eef4ff]/80 border-b border-[#eef4ff]/35 pb-0.5 hover:text-[#b8ff2c] hover:border-[#b8ff2c] transition-colors cursor-pointer"
              >
                Archive Grid →
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:items-end gap-2.5 pointer-events-auto">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#eef4ff]/75 bg-[#050816]/85 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-[#eef4ff]/15 sm:text-right leading-relaxed">
            {isFocused ? (
              <>
                Click poster to open {focusedEvent?.accentLabel ?? 'exhibit'}
                <br />
                Esc or drag to step back
              </>
            ) : isFullscreen ? (
              <>
                WASD to walk • Drag to look around
                <br />
                Click any monolith to inspect
              </>
            ) : (
              <>
                Click an exhibit or drag to look around
                <br />
                Enter Fullscreen to walk with WASD
              </>
            )}
          </p>

          {onSwitchToList && (
            <div className="inline-flex p-0.5 rounded-full border border-[#eef4ff]/20 bg-[#050816]/90 backdrop-blur-xs shadow-xs">
              <span className="px-3.5 py-1 rounded-full bg-[#b8ff2c] text-[#050816] font-semibold font-mono text-[10px] uppercase tracking-[0.14em]">
                3D Pavilion
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsFullscreen(false);
                  onSwitchToList();
                }}
                className="px-3.5 py-1 rounded-full text-[#eef4ff]/75 hover:text-[#b8ff2c] font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer"
              >
                Grid
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Floating Cursor Pill on Focused Display */}
      <div
        ref={pillRef}
        style={{ opacity: 0 }}
        className="absolute -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none rounded-full bg-[#b8ff2c] text-[#050816] font-semibold font-mono text-[10px] uppercase tracking-[0.14em] px-3.5 py-2 whitespace-nowrap shadow-xl transition-opacity duration-150"
      >
        Open Exhibition
      </div>
    </div>
  );
}
