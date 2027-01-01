// ════════════════════════════════════════════════════════════════════════
// src/render/source-names.js — WHAT A HUNT EVENT'S SOURCE IS CALLED (lane/client-talent-floaters, 2026-11-23).
//
// PURE. A hunt event names what did it by id: a `dmg` or a `heal` its `ability`, a status event its `status`. That id is not
// always a move: a Mending tick names its status, a Signature's heal the Signature, an overkill its engine piece. One reader for every surface that writes the id as words (the combat log,
// the analyzer's attacks, the hunt report's healing), in this order:
//   a move              src/data/abilities.js moveName (a move that is gone keeps its name: an old hunt's Mend)
//   a monster's spell   src/data/monster-spells.js `n`; on a formula ground its role's (src/data/monster-roles.js roleSpellRow: `mf_brute`)
//   an Ultimate with no button   src/data/roads.js ALWAYS_ON `n`: what the Hunt Report counts under its id
//   a status            src/data/statuses.js `name` (a status is a row, and its name is the row's)
//   an engine piece     src/data/text/fight.js piece_<id> (a blow the engine names itself: reactions.js `reflect`, `carry`)
//   a worn Signature    its row's `name` (src/data/signatures.js): a heal its rule made (signature-rules.js) carries the Signature's id
//   a worn Trait        its row's `name` (src/data/traits.js through gear-steps.js): a `dmg` or `heal` event's `tr` names the Traits that
//                       held on it (src/core/hunt/trait-rules.js), on a hero that wears a Trait piece (live in v0.3.0)
//   a worn imbuement    its row's `name` (src/data/imbue-rules.js): a worn Leech's heal names it (src/core/hunt/imbue-leech.js, damage.js
//                       landHit). DARK: none is worn while the imbuements switch is off
//
//   nameOf(id)       the name, or null when nothing names `id` (tests/hunt-event-names.mjs holds every id the engine emits named)
//   sourceName(id)   the name, else the id spelled out: a source this build does not know still reads as words, never as a code
//   traitNames(ev)   the names of the Traits an event's `tr` lists, in its order ([] for none)
//   traitName(id)    a Trait's name, or null for an id no Trait has (a dropped piece's notice, src/social/chat-lines.js)
//   traitRule(id, rank)   what a Trait does at a rank, in a player's words: its row's `tip` with the rank's shown percent
//                    (GEAR_STEPS.shownPct; lane/traits-live: a piece's card names its rule, not its name alone), or null
//   traitRuleOver(id, ranks)  the same rule with the percent of each rank a find may roll
//   groundCells(hunt)   the Trait slots a Rare found on that hunting ground may be of, each with the ids of the Traits it may carry
//   groundTraits(hunt)  the names of the Traits a Rare found on that hunting ground may carry ([] for none): the cells the server rolls
//                    there (the Trait slots it drops, drop-rate.js traitSlotsDropped, on an open Danger ground with a rank to roll; the server's hr_piece_traits
//                    source and hr_piece_bases slots, generated from the same rows; tests/hunt-list-traits.mjs holds the two equal)
//   traitUse(id)     what its rule raises, for which kind of move, and the key it never stacks with, or null
//   traitGain(id, rank)   the one number in it, "+1.5%": what a rank is worth, said short; null when its sentence holds none
//   traitHomes()     every Trait in the Book's terms, [{ id, name, slot, seat, ground, ranks, fixed }]: `ground` the hunting ground it drops on
//                    today and `ranks` the depth each rank it drops at starts on there ([1, 8]: rank I from depth 1, rank II from depth 8),
//                    or null and [] for a Trait no open ground drops (the same cells groundTraits reads, so no page sends a hero after one);
//                    `fixed` the named items that always carry it, [{ item, rank }], whether or not a player can find them
//   itemTraits(id)   the Traits a plain item always carries, [{ id, rank }] ([] for none): a named piece's (a Tower weapon, the
//                    Barrow-King's Mantle; gear-steps.js fixedTraitsOf, the server's hr_piece_fixed), so a screen names them through
//                    this one door (tests/gear-steps.mjs GS-6), as it names a piece's (lane/d-tower-chests)
// ════════════════════════════════════════════════════════════════════════
import { moveName } from '../data/abilities.js';
import { spellRow } from '../data/monster-spells.js';
import { roleSpellRow } from '../data/monster-roles.js';
import { STATUSES } from '../data/statuses.js';
import { ALWAYS_ON } from '../data/roads.js';
import { SIGNATURES } from '../data/signatures.js';
import { TRAITS, GEAR_STEPS, fixedTraitsOf, traitSizeOf } from '../data/gear-steps.js';
import { IMBUE_RULES } from '../data/imbue-rules.js';
import { DANGER_GROUNDS } from '../data/danger.js';
import { JEWEL_PERKS } from '../data/jewelry.js';
import { dec } from '../data/lang.js';
import { OPEN_GROUNDS } from '../data/hunt-grounds.js';
import { traitSlotsDropped } from '../core/drop-rate.js';
import { t, hasText } from './player-text.js';

