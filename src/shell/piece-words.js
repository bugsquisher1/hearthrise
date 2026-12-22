// ════════════════════════════════════════════════════════════════════════
// src/shell/piece-words.js — A TRAIT PIECE IN WORDS, AND ITS DROP MOMENT (lane/t1b-piece-verbs, 2026-11-26; 12-targets 8.6, 21 section 4.5).
//
//   pieceName(p)          the piece's name: its Signature's, else its base item's
//   traitWords(p)         each Trait's name and rank in Roman numerals, joined by " · "; '' for a Signature (the piece is its rule). The
//                         names are the hunt view's own resolver's (src/render/source-names.js), so no screen file reads the Trait table
//   traitRules(p)         [{ head, text }] each Trait's name and rank, and what it does at that rank (source-names.js traitRule); [] for none
//                         Both take a piece or a PLAIN ITEM'S ID: a named piece that always carries a Trait (a Tower weapon, the Barrow-King's
//                         Mantle: source-names.js itemTraits, the server's hr_piece_fixed) reads as one
//   nameWithTraits(p)     its name and then its Traits, "<name> · <Trait> III" (a piece or an item id; its name alone with none):
//                         the words every list names a named piece by (the bag and Storage pockets, the picked line, the worn line and its
//                         fits, the compare, the Market), lane/tower-trait-reads
//   foundWords(p)         "Item Level 60 · Muster Barrows, depth 3"; a piece a Hearth Chest key found (1163-chest-signatures.sql: its
//                         ground is the chest's id) "Item Level 100 · The Hearth Chest", no depth
//   standingWord(p)       "Rare" / "Very Rare" / "Signature"; an item id as its own Traits make it (item-standing.js standingOf)
//   pieceNewsOf(cs, told, who, nowMs)   the drop moment: one `rare` alert a piece this hero just found (the answer's hunt_settle.found,
//                         or the section's newest finds of its open hunt), each once (`told` by id); and one a piece a friend just gave this
//                         hero (its `given`, 1267-piece-give.sql), "Rare from Bram for Wenna: Iron Helm", while the gift is this fresh
//   partsFor(l, account, cs)   a chat line's parts, its own unopened find left unnamed
// Display only: every fact is the server's row (src/session/piece-sections.js). Nothing here counts or prices.
// ════════════════════════════════════════════════════════════════════════
import { nameOf, traitRule, itemTraits } from '../render/source-names.js';
import { SIGNATURES } from '../data/signatures.js';
import { CHESTS } from '../data/chests.js';
import { itemName } from './widgets/bits.js';
import { standingOf } from './item-standing.js';
import { huntName } from '../session/party-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { piecesOf, foundNowOf, mayName } from '../session/piece-sections.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V']);
/* the rarities a piece stands as, each read as its item.rarity_ row */
const STANDING = Object.freeze(['rare', 'very_rare', 'signature']);
/* the section's finds a frame carries (an unviewed hero's) are news while they are this fresh on the server's clock; older ones are the
   return card's line (away.js) */
export const PIECE_NEWS_MS = 10 * 60 * 1000;

