// ════════════════════════════════════════════════════════════════════════
// src/session/rare-open.js — OPENING A RARE, AND AUTO OPEN (1510-rare-open.sql; owner 2026-12-22: "default it by letting them open them,
// and they stack up in a single square, or they can opt to auto open").
//
// `unopened` is what the player has SEEN: the piece is the account's from the kill, takes no bag slot, and any use opens it. So these verbs
// move nothing of value, repeat safely and need no key. ON OK THE ANSWER IS THE ENVELOPE (rule 11), taken as the character.
//   openRare(account, cs, piece)      hr_piece_open: this one; `piece` null opens every one waiting. Its lost answer is asked for again
//                                     (server.js `again`): the server had opened the seal, and the player never saw what it held (2026-12-23)
//   setAutoOpen(account, cs, on)      hr_piece_auto_open: the account's choice, remembered by the server; on also opens what waits
//   chooseByHand(account, cs)         the default, written once: an account that never chose opens by hand from the first page that draws
//                                     the seal. Until then its finds land opened, so nobody gathers Rares no screen of theirs can open
//   openWaiting(account, cs)         a page that draws no seal (a phone, the switch off) opens what waits, so every Rare can be used there
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { piecesOf, unopenedOf } from './piece-sections.js';

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const bad = () => Promise.resolve({ ok: false, error: 'bad_intent', verb: 'piece_open' });

function ask(account, cs, verb, send) {
  if (!account || !account.server || !cs) return bad();
  return askVia(cs, verb, async () => {
    const ans = await send(account.server);
    const b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
    if (ans && ans.ok && b.ok === true) { if (cs.status !== 'closed') await cs.load(b); return { ok: true }; }
    await afterRefusal(cs, ans);
    return Object.assign(refusalOf(ans), { verb });   // its own words for a refusal (src/data/refusal-words.js)
  });
}

export function openRare(account, cs, piece) {
  if (piece !== null && (!piece || !ID.test(String(piece.id)))) return bad();
  return ask(account, cs, 'piece_open', (server) => server.rpc('hr_piece_open', { p_slot: cs.slot, p_piece: piece ? piece.id : null }, { again: true }));
}

export const setAutoOpen = (account, cs, on) =>
  ask(account, cs, 'piece_auto_open', (server) => server.rpc('hr_piece_auto_open', { p_slot: cs.slot, p_on: on === true }));

/* the newest unopened Rare each account was asked about: one ask a find, whatever comes of it */
const WAITED = new WeakMap();
export function openWaiting(account, cs) {
  const list = account ? unopenedOf(cs) : [], newest = list.length ? list[list.length - 1].id : null;
  if (!newest || WAITED.get(account) === newest) return null;
  WAITED.set(account, newest);
  return ask(account, cs, 'piece_open', (server) => server.rpc('hr_piece_open', { p_slot: cs.slot, p_piece: null }));   // no press: nothing to ask again
}

/* the accounts this page has asked for: one ask a page, whatever comes of it (the next load asks again) */
const ASKED = new WeakSet();
export function chooseByHand(account, cs) {
  if (!account || ASKED.has(account)) return null;
  const sec = piecesOf(cs);
  if (!sec || sec.autoOpen !== null) return null;
  ASKED.add(account);
  return setAutoOpen(account, cs, false);
}
