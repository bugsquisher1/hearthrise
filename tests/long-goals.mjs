#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/long-goals.mjs — PAST THE QUESTS A HERO STILL HAS SOMETHING TO WORK TOWARD, COUNTED BY THE SERVER (live data 2026-12-31: the quests end at Level 18).
//
//   node tests/long-goals.mjs             the guard
//   node tests/long-goals.mjs --selftest  each planted fault must go red
//
//   LG-1  from Level 10 to the last tier of equipment a hero always has a goal that a Level reaches, and each is still ahead of it
//   LG-2  every count is the server's own: Talent Points, kills, title kills, the Tower's best floor; a section it did not send gives no goal
//   LG-3  a title with its kills done leads once the purse has its price, never before; one the hero holds is no goal, nor is a win in a hall
//   LG-4  the Tower goal is the next landing that still pays the account, with its gold, then the next that gives a key
//   LG-8  a floor an open quest asks for is not a goal as well, and is one again when the quest is done or asks for another floor
//   LG-5  a goal leads to a window the player has, and its View names one the shell knows
//   LG-6  the Quests window lists them with every quest paid (the section gone) and never during First Steps; its Menu row stays
//   LG-7  the lines are in all three languages with the same {tokens}
// ci-step: client-guards | Longer goals - past the quests a hero sees what it works toward, in the server's numbers
// ci-run: node tests/long-goals.mjs
// ci-run: node tools/mutant-gate.mjs node tests/long-goals.mjs --selftest
// mutant-anchors: none — every plant is a changed function in memory
// ════════════════════════════════════════════════════════════════════════
import { goalsOf as real, goalCount, KINDS } from '../src/shell/long-goals.js';
import { renderQuests } from '../src/shell/windows/quests.js';
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';
import { MATERIAL_TIERS } from '../src/data/gear-tiers.js';
import { TOWER_FIRST_GOLD } from '../src/data/tower.js';
import { FIRST_STEPS, QUESTS } from '../src/data/quests.js';
import { rowOffered } from '../src/shell/launcher.js';
import { QUESTS_TEXT as en } from '../src/data/text/quests.js';
import { QUESTS as pt } from '../src/data/text/pt-BR/quests.js';
import { QUESTS as pl } from '../src/data/text/pl-PL/quests.js';

const WINDOWS = new Set(SHELL_WINDOWS.map((w) => w.id));
const held = (n) => ({ bag: n, storage: 0, ring: 0 });
const tower = (best, paid) => ({ hunt: 'the_burning_tower', rules: { room_size: 5, landing_every: 10, floor_limit_ms: 1, landing_limit_ms: 1, floor_top: 300 }, best_floor: best, first_paid: paid, checkpoints: [0],
  chest: { on: true, per_call: 10, cinders: held(0), families: [], keys: [{ key: 'bronze', item: 'bronze_key', name: 'Bronze Key', from: 40, family: 'tower', held: held(0), base_pm: 1, chance_ppm: 1, stokes: [], inside: {}, ready: true, outfits: [], signatures: [] }] } });
