// Draws a puzzle's UX mock as a small tree of SVG nodes. The same tree is turned into DOM nodes
// in the browser (createElementNS, no HTML strings) and into escaped SVG text in Node.
import { esc } from './render/escape.js';

/** @typedef {{tag: string, a: Record<string, string|number>, text?: string, c?: SvgNode[]}} SvgNode */

/** Wireframe palette as CSS custom properties, so the page can restyle it for dark mode. */
export const MOCK_CSS = [
  '.mk{--m-paper:#ffffff;--m-ink:#1a1a1a;--m-muted:#6b6b6b;--m-faint:#b9b9b9;--m-line:#cfcfcf;--m-fill:#efefef;--m-dark:#2b2b2b;--m-accent:#1a1a1a;--m-danger:#c62f3b;--m-mark:#e63946;--m-on:#1a1a1a}',
  '.mk .frame{fill:var(--m-paper);stroke:var(--m-ink);stroke-width:1.5}',
  '.mk .chrome{fill:var(--m-fill)}.mk .addr{fill:var(--m-paper);stroke:var(--m-line)}',
  '.mk .bar{fill:var(--m-fill)}.mk .t-ink,.mk .bt-secondary,.mk .bt-ghost{fill:var(--m-ink)}.mk .t-muted,.mk .ph{fill:var(--m-muted)}.mk .t-faint,.mk .bt-faint,.mk .bt-disabled{fill:var(--m-faint)}',
  '.mk .t-danger,.mk .bt-link-danger{fill:var(--m-danger)}.mk .t-onfill,.mk .bt-primary,.mk .bt-danger{fill:var(--m-paper)}.mk .bt-link{fill:var(--m-ink);text-decoration:underline}',
  '.mk .ln{fill:var(--m-line)}.mk .b-line,.mk .input,.mk .chk{fill:var(--m-paper);stroke:var(--m-line);stroke-width:1.2}.mk .b-fill,.mk .b-panel,.mk .tabbg{fill:var(--m-fill)}.mk .b-panel{stroke:var(--m-line)}',
  '.mk .b-scrim{fill:var(--m-ink);opacity:.38}.mk .b-dark{fill:var(--m-dark)}.mk .b-danger{fill:var(--m-paper);stroke:var(--m-danger);stroke-width:1.5}',
  '.mk .btn-primary{fill:var(--m-accent)}.mk .btn-danger{fill:var(--m-danger)}.mk .btn-secondary{fill:var(--m-paper);stroke:var(--m-ink);stroke-width:1.2}.mk .btn-ghost,.mk .btn-link{fill:none}.mk .btn-disabled,.mk .btn-faint{fill:var(--m-fill)}',
  '.mk .img{fill:var(--m-fill);stroke:var(--m-line)}.mk .x{stroke:var(--m-line);stroke-width:1}.mk .rule{stroke:var(--m-line);stroke-width:1}',
  '.mk .tg-on{fill:var(--m-on)}.mk .tg-off{fill:var(--m-line)}.mk .knob{fill:var(--m-paper)}.mk .chk-on{fill:var(--m-on)}.mk .tick{stroke:var(--m-paper);stroke-width:2;fill:none}',
  '.mk .dot-on{fill:var(--m-ink)}.mk .dot-off{fill:var(--m-line)}.mk .icon{fill:var(--m-faint)}.mk .barf{fill:var(--m-dark)}.mk .axis{stroke:var(--m-muted);stroke-width:1}',
  '.mk .tab-on{stroke:var(--m-ink);stroke-width:2.5}',
  '.mk .mark{fill:var(--m-mark)}.mk .mark-ring{fill:none;stroke:var(--m-paper);stroke-width:2}.mk .mark-t{fill:#111111}',
].join('');

/**
 * @param {string} tag
 * @param {Record<string, string|number>} a
 * @param {string} [text]
 * @returns {SvgNode}
 */
const n = (tag, a, text) => (text === undefined ? { tag, a } : { tag, a, text });
const r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;

/**
 * Nodes for one mock element.
 * @param {import('./schema.js').MockElement} e
 * @param {number} W drawing width
 * @returns {SvgNode[]}
 */
