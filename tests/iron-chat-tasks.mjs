#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/iron-chat-tasks.mjs — THE SEE-THROUGH CHAT AND THE TASKS LIST BEHIND ?ui=iron (owner, 2026-12-22): the rules they draw by.
//
//   node tests/iron-chat-tasks.mjs             the guard
//   node tests/iron-chat-tasks.mjs --selftest  each check goes red on a planted defect
//
//   IC-1  an edge or a corner moves only its own sides, never under the smallest box nor past the World; the size is kept for every open hero; a
//         box held up off a menu goes back where it was put (hunting review 2026-12-22, H28)
//   IC-2  the Trade tab is there only once the server says it holds the room, in the new interface's chat and never in today's
//   IC-3  All reads every room by the server's time; a found Rare is said once (H81), in one form (H121), its Trait's numeral beside its name in a notice (H124); while it is on screen nothing is unread, and closed Chat counts every room and conversation
//   IC-4  the field speaks to the tab read; All, System and Combat keep the room it spoke to, and a room that went away falls back to Global
//   IC-5  the icon counts the payments the list has not shown; Completed is the server's day, newest first; the first task, paid on top of the
//         day's limit, is the bonus one (H23)
//   IC-6  a finished task says why it is not paid (the day's limit, a full bag, the hunt), and no task of hers in the list is a Claim press (a new account's quests are claimed)
//   IC-7  the suggested actions leave out a finished step, a tie, a loot plan's offer and the report's own Recruit row; a line lists with commas; one press
//         takes every free Blessing (H07)
//   IC-8  every rule of the sheet is scoped to the switch, and the list's words exist in all three languages with the same {tokens}
// Exit: 0 green · 1 a check failed · 2 harness error.
// ci-step: client-guards | Iron chat and tasks - the see-through Chat and the Tasks list draw by their rules
// ci-run: node tests/iron-chat-tasks.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-chat-tasks.mjs --selftest
// mutant-anchors: none — every mutant is planted in memory
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { edgeBox, offBar, sizeStore } from '../src/shell/window-sizes.js';
import { heldTop } from '../src/shell/window-fit.js';
import { ChatStore, ALL_TAB } from '../src/social/chat-store.js';
import { findParts, lineOf } from '../src/social/chat-lines.js';
import { rankKept } from '../src/shell/widgets/alerts.js';
import { CHAT_TABS } from '../src/data/chat-channels.js';
import { ironChatLines, ironChatTab, ironChatTabs } from '../src/shell/windows/chat-iron.js';
import { unreadOf } from '../src/shell/widgets/iron-feed.js';
import { CONTROLS as plKeys } from '../src/data/text/pl-PL/controls.js';
import { CONTROLS as ptKeys } from '../src/data/text/pt-BR/controls.js';
import { blessRow, bonusOf, ironTasksHtml, paidTodayOf, suggestionOf, tasksFirst, unseenOf, waitLabel } from '../src/shell/widgets/iron-tasks.js';
import { parseTally } from '../src/session/tally-sections.js';
import { residueOf } from '../src/session/residue.js';
import { TASKS_TEXT as en } from '../src/data/text/tasks.js';
import { TASKS as pt } from '../src/data/text/pt-BR/tasks.js';
import { TASKS as pl } from '../src/data/text/pl-PL/tasks.js';

