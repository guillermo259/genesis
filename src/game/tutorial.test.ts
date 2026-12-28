import assert from 'node:assert/strict';
import test from 'node:test';
import { freshSave, parseSave, type SaveState } from './engine';
import {
  dismissTip,
  newTutorial,
  shouldHold,
  stepTutorial,
  TIP_DURATION_MS,
  TIP_GAP_MS,
  type TipContext,
} from './tutorial';

const current = (t: ReturnType<typeof newTutorial>) => t.tip?.id;

function setup(save: SaveState = freshSave(0)) {
  const t = newTutorial();
  const ctx: TipContext = {
    save,
    view: 'orbit',
    encounter: null,
    target: false,
    combo: 1,
    pct: 0,
    paused: false,
  };
  const step = (ms = 100) => stepTutorial(t, ctx, ms);
  return { t, ctx, save, step };
}

test('a new player is first told to tap, then to buy once a generator is affordable', () => {
  const { t, save, step } = setup();
  step();
  assert.equal(current(t), 'tap');
  save.taps = 1;
  save.atmosphere = 10;
  assert.equal(step(), 'tap');
  assert.deepEqual(save.tips, ['tap']);
  assert.equal(current(t), undefined, 'a short pause separates two tips');
  step(TIP_GAP_MS);
  assert.equal(current(t), 'buy');
  save.counts[0] = 1;
  assert.equal(step(), 'buy');
  step(TIP_GAP_MS);
  assert.equal(current(t), 'rate');
});

test('an explanatory tip closes on its own after its duration', () => {
  const { t, save, step } = setup();
  save.tips = ['tap', 'buy'];
  save.counts[0] = 1;
  step();
  assert.equal(current(t), 'rate');
  step(TIP_DURATION_MS.rate! - 200);
  assert.equal(current(t), 'rate');
  assert.equal(step(200), 'rate');
});

test('an open dialog freezes the tip clock', () => {
  const { t, ctx, save, step } = setup();
  save.tips = ['tap', 'buy'];
  save.counts[0] = 1;
  step();
  step(100);
  ctx.paused = true;
  assert.equal(step(60_000), null);
  assert.equal(current(t), 'rate');
  assert.equal(t.tip?.shownMs, 100);
});

test('a first event takes over a calmer tip, which comes back later', () => {
  const { t, ctx, save, step } = setup();
  save.tips = ['tap', 'buy'];
  save.counts[0] = 1;
  step();
  assert.equal(current(t), 'rate');
  ctx.encounter = 'comet';
  step();
  assert.equal(current(t), 'comet');
  save.cometsCaught = 1;
  ctx.encounter = null;
  assert.equal(step(), 'comet');
  step(TIP_GAP_MS);
  assert.equal(current(t), 'rate');
});

test('an event tip without a catch is dropped and shown again next time', () => {
  const { t, ctx, save, step } = setup();
  save.tips = ['tap'];
  ctx.encounter = 'meteor';
  step();
  assert.equal(current(t), 'meteor');
  ctx.encounter = null;
  assert.equal(step(), null);
  assert.equal(current(t), undefined);
  assert.ok(!save.tips.includes('meteor'));
  ctx.encounter = 'meteor';
  step();
  assert.equal(current(t), 'meteor');
});

test('pods and repairs share one tip', () => {
  const { t, ctx, save, step } = setup();
  save.tips = ['tap'];
  ctx.encounter = 'repair';
  step();
  assert.equal(current(t), 'bonus');
  save.repairsDone = 1;
  assert.equal(step(), 'bonus');
  assert.equal(shouldHold(save, 'pod'), false);
});

test('the Base tip ends when the player opens the Base', () => {
  const { t, ctx, save, step } = setup();
  save.tips = ['tap', 'buy', 'rate'];
  save.counts[1] = 1;
  step();
  assert.equal(current(t), 'base');
  ctx.view = 'base';
  assert.equal(step(), 'base');
});

test('first-time events wait only while their tip is pending and the tutorial is on', () => {
  const save = freshSave(0);
  assert.equal(shouldHold(save, 'comet'), true);
  assert.equal(shouldHold(save, 'target'), true);
  save.tips = ['comet'];
  assert.equal(shouldHold(save, 'comet'), false);
  save.tutorial = false;
  assert.equal(shouldHold(save, 'target'), false);
});

test('"Ya sé jugar" turns every tip off', () => {
  const { t, save, step } = setup();
  save.tutorial = false;
  step();
  assert.equal(current(t), undefined);
});

test('closing a bubble counts it as seen', () => {
  const { t, save, step } = setup();
  step();
  assert.equal(dismissTip(t, save), 'tap');
  assert.deepEqual(save.tips, ['tap']);
  step(TIP_GAP_MS);
  assert.notEqual(current(t), 'tap');
});

test('a save from before the tutorial skips what the player already did', () => {
  const legacy = parseSave(
    JSON.stringify({ v: 1, counts: [3, 1], taps: 40, totalRun: 500, cometsCaught: 2 }),
    0,
  )!;
  assert.equal(legacy.welcomed, true);
  assert.equal(legacy.tutorial, true);
  for (const id of ['tap', 'buy', 'rate', 'combo', 'comet'] as const)
    assert.ok(legacy.tips.includes(id), id);
  for (const id of ['target', 'meteor', 'bonus', 'base', 'offline', 'prestige'] as const)
    assert.ok(!legacy.tips.includes(id), id);
});

test('a new save starts with the welcome and keeps only known tips', () => {
  const fresh = parseSave(JSON.stringify({ v: 1, counts: [] }), 0)!;
  assert.equal(fresh.welcomed, false);
  assert.deepEqual(fresh.tips, []);
  const saved = parseSave(
    JSON.stringify({ v: 1, counts: [], tips: ['tap', 'nope', 3], welcomed: true, tutorial: false }),
    0,
  )!;
  assert.deepEqual(saved.tips, ['tap']);
  assert.equal(saved.tutorial, false);
  assert.equal(saved.welcomed, true);
});
