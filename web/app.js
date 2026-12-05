// Product Sense Daily web app. Runs inside the build's single IIFE, after the engine modules,
// so engine functions (puzzleFor, scoreAnswer, renderCard...) and PUZZLES are in scope.
// DOM is built with createElement/textContent only; no HTML strings.
/* global PUZZLES, puzzleFor, pageNumber, localKey, isDateKey, addDays, dateParts, longDate, shortDate, TYPE_LABEL, scoreAnswer, parseAnswer, reasoningCoverage, formatValue, snap, normaliseHistory, record, currentStreak, bestStreak, stats, shareText, mockTree, renderCard, badge, resultPhrase, MOCK_CSS, EPOCH */

const STORE = 'psd.history.v1';
const THEME = 'psd.theme';
const SVGNS = 'http://www.w3.org/2000/svg';
const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** @returns {import('../src/streak.js').History} */
function loadHistory() {
  try {
    return normaliseHistory(JSON.parse(localStorage.getItem(STORE) || '{}'));
  } catch {
    return {};
  }
}
function saveHistory(/** @type {any} */ h) {
  try {
    localStorage.setItem(STORE, JSON.stringify(h));
  } catch {
    /* storage full or blocked: the game still works for this visit */
  }
}

/**
 * @param {string} tag
 * @param {string} [cls]
 * @param {string} [text]
 */
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Build DOM from the engine's SVG node tree. */
function svgFrom(/** @type {any} */ node) {
  const e = document.createElementNS(SVGNS, node.tag);
  for (const [k, v] of Object.entries(node.a)) e.setAttribute(k, String(v));
  if (node.text !== undefined) e.textContent = node.text;
  else for (const c of node.c ?? []) e.appendChild(svgFrom(c));
  return e;
}

/** Small day mark (hit/near/miss/none) as SVG. */
function dayMark(/** @type {string|null} */ o, size = 16) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 16 16');
  s.setAttribute('class', 'dmark');
  s.setAttribute('width', String(size));
  s.setAttribute('height', String(size));
  s.setAttribute('aria-hidden', 'true');
  const add = (/** @type {string} */ tag, /** @type {Record<string,string>} */ a) => {
    const c = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(a)) c.setAttribute(k, v);
    s.appendChild(c);
  };
  if (o === 'hit') add('rect', { x: '1', y: '1', width: '14', height: '14', fill: '#111' });
  else if (o === 'near') {
    add('rect', { x: '2', y: '2', width: '12', height: '12', fill: 'none', stroke: '#111', 'stroke-width': '2', class: 'o' });
    add('path', { d: 'M1 15L15 1V15Z', fill: '#111' });
  } else if (o === 'miss') add('rect', { x: '2', y: '2', width: '12', height: '12', fill: 'none', stroke: '#111', 'stroke-width': '2', class: 'o' });
  else add('circle', { cx: '8', cy: '8', r: '2', fill: '#8a8a8a' });
  return s;
}
const OUTCOME_LABEL = { hit: 'hit', near: 'close', miss: 'miss' };

// ---------- state ----------
const todayKey = localKey(new Date());
const params = new URLSearchParams(location.search);
let key = todayKey;
let notice = '';
const asked = params.get('date');
if (asked && isDateKey(asked)) {
  if (asked > todayKey) notice = `The page for ${longDate(asked)} is not out yet. Here is today's.`;
  else if (pageNumber(asked) < 1) notice = `The calendar starts on ${longDate(EPOCH)}. Here is today's page.`;
  else key = asked;
}
const onDay = key === todayKey;
const puzzle = puzzleFor(key, PUZZLES);
let history = loadHistory();

function applyTheme() {
  let t = document.documentElement.getAttribute('data-theme');
  try {
    const saved = localStorage.getItem(THEME);
    if (saved === 'dark' || saved === 'light') t = saved;
  } catch {
    // Blocked storage must not prevent the puzzle from starting or theme switching.
  }
  if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t);
  const dark = t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  $('theme').textContent = dark ? 'Light' : 'Dark';
}

