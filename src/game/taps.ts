import { CRIT_MULTIPLIER, TARGET_BONUSES, TARGET_DURATION_MS } from './data';
import { type createRates, isCharged, type SaveState } from './engine';

// A target is an optional follow-up to the guaranteed critical. Missing it
// resets only the precision chain, never the ordinary tap combo or balance.
export type Target = {
  id: number;
  bonus: number;
  until: number;
  side: number;
  top: number;
  /** First circle of the tutorial: it waits until the player taps it. */
  held?: boolean;
};
export function newStreak() {
  return { count: 0, lastTap: 0, chain: 0, target: null as Target | null };
}

export function expireTarget(streak: ReturnType<typeof newStreak>, now: number) {
  if (!streak.target || now < streak.target.until) return false;
  streak.target = null;
  streak.chain = 0;
  return true;
}

export function resolveTap(
  streak: ReturnType<typeof newStreak>,
  save: SaveState,
  rates: ReturnType<typeof createRates>,
  now: number,
  targetId?: number,
  roll = Math.random(),
) {
  if (targetId !== undefined && targetId !== streak.target?.id) return null;
  expireTarget(streak, now);
  const hit = targetId !== undefined && streak.target !== null;
  const charged = isCharged(save.taps);
  const crit = charged || roll < rates.critChance;
  const bonus = hit ? streak.target!.bonus : crit ? CRIT_MULTIPLIER : 1;
  if (hit) {
    streak.target = null;
    streak.chain++;
    save.targetsHit++;
    save.bestChain = Math.max(save.bestChain, streak.chain);
  }
  streak.count = now - streak.lastTap < rates.comboWindow ? streak.count + 1 : 1;
  streak.lastTap = now;
  save.taps++;
  if (charged) {
    if (streak.target) streak.chain = 0;
    streak.target = {
      id: save.taps,
      until: now + TARGET_DURATION_MS,
      top: save.taps % 2 ? 63 : 37,
      side: Math.random() < 0.5 ? -1 : 1,
      bonus: TARGET_BONUSES[Math.min(streak.chain, TARGET_BONUSES.length - 1)],
    };
  }
  return { bonus, hit, charged, combo: rates.combo(streak.count) };
}
