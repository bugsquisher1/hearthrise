#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gear-steps.mjs — PLAIN GEAR IN STEPS AND THE 40 TRAITS ARE WELL-FORMED, AND THE TRAITS STAY HIDDEN
// (designer, lane/g-gear-steps and lane/traits-20 2026-11-22; src/data/gear-steps.js, src/data/traits.js, 04-math-strategy.md section 10,
// 12-targets.md sections 3.3 and 8, docs/design/redesign/14-trait-candidates.md: Tyler picked all 40).
//
//   GS-1  THE SLOT WEIGHTS: one positive whole permille for every equip slot (src/data/gathering.js EQUIP_SLOTS, ammo excluded) and no
//         other, summing to exactly 1000, so a whole kit at item Level X is a gear part of X. A two-handed weapon names real slots
//   GS-2  THE TIER: tierSteps a positive whole number, tierLevel(t) = t x tierSteps, wearAhead whole and inside one tier
//         GS-3 also: the Trait rank a ground rolls by its entry Level (maxRankAt, rankFrom: ranks open at entry 1, 40, 85) and carry-over
//         onto the same slot at the same tier or higher; GS-5: every scale ground's entryLevel is its hunt's band floor and maxRank maxRankAt's
//   GS-3  THE TRAIT BUDGET (04 section 10's five guards as numbers): three ranks rising, rank 1 to rank 3 under a third of a tier (so a
//         rank 3 on an old base loses to a rank 1 on the next), conditionalStepsMax (the most one source gives) at least rank 3 and at most a tier, the average
//         share and the dominance share inside (0, 1000), three rank depths starting at depth 1 inside the band, pity on the Rare roll,
//         a trade's gain ranks rising, each over its cost, its net at most one rank and its gain under the cap, and every percent a
//         tooltip shows within a quarter of a point of its steps at the Danger scale's powerStep (the steps are the source)
//   GS-4  A TRAIT IS A RULE: a name of its own (no item, no other Trait, no filler word), a Trait slot whose equip slots have weight,
//         offense / defense / heal, a scope, a `when` in the bar's own conditions (a known metric, one of its operators, a value its
//         picker allows, a known subject (or the Trait's own, TRAIT_SUBJECTS, which the rule editor never offers), a real effect) and never the always-true one (in_fight: a rule that is always on is a
//         number), its best seat a real seat on its own source, a source that is a hunting ground or a Catacomb wing, a tooltip in the
//         genre style ('+{pct}%' or '−{pct}%' by what it raises, 'Party: ' exactly when party-wide, '{gain}' exactly on a trade, no
//         sentence, no semicolon, no dash), a trade only on offense, and a Trait that pays for running low (item_qty at most or under)
//         counts only on a hunt started with at least twice its threshold
//   GS-5  THE POOL: the 40 of 14-trait-candidates.md by number, name and ground; every Trait slot holds 2 or more Traits of 2 or more
//         keys (so a Very Rare can roll), every similar group the doc lists shares one key, no Very Rare pair shares a key, every
//         ground's pool serves 2 or more seats (one not open yet is read as it opens, movesTo); every scale ground's gearLevel is a whole tier and its traits are exactly its pool;
//         THE ROLL (GEAR_STEPS.traitRoll, 24-content-pipeline.md G8): slot first, then the (ground, slot) cell, no cell over cellMax
//         NO SHADOW: no Trait works only while another of its slot and kind already does, or the narrower one is never worth finding
//         (2026-12-23: Stand Between moved to 70% and shut Barred Door and Hangman's Knot out of every shield). SHADOWS names the ones agreed
//   GS-6  ONE DOOR: the only files under src/ or supabase/functions/ that import gear-steps.js are src/data/danger.js, the roller
//         src/core/trait-roll.js, the worn-Trait rules src/core/hunt/trait-rules.js and the hunt view's name resolver
//         src/render/source-names.js (an event's `tr`, on a hero that wears a Trait piece), the Book (src/shell/wiki-model.js), the cache
//         catalogue (src/core/ground-caches.js) and the Character screen's Trait sentence (src/render/trait-lines.js) and its Damage tab (src/shell/hit-numbers.js), the only one that
//         imports traits.js is gear-steps.js (the generated lists src/app/game-modules.js, what to preload, and src/app/word-tables.js, whose words a language replaces, may name both), and no other src
//         file names a Trait's id or name (no drop table, item, text or screen). src/data/road-says.js lists three Traits beside each
//         Road of the Talents window (owner approved 2026-12-23): by id only, never by name
//
//   node tests/gear-steps.mjs            the guard
//   node tests/gear-steps.mjs --mutate   each rule driven red by a defect planted on a copy of the data
//
// mutant-anchors: none — every mutant edits an in-memory copy of the rows (structuredClone), never a file
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-2, step "Gear steps - slot weights, the tier, five hidden Traits (33 mutants)"):
//  PLAIN GEAR IN STEPS AND THE FIRST FIVE TRAITS (designer, lane/g-gear-steps): the slot weights sum to one, a tier is tierSteps,
//  the Trait budget holds 04 section 10's guards, each Trait is a rule in the bar's own conditions, and the sample stays hidden.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { GEAR_STEPS, tierLevel, maxRankAt, traitSizeOf } from '../src/data/gear-steps.js';
import { LEDGER_SLICES } from '../src/data/power-ledger.js';
import { HUNT_INDEX } from '../src/data/hunts.js';
import { TRAITS, traitPool } from '../src/data/traits.js';
import { DANGER, DANGER_GROUNDS, DEPTHS } from '../src/data/danger.js';
import { GROUND_PACKS } from '../src/data/grounds/index.js';
import { EQUIP_SLOTS } from '../src/data/gathering.js';
import { METRICS, OPERATORS, EFFECT_IDS } from '../src/data/condition-metrics.js';
import { HUNT_ROLES } from '../src/data/hunt-roles.js';
import { ITEMS } from '../src/data/items.js';
import { veryRarePairs } from '../src/core/trait-roll.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* the two grounds 12-targets.md section 7 makes of the Catacombs in wave 2; a Trait may name them before their rows exist */
const PLANNED_SOURCES = Object.freeze(['catacomb_bone_wing', 'catacomb_flooded_wing']);
/* NO SHADOW (GS-5): does every moment `a` holds also hold `b`? Read for the metrics whose lines nest. */
const NESTS = {
  allies_below: (a, b) => a.op === 'gte' && b.op === 'gte' && a.value >= b.value && Number(a.subject.slice(6)) <= Number(b.subject.slice(6)),
  enemy_casting: (a, b) => a.value >= b.value && (a.subject === b.subject || b.subject === 'any'),
};
const nests = (a, b) => a.metric === b.metric && (NESTS[a.metric] ? NESTS[a.metric](a, b)
  : a.op === b.op && (a.subject || '') === (b.subject || '') && (a.op === 'lt' ? a.value <= b.value : a.op === 'gt' ? a.value >= b.value : a.value === b.value));
