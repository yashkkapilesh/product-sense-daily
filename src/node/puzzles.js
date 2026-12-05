// Load a puzzle folder from disk. Node-only. Files are untrusted: size-capped and validated.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIMITS, validateSet } from '../schema.js';

export const DEFAULT_DIR = resolve(fileURLToPath(new URL('../../puzzles', import.meta.url)));
export const MAX_PUZZLES = 2000;

/**
 * Read every *.json file in a folder, in file-name order (the order is the schedule).
 * @param {string} [dir]
 * @returns {{puzzles: import('../schema.js').Puzzle[], files: string[], errors: string[], counts: Record<string, number>, ok: boolean}}
 */
export function loadPuzzles(dir = DEFAULT_DIR) {
  const st = statSync(dir, { throwIfNoEntry: false });
  if (!st || !st.isDirectory()) return { puzzles: [], files: [], errors: [`Not a folder: ${dir}`], counts: {}, ok: false };
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort().slice(0, MAX_PUZZLES);
  /** @type {any[]} */
  const parsed = [];
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const names = [];
  for (const f of files) {
    const path = join(dir, f);
    const size = statSync(path).size;
    if (size > LIMITS.maxFileBytes) {
      errors.push(`${f}: ${size} bytes, the limit is ${LIMITS.maxFileBytes}`);
      continue;
    }
    try {
      parsed.push(JSON.parse(readFileSync(path, 'utf8')));
      names.push(basename(f));
    } catch (e) {
      errors.push(`${f}: not valid JSON (${/** @type {Error} */ (e).message.slice(0, 120)})`);
    }
  }
  const v = validateSet(parsed, names);
  const all = [...errors, ...v.errors];
  return { puzzles: parsed, files: names, errors: all, counts: v.counts, ok: all.length === 0 };
}
