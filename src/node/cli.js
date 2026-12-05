// Command-line interface. Node-only.
import { readFileSync, writeFileSync, statSync, mkdtempSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import {
  VERSION, isDateKey, localKey, addDays, longDate, shortDate, pageNumber, puzzleFor, TYPE_LABEL, scoreAnswer, parseAnswer,
  reasoningCoverage, normaliseHistory, record, currentStreak, bestStreak, stats, shareText, renderCard, badge, badgeEndpoint, formatValue,
} from '../index.js';
import { renderPage, renderResult, palette } from '../render/terminal.js';
import { loadPuzzles, DEFAULT_DIR } from './puzzles.js';
import { writeSite } from './build.js';
import { serve } from './serve.js';
import { detectProvider, describeTarget, commentary, buildPrompt } from './llm.js';

export const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DEMO_DATE = '2026-12-05';

export const HELP = `product-sense-daily ${VERSION}: one product-sense puzzle a day, for PMs.

Usage
  product-sense-daily [today] [options]     Show today's page; answer it with --answer
  product-sense-daily demo                  Keyless demo: page 5 answered, with reasoning feedback
  product-sense-daily web [--port 8790]     Build the web app and serve it on 127.0.0.1
  product-sense-daily build [--out site]    Build the static web app (one self-contained index.html)
  product-sense-daily validate [dir]        Check a puzzle folder (exit 1 on any problem)
  product-sense-daily list [--days 30]      The schedule: which puzzle falls on which date
  product-sense-daily card -o card.svg      A 1200x630 share card for a date and history
  product-sense-daily stats --history f     Streak, best streak and hit rate from a history file

Options
  -d, --date <YYYY-MM-DD>   the page to show (default: today, local time)
  -a, --answer <A|B|n>      your answer: a letter, or a number for estimates (14k, 5.5%, $1,200)
  -w, --why <text>          your reasoning, checked against the puzzle's key ideas
      --history <file>      history JSON (same shape as the web app's); answers are recorded in it
  -p, --puzzles <dir>       puzzle folder (default: the bundled 30)
  -f, --format <fmt>        text (default) | json | md
  -o, --out <path>          output file (card, build folder)
      --card <file.svg>     also write the share card after answering
      --badge               print a shields.io streak badge
      --badge-json <file>   write shields.io endpoint JSON
      --days <n>            days to list (default 30)
      --port <n>            port for web (default 8790)
      --llm [provider]      coaching feedback on your reasoning: anthropic | openai | ollama
                            (sends the puzzle, the answer and your reasoning; never changes the score)
      --llm-model <name>    override the provider's default model
      --no-color            disable colours (NO_COLOR is also respected)
  -h, --help                show help
  -v, --version             show version

Exit codes: 0 ok (also for a miss), 1 invalid puzzles, 2 usage or input error
Docs: https://github.com/yashkkapilesh/product-sense-daily`;

const VALUE = new Map([['-d', 'date'], ['--date', 'date'], ['-a', 'answer'], ['--answer', 'answer'], ['-w', 'why'], ['--why', 'why'], ['--history', 'history'],
  ['-p', 'puzzles'], ['--puzzles', 'puzzles'], ['-f', 'format'], ['--format', 'format'], ['-o', 'out'], ['--out', 'out'], ['--card', 'card'],
  ['--badge-json', 'badgeJson'], ['--days', 'days'], ['--port', 'port'], ['--llm-model', 'llmModel']]);
const BOOL = new Map([['--badge', 'badge'], ['--no-color', 'noColor'], ['-h', 'help'], ['--help', 'help'], ['-v', 'version'], ['--version', 'version']]);
const COMMANDS = new Set(['today', 'demo', 'web', 'build', 'validate', 'list', 'card', 'stats']);
const MAX_HISTORY_BYTES = 2 * 1024 * 1024;

export class UsageError extends Error {}

/**
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  /** @type {Record<string, any>} */
  const opts = {};
  /** @type {string[]} */
  const pos = [];
  for (let i = 0; i < argv.length; i += 1) {
    let a = argv[i];
    let inline;
    if (a.startsWith('--') && a.includes('=')) [a, inline] = [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)];
    if (VALUE.has(a)) {
      const v = inline ?? argv[++i];
      if (v === undefined) throw new UsageError(`${a} needs a value`);
      opts[/** @type {string} */ (VALUE.get(a))] = v;
    } else if (BOOL.has(a)) opts[/** @type {string} */ (BOOL.get(a))] = true;
    else if (a === '--llm') {
      const next = inline ?? argv[i + 1];
      if (next && ['anthropic', 'openai', 'ollama'].includes(next)) {
        opts.llm = next;
        if (inline === undefined) i += 1;
      } else opts.llm = true;
    } else if (a.startsWith('-') && a !== '-') throw new UsageError(`Unknown option ${a}. Try --help.`);
    else pos.push(a);
  }
  return { opts, pos };
}