/** The name of hunt event source `id` (the header's order), or null when nothing names it. */
export function nameOf(id) {
  if (typeof id !== 'string' || !id) return null;
  const move = moveName(id);
  if (move) return move;
  const spell = spellRow(id);
  if (spell) return spell.n;
  const derived = roleSpellRow(id);
  if (derived) return derived.n;
  const kept = Object.values(ALWAYS_ON).find((a) => a.id === id);
  if (kept) return kept.n;
  if (Object.hasOwn(STATUSES, id)) return STATUSES[id].name;
  if (hasText('fight.piece_' + id)) return t('fight.piece_' + id);
  if (Object.hasOwn(SIGNATURES, id)) return SIGNATURES[id].name;
  if (Object.hasOwn(TRAITS, id)) return TRAITS[id].name;
  if (Object.hasOwn(IMBUE_RULES, id)) return IMBUE_RULES[id].name;
  return null;
}

/** The names of the worn Traits event `ev` says held on it (its `tr`, comma-joined ids), in its order; [] for none. */
export function traitNames(ev) {
  const tr = ev && typeof ev.tr === 'string' && ev.tr ? ev.tr.split(',') : [];
  return tr.map((id) => sourceName(id));
}

/** Trait `id`'s name (the header's traitName), or null for an id no Trait has. */
export const traitName = (id) => (typeof id === 'string' && Object.hasOwn(TRAITS, id) ? TRAITS[id].name : null);
/** The gear slot a Trait sits in (the Talents window lists three beside each Road), else null. */
export const traitSlot = (id) => (typeof id === 'string' && Object.hasOwn(TRAITS, id) ? TRAITS[id].slot : null);

/** The seat Trait `id` is sized on (its `best.seat`: the role a Rare carrying it suits, src/shell/piece-suits.js), or null for an id no
    Trait has. */
export const traitSeat = (id) => (typeof id === 'string' && Object.hasOwn(TRAITS, id) && TRAITS[id].best ? TRAITS[id].best.seat || null : null);

/** What a Trait's rule raises, or null for an id no Trait has: { raises: 'offense' | 'defense' | 'heal', move (only that kind of move, or null),
    key (Traits of one key never stack), party (one copy counts for the whole party), users (the only seats it helps, or null),
    when (its rule), does (what it does in place of a percent, or null) }: Item Details reads which heroes a Trait helps (src/shell/item-verdicts.js). */
export const traitUse = (id) => (typeof id === 'string' && Object.hasOwn(TRAITS, id) ? { raises: TRAITS[id].raises, move: TRAITS[id].move || null, key: TRAITS[id].key, party: TRAITS[id].scope === 'party', users: TRAITS[id].users || null, when: TRAITS[id].when } : null);

