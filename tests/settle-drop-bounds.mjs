#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/settle-drop-bounds.mjs — EVERY ITEM THE ENGINE CAN DROP ON A GROUND, THE SETTLE MAY PAY.
//
//   node tests/settle-drop-bounds.mjs            the guard (credential-free, no database)
//   node tests/settle-drop-bounds.mjs --mutate   every planted defect must be CAUGHT
//
// mutant-anchors: tools/gen-hunt-sessions.mjs, tools/lib/retired-spawns.mjs
//
// THE FAILURE (P1, 2026-10-30, account 0d959747, four heroes at mosslight_glade). The Brook Bear (v0.2.64)
// stands only in the Glade's boxes' FILL rows (a pocket's `pack` past its `spawns`): a pull past its base
// brings it, the engine kills it and rolls its table, but tools/gen-hunt-sessions.mjs wrote
// hr_hunt_ground_spawns from the as-built `spawns` only. The settle's item bound (hr_hunt_apply_instance
// (4c): kills x the most rows naming the item over the kill bounds of the ground's spawn rows) was 0 for
// raw_bear_meat, bear_claw and brook_bear_tooth, every window that dropped one was refused value_over
// (72 refusals in a day), and the sixth refusal forfeited the hunt: the server ended real players' hunts.
//
// THE RULE, on the OPEN grounds (the ones the catalogue serves):
//   reach        every monster the ENGINE can spawn on a ground (src/data/hunt-grounds.js pullRows, the rows
//                src/core/hunt/pull-cycle.js spawnPack spawns, at every density 0..DENSITY_PICK.max) has a
//                spawn row for that ground in the generated catalogue
//   item-bound   every item such a monster's table names (src/data/monsters.js drops, one unit a row:
//                src/core/drops.js rollDropTable) has, on that ground, the settle's own item bound computed
//                from the generated rows at least the rows one kill names it
//   value-bound  each reachable monster has a kill-bound row, and the settle's gold a kill over the ground's
//                spawn rows is at least its top coin roll (src/data/monsters.js gp, hunt-rewards.js payKill)
//   way-back     every monster the list BEFORE this one held for the Mill Cellar (LIST_BEFORE) is still in it, each of its drops still inside the
//                settle's bound there: the engine before The First Adventure's five rooms fields them, and it runs while the lists are already on
//                and again if the engine is put back (security, 2026-12-26: its every save there was refused)
// The catalogue read is the GENERATED SQL itself (the file that applies: tools/gen-hunt-sessions.mjs OUT; a
// mutant's, its planted generator's render()), parsed here, never the generator's in-memory rows.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, plant } from './hunt-core/fixtures/h1.js';

const imp = (root, p) => import(pathToFileURL(join(root, p)).href);

/* The VALUES rows of one generated insert, as arrays of SQL literals. */
function valuesOf(sql, table) {
  const head = `insert into public.${table} (`;
  const at = sql.indexOf(head);
  if (at < 0) throw new Error(`the catalogue has no insert into ${table}`);
  const body = sql.slice(sql.indexOf(' values\n', at) + 8, sql.indexOf(';\n', at));
  const rows = [];
  for (const line of body.split('\n')) {
    const m = /^\s*\((.*)\),?$/.exec(line);
    if (!m) throw new Error(`${table}: unparsed row ${JSON.stringify(line.slice(0, 80))}`);
    const cells = [];
    const re = /'((?:[^']|'')*)'(?:::jsonb)?|(-?\d+(?:\.\d+)?)|(true|false|null)/g;
    let c;
    while ((c = re.exec(m[1]))) cells.push(c[1] !== undefined ? c[1].replace(/''/g, "'") : c[2] !== undefined ? Number(c[2]) : c[3]);
    rows.push(cells);
  }
  return rows;
}

