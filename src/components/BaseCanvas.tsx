import { useEffect, useRef, useState } from 'react';
import type { baseTerrain } from '../game/engine';
import desert from '../assets/base.webp';
import frost from '../assets/base-frost.webp';
import water from '../assets/base-water.webp';
import oxygen from '../assets/base-oxygen.webp';
import life from '../assets/base-life.webp';
import world from '../assets/base-world.webp';
import outpost from '../assets/outpost.webp';
import eva from '../assets/eva.webp';

type Crop = readonly [left: number, top: number, width: number, height: number];
type Context = CanvasRenderingContext2D;
type Terrain = ReturnType<typeof baseTerrain>;
const views = { desert, frost, water, oxygen, life, world };

// A save opens directly on its own terrain. During play keep the previous
// image visible until the next one has loaded, including on slow connections.
function Landscape({ terrain }: { terrain: Terrain }) {
  const [shown, setShown] = useState<Terrain>(terrain);
  function reveal(image: HTMLImageElement) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(terrain);
      return;
    }
    const fade = image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, fill: 'both' });
    fade.onfinish = () => {
      if (image.isConnected) setShown(terrain);
    };
  }
  return (
    <>
      <img
        key={shown}
        className="terrain"
        alt=""
        src={views[shown]}
        onError={(e) => {
          if (e.currentTarget.getAttribute('src') !== desert) e.currentTarget.src = desert;
        }}
      />
      {terrain !== shown && (
        <img
          key={terrain}
          className="terrain"
          style={{ opacity: 0 }}
          alt=""
          src={views[terrain]}
          onLoad={(e) => reveal(e.currentTarget)}
        />
      )}
    </>
  );
}

// All distances from the airlock are in units of a 414px-wide phone.
// Back to front, leaving a clear path from the airlock to the landing area.
const buildings: { generator: number; crop: Crop; x: number; y: number; width: number }[] = [
  { generator: 11, crop: [417, 423, 211, 154], x: -142, y: -42, width: 77 },
  { generator: 4, crop: [6, 208, 201, 174], x: 167, y: -21, width: 61 },
  { generator: 3, crop: [425, 18, 199, 175], x: -173, y: -10, width: 56 },
  { generator: 2, crop: [210, 44, 205, 147], x: -122, y: 4, width: 68 },
  { generator: 5, crop: [211, 251, 204, 129], x: 93, y: 5, width: 54 },
  { generator: 7, crop: [3, 461, 205, 111], x: 163, y: 16, width: 77 },
  { generator: 0, crop: [8, 65, 194, 128], x: -83, y: 23, width: 51 },
  { generator: 9, crop: [214, 456, 198, 126], x: -158, y: 30, width: 75 },
  { generator: 6, crop: [417, 253, 211, 130], x: 128, y: 43, width: 88 },
];
const suits: Crop[] = [
  [27, 4, 112, 152],
  [208, 3, 64, 153],
  [345, 5, 114, 152],
  [22, 184, 115, 119],
];
const scout: Crop = [165, 188, 138, 105];
const transport: Crop = [323, 181, 151, 112];

// Tint the alpha masks once. A sunset projects long shadows to the right on
// the ground plane, even when a worker turns to face the other direction.
function loadSheet(src: string, ready: () => void, fillLight = 0) {
  const image = new Image();
  const shade = document.createElement('canvas');
  const sheet = {
    surface: image as HTMLImageElement | HTMLCanvasElement,
    shade,
    ready: false,
    dispose() {
      image.onload = null;
    },
  };
  image.onload = () => {
    if (fillLight) {
      // Soft light reflected from the habitat, baked once for small displays.
      const surface = document.createElement('canvas');
      surface.width = image.width;
      surface.height = image.height;
      const color = surface.getContext('2d')!;
      color.drawImage(image, 0, 0);
      color.globalCompositeOperation = 'screen';
      color.globalAlpha = fillLight;
      color.drawImage(image, 0, 0);
      sheet.surface = surface;
    }
    shade.width = image.width;
    shade.height = image.height;
    const mask = shade.getContext('2d')!;
    mask.drawImage(image, 0, 0);
    mask.globalCompositeOperation = 'source-in';
    mask.fillStyle = '#160909';
    mask.fillRect(0, 0, shade.width, shade.height);
    sheet.ready = true;
    ready();
  };
  image.src = src;
  return sheet;
}

function softSpot(color: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, color);
  falloff.addColorStop(1, color + '00');
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  return canvas;
}

const shadow = softSpot('#100506');
const amber = softSpot('#ff801c');
const dust = softSpot('#e9894b');
const spray = softSpot('#b1e1ff');

