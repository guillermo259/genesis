import test from 'node:test';
import assert from 'node:assert/strict';
import {
  upgradeOptions,
  autoDroneRate,
  baseProduction,
  baseTerrain,
  constructionStage,
  bulkCost,
  buyGenerator,
  isCharged,
  productionGain,
  shortNumber,
  calculateOfflineGain,
  comboMaxMult,
  comboWindowMs,
  createPrestigeReset,
  critChance,
  doublings,
  eraIndex,
  eventBonusAtmosphere,
  fmt,
  fmtDuration,
  formatTemp,
  freshSave,
  goals,
  nextCost,
  parseSave,
  pctFromTotal,
  prestigeMultiplier,
  createRates,
  purchasePerk,
  recommend,
  synergyInfoFor,
  totalForPct,
} from './engine';
import { GOAL_TOTAL, OFFLINE_CAP_SEC, PG_PER_PRESTIGE } from './data';

test('construction changes after 10 and 50 and stays complete beyond 100', () => {
  assert.deepEqual([0, 1, 10, 11, 50, 51, 100, 110].map(constructionStage), [1, 1, 1, 2, 2, 3, 3, 3]);
});

test('prestige ladder matches design specification and scales beyond level 5', () => {
  assert.equal(prestigeMultiplier(0), 1);
  assert.equal(prestigeMultiplier(1), 2);
  assert.equal(prestigeMultiplier(2), 3);
  assert.equal(prestigeMultiplier(3), 5);
  assert.equal(prestigeMultiplier(4), 8);
  assert.equal(prestigeMultiplier(5), 12);
  assert.ok(prestigeMultiplier(6) > 12);
});

test('the colony follows terraforming, including the first thaw and prestige reset', () => {
  for (const [pct, before, after] of [
    [3, 'desert', 'frost'],
    [10, 'frost', 'water'],
    [30, 'water', 'oxygen'],
    [55, 'oxygen', 'life'],
    [80, 'life', 'world'],
  ] as const) {
    assert.equal(baseTerrain(pct - 0.05), before);
    assert.equal(baseTerrain(pct), after);
  }
  assert.equal(baseTerrain(pctFromTotal(GOAL_TOTAL)), 'world');
  assert.equal(baseTerrain(pctFromTotal(0)), 'desert');
});

test('percentage and totalRun conversion stay coherent across eras', () => {
  assert.equal(pctFromTotal(0), 0);
  assert.equal(pctFromTotal(GOAL_TOTAL), 100);
  assert.equal(eraIndex(0), 0);
  assert.equal(eraIndex(10), 1);
  assert.equal(eraIndex(30), 2);
  assert.equal(eraIndex(55), 3);
  assert.equal(eraIndex(80), 4);
  const samplePct = 37.5;
  const roundTrip = pctFromTotal(totalForPct(samplePct));
  assert.ok(Math.abs(roundTrip - samplePct) < 0.01);
});

test('generator costs scale at 15% and production doubles at 10, 25, 50, 100', () => {
  assert.equal(nextCost(0, 0), 10);
  assert.equal(nextCost(0, 1), 12);
  assert.equal(bulkCost(0, 0, 2), 22);
  assert.equal(doublings(9), 0);
  assert.equal(doublings(10), 1);
  assert.equal(doublings(25), 2);
  assert.equal(doublings(50), 3);
  assert.equal(doublings(100), 4);
});

test('recommended upgrade highlights affordable new generator and counts affordable', () => {
  const counts = Array(12).fill(0);
  assert.equal(recommend(upgradeOptions(counts), 0).choice.idx, 0);
  counts[0] = 5;
  assert.equal(recommend(upgradeOptions(counts), 65).choice.idx, 1);
  assert.equal(recommend(upgradeOptions(counts), 65).affordable, 2);
});