/**
 * @param {string|undefined} file
 */
function readHistory(file) {
  if (!file) return {};
  const st = statSync(file, { throwIfNoEntry: false });
  if (!st) return {};
  if (st.size > MAX_HISTORY_BYTES) throw new UsageError(`${file} is larger than 2 MB`);
  try {
    return normaliseHistory(JSON.parse(readFileSync(file, 'utf8')));
  } catch {
    throw new UsageError(`${file} is not valid JSON`);
  }
}

/**
 * @param {string[]} argv
 * @param {{stdout: (s: string) => void, stderr: (s: string) => void, env: Record<string, string|undefined>, isTTY: boolean, now?: Date}} io
 * @returns {Promise<number>}
 */
export async function main(argv, io) {
  try {
    return await run(argv, io);
  } catch (e) {
    if (e instanceof UsageError) {
      io.stderr(`product-sense-daily: ${e.message}`);
      return 2;
    }
    io.stderr(`product-sense-daily: ${/** @type {Error} */ (e).message}`);
    return 2;
  }
}

/**
 * @param {string[]} argv
 * @param {Parameters<typeof main>[1]} io
 */
async function run(argv, io) {
  const { opts, pos } = parseArgs(argv);
  if (opts.help) return void io.stdout(HELP) ?? 0;
  if (opts.version) return void io.stdout(VERSION) ?? 0;
  const cmd = pos[0] && COMMANDS.has(pos[0]) ? pos.shift() : 'today';
  if (pos.length && cmd !== 'validate') throw new UsageError(`Unexpected argument "${pos[0]}". Try --help.`);
  const color = io.isTTY && !opts.noColor && !io.env.NO_COLOR;
  const c = palette(color);
  const format = opts.format ?? 'text';
  if (!['text', 'json', 'md'].includes(format)) throw new UsageError('--format must be text, json or md');

  if (cmd === 'validate') {
    const dir = resolve(pos[0] ?? opts.puzzles ?? DEFAULT_DIR);
    const r = loadPuzzles(dir);
    if (format === 'json') io.stdout(JSON.stringify({ ok: r.ok, puzzles: r.puzzles.length, counts: r.counts, errors: r.errors }, null, 2));
    else if (r.ok) io.stdout(`${c.bold(`${r.puzzles.length} puzzles OK`)}  ${r.counts.variant} which-won, ${r.counts.estimate} estimate, ${r.counts.flaw} spot-the-flaw`);
    else io.stderr(`${r.errors.map((e) => `  ${e}`).join('\n')}\n${c.red(`${r.errors.length} problem(s)`)} in ${dir}`);
    return r.ok ? 0 : 1;
  }

  const set = loadPuzzles(resolve(opts.puzzles ?? DEFAULT_DIR));
  if (!set.ok) {
    io.stderr(`${set.errors.slice(0, 20).map((e) => `  ${e}`).join('\n')}\nThe puzzle folder has problems; run "product-sense-daily validate".`);
    return 1;
  }
  const puzzles = set.puzzles;
  const today = localKey(io.now ?? new Date());

  if (cmd === 'build') {
    const file = writeSite(puzzles, resolve(opts.out ?? 'site'));
    io.stdout(`Built ${puzzles.length} puzzles into ${file}\nOpen it in a browser, or host the folder anywhere static.`);
    return 0;
  }
  if (cmd === 'web') {
    const dir = mkdtempSync(join(tmpdir(), 'product-sense-daily-'));
    writeSite(puzzles, dir);
    const port = opts.port === undefined ? 8790 : Number(opts.port);
    if (!Number.isInteger(port) || port < 0 || port > 65535) throw new UsageError('--port must be 0 to 65535');
    const s = await serve(dir, port);
    io.stdout(`Product Sense Daily on ${s.url}  (127.0.0.1 only; Ctrl+C to stop)`);
    return await new Promise(() => {});
  }
  if (cmd === 'list') {
    const days = opts.days === undefined ? 30 : Number(opts.days);
    if (!Number.isInteger(days) || days < 1 || days > 366) throw new UsageError('--days must be 1 to 366');
    const from = opts.date ?? today;
    if (!isDateKey(from)) throw new UsageError('--date must be YYYY-MM-DD');
    const rows = [];
    for (let i = 0; i < days; i += 1) {
      const k = addDays(from, i);
      const p = puzzleFor(k, puzzles);
      rows.push({ date: k, page: pageNumber(k), type: p.type, id: p.id, title: p.title });
    }
    if (format === 'json') io.stdout(JSON.stringify(rows, null, 2));
    else if (format === 'md') io.stdout(['| Date | Page | Type | Puzzle |', '| --- | ---: | --- | --- |', ...rows.map((r) => `| ${r.date} | ${r.page} | ${TYPE_LABEL[r.type]} | ${r.title} |`)].join('\n'));
    else io.stdout(rows.map((r) => `  ${shortDate(r.date).padEnd(11)} ${String(r.page).padStart(4)}  ${TYPE_LABEL[r.type].padEnd(20)} ${r.title}`).join('\n'));
    return 0;
  }

  let history = readHistory(opts.history);
  if (cmd === 'stats') {
    const s = stats(history);
    const out = { streak: currentStreak(history, today), best: bestStreak(history), ...s };
    if (format === 'json') io.stdout(JSON.stringify(out, null, 2));
    else io.stdout([`  ${c.bold(`${out.streak}-day streak`)}  best ${out.best}`, `  ${s.played} pages played: ${s.hits} hits, ${s.near} close, ${s.misses} misses (${Math.round(s.hitRate * 100)}% hit rate, ${s.points} points)`].join('\n'));
    return 0;
  }

  const demo = cmd === 'demo';
  const key = opts.date ?? (demo ? DEMO_DATE : today);
  if (!isDateKey(key)) throw new UsageError('--date must be a real date, YYYY-MM-DD');
  const p = puzzleFor(key, puzzles);
  if (demo && !opts.history) history = readHistory(join(PKG_ROOT, 'examples', 'history.json'));
  const answerRaw = opts.answer ?? (demo ? 'B' : undefined);
  const why = opts.why ?? (demo ? 'People stick with whatever is preselected, and the monthly equivalent anchors them on the lower price.' : '');

  if (cmd === 'card' && answerRaw === undefined) {
    const e = history[key];
    const a = e ? (p.type === 'estimate' ? e.guess : e.choice) : null;
    const r = e ? (a !== null && a !== undefined ? scoreAnswer(p, a) : { outcome: e.outcome, points: e.points, choice: null, guess: null, off: null }) : null;
    const svg = renderCard({ key, puzzle: p, result: r, history });
    if (opts.out) writeFileSync(opts.out, svg);
    else io.stdout(svg);
    return 0;
  }

  if (answerRaw === undefined) {
    if (format === 'json') {
      const { answer: _a, explanation: _e, takeaway: _t, keyIdeas: _k, ...open } = p;
      io.stdout(JSON.stringify({ date: key, page: pageNumber(key), puzzle: open }, null, 2));
    } else io.stdout(`${renderPage(p, key, { color })}\n  ${c.gray(`Answer with: product-sense-daily --date ${key} --answer ${p.type === 'estimate' ? '<number>' : 'A'} --why "..."`)}\n`);
    return 0;
  }

  const a = parseAnswer(p, String(answerRaw));
  if (a === null) throw new UsageError(p.type === 'estimate' ? `"${answerRaw}" is not a number` : `"${answerRaw}" is not one of the options`);
  const r = scoreAnswer(p, a);
  const onDay = key === today;
  if (!history[key]) history = record(history, key, { id: p.id, outcome: r.outcome, points: r.points, choice: r.choice, guess: r.guess, onDay: onDay || demo });
  if (opts.history && !demo) writeFileSync(opts.history, `${JSON.stringify(history, null, 2)}\n`);
  const cov = reasoningCoverage(p, why);
  const share = shareText({ puzzle: p, key, result: r, history });
  const streak = currentStreak(history, key);
  if (opts.card) writeFileSync(opts.card, renderCard({ key, puzzle: p, result: r, history }));
  if (opts.badgeJson) writeFileSync(opts.badgeJson, `${JSON.stringify(badgeEndpoint(streak))}\n`);

  let feedback = '';
  if (opts.llm) {
    const provider = detectProvider(io.env, opts.llm);
    if (!provider) throw new UsageError('--llm needs ANTHROPIC_API_KEY, OPENAI_API_KEY or OLLAMA_HOST in the environment');
    const prompt = buildPrompt(p, r, why);
    const t = describeTarget(provider, io.env, opts.llmModel);
    if (!t.model) throw new UsageError(`Set ${provider === 'openai' ? 'OPENAI_MODEL' : 'OLLAMA_MODEL'} or pass --llm-model for the ${provider} provider`);
    io.stderr(`Sending ${prompt.length} characters (the puzzle, the answer and your reasoning) to ${t.host} (${t.model}).`);
    try {
      feedback = await commentary(prompt, { provider, model: opts.llmModel, env: io.env });
    } catch (e) {
      io.stderr(`LLM feedback skipped: ${/** @type {Error} */ (e).message}`);
    }
  }

  if (format === 'json') {
    io.stdout(JSON.stringify({ date: key, page: pageNumber(key), id: p.id, type: p.type, result: r, answer: p.answer, reasoning: cov, streak, share, feedback: feedback || undefined }, null, 2));
  } else if (format === 'md') {
    const right = p.type === 'estimate' ? formatValue(p.answer, /** @type {string} */ (p.unit), p.step) : 'ABCD'[p.answer];
    io.stdout([`## Page ${pageNumber(key)}, ${longDate(key)}: ${p.title}`, '', `**${p.prompt}**`, '', `- Result: **${r.outcome}** (${r.points} points), answer ${right}`,
      `- Reasoning covered ${cov.covered.length} of ${p.keyIdeas.length} key ideas`, '', p.explanation, '', `> ${p.takeaway}`, '', '```text', share, '```', ...(feedback ? ['', feedback] : [])].join('\n'));
  } else {
    if (demo || opts.answer) io.stdout(renderPage(p, key, { color }));
    io.stdout(renderResult(p, r, cov, { color, share }));
    if (feedback) io.stdout(`  ${c.bold('Coaching (LLM, does not change the score)')}\n${feedback.split('\n').map((l) => `  ${l}`).join('\n')}\n`);
  }
  if (opts.badge) {
    const b = badge(streak);
    io.stdout(`${b.url}\n${b.markdown}`);
  }
  return 0;
}
