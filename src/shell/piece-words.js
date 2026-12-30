// ════════════════════════════════════════════════════════════════════════
// src/shell/piece-words.js — A TRAIT PIECE IN WORDS, AND ITS DROP MOMENT (lane/t1b-piece-verbs, 2026-11-26; 12-targets 8.6, 21 section 4.5).
//
//   pieceName(p)          the piece's name: its Signature's, else its base item's
//   traitWords(p)         each Trait's name and rank in Roman numerals, joined by " · "; '' for a Signature (the piece is its rule). The
//                         names are the hunt view's own resolver's (src/render/source-names.js), so no screen file reads the Trait table
//   traitRules(p)         [{ id, head, text }] each Trait's name and rank, and what it does at that rank (source-names.js traitRule); [] for none
//                         Both take a piece or a PLAIN ITEM'S ID: a named piece that always carries a Trait (a Tower weapon, the Barrow-King's
//                         Mantle: source-names.js itemTraits, the server's hr_piece_fixed) reads as one
//   nameWithTraits(p)     its name and then its Traits, "<name> · <Trait> III" (a piece or an item id; its name alone with none):
//                         the words every list names a named piece by (the bag and Storage pockets, the picked line, the worn line and its
//                         fits, the compare, the Market), lane/tower-trait-reads
//   foundWords(p)         "Item Level 60 · Muster Barrows, depth 3"; a piece a Hearth Chest key found (1163-chest-signatures.sql: its
//                         ground is the chest's id) "Item Level 100 · The Hearth Chest", no depth
//   pieceLevel(p)         its item Level: the server's when over 0, else its base item's; null when neither says one (never "Item Level 0")
//   whereWords(p)         "Muster Barrows, depth 3": foundWords without the Level
//   levelWords(p)         "Item Level 60" from pieceLevel, '' with none
//   standingWord(p)       "Rare" / "Very Rare" / "Signature"; an item id as its own Traits make it (item-standing.js standingOf)
//   titleOf(p, name)     its rarity and name as one title, "Rare Iron Helm"
//   rareTitle(p)         what a Rare is called at the head of its own card: its Trait, "Goaded II" (titleOf stands under it). '' for all else
//   pieceNewsOf(cs, told, who, nowMs)   the drop moment: one `rare` alert a piece this hero just found (the answer's hunt_settle.found,
//                         or the section's newest finds of its open hunt), each once (`told` by id); and one a piece a friend just gave this
//                         hero (its `given`, 1267-piece-give.sql), "Rare from Bram for Wenna: Iron Helm", while the gift is this fresh.
//                         `cue`: every find chimes as it falls, a rarer one longer (sounds.js `rare`, `find`, `signature`; owner 2026-12-26: a
//                         Rare seal went by in silence), and `find` is its words in lines (the hero, the Seal), drawn large by
//                         widgets/alerts.js, largest for a big find (isBigFind). A sealed find's press opens the Hunt Report on its Seal;
//                         one found opened (Auto-Open Seals) reads its standing and hero, its name and its Traits there
// Display only: every fact is the server's row (src/session/piece-sections.js). Nothing here counts or prices.
// ════════════════════════════════════════════════════════════════════════
import { nameOf, traitRule, itemTraits } from '../render/source-names.js';
import { SIGNATURES } from '../data/signatures.js';
import { CHESTS } from '../data/chests.js';
import { itemName } from './widgets/bits.js';
import { ITEMS } from '../data/items.js';
import { itemLevelOf } from '../core/hunt/danger.js';
import { standingOf } from './item-standing.js';
import { huntName } from '../session/party-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { piecesOf, foundNowOf } from '../session/piece-sections.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';
import { shownLevel, plusOf } from './iron-stats.js';

/** The press that opens a hunt's report, by its window's own title: Hunt Report in the new interface, Hunt summary in today's (src/data/shell-windows.js). */
export const reportWord = (doc = typeof document === 'undefined' ? null : document) => t(uiIron(doc) ? 'summary.ir_title' : 'away.card_summary');

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V']);
/* the rarities a piece stands as, each read as its item.rarity_ row */
const STANDING = Object.freeze(['rare', 'very_rare', 'hearthforged', 'signature', 'mold']);
/* the section's finds a frame carries (an unviewed hero's) are news while they are this fresh on the server's clock; older ones are the
   return card's line (away.js) */
