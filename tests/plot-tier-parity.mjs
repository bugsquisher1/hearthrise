// ════════════════════════════════════════════════════════════════════════
// tests/plot-tier-parity.mjs — THE CLIENT AND THE SERVER MAY NEVER DISAGREE
//                              ON WHAT A PLOT TIER COSTS.
//
// b510 priced the farm plot tier in GOLD behind a FARMING LEVEL
// (supabase/migrations/2026-09-06-plot-tier-reachable.sql, the ruling). The
// Farmer's Deed was the alternative payment until it left the catalogue
// (2026-10-23) and the server (lane/c-dead-plot-deed, 2026-11-07): the tier is
// GOLD ONLY. The price exists in FOUR places that have to say the same thing:
//
//   1. the migration's §1 UPDATE           — what the database was first set to
//   2. the migration's §4 self-check       — what the migration claims it set
//   3. src/core/farm.js PLOT_TIER_PRICES   — what the Farm window QUOTES
//   4. the NEWEST tools/gen-farm-catalogues.mjs file's hr_plot_tier refill
//                                          — what the chain end CHARGES,
//                                            GENERATED from PLOT_TIER_PRICES
//
// A player who is quoted 500g and charged 5,000g files a bug report and is
// right to. The RPC re-reads its own catalogue under a row lock, so a lying
// client cannot STEAL anything — this guard is about the promise, not the
// exploit, and about the far worse failure where a re-price moves one copy.
//
// IT ALSO GUARDS THE RULING ITSELF, not just the arithmetic:
//   • THE TIER IS NEVER THE GATE — every tier's req_farm_level must be
//     STRICTLY BELOW the lowest CROPS[].req it unlocks, so the tier is always
//     bought slightly BEFORE the crop it enables. The 2026-09-06 outage was a
//     tier that gated content NOTHING could unlock; this is the property that
//     makes it un-reintroducible.
//   • LEVEL 1 IS FREE and ungated (it is the starting state).
//   • The ladder rises: gold and required level both strictly increase.
//
// THE CHAIN END CHARGES (lane/prices-wage-hours, 2026-11-23): the tier's price is milli-hours of wage
// (farm.js plotTier(hoursPm, farming); src/data/wage.js wagePrice), re-priced by a generated forward file,
// so the 2026-09-06 migration is HISTORY: it must still agree with itself (MIG-SELF) and start free, and
// every promise to the player (parity, priced, the ladder, never the gate) is read off the chain end, the
// copy the database holds. The client's text is parsed for its hours and priced by the one wage function.
//
// Text-based ON PURPOSE. It parses the four files rather than replaying the
// chain, so it costs milliseconds, needs no database and no credentials, and
// can therefore sit on every push. tests/schema-drift.mjs already proves the
// migration APPLIES; §4 of the migration proves the database ends up with
// these numbers; this proves the four AUTHORED copies agree before either runs.
//
//   node tests/plot-tier-parity.mjs             the guard
//   node tests/plot-tier-parity.mjs --selftest  11 planted defects, each caught
//                                               by its NAMED assertion, plus 2
//                                               negative controls that must
//                                               stay silent
//   node tests/plot-tier-parity.mjs --mutate    3 defects planted in the REAL
//                                               file text on disk (read-only:
//                                               mutated in memory)
//
// Exit: 0 green · 1 a real problem · 2 a harness problem.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-2, step "Plot-tier price parity — client mirror vs server catalogue"):
//  MOVED FROM client-guards 2026-11-28 (lane/ci-midnight-shard) with the self-check step below: client-guards took
//  31.0 of 36 min on the fallback run 46117646677 (86%), these two 9.9 of it.
//  THE PLOT-TIER PRICE — the client and the server may never disagree.
//  b510 re-priced the farm plot tier in GOLD behind a farming level after
//  production measured farm plants per day falling to ZERO for nine days
//  (the only way off tier 1 was a 0.1%-drop Farmer's Deed, and turnip is
//  the only tier-1 crop). That price now exists in FOUR authored places —
//  the migration's UPDATE, the migration's own self-check, the client
//  mirror src/core/farm.js PLOT_TIER_PRICES, and the GENERATED deed_cost
//  catalogue — and a re-price that moves three of them quotes the player a
//  number the RPC will not charge. It also guards the RULING: every tier's
//  required farming level must stay STRICTLY BELOW the earliest crop it
//  unlocks, so the tier can never become the wall again.
//  Credential-free and text-only (it parses the four files, no replay), so
//  it costs milliseconds. --selftest plants 9 defects, each of which must
//  be caught by its NAMED assertion, plus 2 negative controls (a comment
//  edit and a whitespace edit) that must stay silent; --mutate plants 3 in
//  the real file text.
// ════════════════════════════════════════════════════════════════════════

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { newestOwned } from '../tools/lib/generated-target.mjs';
import { wageListPrice } from '../src/data/wage.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATION = join(ROOT, 'supabase', 'migrations', '2026-09-06-plot-tier-reachable.sql');
/* The chain end's refill: the newest file tools/gen-farm-catalogues.mjs wrote, in apply order. */
const GENERATED = (newestOwned(ROOT, 'gen-farm-catalogues.mjs') || {}).path;
const CLIENT    = join(ROOT, 'src', 'core', 'farm.js');
const GATHERING = join(ROOT, 'src', 'data', 'gathering.js');

