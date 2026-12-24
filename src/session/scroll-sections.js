// ════════════════════════════════════════════════════════════════════════
// src/session/scroll-sections.js — THE SCROLLS OF WRONGFUL DEATH THIS ACCOUNT HOLDS, AS THE SERVER STATES THEM (the envelope's `notices`,
// 2380-death-scrolls.sql). Every hero's, oldest first; one is there until it is used. What each gives back is the server's record of that death: nothing here
// adds it up from anywhere else, and a row that is not well formed is left out.
//   scrollsOf(cs)       every scroll of the account: [{ id, slot, name, diedMs, hunt, monster, xp: { level, <skill> }, blessing, seen }]
//   heroScrollsOf(cs)   the ones this hero can use
// ════════════════════════════════════════════════════════════════════════
const ID = /^[a-z0-9_]{1,64}$/;
const id = (v) => (typeof v === 'string' && ID.test(v) ? v : null);

function scrollOf(n) {
  if (!n || n.kind !== 'scroll' || !Number.isSafeInteger(n.id) || !Number.isInteger(n.slot)) return null;
  const diedMs = typeof n.died === 'string' ? Date.parse(n.died) : NaN;
  if (!Number.isFinite(diedMs) || !n.xp || typeof n.xp !== 'object' || Array.isArray(n.xp)) return null;
  const xp = Object.fromEntries(Object.entries(n.xp).filter(([k, v]) => ID.test(k) && Number.isSafeInteger(v) && v > 0));
  return { id: n.id, slot: n.slot, name: typeof n.name === 'string' ? n.name : '', diedMs, hunt: id(n.hunt), monster: id(n.monster), xp, blessing: n.blessing === true, seen: n.seen === true };
}
export function scrollsOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('notices') : null;
  return Array.isArray(s) ? s.map(scrollOf).filter(Boolean) : [];
}
export const heroScrollsOf = (cs) => scrollsOf(cs).filter((s) => s.slot === cs.slot);
