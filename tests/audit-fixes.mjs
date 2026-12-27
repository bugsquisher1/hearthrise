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
//
// mutant-anchors: src/session/party-sections.js src/session/join-read.js src/shell/menu-providers.js src/shell/party-end-lines.js src/shell/fallen.js src/shell/next-unlock.js src/shell/window-fit.js src/shell/windows/farm-iron.js src/shell/windows/hunt-summary-lines.js src/shell/windows/market/iron-parts.js src/shell/windows/market/iron-browse.js src/shell/windows/report-side.js src/shell/windows/report-stage.js src/shell/windows/report-live.js src/shell/windows/talents/presses.js src/shell/windows/work-iron/body.js src/shell/back-in-town.js src/app/sign-in.js src/styles/iron-hud.css src/styles/report.css src/styles/iron-tower.css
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
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';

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
  const ends = await mod('shell/party-end-lines.js'), liveReport = await mod('shell/windows/report-live.js');
  const p = { id: PARTY, me: 1, leaveTogether: true, seats: [{ seat: 1, name: 'Una', hunting: true, staminaLowMs: null }, { seat: 2, name: 'Bo', hunting: false, staminaLowMs: null }, { seat: 3, name: 'Mira', hunting: true, staminaLowMs: 600000 }] };
  const [line] = ends.staminaLines(p, 's', 'Una', (id, seat) => seat === 2);
  ok('AF-3', !!line && line.text.includes('Una') && !line.text.includes('Bo'), 'a hero already home is not sent home', line && line.text);
  ok('AF-3', /o\.leaveAt\(\) !== null/.test(liveReport.comingHome.toString()), 'a hero that hunts on is not waited for');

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
  ok('AF-5', talents.fresh({ plan: made, view: 'plan', sel: 'x' }).plan === made && talents.fresh({ plan: { weapons: {} }, view: 'plan' }).plan === null, 'a plan worked on stands, an untouched one goes');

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
  return out;
}

const MUTANTS = [
  ['the only healer steps out like any other', 'src/session/party-sections.js', 'rank.get(a) - rank.get(b) || b.seat - a.seat', 'a.seat - b.seat'],
  ['a hero that may leave is said to leave', 'src/shell/menu-providers.js', 'room.names.slice(0, room.sure)', 'room.names.slice(0)'],
  ['the invite line stands after the answer', 'src/session/party-sections.js', '!!was && !sc.pending && was.some', 'false && was.some'],
  ['a friend\'s seat is opened as our own', 'src/session/join-read.js', 'x.id === account.userId && ', ''],
  ['Rejoin takes the hero on screen alone', 'src/shell/fallen.js', 'return !!w && w.party === way.party && w.hunt === way.hunt;', 'return false;'],
  ['Next Hunting Ground names the one being hunted', 'src/shell/next-unlock.js', '(!here || x.hunt !== here)', 'true'],
  ['the boss is the one it called', 'src/shell/windows/hunt-summary-lines.js', 'won.find((m) => !MONSTERS[m].add) || won[0]', 'won[0]'],
  ['a hero at home is sent home', 'src/shell/party-end-lines.js', '(o) => o.hunting && (o.seat', '(o) => (o.seat'],
  ['the report waits for a hero that hunts on', 'src/shell/windows/report-live.js', " && (typeof o.leaveAt !== 'function' || o.leaveAt() !== null)", ''],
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
  ['two Alls in the Market', 'src/shell/windows/market/iron-browse.js', "id === 'all' ? t('market.mi_all_goods') : ", ''],
];

runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/audit-fixes.mjs', pure, mutants: MUTANTS, green: 'what the week and sense audits found stays fixed (AF-1 to AF-9)' })
  .then((code) => process.exit(code));
