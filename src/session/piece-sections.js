// ════════════════════════════════════════════════════════════════════════
// src/session/piece-sections.js — THE ACCOUNT'S TRAIT PIECES, AS THE SERVER SENDS THEM (the `pieces` section, 1071-trait-pieces.sql
//   hr_trait_pieces_view, restated by 1072-piece-verbs.sql; and a settle answer's `hunt_settle.found`, the drop moment).
//
//   piecesOf(cs)              { pieces, sealed, sellLeft, giveLeft, autoOpen, salvage } or null (no section: the trait_pieces switch is off, so nothing shows)
//   wornPieceOf(cs, k)        the piece this hero wears in equip slot k (its base is the item the slot holds), or null
//   wornPiecesOf(cs)          every piece this hero wears, { equip slot: piece } (Equip upgrades weighs them: src/core/upgrade-pick.js)
// The list is the ACCOUNT's newest any open hero was told (item-sections.js accountSection), so one hero's wear or sale shows on the others.
//   wornRarityOf(cs)          { equip slot: rarity } of those
//   freePiecesOf(cs)          the account's pieces no hero wears, nothing holds (the market, or a hunting hero's slot it is going on) and Storage does not,
//                             newest first: what can be sold, given, broken down or changed now
//   waitingPiecesOf(cs)       the Rares that hold two Traits to choose from (`forge`): no hero can wear one, and nothing but the choice moves it
//   storedPiecesOf(cs)        the account's pieces in Storage (1512-rare-storage.sql), newest first: they can be put on or listed from there
//   pieceById(cs, id)         the account's piece `id`, or null
//   piecesFoundIn(cs, sid, since)  the pieces this hero found in hunt session `sid` since then (the return card's line)
//   unopenedOf(cs)            the account's unopened Rares, oldest first. The server says only { id, rarity, foundBy, session, atMs } of one
//                             (1511-rare-sealed.sql), so it is never among `pieces`: nothing that weighs, wears or sells a piece can meet it
//   moldsOf(cs) · freeMoldsOf(cs) · forgeOpen(cs)   the Hearth Molds, the ones that can be listed, and whether the Great Hearth forges (2672-hearth-molds.sql)
//   findsIn(cs, sids)         the pieces the hunt sessions `sids` found, opened or not, [{ id, rarity }], or null for none
//   foundNowOf(cs)            the pieces the answer this record came from says just landed for this hero (hunt_settle.found), as the
//                             section holds them; [] for any other answer
// A PIECE is { id, base, slot, rarity, traits: [{ id, rank }], signature, il, ground, depth, foundBy, session, atMs, worn: { slot,
//   equipSlot } | null, escrow, stored, locked, sell, give, given, forgeFee, forge: { offer, rank }, forgedBy }: `sell` is what the store pays for it now (the server's price, sent back as is by the Sell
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
const RARITIES = new Set(['rare', 'very_rare', 'hearthforged', 'signature']);
const PILES = Object.freeze(['main', 'second', 'named']);
const whole = (n) => Number.isSafeInteger(n) && n >= 0;

/* `give`: who the server says may have it now, each a hero of another account by its name; null for none */
function giveOf(g) {
  if (!isObj(g) || !whole(g.until_ms) || !Array.isArray(g.to)) return null;
  const to = g.to.filter((x) => isObj(x) && typeof x.user === 'string' && ID.test(x.user) && Number.isInteger(x.slot) && x.slot >= 0 && x.slot <= 5)
    .map((x) => Object.freeze({ user: x.user, slot: x.slot, name: typeof x.name === 'string' ? x.name : '' }));
  return to.length ? Object.freeze({ untilMs: g.until_ms, to: Object.freeze(to) }) : null;
}
const givenOf = (g) => (isObj(g) && whole(g.at_ms) ? Object.freeze({ by: typeof g.by === 'string' ? g.by : '', atMs: g.at_ms }) : null);

/** A mold's recipe and what is in it, as a server row carries it (2672-hearth-molds.sql hr_mold_facts), or null. Pure. */
export function moldFactsOf(m) {
  if (!isObj(m) || !Array.isArray(m.piles)) return null;
  const piles = PILES.map((k) => m.piles.find((p) => isObj(p) && p.kind === k && typeof p.what === 'string' && NAME.test(p.what) && whole(p.have) && whole(p.need)));
  if (piles.some((p) => !p)) return null;
  const parts = Object.fromEntries(Object.entries(isObj(m.parts) ? m.parts : {}).filter(([id, n]) => NAME.test(id) && whole(n) && n > 0));
  return Object.freeze({ top: whole(m.top) ? m.top : null, parts: Object.freeze(parts), piles: Object.freeze(piles.map((p) => Object.freeze({ kind: p.kind, what: p.what, have: p.have, need: p.need }))) });
}
/* what the Great Hearth says of a piece: the forging it would cost, the Traits it has drawn and not been answered, who forged it */
function forgeOf(r) {
  const f = isObj(r.forge) && Array.isArray(r.forge.offer) && r.forge.offer.every((x) => typeof x === 'string' && NAME.test(x)) && whole(r.forge.rank) ? r.forge : null;
  return { ...(r.rarity === 'mold' ? { mold: moldFactsOf(r.mold) } : {}), ...(whole(r.forge_fee) ? { forgeFee: r.forge_fee } : {}),
    ...(f ? { forge: Object.freeze({ offer: Object.freeze(f.offer.slice()), rank: f.rank }) } : {}), ...(typeof r.forged_by === 'string' && r.forged_by ? { forgedBy: r.forged_by } : {}) };
}