export const pieceName = (p) => (p && p.signature && own(SIGNATURES, p.signature) ? SIGNATURES[p.signature].name : itemName(p ? p.base : ''));
export function standingWord(p) {
  const std = typeof p === 'string' ? standingOf(p) : p && STANDING.includes(p.rarity) ? p.rarity : null;
  return std ? t('item.rarity_' + std) : '';
}
/* a piece's Traits, or a plain item's own (an item id) */
const traitsOf = (p) => (typeof p === 'string' ? itemTraits(p) : p && p.traits ? p.traits : []);
export function traitWords(p) {
  return traitsOf(p).map((tr) => (nameOf(tr.id) || tr.id) + (ROMAN[tr.rank] ? ' ' + ROMAN[tr.rank] : '')).join(' · ');
}
export function nameWithTraits(p) {
  const words = traitWords(p);
  return (typeof p === 'string' ? itemName(p) : pieceName(p)) + (words ? ' · ' + words : '');
}
export function traitRules(p) {
  return traitsOf(p).map((tr) => ({ head: (nameOf(tr.id) || tr.id) + (ROMAN[tr.rank] ? ' ' + ROMAN[tr.rank] : ''), text: traitRule(tr.id, tr.rank) || '' }));
}
/* a chest's id names the chest (src/data/chests.js CHESTS), else the ground's */
const chestOf = (ground) => (typeof ground === 'string' && Object.hasOwn(CHESTS, ground) ? CHESTS[ground] : null);
const placeName = (ground) => (chestOf(ground) ? chestOf(ground).name : huntName(ground));
export function foundWords(p) {
  if (!p) return '';
  const where = !p.ground ? '' : chestOf(p.ground) ? placeName(p.ground)
    : Number.isInteger(p.depth) ? t('item.piece_found_depth', { ground: huntName(p.ground), depth: whole(p.depth) }) : huntName(p.ground);
  return [Number.isInteger(p.il) ? t('item.piece_item_level', { level: whole(p.il) }) : '', where].filter(Boolean).join(' · ');
}

/**
 * A server notice's parts as this account may read them: its own find that waits under its seal keeps its standing ("found a Rare") and loses
 * the name and the Traits after it (1207-piece-drop-notice.sql). Every other line as it came. Pure over the sections.
 */
export function partsFor(l, account, cs) {
  const parts = l.parts || [], at = l.system && account && l.fromId === account.userId ? parts.findIndex((p) => p.piece) : -1;
  if (at < 1 || mayName(cs, parts[at].piece)) return parts;
  return parts.slice(0, at).map((p, i) => (i === at - 1 ? { text: String(p.text || '').replace(/:\s*$/, '.') } : p));
}

/** The drop moment's alerts for this hero: [{ id, kind: 'rare', session, item, piece, text, hero, place, at }]. */
export function pieceNewsOf(cs, told, who, nowMs) {
  const sec = piecesOf(cs);
  if (!sec || !cs) return [];
  const h = huntOf(cs);
  const open = h && !h.ended ? h.sessionId : null;
  const fresh = sec.pieces.filter((p) => p.foundBy === cs.slot && p.session && p.session === open
    && Number.isFinite(nowMs) && Number.isFinite(p.atMs) && nowMs - p.atMs <= PIECE_NEWS_MS);
  const all = new Map([...foundNowOf(cs), ...fresh].map((p) => [p.id, p]));
  const found = [...all.values()].filter((p) => !told('piece:' + p.id)).map((p) => ({
    id: 'piece:' + p.id, kind: 'rare', session: p.session, item: p.base, piece: p,
    /* under its seal it is told without its name or a card to share: the player opens it to learn both (1510-rare-open.sql) */
    ...(p.unopened ? { text: t('item.piece_sealed_for', { standing: standingWord(p), hero: who }), share: null }
      : { text: t('item.piece_found_for', { standing: standingWord(p), hero: who, name: pieceName(p) }) + (traitWords(p) ? ' · ' + traitWords(p) : '') }),
    hero: who, place: p.ground ? placeName(p.ground) : '', at: p.atMs }));
  /* a gift: the server moved a friend's Rare to this hero (the piece's `given`, its time the server's), told once a piece */
  const gifts = sec.pieces.filter((p) => p.given && p.foundBy === cs.slot && !p.worn && Number.isFinite(nowMs) && nowMs - p.given.atMs <= PIECE_NEWS_MS
    && !told('gift:' + p.id)).map((p) => ({
    id: 'gift:' + p.id, kind: 'rare', session: null, item: p.base, piece: p,
    text: t('item.piece_given_by', { standing: standingWord(p), by: p.given.by, hero: who, name: pieceName(p) }) + (traitWords(p) ? ' · ' + traitWords(p) : ''),
    hero: who, place: '', at: p.given.atMs }));
  return [...found, ...gifts];
}
