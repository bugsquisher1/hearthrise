// ════════════════════════════════════════════════════════════════════════
// src/data/town-criers.js — THE TOWN CRIERS: PEOPLE WHO CALL OUT TIPS IN LOCAL CHAT.
//
// Tyler 2026-11-11: "We need a 'town crier' who yells out tips in local chat
// periodically. Or maybe even multiple: a smith that says 'temper your gear by
// going to xyz' and the Tamsin npc that says 'click on my board to see what I
// need help with'." One row per crier. A line is keyed by a fact read from the
// server's projection (src/session/crier-facts.js): a CALL by what the hero has
// not done yet, a POINTER (Tyler 2026-12-23: "Give other pointers about the game
// that people might not realize. like a bunch of them") by the Levels it is of
// use at, so either is always a tip the player can use now. The clock, the pick and the chat line are
// src/shell/town-criers.js. A line is local and display-only: it is never
// sent to the server and no other player sees it.
//
// A crier:
//   id        the crier's id (the chat line's key)
//   name      how the chat names the speaker
//   stand     the station the crier stands at (src/data/world/stations.js id):
//             the link under a line opens that station's screen unless the
//             line says otherwise
//   everyMs   the least time between two of THIS crier's lines
//   lines     [{ id, when, from?, below?, first?, at?, win?, tab?, tabOf?, find? }]
//     id      the text row: t('criers.say_<id>') is the line, t('criers.go_<id>')
//             the link's words (src/data/text/criers.js)
//     when    the fact that makes it a tip (CRIER_FACTS): the line is said only
//             while the hero's projection holds it
//     from    the hero's Level it is said from; `below`: the Level it is no longer said at
//     first   true: it can't wait (a full bag, an open task), so it goes ahead of every other line
//     at      a station id the link opens instead of the crier's stand
//     win     a window the link opens that no station does (src/data/shell-windows.js id)
//     tab     the tab of that window the link opens on
//     tabOf   the fact's field whose value is the tab (Tamsin's open task: its ground)
//     find    the row of that window the link brings into view and rings (src/shell/goto.js seekRow: its data-hs-find)
//
// CRIER_CLOCK: firstMs after a hero is first seen standing in town, everyMs
// between any two lines, pointerMs before a pointer (they come one after another
// for as long as a hero stands in town, so they come slower), tickMs how often
// the clock looks. CRIER_FACTS names
// every fact a line may key on; tests/town-criers.mjs holds a line to them.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { BAG_NEAR_FULL_PM } from './hunt-sessions.js';
import { BLESSING } from './blessings.js';
import { BOSS_CALLS } from './boss-calls.js';
import { HUNT_INDEX } from './hunts.js';
import { TALENT_RESET } from './talent-reset.js';
import { ROAD_RULES } from './roads.js';
import { TEMPER_STEPS } from './temper.js';
import { TOWER_RULES } from './tower.js';
import { TRAINING_RULES } from './training.js';

const MIN = 60 * 1000;
const PARTY_LEVEL = HUNT_INDEX.millrace_sewer.band[0];   // the first hunting ground a party picks

export const CRIER_CLOCK = Object.freeze({ firstMs: 40 * 1000, everyMs: 2 * MIN, pointerMs: 5 * MIN, tickMs: 5 * 1000 });

/** The facts a line may key on, each read from the server's projection (src/session/crier-facts.js crierFactsOf):
 *    unhunted        the hero has never hunted (no Level XP yet)
 *    hunted          the hero has hunted: the fact every pointer keys on (POINTER)
 *    level           the hero's Level, which a line's `from` and `below` read; no line keys on it alone
 *    no_blessing     no Blessing is held
 *    bag_filling     the hero's bag holds CRIER_BAG_FULL_PM of its stacks and the account's Storage is empty (QA pass 16 B: "Bag getting full?" at 19 of 100)
 *    untempered      the hero wears a piece on a slot whose first Temper rank its Level opens, has never bought one, and holds the salts it takes
 *    no_task         no task is held on Tamsin's tally, and she paid none in the last day
 *    task_open       a task is held and not done; the fact carries { label, count, ground, hunt } for the line's words */
export const CRIER_FACTS = Object.freeze(['unhunted', 'hunted', 'level', 'no_blessing', 'bag_filling', 'untempered', 'no_task', 'task_open']);
/* The share of the bag's stacks, permille, from which a bag counts as filling: the one near-full line (hunt-sessions.js BAG_NEAR_FULL_PM). */
export const CRIER_BAG_FULL_PM = BAG_NEAR_FULL_PM;

/** The fact a pointer keys on. */
export const POINTER = 'hunted';

const line = (id, when, more) => Object.freeze(Object.assign({ id, when }, more || {}));
const tip = (id, from, more) => line(id, POINTER, Object.assign({ from }, more));
const crier = (id, name, stand, everyMs, lines) => Object.freeze({ id, name, stand, everyMs, lines: Object.freeze(lines) });

