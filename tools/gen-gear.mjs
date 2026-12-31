#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-gear.mjs — WRITE EVERY PIECE OF GEAR'S DERIVED STATS (Systems, lane/gear-catalogue-steps, 2026-11-22).
//
// src/core/gear-stats.js gearStats is the one formula, src/data/gear-profiles.js its levers. The data layer can't call src/core, so this
// writes the answer for every piece into src/data/gear-stats.generated.js (GEAR_STATS: id -> its base stats), and every item module reads
// it back through withGearStats. The inputs a piece gives the formula are its slot, item Level (`iL`, else `reqLv`), profile (its
// weaponType, hands and discipline, its armourClass, or `gearProfile`) and rarity; a row with `statsAs: <id>` is that row's piece. No
// row carries an offset (`statPlus` is refused: docs/design/redesign/28-named-pieces.md). Never a row's stat fields: a stale table can't feed itself.
//
// WHAT IS WRITTEN: every gear row of src/data/items.js ITEMS (ammo is a supply) and the hidden samples (src/data/fists.js, tuning-spork.js), keyed by
// id, and the staged special-attribute sample (src/data/special-attributes.js) under 'special:<id>' (a hidden row's id can be a live
// item's); a sample with a `base` is that standard piece, its attribute on top. NOT written: the copies items.js builds from other rows
// at load (a Tower weapon `towerKey`, a Catacomb piece `catacombTier`, a crafted jewel's grade `jewelGrade`): they take their base's; and
// a cut (src/data/gear-cuts.js, a row with `cut`): derived here and read back by --check like any row, but written only as its base's
// STEP (CUT_STEPS: the points its cuts move a stat, the same up and down, one a base in the order items.js makes the cut rows), from which gear-cuts.js cutStatsOf works its stats out at
// load, so the town ships no table of cut rows.
//
//   node tools/gen-gear.mjs             write src/data/gear-stats.generated.js
//   node tools/gen-gear.mjs --check     exit 1 if it is not what this would write, or a row carries stats it was not given
//   node tools/gen-gear.mjs --selftest  every refusal and the drift check bite
//
// mutant-anchors: none — --selftest plants defects in an in-memory copy of the rows; no tracked file is patched
//
// REFUSES (throws, nothing written): a gear row with no profile, a row with a statPlus (any offset from the formula), a statsAs that
// is not an item.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = join(ROOT, 'src', 'data', 'gear-stats.generated.js');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

/* a copy items.js builds from another row at load: its stats are its base's */
export const isCopy = (it) => !!(it && (it.towerKey || it.catacombTier || it.jewelGrade));

/** id -> base stats for every piece the catalogue holds (the inputs only: slot, item Level, profile, rarity, statsAs). */
export function deriveAll(GS, items, fists, sample, itemLevels = {}) {
  const out = {};
  /* a piece's SOURCE item Level: the one src/data/items.js ITEM_LEVELS gives it (its scale ground's base, or its tier's), else its grid tier's or
     its reqLv (GS.sourceLevelOf: a staged sample row has no ITEM_LEVELS entry); never the iL this table wrote back onto the row */
  const levelOf = (id, row) => (Object.prototype.hasOwnProperty.call(itemLevels, id) ? itemLevels[id] : GS.sourceLevelOf(row));
  const put = (key, row, pool, id = key) => {
    const asId = typeof row.statsAs === 'string' ? row.statsAs : null;
    const iL = asId && pool[asId] ? levelOf(asId, pool[asId]) + (Number.isInteger(row.levelsUp) ? row.levelsUp : 0) : levelOf(id, row);
    const s = GS.statsOfRow(row, iL, pool);
    if (!s) throw new Error('gen-gear: ' + key + ' (slot ' + row.slot + ') has no gear profile');
    /* every piece carries its item Level (the one the formula sized it at: its own, or its statsAs piece's): what the power step reads */
    out[key] = { iL, ...s };
  };
  for (const [id, it] of Object.entries(items)) if (GS.isGearRow(it) && !isCopy(it)) put(id, it, items);
  for (const [id, it] of Object.entries(fists)) if (GS.isGearRow(it) && !Object.prototype.hasOwnProperty.call(out, id)) put(id, it, items);
  for (const [id, s] of Object.entries(sample)) put('special:' + id, s.base ? { ...s.row, statsAs: s.base } : s.row, items, null);
  return out;
}

