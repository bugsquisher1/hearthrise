// ════════════════════════════════════════════════════════════════════════
// src/shell/free-rares.js — WHICH OF THE ACCOUNT'S FREE RARES A HERO IS OFFERED, and what the Traits of its own are worth: what Equip Upgrades, the marks on a
// square and Your First Rare read. It asks Item Details' own verdict (item-verdicts.js), so it is not on the town's first load: widgets/upgrade-line.js brings
// it late, and a window that marks gear (gear-use.js, hunt-upgrades.js, your-first-rare.js) imports it. Loading it hands it to upgrade-line.js.
// Tests: tests/gear-use.mjs GU-IDLE, tests/piece-client.mjs PC-13, PC-16.
// ════════════════════════════════════════════════════════════════════════
import { equipmentOf, roleOf } from '../session/item-sections.js';
import { wornPiecesOf, freePiecesOf } from '../session/piece-sections.js';
import { expandItemSlot } from '../data/gathering.js';
import { ITEMS } from '../data/items.js';
import { traitCovered } from '../render/source-names.js';
import { partyOf, traitPlays } from './trait-plays.js';
import { heroFacts, itemOf, verdictFor } from './item-verdicts.js';
import { anyoneWears, pieceSeats, wearsWeight, wields } from './piece-suits.js';
import { setRares } from './widgets/upgrade-line.js';

/** THE ACCOUNT'S FREE RARES THIS HERO MAY PUT ON (blind playthrough 2026-12-13, C2-F7: a Rare Oak Staff, the worn staff's numbers and a
    Trait, was never offered): the free pieces whose Traits are sized on this hero's seat (piece-suits.js pieceSeats, the row's own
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

/** (a piece) => its Traits that something this hero wears, or its party, can set off (trait-plays.js). */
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

setRares({ freeFor, wornAtWork });