/** Does worn Trait `w` leave Trait `tr` nothing to do for this hero, both { id, rank }? The engine's key rule (core/hunt/trait-rules.js): of one key and one reach only the larger
    counts. A party-wide one worn beside the hero's own is kept for the allies, so it is never covered by it; it covers the hero's own only where both wait on the very same thing. */
export function traitCovered(tr, w) {
  const a = TRAITS[tr.id], b = TRAITS[w.id];
  if (!a || !b || a.key !== b.key) return false;
  if (a.scope === b.scope) return w.rank >= tr.rank;
  return b.scope === 'party' && JSON.stringify(a.when) === JSON.stringify(b.when) && traitSizeOf(b).steps[w.rank - 1] >= traitSizeOf(a).steps[tr.rank - 1];
}

/** Each rank's percent over the Traits `ids`, as their tips show it, in order (the Book's table of ranks): "1.5", or "1.5–4" where they differ in size. */
/* (an act's amount is no percent of damage: traits.js `does`) */
export const rankPercents = (list, ids = list.filter((id) => !TRAITS[id].does)) => GEAR_STEPS.traitSteps.map((_, i) => { const all = ids.map((id) => traitSizeOf(TRAITS[id]).shown[i]), lo = dec(Math.min(...all)), hi = dec(Math.max(...all)); return lo === hi ? lo : lo + '–' + hi; });

/** What Trait `id` does at `rank` (1 to 3; the header's traitRule), or null for an id no Trait has. */
export function traitRule(id, rank) {
  if (typeof id !== 'string' || !Object.hasOwn(TRAITS, id) || typeof TRAITS[id].tip !== 'string') return null;
  const shown = GEAR_STEPS.shownPct, i = Math.max(0, Math.min(shown.rank.length, Number.isInteger(rank) ? rank : 1) - 1);
  return TRAITS[id].tip.replace('{pct}', dec(traitSizeOf(TRAITS[id]).shown[i])).replace('{gain}', dec(traitSizeOf(TRAITS[id]).gainShown[i]));
}

/** traitRule for a piece that may roll any of `ranks`: "+1.5/2.5% damage", one percent a rank. */
export function traitRuleOver(id, ranks) {
  if (!Object.hasOwn(TRAITS, id) || typeof TRAITS[id].tip !== 'string') return null;
  const size = traitSizeOf(TRAITS[id]), over = (list) => [...new Set(ranks.map((r) => dec(list[r - 1])))].join('/');
  return TRAITS[id].tip.replace('{pct}', over(size.shown)).replace('{gain}', over(size.gainShown));
}

/** The first signed percent of Trait `id`'s sentence at `rank` (the header's traitGain), or null. */
export function traitGain(id, rank) {
  const m = /[+\-\u2212]\d+(?:[.,]\d+)?\s?%/.exec(traitRule(id, rank) || '');
  return m ? m[0] : null;
}

/** The Traits plain item `id` always carries (the header's itemTraits), [{ id, rank }]; [] for none. */
export const itemTraits = (id) => fixedTraitsOf(id);

/* the Trait slots an open hunting ground `g` (an OPEN_GROUNDS row) drops a piece of, with a rank to roll: the roller's own rule */
const slotsRolled = (g) => (g && Object.hasOwn(DANGER_GROUNDS, g.id) && DANGER_GROUNDS[g.id].maxRank >= 1 ? traitSlotsDropped(g, GEAR_STEPS.traitSlots) : []);

/** The Depth each Trait rank opens at on ground `hunt` (a DANGER_GROUNDS id), the first rank first; [] where no Trait drops. */
export const rankDepthsOf = (hunt) => (Object.hasOwn(DANGER_GROUNDS, hunt) ? GEAR_STEPS.rankDepths.slice(0, DANGER_GROUNDS[hunt].maxRank) : []);

