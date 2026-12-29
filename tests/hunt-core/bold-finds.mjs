// tests/hunt-core/bold-finds.mjs — PAST DEPTH 20 A RARE IS LIKELIER, AND EVERY SEAT STARTS ON THE STYLE THAT FIGHTS WELL (the decision audit, 2026-12-22; one Depth
// rule, 2026-12-29).
//
//   deep-likelier   the same fight past Depth 20, with DEEP.findPm and without it (a planted copy at 1000): more Rares, and not one point of XP, coin, kills
//                   or supplies moved. Viewed (16 s settles) and closed (10 min settles) find the same pieces, earn the same and owe the same pity.
//   shallow-same    the same hunt higher up finds the same pieces with it and without it.
//   styles          an unset style: the tank Defensive, every other seat Offensive; a style the player set stays.
//   mage-gates      no default Mage move waits for mana, and one that is held by its monsters still is.
// Node only, run by run-all.mjs. Proof: the mutants below, planted in a temp copy.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadPlay } from './fixtures/play-ground.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { casesOnly } from '../_mutant-batch.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const V = sourceQuery(ROOT);
const MIN = 60000;
const FOUR = ['tank', 'healer', 'ranger', 'mage'];
const FLAT = [['src/data/danger.js', 'findPm: 1250,', 'findPm: 1000,']];

function plant(edits) {
  const root = mkdtempSync(join(tmpdir(), 'hunt-bold-'));
  for (const d of ['src/core', 'src/data', 'src/session', 'supabase/functions/hr-accrue']) cpSync(join(ROOT, d), join(root, d), { recursive: true });
  cpSync(join(ROOT, 'src/build-info.js'), join(root, 'src/build-info.js'));
  for (const [file, from, to] of edits) {
    const f = join(root, file), src = readFileSync(f, 'utf8'), n = src.split(from).length - 1;
    if (n !== 1) throw new Error('plant: ' + file + ' has ' + n + ' copies of the anchor ' + JSON.stringify(from.slice(0, 60)));
    writeFileSync(f, src.replace(from, () => to));
  }
  return { root, done: () => rmSync(root, { recursive: true, force: true }) };
}

async function load(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  return { root, P: await loadPlay(root), danger: await imp('src/data/danger.js'), rules: await imp('src/data/rule-subjects.js'), roles: await imp('src/core/hunt/roles.js'), };
}

/* An hour of the Glade with Rares due every 20 minutes, so a four finds enough to count (the Lab's own `hours` dial). A hero who falls stays out, as on
   the server (dropEnded): the tank dies near the end of this hour, and one who came back at the next settle was back after 16 s viewed and never closed */
function play(M, deep, windowMs) {
  const td = { luckPm: {}, pity: {}, found: [], hours: { rare: 0.05, very_rare: 0.2 } };
  const o = M.P.run('mosslight_glade', deep ? 40 : 22, FOUR, { fullSet: true, spanMs: 60 * MIN, windowMs, personalLoot: true, holdLevel: true, dropEnded: true, plan: { risk: 'bold', danger: deep ? M.danger.DANGER_GROUNDS.mosslight_glade.topStep + 30 : 40, depthLimit: deep ? 25 : 20 }, gold: 1000000, traitDrops: td });
  return { n: td.found.length, found: JSON.stringify(td.found.map((f) => [f.key, f.rarity, f.base, f.atMs])), falls: o.totals.falls,
    pity: JSON.stringify(td.pity), plain: JSON.stringify([o.totals.levelXp, o.totals.coin, o.totals.kills, o.totals.falls, o.totals.store]) };
}

