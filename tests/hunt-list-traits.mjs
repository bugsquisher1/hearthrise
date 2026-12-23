#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-list-traits.mjs — EVERY HUNT LINE NAMES THE TRAITS ITS RARES MAY CARRY, AS THE SERVER ROLLS THEM.
//   (lane/recruit-traits, 2026-12-11; the newcomer audit: Traits are a core chase, and no hunting ground line ever said which drop there.)
//
// The Hunts window's page of a ground (src/shell/windows/hunts.js patchPage; off the list line since Tyler 2026-12-19, one headline) says them from
// src/render/source-names.js groundTraits, never a typed list. Held here against the SERVER's own catalogue: the committed trait-piece SQL
// (tools/gen-trait-pieces.mjs OUT_NAME): a Trait rolls on its home ground (hr_piece_traits.source) when that ground is served
// (hr_piece_grounds, max_rank 1 or more) and holds a base in the Trait's slot (hr_piece_bases).
//   HLT-1  for every hunting ground, groundTraits names exactly the server's cells there, by slot then name, and the line reads
//          "Rare and Very Rare gear found here has one of these bonuses: a, b." (or nothing where none rolls)
//   HLT-2  non-vacuity: at least three grounds of the Hunts list name Traits, the first-hour Cellar among them (lane loot-choices 2026-12-12:
//          every ground rolls a Rare from Level 1), and a ground the server does not serve names none
//   HLT-4  the Hunts window's ? explains the word Trait (src/data/glossary.js), so the names above are never the only thing said of them
//   HLT-3  the line stands under the page's Rares and its style is the floor size, a token colour (src/styles/windows.css)
//
//   node tests/hunt-list-traits.mjs           the guard
//   node tests/hunt-list-traits.mjs --mutate  planted readers (the slot the ground drops ignored, a staged ground served, a typed
//                                             list) must each turn HLT-1 red
//
// mutant-anchors: none — every mutant is an in-memory reader handed to the same check, never a file
// ci-step: client-guards | Hunt list Traits - every ground's line names the Traits the server rolls there
// ci-run: node tests/hunt-list-traits.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hunt-list-traits.mjs --mutate
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { OUT_NAME } from '../tools/gen-trait-pieces.mjs';
import { groundTraits } from '../src/render/source-names.js';
import { traitsWords } from '../src/shell/windows/hunts.js';
import { huntRows } from '../src/shell/hunt-list.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';
import { TRAITS } from '../src/data/gear-steps.js';
import { traitPool } from '../src/data/gear-steps.js';
import { wordsOf } from '../src/data/glossary.js';
import { GLOSSARY_TEXT } from '../src/data/text/glossary.js';
import { rollableCells } from '../src/core/trait-roll.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SQL = readFileSync(join(ROOT, 'supabase', 'migrations', OUT_NAME), 'utf8');

/** The rows of one generated insert, as arrays of the quoted or bare values. */
function rowsOf(table) {
  const at = SQL.indexOf('insert into public.' + table + ' (');
  if (at < 0) throw Object.assign(new Error('no insert into ' + table + ' in ' + OUT_NAME), { harness: true });
  const body = SQL.slice(SQL.indexOf(' values', at) + 7, SQL.indexOf(';', at));
  return [...body.matchAll(/\(([^()]*)\)/g)].map((m) => m[1].split(',').map((x) => x.trim().replace(/^'(.*)'$/, '$1')));
}
const served = new Map(rowsOf('hr_piece_grounds').map(([id, rank]) => [id, Number(rank)]));
const bases = new Set(rowsOf('hr_piece_bases').map(([id, slot]) => id + ':' + slot));
const traits = rowsOf('hr_piece_traits').map(([id, , slot, , source]) => ({ id, slot, source }));

/** The server's cells on `ground`, as names by slot then name. */
function serverNames(ground) {
  if (!((served.get(ground) || 0) >= 1)) return [];
  const on = traits.filter((t) => t.source === ground && bases.has(ground + ':' + t.slot));
  const slots = [...new Set(on.map((t) => t.slot))].sort();
  return slots.flatMap((s) => on.filter((t) => t.slot === s).map((t) => TRAITS[t.id].name).sort());
}

const SAID = (names) => 'Rare and Very Rare gear found here has one of these bonuses: ' + names.join(', ') + '.';

