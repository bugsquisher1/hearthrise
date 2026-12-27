#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/first-screen.mjs — A NEW ACCOUNT'S FIRST SCREEN: CHAT SMALL, THE ACCOUNT'S PRESSES IN THE MENU (02-architecture.md 8b.4, lane/ux-first-screen-2).
//
//   FS-1  Hero list and Sign out are the Menu's: the Menu group names both (data-app, the app's own presses), the open Menu draws
//         them after its windows, and they are a menu's lines (the arrows walk to them)
//   FS-2  Chat starts small: a hero with no pick has Chat shut at the start (its small form is the peek), a row with no small form still opens
//         by itself, and the player's own pick (on) opens Chat at the start again
//   FS-3  the small form says the newest two lines of the tab the window would open on (Global, the player's pick, never the Combat log),
//         an item link by its label, a notice with no speaker; a press opens the window; it is gone while the window is open
//   FS-4  the plate is a HUD widget with a renderer, off on a phone, in Chat's corner, and the Chat row names it as its small form
//
//   node tests/first-screen.mjs
// mutant-anchors: none — plain test, no --mutate
// ci-step: client-guards | First screen - Chat small, Character list and Sign out in the Menu
// ci-run: node tests/first-screen.mjs
// ════════════════════════════════════════════════════════════════════════
import { LAUNCHER_GROUPS, MENU_ACCOUNT, SHELL_WINDOWS } from '../src/data/shell-windows.js';
import { HUD_WIDGETS } from '../src/data/hud-widgets.js';
import { WIDGET_RENDERERS } from '../src/shell/renderers.js';
import { renderLaunchers } from '../src/shell/launcher.js';
import { actMenu } from '../src/shell/launcher-menu.js';
import { startShut } from '../src/shell/start-open.js';
import { peekLines, renderChatPeek, PEEK_LINES } from '../src/shell/widgets/chat-peek.js';

let fails = 0;
const check = (id, ok, msg) => { if (!ok) { fails++; console.log('  ✗ ' + id + ' ' + msg); } else console.log('  ✓ ' + id + ' ' + msg); };

const LV = { xp: 100, level: 1, into: 1, need: 100 };
const hero = (residue = {}) => ({ slot: 0, read: (k) => (k === 'level' ? LV : null), record: { residue } });

/* FS-1 */
{
  const menu = LAUNCHER_GROUPS.find((g) => g.id === 'menu');
  check('FS-1', !!menu && JSON.stringify((menu.account || []).map((p) => p.app)) === '["characters","sign-out"]', 'the Menu group holds Hero List and Sign Out (' + JSON.stringify(menu && menu.account) + ')');
  check('FS-1', LAUNCHER_GROUPS.filter((g) => g.account).length === 1 && menu.account === MENU_ACCOUNT, 'one group holds them, the catalogue\'s one list');
  /* the row drawn with the Menu open: a fake window manager and a shell element the menu press needs */
  const h = hero();
  const wm = { isOpen: () => false, openIds: () => [], rows: () => SHELL_WINDOWS };
  const doc = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };
  const el = { isConnected: false, ownerDocument: doc, querySelector: () => null, hasAttribute: () => true, setAttribute() {}, addEventListener() {}, style: { setProperty() {} } };
  const ctx = { wm, peers: () => [h], character: h, glyphs: {}, hud: { isShown: () => false } };
  actMenu(ctx, el, 'launch-group', { type: 'click' }, { getAttribute: () => 'menu' }, renderLaunchers);
  const html = renderLaunchers(ctx);
  const box = html.slice(html.indexOf('data-hs-group-box="menu"'));
  const at = (q) => box.indexOf(q);
  check('FS-1', at('class="hs-launch-menu"') > 0 && at('data-app="characters"') > at('data-hs-open="settings"') && at('data-app="sign-out"') > at('data-app="characters"'),
    'the open Menu draws its windows, then Hero List, then Sign Out');
  check('FS-1', /role="menuitem" class="hs-launch-item is-account" data-hs-act="launch-app" data-app="sign-out">[^]*?Sign Out</.test(box) && /Hero List</.test(box),
    'each is a menu line the arrows walk, with its words');
  const shut = renderLaunchers(Object.assign({}, ctx, { wm: { isOpen: () => false, openIds: () => [], rows: () => SHELL_WINDOWS } }));
  check('FS-1', !/data-app="sign-out"/.test(shut), 'a shut Menu draws neither');
}