/** The findings for the tree at `root` against `sql` (the generated catalogue's text). [] = green. */
async function check(root, sql) {
  const G = await imp(root, 'src/data/hunt-grounds.js');
  const { MONSTERS } = await imp(root, 'src/data/monsters.js');
  const bounds = {}, spawns = {};
  for (const [id, gold, xp, drops] of valuesOf(sql, 'hr_hunt_kill_bounds')) bounds[id] = { gold, xp, drops: JSON.parse(drops) };
  for (const [hunt, monster] of valuesOf(sql, 'hr_hunt_ground_spawns')) (spawns[hunt] = spawns[hunt] || new Set()).add(monster);
  /* A GROUND PACK's bounds AND spawn rows ship in its own additive file until a whole file folds it (tools/pack/whole.mjs, lane/b-ground-pack):
     the settle reads both tables whole, so this reads both files. An open pack with no file on disk has neither, and reads red here (and in
     tests/ground-pack.mjs GP-2). (The spawn rows were missed until the Barrow March opened, lane/b-open-march: every open pack read unreached.) */
  const { packIds } = await imp(root, 'tools/pack/files.mjs'), { packSqlOf, foldedPacks } = await imp(root, 'tools/pack/whole.mjs'), { rowsOf } = await imp(root, 'tools/pack/sql.mjs');
  /* A FOLDED pack's file applied BEFORE the whole file, which empties both tables (`delete from`) and re-states them: on the server its
     rows are the whole file's, never its own file's. Read them there only, or a row the fold lost hides behind the pack file (v0.2.134
     folded the five March packs). */
  const folded = new Set(foldedPacks((await imp(root, 'tools/gen-hunt-sessions.mjs')).OUT_NAME, root));
  for (const pid of packIds(root)) {
    if (folded.has(pid)) continue;
    const f = packSqlOf(pid, root), path = f && join(root, 'supabase', 'migrations', f);
    if (!path || !existsSync(path)) continue;
    const str = (x) => x.replace(/^'|'(::jsonb)?$/g, '').replace(/''/g, "'");
    for (const s of rowsOf(readFileSync(path, 'utf8'))) for (const r of s.rows) {
      const v = (c) => r[s.cols.indexOf(c)];
      if (s.table === 'hr_hunt_kill_bounds') bounds[str(v('monster_id'))] = { gold: Number(v('gold_max')), xp: Number(v('xp_max')), drops: JSON.parse(str(v('drops'))) };
      else if (s.table === 'hr_hunt_ground_spawns') (spawns[str(v('hunt_id'))] = spawns[str(v('hunt_id'))] || new Set()).add(str(v('monster_id')));
    }
  }
  const out = [];
  const grounds = Object.values(G.OPEN_GROUNDS);
  if (!grounds.length) out.push('no open ground: nothing proved');
  for (const g of grounds) {
    const rows = spawns[g.hunt] || new Set();
    const reach = new Set();
    for (let p = 0; p < g.pockets.length; p++) {
      for (let size = 0; size <= G.DENSITY_PICK.max; size++) for (const s of G.pullRows(g, p, size)) reach.add(s.monster);
    }
    const over = (f) => Math.max(0, ...[...rows].map((m) => (bounds[m] ? f(bounds[m]) : 0)));
    for (const m of [...reach].sort()) {
      if (!rows.has(m)) out.push(`reach: ${g.id}: the engine spawns ${m}, which has no hr_hunt_ground_spawns row for ${g.hunt}`);
      if (!bounds[m]) out.push(`value-bound: ${g.id}: ${m} has no hr_hunt_kill_bounds row`);
      const top = Math.ceil(Number((MONSTERS[m].gp || [0, 0])[1]) || 0);   // the engine's top coin roll (hunt-rewards.js payKill)
      if (over((b) => b.gold) < top) out.push(`value-bound: ${g.id}: the settle's gold a kill (${over((b) => b.gold)}) is under ${m}'s top roll (${top})`);
      const per = {};
      /* the ground's own rows (base-drops.js) roll on every kill there too */
      for (const d of (MONSTERS[m].drops || []).concat(g.drops || [])) if (d && d.id) per[d.id] = (per[d.id] || 0) + 1;
      for (const [item, need] of Object.entries(per).sort()) {
        const bound = over((b) => Number(b.drops[item]) || 0);
        if (bound < need) out.push(`item-bound: ${g.id}: ${m} drops ${item} (${need} a kill), the settle's bound is ${bound} a kill (refused value_over)`);
      }
    }
  }
  return out;
}

/** The way-back findings of `sql` (the hunt sessions list) and `huntsSql` (the hunts list) against the lists before them. */
const LIST_BEFORE = { ground: 'mill_cellar', sessions: '3081-shield-throw-hunt-sessions-catalogue.generated.sql', hunts: '2786-clan-boss-hunts-catalogue.generated.sql' };
function wayBack(sql, huntsSql) {
  const old = (f) => readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8'), g = LIST_BEFORE.ground, out = [];
  const on = (text, table) => valuesOf(text, table).filter(([hunt]) => hunt === g).map(([, m]) => m);
  const dropsOf = (text) => Object.fromEntries(valuesOf(text, 'hr_hunt_kill_bounds').map(([id, , , drops]) => [id, JSON.parse(drops)]));
  const now = on(sql, 'hr_hunt_ground_spawns'), bounds = dropsOf(sql), was = dropsOf(old(LIST_BEFORE.sessions)), before = on(old(LIST_BEFORE.sessions), 'hr_hunt_ground_spawns');
  if (!before.length) out.push(`way-back: ${LIST_BEFORE.sessions} names no monster on ${g}: nothing proved`);
  for (const m of before) {
    if (!now.includes(m)) out.push(`way-back: ${g}: the engine before this one fields ${m}, which has no hr_hunt_ground_spawns row`);
    for (const [item, n] of Object.entries(was[m] || {})) {
      const bound = Math.max(0, ...now.map((x) => Number((bounds[x] || {})[item]) || 0));
      if (bound < n || !(Number((bounds[m] || {})[item]) >= n)) out.push(`way-back: ${g}: ${m} dropped ${item} (${n} a kill), its bound is ${(bounds[m] || {})[item] || 0}`);
    }
  }
  const hunts = on(huntsSql, 'hr_hunt_spawns');
  for (const m of on(old(LIST_BEFORE.hunts), 'hr_hunt_spawns')) if (!hunts.includes(m)) out.push(`way-back: ${g}: the engine before this one fields ${m}, which has no hr_hunt_spawns row`);
  return out;
}

