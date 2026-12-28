import {
  BOOST_MULTIPLIER,
  COMBO_MAX_MULT,
  COMBO_WINDOW_MS,
  COST_GROWTH,
  CRIT_BASE_CHANCE,
  CRIT_MULTIPLIER,
  ERA_POINTS,
  ERAS,
  GENERATORS,
  GOAL_TOTAL,
  MILESTONE_COUNTS,
  OFFLINE_CAP_SEC,
  OFFLINE_RATE,
  PG_PER_PRESTIGE,
  PRESTIGE_ESTIMATES,
  PRESTIGE_LADDER,
  PRESTIGE_PERKS,
  STORM_DEBUFF_MULT,
  SYNERGIES,
  TAP_BASE_BY_ERA,
  type PrestigePerkId,
} from './data';

export type PerkLevels = Partial<Record<PrestigePerkId, number>>;

export interface SaveState {
  v: 1;
  atmosphere: number;
  totalRun: number;
  counts: number[];
  prestige: number;
  genesisPoints: number;
  perks: PerkLevels;
  bestTimeSec: number | null;
  activeSecRun: number;
  activeSecAll: number;
  taps: number;
  cometsCaught: number;
  meteorsIntercepted: number;
  podsClaimed: number;
  repairsDone: number;
  completedRun: boolean;
  sound: boolean;
  ambience: boolean;
  lastSeen: number;
  updatedAt: number;
}

export interface OfflineGainResult {
  gain: number;
  absenceSec: number;
  cappedSec: number;
  wasCapped: boolean;
}

export interface SynergyInfo {
  multiplier: number;
  bonusPct: number;
  label: string;
}

const SUFFIXES = ['', ' mil', ' M', ' mil M', ' B', ' mil B', ' T', ' mil T'];

export function perkLevel(perks: PerkLevels | undefined, id: PrestigePerkId): number {
  const def = PRESTIGE_PERKS.find((p) => p.id === id);
  if (!def || !perks) return 0;
  return Math.max(0, Math.min(def.maxLevel, Math.floor(Number(perks[id]) || 0)));
}

export function critChance(perks?: PerkLevels): number {
  return Math.min(0.45, CRIT_BASE_CHANCE + perkLevel(perks, 'crit_boost') * 0.06);
}

export function autoDroneRate(perks?: PerkLevels): number {
  return perkLevel(perks, 'auto_drone') * 2;
}

export function eventRewardMultiplier(perks?: PerkLevels): number {
  return 1 + perkLevel(perks, 'meteor_magnet') * 0.5;
}

export function comboWindowMs(perks?: PerkLevels): number {
  return COMBO_WINDOW_MS + perkLevel(perks, 'combo_hold') * 1200;
}

export function comboMaxMult(perks?: PerkLevels): number {
  return COMBO_MAX_MULT + perkLevel(perks, 'combo_hold') * 1.5;
}

export function synergyInfoFor(
  idx: number,
  counts: readonly number[],
  perks?: PerkLevels
): SynergyInfo | null {
  const syn = SYNERGIES.find((s) => s.targetIdx === idx);
  if (!syn) return null;
  const srcCount = counts[syn.sourceIdx] || 0;
  if (srcCount <= 0) {
    return { multiplier: 1, bonusPct: 0, label: syn.label };
  }
  const amp = 1 + perkLevel(perks, 'synergy_amp') * 0.5;
  const bonus = Math.min(syn.maxBonus * amp, srcCount * syn.perUnit * amp);
  return {
    multiplier: 1 + bonus,
    bonusPct: Math.round(bonus * 100),
    label: syn.label,
  };
}

export function synergyMultiplierFor(
  idx: number,
  counts: readonly number[],
  perks?: PerkLevels
): number {
  return synergyInfoFor(idx, counts, perks)?.multiplier ?? 1;
}

export function prestigeMultiplier(level: number): number {
  const safe = Math.max(0, Math.floor(level));
  if (safe < PRESTIGE_LADDER.length) return PRESTIGE_LADDER[safe];
  return Math.round(12 * Math.pow(1.6, safe - 5));
}

