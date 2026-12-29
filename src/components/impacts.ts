import type { Impact } from '../game/useGame';
import { CRIT_MULTIPLIER } from '../game/data';
import { shortNumber } from '../game/engine';

type Beam = {
  lane: number;
  labelX: number;
  labelY: number;
  halfWidth: number;
  time: number;
  x: number;
  y: number;
  origin: number;
  label: string;
  color: string;
  crit: boolean;
  precision: boolean;
  auto: boolean;
};

// Idle frames cost nothing. Reuse the same overlay for orbital and surface shots.
export function createImpacts(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const beams: Beam[] = [];
  let frame = 0,
    w = 0,
    h = 0,
    seq = 0;
  const observer = new ResizeObserver(([entry]) => {
    w = entry.contentRect.width;
    h = entry.contentRect.height;
    const dpr = Math.min(devicePixelRatio, 1.75);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
  });
  observer.observe(canvas);

  function draw(now: number) {
    ctx.clearRect(0, 0, w, h);
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i];
      const age = Math.max(0, now - b.time);
      const t = age / (b.auto ? 500 : 790);
      if (t >= 1) {
        beams.splice(i, 1);
        continue;
      }
      const { x, y, color, crit } = b;
      if (!reduce.matches && t < 0.55) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, 1 - 5 * t);
        if (ctx.globalAlpha) {
          const light = ctx.createRadialGradient(x, y, 0, x, y, crit ? 96 : 54);
          light.addColorStop(0, 'white');
          light.addColorStop(0.22, color + 'c0');
          light.addColorStop(1, color + '00');
          ctx.fillStyle = light;
          ctx.fillRect(x - 100, y - 100, 200, 200);
          ctx.beginPath();
          ctx.moveTo(b.origin, Math.min(85, y - 15));
          ctx.lineTo(x, y);
          for (const width of [15, 6, 2]) {
            ctx.lineWidth = width;
            ctx.strokeStyle = width === 2 ? 'white' : color + (width === 6 ? 'ab' : '38');
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1 - t / 0.55;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(x, y, 5 + Math.sqrt(t) * (crit ? 115 : 68), 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        for (let j = 0; j < (crit ? 26 : 12); j++) {
          const a = 2.4 * j + b.origin;
          const radius = (1 - Math.exp(-t * 5)) * (25 + ((j * 41) % 77));
          ctx.moveTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
          ctx.lineTo(x + Math.cos(a) * (radius + 6), y + Math.sin(a) * (radius + 6));
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      if (!b.label) continue;
      ctx.globalAlpha = Math.min(1, (1 - t) * 1.7);
      // Keep rapid-fire hits legible even with multiple fingers on the same spot.
      if (i < beams.length - 4) {
        b.labelY = -100;
        continue;
      }
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#0a0a12c4';
      ctx.fillStyle = b.precision ? '#89faff' : crit ? '#ffe780' : '#fff';
      ctx.font = 'bold ' + (crit ? 31 : b.auto ? 16 : 24) + 'px Game, sans-serif';
      const size = b.halfWidth || ctx.measureText(b.label).width / 2 + 5;
      const spread = Math.min(102, w * 0.245);
      const tx = Math.max(size, Math.min(w - size, x + b.lane * spread));
      let ty = Math.round(Math.max(32, y - 30 - (reduce.matches ? 0 : t * 128)));
      // Stack older labels above newer ones only where their bounds intersect.
      for (let j = i + 1; j < beams.length; j++) {
        const other = beams[j];
        if (!other.label) continue;
        if (
          Math.abs(tx - other.labelX) < size + other.halfWidth &&
          Math.abs(ty - other.labelY) < 35
        ) {
          ty = other.labelY - 35;
          j = i;
        }
      }
      b.labelX = tx;
      b.labelY = ty;
      b.halfWidth = size;
      if (ty < 30) continue;
      ctx.strokeText(b.label, tx, ty);
      ctx.fillText(b.label, tx, ty);
    }
    ctx.globalAlpha = 1;
    frame = beams.length ? requestAnimationFrame(draw) : 0;
  }
  return {
    hit({ x, y, amount, boosted, bonus = 1, auto = false }: Impact) {
      const crit = bonus > 1;
      const precision = bonus > CRIT_MULTIPLIER;
      const rect = canvas.getBoundingClientRect();
      const tx = x === undefined ? w * (0.38 + Math.random() * 0.24) : x - rect.left;
      if (beams.length >= 24) beams.shift();
      beams.push({
        lane: beams.length === 0 ? 0 : [1, -1, 0][seq++ % 3],
        labelX: 0,
        labelY: 0,
        halfWidth: 0,
        x: tx,
        y: y === undefined ? h * 0.52 : y - rect.top,
        time: performance.now(),
        origin: tx + (Math.random() - 0.5) * w * 0.85,
        label: amount ? (crit ? '×' + bonus + '  +' : '+') + shortNumber(amount) : '',
        precision,
        crit,
        auto,
        color: precision ? '#48edff' : crit || boosted ? '#ffbd38' : '#ff7134',
      });
      if (!frame) frame = requestAnimationFrame(draw);
    },
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}
