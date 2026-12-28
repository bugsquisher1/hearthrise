// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/pack-state.js — WHAT pack-ultimates.js KEEPS ON A HERO'S COOLDOWNS, AND WHAT A CONDITION ASKS OF IT. It imports data only, so
// conditions.js can read it before the engine's own files are up.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ════════════════════════════════════════════════════════════════════════
import { STATUSES } from '../../data/statuses.js';

export const noted = (u, key) => (u.cds && Number.isInteger(u.cds[key]) ? u.cds[key] : null);
export const put = (u, key, v) => { u.cds = Object.assign({}, u.cds || {}, { [key]: v }); };
export const drop = (u, key) => { u.cds = Object.assign({}, u.cds || {}); delete u.cds[key]; };

/** What a copy does, by the role of the enemy it was, the most worth copying first: one blow every `everyMs` at `pm` of the hero's own.
    @type {ReadonlyArray<{role: string, everyMs: number, pm: number, r: number, stunMs?: number, far?: boolean, draws?: number, low?: boolean}>} */
export const INK = Object.freeze([
  Object.freeze({ role: 'brute', everyMs: 2000, pm: 1100, r: 1, stunMs: 1000 }),   // it slams everything beside it
  Object.freeze({ role: 'caster', everyMs: 2000, pm: 900, r: 1, far: true }),      // it hits an area, where most of them stand
  Object.freeze({ role: 'warder', everyMs: 1500, pm: 700, r: 0, draws: 3 }),       // they fight it instead of the party
  Object.freeze({ role: 'shooter', everyMs: 1000, pm: 1000, r: 0, far: true }),    // it stays where it is and shoots
  Object.freeze({ role: 'stalker', everyMs: 1000, pm: 900, r: 0, low: true }),     // it goes for whoever has the least Health left
  Object.freeze({ role: 'swarm', everyMs: 500, pm: 420, r: 0 }),                   // quick bites
]);
/* (the role of the best enemy to fall since hero's last copy, and which one it was, for the screen) */
export const FELL = '~fell', FELLU = '~fellu';
/* (how many kills have filled an ability that waits for them, abilities.js `fills`) */
export const FULL = '~full';
/** Has something worth copying fallen for hero `u`: a Brute, a Caster, a Warder or an Archer. */
export const strongFell = (u) => { const i = noted(u, FELL); return i !== null && i <= 3; };

/* what a page can carry: whatever hurts, weakens, slows or opens up the one that holds it. Never what holds it still, and never a mark only one enemy can carry. */
const HARMS = (r) => !r.stuns && !r.ground && !r.linkPm && !r.storesPm && !r.endsPm && (r.affliction === true || (!!r.tick && !r.heals) || r.takenPm > 0 || r.dealtPm < 0 || r.armorPm < 0 || r.slowPm > 0 || r.bares === true || r.burstPm > 0 || !!r.healCutPm);
/** The harmful stacks on monster `m` that came from hero `u`'s side (`allies`: their ids). */
export const cursesOn = (m, allies) => (Array.isArray(m.statuses) ? m.statuses : []).filter((st) => st.left > 0 && allies.has(st.src) && STATUSES[st.s] && HARMS(STATUSES[st.s]));
/** Does monster `m` hold a curse (statuses.js `affliction`: Slow Rot, Kindling Page) one of `party` laid. */
export const cursedBy = (m, party) => (Array.isArray(m.statuses) ? m.statuses : []).some((st) => st.left > 0 && !!STATUSES[st.s] && STATUSES[st.s].affliction === true && party.some((a) => a.id === st.src));
