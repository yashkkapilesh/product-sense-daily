// Local history, streaks and the torn stubs of past days. History is a plain object keyed by
// date ("YYYY-MM-DD"); in the web app it lives in localStorage, so it is untrusted on read.
import { addDays, isDateKey, dayNumber } from './dates.js';

/**
 * @typedef {object} Entry
 * @property {string} id puzzle id
 * @property {'hit'|'near'|'miss'} outcome
 * @property {number} points
 * @property {number|null} [choice]
 * @property {number|null} [guess]
 * @property {boolean} onDay answered on the day itself (only these count towards the streak)
 */
/** @typedef {Record<string, Entry>} History */

const OUTCOMES = new Set(['hit', 'near', 'miss']);
export const MAX_ENTRIES = 3660;

/**
 * Clean untrusted history (localStorage or an imported file). Drops anything malformed.
 * @param {unknown} raw
 * @returns {History}
 */
export function normaliseHistory(raw) {
  /** @type {History} */
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const keys = Object.keys(raw).filter(isDateKey).sort().slice(-MAX_ENTRIES);
  for (const k of keys) {
    const e = /** @type {any} */ (raw)[k];
    if (!e || typeof e !== 'object' || !OUTCOMES.has(e.outcome)) continue;
    const id = typeof e.id === 'string' ? e.id.slice(0, 48) : '';
    const num = (/** @type {unknown} */ v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    out[k] = { id, outcome: e.outcome, points: e.outcome === 'hit' ? 3 : e.outcome === 'near' ? 1 : 0, choice: num(e.choice), guess: num(e.guess), onDay: e.onDay === true };
  }
  return out;
}

/**
 * Record an answer. A page can be answered once; a second answer is ignored.
 * @param {History} history
 * @param {string} key
 * @param {Entry} entry
 * @returns {History} a new object
 */
export function record(history, key, entry) {
  if (!isDateKey(key)) throw new Error('Not a date key');
  if (history[key]) return history;
  return { ...history, [key]: entry };
}

/**
 * Current streak: consecutive days answered on the day, ending today, or yesterday if
 * today's page is still open (so the streak does not look broken before you play).
 * @param {History} history
 * @param {string} today
 */
export function currentStreak(history, today) {
  let day = history[today]?.onDay ? today : addDays(today, -1);
  let n = 0;
  while (history[day]?.onDay) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

/**
 * Longest run of consecutive on-the-day answers.
 * @param {History} history
 */
export function bestStreak(history) {
  const days = Object.keys(history).filter((k) => history[k].onDay).map(dayNumber).sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev = NaN;
  for (const d of days) {
    run = d === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/**
 * Totals across the whole history (practice pages included).
 * @param {History} history
 */
export function stats(history) {
  const all = Object.values(history);
  const hits = all.filter((e) => e.outcome === 'hit').length;
  const near = all.filter((e) => e.outcome === 'near').length;
  return {
    played: all.length,
    hits,
    near,
    misses: all.length - hits - near,
    points: all.reduce((s, e) => s + e.points, 0),
    hitRate: all.length ? hits / all.length : 0,
  };
}

/**
 * The stubs left on the calendar binding: the n days before `today`, oldest first.
 * @param {History} history
 * @param {string} today
 * @param {number} [n]
 * @returns {{key: string, outcome: 'hit'|'near'|'miss'|null, onDay: boolean}[]}
 */
export function stubs(history, today, n = 7) {
  const out = [];
  for (let i = n; i >= 1; i -= 1) {
    const key = addDays(today, -i);
    const e = history[key];
    out.push({ key, outcome: e ? e.outcome : null, onDay: Boolean(e?.onDay) });
  }
  return out;
}