/** Every Trait and where it drops today (the header's traitHomes), in the Trait rows' order. */
export function traitHomes() {
  const open = new Map();
  for (const [hunt, g] of Object.entries(OPEN_GROUNDS)) for (const slot of slotsRolled(g)) open.set(g.id + ':' + slot, hunt);
  return Object.entries(TRAITS).map(([id, row]) => {
    const ground = open.get(row.source + ':' + row.slot) || null;
    return { id, name: row.name, slot: row.slot, seat: traitSeat(id), ground, ranks: ground ? rankDepthsOf(row.source) : [],
      fixed: Object.entries(row.fixedOn || {}).map(([item, rank]) => ({ item, rank })) };
  });
}

/** The cells the server rolls a Rare from on hunting ground `huntId`, { Trait slot: [Trait ids] }; {} for a ground that rolls none. */
export function groundCells(huntId) {
  const g = Object.hasOwn(OPEN_GROUNDS, huntId) ? OPEN_GROUNDS[huntId] : null;
  return Object.fromEntries(slotsRolled(g).map((s) => [s, Object.keys(TRAITS).filter((id) => TRAITS[id].source === g.id && TRAITS[id].slot === s)]).filter(([, ids]) => ids.length));
}

/* hunt ground id -> the names of the Traits a Rare found there may carry, read once a ground */
const ON_GROUND = new Map();
/** The names of the Traits a Rare piece found on hunting ground `huntId` may carry (the header's groundTraits), by Trait slot then name;
    [] for a ground that rolls none. */
export function groundTraits(huntId) {
  if (typeof huntId !== 'string') return [];
  if (ON_GROUND.has(huntId)) return ON_GROUND.get(huntId);
  const names = Object.freeze(Object.values(groundCells(huntId)).flatMap((ids) => ids.map((id) => TRAITS[id].name).sort()));
  ON_GROUND.set(huntId, names);
  return names;
}

/* item slot -> the ids of the Traits a Rare of it may roll on an open ground, by name */
/** Every equip slot some Trait rolls on. */
export const traitSlots = () => [...new Set(Object.values(TRAITS).map((x) => x.slot))];

const BY_SLOT = new Map();
/** The Traits a Rare piece of equip slot `slot` may carry, as ids sorted by name (a piece Wanted's choices); [] for a slot none roll on. */
export function slotTraits(slot) {
  if (BY_SLOT.has(slot)) return BY_SLOT.get(slot);
  const live = new Set(Object.values(OPEN_GROUNDS).filter((g) => g && Object.hasOwn(DANGER_GROUNDS, g.id) && DANGER_GROUNDS[g.id].maxRank >= 1).map((g) => g.id));
  const ids = Object.freeze(Object.keys(TRAITS).filter((id) => TRAITS[id].slot === slot && live.has(TRAITS[id].source))
    .sort((a, b) => String(nameOf(a)).localeCompare(String(nameOf(b)))));
  BY_SLOT.set(slot, ids);
  return ids;
}

const spelled = (id) => { const s = String(id).replace(/_/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };

/** The name of `id`, else the id spelled out ("Frozen ground"), never blank. */
export function sourceName(id) {
  return nameOf(id) || spelled(id);
}

/** What wearing item `a` in place of `b` does to its perks, as a compare's rows: a perk is a side-grade's worth (Farmhouse Crook read
    "−1 Magic damage" against the Practice Staff and nothing else, played 2026-12-22). */
export const perkSwaps = (a, b) => Object.keys(JEWEL_PERKS).flatMap((p) => {
  const pm = ((a && a.jewelPerks && a.jewelPerks[p]) || 0) - ((b && b.jewelPerks && b.jewelPerks[p]) || 0);
  return pm ? [{ label: JEWEL_PERKS[p].name, delta: pm / 1000, text: (pm > 0 ? '+' : '\u2212') + dec(Math.round(Math.abs(pm)) / 10) + '%' }] : [];
});