test('combo multiplier and golden comet boost multiply tap and idle output', () => {
  const counts = [10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.equal(baseProduction(counts), 10); // 10 * 0.5 * 2 (doubling at 10)
  const rates = createRates({ counts, prestige: 1, perks: {} });
  assert.equal(rates.production(false), 20);
  assert.equal(rates.production(true), 140);
  assert.equal(rates.combo(0), 1);
  assert.equal(rates.combo(100), 5);
  assert.equal(createRates({ counts, prestige: 1, perks: { combo_hold: 1 } }).combo(100), 6.5);
  assert.ok(rates.tap(0, 5, true) > rates.tap(0, 1, false));
});

test('offline calculation protects against clock rollback and caps at 2 hours', () => {
  const now = 1_000_000_000;
  const s = freshSave(now);
  s.counts[0] = 10; // baseProd = 10/s

  // Clock rollback (lastSeen in the future) -> 0 gain
  s.lastSeen = now + 500_000;
  const back = calculateOfflineGain(s, now);
  assert.equal(back.gain, 0);
  assert.equal(back.absenceSec, 0);

  // 5 hours offline -> capped at 2h at 50%
  s.lastSeen = now - 5 * 3600 * 1000;
  const capped = calculateOfflineGain(s, now);
  assert.equal(capped.wasCapped, true);
  assert.equal(capped.cappedSec, OFFLINE_CAP_SEC);
  assert.equal(capped.gain, 10 * 0.5 * OFFLINE_CAP_SEC);
});

test('save parsing sanitizes corrupt/negative values and prestige resets run cleanly', () => {
  const now = 5_000;
  assert.equal(parseSave('not-json', now), null);
  const parsed = parseSave(
    JSON.stringify({
      v: 1,
      atmosphere: -50,
      totalRun: 250,
      counts: [3.9, -2],
      prestige: 1,
      sound: false,
    }),
    now,
  );
  assert.ok(parsed);
  assert.equal(parsed.atmosphere, 0);
  assert.equal(parsed.counts[0], 3);
  assert.equal(parsed.counts[1], 0);
  assert.equal(parsed.sound, false);
  assert.equal(parsed.genesisPoints, 0);
  assert.deepEqual(parsed.perks, {});

  parsed.activeSecRun = 900;
  const next = createPrestigeReset(parsed, now + 1000);
  assert.equal(next.prestige, 2);
  assert.equal(next.genesisPoints, PG_PER_PRESTIGE);
  assert.equal(next.atmosphere, 0);
  assert.equal(next.totalRun, 0);
  assert.equal(next.counts[0], 0);
  assert.equal(next.bestTimeSec, 900);
});

test('synergies amplify linked generators and prestige amp perk scales them further', () => {
  const counts = [2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  // 2 Orbital Mirrors give +30% to Regolith Heaters
  const synBase = synergyInfoFor(0, counts);
  assert.ok(synBase);
  assert.equal(synBase.bonusPct, 30);
  assert.ok(Math.abs(baseProduction(counts) - (2 * 0.5 * 1.3 + 2 * 3)) < 0.001);

  const synAmp = synergyInfoFor(0, counts, { synergy_amp: 1 });
  assert.ok(synAmp);
  assert.equal(synAmp.bonusPct, 45);
});

test('storm debuff and event bonuses behave predictably', () => {
  const counts = [10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const rates = createRates({ counts, prestige: 0, perks: {} });
  const normalRate = rates.production(false);
  const stormRate = rates.production(false, true);
  assert.equal(stormRate, normalRate * 0.5);

  const meteorBase = eventBonusAtmosphere('meteor', 10, 0, {});
  const meteorMagnet = eventBonusAtmosphere('meteor', 10, 0, { meteor_magnet: 1 });
  assert.equal(meteorBase, 180);
  assert.equal(meteorMagnet, 270);
});

test('prestige perk tree validates PG balance, caps levels, and applies headstart on reset', () => {
  const s = freshSave(1000);
  s.genesisPoints = 3;
  const s1 = purchasePerk(s, 'crit_boost');
  assert.ok(s1);
  assert.equal(s1.genesisPoints, 2);
  assert.equal(critChance(s1.perks), 0.14);

  const s2 = purchasePerk(s1, 'headstart');
  assert.ok(s2);
  assert.equal(s2.genesisPoints, 0);
  assert.equal(purchasePerk(s2, 'auto_drone'), null);

  const reset = createPrestigeReset(s2, 2000);
  assert.equal(reset.counts[0], 3);
  assert.equal(reset.counts[1], 1);
  assert.equal(reset.genesisPoints, PG_PER_PRESTIGE);
  assert.equal(autoDroneRate({ auto_drone: 2 }), 4);
  assert.ok(comboWindowMs({ combo_hold: 1 }) > comboWindowMs({}));
  assert.ok(comboMaxMult({ combo_hold: 1 }) > comboMaxMult({}));
});

test('Spanish number, duration, and temperature formatting', () => {
  assert.equal(fmt(0), '0');
  assert.equal(fmt(0.5), '0,5');
  assert.equal(fmt(1500), '1,50 mil');
  assert.equal(fmtDuration(45), '45 s');
  assert.equal(fmtDuration(125), '2 min');
  assert.equal(fmtDuration(3600), '1 h');
  assert.equal(formatTemp(0), '−63 °C');
  assert.equal(formatTemp(100), '15 °C');
});

test('locked generators cannot be bought even with sufficient atmosphere', () => {
  const save = freshSave(0);
  save.atmosphere = 10000;
  assert.equal(buyGenerator(save, 2, 10), false);
  assert.equal(save.atmosphere, 10000);
  assert.equal(save.counts[2], 0);
  assert.equal(buyGenerator(save, 0, 1), true);
  assert.equal(buyGenerator(save, 1, 1), true);
  assert.equal(save.atmosphere, 9930);
  assert.equal(save.totalRun, 0);
});

test('bulk previews include doublings and synergy changes without mutating counts', () => {
  const save = freshSave(0);
  save.counts[0] = 10;
  const cost = bulkCost(1, 0, 10);
  save.atmosphere = cost - 1;
  assert.equal(buyGenerator(save, 1, 10), false);
  const before = baseProduction(save.counts);
  const preview = productionGain(1, save.counts, 10);
  assert.equal(preview, 75);
  assert.equal(save.counts[1], 0);
  save.atmosphere = cost;
  assert.equal(buyGenerator(save, 1, 10), true);
  assert.equal(save.atmosphere, 0);
  assert.equal(baseProduction(save.counts) - before, preview);
});

test('one-tap buying prioritizes an affordable item even if the next machine is more efficient', () => {
  const save = freshSave(0);
  save.counts[0] = 1;
  assert.equal(recommend(upgradeOptions(save.counts), 12).choice.idx, 0);
  assert.equal(recommend(upgradeOptions(save.counts), 60).choice.idx, 1);
});

test('the guaranteed critical hit carries over across sessions', () => {
  const save = freshSave(0);
  save.taps = 24;
  assert.equal(isCharged(parseSave(JSON.stringify(save))!.taps), true);
  assert.equal(isCharged(25), false);
  assert.equal(isCharged(49), true);
});

test('compact prices keep nonzero digits and Spanish decimal separators', () => {
  assert.equal(shortNumber(2000), '2 mil');
  assert.equal(shortNumber(2100), '2,1 mil');
  assert.equal(shortNumber(2050), '2,05 mil');
  assert.equal(shortNumber(150000000), '150 M');
});

test('invalid saved numbers and an inconsistent completion flag cannot unlock prestige', () => {
  const save = parseSave('{"v":1,"counts":[1e999],"totalRun":"Infinity","completedRun":true}');
  assert.equal(save?.counts[0], 0);
  assert.equal(save?.totalRun, 0);
  assert.equal(save?.completedRun, false);
  assert.equal(save?.haptics, true);
});

test('inventory snapshots keep the correct rates before and after a purchase', () => {
  const save = freshSave(0);
  save.atmosphere = 100;
  const before = createRates(save);
  assert.equal(buyGenerator(save, 0, 1), true);
  const after = createRates(save);
  assert.equal(before.production(false), 0);
  assert.equal(after.production(false), 0.5);
  assert.equal(after.tap(0, 1, false), 1.0075);
  assert.equal(after.tap(1, 5, true), (5 + 0.5 * 0.015) * 5 * 7);
  assert.equal(after.production(true, true), 1.75);
});

test('intermediate goals respect the original pace and percentage boundaries', () => {
  let previous = 0;
  for (const goal of goals) {
    assert.ok(goal.total > previous);
    assert.ok(Math.abs(pctFromTotal(goal.total) - goal.pct) < 0.00001);
    previous = goal.total;
  }
  assert.equal(previous, GOAL_TOTAL);
  assert.equal(totalForPct(10), 2.7e10);
  assert.equal(totalForPct(55), 1.4e14);
});

test('small rounding artifacts do not hide a production increase', () => {
  assert.equal(fmt(119.99999999999994), '120');
  assert.equal(fmt(119.9), '119');
});

test('recommendations flag the next double without spending atmosphere', () => {
  const s = freshSave(0);
  s.counts[0] = 9;
  const choice = recommend(upgradeOptions(s.counts), 40).choice;
  assert.equal(choice.idx, 0);
  assert.equal(choice.doubles, true);
  assert.equal(choice.level, 10);
  assert.equal(s.counts[0], 9);
});
