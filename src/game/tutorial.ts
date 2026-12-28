import { BUBBLE_TIPS, GENERATORS, type BubbleTipId, type TipId } from './data';
import { isGeneratorUnlocked, nextCost, type SaveState } from './engine';

// Contextual tutorial. Each tip appears the first time its mechanic shows up,
// never blocks input, and is stored in the save once the player acts on it.

export type EncounterKind = 'meteor' | 'pod' | 'repair' | 'comet';
export interface TipContext {
  save: SaveState;
  view: 'orbit' | 'base';
  encounter: EncounterKind | null;
  target: boolean;
  combo: number;
  pct: number;
  paused: boolean;
}
export interface ActiveTip {
  id: BubbleTipId;
  start: ReturnType<typeof progressOf>;
  shownMs: number;
}

/** Pause between two tips so they never chain into a wall of text. */
export const TIP_GAP_MS = 1500;
/** Tips that only explain something and close on their own. */
export const TIP_DURATION_MS: Partial<Record<BubbleTipId, number>> = {
  rate: 5000,
  combo: 5000,
  base: 8000,
  progress: 6000,
};
// Timed events wait for the player the first time, so their tip skips the gap.
const URGENT = new Set<BubbleTipId>(['target', 'comet', 'meteor', 'bonus']);

export function progressOf(save: SaveState) {
  return {
    taps: save.taps,
    units: save.counts.reduce((a, b) => a + b, 0),
    targetsHit: save.targetsHit,
    comets: save.cometsCaught,
    meteors: save.meteorsIntercepted,
    bonus: save.podsClaimed + save.repairsDone,
  };
}

export function tipForEncounter(kind: EncounterKind | 'target'): BubbleTipId {
  return kind === 'pod' || kind === 'repair' ? 'bonus' : kind;
}

export function canAffordGenerator(save: SaveState): boolean {
  return GENERATORS.some(
    (_, idx) =>
      isGeneratorUnlocked(idx, save.counts) && save.atmosphere >= nextCost(idx, save.counts[idx]),
  );
}

function eligible(id: BubbleTipId, ctx: TipContext): boolean {
  const { save } = ctx;
  switch (id) {
    case 'target':
      return ctx.target;
    case 'comet':
    case 'meteor':
    case 'bonus':
      return !!ctx.encounter && tipForEncounter(ctx.encounter) === id;
    case 'tap':
      return true;
    case 'buy':
      return canAffordGenerator(save);
    case 'rate':
      return save.counts.some(Boolean);
    case 'combo':
      return ctx.combo >= 1.2;
    case 'base':
      return ctx.view === 'orbit' && (save.counts[1] > 0 || save.activeSecRun >= 90);
    case 'progress':
      return ctx.pct >= 2;
  }
}

function done(tip: ActiveTip, ctx: TipContext): boolean {
  const now = progressOf(ctx.save);
  const { start } = tip;
  switch (tip.id) {
    case 'tap':
      return now.taps > start.taps;
    case 'buy':
      return now.units > start.units;
    case 'target':
      return now.targetsHit > start.targetsHit;
    case 'comet':
      return now.comets > start.comets;
    case 'meteor':
      return now.meteors > start.meteors;
    case 'bonus':
      return now.bonus > start.bonus;
    case 'base':
      return ctx.view === 'base' || tip.shownMs >= TIP_DURATION_MS.base!;
    default:
      return tip.shownMs >= TIP_DURATION_MS[tip.id]!;
  }
}

export function newTutorial() {
  return { tip: null as ActiveTip | null, wait: 0 };
}
export type TutorialState = ReturnType<typeof newTutorial>;

export function markSeen(save: SaveState, id: TipId) {
  if (!save.tips.includes(id)) save.tips = [...save.tips, id];
}

export function isTipPending(save: SaveState, id: TipId) {
  return save.tutorial && !save.tips.includes(id);
}

/** Should this event or precision circle wait for the player? */
export function shouldHold(save: SaveState, kind: EncounterKind | 'target') {
  return isTipPending(save, tipForEncounter(kind));
}

/**
 * Advance the tutorial by one tick. Returns the tip the player just completed,
 * so the caller can save it, or null.
 */
export function stepTutorial(t: TutorialState, ctx: TipContext, dtMs: number): TipId | null {
  const { save } = ctx;
  if (!save.tutorial) {
    t.tip = null;
    return null;
  }
  // Dialogs cover the bubble: freeze the clock until the player is back.
  if (ctx.paused) return null;
  let finished: TipId | null = null;
  if (t.tip) {
    t.tip.shownMs += dtMs;
    if (done(t.tip, ctx)) {
      finished = t.tip.id;
      markSeen(save, finished);
      t.tip = null;
      t.wait = TIP_GAP_MS;
    } else if (URGENT.has(t.tip.id) && !eligible(t.tip.id, ctx)) {
      // The event left without being caught (the tab was hidden, etc.): try again next time.
      t.tip = null;
    }
  } else {
    t.wait = Math.max(0, t.wait - dtMs);
  }
  const next = BUBBLE_TIPS.find(
    (id) => !save.tips.includes(id) && (URGENT.has(id) || t.wait <= 0) && eligible(id, ctx),
  );
  const current = t.tip?.id;
  if (
    next &&
    next !== current &&
    (!current || (URGENT.has(next) && BUBBLE_TIPS.indexOf(next) < BUBBLE_TIPS.indexOf(current)))
  ) {
    t.tip = { id: next, start: progressOf(save), shownMs: 0 };
  }
  return finished;
}

/** Close the current bubble with ×. It counts as seen. */
export function dismissTip(t: TutorialState, save: SaveState): TipId | null {
  if (!t.tip) return null;
  const id = t.tip.id;
  markSeen(save, id);
  t.tip = null;
  t.wait = TIP_GAP_MS;
  return id;
}
