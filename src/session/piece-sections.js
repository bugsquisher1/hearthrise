// ════════════════════════════════════════════════════════════════════════
// src/session/piece-sections.js — THE ACCOUNT'S TRAIT PIECES, AS THE SERVER SENDS THEM (the `pieces` section, 1071-trait-pieces.sql
//   hr_trait_pieces_view, restated by 1072-piece-verbs.sql; and a settle answer's `hunt_settle.found`, the drop moment).
//
//   piecesOf(cs)              { pieces, sellLeft, giveLeft, autoOpen } or null (no section: the trait_pieces switch is off, so nothing shows)
//   wornPieceOf(cs, k)        the piece this hero wears in equip slot k (its base is the item the slot holds), or null
//   wornPiecesOf(cs)          every piece this hero wears, { equip slot: piece } (Equip upgrades weighs them: src/core/upgrade-pick.js)
// The list is the ACCOUNT's newest any open hero was told (item-sections.js accountSection), so one hero's wear or sale shows on the others.
//   freePiecesOf(cs)          the account's pieces no hero wears and no market holds, newest first
//   piecesFoundIn(cs, sid, since)  the pieces this hero found in hunt session `sid` since then (the return card's line)
//   sealRares(on)             whether this page draws the seal an unopened Rare waits under (the new interface, src/shell/shell.js). Only then is a
//                             piece `unopened` (1510-rare-open.sql) and left out of freePiecesOf; every other screen shows it as it always did
//   unopenedOf(cs)            the account's unopened Rares, oldest first; [] while no seal is drawn
//   mayName(cs, like)         whether a line may name a piece found (false while it waits under its seal)
//   foundNowOf(cs)            the pieces the answer this record came from says just landed for this hero (hunt_settle.found), as the
//                             section holds them; [] for any other answer
// A PIECE is { id, base, slot, rarity, traits: [{ id, rank }], signature, il, ground, depth, foundBy, session, atMs, worn: { slot,
//   equipSlot } | null, escrow, sell, give, given }: `sell` is what the store pays for it now (the server's price, sent back as is by the Sell
//   press), null where it buys none. `give` (1267-piece-give.sql) { untilMs, to: [{ user, slot, name }] }: the friends' heroes that sat in
//   the hunt it dropped in and may have it now, until untilMs; null when it can go to nobody. `given` { by, atMs }: a piece a friend gave
//   this account (by: the giver's hero's name), else null. The shape src/shell/item-standing.js standingOf reads (base, rarity, traits,
//   signature).
// A read of the envelope only, REPLACED by each envelope (CLAUDE.md §6). Nothing here computes a number.
// ════════════════════════════════════════════════════════════════════════
import { equipmentOf, accountSection } from './item-sections.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NAME = /^[a-z0-9_]{1,64}$/;
const RARITIES = new Set(['rare', 'very_rare', 'signature']);
const whole = (n) => Number.isSafeInteger(n) && n >= 0;

/* does this page draw the seal? A fact about the page's skin, never about a player */
let SEALED = false;
export function sealRares(on) { SEALED = !!on; }

/* `give`: who the server says may have it now, each a hero of another account by its name; null for none */
function giveOf(g) {
  if (!isObj(g) || !whole(g.until_ms) || !Array.isArray(g.to)) return null;
  const to = g.to.filter((x) => isObj(x) && typeof x.user === 'string' && ID.test(x.user) && Number.isInteger(x.slot) && x.slot >= 0 && x.slot <= 5)
    .map((x) => Object.freeze({ user: x.user, slot: x.slot, name: typeof x.name === 'string' ? x.name : '' }));
  return to.length ? Object.freeze({ untilMs: g.until_ms, to: Object.freeze(to) }) : null;
}
const givenOf = (g) => (isObj(g) && whole(g.at_ms) ? Object.freeze({ by: typeof g.by === 'string' ? g.by : '', atMs: g.at_ms }) : null);

/* One server row as the client reads it, or null for a row that is not one. */
function pieceOf(r) {
  if (!isObj(r) || typeof r.id !== 'string' || !ID.test(r.id) || typeof r.base !== 'string' || !NAME.test(r.base) || !RARITIES.has(r.rarity)) return null;
  const traits = Array.isArray(r.traits) ? r.traits.filter((t) => isObj(t) && typeof t.id === 'string' && NAME.test(t.id) && Number.isInteger(t.rank) && t.rank >= 1)
    .map((t) => Object.freeze({ id: t.id, rank: t.rank })) : [];
  const worn = isObj(r.worn) && Number.isInteger(r.worn.slot) && typeof r.worn.equip_slot === 'string' ? Object.freeze({ slot: r.worn.slot, equipSlot: r.worn.equip_slot }) : null;
  return Object.freeze({
    id: r.id, base: r.base, slot: typeof r.slot === 'string' ? r.slot : '', rarity: r.rarity, traits: Object.freeze(traits),
    signature: typeof r.signature === 'string' && NAME.test(r.signature) ? r.signature : null,
    il: whole(r.il) ? r.il : null, ground: typeof r.ground === 'string' ? r.ground : null, depth: whole(r.depth) ? r.depth : null,
    foundBy: Number.isInteger(r.found_by) ? r.found_by : null, session: typeof r.session === 'string' ? r.session : null,
    atMs: whole(r.at_ms) ? r.at_ms : null, worn, escrow: typeof r.escrow === 'string' ? r.escrow : null, sell: whole(r.sell) ? r.sell : null,
    give: giveOf(r.give), given: givenOf(r.given), unopened: SEALED && r.unopened === true,
  });
}