const title = (id, have, kills, price, isHeld = false) => ({ id, words: 'the ' + id, have, kills, price, held: isHeld, worn: false });
const TITLES = [title('ratcatcher', 2600, 2500, 1500), title('wolfer', 1000, 5000, 3000), title('grate_thief', 0, 1, 0)];
const talents = (n) => ({ live: true, level: 40, auto: false, hand: 'shield', points: {}, weapons: { shield: { follow: 'gatehouse', steps: { gatehouse: n } } }, hearth: {} });
const hero = (level, sec = {}) => { const s = { level: { xp: 1, level, into: 0, need: 9 }, state: { gold: 5000 }, ...sec }; return { slot: 0, status: 'open', record: { residue: {} }, read: (k) => s[k] ?? null }; };
const LOG = { kills: { 0: { culvert_bat: 100, drain_rat: 7464 } }, items: new Set(), finds: null };
const HUNT = { session_id: '00000000-0000-4000-8000-000000000001', hunt_id: 'millrace_sewer', ended: true };
const by = (list) => Object.fromEntries(list.map((g) => [g.id, g]));
const tokens = (v) => [...JSON.stringify(v).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();

function run(goalsOf) {
  const bad = [], ok = (id, yes, words) => { if (!yes) bad.push(id + ' ' + words); };
  const top = MATERIAL_TIERS[MATERIAL_TIERS.length - 1].level;
  for (let L = 10; L < top; L++) {
    const g = by(goalsOf(hero(L)));
    ok('LG-1', g.gear && g.gear.need > L && (!g.ground || g.ground.need > L), 'at Level ' + L + ': ' + JSON.stringify([g.gear?.need, g.ground?.need]));
  }
  const at47 = by(goalsOf(hero(47))).gear, reads = at47 ? goalCount(at47) : 'nothing';
  ok('LG-1', reads === 'Level 47 / 50', 'the next equipment at Level 47 reads ' + reads);

  const full = by(goalsOf(hero(40, { talents: talents(5), titles: { rows: TITLES, slayer: true }, tower: tower(41, 40), hunt: HUNT }), { log: LOG, shelf: [4, 9] }));
  ok('LG-2', KINDS.every((k) => full[k]), 'missing: ' + KINDS.filter((k) => !full[k]).join());
  ok('LG-2', full.ultimate?.have === 5 && full.ultimate?.need === 8, 'five Talent Points read ' + full.ultimate?.have + ' of ' + full.ultimate?.need);
  ok('LG-2', full.rank?.have === 7464 && full.rank?.need === 10000, 'a rat felled 7,464 times reads ' + JSON.stringify(full.rank));
  { const slain = by(goalsOf(hero(40, { titles: { rows: [], slayer: true }, hunt: HUNT }), { log: LOG })).title;
    ok('LG-2', slain?.need === 10000 && slain.have === 100, 'the creature of the rank stands for the title too: ' + JSON.stringify(slain)); }
  ok('LG-2', full.found?.have === 4 && full.found?.need === 9, 'the Collection reads ' + JSON.stringify(full.found));
  ok('LG-2', goalsOf(hero(40)).every((g) => g.by === 'level') && !goalsOf(null).length && !goalsOf({ slot: 0, record: {}, read: () => null }).length, 'a goal stands on a section the server did not send');
  ok('LG-2', !by(goalsOf(hero(40, { talents: talents(8) }))).ultimate, 'an Ultimate Ability learned is still a goal');

  const titleOf = (purse, rows) => by(goalsOf(hero(40, { state: { gold: purse }, titles: { rows, slayer: false } }))).title;
  ok('LG-3', titleOf(1500, TITLES)?.need === 2500 && titleOf(1499, TITLES)?.need === 5000, 'Ratcatcher with and without its gold: ' + titleOf(1500, TITLES)?.name + ', ' + titleOf(1499, TITLES)?.name);
  ok('LG-3', titleOf(9e6, [title('ratcatcher', 2600, 2500, 1500, true), TITLES[2]]) === undefined, 'a title held, or a hall\'s one win, is a goal');

  const climb = (best, paid) => by(goalsOf(hero(40, { tower: tower(best, paid) }))).tower;
  ok('LG-4', climb(41, 40)?.need === 50 && climb(41, 40).more.includes('20,000 gp') && climb(41, 40).have === 41, 'Floor 41 with 40 paid leads to ' + JSON.stringify(climb(41, 40)));
  ok('LG-4', climb(12, 60)?.need === 70, 'a landing the account was paid for is offered again: ' + climb(12, 60)?.need);
  ok('LG-4', climb(104, TOWER_FIRST_GOLD.at(-1).landing)?.need === 110, 'past the last gold it leads to ' + climb(104, 100)?.need);

  const beside = (best, open) => by(goalsOf(hero(40, { tower: tower(best, best - best % 10), quests: { claimed: [], open } }))).tower;
  ok('LG-8', !beside(3, [{ id: 'floors', done: false, gives: [] }]), 'the Floor 10 quest and a Floor 10 goal stand in one window');
  ok('LG-8', beside(3, [])?.need === 10 && beside(12, [{ id: 'floors', done: true, gives: [] }])?.need === 20 && beside(12, [{ id: 'floors', done: false, gives: [] }])?.need === 20, 'the Tower goal is gone with no quest for its floor');

  ok('LG-5', Object.values(full).every((g) => WINDOWS.has(g.to.win)), 'no such window: ' + Object.values(full).map((g) => g.to.win).join());
  ok('LG-5', !by(goalsOf(hero(40, { tower: tower(41, 40) }), { shown: (id) => id !== 'tower' })).tower, 'a goal leads to a window that is not there yet');
  return bad;
}

/* the window itself */
function windowSays(sec) {
  const cs = hero(40, sec), box = { innerHTML: '' }, line = { textContent: '' }, body = { isConnected: true, querySelector: (q) => (q === '.hq-list' ? box : line) };
  renderQuests.patch(body, { character: cs, peers: () => [cs], account: null, glyphs: {}, doc: { documentElement: { dataset: {}, getAttribute: () => null } } });
  return box.innerHTML;
}
function rest() {
  const bad = [], ok = (id, yes, words) => { if (!yes) bad.push(id + ' ' + words); };
  ok('LG-6', windowSays({ quests: null }).includes('hq-goal'), 'with every quest paid the window is empty');
  ok('LG-6', windowSays({ quests: { claimed: QUESTS.map((q) => q.id), open: [] } }).includes('hq-goal'), 'with no quest open it lists no goal');
  ok('LG-6', !windowSays({ quests: { claimed: [], open: [{ id: FIRST_STEPS[0].id, done: false, gives: [] }] } }).includes('hq-goal'), 'First Steps shares the window with longer goals');
  ok('LG-6', rowOffered(SHELL_WINDOWS.find((w) => w.id === 'quests'), hero(40)), 'the Menu loses Quests once they are all paid');
  for (const k of Object.keys(en).filter((x) => /^(goal|goals|all_goals|rank|reward)(_|$)/.test(x))) ok('LG-7', pt[k] && pl[k] && tokens(pt[k]) === tokens(en[k]) && tokens(pl[k]) === tokens(en[k]), k + ' differs between the languages');
  return bad;
}

if (process.argv.includes('--selftest')) {
  const PLANTS = [
    ['LG-1', 'a tier already worn', (cs, o) => real(cs, o).map((g) => (g.id === 'gear' ? { ...g, need: 10 } : g))],
    ['LG-1', 'no tier at all', (cs, o) => real(cs, o).filter((g) => g.id !== 'gear')],
    ['LG-2', 'a count worked out here', (cs, o) => real(cs, o).map((g) => (g.id === 'rank' ? { ...g, have: g.have + 1 } : g))],
    ['LG-3', 'a title the purse can\'t pay', (cs, o) => real(cs && { ...cs, read: (k) => (k === 'state' ? { gold: 9e6 } : cs.read(k)) }, o)],
    ['LG-4', 'the hero\'s own floor for the account\'s', (cs, o) => real(cs && { ...cs, read: (k) => (k === 'tower' && cs.read(k) ? { ...cs.read(k), first_paid: undefined } : cs.read(k)) }, o)],
    ['LG-8', 'the quests unread', (cs, o) => real(cs && { ...cs, read: (k) => (k === 'quests' ? null : cs.read(k)) }, o)],
    ['LG-5', 'every window open', (cs, o) => real(cs, { ...o, shown: undefined })],
  ];
  const deaf = PLANTS.filter(([id, , f]) => !run(f).some((b) => b.startsWith(id)));
  for (const [id, name] of deaf) console.log('  ✗ ' + id + ' stays green with ' + name);
  console.log(deaf.length ? 'long-goals --selftest: ' + deaf.length + ' plants not caught' : 'long-goals --selftest: every plant caught (' + PLANTS.length + ')');
  process.exit(deaf.length ? 1 : 0);
}
const bad = [...run(real), ...rest()];
for (const b of bad) console.log('  ✗ ' + b);
console.log(bad.length ? 'long-goals: ' + bad.length + ' red' : 'long-goals: green');
process.exit(bad.length ? 1 : 0);
