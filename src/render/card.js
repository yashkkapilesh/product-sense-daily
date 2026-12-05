// The 1200x630 share card: a tear-off calendar page on a calendar-red field, the result as the
// headline, the streak as the hero number and the torn stubs of the last days. No answer is shown.
import { esc } from './escape.js';
import { INK, PAPER, RED, SANS, TOOL, REPO, FAMILY, fitText, balance, ellipsize, fontFaceCss } from './theme.js';
import { dateParts, addDays } from '../dates.js';
import { pageNumber } from '../schedule.js';
import { TYPE_LABEL } from '../schema.js';
import { currentStreak } from '../streak.js';

/**
 * The finding, in words, for a page.
 * @param {import('../schema.js').Puzzle} p
 * @param {import('../score.js').Result|null} r
 * @param {number} page
 */
export function cardHeadline(p, r, page) {
  if (!r) return `Page ${page} is open. One puzzle, one answer.`;
  if (r.outcome === 'hit') return { variant: `Called the winner on page ${page}`, flaw: `Spotted the flaw on page ${page}`, estimate: `Inside the range on page ${page}` }[p.type];
  if (r.outcome === 'near') return `A whisker outside the range on page ${page}`;
  return `Page ${page} got away. Back tomorrow.`;
}

/** A zig-zag bottom edge for torn paper, as path segments from right to left. */
function tornEdge(/** @type {number} */ x, /** @type {number} */ w, /** @type {number} */ y, /** @type {number} */ tooth) {
  const n = Math.max(2, Math.round(w / tooth));
  const step = w / n;
  let d = '';
  for (let i = n; i > 0; i -= 1) d += `L${(x + (i - 0.5) * step).toFixed(1)} ${y + (i % 2 ? tooth * 0.45 : -tooth * 0.15)}L${(x + (i - 1) * step).toFixed(1)} ${y}`;
  return d;
}

/**
 * Mark for one day: filled square = hit, half = close, outline = miss, nothing = not played.
 * @param {'hit'|'near'|'miss'|null} o
 * @param {number} cx
 * @param {number} cy
 * @param {number} s
 */
export function markSvg(o, cx, cy, s) {
  const x = cx - s / 2;
  const y = cy - s / 2;
  if (o === 'hit') return `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${INK}"/>`;
  if (o === 'near') return `<rect x="${x + 1.5}" y="${y + 1.5}" width="${s - 3}" height="${s - 3}" fill="none" stroke="${INK}" stroke-width="3"/><path d="M${x} ${y + s}L${x + s} ${y}L${x + s} ${y + s}Z" fill="${INK}"/>`;
  if (o === 'miss') return `<rect x="${x + 1.5}" y="${y + 1.5}" width="${s - 3}" height="${s - 3}" fill="none" stroke="${INK}" stroke-width="3"/>`;
  return `<circle cx="${cx}" cy="${cy}" r="3" fill="#8A8A8A"/>`;
}

/**
 * Render the share card.
 * @param {{key: string, puzzle: import('../schema.js').Puzzle, result: import('../score.js').Result|null, history: import('../streak.js').History}} o
 * @returns {string}
 */
