// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/collection.js — WHAT THERE IS TO FIND ON EACH GROUND, AND WHAT THIS ACCOUNT HAS FOUND (?ui=iron): the Book's Collection.
//
//   shelves()            Map(id -> { id, name, signs: [{ id, chance, from }], rares: [the same], traits: [{ id, name, slot }] }): a hunting ground each,
//                        in the Book's own order, then the Hearth Chest's Signatures. A ground with nothing of its own to find has none
//   countOf(shelf, rec)  { traits: [n, of], signs: [n, of], rares: [n, of], all: [n, of] }, each n null until the server says what was found
//   newestOf(rec, max)   the last Traits and Signatures found for the first time, newest first: [{ kind, id, name, shelf, n, level, at }]
//
// A Rare Drop is counted when one ground alone drops it and it is no plain gear of a tier: what a ground is remembered by. A Trait stands on
// the ground its Seals come from. What was found is hr_hunt_log's (3620-collection.sql, 1647): nothing here guesses or stores. PURE.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/book.js';
import { GEAR_ITEMS } from '../../../data/gear-tiers.js';
import { SIGNATURES } from '../../../data/signatures.js';
import { chestHomes } from '../../../core/chest-signatures.js';
import { t } from '../../../render/player-text.js';
import { library } from './model.js';

/** The Collection's first page, over every ground, and the shelf of what no creature drops. */
export const ALL_FINDS = 'all';
export const CHEST = 'hearth_chest';

const best = (rows) => [...rows.reduce((m, d) => (m.has(d.id) && m.get(d.id).chance >= d.chance ? m : m.set(d.id, d)), new Map()).values()];

let SHELVES = null;
export function shelves() {
  if (SHELVES) return SHELVES;
  const lib = library(), rare = (g) => best(g.drops.filter((d) => d.from)), at = new Map();
  for (const g of lib.grounds.values()) for (const d of rare(g)) at.set(d.id, (at.get(d.id) || 0) + 1);
  const named = (id) => at.get(id) === 1 && !Object.hasOwn(GEAR_ITEMS, id);
  SHELVES = new Map();
  for (const g of lib.grounds.values()) {
    const all = rare(g), signs = all.filter((d) => lib.items.get(d.id).signature), rares = all.filter((d) => !lib.items.get(d.id).signature && named(d.id));
    const traits = lib.traits.filter((x) => x.home && x.home.hunt === g.id).map((x) => ({ id: x.id, name: x.name, slot: x.slot }));
    if (signs.length + rares.length + traits.length) SHELVES.set(g.id, { id: g.id, name: g.name, signs, rares, traits });
  }
  const chest = Object.values(chestHomes()).flat().map((s) => ({ id: s.id, chance: s.ppm / 1e6, from: null }));
  if (chest.length) SHELVES.set(CHEST, { id: CHEST, name: t('book.hearth_chest'), signs: chest, rares: [], traits: [] });
  return SHELVES;
}

export const shelfIds = () => [ALL_FINDS, ...shelves().keys()];

/** The record's own row of a find, { n, hunt, slot, level, at }, or null for one not found yet. */
export const foundOf = (rec, kind, id) => (rec.finds && rec.finds[kind].get(id)) || null;

const sum = (pairs) => pairs.reduce(([n, of], [a, b]) => [n === null || a === null ? null : n + a, of + b], [0, 0]);
export function countOf(shelf, rec) {
  const tally = (list, has) => [has ? list.filter((x) => has(x.id)).length : null, list.length], kept = (kind) => (rec.finds ? (id) => rec.finds[kind].has(id) : null);
  const traits = tally(shelf.traits, kept('trait')), signs = tally(shelf.signs, kept('signature')), rares = tally(shelf.rares, rec.finds ? rec.obtained : null);
  return { traits, signs, rares, all: sum([traits, signs, rares]) };
}
/** Every shelf counted together. */
export function countAll(rec) {
  const each = [...shelves().values()].map((s) => countOf(s, rec));
  return Object.fromEntries(['traits', 'signs', 'rares', 'all'].map((k) => [k, sum(each.map((c) => c[k]))]));
}

export function newestOf(rec, max) {
  if (!rec.finds) return [];
  const home = new Map(), out = [];
  for (const s of shelves().values()) { for (const x of s.traits) home.set(x.id, [s.id, x.name]); for (const x of s.signs) home.set(x.id, [s.id, SIGNATURES[x.id].name]); }
  for (const kind of ['trait', 'signature']) for (const [id, f] of rec.finds[kind]) if (home.has(id)) out.push({ kind, id, name: home.get(id)[1], shelf: home.get(id)[0], n: f.n, level: f.level, at: f.at });
  return out.sort((a, b) => b.at - a.at || (a.name < b.name ? -1 : 1)).slice(0, max);
}
