// ════════════════════════════════════════════════════════════════════════
// src/shell/needs-you/gear-choice.js — NEEDS YOU, kind `gear_choice` (band: costs progress). D-2 section 2.3 rank 4.
// In town: "Wear upgrades" is off and better gear waits, or a trade-off waits that the line never wears (upgrade-plan.js `choices`):
// "Better gear is waiting for {n} heroes." and "Choose" (that hero's Inventory, where the doll and Equip upgrades are). With the line on,
// plain upgrades go on at the next Start by themselves (the server's pick) and only a trade-off is a row.
// A RARE IS NEVER PUT ON BY A START (the server's wear takes plain gear only), so a hero in town with one in its plan is "Choose" too.
// OUT HUNTING (played 2026-12-23): the press puts on what the hunt lets on while it runs, a Rare too, so nobody leaves and the party keeps its
// Depth ("Equip upgrades", ../hunt-upgrades.js). A piece the hunt's rules refuse is named, and the player picks: "Equip upgrades and go back
// in" (carry-on-intents.js regear: leave, the server dresses them, the Start sends them back; the row says when that can cost Depth), or for a
// Rare, which that Start leaves in the bag, the hero's Inventory. Never for a boss room, a training session or a Tower run (rule 9: their one
// door is their own), nor for a hero already on its way home. Read from each hero's own envelope (upgrade-line.js, the core's pick over it).
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../render/player-text.js';
import { huntOf, serverNowOf } from '../../session/hunt-sections.js';
import { upgradeOf } from '../widgets/upgrade-line.js';
import { huntUpgradesOf, depthAtStake } from '../hunt-upgrades.js';
import { huntGear } from '../gear-gate.js';
import { huntEquipOf } from '../../session/hunt-equip-sections.js';
import { pieceName } from '../piece-words.js';
import { freePiecesOf } from '../../session/piece-sections.js';
import { listWords } from '../../render/format.js';
import { itemName } from '../widgets/bits.js';
import { roomOfHunt } from '../../data/boss-halls.js';
import { trainingOf } from '../../data/training.js';
import { runRulesOf } from '../../data/tower.js';
import { outHunting } from '../training-words.js';

/* A hunt the Start can send a hero back to by its plan: never a boss room, a training session or a run (the away card's own rule). */
const regearable = (hunt) => !!hunt && !roomOfHunt(hunt) && !trainingOf(hunt) && !runRulesOf(hunt);

const leaving = (cs) => typeof cs.leaveCountdown === 'function' && !!cs.leaveCountdown();
const plain = (p) => !p.piece;
const nameIn = (cs, p) => (p.piece ? pieceName(freePiecesOf(cs).find((x) => x.id === p.piece) || { base: p.id }) : itemName(p.id));
const choose = (list) => ({ text: t('away.needs_gear', { count: list.length }), label: t('away.needs_gear_choose'), go: 'bag', slot: list[0].slot });
const press = (label, go, slots) => ({ label, go, slot: slots[0], slots });

const slotsOf = (list) => list.map((u) => u.cs.slot);
/* a piece put on in the hunt that has not landed yet: by its own instant, for a hero off screen is not told of the landing */
const putting = (cs) => { const now = serverNowOf(cs) ?? Date.now(); return huntEquipOf(cs).some((p) => p.landsAtMs > now); };
const outOf = (cs) => (outHunting(cs) ? huntOf(cs) : null);

/** THE HEROES OUT HUNTING WITH SOMETHING BETTER IN THE BAG, null for none: `count` of them, the slots of those who can put a piece on now (`now`), of those with
    one still on its way (`coming`), of those a Start would dress (`town`) and of those the hunt keeps a piece from (`held`), that said (`note`, at
    most `most` names), and what going back in for it can cost (`lower`, '' for nothing). */
export function gearOutHunting(peers, most = 2) {
  const out = peers.filter((cs) => { const h = outOf(cs); return !!h && regearable(h.huntId) && huntGear(cs) && !leaving(cs); }), ups = huntUpgradesOf(out);
  if (!ups.length) return null;
  const held = ups.filter((u) => u.held.length), town = held.filter((u) => u.held.some(plain));
  return { count: ups.length, now: slotsOf(ups.filter((u) => u.now.length)), coming: out.filter(putting).map((cs) => cs.slot), town: slotsOf(town), held: slotsOf(held),
    note: held.length ? t('away.needs_gear_held', { items: listWords(held.flatMap((u) => u.held.map((p) => nameIn(u.cs, p))), most) }) : '',
    lower: town.length && depthAtStake(town.map((u) => u.cs)) ? t('away.needs_gear_lower') : '' };
}

/* their row: what goes on now, and the press for what waits (`also`). The first keeps its place, off, until its pieces are on: the press that takes a
   hero out never slides under the pointer that just pressed the other. */
function huntRow(peers) {
  const g = gearOutHunting(peers);
  if (!g) return null;
  const doors = [
    g.now.length ? press(t('away.needs_equip'), 'equip_hunt', g.now) : g.coming.length ? Object.assign(press(t('bag.equipping'), 'equip_hunt', g.coming), { off: true }) : null,
    g.town.length ? press(t('away.needs_regear'), 'regear', g.town) : g.held.length ? press(t('away.needs_gear_choose'), 'bag', g.held) : null,
  ].filter(Boolean);
  return Object.assign({ text: t('away.needs_gear_hunting', { count: g.count }), note: [g.note, g.lower].filter(Boolean).join('\n'), also: doors[1] || null }, doors[0]);
}

export default Object.freeze({
  kind: 'gear_choice',
  rowOf(ctx) {
    const waiting = [];
    for (const cs of ctx.peers()) {
      if (outOf(cs)) continue;
      const plan = upgradeOf(cs);
      if ((!ctx.wearOn && plan.picks.some(plain)) || plan.picks.some((p) => p.piece || p.byHand) || plan.choices.length) waiting.push(cs);
    }
    return waiting.length ? choose(waiting) : huntRow(ctx.peers());
  },
});
