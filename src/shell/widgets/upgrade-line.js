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
// the window's foot, out of view, Tyler 2026-10-24). In a hunt the plan
// is cut to the hunt's rules, a Rare's too (gear-gate.js huntPlan); at the Training
// Yard the button is off and the line says so.
// ════════════════════════════════════════════════════════════════════════
import { bagCapOf, bagOf, equipmentOf, skillsOf, roleOf, rulesOf } from '../../session/item-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { settingsOf } from '../../session/hunt-sections.js';
import { wornPiecesOf, freePiecesOf } from '../../session/piece-sections.js';
import { wearPiece } from '../../session/piece-intents.js';
import { expandItemSlot } from '../../data/gathering.js';
import { ITEMS } from '../../data/items.js';
import { traitCovered } from '../../render/source-names.js';
import { partyOf, traitPlays } from '../trait-plays.js';
import { heroFacts, itemOf, verdictFor } from '../item-verdicts.js';
import { anyoneWears, pieceSeats, wearsWeight, wields } from '../piece-suits.js';
import { text, cls, prop, attr } from '../../render/paint.js';
import { runIntent } from '../intent-words.js';
import { upgradePlan, upgradeWords, preferredWeight, dressWeight } from '../upgrade-plan.js';
import { huntGear, huntPlan } from '../gear-gate.js';
import { t } from '../../render/player-text.js';
import { huntEquip } from '../../session/hunt-equip-intents.js';
import { whyLine } from './why-line.js';
import { lateImport } from '../../utils/late-import.js';

/* asked for by a full bag alone; not a literal import(), as ../watch-doors.js says */
const ROOM_URL = new URL('../wear-room.js', import.meta.url).href + new URL(import.meta.url).search;

/** THE ACCOUNT'S FREE RARES THIS HERO MAY PUT ON (blind playthrough 2026-12-13, C2-F7: a Rare Oak Staff, the worn staff's numbers and a
    Trait, was never offered): the free pieces whose Traits are sized on this hero's seat (../piece-suits.js pieceSeats, the row's own
    "Suits <name>"), so Equip upgrades never puts a tank's Rare on the archer; and a weapon of the kind it wields, armor of its role's
    weight, or a jewel or a cape, with another seat's Trait, as its base alone, the Trait no gain. [] before the server has said the seat.
    A TRAIT THAT CAN DO NOTHING HERE IS NO GAIN EITHER, as Item Details says (a player's report, 2027-01-01: a hammer hero's arrow on gloves for bleeds and
    pulls, a tank's on a shield whose Trait its ring already gives): one nothing sets off (trait-plays.js), or one a piece that stays on leaves nothing to do (source-names.js traitCovered).
    ONLY A CLEAR UPGRADE (Tyler, 2027-01-01, in place of 2026-12-27's "a free Rare goes on for its Trait though a number falls"): one Item Details calls an Upgrade. A Trade-off,
    a tank's Coppercap Shield for 6 Defense and 17 Item Levels, is the player's to put on by hand. One rule: item-verdicts.js verdictFor. */
export function freeFor(cs) {
  const seat = (roleOf(cs) || {}).id, hero = heroFacts(cs), all = freePiecesOf(cs);
  if (!seat || !all.length) return [];
  /* one answer while nothing it reads moved (8 ms for 40 Rares, asked for four heroes on every tick of the Hunt Report) */
  const key = JSON.stringify([seat, { ...hero, cs: 0 }, all, equipmentOf(cs)]), had = FREE.get(cs);
  if (had && had.key === key) return had.free;
  const live = liveTraits(cs), worn = Object.entries(wornPiecesOf(cs));
  const held = (p, tr) => worn.some(([k, w]) => !expandItemSlot(ITEMS[p.base]?.slot).includes(k) && w.traits.some((o) => traitCovered(tr, o)));
  const bare = (p) => ({ ...p, traits: [], suits: pieceSeats(p) });
  const own = (p) => { const traits = live(p).filter((tr) => !held(p, tr)); return traits[0] || !p.traits[0] ? { ...p, traits } : bare(p); };
  const clear = (p) => !hero || verdictFor(itemOf(p), hero).verdict === 'upgrade';
  const free = all.filter(clear).flatMap((p) => (pieceSeats(p).includes(seat) ? [own(p)] : wields(cs, p.base) || wearsWeight(cs, p.base) || anyoneWears(p.base) ? [bare(p)] : []));
  FREE.set(cs, { key, free });
  return free;
}
const FREE = new WeakMap();

