#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/pair-picks.mjs — ONE OF A PAIR ON THE ACTION BAR (the late abilities, owner's yes 2026-12-23; src/data/abilities.js `pair`).
//
// The hunt plays the first of a pair (tests/hunt-core/late-abilities.mjs, one-of-a-pair). These are the screens' half: what a pick saves, what a
// bar that holds both says, and what no screen adds by itself.
//
//   PP-1  Configure Action's Save puts the pick in the slot the player opened and takes the other of its pair off the bar, in ONE intent
//   PP-2  hosted by Loadouts, the copy follows each pick: the other goes, comes back when the pick changes, and Cancel puts all of it back
//   PP-3  a bar that holds both (an old loadout) says so on the second: never used, exclusive with the first; not while the first is off
//   PP-4  an empty cell never offers the other of a pair on the bar; one still locked stands as locked
//   PP-5  Add to Bar never adds it beside the other: with nothing else to add it opens Loadouts and sends nothing
//   PP-6  the facts say it: Exclusive With, and Replaces while the other stands in another slot
//   PP-7  a slot cools with the later cast of the two, so the one just picked in a hunt never reads ready while the other still cools
//   PP-8  Press On's slot stops cooling when the monster this hero's Press On struck last falls, to anyone, and at no other monster's fall
//   PP-9  an Ultimate: it takes both the ability it blocks and another Ultimate off the bar, is drawn first wherever its slot stands, with no place in
//         the order the player sets, and what it blocks says so even when it comes first on the bar
//
//   node tests/pair-picks.mjs            the rules
//   node tests/pair-picks.mjs --mutate   every planted defect must turn a rule RED
// ci-step: client-guards | One of a pair on the Action Bar - what a pick saves and what no screen adds
// ci-run: node tests/pair-picks.mjs
// ci-run: node tools/mutant-gate.mjs node tests/pair-picks.mjs --mutate
// mutant-anchors: src/shell/bar-draft.js src/shell/action-facts.js src/shell/bar-groups.js src/shell/bar-assign.js src/shell/windows/action-iron/facts.js
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { swordAlone } from './hunt-core/fixtures/h4.js';

const spell = (id, over) => ({ action: { type: 'ability', id }, conditions: [], join: 'and', usable: true, ...over });
const skills = (n) => Object.fromEntries(['magic', 'ranged', 'melee', 'defense'].map((k) => [k, { xp: 0, level: n }]));
/* a hero as the screens read it: the server's settings, and the intents it was asked to send */
const heroOf = (slots, level) => {
  const out = [], e = { hunt_settings: { preset: 0, presets: [], discipline: 'destruction', role: 'mage', slots, store: [] }, skills: skills(level) };
  return { read: (k) => e[k], setHuntOptions: async (_, o) => { out.push(o.slots); return { ok: true }; }, out };
};
const say = (bar) => bar.slice(0, 5).map((w) => (w && w.action ? w.action.id : '-')).join(' ');

