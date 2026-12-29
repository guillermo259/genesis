import { ERAS } from './data';

// Daily challenge: precision circles that get faster. Every player gets the
// same sequence for a given UTC day, so scores can be compared fairly.

export type RuleId = 'classic' | 'meteors' | 'comet' | 'double' | 'decoys' | 'timed' | 'mix';
export interface RuleDef {
  meteors?: boolean;
  comet?: boolean;
  double?: boolean;
  decoys?: boolean;
  /** Saturday: a fixed time, a miss only breaks the streak. */
  timeLimitMs?: number;
}
export const RULES: Record<RuleId, RuleDef> = {
  classic: {},
  meteors: { meteors: true },
  comet: { comet: true },
  double: { double: true },
  decoys: { decoys: true },
  timed: { timeLimitMs: 60_000 },
  mix: { meteors: true, comet: true, decoys: true },
};
/** Indexed by the UTC weekday, Sunday first. */
export const WEEK: readonly RuleId[] = [
  'mix',
  'classic',
  'meteors',
  'comet',
  'double',
  'decoys',
  'timed',
];

export const POINTS_PER_ERA = 10;
export const GOAL_POINTS = POINTS_PER_ERA * ERAS.length;
export const START_DELAY_MS = 700;
export const GROUP_GAP_MS = 160;
export const COMET_MS = 2600;
export const COMET_DOUBLES = 5;
export const FIRST_DAY = '2026-01-01';
export const METEOR_MS = 3400;

/** 1.6 s at first, 0.5 s near circle 40, then slowly down to 0.38 s so no run lasts forever. */
export function circleLife(n: number) {
  const curve = 1600 * Math.pow(0.97, n);
  if (curve > 500) return Math.round(curve);
  return Math.max(380, 500 - (n - 39) * 4);
}
export function circleSize(n: number) {
  return Math.max(0.72, 1 - n * 0.007);
}

// ---- Days ------------------------------------------------------------------

export function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

/** Accept only real past or present days, written as YYYY-MM-DD. */
export function parseDayKey(value: unknown, today: string): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00Z');
  if (Number.isNaN(date.getTime()) || dayKey(date) !== value) return null;
  return value >= FIRST_DAY && value <= today ? value : null;
}

export function ruleForDay(day: string): RuleId {
  return WEEK[new Date(day + 'T00:00:00Z').getUTCDay()];
}

export function previousDay(day: string) {
  return dayKey(new Date(Date.parse(day + 'T00:00:00Z') - 86_400_000));
}

// ---- Random numbers ----------------------------------------------------------