export const TOWN_CRIERS = Object.freeze([
  crier('crier', 'Town Crier', 'gatehouse', 3 * MIN, [
    line('gate', 'unhunted', { first: true }),
    line('storage', 'bag_filling', { at: 'storage', first: true }),
    line('bless_free', 'no_blessing', { below: BLESSING.freeUntilLevel, at: 'shop', tab: 'services' }),
    line('blessing', 'no_blessing', { from: BLESSING.freeUntilLevel, at: 'shop', tab: 'services' }),
    /* hunting */
    tip('away', 1),
    tip('stamina', 1, { at: 'smithy_forges' }),
    tip('slots', 1, { win: 'wiki' }),
    tip('own_food', 1, { at: 'smithy_forges' }),
    tip('bold', PARTY_LEVEL),
    tip('weakest', PARTY_LEVEL, { win: 'inventory' }),
    tip('one_home', PARTY_LEVEL, { at: 'smithy_forges' }),
    tip('after', PARTY_LEVEL),
    tip('friend', PARTY_LEVEL, { win: 'hunt-party' }),
    tip('early', 8),
    tip('familiar', 12),
    /* the hero */
    tip('swap', 2, { win: 'inventory' }),
    tip('auto_talents', ROAD_RULES.opensAt, { win: 'talents' }),
    tip('free_talents', ROAD_RULES.opensAt, { below: TALENT_RESET.freeUntilLevel, win: 'talents' }),
    /* loot and the town */
    tip('no_rare', PARTY_LEVEL),
    tip('remains', 2, { at: 'hearth' }),
    tip('fuel', PARTY_LEVEL, { at: 'hearth' }),
    tip('crops', 2, { at: 'farm' }),
    tip('from_storage', PARTY_LEVEL, { at: 'smithy_forges' }),
    tip('chests', PARTY_LEVEL, { win: 'house' }),
    tip('yard', TRAINING_RULES.minLevel, { at: 'training_yard' }),
    tip('tower', TOWER_RULES.minLevel, { win: 'tower' }),
  ]),
  /* the smith works the forges and tempers your gear slots (Temper on steps, src/data/temper.js): silent while the temper_steps switch is off */
  crier('smith', 'Garrick the Smith', 'smithy_forges', 6 * MIN, [
    line('temper', 'untempered', { at: 'shop', tab: 'services', find: 'temper' }),
    tip('defense', 1, { win: 'inventory' }),
    tip('spare', 3, { at: 'shop', tab: 'sell' }),
    tip('loot_rule', 3, { win: 'inventory' }),
    tip('carry', 12, { win: 'inventory' }),
    tip('slot_ranks', TEMPER_STEPS.firstAt, { at: 'shop', tab: 'services', find: 'temper' }),
  ]),
  crier('tamsin', 'Tamsin Reeve', 'tally', 5 * MIN, [
    line('board', 'no_task'),
    line('owe', 'task_open', { at: 'gatehouse', tabOf: 'hunt', first: true }),
    tip('weak_to', 1, { win: 'wiki' }),
    tip('shooters', PARTY_LEVEL, { at: 'gatehouse' }),
    tip('challenge', PARTY_LEVEL, { win: 'wiki' }),
    tip('call_out', PARTY_LEVEL, { at: 'gatehouse', tab: BOSS_CALLS.rat_king.from }),
    tip('menders', 24, { at: 'gatehouse' }),   // the first ground with a Warder in it: Bellstone Cut
  ]),
]);

/** Every problem with the rows, as strings (empty = valid): tests/town-criers.mjs and the shell's boot read it. */
export function validateCriers(rows = TOWN_CRIERS, stations = null) {
  const out = [];
  const ids = new Set();
  for (const c of rows) {
    if (!c.id || ids.has(c.id)) out.push('crier `' + c.id + '`: id missing or duplicated');
    ids.add(c.id);
    if (!c.name) out.push('crier `' + c.id + '`: no name');
    if (stations && !stations.has(c.stand)) out.push('crier `' + c.id + '`: stand `' + c.stand + '` is no station');
    if (!Number.isSafeInteger(c.everyMs) || c.everyMs < CRIER_CLOCK.everyMs) out.push('crier `' + c.id + '`: everyMs under the clock\'s');
    if (!c.lines.length) out.push('crier `' + c.id + '`: no lines');
    const seen = new Set();
    for (const l of c.lines) {
      if (!/^[a-z][a-z0-9_]*$/.test(l.id) || seen.has(l.id)) out.push('crier `' + c.id + '`: line id `' + l.id + '` bad or duplicated');
      seen.add(l.id);
      if (!CRIER_FACTS.includes(l.when)) out.push('crier `' + c.id + '` line `' + l.id + '`: `when` names no fact: ' + l.when);
      if (l.when === 'level') out.push('crier `' + c.id + '` line `' + l.id + '`: keys on the Level alone');
      for (const k of ['from', 'below']) if (l[k] !== undefined && !(Number.isInteger(l[k]) && l[k] > 0)) out.push('crier `' + c.id + '` line `' + l.id + '`: `' + k + '` is no Level');
      if (l.at && l.win) out.push('crier `' + c.id + '` line `' + l.id + '`: `at` and `win` both name the link\'s window');
      if (stations && l.at && !stations.has(l.at)) out.push('crier `' + c.id + '` line `' + l.id + '`: `at` is no station: ' + l.at);
    }
  }
  return out;
}
