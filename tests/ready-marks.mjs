#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/ready-marks.mjs — WHAT IS READY CARRIES A ! UNTIL IT IS DONE (Tyler 2026-12-25: "if my farm is ready to harvest, give me an !").
//
//   node tests/ready-marks.mjs
//
//   RM-1  a ripe crop marks the Town group, Farm's line in its menu and the Tasks icon; with none ripe, or once harvested, none does. The newest of the heroes' copies decides
//   RM-2  each other kind marks its own window's way and no other: Hearth Chest keys (never the Burning Tower's line, never past the week's room, never for a hunting hero), boss
//         rewards, an outfit piece, a free title, a trade offer, a friend request
//   RM-3  nothing that costs gold marks: a title with a price
//   RM-4  another hero's own thing marks no window of the hero on screen, and stands in the Tasks list
//   RM-5  a number that already stands on an icon stays, and a window the player has not reached has no mark
//   RM-7  an Ultimate Ability learned and not on a bar the player saved stands in the Tasks list, and Talents opens on it once (play review, 2026-12-28)
//   RM-8  a party hero's icon (src/shell/hero-todo.js) stands for a new ability, with the bar's own gold plus, or for points placed by hand; it goes with its press or once done, one a hero,
//         none with Auto-Allocate placing the points or for an ability the bar offers no plus for, and its press opens that window on that hero (Tyler, 2026-12-30)
//   RM-9  those points, on the hero on screen, mark Talents and stand in the Tasks list until they are placed (new player review, 2026-12-30: seven waited unsaid)
//   RM-10  the Hunt Report says it in words, for the first hero that has one, with a press that opens that hero's window: never Talent Points, never while First Steps lead (reviewed 2026-12-31)
//   RM-6  the farm's crate carries the ! on the map, on a thing that stands there, whose tap opens the Farm
// ci-step: client-guards | Ready marks - a crop, a key or a reward that waits carries a mark until it is taken
// ci-run: node tests/ready-marks.mjs
// mutant-anchors: none — no mutant
// ════════════════════════════════════════════════════════════════════════
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';
import { renderLaunchers } from '../src/shell/launcher.js';
import { actMenu } from '../src/shell/launcher-menu.js';
import { SIGN_OF } from '../src/data/item-art.js';
import { TAKEN, marksFor, readyKey, readyOf, readyWords } from '../src/shell/ready-marks.js';
import { READY_GLYPH, openReady, tasksIconHtml } from '../src/shell/widgets/iron-tasks.js';
import { readAnswered, readSent } from '../src/session/offer-view.js';
import { SITE_OPENS } from '../src/data/world/stations.js';
import { FARM_MARK, farmRipe } from '../src/world/town-farm.js';
import { waitingUltimate } from '../src/shell/ultimate-waiting.js';
import { LINE_HTML, TODO_HTML, freshen, patchTodo, patchTodoLine, pressTodo, todoOf, todoWords } from '../src/shell/hero-todo.js';
import { draftOf } from '../src/shell/bar-draft.js';
import { barGroups, groupOffers } from '../src/shell/bar-groups.js';
import { settingsOf } from '../src/session/hunt-sections.js';
import { skillsOf } from '../src/session/item-sections.js';
import { openTalents } from '../src/shell/windows/talents/presses.js';
import { ABILITIES, isUltimate } from '../src/data/abilities.js';
import { farmFieldOf } from '../src/session/farm-sections.js';

let fails = 0;
const ok = (id, yes, what) => { if (!yes) { fails += 1; console.log('  ✗ ' + id + ' ' + what); } };

