#!/usr/bin/env node
// Regenerate every committed example output from the bundled puzzles and examples/history.json.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFonts } from './build-fonts.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
buildFonts();
const { main } = await import('../src/node/cli.js');
const { loadPuzzles } = await import('../src/node/puzzles.js');
const { renderCard, mockSvg, normaliseHistory, puzzleFor, scoreAnswer, record } = await import('../src/index.js');
const out = join(root, 'examples', 'output');
mkdirSync(join(out, 'site'), { recursive: true });
const now = new Date(2026, 11, 5, 9);

/** Run the CLI in-process and capture stdout. */
async function cli(args) {
  const lines = [];
  await main(args, { stdout: (s) => lines.push(s), stderr: () => {}, env: { NO_COLOR: '1' }, isTTY: false, now });
  return `${lines.join('\n')}\n`;
}

writeFileSync(join(out, 'demo.txt'), await cli(['demo']));
writeFileSync(join(out, 'demo.json'), await cli(['demo', '--format', 'json']));
writeFileSync(join(out, 'demo.md'), await cli(['demo', '--format', 'md']));
writeFileSync(join(out, 'page-5.txt'), await cli(['--date', '2026-12-05']));
writeFileSync(join(out, 'schedule.md'), await cli(['list', '--date', '2026-12-01', '--days', '30', '--format', 'md']));
writeFileSync(join(out, 'validate.json'), await cli(['validate', '--format', 'json']));
await cli(['build', '--out', join(out, 'site')]);

const { puzzles } = loadPuzzles();
const base = normaliseHistory(JSON.parse(readFileSync(join(root, 'examples', 'history.json'), 'utf8')));
const key = '2026-12-05';
const p = puzzleFor(key, puzzles);
const hit = scoreAnswer(p, 1);
writeFileSync(join(out, 'card-hit.svg'), renderCard({ key, puzzle: p, result: hit, history: record(base, key, { id: p.id, outcome: 'hit', points: 3, choice: 1, onDay: true }) }));
writeFileSync(join(out, 'card-open.svg'), renderCard({ key, puzzle: p, result: null, history: base }));
const k3 = '2026-12-03';
const p3 = puzzleFor(k3, puzzles);
const near = scoreAnswer(p3, 380);
writeFileSync(join(out, 'card-close.svg'), renderCard({ key: k3, puzzle: p3, result: near, history: base }));
const flaw = puzzleFor('2026-12-04', puzzles);
writeFileSync(join(out, 'mock-placeholder-labels.svg'), `${mockSvg(flaw.mock)}\n`);
writeFileSync(join(out, 'badge.json'), `${JSON.stringify({ schemaVersion: 1, label: 'product sense', message: '5-day streak', color: 'E63946' })}\n`);
process.stdout.write(`examples written to ${out}\n`);