export function hashSeed(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function daySeed(day: string) {
  return hashSeed('genesis-reto-' + day);
}

// ---- Scoring -----------------------------------------------------------------

export function eraOfPoints(points: number) {
  return Math.min(ERAS.length - 1, Math.floor(points / POINTS_PER_ERA));
}

/** Terraforming shown on the planet: 10 points move one era forward. */
export function pctOfPoints(points: number) {
  if (points >= GOAL_POINTS) return 100;
  const era = eraOfPoints(points);
  const from = ERAS[era].from;
  const to = ERAS[era + 1]?.from ?? 100;
  return from + ((points % POINTS_PER_ERA) / POINTS_PER_ERA) * (to - from);
}

/** One square per era: reached in its color, the rest dark. */
export function eraSquares(points: number) {
  const colors = ['🟥', '🟧', '🟨', '🟩', '🟦'];
  const era = eraOfPoints(points);
  return colors.map((c, i) => (points > 0 && i <= era ? c : '⬛')).join('');
}

// ---- A run -------------------------------------------------------------------

export type SpotKind = 'circle' | 'decoy';
export interface Spot {
  id: number;
  kind: SpotKind;
  x: number;
  y: number;
  born: number;
  until: number;
  size: number;
}
export interface Meteor {
  id: number;
  /** Direction it comes from, in radians. */
  angle: number;
  born: number;
  until: number;
}
/** Meteors fly from outside the field to the planet edge, in % of the field. */
export const METEOR_FROM = 68;
export const METEOR_TO = 50;
export function meteorPos(m: Meteor, t: number) {
  const k = Math.min(1, Math.max(0, (t - m.born) / (m.until - m.born)));
  const r = METEOR_FROM + (METEOR_TO - METEOR_FROM) * k;
  return { x: 50 + Math.cos(m.angle) * r, y: 50 + Math.sin(m.angle) * r };
}
export interface Comet {
  id: number;
  y: number;
  born: number;
  until: number;
}
export type EndReason = 'miss' | 'decoy' | 'meteor' | 'time';
export type RunEvent =
  | { type: 'hit'; x: number; y: number; value: number; doubled: boolean; eraUp: boolean }
  | { type: 'miss'; x: number; y: number }
  | { type: 'meteor'; x: number; y: number }
  | { type: 'comet' }
  | { type: 'over'; reason: EndReason };

export function createRun(rule: RuleId, seed: number) {
  const spawnRng = random(seed);
  const meteorRng = random(seed ^ 0x9e3779b9);
  const cometRng = random(seed ^ 0x85ebca6b);
  const def = RULES[rule];
  return {
    rule,
    seed,
    t: 0,
    spots: [] as Spot[],
    meteors: [] as Meteor[],
    comet: null as Comet | null,
    hits: 0,
    points: 0,
    streak: 0,
    bestStreak: 0,
    doubleLeft: 0,
    group: 0,
    nextSpawnAt: START_DELAY_MS as number | null,
    nextMeteorAt: def.meteors ? 4500 + meteorRng() * 2500 : Infinity,
    nextId: 1,
    last: { x: 50, y: 50 },
    over: null as EndReason | null,
    spawnRng,
    meteorRng,
    cometRng,
  };
}
export type Run = ReturnType<typeof createRun>;

function end(run: Run, reason: EndReason, events: RunEvent[]) {
  if (run.over) return;
  run.over = reason;
  events.push({ type: 'over', reason });
}

function place(run: Run, avoid: { x: number; y: number }[]) {
  const r = run.spawnRng;
  let x = 50;
  let y = 50;
  // A fixed number of draws keeps the sequence identical for every player.
  for (let i = 0; i < 6; i++) {
    x = 16 + r() * 68;
    y = 20 + r() * 60;
    if (avoid.every((p) => Math.hypot(p.x - x, p.y - y) >= 24)) break;
  }
  return { x, y };
}

function spawnGroup(run: Run, t: number) {
  const def = RULES[run.rule];
  const n = run.group++;
  const r = run.spawnRng;
  let kinds: SpotKind[] = ['circle'];
  if (def.double && n >= 3 && r() < 0.3) kinds = ['circle', 'circle'];
  if (def.decoys && n >= 2) {
    const roll = r();
    if (roll < 0.18) kinds = ['decoy'];
    else if (roll < 0.42) kinds = ['circle', 'decoy'];
  }
  const base = circleLife(n);
  const life = kinds.length > 1 && kinds[1] === 'circle' ? Math.round(base * 1.3) : base;
  const size = circleSize(n);
  const taken = [run.last];
  for (const kind of kinds) {
    const pos = place(run, taken);
    taken.push(pos);
    run.spots.push({ id: run.nextId++, kind, ...pos, born: t, until: t + life, size });
  }
  run.last = taken[taken.length - 1];
  run.nextSpawnAt = null;
}

function closeGroupIfDone(run: Run, t: number) {
  if (run.spots.some((s) => s.kind === 'circle')) return;
  run.spots = [];
  if (run.nextSpawnAt === null) run.nextSpawnAt = t + GROUP_GAP_MS;
}

/** The CSS animations run independently. Wake only at the next game event
 * or when the displayed countdown changes. Times are relative to run start. */
export function nextRunUpdate(run: Run): number {
  if (run.over) return Infinity;
  let next = Math.min(run.nextSpawnAt ?? Infinity, run.nextMeteorAt, run.comet?.until ?? Infinity);
  for (const spot of run.spots) next = Math.min(next, spot.until);
  for (const meteor of run.meteors) next = Math.min(next, meteor.until);
  const limit = RULES[run.rule].timeLimitMs;
  if (limit) next = Math.min(next, limit, (Math.floor(run.t / 1000) + 1) * 1000);
  return next;
}

/** Advance the run to time t (ms since the start). */
export function stepRun(run: Run, t: number): RunEvent[] {
  const events: RunEvent[] = [];
  if (run.over) return events;
  run.t = t;
  const def = RULES[run.rule];
  if (def.timeLimitMs && t >= def.timeLimitMs) {
    end(run, 'time', events);
    return events;
  }
  for (const spot of run.spots) {
    if (t < spot.until) continue;
    run.spots = run.spots.filter((s) => s !== spot);
    if (spot.kind !== 'circle') continue;
    events.push({ type: 'miss', x: spot.x, y: spot.y });
    if (!def.timeLimitMs) {
      end(run, 'miss', events);
      return events;
    }
    run.streak = 0;
  }
  if (run.spots.length === 0 && run.nextSpawnAt === null) run.nextSpawnAt = t + GROUP_GAP_MS;
  for (const meteor of run.meteors) {
    if (t >= meteor.until) {
      end(run, 'meteor', events);
      return events;
    }
  }
  if (run.comet && t >= run.comet.until) run.comet = null;
  if (run.spots.length === 0 && run.nextSpawnAt !== null && t >= run.nextSpawnAt)
    spawnGroup(run, t);
  while (t >= run.nextMeteorAt) {
    const r = run.meteorRng;
    const angle = r() * Math.PI * 2;
    const at = run.nextMeteorAt;
    run.meteors.push({ id: run.nextId++, angle, born: at, until: at + METEOR_MS });
    run.nextMeteorAt = at + (run.rule === 'mix' ? 7000 : 5000) + r() * 3000;
  }
  return events;
}

/** The player tapped something. Late taps on an expired circle do nothing. */
export function hitRun(run: Run, id: number, t: number): RunEvent[] {
  const events = stepRun(run, t);
  if (run.over) return events;
  const def = RULES[run.rule];
  const spot = run.spots.find((s) => s.id === id);
  if (spot) {
    if (spot.kind === 'decoy') {
      end(run, 'decoy', events);
      return events;
    }
    run.spots = run.spots.filter((s) => s !== spot);
    const before = eraOfPoints(run.points);
    run.hits++;
    run.streak++;
    run.bestStreak = Math.max(run.bestStreak, run.streak);
    let value = def.timeLimitMs ? 1 + Math.floor((run.streak - 1) / 20) : 1;
    const doubled = run.doubleLeft > 0;
    if (doubled) {
      value *= 2;
      run.doubleLeft--;
    }
    run.points += value;
    events.push({
      type: 'hit',
      x: spot.x,
      y: spot.y,
      value,
      doubled,
      eraUp: eraOfPoints(run.points) > before,
    });
    if (def.comet && run.hits % POINTS_PER_ERA === 0) {
      run.comet = { id: run.nextId++, y: 24 + run.cometRng() * 40, born: t, until: t + COMET_MS };
    }
    closeGroupIfDone(run, t);
    return events;
  }
  const meteor = run.meteors.find((m) => m.id === id);
  if (meteor) {
    run.meteors = run.meteors.filter((m) => m !== meteor);
    events.push({ type: 'meteor', ...meteorPos(meteor, t) });
    return events;
  }
  if (run.comet?.id === id) {
    run.comet = null;
    run.doubleLeft = COMET_DOUBLES;
    events.push({ type: 'comet' });
  }
  return events;
}

// ---- Records -----------------------------------------------------------------

export const RECORDS_KEY = 'genesis-reto-v1';
export interface ChallengeRecords {
  v: 1;
  days: Record<string, { best: number; attempts: number }>;
  practiceBest: number;
  streak: number;
  lastDay: string | null;
  /** Last day the campaign comet gift was claimed. */
  giftDay: string | null;
}

export function freshRecords(): ChallengeRecords {
  return { v: 1, days: {}, practiceBest: 0, streak: 0, lastDay: null, giftDay: null };
}

const count = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);