/* (a narrower Trait of a larger size is a choice, not a shadow: Field Dressing's 4% beside Briar Salve's 1.5%, 2026-12-24) */
const top = (t, d) => (t.size ? (d.GEAR_STEPS.traitSizes[t.size] || { steps: [] }).steps : d.GEAR_STEPS.traitSteps)[2];   // (a size nobody wrote is GS-3's to refuse, not a throw here)
const shadows = (a, b, d) => top(a, d) <= top(b, d) && a.slot === b.slot && a.raises === b.raises && !a.trade && !b.trade && (!b.move || b.move === a.move) && nests(a.when, b.when) && !nests(b.when, a.when);
/* the shadows agreed, narrow Trait first */
const SHADOWS = ['banked_coals<low_lamp', 'first_blast<scatter_the_pack'];
/* THE TRAITS' OWN SUBJECTS: a value only the named Trait reads (the engine takes the number from the word, conditions.js allies_below). The
   rule editor lists exactly METRICS' subjects and the server's slot check holds the same ones (2026-10-25-action-conditions.sql on), so
   one of these in METRICS would offer players a rule the server refuses: GS-4 holds it out */
const TRAIT_SUBJECTS = Object.freeze({ allies_below: Object.freeze({ under_65: 'drowned_oath' }) });
/* the Traits' own conditions (trait-rules.js whenHolds): no bar reads one, so the rule editor must never offer it either */
/* what a Trait may DO in place of raising a blow (traits.js `does`, src/core/hunt/trait-acts.js; tests/hunt-core/trait-acts.mjs plays each) */
const ACTS = Object.freeze(['wide', 'linger', 'give_back', 'overheal', 'crust', 'repeat']);
const TRAIT_METRICS = Object.freeze([{ id: 'front_pair', value: 'bool', ops: ['eq'] }, { id: 'hauled', value: 'bool', ops: ['eq'] }, { id: 'attackers', value: 'count', ops: ['gte'], range: [1, 25] },
  ...['shielded', 'own_shield', 'on_fire', 'own_alone'].map((id) => ({ id, value: 'bool', ops: ['eq'] }))]);
const RAISES = new Set(['offense', 'defense', 'heal']);
const SCOPES = new Set(['self', 'party']);
const MOVES = new Set(['area', 'spell', 'ranged']);
const BANNED = /\b(shadow|void|ancient|eternal|dark|forgotten)\b|of doom|of the abyss/i;
/* who may name each file: the scale's grounds read the gear table, the gear table re-exports the Traits, and the generated preload list */
const IMPORTERS = Object.freeze({
  /* the roller (lane/drop-formula) reads the Traits to roll them: tests/drop-formula.mjs DF-6 holds that only the server's switch hands it a
     roll. The engine's worn-Trait rules (lane/traits-in-engine) read them to play them and the hunt view's name resolver to name an event's
     `tr`: tests/hunt-core/trait-rules.mjs `live` holds that only the server's read hands a hero a worn Trait (live since lane/traits-live).
     The Book's Traits tab (wiki-model.js, lane/carry-rank) reads the Levels each rank drops from, the same rows the roller rolls by. The
     cache catalogue (src/core/ground-caches.js, lane/hunt-drops-3) reads each home ground's Traits and seats for tools/gen-ground-caches.mjs,
     the server's catalogue: the server alone rolls on it (tests/ground-caches-db.mjs). The Character screen's Trait sentence
     (src/render/trait-lines.js, ?ui=iron) reads the rule of a Trait the server's worn piece names (iron-facts.js) and its rank's shown
     percent; it names no Trait itself (the check below holds it to that). The Damage tab (src/shell/hit-numbers.js, 2026-12-25) builds the
     engine's own hero again to show a hit: the fixed Traits of what is worn and the tier size, by rule and never by name.
     A Signature's upgrade (src/core/signature-upgrade.js, 2026-12-24) reads its price dial there, and that a weapon with a fixed Trait is refused */
  'gear-steps.js': new Set(['src/shell/hit-numbers.js', 'src/core/signature-upgrade.js', 'src/data/danger.js', 'src/core/trait-roll.js', 'src/core/hunt/trait-rules.js', 'src/render/source-names.js', 'src/shell/wiki-model.js',
    'src/core/ground-caches.js', 'src/render/trait-lines.js', 'src/app/game-modules.js', 'src/app/word-tables.js']),
  /* A Rare's Works On (Tyler 2026-12-28): the hunt's report counts how often each worn Trait held and its card says it, both by the rule
     of the id the server names; neither names a Trait itself (the check below). */
  'traits.js': new Set(['src/core/hunt/report.js', 'src/shell/windows/inventory/works-on.js', 'src/data/gear-steps.js', 'src/app/game-modules.js', 'src/app/word-tables.js']),
});
/* (and the Portuguese of danger.js's own rows, the Traits' names its keys: src/data/text/pt-BR/data/danger.js, tests/lang-pack.mjs) */
const HOMES = new Set(['src/data/text/pt-BR/data/danger.js', 'src/data/text/pl-PL/data/danger.js', 'src/data/gear-steps.js', 'src/data/traits.js']);
/* (the Talents window's Traits beside each Road, by id: the name comes from its one row; tests/talents-iron.mjs TI-0 draws every one) */
/* first-rare.js: the id alone picks out the piece the Rat King gives (3641), whose Trait its card explains in the Trait's own words */
const BY_ID = new Set(['src/data/road-says.js', 'src/shell/windows/first-rare.js']);
/* the doc's words for a ground and a slot heading */
const DOC_GROUNDS = Object.freeze({
  'Muster Barrows': 'muster_barrows', 'Bellstone Cut': 'bellstone_cut', 'Hobb\'s Fell': 'hobbs_fell', 'The Saltings': 'the_saltings', 'Pyre Field': 'pyre_field', 'Krell\'s Hold': 'krells_hold', 'Carter\'s Rest': 'carters_rest',
  'Ox Road': 'ox_road', 'Wyvern Roost': 'wyvern_roost', 'Hask\'s Ford': 'hasks_ford', 'The Slake': 'the_slake', 'Bone Wing': 'catacomb_bone_wing', 'Flooded Wing': 'catacomb_flooded_wing',
  /* the early homes (lane loot-choices 2026-12-12): every ground rolls a Rare from Level 1 */
  'Mill Cellar': 'mill_cellar', 'Millrace Sewer': 'millrace_sewer', 'Meadowbrook Thicket': 'meadowbrook_thicket', 'Wickstead': 'wickstead',
  /* the five grounds for the last art pool (2026-12-15) */
  'The Tanyards': 'the_tanyards', 'Lime Kilns': 'lime_kilns', 'Sallow Moss': 'sallow_moss', 'Cobalt Delvings': 'cobalt_delvings', 'Gallowgate': 'gallowgate', 'Charwood': 'charwood', 'The Icehouse': 'the_icehouse', 'The Ash Gardens': 'ash_gardens',
  'Mosslight Glade': 'mosslight_glade', 'Coppercap Warrens': 'coppercap_warrens', 'Quickthorn Maze': 'quickthorn_maze', 'Greenfire Smelter': 'greenfire_smelter',
});
const DOC_SLOTS = Object.freeze({ Weapon: 'weapon', Shield: 'shield', Body: 'body', Legs: 'pants', Helmet: 'helmet', Boots: 'boots',
  Gloves: 'gloves', Belt: 'belt', Cape: 'cape', Necklace: 'necklace', Ring: 'ring', Earrings: 'earrings' });

