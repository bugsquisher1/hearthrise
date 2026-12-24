// ════════════════════════════════════════════════════════════════════════
// src/session/trait-reroll.js — THE TRAIT REROLL IN THE BROWSER: THE SERVER'S QUOTE FOR ONE PIECE, THE PAID PRESS AND THE PICK
//   (lane/trait-reroll, 2026-12-19; supabase/migrations/1368-trait-reroll.sql, 2031-flat-rerolls.sql).
//
//   askReroll(account, cs, piece, opened, done)   reads hr_reroll_quote when one is owed (./held-quote.js)
//   rerollOf(cs, piece)   { loading, off, why, q }, q { why, traits: [{ trait, rank, fee, shows }], times, offer: [trait id] or null, offerFor, day: { done, max } }:
//                         `why` the server's word on the piece itself (or null); `traits` each Trait of the piece with its own price;
//                         `offer` the Traits it drew for `offerFor` and the player has not answered
//   rerollTrait(account, cs, piece, trait) ONE hr_trait_reroll of that Trait at the fee the held quote shows, nothing else of the client's
//   pickTrait(account, cs, piece, trait)   ONE hr_reroll_pick: a Trait of the held offer, or null to keep the piece as it is
// An ok answer IS the character (rule 11: taken, never read again) and its `reroll` the fresh quote; a refusal's fresh quote takes the held
// one's place before its words are said, and the hero is re-read once (A20). Every fee, count and Trait is the server's.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { heldQuote } from './held-quote.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NAME = /^[a-z0-9_]{1,64}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const id = (v) => (typeof v === 'string' && NAME.test(v) ? v : null);

/* The quote as the server sent it, or null for a body that is not one. */
function parse(b) {
  if (b.ok !== true || !Array.isArray(b.traits)) return null;
  const traits = b.traits.filter(isObj).map((x) => Object.freeze({ trait: id(x.trait), rank: count(x.rank), fee: count(x.fee), shows: count(x.shows) ?? 0 }));
  if (traits.some((x) => x.trait === null || x.rank === null) || (b.why === null && !traits.length)) return null;
  const offer = Array.isArray(b.offer) ? b.offer.filter((x) => id(x) !== null) : [], d = isObj(b.day) ? b.day : {};
  const open = offer.length > 0 && traits.some((x) => x.trait === b.offer_for);
  return Object.freeze({ why: typeof b.why === 'string' ? b.why : null, traits: Object.freeze(traits), offer: open ? Object.freeze(offer) : null,
    offerFor: open ? b.offer_for : null, times: count(b.times) ?? 0, day: Object.freeze({ done: count(d.done) ?? 0, max: count(d.max) }) });
}
const HOLD = heldQuote((server, args) => server.rpc('hr_reroll_quote', args), parse, { every: 5000, wait: 30000 });

export const askReroll = (account, cs, piece, opened, done) => UUID.test(String(piece)) && HOLD.ask(account, cs, piece, { p_slot: cs && cs.slot, p_piece: piece }, opened, '', done);
export const rerollOf = (cs, piece) => HOLD.of(cs, piece);

/* One press: the answer's envelope is the character, its quote the held one. */
function press(cs, piece, name, send) {
  return askVia(cs, name, async () => {
    const ans = await send(globalThis.crypto.randomUUID());
    const b = ans && isObj(ans.body) ? ans.body : {};
    if (ans && ans.ok && b.ok === true) {
      if (cs.status !== 'closed') await cs.load(b);
      HOLD.take(cs, piece, b.reroll, '');
      return { ok: true };
    }
    HOLD.take(cs, piece, b.quote, '');
    const r = { ...refusalOf(ans || {}), verb: name };
    await afterRefusal(cs, ans);
    return r;
  });
}
const usable = (account, cs, piece) => !!account && !!account.server && !!cs && UUID.test(String(piece));

/** Pay for a new pair of Traits in place of `trait`, at the fee the held quote shows for it. */
export function rerollTrait(account, cs, piece, trait) {
  const q = rerollOf(cs, piece).q, row = q ? q.traits.find((x) => x.trait === trait) : null;
  if (!usable(account, cs, piece) || !row || q.why !== null || row.fee === null) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return press(cs, piece, 'trait_reroll', (key) => account.server.rpc('hr_trait_reroll', { p_slot: cs.slot, p_piece: piece, p_fee: row.fee, p_idem: key, p_trait: trait, p_times: q.times }));
}

/** Take `trait` of the held offer, or null to keep the piece's own. */
export function pickTrait(account, cs, piece, trait) {
  const q = rerollOf(cs, piece).q;
  if (!usable(account, cs, piece) || !q || !q.offer || (trait !== null && !q.offer.includes(trait))) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return press(cs, piece, 'reroll_pick', (key) => account.server.rpc('hr_reroll_pick', { p_slot: cs.slot, p_piece: piece, p_trait: trait, p_idem: key }));
}
