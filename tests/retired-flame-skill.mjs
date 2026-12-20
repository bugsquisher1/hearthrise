#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/retired-flame-skill.mjs — THE OLD INNER FLAME SKILL AND ITS FUEL RUNS STAY RETIRED (lane/cloud-retire-flame-skill, 2026-12-05;
// docs/design/redesign/09-crafting.md 4.13 row 3 and 4.17, 21-flame-temper-imbue-loot.md 1.8 step 5; 1162 to 1166).
//
// The flame is the company's (1160, src/data/inner-flame.js). The hero skill of that name, its XP and the Great Hearth's everyday
// fuel runs (`fuel_<item>`, a town activity that trained it) left the game together, and nothing converts.
//
//   node tests/retired-flame-skill.mjs            the rules
//   node tests/retired-flame-skill.mjs --mutate   every planted defect must turn a named rule RED [--only <words>]
//
// ci-step: economy-selftests-2 | Old Inner Flame - the skill, its XP and the fuel runs stay retired (data, edge, chain end, a hero's rows)
// ci-run: node tests/retired-flame-skill.mjs
// ci-run: node tools/mutant-gate.mjs node tests/retired-flame-skill.mjs --mutate
//
// mutant-anchors: src/data/skills.js src/shell/windows/character/sheet.js supabase/functions/hr-accrue/catalogue.js src/session/residue.js supabase/migrations/1162-retire-flame-skill.sql supabase/migrations/1164-retire-flame-skill-items-catalogue.generated.sql supabase/migrations/1171-hearth-burn-note.sql tools/gen-catalogues.mjs
// mutant-writes-tree: no — a JS defect is planted into a temp copy of src and the edge (tests/_pure-guard.mjs planted), a SQL defect into the replay's own text
//
//   RF-1 DATA     src/data/skills.js holds no `inner_flame` row, and the catalogue rows derived from src/data (tools/catalogue-rows.mjs) hold
//                 no `fuel_*` activity
//   RF-2 EDGE     the shipped edge index of fuel runs (supabase/functions/hr-accrue/catalogue.js FUEL_RUNS) is empty: no door can start or
//                 pay one
//   RF-3 FIXTURE  tests/_fuel-runs.mjs (the last rows, kept only to drive the inert machinery in tests) is imported by no src/ or
//                 supabase/ file
//   RF-4 CHAIN    at the replayed chain's end hr_skills holds no `inner_flame`, hr_activities no `fuel_*` row, the town hosts no station
//                 for the old skill, and neither companion offer asks a skill
//   RF-5 A HERO   a hero who held Inner Flame XP, was on a fuel run, and had one stashed as its errand and as its last activity before
//                 1162: at the chain's end it holds no row of the skill, one admin ledger row `retire_flame_skill` names the XP it lost,
//                 and its pointer, errand and last activity are idle or clear
//   RF-6 WORDS    no screen under src/shell names the old Inner Flame skill as a source (the character sheet's Regeneration did)
//   RF-7 RECORD   at the chain end no row of the client RPC surface (hr_client_rpc_baseline) names Inner Flame XP, and hr_hearth_burn's names
//                 its money: luck, room + burst, no XP (Security 2026-12-06 R-4, F-7; 1171-hearth-burn-note.sql)
// NOT FORBIDDEN: the `inner_flame` key of hr_flags (the company flame's switch, 1160) and hr_lb_skills' `inner_flame` entry (its board
//   ranks nobody, as Stonemason's and Bounty Hunter's do; HANDOFFS 2026-12-05 owes it with the artisan machinery's retirement).
// ════════════════════════════════════════════════════════════════════════
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, planted } from './_pure-guard.mjs';
import { bootReplay, chainFiles } from './schema-replay.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { scopedMutants } from '../tools/lib/mutant-scope.mjs';

const GUARD = 'tests/retired-flame-skill.mjs';
const F1141 = '1162-retire-flame-skill.sql';
const F1142 = '1164-retire-flame-skill-items-catalogue.generated.sql';
const F1171 = '1171-hearth-burn-note.sql';
/* THE CATALOGUE'S LATER CARRIERS (lane/cut-sweep-pending, 2026-12-09): tools/gen-catalogues.mjs writes each forward items catalogue whole
   (1193-cut-sweep-pending-items-catalogue carries 1164), so a defect planted in 1164 alone is mended at the chain end by its carrier and
   the mutant reads clean. A catalogue mutant plants into 1164 AND every later items catalogue holding each anchor once (one-town-work-cut's
   CARRIERS, the same class). LATER is the replay's own order (a date-named catalogue sorts after 1164 by name and runs before it). */
