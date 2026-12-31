// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/storage-iron/model.js — WHAT THE CHESTS SHOW (?ui=iron): the tabs, the remembered view, which chest stands open, its Rares and
// stacks in order. PURE over the server's sections (session/storage-chests.js): it counts and sorts, it sends nothing.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/chests.js';
import { ITEMS } from '../../../data/items.js';
import { t } from '../../../render/player-text.js';
import { itemName } from '../../widgets/bits.js';
import { view } from '../../bag-model.js';
import { standingOf } from '../../item-standing.js';
import { nameWithTraits, titleOf } from '../../piece-words.js';
import { STARTER } from '../../../session/storage-chests.js';
import { IRON_CATS, groupOf, inGroup } from '../inventory/iron-kinds.js';

/** The tabs: the Inventory's own beside it, with Rares after All (they stand apart: they take no space). */
export const KINDS = Object.freeze([IRON_CATS[0], ['rares', t('chests.rares')], ...IRON_CATS.slice(1)]);
/** The sorts, in the menu's order. */
export const SORTS = Object.freeze([['newest', t('shell.newest')], ['name', t('shell.name')], ['count', t('chests.sort_count')], ['value', t('shell.value')], ['rarity', t('chests.sort_rarity')], ['type', t('shell.type')]]);
const SORT_IDS = new Set(SORTS.map(([id]) => id));
/** The chests as drawn, the starter's first (assets/ui/iron/storage). */
export const ARTS = 5;

/** The remembered view (residue `storeView`, shared with today's window), each field read safely. */
export function prefsOf(v) {
  const o = v || {};
  return { cat: o.cat === 'rares' ? 'rares' : groupOf(o.cat), sort: SORT_IDS.has(o.sort) ? o.sort : 'newest', press: o.press === 'all' ? 'all' : 'one',
    chest: typeof o.chest === 'string' ? o.chest : STARTER, combined: o.combined === true, unused: Array.isArray(o.unused) ? o.unused : [] };
}

/** A chest's name on its tab: the player's, else its first word ("Millrace"), else Starter. */
const SHORT = Object.freeze({ starter_chest: t('chests.starter'), millrace_crate: t('chests.millrace'), thicketwood_chest: t('chests.thicketwood'), ironbanded_strongbox: t('chests.ironbanded'), stonecross_vault: t('chests.stonecross') });
export const shortName = (c) => c.name || SHORT[c.id] || c.own || '';
/** ...and in full, on its lid. */
export const fullName = (c) => c.name || c.own || t('chests.starter_full');

/**
 * What stands open: { mode, chest, art }. `mode`: 'chest' one chest, 'all' every chest in one grid (Combine Chests, or a server that keeps one
 * shared space), 'search' the same under a search, 'next' the chest that can be built. `art`: which drawn chest. Pure.
 */
export function standsOn(store, prefs, o) {
  const at = (id) => store.chests.findIndex((c) => c.id === id), last = store.chests.filter((c) => c.built).length - 1;
  if (o.next && store.next) return { mode: 'next', chest: store.chests[at(store.next.chest)], art: Math.min(ARTS - 1, at(store.next.chest)) };
  const all = { chest: null, art: Math.min(ARTS - 1, Math.max(0, last)) };
  if (o.query) return Object.assign(all, { mode: 'search' });
  if (!store.apart || (prefs.combined && last > 0)) return Object.assign(all, { mode: 'all' });
  const i = Math.max(0, at(prefs.chest)), c = store.chests[i].built ? i : 0;
  return { mode: 'chest', chest: store.chests[c], art: Math.min(ARTS - 1, c) };
}

/** How many stacks each chest holds: Map(chest id -> n). */
export function fillOf(store, bank) {
  const n = new Map(store.chests.map((c) => [c.id, 0]));
  for (const r of bank) { const c = store.chestOf(r.id); n.set(c, (n.get(c) || 0) + 1); }
  return n;
}

const RANK = Object.freeze({ signature: 4, hearthforged: 3, very_rare: 2, rare: 1 });
const RUNGS = Object.freeze(['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'unique']);
const rungOf = (id) => (RANK[standingOf(id)] ? RUNGS.length + RANK[standingOf(id)] : RUNGS.indexOf((ITEMS[id] && ITEMS[id].rarity) || 'common'));

/**
 * What is drawn: { counts: { tab: n }, rares, stacks }, the Rares before the stacks. `at`: standsOn's answer; `o`: { cat, sort, query, seen }. Pure.
 * By value is by the item's own worth: the Shop's prices name only what the bag holds, so a stored stack has none (town review T21: Value read as Name).
 */
export function shownIn(store, bank, stored, at, o) {
  const one = at.mode === 'chest' ? at.chest.id : null;
  const mine = one ? bank.filter((r) => store.chestOf(r.id) === one) : bank;
  const q = String(o.query || '').trim().toLowerCase();
  const says = (p) => (titleOf(p, nameWithTraits(p)) + ' ' + itemName(p.base)).toLowerCase();
  const pieces = (one ? stored.filter((p) => (p.chest || STARTER) === one) : stored).filter((p) => !q || says(p).includes(q));
  const found = view(mine, { cat: 'all', sort: o.sort === 'rarity' ? 'value' : o.sort, query: o.query, bids: new Map(mine.map((r) => [r.id, (ITEMS[r.id] && ITEMS[r.id].v) || 0])), seen: o.seen });
  if (o.sort === 'rarity') found.sort((a, b) => rungOf(b.id) - rungOf(a.id));
  const counts = { all: found.length + pieces.length, rares: pieces.length };
  for (const [id] of IRON_CATS.slice(1)) counts[id] = found.filter((r) => inGroup(r.id, id)).length + (id === 'gear' ? pieces.length : 0);
  const rares = o.sort === 'rarity' ? pieces.slice().sort((a, b) => (RANK[standingOf(b)] || 0) - (RANK[standingOf(a)] || 0)) : o.sort === 'value' ? pieces.slice().sort((a, b) => (b.sell || 0) - (a.sell || 0)) : pieces;
  return { counts, rares: o.cat === 'all' || o.cat === 'rares' || o.cat === 'gear' ? rares : [], stacks: o.cat === 'rares' ? [] : found.filter((r) => inGroup(r.id, o.cat)) };
}

/** The sockets left empty: the open chest's, or every chest's; none under a tab or a search. */
export function spacesIn(store, bank, at, o) {
  if (o.query || o.cat !== 'all' || at.mode === 'next') return 0;
  return Math.max(0, at.mode === 'chest' ? at.chest.cap - (fillOf(store, bank).get(at.chest.id) || 0) : store.cap - bank.length - store.reserved);
}

/** A typed name as it is sent. */
export const tidyName = (v) => String(v || '').replace(/\u2019/g, '\'').replace(/\s+/g, ' ').trim();
/** Why the server's rule would refuse it (3 to 20 letters and digits, with spaces, hyphens, apostrophes, dots and underscores inside): a text key, or ''. Pure. */
export function nameWhy(v) {
  const n = tidyName(v);
  return n.length < 3 || n.length > 20 ? 'heroes.name_short' : /^[A-Za-z0-9][A-Za-z0-9 _'.-]*[A-Za-z0-9]$/.test(n) ? '' : 'heroes.name_charset';
}
