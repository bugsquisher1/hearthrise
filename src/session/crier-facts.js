// ════════════════════════════════════════════════════════════════════════
// src/session/crier-facts.js — WHAT A HERO HAS NOT DONE YET, FOR THE TOWN CRIERS.
//
// PURE over the server's projection (CLAUDE.md §6): every fact is read from
// what the envelope holds now, never from a client counter, so a crier says
// the same thing after a reload and on another device. A fact the server has
// not said yet is false, so an unknown is never a tip. The facts a line may
// key on are named in src/data/town-criers.js CRIER_FACTS; this is the one
// place that reads them.
//   crierFactsOf(cs)   { unhunted, hunted, level, no_blessing, bag_filling, untempered, no_task, task_open }
//                      each false, true, or an object with the line's words; null until the server has said the Level
// ════════════════════════════════════════════════════════════════════════
import { levelOf } from './character-sections.js';
import { bankOf, bagOf, bagCapOf, blessingsOf, temperStepsOf } from './item-sections.js';
import { CRIER_BAG_FULL_PM } from '../data/town-criers.js';
import { tallyOf } from './tally-sections.js';
import { tallyTask } from '../data/tally-tasks.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { groundOfHunt } from '../data/hunt-grounds.js';

const heldOf = (rows, id) => ((rows || []).find((r) => r.id === id) || { qty: 0 }).qty;

/** The facts for `cs`, or null while the server has not said its Level. */
export function crierFactsOf(cs) {
  const lv = levelOf(cs);
  if (!lv) return null;
  const bank = bankOf(cs);
  const bag = bagOf(cs), cap = bagCapOf(cs);
  const bless = blessingsOf(cs);
  const temper = temperStepsOf(cs);
  const tally = tallyOf(cs);
  const open = tally ? tally.held.find((h) => !h.done) || null : null;
  const task = open ? tallyTask(open.task) : null;
  const ground = open && HUNT_INDEX[open.hunt] ? HUNT_INDEX[open.hunt].name : null;
  return {
    unhunted: lv.xp === 0,
    hunted: lv.xp > 0,
    level: lv.level,
    no_blessing: !!bless && !bless.tiers.some((t) => t.held),
    /* an empty Storage while the bag holds CRIER_BAG_FULL_PM of its stacks (the server's bank_cap): never at 19 of 100 (QA pass 16 B) */
    bag_filling: !!bank && bank.length === 0 && !!bag && !!cap && bag.length * 1000 >= cap * CRIER_BAG_FULL_PM,
    /* a worn piece on a slot whose first Temper rank this hero's Level opens and has never bought (the server's temper_steps; dark: false), and the
       salts its price names in the bag or Storage: he called heroes with none, whose salts take Smithing 21 (new-player test 2026-12-22) */
    untempered: !!temper && Object.values(temper).some((r) => r.itemLevel !== null && r.rank === 0 && r.cap > 0 && !!r.quote && !!r.quote.kit
      && heldOf(bag, r.quote.kit) + heldOf(bank, r.quote.kit) >= r.quote.kits),
    no_task: !!tally && tally.held.length === 0 && tally.recent.length === 0,   // once she has paid this hero she calls no one to a board it knows (QA pass 13)
    /* ...and never to a ground this hero's Level has shut (Mill Cellar after the Gnawler) */
    task_open: open && task && ground && !((groundOfHunt(open.hunt) || {}).endsAtLevel <= lv.level) ? { label: task.label, count: open.target - open.kills, ground, hunt: open.hunt } : false,
  };
}
