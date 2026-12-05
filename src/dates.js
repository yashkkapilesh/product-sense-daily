// Calendar-date helpers. A day is a local date key "YYYY-MM-DD"; no time zones inside the engine.

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * True if the string is a real calendar date in YYYY-MM-DD form.
 * @param {unknown} key
 * @returns {key is string}
 */
export function isDateKey(key) {
  if (typeof key !== 'string') return false;
  const m = KEY_RE.exec(key);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/**
 * Days since 1970-01-01 for a date key (UTC arithmetic, so DST never shifts a day).
 * @param {string} key
 */
export function dayNumber(key) {
  if (!isDateKey(key)) throw new Error(`Not a date (YYYY-MM-DD): ${String(key).slice(0, 40)}`);
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

/**
 * Date key for a day number.
 * @param {number} n
 */
export function keyFromDayNumber(n) {
  return new Date(n * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Add whole days to a date key.
 * @param {string} key
 * @param {number} days
 */
export function addDays(key, days) {
  return keyFromDayNumber(dayNumber(key) + days);
}

/**
 * The local calendar date of a Date object, as a key.
 * @param {Date} date
 */
export function localKey(date) {
  const p = (/** @type {number} */ n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/**
 * Parts of a date key for display.
 * @param {string} key
 */
export function dateParts(key) {
  const [y, m, d] = key.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { year: y, month: m, day: d, weekday: WEEKDAYS[dow], weekdayShort: WEEKDAYS[dow].slice(0, 3), monthName: MONTHS[m - 1], monthShort: MONTHS[m - 1].slice(0, 3) };
}

/**
 * "Saturday 5 December 2026"
 * @param {string} key
 */
export function longDate(key) {
  const p = dateParts(key);
  return `${p.weekday} ${p.day} ${p.monthName} ${p.year}`;
}

/**
 * "Sat 5 Dec"
 * @param {string} key
 */
export function shortDate(key) {
  const p = dateParts(key);
  return `${p.weekdayShort} ${p.day} ${p.monthShort}`;
}
