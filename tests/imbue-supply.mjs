#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/imbue-supply.mjs — A RECIPE ASKS FOR WHAT A HUNT GIVES (src/data/imbue-rules.js `parts`, against the drop rows of src/data/monsters.js).
//
// A drop row's `everyHours` is the hunted hours a hero of the reference company takes to find one (src/data/drop-hours.js), so a recipe's
// hours are its counts times those. The approved recipes read 4.3 to 9.6 found one part after the other; a company finds them side by side.
// A drop row or a count that moves a recipe out of HOURS turns this red: change the count, never the drop, for an imbuement's sake.
//
//   node tests/imbue-supply.mjs            the rules
//   node tests/imbue-supply.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: economy-selftests | Imbuement recipes take 4 to 10 hunted hours a hero to supply, each part from one monster, no two parts under one name
// ci-run: node tests/imbue-supply.mjs
// ci-run: node tools/mutant-gate.mjs node tests/imbue-supply.mjs --mutate
//
// mutant-anchors: src/data/imbue-rules.js src/data/grounds/charwood/pack.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   IP-1  every part is one monster's drop, with its hours
//   IP-2  a recipe's parts take HOURS hunted hours a hero
//   IP-3  no single part takes more than MOST of them, so no recipe waits on one monster
//   IP-4  two items a player sees side by side in the recipes never share a name
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard } from './_pure-guard.mjs';

const HOURS = [4, 10], MOST = 7;

async function pure(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href + '?t=' + Date.now());
  const [D, MO, IT] = await Promise.all([imp('src/data/imbue-rules.js'), imp('src/data/monsters.js'), imp('src/data/items.js')]);
  const out = [], from = new Map(), names = new Map();
  for (const [id, m] of Object.entries(MO.MONSTERS)) for (const d of m.drops || []) from.set(d.id, [...(from.get(d.id) || []), { id, hours: Number(d.everyHours) }]);
  for (const id of Object.keys(D.IMBUE_RULES).filter(D.imbueMade)) {
    let hours = 0;
    for (const [part, n] of Object.entries(D.IMBUE_RULES[id].parts)) {
      const by = from.get(part) || [];
      if (by.length !== 1 || !(by[0].hours > 0)) { out.push('IP-1 ' + id + ': ' + part + ' drops from ' + (by.map((b) => b.id + ' every ' + b.hours + ' h').join(', ') || 'nothing')); continue; }
      const h = n * by[0].hours;
      hours += h;
      if (h > MOST) out.push('IP-3 ' + id + ': ' + n + ' ' + part + ' take ' + h.toFixed(1) + ' hunted hours, more than ' + MOST);
      names.set(IT.ITEMS[part].n, new Set([...(names.get(IT.ITEMS[part].n) || []), part]));
    }
    if (!(hours >= HOURS[0] && hours <= HOURS[1])) out.push('IP-2 ' + id + ': its parts take ' + hours.toFixed(1) + ' hunted hours, want ' + HOURS.join(' to '));
  }
  for (const [n, ids] of names) if (ids.size > 1) out.push('IP-4 ' + [...ids].join(' and ') + ' are both "' + n + '"');
  return out;
}

const RULES = 'src/data/imbue-rules.js';
const MUTANTS = [
  ['a recipe asks for twice the parts', RULES, '{ coffin_nail: 25, sergeant_spur: 10 }', '{ coffin_nail: 50, sergeant_spur: 20 }'],
  ['a recipe is nearly free', RULES, '{ pit_rat_tail: 15, lime_ball: 5 }', '{ pit_rat_tail: 5, lime_ball: 2 }'],
  ['a part no monster drops', RULES, '{ briar_hook: 20, sowers_bag: 10 }', '{ briar_hook: 20, iron_bar: 10 }'],
  ['a recipe waits on one monster', RULES, '{ crow_quill: 15, brook_bear_tooth: 2 }', '{ crow_quill: 5, brook_bear_tooth: 3 }'],
  ['two Rake Tines', 'src/data/grounds/charwood/pack.js', "n: 'Charwood Rake Tine'", "n: 'Rake Tine'"],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/imbue-supply.mjs', pure, mutants: MUTANTS,
  green: 'every recipe\'s parts are found in 4 to 10 hunted hours a hero, each from one monster' });