export function renderCard(o) {
  const d = dateParts(o.key);
  const page = pageNumber(o.key);
  const streak = currentStreak(o.history, o.key);
  const W = 1200;
  const H = 630;
  // Calendar sheet
  const sx = 64;
  const sy = 64;
  const sw = 420;
  const sh = 456;
  const binding = `<rect x="${sx}" y="${sy}" width="${sw}" height="34" fill="${INK}"/>` +
    [0.25, 0.75].map((f) => `<rect x="${sx + sw * f - 7}" y="${sy - 14}" width="14" height="36" rx="7" fill="${PAPER}" stroke="${INK}" stroke-width="3"/>`).join('');
  const sheet = `<path d="M${sx} ${sy}H${sx + sw}V${sy + sh}${tornEdge(sx, sw, sy + sh, 22)}Z" fill="${PAPER}"/>`;
  const numSize = d.day >= 10 ? 236 : 260;
  const sheetText = [
    `<text x="${sx + sw / 2}" y="${sy + 24}" font-size="17" font-weight="700" fill="${PAPER}" text-anchor="middle">${esc(`${d.monthName} ${d.year}`)}</text>`,
    `<text x="${sx + sw / 2}" y="${sy + 96}" font-size="30" font-weight="700" fill="${INK}" text-anchor="middle">${esc(d.weekday)}</text>`,
    `<text x="${sx + sw / 2}" y="${sy + 96 + numSize * 0.86}" font-size="${numSize}" font-weight="900" fill="${RED}" text-anchor="middle" letter-spacing="-8" style="font-variant-numeric:tabular-nums">${d.day}</text>`,
    `<text x="${sx + sw / 2}" y="${sy + sh - 54}" font-size="22" font-weight="400" fill="${INK}" text-anchor="middle">${esc(ellipsize(`Page ${page}: ${TYPE_LABEL[o.puzzle.type]}`, sw - 48, 22, 400))}</text>`,
  ].join('');
  // Right column
  const rx = 548;
  const rw = W - 64 - rx;
  const headline = cardHeadline(o.puzzle, o.result, page);
  const fit = balance(headline, fitText(headline, { maxWidth: rw, maxSize: 60, minSize: 40, weight: 800, maxLines: 2 }), rw, 800);
  const lh = Math.round(fit.size * 1.05);
  const head = fit.lines.map((l, i) => `<text x="${rx}" y="${96 + fit.size * 0.8 + i * lh}" font-size="${fit.size}" font-weight="800" fill="${INK}" letter-spacing="-1">${esc(l)}</text>`).join('');
  const sub = o.puzzle.prompt;
  const subY = 96 + fit.size * 0.8 + (fit.lines.length - 1) * lh + 44;
  const subLine = `<text x="${rx}" y="${subY}" font-size="24" fill="${INK}">${esc(ellipsize(sub, rw, 24, 400))}</text>`;
  const heroY = 440;
  const streakStr = String(streak);
  const hero = `<text x="${rx - 6}" y="${heroY}" font-size="150" font-weight="900" fill="${PAPER}" letter-spacing="-6" style="font-variant-numeric:tabular-nums">${streakStr}</text>` +
    `<text x="${rx + streakStr.length * 88 + 12}" y="${heroY - 20}" font-size="28" font-weight="700" fill="${INK}">day streak</text>`;
  // Stubs: the last 7 days including today, as torn paper tabs.
  const gap = 10;
  const stubW = Math.floor((rw - 6 * gap) / 7);
  const total = 7 * stubW + 6 * gap;
  const stubX0 = rx + (rw - total);
  const stubY = 470;
  const stubs = [];
  for (let i = 6; i >= 0; i -= 1) {
    const key = addDays(o.key, -i);
    const e = o.history[key];
    const x = stubX0 + (6 - i) * (stubW + gap);
    const hgt = 82;
    stubs.push(`<path d="M${x} ${stubY}H${x + stubW}V${stubY + hgt}${tornEdge(x, stubW, stubY + hgt, 10)}Z" fill="${PAPER}"${i === 0 ? '' : ' opacity="0.94"'}/>`);
    stubs.push(`<text x="${x + stubW / 2}" y="${stubY + 24}" font-size="17" font-weight="700" fill="${INK}" text-anchor="middle">${dateParts(key).day}</text>`);
    stubs.push(markSvg(e ? e.outcome : null, x + stubW / 2, stubY + 52, 20));
  }
  const lockup = `<text x="64" y="${H - 28}" font-size="20" fill="${INK}"><tspan font-weight="700">${TOOL}</tspan><tspan dx="16">${FAMILY}</tspan><tspan dx="16">${REPO}</tspan></text>`;
  const title = `${headline}. ${streak}-day streak.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">` +
    `<title>${esc(title)}</title><style>${fontFaceCss()}text{font-family:${SANS}}</style>` +
    `<rect width="${W}" height="${H}" fill="${RED}"/>${sheet}${binding}${sheetText}${head}${subLine}${hero}${stubs.join('')}${lockup}</svg>\n`;
}