export const PIECE_NEWS_MS = 10 * 60 * 1000;
/* ...and for how long a gift is: it may come while the player is away for the night, and no report says it (review 2026-12-28) */
export const GIFT_NEWS_MS = 3 * 86400000;
/* the standings whose drop is a big moment: the alert wears the piece's own frame (widgets/alerts.js) and the find chimes */
export const isBigFind = (p) => { const std = standingOf(p); return std === 'very_rare' || std === 'signature'; };

/* ...and the chime each find plays as it falls (sounds.js): the rarer, the longer */
const findCue = (p) => { const std = standingOf(p); return std === 'signature' ? 'signature' : std === 'very_rare' ? 'find' : 'rare'; };

/* the class a piece's row wears for its standing's ink (summary.css) */
export const standingClass = (p) => 'is-' + standingOf(p);

export const pieceName = (p) => (p && p.signature && own(SIGNATURES, p.signature) ? SIGNATURES[p.signature].name : p && p.rarity === 'mold' ? t('item.hearth_mold') : itemName(p ? p.base : ''));
export function standingWord(p) {
  const std = typeof p === 'string' ? standingOf(p) : p && STANDING.includes(p.rarity) ? p.rarity : null;
  return std ? t('item.rarity_' + std) : '';
}
/** Its rarity and name as one title: "Rare Iron Helm"; Portuguese and Polish put the rarity after, in brackets, where it bends to no noun
    ("Brązowe Nogawice (Rzadki)"; it read "Rzadki Brązowe Nogawice"). Its name alone with no rarity. */
export const titleOf = (p, name = pieceName(p)) => { const standing = standingWord(p); return standing ? t('item.standing_name', { standing, name }) : name; };
/* a piece's Traits, or a plain item's own (an item id) */
const traitsOf = (p) => (typeof p === 'string' ? itemTraits(p) : p && p.traits ? p.traits : []);
export function traitWords(p) {
  return traitsOf(p).map((tr) => (nameOf(tr.id) || tr.id) + (ROMAN[tr.rank] ? ' ' + ROMAN[tr.rank] : '')).join(' · ');
}
/** WHAT A RARE IS CALLED AT THE HEAD OF ITS OWN CARD: its Trait, never its base item's name (a Seal opened on "Steel Platelegs", the name and the
    picture of a plain pair: ten reviews, 2026-12-29). One Trait stands with its rank; two are named alone, their ranks with their rules. The item is
    in the line under it (titleOf). '' for a Signature, which has a name of its own, a mold and a plain item. */
export function rareTitle(p) {
  if (!p || typeof p !== 'object' || p.signature || p.rarity === 'mold') return '';
  const all = traitsOf(p);
  return all.length === 1 ? traitWords(p) : all.map((tr) => nameOf(tr.id) || tr.id).join(' · ');
}
export function nameWithTraits(p) {
  const words = traitWords(p);
  return (typeof p === 'string' ? itemName(p) : pieceName(p)) + (words ? ' · ' + words : '');
}
export function traitRules(p) {
  return traitsOf(p).map((tr) => ({ id: tr.id, head: (nameOf(tr.id) || tr.id) + (ROMAN[tr.rank] ? ' ' + ROMAN[tr.rank] : ''), text: traitRule(tr.id, tr.rank) || '' }));
}
/* a chest's id names the chest (src/data/chests.js CHESTS), else the ground's */
const chestOf = (ground) => (typeof ground === 'string' && Object.hasOwn(CHESTS, ground) ? CHESTS[ground] : null);
const placeName = (ground) => (chestOf(ground) ? chestOf(ground).name : huntName(ground));
export function foundWords(p) {
  return p ? [levelWords(p), whereWords(p), p.forgedBy ? t('item.forged_by') + ': ' + p.forgedBy : ''].filter(Boolean).join(' · ') : '';
}
/** Where a piece was found alone, no Level: "Muster Barrows, depth 3" ('' with none). A row that says the Level elsewhere reads this. */
export function whereWords(p) {
  return !p || !p.ground ? '' : chestOf(p.ground) ? placeName(p.ground)
    : Number.isInteger(p.depth) ? t('item.piece_found_depth', { ground: huntName(p.ground), depth: whole(p.depth) }) : huntName(p.ground);
}
/* A PIECE'S ITEM LEVEL (playtest 2026-12-20: a Rare read "Item Level 0"): the server's when it says one over 0, else its base item's (Signature
   pieces and older rows carry none), else null, so no line ever says 0. The new interface reads gear the catalogue gives no Level as
   Item Level 1, as it does the same piece without a Trait (iron-stats.js shownLevel) */