const num = (v) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000));
export function render(all, items = {}, fields = []) {
  const cut = (id) => !!(Object.prototype.hasOwnProperty.call(items, id) && items[id] && (typeof items[id].cut === 'string' || items[id].fine === true || items[id].masterwork === true));
  const body = (s) => (Object.keys(s).length ? '{ ' + Object.entries(s).map(([k, v]) => k + ': ' + num(v)).join(', ') + ' }' : '{}');
  const lines = Object.keys(all).filter((id) => !cut(id)).sort().map((id) => '  ' + JSON.stringify(id) + ': f(' + body(all[id]) + '),');
  /* each cut base's step: how far its cuts move a stat off the base (the formula's own, read off the first cut it has) */
  /* in the order the catalogue made the cut rows (src/data/gear-cuts.js cutRowsOf: CUT_IDS order, a base it holds), so no id is written twice */
  const steps = new Map();
  for (const id of Object.keys(items)) {
    if (!cut(id) || !all[id] || items[id].fine || items[id].masterwork) continue;
    const base = items[id].cutOf;
    if (steps.has(base)) continue;
    steps.set(base, all[base] ? Math.max(...Object.keys({ ...all[id], ...all[base] }).filter((k) => k !== 'iL').map((k) => Math.abs((all[id][k] || 0) - (all[base][k] || 0)))) : 0);
  }
  /* each Fine piece's step: every stat it moves off its base, by the field's place and the points (gear-cuts.js raisedStatsOf), and each Masterwork piece's */
  const points = (k, v) => (k === 'critB' ? Math.round(v * 1000) : v);
  const raisedBy = (mark) => Object.keys(items).filter((id) => items[id] && items[id][mark] === true && all[id]).map((id) => fields.map((k, i) =>
    [i.toString(36), points(k, all[id][k] || 0) - points(k, (all[items[id].cutOf] || {})[k] || 0)]).filter(([, d]) => d).map(([i, d]) => i + d).join(',') || '-');
  const wordLines = (words) => {
    const out = [];
    for (let i = 0; i < words.length; i += 120) out.push('  ' + JSON.stringify(words.slice(i, i + 120)) + (i + 120 < words.length ? ' +' : ';'));
    return out.length ? out : ["  '';"];
  };
  return [
    '// GENERATED by tools/gen-gear.mjs from src/core/gear-stats.js and src/data/gear-profiles.js. Do not edit: change a profile,',
    "// a curve, a row's slot, item Level or family, and run `node tools/gen-gear.mjs` (`--check` is the drift guard).",
    '// Every piece of gear\'s base stats, by id (a staged special-attribute sample row as \'special:<id>\').',
    'const f = Object.freeze;',
    'export const GEAR_STATS = f({',
    ...lines,
    '});',
    '// Each cut base\'s step (src/data/gear-cuts.js cutStatsOf): the points its cuts move one stat up and another down, one a base in the',
    '// order items.js makes the cut rows (CUT_IDS order).',
    'export const CUT_STEPS =',
    ...wordLines([...steps.values()].join(' ')),
    '// Each cut base\'s Fine piece (gear-cuts.js raisedStatsOf): the fields it moves by place, and by how much, in the same order.',
    'export const FINE_STEPS =',
    ...wordLines(raisedBy('fine').join(' ')),
    '// The same words for the Masterwork pieces, in MASTERWORK_BASES order.',
    'export const MASTERWORK_STEPS =',
    ...wordLines(raisedBy('masterwork').join(' ')),
    '',
  ].join('\n');
}

/* a row's base stats as the catalogue holds them (the read-back half of --check) */
async function loaded() {
  const GS = await imp('src/core/gear-stats.js');
  const { ITEMS, ITEM_LEVELS: SCALE } = await imp('src/data/items.js');
  const FIST_ITEMS = { ...(await imp('src/data/fists.js')).FIST_ITEMS, ...(await imp('src/data/tuning-spork.js')).SPORK_ITEMS };   // (the hidden samples')
  const SA = await imp('src/data/special-attributes.js');
  const { GEAR_STAT_FIELDS } = await imp('src/data/gear-profiles.js');
  /* the sample's rows as authored: SPECIAL_SAMPLE's rows carry the read-back stats, so strip them to the inputs */
  const strip = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => !GEAR_STAT_FIELDS.includes(k)));
  const sample = Object.fromEntries(Object.entries(SA.SPECIAL_SAMPLE).map(([id, s]) => [id, { ...s, row: strip(s.row) }]));
  return { GS, ITEMS, FIST_ITEMS, SPECIAL_SAMPLE: SA.SPECIAL_SAMPLE, sample, GEAR_STAT_FIELDS, SCALE };
}

