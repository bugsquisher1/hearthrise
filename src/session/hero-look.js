// ════════════════════════════════════════════════════════════════════════
// src/session/hero-look.js — WHAT YOUR HERO WEARS IN THE WORLD.
//
// One look everywhere (Tyler 10-18): the town, the home and the cellar draw
// your hero with the SAME style-1 outfit sprite the live hunt draws it with
// (src/hunt-view/scene.js → outfitSprite). The outfit and role are the
// server's: the outfit you chose in the Character window (the `outfit`
// section, owned server-side), else your own party member's named outfit and
// role when a party section is held, else the role your worn weapon gives
// (the `role` item section), else the tank's outfit. There is no other hero sprite.
// PURE ESM: reads a CharacterSession's sections, never a global.
// ════════════════════════════════════════════════════════════════════════
import { outfitSprite } from '../data/hunt-outfits.js';
import { partyOf, selfMemberOf } from './hunt-sections.js';
import { roleOf } from './item-sections.js';
import { outfitOf } from './character-sections.js';
import { dyeKeyOf, glowKeyOf } from '../data/outfits.js';
import { mountKeyOf } from '../data/mounts.js';
import { pupKeyOf } from '../data/pup.js';

/** This character's four colors as the look's key (the `outfit` section, the server's), or null: drawn as the art is. */
export function heroDye(cs) {
  const o = cs ? outfitOf(cs) : null;
  return o ? dyeKeyOf(o.base) : null;
}

/** The weapon glow this hero shows (the `weapon_glow` section's `shown`, the server's), or null: none. */
export function heroGlow(cs) {
  const w = cs && typeof cs.read === 'function' ? cs.read('weapon_glow') : null;
  return w && typeof w === 'object' ? glowKeyOf(w.shown) : null;
}

/** The mount this hero rides in town (the `mounts` section's `riding`, the server's), or null: it walks. */
export function heroMount(cs) {
  const m = cs && typeof cs.read === 'function' ? cs.read('mounts') : null;
  return m && typeof m === 'object' ? mountKeyOf(m.riding) : null;
}

/** How big this account's wolf pup is and which hero it follows ({ slot, stage }, the `pup` section, the server's), or null: none yet. */
export function pupOf(cs) {
  const p = cs && typeof cs.read === 'function' ? cs.read('pup') : null;
  return p && typeof p === 'object' && Number.isInteger(p.slot) && pupKeyOf(p.stage) ? { slot: p.slot, stage: p.stage } : null;
}
/** The size of the pup at this hero's heels, or null. */
export const heroPup = (cs) => { const p = pupOf(cs); return p && p.slot === cs.slot ? p.stage : null; };

/** The sprite id of this character's hero: the hunt's outfit sprite, failing safe to the knight's. */
export function heroSprite(cs) {
  if (!cs) return outfitSprite(null, null);
  /* its OWN seat (by seat: in town no seat has a unit, so a unit match was the first seat's look) */
  const me = selfMemberOf(partyOf(cs));
  const worn = roleOf(cs);
  const chosen = outfitOf(cs);
  return outfitSprite((chosen && chosen.worn) || (me && me.outfit), (me && me.role) || (worn && worn.id), (me && me.weapon) || (worn && worn.weapon));
}

/** A look the server names for someone's hero ({ outfit, role, weapon, colors }: hr_inspect, hr_leaderboard) as { sprite, colors, dye }, or null. `colors` null: drawn as the art is. */
export function lookNamed(l) {
  if (!l || typeof l !== 'object' || Array.isArray(l)) return null;
  const id = (v) => (typeof v === 'string' && /^[a-z0-9_]{1,64}$/.test(v) ? v : null), c = l.colors, dye = dyeKeyOf(c);
  return { sprite: outfitSprite(id(l.outfit), id(l.role), id(l.weapon)), colors: dye ? { head: c.head, body: c.body, legs: c.legs, feet: c.feet } : null, dye };
}