function drawSprite(
  ctx: Context,
  sheet: ReturnType<typeof loadSheet>,
  frame: Crop,
  x: number,
  y: number,
  width: number,
  facing = 1,
) {
  const h = (width * frame[3]) / frame[2];
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 0.46;
  ctx.save();
  ctx.transform(facing, 0, -0.97, -0.24, 0, -0.6);
  ctx.drawImage(sheet.shade, ...frame, -width / 2, -h, width, h);
  ctx.restore();
  ctx.globalAlpha = 0.94;
  ctx.drawImage(shadow, -width * 0.74, -width * 0.12, width * 1.48, width * 0.23);
  ctx.globalAlpha = 1;
  ctx.scale(facing, 1);
  ctx.drawImage(sheet.surface, ...frame, -width / 2, -h, width, h);
  ctx.restore();
}

function light(ctx: Context, x: number, y: number, r: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(amber, x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = '#ffe9b9';
  ctx.fillRect(x - 0.65, y - 0.65, 1.3, 1.3);
  ctx.restore();
}

function drawOutpost(
  ctx: Context,
  sheet: ReturnType<typeof loadSheet>,
  mask: number,
  spread: number,
  wet: boolean,
) {
  for (const b of buildings) {
    if (!(mask & (1 << b.generator))) continue;
    const x = b.x * spread;
    const width = b.width * Math.sqrt(spread);
    const y = b.y;
    // Supply leads and a pool of reflected light ground each new module.
    if (y > 12) {
      ctx.beginPath();
      ctx.moveTo(x * 0.65, y - 5);
      ctx.quadraticCurveTo(x * 0.67, y + 3, x, y - 3);
      ctx.strokeStyle = '#210f0aaa';
      ctx.lineWidth = 1.35;
      ctx.stroke();
    }
    if (wet) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, -0.32);
      ctx.globalAlpha = 0.26;
      const h = (width * b.crop[3]) / b.crop[2];
      ctx.drawImage(sheet.surface, ...b.crop, -width / 2, -h, width, h);
      ctx.restore();
    }
    drawSprite(ctx, sheet, b.crop, x, y, width);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.23;
    ctx.drawImage(amber, x - width * 0.5, y - 4, width, 11);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    light(ctx, x - width * 0.41, y - 2, 4);
  }
}

type Sheet = ReturnType<typeof loadSheet>;

// Walk to a work site, collect a sample, and return. Each route has its own
// depth, stride and dwell time. The boot positions are anchored at ground level.
function astronaut(
  ctx: Context,
  sheet: Sheet,
  time: number,
  left: number,
  right: number,
  y: number,
  height: number,
) {
  const crossing = (right - left) / (height * 0.78);
  const leg = crossing + 1.9 + (height % 5) * 0.4;
  const t = time % (leg * 2);
  const forward = t < leg;
  const walk = Math.min(crossing, t % leg);
  const x = forward
    ? left + ((right - left) * walk) / crossing
    : right - ((right - left) * walk) / crossing;
  const working = walk === crossing;
  const step = Math.floor(walk * 3.4) % 4;
  const frame = suits[working ? 3 : step === 3 ? 1 : step];
  const dir = forward ? 1 : -1;
  drawSprite(ctx, sheet, frame, x, y, (height * frame[2]) / 152, dir);
  if (working) light(ctx, x + dir * height * 0.27, y - height * 0.48, 2);
}

