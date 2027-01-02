#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/audit-fixes.mjs — WHAT THE 50-PARTY AUDIT AND THE SENSE AUDIT FOUND ON 2026-12-27, HELD WHERE NO BROWSER IS NEEDED.
//
//   node tests/audit-fixes.mjs                 the rules
//   node tests/audit-fixes.mjs --mutate        every planted defect must turn a rule RED
//
// ci-step: client-guards | What the week and sense audits found (friends' invites, plans, loot, Work, Farm, the report)
// ci-run: node tests/audit-fixes.mjs
// ci-run: node tools/mutant-gate.mjs node tests/audit-fixes.mjs --mutate
// src/shell/windows/town-iron/strip.js
// mutant-anchors: src/app/sign-in.js src/data/text/coach.js src/data/text/roads.js src/platform/language.js src/session/join-read.js src/session/party-sections.js src/shell/alert-goes.js src/shell/alerts.js src/shell/back-in-town.js src/shell/fallen.js src/shell/go-ask.js src/shell/iron-tip.js src/shell/menu-providers.js src/shell/next-unlock.js src/shell/party-end-lines.js src/shell/release-news.js src/shell/shell.js src/shell/window-fit.js src/shell/windows/farm-iron.js src/shell/windows/float-menu.js src/shell/windows/house-iron.js src/shell/windows/hunt-summary-lines.js src/shell/windows/hunts.js src/shell/windows/inventory/carry-bits.js src/shell/windows/inventory/item-place.js src/shell/windows/inventory/item-presses.js src/shell/windows/market/iron-browse.js src/shell/windows/market/iron-parts.js src/shell/windows/report-live.js src/shell/windows/report-side.js src/shell/windows/report-stage.js src/shell/windows/report-wear.js src/shell/windows/shop-iron/counter.js src/shell/windows/shop-iron/services.js src/shell/windows/shop-iron/shelves.js src/shell/windows/talents/pops.js src/shell/windows/talents/presses.js src/shell/windows/work-bench.js src/shell/windows/work-iron/body.js src/styles/hunts-iron.css src/styles/iron-hud.css src/styles/iron-inventory.css src/styles/iron-market.css src/styles/iron-social.css src/styles/iron-talents.css src/styles/iron-tower.css src/styles/iron.css src/styles/report.css
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   AF-1 AN INVITATION SAYS WHO LEAVES: the hero sure to go apart from the ones that may; the party's only tank and healer go last; the line goes
//        once the invitation is answered; Leave Party and Rejoin reach this account's other heroes, opened or not
//   AF-2 WHAT IS NEXT: never the ground already hunted; a hunting ground is told from the Tower; the boss, not the one it calls
//   AF-3 A LOW-STAMINA LINE names no hero already home; a report waits for no hero that hunts on
//   AF-4 LOOT: a piece nobody gains by goes to a hero of its role; its card's title is the item; the Market's index says "All" once
//   AF-5 TALENTS: a plan worked on outlives a close; one never touched does not
//   AF-6 WORK lists what can start first, each half in the server's order; the Farm's watered hours are the server's
//   AF-7 ROOM: a centred window steps off the dock's corner, and only a corner; the report's column ends at the foot
//   AF-8 the Bless question names its hero; a friend's link opens Create Account on a new device
//   AF-9 the stylesheet lines a page rule would need a browser for: the low Analyzer's Next, a hero's name whole, one scroll bar, the Tower's switch
//   AF-10 ONE REJOIN from the Hunt Report or Hunts takes every own hero the party hunts on without, never one at Work, and the first refusal stops it (86)
//   AF-11 A SCREEN'S FOOT: a menu's question never stands below the screen; the Shop opens on the party's own Level and leaves a scrolled shelf be; a tip
//         opened over the Inventory lies over it; Item Details may reach the foot once the bar is away; Carry Over opens at its top (88, 89, 102, 104, 108)
//   AF-12 WHAT IS TRUE NOW: a tool worn through tells the next one's work; Loot Rule answers in a hunt and says when it counts; only Trade-offs are never called Upgrades (103 to 105)
//   AF-13 THE UPDATE'S ALERT: once a release, for an account made before it; its press and the Menu open Patch Notes (101)
//   AF-14 TEMPERING marks the picked slot, shows the piece before the explanation and says where the salts are; who leaves for a friend is readable (110)
//   AF-15 SMALL SCREENS: the Market's lists keep room beside a narrow, short window's counter; a window over a hunt with no room above the action bar takes its
//         room; Town's menu, a full Character Profile, Bold's cost and long role words fit (113 to 117, 121, 122)
//   AF-16 A PRESS THAT IS OFF SAYS WHY, ONE THAT CAN'T FINISH GOES ON: House names what is missing; Equip All passes a full bag by and names the hero;
//         a language picked where the browser keeps nothing stands in the address; the Talents tip names each step beside the first tree; both of a Talent's
//         choices are in view; a look at another region keeps the ground picked; the axes are Hatchets (111, 112, 118 to 120, 123, 124)
//   AF-17 STORAGE'S SPARE GEAR is sold in one press through whatever space the bags have, and a full bag with nothing to sell is offered a bigger one (132)
//   AF-18 WHAT LIES IN STORAGE ALONE SELLS among several picked in All Heroes, practice items too, and what has no Shop price is counted (Tyler 2026-12-27)
//   AF-19 A SALE OF MORE THAN BUY BACK HOLDS says so before it, with the server's own number, in the Shop, All Heroes and the Inventory
//   AF-20 GO ALONE ASKS before it leaves the party, whatever else it has to warn of (play review 2026-12-28, 17)
//   AF-21 A LINE THAT IS OVER GOES: the walk home to join a party, and a clan's invitation (19, 20)
//   AF-22 A LEVEL REACHED never calls a hunting ground Unlocked, nor names one already hunted (25)
//   AF-23 THE BOOK'S XP FOR A DEPTH is a whole Depth's, not one of its steps (22)
//   AF-30 A TOWN SCENE'S CLOCK ends with its picture, and with one that landed after its scene was drawn again
// ════════════════════════════════════════════════════════════════════════
import { spawnSync } from 'node:child_process';
import { getHeapStatistics } from 'node:v8';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { runPureGuard, ROOT } from './_pure-guard.mjs';

const ME = '11111111-2222-3333-4444-555555555555', FRIEND = '99999999-2222-3333-4444-555555555555', PARTY = 'aaaaaaaa-2222-3333-4444-555555555555';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** A hero as the readers read one, seated at `me` in a party of `seats` ({ name, role, weapon, own, hunting, low }). */
function hero(slot, me, seats, more = {}) {
  const env = {
    party: { id: PARTY, max: 4, leader_seat: 1, self_seat: me, invited: [], hunt: more.hunt || null, members: seats.map((s, i) => ({ seat: i + 1, name: s.name, weapon: s.weapon || 'sword', role: s.role, role_pick: s.role,
      hunting: !!s.hunting, stamina_low_ms: s.low ?? null })) },
    party_people: seats.map((s, i) => ({ seat: i + 1, user: s.own === false ? FRIEND : ME, slot: i })),
  };
  return { slot, status: 'live', read: (k) => (more[k] !== undefined ? more[k] : env[k]), leaveAt: () => null };
}