/* One server row as the client reads it, or null for a row that is not one. */
function pieceOf(r) {
  if (!isObj(r) || typeof r.id !== 'string' || !ID.test(r.id) || typeof r.base !== 'string' || !NAME.test(r.base) || !(RARITIES.has(r.rarity) || r.rarity === 'mold')) return null;
  const traits = Array.isArray(r.traits) ? r.traits.filter((t) => isObj(t) && typeof t.id === 'string' && NAME.test(t.id) && Number.isInteger(t.rank) && t.rank >= 1)
    .map((t) => Object.freeze({ id: t.id, rank: t.rank })) : [];
  const worn = isObj(r.worn) && Number.isInteger(r.worn.slot) && typeof r.worn.equip_slot === 'string' ? Object.freeze({ slot: r.worn.slot, equipSlot: r.worn.equip_slot,
    /* a worn Signature: does it work, or does one put on before it (3632-signature-active.sql); absent on any other piece */
    ...(typeof r.worn.active === 'boolean' ? { active: r.worn.active } : {}) }) : null;
  return Object.freeze({
    id: r.id, base: r.base, slot: typeof r.slot === 'string' ? r.slot : '', rarity: r.rarity, traits: Object.freeze(traits),
    signature: typeof r.signature === 'string' && NAME.test(r.signature) ? r.signature : null,
    il: whole(r.il) ? r.il : null, ground: typeof r.ground === 'string' ? r.ground : null, depth: whole(r.depth) ? r.depth : null,
    foundBy: Number.isInteger(r.found_by) ? r.found_by : null, session: typeof r.session === 'string' ? r.session : null,
    atMs: whole(r.at_ms) ? r.at_ms : null, worn, escrow: typeof r.escrow === 'string' ? r.escrow : null, stored: r.stored === true, locked: r.locked === true, chest: r.stored === true && typeof r.chest === 'string' && NAME.test(r.chest) ? r.chest : null, sell: whole(r.sell) ? r.sell : null,
    give: giveOf(r.give), given: givenOf(r.given), ...forgeOf(r),
  });
}

/* an unopened Rare: what the server says of it before it is opened, whatever else a row carries */
const isShut = (r) => isObj(r) && r.unopened === true;
function sealedOf(r) {
  if (typeof r.id !== 'string' || !ID.test(r.id) || !RARITIES.has(r.rarity)) return null;
  return Object.freeze({ id: r.id, rarity: r.rarity, unopened: true, foundBy: Number.isInteger(r.found_by) ? r.found_by : null,
    session: typeof r.session === 'string' ? r.session : null, atMs: whole(r.at_ms) ? r.at_ms : null });
}

/* the account's newest list any open hero was told (item-sections.js accountSection): a wear or a sale on another hero moves it here */
const sectionOf = (cs) => (cs && typeof cs.read === 'function' ? accountSection(cs, 'pieces') : undefined);

/** The section, or null (no section yet, or the switch is off). */
export function piecesOf(cs) {
  const raw = sectionOf(cs);
  if (!isObj(raw) || !Array.isArray(raw.pieces)) return null;
  let sec = SECTIONS.get(raw);
  if (!sec) { sec = sectionFrom(raw); if (Object.isFrozen(raw)) SECTIONS.set(raw, sec); }
  return { ...sec, pieces: sec.pieces.slice(), sealed: sec.sealed.slice() };   // the lists are the caller's own
}
/* read once: a frozen section always holds the same Rares (item-sections.js stacksOf) */
const SECTIONS = new WeakMap();
function sectionFrom(raw) {
  return { pieces: raw.pieces.filter((r) => !isShut(r) && r && r.rarity !== 'mold').map(pieceOf).filter(Boolean), sealed: raw.pieces.filter(isShut).map(sealedOf).filter(Boolean), sellLeft: whole(raw.sell_left) ? raw.sell_left : 0, giveLeft: whole(raw.give_left) ? raw.give_left : 0,
    /* Auto Open: the account's choice, null while it never chose, undefined from a server that does not know it yet */
    autoOpen: typeof raw.auto_open === 'boolean' || raw.auto_open === null ? raw.auto_open : undefined,
    salvage: ruleOf(raw.salvage) };
}