function rover(
  ctx: Context,
  sheet: Sheet,
  time: number,
  range: number,
  truck: boolean,
  flash: number,
  terrain: Terrain,
) {
  const width = truck ? 60 : 35;
  const frame = truck ? transport : scout;
  const duration = (range * 2) / (truck ? 14 : 21);
  const leg = duration + 3;
  const t = time % (leg * 2);
  const dir = t < leg ? 1 : -1;
  const moving = t % leg < duration;
  const x = dir * range * (Math.min(1, (t % leg) / duration) * 2 - 1);
  const y = truck ? 115 : 64;
  if (moving && (terrain === 'desert' || terrain === 'frost' || terrain === 'water')) {
    const trail = terrain === 'desert' ? dust : spray;
    for (let i = 0; i < 5; i++) {
      const age = (time * 1.3 + i / 5) % 1;
      const dx = x - dir * (width * 0.36 + age * 29);
      const size = 7 + age * 17;
      ctx.globalAlpha = 0.26 * (1 - age);
      ctx.drawImage(trail, dx - size, y - size * 0.53, size * 2, size * 0.73);
    }
    ctx.globalAlpha = 1;
  }
  drawSprite(ctx, sheet, frame, x, y, width, truck ? -dir : dir);
  const lamp = x + width * dir * (truck ? 0.432 : 0.27);
  light(ctx, lamp, y - width * 0.24, 5 + flash * 5);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.28 + flash * 0.22;
  ctx.drawImage(amber, lamp + dir * width * 0.47 - width * 0.55, y - 4, width * 1.1, 9);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

// The rain shares the crew's animation clock and pauses with it.
function rain(ctx: Context, width: number, height: number, time: number) {
  ctx.save();
  ctx.lineWidth = 0.85;
  ctx.strokeStyle = 'rgba(191,224,255,.33)';
  ctx.beginPath();
  const drops = Math.min(130, Math.round(width / 6));
  for (let i = 0; i < drops; i++) {
    const fall = (time * (0.83 + (i % 5) * 0.09) + i * 0.618) % 1;
    const x = width * (((i * 0.75488) % 1) - 0.5) - 70 * (fall - 0.5);
    const y = height * (fall - 0.61);
    ctx.moveTo(x, y);
    ctx.lineTo(x - 1.6, y + 9);
  }
  ctx.stroke();
  ctx.restore();
}

export function BaseCanvas({
  terrain,
  counts,
  pulse,
  paused,
}: {
  terrain: Terrain;
  paused: boolean;
  counts: number[];
  pulse: React.RefObject<number>;
}) {
  const scene = useRef<HTMLCanvasElement>(null);
  const crew = useRef<HTMLCanvasElement>(null);
  const refresh = useRef<() => void>(null);
  const mask = counts.reduce((bits, n, i) => (n ? bits | (1 << i) : bits), 0);
  const total = counts.reduce((sum, n) => sum + n, 0);
  const state = useRef({ mask, total, paused, terrain } as const);
  useEffect(() => {
    state.current = { mask, total, paused, terrain };
    refresh.current?.();
  }, [mask, total, paused, terrain]);

  useEffect(() => {
    const ground = scene.current!;
    const layer = crew.current!;
    const still = ground.getContext('2d');
    const ctx = layer.getContext('2d');
    if (!still || !ctx) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0,
      height = 0,
      spread = 1,
      oldMask = -1;
    let wasWet = false;
    let wasRaining = false;
    let timer = 0,
      frame = 0,
      last = 0,
      time = 0,
      flash = 0,
      beat = pulse.current;
    const equipment = loadSheet(outpost, restart);
    const walkers = loadSheet(eva, restart, 0.7);
    function stop() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    }
    function restart() {
      stop();
      last = performance.now();
      if (!state.current.paused && !document.hidden && width) frame = requestAnimationFrame(render);
    }
    const render = (now: number) => {
      const { mask, total, paused, terrain } = state.current;
      if (paused || document.hidden) return;
      const wet = terrain === 'water';
      const raining = wet && !reduce.matches;
      if (equipment.ready && (oldMask !== mask || wet !== wasWet)) {
        oldMask = mask;
        wasWet = wet;
        still.clearRect(-width / 2, -height * 0.61, width, height);
        drawOutpost(still, equipment, mask, spread, wet);
      }
      if (!walkers.ready) return;
      const dt = reduce.matches ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      time += dt;
      flash = beat !== pulse.current && !reduce.matches ? 1 : Math.max(0, flash - dt * 4);
      beat = pulse.current;
      // Only the strip occupied by the crew, their headlights and shadows moves.
      if (raining || wasRaining) ctx.clearRect(-width / 2, -height * 0.61, width, height);
      else ctx.clearRect(-width / 2, -10, width, 150);
      wasRaining = raining;
      astronaut(ctx, walkers, time + 0.72, -44 * spread, 49 * spread, 20, 20);
      if (total >= 3) astronaut(ctx, walkers, time + 2, -155 * spread, -74 * spread, 50, 23);
      rover(ctx, walkers, time + 8.9, 153 * spread, false, flash, terrain);
      astronaut(ctx, walkers, time + 1.1, -86 * spread, 24 * spread, 81, 29);
      if (total >= 8) astronaut(ctx, walkers, time + 1.6, 117 * spread, 176 * spread, 79, 27);
      astronaut(ctx, walkers, time + 2.25, 55 * spread, 98 * spread, 101, 36);
      if (total >= 5) rover(ctx, walkers, time + 1.7, 154 * spread, true, flash, terrain);
      if (raining) rain(ctx, width, height, time);
      if (!reduce.matches)
        timer = window.setTimeout(() => {
          frame = requestAnimationFrame(render);
        }, 42);
    };
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      const unit = Math.min(w / 414, h / 456);
      if (!unit) return;
      width = w / unit;
      height = h / unit;
      spread = Math.min(1.68, width / 414);
      const dpr = Math.min(devicePixelRatio, 2, 1800 / Math.max(w, h));
      for (const c of [still, ctx]) {
        c.canvas.width = Math.round(w * dpr);
        c.canvas.height = Math.round(h * dpr);
        c.imageSmoothingQuality = c === still ? 'high' : 'medium';
        c.setTransform(unit * dpr, 0, 0, unit * dpr, w * dpr * 0.5, h * dpr * 0.61);
      }
      oldMask = -1;
      restart();
    });
    observer.observe(layer);
    refresh.current = restart;
    reduce.addEventListener('change', restart);
    document.addEventListener('visibilitychange', restart);
    return () => {
      stop();
      refresh.current = null;
      observer.disconnect();
      equipment.dispose();
      walkers.dispose();
      reduce.removeEventListener('change', restart);
      document.removeEventListener('visibilitychange', restart);
    };
  }, [pulse]);
  return (
    <div className="landscape" data-terrain={terrain}>
      <Landscape terrain={terrain} />
      <canvas className="modules" ref={scene} aria-hidden="true" />
      <canvas className="crew" data-testid="base-canvas" ref={crew} aria-hidden="true" />
    </div>
  );
}
