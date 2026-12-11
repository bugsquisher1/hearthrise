#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/stale-chunk-reload.mjs — A WINDOW'S FILE LOST TO A RELEASE RAISES THE RELOAD BANNER (lane/stale-chunk-reload).
//
//   node tests/stale-chunk-reload.mjs
//
// ci-step: client-guards | Stale chunk - a window file lost to a release asks for the Reload banner
// ci-run: node tests/stale-chunk-reload.mjs
//
// The site build names chunks by content hash and each deploy replaces them, so a tab left open across a release gets a 404 the
// first time a window's file is asked for. src/utils/late-import.js is the one door every late import goes through; a failed one
// raises an event boot.js answers with src/app/new-version.js check(true), which shows the banner with Reload.
//   SC-1  a late import that fails, with a newer build served, shows the banner with Reload
//   SC-2  the same failure with the running build served shows nothing (a lost line is not a release)
//   SC-3  boot.js answers late-import's failure event with new-version's forced check
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* Node's global is no EventTarget: give it the page's three methods */
const bus = new EventTarget();
for (const k of ['addEventListener', 'removeEventListener', 'dispatchEvent']) globalThis[k] = bus[k].bind(bus);
const L = await import(pathToFileURL(join(ROOT, 'src/utils/late-import.js')).href);
const N = await import(pathToFileURL(join(ROOT, 'src/app/new-version.js')).href);
let fails = 0;
const ok = (id, cond, what) => { console.log((cond ? '  ✓ ' : '  ✗ ') + id + ' ' + what); if (!cond) fails++; };

function fakeEl() {
  const el = { className: '', type: '', textContent: '', children: [], parentNode: null, setAttribute() {}, addEventListener() {},
    appendChild: (c) => { c.parentNode = el; el.children.push(c); return c; },
    insertBefore: (c) => { c.parentNode = el; el.children.unshift(c); return c; },
    removeChild: (c) => { el.children.splice(el.children.indexOf(c), 1); c.parentNode = null; return c; },
    get firstChild() { return el.children[0] || null; } };
  return el;
}
function page(served) {
  const body = fakeEl();
  body.classList = { add() {}, remove() {} };
  const doc = { body, visibilityState: 'visible', createElement: fakeEl, addEventListener() {}, removeEventListener() {} };
  const win = { document: doc, addEventListener() {}, removeEventListener() {}, setInterval: () => 1, clearInterval() {} };
  const fetch = async () => ({ ok: true, status: 200, text: async () => "export const BUILD = Object.freeze({ version: '" + served + "' });" });
  return { body, nv: N.mountNewVersion(/** @type {any} */ (win), { running: '0.3.7', url: 'https://x.test/src/build-info.js', fetch, timers: false }) };
}
const banner = (p) => p.body.children.find((c) => c.className === 'new-version') || null;
const settle = () => new Promise((r) => setTimeout(r, 20));

let n = 0;
async function loseChunk(p) {
  let asked = null;
  const hear = () => { asked = p.nv.check(true); };
  globalThis.addEventListener(L.LATE_IMPORT_FAILED, hear);
  let threw = false;
  try { await L.lateImport(pathToFileURL(join(ROOT, 'src/chunks/gone-' + (++n) + '-deadbeef.js')).href); } catch (e) { threw = true; }
  if (asked) await asked;
  await settle();
  globalThis.removeEventListener(L.LATE_IMPORT_FAILED, hear);
  return threw;
}

const a = page('0.3.8');
const threw = await loseChunk(a);
const b1 = banner(a);
ok('SC-1', threw && !!b1 && b1.children.some((c) => c.textContent === N.NEW_VERSION_COPY.reload),
  'a lost chunk with a newer build served shows the banner with ' + N.NEW_VERSION_COPY.reload);
const s = page('0.3.7');
await loseChunk(s);
ok('SC-2', !banner(s), 'the running build served: no banner');
const boot = readFileSync(join(ROOT, 'src/app/boot.js'), 'utf8');
ok('SC-3', boot.includes("win.addEventListener('" + L.LATE_IMPORT_FAILED + "', () => { fresh.check(true); })"), "boot.js answers late-import's failure event with fresh.check(true)");
console.log(fails ? 'stale-chunk-reload: ' + fails + ' RED' : 'stale-chunk-reload: 3/3');
process.exit(fails ? 1 : 0);
