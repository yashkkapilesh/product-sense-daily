import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderCard, cardHeadline, mockTree, mockSvg, toSvgString, badge, badgeEndpoint, scoreAnswer } from '../src/index.js';
import { fitText, ellipsize } from '../src/render/theme.js';
import { renderPage, renderResult, clean } from '../src/render/terminal.js';
import { esc } from '../src/render/escape.js';
import { buildHtml, stripModule, topLevelNames, puzzlesJs } from '../src/node/build.js';
import { loadPuzzles } from '../src/node/puzzles.js';
import { createWebServer, safePath } from '../src/node/serve.js';
import { buildPrompt, commentary, checkEndpoint } from '../src/node/llm.js';
import { main } from '../src/node/cli.js';

const { puzzles } = loadPuzzles();
const P = (id) => puzzles.find((p) => p.id === id);
const h = { '2026-12-04': { id: 'x', outcome: 'hit', points: 3, onDay: true }, '2026-12-05': { id: 'x', outcome: 'hit', points: 3, onDay: true } };
const tmp = () => mkdtempSync(join(tmpdir(), 'psd-'));

// ---------- card ----------
test('card is a full-size 1200x630 SVG with a full-bleed field and the lockup', () => {
  const p = P('annual-default');
  const svg = renderCard({ key: '2026-12-05', puzzle: p, result: scoreAnswer(p, 1), history: h });
  assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="1200" height="630" viewBox="0 0 1200 630"/);
  assert.match(svg, /<rect width="1200" height="630" fill="#E63946"\/>/);
  assert.ok(svg.includes('Called the winner on page 5'));
  assert.ok(svg.includes('github.com/yashkkapilesh/product-sense-daily'));
  assert.ok(svg.includes('@font-face'));
  assert.ok(!/Yearly selected/.test(svg), 'the card must not give the answer away');
});

test('card escapes puzzle text', () => {
  const p = { ...P('annual-default'), prompt: '<script>alert(1)</script> & "x"' };
  const svg = renderCard({ key: '2026-12-05', puzzle: p, result: null, history: {} });
  assert.ok(!svg.includes('<script>'));
  assert.ok(svg.includes('&lt;script&gt;'));
});

test('card headlines cover every outcome and the unanswered page', () => {
  const p = P('trial-funnel');
  assert.equal(cardHeadline(p, null, 3), 'Page 3 is open. One puzzle, one answer.');
  assert.match(cardHeadline(p, { outcome: 'near' }, 3), /whisker/);
  assert.match(cardHeadline(p, { outcome: 'miss' }, 3), /got away/);
  assert.equal(cardHeadline(P('yes-no-delete'), { outcome: 'hit' }, 1), 'Spotted the flaw on page 1');
});

test('headline fitting shrinks then truncates within the width', () => {
  const short = fitText('Called the winner on page 5', { maxWidth: 588, maxSize: 60, minSize: 40, maxLines: 2 });
  assert.equal(short.size, 60);
  const long = fitText('word '.repeat(80), { maxWidth: 588, maxSize: 60, minSize: 40, maxLines: 2 });
  assert.equal(long.truncated, true);
  assert.ok(long.lines[1].endsWith('…'));
  assert.ok(ellipsize('x'.repeat(200), 100, 20).endsWith('…'));
});

// ---------- mocks ----------
test('every bundled mock serialises to well-formed SVG', () => {
  for (const p of puzzles) {
    for (const m of [p.mock, ...(p.variants ?? []).map((v) => v.mock)].filter(Boolean)) {
      const svg = mockSvg(m);
      assert.match(svg, /^<svg /, p.id);
      assert.equal((svg.match(/<svg/g) ?? []).length, 1);
    }
  }
});

test('mock text is escaped and markers are drawn last (on top)', () => {
  const m = { frame: 'phone', w: 240, h: 420, elements: [{ t: 'marker', text: 'A', x: 10, y: 10 }, { t: 'text', x: 10, y: 50, text: '<b onload=x>"&' }] };
  const svg = mockSvg(m);
  assert.ok(svg.includes('&lt;b onload=x&gt;&quot;&amp;'));
  const tree = mockTree(m);
  assert.equal(tree.c.at(-1).text, 'A');
});

test('toSvgString refuses unsafe tag and attribute names', () => {
  assert.throws(() => toSvgString({ tag: 'img src=x', a: {} }));
  assert.throws(() => toSvgString({ tag: 'g', a: { 'on load': 'x' } }));
});

