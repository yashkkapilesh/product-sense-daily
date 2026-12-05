import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isDateKey, dayNumber, addDays, localKey, longDate, dateParts, EPOCH, pageNumber, puzzleIndex, puzzleFor,
  validatePuzzle, validateSet, scoreAnswer, parseAnswer, reasoningCoverage, formatValue, snap,
  normaliseHistory, record, currentStreak, bestStreak, stats, stubs, squares, shareText, GLYPH, resultPhrase,
} from '../src/index.js';
import { loadPuzzles } from '../src/node/puzzles.js';

const { puzzles } = loadPuzzles();
const byType = (t) => puzzles.find((p) => p.type === t);
const clone = (o) => JSON.parse(JSON.stringify(o));
const e = (outcome, onDay = true) => ({ id: 'x', outcome, points: { hit: 3, near: 1, miss: 0 }[outcome], onDay });

// ---------- dates and schedule ----------
test('isDateKey accepts real dates only', () => {
  assert.ok(isDateKey('2026-12-05'));
  assert.ok(isDateKey('2028-02-29'));
  assert.ok(!isDateKey('2026-02-29'));
  assert.ok(!isDateKey('2026-13-01'));
  assert.ok(!isDateKey('5 Dec 2026'));
  assert.ok(!isDateKey(20261205));
});

test('addDays crosses months, years and DST without drift', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(dayNumber(addDays('2026-12-05', 400)) - dayNumber('2026-12-05'), 400);
});

test('localKey uses the local calendar date', () => {
  assert.equal(localKey(new Date(2026, 11, 5, 23, 59)), '2026-12-05');
  assert.equal(localKey(new Date(2026, 0, 9, 0, 1)), '2026-01-09');
});

test('date display helpers', () => {
  assert.equal(longDate('2026-12-05'), 'Saturday 5 December 2026');
  assert.equal(dateParts('2026-12-01').weekdayShort, 'Tue');
});

test('page 1 is the launch day', () => {
  assert.equal(pageNumber(EPOCH), 1);
  assert.equal(pageNumber('2026-12-05'), 5);
  assert.equal(pageNumber('2026-11-30'), 0);
});

test('the schedule cycles through every puzzle and wraps in both directions', () => {
  const seen = new Set();
  for (let i = 0; i < 30; i += 1) seen.add(puzzleIndex(addDays(EPOCH, i), 30));
  assert.equal(seen.size, 30);
  assert.equal(puzzleIndex(addDays(EPOCH, 30), 30), 0);
  assert.equal(puzzleIndex(addDays(EPOCH, -1), 30), 29);
  assert.throws(() => puzzleIndex(EPOCH, 0));
});

test('everyone gets the same puzzle on the same date', () => {
  assert.equal(puzzleFor('2026-12-05', puzzles).id, puzzleFor('2026-12-05', clone(puzzles)).id);
  assert.equal(puzzleFor('2026-12-05', puzzles).id, 'annual-default');
});

// ---------- the bundled puzzle set ----------
test('the bundled set is valid: 30 puzzles, 10 of each type', () => {
  const r = validateSet(puzzles);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.counts, { variant: 10, estimate: 10, flaw: 10 });
});

test('types alternate so no type repeats on consecutive days', () => {
  for (let i = 1; i < puzzles.length; i += 1) assert.notEqual(puzzles[i].type, puzzles[i - 1].type);
});

test('every flaw option has a marker on its drawing', () => {
  for (const p of puzzles.filter((x) => x.type === 'flaw')) {
    const marks = p.mock.elements.filter((el) => el.t === 'marker').map((el) => el.text).sort();
    assert.deepEqual(marks, p.options.map((o) => o.label).sort(), p.id);
  }
});

test('every estimate answer sits on its slider step', () => {
  for (const p of puzzles.filter((x) => x.type === 'estimate')) assert.equal(snap(p.answer, p.step), p.answer, p.id);
});

