// src/data/checks/hunt-roles.js: the row checks of src/data/hunt-roles.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { DISCIPLINES, ABILITIES } from '../abilities.js';
import { HUNT_ROLES, ROLE_ORDER, ROLE_KEYS, SHIELD_ARM, CHALLENGE, SPOT, SURROUND, OPEN_GROUND, AI_REPATH_MS, SHOT_SKILL } from '../hunt-roles.js';

/** Every problem with the tables, as strings. Empty = valid. */
export function validate() {
  const out = [];
  const roleIds = Object.keys(HUNT_ROLES);
  if (ROLE_ORDER.length !== roleIds.length || !roleIds.every((r) => ROLE_ORDER.includes(r))) out.push('ROLE_ORDER must list every role once');
  for (const [id, r] of Object.entries(HUNT_ROLES)) {
    if (!/^[a-z_]{1,32}$/.test(id)) out.push(id + ': bad id');
    if (typeof r.melee !== 'boolean' || typeof r.tank !== 'boolean') out.push(id + ': melee and tank are booleans');
    if (!Number.isInteger(r.range) || r.range < 1 || r.range > 12) out.push(id + ': range must be 1..12 tiles');
    if (r.melee && r.range !== 1) out.push(id + ': a melee role has range 1');
    if (!Number.isInteger(r.speed) || r.speed <= 0) out.push(id + ': speed must be a positive integer');
    if (!Number.isInteger(r.peel) || r.peel < 0 || r.peel > 1000) out.push(id + ': peel is permille 0..1000');
    if (r.basic !== undefined && !(r.basic && Number.isInteger(r.basic.mana) && r.basic.mana > 0 && Number.isInteger(r.basic.magicXpMult)
      && r.basic.magicXpMult >= 0 && !r.melee)) out.push(id + ': basic needs whole mana > 0, magicXpMult >= 0, ranged role only');
  }
  for (const [w, row] of Object.entries(ROLE_KEYS)) {
    if (!/^[a-z_]{1,32}$/.test(w)) out.push('role key ' + w + ': bad id');
    if (!row.roles.length || !row.roles.every((r) => HUNT_ROLES[r])) out.push('weapon ' + w + ' names an unknown role');
    /* the one discipline list (abilities.js DISCIPLINES): a key naming any other plays an empty bar */
    if (!Object.prototype.hasOwnProperty.call(DISCIPLINES, row.discipline)) out.push('weapon ' + w + ': unknown discipline ' + row.discipline);
  }
  /* The tank's key is the shield's (Tyler 2026-10-23): only a key a shield arm leads to plays the tank. */
  for (const [w, row] of Object.entries(ROLE_KEYS)) {
    const tanks = row.roles.some((r) => HUNT_ROLES[r] && HUNT_ROLES[r].tank);
    if (tanks !== Object.values(SHIELD_ARM).includes(w)) out.push('weapon ' + w + (tanks ? ' plays the tank without a shield' : ' is a shield arm that plays no tank'));
  }
  for (const [w, to] of Object.entries(SHIELD_ARM)) if (!ROLE_KEYS[w] || !ROLE_KEYS[to]) out.push('shield arm ' + w + ' -> ' + to + ' names an unknown key');
  /* AN ABILITY PARTY ONLY FOR SOME ROLES (abilities.js `party` as a list, partyOnly): each a role a key of one of its disciplines plays,
     so the rule binds a caster who can hold it (Brand and Reave: the tank, the shield's). */
  for (const r of Object.values(ABILITIES)) {
    if (!Array.isArray(r.party)) continue;
    for (const role of r.party) {
      if (!Object.values(ROLE_KEYS).some((k) => r.disciplines.includes(k.discipline) && k.roles.includes(role))) out.push('ability ' + r.id + ': party only for ' + role + ', a role none of its disciplines plays');
    }
  }
  if (!ROLE_KEYS.neutral) out.push('ROLE_KEYS has no neutral row for an unarmed hero');
  for (const r of Object.keys(SHOT_SKILL)) if (!HUNT_ROLES[r] || HUNT_ROLES[r].melee) out.push('SHOT_SKILL ' + r + ': not a ranged role');
  if (!Number.isInteger(CHALLENGE.radius) || CHALLENGE.radius < 1) out.push('CHALLENGE.radius must be a positive integer');
  if (!Number.isInteger(CHALLENGE.holdMs) || CHALLENGE.holdMs <= 0 || CHALLENGE.holdMs % 100 !== 0) out.push('CHALLENGE.holdMs must be a whole number of 100 ms sub-steps');
  if (!Number.isInteger(CHALLENGE.holderMinHpPm) || CHALLENGE.holderMinHpPm < 0 || CHALLENGE.holderMinHpPm > 1000) out.push('CHALLENGE.holderMinHpPm is permille 0..1000');
  for (const [k, v] of Object.entries(AI_REPATH_MS)) if (!Number.isInteger(v) || v <= 0 || v % 100 !== 0) out.push('AI_REPATH_MS.' + k + ' must be a whole number of sub-steps');
  if (!Number.isInteger(SURROUND.repathMs) || SURROUND.repathMs % 100 !== 0) out.push('SURROUND.repathMs must be a whole number of sub-steps');
  if (!Number.isInteger(SURROUND.wayRound) || SURROUND.wayRound < 1) out.push('SURROUND.wayRound must be whole tiles, at least 1');
  if (!Number.isInteger(OPEN_GROUND.steps) || OPEN_GROUND.steps < 0 || OPEN_GROUND.steps > 4) out.push('OPEN_GROUND.steps must be whole moves 0..4, a small step');
  if (!Number.isInteger(OPEN_GROUND.wayRound) || OPEN_GROUND.wayRound < 2 || OPEN_GROUND.wayRound > 8) out.push('OPEN_GROUND.wayRound must be whole tiles 2..8, box and ring at least');
  if (!(SPOT.hysteresis >= 0)) out.push('SPOT.hysteresis must be >= 0');
  return out;
}