const SHEET = readFileSync(new URL('../src/styles/iron-chat.css', import.meta.url), 'utf8');
const LIST = readFileSync(new URL('../src/shell/widgets/iron-tasks.js', import.meta.url), 'utf8');
const FEED = readFileSync(new URL('../src/shell/widgets/iron-feed.js', import.meta.url), 'utf8');
const CHAT = readFileSync(new URL('../src/shell/windows/chat.js', import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-22T18:00:00Z');
const at = (min) => new Date(NOW + min * 60000).toISOString();

/* A store that heard the server's answer, and the account's social side round it. */
async function socialOf(trade, whispers = []) {
  const line = (n, channel) => ({ id: '00000000-0000-4000-8000-00000000000' + n, channel, name: 'Tobin', body: 'line ' + n, at: at(n), level: 5, created_at: at(n) });
  const lines = [line(1, 'global'), line(4, 'global')].concat(trade ? [line(2, 'trade')] : []);
  const cs = { slot: 0, read: () => null, subscribe: () => () => {} };
  const account = { server: { rpc: async () => ({ ok: true, body: Object.assign({ ok: true, party: null, clan: null, lines }, trade ? { trade: 'trade' } : {}) }) }, viewed: cs, character: cs, sessionOf: () => cs };
  const chat = new ChatStore({ account, now: () => NOW });
  chat.character = () => cs;
  await chat.refresh();
  return { chat, wanted: null, chatTab: null, whispers: { conversations: () => whispers, lines: () => whispers.map((c) => ({ id: c.tab, at: NOW + 3 * 60000 })), nameOf: () => 'Tobin', view() {} } };
}
const PAID = (task, min) => ({ claim: task + min, at: at(min), task, gold: 100, item: 'bones', qty: 1, pick: 'material' });
const tallyWith = (o) => parseTally(Object.assign({ held: [], paid_today: 1, per_day: 3, held_max: 3, order: [], recent: [], day_ends_at: '2026-12-23T00:00:00Z' }, o));
const HELD = (o) => Object.assign({ place: 0, task: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', kills: 9, target: 9, done: true }, o);
const tokens = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().filter((x, i, a) => a.indexOf(x) === i).join();

const REAL = { heldTop, sizeStore, blessRow, bonusOf, edgeBox, offBar, findParts, rankKept, ironChatTabs, ironChatTab, ironChatLines, unreadOf, feed: FEED, unseenOf, paidTodayOf, waitLabel, suggestionOf, tasksFirst, listHtml: ironTasksHtml, sheet: SHEET, chat: CHAT, list: LIST, words: { en, pt, pl } };

/** Every red of the interface `M`. */
async function check(M) {
  const reds = [], ok = (id, yes, what) => { if (!yes) reds.push(id + ' ' + what); };
  /* IC-1 */
  const b = { x: 20, y: 400, w: 380, h: 200 }, min = { w: 320, h: 130 }, wd = { width: 1348, height: 700 }, box = (e, dx, dy) => { const q = M.edgeBox(b, e, dx, dy, min, wd); return [q.x, q.y, q.w, q.h].join(); };
  ok('IC-1', box('e', 100, 50) === '20,400,480,200', 'the right edge gives ' + box('e', 100, 50));
  ok('IC-1', box('nw', -10, -40) === '10,360,390,240', 'the top left corner gives ' + box('nw', -10, -40));
  ok('IC-1', box('w', 300, 0) === '80,400,320,200', 'the left edge at the smallest gives ' + box('w', 300, 0));
  ok('IC-1', box('se', 5000, 5000) === '20,400,1328,300', 'the corner past the World gives ' + box('se', 5000, 5000));
  /* the action bar keeps its presses: beside it Chat stops at its side, over it at its top; a Chat already over it grows as the player likes (H111) */
  const bar = { x: 500, y: 560, w: 400, h: 140 }, held = (from, to) => { const q = M.offBar(from, to, bar, min); return [q.x, q.y, q.w, q.h].join(); };
  ok('IC-1', held(b, { ...b, w: 700 }) === '20,400,474,200', 'a Chat widened toward the action bar gives ' + held(b, { ...b, w: 700 }));
  ok('IC-1', held({ x: 450, y: 300, w: 380, h: 200 }, { x: 450, y: 300, w: 380, h: 400 }) === '450,300,380,254', 'a Chat grown down to the action bar gives ' + held({ x: 450, y: 300, w: 380, h: 200 }, { x: 450, y: 300, w: 380, h: 400 }));
  ok('IC-1', held({ x: 950, y: 400, w: 340, h: 200 }, { x: 700, y: 400, w: 590, h: 200 }) === '906,400,384,200', 'a Chat at the right widened to the action bar gives ' + held({ x: 950, y: 400, w: 340, h: 200 }, { x: 700, y: 400, w: 590, h: 200 }));
  ok('IC-1', held({ ...b, w: 700 }, { ...b, w: 800 }) === '20,400,800,200', 'a Chat put over the action bar is held to ' + held({ ...b, w: 700 }, { ...b, w: 800 }));
  const hero = () => ({ record: { residue: {} }, setResidue(k, v) { this.record.residue[k] = v; } }), two = [hero(), hero()];
  M.sizeStore(two[0], () => two).write('chat', { w: 560.4, h: 300 });
  ok('IC-1', two.every((c) => M.sizeStore(c).read('chat')?.w === 560 && M.sizeStore(c).read('chat').h === 300), 'the next hero has another size of Chat');
  ok('IC-1', M.heldTop(457, 236, 681).top === 445 && M.heldTop(457, 236, 681).put === 457 && M.heldTop(457, 236, 70).top === 0 && M.heldTop(457, 236, 700).top === 457 && M.heldTop(457, 236, 70, 12).top === 12, 'a box over the menu stands at ' + JSON.stringify(M.heldTop(457, 236, 681)));
  /* IC-2 */
  const withTrade = await socialOf(true, [{ tab: 'w:1', name: 'Tobin', unread: 2 }]), without = await socialOf(false), ids = (s, st = {}) => M.ironChatTabs(s, st).map((x) => x.id).join();
  ok('IC-2', ids(withTrade) === 'all,global,trade,system,w:1', 'the tabs with a Trade room are ' + ids(withTrade));
  ok('IC-2', ids(without) === 'all,global,system', 'the tabs before the server holds one are ' + ids(without));
  ok('IC-2', CHAT_TABS.find((r) => r.id === 'trade').iron === true && /\.filter\(\(\w+\) => !\w+\.iron/.test(M.chat), 'today\'s chat does not leave the Trade row out');
  /* IC-3 */
  const all = M.ironChatLines(withTrade, ALL_TAB).map((l) => l.at);
  ok('IC-3', all.length === 4 && all.every((x, i) => !i || x >= all[i - 1]), 'All holds ' + all.length + ' of 4 lines, or out of order');
  /* a find is said once: the server's line, and this hero's own alert only where the server told nobody of it (hunting review 2026-12-23, H81) */
  const found = await socialOf(false), line = (n, name, min) => ({ id: '00000000-0000-4000-8000-0000000001' + n, channel: 'system', from_id: '00000000-0000-4000-8000-000000000001', from_name: name, body: 'found a Rare Seal.', created_at: at(min) });
  found.chat._lines.get('system').push(lineOf(line('01', 'Orla', 0)));
  found.chat.followAlerts({ list: () => ['Orla', 'Orla', 'Una'].map((hero, i) => ({ id: 'piece:' + i, kind: 'rare', hero, text: 'Unopened Rare for ' + hero })), subscribe: () => () => {} });
  const says = (tab) => M.ironChatLines(found, tab).filter((l) => l.system).map((l) => l.parts.map((x) => x.text).join('')).sort().join(' | ');
  for (const tab of ['system', ALL_TAB]) ok('IC-3', says(tab) === 'Orla found a Rare item. | Unopened Rare for Orla | Unopened Rare for Una', tab + ' says the finds ' + says(tab));
  /* ...and in one form, whoever says it: the server's words, the standing in its ink, the piece a link (hunting review H121) */
  const told = 'found a Rare: [[rare:bronze_helm]] ([[trait:follow_through:1]]).', byServer = lineOf({ id: '00000000-0000-4000-8000-0000000000aa', channel: 'system', from_id: '00000000-0000-4000-8000-0000000000ab', from_name: 'Dov', body: told, created_at: at(1) });
  const own = M.findParts('Dov', { rarity: 'rare', base: 'bronze_helm', traits: [{ id: 'follow_through', rank: 1 }] });
  ok('IC-3', own.some((p) => p.item === 'bronze_helm' && p.piece) && own.some((p) => p.std === 'rare') && JSON.stringify(own) === JSON.stringify(byServer.parts), 'an own find reads ' + JSON.stringify(own) + ', the server\'s ' + JSON.stringify(byServer.parts));
  /* the store asks the switch as the alert comes: under it the line is the server's form, without it the notice's own words */
  const piece = { rarity: 'rare', base: 'bronze_helm', traits: [{ id: 'follow_through', rank: 1 }] }, was = globalThis.document, lineUnder = async (skin) => {
    /** @type {any} */ (globalThis).document = { documentElement: { getAttribute: () => skin } };
    try { const s = await socialOf(false); s.chat.followAlerts({ list: () => [{ id: 'piece:9', kind: 'rare', hero: 'Dov', piece, text: 'Rare for Dov: Bronze Helm' }], subscribe: () => () => {} }); return s.chat.lines('system').pop().parts; }
    finally { if (was === undefined) delete /** @type {any} */ (globalThis).document; else globalThis.document = was; }
  };
  const [under, off] = [await lineUnder('iron'), await lineUnder('')];
  ok('IC-3', JSON.stringify(under) === JSON.stringify(own) && off.length === 1 && off[0].text === 'Rare for Dov: Bronze Helm', 'Chat writes an own find ' + JSON.stringify([under, off]));
  ok('IC-3', M.findParts('Una', { rarity: 'very_rare', base: null, unopened: true }).map((p) => p.text).join('') === 'Una found a Very Rare item.', 'an own Seal reads ' + JSON.stringify(M.findParts('Una', { rarity: 'very_rare', base: null, unopened: true })));
  ok('IC-3', M.rankKept('Rare for Dov: Bronze Platelegs · Sluice Rush I') === 'Rare for Dov: Bronze Platelegs · Sluice Rush\u00a0I' && M.rankKept('Keen IV · Ward IX.') === 'Keen\u00a0IV · Ward\u00a0IX.' && M.rankKept('Iron Vest X') === 'Iron Vest X', 'a notice\'s numerals stand ' + JSON.stringify(M.rankKept('Keen IV · Ward IX.')));
  withTrade.chat._unread.set('trade', 3);
  ok('IC-3', M.unreadOf(withTrade) === 5, 'closed Chat counts ' + M.unreadOf(withTrade) + ' of 5 unread');
  withTrade.chat.view(ALL_TAB, true);
  ok('IC-3', withTrade.chat.unread('trade') === 0, 'Trade is unread while All is on screen');
  /* ...and the key that opens it is the keyboard's own name in every language, not the verb "go in" (town review, 2026-12-23) */
  const keyRow = (/<kbd>' \+ t\('controls\.(\w+)'\)/.exec(M.feed) || [])[1];
  for (const [lang, table] of [['Polish', plKeys], ['Portuguese', ptKeys]]) ok('IC-3', table[keyRow] === 'Enter', 'the key beside Chat reads "' + table[keyRow] + '" in ' + lang);
  /* IC-4 */
  const st = {}, on = (tab, social = withTrade) => { st.tab = tab; st.tab = M.ironChatTab(M.ironChatTabs(social, st), social, st); return st.tab + '>' + st.say; };
  ok('IC-4', on('all') === 'all>global', 'All speaks to ' + on('all'));
  ok('IC-4', on('trade') === 'trade>trade', 'Trade speaks to ' + on('trade'));
  ok('IC-4', on('system') === 'system>trade', 'System after Trade speaks to ' + on('system'));
  ok('IC-4', on('trade', without) === 'all>global', 'with the Trade room gone the field speaks to ' + on('trade', without));
  /* IC-5 */
  const tally = tallyWith({ recent: [PAID('cellar_giant_rats', -1100), PAID('sewer_rat_king', -60), PAID('thicket_gray_wolves', -5)] });
  ok('IC-5', M.unseenOf(tally, NOW - 30 * 60000).length === 1 && M.unseenOf(tally, NOW).length === 0 && M.unseenOf(tally, 0).length === 3, 'the count is not the payments newer than the list\'s mark');
  ok('IC-5', M.paidTodayOf(tally, NOW).map((r) => r.task).join() === 'thicket_gray_wolves,sewer_rat_king', 'Completed is ' + M.paidTodayOf(tally, NOW).map((r) => r.task).join());
  /* the task a hunt was set out for leads the list there, over the quests of the town (played 2026-12-30) */
  const lead = [[{}, tallyWith({ held: [HELD()] })], [null, tallyWith({ held: [HELD()] })], [{}, tallyWith({})]].map((a) => M.tasksFirst(...a)).join();
  ok('IC-5', lead === 'true,false,false' && /over = tasksFirst\(h, tally\)/.test(M.list), 'the task of the hunt leads the list: ' + lead);
  const first = tallyWith({ paid_today: 1, recent: [PAID('cellar_giant_rats', -90), PAID('sewer_rat_king', -60)] }), today = paidTodayOf(first, NOW), one = M.bonusOf(first, today);
  ok('IC-5', !!one && one.task === 'cellar_giant_rats' && M.bonusOf(tallyWith({ paid_today: 2 }), today) === null && M.bonusOf(tally, []) === null, 'the task paid on top of the limit is ' + JSON.stringify(one));
  const kept = residueOf({ tasksSeen: NOW, chatAlpha: { v: 65, at: 1 }, chatTimes: { on: false, at: 1 } });
  ok('IC-5', kept.tasksSeen === NOW && !!kept.chatAlpha && kept.chatAlpha.v === 65 && !!kept.chatTimes && kept.chatTimes.on === false && residueOf({ tasksSeen: 'x' }).tasksSeen === undefined, 'the list\'s mark or Chat\'s settings are lost on a reload');
  /* IC-6 */
  const wait = (o, held, hunting) => { const x = tallyWith(Object.assign({ held: [HELD(held)] }, o)); return M.waitLabel(x, x.held[0], hunting); };
  ok('IC-6', wait({ paid_today: 3 }, {}, false) === en.limit && wait({}, { wait: 'bag_full' }, false) === en.full && wait({}, {}, true) === en.after_hunt && wait({}, {}, false) === en.complete && wait({}, { kills: 2, done: false }, true) === '', 'a finished task does not say why it waits');
  ok('IC-6', !/claim/i.test((M.listHtml().match(/<button[\s\S]*?<\/button>/g) || []).filter((b) => !b.includes('data-step="quest-all"')).join('')), 'the list has a Claim press for Tamsin\'s tasks');
  /* IC-7 */
  const step = (id, o) => M.suggestionOf(Object.assign({ id, title: 'T', words: 'W', verb: 'V', icon: null, done: false, count: 1, gold: 12, cost: 0 }, o), 30);
  ok('IC-7', ['always', 'party'].every((id) => step(id) === null) && step('sell', { done: true }) === null, 'a left-out or finished step is drawn');
  ok('IC-7', step('sell').title === en.sell && step('ground', { name: 'The Sewer' }).words === 'The Sewer' && /30/.test(step('bless').words) && !/30/.test(step('bless', { cost: 500 }).words), 'a step does not read as the list says it');
  const mats = step('materials', { count: 35, words: 'Frees 35 bag spaces: Cloth' }), bags = [1, 4].map((count) => step('room', { count, adds: 20, cost: 3000 * count, words: 'Bag space: 86 of 100' }));
  ok('IC-7', mats.title === en.materials && /35/.test(mats.words) && /Frees 35/.test(mats.tip) && bags.every((r) => r.title === en.room && /\+20/.test(r.words) && /86 of 100/.test(r.tip)) && /3,000 gp/.test(bags[0].words) && /^4 .*12,000 gp/.test(bags[1].words),
    'a nearly full bag\'s rows read ' + JSON.stringify([mats, ...bags].map((r) => [r.title, r.words])));
  const per = [2, 1].map((n, i) => ({ slot: i, name: ['Brannoc', 'Tamsin'][i], step: { count: n } })), crew = step('equip', { per, count: 3, icon: 'bronze_helm' });
  ok('IC-7', crew.words.replace(/\u00a0/g, ' ') === 'Brannoc 2, Tamsin 1' && !/ · /.test(M.list.replace(/^\s*(\/\/|\/?\*).*$/gm, '')), 'the crew\'s upgrades read "' + crew.words + '", or a line of the list is strung with dots');
  const tie = (slot, per) => step('choose', { place: { kind: 'bag', slot }, ...(per ? { per } : {}) }), both = tie('weapon', per);
  ok('IC-7', tie('weapon').title === en.choose && tie('weapon').words === 'Weapon' && both.words.replace(/\u00a0/g, ' ') === 'Brannoc 2, Tamsin 1', 'a choice of gear reads ' + JSON.stringify([tie('weapon').title, tie('weapon').words, both.words]));
  const blessed = (name, price, held = false) => ({ read: (k) => (k === 'name' ? name : k === 'blessings' ? { held: [], permille: 0, free_until: 30, tiers: [{ tier: 1, permille: 500, price, held }] } : null) });
  const ada = blessed('Ada', 0), joss = blessed('Joss', 0), nell = blessed('Nell', 900), done = blessed('Yeva', 0, true), row = (...crew) => M.blessRow(crew, ada, 30);
  ok('IC-7', !!row(ada, joss, nell, done) && row(ada, joss, nell, done).step.crew.length === 2 && /2/.test(row(ada, joss, nell, done).words) && row(ada, nell) === null, 'one press blesses ' + JSON.stringify(row(ada, joss, nell, done)));
  ok('IC-7', /Joss/.test((M.blessRow([done, joss], done, 30) || {}).words), 'another hero\'s free Blessing is not named');
  /* IC-8 */
  const loose = [...M.sheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{[^{}]*\}/g)].map((m) => m[1].trim()).filter((s) => !s.startsWith(':root[data-ui="iron"]'));
  ok('IC-8', !loose.length, 'not scoped to the switch: ' + loose.join(' | '));
  for (const [lang, table] of Object.entries(M.words)) for (const k of Object.keys(en)) ok('IC-8', !!table[k] && tokens(table[k]) === tokens(en[k]), lang + ' ' + k + ' is ' + JSON.stringify(table[k]));
  return reds;
}

const MUTANTS = [
  ['IC-1', 'the left edge drags the right one along', { edgeBox: (b, e, dx, dy, m, w) => Object.assign(edgeBox(b, e, dx, dy, m, w), { w: b.w }) }],
  ['IC-1', 'a box smaller than its smallest', { edgeBox: (b, e, dx, dy, m, w) => edgeBox(b, e, dx, dy, { w: 0, h: 0 }, w) }],
  ['IC-1', 'a wide Chat lies over the action bar', { offBar: (from, to) => to }],
  ['IC-1', 'an edge past the World', { edgeBox: (b, e, dx, dy, m) => edgeBox(b, e, dx, dy, m, { width: 9e9, height: 9e9 }) }],
  ['IC-1', 'each hero keeps its own size of Chat', { sizeStore: (c) => sizeStore(c) }],
  ['IC-1', 'the box forgets where it was put', { heldTop: (p, h, r) => { const x = heldTop(p, h, r); return { put: x.top, top: x.top }; } }],
  ['IC-2', 'Trade shows before the server holds it', { ironChatTabs: (s, st) => { const x = ironChatTabs(s, st); return x.some((q) => q.id === 'trade') ? x : [x[0], x[1], { id: 'trade', label: '', unread: 0 }, ...x.slice(2)]; } }],
  ['IC-2', 'today\'s chat draws Trade', { chat: CHAT.replace(/!(\w+)\.iron/g, '$1') }],
  ['IC-3', 'an own find keeps the notice\'s words', { findParts: (who) => [{ text: 'Rare for ' + who }] }],
  ['IC-3', 'a Trait\'s numeral stands alone on the next line', { rankKept: (s) => s }],
  ['IC-3', 'a find is said twice', { ironChatLines: (s, tab) => (tab === ALL_TAB ? ironChatLines(s, tab) : s.chat.lines(tab)) }],
  ['IC-3', 'All is one room after another', { ironChatLines: (s, tab) => (tab === ALL_TAB ? ['trade', 'global'].flatMap((r) => s.chat.lines(r)).concat(s.whispers.lines()) : ironChatLines(s, tab)) }],
  ['IC-3', 'the key beside Chat is the verb', { feed: FEED.replace('controls.key_enter', 'controls.enter') }],
  ['IC-3', 'private conversations are not counted', { unreadOf: (s) => unreadOf(Object.assign({}, s, { whispers: { conversations: () => [] } })) }],
  ['IC-4', 'the field speaks to whatever tab is read', { ironChatTab: (t, s, st) => { const x = ironChatTab(t, s, st); st.say = x; return x; } }],
  ['IC-5', 'the count is every payment', { unseenOf: (t) => t.recent }],
  ['IC-5', 'Completed keeps yesterday', { paidTodayOf: (t) => [...t.recent].reverse() }],
  ['IC-5', 'the quests of the town stand over the task of the hunt', { tasksFirst: () => false }],
  ['IC-5', 'the bonus task reads like the day\'s own', { bonusOf: () => null }],
  ['IC-5', 'the newest payment is the bonus', { bonusOf: (_t, p) => p[0] || null }],
  ['IC-6', 'a finished task only says Complete', { waitLabel: (t, h) => (h.done ? en.complete : '') }],
  ['IC-6', 'a Claim press', { listHtml: () => ironTasksHtml() + '<button type="button">Claim</button>' }],
  ['IC-7', 'the report\'s Recruit row doubles the list\'s', { suggestionOf: (s, f) => suggestionOf(Object.assign({}, s, { id: s.id === 'party' ? 'tower' : s.id }), f) }],
  ['IC-7', 'a choice of gear is left out', { suggestionOf: (s, f) => (s.id === 'choose' ? { title: '', words: '' } : suggestionOf(s, f)) }],
  ['IC-7', 'a bigger bag is offered without its price', { suggestionOf: (s, f, m) => (s.id === 'room' ? Object.assign(suggestionOf(s, f, m), { words: s.words }) : suggestionOf(s, f, m)) }],
  ['IC-7', 'a priced Blessing reads Free', { suggestionOf: (s, f) => suggestionOf(Object.assign({}, s, { cost: 0 }), f) }],
  ['IC-7', 'a reward\'s line is strung with dots', { list: LIST.replace("join(', ')", "join(' · ')") }],
  ['IC-7', 'the press blesses one hero', { blessRow: (c, v, f) => { const r = blessRow(c, v, f); return r && { ...r, step: { ...r.step, crew: r.step.crew.slice(0, 1) } }; } }],
  ['IC-8', 'a rule outside the switch', { sheet: SHEET + '\n.hc-chat { opacity: 0; }' }],
  ['IC-8', 'a language lost a word', { words: { en, pt, pl: { ...pl, limit: undefined } } }],
];

const reds = await check(REAL);
if (process.argv.includes('--selftest')) {
  let bad = reds.length;
  for (const r of reds) console.log('✗ clean run is red: ' + r);
  for (const [id, name, patch] of MUTANTS) {
    const hit = (await check({ ...REAL, ...patch })).some((r) => r.startsWith(id + ' '));
    console.log((hit ? '✓ ' : '✗ ') + id + ' ' + name + (hit ? '' : ' was not caught'));
    if (!hit) bad++;
  }
  process.exit(bad ? 1 : 0);
}
for (const r of reds) console.log('✗ ' + r);
if (!reds.length) console.log('✓ iron-chat-tasks: IC-1 to IC-8 hold');
process.exit(reds.length ? 1 : 0);
