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
  GROUP_GAP_MS,
  hitRun,
  nextRunUpdate,
  parseChallengeLink,
  parseRecords,
  pctOfPoints,
  recordResult,
  ruleForDay,
  START_DELAY_MS,
  stepRun,
  WEEK,
  type RuleId,
  type Run,
} from './challenge';

test('only wakes for a spawn, a deadline, or a countdown change', () => {
  const run = createRun('classic', 12);
  assert.equal(nextRunUpdate(run), START_DELAY_MS);
  stepRun(run, START_DELAY_MS);
  assert.equal(nextRunUpdate(run), run.spots[0].until);
  hitRun(run, run.spots[0].id, 900);
  assert.equal(nextRunUpdate(run), 900 + GROUP_GAP_MS);
  const timed = createRun('timed', 4);
  stepRun(timed, START_DELAY_MS);
  assert.equal(nextRunUpdate(timed), 1000);
  stepRun(timed, 1000);
  assert.equal(nextRunUpdate(timed), 2000);
  stepRun(timed, 60_000);
  assert.equal(nextRunUpdate(timed), Infinity);
});

test('the event clock covers all seven rules without polling between taps', () => {
  for (const rule of WEEK) {
    const run = createRun(rule, 8);
    let updates = 0;
    while (!run.over && run.t < 60_000) {
      const due = nextRunUpdate(run);
      assert.ok(due > run.t && Number.isFinite(due), rule);
      stepRun(run, due);
      for (const spot of run.spots) {
        if (spot.kind === 'circle') hitRun(run, spot.id, due);
      }
      for (const meteor of run.meteors) hitRun(run, meteor.id, due);
      if (run.comet) hitRun(run, run.comet.id, due);
      assert.ok(++updates < 500, rule);
    }
    assert.ok(run.points > 50, rule);
    assert.equal(run.over, rule === 'timed' ? 'time' : null, rule);
  }
});

test('a comet and a meteor can each expire before the next circle', () => {
  const run = createRun('mix', 3);
  run.comet = { id: 20, y: 40, born: 0, until: 200 };
  run.meteors.push({ id: 21, angle: 0, born: 0, until: 400 });
  assert.equal(nextRunUpdate(run), 200);
  stepRun(run, 200);
  assert.equal(run.comet, null);
  assert.equal(nextRunUpdate(run), 400);
  stepRun(run, 400);
  assert.equal(run.over, 'meteor');
});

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

test('a reply preserves the day and swaps the two players on every rematch', () => {
  const day = '2026-01-05';
  const today = '2026-12-28';
  const read = (url: string) => parseChallengeLink(new URL(url).search, today)!;
  const invite = challengeUrl('https://example.org/game/', day, 17);
  const first = read(invite);
  const reply = challengeUrl(invite, first.day, 23, first.points);
  assert.deepEqual(read(reply), { day, points: 23, previous: 17 });
  const next = challengeUrl(reply, day, 0, read(reply).points);
  assert.deepEqual(read(next), { day, points: 0, previous: 23 });
  assert.deepEqual(read(challengeUrl(next, day, 0, 0)), { day, points: 0, previous: 0 });
});

test('an invalid reply cannot supply a score for the recipient', () => {
  const day = '2026-01-05';
  for (const raw of ['', 'no', '-1', '1.2', '1000']) {
    assert.deepEqual(parseChallengeLink('?reto=' + day + '&puntos=9&anterior=' + raw, day),
      { day, points: 9 });
    assert.deepEqual(parseChallengeLink('?reto=' + day + '&puntos=' + raw + '&anterior=5', day),
      { day, points: null });
  }
});

test('a named invitation and its reply keep the scores paired with their senders', () => {
  const day = '2026-12-29';
  const base = 'https://example.org/game/';
  const read = (url: string) => parseChallengeLink(new URL(url).search, day)!;
  const invite = challengeUrl(base, day, 38, null, { name: 'GGermo' });
  assert.equal(invite, base + '?reto=2026-12-29&puntos=38&nombre=GGermo');
  const incoming = read(invite);
  assert.deepEqual(incoming, { day, points: 38, name: 'GGermo' });
  const reply = challengeUrl(invite, day, 0, incoming.points, {
    name: '  José   A+B & C ', rivalName: incoming.name,
  });
  assert.deepEqual(read(reply), {
    day, points: 0, name: 'José A+B & C', previous: 38, previousName: 'GGermo',
  });
  assert.deepEqual(read(challengeUrl(reply, day, 16)), { day, points: 16 });
});

test('ignore invalid aliases and aliases without a matching score', () => {
  const day = '2026-12-29';
  const read = (suffix: string) => parseChallengeLink('?reto=' + day + suffix, day);
  for (const invalid of ['  ', 'a'.repeat(17), 'A\nB', 'A\u202eB', '<b>name</b>']) {
    assert.deepEqual(read('&puntos=20&nombre=' + encodeURIComponent(invalid)), { day, points: 20 });
  }
  assert.deepEqual(read('&nombre=GGermo&anterior=0&nombreAnterior=Ana'), { day, points: null });
  assert.deepEqual(read('&puntos=0&nombreAnterior=Ana'), { day, points: 0 });
  assert.deepEqual(read('&puntos=0&nombre=Jose%CC%81'), { day, points: 0, name: 'José' });
});
