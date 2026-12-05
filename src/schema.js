// The puzzle format and its validator. Puzzle files are untrusted input: every field is
// checked for type, length and range before anything renders it.

/** @typedef {{t: string, x?: number, y?: number, w?: number, h?: number, r?: number, n?: number, text?: string, label?: string, tone?: string, size?: number, bold?: boolean, on?: boolean, values?: number[], base?: number, align?: string}} MockElement */
/** @typedef {{frame: 'phone'|'desktop', w: number, h: number, title?: string, elements: MockElement[]}} Mock */
/** @typedef {{idea: string, terms: string[]}} KeyIdea */
/** @typedef {{label: string, name: string, detail: string, mock?: Mock}} Variant */
/** @typedef {{label: string, text: string}} Option */
/**
 * @typedef {object} Puzzle
 * @property {string} id
 * @property {'variant'|'estimate'|'flaw'} type
 * @property {string} title
 * @property {string} prompt
 * @property {string} context
 * @property {number} difficulty 1 to 3
 * @property {string[]} tags
 * @property {string} explanation
 * @property {string} takeaway
 * @property {KeyIdea[]} keyIdeas
 * @property {Variant[]} [variants] variant puzzles
 * @property {string} [metric] variant puzzles: what decided the winner
 * @property {string[]} [given] estimate puzzles: the facts to work from
 * @property {string} [unit] estimate puzzles
 * @property {number} [min] estimate puzzles
 * @property {number} [max] estimate puzzles
 * @property {number} [step] estimate puzzles
 * @property {number} [tolerance] estimate puzzles: a hit is within this distance
 * @property {Mock} [mock] flaw puzzles
 * @property {Option[]} [options] flaw puzzles
 * @property {number} answer index of the right variant/option, or the true value
 */

export const TYPES = /** @type {const} */ (['variant', 'estimate', 'flaw']);
export const TYPE_LABEL = { variant: 'Which variant won?', estimate: 'Estimate the number', flaw: 'Spot the flaw' };
export const TYPE_SHORT = { variant: 'Which won', estimate: 'Estimate', flaw: 'Spot the flaw' };

export const LIMITS = {
  id: 48, title: 48, prompt: 140, context: 480, explanation: 900, takeaway: 160, metric: 80,
  variantName: 40, variantDetail: 200, option: 120, given: 160, unit: 12, idea: 80, term: 32, tag: 24,
  elements: 60, mockText: 60, maxFileBytes: 64 * 1024,
};

export const MOCK_KINDS = ['bar', 'text', 'lines', 'box', 'button', 'input', 'image', 'toggle', 'check', 'rule', 'dot', 'icon', 'bars', 'marker', 'tab'];
export const TONES = {
  text: ['ink', 'muted', 'danger', 'faint', 'onfill'],
  box: ['line', 'fill', 'scrim', 'panel', 'dark', 'danger'],
  input: ['ink', 'placeholder'],
  button: ['primary', 'secondary', 'ghost', 'danger', 'disabled', 'link', 'faint'],
};
const FRAMES = { phone: { w: [200, 360], h: [300, 640] }, desktop: { w: [320, 640], h: [180, 400] } };

/**
 * @param {unknown} v
 * @returns {v is string}
 */
const str = (v) => typeof v === 'string';
/**
 * @param {unknown} v
 * @returns {v is number}
 */
const num = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Validate one mock drawing.
 * @param {unknown} mock
 * @param {string} where
 * @param {string[]} errors
 */
