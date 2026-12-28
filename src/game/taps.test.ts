import assert from 'node:assert/strict';
import test from 'node:test';
import { CHARGE_TAPS, CRIT_MULTIPLIER, TARGET_DURATION_MS } from './data';
import { createRates, freshSave, parseSave } from './engine';
import { expireTarget, newStreak, resolveTap } from './taps';

function round() {
  const save = freshSave(0);
  const streak = newStreak();
  const rates = createRates(save);
  let now = 0;
  function tap(id?: number, roll = 1) {
    now += 180;
    return resolveTap(streak, save, rates, now, id, roll);
  }
  function charge() {
    while ((save.taps + 1) % CHARGE_TAPS) tap();
    const shot = tap();
    assert.equal(shot?.bonus, CRIT_MULTIPLIER);
    assert.equal(shot?.charged, true);
    assert.ok(streak.target);
    return streak.target;
  }
  return { save, streak, tap, charge };
}

test('a random critical multiplies the shot without consuming the guaranteed target', () => {
  const { tap, charge } = round();
  const crit = tap(undefined, 0);
  assert.equal(crit?.bonus, 5);
  assert.equal(crit?.charged, false);
  assert.equal(charge().id, 25);
});

test('precision rewards advance once per target, cap at ×20 and survive in statistics', () => {
  const { tap, charge, save, streak } = round();
  for (const bonus of [10, 15, 20, 20]) {
    const target = charge();
    const shot = tap(target.id);
    assert.equal(shot?.hit, true);
    assert.equal(shot?.bonus, bonus);
    assert.equal(streak.target, null);
    assert.equal(tap(target.id), null);
  }
  assert.equal(save.taps, 101);
  const restored = parseSave(JSON.stringify(save));
  assert.equal(restored?.bestChain, 4);
  assert.equal(restored?.targetsHit, 4);
});

test('missing the deadline resets only the precision chain', () => {
  const { tap, charge, save, streak } = round();
  tap(charge().id);
  const target = charge();
  assert.equal(target.bonus, 15);
  assert.equal(expireTarget(streak, target.until - 1), false);
  const prevCount = streak.count;
  assert.equal(expireTarget(streak, target.until), true);
  assert.equal(streak.count, prevCount);
  assert.equal(streak.chain, 0);
  assert.equal(save.bestChain, 1);
  assert.equal(charge().bonus, 10);
});

test('a late hit between ticks only earns an ordinary shot', () => {
  const { charge, save, streak } = round();
  const { id, until } = charge();
  const shot = resolveTap(streak, save, createRates(save), until + 1, id, 1);
  assert.equal(shot?.hit, false);
  assert.equal(shot?.bonus, 1);
  assert.equal(save.targetsHit, 0);
  assert.equal(streak.target, null);
  assert.equal(shot?.combo, 1.1);
});

test('old saves start with zero precision records and keep their existing taps', () => {
  const legacy = parseSave('{"v":1,"counts":[2],"taps":24}')!;
  const streak = newStreak();
  assert.equal(legacy.targetsHit, 0);
  assert.equal(legacy.bestChain, 0);
  resolveTap(streak, legacy, createRates(legacy), TARGET_DURATION_MS);
  assert.equal(streak.target?.id, 25);
});