function check(read, words) {
  const fails = [];
  for (const id of Object.keys(HUNT_GROUNDS)) {
    const want = serverNames(id), got = read(id);
    if (JSON.stringify(got) !== JSON.stringify(want)) fails.push('HLT-1 ' + id + ' names ' + JSON.stringify(got) + ', the server rolls ' + JSON.stringify(want));
    const line = words(id), said = want.length ? SAID(want) : '';
    if (line !== said) fails.push('HLT-1 ' + id + ' line reads ' + JSON.stringify(line) + ', want ' + JSON.stringify(said));
  }
  return fails;
}

function shape() {
  const fails = [];
  const list = huntRows();
  const named = list.filter((r) => groundTraits(r.hunt).length);
  if (named.length < 3) fails.push('HLT-2 only ' + named.length + ' Hunts lines name a Trait: ' + named.map((r) => r.hunt).join(', '));
  if (!groundTraits('mill_cellar').length) fails.push('HLT-2 the Mill Cellar names no Trait (every ground rolls a Rare from Level 1)');
  const shut = Object.keys(HUNT_GROUNDS).find((id) => !serverNames(id).length);
  if (shut && groundTraits(shut).length) fails.push('HLT-2 ' + shut + ', a ground the server rolls nothing on, names ' + groundTraits(shut).join(', '));
  const src = readFileSync(join(ROOT, 'src', 'shell', 'windows', 'hunts.js'), 'utf8');
  const page = readFileSync(join(ROOT, 'src', 'shell', 'windows', 'hunt-detail.js'), 'utf8');
  if (!/text\(det\.querySelector\('\.hw-hunt-traits'\), traitsWords\(r\.hunt\)\)/.test(src) || !/hw-hd-rares[^\n]*<\/ul>'\n[^\n]*class="hs-note hw-hunt-traits"/.test(page)) fails.push('HLT-3 the ground\'s page carries no hw-hunt-traits line from traitsWords under its Rares');
  const css = readFileSync(join(ROOT, 'src', 'styles', 'windows.css'), 'utf8');
  const rule = (css.match(/\n\.hw-hunt-traits \{([^}]*)\}/) || [])[1] || '';
  if (!/font-size: var\(--t-micro\)/.test(rule) || !/color: var\(--[a-z0-9-]+\)/.test(rule)) fails.push('HLT-3 .hw-hunt-traits is not the floor size in a token colour: ' + JSON.stringify(rule));
  const gloss = wordsOf('hunts').find((r) => r.id === 'trait');
  if (!gloss || !/Rare/.test(GLOSSARY_TEXT.tip_trait || '')) fails.push('HLT-4 the Hunts ? says nothing of Traits: ' + JSON.stringify([gloss && gloss.id, GLOSSARY_TEXT.tip_trait]));
  return fails;
}

const MUTANTS = [
  ['every home Trait, whatever the ground drops', (id) => [...traitPool(id)].map((t) => TRAITS[t].name).sort()],
  ['a staged ground (not served yet) names its Traits', (id) => { const c = HUNT_GROUNDS[id] ? rollableCells(HUNT_GROUNDS[id]) : {}; return Object.keys(c).sort().flatMap((k) => c[k].map((t) => TRAITS[t].name).sort()); }],
  ['a typed list on one ground', (id) => (id === 'muster_barrows' ? ['File Breaker'] : groundTraits(id))],
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let missed = 0;
    for (const [name, read] of MUTANTS) {
      const fails = check(read, (id) => { const n = read(id); return n.length ? SAID(n) : ''; });
      const caught = fails.some((f) => f.startsWith('HLT-1'));
      console.log((caught ? '  ✓ ' : '  ✗ MISSED ') + name);
      if (!caught) missed++;
    }
    console.log(missed ? 'hunt-list-traits --mutate: ' + missed + ' MISSED' : 'hunt-list-traits --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught by HLT-1');
    process.exit(missed ? 1 : 0);
  }
  const fails = [...check(groundTraits, traitsWords), ...shape()];
  for (const f of fails) console.log('  ✗ ' + f);
  const n = huntRows().filter((r) => groundTraits(r.hunt).length).length;
  console.log(fails.length ? 'hunt-list-traits: RED, ' + fails.length + ' finding(s)'
    : 'hunt-list-traits: ' + n + ' Hunts lines name the Traits the server rolls there, the rest none');
  process.exit(fails.length ? 1 : 0);
}
if (isMain(import.meta.url)) {
  try { await main(); } catch (e) { console.error('hunt-list-traits: HARNESS ' + (e && e.stack || e)); process.exit(2); }
}