function element(e, W) {
  const x = e.x ?? 0;
  const y = e.y ?? 0;
  const anchor = e.align === 'middle' ? 'middle' : e.align === 'end' ? 'end' : 'start';
  switch (e.t) {
    case 'bar': {
      const h = e.h ?? 44;
      const out = [n('rect', { class: 'bar', x: 0, y, width: W, height: h })];
      if (e.text) out.push(n('text', { class: 't-ink', x: e.align === 'start' ? 16 : W / 2, y: y + h / 2 + 5, 'font-size': e.size ?? 14, 'font-weight': 700, 'text-anchor': e.align === 'start' ? 'start' : 'middle' }, e.text));
      return out;
    }
    case 'text':
      return [n('text', { class: `t-${e.tone ?? 'ink'}`, x, y, 'font-size': e.size ?? 13, 'font-weight': e.bold ? 700 : 400, 'text-anchor': anchor }, e.text ?? '')];
    case 'lines': {
      const count = Math.max(1, Math.min(8, e.n ?? 3));
      const w = e.w ?? W - x - 16;
      const out = [];
      for (let i = 0; i < count; i += 1) out.push(n('rect', { class: 'ln', x, y: y + i * 12, width: r1(i === count - 1 && count > 1 ? w * 0.62 : w), height: 6, rx: 3 }));
      return out;
    }
    case 'box':
      return [n('rect', { class: `b-${e.tone ?? 'line'}`, x, y, width: e.w ?? 0, height: e.h ?? 0, rx: e.r ?? 8 })];
    case 'button': {
      const tone = e.tone ?? 'primary';
      const w = e.w ?? 0;
      const h = e.h ?? 0;
      const out = tone === 'link' ? [] : [n('rect', { class: `btn-${tone}`, x, y, width: w, height: h, rx: e.r ?? 8 })];
      if (e.text) out.push(n('text', { class: `bt-${tone}`, x: x + w / 2, y: y + h / 2 + (e.size ?? 13) * 0.36, 'font-size': e.size ?? 13, 'font-weight': tone === 'link' ? 400 : 700, 'text-anchor': 'middle' }, e.text));
      return out;
    }
    case 'input': {
      const out = [n('rect', { class: 'input', x, y, width: e.w ?? 0, height: e.h ?? 0, rx: 6 })];
      if (e.label) out.push(n('text', { class: 't-muted', x, y: y - 6, 'font-size': 11, 'font-weight': 700 }, e.label));
      if (e.text) out.push(n('text', { class: e.tone === 'ink' ? 't-ink' : 'ph', x: x + 10, y: y + (e.h ?? 0) / 2 + 4.5, 'font-size': e.size ?? 12 }, e.text));
      return out;
    }
    case 'image': {
      const w = e.w ?? 0;
      const h = e.h ?? 0;
      return [
        n('rect', { class: 'img', x, y, width: w, height: h, rx: e.r ?? 6 }),
        n('line', { class: 'x', x1: x, y1: y, x2: x + w, y2: y + h }),
        n('line', { class: 'x', x1: x + w, y1: y, x2: x, y2: y + h }),
      ];
    }
    case 'toggle': {
      const on = e.on === true;
      const out = [n('rect', { class: on ? 'tg-on' : 'tg-off', x, y, width: 34, height: 20, rx: 10 }), n('circle', { class: 'knob', cx: on ? x + 24 : x + 10, cy: y + 10, r: 7 })];
      if (e.text) out.push(n('text', { class: 't-ink', x: x - 10, y: y + 14, 'font-size': e.size ?? 13, 'text-anchor': 'end' }, e.text));
      return out;
    }
    case 'check': {
      const on = e.on === true;
      const out = [n('rect', { class: on ? 'chk-on' : 'chk', x, y, width: 16, height: 16, rx: 3 })];
      if (on) out.push(n('path', { class: 'tick', d: `M${x + 3.5} ${y + 8.5}l3 3l6-7` }));
      if (e.text) out.push(n('text', { class: `t-${e.tone ?? 'ink'}`, x: x + 24, y: y + 12.5, 'font-size': e.size ?? 12 }, e.text));
      return out;
    }
    case 'rule':
      return [n('line', { class: 'rule', x1: x, y1: y, x2: x + (e.w ?? W - x), y2: y })];
    case 'dot':
      return [n('circle', { class: e.on ? 'dot-on' : 'dot-off', cx: x, cy: y, r: e.r ?? 4 })];
    case 'icon': {
      const s = e.w ?? 20;
      return [n('rect', { class: 'icon', x, y, width: s, height: e.h ?? s, rx: e.r ?? 5 })];
    }
    case 'tab': {
      const w = e.w ?? 0;
      const h = e.h ?? 0;
      const out = [n('text', { class: e.on ? 't-ink' : 't-muted', x: x + w / 2, y: y + h / 2 + 4.5, 'font-size': e.size ?? 12, 'font-weight': e.on ? 700 : 400, 'text-anchor': 'middle' }, e.text ?? '')];
      if (e.on) out.push(n('line', { class: 'tab-on', x1: x + 6, y1: y + h - 1, x2: x + w - 6, y2: y + h - 1 }));
      return out;
    }
    case 'bars': {
      const vals = e.values ?? [];
      const w = e.w ?? 0;
      const h = e.h ?? 0;
      const base = e.base ?? 0;
      const top = Math.max(...vals);
      const span = top - base || 1;
      const gap = 10;
      const bw = (w - 34 - gap * (vals.length + 1)) / vals.length;
      const out = [
        n('line', { class: 'axis', x1: x + 32, y1: y, x2: x + 32, y2: y + h }),
        n('line', { class: 'axis', x1: x + 32, y1: y + h, x2: x + w, y2: y + h }),
        n('text', { class: 't-muted', x: x + 28, y: y + 8, 'font-size': 10, 'text-anchor': 'end' }, String(top)),
        n('text', { class: 't-muted', x: x + 28, y: y + h, 'font-size': 10, 'text-anchor': 'end' }, String(base)),
      ];
      vals.forEach((v, i) => {
        const bh = Math.max(1, ((Math.max(v, base) - base) / span) * (h - 4));
        out.push(n('rect', { class: 'barf', x: r1(x + 34 + gap + i * (bw + gap)), y: r1(y + h - bh), width: r1(bw), height: r1(bh) }));
      });
      return out;
    }
    case 'marker':
      return [
        n('circle', { class: 'mark', cx: x, cy: y, r: 12 }),
        n('circle', { class: 'mark-ring', cx: x, cy: y, r: 12 }),
        n('text', { class: 'mark-t', x, y: y + 4.5, 'font-size': 13, 'font-weight': 800, 'text-anchor': 'middle' }, e.text ?? ''),
      ];
    default:
      return [];
  }
}