function srcFiles() {
  const out = new Map();
  const walk = (abs, rel) => {
    for (const e of readdirSync(abs)) {
      const a = join(abs, e), r = rel + '/' + e;
      if (statSync(a).isDirectory()) walk(a, r);
      else if (/\.(m?js|ts)$/.test(e)) out.set(r, readFileSync(a, 'utf8'));
    }
  };
  walk(join(ROOT, 'src'), 'src');
  walk(join(ROOT, 'supabase', 'functions'), 'supabase/functions');
  return out;
}

/* THE VERY RARE PAIR RULE: the roller's own (src/core/trait-roll.js veryRarePairs), re-exported for the readers that took it from here */
export { veryRarePairs };
/* the catalogue is read with every ground open: a necklace's Traits all live on grounds still to come (what rolls today is drop-formula DF-4's) */
const everyGround = () => true;

/** The candidates doc as rows: { n, name, slot, source } by number, and the similar groups as lists of numbers. */
export function readDoc(text) {
  const rows = new Map();
  let slot = null;
  for (const line of text.split(/\r?\n/)) {
    const h = /^## (\w+)\s*$/.exec(line);
    if (h) slot = DOC_SLOTS[h[1]] || null;
    const m = /^\*\*(\d+)\. (.+?)(?: ✓)?\*\* · (.+?)\s*$/.exec(line);
    if (m) rows.set(Number(m[1]), { name: m[2], slot, source: DOC_GROUNDS[m[3]] || m[3] });
  }
  const similar = [];
  const at = text.indexOf('## Similar pairs');
  if (at >= 0) {
    for (const line of text.slice(at).split(/\r?\n/).slice(1)) {
      if (/^## /.test(line)) break;
      const ns = [...line.matchAll(/#(\d+)/g)].map((x) => Number(x[1]));
      if (ns.length > 1) similar.push(ns);
    }
  }
  return { rows, similar };
}

const pctOf = (steps, powerStep) => (Math.pow(1 + powerStep, steps) - 1) * 100;

/** Every problem with the rows. Pure on its argument, so --mutate plants on a copy. */
export function problems(d) {
  const out = [];
  const G = d.GEAR_STEPS;
  /* GS-1 */
  const slots = d.EQUIP_SLOTS.filter((s) => s !== 'ammo');
  const pm = G.slotPm || {};
  for (const s of slots) if (!Number.isInteger(pm[s]) || pm[s] <= 0) out.push('GS-1 slot ' + s + ' has no positive whole permille');
  for (const s of Object.keys(pm)) if (!slots.includes(s)) out.push('GS-1 ' + s + ' is not an equip slot');
  const sum = Object.values(pm).reduce((a, b) => a + b, 0);
  if (sum !== 1000) out.push('GS-1 the slot weights sum to ' + sum + ', not 1000');
  if (!Array.isArray(G.twoHand) || !G.twoHand.length || !G.twoHand.every((s) => pm[s])) out.push('GS-1 twoHand names a slot with no weight');
  /* GS-2 */
  if (!Number.isInteger(G.tierSteps) || G.tierSteps <= 0) out.push('GS-2 tierSteps is not a positive whole number');
  for (const t of [0, 1, 3, 9]) if (d.tierLevel(t) !== t * G.tierSteps) out.push('GS-2 tierLevel(' + t + ') is not ' + t + ' x tierSteps');
  if (!Number.isInteger(G.wearAhead) || G.wearAhead < 0 || G.wearAhead > G.tierSteps) out.push('GS-2 wearAhead is not whole inside one tier');
  /* GS-3 */
  const ts = G.traitSteps || [];
  if (ts.length !== 3 || !ts.every((x, i) => Number.isInteger(x) && x > 0 && (i === 0 || x > ts[i - 1]))) out.push('GS-3 traitSteps is not three rising whole ranks');
  else if ((ts[2] - ts[0]) * 3 >= G.tierSteps) out.push('GS-3 rank 1 to rank 3 spans a third of a tier or more');
  if (!(G.conditionalStepsMax >= ts[2] && G.conditionalStepsMax <= G.tierSteps)) out.push('GS-3 conditionalStepsMax is under rank 3 or over a tier');
  if (!(Number.isInteger(G.traitPower) && G.traitPower >= 1 && G.traitPower <= 3)) out.push('GS-3 traitPower is not a whole number of 1 to 3');
  /* A TRAIT'S OWN SIZE: three rising ranks over the plain ones, each within one source's most, the card's percent within a quarter point */
  for (const [k, z] of Object.entries(G.traitSizes || {})) {
    if (!['gear', 'synergy'].includes(z.slice)) out.push('GS-3 size ' + k + ' sits in no Trait slice');
    if (!z.steps.every((x, i) => Number.isInteger(x) && x > ts[i] && x <= G.conditionalStepsMax && (i === 0 || (z.top && i >= z.top ? x === z.steps[i - 1] : x > z.steps[i - 1])))) out.push('GS-3 size ' + k + ' is not three rising ranks (flat past its top) over the plain ones, each at most one source\'s most');
    if (!z.shown.every((x, i) => Math.abs(x - pctOf(G.traitPower * z.steps[i], d.DANGER.powerStep)) <= 0.25)) out.push('GS-3 size ' + k + ' shows a percent off its steps');
  }
  /* EVERY TRAIT COUNTS WHOLE (Tyler 2026-12-25): neither slice has a limit no card names */
  for (const s of ['gear', 'synergy']) if (d.LEDGER_SLICES[s].max !== null) out.push('GS-3 the ' + s + ' slice stops Traits at ' + d.LEDGER_SLICES[s].max + ' steps together, and no card says so');
  for (const [id, t] of Object.entries(d.TRAITS)) if (t.size !== undefined && !Object.hasOwn(G.traitSizes || {}, t.size)) out.push('GS-3 ' + id + ' has no such size');
  for (const k of ['traitAverageSharePm', 'dominanceMaxPm']) if (!(Number.isInteger(G[k]) && G[k] > 0 && G[k] < 1000)) out.push('GS-3 ' + k + ' is not inside (0, 1000)');
  const rw = G.veryRareRunaway || {};
  if (!(rw.cellsPm > G.dominanceMaxPm && rw.cellsPm < 1000 && rw.leadSteps >= ts[2] && rw.leadSteps <= G.tierSteps)) out.push('GS-3 veryRareRunaway bans a pair for being the best, or never bans one');
  const rd = G.rankDepths || [];
  if (rd.length !== ts.length || rd[0] !== 1 || !rd.every((x, i) => Number.isInteger(x) && x <= d.DEPTHS && (i === 0 || x > rd[i - 1]))) out.push('GS-3 rankDepths is not one rising start a rank from depth 1');
  if (!G.pity || G.pity.rare !== true) out.push('GS-3 the Rare roll has no pity');
  /* THE RANK A GROUND ROLLS (lane loot-choices 2026-12-12, replacing 19 section 2's ramp gate): rank r iff entry >= rankFrom[r - 1], the
     table rising whole Levels with rank 1 at Level 1, so every ground rolls a Rare; the design note's readings (rank 2 from entry 40 since the Ford opens there, 2026-12-13; rank 3
     from 85) at the starting values */
  const rf = G.rankFrom || [];
  if (rf.length !== ts.length || rf[0] !== 1 || !rf.every((x, i) => Number.isInteger(x) && (i === 0 || x > rf[i - 1]))) out.push('GS-3 rankFrom is not one rising entry Level a rank from Level 1');
  for (const e of [0, 1, 5, 44, 45, 55, 84, 85, 100, 200, 400]) {
    const want = Number.isInteger(e) && e >= 1 ? rf.filter((x) => e >= x).length : 0;
    if (d.maxRankAt(e) !== want) out.push('GS-3 maxRankAt(' + e + ') is ' + d.maxRankAt(e) + ', rankFrom gives ' + want);
  }
  if ([0, 1, 39, 40, 84, 85].map((e) => d.maxRankAt(e)).join() !== '0,1,1,2,2,3') out.push('GS-3 ranks do not open at entry 1, 40 and 85');
  /* CARRY-OVER (L3): onto the same slot, a tier the same or higher, as data */
  const co = G.carryOver || {};
  if (co.slot !== 'same' || !Number.isInteger(co.tierMin) || co.tierMin < 0) out.push('GS-3 carry-over is not onto the same slot at the same tier or higher');
  /* the piece's rarity criterion (13-market.md 2.3): a Rare one Trait, a Very Rare two, a Hearthforged three, and every Trait on one slot only */
  const tb = G.traitsByRarity || {};
  if (tb.rare !== 1 || tb.very_rare !== 2 || tb.hearthforged !== 3 || Object.keys(tb).length !== 3) out.push('GS-3 traitsByRarity is not a Rare 1, a Very Rare 2, a Hearthforged 3');
  /* a trade: gain rising, over its cost, its net at most one rank, its gain under the conditional cap */
  const tr = G.tradeSteps || [];
  if (tr.length !== 3 || !tr.every((x, i) => Number.isInteger(x) && x > ts[i] && x - ts[i] <= ts[i] && (i === 0 || x > tr[i - 1]))) out.push('GS-3 tradeSteps is not three rising gains, each over its cost with its net at most one rank');
  else if (tr[2] > G.conditionalStepsMax) out.push('GS-3 a trade\'s rank 3 gain is over conditionalStepsMax');
  /* what the card shows, against the steps it rounds */
  const shown = G.shownPct || {};
  for (const [k, steps, by, p = []] of [['rank', ts, G.traitPower, shown.rank], ['tradeGain', tr, G.traitPower, shown.tradeGain], ['always.rank', ts, 1, (shown.always || {}).rank], ['always.tradeGain', tr, 1, (shown.always || {}).tradeGain]]) {
    if (p.length !== 3 || !p.every((x, i) => Math.abs(x - pctOf(by * steps[i], d.DANGER.powerStep)) <= 0.25)) out.push('GS-3 shownPct.' + k + ' is not within a quarter point of its steps');
  }
  /* WHAT EACH ROW LANDS: a Trait that waits lands twice its budget; one always on in a fight lands its budget, or it beats every Trait beside it */
  for (const [id, t] of Object.entries(d.TRAITS)) {
    if (t.does || t.size) continue;
    const z = d.traitSizeOf(t), by = t.when.metric === 'in_fight' ? 1 : G.traitPower;
    if (z.steps.join() !== ts.map((n) => n * by).join() || z.gain.join() !== tr.map((n) => n * by).join()) out.push('GS-3 ' + id + ' lands ' + z.steps.join('/') + ', not ' + by + ' x its budget');
    else if (![[z.shown, z.steps], [z.gainShown, z.gain]].every(([p, s]) => p.every((x, i) => Math.abs(x - pctOf(s[i], d.DANGER.powerStep)) <= 0.25))) out.push('GS-3 ' + id + ' shows a percent off what it lands');
  }
  /* GS-4 */
  const metrics = new Map(d.METRICS.map((m) => [m.id, m]));
  const itemNames = new Set(Object.values(d.ITEMS).map((i) => String(i.n || '').toLowerCase()));
  const names = new Set();
  const sources = new Set([...Object.keys(d.DANGER_GROUNDS), ...d.GROUND_PACKS.map((p) => p.id), ...PLANNED_SOURCES]);
  for (const [s, eqs] of Object.entries(G.traitSlots)) {
    if (!Array.isArray(eqs) || !eqs.length || !eqs.every((e) => pm[e])) out.push('GS-4 Trait slot ' + s + ' names an equip slot with no weight');
  }
  const covered = new Set(Object.values(G.traitSlots).flat());
  for (const s of slots) if (!covered.has(s)) out.push('GS-4 equip slot ' + s + ' has no Trait slot');
  for (const [mid, own] of Object.entries(TRAIT_SUBJECTS)) for (const [subject, id] of Object.entries(own)) {
    const m = metrics.get(mid), t = d.TRAITS[id];
    if (m && m.subject && Object.prototype.hasOwnProperty.call(m.subject, subject)) out.push('GS-4 the rule editor offers ' + mid + ' ' + subject + ', which only ' + id + ' may use');
    if (!t || t.when.metric !== mid || t.when.subject !== subject) out.push('GS-4 ' + id + ' no longer uses ' + subject + ': take it out of TRAIT_SUBJECTS');
    else if (!String(t.tip).includes('below ' + subject.slice(6) + '% health')) out.push('GS-4 ' + id + ': the tooltip does not say ' + subject.slice(6) + '%');
  }
  for (const m of TRAIT_METRICS) if (metrics.has(m.id)) out.push('GS-4 the rule editor offers ' + m.id + ', which only a Trait may use');
  for (const [id, t] of Object.entries(d.TRAITS)) {
    const at = 'GS-4 ' + id + ': ';
    const name = String(t.name || '');
    if (!name) out.push(at + 'no name');
    if (names.has(name.toLowerCase())) out.push(at + 'a name another Trait has');
    if (itemNames.has(name.toLowerCase())) out.push(at + 'a name an item has');
    names.add(name.toLowerCase());
    if (BANNED.test(name) || BANNED.test(t.tip || '')) out.push(at + 'a banned filler word');
    if (!G.traitSlots[t.slot]) out.push(at + 'slot ' + t.slot + ' is no Trait slot');
    if (!RAISES.has(t.raises)) out.push(at + 'raises ' + t.raises);
    if (!SCOPES.has(t.scope)) out.push(at + 'scope ' + t.scope);
    if (t.move !== undefined && !MOVES.has(t.move)) out.push(at + 'move ' + t.move + ' is no kind of move');
    if (!t.key) out.push(at + 'no stacking key');
    const w = t.when || {}, m = metrics.get(w.metric) || TRAIT_METRICS.find((x) => x.id === w.metric);
    if (!m) out.push(at + 'when names no bar condition (' + w.metric + ')');
    else {
      if (m.id === 'in_fight' && t.trade !== 'heal' && !t.does) out.push(at + 'when is always true in a fight: a number, not a rule');
      if (!m.ops.includes(w.op) || !d.OPERATORS[w.op]) out.push(at + 'operator ' + w.op + ' is not one ' + m.id + ' takes');
      if (m.value === 'bool' && typeof w.value !== 'boolean') out.push(at + 'a yes/no condition with value ' + w.value);
      if ((m.value === 'pct' || m.value === 'count') && !(Number.isInteger(w.value) && w.value >= m.range[0] && w.value <= m.range[1])) out.push(at + 'value ' + w.value + ' outside ' + m.id + '\'s picker');
      if (m.value === 'effect' && !d.EFFECT_IDS.includes(w.value)) out.push(at + 'an effect condition on ' + w.value + ', no status');
      if (w.subject !== undefined && (TRAIT_SUBJECTS[m.id] || {})[w.subject] !== id && !(m.subject && Object.prototype.hasOwnProperty.call(m.subject, w.subject))) out.push(at + 'subject ' + w.subject + ' is not one ' + m.id + ' takes');
      /* running low pays only on a hunt that started well stocked (#36: never "pack 50 arrows and it is always on") */
      if (m.id === 'item_qty' && (w.op === 'lte' || w.op === 'lt')) {
        const sm = t.startMin;
        if (!sm || sm.subject !== w.subject || !(Number.isInteger(sm.value) && sm.value >= 2 * w.value)) out.push(at + 'pays for running low with no start floor of twice its threshold');
      }
    }
    /* an act: a known one, three amounts that get better by rank, always on (it is the rule), and no size, trade or move of a blow beside it */
    if (t.does !== undefined) {
      const a = t.amounts || [], up = t.does === 'repeat' ? -1 : 1;
      if (!ACTS.includes(t.does)) out.push(at + 'does ' + t.does + ', no act');
      if (!(a.length === 3 && a.every((x) => x > 0 && Number.isInteger(x * 10)) && (a[1] - a[0]) * up > 0 && (a[2] - a[1]) * up > 0)) out.push(at + 'its amounts are not three that get better');
      if (w.metric !== 'in_fight' || t.trade || t.size || t.scope !== 'self') out.push(at + 'an act with a condition, a trade, a size or a party of its own');
      if (t.capPct !== undefined && !String(t.tip).includes(t.capPct + '% max health')) out.push(at + 'its tooltip does not say its cap');
    } else if (t.amounts || t.capPct) out.push(at + 'amounts on a Trait that does nothing');
    if (t.users !== undefined && !(t.users.length && t.users.every((s) => d.HUNT_ROLES[s]) && t.best && t.users.includes(t.best.seat))) out.push(at + 'users is not a list of seats with its own in it');
    if (!sources.has(t.source)) out.push(at + 'source ' + t.source + ' is no hunting ground or Catacomb wing');
    if (!t.best || !d.HUNT_ROLES[t.best.seat]) out.push(at + 'best seat is not a seat');
    if (!t.best || t.best.ground !== t.source) out.push(at + 'sized on a ground it does not roll on');
    /* the tooltip, genre style (the Coordinator 2026-11-22: "+1.5 / 2.5 / 3.5% damage vs bosses", no invented verbs, no sentences) */
    const tip = String(t.tip || '');
    const body = tip.replace(/^Party: /, '');
    if (t.scope === 'party' !== tip.startsWith('Party: ')) out.push(at + 'its tooltip says Party exactly when it is not party-wide');
    if (t.trade) {
      if (t.raises !== 'offense') out.push(at + 'a trade that does not raise offense');
      if (!body.startsWith('+{gain}%') || !body.includes(t.trade === 'heal' ? '−{pct}% healing' : '+{pct}% damage taken')) out.push(at + 'a trade\'s tooltip shows no gain and cost');
    } else {
      if (tip.includes('{gain}')) out.push(at + 'a gain on a Trait that is no trade');
      if (t.does) { if (body.split('{pct}').length !== 2) out.push(at + 'its tooltip does not show its amount once'); }
      else if (!body.startsWith((t.raises === 'defense' ? '−' : '+') + '{pct}%')) out.push(at + 'its tooltip does not open with its rank percent, signed by what it raises');
    }
    if (/[.;—–!?]/.test(tip)) out.push(at + 'a sentence, a semicolon or a dash in its tooltip');
  }
  /* GS-5 */
  const doc = d.doc;
  const rows = Object.entries(d.TRAITS);
  if (rows.length !== doc.rows.size) out.push('GS-5 ' + rows.length + ' Traits, the doc has ' + doc.rows.size);
  const byN = new Map(rows.map(([id, t]) => [t.n, id]));
  for (const [n, r] of doc.rows) {
    const id = byN.get(n), t = id && d.TRAITS[id];
    if (!t) out.push('GS-5 the doc\'s #' + n + ' ' + r.name + ' has no row');
    else if (t.name !== r.name || t.slot !== r.slot || t.source !== r.source) out.push('GS-5 #' + n + ' differs from the doc (name, slot or ground)');
  }
  for (const s of Object.keys(G.traitSlots)) {
    const of = rows.filter(([, t]) => t.slot === s);
    const pairs = [...new Set(of.map(([, t]) => t.source))].flatMap((src) => d.veryRarePairs(d.TRAITS, G.veryRareBanned || [], src, s, everyGround));
    if (of.length < 2 || new Set(of.map(([, t]) => t.key)).size < 2 || !pairs.length) out.push('GS-5 slot ' + s + ' cannot roll a Very Rare (no allowed pair of 2 keys)');
  }
  for (const g of doc.similar) {
    const keys = new Set(g.map((n) => (d.TRAITS[byN.get(n)] || {}).key));
    if (keys.size !== 1) out.push('GS-5 the similar group #' + g.join(' #') + ' does not share one stacking key');
  }
  const shut = rows.flatMap(([a, x]) => rows.filter(([b, y]) => a !== b && shadows(x, y, d)).map(([b]) => a + '<' + b)).sort();
  for (const k of shut) if (!SHADOWS.includes(k)) out.push('GS-5 ' + k.replace('<', ' only works while ') + ' already does, in one slot: nobody would hunt for the first');
  for (const k of SHADOWS) if (!shut.includes(k)) out.push('GS-5 SHADOWS lists ' + k + ', which is no longer so: take it off');
  const pools = new Set(rows.map(([, t]) => t.source));
  /* THE ROLL: slot first, then one Trait of the (ground, slot) cell; a cell holds at most cellMax (a new Trait dilutes only its cell) */
  const roll = G.traitRoll || {};
  if (roll.slotFirst !== true || !(Number.isInteger(roll.cellMax) && roll.cellMax >= 1) || !(Number.isInteger(roll.seatsMin) && roll.seatsMin >= 2)) out.push('GS-5 traitRoll is not slot first with a whole cellMax and a seatsMin of 2 or more');
  const cells = new Map();
  for (const [id, t] of rows) { const k = t.source + ' ' + t.slot; cells.set(k, (cells.get(k) || []).concat(id)); }
  /* a ground whose pool is one cell (the Mill Cellar's helmets) holds up to soloCellMax there, one Trait a seat and no seat twice */
  if (!(Number.isInteger(roll.soloCellMax) && roll.soloCellMax >= roll.cellMax && roll.soloCellMax <= Object.keys(d.HUNT_ROLES).length)) out.push('GS-5 traitRoll.soloCellMax is not a whole number from cellMax to one a seat');
  for (const [k, ids] of cells) {
    const solo = [...cells.keys()].filter((o) => o.split(' ')[0] === k.split(' ')[0]).length === 1;
    if (ids.length > ((solo ? roll.soloCellMax : roll.cellMax) || 0)) out.push('GS-5 the cell ' + k + ' holds ' + ids.length + ' Traits, over traitRoll.' + (solo ? 'soloCellMax ' + roll.soloCellMax : 'cellMax ' + roll.cellMax) + ': ' + ids.join(', '));
    if (solo && ids.length > roll.cellMax && new Set(ids.map((id) => d.TRAITS[id].best.seat)).size !== ids.length) out.push('GS-5 the lone cell ' + k + ' holds two Traits for one seat: ' + ids.join(', '));
  }
  for (const src of pools) {
    /* a ground not open yet is read as it opens: with the Traits that move to it (traits.js movesTo), less the ones it lends an open ground */
    const staged = !!d.HUNT_INDEX[src] && d.HUNT_INDEX[src].staged === true;
    const pool = staged ? rows.filter(([, t]) => (t.movesTo || t.source) === src).map(([id]) => id) : d.traitPool(src);
    if (new Set(pool.map((id) => d.TRAITS[id].best.seat)).size < 2) out.push('GS-5 ' + src + '\'s pool serves one seat');
    for (const s of Object.keys(G.traitSlots)) {
      for (const [a, b] of d.veryRarePairs(d.TRAITS, G.veryRareBanned || [], src, s, everyGround)) {
        if (d.TRAITS[a].key === d.TRAITS[b].key || a === b) out.push('GS-5 a Very Rare pair of one key: ' + a + ' + ' + b);
        if (d.TRAITS[a].slot !== s || d.TRAITS[b].slot !== s) out.push('GS-5 a Very Rare pair off its slot: ' + a + ' + ' + b);
      }
    }
  }
  for (const [gid, g] of Object.entries(d.DANGER_GROUNDS)) {
    if (!Number.isInteger(g.gearLevel) || g.gearLevel < 0 || g.gearLevel % G.tierSteps) out.push('GS-5 ' + gid + ' gearLevel is not a whole tier');
    const pool = Object.keys(d.TRAITS).filter((id) => d.TRAITS[id].source === gid);
    if (JSON.stringify([...(g.traits || [])].sort()) !== JSON.stringify(pool.sort())) out.push('GS-5 ' + gid + ' traits are not its pool');
    /* its entry Level is its hunt's band floor (one source), and its max rank the ramp's at it (L3) */
    const hunt = d.HUNT_INDEX[gid];
    const floor = hunt && Array.isArray(hunt.band) ? hunt.band[0] : undefined;
    if (!Number.isInteger(g.entryLevel) || g.entryLevel !== floor) out.push('GS-5 ' + gid + ' entryLevel ' + g.entryLevel + ' is not its hunt\'s band floor ' + floor);
    if (g.maxRank !== d.maxRankAt(g.entryLevel)) out.push('GS-5 ' + gid + ' maxRank ' + g.maxRank + ' is not maxRankAt(' + g.entryLevel + ')');
  }
  /* GS-6 */
  const strip = (s) => s.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [rel, text] of d.files) {
    const code = strip(text);
    for (const [file, allowed] of Object.entries(IMPORTERS)) {
      if (rel === 'src/data/' + file) continue;
      if (new RegExp('[/\'"]' + file.replace('.', '\\.')).test(code) && !allowed.has(rel)) out.push('GS-6 ' + rel + ' imports ' + file);
    }
    if (HOMES.has(rel)) continue;
    for (const [id, t] of Object.entries(d.TRAITS)) {
      if ((!BY_ID.has(rel) && new RegExp('[\'"`]' + id + '[\'"`]').test(text)) || text.includes(t.name)) out.push('GS-6 ' + rel + ' names the hidden Trait ' + id);
    }
  }
  return out;
}

const real = () => ({ GEAR_STEPS, TRAITS, tierLevel, maxRankAt, traitSizeOf, LEDGER_SLICES: structuredClone(LEDGER_SLICES), HUNT_INDEX, traitPool, veryRarePairs, DANGER, DANGER_GROUNDS, DEPTHS, GROUND_PACKS,
  EQUIP_SLOTS, METRICS, OPERATORS, EFFECT_IDS, HUNT_ROLES, ITEMS, files: srcFiles(),
  doc: readDoc(readFileSync(join(ROOT, 'docs', 'design', 'redesign', '14-trait-candidates.md'), 'utf8')) });
/* a copy whose pool readers read the copy's rows */
const copy = (d) => {
  const c = { ...d, GEAR_STEPS: structuredClone(d.GEAR_STEPS), TRAITS: structuredClone(d.TRAITS), DANGER_GROUNDS: structuredClone(d.DANGER_GROUNDS), files: new Map(d.files),
    doc: { rows: new Map(d.doc.rows), similar: d.doc.similar.map((g) => [...g]) } };
  c.traitPool = (src) => Object.keys(c.TRAITS).filter((id) => c.TRAITS[id].source === src);
  c.veryRarePairs = d.veryRarePairs;
  return c;
};

const MUTANTS = [
  ['GS-1 a slot weight off', (d) => { d.GEAR_STEPS.slotPm.weapon += 10; }],
  ['GS-1 a slot missing', (d) => { delete d.GEAR_STEPS.slotPm.earrings; d.GEAR_STEPS.slotPm.weapon += 40; }],
  ['GS-1 a slot that is no slot', (d) => { d.GEAR_STEPS.slotPm.tail = 10; d.GEAR_STEPS.slotPm.weapon -= 10; }],
  ['GS-1 two-handed names no slot', (d) => { d.GEAR_STEPS.twoHand = ['weapon', 'offhand']; }],
  ['GS-2 tierLevel off by a tier', (d) => { d.tierLevel = (t) => (t + 1) * d.GEAR_STEPS.tierSteps; }],
  ['GS-2 wearAhead past a tier', (d) => { d.GEAR_STEPS.wearAhead = d.GEAR_STEPS.tierSteps + 1; }],
  ['GS-3 every rank on every ground', (d) => { d.maxRankAt = () => 3; }],
  ['GS-3 the old ramp gate (no Rare under entry 40)', (d) => { d.maxRankAt = (e) => d.GEAR_STEPS.traitSteps.filter((s) => s * 200 <= d.GEAR_STEPS.conditionalStepsMax * Math.min(e, 200)).length; }],
  ['GS-3 rank 1 not from Level 1', (d) => { d.GEAR_STEPS.rankFrom = [5, 40, 85]; }],
  ['GS-3 carry-over onto a lower tier', (d) => { d.GEAR_STEPS.carryOver = { slot: 'same', tierMin: -1 }; }],
  ['GS-3 carry-over across slots', (d) => { d.GEAR_STEPS.carryOver = { slot: 'any', tierMin: 0 }; }],
  ['GS-5 a shield Trait shuts another out', (d) => { d.TRAITS.hangmans_knot.when.subject = 'under_60'; }],
  ['GS-5 a listed shadow that is gone', (d) => { d.TRAITS.low_lamp.when.value = 30; }],
  ['GS-5 an entry Level off its band', (d) => { d.DANGER_GROUNDS.muster_barrows.entryLevel = 70; }],
  ['GS-5 a max rank over its entry', (d) => { d.DANGER_GROUNDS.muster_barrows.maxRank = 3; }],
  ['GS-3 rank spread a third of a tier', (d) => { d.GEAR_STEPS.traitSteps = [2, 5, 9]; }],
  ['GS-3 ranks not rising', (d) => { d.GEAR_STEPS.traitSteps = [4, 4, 6]; }],
  ['GS-3 a pair banned for winning', (d) => { d.GEAR_STEPS.veryRareRunaway = { cellsPm: 400, leadSteps: 10 }; }],
  ['GS-3 a synergy size over its limit', (d) => { d.GEAR_STEPS.traitSizes.synergy.steps = [11, 15, 25]; }],
  ['GS-3 a size that shows another percent', (d) => { d.GEAR_STEPS.traitSizes.synergy.shown = [5, 5.5, 7]; }],
  ['GS-3 a size that stops growing and says nothing', (d) => { delete d.GEAR_STEPS.traitSizes.synergy7.top; }],
  ['GS-4 a bar condition only a Trait reads', (d) => { d.METRICS = [...d.METRICS, { id: 'on_fire', value: 'bool', ops: ['eq'] }]; }],
  ['GS-3 the Trait that is always on lands twice its budget', (d) => { d.traitSizeOf = (t) => traitSizeOf({ ...t, when: {} }); }],
  ['GS-3 a Trait that waits lands only its budget', (d) => { d.traitSizeOf = (t) => traitSizeOf(t.size || t.does ? t : { ...t, when: { metric: 'in_fight' } }); }],
  ['GS-3 a size nobody wrote', (d) => { d.TRAITS.spore_dust.size = 'huge'; }],
  ['GS-3 Traits stop at a tier together again', (d) => { d.LEDGER_SLICES.gear.max = 20; }],
  ['GS-3 conditional cap over a tier', (d) => { d.GEAR_STEPS.conditionalStepsMax = d.GEAR_STEPS.tierSteps + 1; }],
  ['GS-3 average share at 1000', (d) => { d.GEAR_STEPS.traitAverageSharePm = 1000; }],
  ['GS-3 rank depths not from 1', (d) => { d.GEAR_STEPS.rankDepths = [2, 8, 15]; }],
  ['GS-3 no pity', (d) => { d.GEAR_STEPS.pity = { rare: false }; }],
  ['GS-3 a Very Rare with three Traits', (d) => { d.GEAR_STEPS.traitsByRarity.very_rare = 3; }],
  ['GS-3 a Hearthforged with four Traits', (d) => { d.GEAR_STEPS.traitsByRarity.hearthforged = 4; }],
  ['GS-3 a trade whose net is over a rank', (d) => { d.GEAR_STEPS.tradeSteps = [7, 13, 21]; }],
  ['GS-3 a trade under its cost', (d) => { d.GEAR_STEPS.tradeSteps = [3, 13, 18]; }],
  ['GS-3 a shown percent off its steps', (d) => { d.GEAR_STEPS.shownPct.rank = [1.5, 3, 3.5]; }],
  ['GS-3 a shown trade gain off its steps', (d) => { d.GEAR_STEPS.shownPct.tradeGain = [2.5, 4.5, 7.5]; }],
  ['GS-4 a Trait on two slots', (d) => { d.TRAITS.floodmark.slot = ['boots', 'helmet']; }],
  ['GS-4 a Trait slot with no equip slot', (d) => { d.GEAR_STEPS.traitSlots.ring = ['finger']; }],
  ['GS-4 an equip slot with no Trait slot', (d) => { delete d.GEAR_STEPS.traitSlots.earrings; }],
  ['GS-4 an item\'s name', (d) => { d.TRAITS.floodmark.name = Object.values(d.ITEMS)[0].n; }],
  ['GS-4 a filler word', (d) => { d.TRAITS.floodmark.name = 'Dark Floodmark'; }],
  ['GS-4 always on', (d) => { d.TRAITS.last_file.when = { metric: 'in_fight', op: 'eq', value: true }; }],
  ['GS-4 an act nobody plays', (d) => { d.TRAITS.wide_embers.does = 'dance'; }],
  ['GS-4 an act whose rank III is worse', (d) => { d.TRAITS.spare_bolt.amounts = [7, 9, 12]; }],
  ['GS-4 an act that hides its amount', (d) => { d.TRAITS.reciprocity.tip = 'Healing another hero heals you'; }],
  ['GS-4 an act that hides its cap', (d) => { d.TRAITS.crust_of_ice.tip = '{pct}% of damage dealt becomes a shield'; }],
  ['GS-4 users without the seat it is made for', (d) => { d.TRAITS.haul_in.users = ['mage']; }],
  ['GS-4 an unknown metric', (d) => { d.TRAITS.last_file.when.metric = 'moon_is_full'; }],
  ['GS-4 a wrong operator', (d) => { d.TRAITS.captains_due.when.op = 'gte'; }],
  ['GS-4 a value outside the picker', (d) => { d.TRAITS.last_file.when.value = 140; }],
  ['GS-4 a subject the metric lacks', (d) => { d.TRAITS.floodmark.when.subject = 'everyone'; }],
  ['GS-4 the rule editor offers a Trait\'s own subject', (d) => { d.METRICS = d.METRICS.map((m) => (m.id === 'allies_below' ? { ...m, subject: { ...m.subject, under_65: '65% health' } } : m)); }],
  ['GS-4 another Trait on Drowned Oath\'s subject', (d) => { Object.values(d.TRAITS).find((t) => t.when.subject === 'under_70').when.subject = 'under_65'; }],
  ['GS-4 a Trait subject nobody uses', (d) => { d.TRAITS.drowned_oath.when.subject = 'under_70'; }],
  ['GS-4 a Trait subject its tooltip misstates', (d) => { d.TRAITS.drowned_oath.tip = d.TRAITS.drowned_oath.tip.replace('65%', '60%'); }],
  ['GS-4 an effect that is no status', (d) => { d.TRAITS.worrier.when.value = 'burning'; }],
  ['GS-4 a source that is nowhere', (d) => { d.TRAITS.file_breaker.source = 'the_moon'; d.TRAITS.file_breaker.best.ground = 'the_moon'; }],
  ['GS-4 sized on another ground', (d) => { d.TRAITS.file_breaker.best.ground = 'catacomb_bone_wing'; }],
  ['GS-4 a seat that is no seat', (d) => { d.TRAITS.keepers_carry.best.seat = 'bard'; }],
  ['GS-4 raises nothing known', (d) => { d.TRAITS.keepers_carry.raises = 'luck'; }],
  ['GS-4 a move that is no move', (d) => { d.TRAITS.full_wick.move = 'dance'; }],
  ['GS-4 a tooltip with no percent', (d) => { d.TRAITS.keepers_carry.tip = 'More healing'; }],
  ['GS-4 a defense tooltip signed up', (d) => { d.TRAITS.last_file.tip = '+{pct}% damage taken below 40% health'; }],
  ['GS-4 a party Trait without Party', (d) => { d.TRAITS.raised_colors.tip = '+{pct}% damage vs bosses'; }],
  ['GS-4 Party on a self Trait', (d) => { d.TRAITS.captains_due.tip = 'Party: +{pct}% damage vs bosses'; }],
  ['GS-4 a sentence in a tooltip', (d) => { d.TRAITS.captains_due.tip = '+{pct}% damage vs bosses. Hits hard.'; }],
  ['GS-4 a trade with no cost shown', (d) => { d.TRAITS.hasks_bargain.tip = '+{gain}% damage above 90% health'; }],
  ['GS-4 a trade on defense', (d) => { d.TRAITS.hasks_bargain.raises = 'defense'; }],
  ['GS-4 a gain on a plain Trait', (d) => { d.TRAITS.captains_due.tip = '+{gain}% damage vs bosses'; }],
  ['GS-4 running low with no start floor', (d) => { delete d.TRAITS.bottom_of_the_quiver.startMin; }],
  ['GS-4 a start floor under twice', (d) => { d.TRAITS.bottom_of_the_quiver.startMin.value = 60; }],
  ['GS-5 a Trait the doc lacks', (d) => { d.TRAITS.extra = { ...structuredClone(d.TRAITS.floodmark), n: 41, name: 'Extra Mark' }; }],
  ['GS-5 a row renamed off the doc', (d) => { d.TRAITS.worrier.name = 'Hound Tooth'; }],
  ['GS-5 a row moved off its doc ground', (d) => { d.TRAITS.worrier.source = 'ox_road'; d.TRAITS.worrier.best.ground = 'ox_road'; }],
  ['GS-5 a slot that cannot roll a Very Rare', (d) => { d.GEAR_STEPS.traitSlots.offhand = ['weapon']; }],
  ['GS-5 a similar pair on two keys', (d) => { d.TRAITS.stair_bearer.key = 'tank_save'; }],
  ['GS-5 a pool of one seat', (d) => { for (const id of d.traitPool('wyvern_roost')) d.TRAITS[id].best.seat = 'ranger'; }],
  ['GS-5 a ground not open yet that never gets back the Trait it lent', (d) => { delete d.TRAITS.bolting_team.movesTo; }],
  ['GS-5 a pair roller that pairs one key', (d) => { d.veryRarePairs = (tr, b, src, s) => (s === 'cape' ? [['captains_due', 'raised_colors']] : []); }],
  ['GS-5 a slot whose only pairs are banned', (d) => {   // every pair of rings there is, read off the data: a new ring Trait is banned with the rest
    const ring = Object.keys(d.TRAITS).filter((id) => d.TRAITS[id].slot === 'ring');
    d.GEAR_STEPS.veryRareBanned = ring.flatMap((a, i) => ring.slice(i + 1).map((b) => [a, b].sort().join('+')));
  }],
  ['GS-5 a cell of three', (d) => { d.TRAITS.keepers_carry.source = 'catacomb_bone_wing'; d.TRAITS.keepers_carry.best.ground = 'catacomb_bone_wing'; }],
  ['GS-5 a lone cell past one a seat', (d) => { d.GEAR_STEPS.traitRoll = { ...d.GEAR_STEPS.traitRoll, soloCellMax: 4 }; }],
  ['GS-5 a lone cell with a seat twice', (d) => { d.TRAITS.low_beam.best.seat = 'healer'; }],
  ['GS-5 five in one cell of a ground with more', (d) => { for (const id of d.traitPool('millrace_sewer')) d.TRAITS[id].slot = id === 'high_and_dry' ? 'body' : 'boots'; }],
  ['GS-5 a roll that is not slot first', (d) => { d.GEAR_STEPS.traitRoll = { ...d.GEAR_STEPS.traitRoll, slotFirst: false }; }],
  ['GS-5 a ground off the tier', (d) => { d.DANGER_GROUNDS.muster_barrows.gearLevel += 5; }],
  ['GS-5 a ground under tier 0', (d) => { d.DANGER_GROUNDS.muster_barrows.gearLevel = -20; }],
  ['GS-5 a pool that drops a Trait', (d) => { d.DANGER_GROUNDS.muster_barrows.traits = ['file_breaker']; }],
  ['GS-6 a screen imports the gear table', (d) => { d.files.set('src/shell/x.js', "import { GEAR_STEPS } from '../data/gear-steps.js';"); }],
  ['GS-6 a screen imports the Traits', (d) => { d.files.set('src/shell/y.js', "import { TRAITS } from '../data/traits.js';"); }],
  ['GS-6 a drop names a Trait', (d) => { d.files.set('src/data/grounds/x/pack.js', "drops: [{ id: 'floodmark' }]"); }],
  ['GS-6 the Roads write a Trait by name', (d) => { d.files.set('src/data/road-says.js', "traits: ['" + d.TRAITS.floodmark.name + "']"); }],
];

if (isMain(import.meta.url)) {
  const d = real();
  if (process.argv.includes('--mutate')) {
    let missed = 0;
    for (const [name, plant] of MUTANTS) {
      const c = copy(d); plant(c);
      const p = problems(c);
      const tag = name.slice(0, 4);
      const caught = p.some((x) => x.startsWith(tag));
      console.log((caught ? '✓ caught ' : '✗ MISSED ') + name + (caught ? '' : ' (' + p.join(' | ') + ')'));
      if (!caught) missed++;
    }
    console.log(missed ? missed + ' of ' + MUTANTS.length + ' mutants missed' : 'all ' + MUTANTS.length + ' mutants caught');
    process.exit(missed ? 1 : 0);
  }
  const p = problems(d);
  for (const x of p) console.log('✗ ' + x);
  console.log(p.length ? p.length + ' problem(s)' : '✓ gear-steps: slots, tier, budget, the ' + Object.keys(TRAITS).length + ' Traits well-formed, pooled and named through one door');
  process.exit(p.length ? 1 : 0);
}