export function validateMock(mock, where, errors) {
  if (!mock || typeof mock !== 'object' || Array.isArray(mock)) return void errors.push(`${where}: must be an object`);
  const m = /** @type {Record<string, any>} */ (mock);
  const frame = FRAMES[/** @type {'phone'|'desktop'} */ (m.frame)];
  if (!frame) return void errors.push(`${where}.frame: must be "phone" or "desktop"`);
  if (!num(m.w) || m.w < frame.w[0] || m.w > frame.w[1]) errors.push(`${where}.w: ${m.frame} width must be ${frame.w[0]} to ${frame.w[1]}`);
  if (!num(m.h) || m.h < frame.h[0] || m.h > frame.h[1]) errors.push(`${where}.h: ${m.frame} height must be ${frame.h[0]} to ${frame.h[1]}`);
  if (m.title !== undefined && (!str(m.title) || m.title.length > LIMITS.mockText)) errors.push(`${where}.title: text up to ${LIMITS.mockText} characters`);
  if (!Array.isArray(m.elements) || m.elements.length === 0) return void errors.push(`${where}.elements: must be a non-empty array`);
  if (m.elements.length > LIMITS.elements) errors.push(`${where}.elements: at most ${LIMITS.elements}`);
  const W = num(m.w) ? m.w : 0;
  const H = num(m.h) ? m.h : 0;
  m.elements.slice(0, LIMITS.elements).forEach((/** @type {any} */ e, i) => {
    const at = `${where}.elements[${i}]`;
    if (!e || typeof e !== 'object' || Array.isArray(e)) return void errors.push(`${at}: must be an object`);
    if (!MOCK_KINDS.includes(e.t)) return void errors.push(`${at}.t: unknown element "${String(e.t).slice(0, 20)}"`);
    for (const k of ['x', 'y', 'w', 'h', 'r', 'n', 'size', 'base']) {
      if (e[k] !== undefined && !num(e[k])) errors.push(`${at}.${k}: must be a number`);
    }
    const x = e.x ?? 0;
    const y = e.y ?? 0;
    if (num(x) && num(y) && (x < 0 || y < 0 || x > W || y > H)) errors.push(`${at}: position ${x},${y} is outside the ${W}x${H} drawing`);
    if (num(e.w) && num(x) && (e.w <= 0 || x + e.w > W + 0.5)) errors.push(`${at}: width runs past the right edge`);
    if (num(e.h) && num(y) && (e.h <= 0 || y + e.h > H + 0.5)) errors.push(`${at}: height runs past the bottom edge`);
    for (const k of ['text', 'label']) {
      if (e[k] !== undefined && (!str(e[k]) || e[k].length > LIMITS.mockText)) errors.push(`${at}.${k}: text up to ${LIMITS.mockText} characters`);
    }
    if (e.size !== undefined && num(e.size) && (e.size < 8 || e.size > 40)) errors.push(`${at}.size: 8 to 40`);
    const tones = TONES[/** @type {'text'|'box'|'button'|'input'} */ (e.t)];
    if (e.tone !== undefined && (!tones || !tones.includes(e.tone))) errors.push(`${at}.tone: "${String(e.tone).slice(0, 20)}" is not a tone for ${e.t}`);
    if (e.t === 'marker' && (!str(e.text) || !/^[A-D]$/.test(e.text))) errors.push(`${at}.text: a marker is one letter A to D`);
    if (e.t === 'bars') {
      if (!Array.isArray(e.values) || e.values.length < 2 || e.values.length > 16 || !e.values.every(num)) errors.push(`${at}.values: 2 to 16 numbers`);
    }
    if (['button', 'box', 'input', 'image', 'bars', 'tab'].includes(e.t) && (!num(e.w) || !num(e.h))) errors.push(`${at}: ${e.t} needs w and h`);
    if (e.t === 'text' && !str(e.text)) errors.push(`${at}.text: text element needs text`);
  });
}

/**
 * Validate one puzzle. Returns a list of problems (empty when valid).
 * @param {unknown} p
 * @param {string} [where]
 * @returns {string[]}
 */