/* The committed whole hunt-sessions file, as the generator names it (a regen moves it forward: a literal name here went stale on 2027-05-02). */
const WHOLE = 'supabase/migrations/' + (await imp(ROOT, 'tools/gen-hunt-sessions.mjs')).OUT_NAME;

const MUTANTS = [
  /* The bear stands in Vine Hollow as built since lane/c-brook-bear (the designer's ruling 3, 2026-11-10), so no open ground has a creature only a bigger
     pull brings: the bug needs one, and the mutant puts the bear back where it stood on 2026-10-30 (the fill rows) beside the generator's slip. */
  { name: 'the spawn rows back to the as-built spawns (the Brook Bear bug, the bear back in the fill rows)', want: /^reach: mosslight_glade: the engine spawns brook_bear/,
    edits: [['tools/gen-hunt-sessions.mjs', '      for (const s of ((!p.filled && p.pack) || p.spawns || [])) {', '      for (const s of (p.spawns || [])) {'],
      ['src/data/hunt-grounds.js', "['walking_vine', 'brook_bear'], ['carrion_crow', 'walking_vine', 'glade_poacher', 'carrion_crow', 'carrion_crow', 'walking_vine']",
        "['walking_vine', 'carrion_crow'], ['brook_bear', 'walking_vine', 'glade_poacher', 'carrion_crow', 'carrion_crow', 'walking_vine']"]] },
  { name: 'a kill bound that forgets the Uncommon band', want: /^item-bound: .* \(1 a kill\), the settle's bound is 0/,
    edits: [['tools/gen-hunt-sessions.mjs', "for (const d of (m.drops || [])) if (d && d.id && ID.test(d.id)) drops[d.id]",
      "for (const d of (m.drops || [])) if (d && d.id && ID.test(d.id) && d.band !== 'uncommon') drops[d.id]"]] },
  { name: 'a kill bound of one unit whatever the rows', want: /^item-bound: .*\(2 a kill\), the settle's bound is 1/,
    edits: [['tools/gen-hunt-sessions.mjs', 'drops[d.id] = (drops[d.id] || 0) + 1;', 'drops[d.id] = 1;'],
      ['src/data/monsters.js', "{ id: 'raw_bear_meat', everyHours: 0.3333, ch: 0.477, band: 'common' },", "{ id: 'raw_bear_meat', everyHours: 0.3333, ch: 0.477, band: 'common' }, { id: 'raw_bear_meat', everyHours: 1, ch: 0.159, band: 'common' },"]] },
  /* the old Cellar's monsters: a row gone from both lists, and a row whose kill no longer names the Cellar's cache */
  { name: 'the lists forget a monster the engine before this one fields', want: /^way-back: mill_cellar: the engine before this one fields slime/,
    edits: [['tools/lib/retired-spawns.mjs', "    Object.freeze({ monster: 'slime', w: 1, n: 1, drops: Object.freeze(['cache_mill_cellar']) }),\n", '']] },
  { name: 'an old monster\'s kill without the Cellar\'s cache', want: /^way-back: mill_cellar: hive_wasp dropped cache_mill_cellar/,
    edits: [['tools/lib/retired-spawns.mjs', "monster: 'hive_wasp', w: 1, n: 1, drops: Object.freeze(['cache_mill_cellar'])", "monster: 'hive_wasp', w: 1, n: 1, drops: Object.freeze([])"]] },
  /* a folded pack's spawn row lost by the whole file that empties the table after it (the pack's own earlier file still names it, and
     must not hide the loss: the tables are read as the settle reads them, last writer first) */
  { name: 'the whole file loses the folded Pyre Field\'s Charred Pikeman spawn row', want: /^reach: pyre_field: the engine spawns charred_pikeman/, committed: true,
    edits: [[WHOLE, "  ('pyre_field', 'charred_pikeman', 23),\n", '']] },
  /* THE SIX GROUNDS, 2026-12-17 (not yet live): the packs' files named their monsters' drops and not the ground's base weapons and armor */
  { name: 'a pack file whose bounds forget the ground\'s own base gear', want: /^item-bound: the_tanyards: .* drops ember_sword \(1 a kill\), the settle's bound is 0/, committed: true,
    edits: [], strip: ['the_tanyards', /,"ember_sword":1/g] },
  { name: 'the gold bound read off the low roll', want: /^value-bound: /,
    edits: [['tools/gen-hunt-sessions.mjs', 'const gold = Math.max(0, Math.ceil(Number((m.gp || [0, 0])[1]) || 0));', 'const gold = Math.max(0, Math.ceil(Number((m.gp || [0, 0])[0]) || 0));']] },
];
/* What a planted generator needs beside src/core and src/data (its imports). */
const TREES = ['src/session', 'supabase/functions/hr-accrue', 'tools/gen-hunt-sessions.mjs', 'tools/gen-hunts.mjs', 'tools/pack', 'tools/lib', 'tests/_is-main.mjs', 'supabase/migration-notes',
  /* the open packs' own files: the settle reads their rows too */
  ...(await (async () => { const { packIds } = await imp(ROOT, 'tools/pack/files.mjs'), { packSqlOf } = await imp(ROOT, 'tools/pack/whole.mjs');
    return packIds(ROOT).map((id) => packSqlOf(id, ROOT)).filter(Boolean).map((f) => 'supabase/migrations/' + f); })()),
  /* the committed whole file a `committed` mutant reads (GEN.render() of a tree with open packs folds them in, which would hide a pack file's edit) */
  WHOLE];

