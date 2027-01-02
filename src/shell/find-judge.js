// ════════════════════════════════════════════════════════════════════════
// src/shell/find-judge.js — THE ACCOUNT'S RULE FOR A FIND, handed to src/session/find-worth.js once as the game mounts, so the ground, the loot
// list, the alerts, the combat log and the Hunt Report ask one question: is this item an upgrade for one of my heroes, and whose?
// The answer is the green arrow's own (gear-use.js). An upgrade put on stays one this hunt found, or it would leave the list as it is worn.
// ════════════════════════════════════════════════════════════════════════
import { huntOf } from '../session/hunt-sections.js';
import { nameOf } from '../session/item-sections.js';
import { judgeWith } from '../session/find-worth.js';
import { gearRead } from './gear-use.js';

/** The hero `id` (an item, or a Rare's own id) is the best upgrade for now, or null. */
export function heroFor(ctx, id) {
  const read = gearRead(ctx);
  return read.heroes.find((h) => read.picks.get(h).has(id)) || read.who.get(id) || null;
}

const SEEN = new WeakMap();   // CharacterSession -> { session, ups: item -> { slot, name } }

/** Hand the rule in, for the character `ctx` shows at the moment it is asked. */
export function judgeFinds(ctx) {
  judgeWith((id) => {
    const cs = ctx.character;
    if (!cs) return null;
    const h = huntOf(cs), session = h ? h.sessionId : null;
    let seen = SEEN.get(cs);
    if (!seen || seen.session !== session) SEEN.set(cs, seen = { session, ups: new Map() });
    const hero = heroFor(ctx, id);
    if (hero) seen.ups.set(id, { slot: hero.slot, name: nameOf(hero) || '' });
    return seen.ups.get(id) || null;
  });
}