/** (a piece) => its Traits that something this hero wears, or its party, can set off (../trait-plays.js). */
export function liveTraits(cs) {
  const eq = equipmentOf(cs) || {}, o = { ...partyOf(cs), signatures: Object.values(wornPiecesOf(cs)).map((p) => p.signature) };
  return (p) => p.traits.filter((tr) => traitPlays(tr.id, eq, o));
}
/** The Rares this hero wears, each with only the Traits that can do something for it: what a press weighs. The Start keeps them all (the server's pick). */
export function wornAtWork(cs) {
  const live = liveTraits(cs), out = wornPiecesOf(cs);
  for (const k in out) out[k] = { ...out[k], traits: live(out[k]) };
  return out;
}

/** The free Rares `cs` may take in a press for the whole party: none a hero before it took (`taken`), and one worn for its base alone waits for the
    hero of `party` its Trait is sized on. */
export const freeInParty = (cs, free, taken, party) => free.filter((p) => !taken.has(p.id) && !(p.suits && party.some((o) => o !== cs && p.suits.includes((roleOf(o) || {}).id))));

/** THE HERO AS THE UPGRADE PICK READS IT (src/core/upgrade-pick.js): its bag, worn set, skills, Level, worn Trait pieces, the free Rares
    its seat suits (freeFor) and the weight a tie goes to, all from the server's sections. `over`: { bag, equipment } read instead
    (upgradeOf's own), with no free Rare (the company's Start wears the `equip` delta only). Shared with ../loot-for.js. */
export function wearInput(cs, over) {
  const lv = levelOf(cs), s = settingsOf(cs);
  const eq = (over && over.equipment) || equipmentOf(cs) || {}, rules = rulesOf(cs), chosen = dressWeight(eq);
  /* a stack the player locked is never on the pick, as the server's own read leaves it (upgrade-pick.js wearInputOf) */
  return { bag: ((over && over.bag) || bagOf(cs) || []).filter((r) => !(rules && rules.locked.has(r.id))), equipment: eq, skills: skillsOf(cs), level: lv ? lv.level : null, pieces: over ? wornPiecesOf(cs) : wornAtWork(cs),
    free: over ? [] : freeFor(cs), chosen, prefer: preferredWeight(chosen, eq, s ? s.role : null) };
}

/** This character's plan, from what the server sent (empty `ops` when nothing is better); a tie between armor weights
    goes to the role's weight (upgrade-pick.js dressWeight), else, with no weapon, the one it wears, else its role's, and
    a worn piece moves only to the role's (upgrade-plan.js weightFits), and a worn Trait piece is weighed in steps, its Traits
    and all (src/core/upgrade-pick.js pieceStepsPm). `over`: { bag, equipment } read instead of the hero's own
    (the company's Start, ../carry-on.js wearListOf: a bag pooled from the heroes going out, the gear after its own picks). `may`: which free Rares
    it may take, where the whole party is read at once (../gear-use.js). */
export function upgradeOf(cs, over, may = null) {
  const hero = wearInput(cs, over), plan = upgradePlan(may ? Object.assign(hero, { free: hero.free.filter(may) }) : hero);
  /* IN A HUNT (Tyler 2026-12-06): only what the hunt's rules let on (gear-gate.js huntPlan); the company's Start reads a town plan */
  return over ? plan : huntPlan(cs, plan);
}

/** The line's skeleton. */
export function upgradeLineHtml() {
  return '<div class="hw-upgrade" role="group" aria-label="' + t('widgets.equip_upgrades') + '"><p class="hw-upgrade-q"></p>'
    + '<button type="button" class="hw-primary" data-hs-act="equip-upgrades">' + t('widgets.equip_upgrades') + '</button>'
    + '<p class="hw-why hw-upgrade-why" role="status" aria-live="polite"></p></div>';
}

/**
 * Show the line (only when `on` and the plan puts something on or leaves a tie for the player), its words and the
 * button's state. A tie alone shows its words with the button off (nothing to put on; upgradeWords says why).
 * `o.msg`: the last press's own words; `o.choose` (?ui=iron): with only choices left the button is Choose Upgrade and opens their pieces, never off with its reason in a tooltip.
 */
export function patchUpgradeLine(root, plan, on, pending, o) {
  const opt = o || {};
  const line = root.querySelector('.hw-upgrade');
  const show = !!on && (plan.picks.length > 0 || (Array.isArray(plan.choices) && plan.choices.length > 0));
  cls(line, 'is-on', show);
  text(line.querySelector('.hw-upgrade-q'), show ? upgradeWords(plan) : '');
  const b = line.querySelector('button'), pick = !!opt.choose && show && !plan.picks.length;
  if (opt.choose) { text(b, t(pick ? 'bag.choose_upgrade' : 'widgets.equip_upgrades')); attr(b, 'data-hs-act', pick ? 'choose-upgrade' : 'equip-upgrades'); }
  prop(b, 'disabled', !!pending || (!plan.picks.length && !pick) || !show);
  attr(b, 'title', show ? upgradeWords(plan, Infinity, Infinity) : null);
  whyLine(line.querySelector('.hw-upgrade-why'), show ? opt.msg || '' : '', !!opt.msg);
}

