#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/ui-skin.mjs — THE NEW INTERFACE STAYS BEHIND ITS SWITCH, AND ITS WINDOWS FIT (owner 2026-12-21: off by default until the
// owner has played it; windows over the world in S, M and L, never a full-screen takeover; 1366×768 the smallest screen).
//
//   node tests/ui-skin.mjs             the guard
//   node tests/ui-skin.mjs --selftest  each check goes red on a planted defect
//
//   US-1  the switch: off unless asked (?ui=iron) or kept on this device; ?ui=off forgets it; a strange value is off
//   US-2  every CSS rule a sheet adds after its first "IRON ·" mark is scoped :root[data-ui="iron"] (or body[data-ui="iron"], which
//         mountUiSkin marks with it), so the switch off is today's game
//   US-3  the sizes: S and M at 1920 and 1366, L the World less its edges, capped; under the switch an L row lies over the dock
//   US-4  at 1366×768, with the switch on, every window with a size opens no wider than the World less its edges, and Inventory
//         stands beside Storage at 1920 without closing it
//   US-5  with the switch off, the window manager draws today's widths, row for row
//   US-6  iron-sizes.js repeats the window manager's edge and smallest width: they agree
// Exit: 0 green · 1 a check failed · 2 harness error.
// ci-step: client-guards | UI skin - the new interface stays behind its switch, and its windows fit
// ci-run: node tests/ui-skin.mjs
// ci-run: node tools/mutant-gate.mjs node tests/ui-skin.mjs --selftest
// mutant-anchors: none — every mutant is planted in memory
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickUiSkin } from '../src/render/ui-skin.js';
import { ironWidth, IRON_L_MAX } from '../src/shell/iron-sizes.js';
import * as WM from '../src/shell/window-manager.js';
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const STYLES = join(ROOT, 'src', 'styles');
const sheets = () => Object.fromEntries(readdirSync(STYLES).filter((f) => f.endsWith('.css')).map((f) => [f, readFileSync(join(STYLES, f), 'utf8')]));

/** The rules after a sheet's first IRON mark that are not scoped to the switch. Pure. */
export function unscoped(css) {
  const at = css.indexOf('/* ══ IRON ·');
  if (at < 0) return [];
  const body = css.slice(at).replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  for (const m of body.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    for (const sel of topLevel(m[1]).map((s) => s.trim()).filter(Boolean)) if (!/^(?::root|body)\[data-ui="iron"\]/.test(sel) && !/^(from|to|\d+%)$/.test(sel)) out.push(sel);
  }
  return out;
}

/* a selector list split at its own commas, never inside :is( ) or :where( ) */
function topLevel(list) {
  const out = [];
  let depth = 0, at = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === '(') depth++;
    else if (list[i] === ')') depth--;
    else if (list[i] === ',' && !depth) { out.push(list.slice(at, i)); at = i + 1; }
  }
  return out.concat(list.slice(at));
}

function wmAt(width, height, iron, windows = SHELL_WINDOWS) {
  return WM.createWindowManager({ windows, isPhone: () => false, world: () => ({ width, height }), reducedMotion: () => true, schedule: () => {}, iron: () => iron });
}

function checks(o = {}) {
  const pick = o.pick || pickUiSkin, width = o.ironWidth || ironWidth, css = o.sheets || sheets(), rows = o.rows || SHELL_WINDOWS;
  const bad = [], fail = (id, what) => bad.push(id + ' ' + what);
  /* US-1 */
  const p = (s, st) => pick(s, st);
  if (p('', null).skin !== '') fail('US-1', 'a device that never chose must have the current interface');
  if (p('?ui=iron', null).skin !== 'iron' || p('?ui=iron', null).store !== 'iron') fail('US-1', '?ui=iron must turn it on and keep it');
  if (p('?x=1', 'iron').skin !== 'iron' || p('?x=1', 'iron').store !== null) fail('US-1', 'a kept pick must hold over a reload, untouched');
  if (p('?ui=off', 'iron').skin !== '' || p('?ui=off', 'iron').store !== '') fail('US-1', '?ui=off must turn it off and forget it');
  if (p('?ui=glass', null).skin !== '' || p('', 'glass').skin !== '') fail('US-1', 'an unknown skin must be off');
  /* US-2 */
  for (const [f, text] of Object.entries(css)) for (const sel of unscoped(text)) fail('US-2', f + ': "' + sel + '" is not scoped :root[data-ui="iron"]');
  /* US-3 */
  if (width('s', 1920) !== 560 || width('m', 1920) !== 880) fail('US-3', 'S and M at 1920 must be 560 and 880');
  if (width('s', 1366) !== 456 || width('m', 1366) !== 800) fail('US-3', 'S and M at 1366 must be 456 and 800');
  if (width('l', 1366) !== 1366 - 2 * WM.DOCK_EDGE || width('l', 3440) !== IRON_L_MAX) fail('US-3', 'L must be the World less its edges, capped');
  /* US-4, US-5 */
  for (const r of rows) {
    if (!r.size || r.modal || r.home || r.resizable) continue;
    const wm = wmAt(1366, 768, true, rows);
    wm.open(r.id);
    const e = wm.layout().find((x) => x.id === r.id);
    if (!(width(r.size, 1366) <= 1366 - 2 * WM.DOCK_EDGE)) fail('US-4', r.id + ' (' + r.size + ') is ' + width(r.size, 1366) + ' px wide at 1366, wider than the World');
    if (e && e.width !== width(r.size, 1366) && e.width !== 1366 - 2 * WM.DOCK_EDGE) fail('US-4', r.id + ' must take its ' + r.size + ' width at 1366, drew ' + e.width);
    const off = wmAt(1920, 1080, false, rows);
    off.open(r.id);
    const f = off.layout().find((x) => x.id === r.id);
    if (!f || f.width !== Math.min(r.width, 1920 - 2 * WM.DOCK_EDGE) || f.size !== null) fail('US-5', r.id + ' must draw today\'s ' + r.width + ' px with the switch off, drew ' + (f && f.width));
  }
  const pair = wmAt(1920, 1080, true, rows);
  pair.open('storage'); pair.open('inventory');
  if (!(pair.isOpen('storage') && pair.isOpen('inventory'))) fail('US-4', 'Inventory must open beside Storage at 1920 without closing it');
  const over = wmAt(1920, 1080, true, rows);
  over.open('inventory'); over.open('hunts');
  if (!over.isOpen('inventory')) fail('US-3', 'an L window must lie over the dock, never close a docked one');
  /* US-6 */
  const src = readFileSync(join(ROOT, 'src', 'shell', 'iron-sizes.js'), 'utf8');
  const m = /const EDGE = (\d+), MIN_W = (\d+);/.exec(src);
  if (!m || +m[1] !== WM.DOCK_EDGE || +m[2] !== WM.RESIZE_MIN.w) fail('US-6', 'iron-sizes.js EDGE and MIN_W must equal window-manager.js DOCK_EDGE and RESIZE_MIN.w');
  return bad;
}