/** The section, or null (no section yet, or the switch is off). */
export function piecesOf(cs) {
  /* the account's newest list any open hero was told (item-sections.js accountSection): a wear or a sale on another hero moves it here */
  const raw = cs && typeof cs.read === 'function' ? accountSection(cs, 'pieces') : undefined;
  if (!isObj(raw) || !Array.isArray(raw.pieces)) return null;
  return { pieces: raw.pieces.map(pieceOf).filter(Boolean), sellLeft: whole(raw.sell_left) ? raw.sell_left : 0, giveLeft: whole(raw.give_left) ? raw.give_left : 0,
    /* Auto Open: the account's choice, null while it never chose, undefined from a server that does not know it yet */
    autoOpen: typeof raw.auto_open === 'boolean' || raw.auto_open === null ? raw.auto_open : undefined };
}

/** The piece this hero wears in equip slot `k`, read only while the slot holds its base (the server's own rule: hr_worn_traits_of). */
export function wornPieceOf(cs, k) {
  const sec = piecesOf(cs);
  if (!sec || !cs) return null;
  const eq = equipmentOf(cs) || {};
  return sec.pieces.find((p) => p.worn && p.worn.slot === cs.slot && p.worn.equipSlot === k && eq[k] === p.base) || null;
}

/** Every piece this hero wears, { equip slot: piece }, each only while its slot holds its base (wornPieceOf's rule): what Equip upgrades
    weighs in steps (src/core/upgrade-pick.js). {} with no section. */
export function wornPiecesOf(cs) {
  const sec = piecesOf(cs), out = {};
  if (!sec || !cs) return out;
  const eq = equipmentOf(cs) || {};
  for (const p of sec.pieces) if (p.worn && p.worn.slot === cs.slot && eq[p.worn.equipSlot] === p.base) out[p.worn.equipSlot] = p;
  return out;
}

/** The account's pieces no hero wears and no market holds, newest first (the server's order). */
export function freePiecesOf(cs) {
  const sec = piecesOf(cs);
  return sec ? sec.pieces.filter((p) => !p.worn && !p.escrow && !p.unopened) : [];
}

/** May this page name a piece the server told of by `like` ({ base, rarity, signature }: a chat notice)? Not while one waits under its seal, nor
 * while the account opens by hand and the piece itself has not come yet (the notice can arrive first). True for any page that draws no seal. */
export function mayName(cs, like) {
  const sec = SEALED ? piecesOf(cs) : null;
  if (!sec) return true;
  const same = sec.pieces.filter((p) => (like.signature ? p.signature === like.signature : p.base === like.base && p.rarity === like.rarity));
  return !same.some((p) => p.unopened) && (same.length > 0 || sec.autoOpen !== false);
}

/** The account's unopened Rares, oldest first: what the one square counts and the next Break Seal opens. */
export function unopenedOf(cs) {
  const sec = piecesOf(cs);
  return sec ? sec.pieces.filter((p) => p.unopened).reverse() : [];
}

/** The pieces this hero found in hunt session `sid`, after the server's time `since` when one is given. */
export function piecesFoundIn(cs, sid, since) {
  const sec = piecesOf(cs);
  if (!sec || !cs || typeof sid !== 'string') return [];
  return sec.pieces.filter((p) => p.session === sid && p.foundBy === cs.slot && (since === undefined || p.atMs > since));
}

/** The pieces the answer this record came from says just landed for this hero (`hunt_settle.found`), as the section holds them. */
export function foundNowOf(cs) {
  const hs = cs && typeof cs.read === 'function' ? cs.read('hunt_settle') : undefined;
  const ids = isObj(hs) && Array.isArray(hs.found) ? new Set(hs.found.filter((f) => isObj(f) && typeof f.id === 'string').map((f) => f.id)) : null;
  const sec = ids && ids.size ? piecesOf(cs) : null;
  return sec ? sec.pieces.filter((p) => ids.has(p.id)) : [];
}
