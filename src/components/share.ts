import disc0 from '../assets/disc.webp';
import disc1 from '../assets/disc20.webp';
import disc2 from '../assets/disc44.webp';
import disc3 from '../assets/disc70.webp';
import disc4 from '../assets/disc98.webp';
import space from '../assets/space.webp';
import { ERAS } from '../game/data';
import { eraOfPoints, eraSquares, GOAL_POINTS } from '../game/challenge';
import { tr } from '../i18n';

export const ERA_DISCS = [disc0, disc1, disc2, disc3, disc4];
const SQUARE_COLORS = ['#e5483b', '#ff8a3d', '#f5c542', '#4ade80', '#38bdf8'];

function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export interface ShareCard {
  points: number;
  title: string;
  subtitle: string;
  url: string;
}

/** Square 1080 × 1080 picture of the planet as the player left it. */
export async function shareImage({ points, title, subtitle, url }: ShareCard): Promise<Blob | null> {
  const size = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const era = eraOfPoints(points);
  const [bg, planet] = await Promise.all([load(space), load(ERA_DISCS[era])]);
  await document.fonts.ready;
  const scale = Math.max(size / bg.width, size / bg.height);
  ctx.drawImage(bg, (size - bg.width * scale) / 2, (size - bg.height * scale) / 2, bg.width * scale, bg.height * scale);
  ctx.fillStyle = '#050711a0';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const glow = ctx.createRadialGradient(cx, 560, 200, cx, 560, 420);
  glow.addColorStop(0, era >= 3 ? '#30afff55' : '#ff6a2a55');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, 560, 300, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(planet, cx - 300, 260, 600, 600);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7f8fc';
  ctx.font = '900 64px Orbitron, sans-serif';
  ctx.fillText('GÉNESIS', cx, 120);
  ctx.fillStyle = '#ff9a62';
  ctx.font = '700 34px Game, sans-serif';
  ctx.fillText(title.toUpperCase(), cx, 178);
  ctx.fillStyle = '#c4ccda';
  ctx.font = '600 32px Game, sans-serif';
  ctx.fillText(subtitle, cx, 226);

  // Score over the planet, with a dark halo so it reads on any era.
  ctx.font = '700 220px Game, sans-serif';
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#050711d0';
  ctx.strokeText(String(points), cx, 630);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(points), cx, 630);

  ctx.font = '700 46px Game, sans-serif';
  ctx.fillStyle = '#7de3ff';
  ctx.fillText(ERAS[era].name, cx, 930);
  const w = 84;
  const gap = 18;
  const left = cx - (ERAS.length * w + (ERAS.length - 1) * gap) / 2;
  ERAS.forEach((_, i) => {
    ctx.fillStyle = points > 0 && i <= era ? SQUARE_COLORS[i] : '#262c3a';
    ctx.beginPath();
    ctx.roundRect(left + i * (w + gap), 960, w, 26, 8);
    ctx.fill();
  });
  ctx.font = '600 30px Game, sans-serif';
  ctx.fillStyle = '#a6afc1';
  ctx.fillText(tr('¿Me superas? ', 'Can you beat me? ') + new URL(url).host, cx, 1040);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export function shareText(points: number, title: string, subtitle: string) {
  const era = eraOfPoints(points);
  const squares = eraSquares(points);
  return (
    'GÉNESIS · ' +
    title +
    ' · ' +
    subtitle +
    '\n' +
    points +
    ' · ' +
    ERAS[era].name +
    ' ' +
    squares +
    '\n' +
    (points >= GOAL_POINTS
      ? tr('Llegué al azul. ¿Y tú?', 'I made it to blue. Can you?')
      : tr('¿Me superas?', 'Can you beat me?'))
  );
}

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Native share sheet with the picture when possible, else copy the text. */
export async function share(card: ShareCard): Promise<ShareResult> {
  const text = shareText(card.points, card.title, card.subtitle);
  try {
    if (navigator.share) {
      const blob = await shareImage(card).catch(() => null);
      const file = blob && new File([blob], 'genesis-reto.png', { type: 'image/png' });
      const data: ShareData = { text, url: card.url };
      if (file && navigator.canShare?.({ files: [file] })) data.files = [file];
      await navigator.share(data);
      return 'shared';
    }
    await navigator.clipboard.writeText(text + '\n' + card.url);
    return 'copied';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    try {
      await navigator.clipboard.writeText(text + '\n' + card.url);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
}