// ---------- terminal ----------
test('terminal page and result fit 80 columns and strip control characters', () => {
  const p = P('trial-funnel');
  const page = renderPage(p, '2026-12-03');
  const res = renderResult(p, scoreAnswer(p, 380), { covered: ['a'], missed: ['b'], words: 4 }, { share: 'x' });
  for (const l of `${page}\n${res}`.split('\n')) assert.ok([...l].length <= 80, l);
  assert.match(res, /too\s+high/);
  assert.equal(clean('a\u001b[31mb'), 'a[31mb');
});

// ---------- badge ----------
test('badge URL and endpoint', () => {
  const b = badge(6);
  assert.equal(b.url, 'https://img.shields.io/badge/product%20sense-6--day%20streak-E63946');
  assert.deepEqual(badgeEndpoint(1), { schemaVersion: 1, label: 'product sense', message: '1-day streak', color: 'E63946' });
});

// ---------- build ----------
test('stripModule removes imports and export keywords only', () => {
  const out = stripModule("import { a } from './a.js';\nexport const B = 1;\nexport function f() { return 'export const'; }", 'x.js');
  assert.equal(out, "\nconst B = 1;\nfunction f() { return 'export const'; }");
  assert.throws(() => stripModule("export * from './a.js';", 'x.js'));
  assert.deepEqual(topLevelNames(out), ['B', 'f']);
});

test('puzzle data cannot close the script tag', () => {
  const js = puzzlesJs([{ t: '</script><script>alert(1)</script>' }]);
  assert.ok(!js.includes('</script'));
});