export function pieceLevel(p) {
  const tier = pieceTier(p);
  return tier ? tier + plusOf(p.base, p) : null;
}
/** The same without what its rarity adds: the Level its base item is made for. */
export function pieceTier(p) {
  if (p && Number.isInteger(p.il) && p.il > 0) return p.il;
  const it = p && typeof p.base === 'string' ? ITEMS[p.base] : null, il = it ? itemLevelOf(it) : 0;
  return il > 0 ? il : it && it.slot && typeof document !== 'undefined' && uiIron(document) ? shownLevel(il) : null;
}
export const levelWords = (p) => { const il = pieceLevel(p); return il ? t('item.piece_item_level', { level: whole(il) }) : ''; };

/** The drop moment's alerts for this hero: [{ id, kind: 'rare', session, item, piece, text, hero, place, at, cue, find }]. */
export function pieceNewsOf(cs, told, who, nowMs) {
  const sec = piecesOf(cs);
  if (!sec || !cs) return [];
  const h = huntOf(cs);
  const open = h && !h.ended ? h.sessionId : null;
  const held = sec.pieces.concat(sec.sealed);
  const fresh = held.filter((p) => p.foundBy === cs.slot && p.session && p.session === open
    && Number.isFinite(nowMs) && Number.isFinite(p.atMs) && nowMs - p.atMs <= PIECE_NEWS_MS);
  const all = new Map([...foundNowOf(cs), ...fresh].map((p) => [p.id, p]));
  const found = [...all.values()].filter((p) => !told('piece:' + p.id)).map((p) => { const place = p.ground ? placeName(p.ground) : p.unopened && h ? placeName(h.huntId) : ''; return {
    id: 'piece:' + p.id, kind: 'rare', session: p.session, piece: p,
    /* under its seal it is told by its rarity alone, with no item and no card to share: the server says no more (1511-rare-sealed.sql) */
    ...(p.unopened ? { item: null, text: t('item.piece_sealed_for', { standing: standingWord(p), hero: who }), share: null, action: 'seal', button: reportWord(),
      cue: findCue(p), find: { lead: who, name: t('summary.rp_seal', { count: 1, n: '1', rarity: standingWord(p) }), traits: '' } }
      /* opened, it stands in the same report, where any hero's goes on (reviews 2026-12-29: Open Inventory left the player on another hero) */
      : { item: p.base, action: 'seal', button: reportWord(), text: t('item.piece_found_for', { standing: standingWord(p), hero: who, name: pieceName(p) }) + (traitWords(p) ? ' · ' + traitWords(p) : ''),
        cue: findCue(p), find: rareTitle(p) ? { lead: titleOf(p) + ' · ' + who, name: rareTitle(p), traits: '' } : { lead: standingWord(p) + ' · ' + who, name: pieceName(p), traits: traitWords(p) } }),
    hero: who, place, at: p.atMs, stays: p.rarity === 'signature' }; });
  /* a gift: the server moved a friend's Rare to this hero (the piece's `given`, its time the server's), told once a piece */
  const gifts = sec.pieces.filter((p) => p.given && p.foundBy === cs.slot && !p.worn && Number.isFinite(nowMs) && nowMs - p.given.atMs <= GIFT_NEWS_MS
    && !told('gift:' + p.id)).map((p) => ({
    id: 'gift:' + p.id, kind: 'rare', session: null, item: p.base, piece: p,
    text: t('item.piece_given_by', { standing: standingWord(p), by: p.given.by, hero: who, name: pieceName(p) }) + (traitWords(p) ? ' · ' + traitWords(p) : ''),
    hero: who, place: '', at: p.given.atMs }));
  return [...found, ...gifts];
}

/** Is a drop moment's line for `piece` over: its seal broken, or the piece worn, sold or given (final walkthrough 2026-12-22 #17: "Rare Seal for Una"
 *  and its badge stood on after the piece was opened and worn)? Read on the account's newest list `sec` (piecesOf); false with none read. Pure. */
export function pieceNewsOver(sec, piece) {
  if (!sec || !piece || typeof piece.id !== 'string') return false;
  if (piece.unopened) return !sec.sealed.some((p) => p.id === piece.id);
  const p = sec.pieces.find((x) => x.id === piece.id);
  return !p || !!p.worn;
}