export function prestigeEstimate(level: number): string {
  return PRESTIGE_ESTIMATES[level] || 'menos de 20 min';
}

export function pctFromTotal(total: number): number {
  if (total <= 0) return 0;
  if (total >= GOAL_TOTAL) return 100;
  for (let i = 1; i < ERA_POINTS.length; i++) {
    const hi = ERA_POINTS[i];
    const lo = ERA_POINTS[i - 1];
    if (total <= hi.total) {
      const loLog = Math.log10(Math.max(lo.total, 1));
      const hiLog = Math.log10(hi.total);
      const t = (Math.log10(Math.max(total, 1)) - loLog) / (hiLog - loLog);
      return lo.pct + Math.min(1, Math.max(0, t)) * (hi.pct - lo.pct);
    }
  }
  return 100;
}

export function totalForPct(pct: number): number {
  if (pct <= 0) return 0;
  if (pct >= 100) return GOAL_TOTAL;
  for (let i = 1; i < ERA_POINTS.length; i++) {
    const hi = ERA_POINTS[i];
    const lo = ERA_POINTS[i - 1];
    if (pct <= hi.pct) {
      const loLog = Math.log10(Math.max(lo.total, 1));
      const hiLog = Math.log10(hi.total);
      const t = (pct - lo.pct) / (hi.pct - lo.pct);
      return Math.pow(10, loLog + t * (hiLog - loLog));
    }
  }
  return GOAL_TOTAL;
}

export function eraIndex(pct: number): number {
  for (let i = ERAS.length - 1; i >= 0; i--) {
    if (pct >= ERAS[i].from) return i;
  }
  return 0;
}

export function doublings(count: number): number {
  let n = 0;
  for (let i = 0; i < MILESTONE_COUNTS.length; i++) {
    if (count >= MILESTONE_COUNTS[i]) n++;
  }
  return n;
}

export function nextDoublingTarget(count: number): number | null {
  for (let i = 0; i < MILESTONE_COUNTS.length; i++) {
    if (count < MILESTONE_COUNTS[i]) return MILESTONE_COUNTS[i];
  }
  return null;
}

export function unitProd(
  idx: number,
  count: number,
  counts?: readonly number[],
  perks?: PerkLevels
): number {
  const base = GENERATORS[idx].prod * Math.pow(2, doublings(count));
  const syn = counts ? synergyMultiplierFor(idx, counts, perks) : 1;
  return base * syn;
}

export function genProd(
  idx: number,
  count: number,
  counts?: readonly number[],
  perks?: PerkLevels
): number {
  return unitProd(idx, count, counts, perks) * count;
}

export function baseProduction(counts: readonly number[], perks?: PerkLevels): number {
  let sum = 0;
  for (let i = 0; i < GENERATORS.length; i++) {
    sum += genProd(i, counts[i] || 0, counts, perks);
  }
  return sum;
}

export function productionPerSec(
  counts: readonly number[],
  prestige: number,
  boostActive: boolean,
  perks?: PerkLevels,
  stormActive = false
): number {
  return (
    baseProduction(counts, perks) *
    prestigeMultiplier(prestige) *
    (boostActive ? BOOST_MULTIPLIER : 1) *
    (stormActive ? STORM_DEBUFF_MULT : 1)
  );
}

export function comboMultiplierFromCount(combo: number, perks?: PerkLevels): number {
  if (combo <= 0) return 1;
  return Math.min(comboMaxMult(perks), 1 + combo * 0.1);
}

export function tapValue(
  totalRun: number,
  counts: readonly number[],
  prestige: number,
  comboMult: number,
  boostActive: boolean,
  perks?: PerkLevels,
  isCrit = false
): number {
  const p = pctFromTotal(totalRun);
  const era = eraIndex(p);
  const base = TAP_BASE_BY_ERA[era] + baseProduction(counts, perks) * 0.015;
  return (
    base *
    prestigeMultiplier(prestige) *
    Math.max(1, comboMult) *
    (boostActive ? BOOST_MULTIPLIER : 1) *
    (isCrit ? CRIT_MULTIPLIER : 1)
  );
}

