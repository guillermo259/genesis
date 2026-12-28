import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { ERAS, GENERATORS } from '../game/data';
import { eraIndex, fmt } from '../game/engine';

export interface SpaceCanvasHandle {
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
  triggerEraFlash: () => void;
}

interface SpaceCanvasProps {
  pctRef: React.MutableRefObject<number>;
  countsRef: React.MutableRefObject<number[]>;
  boostingRef: React.MutableRefObject<boolean>;
  modeRef: React.MutableRefObject<'title' | 'playing'>;
  desktopOffsetRef: React.MutableRefObject<boolean>;
  onStageTap?: (clientX: number, clientY: number) => void;
}

interface Star {
  x: number;
  y: number;
  z: number;
  size: number;
  twinklePhase: number;
  twinkleSpeed: number;
  tint: string;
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

interface Shockwave {
  active: boolean;
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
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

interface Feature {
  a: number;
  d: number;
  r: number;
  dark?: boolean;
  at?: number;
}

interface CloudFeature {
  y: number;
  x: number;
  r: number;
  sp: number;
  at: number;
}

function seededRand(seed: number) {
  let x = seed;
  return () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function mixColor(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): [number, number, number] {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function rgba(c: [number, number, number], a: number) {
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

const PALETTE: Array<{
  p: number;
  base: [number, number, number];
  light: [number, number, number];
  dark: [number, number, number];
  atmo: [number, number, number];
}> = [
  { p: 0, base: [192, 92, 54], light: [238, 152, 98], dark: [108, 44, 28], atmo: [232, 112, 68] },
  { p: 25, base: [198, 110, 68], light: [242, 174, 120], dark: [122, 56, 36], atmo: [242, 156, 98] },
  { p: 50, base: [142, 118, 76], light: [192, 168, 114], dark: [84, 68, 44], atmo: [124, 198, 210] },
  { p: 75, base: [92, 138, 92], light: [144, 188, 128], dark: [48, 86, 58], atmo: [86, 196, 224] },
  { p: 100, base: [56, 134, 154], light: [116, 198, 210], dark: [28, 74, 108], atmo: [96, 198, 255] },
];

function paletteAt(p: number) {
  for (let i = 1; i < PALETTE.length; i++) {
    if (p <= PALETTE[i].p) {
      const lo = PALETTE[i - 1];
      const hi = PALETTE[i];
      const t = (p - lo.p) / (hi.p - lo.p);
      return {
        base: mixColor(lo.base, hi.base, t),
        light: mixColor(lo.light, hi.light, t),
        dark: mixColor(lo.dark, hi.dark, t),
        atmo: mixColor(lo.atmo, hi.atmo, t),
      };
    }
  }
  const last = PALETTE[PALETTE.length - 1];
  return { base: last.base, light: last.light, dark: last.dark, atmo: last.atmo };
}

const STAR_TINTS = ['#eef4ff', '#d8e8ff', '#fff2cf', '#bfd9ff', '#ffd9be'];

export const SpaceCanvas = forwardRef<SpaceCanvasHandle, SpaceCanvasProps>(
  function SpaceCanvas(
    { pctRef, countsRef, boostingRef, modeRef, desktopOffsetRef, onStageTap },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const metricsRef = useRef({
      w: 1,
      h: 1,
      cx: 0.5,
      cy: 0.5,
      planetR: 150,
    });

    // Zero-GC pooled FX buffers
    const lasersRef = useRef<LaserBeam[]>([]);
    const wavesRef = useRef<Shockwave[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    const floatsRef = useRef<FloatingText[]>([]);
    const fxCursors = useRef({ laser: 0, wave: 0, particle: 0, float: 0 });
    const simRef = useRef({
      squash: 0,
      hitFlash: 0,
      trauma: 0,
      warp: 0,
      eraFlash: 0,
      pointerX: 0.5,
      pointerY: 0.5,
    });
    const onStageTapRef = useRef(onStageTap);
    onStageTapRef.current = onStageTap;

    // Seed planetary geography once
    const geoRef = useRef<{
      terrain: Feature[];
      craters: Feature[];
      greens: Feature[];
      oceans: Feature[];
      clouds: CloudFeature[];
    } | null>(null);

    if (!geoRef.current) {
      const rnd = seededRand(20261228);
      const terrain: Feature[] = [];
      const craters: Feature[] = [];
      const greens: Feature[] = [];
      const oceans: Feature[] = [];
      const clouds: CloudFeature[] = [];
      for (let i = 0; i < 46; i++) {
        terrain.push({ a: rnd() * Math.PI * 2, d: Math.sqrt(rnd()) * 0.86, r: 0.06 + rnd() * 0.2, dark: rnd() > 0.45 });
      }
      for (let i = 0; i < 28; i++) {
        craters.push({ a: rnd() * Math.PI * 2, d: Math.sqrt(rnd()) * 0.82, r: 0.014 + rnd() * 0.042 });
      }
      for (let i = 0; i < 42; i++) {
        greens.push({ a: rnd() * Math.PI * 2, d: Math.sqrt(rnd()) * 0.8, r: 0.05 + rnd() * 0.15, at: 0.28 + rnd() * 0.5 });
      }
      for (let i = 0; i < 16; i++) {
        oceans.push({ a: rnd() * Math.PI * 2, d: Math.sqrt(rnd()) * 0.72, r: 0.1 + rnd() * 0.24, at: 0.55 + rnd() * 0.42 });
      }
      for (let i = 0; i < 22; i++) {
        clouds.push({ y: (rnd() * 2 - 1) * 0.78, x: rnd() * 2 - 1, r: 0.1 + rnd() * 0.22, sp: 0.005 + rnd() * 0.012, at: 0.1 + rnd() * 0.45 });
      }
      geoRef.current = { terrain, craters, greens, oceans, clouds };
    }

    // Initialize fixed-size FX object pools once
    if (lasersRef.current.length === 0) {
      lasersRef.current = Array.from({ length: 24 }, () => ({
        active: false, x1: 0, y1: 0, x2: 0, y2: 0, life: 0, maxLife: 0.2, core: '#fff', glow: '#38bdf8', width: 3,
      }));
      wavesRef.current = Array.from({ length: 24 }, () => ({
        active: false, x: 0, y: 0, r: 4, maxR: 80, life: 0, maxLife: 0.45, color: '#38bdf8',
      }));
      particlesRef.current = Array.from({ length: 220 }, () => ({
        active: false, x: 0, y: 0, vx: 0, vy: 0, size: 3, life: 0, maxLife: 0.6, color: '#fff',
      }));
      floatsRef.current = Array.from({ length: 40 }, () => ({
        active: false, x: 0, y: 0, vy: -80, text: '', color: '#fff', size: 22, life: 0, maxLife: 0.9,
      }));
    }

    const spawnLaserFx = (
      x: number,
      y: number,
      value: number,
      comboMult: number,
      boosting: boolean,
      isCrit = false
    ) => {
      const m = metricsRef.current;
      const p = pctRef.current;
      const era = ERAS[eraIndex(p)];
      const core = isCrit ? '#ffffff' : boosting ? '#fffceb' : era.laserCore;
      const glow = isCrit ? '#f5c542' : boosting ? '#f5c542' : era.laserGlow;

      // Clamp target close to Mars disc if user tapped outside
      const dx = x - m.cx;
      const dy = y - m.cy;
      const dist = Math.hypot(dx, dy);
      const tx = dist > m.planetR * 0.92 ? m.cx + (dx / dist) * m.planetR * 0.85 : x;
      const ty = dist > m.planetR * 0.92 ? m.cy + (dy / dist) * m.planetR * 0.85 : y;

      // Choose orbital emitter origin along upper/side arc outside planet
      const side = Math.random() > 0.5 ? 1 : -1;
      const angle = (Math.random() * 0.7 + 0.15) * Math.PI * (Math.random() > 0.28 ? -1 : 1);
      const originDist = m.planetR * (1.7 + Math.random() * 0.9);
      const ox = m.cx + Math.cos(angle) * originDist * (Math.random() > 0.3 ? side : 1);
      const oy = m.cy + Math.sin(angle) * originDist * 0.85;

      // Spawn laser beam (2 beams during crit, boost, or high combo!)
      const beamCount = isCrit ? 2 : boosting ? 2 : comboMult >= 3.2 ? 2 : 1;
      for (let b = 0; b < beamCount; b++) {
        const idx = fxCursors.current.laser++ % lasersRef.current.length;
        const beam = lasersRef.current[idx];
        beam.active = true;
        beam.x1 = b === 0 ? ox : m.cx - (ox - m.cx) * 0.88;
        beam.y1 = b === 0 ? oy : Math.max(20, oy + (Math.random() - 0.5) * 90);
        beam.x2 = tx;
        beam.y2 = ty;
        beam.life = 0;
        beam.maxLife = isCrit ? 0.3 : boosting ? 0.24 : 0.19;
        beam.core = core;
        beam.glow = glow;
        beam.width = (isCrit ? 7.2 : boosting ? 5.5 : 3.2) + comboMult * 0.5;
      }

      // Shockwave ring at impact point
      const wIdx = fxCursors.current.wave++ % wavesRef.current.length;
      const wave = wavesRef.current[wIdx];
      wave.active = true;
      wave.x = tx;
      wave.y = ty;
      wave.r = isCrit ? 10 : 6;
      wave.maxR = (isCrit ? 88 : 46) + comboMult * 12 + (boosting ? 28 : 0);
      wave.life = 0;
      wave.maxLife = isCrit ? 0.52 : 0.42;
      wave.color = glow;

      // Pooled sparks bursting outward
      const sparkCount = 10 + Math.floor(comboMult * 2.5) + (boosting ? 6 : 0) + (isCrit ? 10 : 0);
      const colors = isCrit ? ['#ffffff', '#fde047', '#f5c542', '#fb923c'] : [core, glow, '#f5c542', '#eef4ff'];
      for (let i = 0; i < sparkCount; i++) {
        const pIdx = fxCursors.current.particle++ % particlesRef.current.length;
        const pt = particlesRef.current[pIdx];
        const a = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * (185 + comboMult * 24 + (isCrit ? 90 : 0));
        pt.active = true;
        pt.x = tx;
        pt.y = ty;
        pt.vx = Math.cos(a) * spd;
        pt.vy = Math.sin(a) * spd - 30;
        pt.size = (isCrit ? 3 : 2.2) + Math.random() * 4.2;
        pt.life = 0;
        pt.maxLife = 0.38 + Math.random() * 0.38;
        pt.color = colors[i % colors.length];
      }

      // Floating atmosphere value
      const fIdx = fxCursors.current.float++ % floatsRef.current.length;
      const fl = floatsRef.current[fIdx];
      fl.active = true;
      fl.x = tx + (Math.random() - 0.5) * 26;
      fl.y = ty - 14;
      fl.vy = isCrit ? -104 : -88 - Math.random() * 28;
      fl.text = isCrit ? `¡CRÍTICO +${fmt(value)}!` : `+${fmt(value)}`;
      fl.color = isCrit ? '#fde047' : boosting ? '#fde047' : comboMult >= 3 ? '#f5c542' : '#eef4ff';
      fl.size = isCrit ? Math.min(34, 24 + comboMult * 1.4) : Math.min(36, 20 + comboMult * 2.4 + (boosting ? 4 : 0));
      fl.life = 0;
      fl.maxLife = isCrit ? 1.05 : 0.85;

      // Recoil, hit flash & subtle camera shake
      simRef.current.squash = Math.min(1.3, simRef.current.squash + (isCrit ? 1.15 : 0.88));
      simRef.current.hitFlash = Math.min(1, simRef.current.hitFlash + (isCrit ? 0.95 : boosting ? 0.85 : 0.55));
      simRef.current.trauma = Math.min(
        isCrit ? 0.65 : boosting ? 0.58 : 0.34,
        simRef.current.trauma + (isCrit ? 0.3 : boosting ? 0.24 : 0.14)
      );
    };

    useImperativeHandle(ref, () => ({
      fireLaserAt(clientX, clientY, value, comboMult, boosting, isCrit = false) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        spawnLaserFx(clientX - rect.left, clientY - rect.top, value, comboMult, boosting, isCrit);
      },
      fireCenterLaser(value, comboMult, boosting, isCrit = false) {
        const m = metricsRef.current;
        const x = m.cx + (Math.random() - 0.5) * m.planetR * 0.7;
        const y = m.cy + (Math.random() - 0.5) * m.planetR * 0.65;
        spawnLaserFx(x, y, value, comboMult, boosting, isCrit);
      },
      triggerWarpBurst(strength = 1) {
        simRef.current.warp = Math.min(1.8, Math.max(simRef.current.warp, strength));
        simRef.current.trauma = Math.min(0.65, simRef.current.trauma + 0.28 * strength);
      },
      triggerEraFlash() {
        simRef.current.eraFlash = 0.9;
        simRef.current.warp = Math.max(simRef.current.warp, 1.15);
        simRef.current.trauma = Math.min(0.7, simRef.current.trauma + 0.4);
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const stars: Star[] = Array.from({ length: 140 }, () => ({
        x: Math.random(),
        y: Math.random(),
        z: 0.2 + Math.random() * 1.4,
        size: 0.5 + Math.random() * 1.5,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.6 + Math.random() * 1.6,
        tint: STAR_TINTS[Math.floor(Math.random() * STAR_TINTS.length)],
      }));

      // Offscreen Mars surface cache (re-baked only when terraforming % shifts meaningfully)
      const marsCache = document.createElement('canvas');
      marsCache.width = 512;
      marsCache.height = 512;
      const mctx = marsCache.getContext('2d');
      let lastBakedPct = -1;

      // Offscreen deep-space nebula backdrop cache (re-baked on resize, era, or boost change)
      const bgCache = document.createElement('canvas');
      const bgCtx = bgCache.getContext('2d');
      let lastBgKey = '';

      const bakeBackground = (w: number, h: number, ei: number, boosting: boolean) => {
        if (!bgCtx) return;
        const bw = Math.max(1, Math.floor(w * 0.5));
        const bh = Math.max(1, Math.floor(h * 0.5));
        if (bgCache.width !== bw || bgCache.height !== bh) {
          bgCache.width = bw;
          bgCache.height = bh;
        }
        const era = ERAS[ei];
        bgCtx.fillStyle = '#04060c';
        bgCtx.fillRect(0, 0, bw, bh);

        const g1 = bgCtx.createRadialGradient(
          bw * 0.5,
          bh * 0.52,
          bw * 0.04,
          bw * 0.5,
          bh * 0.52,
          Math.max(bw, bh) * 0.68
        );
        g1.addColorStop(0, rgba(era.nebulaTint, boosting ? 0.34 : 0.24));
        g1.addColorStop(0.5, 'rgba(9, 15, 30, 0.5)');
        g1.addColorStop(1, 'rgba(4, 6, 12, 0)');
        bgCtx.fillStyle = g1;
        bgCtx.fillRect(0, 0, bw, bh);

        const g2 = bgCtx.createRadialGradient(
          bw * 0.16,
          bh * 0.22,
          bw * 0.02,
          bw * 0.16,
          bh * 0.22,
          Math.max(bw, bh) * 0.52
        );
        g2.addColorStop(0, boosting ? 'rgba(245, 197, 66, 0.16)' : 'rgba(56, 189, 248, 0.09)');
        g2.addColorStop(1, 'rgba(4, 6, 12, 0)');
        bgCtx.fillStyle = g2;
        bgCtx.fillRect(0, 0, bw, bh);
        lastBgKey = `${w}x${h}-${ei}-${boosting ? 1 : 0}`;
      };

      const bakeMarsSurface = (p: number) => {
        if (!mctx) return;
        const size = 512;
        const cx = size / 2;
        const cy = size / 2;
        const R = size * 0.47;
        const pf = p / 100;
        const pal = paletteAt(p);
        const geo = geoRef.current!;

        mctx.clearRect(0, 0, size, size);
        mctx.save();
        mctx.beginPath();
        mctx.arc(cx, cy, R, 0, Math.PI * 2);
        mctx.clip();

        // Rich luminous sunlit Mars sphere
        const bodyGrad = mctx.createRadialGradient(
          cx - R * 0.32,
          cy - R * 0.32,
          R * 0.06,
          cx,
          cy,
          R * 1.06
        );
        bodyGrad.addColorStop(0, rgba(mixColor(pal.light, [255, 224, 178], 0.35), 1));
        bodyGrad.addColorStop(0.38, rgba(mixColor(pal.light, pal.base, 0.28), 1));
        bodyGrad.addColorStop(0.76, rgba(pal.base, 1));
        bodyGrad.addColorStop(1, rgba(mixColor(pal.dark, [42, 16, 12], 0.35), 1));
        mctx.fillStyle = bodyGrad;
        mctx.fillRect(0, 0, size, size);

        // Warm dust plains & soft continental albedo bands
        for (let i = 0; i < 16; i++) {
          const f = geo.terrain[i];
          const fx = cx + Math.cos(f.a) * f.d * R * 0.82;
          const fy = cy + Math.sin(f.a) * f.d * R * 0.72;
          const rr = f.r * R * 1.5;
          const tGrad = mctx.createRadialGradient(fx, fy, rr * 0.08, fx, fy, rr);
          const col = f.dark ? mixColor(pal.dark, pal.base, 0.25) : mixColor(pal.light, [255, 210, 160], 0.2);
          tGrad.addColorStop(0, rgba(col, f.dark ? 0.34 * (1 - pf * 0.5) : 0.32));
          tGrad.addColorStop(1, rgba(col, 0));
          mctx.fillStyle = tGrad;
          mctx.beginPath();
          mctx.ellipse(fx, fy, rr * 1.2, rr * 0.58, -0.15 + (i % 3) * 0.12, 0, Math.PI * 2);
          mctx.fill();
        }

        // Subtle horizontal atmospheric dust bands
        for (let b = 0; b < 5; b++) {
          const by = cy - R * 0.5 + b * R * 0.25;
          const bandGrad = mctx.createLinearGradient(cx - R, by, cx + R, by);
          bandGrad.addColorStop(0, 'rgba(0,0,0,0)');
          bandGrad.addColorStop(0.32, rgba(pal.light, 0.16 * (1 - pf * 0.4)));
          bandGrad.addColorStop(0.68, rgba(pal.dark, 0.14 * (1 - pf * 0.5)));
          bandGrad.addColorStop(1, 'rgba(0,0,0,0)');
          mctx.fillStyle = bandGrad;
          mctx.beginPath();
          mctx.ellipse(cx, by, R * 1.05, R * 0.085, -0.05, 0, Math.PI * 2);
          mctx.fill();
        }

        // Valles Marineris canyon rift with sunlit rim
        const scarAlpha = Math.max(0.08, 0.42 * (1 - pf * 0.78));
        mctx.save();
        mctx.lineCap = 'round';
        mctx.strokeStyle = rgba(pal.dark, scarAlpha);
        mctx.lineWidth = R * 0.03;
        mctx.beginPath();
        mctx.moveTo(cx - R * 0.44, cy + R * 0.05);
        mctx.bezierCurveTo(
          cx - R * 0.14,
          cy + R * 0.16,
          cx + R * 0.12,
          cy + R * 0.02,
          cx + R * 0.4,
          cy + R * 0.08
        );
        mctx.stroke();

        mctx.strokeStyle = rgba(mixColor(pal.light, [255, 220, 180], 0.3), scarAlpha * 0.55);
        mctx.lineWidth = R * 0.01;
        mctx.beginPath();
        mctx.moveTo(cx - R * 0.42, cy + R * 0.075);
        mctx.bezierCurveTo(
          cx - R * 0.14,
          cy + R * 0.185,
          cx + R * 0.12,
          cy + R * 0.045,
          cx + R * 0.38,
          cy + R * 0.105
        );
        mctx.stroke();
        mctx.restore();

        // Oceans (from ~55%)
        for (let i = 0; i < geo.oceans.length; i++) {
          const f = geo.oceans[i];
          const oa = Math.min(1, Math.max(0, (pf - (f.at ?? 0.6)) / 0.14));
          if (oa <= 0) continue;
          const fx = cx + Math.cos(f.a) * f.d * R;
          const fy = cy + Math.sin(f.a) * f.d * R * 0.9;
          const rr = f.r * R * (0.55 + 0.45 * oa);
          const og = mctx.createRadialGradient(fx - rr * 0.2, fy - rr * 0.2, rr * 0.1, fx, fy, rr);
          og.addColorStop(0, `rgba(96, 198, 255, ${0.88 * oa})`);
          og.addColorStop(0.65, `rgba(28, 114, 196, ${0.9 * oa})`);
          og.addColorStop(1, `rgba(18, 72, 138, 0)`);
          mctx.fillStyle = og;
          mctx.beginPath();
          mctx.arc(fx, fy, rr, 0, Math.PI * 2);
          mctx.fill();
        }

        // Green biomes (from ~28%)
        for (let i = 0; i < geo.greens.length; i++) {
          const f = geo.greens[i];
          const ga = Math.min(1, Math.max(0, (pf - (f.at ?? 0.3)) / 0.16));
          if (ga <= 0) continue;
          const fx = cx + Math.cos(f.a) * f.d * R;
          const fy = cy + Math.sin(f.a) * f.d * R * 0.9;
          const rr = f.r * R * (0.5 + 0.5 * ga);
          const gg = mctx.createRadialGradient(fx, fy, rr * 0.08, fx, fy, rr);
          gg.addColorStop(0, `rgba(68, 196, 112, ${0.75 * ga})`);
          gg.addColorStop(1, `rgba(38, 128, 74, 0)`);
          mctx.fillStyle = gg;
          mctx.beginPath();
          mctx.arc(fx, fy, rr, 0, Math.PI * 2);
          mctx.fill();
        }

        // Subtle sculpted craters fading with terraforming
        const craterAlpha = Math.max(0, 0.28 * (1 - pf * 1.65));
        if (craterAlpha > 0.01) {
          for (let i = 0; i < geo.craters.length; i++) {
            const f = geo.craters[i];
            const fx = cx + Math.cos(f.a) * f.d * R;
            const fy = cy + Math.sin(f.a) * f.d * R * 0.86;
            const rx = f.r * R * 0.88;
            const ry = f.r * R * 0.62;
            mctx.fillStyle = `rgba(92, 32, 16, ${craterAlpha})`;
            mctx.beginPath();
            mctx.ellipse(fx, fy, rx, ry, 0, 0, Math.PI * 2);
            mctx.fill();
            mctx.strokeStyle = `rgba(255, 214, 174, ${craterAlpha * 0.65})`;
            mctx.lineWidth = Math.max(1, R * 0.006);
            mctx.beginPath();
            mctx.ellipse(fx, fy + ry * 0.14, rx * 0.94, ry * 0.9, 0, Math.PI * 0.18, Math.PI * 0.82);
            mctx.stroke();
          }
        }

        // Natural soft polar ice caps (feathered white haze hugging the poles!)
        const capH = R * Math.max(0.03, 0.12 * (1 - pf * 0.82));
        const northGrad = mctx.createLinearGradient(cx, cy - R, cx, cy - R + capH * 1.5);
        northGrad.addColorStop(0, `rgba(250, 252, 255, ${0.88 - pf * 0.25})`);
        northGrad.addColorStop(0.45, `rgba(224, 236, 250, ${0.46 - pf * 0.2})`);
        northGrad.addColorStop(1, 'rgba(224, 236, 250, 0)');
        mctx.fillStyle = northGrad;
        mctx.fillRect(0, cy - R, size, capH * 1.6);

        const southGrad = mctx.createLinearGradient(cx, cy + R, cx, cy + R - capH * 1.2);
        southGrad.addColorStop(0, `rgba(232, 240, 252, ${0.58 - pf * 0.25})`);
        southGrad.addColorStop(0.5, `rgba(205, 218, 240, ${0.22 - pf * 0.12})`);
        southGrad.addColorStop(1, 'rgba(205, 218, 240, 0)');
        mctx.fillStyle = southGrad;
        mctx.fillRect(0, cy + R - capH * 1.25, size, capH * 1.3);

        // Clean directional night-side shadow (leaves sunlit side warm & vibrant!)
        const nightGrad = mctx.createRadialGradient(
          cx - R * 0.58,
          cy - R * 0.42,
          R * 0.62,
          cx - R * 0.22,
          cy - R * 0.16,
          R * 1.38
        );
        nightGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        nightGrad.addColorStop(0.55, 'rgba(18, 8, 16, 0.12)');
        nightGrad.addColorStop(0.84, 'rgba(6, 8, 20, 0.52)');
        nightGrad.addColorStop(1, 'rgba(4, 6, 14, 0.82)');
        mctx.fillStyle = nightGrad;
        mctx.fillRect(0, 0, size, size);

        mctx.restore();
        lastBakedPct = p;
      };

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
      };

      const observer = new ResizeObserver(updateSize);
      if (canvas.parentElement) observer.observe(canvas.parentElement);
      updateSize();

      const onPointerMove = (e: PointerEvent) => {
        simRef.current.pointerX = e.clientX / Math.max(1, window.innerWidth);
        simRef.current.pointerY = e.clientY / Math.max(1, window.innerHeight);
      };
      window.addEventListener('pointermove', onPointerMove, { passive: true });

      let rafId = 0;
      let lastTime = performance.now();

      const render = (now: number) => {
        rafId = requestAnimationFrame(render);
        const rawDt = (now - lastTime) / 1000;
        lastTime = now;
        const dt = Math.min(0.05, Math.max(0.001, rawDt));

        const m = metricsRef.current;
        const w = m.w;
        const h = m.h;
        const p = pctRef.current;
        const pf = p / 100;
        const ei = eraIndex(p);
        const pal = paletteAt(p);
        const isTitle = modeRef.current === 'title';
        const boosting = boostingRef.current;
        const counts = countsRef.current;

        if (lastBakedPct < 0 || Math.abs(p - lastBakedPct) >= 0.15) {
          bakeMarsSurface(p);
        }
        const bgKey = `${w}x${h}-${ei}-${boosting ? 1 : 0}`;
        if (bgKey !== lastBgKey) {
          bakeBackground(w, h, ei, boosting);
        }

        // Calculate planet center & responsive radius (canvas is already sized to the open arena!)
        const isDesktop = w >= 1024;
        const targetCx = isTitle
          ? isDesktop
            ? w * 0.64
            : w * 0.5
          : w * 0.5;
        const targetCy = isTitle
          ? isDesktop
            ? h * 0.5
            : h * 0.36
          : isDesktop
          ? h * 0.52
          : h * 0.49;

        if (Math.abs(m.cx - targetCx) > 200 || m.cx === 0.5) {
          m.cx = targetCx;
          m.cy = targetCy;
        } else {
          m.cx = lerp(m.cx, targetCx, Math.min(1, dt * 8));
          m.cy = lerp(m.cy, targetCy, Math.min(1, dt * 8));
        }

        const baseRadius = isTitle
          ? isDesktop
            ? Math.min(w * 0.22, h * 0.34)
            : Math.min(w * 0.34, h * 0.21)
          : isDesktop
          ? Math.min(w * 0.21, h * 0.26)
          : Math.min(w * 0.33, h * 0.195);
        m.planetR = Math.max(82, Math.min(240, baseRadius));

        // Decay juice parameters
        const sim = simRef.current;
        sim.squash *= Math.pow(0.06, dt);
        sim.hitFlash *= Math.pow(0.008, dt);
        sim.trauma = Math.max(0, sim.trauma - dt * 1.45);
        sim.warp = Math.max(boosting ? 0.55 : 0, sim.warp - dt * 0.9);
        sim.eraFlash = Math.max(0, sim.eraFlash - dt * 1.6);

        const shakeMag = sim.trauma * sim.trauma * 14;
        const sx = (Math.random() * 2 - 1) * shakeMag;
        const sy = (Math.random() * 2 - 1) * shakeMag;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // 1. Cached Deep Star Wars Void & Nebula Backdrop
        ctx.drawImage(bgCache, 0, 0, w, h);

        // 2. Parallax Starfield + Hyperspace Warp Streaks
        const parallaxX = (sim.pointerX - 0.5) * 26;
        const parallaxY = (sim.pointerY - 0.5) * 18;
        const warpStrength = sim.warp;

        for (let i = 0; i < stars.length; i++) {
          const st = stars[i];
          if (warpStrength > 0.02) {
            const dx = st.x - 0.5;
            const dy = st.y - 0.5;
            st.x += dx * warpStrength * dt * st.z * 0.95;
            st.y += dy * warpStrength * dt * st.z * 0.95;
            if (st.x < -0.05 || st.x > 1.05 || st.y < -0.05 || st.y > 1.05) {
              st.x = 0.5 + (Math.random() - 0.5) * 0.18;
              st.y = 0.5 + (Math.random() - 0.5) * 0.18;
            }
          }
          const px = st.x * w - parallaxX * st.z * 0.5;
          const py = st.y * h - parallaxY * st.z * 0.5;
          const alpha = 0.28 + 0.68 * (0.5 + 0.5 * Math.sin(now * 0.001 * st.twinkleSpeed + st.twinklePhase));

          if (warpStrength > 0.08) {
            const len = (st.x - 0.5) * warpStrength * 72 * st.z;
            const lenY = (st.y - 0.5) * warpStrength * 72 * st.z;
            ctx.strokeStyle = boosting ? '#fde68a' : st.tint;
            ctx.globalAlpha = Math.min(1, alpha * (0.65 + warpStrength * 0.4));
            ctx.lineWidth = st.size * 1.1;
            ctx.beginPath();
            ctx.moveTo(px - len, py - lenY);
            ctx.lineTo(px, py);
            ctx.stroke();
          } else {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = st.tint;
            ctx.beginPath();
            ctx.arc(px, py, st.size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;

        ctx.save();
        ctx.translate(sx, sy);

        const cx = m.cx;
        const cy = m.cy;
        const R = m.planetR * (1 - sim.squash * 0.045);

        // Delicate Star Wars orbital targeting ring + subtle orbiting Phobos moon
        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = boosting ? 'rgba(245, 197, 66, 0.28)' : 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 10]);
        ctx.rotate(now * 0.00007);
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.32, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (!isTitle) {
          ctx.strokeStyle = boosting ? 'rgba(245, 197, 66, 0.55)' : 'rgba(56, 189, 248, 0.36)';
          ctx.lineWidth = 1.5;
          for (let k = 0; k < 4; k++) {
            const ang = (k * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * R * 1.27, Math.sin(ang) * R * 1.27);
            ctx.lineTo(Math.cos(ang) * R * 1.38, Math.sin(ang) * R * 1.38);
            ctx.stroke();
          }
        }
        ctx.restore();

        // Subtle tilted orbital path & distant Phobos moon
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.28);
        ctx.strokeStyle = 'rgba(245, 197, 66, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 1.52, R * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();

        const phobosAngle = now * 0.00018 + 0.9;
        const pmx = Math.cos(phobosAngle) * R * 1.52;
        const pmy = Math.sin(phobosAngle) * R * 0.36;
        ctx.fillStyle = '#a8a29e';
        ctx.beginPath();
        ctx.arc(pmx, pmy, Math.max(4, R * 0.042), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#04060c';
        ctx.beginPath();
        ctx.arc(pmx + R * 0.015, pmy + R * 0.01, Math.max(3, R * 0.032), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Gather visible orbital generators (max 10 orbiting objects for visual elegance)
        const totalSatCount = Math.min(
          10,
          counts.reduce((acc, c, idx) => acc + (c > 0 && GENERATORS[idx].orbitType !== 'surface' ? 1 : 0) + (c >= 10 ? 1 : 0), 0)
        );
        const orbitNodes: Array<{ x: number; y: number; front: boolean; color: string; mirror: boolean }> = [];
        for (let i = 0; i < totalSatCount; i++) {
          const speed = 0.00028 + (i % 3) * 0.0001;
          const phase = now * speed + (i * Math.PI * 2) / Math.max(1, totalSatCount);
          const tilt = -0.35 + (i % 2) * 0.72;
          const orbRx = R * (1.26 + (i % 3) * 0.14);
          const orbRy = R * (0.34 + (i % 2) * 0.12);
          const lx = Math.cos(phase) * orbRx;
          const ly = Math.sin(phase) * orbRy;
          const rx = lx * Math.cos(tilt) - ly * Math.sin(tilt);
          const ry = lx * Math.sin(tilt) + ly * Math.cos(tilt);
          orbitNodes.push({
            x: cx + rx,
            y: cy + ry,
            front: Math.sin(phase) > 0,
            color: i % 2 === 0 ? '#f5c542' : '#38bdf8',
            mirror: i % 2 === 0,
          });
        }

        const drawSatellite = (node: { x: number; y: number; color: string; mirror: boolean }) => {
          ctx.save();
          ctx.translate(node.x, node.y);
          // Soft outer glow halo without expensive shadowBlur
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = node.color;
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          if (node.mirror) {
            ctx.beginPath();
            ctx.moveTo(0, -5);
            ctx.lineTo(7, 0);
            ctx.lineTo(0, 5);
            ctx.lineTo(-7, 0);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillRect(-5, -1.6, 10, 3.2);
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        };

        // Draw back-half satellites
        for (let i = 0; i < orbitNodes.length; i++) {
          if (!orbitNodes[i].front) drawSatellite(orbitNodes[i]);
        }

        // 3. Atmospheric Halo Glow around Mars
        const glowR = R * (1.2 + pf * 0.24 + (boosting ? 0.1 : 0));
        const glowGrad = ctx.createRadialGradient(cx, cy, R * 0.88, cx, cy, glowR);
        glowGrad.addColorStop(0, boosting ? 'rgba(245, 197, 66, 0.55)' : rgba(pal.atmo, 0.34 + pf * 0.42));
        glowGrad.addColorStop(1, rgba(pal.atmo, 0));
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
        ctx.fill();

        // 4. Planet Body (composited from cached offscreen texture for silky 60 FPS)
        const geo = geoRef.current!;
        const drawSize = R / 0.48;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.clip();

        ctx.drawImage(marsCache, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);

        // Drifting volumetric clouds (from ~10%)
        if (pf > 0.1) {
          for (let i = 0; i < geo.clouds.length; i++) {
            const f = geo.clouds[i];
            const ca = Math.min(1, Math.max(0, (pf - f.at) / 0.18));
            if (ca <= 0) continue;
            const drift = ((f.x + now * 0.000014 * (1 + f.sp * 60) + 1) % 2) - 1;
            const fx = cx + drift * R * 0.95;
            const fy = cy + f.y * R;
            const edge = 1 - Math.pow(Math.abs(drift), 3);
            ctx.fillStyle = `rgba(255, 255, 255, ${0.46 * ca * edge})`;
            ctx.beginPath();
            ctx.ellipse(fx, fy, f.r * R * 0.95, f.r * R * 0.36, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Quick emissive impact hit-flash on laser tap
        if (sim.hitFlash > 0.01) {
          ctx.fillStyle = boosting
            ? `rgba(245, 197, 66, ${sim.hitFlash * 0.24})`
            : `rgba(255, 245, 224, ${sim.hitFlash * 0.16})`;
          ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        }

        ctx.restore();

        // Crisp atmospheric crescent stroke
        ctx.strokeStyle = boosting ? 'rgba(245, 197, 66, 0.85)' : rgba(pal.atmo, 0.45 + pf * 0.45);
        ctx.lineWidth = Math.max(2, R * (0.01 + pf * 0.02));
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.stroke();

        // Magnetosphere protective ring near completion
        if (pf > 0.85) {
          const ma = (pf - 0.85) / 0.15;
          ctx.save();
          ctx.strokeStyle = `rgba(129, 140, 248, ${0.42 * ma})`;
          ctx.lineWidth = Math.max(2, R * 0.012);
          ctx.beginPath();
          ctx.ellipse(cx, cy, R * 1.24, R * 0.42, -0.32, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Front-half satellites
        for (let i = 0; i < orbitNodes.length; i++) {
          if (orbitNodes[i].front) drawSatellite(orbitNodes[i]);
        }

        // 5. Shockwave rings
        for (let i = 0; i < wavesRef.current.length; i++) {
          const wv = wavesRef.current[i];
          if (!wv.active) continue;
          wv.life += dt;
          if (wv.life >= wv.maxLife) {
            wv.active = false;
            continue;
          }
          const t = wv.life / wv.maxLife;
          const curR = lerp(wv.r, wv.maxR, 1 - Math.pow(1 - t, 3));
          ctx.strokeStyle = wv.color;
          ctx.globalAlpha = (1 - t) * 0.85;
          ctx.lineWidth = Math.max(1, (1 - t) * 3.5);
          ctx.beginPath();
          ctx.arc(wv.x, wv.y, curR, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // 6. Orbital Laser Beams (outer glow + bright plasma core + impact bloom)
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
          const wFactor = 1 - t * 0.65;

          ctx.save();
          ctx.lineCap = 'round';
          // Wide soft atmospheric saber bloom
          ctx.globalAlpha = alpha * 0.22;
          ctx.strokeStyle = bm.glow;
          ctx.lineWidth = bm.width * 7.2 * wFactor;
          ctx.beginPath();
          ctx.moveTo(bm.x1, bm.y1);
          ctx.lineTo(bm.x2, bm.y2);
          ctx.stroke();

          // Outer colored plasma sheath
          ctx.globalAlpha = alpha * 0.72;
          ctx.strokeStyle = bm.glow;
          ctx.lineWidth = bm.width * 3.1 * wFactor;
          ctx.beginPath();
          ctx.moveTo(bm.x1, bm.y1);
          ctx.lineTo(bm.x2, bm.y2);
          ctx.stroke();

          // White-hot laser core
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = bm.core;
          ctx.lineWidth = bm.width * wFactor;
          ctx.beginPath();
          ctx.moveTo(bm.x1, bm.y1);
          ctx.lineTo(bm.x2, bm.y2);
          ctx.stroke();

          // Impact flare circle
          const flareR = bm.width * 4.2 * (1 - t * 0.5);
          const fg = ctx.createRadialGradient(bm.x2, bm.y2, 0, bm.x2, bm.y2, flareR);
          fg.addColorStop(0, bm.core);
          fg.addColorStop(0.45, bm.glow);
          fg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(bm.x2, bm.y2, flareR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 7. Zero-GC Spark Particles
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
          pt.vx *= Math.pow(0.28, dt);
          pt.vy *= Math.pow(0.28, dt);
          pt.vy += 120 * dt;

          ctx.globalAlpha = 1 - t;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * (1 - t * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 8. Floating Atmosphere Numbers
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
        ctx.restore();

        // Subtle screen flash on Era transition / Prestige
        if (sim.eraFlash > 0.01) {
          ctx.fillStyle = `rgba(245, 215, 130, ${sim.eraFlash * 0.28})`;
          ctx.fillRect(0, 0, w, h);
        }
      };

      rafId = requestAnimationFrame(render);
      return () => {
        cancelAnimationFrame(rafId);
        observer.disconnect();
        window.removeEventListener('pointermove', onPointerMove);
      };
    }, [pctRef, countsRef, boostingRef, modeRef, desktopOffsetRef]);

    return (
      <canvas
        ref={canvasRef}
        data-testid="space-canvas"
        aria-label="Campo espacial interactivo: toca Marte para disparar láseres de terraformación"
        className="block h-full w-full touch-none select-none cursor-crosshair"
        onPointerDown={(e) => {
          if (modeRef.current !== 'playing') return;
          onStageTapRef.current?.(e.clientX, e.clientY);
        }}
      />
    );
  }
);