test('every variant puzzle draws both variants', () => {
  for (const p of puzzles.filter((x) => x.type === 'variant')) assert.ok(p.variants.every((v) => v.mock), p.id);
});

test('right answers are spread across letters, not always the same one', () => {
  const flawAnswers = new Set(puzzles.filter((p) => p.type === 'flaw').map((p) => p.answer));
  assert.ok(flawAnswers.size >= 3);
});

test('estimate answers follow from their facts (spot checks)', () => {
  const get = (id) => puzzles.find((p) => p.id === id).answer;
  assert.equal(get('trial-funnel'), Math.round(20000 * 0.12 * 0.35 * 0.4));
  assert.equal(get('retention-curve'), Math.round(800 * 0.9 ** 5));
  assert.equal(get('ab-sample-size'), Math.round((16 * 0.1 * 0.9) / 0.0001));
  assert.equal(get('ltv-from-churn'), 60 * 0.8 * (1 / 0.04));
  assert.equal(get('support-staffing'), Math.round((50000 * 0.02 * 12) / 60 / 30 * 10) / 10);
  assert.equal(get('nps-calculation'), (180 - 100) / 400 * 100);
  assert.equal(get('cac-payback'), 900 / (75 * 0.75));
  assert.equal(get('activation-uplift'), (720 * 0.6 + 1280 * 0.1) - (600 * 0.6 + 1400 * 0.1));
  assert.equal(get('price-increase-rpv'), Math.round(((440 * 12) / (500 * 10) - 1) * 1000) / 10);
});

// ---------- validator ----------
test('validator rejects non-objects and unknown types', () => {
  assert.deepEqual(validatePuzzle(null), ['puzzle: must be a JSON object']);
  const p = clone(byType('variant'));
  p.type = 'quiz';
  assert.ok(validatePuzzle(p).some((m) => m.includes('.type')));
});

test('validator enforces text limits and id format', () => {
  const p = clone(byType('variant'));
  p.id = 'Bad ID!';
  p.prompt = 'x'.repeat(500);
  const errs = validatePuzzle(p);
  assert.ok(errs.some((m) => m.includes('.id')));
  assert.ok(errs.some((m) => m.includes('.prompt') && m.includes('limit')));
});

test('validator checks the answer index range', () => {
  const p = clone(byType('flaw'));
  p.answer = 7;
  assert.ok(validatePuzzle(p).some((m) => m.includes('.answer')));
});

test('validator catches a flaw option without a marker', () => {
  const p = clone(byType('flaw'));
  p.mock.elements = p.mock.elements.filter((el) => !(el.t === 'marker' && el.text === 'D'));
  assert.ok(validatePuzzle(p).some((m) => m.includes('no marker "D"')));
});

test('validator catches mock elements outside the drawing and unknown kinds', () => {
  const p = clone(byType('flaw'));
  p.mock.elements.push({ t: 'box', x: 200, y: 10, w: 100, h: 10 });
  p.mock.elements.push({ t: 'script', x: 1, y: 1 });
  const errs = validatePuzzle(p);
  assert.ok(errs.some((m) => m.includes('right edge')));
  assert.ok(errs.some((m) => m.includes('unknown element')));
});

test('validator checks estimate ranges and tolerance', () => {
  const p = clone(byType('estimate'));
  p.answer = p.max + 1;
  p.tolerance = 0;
  const errs = validatePuzzle(p);
  assert.ok(errs.some((m) => m.includes('.answer')));
  assert.ok(errs.some((m) => m.includes('.tolerance')));
});

test('validateSet reports duplicate ids', () => {
  const r = validateSet([byType('flaw'), clone(byType('flaw'))], ['a.json', 'b.json']);
  assert.ok(r.errors.some((m) => m.includes('also used by a.json')));
  assert.equal(validateSet([]).ok, false);
});

