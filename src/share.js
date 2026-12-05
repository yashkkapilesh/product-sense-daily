// Share text: plain lines and a row of squares, one per day. No answer is given away.
import { addDays, shortDate } from './dates.js';
import { pageNumber } from './schedule.js';
import { TYPE_SHORT } from './schema.js';
import { currentStreak } from './streak.js';

/** One glyph per day: filled = hit, half = close, empty = miss, dot = not played. */
export const GLYPH = { hit: '■', near: '◩', miss: '□', none: '·' };
export const SITE = 'github.com/yashkkapilesh/product-sense-daily';

/**
 * Squares for the `n` days ending on `key`, oldest first.
 * @param {import('./streak.js').History} history
 * @param {string} key
 * @param {number} [n]
 */
export function squares(history, key, n = 7) {
  let s = '';
  for (let i = n - 1; i >= 0; i -= 1) {
    const e = history[addDays(key, -i)];
    s += e ? GLYPH[e.outcome] : GLYPH.none;
  }
  return s;
}

/**
 * Describe a result in a few words without revealing the answer.
 * @param {import('./schema.js').Puzzle} p
 * @param {import('./score.js').Result} r
 */
export function resultPhrase(p, r) {
  if (p.type === 'estimate') {
    if (r.outcome === 'hit') return 'inside the range';
    return r.outcome === 'near' ? 'close, just outside the range' : 'outside the range';
  }
  if (p.type === 'flaw') return r.outcome === 'hit' ? 'spotted it' : 'missed it';
  return r.outcome === 'hit' ? 'called the winner' : 'backed the loser';
}

/**
 * The text a player copies after answering.
 * @param {{puzzle: import('./schema.js').Puzzle, key: string, result: import('./score.js').Result, history: import('./streak.js').History}} o
 */
export function shareText(o) {
  const page = pageNumber(o.key);
  const streak = currentStreak(o.history, o.key);
  const lines = [
    `Product Sense Daily, page ${page} (${shortDate(o.key)})`,
    `${TYPE_SHORT[o.puzzle.type]}: ${resultPhrase(o.puzzle, o.result)}`,
    `${squares(o.history, o.key)}  ${streak === 1 ? '1-day streak' : `${streak}-day streak`}`,
    SITE,
  ];
  return lines.join('\n');
}