/* the account's Weapon and Armor Parts, what a Rare and a Very Rare give of each, and what a second Trait takes (3690-salvage.sql); null while Rares are not salvaged */
const partOf = (r) => (isObj(r) && [r.have, r.rare, r.very_rare].every(whole) ? Object.freeze({ have: r.have, rare: r.rare, very_rare: r.very_rare }) : null);
const ruleOf = (r) => { const weapon = isObj(r) ? partOf(r.weapon) : null, armor = isObj(r) ? partOf(r.armor) : null; return weapon && armor && whole(r.need) && r.need > 0 ? Object.freeze({ need: r.need, weapon, armor }) : null; };

/** THE HEARTH MOLDS (docs/design/hearthforged.md), newest first: a piece each, its `mold` the recipe; { id, unopened: true } while sealed. Apart from
    `pieces`, so nothing that wears, weighs or breaks down gear can meet one. */
export function moldsOf(cs) {
  const raw = sectionOf(cs);
  if (!isObj(raw) || !Array.isArray(raw.pieces)) return [];
  return raw.pieces.filter((r) => isObj(r) && r.rarity === 'mold').map((r) => (!isShut(r) ? pieceOf(r) : typeof r.id === 'string' && ID.test(r.id) ? Object.freeze({ id: r.id, rarity: 'mold', unopened: true }) : null))
    .filter((p) => p && (p.unopened || p.mold));
}
/** The empty molds that can go on the Market now. */
export const freeMoldsOf = (cs) => moldsOf(cs).filter((m) => !m.unopened && !m.escrow && !m.stored && !Object.keys(m.mold.parts).length);
/** Is the Great Hearth forging: the server's switch, or an item it still holds with its Traits unanswered. */
export function forgeOpen(cs) {
  const raw = sectionOf(cs);
  return isObj(raw) && (raw.molds === true || (Array.isArray(raw.pieces) && raw.pieces.some((r) => isObj(r) && r.escrow === 'forge')));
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

/** The rarity in each slot this hero wears a piece in, { equip slot: rarity }, as the fight reads it (src/core/gear-level.js). */
export const wornRarityOf = (cs) => Object.fromEntries(Object.entries(wornPiecesOf(cs)).map(([slot, p]) => [slot, p.rarity]));

/** The account's piece `id` as the section holds it, or null. */
export function pieceById(cs, id) {
  const sec = id ? piecesOf(cs) : null;
  return (sec && sec.pieces.find((p) => p.id === id)) || null;
}

/** The account's pieces no hero wears, nothing holds and Storage does not keep, newest first (the server's order). */
export function freePiecesOf(cs) {
  const sec = piecesOf(cs);
  return sec ? sec.pieces.filter((p) => !p.worn && !p.escrow && !p.stored) : [];
}

/** The Rares that hold two Traits to choose from, newest first. */
export function waitingPiecesOf(cs) {
  const sec = piecesOf(cs);
  return sec ? sec.pieces.filter((p) => p.forge && p.escrow === 'forge') : [];
}

/** The account's pieces in Storage, newest first. */
export function storedPiecesOf(cs) {
  const sec = piecesOf(cs);
  return sec ? sec.pieces.filter((p) => p.stored) : [];
}

/** The account's unopened Rares, oldest first: what the one square counts and the next Break Seal opens. */
export function unopenedOf(cs) {
  const sec = piecesOf(cs);
  return sec ? sec.sealed.slice().reverse() : [];
}

/** The pieces this hero found in hunt session `sid`, after the server's time `since` when one is given. */
export function piecesFoundIn(cs, sid, since) {
  const sec = piecesOf(cs);
  if (!sec || !cs || typeof sid !== 'string') return [];
  return sec.pieces.filter((p) => p.session === sid && p.foundBy === cs.slot && (since === undefined || p.atMs > since));
}

/* each list's finds, by the sessions asked for: the scene reads them every frame */
const FOUND_BY = new WeakMap();
/** The pieces the hunt sessions `sids` found, opened or not, as [{ id, rarity }], or null for none. The same object while the list is the same. */
export function findsIn(cs, sids) {
  const raw = sectionOf(cs);
  if (!isObj(raw) || !Array.isArray(raw.pieces) || !sids.length) return null;
  const key = sids.join(), had = FOUND_BY.get(raw.pieces) || new Map();
  if (had.has(key)) return had.get(key);
  const n = raw.pieces.filter((r) => isObj(r) && RARITIES.has(r.rarity) && sids.includes(r.session)).map((r) => ({ id: r.id, rarity: r.rarity }));
  const out = n.length ? Object.freeze(n) : null;
  FOUND_BY.set(raw.pieces, had.set(key, out));
  return out;
}

/** The pieces the answer this record came from says just landed for this hero (`hunt_settle.found`), as the section holds them. */
export function foundNowOf(cs) {
  const hs = cs && typeof cs.read === 'function' ? cs.read('hunt_settle') : undefined;
  const ids = isObj(hs) && Array.isArray(hs.found) ? new Set(hs.found.filter((f) => isObj(f) && typeof f.id === 'string').map((f) => f.id)) : null;
  const sec = ids && ids.size ? piecesOf(cs) : null;
  return sec ? sec.pieces.concat(sec.sealed).filter((p) => ids.has(p.id)) : [];
}