const argv = process.argv.slice(2);
const harness = (m) => { const e = new Error(m); e.harness = true; return e; };
const fail = (name, m) => { const e = new Error(m); e.assertion = name; return e; };

// ── PARSERS ────────────────────────────────────────────────────────────────
// Each returns a plain {level: {...}} map, or throws a HARNESS error when the
// anchor it needs is not in the text at all (an unparseable file is a broken
// guard, not a failing one — the distinction the renown harness had to learn).

/** §1 of the migration: the UPDATE ... FROM (values (lv, gold, req)) tuples. */
export function parseMigrationPrices(sql) {
  const m = sql.match(/update public\.hr_plot_tier set gold_cost[\s\S]*?as v\(plot_level, gold, lv\)/);
  if (!m) throw harness('the migration §1 UPDATE ... as v(plot_level, gold, lv) block was not found');
  return tuples(m[0], 'migration §1');
}

/** §4(a) of the migration: the same tuples, restated as the self-check. */
export function parseMigrationSelfCheck(sql) {
  const m = sql.match(/for v_lv, v_gold, v_n in[\s\S]*?as t\(lv, g, r\)/);
  if (!m) throw harness('the migration §4(a) `as t(lv, g, r)` block was not found');
  return tuples(m[0], 'migration §4(a)');
}

function tuples(block, where) {
  const out = {};
  const re = /\((\d+),\s*(\d+)(?:::bigint)?,\s*(\d+)\)/g;
  let t;
  while ((t = re.exec(block))) out[+t[1]] = { gold: +t[2], farming: +t[3] };
  if (Object.keys(out).length !== 5) {
    throw harness(`${where} parsed ${Object.keys(out).length} rungs, expected 5`);
  }
  return out;
}

/** src/core/farm.js PLOT_TIER_PRICES — parsed from TEXT so --mutate can move it: each rung's plotTier(hoursPm, farming),
    its gold the wage's list price at step 1 (the land reads the base wage). */
export function parseClientPrices(js) {
  const m = js.match(/export const PLOT_TIER_PRICES = Object\.freeze\(\{([\s\S]*?)\}\);/);
  if (!m) throw harness('src/core/farm.js PLOT_TIER_PRICES was not found');
  const out = {};
  const re = /(\d+):\s*plotTier\((\d+),\s*(\d+)\)/g;
  let t;
  while ((t = re.exec(m[1]))) out[+t[1]] = { gold: wageListPrice(+t[2], 1), farming: +t[3] };
  if (Object.keys(out).length !== 4) {
    throw harness(`PLOT_TIER_PRICES parsed ${Object.keys(out).length} rungs, expected 4 (tiers 2..5)`);
  }
  return out;
}

/** The chain end's generated hr_plot_tier refill: (plot_level, gold_cost, req_farm_level) rows. */
export function parseGeneratedPrices(sql) {
  const m = sql.match(/insert into public\.hr_plot_tier \(plot_level, gold_cost, req_farm_level\) values([\s\S]*?);/);
  if (!m) throw harness('the generated hr_plot_tier (plot_level, gold_cost, req_farm_level) insert was not found');
  const out = {};
  for (const t of m[1].matchAll(/\((\d+),\s*(\d+),\s*(\d+)\)/g)) out[+t[1]] = { gold: +t[2], farming: +t[3] };
  if (Object.keys(out).length !== 5) throw harness('the generated hr_plot_tier insert is not 5 rows');
  return out;
}

