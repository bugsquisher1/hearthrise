// ════════════════════════════════════════════════════════════════════════
// src/shell/hunt-upgrades.js — THE PARTY'S UPGRADES WITHOUT LEAVING THE HUNT (the return card's press; needs-you/gear-choice.js its row).
//
// Played 2026-12-23: four heroes came back to better gear in their bags, the card's one press took them all out of the hunt to put it on, and
// the next hunt started Depths higher up. The hunt's own rules let most pieces on while it runs (hr_hunt_equip, gear-gate.js huntPlan), so the
// card sends that. A piece those rules refuse is named, and going out for it stays the player's own press.
//
//   upgradesIn(cs, taken, party) one hero's upgrades: { ops, now, held } (`now` picks go on in the hunt, `held` wait for town). A free Rare is
//                                the account's, so one given to a hero (`taken`) is not offered to the next. Pure
//   huntUpgradesOf(peers)        that for every hero of `peers`, in order: [{ cs, ops, now, held }], heroes with nothing better left out. Pure
//   depthAtStake(goers)          can "go back in" cost Depth: a goer hunts deeper than its ground opens. All of them gone, the next hunt starts
//                                DANGER.startMargin steps up; some gone, the rest fight on short and fall back (played 2026-12-23: the tank and the
//                                healer went for boots and the two left behind fell from Depth 20 to 10). Pure
//   equipInHunt(account, slots)  the press: one hr_hunt_equip a hero, its plan read again just before. { on, stop }: the pieces that went on, and
//                                the first refusal
// ════════════════════════════════════════════════════════════════════════
import { DANGER_GROUNDS, openStepOf } from '../data/danger.js';
import { dangerOf, depthOf } from '../session/danger-sections.js';
import { answerLost } from '../session/market-gesture.js';
import { huntEquip } from '../session/hunt-equip-intents.js';
import { upgradePlan } from './upgrade-plan.js';
import './free-rares.js';
import { freeInParty, wearInput } from './widgets/upgrade-line.js';
import { huntGear, huntPlan, huntPendingSlots } from './gear-gate.js';

const keyOf = (p) => p.slot + ':' + (p.piece || p.id);

export function upgradesIn(cs, taken = new Set(), party = [cs]) {
  const hero = wearInput(cs), plan = upgradePlan(Object.assign({}, hero, { free: freeInParty(cs, hero.free, taken, party) }));
  const cut = huntPlan(cs, plan), on = new Set(cut.picks.map(keyOf)), coming = new Set(huntPendingSlots(cs));
  for (const p of cut.picks) if (p.piece) taken.add(p.piece);
  /* a slot whose piece is still on its way is judged once it is on */
  return { ops: cut.ops, now: cut.picks, held: plan.picks.filter((p) => !on.has(keyOf(p)) && !coming.has(p.slot)) };
}

export function huntUpgradesOf(peers) {
  const taken = new Set();
  return peers.map((cs) => Object.assign({ cs }, upgradesIn(cs, taken, peers))).filter((u) => u.now.length || u.held.length);
}

export const depthAtStake = (goers) => goers.some((cs) => {
  const d = dangerOf(cs), at = d && d.playing, g = at ? DANGER_GROUNDS[at.hunt] : null, now = g ? depthOf(at.hunt, at.step) : null, first = g ? depthOf(at.hunt, openStepOf(g)) : null;
  return !!now && !!first && now.depth > first.depth;
});

export async function equipInHunt(account, slots) {
  const taken = new Set();
  let on = 0, stop = /** @type {{ ok: false, error: string } | null} */ (null);
  const party = slots.map((s) => account.character(s)).filter((cs) => cs && cs.status !== 'closed');
  for (const cs of party) {
    if (cs.status === 'closed' || !huntGear(cs)) continue;
    const { ops, now } = upgradesIn(cs, taken, party);
    if (!now.length) continue;
    const r = await huntEquip(account, cs, Object.assign({}, ops));
    if (r.ok === true) { on += now.length; continue; }
    if (answerLost(r)) return { on, stop: stop || r };
    stop = stop || r;
  }
  return { on, stop };
}
