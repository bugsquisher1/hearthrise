// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/upgrade-line.js — THE "EQUIP UPGRADES" LINE (Inventory and Shop).
//
// One line: what the press would put on, in words (upgrade-plan.js, from the
// server's bag, worn set, skills and Level), and the button. The press is ONE
// `equip` intent naming every slot and piece; from the press until the
// server's envelope lands, those slots and stacks carry the pending mark
// (`sc.wearing`, display only, the same mark a single Wear shows). The worn
// set and the bag change only from that envelope; a refusal changes nothing
// and says why ON THIS LINE, where the press was (intent-words.js; it sat at
// the window's foot, out of view, Tyler 2026-10-24). While the server holds
// the hero's hunt open the button is off and the line says so (gear-gate.js):
// the engine refuses every equip mid-hunt.
// A TIE OF PIECES THAT EACH BEAT THE WORN ONE (live playthrough 2026-12-15 #2: "No clear upgrade" over two weapons far better than the
// Practice Sword, and Equip upgrades left it on): the line says to choose, and each piece is its own press, ONE `equip` naming that slot
// and piece (upgrade-plan.js choicePress), the same pending mark and words as the line's own press.
// ════════════════════════════════════════════════════════════════════════
import { bagOf, equipmentOf, skillsOf, roleOf } from '../../session/item-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { tallyOf } from '../../session/tally-sections.js';
import { settingsOf } from '../../session/hunt-sections.js';
import { wornPiecesOf, freePiecesOf } from '../../session/piece-sections.js';
import { wearPiece } from '../../session/piece-intents.js';
import { pieceSeats } from '../piece-suits.js';
import { text, cls, prop, attr, rows, element } from '../../render/paint.js';
import { runIntent } from '../intent-words.js';
import { upgradePlan, upgradeWords, preferredWeight, choicePress } from '../upgrade-plan.js';
import { itemName } from './bits.js';
import { gearLockWhy, huntGear, huntPlan, GEAR_HUNT_WORDS } from '../gear-gate.js';
import { t as tx } from '../../render/player-text.js';
import { huntEquip } from '../../session/hunt-equip-intents.js';
import { whyLine } from './why-line.js';

/** THE ACCOUNT'S FREE RARES THIS HERO MAY PUT ON (blind playthrough 2026-12-13, C2-F7: a Rare Oak Staff, the worn staff's numbers and a
    Trait, was never offered): the free pieces whose Traits are sized on this hero's seat (../piece-suits.js pieceSeats, the row's own
    "Suits <name>"), so Equip upgrades never puts a tank's Rare on the archer. [] before the server has said the seat. */
export function freeFor(cs) {
  const seat = (roleOf(cs) || {}).id;
  return seat ? freePiecesOf(cs).filter((p) => pieceSeats(p).includes(seat)) : [];
}

/** THE HERO AS THE UPGRADE PICK READS IT (src/core/upgrade-pick.js): its bag, worn set, skills, Level, worn Trait pieces, the free Rares
    its seat suits (freeFor) and the weight a tie goes to, all from the server's sections. `over`: { bag, equipment } read instead
    (upgradeOf's own), with no free Rare (the company's Start wears the `equip` delta only). Shared with ../loot-for.js. */
export function wearInput(cs, over) {
  const lv = levelOf(cs), t = tallyOf(cs), s = settingsOf(cs);
  const eq = (over && over.equipment) || equipmentOf(cs) || {};
  return { bag: (over && over.bag) || bagOf(cs) || [], equipment: eq, skills: skillsOf(cs), level: lv ? lv.level : null, pieces: wornPiecesOf(cs),
    free: over ? [] : freeFor(cs), chosen: t ? t.weight : null, prefer: preferredWeight(t ? t.weight : null, eq, s ? s.role : null) };
}

/** This character's plan, from what the server sent (empty `ops` when nothing is better); a tie between armor weights
    goes to the weight the hero chose at Tamsin's (the server's tally row), else the one it wears, else its role's, and
    a worn piece moves only to the one chosen there (upgrade-plan.js weightFits), and a worn Trait piece is weighed in steps, its Traits
    and all (src/core/upgrade-pick.js pieceStepsPm). `over`: { bag, equipment } read instead of the hero's own
    (the company's Start, ../carry-on.js wearListOf: a bag pooled from the heroes going out, the gear after its own picks). */
export function upgradeOf(cs, over) {
  const plan = upgradePlan(wearInput(cs, over));
  /* IN A HUNT (Tyler 2026-12-06): only what the hunt's rules let on (gear-gate.js huntPlan); the company's Start reads a town plan */
  return over ? plan : huntPlan(cs, plan);
}

/** The line's skeleton. */
export function upgradeLineHtml() {
  return '<div class="hw-upgrade" role="group" aria-label="Equip upgrades"><p class="hw-upgrade-q"></p>'
    + '<span class="hw-upgrade-pick"></span>'
    + '<button type="button" class="hw-primary" data-hs-act="equip-upgrades">Equip upgrades</button>'
    + '<p class="hw-why hw-upgrade-why" role="status" aria-live="polite"></p></div>';
}

/**
 * Show the line (only when `on` and the plan puts something on or leaves a tie for the player), its words and the
 * button's state. A tie alone shows its words with the button off (nothing to put on; upgradeWords says why).
 * `o.locked`: the server holds the hero's session open (the button is off, the line says why: the words, gear-gate.js gearLockWhy, a hunt's
 * or the yard's; `true` reads as the hunt's); `o.msg`: the last
 * press's own words.
 */