// ---------- scoring ----------
test('choice puzzles: right is a hit worth 3, wrong is a miss worth 0', () => {
  const p = byType('variant');
  assert.deepEqual(scoreAnswer(p, p.answer), { outcome: 'hit', points: 3, choice: p.answer, guess: null, off: null });
  assert.equal(scoreAnswer(p, p.answer === 0 ? 1 : 0).outcome, 'miss');
  assert.throws(() => scoreAnswer(p, 5));
  assert.throws(() => scoreAnswer(p, 0.5));
});

test('estimates: hit within tolerance, close within twice, miss beyond', () => {
  const p = puzzles.find((x) => x.id === 'trial-funnel');
  assert.equal(scoreAnswer(p, 336).outcome, 'hit');
  assert.equal(scoreAnswer(p, 361).outcome, 'hit');
  assert.equal(scoreAnswer(p, 362).outcome, 'near');
  assert.equal(scoreAnswer(p, 386).outcome, 'near');
  assert.equal(scoreAnswer(p, 387).outcome, 'miss');
  assert.equal(scoreAnswer(p, 300).off, -36);
});

test('estimates with decimal steps are immune to floating-point noise', () => {
  const p = puzzles.find((x) => x.id === 'support-staffing');
  assert.equal(scoreAnswer(p, 6.0).outcome, 'hit');
  assert.equal(scoreAnswer(p, 7.4).outcome, 'hit');
  assert.equal(scoreAnswer(p, 7.5).outcome, 'near');
  assert.equal(scoreAnswer(p, 0.1 + 0.2 + 6.1).guess, 6.4);
});

test('estimates are clamped to the range', () => {
  const p = puzzles.find((x) => x.id === 'trial-funnel');
  assert.equal(scoreAnswer(p, 99999).guess, 1000);
  assert.throws(() => scoreAnswer(p, Number.NaN));
});

test('parseAnswer reads letters, numbers, k, %, $ and commas', () => {
  const v = byType('variant');
  assert.equal(parseAnswer(v, 'b'), 1);
  assert.equal(parseAnswer(v, '2'), 1);
  assert.equal(parseAnswer(v, 'D'), null);
  assert.equal(parseAnswer(v, 'yes'), null);
  const est = byType('estimate');
  assert.equal(parseAnswer(est, '14k'), 14000);
  assert.equal(parseAnswer(est, '$1,200'), 1200);
  assert.equal(parseAnswer(est, '5.6%'), 5.6);
  assert.equal(parseAnswer(est, '-20'), -20);
  assert.equal(parseAnswer(est, 'lots'), null);
});

test('reasoning coverage matches key-idea terms at word starts', () => {
  const p = puzzles.find((x) => x.id === 'annual-default');
  const c = reasoningCoverage(p, 'Most people keep the DEFAULT; anchoring on the cheaper monthly number.');
  assert.deepEqual(c.covered, ['People stick with the default', 'The monthly equivalent anchors on a lower price']);
  assert.deepEqual(c.missed, ['The total billed must stay clear']);
  assert.equal(reasoningCoverage(p, '').words, 0);
  assert.equal(reasoningCoverage(p, '').covered.length, 0);
  assert.equal(reasoningCoverage(p, 'redefault').covered.length, 0);
});

test('formatValue uses the unit and step', () => {
  assert.equal(formatValue(1200, '$', 10), '$1,200');
  assert.equal(formatValue(5.6, '%', 0.1), '5.6%');
  assert.equal(formatValue(-3, 'pts', 1), '-3 pts');
  assert.equal(formatValue(14400, 'visitors', 100), '14,400 visitors');
});

// ---------- history and streaks ----------
test('normaliseHistory drops malformed and hostile entries', () => {
  const h = normaliseHistory({ '2026-12-01': e('hit'), 'not-a-date': e('hit'), '2026-12-02': { outcome: 'win' }, '2026-12-03': { outcome: 'miss', points: 99, id: '<img>'.repeat(30), onDay: 'yes' }, __proto__: { x: 1 } });
  assert.deepEqual(Object.keys(h), ['2026-12-01', '2026-12-03']);
  assert.equal(h['2026-12-03'].points, 0);
  assert.equal(h['2026-12-03'].onDay, false);
  assert.ok(h['2026-12-03'].id.length <= 48);
  assert.deepEqual(normaliseHistory('nope'), {});
  assert.deepEqual(normaliseHistory([1, 2]), {});
});

