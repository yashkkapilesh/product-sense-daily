// Which puzzle belongs to which day. Page 1 is the launch day; the puzzle set repeats in order.
import { dayNumber } from './dates.js';

/** Launch day: page 1 of the calendar. */
export const EPOCH = '2026-12-01';

/**
 * Page number of a day (1 on the launch day; 0 or negative before it).
 * @param {string} key
 */
export function pageNumber(key) {
  return dayNumber(key) - dayNumber(EPOCH) + 1;
}

/**
 * Index into the ordered puzzle list for a day. Wraps in both directions.
 * @param {string} key
 * @param {number} count
 */
export function puzzleIndex(key, count) {
  if (!Number.isInteger(count) || count < 1) throw new Error('The puzzle set is empty');
  const n = pageNumber(key) - 1;
  return ((n % count) + count) % count;
}

/**
 * The puzzle for a day.
 * @template T
 * @param {string} key
 * @param {T[]} puzzles ordered puzzle list
 * @returns {T}
 */
export function puzzleFor(key, puzzles) {
  return puzzles[puzzleIndex(key, puzzles.length)];
}
