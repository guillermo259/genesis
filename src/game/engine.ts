import {
  BOOST_MULTIPLIER,
  CHARGE_TAPS,
  COMBO_MAX_MULT,
  COMBO_WINDOW_MS,
  COST_GROWTH,
  CRIT_BASE_CHANCE,
  ERA_POINTS,
  ERAS,
  GENERATORS,
  GOAL_TOTAL,
  MILESTONE_COUNTS,
  OFFLINE_CAP_SEC,
  OFFLINE_RATE,
  PG_PER_PRESTIGE,
  MILESTONES,
  PRESTIGE_LADDER,
  PRESTIGE_PERKS,
  STORM_DEBUFF_MULT,
  SYNERGIES,
  TAP_BASE_BY_ERA,
  TIP_IDS,
  type PrestigePerkId,
  type TipId,
} from './data';
import { lang } from '../i18n';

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
  targetsHit: number;
  bestChain: number;
  cometsCaught: number;
  meteorsIntercepted: number;
  podsClaimed: number;
  repairsDone: number;
  completedRun: boolean;
  sound: boolean;
  ambience: boolean;
  haptics: boolean;
  /** Tutorial on. "Ya sé jugar" turns it off; "Repetir tutorial" turns it back on. */
  tutorial: boolean;
  welcomed: boolean;
  tips: TipId[];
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

// Spanish uses the long scale (mil millones = billion); English uses K, M, B, T.
const SUFFIXES =
  lang === 'en'
    ? ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx']
    : ['', ' mil', ' M', ' mil M', ' B', ' mil B', ' T', ' mil T'];
const DECIMAL = lang === 'en' ? '.' : ',';

/** Fixed decimals with the decimal mark of the player's language. */
export function fixed(n: number, digits: number) {
  return n.toFixed(digits).replace('.', DECIMAL);
}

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
  perks?: PerkLevels,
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
  perks?: PerkLevels,
): number {
  return synergyInfoFor(idx, counts, perks)?.multiplier ?? 1;
}

export function prestigeMultiplier(level: number): number {
  const safe = Math.max(0, Math.floor(level));
  if (safe < PRESTIGE_LADDER.length) return PRESTIGE_LADDER[safe];
  return Math.round(12 * Math.pow(1.6, safe - 5));
}

// Share the logarithmic scale between the HUD and the simulation. Only the
// player's total changes during a tick, never the endpoints of an era.
const scale = ERA_POINTS.slice(1).map((hi, i) => {
  const lo = ERA_POINTS[i];
  const start = Math.log10(Math.max(1, lo.total));
  return { lo, hi, start, slope: (hi.pct - lo.pct) / (Math.log10(hi.total) - start) };
});

export function pctFromTotal(total: number): number {
  if (total <= 1) return 0;
  for (const { lo, hi, start, slope } of scale) {
    if (total < hi.total) return lo.pct + (Math.log10(total) - start) * slope;
  }
  return 100;
}

export function totalForPct(pct: number): number {
  if (pct <= 0) return 0;
  for (const { lo, hi, start, slope } of scale) {
    if (pct === hi.pct) return hi.total;
    if (pct < hi.pct) return 10 ** (start + (pct - lo.pct) / slope);
  }
  return GOAL_TOTAL;
}

export const goals = MILESTONES.map((m) => ({ ...m, total: totalForPct(m.pct) }));

export function eraIndex(pct: number): number {
  for (let i = ERAS.length - 1; i >= 0; i--) {
    if (pct >= ERAS[i].from) return i;
  }
  return 0;
}

const landscapes = ['desert', 'water', 'oxygen', 'life', 'world'] as const;

export function baseTerrain(pct: number) {
  const era = eraIndex(pct);
  // Show the first frosted peaks while the player is still in the heat era.
  return era === 0 && pct >= 3 ? 'frost' : landscapes[era];
}

// Construction is visual only. Production milestones use their own thresholds.
export function constructionStage(level: number) {
  return level <= 10 ? 1 : level <= 50 ? 2 : 3;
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
  perks?: PerkLevels,
): number {
  const base = GENERATORS[idx].prod * Math.pow(2, doublings(count));
  const syn = counts ? synergyMultiplierFor(idx, counts, perks) : 1;
  return base * syn;
}