test('record keeps the first answer for a page', () => {
  const h1 = record({}, '2026-12-05', e('miss'));
  const h2 = record(h1, '2026-12-05', e('hit'));
  assert.equal(h2['2026-12-05'].outcome, 'miss');
  assert.throws(() => record({}, 'today', e('hit')));
});

test('streak counts consecutive on-day answers, misses included', () => {
  const h = { '2026-12-02': e('hit'), '2026-12-03': e('miss'), '2026-12-04': e('near'), '2026-12-05': e('hit') };
  assert.equal(currentStreak(h, '2026-12-05'), 4);
});

test('an unplayed today does not break the streak yet; a skipped day does', () => {
  const h = { '2026-12-03': e('hit'), '2026-12-04': e('hit') };
  assert.equal(currentStreak(h, '2026-12-05'), 2);
  assert.equal(currentStreak(h, '2026-12-06'), 0);
});

test('practice pages never count towards streaks', () => {
  const h = { '2026-12-03': e('hit'), '2026-12-04': e('hit', false), '2026-12-05': e('hit') };
  assert.equal(currentStreak(h, '2026-12-05'), 1);
  assert.equal(bestStreak(h), 1);
});

test('best streak finds the longest run', () => {
  const h = { '2026-11-01': e('hit'), '2026-11-02': e('hit'), '2026-11-03': e('miss'), '2026-11-10': e('hit'), '2026-12-31': e('hit'), '2027-01-01': e('hit') };
  assert.equal(bestStreak(h), 3);
  assert.equal(bestStreak({}), 0);
});

test('stats totals the history', () => {
  const s = stats({ a: e('hit'), b: e('near'), c: e('miss'), d: e('hit') });
  assert.deepEqual(s, { played: 4, hits: 2, near: 1, misses: 1, points: 7, hitRate: 0.5 });
  assert.equal(stats({}).hitRate, 0);
});

test('stubs list the days before today, oldest first', () => {
  const s = stubs({ '2026-12-04': e('near') }, '2026-12-05', 3);
  assert.deepEqual(s.map((x) => x.key), ['2026-12-02', '2026-12-03', '2026-12-04']);
  assert.deepEqual(s.map((x) => x.outcome), [null, null, 'near']);
});

// ---------- share text ----------
test('squares show one glyph per day, oldest first', () => {
  const h = { '2026-12-03': e('miss'), '2026-12-04': e('near'), '2026-12-05': e('hit') };
  assert.equal(squares(h, '2026-12-05', 4), `${GLYPH.none}${GLYPH.miss}${GLYPH.near}${GLYPH.hit}`);
});

test('share text has the page, result, squares and streak, and never the answer', () => {
  const p = puzzles.find((x) => x.id === 'annual-default');
  const r = scoreAnswer(p, 1);
  const txt = shareText({ puzzle: p, key: '2026-12-05', result: r, history: { '2026-12-04': e('hit'), '2026-12-05': e('hit') } });
  const lines = txt.split('\n');
  assert.equal(lines[0], 'Product Sense Daily, page 5 (Sat 5 Dec)');
  assert.equal(lines[1], 'Which won: called the winner');
  assert.match(lines[2], /2-day streak$/);
  assert.ok(!/yearly|monthly|\bB\b/i.test(txt));
});

test('result phrases are spoiler-free for every type and outcome', () => {
  for (const p of [byType('variant'), byType('flaw'), byType('estimate')]) {
    for (const outcome of ['hit', 'near', 'miss']) assert.ok(resultPhrase(p, { outcome }).length > 3);
  }
});
