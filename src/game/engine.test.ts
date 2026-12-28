import test from 'node:test';
import assert from 'node:assert/strict';
import {
  affordableCount,
  autoDroneRate,
  baseProduction,
  bulkCost,
  calculateOfflineGain,
  comboMaxMult,
  comboMultiplierFromCount,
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
  nextCost,
  parseSave,
  pctFromTotal,
  prestigeMultiplier,
  productionPerSec,
  purchasePerk,
  recommendedIndex,
  synergyInfoFor,
  tapValue,
  totalForPct,
} from './engine';
import { GOAL_TOTAL, OFFLINE_CAP_SEC, PG_PER_PRESTIGE } from './data';

test('prestige ladder matches design specification and scales beyond level 5', () => {
  assert.equal(prestigeMultiplier(0), 1);
  assert.equal(prestigeMultiplier(1), 2);
  assert.equal(prestigeMultiplier(2), 3);
  assert.equal(prestigeMultiplier(3), 5);
  assert.equal(prestigeMultiplier(4), 8);
  assert.equal(prestigeMultiplier(5), 12);
  assert.ok(prestigeMultiplier(6) > 12);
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
  assert.equal(recommendedIndex(counts, 0), 0);
  counts[0] = 5;
  assert.equal(recommendedIndex(counts, 65), 1);
  assert.equal(affordableCount(counts, 65), 2);
});

test('combo multiplier and golden comet boost multiply tap and idle output', () => {
  const counts = [10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.equal(baseProduction(counts), 10); // 10 * 0.5 * 2 (doubling at 10)
  assert.equal(productionPerSec(counts, 1, false), 20);
  assert.equal(productionPerSec(counts, 1, true), 140);
  assert.equal(comboMultiplierFromCount(0), 1);
  assert.equal(comboMultiplierFromCount(100), 5);
  assert.ok(tapValue(0, counts, 0, 5, true) > tapValue(0, counts, 0, 1, false));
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
    JSON.stringify({ v: 1, atmosphere: -50, totalRun: 250, counts: [3.9, -2], prestige: 1, sound: false }),
    now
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

test('critical hits, storm debuff, and event bonuses behave predictably', () => {
  const counts = [10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const normalTap = tapValue(0, counts, 0, 1, false, {}, false);
  const critTap = tapValue(0, counts, 0, 1, false, {}, true);
  assert.equal(critTap, normalTap * 5);

  const normalRate = productionPerSec(counts, 0, false, {}, false);
  const stormRate = productionPerSec(counts, 0, false, {}, true);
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
