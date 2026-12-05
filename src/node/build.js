// Build the static site: one self-contained index.html (engine, puzzles, UI, fonts inlined).
// It works from file://, any static host, or `product-sense-daily web`. Node-only.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOCK_CSS } from '../mock.js';
import { SANS_WOFF2, MONO_WOFF2 } from '../render/fonts.js';

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(SRC, '..');

/** Engine modules bundled into the page, in dependency order. */
export const BUNDLE = [
  'render/escape.js', 'render/metrics.js', 'render/fonts.js', 'render/theme.js', 'dates.js', 'schedule.js', 'schema.js',
  'score.js', 'streak.js', 'share.js', 'mock.js', 'render/card.js', 'render/badge.js',
];

/**
 * Turn an ES module into plain script text: drop single-line imports and `export` keywords.
 * Bundled modules keep imports on one line, so this is exact rather than heuristic.
 * @param {string} src
 * @param {string} name
 */
export function stripModule(src, name) {
  return src.split('\n').map((line) => {
    if (/^import\s.*from\s+['"][^'"]+['"];?\s*$/.test(line)) return '';
    if (/^export\s+\*/.test(line) || /^export\s*\{/.test(line)) throw new Error(`${name}: re-exports cannot be bundled`);
    return line.replace(/^export\s+(const|let|function|async function|class)\s/, '$1 ');
  }).join('\n');
}

/**
 * Top-level names declared by a stripped module (to catch collisions between modules).
 * @param {string} src
 */
export function topLevelNames(src) {
  const names = [];
  for (const line of src.split('\n')) {
    const m = /^(?:const|let|function|async function|class)\s+([A-Za-z_$][\w$]*)/.exec(line);
    if (m) names.push(m[1]);
  }
  return names;
}

/**
 * Serialise puzzles for a script: JSON with "<" escaped so no string can close the script tag.
 * @param {unknown} puzzles
 */
export function puzzlesJs(puzzles) {
  return `const PUZZLES = ${JSON.stringify(puzzles).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`)};`;
}

/**
 * Build the page.
 * @param {import('../schema.js').Puzzle[]} puzzles a validated set
 * @returns {string}
 */
export function buildHtml(puzzles) {
  const seen = new Map();
  const parts = [];
  for (const f of BUNDLE) {
    const code = stripModule(readFileSync(join(SRC, f), 'utf8'), f);
    for (const n of topLevelNames(code)) {
      if (seen.has(n)) throw new Error(`Bundle collision: "${n}" is declared in ${seen.get(n)} and ${f}`);
      seen.set(n, f);
    }
    parts.push(`// ---- ${f}\n${code}`);
  }
  const app = readFileSync(join(ROOT, 'web', 'app.js'), 'utf8');
  for (const n of topLevelNames(app)) if (seen.has(n)) throw new Error(`Bundle collision: "${n}" in web/app.js and ${seen.get(n)}`);
  const js = `(() => {\n'use strict';\n${parts.join('\n')}\n${puzzlesJs(puzzles)}\n// ---- web/app.js\n${app}\n})();`.replace(/<\/(script)/gi, '<\\/$1');
  const fonts = `@font-face{font-family:"Schibsted Grotesk";src:url(data:font/woff2;base64,${SANS_WOFF2}) format("woff2");font-weight:400 900;font-style:normal;font-display:swap}` +
    `@font-face{font-family:"JetBrains Mono";src:url(data:font/woff2;base64,${MONO_WOFF2}) format("woff2");font-weight:400 700;font-style:normal;font-display:swap}`;
  const css = readFileSync(join(ROOT, 'web', 'style.css'), 'utf8').replace('/*FONTS*/', fonts) + MOCK_CSS;
  const tpl = readFileSync(join(ROOT, 'web', 'index.html'), 'utf8');
  if (!tpl.includes('/*CSS*/') || !tpl.includes('/*JS*/')) throw new Error('web/index.html is missing its placeholders');
  return tpl.replace('/*CSS*/', () => css.replace(/<\/(style)/gi, '')).replace('/*JS*/', () => js);
}

/**
 * Write the site to a folder.
 * @param {import('../schema.js').Puzzle[]} puzzles
 * @param {string} outDir
 * @returns {string} the index.html path
 */
export function writeSite(puzzles, outDir) {
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, 'index.html');
  writeFileSync(file, buildHtml(puzzles));
  return file;
}