if (process.argv.includes('--mutate')) {
  const clean = await check(ROOT, readFileSync((await imp(ROOT, 'tools/gen-hunt-sessions.mjs')).OUT, 'utf8'));
  if (clean.length) { console.error('settle-drop-bounds --mutate: the clean tree is RED:\n  ' + clean.join('\n  ')); process.exit(1); }
  let missed = 0;
  for (const mu of MUTANTS) {
    const p = plant(mu.edits, TREES);
    /* `strip`: every copy of one item out of the file the settle reads the pack from, its own or the whole file that folded it (a row a monster, where plant() takes one anchor) */
    if (mu.strip) {
      const { packSqlOf, foldedPacks } = await imp(ROOT, 'tools/pack/whole.mjs'), { OUT_NAME } = await imp(ROOT, 'tools/gen-hunt-sessions.mjs');
      const f = join(p.root, 'supabase', 'migrations', foldedPacks(OUT_NAME, ROOT).includes(mu.strip[0]) ? OUT_NAME : packSqlOf(mu.strip[0], ROOT)), src = readFileSync(f, 'utf8');
      const cut = src.replace(mu.strip[1], '');
      if (cut === src) throw new Error('strip: nothing to cut in ' + f);
      writeFileSync(f, cut);
    }
    let fails;
    try {
      const GEN = await imp(p.root, 'tools/gen-hunt-sessions.mjs');
      const list = mu.committed ? readFileSync(GEN.OUT, 'utf8') : GEN.render();
      fails = (await check(p.root, list)).concat(mu.committed ? [] : wayBack(list, (await imp(p.root, 'tools/gen-hunts.mjs')).render()));
    } catch (e) { fails = ['threw ' + (e && e.message)]; } finally { p.done(); }
    const caught = fails.some((f) => mu.want.test(f));
    console.log(`  ${caught ? 'caught' : 'MISSED'}: ${mu.name}${caught ? ' (' + fails.find((f) => mu.want.test(f)).slice(0, 110) + ')' : ' (fails: ' + (fails.join(' | ') || 'none') + ')'}`);
    if (!caught) missed++;
  }
  if (missed) { console.error(`settle-drop-bounds --mutate: ${missed} of ${MUTANTS.length} mutants NOT caught`); process.exit(1); }
  console.log(`settle-drop-bounds --mutate: all ${MUTANTS.length} mutants caught`);
} else {
  const GEN = await imp(ROOT, 'tools/gen-hunt-sessions.mjs');
  const list = readFileSync(GEN.OUT, 'utf8');
  const fails = (await check(ROOT, list)).concat(wayBack(list, readFileSync((await imp(ROOT, 'tools/gen-hunts.mjs')).OUT, 'utf8')));
  if (fails.length) {
    console.error(`settle-drop-bounds: ${fails.length} finding(s) in ${GEN.OUT_NAME}:\n  ` + fails.join('\n  '));
    process.exit(1);
  }
  console.log(`settle-drop-bounds: every item the engine can drop on the ${Object.keys((await imp(ROOT, 'src/data/hunt-grounds.js')).OPEN_GROUNDS).length} open grounds is inside the settle's bound (${GEN.OUT_NAME})`);
}
