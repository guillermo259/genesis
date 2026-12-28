import { AnimatePresence, motion } from 'framer-motion';
import { Orbit } from 'lucide-react';
import { fmt, fmtDuration, type OfflineGainResult } from '../game/engine';

interface OfflineModalProps {
  data: OfflineGainResult | null;
  onClaim: () => void;
}

export function OfflineModal({ data, onClaim }: OfflineModalProps) {
  return (
    <AnimatePresence>
      {data && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="offline-title"
        >
          <motion.button
            type="button"
            aria-label="Recoger producción offline"
            onClick={onClaim}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-[#02040a]/82"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="clip-tactical relative w-full max-w-sm border border-[#38bdf8]/45 bg-[#0d1424] p-7 text-center shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#38bdf8]/50 bg-[#38bdf8]/12 text-[#38bdf8]">
              <Orbit className="h-7 w-7" aria-hidden="true" />
            </div>

            <h2
              id="offline-title"
              className="mt-4 font-display text-xl font-bold tracking-[0.06em] text-[#eef2ff]"
            >
              Mientras no estabas
            </h2>

            <p className="mt-2.5 text-sm leading-relaxed text-[#cbd5e1]">
              Estuviste fuera{' '}
              <strong className="text-white tabular-nums">
                {fmtDuration(data.cappedSec)}
              </strong>
              {data.wasCapped ? ' (tope de 2 h)' : ''}. Tus generadores trabajaron al 50 %.
            </p>

            <div className="my-5 border-y border-white/10 py-4">
              <div className="font-mono-num text-3xl font-bold text-[#f5c542]">
                +{fmt(data.gain)}
              </div>
              <div className="mt-1 text-[11px] tracking-[0.2em] text-[#94a3b8] uppercase">
                Atmósfera acumulada
              </div>
            </div>

            <button
              type="button"
              onClick={onClaim}
              className="clip-tactical-sm min-h-[48px] w-full bg-[#f5c542] px-6 py-3 font-display text-sm font-bold tracking-[0.1em] text-[#090d16] uppercase transition-colors hover:bg-[#ffd666]"
            >
              Recoger y continuar
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