export function genProd(
  idx: number,
  count: number,
  counts?: readonly number[],
  perks?: PerkLevels,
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

// Rebuild on inventory or perk changes, never on a tap or a timer tick.
export function createRates({
  counts,
  prestige,
  perks,
}: Pick<SaveState, 'counts' | 'prestige' | 'perks'>) {
  const base = baseProduction(counts, perks);
  const permanent = prestigeMultiplier(prestige);
  const maxCombo = comboMaxMult(perks);
  const taps = TAP_BASE_BY_ERA.map((value) => (value + base * 0.015) * permanent);
  const multiplier = (boosted: boolean, storm: boolean) =>
    permanent * (boosted ? BOOST_MULTIPLIER : 1) * (storm ? STORM_DEBUFF_MULT : 1);
  return {
    multiplier,
    production: (boosted: boolean, storm = false) => base * multiplier(boosted, storm),
    tap: (era: number, combo: number, boosted: boolean) =>
      taps[era] * combo * (boosted ? BOOST_MULTIPLIER : 1),
    critChance: critChance(perks),
    combo: (count: number) => Math.min(maxCombo, 1 + count * 0.1),
    comboWindow: comboWindowMs(perks),
    drones: autoDroneRate(perks),
  };
}

export function eventBonusAtmosphere(
  kind: 'meteor' | 'pod' | 'repair',
  perSec: number,
  totalRun: number,
  perks?: PerkLevels,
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

export function isCharged(taps: number): boolean {
  return (taps + 1) % CHARGE_TAPS === 0;
}

// Include the production of linked generators and any doublings in a bulk purchase.
export function productionGain(
  idx: number,
  counts: readonly number[],
  qty: number,
  perks?: PerkLevels,
) {
  const next = [...counts];
  next[idx] += qty;
  let gain = genProd(idx, next[idx], next, perks) - genProd(idx, counts[idx], counts, perks);
  for (const { sourceIdx, targetIdx } of SYNERGIES) {
    if (idx === sourceIdx) {
      gain +=
        genProd(targetIdx, counts[targetIdx], next, perks) -
        genProd(targetIdx, counts[targetIdx], counts, perks);
    }
  }
  return gain;
}

export function buyGenerator(save: SaveState, idx: number, qty: 1 | 10): boolean {
  if (!GENERATORS[idx] || !isGeneratorUnlocked(idx, save.counts)) return false;
  const cost = bulkCost(idx, save.counts[idx], qty);
  if (save.atmosphere < cost) return false;
  save.atmosphere -= cost;
  save.counts = save.counts.slice();
  save.counts[idx] += qty;
  return true;
}

export function upgradeOptions(counts: readonly number[], perks?: PerkLevels) {
  return GENERATORS.flatMap((_, idx) => {
    if (!isGeneratorUnlocked(idx, counts)) return [];
    const count = counts[idx];
    const cost = nextCost(idx, count);
    const gain = productionGain(idx, counts, 1, perks);
    return [
      {
        idx,
        cost,
        gain,
        score: cost / gain,
        discovery: count === 0,
        level: count + 1,
        doubles: nextDoublingTarget(count) === count + 1,
      },
    ];
  });
}

// One scan per balance change, including the badge count. No pricing math here.
export function recommend(options: ReturnType<typeof upgradeOptions>, balance: number) {
  let choice = options[0];
  let affordable = 0;
  for (const option of options) {
    if (option.cost <= balance) {
      if (!affordable || option.discovery || (!choice.discovery && option.score < choice.score))
        choice = option;
      affordable++;
    } else if (!affordable && option.score < choice.score) choice = option;
  }
  return { choice, affordable };
}

export function isGeneratorUnlocked(idx: number, counts: readonly number[]): boolean {
  return idx === 0 || (counts[idx - 1] || 0) > 0 || (counts[idx] || 0) > 0;
}

export function fmt(n: number): string {
  if (!Number.isFinite(n)) return '∞';
  // Remove floating-point residue from differences such as 119.99999999999994.
  const rounded = Math.round(n);
  const abs = Math.max(0, Math.abs(n - rounded) < 1e-8 ? rounded : n);
  if (abs < 1000) {
    if (abs < 10 && abs % 1 !== 0) {
      return fixed(abs, 1);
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
  return fixed(v, dec) + SUFFIXES[tier];
}

// Drop insignificant zeros so the price fits in a single line on small phones.
export function shortNumber(n: number): string {
  const d = '\\' + DECIMAL;
  return fmt(n)
    .replace(new RegExp(d + '([1-9])0(?=\\D|$)'), DECIMAL + '$1')
    .replace(new RegExp(d + '0+(?=\\D|$)'), '');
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
    targetsHit: 0,
    bestChain: 0,
    cometsCaught: 0,
    meteorsIntercepted: 0,
    podsClaimed: 0,
    repairsDone: 0,
    completedRun: false,
    sound: true,
    ambience: true,
    haptics: true,
    tutorial: true,
    welcomed: false,
    tips: [],
    lastSeen: now,
    updatedAt: now,
  };
}

// Saves from before the tutorial: skip what the player has already done.
export function inferSeenTips(save: SaveState): TipId[] {
  const seen: TipId[] = [];
  const veteran = save.prestige > 0;
  if (save.taps > 0 || veteran) seen.push('tap');
  if (save.counts.some(Boolean) || veteran) seen.push('buy', 'rate');
  if (save.taps >= CHARGE_TAPS || veteran) seen.push('combo');
  if (save.targetsHit > 0) seen.push('target');
  if (save.cometsCaught > 0) seen.push('comet');
  if (save.meteorsIntercepted > 0) seen.push('meteor');
  if (save.podsClaimed + save.repairsDone > 0) seen.push('bonus', 'base');
  if (pctFromTotal(save.totalRun) >= 2 || veteran) seen.push('progress');
  if (veteran) seen.push('prestige');
  return seen;
}

function nonnegative(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

export function parseSave(json: string | null, now: number = Date.now()): SaveState | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as Partial<SaveState> | null;
    if (!raw || raw.v !== 1 || !Array.isArray(raw.counts)) return null;
    const base = freshSave(now);
    const counts = GENERATORS.map((_, i) =>
      Math.min(2000, Math.floor(nonnegative(raw.counts?.[i]))),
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
    const parsed: SaveState = {
      ...base,
      atmosphere: nonnegative(raw.atmosphere),
      totalRun: nonnegative(raw.totalRun),
      counts,
      prestige: Math.min(1000, Math.floor(nonnegative(raw.prestige))),
      genesisPoints: Math.floor(nonnegative(raw.genesisPoints)),
      perks,
      bestTimeSec:
        typeof raw.bestTimeSec === 'number' && Number.isFinite(raw.bestTimeSec)
          ? Math.max(0, raw.bestTimeSec)
          : null,
      activeSecRun: nonnegative(raw.activeSecRun),
      activeSecAll: nonnegative(raw.activeSecAll),
      taps: Math.floor(nonnegative(raw.taps)),
      targetsHit: Math.floor(nonnegative(raw.targetsHit)),
      bestChain: Math.floor(nonnegative(raw.bestChain)),
      cometsCaught: Math.floor(nonnegative(raw.cometsCaught)),
      meteorsIntercepted: Math.floor(nonnegative(raw.meteorsIntercepted)),
      podsClaimed: Math.floor(nonnegative(raw.podsClaimed)),
      repairsDone: Math.floor(nonnegative(raw.repairsDone)),
      completedRun: nonnegative(raw.totalRun) >= GOAL_TOTAL,
      sound: typeof raw.sound === 'boolean' ? raw.sound : true,
      haptics: typeof raw.haptics === 'boolean' ? raw.haptics : true,
      ambience: typeof raw.ambience === 'boolean' ? raw.ambience : true,
      lastSeen: nonnegative(raw.lastSeen) || now,
      updatedAt: nonnegative(raw.updatedAt) || now,
    };
    const started = parsed.taps > 0 || parsed.totalRun > 0 || parsed.prestige > 0;
    parsed.tutorial = typeof raw.tutorial === 'boolean' ? raw.tutorial : true;
    parsed.welcomed = typeof raw.welcomed === 'boolean' ? raw.welcomed : started;
    parsed.tips = Array.isArray(raw.tips)
      ? TIP_IDS.filter((id) => raw.tips!.includes(id))
      : inferSeenTips(parsed);
    return parsed;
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
    save.bestTimeSec === null ? save.activeSecRun : Math.min(save.bestTimeSec, save.activeSecRun);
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
