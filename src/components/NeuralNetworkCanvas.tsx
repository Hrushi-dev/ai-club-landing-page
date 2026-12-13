import { useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';

interface NeuralNetworkCanvasProps {
  /** Normalized scroll progress [0..1] for the neural network fly-through. */
  progressRef: MutableRefObject<number>;
  /** Pauses the WebGL loop when the hero section is offscreen. */
  isVisibleRef: MutableRefObject<boolean>;
  /** Overall opacity applied to the WebGL + bloom layers (dims behind Hero ASCII). */
  opacity?: number;
}

/**
 * Exact Three.js particle + bloom neural network fly-through ported from
 * "RUAS AI Club: cinematic neural network.html".
 */
export function NeuralNetworkCanvas({
  progressRef,
  isVisibleRef,
  opacity = 1,
}: NeuralNetworkCanvasProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const bloomRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const glCanvas = glRef.current;
    const bloomCanvas = bloomRef.current;
    if (!stage || !glCanvas || !bloomCanvas) return;

    const bloomCtx = bloomCanvas.getContext('2d');
    if (!bloomCtx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const port = window.innerHeight > window.innerWidth;
    const Q = window.innerWidth < 700 ? 0.5 : 1;
    const dpr = Math.min(window.devicePixelRatio || 1, port ? 1.5 : 1.75);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x010208);

    // Deterministic seeded PRNG matching the standalone HTML file
    let seed = 9;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const rr = (n: number) => (rnd() - 0.5) * n;
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const rv = (n: number) => V(rr(n), rr(n), rr(n));
    const dirv = () => {
      const v = rv(2);
      return v.lengthSq() > 1e-6 ? v.normalize() : V(1, 0, 0);
    };

    const pos: number[] = [];
    const col: number[] = [];
    const att: number[] = [];
    const CC = new THREE.Color();

    // One particle: position, colour, size, distance along strand, pulse phase, kind (0 fibre, 1 soma, 2 halo, 3 orb)
    const add = (
      v: THREE.Vector3,
      h: number,
      s: number,
      l: number,
      sz: number,
      u: number,
      ph: number,
      k: number,
    ) => {
      CC.setHSL(h, s, l);
      pos.push(v.x, v.y, v.z);
      col.push(CC.r, CC.g, CC.b);
      att.push(sz, u, ph, k);
    };

    const bz = (a: THREE.Vector3, m: THREE.Vector3, b: THREE.Vector3, s: number) =>
      a
        .clone()
        .multiplyScalar((1 - s) * (1 - s))
        .addScaledVector(m, 2 * s * (1 - s))
        .addScaledVector(b, s * s);

    // Fibrous glass tube: K strands twisting round a curved path, tapering from r0 to r1
    function tube(
      a: THREE.Vector3,
      b: THREE.Vector3,
      r0: number,
      r1: number,
      K: number,
      h: number,
      u0: number,
      u1: number,
      ph: number,
      bend: number,
    ) {
      const m = a.clone().lerp(b, 0.5).add(rv(bend));
      const ax = b.clone().sub(a).normalize();
      const n1 = ax.clone().cross(dirv()).normalize();
      const n2 = ax.clone().cross(n1);
      const n = Math.max(6, (a.distanceTo(b) * 45 * Q) | 0);
      for (let f = 0; f < K; f++) {
        const th = rnd() * 6.283;
        const rf = 0.3 + 0.7 * rnd();
        const tw = rr(3);
        for (let i = 0; i < n; i++) {
          const s = (i + rnd()) / n;
          const r = (r0 + (r1 - r0) * s) * rf;
          const t = th + tw * s;
          const u = u0 + (u1 - u0) * s;
          add(
            bz(a, m, b, s).addScaledVector(n1, Math.cos(t) * r).addScaledVector(n2, Math.sin(t) * r),
            h + rr(0.05),
            0.85,
            0.26 + 0.42 * (1 - u) + 0.2 * rnd(),
            1,
            u,
            ph,
            0,
          );
        }
      }
    }

    const rawNodes: Array<[number, number, number]> = [
      [0, 0, 0],
      [7, -2, -12],
      [-6, 3, -24],
      [5, 4, -36],
      [-4, -3, -48],
      [3, 0, -60],
      [-3, 2, -72],
      [0, 0, -84],
    ];
    const N = rawNodes.map((p, i) => ({
      q: V(p[0], p[1], p[2]),
      r: i > 6 ? 0.8 : 0.45 + rnd() * 0.12,
      h: 0.58 + (0.09 * i) / 7,
      ph: rnd(),
    }));

    // Dendrites: each branch splits in two or three, thinner and shorter
    function grow(
      p: THREE.Vector3,
      d: THREE.Vector3,
      len: number,
      rad: number,
      dep: number,
      u: number,
      o: (typeof N)[number],
    ) {
      const e = p.clone().addScaledVector(d, len).add(rv(len * 0.5));
      tube(p, e, rad, rad * 0.62, [6, 3, 2, 1][dep], o.h, u, u + 0.25, o.ph, len * 0.35);
      if (dep < 3) {
        const count = 2 + (rnd() < 0.45 ? 1 : 0);
        for (let c = 0; c < count; c++) {
          grow(e, d.clone().add(rv(1.4)).normalize(), len * 0.72, rad * 0.6, dep + 1, u + 0.25, o);
        }
      }
    }

    N.forEach((o) => {
      const count = 2600 * Q;
      for (let j = 0; j < count; j++) {
        const d = dirv();
        const b = 1 + 0.12 * Math.sin(d.x * 6) * Math.sin(d.y * 7) * Math.sin(d.z * 5);
        const core = rnd() < 0.3;
        add(
          d.multiplyScalar(o.r * (core ? 0.1 + rnd() * 0.38 : b * (0.94 + rnd() * 0.06))).add(o.q),
          o.h + rr(0.04),
          core ? 0.45 : 0.8,
          core ? 0.8 + 0.15 * rnd() : 0.5 + 0.25 * rnd(),
          1.2,
          0,
          o.ph,
          1,
        );
      }
      add(o.q, o.h, 0.9, 0.5, 40, 0, 0, 2);
      add(o.q, o.h, 0.7, 0.6, 14, 0, 0, 2);
      const branchCount = 6 + ((rnd() * 2) | 0);
      for (let i = 0; i < branchCount; i++) {
        const d = dirv();
        grow(o.q.clone().addScaledVector(d, o.r * 0.8), d, (2.4 * o.r) / 0.45, o.r * 0.42, 0, 0, o);
      }
    });

    // Axons: fine strands that flare where they meet the next cell
    N.slice(1).forEach((o, i) => {
      const a = N[i].q;
      const b = o.q;
      const m = a.clone().lerp(b, 0.5).add(rv(6));
      for (let f = 0; f < 10; f++) {
        const ph = rnd();
        const n = 260 * Q;
        for (let j = 0; j < n; j++) {
          const s = (j + rnd()) / n;
          const w = 0.03 + 0.8 * Math.pow(Math.abs(2 * s - 1), 7);
          add(
            bz(a, m, b, s).add(dirv().multiplyScalar(w * rnd())),
            o.h,
            0.8,
            0.45 + 0.25 * rnd(),
            1,
            s,
            ph,
            0,
          );
        }
      }
    });

    // Electric acid-lime axon tract
    const gcPoints: Array<[number, number, number]> = [
      [-22, -12, 0],
      [-10, -5, -14],
      [0, -1.5, -26],
      [9, 2.5, -38],
      [22, 8, -58],
    ];
    const gc = new THREE.CatmullRomCurve3(gcPoints.map((p) => V(p[0], p[1], p[2])));
    for (let f = 0; f < 70; f++) {
      const th = rnd() * 6.283;
      const rf = Math.sqrt(rnd());
      const tw = rr(4);
      const ph = rnd();
      const n = 420 * Q;
      for (let i = 0; i < n; i++) {
        const s = (i + rnd()) / n;
        const r = 0.42 * rf * (1 + 0.25 * Math.sin(s * 9 + f));
        const t = th + tw * s;
        add(
          gc.getPoint(s).add(V(0, Math.cos(t) * r, Math.sin(t) * r)),
          0.23 + rr(0.025),
          0.95,
          0.34 + 0.3 * rnd(),
          1,
          s,
          ph,
          0,
        );
      }
    }

    // Acid-lime bokeh and electric cobalt dotted trails
    for (let i = 0; i < 170; i++) {
      add(V(rr(40), rr(22), 8 - rnd() * 90), 0.23 + rr(0.025), 0.95, 0.55, 4 + rnd() * 8, rnd(), rnd(), 3);
    }
    for (let c = 0; c < 40; c++) {
      const a = V(rr(36), rr(18), -rnd() * 84);
      const b = a.clone().add(rv(14));
      const m = a.clone().lerp(b, 0.5).add(rv(6));
      const h = 0.59 + rnd() * 0.08;
      for (let i = 0; i < 70; i++) {
        add(bz(a, m, b, i / 70), h, 0.7, 0.6, 1.4, i / 70, rnd(), 0);
      }
    }

    // Camera path visiting each cell in turn
    const O: Array<[number, number, number]> = [
      [1.5, 0.8, 13],
      [3, 1, 6.5],
      [-3, 1.2, 7],
      [3, -1, 7],
      [-3.2, 1.5, 7.5],
      [3, 1, 7],
      [-3, -1, 7],
      [3, 1.5, 7],
      [0, 0, 13],
      [0, 0, 17],
    ];
    const T = [0, 0, 1, 2, 3, 4, 5, 6, 7, 7];
    const cm = new THREE.CatmullRomCurve3(
      O.map((o, i) => N[T[i]].q.clone().add(V(o[0], o[1], o[2]))),
    );
    const lk = new THREE.CatmullRomCurve3(T.map((i) => N[i].q.clone()));

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('col', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('a', new THREE.Float32BufferAttribute(att, 4));

    const uniforms = {
      time: { value: 0 },
      F: { value: 8 },
      A: { value: 0.03 },
      k: { value: 900 },
      dpr: { value: dpr },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 col;attribute vec4 a;uniform float time,F,A,k,dpr;varying vec3 vc;
void main(){vec3 x=position+.025*sin(time*.5+position.yzx*2.7+a.z*6.);
vec4 mv=viewMatrix*vec4(x,1.);float d=-mv.z;
float hl=step(1.5,a.w)*step(a.w,2.5),base=.016*a.x,sz=base+abs(d-F)*A*(1.-hl);
gl_PointSize=clamp(sz*k/d,1.5*dpr,mix(48.,200.,hl)*dpr);
float pu=pow(max(0.,1.-fract(time*.2+a.z-a.y*.8)),7.)*step(a.w,.5);
float al=.9*pow(base/sz,1.6)*smoothstep(.4,2.,d)*(1.-smoothstep(70.,120.,d))*mix(1.,.16,hl);
vc=col*(1.+pu*4.)*al;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 vc;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vc*pow(1.-d,1.4),1.);}`,
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    scene.add(pts);

    let W = 0;
    let H = 0;
    let p = reducedMotion ? 0.93 : progressRef.current;
    let last = 0;
    let mx = 0;
    let my = 0;
    let tx = 0;
    let ty = 0;
    let rafId = 0;

    const size = () => {
      W = stage.clientWidth || window.innerWidth;
      H = stage.clientHeight || window.innerHeight;
      renderer.setSize(W, H, false);
      cam.aspect = W / Math.max(1, H);
      cam.fov = H > W ? 62 : 45;
      cam.updateProjectionMatrix();
      uniforms.k.value = renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));
      bloomCanvas.width = Math.max(1, W >> 2);
      bloomCanvas.height = Math.max(1, H >> 2);
    };

    const onPointerMove = (e: PointerEvent) => {
      tx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      ty = 1 - (e.clientY / Math.max(1, window.innerHeight)) * 2;
    };

    const renderFrame = (ms: number) => {
      const dt = Math.min(0.05, (ms - last) / 1000 || 0.016);
      last = ms;
      const target = Math.min(1, Math.max(0, progressRef.current));
      p = reducedMotion ? 0.93 : p + (target - p) * (1 - Math.exp(-dt * 3));
      mx += (tx - mx) * 0.05;
      my += (ty - my) * 0.05;

      const time = ms / 1000;
      const look = lk.getPoint(p);
      const pc = cm
        .getPoint(p)
        .sub(look)
        .multiplyScalar(H > W ? 1.35 : 1)
        .add(look);
      const roll = 0.07 * Math.sin(p * 9) + mx * 0.03;

      cam.position.set(pc.x + Math.sin(time * 0.21) * 0.22, pc.y + Math.cos(time * 0.17) * 0.16, pc.z);
      cam.up.set(Math.sin(roll), Math.cos(roll), 0);
      cam.lookAt(look);
      cam.translateX(mx * 0.7);
      cam.translateY(my * 0.45);

      uniforms.time.value = time;
      uniforms.F.value = cam.position.distanceTo(look);

      renderer.render(scene, cam);
      bloomCtx.drawImage(renderer.domElement, 0, 0, bloomCanvas.width, bloomCanvas.height);
    };

    size();
    window.addEventListener('resize', size);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    if (reducedMotion) {
      renderFrame(0);
    } else {
      const loop = (ms: number) => {
        rafId = window.requestAnimationFrame(loop);
        if (!isVisibleRef.current) return;
        renderFrame(ms);
      };
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', size);
      window.removeEventListener('pointermove', onPointerMove);
      geo.dispose();
      mat.dispose();
      renderer.dispose();
    };
  }, [progressRef, isVisibleRef]);

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      style={{ opacity }}
      className="absolute inset-0 pointer-events-none transition-opacity duration-500 bg-[radial-gradient(80%_60%_at_60%_40%,#0b2166,#050816)]"
    >
      <canvas ref={glRef} className="absolute inset-0 w-full h-full block" />
      <canvas
        ref={bloomRef}
        className="absolute inset-0 w-full h-full block pointer-events-none mix-blend-screen opacity-85 [filter:blur(14px)_brightness(1.7)_saturate(1.25)]"
      />
      {/* Edge vignette matching midnight cobalt depth */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(120%_95%_at_50%_50%,transparent_52%,#050816_100%)]" />
    </div>
  );
}