export function patchUpgradeLine(root, plan, on, pending, o) {
  const opt = o || {};
  const line = root.querySelector('.hw-upgrade');
  const show = !!on && (plan.picks.length > 0 || (Array.isArray(plan.choices) && plan.choices.length > 0));
  cls(line, 'is-on', show);
  text(line.querySelector('.hw-upgrade-q'), show ? upgradeWords(plan) : '');
  const b = line.querySelector('[data-hs-act="equip-upgrades"]');
  prop(b, 'disabled', !!pending || !plan.picks.length || !show || !!opt.locked);
  attr(b, 'title', show ? upgradeWords(plan, Infinity, Infinity) : null);
  const lockWhy = typeof opt.locked === 'string' ? opt.locked : GEAR_HUNT_WORDS.upgrades;
  attr(b, 'data-off-why', show && opt.locked ? lockWhy : null);
  /* a tie the player settles: one press a piece; with nothing else to put on, the line's own press steps aside for them */
  const pick = show ? choicePress(plan) : null;
  prop(b, 'hidden', !!pick && !plan.picks.length);
  rows(line.querySelector('.hw-upgrade-pick'), pick ? pick.ids.map((id) => ({ slot: pick.slot, id })) : [], {
    key: (o) => o.slot + ':' + o.id,
    /* framed, never gold: neither piece is the better one (ONE BUTTON SYSTEM, shell.css) */
    build: () => element(root.ownerDocument, '<button type="button" class="hh-tool" data-hs-act="equip-choice"></button>'),
    patch: (el, o) => {
      text(el, itemName(o.id));
      attr(el, 'data-slot', o.slot);
      attr(el, 'data-id', o.id);
      prop(el, 'disabled', !!pending || !!opt.locked);
      attr(el, 'data-off-why', opt.locked ? lockWhy : null);
    },
  });
  whyLine(line.querySelector('.hw-upgrade-why'), show ? opt.msg || (opt.locked ? lockWhy : '') : '', !!opt.msg);
}

/**
 * Put the plan on: ONE `equip` intent, its slots and stacks marked until the server answers. Its words show on the
 * line (`sc.msgAt = 'upgrade'`) until it lands: a success's count moves to the window's own line (the plan is gone).
 * `account`: the signed-in account, whose link sends a hunt's press (hunt-equip-intents.js).
 */
export function equipUpgrades(cs, sc, repaint, plan, account) {
  const slots = Object.keys(plan.ops || {});
  /* a free Rare in the plan goes on by its own verb (hr_piece_wear), in town only: a hunt's plan carries none (gear-gate.js huntPlan) */
  const wear = Array.isArray(plan.wear) ? plan.wear : [];
  if ((!slots.length && !wear.length) || sc.pending) return Promise.resolve({ ok: false, error: 'busy' });
  sc.msgAt = 'upgrade';
  const locked = gearLockWhy(cs, 'upgrades');
  if (locked) { sc.msg = locked; repaint(); return Promise.resolve({ ok: false, error: 'hunt_open' }); }
  sc.wearing = { slots: slots.concat(wear.map((w) => w.slot)), items: slots.map((s) => plan.ops[s]) };
  const n = slots.length + wear.length;
  /* in a hunt ONE hr_hunt_equip (the plan is already cut to the hunt's rules: upgradeOf); the pieces go on at the seed horizon */
  const hunt = huntGear(cs);
  return runIntent(sc, repaint, async () => {
    if (hunt) { try { return await huntEquip(account, cs, Object.assign({}, plan.ops)); } finally { sc.wearing = null; } }
    try { return await wearPlan(account, cs, plan.ops, wear); } finally { sc.wearing = null; }
  }, 'Putting it on…', () => { sc.msgAt = null; return hunt ? tx('bag.hunt_goes_on') : n === 1 ? 'Equipped 1 piece' : 'Put on ' + n + ' pieces.'; }, cs);
}

/** ONE PIECE OF A TIE PUT ON (the line's choice presses): `el` names the slot and the piece; only a piece of the tie `plan` offers now
    (choicePress) is sent, as ONE `equip` through equipUpgrades. */
export function equipChoice(cs, sc, repaint, plan, el, account) {
  const pick = choicePress(plan), slot = el ? el.getAttribute('data-slot') : null, id = el ? el.getAttribute('data-id') : null;
  if (!pick || pick.slot !== slot || !pick.ids.includes(id)) return Promise.resolve({ ok: false, error: 'busy' });
  return equipUpgrades(cs, sc, repaint, { ops: { [slot]: id }, wear: [] }, account);
}

/** A TOWN PLAN PUT ON: ONE `equip` intent for its plain picks (none when it has none), then ONE hr_piece_wear a free Rare it names
    (`wear`: [{ slot, piece }]), each the server's to judge; the first refusal is the answer and stops the rest. */
export async function wearPlan(account, cs, ops, wear) {
  let r = { ok: true };
  if (ops && Object.keys(ops).length) {
    const a = await cs.edgeIntent('equip', { equip: Object.assign({}, ops) });
    if (!a || !a.ok) return a;
    r = a;
  }
  for (const w of wear || []) {
    const b = await wearPiece(account, cs, { id: w.piece }, w.slot);
    if (!b || !b.ok) return b;
    r = b;
  }
  return r;
}
