import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { ERAS } from '../game/data';
import { eraIndex, fmt } from '../game/engine';

export interface BaseCanvasHandle {
  fireLaserAt: (
    clientX: number,
    clientY: number,
    value: number,
    comboMult: number,
    boosting: boolean,
    isCrit?: boolean
  ) => void;
  fireCenterLaser: (
    value: number,
    comboMult: number,
    boosting: boolean,
    isCrit?: boolean
  ) => void;
  triggerWarpBurst: (strength?: number) => void;
  cheerAllWorkers: () => void;
}

interface BaseCanvasProps {
  pctRef: React.MutableRefObject<number>;
  countsRef: React.MutableRefObject<number[]>;
  boostingRef: React.MutableRefObject<boolean>;
  onStageTap?: (clientX: number, clientY: number) => void;
}

interface Worker {
  x: number; // normalized 0.08..0.92
  yOffset: number; // small depth offset -10..+20 px
  targetX: number;
  state: 'walk' | 'work' | 'hop';
  timer: number;
  hopVel: number;
  hopY: number;
  suitColor: string;
  accentColor: string;
  facing: 1 | -1;
  walkPhase: number;
}

interface Rover {
  x: number; // normalized 0.08..0.92
  vx: number;
  facing: 1 | -1;
  pauseTimer: number;
  wheelPhase: number;
}

