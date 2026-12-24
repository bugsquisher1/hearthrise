#!/usr/bin/env node
// tests/steam-shell.mjs — THE DESKTOP SHELL STAYS LOCKED, ON THE GAME'S ORIGIN, AND THE PAGE READS ITS BRIDGE SAFELY (lane/steam-shell).
//
//   node tests/steam-shell.mjs             the guard
//   node tests/steam-shell.mjs --selftest  planted breaks on in-memory copies must each go red
//
// mutant-anchors: none — every --selftest mutant edits an in-memory copy of the sources, never a file
//
// desktop/ runs the web game in Electron (desktop/main.cjs header). Its runtime proof is `npm run smoke` in desktop/ (it needs
// the Electron binary, so it is not a CI step); these are the invariants a source edit could break without anyone noticing:
//   SS-1 the window keeps contextIsolation:true, nodeIntegration:false, sandbox:true, webSecurity:true, and loads preload.cjs
//   SS-2 the preload exposes ONE name (hrSteam) on the main world, only for the game origin, frozen, with no ipcRenderer handed over
//   SS-3 one game origin: main.cjs and preload.cjs name the same one, and it is in hr-accrue's CORS allowlist (so the shell's hunt
//        calls are admitted without a server change: supabase/functions/hr-accrue/cors.js) and the one origin steam-sign-in answers
//   SS-4 the ticket handler answers only a frame on the game origin
//   SS-5 src/net/steam.js steamShell: null outside the shell or on a malformed bridge, a frozen read of a good one (executed)
//   SS-6 the Steam App ID is written once, in src/data/steam-sign-in.js (the placeholder 480 named as such): the shell holds no id of
//        its own and reads that file, checked out or packaged (the package carries it), the function's decision reads it too, and the
//        shell asks for a ticket made out to the identity the server checks
//   SS-7 the free demo: marked only in the package pack-win.mjs --demo builds, started under its own App ID, read by the page as a plain true
// ci-step: client-guards | Steam shell - desktop window locked, one bridge, game origin in the CORS allowlist
// ci-run: node tests/steam-shell.mjs
// ci-step: client-guards | Steam shell - mutation proof
// ci-run: node tools/mutant-gate.mjs node tests/steam-shell.mjs --selftest
import { readFileSync } from 'node:fs';
import { steamShell } from '../src/net/steam.js';
import { ALLOWED_ORIGINS } from '../supabase/functions/hr-accrue/cors.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const SOURCES = {
  main: read('desktop/main.cjs'),
  preload: read('desktop/preload.cjs'),
  steam: read('desktop/steam.cjs'),
  pack: read('desktop/pack-win.mjs'),
  pkg: read('desktop/package.json'),
  facts: read('src/data/steam-sign-in.js'),
  door: read('supabase/functions/steam-sign-in/door.js'),
};
const FACTS_FILE = 'steam-sign-in.js';

const originOf = (src) => (src.match(/const GAME_ORIGIN = '([^']+)'/) || [])[1];