const carriersOf = async (file, pairs) => {
  if (file !== F1142) return [];
  const order = (await chainFiles()).map(([n]) => n);
  return order.slice(order.indexOf(F1142) + 1).filter((f) => f.endsWith('-items-catalogue.generated.sql'))
    .filter((f) => { const x = readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r\n/g, '\n'); return pairs.every(([a]) => x.split(a).length === 2); });
};
const SKILL = 'inner_flame';
/* the temp copy holds the edge beside src: catalogue.js imports src/ by `../../../src` */
const COPY = ['supabase/functions'];
const U = '000000c0-0000-4000-a000-0000000f1a3e';
const XP = 123456;
const js = (v) => String(JSON.stringify(v === undefined ? null : v)).slice(0, 240);

/* ── RF-1 to RF-3: the source, from `base` (the repository, or a temp copy with one defect planted) ── */
async function pure(base) {
  const out = [];
  const imp = (p) => import(pathToFileURL(join(base, p)).href + '?t=' + Date.now());
  const { SKILLS_DEF } = await imp('src/data/skills.js');
  if (Object.hasOwn(SKILLS_DEF, SKILL)) out.push('RF-1 src/data/skills.js holds an `inner_flame` skill row again: ' + js(SKILLS_DEF[SKILL]));
  const { FUEL_RUNS } = await imp('supabase/functions/hr-accrue/catalogue.js');
  const runs = Object.keys(FUEL_RUNS || {});
  if (runs.length) out.push('RF-2 the edge indexes ' + runs.length + ' fuel run(s) again: ' + js(runs.slice(0, 4)));
  const walk = (d) => readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    if (statSync(p).isDirectory()) return n === 'node_modules' || n === 'vendor' || n.startsWith('.') ? [] : walk(p);
    return /\.(m?js|ts)$/.test(n) ? [p] : [];
  });
  for (const dir of ['src', 'supabase']) {
    for (const p of walk(join(base, dir))) if (/_fuel-runs(\.mjs)?['"]/.test(readFileSync(p, 'utf8'))) out.push('RF-3 ' + relative(base, p).replace(/\\/g, '/') + ' imports the test fixture tests/_fuel-runs.mjs');
  }
  /* RF-6 (the Coordinator's fast-forward playtest, 2026-12-06: the sheet's Regeneration still said "Source: Inner Flame"): no screen names
     the old skill as a source; the company flame is the account's, and recovery is every hero's alike */
  for (const p of [...walk(join(base, 'src', 'shell')), ...walk(join(base, 'src', 'data', 'text'))]) {   // the screens, and their words (v0.3.23)
    if (/Source: Inner Flame/.test(readFileSync(p, 'utf8'))) out.push('RF-6 ' + relative(base, p).replace(/\\/g, '/') + ' names the old Inner Flame skill as a source');
  }
  return out;
}

/* RF-1's second half reads the shipped derivation (tools/catalogue-rows.mjs resolves src/data from the repository); RF-4 proves the rows
   that reach the chain, so the plain run checks it here and the planted copies do not. */
async function catalogueRows() {
  const { deriveCatalogueRows } = await import(pathToFileURL(join(ROOT, 'tools', 'catalogue-rows.mjs')).href);
  const { activities } = await deriveCatalogueRows();
  const fuel = activities.filter((a) => /^fuel_/.test(a.activity_id) || a.req_skill === SKILL);
  return fuel.length ? ['RF-1 the catalogue derived from src/data holds ' + fuel.length + ' old-skill row(s): ' + js(fuel.slice(0, 3).map((a) => a.kind + ':' + a.activity_id))] : [];
}

/* ── RF-4, RF-5: the replayed chain, a hero seeded just before 1162 ── */
const SEED = `insert into auth.users (id) values ('${U}') on conflict do nothing;
select set_config('request.jwt.claim.sub', '${U}', false);
insert into public.hr_access_allowlist (user_id, note) values ('${U}', 'retired-flame-skill') on conflict (user_id) do nothing;
select public.hr_create_character(0);
select set_config('request.jwt.claim.sub', '', false);
insert into public.player_skills (user_id, slot, skill_id, xp) values ('${U}', 0, '${SKILL}', ${XP})
  on conflict (user_id, slot, skill_id) do update set xp = excluded.xp;
update public.player_state set active_kind = 'artisan', active_id = 'fuel_bones', active_since = now(), accrued_to = now(),
       errand_kind = 'artisan', errand_id = 'fuel_bones', errand_left = 3,
       last_activity_kind = 'artisan', last_activity_id = 'fuel_bones'
 where user_id = '${U}' and slot = 0;`;

async function chain(patches) {
  const r = await bootReplay({ seedBefore: new Map([[F1141, SEED]]),
    ...(patches ? { patches, fullChain: 'the chain END is judged: 1165 and 1166 run after the planted catalogue, every later file after 1162' } : {}) });
  const out = [];
  try {
    const q = async (sql, a = []) => (await r.db.query(sql, a)).rows;
    const one = async (sql, a = []) => { const rows = await q(sql, a); return rows.length ? Object.values(rows[0])[0] : null; };
    /* RF-4: the catalogue at the end */
    if (Number(await one('select count(*) from public.hr_skills where skill_id = $1', [SKILL]))) out.push('RF-4 hr_skills holds `inner_flame` at the chain end');
    const acts = await q("select kind || ':' || activity_id a from public.hr_activities where activity_id like 'fuel\\_%' or req_skill = $1 order by 1", [SKILL]);
    if (acts.length) out.push('RF-4 hr_activities holds ' + acts.length + ' old-skill row(s) at the chain end: ' + js(acts.slice(0, 4).map((x) => x.a)));
    if (await one("select to_regclass('public.hr_town_station_hosts') is not null")) {
      const hosts = await q('select map_id, kind, station_id from public.hr_town_station_hosts where skill = $1', [SKILL]);
      if (hosts.length) out.push('RF-4 the town hosts a station for the old skill: ' + js(hosts));
    }
    const gated = await q("select offer_id from public.hr_unlock_offers where offer_id in ('companion.owl', 'companion.honeybee') and (req_skill is not null or req_skill_level is not null)");
    if (gated.length) out.push('RF-4 a companion offer still asks a skill: ' + js(gated));
    /* RF-7: the approval record a gate reads describes what the verbs do now */
    const stale = await q("select proname from public.hr_client_rpc_baseline where note ~* 'inner flame xp' order by 1");
    if (stale.length) out.push('RF-7 the client surface still describes Inner Flame XP: ' + js(stale.map((x) => x.proname)));
    const burn = await one("select note from public.hr_client_rpc_baseline where proname = 'hr_hearth_burn' and grantee = 'authenticated'");
    if (!burn || !/MONEY \(luck\)/.test(burn) || !/room \+ burst/.test(burn) || !/no XP/.test(burn)) out.push('RF-7 hr_hearth_burn\'s surface note does not name its luck, its room + burst and no XP: ' + js(burn));
    /* RF-5: the hero seeded before 1162 */
    if (!Number(await one('select count(*) from public.player_state where user_id = $1 and slot = 0', [U]))) return ['HARNESS the seeded hero is missing at the chain end'];
    const rows = await q('select slot, xp from public.player_skills where user_id = $1 and skill_id = $2', [U, SKILL]);
    if (rows.length) out.push('RF-5 the hero still holds Inner Flame: ' + js(rows));
    const led = await q("select slot, meta from public.player_ledger where user_id = $1 and kind = 'admin' and intent = 'retire_flame_skill'", [U]);
    if (led.length !== 1) out.push('RF-5 the hero\'s loss is journalled ' + led.length + ' time(s), not once');
    else if (Number(led[0].meta && led[0].meta.skills && led[0].meta.skills['0:' + SKILL]) !== XP || led[0].slot !== 0) out.push('RF-5 the journal names ' + js(led[0]) + ', not the ' + XP + ' Inner Flame XP slot 0 held');
    const st = (await q('select active_kind, active_id, errand_kind, errand_id, last_activity_kind, last_activity_id from public.player_state where user_id = $1 and slot = 0', [U]))[0];
    if (st.active_kind !== 'idle' || st.active_id !== null || st.errand_kind !== null || st.errand_id !== null || st.last_activity_kind !== null || st.last_activity_id !== null) {
      out.push('RF-5 the hero still names a fuel run: ' + js(st));
    }
    return out;
  } finally { await r.db.close?.(); }
}

/* ── the defects ── */
const JS_MUTANTS = [
  ['the skill row is back', 'src/data/skills.js', 'export const SKILLS_DEF = {\n',
    "export const SKILLS_DEF = {\n  inner_flame: { name: 'Inner Flame', icon: 'x', cat: 'combat' },\n"],
  ['the edge indexes a fuel run again', 'supabase/functions/hr-accrue/catalogue.js', 'export const FUEL_RUNS = indexFuelRuns({});',
    "export const FUEL_RUNS = indexFuelRuns({ inner_flame: [{ id: 'fuel_bones', name: 'Bones', input: 'bones', output: null, xp: 40, req: 1, ms: 400 }] });"],
  ['the sheet names the old skill as the recovery\'s source', 'src/data/text/sheet.js', "How fast health and mana come back. It\\'s the same for every hero.",
    'How fast health and mana come back. Source: Inner Flame'],
  ['a client module imports the fixture', 'src/session/residue.js', "\nfunction sanitizeAwaySeen(v) {",
    "\nimport '../../tests/_fuel-runs.mjs';\nfunction sanitizeAwaySeen(v) {"],
];
const SQL_MUTANTS = [
  ['the catalogue keeps the skill row', F1142, [["  ('defense','Defense','combat'),\n", "  ('defense','Defense','combat'),\n  ('inner_flame','Inner Flame','combat'),\n"]]],
  ['the hero\'s loss is not journalled', F1141, [['    insert into public.player_ledger (user_id, slot, kind, intent, meta)\n', '    if false then insert into public.player_ledger (user_id, slot, kind, intent, meta)\n'],
    ["nothing converts'));\n", "nothing converts')); end if;\n"]]],
  ['the journal names no XP', F1141, [["jsonb_object_agg(g.slot::text || ':inner_flame', g.xp)", "jsonb_object_agg(g.slot::text || ':inner_flame', 0)"]]],
  /* the chain before 1171 (its update and its §4 gone): the record still says the burn pays Inner Flame XP */
  ['the surface note still describes the retired XP', F1171, [[" where proname = 'hr_hearth_burn' and grantee = 'authenticated';\n\n-- ── §4", ' where false;\n\n-- ── §4'],
    ["  if exists (select 1 from public.hr_client_rpc_baseline where note ~* 'inner flame xp') then", '  if false then'],
    ['  if v_note is null or position(', '  if false and (v_note is null or position('], ["position('no XP' in v_note) = 0 then", "position('no XP' in v_note) = 0) then"]]],
];

async function plain() {
  const fails = [...await pure(ROOT), ...await catalogueRows(), ...await chain(null)];
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? 'retired-flame-skill: ' + fails.length + ' rule(s) RED'
    : 'retired-flame-skill: no Inner Flame skill row in the data, the catalogue or the chain end, no fuel run in the edge, no hero\'s row left unjournalled, no screen names it as a source, the client surface names no retired XP (RF-1 to RF-7 green)');
  return fails.length ? 1 : 0;
}

