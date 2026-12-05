// Public API: the deterministic engine. Browser-safe (no node: imports).
export const VERSION = '0.1.0';
export * from './dates.js';
export * from './schedule.js';
export * from './schema.js';
export * from './score.js';
export * from './streak.js';
export * from './share.js';
export { mockTree, mockSvg, toSvgString, MOCK_CSS } from './mock.js';
export { renderCard, cardHeadline } from './render/card.js';
export { badge, badgeEndpoint } from './render/badge.js';