/** Every failure for these sources and this steamShell (empty = green). */
function check(src, shellFn, allowed) {
  const f = [];
  const prefs = (src.main.match(/webPreferences:\s*\{([\s\S]*?)\n {4}\}/) || [])[1] || '';
  for (const [k, v] of [['contextIsolation', 'true'], ['nodeIntegration', 'false'], ['sandbox', 'true'], ['webSecurity', 'true']]) {
    if (!new RegExp('\\b' + k + ':\\s*' + v + '\\b').test(prefs)) f.push('SS-1 ' + k + ' is not ' + v);
  }
  if (!/preload:\s*path\.join\(__dirname, 'preload\.cjs'\)/.test(prefs)) f.push('SS-1 the window does not load preload.cjs');

  const exposed = [...src.preload.matchAll(/exposeInMainWorld\(\s*'([^']+)'/g)].map((m) => m[1]);
  if (exposed.length !== 1 || exposed[0] !== 'hrSteam') f.push('SS-2 the preload exposes ' + JSON.stringify(exposed));
  if (!/if \(window\.location\.origin === GAME_ORIGIN\) \{/.test(src.preload)) f.push('SS-2 the bridge is not gated on the game origin');
  if (!/exposeInMainWorld\('hrSteam', Object\.freeze\(/.test(src.preload)) f.push('SS-2 the bridge is not frozen');
  const bridge = src.preload.slice(src.preload.indexOf('exposeInMainWorld'));
  if (/ipcRenderer\s*[,}]|ipcRenderer\.(send|on)\b|:\s*ipcRenderer\b/.test(bridge)) f.push('SS-2 the bridge hands ipcRenderer to the page');

  const o = originOf(src.main);
  if (!o || o !== originOf(src.preload)) f.push('SS-3 main and preload name different origins: ' + o + ' / ' + originOf(src.preload));
  if (!allowed.includes(o)) f.push('SS-3 ' + o + ' is not in hr-accrue ALLOWED_ORIGINS');
  const answers = (src.door.match(/export const ORIGIN = '([^']+)'/) || [])[1];
  if (answers !== o) f.push('SS-3 steam-sign-in answers ' + answers + ', the shell plays on ' + o);

  const handler = src.main.slice(src.main.indexOf("ipcMain.handle('hr-steam:ticket'"));
  if (!/if \(!frame \|\| !isGameUrl\(frame\.url\)\) return/.test(handler.slice(0, 400))) f.push('SS-4 the ticket handler does not check the sender frame');

  const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const placeholder = (code(src.facts).match(/export const STEAM_PLACEHOLDER_APP_ID = (\d+);/) || [])[1];
  const ids = code(src.facts).match(/export const STEAM_APP_ID = (\d+|STEAM_PLACEHOLDER_APP_ID);/g) || [];
  if (placeholder !== '480' || ids.length !== 1) f.push('SS-6 src/data/' + FACTS_FILE + ' does not hold one App ID and the placeholder 480 by name');
  for (const k of ['steam', 'main', 'door']) if (/\bAPP_ID\s*[:=]\s*\d|\binit\(\s*\d|\b480\b/.test(code(src[k]))) f.push('SS-6 ' + k + ' holds an App ID of its own');
  if (!src.steam.includes("isPackaged ? require('./data/" + FACTS_FILE + "') : require('../src/data/" + FACTS_FILE + "')") || !/return demo \? facts\.STEAM_DEMO_APP_ID : facts\.STEAM_APP_ID;/.test(src.steam)) f.push('SS-6 the shell does not read src/data/' + FACTS_FILE);
  if (!/getAuthTicketForWebApi\(facts\.STEAM_TICKET_IDENTITY,/.test(src.steam)) f.push('SS-6 the ticket is not made out to STEAM_TICKET_IDENTITY');
  const files = JSON.parse(src.pkg).build.files;
  if (!files.some((x) => x && x.from === '../src/data' && x.to === 'data' && (x.filter || []).includes(FACTS_FILE))) f.push('SS-6 the package does not carry data/' + FACTS_FILE);

  const ticket = () => Promise.resolve('ab12');
  const shapes = [
    [{}, null], [{ hrSteam: null }, null], [{ hrSteam: 'x' }, null],
    [{ hrSteam: { available: 'yes', personaName: '', getAuthTicket: ticket } }, null],
    [{ hrSteam: { available: true, personaName: 7, getAuthTicket: ticket } }, null],
    [{ hrSteam: { available: true, personaName: 'Ana' } }, null],
  ];
  for (const [win, want] of shapes) {
    let got;
    try { got = shellFn(win); } catch (e) { got = 'threw ' + e.message; }
    if (got !== want) f.push('SS-5 a malformed bridge ' + JSON.stringify(win) + ' read as ' + JSON.stringify(got));
  }
  let good;
  try { good = shellFn({ hrSteam: { available: true, personaName: 'N'.repeat(100), getAuthTicket: ticket } }); } catch (e) { good = null; }
  if (!good || good.available !== true || !Object.isFrozen(good) || good.personaName.length !== 64 || typeof good.ticket !== 'function'
    || Object.keys(good).sort().join() !== 'available,demo,personaName,ticket' || good.demo !== false) f.push('SS-5 a good bridge read as ' + JSON.stringify(good));
  /* SS-7: the demo's word is a real true, from the shell's own build, and picks the demo's App ID; the page and the shell name no other limit */
  let demo;
  try { demo = [true, 'yes', 1, undefined].map((v) => shellFn({ hrSteam: { available: true, demo: v, personaName: '', getAuthTicket: ticket } }).demo); } catch (e) { demo = e.message; }
  if (JSON.stringify(demo) !== '[true,false,false,false]') f.push('SS-7 the page reads demo as ' + JSON.stringify(demo));
  if (!/const DEMO = app\.isPackaged \? require\('\.\/package\.json'\)\.hrDemo === true : process\.env\.HR_DEMO === '1';/.test(src.main) || !/startSteam\(\{ isPackaged: app\.isPackaged, demo: DEMO \}\)/.test(src.main)) f.push('SS-7 the shell does not take the demo from its own package');
  if (!src.pack.includes("'-c.extraMetadata.hrDemo=true'") || JSON.parse(src.pkg).hrDemo !== undefined) f.push('SS-7 only pack-win.mjs --demo may mark a build as the demo');
  if (!/export const STEAM_DEMO_APP_ID = \d+;/.test(code(src.facts))) f.push('SS-7 the demo App ID is not in src/data/' + FACTS_FILE);
  return f;
}

function report(fails) {
  for (const m of fails) console.error('FAIL ' + m);
  return fails.length ? 1 : 0;
}

if (process.argv.includes('--selftest')) {
  const swap = (key, from, to) => ({ ...SOURCES, [key]: SOURCES[key].replace(from, to) });
  const MUTANTS = [
    ['SS-1 contextIsolation off', swap('main', 'contextIsolation: true', 'contextIsolation: false')],
    ['SS-1 nodeIntegration on', swap('main', 'nodeIntegration: false', 'nodeIntegration: true')],
    ['SS-1 sandbox off', swap('main', 'sandbox: true', 'sandbox: false')],
    ['SS-2 a second exposed name', swap('preload', 'contextBridge.exposeInMainWorld(', "contextBridge.exposeInMainWorld('ipc', ipcRenderer);\n  contextBridge.exposeInMainWorld(")],
    ['SS-2 no origin gate', swap('preload', 'if (window.location.origin === GAME_ORIGIN) {', 'if (true) {')],
    ['SS-3 an origin the server refuses', swap('main', "const GAME_ORIGIN = 'https://hearthrise.net'", "const GAME_ORIGIN = 'app://hearthrise'")],
    ['SS-4 no frame check', swap('main', "if (!frame || !isGameUrl(frame.url)) return { ok: false, error: 'not-the-game' };", '')],
    ['SS-3 the function answers another origin', swap('door', "export const ORIGIN = 'https://hearthrise.net'", "export const ORIGIN = 'https://play.hearthrise.net'")],
    ['SS-6 a literal App ID', swap('steam', 'steamworks.init(appId)', 'steamworks.init(480)')],
    ['SS-6 the shell keeps its own App ID', swap('steam', 'return demo ? facts.STEAM_DEMO_APP_ID : facts.STEAM_APP_ID;', 'return 1234560;')],
    ['SS-6 a second App ID', swap('steam', 'const NAME_MAX = 64;', 'const NAME_MAX = 64;\nconst APP_ID = 1234560;')],
    ['SS-6 the package leaves the file behind', swap('pkg', '"steam-sign-in.js"', '"another.js"')],
    ['SS-6 a ticket for another identity', swap('steam', 'getAuthTicketForWebApi(facts.STEAM_TICKET_IDENTITY,', "getAuthTicketForWebApi('hearthrise',")],
    ['SS-7 every build is the demo', swap('pkg', '"private": true,', '"private": true, "hrDemo": true,')],
    ['SS-7 the demo build is not marked', swap('pack', "'-c.extraMetadata.hrDemo=true', ", '')],
    ['SS-7 the shell forgets the demo', swap('main', 'demo: DEMO });', '});')],
    ['SS-6 the placeholder loses its name', swap('facts', 'export const STEAM_APP_ID = STEAM_PLACEHOLDER_APP_ID;', 'export const STEAM_APP_ID = process.env.ID;')],
  ];
  let missed = 0;
  const clean = check(SOURCES, steamShell, ALLOWED_ORIGINS);
  if (clean.length) { console.error('selftest: the clean tree is red'); process.exit(report(clean)); }
  for (const [name, src] of MUTANTS) {
    const changed = Object.keys(src).some((k) => src[k] !== SOURCES[k]);
    const caught = changed && check(src, steamShell, ALLOWED_ORIGINS).length > 0;
    console.log((caught ? 'caught ' : 'MISSED ') + name + (changed ? '' : ' (the mutation matched nothing)'));
    if (!caught) missed++;
  }
  for (const [name, fn] of [
    ['SS-5 any object passes', (w) => (w && w.hrSteam ? Object.freeze({ ...w.hrSteam }) : null)],
    ['SS-5 not frozen', (w) => { const s = steamShell(w); return s ? { ...s } : s; }],
    ['SS-5 the name is not cut', (w) => { const s = steamShell(w); return s ? Object.freeze({ ...s, personaName: w.hrSteam.personaName }) : s; }],
  ]) {
    const caught = check(SOURCES, fn, ALLOWED_ORIGINS).length > 0;
    console.log((caught ? 'caught ' : 'MISSED ') + name);
    if (!caught) missed++;
  }
  console.log(missed ? 'steam-shell selftest: ' + missed + ' mutant(s) missed' : 'steam-shell selftest: every mutant caught');
  process.exit(missed ? 1 : 0);
}

const fails = check(SOURCES, steamShell, ALLOWED_ORIGINS);
if (!fails.length) console.log('ok   steam-shell: window locked, one frozen bridge on ' + originOf(SOURCES.main) + ' (in the CORS allowlist), seam executed');
process.exit(report(fails));
