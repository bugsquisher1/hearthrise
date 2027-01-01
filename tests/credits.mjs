// ════════════════════════════════════════════════════════════════════════
// tests/credits.mjs — EVERY ICON THE GAME SHIPS IS CREDITED (audit 2026-12-17 launch #9, #23: the game-icons.net icons are CC BY 3.0,
// so a player must be able to read who made them).
//
// The baked icon atlas (src/data/glyphs.js: window.HR_GLYPHS) is run in a sandbox and held to
// src/data/credits.js:
//   CR-1  every baked key has a source row ('author/icon'), and the file bakes no other list: a new icon with no credit is red
//   CR-2  every row's author is named in ICON_AUTHORS, and every row names a baked key (no credit for an icon the game dropped)
//   CR-3  the page (src/render/credits.js) names every author, the licence and its link, the fonts with their licence files, every
//         library with its licence, and the notices file; every file it links is published by the site (tools/build-site.mjs PUBLISH)
//   CR-5  every baked key is drawn: its name stands in quotes in the game's code. The atlas comes with the first load, and 68 of its 134
//         icons (46 KB of 81 compressed) were drawn by nothing (2027-01-01). A key is ui… or nav…: a plain word ('farming') also names a
//         skill, so nothing could tell whether its icon was drawn
//   CR-4  the page is reachable: the Settings Help row and the sign-in screen's link open it, and neither loads it on the boot path
// --selftest: each rule is shown to bite on a broken copy (a row removed, an author dropped, a page that forgets one).
// ci-step: client-guards | Every shipped icon, font and library is credited (Credits page)
// ci-run: node tests/credits.mjs
// ci-run: node tools/mutant-gate.mjs node tests/credits.mjs --selftest
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

function baked() {
  const window = {};
  vm.runInNewContext(read('src/data/glyphs.js'), { window, self: window, globalThis: window });
  return { ui: Object.keys(window.HR_GLYPHS || {}), more: Object.keys(window).filter((k) => /^HR_/.test(k) && k !== 'HR_GLYPHS') };
}

/** Every quoted word in the game's code, comments out: what an icon is asked for by. The atlas, its credits and the players' words ask for none. */
function quoted() {
  const out = new Set();
  for (const f of readdirSync(join(ROOT, 'src'), { recursive: true })) {
    const rel = 'src/' + String(f).replace(/\\/g, '/');
    if (!rel.endsWith('.js') || /^src\/data\/(glyphs|glyphs-extra|credits)\.js$|^src\/data\/text\//.test(rel)) continue;
    for (const m of read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').matchAll(/['"]((?:ui|nav)[A-Z]\w*)['"]/g)) out.add(m[1]);
  }
  return out;
}

function check(atlas, C, page, files, asked = ASKED) {
  const fails = [];
  const ok = (id, cond, msg) => { if (!cond) fails.push(id + '  ' + msg); };
  ok('CR-1', atlas.ui.length > 50, 'the atlas read as ' + atlas.ui.length + ' icons: the reader is broken');
  ok('CR-1', !atlas.more.length, 'glyphs.js bakes a list no row credits: ' + atlas.more.join(', '));
  const table = C.GLYPH_SOURCES, missing = atlas.ui.filter((k) => !Object.prototype.hasOwnProperty.call(table, k));
  ok('CR-1', !missing.length, 'icons with no credit in GLYPH_SOURCES: ' + missing.join(', '));
  const bad = Object.entries(table).filter(([, v]) => !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(String(v)) || !Object.prototype.hasOwnProperty.call(C.ICON_AUTHORS, String(v).split('/')[0]));
  ok('CR-2', !bad.length, 'GLYPH_SOURCES rows whose author ICON_AUTHORS does not name: ' + bad.map(([k, v]) => k + '=' + v).join(', '));
  const gone = Object.keys(table).filter((k) => !atlas.ui.includes(k));
  ok('CR-2', !gone.length, 'GLYPH_SOURCES credits icons the atlas no longer has: ' + gone.join(', '));
  const used = new Set(Object.values(table).map((v) => String(v).split('/')[0]));
  for (const a of used) ok('CR-3', page.includes(C.ICON_AUTHORS[a]), 'the page does not name ' + a);
  ok('CR-3', page.includes(C.ICON_LICENSE.name) && page.includes(C.ICON_LICENSE.url) && page.includes(C.ICON_SITE), 'the page does not give the icons\' licence and its link');
  for (const f of C.FONTS) ok('CR-3', page.includes(f.name) && page.includes(f.license) && files(f.license), 'the font ' + f.name + ' or its licence file is not on the page or not published');
  for (const l of C.LIBRARIES) ok('CR-3', page.includes(l.name) && page.includes(l.license) && existsSync(join(ROOT, l.file)), 'the library ' + l.name + ' is not on the page, or its file is gone');
  ok('CR-3', page.includes(C.NOTICES_FILE) && files(C.NOTICES_FILE), 'the full licence texts are not linked or not published');
  const idle = atlas.ui.filter((k) => !asked.has(k)), blank = [...asked].filter((k) => !atlas.ui.includes(k));
  ok('CR-5', !idle.length, 'icons every player downloads and nothing draws: ' + idle.join(', '));
  ok('CR-5', !blank.length, 'icons the game asks for and the atlas lacks: ' + blank.join(', '));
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
const ASKED = quoted();
const atlas = baked();
const page = R.creditsHtml();
const fails = [...check(atlas, C, page, publish), ...reach()];

if (process.argv.includes('--selftest')) {
  const clone = (o) => Object.assign({}, o);
  const cases = [
    ['a new icon with no credit', () => check({ ...atlas, ui: [...atlas.ui, 'uiNewIcon'] }, C, page, publish), 'CR-1'],
    ['a second baked list, credited by no row', () => check({ ...atlas, more: ['HR_MONSTER_GLYPHS'] }, C, page, publish), 'CR-1'],
    ['an author dropped from ICON_AUTHORS', () => { const a = clone(C.ICON_AUTHORS); delete a.sbed; return check(atlas, { ...C, ICON_AUTHORS: a }, page, publish); }, 'CR-2'],
    ['a credit for an icon the atlas dropped', () => check({ ...atlas, ui: atlas.ui.slice(1) }, C, page, publish), 'CR-2'],
    ['an icon nothing draws', () => check({ ...atlas, ui: [...atlas.ui, 'uiTurnip'] }, { ...C, GLYPH_SOURCES: { ...C.GLYPH_SOURCES, uiTurnip: 'delapouite/beet' } }, page, publish), 'CR-5'],
    ['a plain word for a key', () => check({ ...atlas, ui: [...atlas.ui, 'farming'] }, { ...C, GLYPH_SOURCES: { ...C.GLYPH_SOURCES, farming: 'lorc/wheat' } }, page, publish), 'CR-5'],
    ['an icon asked for and not baked', () => check(atlas, C, page, publish, new Set([...ASKED, 'uiTurnip'])), 'CR-5'],
    ['a page that forgets an author', () => check(atlas, C, page.split('Delapouite').join('Someone'), publish), 'CR-3'],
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
console.log('credits: green, ' + atlas.ui.length + ' icons credited to ' + new Set(Object.values(C.GLYPH_SOURCES).map((v) => v.split('/')[0])).size + ' authors, ' + C.FONTS.length + ' fonts, ' + C.LIBRARIES.length + ' libraries');