// ---------- header ----------
function renderHeader() {
  const d = dateParts(key);
  $('sMonth').textContent = `${d.monthName} ${d.year}`;
  $('sDow').textContent = d.weekday;
  $('sNum').textContent = String(d.day);
  $('sPage').textContent = `${d.monthShort} ${d.year}, page ${pageNumber(key)}`;
  $('dateline').textContent = `${longDate(key)}, page ${pageNumber(key)} of the daily calendar`;
  const st = stats(history);
  $('fStreak').textContent = String(currentStreak(history, todayKey));
  $('fBest').textContent = String(bestStreak(history));
  $('fPlayed').textContent = String(st.played);
  $('fRate').textContent = st.played ? `${Math.round(st.hitRate * 100)}%` : '-';
  const list = $('stubs');
  list.replaceChildren();
  // The six days before today plus today, so the strip always ends at today.
  for (let i = 6; i >= 0; i -= 1) {
    const k = addDays(todayKey, -i);
    const e = history[k];
    const li = el('li', 'stub');
    const playable = pageNumber(k) >= 1;
    const a = el(playable ? 'a' : 'span');
    if (playable) a.setAttribute('href', k === todayKey ? '?' : `?date=${k}`);
    if (k === key) a.setAttribute('aria-current', 'page');
    const p = dateParts(k);
    a.appendChild(el('span', '', String(p.day)));
    a.appendChild(dayMark(e ? e.outcome : null));
    a.appendChild(el('small', '', k === todayKey ? 'today' : p.weekdayShort));
    a.setAttribute('aria-label', `${shortDate(k)}: ${e ? OUTCOME_LABEL[e.outcome] : playable ? 'not played' : 'before launch'}${k === key ? ', showing' : ''}`);
    if (!playable) a.setAttribute('style', 'opacity:.55;display:flex;flex-direction:column;align-items:center;gap:6px;min-height:76px;padding:8px 0 16px;background:#fff;color:#111;font-weight:700');
    li.appendChild(a);
    list.appendChild(li);
  }
}

// ---------- puzzle ----------
function renderPuzzle() {
  const n = $('notice');
  if (notice) {
    n.textContent = notice;
    n.hidden = false;
  } else if (!onDay) {
    n.replaceChildren(el('span', '', `Practice page from ${longDate(key)}. It does not count towards your streak. `));
    const a = el('a', '', "Go to today's page");
    a.setAttribute('href', '?');
    n.appendChild(a);
    n.hidden = false;
  }
  const kind = $('kind');
  kind.replaceChildren(el('b', '', TYPE_LABEL[puzzle.type]), document.createTextNode(`  ${puzzle.title}, difficulty ${puzzle.difficulty} of 3`));
  $('prompt').textContent = puzzle.prompt;
  $('context').textContent = puzzle.context;
  const pic = $('picture');
  pic.replaceChildren();
  const choices = /** @type {HTMLFieldSetElement} */ ($('choices'));
  if (puzzle.type === 'variant') {
    const pair = el('div', 'pair');
    for (const v of puzzle.variants) {
      const f = el('figure');
      const cap = el('figcaption');
      cap.append(el('b', '', v.label), el('span', '', v.name));
      f.appendChild(cap);
      if (v.mock) f.appendChild(svgFrom(mockTree(v.mock, { label: `Variant ${v.label}: ${v.mock.title || v.name}` })));
      pair.appendChild(f);
    }
    pic.appendChild(pair);
    const m = el('p', 'hint', `Decided by: ${puzzle.metric}`);
    m.style.marginTop = '12px';
    pic.appendChild(m);
    $('legend').textContent = 'Which one won?';
    puzzle.variants.forEach((/** @type {any} */ v, /** @type {number} */ i) => choices.appendChild(choice(i, v.label, v.name, v.detail)));
  } else if (puzzle.type === 'flaw') {
    const box = el('div', `solo ${puzzle.mock.frame}`);
    box.appendChild(svgFrom(mockTree(puzzle.mock)));
    pic.appendChild(box);
    $('legend').textContent = 'Where is the flaw?';
    puzzle.options.forEach((/** @type {any} */ o, /** @type {number} */ i) => choices.appendChild(choice(i, o.label, o.text, '')));
  } else {
    const ol = el('ol', 'facts');
    for (const g of puzzle.given) ol.appendChild(el('li', '', g));
    pic.appendChild(ol);
    const r = el('div', 'ruler');
    r.id = 'ruler';
    pic.appendChild(r);
    choices.hidden = true;
    $('estimate').hidden = false;
    const slider = /** @type {HTMLInputElement} */ ($('slider'));
    const guess = /** @type {HTMLInputElement} */ ($('guess'));
    slider.min = String(puzzle.min);
    slider.max = String(puzzle.max);
    slider.step = String(puzzle.step);
    const mid = snap((puzzle.min + puzzle.max) / 2, puzzle.step);
    slider.value = String(mid);
    $('unit').textContent = puzzle.unit === '$' ? 'dollars' : puzzle.unit;
    $('range').textContent = `Between ${formatValue(puzzle.min, puzzle.unit, puzzle.step)} and ${formatValue(puzzle.max, puzzle.unit, puzzle.step)}. Type a number or drag. A hit is within ${formatValue(puzzle.tolerance, puzzle.unit, puzzle.step)}; twice that is close.`;
    slider.addEventListener('input', () => {
      guess.value = slider.value;
      drawRuler(Number(slider.value), null);
    });
    guess.addEventListener('input', () => {
      const v = parseAnswer(puzzle, guess.value);
      if (v !== null) {
        slider.value = String(v);
        drawRuler(v, null);
      }
    });
    drawRuler(null, null);
  }
}