/**
 * The whole drawing, including the device frame, as one <svg> node.
 * @param {import('./schema.js').Mock} mock
 * @param {{label?: string}} [o]
 * @returns {SvgNode}
 */
export function mockTree(mock, o = {}) {
  const W = mock.w;
  const H = mock.h;
  const phone = mock.frame === 'phone';
  const pad = phone ? 8 : 1;
  const top = phone ? 0 : 26;
  const children = [];
  if (phone) children.push(n('rect', { class: 'frame', x: -pad, y: -pad, width: W + pad * 2, height: H + pad * 2, rx: 22 }));
  else {
    children.push(n('rect', { class: 'frame', x: -pad, y: -top - pad, width: W + pad * 2, height: H + top + pad * 2, rx: 8 }));
    children.push(n('rect', { class: 'chrome', x: 0, y: -top, width: W, height: top - 1, rx: 6 }));
    children.push(n('rect', { class: 'addr', x: 56, y: -top + 6, width: Math.min(W - 112, 260), height: 13, rx: 6.5 }));
    for (let i = 0; i < 3; i += 1) children.push(n('circle', { class: 'dot-off', cx: 12 + i * 12, cy: -top / 2 - 0.5, r: 3.5 }));
  }
  // Clip content to the screen so a long label can never spill out of the device.
  const clipId = `clip${Math.abs(hash(JSON.stringify(mock))).toString(36)}`;
  const content = mock.elements.flatMap((e) => (e.t === 'marker' ? [] : element(e, W)));
  const markers = mock.elements.flatMap((e) => (e.t === 'marker' ? element(e, W) : []));
  const minX = -pad - 4;
  const minY = -top - pad - 4;
  return {
    tag: 'svg',
    a: { xmlns: 'http://www.w3.org/2000/svg', class: 'mk', viewBox: `${minX} ${minY} ${W + (pad + 4) * 2} ${H + top + (pad + 4) * 2}`, role: 'img', 'aria-label': o.label ?? mock.title ?? 'Interface sketch', 'font-family': '"Schibsted Grotesk", ui-sans-serif, system-ui, sans-serif' },
    c: [
      { tag: 'defs', a: {}, c: [{ tag: 'clipPath', a: { id: clipId }, c: [n('rect', { x: 0, y: 0, width: W, height: H, rx: phone ? 14 : 0 })] }] },
      ...children,
      { tag: 'g', a: { 'clip-path': `url(#${clipId})` }, c: content },
      ...markers,
    ],
  };
}

/**
 * Small stable string hash (for unique clip-path ids).
 * @param {string} s
 */
export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

/**
 * Serialise a node tree to SVG text. Every attribute value and text node is escaped.
 * @param {SvgNode} node
 * @returns {string}
 */
export function toSvgString(node) {
  if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(node.tag)) throw new Error('Bad tag');
  const attrs = Object.entries(node.a).map(([k, v]) => {
    if (!/^[a-zA-Z][a-zA-Z0-9:-]*$/.test(k)) throw new Error('Bad attribute');
    return ` ${k}="${esc(v)}"`;
  }).join('');
  const inner = node.text !== undefined ? esc(node.text) : (node.c ?? []).map(toSvgString).join('');
  return `<${node.tag}${attrs}>${inner}</${node.tag}>`;
}

/**
 * A standalone SVG file for a mock (with its own style block), e.g. for docs.
 * @param {import('./schema.js').Mock} mock
 * @param {{label?: string}} [o]
 */
export function mockSvg(mock, o = {}) {
  const tree = mockTree(mock, o);
  tree.c = [{ tag: 'style', a: {}, text: MOCK_CSS }, ...(tree.c ?? [])];
  return toSvgString(tree);
}
