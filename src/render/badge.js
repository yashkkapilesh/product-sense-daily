// README badge: a shields.io static badge for your current streak.

/**
 * @param {number} streak
 * @returns {{label: string, message: string, color: string, url: string, markdown: string}}
 */
export function badge(streak) {
  const label = 'product sense';
  const message = `${streak}-day streak`;
  const color = 'E63946';
  const enc = (/** @type {string} */ s) => encodeURIComponent(s.replace(/-/g, '--').replace(/_/g, '__'));
  const url = `https://img.shields.io/badge/${enc(label)}-${enc(message)}-${color}`;
  return { label, message, color, url, markdown: `[![${label}: ${message}](${url})](https://github.com/yashkkapilesh/product-sense-daily)` };
}

/**
 * shields.io endpoint JSON.
 * @param {number} streak
 */
export function badgeEndpoint(streak) {
  const b = badge(streak);
  return { schemaVersion: 1, label: b.label, message: b.message, color: b.color };
}