function selftest() {
  let n = 0;
  const say = (ok, what) => { console.log((ok ? '  ok    ' : '  FAILED ') + what); if (!ok) n++; };
  const has = (bad, id) => bad.some((b) => b.startsWith(id + ' '));
  say(!checks().length, 'the tree is green');
  say(has(checks({ pick: () => ({ skin: 'iron', store: null }) }), 'US-1'), 'US-1: a switch that is always on is red');
  say(has(checks({ pick: (s) => (/ui=off/.test(s) ? { skin: 'iron', store: 'iron' } : pickUiSkin(s, null)) }), 'US-1'), 'US-1: ?ui=off that leaves it on is red');
  say(has(checks({ sheets: { 'x.css': '.a{color:red}\n/* ══ IRON · hud ══ */\n.hs-win{color:var(--m-gold)}' } }), 'US-2'), 'US-2: an unscoped rule after the mark is red');
  say(!has(checks({ sheets: { 'x.css': '.a{color:red}\n/* ══ IRON · hud ══ */\n:root[data-ui="iron"] .hs-win{color:var(--m-gold)}' } }), 'US-2'), 'US-2: a scoped rule passes, and a rule before the mark is not its business');
  say(has(checks({ ironWidth: (s, w) => (s === 'm' ? 880 : ironWidth(s, w)) }), 'US-3'), 'US-3: an M that ignores the small screen is red');
  say(has(checks({ rows: SHELL_WINDOWS.map((r) => (r.id === 'inventory' ? { ...r, size: 'l', over: undefined } : r)), ironWidth: (s, w) => (s === 'l' ? w + 300 : ironWidth(s, w)) }), 'US-4'), 'US-4: a window wider than the 1366 World is red');
  say(has(checks({ rows: SHELL_WINDOWS.map((r) => (r.id === 'storage' ? { ...r, size: 'm', beside: undefined } : r)), ironWidth: (s, w) => (s === 'm' ? 1200 : ironWidth(s, w)) }), 'US-4'), 'US-4: Storage pushed off by the bag at 1920 is red');
  say(has(checks({ rows: SHELL_WINDOWS.map((r) => (r.id === 'inventory' ? { ...r, size: 's' } : r)), ironWidth: (s, w) => (s === 's' ? 300 : ironWidth(s, w)) }), 'US-5') || has(checks({ ironWidth: (s, w) => (s === 's' ? 300 : ironWidth(s, w)) }), 'US-4'), 'US-4/5: a width the manager does not draw is red');
  console.log(n ? `ui-skin selftest: ${n} FAILED` : 'ui-skin selftest: ok');
  return n ? 1 : 0;
}

try {
  if (process.argv.includes('--selftest')) process.exitCode = selftest();
  else {
    const bad = checks();
    for (const b of bad) console.log('  ✗ ' + b);
    console.log(bad.length ? `ui-skin: ${bad.length} problem(s)` : '✓ ui-skin: the switch is off by default, every IRON rule is scoped to it, and every sized window fits 1366');
    process.exitCode = bad.length ? 1 : 0;
  }
} catch (e) { console.error('ui-skin harness error:', e && e.stack || e); process.exitCode = 2; }