/**
 * Put the plan on: ONE `equip` intent, its slots and stacks marked until the server answers. Its words show on the
 * line (`sc.msgAt = 'upgrade'`) until it lands: a success's count moves to the window's own line (the plan is gone).
 * `account`: the signed-in account, whose link sends a hunt's press (hunt-equip-intents.js).
 * @returns {Promise<{ ok: boolean, error?: string, storedLine?: string }>}
 */
export function equipUpgrades(cs, sc, repaint, plan, account) {
  const slots = Object.keys(plan.ops || {});
  /* a free Rare in the plan goes on by its own verb (hr_piece_wear), in town: a hunt's plan holds it in `ops` (gear-gate.js huntPlan) */
  const wear = Array.isArray(plan.wear) ? plan.wear : [];
  if ((!slots.length && !wear.length) || sc.pending) return Promise.resolve({ ok: false, error: 'busy' });
  sc.msgAt = 'upgrade';
  sc.wearing = { slots: slots.concat(wear.map((w) => w.slot)), items: slots.map((s) => plan.ops[s]).filter((v) => typeof v === 'string') };
  const n = slots.length + wear.length;
  /* in a hunt ONE hr_hunt_equip (the plan is already cut to the hunt's rules: upgradeOf); the pieces go on at the seed horizon */
  const hunt = huntGear(cs);
  return runIntent(sc, repaint, async () => {
    if (hunt) { try { return await huntEquip(account, cs, Object.assign({}, plan.ops)); } finally { sc.wearing = null; } }
    try { return await wearPlan(account, cs, plan.ops, wear); } finally { sc.wearing = null; }
  }, t('widgets.putting_it_on'), () => { sc.msgAt = null; return hunt ? t('bag.hunt_goes_on') : n === 1 ? t('widgets.equipped_1_piece') : t('widgets.put_on_pieces', { n }); }, cs);
}

/* what comes off is more new stacks than the bag has places for: the server refuses such an `equip` whole */
function overfills(cs, ops) {
  const cap = bagCapOf(cs), eq = equipmentOf(cs) || {}, bag = new Map((bagOf(cs) || []).map((r) => [r.id, r.qty]));
  for (const [slot, id] of Object.entries(ops)) { if (eq[slot]) bag.set(eq[slot], (bag.get(eq[slot]) || 0) + 1); if (id) bag.set(id, (bag.get(id) || 0) - 1); }
  return cap !== null && [...bag.values()].filter((n) => n > 0).length > cap;
}

/** ONE PIECE ON, IN TOWN: `send` once, and with a full bag once more after a stack went to Storage (../wear-room.js; week audit 106). */
export async function withBagRoom(account, cs, send) {
  const a = await send();
  if (!a || a.error !== 'bank_full' || huntGear(cs)) return a;
  const room = await lateImport(ROOM_URL);
  return room.wearWithRoom(account, cs, send, a);
}

/* the plain picks: one `equip`, and in steps with Storage between them when the bag can't hold what comes off (../wear-room.js) */
async function wearPicks(account, cs, ops) {
  if (!overfills(cs, ops)) {
    const a = await cs.edgeIntent('equip', { equip: Object.assign({}, ops) });
    if (!a || a.error !== 'bank_full') return a;
  }
  const room = await lateImport(ROOM_URL);
  return room.wearInSteps(account, cs, ops);
}

/** A TOWN PLAN PUT ON: ONE `equip` intent for its plain picks (none when it has none), then ONE hr_piece_wear a free Rare it names
    (`wear`: [{ slot, piece }]), each the server's to judge; the first refusal is the answer and stops the rest. */
export async function wearPlan(account, cs, ops, wear) {
  let r = /** @type {any} */ ({ ok: true });
  if (ops && Object.keys(ops).length) {
    const a = await wearPicks(account, cs, ops);
    if (!a || !a.ok) return a;
    r = a;
  }
  for (const w of wear || []) {
    const b = await withBagRoom(account, cs, () => wearPiece(account, cs, { id: w.piece }, w.slot));
    if (!b || !b.ok) return b;
    const now = /** @type {any} */ (b);
    r = now.storedLine || !r.storedLine ? now : Object.assign({}, now, { storedLine: r.storedLine });
  }
  return r;
}
