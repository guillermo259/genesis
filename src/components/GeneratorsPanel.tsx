import { AnimatePresence, motion } from 'framer-motion';
import { Lock, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { GENERATORS } from '../game/data';
import {
  bulkCost,
  fmt,
  fmtDuration,
  genProd,
  isGeneratorUnlocked,
  nextDoublingTarget,
  prestigeMultiplier,
  synergyInfoFor,
  unitProd,
  type SaveState,
} from '../game/engine';
import { GeneratorIcon } from './GeneratorIcon';

interface GeneratorsPanelProps {
  save: SaveState;
  perSec: number;
  buyQty: 1 | 10;
  onChangeQty: (qty: 1 | 10) => void;
  onBuy: (idx: number, qty: 1 | 10) => void;
  onReset: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  storageOk: boolean;
}

function GeneratorListContent({
  save,
  perSec,
  buyQty,
  onChangeQty,
  onBuy,
  onReset,
  onCloseMobile,
  storageOk,
  showCloseButton,
}: Omit<GeneratorsPanelProps, 'isOpenMobile'> & { showCloseButton: boolean }) {
  const [confirmReset, setConfirmReset] = useState(false);
  const mult = prestigeMultiplier(save.prestige);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0a101f] text-[#eef2ff]">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold tracking-[0.12em] text-[#eef2ff] uppercase whitespace-nowrap">
            Generadores
          </h2>
          <p className="mt-0.5 text-xs text-[#94a3b8] tabular-nums whitespace-nowrap truncate">
            {fmt(save.atmosphere)} atm · +{fmt(perSec)}/s
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Interactive segmented control */}
          <div
            role="group"
            aria-label="Cantidad de compra"
            className="flex items-center rounded-md border border-white/10 bg-[#050811] p-0.5"
          >
            <button
              type="button"
              onClick={() => onChangeQty(1)}
              aria-pressed={buyQty === 1}
              className={`min-h-[34px] rounded px-3 font-mono-num text-xs font-bold transition-colors whitespace-nowrap ${
                buyQty === 1
                  ? 'bg-[#f5c542] text-[#090d16]'
                  : 'text-[#94a3b8] hover:text-white'
              }`}
            >
              ×1
            </button>
            <button
              type="button"
              onClick={() => onChangeQty(10)}
              aria-pressed={buyQty === 10}
              className={`min-h-[34px] rounded px-3 font-mono-num text-xs font-bold transition-colors whitespace-nowrap ${
                buyQty === 10
                  ? 'bg-[#f5c542] text-[#090d16]'
                  : 'text-[#94a3b8] hover:text-white'
              }`}
            >
              ×10
            </button>
          </div>

          {showCloseButton && (
            <button
              type="button"
              onClick={() => {
                setConfirmReset(false);
                onCloseMobile();
              }}
              aria-label="Cerrar generadores"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-white/10 text-[#94a3b8] transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable generator rows */}
      <div className="genesis-scroll min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-3 py-3 touch-pan-y">
        {GENERATORS.map((g, idx) => {
          const count = save.counts[idx] || 0;
          const unlocked = isGeneratorUnlocked(idx, save.counts);
          const cost = bulkCost(idx, count, buyQty);
          const afford = unlocked && save.atmosphere >= cost;
          const totalProd = genProd(idx, count, save.counts, save.perks) * mult;
          const singleProd = unitProd(idx, count, save.counts, save.perks) * mult;
          const syn = synergyInfoFor(idx, save.counts, save.perks);
          const nextDbl = nextDoublingTarget(count);
          const progress = unlocked ? Math.min(100, (save.atmosphere / cost) * 100) : 0;

          return (
            <motion.button
              key={g.id}
              type="button"
              onClick={() => onBuy(idx, buyQty)}
              whileTap={{ scale: unlocked ? 0.98 : 1 }}
              aria-label={
                unlocked
                  ? `Comprar ${buyQty} ${g.name} por ${fmt(cost)} de atmósfera`
                  : `Generador bloqueado`
              }
              className={`clip-tactical-sm group relative flex w-full items-center gap-3 overflow-hidden border px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
                afford
                  ? 'border-[#f5c542]/65 bg-[#152038] hover:border-[#f5c542] hover:bg-[#1a2844]'
                  : unlocked
                  ? 'border-white/10 bg-[#0d1424] hover:border-white/20'
                  : 'border-white/5 bg-[#080d18] opacity-60'
              }`}
            >
              {/* Subtle charging bar along bottom */}
              {unlocked && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-white/5"
                >
                  <span
                    className="block h-full w-full origin-left transition-transform duration-200"
                    style={{
                      transform: `scaleX(${progress / 100})`,
                      backgroundColor: afford ? '#f5c542' : '#38bdf8',
                    }}
                  />
                </span>
              )}

              {/* Icon frame */}
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10"
                style={{
                  backgroundColor: unlocked ? `${g.hue}1f` : 'rgba(255,255,255,0.04)',
                }}
              >
                {unlocked ? (
                  <GeneratorIcon icon={g.icon} color={g.hue} className="h-6 w-6" />
                ) : (
                  <Lock className="h-4 w-4 text-[#64748b]" aria-hidden="true" />
                )}
              </span>

              {/* Text info */}
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-[#f1f5f9]">
                    {unlocked ? g.name : 'Sistema bloqueado'}
                  </span>
                  {count > 0 && (
                    <span className="shrink-0 font-mono-num text-xs font-bold text-[#f5c542]">
                      ×{count}
                    </span>
                  )}
                </span>
                <span className="block truncate text-xs text-[#94a3b8]">
                  {unlocked ? g.blurb : 'Compra el anterior para revelarlo.'}
                </span>
                {unlocked && (
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono-num text-[11px] text-[#34d399]">
                    <span className="whitespace-nowrap">
                      {count > 0
                        ? `+${fmt(totalProd)}/s`
                        : `+${fmt(singleProd)}/s c/u`}
                    </span>
                    {nextDbl && count > 0 ? (
                      <span className="whitespace-nowrap text-[#38bdf8]">· ×2 a las {nextDbl}</span>
                    ) : null}
                    {syn && syn.bonusPct > 0 ? (
                      <span className="whitespace-nowrap text-[#f5c542]">
                        · +{syn.bonusPct}% {syn.label}
                      </span>
                    ) : syn ? (
                      <span className="whitespace-nowrap text-[#64748b]">
                        · sinergia: {syn.label}
                      </span>
                    ) : null}
                  </span>
                )}
              </span>

              {/* Cost column */}
              <span className="shrink-0 text-right">
                <span
                  className={`block font-mono-num text-sm font-bold ${
                    afford ? 'text-[#f5c542]' : 'text-[#cbd5e1]'
                  }`}
                >
                  {unlocked ? fmt(cost) : '—'}
                </span>
                <span className="block text-[10px] tracking-[0.08em] text-[#64748b] uppercase">
                  {buyQty > 1 ? `por ×${buyQty}` : 'atm'}
                </span>
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* Footer stats & two-step reset */}
      <div className="shrink-0 border-t border-white/10 px-4 py-3 text-xs text-[#94a3b8]">
        <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
          <span>
            {fmtDuration(save.activeSecRun)} · {fmt(save.taps)} disparos · {save.cometsCaught}{' '}
            cometas
          </span>
          {save.bestTimeSec !== null && (
            <span className="text-[#f5c542]">Récord {fmtDuration(save.bestTimeSec)}</span>
          )}
        </div>
        {!storageOk && (
          <p className="mt-1 text-[11px] text-amber-300">
            Este navegador no permite guardar el progreso.
          </p>
        )}
        <div className="mt-2.5 flex items-center justify-between gap-3">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs text-[#94a3b8] transition-colors hover:text-rose-400 focus-visible:outline-2 focus-visible:outline-rose-400"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reiniciar partida</span>
            </button>
          ) : (
            <div className="flex w-full items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onReset();
                }}
                className="min-h-[36px] rounded border border-rose-500/60 bg-rose-500/20 px-3 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-500/35 whitespace-nowrap"
              >
                Confirmar borrado
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[36px] px-2 text-xs text-[#94a3b8] hover:text-white whitespace-nowrap"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function GeneratorsPanel(props: GeneratorsPanelProps) {
  return (
    <>
      {/* Desktop docked right tactical bay (prevents empty void on 1440x900) */}
      <aside
        aria-label="Panel de generadores"
        className="hidden h-full w-[380px] shrink-0 flex-col border-l border-white/10 lg:flex"
      >
        <GeneratorListContent {...props} showCloseButton={false} />
      </aside>

      {/* Mobile slide-up bottom sheet */}
      <AnimatePresence>
        {props.isOpenMobile && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Generadores">
            <motion.button
              type="button"
              aria-label="Cerrar fondo de generadores"
              onClick={props.onCloseMobile}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="absolute inset-0 bg-[#02040a]/80"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 320 }}
              className="absolute inset-x-0 bottom-0 flex h-[85dvh] max-h-[85dvh] flex-col overflow-hidden rounded-t-2xl border-t border-white/15 bg-[#0a101f]"
            >
              <div className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-white/20" />
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <GeneratorListContent {...props} showCloseButton={true} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