async function mutate(argv) {
  const at = argv.indexOf('--only');
  const words = at > 0 ? argv[at + 1] : null;
  const all = [...JS_MUTANTS.map(([n, f, from, to]) => [n, f, from, to, 'js']), ...SQL_MUTANTS.map(([n, f, pairs]) => [n, f, pairs, null, 'sql'])];
  const picked = all.filter(([n]) => !words || n.includes(words));
  if (!picked.length) { console.log('  ✗ --only ' + words + ' selects no mutant'); return 2; }
  const mine = scopedMutants(GUARD, picked);
  if (!mine.length) return 0;
  for (const [label, run] of [['', async () => [...await pure(ROOT), ...await chain(null)]], [' (a temp copy of src and the edge, nothing planted)', () => planted({}, pure, COPY)]]) {
    const clean = await cleanControl(run);
    console.log(clean.line + label);
    if (clean.code) return clean.code;
  }
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [n, file, from, to, kind] of mine) {
    if (kind === 'js') {
      const text = readFileSync(join(ROOT, file), 'utf8');
      if (!text.includes(from)) { console.log('  ✗ ' + n + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      console.log(report(n, await judge(() => planted({ [file]: text.replace(from, to) }, pure, COPY)), counts));
    } else {
      const text = readFileSync(join(ROOT, 'supabase', 'migrations', file), 'utf8').replace(/\r\n/g, '\n');
      const missing = from.find(([x]) => !text.includes(x));
      if (missing) { console.log('  ✗ ' + n + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      const carriers = (await carriersOf(file, from)).map((f) => [f, from]);
      console.log(report(n, await judge(() => chain(new Map([[file, from], ...carriers]))), counts));
    }
  }
  console.log(exitOf(counts) ? 'retired-flame-skill --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'retired-flame-skill --mutate: ' + mine.length + '/' + mine.length + ' mutants caught, each by a named rule' + (mine.length === all.length ? '' : ' (of ' + all.length + ')'));
  return exitOf(counts);
}

try {
  const argv = process.argv.slice(2);
  process.exit(argv.includes('--mutate') ? await mutate(argv) : await plain());
} catch (e) {
  console.error('retired-flame-skill: HARNESS ERROR — ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | '));
  process.exit(2);
}
