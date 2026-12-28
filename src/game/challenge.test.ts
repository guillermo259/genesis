import assert from 'node:assert/strict';
import test from 'node:test';
import {
  challengeUrl,
  circleLife,
  createRun,
  currentStreak,
  daySeed,
  eraSquares,
  freshRecords,
  GOAL_POINTS,
  hitRun,
  parseChallengeLink,
  parseRecords,
  pctOfPoints,
  recordResult,
  ruleForDay,
  START_DELAY_MS,
  stepRun,
  type RuleId,
  type Run,
} from './challenge';

/** Play like a person who reacts after `delay` ms, until the run ends or `max` hits. */
function play(rule: RuleId, seed: number, delay: number, max = 200) {
  const run = createRun(rule, seed);
  const positions: string[] = [];
  let t = 0;
  while (!run.over && run.hits < max && t < 600_000) {
    t += 10;
    stepRun(run, t);
    for (const m of run.meteors) if (t - m.born >= delay) hitRun(run, m.id, t);
    if (run.comet && t - run.comet.born >= delay) hitRun(run, run.comet.id, t);
    for (const s of run.spots) {
      if (s.kind === 'circle' && t - s.born >= delay) {
        positions.push(s.x.toFixed(2) + ',' + s.y.toFixed(2));
        hitRun(run, s.id, t);
      }
    }
  }
  return { run, positions };
}

test('the rule follows the UTC weekday', () => {
  assert.equal(ruleForDay('2026-12-28'), 'classic'); // Monday
  assert.equal(ruleForDay('2027-01-01'), 'decoys'); // Friday
  assert.equal(ruleForDay('2027-01-02'), 'timed'); // Saturday
  assert.equal(ruleForDay('2027-01-03'), 'mix'); // Sunday
});

test('everyone gets the same circles on the same day, whatever their speed', () => {
  const seed = daySeed('2026-12-28');
  const fast = play('classic', seed, 200, 30).positions;
  const slow = play('classic', seed, 420, 30).positions;
  assert.equal(fast.length, 30);
  assert.deepEqual(slow.slice(0, 20), fast.slice(0, 20));
  assert.notDeepEqual(play('classic', daySeed('2026-12-29'), 200, 30).positions, fast);
});

test('circles get faster and a missed one ends the run', () => {
  assert.equal(circleLife(0), 1600);
  assert.ok(circleLife(20) < circleLife(10));
  assert.equal(circleLife(39), 500);
  assert.equal(circleLife(200), 380);
  const run = createRun('classic', 1);
  stepRun(run, START_DELAY_MS);
  assert.equal(run.spots.length, 1);
  const events = stepRun(run, START_DELAY_MS + 1600);
  assert.equal(run.over, 'miss');
  assert.ok(events.some((e) => e.type === 'over'));
});

test('a slow player ends early and a fast one reaches blue', () => {
  const slow = play('classic', daySeed('2026-12-28'), 700).run;
  assert.equal(slow.over, 'miss');
  assert.ok(slow.points > 5 && slow.points < 30, String(slow.points));
  const fast = play('classic', daySeed('2026-12-28'), 420, 10_000).run;
  assert.ok(fast.points >= GOAL_POINTS, 'a very fast player reaches blue');
  assert.equal(fast.over, 'miss', 'even a very fast player loses eventually');
});

test('Saturday lasts 60 s, a miss only breaks the streak and streaks are worth more', () => {
  const run = createRun('timed', 3);
  stepRun(run, START_DELAY_MS);
  stepRun(run, START_DELAY_MS + 2000);
  assert.equal(run.over, null);
  assert.equal(run.streak, 0);
  const good = play('timed', 3, 300).run;
  assert.equal(good.over, 'time');
  assert.ok(good.points > good.hits, 'a streak multiplies the points');
});

test('touching a decoy ends the run', () => {
  let run: Run | null = null;
  for (let seed = 1; seed < 50 && !run; seed++) {
    const r = createRun('decoys', seed);
    for (let t = 10; t < 60_000 && !r.over; t += 10) {
      stepRun(r, t);
      const decoy = r.spots.find((s) => s.kind === 'decoy');
      if (decoy) {
        hitRun(r, decoy.id, t);
        run = r;
        break;
      }
      for (const s of r.spots) if (s.kind === 'circle' && t - s.born > 250) hitRun(r, s.id, t);
    }
  }
  assert.equal(run?.over, 'decoy');
});