async function pure(base) {
  const out = [], ok = (id, good, words, got) => { if (!good) out.push(id + ' ' + words + (got === undefined ? '' : ': ' + JSON.stringify(got))); };
  const mod = (p) => import(pathToFileURL(join(base, 'src', p)).href), css = (f) => readFileSync(join(base, 'src/styles', f), 'utf8');

  /* AF-1 */
  const sections = await mod('session/party-sections.js'), menu = await mod('shell/menu-providers.js'), reads = await mod('session/join-read.js');
  const four = [{ name: 'Una', role: 'melee', weapon: 'sword' }, { name: 'Bo', role: 'ranged', weapon: 'bow' }, { name: 'Cy', role: 'healer', weapon: 'staff' }, { name: 'Di', role: 'ranged', weapon: 'bow' }];
  const una = hero(0, 1, four), room = sections.friendRoomOf({ userId: ME }, una);
  ok('AF-1', same(room.names, ['Di', 'Bo']) && room.sure === 1, 'the newest that is not the only healer goes for sure, the next may', room);
  const both = menu.roomWords(room, 'Mira'), may = menu.roomWords({ names: ['Bo'], sure: 0 }, 'Mira'), none = menu.roomWords({ names: [], sure: 0 }, 'Mira');
  ok('AF-1', both.includes('Di will leave the party when Mira joins') && both.includes('Bo may also leave'), 'the invite tells the sure one from the other', both);
  ok('AF-1', may.includes('Bo may leave') && !/will leave|Bo/.test(none), 'one that only may leave is never said to leave, and with room nobody is', [may, none]);
  const sc = { wasInvited: ['Mira'] };
  ok('AF-1', sections.inviteOver(sc, { invited: [] }) === true && sections.inviteOver(sc, { invited: [] }) === false, 'the line goes once the invitation is answered');
  ok('AF-1', sections.inviteOver({ wasInvited: ['Mira'] }, { invited: ['Mira'] }) === false, 'and stands while it waits');
  const opened = [];
  await reads.openSeats({ userId: ME, notOpen: () => [{ slot: 1 }, { slot: 3 }], open: async (s) => { opened.push(s); } }, hero(0, 1, four.map((s, i) => ({ ...s, own: i !== 3 }))));
  ok('AF-1', same(opened, [1]), 'only this account\'s seats that are not open are opened', opened);
  const fallen = await mod('shell/fallen.js');
  const seats = four.map((s, i) => ({ ...s, own: i !== 3, hunting: i === 3 })), team = [0, 1, 2].map((i) => hero(i, i + 1, seats, { hunt: 'cistern' }));
  const account = { userId: ME, characters: () => team }, way = fallen.outOf(account, team[0]);
  const back = way ? fallen.outTogether(account, team[0], way).map((o) => o.slot) : null;
  ok('AF-1', same(back, [0, 1, 2]), 'one Rejoin takes every hero of this account the party hunts on without', back);

  /* AF-2 */
  const next = await mod('shell/next-unlock.js'), { HUNTS } = await mod('data/hunts.js'), lines = await mod('shell/windows/hunt-summary-lines.js'), { MONSTERS } = await mod('data/monsters.js');
  const live = Object.values(HUNTS).filter((h) => h && h.staged !== true && Array.isArray(h.band) && h.band[0] > 1).sort((a, b) => a.band[0] - b.band[0]);
  const ground = live.find((h) => { const p = next.nextPlace(h.band[0] - 1); return p && p.name === h.name; });
  const from = ground.band[0] - 1, here = next.nextPlace(from, ground.id);
  ok('AF-2', next.nextPlace(from).ground === true && (!here || here.name !== ground.name), 'the ground already hunted is not next', here);
  const kinds = new Set(); for (let l = 1; l < 60; l++) { const p = next.nextPlace(l); if (p) kinds.add(p.ground); }
  ok('AF-2', kinds.has(true) && kinds.has(false), 'the Tower is told from a hunting ground', [...kinds]);
  const bosses = Object.keys(MONSTERS).filter((m) => MONSTERS[m].boss === true), added = bosses.find((m) => MONSTERS[m].add), main = bosses.find((m) => !MONSTERS[m].add);
  ok('AF-2', !!added && lines.bossWon({ first: [added, main] }) === main && lines.bossWon({ first: [added] }) === added, 'the boss comes before one it calls', added);

  /* AF-3 */
  const ends = await mod('shell/party-end-lines.js'), recorder = await mod('hunt-view/summary-recorder.js');
  const p = { id: PARTY, me: 1, leaveTogether: true, seats: [{ seat: 1, name: 'Una', hunting: true, staminaLowMs: null }, { seat: 2, name: 'Bo', hunting: false, staminaLowMs: null }, { seat: 3, name: 'Mira', hunting: true, staminaLowMs: 600000 }] };
  const [line] = ends.staminaLines(p, 's', 'Una', (id, seat) => seat === 2);
  ok('AF-3', !!line && line.text.includes('Una') && !line.text.includes('Bo'), 'a hero already home is not sent home', line && line.text);
  ok('AF-3', /o\.leaveAt\(\) !== null/.test(recorder.partyComing.toString()), 'a hero that hunts on is not waited for');

  /* AF-4 */
  const stage = await mod('shell/windows/report-stage.js'), parts = await mod('shell/windows/market/iron-parts.js'), browse = await mod('shell/windows/market/iron-browse.js');
  const aldric = { slot: 0 }, maela = { slot: 1 }, robe = new Map([[0, { key: 'down', row: { offRole: true } }], [1, { key: 'down', row: { offRole: false } }]]);
  ok('AF-4', stage.heroFor([aldric, maela], robe, aldric) === 1, 'a robe nobody gains by goes to the mage, not the knight on screen');
  ok('AF-4', stage.heroFor([aldric, maela], new Map([[0, robe.get(1)], [1, { key: 'best', row: { verdict: 'up' } }]]), aldric) === 1, 'the Upgrade still leads');
  const attrs = {}, h = { hasAttribute: (k) => k in attrs, getAttribute: (k) => attrs[k] ?? null, setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: (k) => { delete attrs[k]; } };
  parts.nameCard({ querySelector: () => h }, 'iron_sword');
  const on = { ...attrs };
  parts.nameCard({ querySelector: () => h }, null);
  ok('AF-4', on['data-hs-act'] === 'mi-name' && on['data-item'] === 'iron_sword' && !Object.keys(attrs).length, 'the title carries the item it names, and none when none is picked', on);
  const names = browse.browseIndex().map((r) => r.l);
  ok('AF-4', new Set(names).size === names.length && !names.includes('All'), 'the Market\'s index never says a bare All', names);

  /* AF-5 */
  const talents = await mod('shell/windows/talents/presses.js'), made = { made: true, weapons: {} };
  const planOn = (plan) => { const cs = ({ slot: 0, section: () => null, record: {} }); Object.assign(talents.scratchOf(cs), { plan, view: 'plan', sel: 'x' }); return talents.openTalents(cs).plan; };
  ok('AF-5', planOn(made) === made && planOn({ weapons: {} }) === null, 'a plan worked on stands, an untouched one goes');

  /* AF-6 */
  const work = await mod('shell/windows/work-iron/body.js'), farm = await mod('shell/windows/farm-iron.js'), core = await mod('core/farm.js');
  const no = { quote: { error: 'missing_materials', opens: false } }, list = [{ id: 'a', ...no }, { id: 'b' }, { id: 'c', ...no }, { id: 'd' }];
  ok('AF-6', same(work.startsFirst(list, 'c').map((r) => r.id), ['b', 'c', 'd', 'a']), 'what can start is first, with the one running', work.startsFirst(list, 'c').map((r) => r.id));
  const wet = [1, 4, 8].map((x) => farm.wetHours(x)), want = [1, 4, 8].map((x) => { let grown = 0, t = 0; while (grown < x - 1e-9) { t += 0.25; grown += 0.25 * (t <= core.WATER_WINDOW_H ? core.WATER_RATE : 1); } return t; });
  ok('AF-6', same(wet, want), 'the watered hours are the growth rule\'s', [wet, want]);

  /* AF-7 */
  const fit = await mod('shell/window-fit.js'), side = await mod('shell/windows/report-side.js');
  const at = { left: 400, top: 75, width: 800 }, dock = (left) => [{ left, top: 456, width: 300, height: 100 }];
  ok('AF-7', fit.besideDock(at, dock(1190), 5) === 15 && fit.besideDock(at, dock(1000), 5) === 0 && fit.besideDock({ left: 10, top: 75, width: 800 }, dock(800), 5) === 0, 'only a corner over the dock moves it, and only where it has the room');
  ok('AF-7', side.seenPx(500, 120) === '380px' && side.seenPx(500, 0) === '100%' && side.seenPx(500, 400) === '200px', 'the column takes what is seen of the report');

  /* AF-8 */
  const town = await mod('shell/back-in-town.js'), sign = await mod('app/sign-in.js');
  const ask = town.townAsk({ id: 'bless', cost: 1200, name: 'Una' });
  ok('AF-8', !!ask && ask.words.includes('Una') && ask.words.includes('1,200'), 'the question names the hero and the price', ask);
  const win = (search) => ({ location: { search }, HearthriseStorage: { get: () => null } });
  ok('AF-8', sign.firstMode(win('?friend=abcde12345')) === 'create' && sign.firstMode(win('')) === 'sign-in', 'a friend\'s link opens Create Account');

  /* AF-9 */
  const hud = css('iron-hud.css'), report = css('report.css'), tower = css('iron-tower.css');
  ok('AF-9', /\.is-analyzer\.is-low-room \.hi-an-next \{ display: none; \}/.test(hud), 'a low Analyzer gives up its Next lines');
  ok('AF-9', /\.hp-else \.hp-name \{ flex: 0 0 auto;/.test(hud), 'the name of a hero elsewhere is whole, its state gives way');
  ok('AF-9', /\.rp-loot > \.rp-shelf \{ max-height: none; overflow: hidden; \}/.test(report) && /\.rp-act\.is-away \{ display: none; \}/.test(report), 'the report\'s loot has one scroll bar and keeps no empty row');
  ok('AF-9', /\.hw-after-wear \{ grid-area: 1 \/ 3 \/ 3 \/ 4;/.test(tower), 'Equip Upgrades has a column of its own');

  /* AF-10 */
  const goAsk = await mod('shell/go-ask.js'), src = (f) => readFileSync(join(base, 'src', f), 'utf8');
  const hunting = { hunt_session: null }, mates = [0, 1, 2].map((i) => hero(i, i + 1, seats, { hunt: 'cistern', ...hunting })), seat = sections.partyMembershipOf(mates[1]);
  const busy = hero(2, 3, seats, { hunt: 'cistern', ...hunting, trade_jobs: { job: { id: 'j', recipe: 'copper_bar', count: 5, trade: 'mining', started_at: '2026-01-01T00:00:00Z', ends_at: '2026-01-01T09:00:00Z' } } });
  ok('AF-10', same(goAsk.goingOwn(mates, mates[1], seat, true).map((o) => o.slot), [0, 1, 2]), 'a Rejoin sends every own hero that is home, the leader or not', goAsk.goingOwn(mates, mates[1], seat, true).map((o) => o.slot));
  ok('AF-10', same(goAsk.goingOwn(mates, mates[1], seat, false).map((o) => o.slot), [1]), 'a member\'s lone Enter sends that hero alone');
  if ((await mod('session/trade-sections.js')).openJobOf(busy)) ok('AF-10', same(goAsk.goingOwn([mates[0], mates[1], busy], mates[1], seat, true).map((o) => o.slot), [0, 1]), 'one at Work is left there');
  else ok('AF-10', false, 'the test hero is not at Work');
  const went = [], walker = (o, r) => Object.assign(o, { enterHunt: async () => { went.push(o.slot); return r; } });
  const trio = [walker(hero(0, 1, seats), { ok: true }), walker(hero(1, 2, seats), { ok: false, error: 'party_full' }), walker(hero(2, 3, seats), { ok: true })];
  const answer = await fallen.withMates({ userId: ME, characters: () => trio, character: (s) => trio[s] }, trio[0], trio, 'cistern', async () => { went.push('first'); return { ok: true }; }).catch((e) => ({ error: String(e) }));
  ok('AF-10', same(went, ['first', 1]) && answer.error === 'party_full', 'one after another, the hero on screen first, and a refusal is the answer', [went, answer]);
  ok('AF-10', /withMates\(ctx\.account, cs, sends, hunt,/.test(src('shell/windows/hunts.js')) && /withMates\(ctx\.account, cs, goingOwn\(/.test(src('shell/windows/hunt-summary.js')), 'both presses take them');

  /* AF-11 */
  const float = await mod('shell/windows/float-menu.js'), shelves = await mod('shell/windows/shop-iron/shelves.js');
  /* a menu at 500, 90 tall, on a screen 600 high; its line is 40 tall and stands last */
  const menuAt = (top) => {
    const order = ['title', 'press', 'line'], tall = { title: 20, press: 70, line: 40 }, say = { hidden: true, textContent: '' }, el = { style: {}, top };
    const offset = (id) => { let y = parseFloat(el.style.top ?? el.top); for (const k of order) { if (k === id) return y; if (k !== 'line' || !say.hidden) y += tall[k]; } return y; };
    const press = { getBoundingClientRect: () => ({ top: offset('press') }) };
    Object.assign(el, { querySelector: (q) => (q === 'button' ? press : say), getBoundingClientRect: () => ({ bottom: offset('end') }), insertBefore: () => { order.splice(0, 3, 'title', 'line', 'press'); } });
    Object.defineProperty(el, 'offsetTop', { get: () => parseFloat(el.style.top ?? el.top) });
    return { doc: { querySelector: () => el, defaultView: { innerHeight: 600 } }, el, say, press };
  };
  const low = menuAt(500), mid = menuAt(200);
  float.menuLine(low.doc, 'Block Mira?'); float.menuLine(mid.doc, 'Block Mira?');
  ok('AF-11', !low.say.hidden && low.el.getBoundingClientRect().bottom <= 600 && low.press.getBoundingClientRect().top === 520 && mid.press.getBoundingClientRect().top === 220,
    'the question is on the screen and the press stays under the pointer', [low.el.style.top, low.el.getBoundingClientRect().bottom, low.press.getBoundingClientRect().top]);
  const heads = [[1, 0], [10, 300], [30, 900], [40, 1300]].map(([l, y]) => ({ getAttribute: () => String(l), offsetTop: y + 20 })), box = (h = 400, tall = 2000) => {
    const kept = {}, rest = () => parseFloat(kept['--sp-rest']) || 0, b = { clientHeight: h, scrollTop: 0, querySelectorAll: () => heads, style: { getPropertyValue: (n) => kept[n] || '', setProperty: (n, v) => { kept[n] = v; }, removeProperty: (n) => { delete kept[n]; } } };
    return Object.defineProperty(b, 'scrollHeight', { get: () => tall + rest() });
  };
  const shelf = box(), view = { home: {} };
  shelves.openAt(shelf, view, 34);
  const first = shelf.scrollTop; shelf.scrollTop = 120; shelves.openAt(shelf, view, 34);
  ok('AF-11', first === 900 && shelf.scrollTop === 120 && view.home === null, 'the Shop opens at Level 30 for a Level 34 party, and a scrolled shelf stays', [first, shelf.scrollTop]);
  /* the last gear of a short case: the scroll could not bring its heading up (opened under half a row of Level 20 gear, 2026-12-31) */
  const end = box(400, 1100), last = { home: {} };
  shelves.openAt(end, last, 34); shelves.openAt(end, last, 34);
  ok('AF-11', end.scrollTop === 900 && end.scrollHeight - end.clientHeight === 900, 'gear near the end of the case opens under its own heading', [end.scrollTop, end.scrollHeight]);
  const bag = css('iron-inventory.css');
  ok('AF-11', /\.hs-pointer:has\(> \.hs-coach-more\[aria-expanded="true"\]\) \{ position: absolute;/.test(bag), 'an opened tip lies over the Inventory');
  ok('AF-11', /bar = frame\.hasAttribute\('data-hs-over'\) \? null :/.test(src('shell/windows/inventory/item-place.js')), 'Item Details may use the room the bar left');
  ok('AF-11', /carryHand: 'top'/.test(src('shell/windows/inventory/carry.js')) && /preventScroll: want !== 'row'/.test(src('shell/windows/inventory/carry-bits.js')) && !/if \(held && !sc\.carryHand\) sc\.carryHand = 'row'/.test(src('shell/windows/inventory/carry.js')),
    'Carry Over opens at its top, and a repaint does not scroll it');
  ok('AF-11', /corner\.length && layer\.closest\('\[data-scene="hunt"\]'\) \? \{ tops: corner, corner, calm: true \} : null/.test(src('shell/shell.js')), 'the report stands under the top bar while the party walks home');

  /* AF-12 */
  const bench = await mod('shell/windows/work-bench.js'), H = 3600000, tool = (wornMs) => bench.toolLeft({ trades: { mining: { lifeMs: 10 * H, wornMs } } }, 'mining');
  ok('AF-12', tool(4 * H) === 6 * H && tool(10 * H) === 10 * H && bench.toolLeft({ trades: {} }, 'mining') === null, 'a tool worn through is never "0m" beside a job that runs', [tool(4 * H), tool(10 * H)]);
  /* a hunt takes a lock or rule saved in it (4031-account-item-rules.sql), and the line after the press says when it counts */
  const { lockSaid, ruleSaid } = await mod('shell/rule-words.js');
  const party = (hunt) => ({ characters: () => [{ slot: 0, status: 'open' }, { slot: 1, status: 'open', read: (k) => (k === 'hunt' ? hunt : null) }] });
  const away = party({ session_id: 's', hunt_id: 'millrace_sewer' }), home = party(null);
  const all = 'A. Applies to all heroes.', soon = all + ' It takes effect in the hunt within a minute.', alone = { characters: () => party(null).characters().slice(0, 1) };
  const says = [lockSaid(alone, 'A.'), lockSaid(home, 'A'), ruleSaid(home, 'A.', 'keep', 'ignore'), lockSaid(away, 'A'), ruleSaid(away, 'A.', 'keep', 'ignore'), ruleSaid(away, 'A.', 'ignore', 'sell'), ruleSaid(away, 'A.', 'keep', 'sell'), ruleSaid(away, 'A.', 'sell', 'keep')];
  ok('AF-12', says.join('|') === ['A.', all, all, soon, soon, soon, all + ' It takes effect in town.', all].join('|'), 'a saved lock or rule says that it is for every hero, and in a hunt when it counts', says);
  ok('AF-12', /'it-ask', '', \{ 'data-ask': 'rule' \}/.test(src('shell/windows/inventory/item-presses.js')) && /const no = planBlock\(/.test(src('shell/windows/inventory/iron-menu.js')), 'Loot Rule is off in a hunt');
  ok('AF-12', /every\(\(o\) => onlyTrades\(ctx, o\)\) \? 'stall\.trades_for_sale'/.test(src('shell/windows/shop-iron/counter.js')), 'only Trade-offs are not called Upgrades');

  /* AF-13 */
  const news = await mod('shell/release-news.js'), goes = await mod('shell/alert-goes.js'), { ALERT_INDEX } = await mod('data/alerts.js'), { WINDOWS } = await mod('data/shell-windows.js').then((m) => ({ WINDOWS: Object.values(m).find((v) => Array.isArray(v) && v.some((w) => w && w.id === 'settings')) }));
  const build = { version: '9.9.9', date: '2030-01-02' }, day = (d) => Date.parse(d + 'T12:00:00Z'), upd = news.releaseLine(day('2030-01-01'), build);
  ok('AF-13', !!upd && upd.text.includes('9.9.9') && news.releaseLine(day('2030-01-02'), build) === null && news.releaseLine(null, build) === null, 'an account made before the release hears of it, a new one never', upd);
  const told = [], center = { say: (cs, l) => told.push(l.id) }; let hear = null;
  const acct = { viewed: null, character: () => ({ status: 'live' }), subscribe: (fn) => { hear = fn; return () => { hear = null; }; } };
  news.mountReleaseNews(acct, center, 1);
  acct.viewed = 0; if (hear) hear('opened'); if (hear) hear('opened');
  ok('AF-13', told.length === 1 && /'release'\]\)/.test(src('shell/alerts.js')), 'it waits for the first hero and is said once an account', told);
  const row = WINDOWS && WINDOWS.find((w) => w.id === goes.OPENS[ALERT_INDEX.release.action]);
  ok('AF-13', !!row && row.id === 'patch-notes' && row.group === 'menu', 'its press and the Menu open Patch Notes', row && row.id);

  /* AF-14 */
  const svc = src('shell/windows/shop-iron/services.js'), social = css('iron-social.css');
  ok('AF-14', !/x === r\b/.test(svc) && /x\.slot === r\.slot \? ' is-sel'/.test(svc) && /\.sp-tslot > \.ik-sock\.is-sel \{ outline:/.test(css('iron-shop.css')), 'the picked slot is marked');
  ok('AF-14', svc.indexOf('pan += what;   //') > svc.indexOf('sp-nm is-small') && /r\.held < r\.kits \? heldByHtml\(.*?'sp-acts'\) \|\| saltsFrom\(r\.kit\)/.test(svc), 'the piece comes before the explanation, the salts say where they are');
  ok('AF-14', /\.so-friends\[data-short\] > \.so-foot > \.is-long \{ font-size: var\(--t-small\)/.test(social), 'who leaves for a friend is not in three tiny lines');

  {
  /* AF-15 */
  const market = css('iron-market.css'), fit = src('shell/window-fit.js');
  ok('AF-15', /@container market-tall \(max-width: 1120px\) \{\s*:root\[data-ui="iron"\] \.is-iron \.mk-in \{ grid-template: auto minmax/.test(market) && /has\(\.is-iron\.is-low\) \{ container-name: market market-flat; \}/.test(market), 'a short Market keeps its counter beside the list');
  ok('AF-15', /@container market-flat[^]*?:is\(\.mk-g-browse, \.mk-g-sell, \.mk-g-sellp\) > :nth-child\(4\) \{ display: none; \}/.test(market), 'and its names keep their room');
  ok('AF-15', /hunt\.calm \|\| cap < HUNT_ROOM_PX\) && overBar\(/.test(fit) && /foot = hunt && \(over \|\| cap === null\) \?/.test(fit), 'a hunt with no room over the action bar gives a window the bar\'s, and it ends inside the World');
  ok('AF-15', /\.hs-launch-item \{[^}]*min-height: clamp\(/.test(css('iron.css')), 'every row of the Places menu is on a short screen');
  ok('AF-15', /\.so-gears:has\(> :nth-child\(13\)\) \.so-gear \{ height: 44px; \}/.test(social), 'the thirteenth slot stands inside the Character Profile');
  ok('AF-15', /\.hf-pen:not\(\[hidden\]\) \{[^}]*bottom: calc\(18\.5 \* var\(--m-ap\)\)/.test(css('hunts-iron.css')), 'what Bold costs stands over the Risk presses, not on them');
  ok('AF-15', /\.itl-three > \.itl-choice > em \{ grid-column: 1 \/ -1/.test(css('iron-talents.css')) && /repeat\(3, minmax\(0, 1fr\)\) minmax\(max-content, 1fr\)/.test(css('hunt-ready.css')), 'Requires a Reset and Błogosławieństwo have their own room');

  /* AF-16 */
  const wear = await mod('shell/windows/report-wear.js'), asked = [];
  const named = (name, slot, answer) => ({ slot, read: (k) => (k === 'char_name' || k === 'name' ? name : null), sheet: { name }, state: { char_name: name }, edgeIntent: async () => { asked.push(slot); return answer; } });
  const plans = [{ hero: named('Osric', 0, { ok: false, error: 'bag_full' }), item: 'a', ops: {} }, { hero: named('Una', 1, { ok: false, error: 'bag_full' }), item: 'b', ops: {} }];
  const got = await wear.wearAll({}, () => plans, () => {});
  ok('AF-16', same(asked, [0, 1]) && got.ok === true && got.full.length >= 1, 'a full bag is passed by, and told', [asked, got]);
  const lone = await wear.wearAll({}, () => [{ hero: named('Osric', 0, { ok: false, error: 'network' }), item: 'a', ops: {} }, plans[1]], () => {});
  ok('AF-16', lone.ok === false && lone.error === 'network' && asked.length === 3, 'any other refusal ends it', [asked, lone]);
  ok('AF-16', /r\.full \? t\('summary\.don_full', \{ names: listWords\(r\.full\) \}\)/.test(src('shell/windows/report-stage.js')), 'the report names who');
  const speak = (search, kept) => {
    const went = [], hears = {}, doc = { documentElement: {}, currentScript: null, querySelectorAll: () => [], addEventListener: (k, f) => { hears[k] = f; } };
    const location = { get search() { return search; }, set search(v) { went.push(v); }, reload: () => went.push('reload') };
    const window = { document: doc, navigator: { language: 'en-US' }, location, HearthriseStorage: { get: () => null, set: () => kept } };
    runInNewContext(src('platform/language.js'), { window, Date, Math, RegExp, Object, String, Number });
    const press = (to) => hears.click({ target: { closest: () => ({ getAttribute: () => to }) } });
    return { code: window.HearthriseLanguage.code, press, went };
  };
  const shut = speak('?skin=a&lang=pt-BR', false), open = speak('', true);
  shut.press('pl-PL'); open.press('pl-PL');
  ok('AF-16', same(shut.went, ['?skin=a&lang=pl-PL']) && same(open.went, ['reload']) && speak('?lang=pl-PL', false).code === 'pl-PL' && speak('?lang=xx', false).code === 'en', 'where nothing is kept the address carries the language', [shut.went, open.went]);
  const house = src('shell/windows/house-iron.js');
  ok('AF-16', /foot: lackHtml\(ctx, st, sc, o\.step\.items\) \+/.test(house) && /\.is-squat \.ti-lack ~ \.ik-row:not\(:has\(> \.is-loss\)\) \{ display: none; \}/.test(css('iron-town.css')), 'House says what its Upgrade waits for on a short screen');
  ok('AF-16', /talents_auto: 'Under Auto-Allocate Points, pick a Talent Tree and press Follow Talent Tree\./.test(src('data/text/coach.js')) && /ring\.closest\('\.itl-foot'\) && at\.side === 'bottom'\) \{ at\.tip \+= at\.x \+ 6; at\.x = -6; \}/.test(src('shell/iron-tip.js')), 'the Talents tip names each step and leaves the first tree');
  ok('AF-16', /pickParts\(v, sc, [^)]*, true\)/.test(src('shell/windows/talents/panel.js')) && /\.is-squat \.itl \.itl-pick\.is-beside > \.itl-option \{ padding-bottom: 0; \}/.test(css('iron-talents.css')) && /const nextWords = \(v, q, next\) => \{ const p = q\.free === 'first' \? premiumOf/.test(src('shell/windows/talents/pops.js')), 'both choices of a Talent are in view, and a free day\'s Reset is never priced');
  ok('AF-16', /if \(best && !\(map && map\.getClientRects\(\)\.length\)\) \{ sc\.pick = best;/.test(src('shell/windows/hunts.js')), 'a region\'s tab keeps the ground picked');
  const axes = ['ability', 'annex', 'bag', 'book', 'details', 'ironhud', 'monster', 'prep', 'roads', 'shop'].filter((f) => /: '[^'\n]*\b[Aa]xes?\b/.test(src('data/text/' + f + '.js')));
  ok('AF-16', axes.length === 0, 'the items are Hatchets, so is every word for them', axes);
  }
  /* AF-17: two bags full, two with a space or three, five spare stacks in Storage: one press sells them all, a few at a time (132) */
  {
  const sell = await mod('shell/windows/all-heroes/sell.js'), left = new Set(['a', 'b', 'c', 'd', 'e']), sold = [];
  const bag = (slot, free) => { const inv = Object.fromEntries(Array.from({ length: 10 - free }, (_, i) => ['junk_' + i, 1]));
    const sec = { inventory: inv, state: { bank_cap: 10 }, shop: slot ? { offers: [], bids: {} } : { offers: [], bids: {}, stored: { a: 2, b: 2, c: 2, d: 2, e: 2 } } };
    return { slot, status: 'open', record: sec, serverNow: () => 0, read: (k) => sec[k], resync: async () => ({ ok: true }), load: async () => {}, on: () => () => {}, inv, free,
      edgeIntent: async (verb, o) => { for (const l of o.lines) { sold.push(slot + l.item); delete inv[l.item]; } return { ok: true, paid: o.lines.reduce((n, l) => n + 2 * l.qty, 0) }; } }; };
  const four = [bag(0, 0), bag(1, 0), bag(2, 1), bag(3, 3)], over = [];
  const account = { userId: ME, characters: () => four, server: { rpc: async (fn, a) => { const h = four[a.p_slot]; for (const x of a.p_items) { left.delete(x.item); h.inv[x.item] = 1; } if (Object.keys(h.inv).length > 10) over.push(a.p_slot); return { ok: true, body: { ok: true, count: a.p_items.length } }; } } };
  const ctx = { account, character: four[0], peers: () => four }, spare = [...left].map((id) => ({ id, qty: 3 })), sale = sell.storedSale(ctx, spare), sc = {};
  ok('AF-17', sale.n === 15 && sale.total === 30 && sell.storedOff(ctx, sale) === '', 'the prices of what is in Storage are the server\'s', [sale, sell.storedOff(ctx, sale)]);
  await sell.sellStored(ctx, sc, sale, () => {}); ok('AF-17', left.size === 5 && !!sc.ask, 'it asks first', [left.size, sc]);
  await sell.sellStored(ctx, sc, sale, () => {});
  for (let i = 0; i < 40 && sc.pending; i++) await new Promise((r) => setTimeout(r, 5));
  ok('AF-17', left.size === 0 && sold.length === 5 && over.length === 0, 'every spare stack is sold and no bag is overfilled', [[...left], sold, over, sc]);
  const shut = { ...ctx, peers: () => four.slice(0, 2) };
  /* AF-18: fourteen practice items in Storage and no bag, picked with one thing the Shop has no price for */
  const kit = Object.keys((await mod('data/items.js')).ITEMS).filter((id) => /practice_/.test(id)), all = kit.concat('bronze_arrows');
  four[0].record.shop.stored = Object.fromEntries(kit.map((id) => [id, 1])); all.forEach((id) => left.add(id)); sold.length = 0;
  const picked = all.map((id) => ({ kind: 's', id, qty: 1, cs: null, piece: null, locked: false })), plan = sell.salePlan(ctx, picked);
  ok('AF-18', kit.length === 14 && plan.n === 14 && plan.total === 14 && plan.unsold === 1, 'practice items in Storage have their price', [kit.length, plan.n, plan.total, plan.unsold]);
  sc.sel = new Set(); sell.sellAll(ctx, sc, picked, () => {});
  for (let i = 0; i < 60 && sc.pending; i++) await new Promise((r) => setTimeout(r, 5));
  ok('AF-18', sold.length === 14 && left.size === 1 && left.has('bronze_arrows'), 'and every one is sold', [sold, [...left], sc.msg]);
  ok('AF-18', /sale\.n && sale\.unsold \? .*'allheroes\.unsold_stay'/.test(src('shell/windows/all-heroes/aside.js')), 'the page says how many have no Shop price');
  /* AF-20: Go Alone always asks before it leaves the party */
  const { aloneAsk } = await mod('shell/windows/hunt-alone.js'), asks = aloneAsk(hero(0, 2, four), 'no_such_ground');
  ok('AF-20', !!asks && asks.words === 'Leave the party?' && asks.only === true, 'Go Alone with nothing else to warn of asks to leave the party', asks);

  /* AF-21: a line that is over goes: "Returning to town to join…" once the hero sits in the party it left for, a clan's invitation once the account is in a clan */
  const { shownAlerts } = await mod('shell/widgets/alerts.js'), OTHER = 'bbbbbbbb-2222-3333-4444-555555555555';
  const walk = (leaves) => shownAlerts({ peers: () => [hero(0, 1, four)], alerts: { list: () => [{ key: 'k', slot: 0, kind: 'party', text: 'x', leaves }] } }).length;
  ok('AF-21', walk(OTHER) === 0 && walk(null) === 0 && walk(PARTY) === 1 && walk(undefined) === 1, 'the walk home is said until the hero is in the new party', [walk(OTHER), walk(null), walk(PARTY), walk(undefined)]);
  const watch = await mod('shell/social-watch.js'), gone = [];
  const clanned = (clan) => { gone.length = 0; let tell = null; const social = { chat: { clan, loading: true }, friends: { incoming: () => [] }, whispers: { conversations: () => [], lines: () => [] }, subscribe: (f) => { tell = f; return () => {}; } };
    const w = watch.mountSocialWatch({ social, viewed: null, characters: () => [], character: () => null }, { list: () => [{ key: 'c', kind: 'claninvite', id: 'claninvite:1' }], say() {}, dismiss: (k) => gone.push(k) }); tell(); w.destroy(); return [...new Set(gone)]; };
  ok('AF-21', same(clanned('clan:1'), ['c']) && same(clanned(null), []), 'a clan invitation goes once the account is in a clan', [clanned('clan:1'), clanned(null)]);

  /* AF-22: what a Level reached: a ground already hunted is no news, and a ground is never "Unlocked" (it is open before its Levels) nor the "Next" one, which is the advice's */
  const side = await mod('shell/windows/report-side.js'), { TOWER_RULES } = await mod('data/tower.js');
  const reached = (grounds) => side.highlightsOf({ lvFrom: ground.band[0] - 1, lvTo: ground.band[0], standing: [] }, new Map(), [hero(0, 1, four, { hunt_bests: { min_ms: 1, grounds } })]).filter((r) => r[1] === ground.name).map((r) => r[0]);
  ok('AF-22', same(reached({}), ['New Hunting Ground']) && same(reached({ [ground.id]: {} }), []), 'a ground hunted before its Level is not told as new', [reached({}), reached({ [ground.id]: {} })]);
  const tower = side.highlightsOf({ lvFrom: TOWER_RULES.minLevel - 1, lvTo: TOWER_RULES.minLevel, standing: [] }, new Map(), [hero(0, 1, four)]).map((r) => r[0]);
  ok('AF-22', tower.includes('Unlocked'), 'the Tower still is', tower);

  ok('AF-22', ['', 'pt-BR/', 'pl-PL/'].every((l) => { const say = (f, k) => new RegExp(k + ": '([^']*)'").exec(src('data/text/' + l + f))[1]; return ![say('early.js', 'nu_ground'), say('early.js', 'nu_reached')].includes(say('summary.js', 'ground_up')); }), 'the advice alone is the Next Hunting Ground');

  /* AF-30: a town scene's clock ends with its picture: once it has left the page, or half a minute after nobody put it there */
  const { beat } = await mod('shell/windows/town-iron/strip.js'), clocks = [];
  const view = { matchMedia: () => ({ matches: false }), setInterval: (fn) => clocks.push({ fn, on: true }), clearInterval: (n) => { clocks[n - 1].on = false; } };
  const pic = (isConnected) => ({ isConnected, ownerDocument: { defaultView: view } }), shown = pic(true), never = pic(false), turns = [0, 0];
  beat(shown, 1000, () => { turns[0]++; return true; });
  beat(never, 1000, () => { turns[1]++; return true; });
  const run = (n) => { for (let k = 0; k < n; k++) for (const c of clocks) if (c.on) c.fn(); };
  run(60);
  const during = clocks.map((c) => c.on);
  shown.isConnected = false;
  run(1);
  ok('AF-30', turns[0] === 60 && turns[1] === 0 && during.join() === 'true,false' && !clocks[0].on, 'a picture nobody shows keeps no clock', JSON.stringify([turns, during, clocks.map((c) => c.on)]));

  /* AF-23: the Book's XP for a Depth is what a Depth pays, on the ground's own rule */
  const danger = await mod('core/hunt/danger.js'), { DANGER_GROUNDS, DEEP } = await mod('data/danger.js'), wiki = src('shell/wiki-model.js');
  const g = DANGER_GROUNDS.hasks_ford, paid = danger.levelShareXp(g.refLevel, g.topStep + DEEP.stepsPerDepth, { id: 'hasks_ford' }) / danger.levelShareXp(g.refLevel, g.topStep, { id: 'hasks_ford' }) - 1;
  const { PAY } = await mod('data/danger.js');
  ok('AF-23', Math.abs(paid - ((1 + PAY.payStepXp) ** DEEP.stepsPerDepth - 1)) < 1e-9 && wiki.includes('more: (1 + PAY.payStepXp) ** DEEP.stepsPerDepth - 1') && src('shell/windows/book-iron/page-formula.js').includes("t('book.each_depth', { n: T.deep.from })"), 'a Depth past 20 pays the figure the Book says', paid);

  /* AF-26: the short words of the party's plate and the hero's hours say what they are under the pointer (review 2026-12-29), and a claimed reward counts its item */
  const plate = (await mod('shell/widgets/iron-party.js')).ironMemberHtml({}), told = (re) => (re.exec(plate) || [])[1];
  ok('AF-26', told(/title="([^"]*)">DPS/) === 'Damage per Second' && told(/title="([^"]*)">HPS/) === 'Healing per Second' && told(/hp-stam" title="([^"]*)"/) === 'Stamina: hunting time left', 'the plate\'s words have tooltips', plate);
  ok('AF-26', ['hunt-strip', 'hunt-ready-hero'].every((f) => /attr\(st, 'title', [^\n]*t\('hud\.stamina'\)\);/.test(src('shell/windows/' + f + '.js'))), 'Stamina on the Hunts window has one too');
  ok('AF-26', src('shell/widgets/iron-tasks.js').includes("r.qty + ' ' + itemNameFor(r.item, r.qty)"), 'two pelts read as one ("2 Pele de Lobo")');

  /* AF-27 (reviews 2026-12-29): only the picked weapon has the gold ring, for a finger leaves
     hover behind on the card it tapped last */
  ok('AF-27', !/box-shadow|border|outline/.test(/\.hero-way:hover \{([^}]*)\}/.exec(src('styles/app.css'))[1]), 'a card under the finger looks picked');

  /* AF-28 (reviews 2026-12-29): "Not equipped on" goes once the pieces are on */
  const offLine = (legs) => { const wears = { ...hero(0, 1, four), record: {}, read: (k) => (k === 'equipment' ? { legs } : null) }; return shownAlerts({ peers: () => [wears], alerts: { list: () => [{ key: 'k', slot: 0, kind: 'notworn', text: 'x', left: [{ slot: 'legs', item: 'bronze_platelegs' }] }] } }).length; };
  ok('AF-28', offLine('bronze_platelegs') === 0 && offLine(null) === 1, 'the line for a piece not put on stands until it is', [offLine('bronze_platelegs'), offLine(null)]);

  /* AF-29 (reviews 2026-12-29): beside "×6" Polish takes the plain plural ("Kły ×6", never "Kłów ×6"), so the name is asked for two; and it says what it is counting before "0 z 4" */
  ok('AF-29', src('shell/windows/cache.js').includes("itemNameFor(o.item, 2) + ' ×'") && !/not_slotted', \{[^}]*itemNameFor\((best|spare)\.id, \1\.qty\)/.test(src('shell/hunt-go.js')), 'a counted name beside × is asked for by its count');
  ok('AF-29', src('data/text/pl-PL/bench.js').includes("made_of: '{item}: {made} z {amount}'") && src('shell/windows/work-iron/order.js').includes('item: itemNameFor(job.face, amount > 1 ? 2 : 1)'), 'Polish reads "0 z 4 Pieczone Szczury"');

  /* AF-19: a sale of more than Buy Back holds says so first, with the server's own number, on each screen that sells many */
  const note = await mod('shell/buyback-note.js'), most = /c_most constant int := (\d+);/.exec(readFileSync(join(ROOT, 'supabase/migrations/1992-store-buyback.sql'), 'utf8'))[1];
  ok('AF-19', note.buybackNote(Number(most)) === '' && note.buybackNote(Number(most) + 1).includes(' ' + most + ' items sold'), 'the line stands from the first sale past the server\'s number', [most, note.buybackNote(11)]);
  ok('AF-19', ['shell/windows/all-heroes/aside.js', 'shell/windows/inventory/state.js', 'shell/windows/shop-iron/sell-rares.js'].every((f) => src(f).includes('buybackNote(')), 'the three screens say it');
  ok('AF-17', sell.storedOff(shut, sale) !== '', 'with every bag full the press is off');
  const room = src('shell/make-room.js');
  ok('AF-17', /const bag = sells \? null : bagStep\(cs\), buys = !!bag && !bag\.short/.test(room) && /buys \? t\('chests\.bag_grow'/.test(room), 'with nothing to sell a full bag is offered a bigger one');
  }
  return out;
}

const MUTANTS = [
  ['the Hunt Analyzer names a second Next Hunting Ground', 'src/data/text/early.js', "nu_ground: 'New at Level {level}'", "nu_ground: 'Next Hunting Ground'"],
  ['a tapped weapon looks picked', 'src/styles/app.css', '.hero-way:hover { background: var(--bg-2); }', '.hero-way:hover { box-shadow: 0 0 0 1px var(--accent); }'],
  ['DPS says nothing under the pointer', 'src/shell/widgets/iron-party.js', "t('widgets.dps_says')", "''"],
  ['Stamina says nothing on the Hunts window', 'src/shell/windows/hunt-strip.js', "      attr(st, 'title', busy ? null : t('hud.stamina'));\n", ''],
  ['a claimed reward counts one name', 'src/shell/widgets/iron-tasks.js', 'itemNameFor(r.item, r.qty)', 'itemName(r.item)'],
  ['Go Alone leaves with no question', 'src/shell/windows/hunt-alone.js', "{ key: 'alone:leave', words: leave, only: true }", 'null'],
  ['a Polish reward card reads "Kłów ×6"', 'src/shell/windows/cache.js', "itemNameFor(o.item, 2) + ' ×'", "itemNameFor(o.item, o.qty) + ' ×'"],
  ['Not equipped is said after it is on', 'src/shell/widgets/alerts.js', "!!cs && !stillOff(cs, a.left || []).length", 'false'],
  ['the walk home is said after it is over', 'src/shell/widgets/alerts.js', '.filter((a) => !arrived(ctx, a))', ''],
  ['a clan invitation stands in a clan', 'src/shell/social-watch.js', " || (a.kind === 'claninvite' && social.chat && social.chat.clan)", ''],
  ['a hunted ground is news', 'src/shell/windows/report-side.js', '!p.hunt || !seen.has(p.hunt)', 'true'],
  ['the Book says a step for a Depth', 'src/shell/wiki-model.js', '** DEEP.stepsPerDepth - 1', '- 1'],
  ['a sale from Storage stops at the first bag\'s space', 'src/shell/windows/all-heroes/sell.js', 'left = left.filter((x) => !at.take.includes(x));', 'left = [];'],
  ['what lies in Storage alone has no price', 'src/shell/windows/all-heroes/sell.js', 'if (s && !x.cs && s.stored.has(x.id)) return s.stored.get(x.id);', ''],
  ['what is not sold is not said', 'src/shell/windows/all-heroes/aside.js', 'sale.n && sale.unsold ?', 'false ?'],
  ['a big sale never says how many can be bought back', 'src/shell/buyback-note.js', 'n > BUYBACK_LINES', 'false'],
  ['Buy Back is said to hold more than it does', 'src/session/buyback-intents.js', 'BUYBACK_LINES = 10', 'BUYBACK_LINES = 40'],
  ['a sale from Storage overfills a bag', 'src/shell/windows/all-heroes/sell.js', 'held.has(x.id) || free-- > 0', 'true'],
  ['a full bag is sent to sell what it hasn\'t got', 'src/shell/make-room.js', 'const bag = sells ? null : bagStep(cs)', 'const bag = null'],
  ['a short Market stacks its counter', 'src/styles/iron-market.css', '{ container-name: market market-flat; }', '{ }'],
  ['a short Market cuts its names', 'src/styles/iron-market.css', '.mk-g-sellp) > :nth-child(4) { display: none; }', '.mk-g-sellp) > :nth-child(4) { }'],
  ['a hunt never gives a window the bar\'s room', 'src/shell/window-fit.js', ' || cap < HUNT_ROOM_PX)', ')'],
  ['a window in a hunt runs off the screen', 'src/shell/window-fit.js', 'hunt && (over || cap === null) ?', 'hunt && over ?'],
  ['the Places menu runs off a short screen', 'src/styles/iron.css', 'min-height: clamp(', 'min-height: max('],
  ['the last slot is cut', 'src/styles/iron-social.css', '.so-gear { height: 44px; }', '.so-gear { height: 48px; }'],
  ['Bold\'s cost lies on the Risks', 'src/styles/hunts-iron.css', 'bottom: calc(18.5 * var(--m-ap))', 'top: 0'],
  ['Requires a Reset lies on the name', 'src/styles/iron-talents.css', '.itl-three > .itl-choice > em { grid-column: 1 / -1', '.itl-three > .itl-choice > em { grid-column: 2'],
  ['one full bag stops Equip All', 'src/shell/windows/report-wear.js', "    if (got && got.error === 'bag_full') { full.add(nameOf(p.hero)); continue; }\n", ''],
  ['Equip All names nobody', 'src/shell/windows/report-stage.js', "r.full ? t('summary.don_full', { names: listWords(r.full) }) : ''", "''"],
  ['a blocked browser keeps its language', 'src/platform/language.js', '    win.location.search = ', '    var none = '],
  ['the address\'s language is not read', 'src/platform/language.js', 'asked ? asked : set', 'set'],
  ['House\'s Upgrade is off and silent', 'src/shell/windows/house-iron.js', 'lackHtml(ctx, st, sc, o.step.items) + ', ''],
  ['the Talents tip skips a step', 'src/data/text/coach.js', 'Under Auto-Allocate Points, pick', 'Pick'],
  ['the Talents tip covers a tree', 'src/shell/iron-tip.js', 'at.x = -6; }', '}'],
  ['a region\'s tab takes the pick', 'src/shell/windows/hunts.js', 'if (best && !(map && map.getClientRects().length))', 'if (best)'],
  ['Talents calls them Axes', 'src/data/text/roads.js', "weapon_dual_axe: 'Hatchets'", "weapon_dual_axe: 'Axes'"],
  ['a Talent\'s second choice is under the edge', 'src/styles/iron-talents.css', '.itl-pick.is-beside > .itl-option { padding-bottom: 0; }', '.itl-pick.is-beside > .itl-option { }'],
  ['the first free Reset says the next costs gold', 'src/shell/windows/talents/pops.js', "q.free === 'first' ? premiumOf(v.cs) : null", 'null'],

  ['a Rejoin sends the hero on screen alone', 'src/shell/go-ask.js', '!(party.isLeader || rejoining)', '!party.isLeader || rejoining'],
  ['the mates go though one was refused', 'src/shell/fallen.js', '    const r = await walkIn(account, o, hunt, risk);\n    if (!r || !r.ok) return r;', '    await walkIn(account, o, hunt, risk);'],
  ['Hunts forgets the mates', 'src/shell/windows/hunts.js', 'withMates(ctx.account, cs, sends, hunt,', 'withMates(ctx.account, cs, [cs], hunt,'],
  ['the question is drawn below the screen', 'src/shell/windows/float-menu.js', 'el.insertBefore(line, first);', ';'],
  ['the Shop opens at Level 1', 'src/shell/windows/shop-iron/shelves.js', 'Math.max(...own)', 'Math.min(...own)'],
  ['the Shop takes a scrolled shelf back', 'src/shell/windows/shop-iron/shelves.js', '{ view.home = null; return; }', '{ view.home = {}; }'],
  ['an opened tip pushes the Inventory down', 'src/styles/iron-inventory.css', '{ position: absolute; inset: 10px 16px auto;', '{ inset: 10px 16px auto;'],
  ['Item Details stops over a bar that is away', 'src/shell/windows/inventory/item-place.js', "frame.hasAttribute('data-hs-over') ? null : ", ''],
  ['Carry Over scrolls to its row on a repaint', 'src/shell/windows/inventory/carry-bits.js', "preventScroll: want !== 'row'", "preventScroll: want === 'press'"],
  ['the report slides under the top bar', 'src/shell/shell.js', 'corner.length && layer.closest(\'[data-scene="hunt"]\') ? { tops: corner, corner, calm: true } : null', 'null'],
  ['a worn-out tool says 0m', 'src/shell/windows/work-bench.js', 'life - (tr.wornMs % life)', 'Math.max(0, life - tr.wornMs)'],
  ['Loot Rule is off in a hunt', 'src/shell/windows/inventory/item-presses.js', "'it-ask', '', { 'data-ask': 'rule' }", "'it-ask', st.away ? k.town : '', { 'data-ask': 'rule' }"],
  ['a rule saved in a hunt says nothing of it', 'src/shell/rule-words.js', 'some((cs) => outHunting(cs))', 'some(() => false)'],
  ['a saved lock keeps quiet that it is for every hero', 'src/shell/rule-words.js', 'heroes(account).length > 1', 'false'],
  ['Trade-offs are sold as Upgrades', 'src/shell/windows/shop-iron/counter.js', "n && open.every((o) => onlyTrades(ctx, o)) ? 'stall.trades_for_sale' : ", ''],
  ['a new player is told of the update', 'src/shell/release-news.js', "!(createdAtMs < Date.parse(build.date + 'T00:00:00Z'))", 'false'],
  ['every hero is told of the update', 'src/shell/alerts.js', ", 'release'])", '])'],
  ['View Patch Notes opens nothing', 'src/shell/alert-goes.js', "notes: 'patch-notes', ", ''],
  ['the picked slot is never marked', 'src/shell/windows/shop-iron/services.js', "(x.slot === r.slot ? ' is-sel'", "(x === r ? ' is-sel'"],
  ['the salts keep where they are to themselves', 'src/shell/windows/shop-iron/services.js', " || saltsFrom(r.kit) : '')", " : '')"],
  ['who leaves for a friend is squeezed', 'src/styles/iron-social.css', '> .is-long { font-size: var(--t-small); line-height: 1.25; }', '> .is-long { }'],

  ['the only healer steps out like any other', 'src/session/party-sections.js', 'rank.get(a) - rank.get(b) || b.seat - a.seat', 'a.seat - b.seat'],
  ['a hero that may leave is said to leave', 'src/shell/menu-providers.js', 'room.names.slice(0, room.sure)', 'room.names.slice(0)'],
  ['the invite line stands after the answer', 'src/session/party-sections.js', '!!was && !sc.pending && was.some', 'false && was.some'],
  ['a friend\'s seat is opened as our own', 'src/session/join-read.js', 'x.id === account.userId && ', ''],
  ['Rejoin takes the hero on screen alone', 'src/shell/fallen.js', 'return !!w && w.party === way.party && w.hunt === way.hunt;', 'return false;'],
  ['Next Hunting Ground names the one being hunted', 'src/shell/next-unlock.js', '(!here || x.hunt !== here)', 'true'],
  ['the boss is the one it called', 'src/shell/windows/hunt-summary-lines.js', 'won.find((m) => !MONSTERS[m].add) || won[0]', 'won[0]'],
  ['a hero at home is sent home', 'src/shell/party-end-lines.js', '(o) => o.hunting && (o.seat', '(o) => (o.seat'],
  ['the report waits for a hero that hunts on', 'src/hunt-view/summary-recorder.js', " && (typeof o.leaveAt !== 'function' || o.leaveAt() !== null)", ''],
  ['a robe goes to the knight on screen', 'src/shell/windows/report-stage.js', 'order.find((o) => suits(verdicts.get(o.slot))) || viewed', 'viewed'],
  ['the title keeps the last item', 'src/shell/windows/market/iron-parts.js', "attr(h, 'data-item', id || null)", "if (id) attr(h, 'data-item', id)"],
  ['a plan is lost with its window', 'src/shell/windows/talents/presses.js', 'sc.plan && sc.plan.made ?', 'false ?'],
  ['Work lists jobs as they come', 'src/shell/windows/work-iron/body.js', 'return list.filter(on).concat(list.filter((r) => !on(r)));', 'return list;'],
  ['the Farm halves a long crop\'s hours', 'src/shell/windows/farm-iron.js', 'h - WATER_WINDOW_H * (WATER_RATE - 1)', 'h / WATER_RATE'],
  ['a window over the whole dock steps aside', 'src/shell/window-fit.js', 'by <= CORNER_PX && ', ''],
  ['the report\'s column runs under the foot', 'src/shell/windows/report-side.js', "Math.max(SEEN_LEAST_PX, full - over) + 'px'", "'100%'"],
  ['the Bless question names nobody', 'src/shell/back-in-town.js', "{ name: s.name, price: gold(s.cost) }", "{ name: '', price: gold(s.cost) }"],
  ['a friend\'s link opens Sign In', 'src/app/sign-in.js', '|friend=[a-z0-9]{10}(?:&|$)', ''],
  ['the low Analyzer keeps its Next lines', 'src/styles/iron-hud.css', '.is-analyzer.is-low-room .hi-an-next { display: none; }', ''],
  ['two scroll bars in Loot Kept', 'src/styles/report.css', '.rp-loot > .rp-shelf { max-height: none; overflow: hidden; }', '.rp-loot > .rp-shelf { overflow-y: auto; }'],
  ['the switch stands over the note', 'src/styles/iron-tower.css', 'grid-area: 1 / 3 / 3 / 4;', 'grid-area: 1 / 2;'],
  ['a picture nobody shows keeps its clock', 'src/shell/windows/town-iron/strip.js', 'seen || waited > UNSEEN_MS', 'seen'],
  ['two Alls in the Market', 'src/shell/windows/market/iron-browse.js', "id === 'all' ? t('market.mi_all_goods') : ", ''],
];

/* every mutant loads the windows again and a process never lets a module go: 72 of them hold 3 GB, past Node 20's 2 GB on GitHub (piece-client.mjs, 2026-12-26) */
const roomy = getHeapStatistics().heap_size_limit > 3e9;
if (process.argv.includes('--mutate') && !roomy) process.exit(spawnSync(process.execPath, ['--max-old-space-size=6144', ...process.argv.slice(1)], { stdio: 'inherit' }).status ?? 2);
runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/audit-fixes.mjs', pure, mutants: MUTANTS, green: 'what the week and sense audits found stays fixed (AF-1 to AF-23)' })
  .then((code) => process.exit(code));
