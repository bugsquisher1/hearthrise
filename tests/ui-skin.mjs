#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/ui-skin.mjs — THE NEW INTERFACE STAYS BEHIND ITS SWITCH, AND ITS WINDOWS FIT (owner 2026-12-21: off by default until the
// owner has played it; windows over the world in S, M and L, never a full-screen takeover; 1366×768 the smallest screen).
//
//   node tests/ui-skin.mjs             the guard
//   node tests/ui-skin.mjs --selftest  each check goes red on a planted defect
//
//   US-1  the switch: off unless asked (?ui=iron), kept on this device or turned on by the team; ?ui=off keeps today's on a touch screen and is no pick on a computer (owner 2026-12-29), ?ui=auto forgets; a
//         strange value is no pick. The whole table of pick, team's word and screen (skinFor), and who is asked for the team's word before it draws
//   US-10 the team's word heard on an open page (status.json `ui`): "off" takes the new interface down at once and tells the page once, whatever
//         the device picked; "iron" waits for the next page; a file that could not be read changes nothing; Interface Style is offered only where
//         there is a choice, never on a computer, and a pick outlives the address's own ?ui=
//   US-2  every CSS rule a sheet adds after its first "IRON ·" mark is scoped :root[data-ui="iron"] (or body[data-ui="iron"], which
//         mountUiSkin marks with it), so the switch off is today's game
//   US-3  the sizes: S and M at 1920 and 1366, L the World less its edges, capped; under the switch an L row lies over the dock
//   US-4  at 1366×768, with the switch on, every window with a size opens no wider than the World less its edges, and Inventory
//         stands beside Storage at 1920 without closing it
//   US-5  with the switch off, the window manager draws today's widths, row for row
//   US-6  iron-sizes.js repeats the window manager's edge and smallest width: they agree
//   US-7  a phone draws today's game (critic 2026-12-21 P0-1, the coordinator's ruling for the owner): with the switch on and the phone
//         query matching, no data-ui, no iron.css and uiIron() false; the query changing under the page redraws it both ways, and tells
//         the page (UI_SKIN_EVENT) once a change; the switch off hears no change
//   US-8  one window opened from another (fin3: Inventory from the Hunt Report): under the switch, at 1366, 1920 and 2560, a centred
//         window a docked one opens over steps aside to the World's left, alone it stays centred, and with the switch off nothing moves;
//         a floating window's foot ends one gap above the dock where its column crosses it, and only there (window-fit.js footRoom); a docked
//         window is measured for the room under the target's frame at its content's height, its cap kept (window-fit.js needed)
//   US-9  today's interface names its own controls (the check of 2026-12-23: "Hunt Report" stood on the press that opens Hunt summary): with
//         the switch off no part it draws holds a word only the new interface has, with it on those parts do; a line that sends the player to a
//         press or a tab says its name as it is drawn, in English, Portuguese and Polish; a Talent never lists a figure of 0
//   US-11 one of its stylesheets lost on the way is asked for again until it comes: one dropped answer cost the visit its action bar and dock
// Exit: 0 green · 1 a check failed · 2 harness error.
// ci-step: client-guards | UI skin - the new interface stays behind its switch, and its windows fit
// ci-run: node tests/ui-skin.mjs
// ci-run: node tools/mutant-gate.mjs node tests/ui-skin.mjs --selftest
// mutant-anchors: none — every mutant is planted in memory
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMPUTER_QUERY, heardTeam, mountUiSkin, pickUiSkin, sheetLink, skinFor, uiIron, waitsForTeam, UI_SKIN_EVENT, UI_SKIN_KEY, UI_TEAM_KEY } from '../src/render/ui-skin.js';
import { setStyle, styleOffered } from '../src/render/ui-style.js';
import { MOBILE_QUERY } from '../src/render/mobile-query.js';
import { ironWidth, IRON_L_MAX } from '../src/shell/iron-sizes.js';
import * as WM from '../src/shell/window-manager.js';
import { footRoom as FOOT, needed as NEEDED } from '../src/shell/window-fit.js';
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';
import '../src/data/text/late/roads.js';
import '../src/data/text/late/ironhud.js';
import { TEXT } from './_text-table.mjs';
import { t } from '../src/data/player-text.js';
import { PACK as PT } from '../src/data/text/pt-BR/pack.js';
import { PACK as PL } from '../src/data/text/pl-PL/pack.js';
import { HUNT_TUTORIAL } from '../src/data/hunt-tutorial.js';
import { HELP_NOTES } from '../src/data/how-to-play.js';
import { ROADS } from '../src/data/roads.js';
import { saysAll } from '../src/shell/windows/talents/reading.js';
import { coachWords } from '../src/shell/key-words.js';
import { reportWord } from '../src/shell/piece-words.js';
import { alertDoor } from '../src/shell/widgets/alerts.js';
import { renderHuntTopbar } from '../src/shell/widgets/hunt-topbar.js';
import { renderActionBar } from '../src/shell/widgets/action-bar.js';
import { goHtml } from '../src/shell/windows/hunt-detail.js';
import { patchPlan } from '../src/shell/windows/company-pane.js';
import { renderDeath } from '../src/shell/windows/death.js';
import { renderAway } from '../src/shell/windows/away.js';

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

