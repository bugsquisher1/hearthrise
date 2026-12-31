// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/model.js — WHAT THE BOOK KNOWS (?ui=iron): the catalogue as its pages read it, and this hero's own record.
//
//   library()            { creatures, grounds, items, sources, traits, seal }, read once a page from the same functions the Hunts window reads
//   recordOf(ctx, again) { kills(id), known(id), obtained(item), level, titles, ready (Slayer titles to claim, by creature),
//                         trophies (creature -> { name, kills } of the hero whose House trophy it is, when that isn't this one), chapters }: the server's, never a guess. With no kill log the
//                        record says `log: false`, and no page claims a creature is undiscovered or an item unfound
//   LISTS                the pages of each section, in the order they are turned
//
// Every fight number is a party of four's at a ground's opening Depth: Health, hits and XP for each hero, gold and drop chances for the party,
// as the Hunts window states them. PURE but for recordOf's one ask. Display only: nothing here gates, spends or stores.
// ════════════════════════════════════════════════════════════════════════
import { groundOfHunt } from '../../../data/hunt-grounds.js';
import '../../../data/text/late/book.js';
import { MONSTERS } from '../../../data/monsters.js';
import { ITEMS } from '../../../data/items.js';
import { SIGNATURES } from '../../../data/signatures.js';
import { chestHomes } from '../../../core/chest-signatures.js';
import { HUNT_INDEX } from '../../../data/hunts.js';
import { HUNT_ART_ALIAS } from '../../../data/monster-art.js';
import { DANGER_GROUNDS, RISKS, openStepOf } from '../../../data/danger.js';
import { attacksOf, FOE_ATTACK_SPELLS } from '../../../data/foe-attacks.js';
import { GLOSSARY, glossRow } from '../../../data/glossary.js';
import { t, hasText } from '../../../render/player-text.js';
import { sealOf } from '../../loot-odds.js';
import { monsterFactsOf, isMet } from '../../monster-facts.js';
import { groundPages, skillPages, traitPages, formulaPages, TRAIT_SLOTS } from '../../wiki-model.js';
import { chronicleOf } from '../../chronicle-model.js';
import { levelOf, titlesOf } from '../../../session/character-sections.js';
import { MASTERY, masteryRank } from '../../../data/mastery.js';
import { huntLog, logAnswered, mostKills } from '../hunt-log.js';
import { readyTitles } from '../../slayer-ready.js';
import { itemName } from '../../widgets/bits.js';

const PARTY = 4;
const opening = (hunt) => { const row = DANGER_GROUNDS[hunt]; return { size: PARTY, share: 1, ...(row ? { step: openStepOf(row) } : {}) }; };

/* the bands that stand first on a page: what a player hunts a creature for */
const RARE_BANDS = Object.freeze(['rare', 'trophy', 'key', 'signature']);
export const isRareBand = (band) => RARE_BANDS.includes(band);

function readCreature(id) {
  const f = monsterFactsOf(id, null, null, opening);
  /* `once`: met in the tutorial's own hunt alone, so its ranks of kills are nobody's to chase (Tyler 2026-12-25: "no one is gonna go through the tutorial 2k times") */
  return Object.assign(f, { once: f.homes.length > 0 && f.homes.every((h) => (groundOfHunt(h.hunt) || {}).rooms === true), role: MONSTERS[id].role || null, art: HUNT_ART_ALIAS[id] || id, drops: f.drops.map((d) => ({ id: d.id, band: d.band, chance: d.chance })).sort((a, b) => b.chance - a.chance) });
}

function readItem(id) {
  const it = ITEMS[id] || {}, sig = Object.hasOwn(SIGNATURES, id) ? SIGNATURES[id] : null, slot = (sig || it).slot || null;
  return { id, name: sig ? sig.name : itemName(id), slot: slot === 'ammo' ? null : slot, level: it.reqLv || null, value: Number(it.v) || 0, signature: !!sig,
    rarity: sig ? 'legendary' : ['uncommon', 'rare', 'epic', 'legendary'].includes(it.rarity) ? it.rarity : null };
}

let LIBRARY = null;
export function library() {
  if (LIBRARY) return LIBRARY;
  const creatures = new Map(Object.keys(MONSTERS).filter(isMet).map((id) => [id, readCreature(id)])), byLevel = (a, b) => a.level - b.level || Number(a.boss) - Number(b.boss);
  const grounds = new Map(groundPages(null).map((g) => [g.id, { ...g, region: (HUNT_INDEX[g.id] || {}).region || null, seal: (sealOf(g.id, PARTY) || { chance: () => null }).chance(1),
    creatures: [...creatures.values()].filter((c) => c.homes[0].hunt === g.id).sort(byLevel).map((c) => c.id) }]));
  const items = new Map(), sources = new Map(), item = (id) => { if (!items.has(id)) items.set(id, readItem(id)); return items.get(id); };
  for (const c of creatures.values()) for (const d of c.drops) { item(d.id); sources.set(d.id, [...(sources.get(d.id) || []), { creature: c.id, chance: d.chance }]); }
  for (const g of grounds.values()) for (const d of g.drops) item(d.id);
  for (const s of Object.values(chestHomes()).flat()) item(s.id);   // the Hearth Chest's own Signatures (./collection.js)
  for (const list of sources.values()) list.sort((a, b) => b.chance - a.chance || creatures.get(a.creature).level - creatures.get(b.creature).level);
  LIBRARY = { creatures, grounds, items, sources, traits: traitPages(), skills: skillPages(), formulas: formulaPages(null) };
  return LIBRARY;
}