interface LaserBeam {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  core: string;
  glow: string;
  width: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface SmokePuff {
  x: number;
  y: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface BaseStar {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}

function rgbStr(c: [number, number, number], a = 1) {
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

const SKY_TOP_STOPS: Array<{ p: number; c: [number, number, number] }> = [
  { p: 0, c: [6, 9, 20] },
  { p: 30, c: [11, 20, 42] },
  { p: 60, c: [20, 48, 84] },
  { p: 100, c: [28, 84, 148] },
];

const SKY_HORIZON_STOPS: Array<{ p: number; c: [number, number, number] }> = [
  { p: 0, c: [112, 46, 30] },
  { p: 30, c: [122, 74, 62] },
  { p: 60, c: [76, 126, 118] },
  { p: 100, c: [112, 182, 228] },
];

const GROUND_STOPS: Array<{ p: number; c: [number, number, number] }> = [
  { p: 0, c: [152, 66, 40] },
  { p: 35, c: [134, 74, 52] },
  { p: 65, c: [66, 116, 72] },
  { p: 100, c: [46, 120, 82] },
];

function sampleStops(stops: Array<{ p: number; c: [number, number, number] }>, p: number) {
  for (let i = 1; i < stops.length; i++) {
    if (p <= stops[i].p) {
      const lo = stops[i - 1];
      const hi = stops[i];
      return mixRgb(lo.c, hi.c, (p - lo.p) / (hi.p - lo.p));
    }
  }
  return stops[stops.length - 1].c;
}

const SUIT_PALETTES = [
  { suit: '#f1f5f9', accent: '#f5c542' },
  { suit: '#e2e8f0', accent: '#38bdf8' },
  { suit: '#f8fafc', accent: '#fb7185' },
  { suit: '#e5e7eb', accent: '#34d399' },
];

export const BaseCanvas = forwardRef<BaseCanvasHandle, BaseCanvasProps>(
  function BaseCanvas({ pctRef, countsRef, boostingRef, onStageTap }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const metricsRef = useRef({ w: 1, h: 1, horizonY: 400, groundY: 500 });
    const onStageTapRef = useRef(onStageTap);
    onStageTapRef.current = onStageTap;

    // Pooled FX buffers
    const lasersRef = useRef<LaserBeam[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    const smokeRef = useRef<SmokePuff[]>([]);
    const floatsRef = useRef<FloatingText[]>([]);
    const workersRef = useRef<Worker[]>([]);
    const roversRef = useRef<Rover[]>([]);
    const cursors = useRef({ laser: 0, particle: 0, smoke: 0, float: 0 });
    const traumaRef = useRef(0);
    const hitFlashRef = useRef(0);

    if (lasersRef.current.length === 0) {
      lasersRef.current = Array.from({ length: 18 }, () => ({
        active: false,
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 0,
        life: 0,
        maxLife: 0.2,
        core: '#fff',
        glow: '#38bdf8',
        width: 3,
      }));
      particlesRef.current = Array.from({ length: 160 }, () => ({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        life: 0,
        maxLife: 0.55,
        color: '#fff',
      }));
      floatsRef.current = Array.from({ length: 32 }, () => ({
        active: false,
        x: 0,
        y: 0,
        vy: -76,
        text: '',
        color: '#fff',
        size: 22,
        life: 0,
        maxLife: 0.85,
      }));
      // Start with 4 lively pioneer astronauts immediately so the base feels bustling
      workersRef.current = Array.from({ length: 14 }, (_, i) => {
        const pal = SUIT_PALETTES[i % SUIT_PALETTES.length];
        return {
          x: 0.2 + ((i * 0.145) % 0.6),
          yOffset: ((i % 4) - 1.5) * 9,
          targetX: 0.18 + ((i * 0.23 + 0.11) % 0.64),
          state: i % 2 === 0 ? 'walk' : 'work',
          timer: 1 + (i % 3) * 0.9,
          hopVel: 0,
          hopY: 0,
          suitColor: pal.suit,
          accentColor: pal.accent,
          facing: i % 2 === 0 ? 1 : -1,
          walkPhase: i * 1.1,
        };
      });
      roversRef.current = Array.from({ length: 3 }, (_, i) => ({
        x: 0.24 + i * 0.26,
        vx: (i % 2 === 0 ? 1 : -1) * 0.032,
        facing: i % 2 === 0 ? 1 : -1,
        pauseTimer: 0,
        wheelPhase: 0,
      }));
    }

    const spawnBurst = (
      tx: number,
      ty: number,
      value: number,
      comboMult: number,
      boosting: boolean,
      isCrit = false
    ) => {
      const m = metricsRef.current;
      const era = ERAS[eraIndex(pctRef.current)];
      const core = isCrit ? '#ffffff' : boosting ? '#fffceb' : era.laserCore;
      const glow = isCrit ? '#f5c542' : boosting ? '#f5c542' : era.laserGlow;

      const beamCount = isCrit ? 2 : 1;
      for (let b = 0; b < beamCount; b++) {
        const originX = tx + (Math.random() - 0.5) * m.w * 0.28 + (b === 1 ? 60 : 0);
        const beamIdx = cursors.current.laser++ % lasersRef.current.length;
        const beam = lasersRef.current[beamIdx];
        beam.active = true;
        beam.x1 = originX;
        beam.y1 = -16;
        beam.x2 = tx;
        beam.y2 = ty;
        beam.life = 0;
        beam.maxLife = isCrit ? 0.3 : boosting ? 0.26 : 0.22;
        beam.core = core;
        beam.glow = glow;
        beam.width = (isCrit ? 7.0 : boosting ? 5.2 : 3.4) + comboMult * 0.45;
      }

      // Make nearby workers (or all on crit!) hop happily
      const normX = tx / Math.max(1, m.w);
      for (let i = 0; i < workersRef.current.length; i++) {
        const wk = workersRef.current[i];
        if ((isCrit || Math.abs(wk.x - normX) < 0.14) && wk.hopY === 0) {
          wk.hopVel = -135 - Math.random() * 55;
          wk.state = 'hop';
        }
      }

      const sparkCount = 9 + Math.floor(comboMult * 2) + (isCrit ? 10 : 0);
      const colors = isCrit ? ['#ffffff', '#fde047', '#f5c542', '#fb923c'] : [core, glow, '#f5c542', '#eef4ff'];
      for (let i = 0; i < sparkCount; i++) {
        const pIdx = cursors.current.particle++ % particlesRef.current.length;
        const pt = particlesRef.current[pIdx];
        const a = -Math.PI * Math.random();
        const spd = 70 + Math.random() * (170 + comboMult * 20 + (isCrit ? 85 : 0));
        pt.active = true;
        pt.x = tx;
        pt.y = ty;
        pt.vx = Math.cos(a) * spd;
        pt.vy = Math.sin(a) * spd - 25;
        pt.size = (isCrit ? 2.8 : 2) + Math.random() * 3.8;
        pt.life = 0;
        pt.maxLife = 0.4 + Math.random() * 0.38;
        pt.color = colors[i % colors.length];
      }

      const fIdx = cursors.current.float++ % floatsRef.current.length;
      const fl = floatsRef.current[fIdx];
      fl.active = true;
      fl.x = tx + (Math.random() - 0.5) * 18;
      fl.y = ty - 20;
      fl.vy = isCrit ? -96 : -82;
      fl.text = isCrit ? `¡CRÍTICO +${fmt(value)}!` : `+${fmt(value)}`;
      fl.color = isCrit ? '#fde047' : boosting ? '#fde047' : comboMult >= 3 ? '#f5c542' : '#eef4ff';
      fl.size = isCrit ? Math.min(32, 23 + comboMult * 1.2) : Math.min(34, 20 + comboMult * 2 + (boosting ? 4 : 0));
      fl.life = 0;
      fl.maxLife = isCrit ? 1.05 : 0.85;

      traumaRef.current = Math.min(isCrit ? 0.6 : 0.45, traumaRef.current + (isCrit ? 0.28 : boosting ? 0.18 : 0.09));
      hitFlashRef.current = Math.min(0.95, hitFlashRef.current + (isCrit ? 0.72 : 0.42));
    };

    useImperativeHandle(ref, () => ({
      fireLaserAt(clientX, clientY, value, comboMult, boosting, isCrit = false) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        spawnBurst(clientX - rect.left, clientY - rect.top, value, comboMult, boosting, isCrit);
      },
      fireCenterLaser(value, comboMult, boosting, isCrit = false) {
        const m = metricsRef.current;
        const tx = m.w * (0.3 + Math.random() * 0.4);
        const ty = m.groundY - 8 + (Math.random() - 0.5) * 34;
        spawnBurst(tx, ty, value, comboMult, boosting, isCrit);
      },
      triggerWarpBurst(strength = 1) {
        traumaRef.current = Math.min(0.55, traumaRef.current + 0.2 * strength);
      },
      cheerAllWorkers() {
        for (let i = 0; i < workersRef.current.length; i++) {
          const wk = workersRef.current[i];
          if (wk.hopY === 0) {
            wk.hopVel = -140 - Math.random() * 55;
            wk.state = 'hop';
          }
        }
        hitFlashRef.current = Math.min(0.75, hitFlashRef.current + 0.35);
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // Offscreen static backdrop cache (sky, stars, Phobos, mesas, ground, landing pad, static dome hull)
      const bgCache = document.createElement('canvas');
      const bgCtx = bgCache.getContext('2d');
      let cachedKey = '';

      // Deterministic star positions so cache & twinkles stay cohesive
      const stars: BaseStar[] = Array.from({ length: 70 }, (_, i) => ({
        x: ((i * 73.137) % 100) / 100,
        y: ((i * 31.713) % 52) / 100,
        r: i % 5 === 0 ? 1.8 : i % 3 === 0 ? 1.3 : 0.9,
        phase: i * 1.7,
        speed: 0.7 + (i % 4) * 0.35,
      }));

      let dpr = 1;
      const updateSize = () => {
        const parent = canvas.parentElement;
        if (!parent) return;
        const rect = parent.getBoundingClientRect();
        dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(1, Math.floor(rect.width));
        const h = Math.max(1, Math.floor(rect.height));
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        metricsRef.current.w = w;
        metricsRef.current.h = h;
        metricsRef.current.horizonY = h * 0.52;
        metricsRef.current.groundY = h * 0.62;
        cachedKey = ''; // force re-bake on resize
      };

      const bakeBackdrop = (w: number, h: number, p: number, hasOcean: boolean, hasCity: boolean) => {
        if (!bgCtx) return;
        bgCache.width = Math.max(1, Math.floor(w));
        bgCache.height = Math.max(1, Math.floor(h));
        const horizonY = h * 0.52;
        const groundY = h * 0.62;
        const pf = p / 100;
        const skyTop = sampleStops(SKY_TOP_STOPS, p);
        const skyHor = sampleStops(SKY_HORIZON_STOPS, p);

        // 1. Atmospheric Sky gradient
        const skyGrad = bgCtx.createLinearGradient(0, 0, 0, horizonY);
        skyGrad.addColorStop(0, rgbStr(skyTop));
        skyGrad.addColorStop(0.68, rgbStr(mixRgb(skyTop, skyHor, 0.52)));
        skyGrad.addColorStop(1, rgbStr(skyHor));
        bgCtx.fillStyle = skyGrad;
        bgCtx.fillRect(0, 0, w, horizonY + 8);

        // 2. Crisp static stars fading gently as blue sky thickens
        const starVis = Math.max(0.16, 1 - pf * 0.8);
        for (let i = 0; i < stars.length; i++) {
          const st = stars[i];
          bgCtx.globalAlpha = (i % 4 === 0 ? 0.85 : 0.48) * starVis;
          bgCtx.fillStyle = i % 7 === 0 ? '#fde68a' : '#eef4ff';
          bgCtx.fillRect(st.x * w, st.y * h, st.r * 1.4, st.r * 1.4);
        }
        bgCtx.globalAlpha = 1;

        // 3. Soft warm horizon sun glow behind western mesa
        const sunX = w * 0.28;
        const sunY = horizonY - 22;
        const sunGlow = bgCtx.createRadialGradient(sunX, sunY, 8, sunX, sunY, Math.min(w, h) * 0.42);
        sunGlow.addColorStop(0, pf > 0.6 ? 'rgba(255, 248, 220, 0.48)' : 'rgba(245, 165, 92, 0.36)');
        sunGlow.addColorStop(0.45, pf > 0.6 ? 'rgba(134, 210, 255, 0.14)' : 'rgba(196, 86, 48, 0.14)');
        sunGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        bgCtx.fillStyle = sunGlow;
        bgCtx.fillRect(0, 0, w, horizonY + 40);

        // 4. Crisp crescent Phobos moon (lit-side glow only so shadow side blends cleanly into sky)
        const moonX = w * 0.77;
        const moonY = h * 0.29;
        const moonR = Math.min(w, h) * 0.05;
        const mHalo = bgCtx.createRadialGradient(
          moonX - moonR * 0.35,
          moonY + moonR * 0.1,
          moonR * 0.2,
          moonX - moonR * 0.2,
          moonY,
          moonR * 1.65
        );
        mHalo.addColorStop(0, 'rgba(226, 232, 240, 0.2)');
        mHalo.addColorStop(1, 'rgba(226, 232, 240, 0)');
        bgCtx.fillStyle = mHalo;
        bgCtx.beginPath();
        bgCtx.arc(moonX - moonR * 0.2, moonY, moonR * 1.65, 0, Math.PI * 2);
        bgCtx.fill();

        // Draw crescent using even-odd clipping against sky gradient (zero dark-circle ghost!)
        bgCtx.save();
        bgCtx.beginPath();
        bgCtx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
        bgCtx.clip();
        bgCtx.fillStyle = '#dce4ef';
        bgCtx.fillRect(moonX - moonR, moonY - moonR, moonR * 2, moonR * 2);
        bgCtx.fillStyle = skyGrad;
        bgCtx.beginPath();
        bgCtx.arc(moonX + moonR * 0.42, moonY - moonR * 0.14, moonR * 0.96, 0, Math.PI * 2);
        bgCtx.fill();
        bgCtx.restore();

        // 5. Distant Open-Air City skyline (if unlocked)
        if (hasCity) {
          bgCtx.fillStyle = '#0f172a';
          const cityBaseX = w * 0.12;
          [0, 18, 34, 52, 72, 92, 114].forEach((ox, idx) => {
            const bh = 30 + ((idx * 19) % 44);
            bgCtx.fillRect(cityBaseX + ox, horizonY - bh + 8, 12, bh);
            bgCtx.fillStyle = '#f5c542';
            bgCtx.fillRect(cityBaseX + ox + 3, horizonY - bh + 15, 6, 2);
            bgCtx.fillRect(cityBaseX + ox + 3, horizonY - bh + 23, 6, 2);
            bgCtx.fillStyle = '#0f172a';
          });
        }

        // 6. Far canyon mesa ridge
        const ridgeFar = mixRgb(skyHor, [40, 20, 24], 0.58);
        bgCtx.fillStyle = rgbStr(ridgeFar);
        bgCtx.beginPath();
        bgCtx.moveTo(-20, horizonY + 12);
        bgCtx.lineTo(w * 0.08, horizonY - 52);
        bgCtx.lineTo(w * 0.24, horizonY - 48);
        bgCtx.lineTo(w * 0.34, horizonY - 10);
        bgCtx.lineTo(w * 0.48, horizonY - 22);
        bgCtx.lineTo(w * 0.62, horizonY - 64);
        bgCtx.lineTo(w * 0.8, horizonY - 58);
        bgCtx.lineTo(w * 0.9, horizonY - 24);
        bgCtx.lineTo(w + 20, horizonY - 12);
        bgCtx.lineTo(w + 20, h);
        bgCtx.lineTo(-20, h);
        bgCtx.closePath();
        bgCtx.fill();

        // Mid closer mesa ridge for depth
        const ridgeMid = mixRgb(skyHor, [26, 12, 18], 0.72);
        bgCtx.fillStyle = rgbStr(ridgeMid);
        bgCtx.beginPath();
        bgCtx.moveTo(-20, horizonY + 16);
        bgCtx.lineTo(w * 0.14, horizonY - 20);
        bgCtx.lineTo(w * 0.32, horizonY - 6);
        bgCtx.lineTo(w * 0.56, horizonY + 2);
        bgCtx.lineTo(w * 0.72, horizonY - 24);
        bgCtx.lineTo(w * 0.9, horizonY - 14);
        bgCtx.lineTo(w + 20, horizonY + 8);
        bgCtx.lineTo(w + 20, h);
        bgCtx.lineTo(-20, h);
        bgCtx.closePath();
        bgCtx.fill();

        // 7. Martian Ground Plane
        const groundCol = sampleStops(GROUND_STOPS, p);
        const groundDark = mixRgb(groundCol, [6, 9, 18], 0.74);
        const gGrad = bgCtx.createLinearGradient(0, horizonY, 0, h);
        gGrad.addColorStop(0, rgbStr(groundCol));
        gGrad.addColorStop(0.38, rgbStr(mixRgb(groundCol, groundDark, 0.36)));
        gGrad.addColorStop(1, rgbStr(groundDark));
        bgCtx.fillStyle = gGrad;
        bgCtx.fillRect(0, horizonY, w, h - horizonY);

        // Subtle horizon dust highlight
        bgCtx.fillStyle = 'rgba(255, 224, 188, 0.08)';
        bgCtx.fillRect(0, horizonY, w, 4);

        // 8. Artificial Ocean shoreline strip (when owned or >55%)
        if (hasOcean) {
          const oa = Math.min(1, pf > 0.55 ? (pf - 0.55) / 0.25 : 0.88);
          const waterGrad = bgCtx.createLinearGradient(0, horizonY + 2, 0, horizonY + 42);
          waterGrad.addColorStop(0, `rgba(14, 116, 188, ${0.85 * oa})`);
          waterGrad.addColorStop(1, `rgba(56, 189, 248, ${0.38 * oa})`);
          bgCtx.fillStyle = waterGrad;
          bgCtx.fillRect(0, horizonY + 2, w, 34);
        }

        // Surface regolith ripples & subtle crater ovals
        bgCtx.fillStyle = 'rgba(0, 0, 0, 0.14)';
        [
          [0.14, 0.72, 28, 7],
          [0.84, 0.68, 36, 8],
          [0.72, 0.78, 22, 6],
          [0.24, 0.8, 30, 7],
        ].forEach(([cx, cy, rx, ry]) => {
          bgCtx.beginPath();
          bgCtx.ellipse(w * cx, h * cy, rx, ry, 0, 0, Math.PI * 2);
          bgCtx.fill();
        });

        // 9. Martian landing pad & colony base foundation
        const baseCx = w * 0.5;
        bgCtx.fillStyle = '#0f172a';
        bgCtx.beginPath();
        bgCtx.ellipse(baseCx, groundY + 18, Math.min(310, w * 0.41), 28, 0, 0, Math.PI * 2);
        bgCtx.fill();
        bgCtx.strokeStyle = 'rgba(245, 197, 66, 0.32)';
        bgCtx.lineWidth = 1.6;
        bgCtx.beginPath();
        bgCtx.ellipse(baseCx, groundY + 18, Math.min(286, w * 0.38), 23, 0, 0, Math.PI * 2);
        bgCtx.stroke();

        // Connecting pressurized airlock corridor tunnels behind workers
        const tunnelW = Math.min(180, w * 0.28);
        bgCtx.fillStyle = '#1e293b';
        bgCtx.fillRect(baseCx - tunnelW, groundY - 22, tunnelW * 2, 20);
        bgCtx.fillStyle = '#334155';
        bgCtx.fillRect(baseCx - tunnelW, groundY - 24, tunnelW * 2, 4);

        // Solar panel array wing on far-right ridge behind corridor (keeps left pad clear for Regolith Heaters!)
        const spX = baseCx + Math.min(186, w * 0.31);
        bgCtx.strokeStyle = '#64748b';
        bgCtx.lineWidth = 2;
        bgCtx.beginPath();
        bgCtx.moveTo(spX, groundY - 2);
        bgCtx.lineTo(spX, groundY - 34);
        bgCtx.stroke();
        bgCtx.fillStyle = '#0c4a6e';
        bgCtx.beginPath();
        bgCtx.moveTo(spX - 28, groundY - 38);
        bgCtx.lineTo(spX + 26, groundY - 32);
        bgCtx.lineTo(spX + 22, groundY - 20);
        bgCtx.lineTo(spX - 32, groundY - 26);
        bgCtx.closePath();
        bgCtx.fill();
        bgCtx.strokeStyle = '#38bdf8';
        bgCtx.lineWidth = 1;
        bgCtx.stroke();

        // Subtle landing-pad perimeter beacons
        const padRx = Math.min(286, w * 0.38);
        bgCtx.fillStyle = '#f5c542';
        [-0.86, -0.5, 0.5, 0.86].forEach((f) => {
          bgCtx.beginPath();
          bgCtx.arc(baseCx + padRx * f, groundY + 26 + (Math.abs(f) > 0.7 ? -6 : 6), 2.3, 0, Math.PI * 2);
          bgCtx.fill();
        });

        // Foreground silhouette boulders framing edges for cinematic depth
        bgCtx.fillStyle = rgbStr(mixRgb(groundDark, [3, 5, 10], 0.55));
        bgCtx.beginPath();
        bgCtx.moveTo(0, h);
        bgCtx.lineTo(0, h * 0.72);
        bgCtx.lineTo(w * 0.08, h * 0.76);
        bgCtx.lineTo(w * 0.14, h * 0.85);
        bgCtx.lineTo(w * 0.1, h);
        bgCtx.closePath();
        bgCtx.fill();
        bgCtx.beginPath();
        bgCtx.moveTo(w, h);
        bgCtx.lineTo(w, h * 0.74);
        bgCtx.lineTo(w * 0.91, h * 0.78);
        bgCtx.lineTo(w * 0.85, h * 0.88);
        bgCtx.lineTo(w * 0.9, h);
        bgCtx.closePath();
        bgCtx.fill();
      };

      const ro = new ResizeObserver(updateSize);
      if (canvas.parentElement) ro.observe(canvas.parentElement);
      updateSize();

      let rafId = 0;
      let lastTime = performance.now();
      let smokeTimer = 0;

      const drawAstronaut = (wk: Worker, px: number, py: number, now: number, sc: number) => {
        const bob = wk.state === 'walk' ? Math.abs(Math.sin(wk.walkPhase)) * 3.2 : 0;
        const legSwing = wk.state === 'walk' ? Math.sin(wk.walkPhase) * 4.5 : 0;
        const y = py - bob * sc + wk.hopY;

        ctx.save();
        ctx.translate(px, y);
        ctx.scale(sc, sc);

        // Ground shadow ellipse
        const shadowScale = Math.max(0.45, 1 + wk.hopY / 50);
        ctx.fillStyle = 'rgba(4, 6, 14, 0.45)';
        ctx.beginPath();
        ctx.ellipse(0, (-wk.hopY) / sc + 2 + bob, 9.5 * shadowScale, 3.2 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.scale(wk.facing, 1);

        // Life-support backpack
        ctx.fillStyle = '#334155';
        ctx.fillRect(-9.5, -22.5, 6.5, 13.5);
        ctx.fillStyle = Math.sin(now * 0.004 + wk.walkPhase) > 0 ? '#38bdf8' : '#0284c7';
        ctx.fillRect(-8, -20.5, 2.6, 2.6);

        // Legs
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-2, -9);
        ctx.lineTo(-2 - legSwing, -1);
        ctx.moveTo(2, -9);
        ctx.lineTo(2 + legSwing, -1);
        ctx.stroke();

        // Boots
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-4.5 - legSwing, -2, 5.2, 3);
        ctx.fillRect(-0.5 + legSwing, -2, 5.2, 3);

        // Torso suit
        ctx.fillStyle = wk.suitColor;
        ctx.fillRect(-5.5, -22, 11, 14);
        ctx.fillStyle = wk.accentColor;
        ctx.fillRect(-5.5, -17, 11, 3.2);

        // Helmet
        ctx.fillStyle = wk.suitColor;
        ctx.beginPath();
        ctx.arc(0.5, -28.5, 7.8, 0, Math.PI * 2);
        ctx.fill();

        // Reflective visor
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(3.2, -28.6, 5, 3.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = wk.accentColor;
        ctx.fillRect(1.5, -30.5, 4.2, 2);

        // Tool / welding beam when working
        if (wk.state === 'work') {
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(4, -15);
          ctx.lineTo(13, -13);
          ctx.stroke();

          if (Math.sin(now * 0.018 + wk.walkPhase) > 0.1) {
            ctx.strokeStyle = '#f5c542';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(13, -13);
            ctx.lineTo(23, -7 + Math.sin(now * 0.04) * 3);
            ctx.stroke();
            ctx.fillStyle = '#fffbeb';
            ctx.beginPath();
            ctx.arc(23, -7, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.restore();
      };

      const drawRover = (rv: Rover, px: number, py: number, sc: number) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(sc, sc);

        // Shadow
        ctx.fillStyle = 'rgba(4, 6, 14, 0.45)';
        ctx.beginPath();
        ctx.ellipse(0, 3.5, 29, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.scale(rv.facing, 1);

        // Chassis
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-22, -17, 42, 13);
        ctx.fillStyle = '#f5c542';
        ctx.fillRect(-20, -11, 38, 3);

        // Cockpit
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(10, -17);
        ctx.lineTo(22, -10);
        ctx.lineTo(20, -4);
        ctx.lineTo(10, -4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(12, -14, 5, 3);

        // Antenna
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-14, -17);
        ctx.lineTo(-14, -30);
        ctx.stroke();
        ctx.fillStyle = '#f5c542';
        ctx.beginPath();
        ctx.arc(-14, -31, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Headlight cone
        ctx.fillStyle = 'rgba(245, 197, 66, 0.14)';
        ctx.beginPath();
        ctx.moveTo(22, -8);
        ctx.lineTo(64, -18);
        ctx.lineTo(64, 4);
        ctx.closePath();
        ctx.fill();

        // 3 wheels
        [-14, 0, 14].forEach((wx) => {
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(wx, -1, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(wx, -1, 3, rv.wheelPhase, rv.wheelPhase + Math.PI * 1.15);
          ctx.stroke();
        });

        ctx.restore();
      };

      const render = (now: number) => {
        rafId = requestAnimationFrame(render);
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        const m = metricsRef.current;
        const { w, h, horizonY, groundY } = m;
        const p = pctRef.current;
        const pf = p / 100;
        const counts = countsRef.current;
        const boosting = boostingRef.current;
        const hasOcean = counts[9] > 0 || pf > 0.55;
        const hasCity = counts[11] > 0 || pf > 0.9;

        // Re-bake static backdrop only when size/tier changes
        const key = `${w}x${h}:${Math.floor(p / 2)}:${hasOcean ? 1 : 0}:${hasCity ? 1 : 0}`;
        if (key !== cachedKey) {
          cachedKey = key;
          bakeBackdrop(w, h, p, hasOcean, hasCity);
        }

        traumaRef.current = Math.max(0, traumaRef.current - dt * 1.5);
        hitFlashRef.current = Math.max(0, hitFlashRef.current - dt * 2.8);
        const shake = traumaRef.current * traumaRef.current * 9;
        const sx = (Math.random() * 2 - 1) * shake;
        const sy = (Math.random() * 2 - 1) * shake;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.save();
        ctx.translate(sx, sy);

        // Ultra-fast single-blit cached backdrop
        ctx.drawImage(bgCache, 0, 0, w, h);

        // Subtle animated sky boost tint during Golden Comet ×7
        if (boosting) {
          ctx.fillStyle = 'rgba(245, 197, 66, 0.1)';
          ctx.fillRect(0, 0, w, horizonY);
        }

        // Magnetosphere energy shield arc high overhead (when owned or >80%)
        if (counts[10] > 0 || pf > 0.8) {
          ctx.strokeStyle = 'rgba(129, 140, 248, 0.34)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(w * 0.5, horizonY + 80, w * 0.68, h * 0.54, 0, Math.PI, Math.PI * 2);
          ctx.stroke();
        }

        // Orbital Mirrors floating in upper sky if owned (gen 1)
        const mirrorCount = Math.min(4, counts[1] || 0);
        for (let i = 0; i < mirrorCount; i++) {
          const mx = w * (0.2 + i * 0.2) + Math.sin(now * 0.0005 + i) * 14;
          const my = h * (0.25 + (i % 2) * 0.06);
          ctx.fillStyle = 'rgba(245, 197, 66, 0.06)';
          ctx.beginPath();
          ctx.moveTo(mx - 6, my);
          ctx.lineTo(mx + 6, my);
          ctx.lineTo(mx + 42, groundY);
          ctx.lineTo(mx - 42, groundY);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#f5c542';
          ctx.beginPath();
          ctx.moveTo(mx, my - 8);
          ctx.lineTo(mx + 14, my);
          ctx.lineTo(mx, my + 8);
          ctx.lineTo(mx - 14, my);
          ctx.closePath();
          ctx.fill();
        }

        const baseCx = w * 0.5;
        const unitScale = w < 520 ? 1.0 : 1.24;

        // CO2 Factory (gen 2) on left
        if (counts[2] > 0) {
          const fx = baseCx - Math.min(206, w * 0.32);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(fx - 20, groundY - 48, 40, 52);
          ctx.fillRect(fx - 14, groundY - 78, 10, 32);
          ctx.fillRect(fx + 4, groundY - 70, 10, 24);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(fx - 12, groundY - 36, 24, 5);
          smokeTimer += dt;
          if (smokeTimer > 0.24) {
            smokeTimer = 0;
            const sIdx = cursors.current.smoke++ % 22;
            smokeRef.current[sIdx] = {
              x: fx - 9,
              y: groundY - 80,
              vy: -26 - Math.random() * 14,
              r: 6 + Math.random() * 5,
              life: 0,
              maxLife: 2.1,
              color: '#cbd5e1',
            };
          }
        }

        // Regolith Heater pylons (gen 0) glowing warm amber
        const heaterVis = Math.min(3, counts[0] || 0);
        for (let i = 0; i < heaterVis; i++) {
          const hx = baseCx - (w < 520 ? 96 : 128) - i * 30;
          const hy = groundY + 4;
          ctx.fillStyle = '#334155';
          ctx.fillRect(hx - 6, hy - 36, 12, 36);
          const pulse = 0.65 + 0.35 * Math.sin(now * 0.006 + i * 1.4);
          ctx.fillStyle = `rgba(255, 118, 56, ${pulse})`;
          ctx.fillRect(hx - 8, hy - 30, 16, 12);
          ctx.fillStyle = `rgba(245, 197, 66, ${0.18 * pulse})`;
          ctx.beginPath();
          ctx.arc(hx, hy - 24, 22, 0, Math.PI * 2);
          ctx.fill();
        }

        // Main Central Habitat Command Dome (iconic focal centerpiece)
        const domeR = Math.min(92, w * 0.165);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(baseCx, groundY + 6, domeR, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();

        // Dome inner glass sheen
        ctx.fillStyle = 'rgba(56, 189, 248, 0.11)';
        ctx.beginPath();
        ctx.arc(baseCx, groundY + 6, domeR * 0.94, Math.PI * 1.06, Math.PI * 1.94);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(245, 197, 66, 0.65)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(baseCx, groundY + 6, domeR, Math.PI, Math.PI * 2);
        ctx.stroke();

        // Ribbed dome structural arches
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
        ctx.lineWidth = 1.6;
        [-0.38, 0, 0.38].forEach((offset) => {
          ctx.beginPath();
          ctx.moveTo(baseCx, groundY + 6 - domeR);
          ctx.quadraticCurveTo(
            baseCx + domeR * offset * 1.6,
            groundY - domeR * 0.35,
            baseCx + domeR * offset * 2.1,
            groundY + 6
          );
          ctx.stroke();
        });

        // Glowing amber habitat windows & illuminated airlock bay
        ctx.fillStyle = '#f5c542';
        [-0.52, -0.28, 0.28, 0.52].forEach((rx) => {
          ctx.fillRect(baseCx + domeR * rx - 5, groundY - domeR * 0.32, 10, 7);
        });
        // Airlock hatch
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(baseCx - 13, groundY - 22, 26, 28);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(baseCx - 13, groundY - 22, 26, 28);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(baseCx - 9, groundY - 18, 18, 5);

        // Tall comms spire atop dome with pulsing beacon
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(baseCx, groundY + 6 - domeR);
        ctx.lineTo(baseCx, groundY + 6 - domeR - 28);
        ctx.stroke();
        const beaconOn = Math.sin(now * 0.005) > 0;
        ctx.fillStyle = beaconOn ? '#f5c542' : '#ef4444';
        ctx.beginPath();
        ctx.arc(baseCx, groundY + 6 - domeR - 30, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = beaconOn ? 'rgba(245,197,66,0.28)' : 'rgba(239,68,68,0.28)';
        ctx.beginPath();
        ctx.arc(baseCx, groundY + 6 - domeR - 30, 9, 0, Math.PI * 2);
        ctx.fill();

        // Bio Greenhouse Dome (gen 5 or 6) on right
        if (counts[5] > 0 || counts[6] > 0) {
          const gx = baseCx + domeR + Math.min(72, w * 0.12);
          ctx.fillStyle = 'rgba(16, 185, 129, 0.34)';
          ctx.beginPath();
          ctx.arc(gx, groundY + 6, 44, Math.PI, Math.PI * 2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.fillStyle = '#4ade80';
          [-16, 0, 14].forEach((tx, idx) => {
            ctx.beginPath();
            ctx.arc(gx + tx, groundY - 8 - (idx % 2) * 5, 9, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        // Martian Forest clusters (gen 7 or >55%)
        if (counts[7] > 0 || pf > 0.55) {
          [0.09, 0.15, 0.84, 0.91].forEach((nx, i) => {
            const tx = w * nx;
            const th = 22 + (i % 2) * 10;
            ctx.fillStyle = '#15803d';
            ctx.beginPath();
            ctx.moveTo(tx, groundY - th);
            ctx.lineTo(tx + 12, groundY + 2);
            ctx.lineTo(tx - 12, groundY + 2);
            ctx.closePath();
            ctx.fill();
          });
        }

        // Rising smoke puffs
        for (let i = 0; i < smokeRef.current.length; i++) {
          const sp = smokeRef.current[i];
          if (!sp) continue;
          sp.life += dt;
          if (sp.life >= sp.maxLife) continue;
          sp.y += sp.vy * dt;
          sp.x += Math.sin(now * 0.002 + i) * 10 * dt;
          const t = sp.life / sp.maxLife;
          ctx.globalAlpha = (1 - t) * 0.32;
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r + t * 14, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Active Rovers
        const totalOwned = counts.reduce((a, b) => a + b, 0);
        const activeRoverCount = Math.min(3, 1 + Math.floor(totalOwned / 8));
        for (let i = 0; i < activeRoverCount; i++) {
          const rv = roversRef.current[i];
          if (rv.pauseTimer > 0) {
            rv.pauseTimer -= dt;
          } else {
            rv.x += rv.vx * dt;
            rv.wheelPhase += dt * 4 * rv.facing;
            if (rv.x < 0.14 || rv.x > 0.86) {
              rv.vx = -rv.vx;
              rv.facing = rv.vx > 0 ? 1 : -1;
              rv.pauseTimer = 1.1;
            }
          }
          drawRover(rv, rv.x * w, groundY + 26 + (i % 2) * 12, unitScale * 0.92);
        }

        // Active Astronaut Workers (4 pioneers immediately, up to 14!)
        const activeWorkers = Math.min(14, 4 + Math.floor(totalOwned / 2));
        for (let i = 0; i < activeWorkers; i++) {
          const wk = workersRef.current[i];
          if (wk.state === 'hop') {
            wk.hopY += wk.hopVel * dt;
            wk.hopVel += 420 * dt;
            if (wk.hopY >= 0) {
              wk.hopY = 0;
              wk.hopVel = 0;
              wk.state = 'work';
              wk.timer = 1.3;
            }
          } else {
            wk.timer -= dt;
            if (wk.state === 'walk') {
              const dx = wk.targetX - wk.x;
              if (Math.abs(dx) < 0.015 || wk.timer <= 0) {
                wk.state = 'work';
                wk.timer = 1.8 + Math.random() * 2.2;
              } else {
                const spd = 0.042;
                wk.facing = dx > 0 ? 1 : -1;
                wk.x += Math.sign(dx) * spd * dt;
                wk.walkPhase += dt * 8.5;
              }
            } else if (wk.timer <= 0) {
              wk.state = 'walk';
              wk.targetX = 0.16 + Math.random() * 0.68;
              wk.timer = 4.2;
            }
          }
          drawAstronaut(wk, wk.x * w, groundY + 32 + wk.yOffset, now, unitScale);
        }

        // Orbital-to-surface Laser Beams (triple-layer glow strokes, zero shadowBlur)
        for (let i = 0; i < lasersRef.current.length; i++) {
          const bm = lasersRef.current[i];
          if (!bm.active) continue;
          bm.life += dt;
          if (bm.life >= bm.maxLife) {
            bm.active = false;
            continue;
          }
          const t = bm.life / bm.maxLife;
          const alpha = 1 - t * t;
          const wFactor = 1 - t * 0.6;
          ctx.lineCap = 'round';
          ctx.globalAlpha = alpha * 0.24;
          ctx.strokeStyle = bm.glow;
          ctx.lineWidth = bm.width * 7 * wFactor;
          ctx.beginPath();
          ctx.moveTo(bm.x1, bm.y1);
          ctx.lineTo(bm.x2, bm.y2);
          ctx.stroke();

          ctx.globalAlpha = alpha * 0.78;
          ctx.strokeStyle = bm.glow;
          ctx.lineWidth = bm.width * 3 * wFactor;
          ctx.beginPath();
          ctx.moveTo(bm.x1, bm.y1);
          ctx.lineTo(bm.x2, bm.y2);
          ctx.stroke();

          ctx.globalAlpha = alpha;
          ctx.strokeStyle = bm.core;
          ctx.lineWidth = bm.width * wFactor;
          ctx.beginPath();
          ctx.moveTo(bm.x1, bm.y1);
          ctx.lineTo(bm.x2, bm.y2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Spark particles
        for (let i = 0; i < particlesRef.current.length; i++) {
          const pt = particlesRef.current[i];
          if (!pt.active) continue;
          pt.life += dt;
          if (pt.life >= pt.maxLife) {
            pt.active = false;
            continue;
          }
          const t = pt.life / pt.maxLife;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 260 * dt;
          ctx.globalAlpha = 1 - t;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * (1 - t * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Floating atmosphere numbers
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < floatsRef.current.length; i++) {
          const fl = floatsRef.current[i];
          if (!fl.active) continue;
          fl.life += dt;
          if (fl.life >= fl.maxLife) {
            fl.active = false;
            continue;
          }
          const t = fl.life / fl.maxLife;
          fl.y += fl.vy * dt;
          fl.vy *= Math.pow(0.35, dt);
          ctx.globalAlpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
          ctx.font = `700 ${Math.round(fl.size)}px "JetBrains Mono", monospace`;
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(4, 6, 12, 0.82)';
          ctx.strokeText(fl.text, fl.x, fl.y);
          ctx.fillStyle = fl.color;
          ctx.fillText(fl.text, fl.x, fl.y);
        }
        ctx.globalAlpha = 1;

        if (hitFlashRef.current > 0.01) {
          ctx.fillStyle = boosting
            ? `rgba(245, 197, 66, ${hitFlashRef.current * 0.13})`
            : `rgba(255, 240, 210, ${hitFlashRef.current * 0.07})`;
          ctx.fillRect(0, 0, w, h);
        }

        ctx.restore();
      };

      rafId = requestAnimationFrame(render);
      return () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
      };
    }, [pctRef, countsRef, boostingRef]);

    return (
      <canvas
        ref={canvasRef}
        data-testid="base-canvas"
        aria-label="Vista interior de la base marciana: toca para disparar láseres de terraformación y animar a los trabajadores"
        className="block h-full w-full touch-none select-none cursor-crosshair"
        onPointerDown={(e) => onStageTapRef.current?.(e.clientX, e.clientY)}
      />
    );
  }
);