/* A page for mountUiSkin: <html>, <body> and <head> enough to hold data-ui and the sheet's <link>, a device store, and the phone query
   (MOBILE_QUERY only) that `phone(on)` flips as a resized window would. */
function fakePage({ stored = 'iron', search = '', phone = false, team = null, computer = true } = {}) {
  const el = () => { const a = {}; return { setAttribute: (k, v) => { a[k] = String(v); }, getAttribute: (k) => (k in a ? a[k] : null), removeAttribute: (k) => { delete a[k]; } }; };
  const links = [];
  const head = { insertBefore: (l, at) => { links.splice(at ? links.indexOf(at) : links.length, 0, l); l.parentNode = head;
    Object.defineProperty(l, 'nextSibling', { configurable: true, get: () => links[links.indexOf(l) + 1] || null }); l.remove = () => { links.splice(links.indexOf(l), 1); l.parentNode = null; }; } };
  const doc = { documentElement: el(), body: el(), head, createElement: () => el(),
    querySelector: (q) => (q === 'link[data-ui-sheet="iron"]' ? links.find((l) => l.getAttribute('data-ui-sheet') === 'iron') || null : null) };
  const kept = { [UI_SKIN_KEY]: stored, [UI_TEAM_KEY]: team }, went = [];
  const mq = { matches: phone, heard: [], addEventListener: (t, fn) => { if (t === 'change') mq.heard.push(fn); } };
  const told = [];
  const win = { document: doc, location: { search, href: 'https://h.test/play.html' + search, reload: () => { went.push('reload'); }, replace: (u) => { went.push(u); } }, HearthriseStorage: { get: (k) => kept[k] ?? null, set: (k, v) => { kept[k] = v; }, remove: (k) => { delete kept[k]; } },
    matchMedia: (q) => (q === MOBILE_QUERY ? mq : { matches: q === COMPUTER_QUERY && computer, addEventListener() {} }),
    CustomEvent: class { constructor(type, o) { this.type = type; this.detail = o && o.detail; } }, dispatchEvent: (e) => { told.push(e.type + ':' + e.detail); return true; } };
  const state = () => ({ html: doc.documentElement.getAttribute('data-ui'), body: doc.body.getAttribute('data-ui'), sheets: links.length, iron: uiIron(doc) });
  return { win, state, told, kept, went, phone(on) { mq.matches = on; for (const fn of mq.heard.slice()) fn({ matches: on }); }, heard: () => mq.heard.length,
    add(name) { const l = el(); l.setAttribute('data-ui-sheet', name); head.insertBefore(l, null); }, order: () => links.map((l) => l.getAttribute('data-ui-sheet')).join() };
}
const drawsNothing = (s) => s.html === null && s.body === null && s.sheets === 0 && s.iron === false;
const drawsIron = (s) => s.html === 'iron' && s.body === 'iron' && s.sheets === 1 && s.iron === true;

/* the dock's own rules (Settings Keep several windows open, on): one window at a time is shell-core W31's to play (window-manager.js `stack`) */
function wmAt(width, height, iron, windows = SHELL_WINDOWS) {
  return WM.createWindowManager({ windows, isPhone: () => false, world: () => ({ width, height }), reducedMotion: () => true, schedule: () => {}, iron: () => iron, stack: () => true });
}

/* ── US-9: THE PARTS BOTH INTERFACES DRAW, AND THE LINES THAT NAME A CONTROL ── */
const page = (iron) => ({ documentElement: { getAttribute: (k) => (k === 'data-ui' && iron ? 'iron' : null) } });
/* an element that keeps what is written on it, its parts made as they are asked for */
const box = () => { const at = {}, kids = {}; return { textContent: '', hidden: false, disabled: false, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  setAttribute: (k, v) => { at[k] = String(v); }, getAttribute: (k) => (k in at ? at[k] : null), removeAttribute: (k) => { delete at[k]; }, querySelector: (q) => (kids[q] = kids[q] || box()),
  said: () => [at.title, ...Object.values(kids).flatMap((k) => [k.textContent, ...k.said()])].filter(Boolean) }; };