/* a skill with a page here: the Level, then the skills a fight trains */
const FIGHTING = Object.freeze(['level', 'melee', 'ranged', 'magic', 'defense']);
/** The Hunting Grounds section's two pages on Depth itself (./page-depth.js), before the grounds. */
export const DEPTH_PAGES = Object.freeze(['depth', 'risk']);
export const isDepthPage = (id) => DEPTH_PAGES.includes(id);
/** The section's page on whom a creature attacks (./page-targets.js), after them; and every page there that is no ground's. */
export const TARGETS = 'targeting';
export const isGuidePage = (id) => id === TARGETS || isDepthPage(id);
/** The Traits section's two pages on moving and changing a Trait. */
export const HOW_TO = Object.freeze(['carry_over', 'reroll']);
export const FORMULAS = Object.freeze(['rating', 'blow', 'hit', 'mon_blow', 'mon_hit', 'level_curve', 'skill_xp', 'party_xp', 'death', 'max', 'mon_max']);
export const SECTIONS = Object.freeze(['bestiary', 'collection', 'grounds', 'traits', 'chronicle', 'skills', 'glossary', 'formulas']);
/** Map(key -> [rows]) in the order the keys first come. @template T @param {Iterable<T>} rows @param {(row: T) => any} keyOf @returns {Map<any, T[]>} */
export function groupBy(rows, keyOf) {
  const out = new Map();
  for (const r of rows) { const k = keyOf(r), had = out.get(k); if (had) had.push(r); else out.set(k, [r]); }
  return out;
}
/* THE GLOSSARY'S WORDS as the new UI says them (text/book.js word_, tip_); a word with no row there keeps the game's own (render/gloss.js) */
const TIP_VARS = Object.freeze({ risk: () => ({ careful: RISKS.careful.fallPm / 10, steady: RISKS.steady.fallPm / 10, bold: RISKS.bold.lastPm / 10 }) });
export const wordOf = (id) => t(hasText('book.word_' + id) ? 'book.word_' + id : 'glossary.word_' + id);
export function tipOf(id) {
  const row = glossRow(id), vars = TIP_VARS[id] || row.vars;
  return t(hasText('book.tip_' + id) ? 'book.tip_' + id : 'glossary.tip_' + id, vars ? vars() : undefined);
}

const byName = (name) => (a, b) => name(a).localeCompare(name(b));

/** The pages of section `sec` in the order they are turned. `items` is the Bestiary's own second list. */
export const LISTS = Object.freeze({
  bestiary: () => [...library().grounds.values()].flatMap((g) => g.creatures),
  grounds: () => [...DEPTH_PAGES, TARGETS, ...library().grounds.keys()],
  traits: () => [...TRAIT_SLOTS, ...HOW_TO],
  chronicle: () => chronicleOf(null).pages.map((p) => p.id),
  skills: () => FIGHTING.filter((id) => library().skills.some((s) => s.id === id)),
  glossary: () => GLOSSARY.map((r) => r.id).sort(byName(wordOf)),
  formulas: () => FORMULAS.filter((id) => library().formulas.some((f) => f.id === id)),
  items: () => [...library().sources.keys()].sort(byName((id) => library().items.get(id).name)),
});

/** What the server says of this hero (the header). `again` runs once a new answer is in. */
export function recordOf(ctx, again) {
  const cs = ctx.character, log = cs ? huntLog(ctx, again) : null, mine = log && log.kills[cs.slot] ? log.kills[cs.slot] : {}, lv = cs ? levelOf(cs) : null, story = chronicleOf(cs), titles = cs ? titlesOf(cs) : null;
  const kills = (id) => mine[id] || 0, hung = [...mostKills(ctx, log)].filter(([id, o]) => o.slot !== cs.slot && masteryRank(id, o.kills) >= MASTERY.length && masteryRank(id, kills(id)) < MASTERY.length);
  return { waiting: !!cs && !logAnswered(ctx.account), log: !!log, most: (id) => Math.max(0, ...Object.values(log ? log.kills : {}).map((k) => k[id] || 0)), kills, known: (id) => !log || kills(id) > 0, rank: (id) => (log ? masteryRank(id, kills(id)) : 0), obtained: (item) => (log ? log.items.has(item) : null), finds: log ? log.finds : null,
    level: lv ? lv.level : null, titles: titles ? titles.rows : [], slayer: !!titles && titles.slayer, ready: log ? readyTitles(titles, mine) : [], story,
    trophies: Object.fromEntries(hung.map(([id, o]) => [id, { name: o.by, kills: o.kills }])) };
}

/** The attacks of creature `id` that a Counter stops, while this account has them: [{ id, name, does, counter, kills }]. `counter` is the ability's id once
 *  learned, by one hero's kills; null until then, and while the server has not said. */
export const attackRows = (rec, id) => attacksOf(id).map((a) => {
  const known = rec.log && rec.most(id) >= a.kills, { n, counter } = FOE_ATTACK_SPELLS[a.id];
  return { ...a, name: n, counter: known ? counter : null };
});

/** Everything of the record a page shows, as one string: the open page is drawn again when it changes. */
export const recordKey = (r) => JSON.stringify([r.log, r.level, r.story.key, r.titles.map((x) => [x.id, x.have, x.held, x.worn]), r.slayer, r.trophies, r.log && LISTS.bestiary().map(r.kills), r.log && [...library().items.keys()].filter(r.obtained), r.finds && [...r.finds.trait, ...r.finds.signature].map(([id, f]) => [id, f.n])]);
