import test from 'node:test';
import assert from 'node:assert/strict';
import { ambientProfileFor, COMBO_SCALE_HZ, comboNoteFreq, panFromClientX } from './audioMath';
import { parseSave } from './engine';

test('panFromClientX maps viewport edges symmetrically and clamps cleanly', () => {
  assert.equal(panFromClientX(null, 390), 0);
  assert.equal(panFromClientX(195, 390), 0);
  assert.ok(panFromClientX(0, 390) < -0.7);
  assert.ok(panFromClientX(390, 390) > 0.7);
  assert.equal(panFromClientX(-999, 390), -0.75);
  assert.equal(panFromClientX(9999, 390), 0.75);
});

test('comboNoteFreq ascends monotonically along the D-major pentatonic scale', () => {
  const low = comboNoteFreq(1);
  const mid = comboNoteFreq(3.5);
  const high = comboNoteFreq(7);
  assert.equal(low, COMBO_SCALE_HZ[0]);
  assert.ok(mid > low);
  assert.ok(high >= mid);
  assert.equal(comboNoteFreq(999), COMBO_SCALE_HZ[COMBO_SCALE_HZ.length - 1]);
});

test('ambientProfileFor crossfades between orbit, base, eras, and storms', () => {
  const orbit0 = ambientProfileFor('orbit', 0, false, false);
  const base0 = ambientProfileFor('base', 0, false, false);
  const baseStorm = ambientProfileFor('base', 0, true, false);
  const orbit4 = ambientProfileFor('orbit', 4, false, false);

  assert.ok(base0.windGain > orbit0.windGain);
  assert.ok(baseStorm.windGain > base0.windGain);
  assert.ok(orbit4.padCutoffHz > orbit0.padCutoffHz);
  assert.ok(orbit4.shimmerGain > orbit0.shimmerGain);
});

test('parseSave defaults ambience to true for legacy saves and respects explicit false', () => {
  const legacy = parseSave(JSON.stringify({ v: 1, counts: [1] }), 1000);
  assert.ok(legacy);
  assert.equal(legacy.ambience, true);

  const muted = parseSave(JSON.stringify({ v: 1, counts: [1], ambience: false }), 1000);
  assert.ok(muted);
  assert.equal(muted.ambience, false);
});