export function parseRecords(json: string | null, today: string): ChallengeRecords {
  const rec = freshRecords();
  try {
    const raw = json ? JSON.parse(json) : null;
    if (!raw || raw.v !== 1) return rec;
    if (raw.days && typeof raw.days === 'object') {
      for (const [day, value] of Object.entries(raw.days as Record<string, unknown>)) {
        if (!parseDayKey(day, today) || !value || typeof value !== 'object') continue;
        const v = value as { best?: unknown; attempts?: unknown };
        rec.days[day] = { best: count(v.best), attempts: count(v.attempts) };
      }
    }
    rec.practiceBest = count(raw.practiceBest);
    rec.streak = count(raw.streak);
    rec.lastDay = parseDayKey(raw.lastDay, today);
    rec.giftDay = parseDayKey(raw.giftDay, today);
  } catch {
    return freshRecords();
  }
  return rec;
}

/** Days in a row with the challenge played, as of today. */
export function currentStreak(rec: ChallengeRecords, today: string) {
  return rec.lastDay === today || rec.lastDay === previousDay(today) ? rec.streak : 0;
}

/** Store a finished run. Returns whether it beat the previous best. */
export function recordResult(
  rec: ChallengeRecords,
  day: string | null,
  points: number,
  today: string,
): boolean {
  if (!day) {
    const best = points > rec.practiceBest;
    rec.practiceBest = Math.max(rec.practiceBest, points);
    return best;
  }
  const entry = rec.days[day] ?? { best: 0, attempts: 0 };
  const best = points > entry.best;
  rec.days[day] = { best: Math.max(entry.best, points), attempts: entry.attempts + 1 };
  if (day === today && rec.lastDay !== today) {
    rec.streak = rec.lastDay === previousDay(today) ? rec.streak + 1 : 1;
    rec.lastDay = today;
  }
  // Keep the file small: the last 60 days are enough.
  const keys = Object.keys(rec.days).sort();
  if (keys.length > 60) {
    for (const old of keys.slice(0, -60)) delete rec.days[old];
  }
  return best;
}