/** CROPS[].req + the tier unlock sets — for the "never the gate" property. */
export function parseCrops(js) {
  const m = js.match(/export const CROPS=\{([\s\S]*?)\n\};/);
  if (!m) throw harness('src/data/gathering.js CROPS was not found');
  const out = {};
  for (const t of m[1].matchAll(/(\w+):\{[^}]*?req:(\d+)/g)) out[t[1]] = +t[2];
  if (Object.keys(out).length < 9) throw harness(`CROPS parsed ${Object.keys(out).length} rows, expected >= 9`);
  return out;
}

export function parseTierUnlocks(js) {
  const m = js.match(/export const PLOT_TIERS = \[([\s\S]*?)\n\];/);
  if (!m) throw harness('src/core/farm.js PLOT_TIERS was not found');
  const out = {};
  let level = 0;
  for (const line of m[1].split('\n')) {
    const u = line.match(/\{ unlocks: \[([^\]]*)\]/);
    if (!u) continue;
    level += 1;
    out[level] = u[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter(Boolean);
  }
  if (Object.keys(out).length !== 5) throw harness(`parsed ${Object.keys(out).length} tier unlock sets, expected 5`);
  return out;
}

// ── THE ASSERTIONS ─────────────────────────────────────────────────────────
// Every one is NAMED, and --selftest requires the named one to be the one that
// fires. A guard that catches a defect with the wrong assertion is a guard that
// has not been read.
export function check(src) {
  const mig  = parseMigrationPrices(src.migration);
  const self = parseMigrationSelfCheck(src.migration);
  const cli  = parseClientPrices(src.client);
  const gen  = parseGeneratedPrices(src.generated);
  const crops   = parseCrops(src.gathering);
  const unlocks = parseTierUnlocks(src.client);

  // MIG-SELF: the migration's own two copies agree (§1 sets it, §4 asserts it).
  for (const lv of [1, 2, 3, 4, 5]) {
    if (mig[lv].gold !== self[lv].gold || mig[lv].farming !== self[lv].farming) {
      throw fail('MIG-SELF', `plot level ${lv}: §1 sets gold=${mig[lv].gold}/lv=${mig[lv].farming} but `
        + `§4 asserts gold=${self[lv].gold}/lv=${self[lv].farming} — the migration contradicts itself`);
    }
  }

  // PRICED: EVERY RUNG ABOVE THE STARTING TIER CARRIES A PRICE. hr_plot_tier's
  // gold_cost/req_farm_level columns were ADDED with `default 0` / `default 1`,
  // so a rung that nobody priced is not "free by decision" — it is the DDL
  // default leaking into the shop. The RPC fails closed on it ('tier_unpriced',
  // proven executed by the migration's §4(e8)); this is the authored half of
  // the same rule, so the two can never be relaxed independently.
  for (const lv of [2, 3, 4, 5]) {
    if (gen[lv].gold === 0) {
      throw fail('PRICED', `plot tier ${lv} costs no gold — an unpriced rung is the column DEFAULT `
        + `showing through, and the server refuses it with tier_unpriced`);
    }
  }

  // GOLD-PARITY / LEVEL-PARITY: the client quotes what the server charges, the CHAIN END's generated refill (the
  // copy the database holds: tools/gen-farm-catalogues.mjs truncates and refills hr_plot_tier from PLOT_TIER_PRICES).
  // GEN-PARITY was this comparison against the generated file; the two are one since the chain end re-prices.
  for (const lv of [2, 3, 4, 5]) {
    if (cli[lv].gold !== gen[lv].gold) {
      throw fail('GOLD-PARITY', `tier ${lv}: the client quotes ${cli[lv].gold}g, the server charges `
        + `${gen[lv].gold}g — the House -> Plot card would lie to the player (re-run node tools/gen-farm-catalogues.mjs)`);
    }
    if (cli[lv].farming !== gen[lv].farming) {
      throw fail('LEVEL-PARITY', `tier ${lv}: the client requires farming ${cli[lv].farming}, the server `
        + `requires ${gen[lv].farming} — the button would enable on a call that refuses`);
    }
  }

  // FREE-START: plot level 1 is the state every character begins in.
  if (mig[1].gold !== 0 || mig[1].farming !== 1 || gen[1].gold !== 0 || gen[1].farming !== 1) {
    throw fail('FREE-START', `plot level 1 must be free and ungated, got gold=${mig[1].gold}/${gen[1].gold} `
      + `farming=${mig[1].farming}/${gen[1].farming} (migration/generated)`);
  }

  // LADDER: every rung costs more and asks more than the one below it. A flat
  // or falling rung is either a typo or a re-price that lost a digit.
  for (const lv of [3, 4, 5]) {
    if (!(gen[lv].gold > gen[lv - 1].gold) || !(gen[lv].farming > gen[lv - 1].farming)) {
      throw fail('LADDER', `tier ${lv} does not cost strictly more than tier ${lv - 1} `
        + `(gold ${gen[lv - 1].gold}->${gen[lv].gold}, farming ${gen[lv - 1].farming}->${gen[lv].farming})`);
    }
  }

  // NEVER-THE-GATE — THE RULING. Each tier must be buyable BEFORE the earliest
  // crop it unlocks is plantable, so the tier can never be the wall that stopped
  // the farm on 2026-08-27.
  for (const lv of [2, 3, 4, 5]) {
    const fresh = unlocks[lv].filter((c) => !unlocks[lv - 1].includes(c));
    if (!fresh.length) throw harness(`tier ${lv} unlocks no new crop — the tier table is malformed`);
    const earliest = Math.min(...fresh.map((c) => {
      if (crops[c] === undefined) throw harness(`tier ${lv} unlocks unknown crop '${c}'`);
      return crops[c];
    }));
    if (!(gen[lv].farming < earliest)) {
      throw fail('NEVER-THE-GATE', `tier ${lv} needs farming ${gen[lv].farming} but its earliest crop `
        + `(${fresh.join('/')}) needs ${earliest} — the tier would gate content the player has already `
        + `earned, which is the 2026-09-06 dead-farm bug`);
    }
  }

  return { mig, cli, gen };
}

function readAll() {
  if (!GENERATED) throw harness('no migration in the apply order carries "Generated by tools/gen-farm-catalogues.mjs"');
  return {
    migration: readFileSync(MIGRATION, 'utf8'),
    generated: readFileSync(GENERATED, 'utf8'),
    client:    readFileSync(CLIENT, 'utf8'),
    gathering: readFileSync(GATHERING, 'utf8'),
  };
}

/** THE MODULE HALF: the text this guard parsed is the text the game RUNS. A
 *  regex that drifts from the export would make every check above vacuous. */
async function checkModuleAgrees(src) {
  const mod = await import(pathToFileURL(CLIENT).href);
  const parsed = parseClientPrices(src.client);
  for (const lv of [2, 3, 4, 5]) {
    const live = mod.PLOT_TIER_PRICES[lv];
    if (!live) throw fail('CLIENT-MODULE', `PLOT_TIER_PRICES has no tier ${lv} at runtime`);
    if (live.gold !== parsed[lv].gold || live.farming !== parsed[lv].farming || live.gold !== wageListPrice(live.hoursPm, 1) || Object.keys(live).length !== 3) {
      throw fail('CLIENT-MODULE', `tier ${lv}: the parsed text says `
        + `${JSON.stringify(parsed[lv])} but the module exports ${JSON.stringify(live)}`);
    }
  }
  // And the helper the UI actually calls answers the same numbers.
  const p = mod.plotUpgradePrice(1);
  if (!p || p.level !== 2 || p.gold !== parsed[2].gold || p.farming !== parsed[2].farming || 'deeds' in p) {
    throw fail('CLIENT-MODULE', `plotUpgradePrice(1) answered ${JSON.stringify(p)}`);
  }
  if (mod.plotUpgradePrice(mod.MAX_PLOT_LEVEL) !== null) {
    throw fail('CLIENT-MODULE', 'plotUpgradePrice at max level must be null');
  }
  // GOLD ONLY: the gold pays, and a player short of it is refused, whatever else they hold.
  const rich = mod.plotUpgradeCheck({ plotLevel: 1, farmingLevel: 99, gold: 10000, deeds: 9 });
  if (!rich.ok || rich.pay !== 'gold') {
    throw fail('CLIENT-MODULE', `a player with the gold must be quoted GOLD, got ${JSON.stringify(rich)}`);
  }
  const short = mod.plotUpgradeCheck({ plotLevel: 1, farmingLevel: 99, gold: 0, deeds: 9 });
  if (short.ok || short.error !== 'cannot_afford') {
    throw fail('CLIENT-MODULE', `a player short of gold must be refused, never paid in deeds, got ${JSON.stringify(short)}`);
  }
  const low = mod.plotUpgradeCheck({ plotLevel: 1, farmingLevel: 1, gold: 1e9, deeds: 9 });
  if (low.ok || low.error !== 'farm_level_too_low') {
    throw fail('CLIENT-MODULE', `the level gate must bite before the money, got ${JSON.stringify(low)}`);
  }
}

// ── MUTATION HARNESS ───────────────────────────────────────────────────────
// Each entry names the assertion that MUST catch it. A defect caught by the
// wrong assertion is reported as a MISS, because the two "controls" at the end
// exist to prove this harness can be silent.
const rep = (key, from, to) => (src) => {
  const out = { ...src };
  out[key] = src[key].split(from).join(to);
  return out;
};
const chain = (...fns) => (src) => fns.reduce((acc, f) => f(acc), src);

// A migration-side re-price is planted in BOTH §1 and §4 (a global replace),
// because a defect that moves only one of them is M6's job — MIG-SELF would
// otherwise catch every migration mutation and the later assertions would never
// be exercised at all. That is the "eight of eleven caught by the same throw"
// failure the renown harness had to be rewritten to avoid.
const MUTATIONS = [
  { id: 'M1', by: 'GOLD-PARITY', what: 'the server re-priced tier 2 to 5,000g and nobody moved the client',
    edit: rep('generated', '  (2, 510, 5),', '  (2, 5000, 5),') },
  { id: 'M2', by: 'GOLD-PARITY', what: 'the client card quotes a cheaper tier 3 than the server charges',
    edit: rep('client', '3: plotTier(387, 15)', '3: plotTier(300, 15)') },
  { id: 'M3', by: 'LEVEL-PARITY', what: 'the client enables the button a level early',
    edit: rep('client', '4: plotTier(1933, 25)', '4: plotTier(1933, 24)') },
  { id: 'M4', by: 'GOLD-PARITY', what: 'the generated catalogue charges tier 3 below what the client quotes',
    edit: rep('generated', '  (3, 5000, 15),', '  (3, 4000, 15),') },
  { id: 'M5', by: 'LEVEL-PARITY', what: 'the generated catalogue opens tier 4 at a lower Farming level than the client says',
    edit: rep('generated', '  (4, 25000, 25),', '  (4, 25000, 20),') },
  { id: 'M6', by: 'MIG-SELF', what: "the migration's §4 self-check was updated but its §1 UPDATE was not",
    edit: rep('migration', '(4, 25000::bigint, 45), (5, 100000::bigint, 70)) as t(lv, g, r)',
                           '(4, 26000::bigint, 45), (5, 100000::bigint, 70)) as t(lv, g, r)') },
  { id: 'M7', by: 'FREE-START', what: 'the starting tier stopped being free',
    edit: rep('migration', '(1, 0::bigint, 1)', '(1, 250::bigint, 1)') },
  { id: 'M8', by: 'LADDER', what: 'a re-price lost a digit in EVERY copy and tier 4 became cheaper than tier 3',
    edit: chain(rep('client', '4: plotTier(1933, 25)', '4: plotTier(193, 25)'),
                rep('generated', '  (4, 25000, 25),', '  (4, 2500, 25),')) },
  { id: 'M9', by: 'NEVER-THE-GATE',
    what: "tier 2 was pushed ABOVE carrot's own farming level in EVERY copy — the tier becomes the wall "
        + 'again, which is the whole 2026-09-06 outage',
    edit: chain(rep('client', '2: plotTier(39, 5)', '2: plotTier(39, 12)'),
                rep('generated', '  (2, 510, 5),', '  (2, 510, 12),')) },
  { id: 'M10', by: 'PRICED',
    what: 'tier 2 lost its gold price — the column default would hand the tier out free',
    edit: rep('generated', '  (2, 510, 5),', '  (2, 0, 5),') },
  { id: 'M11', by: 'NEVER-THE-GATE',
    what: 'a crop moved DOWN the Farming ladder under its tier and no tier followed (the bench cut put potato at 11 under '
        + 'tier 3 at 25): the tier walls off a crop the Level already allows',
    edit: rep('gathering', "req:21,seed:'tomato_seed'", "req:13,seed:'tomato_seed'") },
];

const CONTROLS = [
  { id: 'C1', what: 'a comment edited in the migration (no number moved)',
    edit: rep('migration', 'FOR THE SECURITY REVIEW', 'FOR SECURITY REVIEW') },
  { id: 'C2', what: 'whitespace added to the client file',
    edit: rep('client', 'export const MAX_PLOT_LEVEL', '\nexport const MAX_PLOT_LEVEL') },
];

function applyEdit(src, m) {
  const out = m.edit(src);
  const moved = ['migration', 'generated', 'client', 'gathering'].filter((k) => out[k] !== src[k]);
  if (!moved.length) throw harness(`${m.id}: the mutation anchor did not match — the harness is stale`);
  return out;
}

function runMutations(base, list, expectSilent) {
  let bad = 0;
  for (const m of list) {
    const mutated = applyEdit(base, m);
    let caught = null, harnessErr = null;
    try { check(mutated); } catch (e) {
      if (e.harness) harnessErr = e; else caught = e;
    }
    if (harnessErr) {
      console.error(`  ✗ ${m.id} HARNESS — ${harnessErr.message}`);
      process.exit(2);
    }
    if (expectSilent) {
      if (caught) { console.error(`  ✗ ${m.id} CONTROL FIRED (${caught.assertion}) — ${m.what}`); bad++; }
      else console.log(`  ✓ ${m.id} silent (control) — ${m.what}`);
      continue;
    }
    if (!caught) { console.error(`  ✗ ${m.id} MISSED — ${m.what}`); bad++; continue; }
    if (caught.assertion !== m.by) {
      console.error(`  ✗ ${m.id} caught by ${caught.assertion}, expected ${m.by} — ${m.what}`);
      bad++; continue;
    }
    console.log(`  ✓ ${m.id} caught by ${caught.assertion} — ${m.what}`);
  }
  return bad;
}

// ── MAIN ───────────────────────────────────────────────────────────────────
try {
  const src = readAll();

  // THE FALSE-POSITIVE FLOOR. Every mode starts by proving the REAL files pass;
  // a guard that is already red cannot demonstrate anything about a mutation.
  const facts = check(src);
  await checkModuleAgrees(src);
  console.log('plot-tier-parity: the four authored copies agree.');
  for (const lv of [2, 3, 4, 5]) {
    console.log(`  tier ${lv}: ${facts.gen[lv].gold.toLocaleString('en-US')}g   at farming ${facts.gen[lv].farming}`);
  }

  if (argv.includes('--selftest') || argv.includes('--mutate')) {
    const list = argv.includes('--mutate') ? MUTATIONS.slice(0, 3) : MUTATIONS;
    console.log(argv.includes('--mutate')
      ? '\n--mutate: 3 defects planted in the REAL file text (in memory; nothing is written).'
      : `\n--selftest: ${MUTATIONS.length} planted defects + ${CONTROLS.length} negative controls.`);
    let bad = runMutations(src, list, false);
    if (!argv.includes('--mutate')) bad += runMutations(src, CONTROLS, true);
    if (bad) { console.error(`\n${bad} mutation(s) not handled as specified.`); process.exit(1); }
    console.log('\nevery planted defect was caught by its NAMED assertion; every control stayed silent.');
  }

  /* The authored copies agreeing is not the database charging them (Security R1,
     2026-10-15: a refill that named only deed_cost sold every tier for 0 gold).
     The replay probe drives the real RPC on the replayed chain. */
  if (!argv.includes('--selftest')) {
    const { spawnSync } = await import('node:child_process');
    const r = spawnSync(process.execPath, [join(ROOT, 'tests', 'plot-tier-price-replay.mjs')]
      .concat(argv.includes('--mutate') ? ['--mutate'] : []), { stdio: 'inherit' });
    if (r.status !== 0) throw fail('REPLAY', `tests/plot-tier-price-replay.mjs exited ${r.status}`);
  }
  console.log('plot-tier-parity: GREEN');
} catch (e) {
  if (e.harness) { console.error(`HARNESS: ${e.message}`); process.exit(2); }
  console.error(`FAILED${e.assertion ? ` [${e.assertion}]` : ''}: ${e.message}`);
  process.exit(1);
}