function choice(/** @type {number} */ i, /** @type {string} */ letter, /** @type {string} */ title, /** @type {string} */ detail) {
  const lab = el('label', 'choice');
  lab.dataset.i = String(i);
  const input = /** @type {HTMLInputElement} */ (el('input'));
  input.type = 'radio';
  input.name = 'choice';
  input.value = String(i);
  lab.appendChild(input);
  lab.appendChild(el('span', 'letter', letter));
  const ct = el('span', 'ct');
  ct.appendChild(el('b', '', title));
  if (detail) ct.appendChild(el('span', '', detail));
  lab.appendChild(ct);
  return lab;
}

/** The ruler for estimates: the range, the hit and close bands (after answering), your mark and the truth. */
function drawRuler(/** @type {number|null} */ you, /** @type {number|null} */ truth) {
  const host = document.getElementById('ruler');
  if (!host) return;
  const W = 600;
  const x = (/** @type {number} */ v) => 10 + ((v - puzzle.min) / (puzzle.max - puzzle.min)) * (W - 20);
  const nodes = [];
  const n = (/** @type {string} */ tag, /** @type {any} */ a, /** @type {string} */ [text] = []) => (text === undefined ? { tag, a } : { tag, a, text });
  if (truth !== null) {
    const t = puzzle.tolerance;
    nodes.push(n('rect', { class: 'band-z', x: x(Math.max(puzzle.min, truth - 2 * t)), y: 24, width: Math.max(2, x(Math.min(puzzle.max, truth + 2 * t)) - x(Math.max(puzzle.min, truth - 2 * t))), height: 28 }));
    nodes.push(n('rect', { class: 'band-h', x: x(Math.max(puzzle.min, truth - t)), y: 24, width: Math.max(2, x(Math.min(puzzle.max, truth + t)) - x(Math.max(puzzle.min, truth - t))), height: 28 }));
  }
  nodes.push(n('line', { class: 'ax', x1: 10, y1: 52, x2: W - 10, y2: 52 }));
  for (let i = 0; i <= 10; i += 1) nodes.push(n('line', { class: 'tk', x1: 10 + i * (W - 20) / 10, y1: i % 5 ? 46 : 40, x2: 10 + i * (W - 20) / 10, y2: 52 }));
  nodes.push(n('text', { x: 10, y: 74 }, [formatValue(puzzle.min, puzzle.unit, puzzle.step)]));
  nodes.push(n('text', { x: W - 10, y: 74, 'text-anchor': 'end' }, [formatValue(puzzle.max, puzzle.unit, puzzle.step)]));
  if (truth !== null) {
    nodes.push(n('line', { class: 'truth', x1: x(truth), y1: 16, x2: x(truth), y2: 60 }));
    nodes.push(n('text', { class: 'truth-l', x: x(truth), y: 96, 'text-anchor': anchorFor(x(truth), W) }, [`Answer ${formatValue(truth, puzzle.unit, puzzle.step)}`]));
  }
  if (you !== null) {
    nodes.push(n('path', { class: 'you', d: `M${x(you)} 52l-8 -14h16z` }));
    nodes.push(n('text', { class: 'you-l', x: x(you), y: 12, 'text-anchor': anchorFor(x(you), W) }, [`You ${formatValue(you, puzzle.unit, puzzle.step)}`]));
  }
  const svg = svgFrom({ tag: 'svg', a: { viewBox: `0 -4 ${W} 108`, role: 'img', 'aria-label': you === null ? 'The answer range' : `Your estimate on the range${truth !== null ? ' and the answer' : ''}` }, c: nodes });
  host.replaceChildren(svg);
}
const anchorFor = (/** @type {number} */ px, /** @type {number} */ W) => (px < 70 ? 'start' : px > W - 70 ? 'end' : 'middle');

// ---------- answering ----------
function currentAnswer() {
  if (puzzle.type === 'estimate') return parseAnswer(puzzle, /** @type {HTMLInputElement} */ ($('guess')).value);
  const c = /** @type {HTMLInputElement|null} */ (document.querySelector('input[name=choice]:checked'));
  return c ? Number(c.value) : null;
}