const field = (ready, growing = 0) => ({ cap: 12, plot_level: 1, upgrade: null, plots: Array.from({ length: ready + growing }, (_, i) => ({ i, crop: 'turnip', ready: i < ready, ready_in_s: i < ready ? 0 : 600, waterable: false, regrows_left: 0, by: 0, by_name: 'Orla' })) });
const TALLY = { held: [], paid_today: 0, per_day: 3, held_max: 3, order: [], recent: [], day_ends_at: '2026-12-26T00:00:00Z' };
const hero = (slot, sections = {}, at = '2026-12-25T06:00:00Z') => { const s = { now: at, tally: TALLY, ...sections }; return { slot, read: (k) => s[k] ?? null, record: { residue: { showEveryWindow: { on: true, at: 1 } } } }; };
const held = (n) => ({ bag: n, storage: 0, ring: 0 });
const tower = (n, opened = 0) => ({ hunt: 'burning_tower', rules: { room_size: 5, landing_every: 10, floor_limit_ms: 1, landing_limit_ms: 1, floor_top: 100 }, best_floor: 40, checkpoints: [0],
  chest: { per_call: 10, cinders: held(0), families: [{ family: 'tower', name: 'Tower Keys', max: 3, held_max: 6, opened, held: n }], keys: [{ key: 'bronze', item: 'bronze_key', name: 'Bronze Key', from: 40, family: 'tower', held: held(n), stokes: [], ready: true }] } });
const factions = (ms) => ({ faction: 'holly', standing: { holly: ms }, pieces: [{ id: 'holly_cape', faction: 'holly', need_ms: 100, held: false }] });
const title = (price, have = 1) => ({ rows: [{ id: 'grate_thief', words: 'the Sewerlord', price, kills: 1, have, held: false }] });