// ---- Links -------------------------------------------------------------------

export interface ChallengeLink {
  day: string;
  points: number | null;
  name?: string;
  /** The recipient's previous score, present only on a reply. */
  previous?: number;
  previousName?: string;
}

export const ALIAS_LIMIT = 16;

/** Treat URL names as untrusted labels. Never adopt them as the local player. */
export function playerAlias(raw: string | null) {
  const name = raw?.normalize('NFC').trim().replace(/ +/g, ' ');
  if (!name || name.length > ALIAS_LIMIT) return '';
  return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._’'&+-]*$/u.test(name) ? name : '';
}

function readScore(value: string | null) {
  return value !== null && /^\d{1,3}$/.test(value) ? Number(value) : null;
}

/** Keep the sender's score in puntos so older clients can play replies too. */
export function parseChallengeLink(search: string, today: string): ChallengeLink | null {
  const params = new URLSearchParams(search);
  const day = parseDayKey(params.get('reto'), today);
  if (!day) return null;
  const points = readScore(params.get('puntos'));
  const link: ChallengeLink = { day, points };
  if (points === null) return link;
  const name = playerAlias(params.get('nombre'));
  if (name) link.name = name;
  const previous = readScore(params.get('anterior'));
  if (previous !== null) {
    link.previous = previous;
    const previousName = playerAlias(params.get('nombreAnterior'));
    if (previousName) link.previousName = previousName;
  }
  return link;
}

export function challengeUrl(
  base: string,
  day: string,
  points: number,
  rival: number | null = null,
  names: { name?: string; rivalName?: string } = {},
) {
  const url = new URL(base);
  url.search = '';
  url.hash = '';
  url.searchParams.set('reto', day);
  url.searchParams.set('puntos', String(points));
  const name = playerAlias(names.name ?? null);
  if (name) url.searchParams.set('nombre', name);
  if (rival !== null) {
    url.searchParams.set('anterior', String(rival));
    const rivalName = playerAlias(names.rivalName ?? null);
    if (rivalName) url.searchParams.set('nombreAnterior', rivalName);
  }
  return url.toString();
}