const wordsIn = (html) => [...String(html).matchAll(/(?:aria-label|title)="([^"]*)"|>([^<>]+)</g)].map((m) => (m[1] || m[2] || '').trim()).filter(Boolean);
const card = (id) => HUNT_TUTORIAL.find((c) => c.id === id);
/** Every word of the parts both interfaces draw, as `iron` draws them. */
export function partWords(iron) {
  const doc = page(iron), character = { slot: 0, read: (k) => (k === 'company' ? { wear_upgrades: true } : null) }, ctx = { doc, character, glyphs: {}, peers: () => [] };
  const plan = box(), run = { action: 'restart', session: null, button: 'x' };
  patchPlan(plan, ctx, { hunt: 'mill_cellar', armed: false, pending: false });
  const says = [reportWord(doc), alertDoor(ctx, run, false).words, ...plan.said(), ...[false, true].map((inWin) => coachWords({ ...card('talent_point'), textIn: card('talent_point').inWindow }, inWin, false, iron).text)];
  /* these draw the new interface by other code, so only today's is asked of them here */
  return iron ? says : says.concat([renderHuntTopbar({}), renderActionBar({ glyphs: {} }), goHtml(), renderDeath({}), renderAway()].flatMap(wordsIn));
}
const NEW_ONLY = ['summary.ir_title', 'hud.ir_report', 'hunts.ir_plan_tip', 'hunts.ir_go_as', 'coach.iron_talents', 'ironhud.combat_settings', 'ironhud.combat_more'];
const BOTH_WAYS = ['summary.ir_title', 'hunts.ir_plan_tip', 'coach.iron_talents'];
/* a line, and the names it must hold: an id of the table, or a sentence of the data (found in a pack by its English) */
const help = HELP_NOTES.find((n) => n.id === 'loot');
const NAMES = [
  ['away.card_summary', [SHELL_WINDOWS.find((w) => w.id === 'hunt-summary').label]],
  ['hunts.plan_saved', ['away.carry_press']], ['hunts.plan_tip', ['away.carry_press']], ['hunts.ir_plan_saved', ['summary.rp_start_next']], ['hunts.ir_plan_tip', ['summary.rp_start_next']],
  ['shop.market_closed_body', ['market.my_listings']], ['widgets.more_fight_settings', ['bar.tip_more']],
  [help.text, ['shop.sell_junk', 'stall.sell_spare_none', 'controls.dispatch_loot']],
];
const isId = (s) => /^[a-z]+\.[a-z_]+$/.test(s), hashed = (s) => s.replace(/\d+(?:[.,]\d+)*/g, '#');
const row = (id) => { const [surface, key] = id.split('.'); return TEXT[surface][key]; };
const READ = { en: (s) => (isId(s) ? row(s) : s), 'pt-BR': (s) => (isId(s) ? PT.rows[s] : PT.src[hashed(s)] || PT.src[s]), 'pl-PL': (s) => (isId(s) ? PL.rows[s] : PL.src[hashed(s)] || PL.src[s]) };

/** US-9 over the words given: [what is wrong]. */
export function ownNames({ words = partWords, read = READ, rows = saysAll } = {}) {
  const bad = [], off = words(false), on = words(true);
  for (const id of NEW_ONLY) if (off.includes(t(id))) bad.push('with the switch off a part reads "' + t(id) + '" (' + id + '), a name only the new interface has');
  for (const id of BOTH_WAYS) if (!on.includes(t(id))) bad.push('with the switch on no part reads "' + t(id) + '" (' + id + ')');
  for (const [lang, say] of Object.entries(read)) for (const [line, names] of NAMES) for (const n of names) {
    const s = say(line), name = say(n);
    if (!s || !name || !s.toLowerCase().includes(name.toLowerCase())) bad.push(lang + ': "' + (s || line) + '" does not name "' + (name || n) + '" as it is drawn');
  }
  let read0 = 0;
  for (const r of ROADS) for (const o of [...r.c1, ...r.c2, { n: r.n, fx: r.rank }, { n: r.vow.n, fx: r.vow.fx.concat(r.vow.cost) }]) {
    const said = rows(o.fx, r.weapon).join(' / ');
    if (said) read0++;
    if (/(^|[^\d.,])0(s|%|$|[^\d.,])/m.test(said)) bad.push('the Talent ' + o.n + ' lists a figure of 0: ' + said);
  }
  if (read0 < ROADS.length * 6) bad.push('only ' + read0 + ' Talents list their figures');
  return bad;
}

/* the device's pick, the team's word, a computer: the skin */
const TABLE = [['', '', true, ''], ['', '', false, ''], ['iron', '', true, 'iron'], ['iron', '', false, 'iron'], ['off', '', true, ''],
  ['', 'iron', true, 'iron'], ['', 'iron', false, ''], ['iron', 'iron', false, 'iron'], ['off', 'iron', true, ''],
  ['', 'off', true, ''], ['iron', 'off', true, ''], ['iron', 'off', false, ''], ['off', 'off', true, '']];