function submit(/** @type {Event} */ ev) {
  ev.preventDefault();
  if (history[key]) return;
  const err = $('error');
  const a = currentAnswer();
  if (a === null) {
    err.textContent = puzzle.type === 'estimate' ? 'Type a number first (for example 340, 5.5 or 14k).' : 'Pick one option first.';
    err.hidden = false;
    return;
  }
  if (puzzle.type === 'estimate' && (a < puzzle.min || a > puzzle.max)) {
    err.textContent = `Keep it between ${formatValue(puzzle.min, puzzle.unit, puzzle.step)} and ${formatValue(puzzle.max, puzzle.unit, puzzle.step)}.`;
    err.hidden = false;
    return;
  }
  err.hidden = true;
  const r = scoreAnswer(puzzle, a);
  const why = /** @type {HTMLTextAreaElement} */ ($('why')).value.slice(0, 2000);
  history = record(history, key, { id: puzzle.id, outcome: r.outcome, points: r.points, choice: r.choice, guess: r.guess, onDay });
  saveHistory(history);
  try {
    sessionStorage.setItem(`psd.why.${key}`, why);
  } catch {
    /* ignore */
  }
  renderHeader();
  reveal(true);
}

function reveal(/** @type {boolean} */ fresh) {
  const e = history[key];
  if (!e) return;
  const a = puzzle.type === 'estimate' ? e.guess : e.choice;
  /** @type {any} */
  let r = { outcome: e.outcome, points: e.points, choice: null, guess: null, off: null };
  // Entries imported without the answer itself still reveal the solution.
  if (a !== null && a !== undefined) {
    try {
      r = scoreAnswer(puzzle, a);
    } catch {
      /* keep the stored outcome */
    }
  }
  const known = puzzle.type === 'estimate' ? r.guess !== null : r.choice !== null;
  // Lock the form in its answered state.
  const choices = /** @type {HTMLFieldSetElement} */ ($('choices'));
  choices.disabled = true;
  /** @type {HTMLButtonElement} */ ($('lock')).disabled = true;
  $('lock').textContent = 'Answer locked in';
  const why = /** @type {HTMLTextAreaElement} */ ($('why'));
  let stored = '';
  try {
    stored = sessionStorage.getItem(`psd.why.${key}`) || '';
  } catch {
    /* ignore */
  }
  if (!fresh) why.value = stored;
  why.disabled = true;
  if (puzzle.type === 'estimate') {
    /** @type {HTMLInputElement} */ ($('guess')).value = known ? String(r.guess) : '';
    /** @type {HTMLInputElement} */ ($('guess')).disabled = true;
    if (known) /** @type {HTMLInputElement} */ ($('slider')).value = String(r.guess);
    /** @type {HTMLInputElement} */ ($('slider')).disabled = true;
    drawRuler(known ? r.guess : null, puzzle.answer);
  } else {
    for (const lab of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.choice'))) {
      const i = Number(lab.dataset.i);
      const input = /** @type {HTMLInputElement} */ (lab.querySelector('input'));
      input.checked = i === r.choice;
      if (i === puzzle.answer) {
        lab.classList.add('right');
        lab.appendChild(el('span', 'tag', i === r.choice ? 'Your pick, right' : 'Right answer'));
      } else if (i === r.choice) {
        lab.classList.add('wrong');
        lab.appendChild(el('span', 'tag', 'Your pick'));
      }
    }
  }
  const section = $('reveal');
  section.hidden = false;
  $('vMark').replaceChildren(dayMark(r.outcome, 56));
  const verdicts = {
    hit: { variant: 'You called the winner.', flaw: 'You spotted it.', estimate: 'Inside the range.' },
    near: { estimate: 'Close. Just outside the range.' },
    miss: { variant: 'Not this time.', flaw: 'Not this time.', estimate: 'Outside the range.' },
  };
  $('verdict').textContent = /** @type {any} */ (verdicts)[r.outcome][puzzle.type];
  let line;
  if (!known) {
    const ans = puzzle.type === 'estimate' ? formatValue(puzzle.answer, puzzle.unit, puzzle.step) : 'ABCD'[puzzle.answer];
    line = `The answer is ${ans}. This page was recorded without your answer.`;
  } else if (puzzle.type === 'estimate') {
    const off = /** @type {number} */ (r.off);
    line = `You said ${formatValue(/** @type {number} */ (r.guess), puzzle.unit, puzzle.step)}. The answer is ${formatValue(puzzle.answer, puzzle.unit, puzzle.step)}${off === 0 ? ', exactly.' : `, so you were ${formatValue(Math.abs(off), puzzle.unit, puzzle.step)} ${off > 0 ? 'high' : 'low'}.`} ${r.points} ${r.points === 1 ? 'point' : 'points'}.`;
  } else {
    const items = puzzle.type === 'variant' ? puzzle.variants.map((/** @type {any} */ v) => `${v.label}, ${v.name}`) : puzzle.options.map((/** @type {any} */ o) => `${o.label}, ${o.text.toLowerCase()}`);
    line = r.outcome === 'hit' ? `${items[puzzle.answer]}. ${r.points} points.` : `The answer is ${items[puzzle.answer]}. You picked ${items[/** @type {number} */ (r.choice)]}.`;
  }
  $('vline').textContent = line;
  $('explanation').textContent = puzzle.explanation;
  $('takeaway').textContent = puzzle.takeaway;
  const cov = reasoningCoverage(puzzle, why.value);
  const ideas = $('ideas');
  ideas.replaceChildren();
  for (const k of puzzle.keyIdeas) {
    const hit = cov.covered.includes(k.idea);
    const li = el('li', hit ? 'hit' : 'miss');
    li.append(el('span', 'st', hit ? 'Covered' : cov.words ? 'Missed' : 'Key idea'), el('span', '', k.idea));
    ideas.appendChild(li);
  }
  $('ideasNote').textContent = cov.words
    ? `You covered ${cov.covered.length} of ${puzzle.keyIdeas.length} key ideas. This is feedback on the argument; it does not change your points.`
    : 'Write a line of reasoning next time and it will be checked against these ideas.';
  $('shareText').textContent = shareText({ puzzle, key, result: r, history });
  /** @type {HTMLTextAreaElement} */ ($('shareText')).value = shareText({ puzzle, key, result: r, history });
  const nextKey = addDays(todayKey, 1);
  $('next').textContent = onDay ? `Next page: ${longDate(nextKey)}. Past pages are open from the stubs at the top as practice.` : 'Practice pages are scored but never change your streak.';
  if (fresh) section.focus({ preventScroll: false });
}

