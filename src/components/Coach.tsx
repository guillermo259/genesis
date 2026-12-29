import { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import {
  BOOST_DURATION_MS,
  BOOST_MULTIPLIER,
  CRIT_MULTIPLIER,
  GENERATORS,
  OFFLINE_CAP_SEC,
  OFFLINE_RATE,
  TARGET_BONUSES,
  TARGET_DURATION_MS,
  type BubbleTipId,
} from '../game/data';
import {
  comboMaxMult,
  fixed,
  prestigeMultiplier,
  recommend,
  upgradeOptions,
  type SaveState,
} from '../game/engine';
import { tr } from '../i18n';

const FEMININE = new Set(['co2-factory', 'cyanobacteria', 'magnetosphere', 'open-city']);
const decimal = (n: number) => (Number.isInteger(n) ? String(n) : fixed(n, 1));

export function buyTipText(idx: number) {
  const gen = GENERATORS[idx];
  return tr(
    'Compra ' + (FEMININE.has(gen.id) ? 'una ' : 'un ') + gen.name + '. Produce atmósfera aunque no toques.',
    'Buy ' + (/^[aeiou]/i.test(gen.name) ? 'an ' : 'a ') + gen.name + '. It makes atmosphere even when you do not tap.',
  );
}

export function comboTipText(save: Pick<SaveState, 'perks'>) {
  const max = decimal(comboMaxMult(save.perks));
  return tr('Toca rápido para subir el combo, hasta ×' + max + '.', 'Tap fast to build your combo, up to ×' + max + '.');
}

export const TIP_TEXT = {
  tap: tr('Cada toque genera atmósfera.', 'Every tap makes atmosphere.'),
  rate: tr('Esto producen tus máquinas cada segundo.', 'This is what your machines make every second.'),
  target: tr(
    '¡Crítico ×' + CRIT_MULTIPLIER + '! Toca el círculo antes de ' + TARGET_DURATION_MS / 1000 + ' s y gana ×' + TARGET_BONUSES[0] + '.',
    'Critical ×' + CRIT_MULTIPLIER + '! Tap the circle within ' + TARGET_DURATION_MS / 1000 + ' s to win ×' + TARGET_BONUSES[0] + '.',
  ),
  comet: tr(
    'Atrápalo: tu producción se multiplica ×' + BOOST_MULTIPLIER + ' durante ' + BOOST_DURATION_MS / 1000 + ' s.',
    'Catch it: your output is multiplied ×' + BOOST_MULTIPLIER + ' for ' + BOOST_DURATION_MS / 1000 + ' s.',
  ),
  base: tr('En la Base aparecen meteoritos, cápsulas y reparaciones.', 'Meteors, pods and repairs show up at the Base.'),
  meteor: tr('Destrúyelo o una tormenta te dejará la producción a la mitad.', 'Destroy it or a storm will halve your output.'),
  bonus: tr('Tócala para recoger atmósfera extra.', 'Tap it to collect extra atmosphere.'),
  progress: tr('Este es tu avance. Cada era cambia el aspecto de Marte.', 'This is your progress. Every era changes how Mars looks.'),
  offline: tr(
    'Marte sigue trabajando cuando sales, al ' + OFFLINE_RATE * 100 + ' % y hasta ' + OFFLINE_CAP_SEC / 3600 + ' horas.',
    'Mars keeps working while you are away, at ' + OFFLINE_RATE * 100 + '% for up to ' + OFFLINE_CAP_SEC / 3600 + ' hours.',
  ),
};

export function prestigeTipText(prestige: number) {
  const m = prestigeMultiplier(prestige + 1);
  return tr(
    'Nueva Génesis: empiezas de cero, pero todo va ×' + m + ' más rápido y ganas puntos para mejoras permanentes.',
    'New Genesis: you start over, but everything runs ×' + m + ' faster and you earn points for permanent upgrades.',
  );
}

function describe(tip: BubbleTipId, save: SaveState, desktop: boolean) {
  switch (tip) {
    case 'tap':
      return { text: TIP_TEXT.tap, selector: '.globe, .landscape' };
    case 'buy': {
      const { idx } = recommend(upgradeOptions(save.counts, save.perks), save.atmosphere).choice;
      return {
        text: buyTipText(idx),
        selector: desktop
          ? '.desktop [data-testid="buy-' + GENERATORS[idx].id + '"]'
          : '[data-testid="recommended-buy"]',
      };
    }
    case 'rate':
      return { text: TIP_TEXT.rate, selector: '.rates span:last-child' };
    case 'combo':
      return { text: comboTipText(save), selector: '.combo' };
    case 'target':
      return { text: TIP_TEXT.target, selector: '.focus-target' };
    case 'comet':
    case 'meteor':
    case 'bonus':
      return { text: TIP_TEXT[tip], selector: '.encounter' };
    case 'base':
      return { text: TIP_TEXT.base, selector: '[data-testid="view-base-btn"]' };
    case 'progress':
      return { text: TIP_TEXT.progress, selector: '.progress .track' };
  }
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/**
 * Tutorial bubble. It points at the element it explains and lets every touch
 * through, except the close button.
 */
export function Coach({
  tip,
  save,
  desktop,
  close,
}: {
  tip: BubbleTipId;
  save: SaveState;
  desktop: boolean;
  close: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const { text, selector } = describe(tip, save, desktop);
  // Highlight the element itself, except the planet, which already invites the tap.
  const highlight = tip !== 'tap';

  useLayoutEffect(() => {
    const el = box.current!;
    let frame = 0;
    let last = '';
    let anchor: Element | null = null;
    const place = () => {
      frame = requestAnimationFrame(place);
      const found = document.querySelector(selector);
      if (found !== anchor) {
        anchor?.classList.remove('coached');
        if (highlight) found?.classList.add('coached');
        anchor = found;
      }
      const r = found?.getBoundingClientRect();
      if (!r || !r.width) {
        el.style.visibility = 'hidden';
        last = '';
        return;
      }
      // The planet tip points at its center; the others at the element edge.
      const point = tip === 'tap';
      const cx = r.x + r.width / 2;
      const cy = r.y + r.height / 2;
      const top = point ? cy - 18 : r.top;
      const caption = tip === 'meteor' ? found?.querySelector('span') : null;
      const bottom = point ? cy + 18 : (caption?.getBoundingClientRect().bottom ?? r.bottom);
      const key = [cx, top, bottom, innerWidth, innerHeight].map(Math.round).join();
      if (key === last) return;
      last = key;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const gap = 12;
      const margin = 10;
      const below = !!caption || (point ? cy : top) < innerHeight * 0.42 || top - gap - h < margin;
      const left = clamp(cx - w / 2, margin, innerWidth - w - margin);
      el.style.left = left + 'px';
      el.style.top = (below ? bottom + gap : top - gap - h) + 'px';
      el.style.setProperty('--arrow', clamp(cx - left, 18, w - 18) + 'px');
      el.dataset.side = below ? 'below' : 'above';
      el.style.visibility = 'visible';
    };
    place();
    return () => {
      cancelAnimationFrame(frame);
      anchor?.classList.remove('coached');
    };
  }, [selector, text, tip, highlight]);

  return (
    <div className="coach" ref={box} role="status" data-testid={'tip-' + tip}>
      <p>{text}</p>
      <button aria-label={tr('Cerrar consejo', 'Close tip')} data-testid="tip-close" onClick={close}>
        <X />
      </button>
    </div>
  );
}