function checks(o = {}) {
  const pick = o.pick || pickUiSkin, width = o.ironWidth || ironWidth, css = o.sheets || sheets(), rows = o.rows || SHELL_WINDOWS;
  const bad = [], fail = (id, what) => bad.push(id + ' ' + what);
  /* US-1 */
  const p = (s, st) => pick(s, st);
  if (p('', null).pick !== '') fail('US-1', 'a device that never chose holds no pick');
  if (p('?ui=iron', null).pick !== 'iron' || p('?ui=iron', null).store !== 'iron') fail('US-1', '?ui=iron must turn it on and keep it');
  if (p('?x=1', 'iron').pick !== 'iron' || p('?x=1', 'iron').store !== null) fail('US-1', 'a kept pick must hold over a reload, untouched');
  if (p('?ui=off', 'iron').pick !== 'off' || p('?ui=off', 'iron').store !== 'off') fail('US-1', '?ui=off must pick today\'s and keep it');
  if (p('?ui=auto', 'off').pick !== '' || p('?ui=auto', 'off').store !== '') fail('US-1', '?ui=auto must forget the pick');
  if (p('?ui=glass', null).pick !== '' || p('', 'glass').pick !== '') fail('US-1', 'an unknown skin must be no pick');
  const stands = o.skinFor || skinFor;
  for (const [pk, team, pc, want] of TABLE) if (stands(pk, team, pc) !== want) fail('US-1', 'picked ' + JSON.stringify(pk) + ', the team says ' + JSON.stringify(team) + ', ' + (pc ? 'a computer' : 'a touch screen') + ': must be ' + JSON.stringify(want));
  const waits = (x) => (o.waits || waitsForTeam)(fakePage(x).win);
  if (!waits({ stored: null }) || !waits({ stored: null, team: 'iron' })) fail('US-1', 'a computer that never picked must hear the team before it draws');
  for (const x of [{ stored: 'iron' }, { stored: 'off', computer: false }, { stored: null, search: '?ui=iron' }, { stored: null, phone: true }, { stored: null, computer: false }]) if (waits(x)) fail('US-1', 'a page whose interface the team\'s word cannot turn on waits for it: ' + JSON.stringify(x));
  for (const x of [{ stored: 'off' }, { stored: null, search: '?ui=off' }]) {
    const g = fakePage({ ...x, team: 'iron' }), t = fakePage({ ...x, team: 'iron', computer: false });
    (o.mount || mountUiSkin)(g.win); (o.mount || mountUiSkin)(t.win);
    if (!drawsIron(g.state()) || !waits({ ...x, team: 'iron' })) fail('US-1', 'a computer that went back to the old interface must open the new one: ' + JSON.stringify([x, g.state()]));
    if (!drawsNothing(t.state())) fail('US-1', 'a tablet that picked today\'s must keep it: ' + JSON.stringify([x, t.state()]));
  }
  /* US-10 */
  const hear = o.heard || heardTeam, drawn = (x) => { const g = fakePage(x); (o.mount || mountUiSkin)(g.win); return g; };
  for (const x of [{ stored: null, team: 'iron' }, { stored: 'iron' }]) {
    const g = drawn(x);
    if (!drawsIron(g.state())) fail('US-10', 'must draw the new interface before the team\'s "off": ' + JSON.stringify(x));
    hear(g.win, null);
    if (!drawsIron(g.state()) || g.told.length || g.kept[UI_TEAM_KEY] !== (x.team || null)) fail('US-10', 'a file that could not be read changed the page: ' + JSON.stringify([x, g.state(), g.told, g.kept]));
    hear(g.win, 'off'); hear(g.win, 'off');
    if (!drawsNothing(g.state()) || g.told.join() !== UI_SKIN_EVENT + ':') fail('US-10', 'the team\'s "off" must take it down at once and tell the page once: ' + JSON.stringify([x, g.state(), g.told]));
    g.phone(true); g.phone(false);
    if (!drawsNothing(g.state()) || !drawsNothing(drawn({ ...x, team: g.kept[UI_TEAM_KEY] }).state())) fail('US-10', 'the team\'s "off" must hold through a size change and on the next page: ' + JSON.stringify(x));
  }
  const later = drawn({ stored: null });
  hear(later.win, 'iron');
  if (!drawsNothing(later.state()) || later.told.length || later.kept[UI_TEAM_KEY] !== 'iron') fail('US-10', 'turned on, an open page must keep today\'s until it loads again: ' + JSON.stringify([later.state(), later.told, later.kept]));
  const offers = (x) => (o.offered || styleOffered)(fakePage(x).win);
  if (offers({ stored: null }) || offers({ stored: 'iron', team: 'off' }) || offers({ stored: 'iron', team: 'off', phone: true, computer: false }) || ['iron', 'off', null].some((stored) => offers({ stored, team: 'iron' }))) fail('US-10', 'Interface Style is offered where there is nothing to pick');
  if (['iron', 'off', null].some((stored) => [false, true].some((phone) => !offers({ stored, phone, team: 'iron', computer: false }) || !offers({ stored, phone, computer: false })))) fail('US-10', 'Interface Style is missing where the player can pick');
  const swap = fakePage({ stored: null, team: 'iron', search: '?ui=iron&friend=abcdefghij&phone=new' });
  (o.setStyle || setStyle)(swap.win, 'off');
  if (swap.kept[UI_SKIN_KEY] !== 'off' || swap.kept['hr-phone-look'] !== 'old' || swap.went.join() !== 'https://h.test/play.html?friend=abcdefghij') fail('US-10', 'a pick must be kept and the page loaded again without the address\'s own ?ui= and ?phone=: ' + JSON.stringify([swap.kept, swap.went]));
  (o.setStyle || setStyle)(swap.win, 'iron');
  if (swap.kept[UI_SKIN_KEY] !== 'iron' || swap.kept['hr-phone-look']) fail('US-10', 'New must leave no word of the phone look on the device (the way back to v0.3.64): ' + JSON.stringify(swap.kept));
  /* US-2 */
  for (const [f, text] of Object.entries(css)) for (const sel of unscoped(text)) fail('US-2', f + ': "' + sel + '" is not scoped :root[data-ui="iron"]');
  /* US-3 */
  if (width('s', 1920) !== 560 || width('m', 1920) !== 880) fail('US-3', 'S and M at 1920 must be 560 and 880');
  if (width('s', 1366) !== 456 || width('m', 1366) !== 800) fail('US-3', 'S and M at 1366 must be 456 and 800');
  if (width('l', 1366) !== 1366 - 2 * WM.DOCK_EDGE || width('l', 3440) !== IRON_L_MAX) fail('US-3', 'L must be the World less its edges, capped');
  /* US-4, US-5 */
  for (const r of rows) {
    if (!r.size || r.modal || r.home || r.resizable) continue;
    const wm = (o.wmAt || wmAt)(1366, 768, true, rows);
    wm.open(r.id);
    const e = wm.layout().find((x) => x.id === r.id);
    const own = r.shortWidth || r.ironWidth || 0;   // 1366 is a small World (shortWidth: Training's three columns); a row drawn to its art's own width (Inventory: eight sockets, the doll, the numbers)
    if (own) {
      if (!e || e.width !== Math.min(own, 1366 - 2 * WM.DOCK_EDGE)) fail('US-4', r.id + ' must draw its own ' + own + ' px, no wider than the World, drew ' + (e && e.width));
    } else if (!(width(r.size, 1366) <= 1366 - 2 * WM.DOCK_EDGE)) fail('US-4', r.id + ' (' + r.size + ') is ' + width(r.size, 1366) + ' px wide at 1366, wider than the World');
    if (!own && e && e.width !== width(r.size, 1366) && e.width !== 1366 - 2 * WM.DOCK_EDGE) fail('US-4', r.id + ' must take its ' + r.size + ' width at 1366, drew ' + e.width);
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
  /* US-8 */
  const foot = o.footRoom || FOOT;
  for (const w of [1366, 1920, 2560]) {
    const at = (on, ids) => { const wm = (o.wmAt || wmAt)(w, Math.round(w * 9 / 16), on, rows); for (const id of ids) wm.open(id); return wm.layout().find((x) => x.id === 'hunt-summary'); };
    const both = at(true, ['hunt-summary', 'inventory']), alone = at(true, ['hunt-summary']), off = at(false, ['hunt-summary', 'inventory']);
    if (!both || !both.aside) fail('US-8', 'at ' + w + ' the Hunt Report stays centred under the Inventory it opened');
    if (!alone || alone.aside) fail('US-8', 'at ' + w + ' the Hunt Report alone stepped aside');
    if (off && off.aside) fail('US-8', 'at ' + w + ' with the switch off the Hunt Report stepped aside');
  }
  const dock = { left: 1172, top: 600, width: 180, height: 154 };
  if (foot(990, 472, 768, [dock], 12) !== 588) fail('US-8', 'a floating window over the dock\'s column may reach y ' + foot(990, 472, 768, [dock], 12) + ', not one gap above the dock (588)');
  if (foot(109, 472, 768, [dock], 12) !== 756) fail('US-8', 'a floating window beside the dock is held by it: y ' + foot(109, 472, 768, [dock], 12));
  /* ...and a docked window is placed under the target's frame by the height its content needs, not the cap the last pass gave it (Work cut at 1366); a list
     scrolled in it, which the browser pulls up while the cap is off, stands where it stood (2026-12-23) */
  const list = { scrollTop: 36 };
  const capped = { style: { maxHeight: '359px' }, querySelectorAll: () => [list], querySelector: () => null, get offsetHeight() { if (this.style.maxHeight) return 359; list.scrollTop = 10; return 520; } };
  const need = (o.needed || NEEDED)(capped);
  if (need !== 520 || capped.style.maxHeight !== '359px') fail('US-8', 'a capped window measures ' + need + ' px with its cap ' + JSON.stringify(capped.style.maxHeight) + ', not the 520 its content needs, cap kept');
  if (list.scrollTop !== 36) fail('US-8', 'a list scrolled to 36 px stands at ' + list.scrollTop + ' after its window was measured');
  /* ...counting what a trim took from its body: Loadouts, trimmed at 1366x641, "fit" and left its Save under the scroll */
  const trimmed = { ...{ style: { maxHeight: '359px' } }, offsetHeight: 359, querySelectorAll: () => [], querySelector: () => ({ style: { maxHeight: '300px' }, scrollHeight: 420, clientHeight: 300 }) };
  if ((o.needed || NEEDED)(trimmed) !== 479) fail('US-8', 'a trimmed window measures ' + (o.needed || NEEDED)(trimmed) + ' px, not the 479 its content needs');
  /* US-6 */
  const src = readFileSync(join(ROOT, 'src', 'shell', 'iron-sizes.js'), 'utf8');
  const m = /const EDGE = (\d+), MIN_W = (\d+);/.exec(src);
  if (!m || +m[1] !== WM.DOCK_EDGE || +m[2] !== WM.RESIZE_MIN.w) fail('US-6', 'iron-sizes.js EDGE and MIN_W must equal window-manager.js DOCK_EDGE and RESIZE_MIN.w');
  /* US-9 */
  for (const b of ownNames(o.own)) fail('US-9', b);
  /* US-7 */
  const mount = o.mount || mountUiSkin;
  const ph = fakePage({ phone: true });
  const drawnOnPhone = mount(ph.win);
  if (drawnOnPhone !== '' || !drawsNothing(ph.state())) fail('US-7', 'a phone with the switch on must draw today\'s game (no data-ui, no iron.css, uiIron false), drew ' + JSON.stringify([drawnOnPhone, ph.state()]));
  ph.phone(false);
  if (!drawsIron(ph.state()) || ph.told.join() !== UI_SKIN_EVENT + ':iron') fail('US-7', 'the window grown past the phone query must draw the new interface and tell the page once, drew ' + JSON.stringify([ph.state(), ph.told]));
  ph.phone(true);
  if (!drawsNothing(ph.state()) || ph.told.length !== 2) fail('US-7', 'the window back under the phone query must draw today\'s game again and tell the page, drew ' + JSON.stringify([ph.state(), ph.told]));
  const desk = fakePage({ phone: false });
  if (mount(desk.win) !== 'iron' || !drawsIron(desk.state())) fail('US-7', 'a desktop with the switch on must draw the new interface, drew ' + JSON.stringify(desk.state()));
  /* small and large again, the sheet is back where it stood, before the ones that add to it (T133: the action bar and the dock hid until a reload) */
  desk.add('iron-hud'); desk.phone(true); desk.phone(false);
  if (desk.order() !== 'iron,iron-hud') fail('US-7', 'after a phone-sized window iron.css must stand before the HUD\'s own sheet, the order is ' + desk.order());
  const off = fakePage({ stored: null, phone: false });
  mount(off.win); off.phone(true); off.phone(false);
  if (!drawsNothing(off.state()) || off.told.length) fail('US-7', 'with the switch off a size change must draw nothing and tell nobody, drew ' + JSON.stringify([off.state(), off.told]));
  /* US-11 */
  const pauses = [], links = [], real = globalThis.setTimeout, home = {};
  const page = { createElement: () => { const l = { parentNode: home, setAttribute() {}, replaceWith(x) { l.parentNode = null; links.push(x); } }; return l; } };
  try {
    globalThis.setTimeout = /** @type {any} */ ((f, ms) => { pauses.push(ms); f(); });
    links.push((o.sheetLink || sheetLink)(page, 'iron', 'iron.css?v=1'));
    for (let i = 0; i < 4; i++) { const l = links.at(-1); if (l.onerror) l.onerror(); }
    const last = links.at(-1);
    if (pauses.join() !== '1000,3000,8000,8000' || links.length !== 5 || last.href !== 'iron.css?v=1' || last.rel !== 'stylesheet') fail('US-11', 'a stylesheet lost four times must be asked for again after 1, 3, 8 and 8 s, was after ' + pauses.join() + ' (' + links.length + ' asks)');
    last.parentNode = null; if (last.onerror) last.onerror();
    if (links.length !== 5) fail('US-11', 'a stylesheet taken out of the page (today\'s game again) must not be asked for again');
  } finally { globalThis.setTimeout = real; }
  return bad;
}

function selftest() {
  let n = 0;
  const say = (ok, what) => { console.log((ok ? '  ok    ' : '  FAILED ') + what); if (!ok) n++; };
  const has = (bad, id) => bad.some((b) => b.startsWith(id + ' '));
  say(!checks().length, 'the tree is green');
  say(has(checks({ sheetLink: (d, n, href) => Object.assign(d.createElement('link'), { rel: 'stylesheet', href }) }), 'US-11'), 'US-11: a lost stylesheet nobody asks for again is red');
  say(has(checks({ pick: () => ({ pick: 'iron', store: null }) }), 'US-1'), 'US-1: a switch that is always on is red');
  say(has(checks({ pick: (s) => (/ui=off/.test(s) ? { pick: 'iron', store: 'iron' } : pickUiSkin(s, null)) }), 'US-1'), 'US-1: ?ui=off that leaves it on is red');
  say(has(checks({ skinFor: (a, b, c) => skinFor(a, b === 'off' ? '' : b, c) }), 'US-1'), 'US-1: a pick that beats the team\'s "off" is red');
  say(has(checks({ skinFor: (a, b) => skinFor(a, b, true) }), 'US-1'), 'US-1: the new interface turned on for a tablet is red');
  say(has(checks({ mount: (w) => { const m = w.matchMedia; w.matchMedia = (q) => (q === COMPUTER_QUERY && w.HearthriseStorage.get(UI_SKIN_KEY) === 'off' ? { matches: false, addEventListener() {} } : m(q)); return mountUiSkin(w); } }), 'US-1'), 'US-1: a computer left on the old interface is red');
  say(has(checks({ waits: () => false }), 'US-1'), 'US-1: a first visit drawn before the team is heard is red');
  say(has(checks({ waits: () => true }), 'US-1'), 'US-1: a phone that waits for the team is red');
  say(has(checks({ heard: (w, said) => { if (said !== 'off') heardTeam(w, said); else w.HearthriseStorage.set(UI_TEAM_KEY, said); } }), 'US-10'), 'US-10: an "off" that waits for the next page is red');
  say(has(checks({ heard: (w, said) => heardTeam(w, said === null ? 'off' : said) }), 'US-10'), 'US-10: a file that could not be read taken for "off" is red');
  say(has(checks({ offered: () => true }), 'US-10'), 'US-10: Interface Style offered to everyone is red');
  say(has(checks({ setStyle: (w, v) => { w.HearthriseStorage.set(UI_SKIN_KEY, v); w.location.reload(); } }), 'US-10'), 'US-10: a pick the address takes back is red');
  say(has(checks({ setStyle: (w, v) => { setStyle(w, v); if (v === 'iron') w.HearthriseStorage.set('hr-phone-look', 'new'); } }), 'US-10'), 'US-10: a word of New left on the phone is red');
  say(has(checks({ needed: (w) => { const was = w.style.maxHeight; w.style.maxHeight = ''; const h = w.offsetHeight; w.style.maxHeight = was; return h; } }), 'US-8'), 'US-8: a measure that forgets a trimmed body is red');
  say(has(checks({ sheets: { 'x.css': '.a{color:red}\n/* ══ IRON · hud ══ */\n.hs-win{color:var(--m-gold)}' } }), 'US-2'), 'US-2: an unscoped rule after the mark is red');
  say(!has(checks({ sheets: { 'x.css': '.a{color:red}\n/* ══ IRON · hud ══ */\n:root[data-ui="iron"] .hs-win{color:var(--m-gold)}' } }), 'US-2'), 'US-2: a scoped rule passes, and a rule before the mark is not its business');
  say(has(checks({ ironWidth: (s, w) => (s === 'm' ? 880 : ironWidth(s, w)) }), 'US-3'), 'US-3: an M that ignores the small screen is red');
  say(has(checks({ rows: SHELL_WINDOWS.map((r) => (r.id === 'inventory' ? { ...r, size: 'l', over: undefined } : r)), ironWidth: (s, w) => (s === 'l' ? w + 300 : ironWidth(s, w)) }), 'US-4'), 'US-4: a window wider than the 1366 World is red');
  say(has(checks({ rows: SHELL_WINDOWS.map((r) => (r.id === 'storage' ? { ...r, size: 'm', beside: undefined } : r)), ironWidth: (s, w) => (s === 'm' ? 1200 : ironWidth(s, w)) }), 'US-4'), 'US-4: Storage pushed off by the bag at 1920 is red');
  /* a class some docked row still takes its width from (one with a width of its own never reads it, and no plain S row is left) */
  const sized = SHELL_WINDOWS.find((r) => r.size && r.size !== 'l' && !r.ironWidth && !r.modal && !r.home && !r.resizable);
  say(!!sized && has(checks({ ironWidth: (s, w) => (s === sized.size ? 300 : ironWidth(s, w)) }), 'US-4'), 'US-4: a width the manager does not draw is red');
  say(has(checks({ wmAt: (w, h, on, rows) => wmAt(w, h, on, rows.map(({ ironWidth: own, besideWidth: bw, shortWidth: sw, ...r }) => r)) }), 'US-4'), 'US-4: a window manager that forgets a row\'s own width is red');
  say(has(checks({ mount: (w) => mountUiSkin({ ...w, matchMedia: undefined }) }), 'US-7'), 'US-7: a switch that never asks the phone query is red');
  say(has(checks({ mount: (w) => mountUiSkin({ ...w, matchMedia: (q) => { const m = w.matchMedia(q); return { matches: m.matches, addEventListener() {} }; } }) }), 'US-7'), 'US-7: a switch that reads the phone once and never follows it is red');
  say(has(checks({ mount: (w) => mountUiSkin({ ...w, dispatchEvent: () => true }) }), 'US-7'), 'US-7: a redraw the page never hears of is red');
  say(has(checks({ mount: (w) => { const put = w.document.head.insertBefore; w.document.head.insertBefore = (l) => put(l, null); return mountUiSkin(w); } }), 'US-7'), 'US-7: iron.css put back last, over the HUD\'s own sheet, is red');
  const laid = (f) => ({ wmAt: (...a) => { const wm = wmAt(...a); const lay = wm.layout; wm.layout = () => lay().map(f); return wm; } });
  say(has(checks(laid((m) => Object.assign(m, { aside: false }))), 'US-8'), 'US-8: a Hunt Report left centred under the Inventory it opened is red');
  say(has(checks(laid((m) => Object.assign(m, { aside: !!m.modal }))), 'US-8'), 'US-8: a centred window that steps aside alone is red');
  say(has(checks({ needed: (w) => w.offsetHeight }), 'US-8'), 'US-8: a window measured at its last cap is red');
  say(has(checks({ needed: (w) => { w.style.maxHeight = ''; return w.offsetHeight; } }), 'US-8'), 'US-8: a measure that drops the cap is red');
  say(has(checks({ footRoom: (l, w, h, f, g) => h - g }), 'US-8'), 'US-8: a floating window let down under the dock is red');
  say(has(checks({ footRoom: (l, w, h, f, g) => Math.min(h, ...f.map((q) => q.top)) - g }), 'US-8'), 'US-8: a dock that holds windows outside its column is red');
  const own = (x) => has(checks({ own: x }), 'US-9');
  say(own({ words: () => partWords(true) }), 'US-9: today\'s interface with the new one\'s names is red');
  say(own({ words: () => partWords(false) }), 'US-9: the new interface with today\'s names is red');
  for (const id of NEW_ONLY) say(own({ words: (iron) => partWords(iron).concat(iron ? [] : t(id)) }), 'US-9: "' + t(id) + '" on a part of today\'s is red');
  for (const lang of Object.keys(READ)) for (const [line, names] of NAMES) for (const nm of names) say(own({ read: { [lang]: (s) => (s === nm ? 'Another Name' : READ[lang](s)) } }), 'US-9: ' + lang + ', ' + nm + ' renamed under "' + String(READ[lang](line)).split('\n')[0].slice(0, 40) + '" is red');
  say(own({ rows: () => ['Cooldown 0s'] }), 'US-9: a Talent that lists "Cooldown 0s" is red');
  say(own({ rows: () => [] }), 'US-9: Talents that list no figure at all are red');
  console.log(n ? `ui-skin selftest: ${n} FAILED` : 'ui-skin selftest: ok');
  return n ? 1 : 0;
}

try {
  if (process.argv.includes('--selftest')) process.exitCode = selftest();
  else {
    const bad = checks();
    for (const b of bad) console.log('  ✗ ' + b);
    console.log(bad.length ? `ui-skin: ${bad.length} problem(s)` : '✓ ui-skin: the switch is off by default and draws nothing on a phone, every IRON rule is scoped to it, every sized window fits 1366, and today\'s interface names its own controls');
    process.exitCode = bad.length ? 1 : 0;
  }
} catch (e) { console.error('ui-skin harness error:', e && e.stack || e); process.exitCode = 2; }
