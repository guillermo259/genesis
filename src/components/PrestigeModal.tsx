import { AnimatePresence, motion } from 'framer-motion';
import { Check, Sparkles, X, Zap } from 'lucide-react';
import { useState } from 'react';
import { PG_PER_PRESTIGE, PRESTIGE_PERKS, type PrestigePerkId } from '../game/data';
import {
  fmtDuration,
  perkLevel,
  prestigeEstimate,
  prestigeMultiplier,
  type SaveState,
} from '../game/engine';

interface PrestigeModalProps {
  open: boolean;
  save: SaveState;
  pct: number;
  onClose: () => void;
  onPrestige: () => void;
  onBuyPerk: (id: PrestigePerkId) => void;
}

export function PrestigeModal({
  open,
  save,
  pct,
  onClose,
  onPrestige,
  onBuyPerk,
}: PrestigeModalProps) {
  const [tab, setTab] = useState<'genesis' | 'perks'>('genesis');
  const nextLevel = save.prestige + 1;
  const nextMult = prestigeMultiplier(nextLevel);
  const currentMult = prestigeMultiplier(save.prestige);

  const canBuyAnyPerk = PRESTIGE_PERKS.some(
    (p) => perkLevel(save.perks, p.id) < p.maxLevel && save.genesisPoints >= p.cost
  );

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="prestige-title"
        >
          <motion.button
            type="button"
            aria-label="Cerrar prestigio"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-[#02040a]/82"
          />

          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="relative flex h-[86dvh] max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border-t border-[#f5c542]/45 bg-[#0d1424] shadow-[0_24px_80px_rgba(0,0,0,0.75)] sm:h-auto sm:max-h-[86dvh] sm:rounded-2xl sm:border"
          >
            {/* Mobile drag handle */}
            <div className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-white/20 sm:hidden" />

            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#f5c542]/50 bg-[#f5c542]/12 text-[#f5c542]">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 text-left">
                  <h2
                    id="prestige-title"
                    className="truncate font-display text-base font-bold tracking-[0.06em] text-[#eef2ff] uppercase"
                  >
                    {save.completedRun ? 'Marte completado' : 'Prestigio'}
                  </h2>
                  <p className="font-mono-num text-xs text-[#f5c542]">
                    {save.genesisPoints} PG disponibles
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/10 text-[#94a3b8] hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Segmented tabs: Génesis | Mejoras permanentes */}
            <div className="shrink-0 px-5 pt-3">
              <div
                role="tablist"
                aria-label="Secciones de prestigio"
                className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-[#070c18] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'genesis'}
                  onClick={() => setTab('genesis')}
                  className={`min-h-[40px] rounded-md font-display text-xs font-bold tracking-[0.08em] uppercase transition-colors ${
                    tab === 'genesis'
                      ? 'bg-[#f5c542] text-[#090d16]'
                      : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  Génesis
                </button>
                <button
                  type="button"
                  role="tab"
                  data-testid="prestige-perks-tab"
                  aria-selected={tab === 'perks'}
                  onClick={() => setTab('perks')}
                  className={`relative flex min-h-[40px] items-center justify-center gap-1.5 rounded-md font-display text-xs font-bold tracking-[0.08em] uppercase transition-colors ${
                    tab === 'perks'
                      ? 'bg-[#f5c542] text-[#090d16]'
                      : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  <span>Árbol PG</span>
                  {canBuyAnyPerk && tab !== 'perks' && (
                    <span className="h-2 w-2 rounded-full bg-[#34d399]" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Scrollable body */}
            <div className="genesis-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 touch-pan-y">
              {tab === 'genesis' ? (
                <div className="text-center">
                  <p className="text-sm leading-relaxed text-[#cbd5e1]">
                    {save.completedRun ? (
                      <>
                        Completaste la terraformación en{' '}
                        <strong className="text-white tabular-nums">
                          {fmtDuration(save.activeSecRun)}
                        </strong>
                        . Reinicia para ganar{' '}
                        <strong className="text-[#f5c542]">×{nextMult} permanente</strong> y{' '}
                        <strong className="text-[#38bdf8]">+{PG_PER_PRESTIGE} PG</strong> para el
                        árbol de mejoras. Próxima vuelta estimada: {prestigeEstimate(nextLevel)}.
                      </>
                    ) : (
                      <>
                        Al llegar al <strong className="text-white">100 %</strong> puedes reiniciar
                        Marte para obtener un multiplicador permanente y{' '}
                        <strong className="text-[#f5c542]">+{PG_PER_PRESTIGE} Puntos de Génesis</strong>{' '}
                        que desbloquean poderes permanentes.
                      </>
                    )}
                  </p>

                  {/* Stats strip */}
                  <div className="mt-4 grid grid-cols-3 gap-2 border-y border-white/10 py-3 text-center">
                    <div>
                      <span className="block font-mono-num text-base font-bold text-[#f5c542]">
                        {pct.toFixed(1).replace('.', ',')} %
                      </span>
                      <span className="block text-[10px] tracking-[0.12em] text-[#94a3b8] uppercase">
                        Progreso
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono-num text-base font-bold text-[#38bdf8]">
                        ×{currentMult}
                      </span>
                      <span className="block text-[10px] tracking-[0.12em] text-[#94a3b8] uppercase">
                        Mult.
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono-num text-base font-bold text-[#34d399]">
                        {save.genesisPoints}
                      </span>
                      <span className="block text-[10px] tracking-[0.12em] text-[#94a3b8] uppercase">
                        PG
                      </span>
                    </div>
                  </div>

                  {/* Prestige ladder */}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {[1, 2, 3, 4, 5].map((lvl) => {
                      const done = lvl <= save.prestige;
                      const isNext = lvl === nextLevel && save.completedRun;
                      return (
                        <span
                          key={lvl}
                          className={`rounded px-3 py-1.5 font-mono-num text-xs font-bold ${
                            isNext
                              ? 'bg-[#f5c542] text-[#090d16]'
                              : done
                              ? 'border border-[#34d399]/50 bg-[#34d399]/15 text-[#34d399]'
                              : 'border border-white/10 bg-white/5 text-[#94a3b8]'
                          }`}
                        >
                          ×{prestigeMultiplier(lvl)}
                        </span>
                      );
                    })}
                  </div>

                  {/* Event stats */}
                  <div className="mt-4 rounded-lg border border-white/10 bg-[#080e1c] px-4 py-3 text-xs text-[#94a3b8] tabular-nums">
                    Meteoritos: <strong className="text-white">{save.meteorsIntercepted}</strong> ·
                    Cápsulas: <strong className="text-white">{save.podsClaimed}</strong> ·
                    Reparaciones: <strong className="text-white">{save.repairsDone}</strong>
                  </div>

                  {save.bestTimeSec !== null && (
                    <p className="mt-3 text-xs text-[#94a3b8] tabular-nums">
                      Mejor vuelta: {fmtDuration(save.bestTimeSec)}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 text-left">
                  <p className="text-xs leading-relaxed text-[#94a3b8]">
                    Las mejoras de <strong className="text-[#f5c542]">Árbol PG</strong> son
                    permanentes y se conservan al reiniciar Marte.
                  </p>
                  {PRESTIGE_PERKS.map((perk) => {
                    const lvl = perkLevel(save.perks, perk.id);
                    const maxed = lvl >= perk.maxLevel;
                    const afford = !maxed && save.genesisPoints >= perk.cost;
                    return (
                      <div
                        key={perk.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${
                          maxed
                            ? 'border-[#34d399]/40 bg-[#0d1f1c]'
                            : afford
                            ? 'border-[#f5c542]/60 bg-[#182034]'
                            : 'border-white/10 bg-[#0a1020]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-[#f1f5f9]">
                              {perk.name}
                            </span>
                            <span className="shrink-0 font-mono-num text-[11px] font-bold text-[#38bdf8]">
                              {lvl}/{perk.maxLevel}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#94a3b8]">{perk.desc}</p>
                        </div>

                        <button
                          type="button"
                          disabled={!afford}
                          data-testid={`perk-buy-${perk.id}`}
                          onClick={() => onBuyPerk(perk.id)}
                          className={`flex min-h-[42px] min-w-[72px] shrink-0 items-center justify-center gap-1 rounded-lg px-3 font-mono-num text-xs font-bold transition-colors ${
                            maxed
                              ? 'bg-[#34d399]/20 text-[#34d399]'
                              : afford
                              ? 'bg-[#f5c542] text-[#090d16] hover:bg-[#ffd666]'
                              : 'border border-white/10 bg-white/5 text-[#64748b]'
                          }`}
                        >
                          {maxed ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Máx</span>
                            </>
                          ) : (
                            <>
                              <Zap className="h-3 w-3" aria-hidden="true" />
                              <span>{perk.cost} PG</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sticky bottom action footer */}
            <div className="shrink-0 flex flex-col gap-2 border-t border-white/10 bg-[#0a101f] px-5 py-3.5">
              {save.completedRun && (
                <button
                  type="button"
                  onClick={onPrestige}
                  className="clip-tactical-sm min-h-[48px] w-full bg-[#f5c542] px-6 py-3 font-display text-sm font-bold tracking-[0.1em] text-[#090d16] uppercase transition-colors hover:bg-[#ffd666]"
                >
                  Nueva Génesis · ×{nextMult} y +{PG_PER_PRESTIGE} PG
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] w-full rounded border border-white/12 bg-white/5 px-6 py-2.5 text-sm font-semibold text-[#cbd5e1] transition-colors hover:bg-white/10 hover:text-white"
              >
                {save.completedRun ? 'Seguir en mi Marte' : 'Volver a terraformar'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
