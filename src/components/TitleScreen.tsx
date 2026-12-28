import { motion } from 'framer-motion';
import { Play } from 'lucide-react';
import { fmtDuration, prestigeMultiplier } from '../game/engine';

interface TitleScreenProps {
  hasProgress: boolean;
  pct: number;
  prestige: number;
  activeSecRun: number;
  onStart: () => void;
}

export function TitleScreen({
  hasProgress,
  pct,
  prestige,
  activeSecRun,
  onStart,
}: TitleScreenProps) {
  return (
    <motion.div
      key="title-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between px-6 py-8 lg:justify-center lg:px-16 lg:py-12"
    >
      {/* Asymmetric Star Wars title lockup anchored in calm left negative space on desktop, lower half on mobile */}
      <div className="mt-auto flex flex-col items-center text-center lg:mt-0 lg:max-w-xl lg:items-start lg:text-left">
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[380px] lg:max-w-[460px]"
        >
          {/* Bespoke inline SVG title emblem */}
          <svg
            viewBox="0 0 460 120"
            className="h-auto w-full drop-shadow-[0_6px_28px_rgba(245,197,66,0.28)]"
            role="img"
            aria-label="GÉNESIS"
          >
            <defs>
              <linearGradient id="genesisGold" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fff3b8" />
                <stop offset="48%" stopColor="#f5c542" />
                <stop offset="100%" stopColor="#c48a10" />
              </linearGradient>
            </defs>
            {/* Top tactical horizon rail */}
            <line x1="2" y1="8" x2="178" y2="8" stroke="#f5c542" strokeWidth="2.5" />
            <circle cx="190" cy="8" r="3" fill="#38bdf8" />
            <line x1="202" y1="8" x2="458" y2="8" stroke="rgba(245,197,66,0.28)" strokeWidth="1" />

            {/* Main Wordmark */}
            <text
              x="0"
              y="90"
              fontFamily="Orbitron, sans-serif"
              fontWeight="900"
              fontSize="74"
              letterSpacing="6"
              fill="none"
              stroke="#04060c"
              strokeWidth="8"
              strokeLinejoin="round"
            >
              GÉNESIS
            </text>
            <text
              x="0"
              y="90"
              fontFamily="Orbitron, sans-serif"
              fontWeight="900"
              fontSize="74"
              letterSpacing="6"
              fill="url(#genesisGold)"
            >
              GÉNESIS
            </text>

            {/* Bottom laser rail */}
            <line x1="0" y1="108" x2="340" y2="108" stroke="#38bdf8" strokeWidth="2" />
            <polygon points="348,108 362,104 362,112" fill="#38bdf8" />
          </svg>
        </motion.div>

        <motion.p
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.45, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="mt-2 font-display text-sm font-semibold tracking-[0.28em] text-[#cbd5e1] uppercase sm:text-base"
        >
          Terraformar Marte
        </motion.p>

        {hasProgress && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.28 }}
            className="mt-3 text-sm text-[#94a3b8] tabular-nums"
          >
            {pct.toFixed(1).replace('.', ',')} % terraformado · {fmtDuration(activeSecRun)} en esta vuelta
            {prestige > 0 ? ` · prestigio ×${prestigeMultiplier(prestige)}` : ''}
          </motion.p>
        )}

        <motion.div
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.45, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-auto mt-7 flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <motion.button
            type="button"
            data-start="true"
            onClick={onStart}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            className="clip-tactical inline-flex min-h-[54px] items-center justify-center gap-3 bg-[#f5c542] px-9 py-3.5 font-display text-base font-bold tracking-[0.12em] text-[#090d16] uppercase shadow-[0_0_32px_rgba(245,197,66,0.38)] transition-colors hover:bg-[#ffd666] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#38bdf8] whitespace-nowrap shrink-0"
          >
            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            <span>{hasProgress ? 'Continuar' : 'Iniciar'}</span>
          </motion.button>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.44 }}
          className="mt-8 text-xs tracking-[0.12em] text-[#94a3b8]/85 sm:text-sm"
        >
          Toca Marte · Espacio dispara · V vista · G generadores · M sonido
        </motion.p>
      </div>
    </motion.div>
  );
}