/* FS-2 */
{
  const chat = SHELL_WINDOWS.find((r) => r.id === 'chat');
  const ctxOf = (h) => ({ peers: () => [h], character: h });
  check('FS-2', startShut(ctxOf(hero()), chat) === true, 'a hero with no pick has Chat shut at the start (it starts small)');
  check('FS-2', startShut(ctxOf(hero()), Object.assign({}, chat, { peek: undefined })) === false, 'CONTROL: a row with no small form opens by itself');
  check('FS-2', startShut(ctxOf(hero({ [chat.startsOpen]: { on: true, at: 5 } })), chat) === false, 'the player\'s own open keeps it open at the start');
  check('FS-2', startShut(ctxOf(hero({ [chat.startsOpen]: { on: false, at: 6 } })), chat) === true, 'and their close keeps it small');
}

/* FS-3 */
{
  const line = (id, name, text, extra) => Object.assign({ id, name, parts: [{ text }] }, extra);
  const tabs = {
    global: [line('g1', 'Ada', 'first'), line('g2', 'Bo', 'second'), line('g3', 'Cy', 'look ', { parts: [{ text: 'look ' }, { item: 'bronze_sword' }] })],
    system: [line('s1', '', 'The Hearth burns', { system: true })],
  };
  const social = (tab) => ({ chatTab: tab, chat: { lines: (t) => tabs[t] || [], shows: (t) => t === 'global' || t === 'system' } });
  const g = peekLines(social(null));
  check('FS-3', PEEK_LINES === 2 && g.length === 2 && g[0].who === 'Bo' && g[1].body === 'look [Bronze Sword]', 'the newest two of Global, an item link by its label (' + JSON.stringify(g) + ')');
  const s = peekLines(social('system'));
  check('FS-3', s.length === 1 && s[0].who === '' && s[0].body === 'The Hearth burns', 'the player\'s tab, a notice with no speaker (' + JSON.stringify(s) + ')');
  check('FS-3', JSON.stringify(peekLines(social('combat'))) === JSON.stringify(g), 'the Combat log is the window\'s: the plate reads Global');
  check('FS-3', peekLines(null).length === 0, 'no social side: no lines');
  /* FS-3 GO (playtest loop 19): a townsperson's "take me there" on the plate is a link of its own, so a press on it opens the ground, not Chat */
  const crier = { id: 'c1', name: 'Tamsin', parts: [{ text: 'Wolves are thick in the Thicket.' }, { text: ' ' }, { text: 'Open Meadowbrook Thicket', goto: { win: 'hunts', find: 'meadowbrook_thicket' } }] };
  const go = peekLines({ chatTab: null, chat: { lines: () => [crier], shows: () => false } })[0];
  check('FS-3', go.body === 'Wolves are thick in the Thicket.' && !!go.go && go.go.words === 'Open Meadowbrook Thicket' && /hunts/.test(go.go.key), 'a crier\'s link is its own press (' + JSON.stringify(go) + ')');
  const opened = [];
  const acted = renderChatPeek.act({ wm: { open: (id) => opened.push(id) } }, null, 'peek-open', { type: 'click' });
  check('FS-3', acted === true && opened.join() === 'chat', 'a press opens the window');
  /* who wrote and is not read yet stands on the plate until it is, and the press opens Chat on it (1797-private-messages-kept.sql) */
  const talks = [['Una', 0], ['Yara', 2], ['Tobin', 1], ['Dov', 1]].map(([name, unread]) => ({ tab: 'w:' + name, name, unread })), wrote = (n) => Object.assign(social(null), { whispers: { conversations: () => talks.slice(0, n) } });
  const one = peekLines(wrote(2)), many = peekLines(wrote(4)), read = peekLines(wrote(1)), says = (l) => l.map((x) => x.body).join(' | ');
  check('FS-3', says(one) === 'look [Bronze Sword] | Whisper from Yara' && one[1].waits === true && says(many) === 'Whisper from Tobin | Whisper from Dov' && says(read) === says(g), 'a private message not read is said on the plate (' + [one, many, read].map(says).join(' / ') + ')');
  const asked = wrote(4);
  renderChatPeek.act({ account: { social: asked }, wm: { open() {} } }, null, 'peek-open', { type: 'click' });
  check('FS-3', asked.wanted === 'w:Dov', 'and the press opens Chat on the newest (' + asked.wanted + ')');
  /* the plate's skeleton is one press; patched with the window open it hides */
  const html = renderChatPeek({ glyphs: {} });
  check('FS-3', /^<button type="button" class="hs-peek" data-hs-act="peek-open"/.test(html), 'the plate is one press');
  let hidden = null;
  const b = { hidden: false, classList: { toggle() {}, contains: () => false }, querySelector: () => ({ children: [], childElementCount: 0, firstChild: null, appendChild() {}, querySelectorAll: () => [] }) };
  Object.defineProperty(b, 'hidden', { get: () => hidden, set: (v) => { hidden = v; } });
  try { renderChatPeek.patch({ querySelector: () => b }, { wm: { isOpen: (id) => id === 'chat' }, account: null, doc: null }); } catch (e) { /* the fake list may refuse a row: the hide comes first */ }
  check('FS-3', hidden === true, 'with the window open the plate is gone');
}