/** Every rule over the src at `base`. */
async function pure(base) {
  const fails = [], ok = (rule, yes, why) => { if (!yes) fails.push(rule + ' ' + why); };
  const imp = (p) => import(pathToFileURL(join(base, p)).href + sourceQuery(base));
  const BD = await imp('src/shell/bar-draft.js'), AF = await imp('src/shell/action-facts.js'), BG = await imp('src/shell/bar-groups.js'), BA = await imp('src/shell/bar-assign.js');
  const F = await imp('src/shell/windows/action-iron/facts.js'), { pairedWith } = await imp('src/data/abilities.js');
  const pick = (cs, id) => { BD.draftOf(cs).draft = spell(id); };

  /* PP-1 */
  const own = heroOf([spell('fireball'), spell('frost_lance'), { empty: true }], 60);
  BD.openSlot(own, 3, 'spells'); pick(own, 'hailfall'); BD.saveOpen(own, () => {});
  await new Promise((r) => setTimeout(r, 0));
  ok('PP-1', own.out.length === 1 && say(own.out[0]) === '- frost_lance - hailfall -', 'Hailfall picked in slot 4 beside a Fireball sent ' + own.out.length + ' intent(s): ' + (own.out[0] ? say(own.out[0]) : 'nothing'));
  const same = heroOf([spell('fireball'), spell('frost_lance')], 60);
  BD.openSlot(same, 0, 'spells'); pick(same, 'hailfall'); BD.saveOpen(same, () => {});
  await new Promise((r) => setTimeout(r, 0));
  ok('PP-1', same.out.length === 1 && say(same.out[0]) === 'hailfall frost_lance - - -', 'Hailfall picked in Fireball\'s own slot sent ' + (same.out[0] ? say(same.out[0]) : 'nothing'));

  /* PP-2 */
  const copy = [spell('fireball'), spell('frost_lance'), null, null, null], saved = [];
  const host = { bar: () => copy.map((w) => (w ? JSON.parse(JSON.stringify(w)) : null)), set: () => null, write: (i, w) => { copy[i] = w; }, move: () => {}, after: () => {}, save: () => saved.push(say(copy)) };
  const cs = heroOf([], 60), step = (id) => { pick(cs, id); BD.keepInHost(cs); return say(copy); };
  BD.openSlotIn(cs, 3, host, 'spells');
  const walk = [step('hailfall'), step('ember_dart'), step('ember_bed')];
  ok('PP-2', walk.join(' | ') === '- frost_lance - hailfall - | fireball - - ember_dart - | fireball frost_lance - ember_bed -', 'the loadout\'s copy reads ' + walk.join(' | '));
  step('hailfall'); BD.cancelOpen(cs);
  ok('PP-2', say(copy) === 'fireball frost_lance - - -', 'Cancel leaves the loadout at ' + say(copy));
  BD.openSlotIn(cs, 3, host, 'spells'); step('hailfall'); BD.saveOpen(cs, () => {});
  ok('PP-2', saved.join() === '- frost_lance - hailfall -', 'Save from Loadouts saves ' + saved);

  /* PP-3 */
  const both = AF.conflictsOf([spell('fireball'), spell('frost_lance'), spell('hailfall')]), off = AF.conflictsOf([spell('fireball', { enabled: false }), spell('hailfall')]);
  ok('PP-3', both.size === 1 && both.get(2) && both.get(2).by === 0 && both.get(2).pair === true && /Exclusive with Fireball/.test(both.get(2).why), 'a bar with both says ' + JSON.stringify([...both]));
  ok('PP-3', !off.size, 'with Fireball off, Hailfall is still said never to be used: ' + JSON.stringify([...off]));

  /* PP-4 */
  const bar = [spell('fireball'), spell('frost_lance'), spell('hoarfrost'), spell('arcane_barrier')].map((s) => ({ ...s, action: { ...s.action } }));
  const offers = (n) => BG.groupOffers(BG.barGroups(bar, 'mage').groups, bar, 'destruction', skills(n)).flatMap((o) => [...o.add.map((id) => '+' + id), ...o.later.map((x) => x.id + x.level)]).sort().join(' ');
  ok('PP-4', offers(60) === '', 'at Magic 60 the free cells offer ' + offers(60));
  ok('PP-4', offers(30) === 'ember_bed50 hailfall35 hush60', 'at Magic 30 they say ' + offers(30));
  const part = [spell('fireball')];
  ok('PP-4', BG.groupOffers(BG.barGroups(part, 'mage').groups, part, 'destruction', skills(30)).some((o) => o.add.includes('ember_dart')), 'with Frost Lance off the bar, Ember Dart is not offered');

  /* PP-5 */
  let opened = 0;
  const full = heroOf([spell('fireball'), spell('frost_lance')], 60), r5 = await BA.addMovesOrOpen(full, ['hailfall'], () => { opened++; });
  ok('PP-5', opened === 1 && !full.out.length && r5.ok, 'Add to Bar on Hailfall beside a Fireball opened Loadouts ' + opened + ' times and sent ' + full.out.length + ' intent(s)');
  await BA.addMovesOrOpen(full, ['hailfall', 'hush'], () => { opened++; });
  ok('PP-5', opened === 1 && full.out.length === 1 && say(full.out[0]) === 'fireball frost_lance hush - -', 'with Hush beside it, it sent ' + (full.out[0] ? say(full.out[0]) : 'nothing'));

  /* PP-6 */
  const facts = (id, wires, open, set = { discipline: 'destruction', role: 'mage' }) => {
    const q = { actionOf: (x) => x.action, facts: { bag: [], store: [], skills: skills(60), set }, alone: false, shares: '', quietOf: () => [],
      rivalOf: (x) => ({ rival: pairedWith(x) ? AF.actionName({ type: 'ability', id: pairedWith(x) }) : '', replaces: BD.rivalSlots(wires, open, { type: 'ability', id: x }).length > 0 }) };
    return F.factsHtml(q, { kind: 'spells', name: id, action: { type: 'ability', id } }, false).html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  };
  const on = facts('hailfall', [spell('fireball'), null], 1), swap = facts('hailfall', [spell('fireball'), null], 0), hush = facts('hush', [], 0), slip = facts('slip_away', [], 0), barb = facts('barbed_arrow', [], 0);
  ok('PP-6', /Replaces Fireball/.test(on) && /5×5 Area/.test(on), 'Hailfall with Fireball in another slot reads ' + on);
  ok('PP-6', /Exclusive With Fireball/.test(swap) && !/Replaces/.test(swap), 'Hailfall in Fireball\'s own slot reads ' + swap);
  ok('PP-6', /Applies Silenced, 6s Prevents Enemy Abilities/.test(hush) && !/Damage \d/.test(hush), 'Hush reads ' + hush);
  ok('PP-6', /Damage Taken −\d+% for 6s Enemies Attack Other Heroes, 6s/.test(slip), 'Slip Away reads ' + slip);
  const blade = (id, d) => facts(id, [], 0, { discipline: d, role: 'melee_dps' });
  ok('PP-6', /Blades Sent|Applies/.test(blade('stuck_fast', 'spirit_blades')), 'Stuck Fast reads ' + blade('stuck_fast', 'spirit_blades'));
  ok('PP-6', /Damage Taken −50% for 3 Hits or 10s/.test(blade('closed_circle', 'spirit_blades')), 'Closed Circle reads ' + blade('closed_circle', 'spirit_blades'));
  ok('PP-6', /Applies Deep Wound, 10s Damage per Second \d+% of Basic Attack Stacks 1 per Hit, up to 6/.test(blade('butchers_cut', 'dual_axe')), 'Butcher’s Cut reads ' + blade('butchers_cut', 'dual_axe'));
  ok('PP-6', /Next Harrow or Windrow \+50% Damage Duration 15s Health Cost 10% of Max Health/.test(blade('red_wager', 'dual_axe')), 'Red Wager reads ' + blade('red_wager', 'dual_axe'));
  ok('PP-6', /Next Sunder Armor \+30% Damage Per Hit Taken \+30%, up to \+150% Duration 10s/.test(blade('grudge', 'club')), 'Grudge reads ' + blade('grudge', 'club'));
  ok('PP-6', /Attack Speed \+100% for 6s Damage Taken \+\d+% for 6s/.test(blade('dug_in', 'crossbow')), 'Dug In reads ' + blade('dug_in', 'crossbow'));
  ok('PP-6', /Caltrops 8s Damage per Second \d+% of Basic Attack Enemy Damage −\d+%/.test(blade('caltrops', 'crossbow')), 'Caltrops reads ' + blade('caltrops', 'crossbow'));
  ok('PP-6', /Applies Poison, 8s Damage per Second \d+% of Basic Attack/.test(blade('limepot', 'crossbow')), 'Limepot reads ' + blade('limepot', 'crossbow'));
  const wall = (id) => facts(id, [], 0, { discipline: 'shield', role: 'tank' }), staff = (id) => facts(id, [], 0, { discipline: 'restoration', role: 'healer' });
  ok('PP-6', /Applies Weakened, 6s Enemy Damage −10%/.test(wall('shield_bash')), 'Shield Bash reads ' + wall('shield_bash'));
  ok('PP-6', /Damage to Attackers \d+% of Basic Attack Duration 8s/.test(wall('bristle')), 'Bristle reads ' + wall('bristle'));
  ok('PP-6', /Damage to Attackers \d+% of Basic Attack/.test(staff('thorn_ward')), 'Thorn Ward reads ' + staff('thorn_ward'));
  ok('PP-6', /over 8s/.test(staff('slow_water')), 'Slow Water reads ' + staff('slow_water'));
  ok('PP-6', /Damage Taken −35% for 5s/.test(staff('held_breath')), 'Held Breath reads ' + staff('held_breath'));
  ok('PP-6', /Nettles 8s Damage per Second \d+% of Basic Attack/.test(staff('nettle_field')), 'Nettle Field reads ' + staff('nettle_field'));
  ok('PP-6', /Applies Barbed, 8s Damage per Second \d+% of Basic Attack Ignores Armor Yes/.test(barb), 'Barbed Arrow reads ' + barb);

  /* PP-7 */
  const at = new Map([['fireball', 5000]]), was = AF.lastCast('hailfall', at);
  at.set('hailfall', 9000);
  ok('PP-7', was.join() === 'fireball,5000' && AF.lastCast('hailfall', at).join() === 'hailfall,9000' && AF.lastCast('fireball', at).join() === 'hailfall,9000' && AF.lastCast('frost_lance', at)[1] === undefined, 'Hailfall in Fireball\'s place cools with ' + was);

  /* PP-8: Press On is the one ability that is ready again on a kill, and it is archived with the sword used alone, so it is read on the copy that opens it */
  const AO = await swordAlone({ root: base }, (root) => import(pathToFileURL(join(root, 'src/shell/action-facts.js')).href + sourceQuery(base)));
  const w = { at: new Map(), struck: new Map() }, tell = (ev, ms) => AO.noteCast(w, ev, 7, () => ms), cooling = () => w.at.has('press_on');
  tell({ type: 'cast', u: 7, ability: 'press_on' }, 1000); tell({ type: 'dmg', u: 7, t: 40, ability: 'press_on', amount: 9 }, 1000);
  tell({ type: 'dmg', u: 8, t: 41, ability: 'press_on', amount: 9 }, 1100); tell({ type: 'cast', u: 7, ability: 'lunge' }, 1200); tell({ type: 'eat', u: 7 }, 1300);
  tell({ type: 'kill', u: 8, t: 41 }, 1400);
  ok('PP-8', cooling() && w.at.get('press_on') === 1000 && w.at.get('supply') === 1300, 'another monster fell and the clocks read ' + JSON.stringify([...w.at]));
  tell({ type: 'kill', u: 8, t: 40 }, 1500);
  ok('PP-8', !cooling() && w.at.get('lunge') === 1200, 'the struck monster fell and the clocks read ' + JSON.stringify([...w.at]));

  /* PP-9 */
  const club = [spell('cleave'), spell('turning_cut'), spell('topple')], big = BD.withPick(club, 0, spell('hammerfall'));
  ok('PP-9', say(big) === 'hammerfall - -', 'Hammerfall picked over a Turning Cut and a Topple leaves ' + say(big));
  const drawn = BG.barGroups(club, 'melee_dps');
  ok('PP-9', drawn.groups[0].at[0] === 2 && !drawn.rank.has(2) && drawn.rank.get(0) === 1 && drawn.rank.get(1) === 2, 'with Topple in slot 3 the bar draws ' + JSON.stringify([drawn.groups[0].at, [...drawn.rank]]));
  const late = AF.conflictsOf(club), said = late.get(1);
  ok('PP-9', late.size === 1 && said && said.by === 2 && /Topple/.test(said.why), 'the ability Topple blocks says ' + JSON.stringify([...late]));
  return fails;
}

