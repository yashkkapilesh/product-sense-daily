import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const app = fs.readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
const apply = app.slice(app.indexOf('function applyTheme()'), app.indexOf('// ---------- header ----------'));

function run({ saved = null, blocked = false, initial = null, systemDark = false } = {}) {
  let theme = initial;
  const button = {};
  const context = vm.createContext({
    THEME: 'psd.theme',
    localStorage: { getItem() { if (blocked) throw new Error('Storage blocked'); return saved; } },
    document: { documentElement: {
      getAttribute() { return theme; },
      setAttribute(_name, value) { theme = value; },
    } },
    matchMedia() { return { matches: systemDark }; },
    $() { return button; },
  });
  vm.runInContext(apply + ';applyTheme();', context);
  return { theme, label: button.textContent };
}

test('blocked storage does not stop startup and uses the system theme', () => {
  assert.deepEqual(run({ blocked: true, systemDark: true }), { theme: null, label: 'Light' });
  assert.deepEqual(run({ blocked: true, systemDark: false }), { theme: null, label: 'Dark' });
});
test('blocked storage preserves an in-memory theme selected by the user', () => {
  assert.deepEqual(run({ blocked: true, initial: 'light', systemDark: true }), { theme: 'light', label: 'Dark' });
  assert.deepEqual(run({ blocked: true, initial: 'dark' }), { theme: 'dark', label: 'Light' });
});
test('valid saved theme is restored while an invalid preference is ignored', () => {
  assert.deepEqual(run({ saved: 'dark' }), { theme: 'dark', label: 'Light' });
  assert.deepEqual(run({ saved: 'garbage', systemDark: false }), { theme: null, label: 'Dark' });
});
