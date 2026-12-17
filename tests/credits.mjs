// ════════════════════════════════════════════════════════════════════════
// tests/credits.mjs — EVERY ICON THE GAME SHIPS IS CREDITED (audit 2026-12-17 launch #9, #23: the game-icons.net icons are CC BY 3.0,
// so a player must be able to read who made them).
//
// The baked icon atlas (src/data/glyphs.js: window.HR_GLYPHS and window.HR_MONSTER_GLYPHS) is run in a sandbox and held to
// src/data/credits.js:
//   CR-1  every baked key has a source row ('author/icon'), monsters in MONSTER_GLYPH_SOURCES: a new icon with no credit is red
//   CR-2  every row's author is named in ICON_AUTHORS, and every row names a baked key (no credit for an icon the game dropped)
//   CR-3  the page (src/render/credits.js) names every author, the licence and its link, the fonts with their licence files, every
//         library with its licence, and the notices file; every file it links is published by the site (tools/build-site.mjs PUBLISH)
//   CR-4  the page is reachable: the Settings Help row and the sign-in screen's link open it, and neither loads it on the boot path
// --selftest: each rule is shown to bite on a broken copy (a row removed, an author dropped, a page that forgets one).
// ci-step: client-guards | Every shipped icon, font and library is credited (Credits page)
// ci-run: node tests/credits.mjs
// ci-run: node tools/mutant-gate.mjs node tests/credits.mjs --selftest
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

function baked() {
  const window = {};
  vm.runInNewContext(read('src/data/glyphs.js'), { window, self: window, globalThis: window });
  return { ui: Object.keys(window.HR_GLYPHS || {}), mon: Object.keys(window.HR_MONSTER_GLYPHS || {}) };
}

function check(atlas, C, page, files) {
  const fails = [];
  const ok = (id, cond, msg) => { if (!cond) fails.push(id + '  ' + msg); };
  ok('CR-1', atlas.ui.length > 100 && atlas.mon.length > 10, 'the atlas read as ' + atlas.ui.length + ' + ' + atlas.mon.length + ' icons: the reader is broken');
  for (const [keys, table, name] of [[atlas.ui, C.GLYPH_SOURCES, 'GLYPH_SOURCES'], [atlas.mon, C.MONSTER_GLYPH_SOURCES, 'MONSTER_GLYPH_SOURCES']]) {
    const missing = keys.filter((k) => !Object.prototype.hasOwnProperty.call(table, k));
    ok('CR-1', !missing.length, 'icons with no credit in ' + name + ': ' + missing.join(', '));
    const bad = Object.entries(table).filter(([, v]) => !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(String(v)) || !Object.prototype.hasOwnProperty.call(C.ICON_AUTHORS, String(v).split('/')[0]));
    ok('CR-2', !bad.length, name + ' rows whose author ICON_AUTHORS does not name: ' + bad.map(([k, v]) => k + '=' + v).join(', '));
    const gone = Object.keys(table).filter((k) => !keys.includes(k));
    ok('CR-2', !gone.length, name + ' credits icons the atlas no longer has: ' + gone.join(', '));
  }
  const used = new Set([...Object.values(C.GLYPH_SOURCES), ...Object.values(C.MONSTER_GLYPH_SOURCES)].map((v) => String(v).split('/')[0]));
  for (const a of used) ok('CR-3', page.includes(C.ICON_AUTHORS[a]), 'the page does not name ' + a);
  ok('CR-3', page.includes(C.ICON_LICENSE.name) && page.includes(C.ICON_LICENSE.url) && page.includes(C.ICON_SITE), 'the page does not give the icons\' licence and its link');
  for (const f of C.FONTS) ok('CR-3', page.includes(f.name) && page.includes(f.license) && files(f.license), 'the font ' + f.name + ' or its licence file is not on the page or not published');
  for (const l of C.LIBRARIES) ok('CR-3', page.includes(l.name) && page.includes(l.license) && existsSync(join(ROOT, l.file)), 'the library ' + l.name + ' is not on the page, or its file is gone');
  ok('CR-3', page.includes(C.NOTICES_FILE) && files(C.NOTICES_FILE), 'the full licence texts are not linked or not published');
  return fails;
}