test('a meteor that reaches the planet ends the run, one destroyed in time does not', () => {
  const ignored = createRun('meteors', 5);
  for (let t = 10; !ignored.over && t < 30_000; t += 10) {
    stepRun(ignored, t);
    for (const s of ignored.spots) if (t - s.born > 250) hitRun(ignored, s.id, t);
  }
  assert.equal(ignored.over, 'meteor');
  const careful = play('meteors', 5, 300, 60).run;
  assert.equal(careful.over, null);
});

test('catching the comet doubles the next five circles', () => {
  const { run } = play('comet', 9, 300, 20);
  assert.equal(run.hits, 20);
  assert.equal(run.points, 10 + 5 * 2 + 5);
});

test('points move the planet one era every ten and the share line shows it', () => {
  assert.equal(pctOfPoints(0), 0);
  assert.equal(pctOfPoints(10), 10);
  assert.equal(pctOfPoints(20), 30);
  assert.equal(pctOfPoints(50), 100);
  assert.equal(eraSquares(0), '⬛⬛⬛⬛⬛');
  assert.equal(eraSquares(9), '🟥⬛⬛⬛⬛');
  assert.equal(eraSquares(33), '🟥🟧🟨🟩⬛');
  assert.equal(eraSquares(50), '🟥🟧🟨🟩🟦');
});

test('records keep the best of the day and count days in a row', () => {
  const rec = freshRecords();
  assert.equal(recordResult(rec, '2026-12-27', 12, '2026-12-27'), true);
  assert.equal(recordResult(rec, '2026-12-27', 8, '2026-12-27'), false);
  assert.deepEqual(rec.days['2026-12-27'], { best: 12, attempts: 2 });
  recordResult(rec, '2026-12-28', 20, '2026-12-28');
  assert.equal(currentStreak(rec, '2026-12-28'), 2);
  assert.equal(currentStreak(rec, '2026-12-29'), 2);
  assert.equal(currentStreak(rec, '2026-12-31'), 0);
  // An old link from a past day does not extend today's streak.
  recordResult(rec, '2026-12-20', 5, '2026-12-31');
  assert.equal(currentStreak(rec, '2026-12-31'), 0);
  assert.equal(recordResult(rec, null, 7, '2026-12-31'), true);
  assert.equal(rec.practiceBest, 7);
});

test('saved records ignore corrupt values and future days', () => {
  const rec = parseRecords(
    JSON.stringify({
      v: 1,
      days: { '2026-12-27': { best: 9.7, attempts: -3 }, '2099-01-01': { best: 50 }, x: 1 },
      streak: 'nope',
      lastDay: '2026-13-01',
      giftDay: '2026-12-27',
    }),
    '2026-12-28',
  );
  assert.deepEqual(rec.days, { '2026-12-27': { best: 9, attempts: 0 } });
  assert.equal(rec.streak, 0);
  assert.equal(rec.lastDay, null);
  assert.equal(rec.giftDay, '2026-12-27');
  assert.deepEqual(parseRecords('{', '2026-12-28'), freshRecords());
});

test('challenge links accept only real past days and small scores', () => {
  const today = '2026-12-28';
  assert.deepEqual(parseChallengeLink('?reto=2026-12-27&puntos=41', today), {
    day: '2026-12-27',
    points: 41,
  });
  assert.deepEqual(parseChallengeLink('?reto=2026-12-28&puntos=<b>', today), {
    day: '2026-12-28',
    points: null,
  });
  assert.equal(parseChallengeLink('?reto=2026-12-29', today), null);
  assert.equal(parseChallengeLink('?reto=2026-02-30', today), null);
  assert.equal(parseChallengeLink('?reto=hoy', today), null);
  assert.equal(parseChallengeLink('', today), null);
  assert.equal(
    challengeUrl('https://x.io/genesis/?a=1#b', '2026-12-28', 33),
    'https://x.io/genesis/?reto=2026-12-28&puntos=33',
  );
});
