import { dayKey, parseRecords, playerAlias, RECORDS_KEY, type ChallengeRecords } from './challenge';

const ALIAS_KEY = 'genesis-reto-alias';

export function loadAlias() {
  try {
    return playerAlias(localStorage.getItem(ALIAS_KEY));
  } catch {
    return '';
  }
}

export function saveAlias(name: string) {
  try {
    if (name) localStorage.setItem(ALIAS_KEY, name);
    else localStorage.removeItem(ALIAS_KEY);
  } catch {
    // The active game can still share its name without persistent storage.
  }
}

export function loadRecords(today: string) {
  try {
    return parseRecords(localStorage.getItem(RECORDS_KEY), today);
  } catch {
    return parseRecords(null, today);
  }
}

export function saveRecords(rec: ChallengeRecords) {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(rec));
  } catch {
    // Records are a bonus; the run itself still works without storage.
  }
}

/** Has today's challenge been played on this device? */
export function playedToday() {
  const today = dayKey();
  return !!loadRecords(today).days[today];
}