function reach() {
  const fails = [];
  const ok = (id, cond, msg) => { if (!cond) fails.push(id + '  ' + msg); };
  ok('CR-4', /open: 'credits'/.test(read('src/data/settings.js')), 'Settings > Help has no Credits row');
  ok('CR-4', /legalLink\('credits'\)/.test(read('src/app/sign-in.js')), 'the sign-in screen has no Credits link');
  ok('CR-4', /credits: renderCredits/.test(read('src/shell/renderers.js')), 'the shell has no Credits window');
  const preload = read('play.html') + read('src/app/game-modules.js');
  ok('CR-4', !/render\/credits\.js|data\/credits\.js|windows\/credits\.js/.test(preload), 'the Credits page loads with the page (SITE-10): it must load when opened');
  return fails;
}

const publish = (() => {
  const src = read('tools/build-site.mjs');
  return (rel) => existsSync(join(ROOT, rel)) && (src.includes("'" + rel + "'") || /assets\/fonts\/OFL-\*\.txt/.test(src) && /^assets\/fonts\/OFL-[\w-]+\.txt$/.test(rel));
})();

const C = await import(pathToFileURL(join(ROOT, 'src/data/credits.js')).href);
const R = await import(pathToFileURL(join(ROOT, 'src/render/credits.js')).href);
const atlas = baked();
const page = R.creditsHtml();
const fails = [...check(atlas, C, page, publish), ...reach()];

if (process.argv.includes('--selftest')) {
  const clone = (o) => Object.assign({}, o);
  const cases = [
    ['a new icon with no credit', () => check({ ui: [...atlas.ui, 'uiNewIcon'], mon: atlas.mon }, C, page, publish), 'CR-1'],
    ['a monster icon with no credit', () => { const m = clone(C.MONSTER_GLYPH_SOURCES); delete m[atlas.mon[0]]; return check(atlas, { ...C, MONSTER_GLYPH_SOURCES: m }, page, publish); }, 'CR-1'],
    ['an author dropped from ICON_AUTHORS', () => { const a = clone(C.ICON_AUTHORS); delete a.sbed; return check(atlas, { ...C, ICON_AUTHORS: a }, page, publish); }, 'CR-2'],
    ['a credit for an icon the atlas dropped', () => check({ ui: atlas.ui.slice(1), mon: atlas.mon }, C, page, publish), 'CR-2'],
    ['a page that forgets an author', () => check(atlas, C, page.split('Faithtoken').join('Someone'), publish), 'CR-3'],
    ['a page with no licence link', () => check(atlas, C, page.split(C.ICON_LICENSE.url).join('#'), publish), 'CR-3'],
    ['a notices file the site does not publish', () => check(atlas, C, page, (rel) => rel !== C.NOTICES_FILE && publish(rel)), 'CR-3'],
  ];
  for (const [what, run, id] of cases) {
    const got = run();
    if (!got.some((f) => f.startsWith(id))) { console.error('credits --selftest: ' + id + ' did not catch ' + what); process.exit(1); }
  }
  console.log('credits --selftest: ' + cases.length + ' broken copies, each caught');
}

if (fails.length) {
  console.error('credits: RED\n  ' + fails.join('\n  '));
  process.exit(1);
}
console.log('credits: green, ' + atlas.ui.length + ' + ' + atlas.mon.length + ' icons credited to ' + new Set(Object.values(C.GLYPH_SOURCES).concat(Object.values(C.MONSTER_GLYPH_SOURCES)).map((v) => v.split('/')[0])).size + ' authors, ' + C.FONTS.length + ' fonts, ' + C.LIBRARIES.length + ' libraries');