let flat = null;
const CASES = {
  'deep-likelier': (M) => {
    const on = play(M, true, 10 * MIN), viewed = play(M, true, 16000), off = play(flat, true, 10 * MIN);
    if (on.plain !== off.plain) return 'the bonus moved something besides finds: ' + on.plain + ' against ' + off.plain;
    if (!(off.n > 60)) return 'fixture: ' + off.n + ' finds are too few to judge';
    if (!(on.n > off.n * 1.08)) return 'a deep hunt found ' + on.n + ' with its bonus and ' + off.n + ' without';
    if (viewed.found !== on.found) return 'a viewed deep hunt found another set than a closed one (' + viewed.n + ' and ' + on.n + ')';
    if (viewed.plain !== on.plain || viewed.pity !== on.pity) return 'a viewed deep hunt paid ' + viewed.plain + ' and a closed one ' + on.plain + ', or its pity differs';
    return null;
  },
  'shallow-same': (M) => (play(M, false, 10 * MIN).found === play(flat, false, 10 * MIN).found ? null : 'a hunt over Depth 20 finds what a deeper one should'),
  styles: (M) => {
    for (const r of [...FOUR, 'melee_dps']) {
      const want = r === 'tank' ? 'defensive' : 'offensive', got = M.roles.settingsOf(r, {}, FOUR).stance;
      if (got !== want) return r + ' starts on ' + got + ', not ' + want;
      if (M.roles.settingsOf(r, { stance: 'balanced' }, FOUR).stance !== 'balanced') return r + ' lost the style its player set';
    }
    return null;
  },
  'mage-gates': (M) => {
    const by = Object.fromEntries(M.rules.ROLE_RULES.mage.map((s) => [s.action.id, s.conditions]));
    if (Object.values(by).flat().some((c) => c.metric === 'self_mana_pct')) return 'a default Mage move waits for mana';
    return by.hoarfrost.some((c) => c.metric === 'enemies_in_aoe') ? null : 'Hoarfrost no longer waits for its monsters';
  },
};

const MUTANTS = [
  { name: 'the deep Depths pay nothing in Rares', case: 'deep-likelier', edits: [['src/core/hunt-rewards.js', '? DEEP.findPm / 1000 : 1', '? 1 : 1']] },
  { name: 'a hero\'s roll follows where the settle was cut', case: 'deep-likelier', edits: [['src/core/combat-sim.js', "seedOf(ctx, 't:' + u, sw)", "seedOf(ctx, 't:' + u, sw + (startMs % 9973))"]] },
  { name: 'every Depth pays them', case: 'shallow-same', edits: [['src/core/hunt-rewards.js', ' && deepOn(ground, world.danger) > 0 ?', ' ?']] },
  { name: 'the tank fights Balanced again', case: 'styles', edits: [['src/data/rule-subjects.js', "tmode: 'nearest', stance: 'defensive'", "tmode: 'nearest', stance: 'balanced'"]] },
  { name: 'Frost Lance waits for mana again', case: 'mage-gates', edits: [['src/data/rule-subjects.js', "slot('frost_lance')", "slot('frost_lance', [{ metric: 'self_mana_pct', op: 'gte', value: 70 }])"]] },
];

let failed = 0;
const fp = plant(FLAT);
flat = await load(fp.root);
const M = await load(ROOT);
for (const [name, fn] of Object.entries(CASES)) { let bad; try { bad = fn(M); } catch (e) { bad = 'threw ' + (e.stack || e); } if (bad) { failed++; console.log('FAIL  ' + name + ': ' + bad); } }
const PLANTED = casesOnly() ? [] : MUTANTS;
for (const m of PLANTED) {
  let p = null, bad = null;
  try { p = plant(m.edits); bad = CASES[m.case](await load(p.root)); } catch (e) { failed++; console.log('FAIL  mutant "' + m.name + '" HARNESS ' + (e.stack || e)); continue; } finally { if (p) p.done(); }
  if (!bad) { failed++; console.log('FAIL  mutant "' + m.name + '" was NOT caught by ' + m.case); }
}
fp.done();
console.log(failed ? 'bold-finds: ' + failed + ' FAILED' : '  ' + Object.keys(CASES).length + ' cases, ' + PLANTED.length + ' mutants caught\nhunt-core/bold-finds: green');
process.exit(failed ? 1 : 0);
