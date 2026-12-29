import { memo, useEffect, useRef, useState } from 'react';
import { type baseTerrain, constructionStage, isGeneratorUnlocked } from '../game/engine';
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
// Atlas columns identify buildings, rows identify construction stages.
// Orbital equipment has no surface footprint.
const buildings = [
  { generator: 11, column: 8, x: -147, y: -33, width: 77 },
  { generator: 4, column: 3, x: 167, y: -21, width: 61 },
  { generator: 3, column: 2, x: -173, y: -10, width: 56 },
  { generator: 2, column: 1, x: -122, y: 4, width: 68 },
  { generator: 5, column: 4, x: 93, y: 5, width: 54 },
  { generator: 7, column: 6, x: 163, y: 16, width: 77 },
  { generator: 0, column: 0, x: -83, y: 23, width: 51 },
  { generator: 9, column: 7, x: -158, y: 30, width: 75 },
  { generator: 6, column: 5, x: 128, y: 43, width: 88 },
];

// Three bits per site for locked, staked, or one of three stages.
// Changes within a stage leave the static canvas untouched.
function layout(counts: number[]) {
  let mask = 0;
  for (const { generator, column } of buildings) {
    if (!isGeneratorUnlocked(generator, counts)) continue;
    const level = counts[generator];
    mask |= (level ? 1 + constructionStage(level) : 1) << (3 * column);
  }
  return mask;
}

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

function weld(ctx: Context, x: number, y: number, progress: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.sin(progress * Math.PI);
  ctx.drawImage(spray, x - 14, y - 14, 28, 28);
  ctx.fillStyle = '#efffff';
  ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  ctx.strokeStyle = '#ffd993';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const t = (progress * 3 + 0.618 * i) % 1;
    const dx = Math.cos(i * 2.4) * 13;
    const dy = Math.sin(i * 2.4) * 9;
    ctx.moveTo(x + dx * t, y + dy * t + 12 * t * t);
    ctx.lineTo(x + dx * (t + 0.17), y + dy * (t + 0.17) + 12 * t * t);
  }
  ctx.stroke();
  ctx.restore();
}

