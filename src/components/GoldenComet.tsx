import { AnimatePresence, motion } from 'framer-motion';

export interface CometState {
  id: number;
  x: number;
  y: number;
  fromLeft: boolean;
}

interface GoldenCometProps {
  comet: CometState | null;
  onCatch: () => void;
}

export function GoldenComet({ comet, onCatch }: GoldenCometProps) {
  return (
    <AnimatePresence>
      {comet && (
        <motion.button
          key={comet.id}
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onCatch();
          }}
          aria-label="Atrapar el cometa dorado para producción por 7"
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 2.2, opacity: 0 }}
          transition={{ duration: 0.22 }}
          style={{
            left: `${comet.x}px`,
            top: `${comet.y}px`,
          }}
          className="fixed z-40 -ml-9 -mt-9 flex h-[72px] w-[72px] items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[#f5c542]"
        >
          {/* Glowing plasma tail */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 h-3 w-32 -translate-y-1/2 rounded-full"
            style={{
              left: comet.fromLeft ? 'auto' : '42px',
              right: comet.fromLeft ? '42px' : 'auto',
              background: comet.fromLeft
                ? 'linear-gradient(90deg, rgba(245,197,66,0), rgba(245,197,66,0.92))'
                : 'linear-gradient(270deg, rgba(245,197,66,0), rgba(245,197,66,0.92))',
            }}
          />
          {/* Outer pulse halo */}
          <motion.span
            aria-hidden="true"
            animate={{ scale: [1, 1.32, 1], opacity: [0.65, 0.25, 0.65] }}
            transition={{ duration: 0.9, repeat: Infinity }}
            className="pointer-events-none absolute h-12 w-12 rounded-full border-2 border-[#f5c542]"
          />
          {/* Bright golden core */}
          <span
            aria-hidden="true"
            className="relative h-7 w-7 rounded-full border border-[#fff8d6] bg-[#f5c542] shadow-[0_0_28px_8px_rgba(245,197,66,0.8)]"
          />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