/* FS-4 */
{
  const row = HUD_WIDGETS.find((w) => w.id === 'chat-peek');
  const chat = SHELL_WINDOWS.find((r) => r.id === 'chat');
  check('FS-4', !!row && typeof WIDGET_RENDERERS['chat-peek'] === 'function' && typeof WIDGET_RENDERERS['chat-peek'].patch === 'function', 'the plate is a widget with a renderer');
  check('FS-4', !!row && row.layer === 'screen' && row.anchor === chat.home && row.phone && row.phone.visible === false, 'in Chat\'s corner, off on a phone');
  check('FS-4', chat.peek === 'chat-peek', 'the Chat row names it as its small form');
}

/* FS-5 BETTER GEAR IN THE BAG IS COUNTED ON INVENTORY'S ICON, in town alone (a hunt lets no gear on) */
{
  const badge = (bag, hunt) => {
    const at = { level: { xp: 5000, level: 10, into: 0, need: 500 }, inventory: bag, equipment: {}, hunt,
      skills: Object.fromEntries(['attack', 'strength', 'defense', 'ranged', 'magic'].map((k) => [k, { xp: 5000, level: 10 }])) };
    const h = { slot: 0, read: (k) => at[k] ?? null, record: { residue: {} } };
    const html = renderLaunchers({ wm: { isOpen: () => false, openIds: () => [], rows: () => SHELL_WINDOWS }, peers: () => [h], character: h, glyphs: {}, hud: { isShown: () => true } });
    const b = (/<button[^>]*data-hs-open="inventory"[^]*?<\/button>/.exec(html) || [''])[0];
    return [(/hs-launch-count"[^>]*>(\d+)</.exec(b) || [])[1] || null, (/aria-label="([^"]*)"/.exec(b) || [])[1]];
  };
  const on = badge({ iron_helm: 1 }), none = badge({}), out = badge({ iron_helm: 1 }, { session_id: 's', hunt_id: 'mill_cellar', ended: false });
  check('FS-5', on[0] === '1' && /Equip an Upgrade/.test(on[1]), 'a better piece in the bag is counted and said (' + JSON.stringify(on) + ')');
  check('FS-5', none[0] === null && out[0] === null, 'nothing better, or a hunt on: no count (' + JSON.stringify([none, out]) + ')');
}

if (fails) { console.log('first-screen: ' + fails + ' red'); process.exit(1); }
console.log('first-screen: green');
