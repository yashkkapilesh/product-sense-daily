// Terminal output: the day's page, and the result after answering. Fits 80 columns, respects NO_COLOR.
import { longDate } from '../dates.js';
import { pageNumber } from '../schedule.js';
import { TYPE_LABEL } from '../schema.js';
import { OUTCOME_WORD, formatValue } from '../score.js';
import { TOOL } from './theme.js';

/**
 * @param {boolean} on
 */
export function palette(on) {
  const wrap = (/** @type {string|number} */ open, /** @type {number} */ close) => (/** @type {string} */ s) => (on ? `\u001b[${open}m${s}\u001b[${close}m` : String(s));
  return { bold: wrap(1, 22), dim: wrap(2, 22), red: wrap('38;5;167', 39), gray: wrap(90, 39) };
}

/**
 * Remove terminal control sequences from puzzle-derived text.
 * @param {unknown} s
 */
export function clean(s) {
  // eslint-disable-next-line no-control-regex
  return String(s ?? '').replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, '');
}

/**
 * Word-wrap plain text.
 * @param {string} text
 * @param {number} width
 */
export function wrapText(text, width) {
  const words = clean(text).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  /** @type {string[]} */
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ([...cur].length + 1 + [...w].length <= width) cur += ` ${w}`;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

const IND = '  ';
const WIDTH = 74;
const block = (/** @type {string} */ t, pre = IND, w = WIDTH) => wrapText(t, w).map((l) => pre + l);

/**
 * The page before answering.
 * @param {import('../schema.js').Puzzle} p
 * @param {string} key
 * @param {{color?: boolean}} [o]
 */
export function renderPage(p, key, o = {}) {
  const c = palette(Boolean(o.color));
  const out = ['', `${IND}${c.bold(TOOL)}  ${c.gray(`Page ${pageNumber(key)}, ${longDate(key)}`)}`, ''];
  out.push(`${IND}${c.red(TYPE_LABEL[p.type])}  ${clean(p.title)}  ${c.gray(`difficulty ${p.difficulty} of 3`)}`);
  out.push(...block(p.prompt).map((l) => c.bold(l)), '');
  out.push(...block(p.context));
  if (p.type === 'variant') {
    out.push('', `${IND}${c.gray('Decided by:')} ${clean(p.metric)}`, '');
    for (const v of p.variants ?? []) {
      out.push(`${IND}${c.bold(v.label)}  ${c.bold(clean(v.name))}`);
      out.push(...block(v.detail, `${IND}   `, WIDTH - 3), '');
    }
  } else if (p.type === 'flaw') {
    out.push('', `${IND}${c.gray('The drawing marks four regions (open the web app to see it):')}`, '');
    for (const op of p.options ?? []) out.push(`${IND}${c.bold(op.label)}  ${clean(op.text)}`);
    out.push('');
  } else {
    out.push('');
    for (const g of p.given ?? []) out.push(...wrapText(g, WIDTH - 2).map((l, i) => `${IND}${i ? '  ' : '- '}${l}`));
    out.push('', `${IND}${c.gray(`Answer in ${p.unit === '$' ? 'dollars' : clean(p.unit)}, between ${formatValue(/** @type {number} */ (p.min), /** @type {string} */ (p.unit), p.step)} and ${formatValue(/** @type {number} */ (p.max), /** @type {string} */ (p.unit), p.step)}.`)}`, '');
  }
  return out.join('\n');
}

/**
 * The result after answering.
 * @param {import('../schema.js').Puzzle} p
 * @param {import('../score.js').Result} r
 * @param {{covered: string[], missed: string[], words: number}|null} cov
 * @param {{color?: boolean, share?: string, streak?: number}} [o]
 */
export function renderResult(p, r, cov, o = {}) {
  const c = palette(Boolean(o.color));
  const out = [];
  let line;
  if (p.type === 'estimate') {
    const unit = /** @type {string} */ (p.unit);
    const off = /** @type {number} */ (r.off);
    const dir = off === 0 ? 'spot on' : `${formatValue(Math.abs(off), unit, p.step)} ${off > 0 ? 'too high' : 'too low'}`;
    line = `You said ${formatValue(/** @type {number} */ (r.guess), unit, p.step)}; the answer is ${formatValue(p.answer, unit, p.step)} (${dir}). A hit is within ${formatValue(/** @type {number} */ (p.tolerance), unit, p.step)}.`;
  } else {
    const items = p.type === 'variant' ? (p.variants ?? []).map((v) => `${v.label}, ${v.name}`) : (p.options ?? []).map((x) => `${x.label}, ${x.text}`);
    line = r.outcome === 'hit' ? `You chose ${items[/** @type {number} */ (r.choice)]}. Right.` : `You chose ${items[/** @type {number} */ (r.choice)]}. The answer is ${items[p.answer]}.`;
  }
  out.push(`${IND}${c.red(c.bold(OUTCOME_WORD[r.outcome]))}  ${c.bold(`${r.points} ${r.points === 1 ? 'point' : 'points'}`)}`);
  out.push(...block(line), '');
  out.push(...block(p.explanation), '');
  out.push(...block(`Takeaway: ${p.takeaway}`).map((l) => c.bold(l)), '');
  if (cov && cov.words > 0) {
    out.push(`${IND}Your reasoning covered ${cov.covered.length} of ${cov.covered.length + cov.missed.length} key ideas`);
    for (const k of cov.covered) out.push(`${IND}  covered  ${clean(k)}`);
    for (const k of cov.missed) out.push(`${IND}  ${c.gray('missed ')}  ${clean(k)}`);
    out.push('');
  }
  if (o.share) {
    out.push(`${IND}${c.gray('Share')}`);
    out.push(...o.share.split('\n').map((l) => `${IND}  ${l}`), '');
  }
  return out.join('\n');
}
