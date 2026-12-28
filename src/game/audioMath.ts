/** Pure, unit-tested math helpers for the procedural sci-fi audio engine. */

// D major pentatonic spanning two octaves for euphoric, never-clashing combo sparkles
export const COMBO_SCALE_HZ: readonly number[] = [
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0,  // A5
  987.77, // B5
  1174.66, // D6
  1318.51, // E6
  1479.98, // F#6
  1760.0, // A6
];

/** Maps screen X position to a tasteful stereo pan value [-0.75, 0.75]. */
export function panFromClientX(clientX: number | null, viewportWidth: number): number {
  if (clientX === null || !Number.isFinite(clientX) || viewportWidth <= 0) {
    return 0;
  }
  const normalized = (clientX / viewportWidth) * 2 - 1;
  return Math.max(-0.75, Math.min(0.75, normalized * 0.75));
}

/** Picks a musical note ascending the D-major pentatonic scale as combo multiplier rises. */
export function comboNoteFreq(comboMult: number, stepOffset = 0): number {
  const safeMult = Math.max(1, Number.isFinite(comboMult) ? comboMult : 1);
  // Map multiplier 1.0 -> 0 ... 8.0 -> top index
  const rawIdx = Math.floor(((safeMult - 1) / 5.5) * (COMBO_SCALE_HZ.length - 1)) + stepOffset;
  const clamped = Math.max(0, Math.min(COMBO_SCALE_HZ.length - 1, rawIdx));
  return COMBO_SCALE_HZ[clamped];
}

export interface AmbientProfile {
  padCutoffHz: number;
  padGain: number;
  shimmerGain: number;
  windCutoffHz: number;
  windGain: number;
}

/** Computes smooth target parameters for the adaptive space/Mars ambient soundscape. */
export function ambientProfileFor(
  view: 'orbit' | 'base',
  eraIdx: number,
  stormActive: boolean,
  isTitle: boolean
): AmbientProfile {
  const era = Math.max(0, Math.min(4, Math.floor(eraIdx)));
  if (isTitle) {
    return {
      padCutoffHz: 320,
      padGain: 0.042,
      shimmerGain: 0.012,
      windCutoffHz: 240,
      windGain: 0.008,
    };
  }
  const eraOpen = era * 70;
  if (view === 'base') {
    return {
      padCutoffHz: 260 + eraOpen + (stormActive ? -60 : 0),
      padGain: stormActive ? 0.028 : 0.036,
      shimmerGain: era >= 2 ? 0.012 + (era - 1) * 0.004 : 0.004,
      windCutoffHz: stormActive ? 680 : 340 + era * 35,
      windGain: stormActive ? 0.042 : 0.022,
    };
  }
  return {
    padCutoffHz: 300 + eraOpen + (stormActive ? -50 : 0),
    padGain: 0.045,
    shimmerGain: 0.01 + era * 0.004,
    windCutoffHz: stormActive ? 520 : 220,
    windGain: stormActive ? 0.02 : 0.004,
  };
}