test('the built page is self-contained, compiles, and has a strict CSP', () => {
  const html = buildHtml(puzzles);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'/);
  assert.ok(!/<script[^>]+src=|<link[^>]+stylesheet|https?:\/\/(?!github\.com|img\.shields|www\.w3\.org)[a-z]/i.test(html.replace(/github\.com\/yashkkapilesh[^"<\s]*/g, '')));
  const js = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  assert.doesNotThrow(() => new Script(js));
  assert.equal((html.match(/<\/script>/g) ?? []).length, 1);
  assert.ok(html.includes('font/woff2;base64,'));
  assert.ok(html.includes('"annual-default"'));
});

// ---------- server ----------
test('safePath blocks traversal, including URL-encoded forms', () => {
  const root = tmp();
  assert.equal(safePath(root, '/'), join(root, 'index.html'));
  assert.equal(safePath(root, '/../etc/passwd'), join(root, 'etc/passwd'));
  assert.equal(safePath(root, '/..%2f..%2fetc%2fpasswd'), null);
  assert.equal(safePath(root, '/%2e%2e/%2e%2e/secret'), join(root, 'secret'));
  assert.equal(safePath(root, '/a/..%5c..%5cx'), null);
  assert.equal(safePath(root, '/%00'), null);
  assert.equal(safePath(root, '/%E0%A4%A'), null);
});

test('web server serves the site and refuses everything outside it', async () => {
  const base = tmp();
  const root = join(base, 'site');
  mkdirSync(root);
  writeFileSync(join(root, 'index.html'), '<!doctype html>ok');
  writeFileSync(join(base, 'secret.html'), 'secret');
  const server = createWebServer(root);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const get = async (path, method = 'GET') => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { method });
    return { status: res.status, body: await res.text(), csp: res.headers.get('content-security-policy') };
  };
  try {
    const ok = await get('/');
    assert.equal(ok.status, 200);
    assert.match(ok.csp, /default-src 'none'/);
    assert.equal((await get('/..%2fsecret.html')).status, 404);
    assert.equal((await get('/%2e%2e/secret.html')).status, 404);
    assert.equal((await get('/nope.html')).status, 404);
    assert.equal((await get('/', 'POST')).status, 405);
  } finally {
    server.close();
    rmSync(base, { recursive: true, force: true });
  }
});

// ---------- LLM (recorded fixture, no network) ----------
test('LLM prompt holds the puzzle, answer and reasoning, and nothing else', () => {
  const p = P('annual-default');
  const prompt = buildPrompt(p, scoreAnswer(p, 0), 'I think monthly is simpler');
  assert.ok(prompt.includes('Their answer: A'));
  assert.ok(prompt.includes('Right answer: B'));
  assert.ok(prompt.includes('Their reasoning: I think monthly is simpler'));
});

test('LLM client calls Anthropic over HTTPS with the key from env and refuses plain http', async () => {
  let seen;
  const fetchImpl = async (url, init) => {
    seen = { url: String(url), headers: init.headers, body: JSON.parse(init.body) };
    return { ok: true, json: async () => ({ content: [{ type: 'text', text: 'Good call on defaults.' }] }) };
  };
  const out = await commentary('prompt', { provider: 'anthropic', env: { ANTHROPIC_API_KEY: 'test-key' }, fetchImpl });
  assert.equal(out, 'Good call on defaults.');
  assert.equal(seen.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(seen.headers['x-api-key'], 'test-key');
  assert.throws(() => checkEndpoint('http://example.com/v1'));
  assert.doesNotThrow(() => checkEndpoint('http://localhost:11434'));
});

// ---------- CLI ----------
async function run(args, env = {}) {
  const out = [];
  const err = [];
  const code = await main(args, { stdout: (s) => out.push(s), stderr: (s) => err.push(s), env: { NO_COLOR: '1', ...env }, isTTY: false, now: new Date(2026, 11, 5, 9) });
  return { code, out: out.join('\n'), err: err.join('\n') };
}

test('cli demo is keyless and deterministic', async () => {
  const a = await run(['demo']);
  const b = await run(['demo']);
  assert.equal(a.code, 0);
  assert.equal(a.out, b.out);
  assert.match(a.out, /Hit {2}3 points/);
  assert.match(a.out, /5-day streak/);
});

test('cli today shows the page without the answer; json hides the solution', async () => {
  const t = await run([]);
  assert.match(t.out, /Page 5, Saturday 5 December 2026/);
  assert.ok(!t.out.includes('B won'));
  const j = JSON.parse((await run(['--format', 'json'])).out);
  assert.equal(j.puzzle.id, 'annual-default');
  assert.equal(j.puzzle.answer, undefined);
  assert.equal(j.puzzle.explanation, undefined);
});

test('cli answers, records history once and writes a card', async () => {
  const dir = tmp();
  const hist = join(dir, 'h.json');
  const card = join(dir, 'c.svg');
  const r = await run(['--date', '2026-12-03', '--answer', '340', '--history', hist, '--card', card, '--format', 'json']);
  const j = JSON.parse(r.out);
  assert.equal(j.result.outcome, 'hit');
  const saved = JSON.parse(readFileSync(hist, 'utf8'));
  assert.equal(saved['2026-12-03'].onDay, false);
  assert.match(readFileSync(card, 'utf8'), /Inside the range on page 3/);
  await run(['--date', '2026-12-03', '--answer', '10', '--history', hist]);
  assert.equal(JSON.parse(readFileSync(hist, 'utf8'))['2026-12-03'].outcome, 'hit');
});

test('cli validate passes the bundled set and fails a broken folder', async () => {
  assert.equal((await run(['validate'])).code, 0);
  const dir = tmp();
  writeFileSync(join(dir, '01-bad.json'), '{"id":"Bad"}');
  writeFileSync(join(dir, '02-broken.json'), '{not json');
  const r = await run(['validate', dir]);
  assert.equal(r.code, 1);
  assert.match(r.err, /01-bad.json\.id/);
  assert.match(r.err, /02-broken.json: not valid JSON/);
});

test('cli build writes index.html', async () => {
  const dir = tmp();
  const r = await run(['build', '--out', dir]);
  assert.equal(r.code, 0);
  assert.match(readFileSync(join(dir, 'index.html'), 'utf8'), /^<!DOCTYPE html>/);
});

test('cli usage errors exit 2', async () => {
  assert.equal((await run(['--nope'])).code, 2);
  assert.equal((await run(['--date', '2026-02-30'])).code, 2);
  assert.equal((await run(['--answer', 'Z'])).code, 2);
  assert.equal((await run(['--answer', 'A', '--llm'])).code, 2);
  assert.equal((await run(['list', '--days', '0'])).code, 2);
});

test('cli list and stats', async () => {
  const l = JSON.parse((await run(['list', '--date', '2026-12-01', '--days', '3', '--format', 'json'])).out);
  assert.deepEqual(l.map((x) => x.page), [1, 2, 3]);
  const dir = tmp();
  writeFileSync(join(dir, 'h.json'), JSON.stringify(h));
  const s = JSON.parse((await run(['stats', '--history', join(dir, 'h.json'), '--format', 'json'])).out);
  assert.equal(s.streak, 2);
});

test('esc covers the five XML specials', () => {
  assert.equal(esc(`<&>"'`), '&lt;&amp;&gt;&quot;&#39;');
});