function drawOutpost(
  ctx: Context,
  sheet: ReturnType<typeof loadSheet>,
  mask: number,
  spread: number,
  wet: boolean,
  changes: number,
  progress: number,
) {
  for (const b of buildings) {
    const site = (mask >> (3 * b.column)) & 7;
    if (!site) continue;
    const x = b.x * spread;
    const width = b.width * Math.sqrt(spread);
    const y = b.y;
    // A site is staked out when unlocked, then the first purchase brings in the rig.
    if (site === 1) {
      ctx.drawImage(shadow, x - width * 0.5, y - 6, width, 11);
      for (const side of [-1, 1]) {
        const stake = x + side * width * 0.34;
        ctx.fillStyle = '#281e1d';
        ctx.fillRect(stake - 1.5, y - 6, 3, 6);
        ctx.fillStyle = '#ffc18b';
        ctx.fillRect(stake - 1.5, y - 4, 3, 1);
        light(ctx, stake, y - 6, 4);
      }
      continue;
    }
    const crop: Crop = [160 * b.column, 144 * (site - 2), 160, 144];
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
      const h = (width * crop[3]) / crop[2];
      ctx.drawImage(sheet.surface, ...crop, -width / 2, -h, width, h);
      ctx.restore();
    }
    drawSprite(ctx, sheet, crop, x, y, width);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.23;
    ctx.drawImage(amber, x - width * 0.5, y - 4, width, 11);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    light(ctx, x - width * 0.41, y - 2, 4);
    if (changes & (7 << (3 * b.column))) {
      const seam = site === 2 ? 0.16 : 0.31;
      weld(ctx, x + (progress - 0.5) * width * 0.74, y - width * seam, progress);
    }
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

// The two layers only need backing pixels where objects can actually appear.
// Preserve a common origin at the airlock, 61% down the background.
function sizeLayer(
  ctx: Context,
  w: number,
  h: number,
  unit: number,
  dpr: number,
  from: number,
  to: number,
) {
  const top = Math.max(0, Math.floor(h * 0.61 + from * unit));
  const bottom = Math.min(h, Math.ceil(h * 0.61 + to * unit));
  const { canvas } = ctx;
  canvas.style.top = top + 'px';
  canvas.style.height = bottom - top + 'px';
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round((bottom - top) * dpr);
  ctx.setTransform(unit * dpr, 0, 0, unit * dpr, w * dpr * 0.5, (h * 0.61 - top) * dpr);
}

export const BaseCanvas = memo(function BaseCanvas({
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
  const container = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLCanvasElement>(null);
  const crew = useRef<HTMLCanvasElement>(null);
  const refresh = useRef<() => void>(null);
  const mask = layout(counts);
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
      unit = 1,
      dpr = 1,
      spread = 1,
      oldMask = -1;
    let wasWet = false;
    let wasRaining = false;
    let changes = 0;
    let buildStart = 0;
    let timer = 0,
      frame = 0,
      last = 0,
      time = 0,
      flash = 0,
      beat = pulse.current;
    let equipment: Sheet | undefined;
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
      if (!equipment && mask) equipment = loadSheet(outpost, restart);
      if (equipment?.ready && (oldMask !== mask || wet !== wasWet || changes)) {
        if (oldMask === -1) {
          sizeLayer(still, width * unit, height * unit, unit, dpr, -122, 72);
          still.imageSmoothingQuality = 'high';
          changes = 0;
        } else if (oldMask !== mask) {
          changes = oldMask ^ mask;
          buildStart = now;
        }
        const progress = Math.min(1, (now - buildStart) / 720);
        if (reduce.matches || progress === 1) changes = 0;
        oldMask = mask;
        wasWet = wet;
        still.clearRect(-width / 2, -height * 0.61, width, height);
        drawOutpost(still, equipment, mask, spread, wet, changes, progress);
      }
      if (!walkers.ready) {
        if (changes) frame = requestAnimationFrame(render);
        return;
      }
      const dt = reduce.matches ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      time += dt;
      flash = beat !== pulse.current && !reduce.matches ? 1 : Math.max(0, flash - dt * 4);
      beat = pulse.current;
      if (raining !== wasRaining) {
        sizeCrew(raining);
      } else {
        ctx.clearRect(-width / 2, -height * 0.61, width, height);
      }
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
    const sizeCrew = (raining: boolean) => {
      wasRaining = raining;
      sizeLayer(
        ctx,
        width * unit,
        height * unit,
        unit,
        dpr,
        raining ? -height : -10,
        raining ? height : 140,
      );
      ctx.imageSmoothingQuality = 'medium';
    };
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      unit = Math.min(w / 414, h / 456);
      if (!unit) return;
      width = w / unit;
      height = h / unit;
      spread = Math.min(1.68, width / 414);
      dpr = Math.min(devicePixelRatio, 2, 1800 / Math.max(w, h));
      sizeCrew(state.current.terrain === 'water' && !reduce.matches);
      oldMask = -1;
      restart();
    });
    observer.observe(container.current!);
    refresh.current = restart;
    reduce.addEventListener('change', restart);
    document.addEventListener('visibilitychange', restart);
    return () => {
      stop();
      refresh.current = null;
      observer.disconnect();
      equipment?.dispose();
      walkers.dispose();
      reduce.removeEventListener('change', restart);
      document.removeEventListener('visibilitychange', restart);
    };
  }, [pulse]);
  return (
    <div className="landscape" data-terrain={terrain} ref={container}>
      <Landscape terrain={terrain} />
      <canvas className="modules" ref={scene} aria-hidden="true" />
      <canvas className="crew" data-testid="base-canvas" ref={crew} aria-hidden="true" />
    </div>
  );
});