/** Every disagreement between the generated table and the catalogue as loaded (a row that kept a stat by hand, a stale entry). */
export function readBack(all, L) {
  const bad = [];
  const same = (a, b) => L.GEAR_STAT_FIELDS.every((k) => (a[k] || 0) === (b[k] || 0));
  const statsOf = (it) => Object.fromEntries(L.GEAR_STAT_FIELDS.filter((k) => it[k]).map((k) => [k, it[k]]));
  for (const [id, it] of Object.entries(L.ITEMS)) {
    if (!L.GS.isGearRow(it) || isCopy(it)) continue;
    if (!all[id] || !same(all[id], statsOf(it))) bad.push(id + ' carries ' + JSON.stringify(statsOf(it)) + ', the formula gives ' + JSON.stringify(all[id] || null));
  }
  for (const [id, s] of Object.entries(L.SPECIAL_SAMPLE)) {
    const k = 'special:' + id;
    if (!all[k] || !same(all[k], statsOf(s.row))) bad.push(k + ' carries ' + JSON.stringify(statsOf(s.row)) + ', the formula gives ' + JSON.stringify(all[k] || null));
  }
  return bad;
}

async function selftest() {
  const L = await loaded();
  const bites = [];
  const base = deriveAll(L.GS, L.ITEMS, L.FIST_ITEMS, L.sample, L.SCALE);
  const refuses = (why, items) => { try { deriveAll(L.GS, items, {}, {}); bites.push('did not refuse: ' + why); } catch { /* bit */ } };
  refuses('a gear row with no profile', { x: { slot: 'weapon', type: 'weapon', weaponType: 'spoon', reqLv: 10 } });
  refuses('a named piece with a stated offset', { x: { slot: 'weapon', type: 'weapon', weaponType: 'sword', reqLv: 10, statPlus: { strB: 7 } } });
  refuses('a statsAs that is not an item', { x: { slot: 'body', type: 'armor', armourClass: 'plate', reqLv: 10, statsAs: 'no_such_piece' } });
  /* the drift check: a planted change to a row's stats as loaded, and an item the table never wrote */
  const id = 'rune_platebody';
  const planted = { ...L, ITEMS: { ...L.ITEMS, [id]: { ...L.ITEMS[id], defB: (L.ITEMS[id].defB || 0) + 1 } } };
  if (!readBack(base, planted).some((b) => b.startsWith(id + ' '))) bites.push('a hand-typed armor point on ' + id + ' read as derived');
  const missing = { ...base }; delete missing.dawn_sword;
  if (!readBack(missing, L).some((b) => b.startsWith('dawn_sword '))) bites.push('a piece missing from the table read as derived');
  /* the formula moves with its lever: a profile change moves its family's rows */
  const sword = L.GS.gearStats({ slot: 'weapon', iL: 60, profile: 'sword', rarity: 'common' });
  if (!(sword.atkB > 0 && sword.strB > 0 && sword.atkB > sword.strB)) bites.push('the sword profile is not the sword');
  if (bites.length) { console.error('gen-gear --selftest FAILED:\n  ' + bites.join('\n  ')); process.exit(1); }
  console.log('gen-gear --selftest: 5 refusals and drift plants bite');
}

if (isMain(import.meta.url)) {
  try {
    if (process.argv.includes('--selftest')) { await selftest(); process.exit(0); }
    const L = await loaded();
    const all = deriveAll(L.GS, L.ITEMS, L.FIST_ITEMS, L.sample, L.SCALE);
    const text = render(all, L.ITEMS, L.GEAR_STAT_FIELDS);
    if (process.argv.includes('--check')) {
      const have = readFileSync(OUT, 'utf8').replace(/\r/g, '');
      const bad = readBack(all, L);
      if (have !== text) bad.unshift('src/data/gear-stats.generated.js is stale. Run: node tools/gen-gear.mjs');
      if (bad.length) { console.error('gen-gear --check FAILED (' + bad.length + '):\n  ' + bad.slice(0, 20).join('\n  ')); process.exit(1); }
      console.log('gen-gear --check: ' + Object.keys(all).length + ' pieces derived, the table and the catalogue agree');
      process.exit(0);
    }
    writeFileSync(OUT, text);
    const cuts = Object.keys(all).filter((id) => L.ITEMS[id] && (typeof L.ITEMS[id].cut === 'string' || L.ITEMS[id].fine || L.ITEMS[id].masterwork)).length;
    console.log('gen-gear: wrote ' + (Object.keys(all).length - cuts) + ' pieces to src/data/gear-stats.generated.js (' + cuts + ' cuts derived, worked out at load)');
  } catch (e) { console.error(String(e && e.stack || e)); process.exit(2); }
}
