import { AnimatePresence, motion } from 'framer-motion';
import { Flame, PackagePlus, Wrench } from 'lucide-react';

export interface ActiveEventState {
  id: number;
  kind: 'meteor' | 'pod' | 'repair';
  xPct: number; // 18..82 inside the arena
  yPct: number; // 34..56 inside the arena (safe middle band on mobile!)
  remaining: number; // 0..1 countdown ratio
}

interface ActiveEventOverlayProps {
  event: ActiveEventState | null;
  onAction: (ev: ActiveEventState, clientX: number, clientY: number) => void;
}

export function ActiveEventOverlay({ event, onAction }: ActiveEventOverlayProps) {
  return (
    <AnimatePresence>
      {event && (
        <motion.button
          key={event.id}
          type="button"
          data-testid={`event-${event.kind}`}
          initial={{ opacity: 0, scale: 0.65 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.35 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => {
            e.stopPropagation();
            const r = e.currentTarget.getBoundingClientRect();
            onAction(event, r.left + r.width * 0.5, r.top + r.height * 0.5);
            e.currentTarget.blur();
          }}
          style={{
            left: `${event.xPct}%`,
            top: `${event.yPct}%`,
            transform: 'translate(-50%, -50%)',
          }}
          aria-label={
            event.kind === 'meteor'
              ? 'Interceptar meteorito antes del impacto'
              : event.kind === 'pod'
              ? 'Abrir cápsula de suministros de colonos'
              : 'Reparar sobrecarga de la base'
          }
          className={`pointer-events-auto absolute z-30 flex min-h-[60px] min-w-[60px] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 py-2 shadow-[0_0_28px_rgba(0,0,0,0.6)] active:scale-95 ${
            event.kind === 'meteor'
              ? 'border-[#fb7185] bg-[#2a0c16]/95 text-[#ffe4e6] shadow-[0_0_28px_rgba(244,63,94,0.55)]'
              : event.kind === 'pod'
              ? 'border-[#38bdf8] bg-[#0b1f36]/95 text-[#e0f2fe] shadow-[0_0_28px_rgba(56,189,248,0.55)]'
              : 'border-[#f5c542] bg-[#241b09]/95 text-[#fef3c7] shadow-[0_0_28px_rgba(245,197,66,0.55)]'
          }`}
        >
          <span className="flex items-center gap-1.5 font-display text-[11px] font-extrabold tracking-[0.06em] uppercase whitespace-nowrap">
            {event.kind === 'meteor' ? (
              <>
                <Flame className="h-4 w-4 text-[#fb7185]" aria-hidden="true" />
                <span>Interceptar</span>
              </>
            ) : event.kind === 'pod' ? (
              <>
                <PackagePlus className="h-4 w-4 text-[#38bdf8]" aria-hidden="true" />
                <span>Cápsula</span>
              </>
            ) : (
              <>
                <Wrench className="h-4 w-4 text-[#f5c542]" aria-hidden="true" />
                <span>Reparar</span>
              </>
            )}
          </span>

          {/* Compositor-only countdown bar */}
          <span className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <span
              className={`block h-full w-full origin-left transition-transform duration-100 ${
                event.kind === 'meteor'
                  ? 'bg-[#fb7185]'
                  : event.kind === 'pod'
                  ? 'bg-[#38bdf8]'
                  : 'bg-[#f5c542]'
              }`}
              style={{ transform: `scaleX(${Math.max(0, Math.min(1, event.remaining))})` }}
            />
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