export function eventBonusAtmosphere(
  kind: 'meteor' | 'pod' | 'repair',
  perSec: number,
  totalRun: number,
  perks?: PerkLevels
): number {
  const mult = eventRewardMultiplier(perks);
  const p = pctFromTotal(totalRun);
  const eraMin = [24, 240, 2400, 24000, 240000][eraIndex(p)] || 24;
  const secs = kind === 'meteor' ? 18 : kind === 'pod' ? 12 : 10;
  return Math.round(Math.max(eraMin, perSec * secs) * mult);
}

export function nextCost(idx: number, count: number): number {
  return Math.ceil(GENERATORS[idx].cost * Math.pow(COST_GROWTH, count));
}

export function bulkCost(idx: number, count: number, qty: number): number {
  let sum = 0;
  for (let k = 0; k < qty; k++) {
    sum += nextCost(idx, count + k);
  }
  return sum;
}

export function marginalGain(
  idx: number,
  count: number,
  counts?: readonly number[],
  perks?: PerkLevels
): number {
  return (
    genProd(idx, count + 1, counts, perks) - genProd(idx, count, counts, perks)
  );
}

export function recommendedIndex(counts: readonly number[], atmosphere: number): number {
  let firstUnowned = -1;
  for (let i = 0; i < GENERATORS.length; i++) {
    if ((counts[i] || 0) === 0) {
      firstUnowned = i;
      break;
    }
  }
  const limit = firstUnowned === -1 ? GENERATORS.length - 1 : firstUnowned;
  if (firstUnowned > 0 && atmosphere >= nextCost(firstUnowned, 0)) {
    return firstUnowned;
  }
  let best = 0;
  let bestScore = Infinity;
  for (let j = 0; j <= limit; j++) {
    const score = nextCost(j, counts[j] || 0) / marginalGain(j, counts[j] || 0, counts);
    if (score < bestScore) {
      bestScore = score;
      best = j;
    }
  }
  return best;
}

export function isGeneratorUnlocked(idx: number, counts: readonly number[]): boolean {
  return idx === 0 || (counts[idx - 1] || 0) > 0 || (counts[idx] || 0) > 0;
}

export function affordableCount(counts: readonly number[], atmosphere: number): number {
  let n = 0;
  for (let i = 0; i < GENERATORS.length; i++) {
    if (isGeneratorUnlocked(i, counts) && atmosphere >= nextCost(i, counts[i] || 0)) {
      n++;
    }
  }
  return n;
}

