// Shared design tokens and text measurement for the card and the terminal.
import { CHARS, WIDTHS } from './metrics.js';
import { SANS_WOFF2 } from './fonts.js';

export const TOOL = 'product-sense-daily';
export const REPO = 'github.com/yashkkapilesh/product-sense-daily';
export const FAMILY = 'Part of the PM tools family';
export const INK = '#111111';
export const INK2 = '#555555';
export const RULE = '#E4E4E4';
export const PAPER = '#FFFFFF';
export const NIGHT = '#121212';
/** Calendar red: the signature field. */
export const RED = '#E63946';
/** Darker red for small text on paper (AA on white). */
export const RED_TEXT = '#B42430';
export const SANS = '"Schibsted Grotesk", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const INDEX = new Map([...CHARS].map((ch, i) => [ch, i]));

/**
 * Approximate rendered width of a string in Schibsted Grotesk.
 * Uses the real advance widths for ASCII and common punctuation; other characters count as 0.6em.
 * @param {string} text
 * @param {number} size font size in px
 * @param {number} [weight] 400 | 700 | 800 | 900 (nearest is used)
 */
export function textWidth(text, size, weight = 400) {
  const w = [400, 700, 800, 900].reduce((a, b) => (Math.abs(b - weight) < Math.abs(a - weight) ? b : a));
  const table = WIDTHS[w];
  let units = 0;
  for (const ch of String(text)) {
    const i = INDEX.get(ch);
    units += i === undefined ? 600 : Number(table.slice(i * 4, i * 4 + 4));
  }
  return (units / 1000) * size;
}

/**
 * Cut text to fit a width, adding an ellipsis when anything was removed.
 * @param {string} text
 * @param {number} maxWidth
 * @param {number} size
 * @param {number} [weight]
 */
export function ellipsize(text, maxWidth, size, weight = 400) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (textWidth(t, size, weight) <= maxWidth) return t;
  const chars = [...t];
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (textWidth(`${chars.slice(0, mid).join('').trimEnd()}…`, size, weight) <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return `${chars.slice(0, lo).join('').trimEnd()}…`;
}

/**
 * Greedy word wrap by measured width. Overlong words are ellipsized; overflow past
 * maxLines is folded into the last line and ellipsized.
 * @param {string} text
 * @param {number} maxWidth
 * @param {number} size
 * @param {number} weight
 * @param {number} maxLines
 * @returns {{lines: string[], overflow: boolean}}
 */
export function wrapMeasured(text, maxWidth, size, weight, maxLines) {
  const words = String(text ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  /** @type {string[]} */
  const lines = [];
  let cur = '';
  for (const raw of words) {
    const word = textWidth(raw, size, weight) > maxWidth ? ellipsize(raw, maxWidth, size, weight) : raw;
    const next = cur ? `${cur} ${word}` : word;
    if (!cur || textWidth(next, size, weight) <= maxWidth) cur = next;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length <= maxLines) return { lines, overflow: false };
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = ellipsize(`${kept[maxLines - 1]} ${lines.slice(maxLines).join(' ')}`, maxWidth, size, weight);
  if (!kept[maxLines - 1].endsWith('…')) kept[maxLines - 1] = ellipsize(`${kept[maxLines - 1]}…`, maxWidth, size, weight);
  return { lines: kept, overflow: true };
}

/**
 * Fit a headline into a box: try sizes from max down to min, keep the first that fits
 * in maxLines without truncation; at min size, truncate with an ellipsis.
 * @param {string} text
 * @param {{maxWidth: number, maxSize: number, minSize: number, weight?: number, maxLines: number, step?: number}} o
 * @returns {{size: number, lines: string[], truncated: boolean}}
 */
export function fitText(text, o) {
  const weight = o.weight ?? 800;
  const step = o.step ?? 2;
  for (let size = o.maxSize; size >= o.minSize; size -= step) {
    const { lines, overflow } = wrapMeasured(text, o.maxWidth, size, weight, o.maxLines);
    if (!overflow) return { size, lines, truncated: false };
  }
  const { lines } = wrapMeasured(text, o.maxWidth, o.minSize, weight, o.maxLines);
  return { size: o.minSize, lines, truncated: true };
}

/**
 * Re-wrap a fitted headline so its lines are close in length (no one-word orphan),
 * keeping the size and the number of lines.
 * @param {string} text
 * @param {{size: number, lines: string[], truncated: boolean}} fit
 * @param {number} maxWidth
 * @param {number} [weight]
 */
export function balance(text, fit, maxWidth, weight = 800) {
  if (fit.lines.length < 2 || fit.truncated) return fit;
  let best = fit.lines;
  for (let w = maxWidth - 16; w > maxWidth * 0.5; w -= 16) {
    const r = wrapMeasured(text, w, fit.size, weight, fit.lines.length);
    if (r.overflow) break;
    best = r.lines;
  }
  return { ...fit, lines: best };
}

/**
 * Embedded @font-face rules (base64 WOFF2), so outputs stay self-contained.
 * @param {{mono?: boolean}} [o]
 */
/** Embedded @font-face for the sans (base64 WOFF2), so outputs stay self-contained. */
export function fontFaceCss() {
  return `@font-face{font-family:"Schibsted Grotesk";src:url(data:font/woff2;base64,${SANS_WOFF2}) format("woff2");font-weight:400 900;font-style:normal;font-display:block}`;
}