const MUTANTS = [
  ['PP-1 a Save leaves both on the bar', 'src/shell/bar-draft.js', '  for (const k of gone) out[k] = null;\n', ''],
  ['PP-2 a loadout keeps both', 'src/shell/bar-draft.js', '  for (const o of s.out) h.write(o.i, null);\n', ''],
  ['PP-2 the one a pick took out never comes back', 'src/shell/bar-draft.js', '  for (const o of s.out) h.write(o.i, o.slot);\n', ''],
  ['PP-3 a bar with both says nothing', 'src/shell/action-facts.js', '      if (a && j !== big && rivals(a, b)) {', '      if (false) {'],
  ['PP-3 the first counts while it is off', 'src/shell/action-facts.js', "const rivals = (a, b) => a.enabled !== false && ", 'const rivals = (a, b) => '],
  ['PP-4 a cell offers the other of a pair', 'src/shell/bar-groups.js', 'else if (!rivalsOf(r.id).some((o) => held.has(o))) o.add.push(r.id);', 'else o.add.push(r.id);'],
  ['PP-5 Add to Bar adds it beside the other', 'src/shell/bar-assign.js', 'held.has(o) || todo.slice', 'todo.slice'],
  ['PP-7 the one just picked reads ready', 'src/shell/action-facts.js', 'return Number.isFinite(its) && !(last[1] >= its) ? [other, its] : last; }, [id,', 'return last; }, [id,'],
  ['PP-8 Press On cools on after the monster it struck falls', 'src/shell/action-facts.js', "if (ev.type === 'kill') { for", "if (ev.type === 'kill') { if (false) for"],
  ['PP-8 any fall readies Press On', 'src/shell/action-facts.js', 'if (t === ev.t) { w.struck', 'if (t) { w.struck'],
  ['PP-9 two Ultimates stay on a bar', 'src/shell/bar-draft.js', '  for (const k of gone) out[k] = null;\n', '  if (gone.length) out[gone[0]] = null;\n'],
  ['PP-9 an Ultimate is drawn where its slot stands', 'src/shell/bar-groups.js', 'if (isUltimate(sl.action.id)) { first.push(i); return; }', ''],
  ['PP-9 an Ultimate reads as blocked by what it blocks', 'src/shell/action-facts.js', 'a && j !== big && rivals', 'a && rivals'],
  ['PP-6 the facts never name the pair', 'src/shell/windows/action-iron/facts.js', '(p.rival && !p.replaces ? row(', '(false ? row('],
];

const mutate = process.argv.includes('--mutate');
process.exitCode = await runPureGuard({ guard: 'tests/pair-picks.mjs', green: 'a pick takes the other of its pair off the bar, and no screen adds both', pure, mutants: MUTANTS, mutate });