export function validatePuzzle(p, where = 'puzzle') {
  /** @type {string[]} */
  const errors = [];
  if (!p || typeof p !== 'object' || Array.isArray(p)) return [`${where}: must be a JSON object`];
  const q = /** @type {Record<string, any>} */ (p);
  const text = (/** @type {string} */ k, /** @type {number} */ max, min = 1) => {
    if (!str(q[k]) || q[k].trim().length < min) errors.push(`${where}.${k}: required text`);
    else if (q[k].length > max) errors.push(`${where}.${k}: ${q[k].length} characters, the limit is ${max}`);
  };
  if (!str(q.id) || !/^[a-z0-9][a-z0-9-]*$/.test(q.id) || q.id.length > LIMITS.id) errors.push(`${where}.id: lowercase letters, digits and hyphens, up to ${LIMITS.id}`);
  if (!TYPES.includes(q.type)) errors.push(`${where}.type: one of ${TYPES.join(', ')}`);
  text('title', LIMITS.title);
  text('prompt', LIMITS.prompt);
  text('context', LIMITS.context);
  text('explanation', LIMITS.explanation, 40);
  text('takeaway', LIMITS.takeaway, 10);
  if (!Number.isInteger(q.difficulty) || q.difficulty < 1 || q.difficulty > 3) errors.push(`${where}.difficulty: 1, 2 or 3`);
  if (!Array.isArray(q.tags) || q.tags.length > 6 || !q.tags.every((/** @type {unknown} */ t) => str(t) && /^[a-z0-9-]+$/.test(t) && t.length <= LIMITS.tag)) errors.push(`${where}.tags: up to 6 lowercase tags`);
  if (!Array.isArray(q.keyIdeas) || q.keyIdeas.length < 2 || q.keyIdeas.length > 4) errors.push(`${where}.keyIdeas: 2 to 4 ideas`);
  else {
    q.keyIdeas.forEach((/** @type {any} */ k, i) => {
      const at = `${where}.keyIdeas[${i}]`;
      if (!k || !str(k.idea) || !k.idea.trim() || k.idea.length > LIMITS.idea) errors.push(`${at}.idea: required, up to ${LIMITS.idea} characters`);
      if (!k || !Array.isArray(k.terms) || k.terms.length < 1 || k.terms.length > 12) errors.push(`${at}.terms: 1 to 12 terms`);
      else if (!k.terms.every((/** @type {unknown} */ t) => str(t) && t.trim().length >= 2 && t.length <= LIMITS.term && t === t.toLowerCase())) errors.push(`${at}.terms: lowercase, 2 to ${LIMITS.term} characters each`);
    });
  }
  if (q.type === 'variant') {
    text('metric', LIMITS.metric);
    if (!Array.isArray(q.variants) || q.variants.length < 2 || q.variants.length > 3) errors.push(`${where}.variants: 2 or 3 variants`);
    else {
      q.variants.forEach((/** @type {any} */ v, i) => {
        const at = `${where}.variants[${i}]`;
        if (!v || v.label !== 'ABC'[i]) errors.push(`${at}.label: must be "${'ABC'[i]}"`);
        if (!v || !str(v.name) || !v.name.trim() || v.name.length > LIMITS.variantName) errors.push(`${at}.name: required, up to ${LIMITS.variantName} characters`);
        if (!v || !str(v.detail) || !v.detail.trim() || v.detail.length > LIMITS.variantDetail) errors.push(`${at}.detail: required, up to ${LIMITS.variantDetail} characters`);
        if (v && v.mock !== undefined) validateMock(v.mock, `${at}.mock`, errors);
      });
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.variants.length) errors.push(`${where}.answer: index of the winning variant`);
    }
  } else if (q.type === 'flaw') {
    validateMock(q.mock, `${where}.mock`, errors);
    if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 4) errors.push(`${where}.options: 3 or 4 options`);
    else {
      q.options.forEach((/** @type {any} */ o, i) => {
        const at = `${where}.options[${i}]`;
        if (!o || o.label !== 'ABCD'[i]) errors.push(`${at}.label: must be "${'ABCD'[i]}"`);
        if (!o || !str(o.text) || !o.text.trim() || o.text.length > LIMITS.option) errors.push(`${at}.text: required, up to ${LIMITS.option} characters`);
      });
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) errors.push(`${where}.answer: index of the flawed option`);
      const markers = new Set((q.mock?.elements ?? []).filter((/** @type {any} */ e) => e && e.t === 'marker').map((/** @type {any} */ e) => e.text));
      q.options.forEach((/** @type {any} */ o) => {
        if (o && str(o.label) && !markers.has(o.label)) errors.push(`${where}.mock: no marker "${o.label}" on the drawing for option ${o.label}`);
      });
    }
  } else if (q.type === 'estimate') {
    text('unit', LIMITS.unit, 0);
    if (!Array.isArray(q.given) || q.given.length < 1 || q.given.length > 6 || !q.given.every((/** @type {unknown} */ g) => str(g) && g.trim() && g.length <= LIMITS.given)) errors.push(`${where}.given: 1 to 6 facts, up to ${LIMITS.given} characters each`);
    for (const k of ['min', 'max', 'step', 'tolerance', 'answer']) if (!num(q[k])) errors.push(`${where}.${k}: must be a number`);
    if (num(q.min) && num(q.max) && num(q.step) && num(q.tolerance) && num(q.answer)) {
      if (q.max <= q.min) errors.push(`${where}.max: must be above min`);
      if (q.step <= 0 || (q.max - q.min) / q.step > 100_000) errors.push(`${where}.step: positive, at most 100,000 steps from min to max`);
      if (q.answer < q.min || q.answer > q.max) errors.push(`${where}.answer: must sit between min and max`);
      if (q.tolerance <= 0 || q.tolerance * 2 >= q.max - q.min) errors.push(`${where}.tolerance: positive and well under the range`);
      if (q.tolerance < q.step) errors.push(`${where}.tolerance: at least one step`);
    }
  }
  return errors;
}

/**
 * Validate a whole puzzle set: each puzzle plus unique ids.
 * @param {unknown[]} puzzles
 * @param {string[]} [names] file names for messages
 * @returns {{ok: boolean, errors: string[], counts: Record<string, number>}}
 */
export function validateSet(puzzles, names = []) {
  /** @type {string[]} */
  const errors = [];
  /** @type {Record<string, number>} */
  const counts = { variant: 0, estimate: 0, flaw: 0 };
  const seen = new Map();
  if (!Array.isArray(puzzles) || puzzles.length === 0) return { ok: false, errors: ['No puzzles found'], counts };
  puzzles.forEach((p, i) => {
    const where = names[i] ?? `puzzle ${i + 1}`;
    errors.push(...validatePuzzle(p, where));
    const q = /** @type {any} */ (p);
    if (q && typeof q.id === 'string') {
      if (seen.has(q.id)) errors.push(`${where}.id: "${q.id}" is also used by ${seen.get(q.id)}`);
      else seen.set(q.id, where);
    }
    if (q && q.type in counts) counts[q.type] += 1;
  });
  return { ok: errors.length === 0, errors, counts };
}