const ctxOf = (heroes, account = {}) => {
  const acc = Object.assign({ characters: () => heroes }, account);
  return { wm: { openIds: () => [], rows: () => SHELL_WINDOWS, isOpen: () => false }, peers: () => heroes, character: heroes[0], account: acc, glyphs: {}, hud: { isShown: () => true } };
};
/* the row with group `g`'s menu open, as a press opens it */
function opened(ctx, g) {
  const el = { isConnected: false, querySelector: () => null, querySelectorAll: () => [], hasAttribute: () => true, ownerDocument: null };
  actMenu(ctx, el, 'launch-group', { type: 'click', detail: 1, timeStamp: 1e6 }, { getAttribute: () => g }, () => '');
  return renderLaunchers(ctx);
}
/** Every press of the bar that carries a !, by what it opens (a tab's line by both). */
const marked = (html) => (html.match(/<button[^]*?<\/button>/g) || []).filter((b) => />!<\/span>/.test(b))
  .map((b) => (/data-hs-group="([^"]+)"/.exec(b) || [])[1] || (/data-hs-open="([^"]+)"/.exec(b) || [])[1] + ((/data-hs-tab="([^"]+)"/.exec(b) || ['', ''])[1] && ':' + /data-hs-tab="([^"]+)"/.exec(b)[1])).sort().join();
const way = (ctx, g) => marked(g ? opened(ctx, g) : renderLaunchers(ctx));
const taskMark = (ctx) => (/<b class="hk-n">([^<]*)</.exec(tasksIconHtml(ctx)) || [])[1] || '';

/* RM-1 */
const ripe = ctxOf([hero(0, { farm_land: field(2, 1) })]);
ok('RM-1', way(ripe) === 'town' && way(ripe, 'town') === 'farm,town', 'two ripe plots mark ' + way(ripe, 'town'));
ok('RM-1', taskMark(ripe) === '!' && /2 plots ready to harvest/.test(tasksIconHtml(ripe)), 'the Tasks icon carries "' + taskMark(ripe) + '"');
ok('RM-1', /data-tip="Places · 2 plots ready to harvest"/.test(renderLaunchers(ripe)), 'Places\' hover does not say what is ready');
for (const [what, f] of [['growing crops', field(0, 3)], ['an empty field', field(0)], ['no field', null]]) { const c = ctxOf([hero(0, { farm_land: f })]); ok('RM-1', way(c, 'town') === '' && taskMark(c) === '' && readyKey(c) === '', what + ' marks ' + way(c, 'town')); }
const stale = [hero(0, { farm_land: field(2) }), hero(1, { farm_land: field(0, 2) }, '2026-12-25T06:05:00Z')];
ok('RM-1', readyKey(ctxOf(stale)) === '' && readyKey(ctxOf([...stale].reverse())) === '', 'an older copy of the field still marks it after the harvest');

/* RM-2 */
const keys = (n, used, more = {}) => ctxOf([hero(0, { tower: tower(n, used), ...more })]);
ok('RM-2', way(keys(2, 0), 'town') === 'tower:chest,town', 'two keys mark ' + way(keys(2, 0), 'town'));
ok('RM-2', marksFor(keys(5, 1))[0].n === 2 && way(keys(2, 3), 'town') === '' && way(keys(0, 0), 'town') === '', 'a key counts past the week\'s room, or none held marks');
ok('RM-2', way(keys(2, 0, { hunt: { session_id: 's', hunt_id: 'mill_cellar', ended: false } }), 'town') === '', 'a hunting hero, who can open no chest, is told to');
ok('RM-2', way(ctxOf([hero(0, { world_boss: { due: 1 } })])) === 'hunts' && way(ctxOf([hero(0, { world_boss: { due: 0 } })])) === '', 'the World Boss\'s rewards mark ' + way(ctxOf([hero(0, { world_boss: { due: 1 } })])));
ok('RM-2', way(ctxOf([hero(0, { clan_boss: { owed: { item: 'x', qty: 1 } } })]), 'social') === 'clan,social', 'the Clan Boss\'s reward marks another way');
ok('RM-2', way(ctxOf([hero(0, { factions: factions(100) })])) === 'character' && way(ctxOf([hero(0, { factions: factions(99) })])) === '', 'an outfit piece earned marks another way, or before it is earned');
ok('RM-2', way(ctxOf([hero(0, { titles: title(0) })])) === 'character' && way(ctxOf([hero(0, { titles: title(0, 0) })])) === '', 'a free title earned marks another way, or before it is earned');
const friends = { social: { friends: { incoming: () => [{ id: 'a' }] } } }, asked = ctxOf([hero(0)], friends);
ok('RM-2', way(asked, 'social') === 'friends,social' && taskMark(asked) === '', 'a friend request marks ' + way(asked, 'social') + ' and Tasks "' + taskMark(asked) + '"');
const offered = ctxOf([hero(0)]), offer = (n) => readAnswered(offered.account, readSent(offered.account), { for_you: [], for_you_total: n, yours: [] });
offer(2);
ok('RM-2', way(offered, 'town') === 'market,town' && taskMark(offered) === '', 'a trade offer marks ' + way(offered, 'town'));
offer(0);
ok('RM-2', way(offered, 'town') === '', 'an offer answered keeps its mark');

/* RM-3 */
ok('RM-3', readyKey(ctxOf([hero(0, { titles: title(1500) })])) === '', 'a title sold for gold is marked');

/* RM-4 */
const other = ctxOf([hero(0), hero(1, { tower: tower(1) })]);
ok('RM-4', way(other, 'town') === '' && taskMark(other) === '!' && readyOf(other)[0].slot === 1, 'another hero\'s key marks ' + (way(other, 'town') || 'nothing') + ', Tasks "' + taskMark(other) + '"');

{ const went = []; openReady(Object.assign(other, { goTo: (...a) => went.push(a.join()), wm: { openTab: (...a) => went.push('here ' + a.join()), open: (w) => went.push('no tab ' + w) } }), readyOf(other)[0]);
  openReady(Object.assign(keys(2, 0), { wm: other.wm }), readyOf(keys(2, 0))[0]);
  ok('RM-4', went.join(' ') === '1,tower,chest here tower,chest', 'View on a waiting Hearth Chest opens ' + went.join(' ')); }

/* RM-5 */
const bag = hero(0, { titles: title(0), talents: null }), young = ctxOf([Object.assign(hero(0, { farm_land: field(1), path: { step: 0 } }), { record: { residue: {} } })]);
ok('RM-5', way(ctxOf([bag])) === 'character', 'a mark leaked to another icon');
ok('RM-5', readyOf(young).every((r) => renderLaunchers(young).includes('data-hs-group="town"') && r.win === 'farm'), 'a window not reached is marked');

/* RM-6 */
ok('RM-6', farmRipe(farmFieldOf(hero(0, { farm_land: field(1) }))) && !farmRipe(farmFieldOf(hero(0, { farm_land: field(0, 2) }))) && !farmRipe(null), 'the map\'s mark is not the ripe crop\'s');
ok('RM-6', Object.entries(SITE_OPENS).some(([at, o]) => at.endsWith(':' + FARM_MARK.x + ',' + FARM_MARK.y) && o.window === 'farm'), 'the mark stands on ' + JSON.stringify(FARM_MARK) + ', which opens no Farm');
for (const r of [...readyOf(ripe), ...readyOf(keys(1, 0)), ...readyOf(asked)]) ok('RM-6', !/shell\.|\{/.test(readyWords(r)), 'no words for ' + r.id);

/* ...and a picture beside it (played 2026-12-30: Daily Reward stood beside an empty square); the crops' is the crop */
for (const id of TAKEN) ok('RM-6', id === 'crops' || !!SIGN_OF[READY_GLYPH[id]] || READY_GLYPH[id] === 'uiStar', 'no picture for ' + id);

/* RM-7 */
const slotOf = (id) => ({ action: { type: 'ability', id } }), saved = (bar, steps, seen) => { const res = { showEveryWindow: { on: true, at: 1 }, ...(seen ? { ultimateSeen: seen } : {}) };
  const h = hero(0, { hunt_settings: { preset: 0, discipline: 'shield', slots: bar.map(slotOf) }, talents: { hand: 'shield', weapons: { shield: { steps } } } });
  h.record.residue = res; h.setResidue = (k, v) => { res[k] = v; return true; }; return h; };
const OLD = ['power_strike', 'challenge'], late = saved(OLD, { gatehouse: 8 }), id = (waitingUltimate(late) || {}).id;
ok('RM-7', isUltimate(id) && ABILITIES[id].tree === 'gatehouse' && readyKey(ctxOf([late])) === 'ultimate:0:1' && taskMark(ctxOf([late])) === '!', 'a saved bar without its Ultimate reads ' + id + ', ' + readyKey(ctxOf([late])));
ok('RM-7', !waitingUltimate(saved(OLD, { gatehouse: 7 })) && !waitingUltimate(saved(OLD.concat(id), { gatehouse: 8 })) && !waitingUltimate(saved(OLD, { gatehouse: 8 }, id)), 'seven Talent Points, one on the bar, or one already shown still waits');
const opensOn = openTalents(late).sel;
ok('RM-7', opensOn === 's|gatehouse|7' && readyKey(ctxOf([late])) === '' && openTalents(late).sel === null, 'Talents opens on ' + opensOn + ', then ' + readyKey(ctxOf([late])));

/* RM-8 */
const LV = (n) => ({ melee: { level: n, xp: 0 }, defense: { level: n, xp: 0 }, magic: { level: n, xp: 0 }, ranged: { level: n, xp: 0 } });
const party = (bar, n, tal = {}) => { const res = {}, set = { preset: 0, discipline: 'shield', role: 'tank', slots: Array.from({ length: 20 }, (_, i) => (bar[i] ? slotOf(bar[i]) : { empty: true })) };
  const h = hero(1, { hunt_settings: set, skills: LV(n), talents: { live: true, level: 6, auto: false, hand: 'shield', points: {}, weapons: {}, hearth: {}, ...tal } });
  h.record.residue = res; h.setResidue = (k, v) => { res[k] = v; return true; }; h.set = set; return h; };
const plus = (h) => { const s = settingsOf(h); return groupOffers(barGroups(s.slots, s.role).groups, s.slots, s.discipline, skillsOf(h)).flatMap((o) => o.add); };
const fresh = party([], 6), waits = plus(fresh), full = party(waits, 6);
ok('RM-8', waits.length > 1 && todoOf(fresh)?.id === 'ability' && todoOf(fresh).ids.join() === waits.join() && waits.every((x) => todoWords(todoOf(fresh)).includes(ABILITIES[x].n)), 'a hero with ' + waits.join() + ' to add has ' + JSON.stringify(todoOf(fresh)));
ok('RM-8', todoOf(full)?.id === 'talents' && todoOf(full).n > 0 && todoOf(full, (w) => w !== 'talents') === null, 'with them on the bar the points read ' + JSON.stringify(todoOf(full)));
const reads = (h) => { h.record.residue.showEveryWindow = { on: true, at: 1 }; const r = readyOf(ctxOf([h])).find((x) => x.id === 'talents'); return r ? [r.win, r.slot, r.n, readyWords(r)].join() : ''; };
const byItself = { auto: true, weapons: { shield: { follow: 'gatehouse', steps: { gatehouse: 1 } } } };
ok('RM-9', reads(full) === ['talents', 1, todoOf(full).n, 'Talent Points to Spend'].join() && reads(party(waits, 6, byItself)) === '', 'the points read ' + reads(full) + ', and with Auto-Allocate ' + reads(party(waits, 6, byItself)));
ok('RM-8', todoOf(party(waits, 6, byItself)) === null, 'Auto-Allocate\'s points are left to the player: ' + JSON.stringify(todoOf(party(waits, 6, byItself))));
ok('RM-8', todoOf(party(Array(20).fill('power_strike'), 6, byItself)) === null, 'a bar with no free slot is asked for one');
{ const one = party([], 6, byItself), at = {}, b = { setAttribute: (k, v) => { at[k] = v; }, getAttribute: (k) => at[k] ?? null, removeAttribute: (k) => { delete at[k]; } };
  const lit = { on: false }, paint = (cs) => patchTodo(b, cs, { doc: { querySelector: () => (lit.on ? {} : null) }, heroes: [one], account: null, on: lit.on ? hero(0, { quests: { live: true, step: 'gear', open: [], done: [] } }) : one });
  paint(one);
  ok('RM-8', b.hidden === false && at['data-win'] === 'configure-action' && at['data-slot'] === '1' && at['data-app'] === undefined && /data-app="open-hero"/.test(TODO_HTML), 'the icon leads to ' + JSON.stringify(at));
  pressTodo(b);
  ok('RM-8', draftOf(one).open === 0 && at['data-win'] === 'configure-action', 'its press stands on slot ' + draftOf(one).open);
  await new Promise((r) => setTimeout(r, 5));
  paint(one);
  ok('RM-8', b.hidden === true && todoOf(one) === null, 'its press left ' + JSON.stringify(todoOf(one)));
  one.read = party([], 30, byItself).read;
  const later = todoOf(one);
  ok('RM-8', later?.id === 'ability' && later.ids.every((x) => !waits.includes(x)), 'an ability learned after it reads ' + JSON.stringify(later));
  paint(null);
  ok('RM-8', b.hidden === true, 'another player\'s hero carries it');
  paint(one); const before = b.hidden; lit.on = true; paint(one);
  ok('RM-8', before === false && b.hidden === true, 'it stands beside a control First Steps lights'); }
/* RM-10 */
{ const node = () => { const at = {}; return { at, hidden: false, textContent: '', disabled: false, setAttribute: (k, v) => { at[k] = String(v); }, getAttribute: (k) => at[k] ?? null, removeAttribute: (k) => { delete at[k]; } }; };
  const span = node(), b = node(), el = Object.assign(node(), { querySelector: (q) => (q === 'span' ? span : b) }), root = { querySelector: () => el };
  const first = party(waits, 6, byItself), other = party([], 6, byItself), points = party(waits, 6), doc = { documentElement: { getAttribute: () => 'iron', dataset: { ui: 'iron' } } };
  const paint = (cs, all) => { patchTodoLine(root, { character: cs, peers: () => all, account: null, doc }); return el.hidden; };
  ok('RM-10', /data-app="open-hero"/.test(LINE_HTML) && paint(first, [first, other]) === false && new RegExp(waits.length + ' Abilities to Add').test(span.textContent) && b.textContent === 'Open Abilities' && b.at['data-win'] === 'configure-action', 'the report reads ' + JSON.stringify([el.hidden, span.textContent, b.textContent, b.at]));
  ok('RM-10', paint(first, [first]) === true && paint(points, [points]) === true, 'it stands with nothing to add, or for Talent Points');
  const taught = party([], 6, byItself), was = taught.read; taught.read = (k) => (k === 'quests' ? { live: true, step: 'gear', open: [], done: [] } : was(k));
  ok('RM-10', paint(taught, [taught]) === true, 'it stands while First Steps lead');
  pressTodo((paint(first, [first, other]), b)); await new Promise((r) => setTimeout(r, 5));
  ok('RM-10', paint(first, [first, other]) === true, 'its press left it standing'); }
{ let reads = 0; const at = (n) => ({ level: { xp: 0, level: n, into: 0, need: 9 } }), off = hero(2, at(6)); off.load = () => { reads += 1; };
  freshen(off); off.glance = { env: at(7) }; freshen(off); freshen(off);
  ok('RM-8', reads === 1, 'a hero off screen that gained a Level is read ' + reads + ' times'); }

console.log(fails ? 'ready-marks: ' + fails + ' red' : 'ready-marks: green');
process.exit(fails ? 1 : 0);