async function copyText(/** @type {string} */ text, /** @type {string} */ done) {
  const toast = $('toast');
  try {
    await navigator.clipboard.writeText(text);
    toast.textContent = done;
  } catch {
    const ta = /** @type {HTMLTextAreaElement} */ ($('shareText'));
    ta.focus();
    ta.select();
    toast.textContent = 'Selected. Press Ctrl+C or Cmd+C to copy.';
  }
}

function downloadCard() {
  const e = history[key];
  const a = e ? (puzzle.type === 'estimate' ? e.guess : e.choice) : null;
  const r = e ? (a !== null && a !== undefined ? scoreAnswer(puzzle, a) : { outcome: e.outcome, points: e.points, choice: null, guess: null, off: null }) : null;
  const svg = renderCard({ key, puzzle, result: r, history });
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `product-sense-daily-${key}.svg`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('toast').textContent = 'Card downloaded (SVG, 1200 x 630).';
}

function init() {
  applyTheme();
  renderHeader();
  renderPuzzle();
  $('form').addEventListener('submit', submit);
  $('theme').addEventListener('click', () => {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark' || (!document.documentElement.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
    try {
      localStorage.setItem(THEME, dark ? 'light' : 'dark');
    } catch {
      /* ignore */
    }
    document.documentElement.setAttribute('data-theme', dark ? 'light' : 'dark');
    applyTheme();
  });
  $('copy').addEventListener('click', () => copyText(/** @type {HTMLTextAreaElement} */ ($('shareText')).value, 'Copied. Paste it anywhere.'));
  $('badge').addEventListener('click', () => copyText(badge(currentStreak(history, todayKey)).markdown, 'Badge Markdown copied.'));
  $('card').addEventListener('click', downloadCard);
  $('clear').addEventListener('click', () => {
    if (!confirm('Clear every answer and your streak from this browser?')) return;
    try {
      localStorage.removeItem(STORE);
    } catch {
      /* ignore */
    }
    location.reload();
  });
  document.addEventListener('keydown', (ev) => {
    const t = /** @type {HTMLElement} */ (ev.target);
    if (ev.ctrlKey || ev.metaKey || ev.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.getAttribute('type') !== 'radio') return;
    const k = ev.key.toUpperCase();
    if (/^[A-D]$/.test(k) && puzzle.type !== 'estimate' && !history[key]) {
      const input = /** @type {HTMLInputElement|null} */ (document.querySelector(`input[name=choice][value="${k.charCodeAt(0) - 65}"]`));
      if (input) {
        input.checked = true;
        input.focus();
        ev.preventDefault();
      }
    }
  });
  if (history[key]) reveal(false);
}

init();
