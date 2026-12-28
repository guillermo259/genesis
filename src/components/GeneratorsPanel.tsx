import { memo, useMemo, useState } from 'react';
import { ChevronRight, ChevronsUp, Layers3, LockKeyhole, Orbit, Wind, X } from 'lucide-react';
import { GENERATORS } from '../game/data';
import {
  bulkCost,
  fmt,
  shortNumber,
  isGeneratorUnlocked,
  nextDoublingTarget,
  prestigeMultiplier,
  productionGain,
  synergyInfoFor,
  type SaveState,
  type upgradeOptions,
} from '../game/engine';
import { tr } from '../i18n';

type Props = {
  save: SaveState;
  buy: (idx: number, qty: 1 | 10) => void;
  mult: number;
  prestige: () => void;
  close?: () => void;
};

export function Machine({ idx }: { idx: number }) {
  return (
    <span
      className="machine"
      aria-hidden="true"
      style={
        {
          backgroundPosition: ((idx % 4) * 100) / 3 + '% ' + Math.floor(idx / 4) * 50 + '%',
          '--glow': GENERATORS[idx].hue,
        } as React.CSSProperties
      }
    />
  );
}

export function QuickBuy({
  choice,
  balance,
  buy,
  mult,
}: Pick<Props, 'buy' | 'mult'> & {
  choice: ReturnType<typeof upgradeOptions>[number];
  balance: number;
}) {
  const { cost, idx, gain } = choice;
  return (
    <button
      data-testid="recommended-buy"
      onClick={() => buy(idx, 1)}
      className={'quick ' + (balance >= cost ? 'ready' : '')}
    >
      <Machine idx={idx} />
      <span className="description">
        <small>
          <ChevronsUp />
          {choice.doubles
            ? tr('Producción ×2', 'Output ×2')
            : choice.discovery
              ? tr('Nueva tecnología', 'New technology')
              : tr('Mejora · Niv. ', 'Upgrade · Lv. ') + choice.level}
        </small>
        <strong>{GENERATORS[idx].name}</strong>
        <span>+{shortNumber(gain * mult)} atm/s</span>
      </span>
      <span className="price">
        <Wind />
        {shortNumber(cost)}
      </span>
      <i style={{ width: Math.min(100, (balance / cost) * 100) + '%' }} />
    </button>
  );
}

const Row = memo(function Row({
  idx,
  count,
  cost,
  gain,
  qty,
  buy,
  progress,
  syn,
}: {
  idx: number;
  count: number;
  cost: number;
  gain: number;
  qty: 1 | 10;
  buy: Props['buy'];
  progress: number;
  syn: string;
}) {
  const gen = GENERATORS[idx];
  const locked = progress < 0;
  const target = nextDoublingTarget(count);
  return (
    <button
      className={'row ' + (locked ? 'locked' : progress >= 1 ? 'ready' : '')}
      data-testid={'buy-' + gen.id}
      onClick={() => buy(idx, qty)}
      title={locked ? tr('Requiere ', 'Requires ') + GENERATORS[idx - 1].name : gen.blurb + ' ' + syn}
      aria-label={
        (locked ? tr('Bloqueado · ', 'Locked · ') : tr('Comprar ', 'Buy ') + qty + ' · ') +
        gen.name +
        ' · ' +
        fmt(cost) +
        tr(' de atmósfera', ' atmosphere')
      }
    >
      <Machine idx={idx} />
      <span className="description">
        <strong>{gen.name}</strong>
        <span>+{fmt(gain)} atm/s</span>
        {count > 0 && (
          <small>
            {tr('Niv. ', 'Lv. ')}
            {count}
            {target && tr(' · ×2 al ', ' · ×2 at ') + target}
            {syn && ' · ' + syn}
          </small>
        )}
      </span>
      <span className="price">
        {locked ? <LockKeyhole /> : <Wind />}
        {shortNumber(cost)}
      </span>
      {!locked && progress < 1 && <i style={{ width: progress * 100 + '%' }} />}
    </button>
  );
});

export function GeneratorsPanel({ save, buy, mult, prestige, close }: Props) {
  const [qty, setQty] = useState<1 | 10>(1);
  const { counts, perks } = save;
  const rows = useMemo(
    () =>
      GENERATORS.map((gen, idx) => {
        const syn = synergyInfoFor(idx, counts, perks);
        return {
          id: gen.id,
          idx,
          count: counts[idx],
          cost: bulkCost(idx, counts[idx], qty),
          unlocked: isGeneratorUnlocked(idx, counts),
          gain: productionGain(idx, counts, qty, perks) * mult,
          syn: syn?.bonusPct ? '+' + syn.bonusPct + '% ' + syn.label : '',
        };
      }),
    [qty, mult, counts, perks],
  );
  return (
    <aside className="shop">
      <div className="shop-head">
        <h2>
          <Layers3 />
          {tr('Generadores', 'Generators')}
        </h2>
        <div className="switch quantity" role="group" aria-label={tr('Cantidad de compra', 'Purchase amount')}>
          {([1, 10] as const).map((n) => (
            <button aria-pressed={n === qty} onClick={() => setQty(n)} key={n}>
              ×{n}
            </button>
          ))}
        </div>
        {close && (
          <button className="close" onClick={close} aria-label={tr('Cerrar generadores', 'Close generators')}>
            <X />
          </button>
        )}
      </div>
      {close && (
        <div className="balance">
          <Wind />
          {fmt(save.atmosphere)} {tr('de atmósfera', 'atmosphere')}
        </div>
      )}
      <div className="rows">
        {rows.map((row) => (
          <Row
            key={row.id}
            {...row}
            buy={buy}
            qty={qty}
            progress={row.unlocked ? Math.min(1, save.atmosphere / row.cost) : -1}
          />
        ))}
      </div>
      <button className="prestige" data-testid="prestige-btn" onClick={prestige}>
        <Orbit />
        {save.completedRun ? tr('Nueva Génesis', 'New Genesis') : tr('Prestigio', 'Prestige')}
        <b>×{prestigeMultiplier(save.prestige)}</b>
        {save.genesisPoints > 0 && <small>{save.genesisPoints} PG</small>}
        <ChevronRight />
      </button>
    </aside>
  );
}
