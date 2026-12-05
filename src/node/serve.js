// Minimal static server for the built site (`product-sense-daily web`). Binds to 127.0.0.1 only
// and serves files from one folder; every path is resolved and checked to stay inside it.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8', '.png': 'image/png' };
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/**
 * Resolve a request path to a file inside root, or null when it would escape root.
 * Decodes first, so "..%2f" and "%2e%2e/" are caught by the resolved-path check.
 * @param {string} root
 * @param {string} url
 * @returns {string|null}
 */
export function safePath(root, url) {
  const base = resolve(root);
  let path;
  try {
    path = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  } catch {
    return null;
  }
  if (path.includes('\0') || path.includes('\\')) return null;
  if (path.endsWith('/')) path += 'index.html';
  const file = resolve(base, `.${path}`);
  return file.startsWith(base + sep) ? file : null;
}

/**
 * Create the server (not listening).
 * @param {string} root folder to serve
 */
export function createWebServer(root) {
  return createServer(async (req, res) => {
    const send = (/** @type {number} */ code, /** @type {string|Buffer} */ body, type = 'text/plain; charset=utf-8') => {
      res.writeHead(code, { 'content-type': type, 'x-content-type-options': 'nosniff', 'content-security-policy': CSP, 'referrer-policy': 'no-referrer', 'cache-control': 'no-store' });
      res.end(body);
    };
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'Method not allowed');
    const file = safePath(root, req.url ?? '/');
    if (!file) return send(404, 'Not found');
    const type = TYPES[/** @type {keyof typeof TYPES} */ (extname(file).toLowerCase())];
    if (!type) return send(404, 'Not found');
    try {
      const st = await stat(file);
      if (!st.isFile()) return send(404, 'Not found');
      const body = await readFile(file);
      return send(200, req.method === 'HEAD' ? '' : body, type);
    } catch {
      return send(404, 'Not found');
    }
  });
}

/**
 * Start serving and resolve with the URL.
 * @param {string} root
 * @param {number} port
 * @returns {Promise<{url: string, close: () => void}>}
 */
export function serve(root, port) {
  const server = createWebServer(root);
  return new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      const p = typeof addr === 'object' && addr ? addr.port : port;
      ok({ url: `http://127.0.0.1:${p}/`, close: () => server.close() });
    });
  });
}
