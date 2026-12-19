// ════════════════════════════════════════════════════════════════════════
// src/session/recruit-seats.js — THE RECRUITS STILL TO BE SEATED BESIDE THE HERO WHO EARNED THEM (beta audit 2026-12-18).
//
// "Recruit 3 heroes" makes the heroes in one server call and seats them in one call each. A page reloaded between those calls left two heroes in
// town for good. So the press writes down, on this device, which seats it owes before it sends anything, and the next load finishes them by the
// same server intent (recruit-intents.js finishSeats). A display aid, never authority: the server judges each seat, and a lost note loses nothing.
//
//   noteSeats(uid, lead, slots)   the press owes `slots` a seat beside `lead`
//   seatsOwed(uid)                { lead, slots } still owed by this login, or null (none, another login's, older than OWED_MS)
//   seatDone(uid, slot)           that hero took its seat: a hero the player takes out afterwards is never pulled back in
//   forgetSeats(uid)              the player left, disbanded, removed a seat or joined a friend: the party is theirs to fill
// ════════════════════════════════════════════════════════════════════════
const KEY = 'hr-recruit-seats';
/* Past this the player has seen the party as it stands: Bring in Hunts is the press for it. */
export const OWED_MS = 10 * 60 * 1000;
const MAX_SLOT = 5;
const slotOk = (s) => Number.isInteger(s) && s >= 0 && s <= MAX_SLOT;
const store = () => globalThis.HearthriseStorage || null;

export function noteSeats(uid, lead, slots) {
  const s = store();
  if (s && uid && slotOk(lead) && slots.length) s.set(KEY, JSON.stringify({ uid, lead, slots, at: Date.now() }));
}

export function seatsOwed(uid) {
  const s = store();
  let v = null;
  try { v = s && uid ? JSON.parse(s.get(KEY) || 'null') : null; } catch { return null; }
  if (!v || v.uid !== uid || !slotOk(v.lead) || !Array.isArray(v.slots)) return null;
  const age = Date.now() - v.at;
  const slots = v.slots.filter((x) => slotOk(x) && x !== v.lead);
  return age >= 0 && age < OWED_MS && slots.length ? { lead: v.lead, slots, at: v.at } : null;
}

export function seatDone(uid, slot) {
  const o = seatsOwed(uid);
  if (!o || !o.slots.includes(slot)) return;
  const left = o.slots.filter((x) => x !== slot);
  if (left.length) store().set(KEY, JSON.stringify({ uid, lead: o.lead, slots: left, at: o.at }));
  else store().remove(KEY);
}

export function forgetSeats(uid) {
  if (seatsOwed(uid)) store().remove(KEY);
}
