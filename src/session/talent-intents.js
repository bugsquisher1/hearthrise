// ════════════════════════════════════════════════════════════════════════
// src/session/talent-intents.js — THE TALENTS: THEIR PRESSES (supabase/migrations/1946-talent-roads.sql).
//
// What a hero has learned lives on the server (hero_talents); the client reads the `talents` section (src/session/talent-sections.js) and sends
// one intent a press. A build goes as it should stand, never a point count or a Level: the server counts and judges it.
//   learnTalents(account, cs, weapon, build, hearth, favored)   hr_talent_learn: more points placed, a switched pick, another Favored Enemy
//   setExpertise(account, cs, id)              hr_talent_expertise_set (3131-armor-expertise.sql): the hero's one Armor Expertise, free, in town
//   setTalentAuto(account, cs, weapon, road)    hr_talent_auto_set: follow Road `road` (every point left is placed now, every new one as it comes),
//                                               or null: off. A setting the server holds
//   resetTalents(account, cs, price)            hr_talent_reset: every point back, at the section's quoted price, sent back only to be compared
//   saveBuild(account, cs, o)                   hr_talent_build_save: { weapon } the learned build, { weapon, build, hearth } a planned one, { id, name } a name
//   useBuild(account, cs, id, price)            hr_talent_build_use: wear a saved build, at the price useQuote read (talent-sections.js)
//   deleteBuild(account, cs, id)                hr_talent_build_delete
//   readBuilds(account, cs)                     hr_talent_builds: a read, asked for when the list is opened
// Refused settle_first (a hunt still being caught up): the hunter's own settle ONCE, then ONE ask under a NEW key (the first wrote nothing;
// src/session/catch-up.js's rule). On ok the hero is taken from the answer's envelope (rule 11), so points change only from the server.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { catchingUp, newIdem } from './catch-up.js';
import { buildsFrom } from './talent-sections.js';

const ID = /^[a-z_]{1,48}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isId = (v) => ID.test(String(v));
const ready = (account, cs) => !!(account && account.server && cs && cs.status !== 'closed' && Number.isInteger(cs.slot));
const BAD = () => Promise.resolve({ ok: false, error: 'bad_intent' });
/* a build as the server takes it: the parts of core/roads.js's shape that are one weapon type's */
const sent = (b) => ({ steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus });

/* `send` asks once under a fresh key (each verb names its own RPC, so the client's whole surface reads in one grep). Each verb is its
   own askVia site (tests/session-core.mjs REFUSE-ASKVIA drives every RPC of a `rule` site), and this is the one rule they share. */
async function press(cs, verb, send) {
  let ans = await send();
  if (catchingUp(ans) && typeof cs.hello === 'function') {
    try { await cs.hello(); } catch (e) { /* the second ask's own answer says what the server holds */ }
    ans = await send();
  }
  const b = ans && isObj(ans.body) ? ans.body : {};
  if (!(ans && ans.ok && b.ok === true)) {
    await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)
    /* the verb rides the refusal so its words are the Talents' own (src/data/refusal-words.js REFUSAL_VERB_WORDS) */
    return { ok: false, error: (typeof b.error === 'string' && b.error) || (ans && ans.error) || 'refused', verb };
  }
  /* the hunt on screen plays the new Talents from a start point asked for now: left to the next save, the Mill Cellar's hero stood in an empty room for
     half a minute after the first point (Tyler 2026-12-25: "it stalled out after i closed the talent window") */
  if (typeof cs.askLive === 'function') cs.askLive();
  /* the answer carries the hero as the press left it (rule 11); a replayed receipt has none, so the hero is read */
  if (typeof cs.load === 'function') await cs.load(isObj(b.envelope) ? b.envelope : null);
  return { ok: true, spent: Number.isSafeInteger(b.spent) ? b.spent : null, id: Number.isInteger(b.id) ? b.id : null, builds: Array.isArray(b.builds) ? buildsFrom(b.builds) : null };
}

export function learnTalents(account, cs, weapon, build, hearth, favored) {
  if (!ready(account, cs) || !isId(weapon) || !isObj(build) || !isObj(hearth) || !(favored === null || isId(favored))) return BAD();
  return askVia(cs, 'talent_learn', () => press(cs, 'talent_learn', () => account.server.rpc('hr_talent_learn', { p_slot: cs.slot, p_weapon: weapon, p_build: sent(build), p_hearth: hearth, p_favored: favored, p_idem: newIdem() })));
}

export function setExpertise(account, cs, id) {
  if (!ready(account, cs) || !isId(id)) return BAD();
  return askVia(cs, 'talent_expertise', () => press(cs, 'talent_expertise', () => account.server.rpc('hr_talent_expertise_set', { p_slot: cs.slot, p_expertise: id, p_idem: newIdem() })));
}

export function setTalentAuto(account, cs, weapon, road) {
  if (!ready(account, cs) || !(road === null || (isId(road) && isId(weapon)))) return BAD();
  return askVia(cs, 'talent_auto', () => press(cs, 'talent_auto', () => account.server.rpc('hr_talent_auto_set', { p_slot: cs.slot, p_weapon: road === null ? null : weapon, p_road: road, p_idem: newIdem() })));
}

export function resetTalents(account, cs, price) {
  if (!ready(account, cs) || !Number.isSafeInteger(price) || price < 0) return BAD();
  return askVia(cs, 'talent_reset', () => press(cs, 'talent_reset', () => account.server.rpc('hr_talent_reset', { p_slot: cs.slot, p_price: price, p_idem: newIdem() })));
}

export function saveBuild(account, cs, o) {
  const id = o && Number.isInteger(o.id) ? o.id : null, name = o && typeof o.name === 'string' && o.name.trim() ? o.name.trim() : null, build = o && isObj(o.build) ? o.build : null;
  if (!ready(account, cs) || (id === null && !isId(o && o.weapon)) || (name !== null && name.length > 24)) return BAD();
  return askVia(cs, 'talent_build', () => press(cs, 'talent_build', () => account.server.rpc('hr_talent_build_save', { p_slot: cs.slot, p_id: id, p_name: name, p_weapon: id === null ? o.weapon : null,
    p_build: build ? sent(build) : null, p_hearth: build ? build.hearth : null, p_idem: newIdem() })));
}

export function useBuild(account, cs, id, price) {
  if (!ready(account, cs) || !Number.isInteger(id) || !Number.isSafeInteger(price) || price < 0) return BAD();
  return askVia(cs, 'talent_use', () => press(cs, 'talent_use', () => account.server.rpc('hr_talent_build_use', { p_slot: cs.slot, p_id: id, p_price: price, p_idem: newIdem() })));
}

export function deleteBuild(account, cs, id) {
  if (!ready(account, cs) || !Number.isInteger(id)) return BAD();
  return askVia(cs, 'talent_build', () => press(cs, 'talent_build', () => account.server.rpc('hr_talent_build_delete', { p_slot: cs.slot, p_id: id, p_idem: newIdem() })));
}

/** The hero's saved builds, or { ok: false, error }. */
export async function readBuilds(account, cs) {
  if (!ready(account, cs)) return { ok: false, error: 'bad_intent' };
  const ans = await account.server.rpc('hr_talent_builds', { p_slot: cs.slot }), b = ans && isObj(ans.body) ? ans.body : {};
  return ans && ans.ok && b.ok === true ? { ok: true, builds: buildsFrom(b.builds) } : { ok: false, error: b.error || (ans && ans.error) || 'refused' };
}
