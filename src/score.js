// Deterministic scoring. One answer per page; the same answer always gets the same result.

/** @typedef {'hit'|'near'|'miss'} Outcome */
/**
 * @typedef {object} Result
 * @property {Outcome} outcome
 * @property {number} points 3 for a hit, 1 for a near miss, 0 for a miss
 * @property {number|null} choice chosen index (variant and flaw puzzles)
 * @property {number|null} guess the estimate (estimate puzzles)
 * @property {number|null} off signed distance from the true value (estimate puzzles)
 */

export const POINTS = { hit: 3, near: 1, miss: 0 };
export const OUTCOME_WORD = { hit: 'Hit', near: 'Close', miss: 'Miss' };

/**
 * Round to the puzzle's step so floating-point noise never changes an outcome.
 * @param {number} v
 * @param {number} step
 */
export function snap(v, step) {
  const decimals = Math.min(6, (String(step).split('.')[1] ?? '').length);
  return Number((Math.round(v / step) * step).toFixed(decimals));
}

/**
 * Score an answer.
 * @param {import('./schema.js').Puzzle} p
 * @param {number} answer chosen index, or the estimate
 * @returns {Result}
 */
export function scoreAnswer(p, answer) {
  if (typeof answer !== 'number' || !Number.isFinite(answer)) throw new Error('Answer must be a number');
  if (p.type === 'estimate') {
    const step = /** @type {number} */ (p.step);
    const guess = snap(Math.min(/** @type {number} */ (p.max), Math.max(/** @type {number} */ (p.min), answer)), step);
    const off = snap(guess - p.answer, step);
    const dist = Math.abs(off);
    const tol = /** @type {number} */ (p.tolerance);
    // Compare with a tiny epsilon so 0.1 + 0.2 style sums sit on the right side of the line.
    const outcome = dist <= tol + 1e-9 ? 'hit' : dist <= tol * 2 + 1e-9 ? 'near' : 'miss';
    return { outcome, points: POINTS[outcome], choice: null, guess, off };
  }
  const count = p.type === 'variant' ? (p.variants ?? []).length : (p.options ?? []).length;
  if (!Number.isInteger(answer) || answer < 0 || answer >= count) throw new Error(`Answer must be one of ${'ABCD'.slice(0, count).split('').join(', ')}`);
  const outcome = answer === p.answer ? 'hit' : 'miss';
  return { outcome, points: POINTS[outcome], choice: answer, guess: null, off: null };
}

/**
 * Parse a typed answer: a letter (A to D) or a 1-based number for choice puzzles,
 * a number (commas, %, $ allowed) for estimates. Returns null when it cannot be read.
 * @param {import('./schema.js').Puzzle} p
 * @param {string} raw
 * @returns {number|null}
 */
export function parseAnswer(p, raw) {
  const s = String(raw ?? '').trim();
  if (p.type === 'estimate') {
    const cleaned = s.replace(/[,$%£€\s]/g, '').replace(/^\+/, '');
    if (!/^-?\d+(\.\d+)?k?$/i.test(cleaned)) return null;
    const k = /k$/i.test(cleaned);
    const v = Number(cleaned.replace(/k$/i, ''));
    return k ? v * 1000 : v;
  }
  const count = p.type === 'variant' ? (p.variants ?? []).length : (p.options ?? []).length;
  const letter = s.toUpperCase();
  if (/^[A-D]$/.test(letter)) {
    const i = letter.charCodeAt(0) - 65;
    return i < count ? i : null;
  }
  if (/^[1-4]$/.test(s)) {
    const i = Number(s) - 1;
    return i < count ? i : null;
  }
  return null;
}

/**
 * Normalise free text for term matching: lowercase, letters and digits only, single spaces.
 * @param {string} s
 */
export function normalise(s) {
  return ` ${String(s ?? '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9%]+/g, ' ').trim()} `;
}

/**
 * Check written reasoning against the puzzle's key ideas. A key idea counts as covered when
 * any of its terms appears (terms match at word starts, so "friction" also matches "frictionless").
 * This never changes the points; it is feedback on the argument, not the answer.
 * @param {import('./schema.js').Puzzle} p
 * @param {string} text
 * @returns {{covered: string[], missed: string[], ratio: number, words: number}}
 */
export function reasoningCoverage(p, text) {
  const norm = normalise(String(text ?? '').slice(0, 4000));
  const words = norm.trim() ? norm.trim().split(' ').length : 0;
  /** @type {string[]} */
  const covered = [];
  /** @type {string[]} */
  const missed = [];
  for (const k of p.keyIdeas) {
    const hit = words > 0 && k.terms.some((t) => norm.includes(` ${normalise(t).trim()}`));
    (hit ? covered : missed).push(k.idea);
  }
  return { covered, missed, ratio: p.keyIdeas.length ? covered.length / p.keyIdeas.length : 0, words };
}

/**
 * Format a number with the puzzle's unit for display ("336", "5.1%", "$1,200", "16 months").
 * @param {number} v
 * @param {string} unit
 * @param {number} [step]
 */
export function formatValue(v, unit, step = 1) {
  const decimals = Math.min(3, (String(step).split('.')[1] ?? '').length);
  const n = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const sign = v < 0 ? '-' : '';
  if (unit === '$') return `${sign}$${n}`;
  if (unit === '%' || unit === 'pts') return `${sign}${n}${unit === '%' ? '%' : ' pts'}`;
  return unit ? `${sign}${n} ${unit}` : `${sign}${n}`;
}