export function fmt(n: number): string {
  if (!Number.isFinite(n)) return '∞';
  const abs = Math.max(0, n);
  if (abs < 1000) {
    if (abs < 10 && abs % 1 !== 0) {
      return abs.toFixed(1).replace('.', ',');
    }
    return String(Math.floor(abs)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  let tier = 0;
  let v = abs;
  while (v >= 1000 && tier < SUFFIXES.length - 1) {
    v /= 1000;
    tier++;
  }
  const dec = v < 10 ? 2 : v < 100 ? 1 : 0;
  return v.toFixed(dec).replace('.', ',') + SUFFIXES[tier];
}

export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
}

export function temperature(pct: number): number {
  return Math.round(-63 + pct * 0.78);
}

export function formatTemp(pct: number): string {
  const temp = temperature(pct);
  return temp < 0 ? `−${Math.abs(temp)} °C` : `${temp} °C`;
}

export function freshSave(now: number): SaveState {
  return {
    v: 1,
    atmosphere: 0,
    totalRun: 0,
    counts: GENERATORS.map(() => 0),
    prestige: 0,
    genesisPoints: 0,
    perks: {},
    bestTimeSec: null,
    activeSecRun: 0,
    activeSecAll: 0,
    taps: 0,
    cometsCaught: 0,
    meteorsIntercepted: 0,
    podsClaimed: 0,
    repairsDone: 0,
    completedRun: false,
    sound: true,
    ambience: true,
    lastSeen: now,
    updatedAt: now,
  };
}

export function parseSave(json: string | null, now: number = Date.now()): SaveState | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as Partial<SaveState> | null;
    if (!raw || raw.v !== 1 || !Array.isArray(raw.counts)) return null;
    const base = freshSave(now);
    const counts = GENERATORS.map((_, i) =>
      Math.max(0, Math.floor(Number(raw.counts?.[i]) || 0))
    );
    const perks: PerkLevels = {};
    if (raw.perks && typeof raw.perks === 'object') {
      for (const def of PRESTIGE_PERKS) {
        const val = Math.floor(Number((raw.perks as Record<string, unknown>)[def.id]) || 0);
        if (val > 0) {
          perks[def.id] = Math.min(def.maxLevel, val);
        }
      }
    }
    return {
      ...base,
      atmosphere: Math.max(0, Number(raw.atmosphere) || 0),
      totalRun: Math.max(0, Number(raw.totalRun) || 0),
      counts,
      prestige: Math.max(0, Math.floor(Number(raw.prestige) || 0)),
      genesisPoints: Math.max(0, Math.floor(Number(raw.genesisPoints) || 0)),
      perks,
      bestTimeSec:
        typeof raw.bestTimeSec === 'number' && Number.isFinite(raw.bestTimeSec)
          ? Math.max(0, raw.bestTimeSec)
          : null,
      activeSecRun: Math.max(0, Number(raw.activeSecRun) || 0),
      activeSecAll: Math.max(0, Number(raw.activeSecAll) || 0),
      taps: Math.max(0, Math.floor(Number(raw.taps) || 0)),
      cometsCaught: Math.max(0, Math.floor(Number(raw.cometsCaught) || 0)),
      meteorsIntercepted: Math.max(0, Math.floor(Number(raw.meteorsIntercepted) || 0)),
      podsClaimed: Math.max(0, Math.floor(Number(raw.podsClaimed) || 0)),
      repairsDone: Math.max(0, Math.floor(Number(raw.repairsDone) || 0)),
      completedRun: Boolean(raw.completedRun),
      sound: typeof raw.sound === 'boolean' ? raw.sound : true,
      ambience: typeof raw.ambience === 'boolean' ? raw.ambience : true,
      lastSeen: Math.max(0, Number(raw.lastSeen) || now),
      updatedAt: Math.max(0, Number(raw.updatedAt) || now),
    };
  } catch {
    return null;
  }
}

export function purchasePerk(save: SaveState, perkId: PrestigePerkId): SaveState | null {
  const def = PRESTIGE_PERKS.find((p) => p.id === perkId);
  if (!def) return null;
  const cur = perkLevel(save.perks, perkId);
  if (cur >= def.maxLevel || save.genesisPoints < def.cost) return null;
  return {
    ...save,
    genesisPoints: save.genesisPoints - def.cost,
    perks: {
      ...save.perks,
      [perkId]: cur + 1,
    },
  };
}

export function calculateOfflineGain(save: SaveState, now: number): OfflineGainResult {
  const absenceSec = Math.max(0, (now - (save.lastSeen || now)) / 1000);
  const cappedSec = Math.min(absenceSec, OFFLINE_CAP_SEC);
  const gain =
    baseProduction(save.counts, save.perks) *
    prestigeMultiplier(save.prestige) *
    OFFLINE_RATE *
    cappedSec;
  return {
    gain,
    absenceSec,
    cappedSec,
    wasCapped: absenceSec > OFFLINE_CAP_SEC,
  };
}

export function createPrestigeReset(save: SaveState, now: number): SaveState {
  const best =
    save.bestTimeSec === null
      ? save.activeSecRun
      : Math.min(save.bestTimeSec, save.activeSecRun);
  const counts = GENERATORS.map(() => 0);
  if (perkLevel(save.perks, 'headstart') > 0) {
    counts[0] = 3;
    counts[1] = 1;
  }
  return {
    ...save,
    atmosphere: 0,
    totalRun: 0,
    counts,
    prestige: save.prestige + 1,
    genesisPoints: save.genesisPoints + PG_PER_PRESTIGE,
    bestTimeSec: best,
    activeSecRun: 0,
    completedRun: false,
    lastSeen: now,
    updatedAt: now,
  };
}

