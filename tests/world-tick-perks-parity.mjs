// ============================================================================
// tests/world-tick-perks-parity.mjs — THE TICK PRICES THE PERKS THE ACCRUE PATH PRICES
//
//   node tests/world-tick-perks-parity.mjs            green = tick XP == accrue XP
//   node tests/world-tick-perks-parity.mjs --mutate   the perks read removed: P3 must go red (exit 0 when it does)
//
// THE STANDING GAP. The world tick read `hr_state_of` and nothing else, and the
// permanent perk stack is NOT an envelope field — `hr_perks_of` is its own read
// (index.ts's accrue path and set-activity.js's collect each make it). So every
// tick window priced at ZERO perks: the −2.56% XP gap the shadow parity read
// carried as a known under-pay (the gather tick's sessionFromRoster note).
// tick.js (1b) now makes the same read, with the same 42883-only degrade.
//
// THE ARM. An Inner Flame character fuelling the Hearth (fuel_bones, the artisan
// channel the tick drives, and its only run since the one-town-work cut) with the
// Shrine at rung 4 (flameSpeed +8%, stored as the server-owned `player_progress`
// unlock row hr_perks_of reads). The Shrine is HELD (1011-approved-rows-unlock-offers:
// its room not built yet), and no sold perk prices a town run since the bench left,
// so the fixture plants the held rung the server still reads: the claim is that the
// tick hands the engine the perks the accrue path does, whichever rung it is. It was
// the Forge's smithSpeed over smelt_copper until the cut, and a Woodcutting night
// with the Library's allXP, then two Tool Sheds' gatherSpeed: a home stopped
// granting XP (Master Design Reference §9, 2026-10-14) and the plot buildings
// were cut as unreachable (lane/c-dead-plot-deed, 2026-11-07), so no perk a
// player can reach moves a gather night any more. The SHIPPED `runTick` fires
// once against the real fence with cadence = flush, so the window is exactly
// ONE engine call; the accrue path is then priced over the IDENTICAL window
// from the SAME envelope, the SAME `hr_perks_of` answer and the SAME `hr_seed`
// label. The shadow row's XP must equal the accrue path's, and must exceed the
// zero-perk price (the control: the perk actually moved the number).
//
// Exit: 0 green (or, under --mutate, the mutant caught) · 1 red · 2 harness.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-8, step "World tick — a tick window prices the perks an accrue prices"):
//  THE PERK STACK (2026-09-28). hr_perks_of is not an envelope field, so
//  the tick priced every window at zero perks — the standing -2.56% XP gap.
//  tick.js (1b) now makes the accrue path's read; this fires the shipped
//  runTick for a Library-5 character and requires its shadow XP to equal
//  the accrue path's over the same window, seed and perks. --mutate
//  removes the read in a temp copy and requires P3 red.
//  THE BESTIARY (2026-09-28, Security N4) moved with combat in lane C2:
//  tests/world-tick-bestiary-parity.mjs drove the SOLO combat tick, which
//  is retired (a solo fight is a hunt session). Its property and both of
//  its mutants ("read dropped", "wrong fold") are tests/hunt-sessions-settle
//  .mjs arm BESTIARY, registered under "Hunt sessions settle".
// ============================================================================

import { readFile, writeFile, cp, mkdtemp } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bootReplay } from './schema-replay.mjs';
/* The fuel runs left with the old skill (lane/cloud-retire-flame-skill); the artisan channel this guard drives is inert machinery
   until its own retirement: the fixture rows are planted in the replayed catalogue and the shipped edge index (tests/_fuel-runs.mjs). */
import { plantFuelRuns, plantEdgeFuelRuns, plantEdgeDir } from './_fuel-runs.mjs';
/* (the FUEL_RUNS this file imports is the shipped index: planted below, once the imports are bound) */
import { computeAccrual, CALLER_AUTHORITY } from '../supabase/functions/hr-accrue/accrual.js';
import { engineInputsFromEnvelope } from '../supabase/functions/hr-accrue/envelope.js';
import { FUEL_RUNS } from '../supabase/functions/hr-accrue/catalogue.js';
import { ITEMS } from '../src/data/items.js';
plantEdgeFuelRuns(FUEL_RUNS);

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MUTATE = process.argv.includes('--mutate');
const U = '00000000-0000-4000-8000-00000000f930';
const RECIPE = 'fuel_bones';
const SKILL = 'inner_flame';
const WINDOW_MS = 90000;

/* ── THE MUTATION ── the tick stops handing the engine its perks, in a COPY of
   the function directory (Security S-UM-1), at the same depth. */
async function tickEntry() {
  const here = join(ROOT, 'supabase', 'functions', 'hr-accrue');
  if (!MUTATE) return import(pathToFileURL(join(here, 'tick.js')).href);
  const base = await mkdtemp(join(tmpdir(), 'hr-wtpp-'));
  const dir = join(base, 'supabase', 'functions', 'hr-accrue');
  await cp(here, dir, { recursive: true });
  await cp(join(ROOT, 'src'), join(base, 'src'), { recursive: true });
  const src = await readFile(join(dir, 'tick.js'), 'utf8');
  const marker = '    /* (1b)\'s read. Both channels\' `sessionFromRoster` take it off the row. */\n    perks,\n';
  if (!src.includes(marker)) {
    console.error('--mutate: tick.js no longer hands `perks` to sessionFromRoster — the mutation '
      + 'cannot be applied, so a green run would prove nothing.');
    process.exit(2);
  }
  await writeFile(join(dir, 'tick.js'), src.replace(marker, ''), 'utf8');
  await plantEdgeDir(dir);   // the copy's catalogue.js is its own instance: its FUEL_RUNS is planted too, or the bench refuses
  return import(pathToFileURL(join(dir, 'tick.js')).href);
}

let db;
try {
  ({ db } = await bootReplay({}));
  await plantFuelRuns(db);
} catch (e) {
  console.error(`harness: the migration chain did not replay — ${e.message}`);
  process.exit(2);
}
const { runTick } = await tickEntry();
const exec = async (text, params) => {
  await db.exec('set role hr_engine');
  try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); }
};
const one = async (sql, p) => (await db.query(sql, p)).rows[0];

const problems = [];
/* Under --mutate the arm the planted defect must turn red is printed as CAUGHT, never with the red mark: a passing proof's expected red
   was read twice as a red on clean code (next runs 44863151394 and 44891464929, lane/c-engine-reds). */
const PLANTED = 'P3';
const judge = (id, ok, okMsg, badMsg) => {
  if (ok) console.log(`  ✓ ${id} — ${okMsg}`);
  else { problems.push(id); console.log(MUTATE && id === PLANTED ? `  CAUGHT (the planted defect, red as it must be) ${id} — ${badMsg}` : `  ✗ ${id} — ${badMsg}`); }
};
console.log(`\nworld-tick-perks-parity${MUTATE ? ' [--mutate: perks read removed]' : ''}`);

const holder = (await one("select left('cron:' || coalesce(current_database(), 'db'), 64) as h")).h;
/* The artisan channel, NOT armed: the fence journals the window to hr_tick_shadow and pays nothing, so the
   comparison reads one row and moves no player state. */
await db.exec("update public.hr_tick_config set channels = array['combat','artisan']::text[],"
  + ' enabled = true, armed_channels = array[]::text[] where id;');
await db.exec(`insert into auth.users (id) values ('${U}') on conflict do nothing;`);
await db.exec(`insert into public.player_state (user_id, slot, hp, version,
                 accrued_to, active_kind, active_id, active_since)
               values ('${U}', 0, 10, 1, now() - interval '100 seconds',
                 'artisan', '${RECIPE}', now() - interval '2 hours')`);
await db.exec(`insert into public.player_skills (user_id, slot, skill_id, xp)
               values ('${U}', 0, '${SKILL}', 302288)`);
/* Bones for the whole window and more: a run that ran dry would end the window early and measure the stop. */
await db.exec(`insert into public.player_inventory (user_id, slot, item_id, qty) values ('${U}', 0, 'bones', 1000)`);
/* The Shrine at rung 4 (flameSpeed +8%): the rung the fuel run's interval reads. */
await db.exec(`insert into public.player_progress (user_id, slot, kind, key, period_key, value)
               values ('${U}', 0, 'unlock', 'room:shrine', '', 4)`);
await db.exec(`insert into public.hr_tick_ownership (user_id, slot, channel, owned, lease_holder, lease_until)
               values ('${U}', 0, 'artisan', true, '${holder}', now() + interval '1 hour')`);

// P0 — the fixture carries a perk the server itself reports.
const perkEnv = (await one('select public.hr_perks_of($1::uuid, 0) as p', [U])).p;
judge('P0', perkEnv && perkEnv.ok === true && Number((perkEnv.rooms || {}).shrine) === 4,
  `hr_perks_of reports the Shrine at rung ${perkEnv && perkEnv.rooms && perkEnv.rooms.shrine} (flameSpeed)`,
  `hr_perks_of did not report the planted Shrine: ${JSON.stringify(perkEnv)} — fix the fixture, not the assertion`);

// The envelope and the label, read BEFORE the fire (shadow moves neither).
const [row] = (await db.query(
  'select public.hr_state_of($1::uuid, 0) as state, public.hr_offline_cap_ms($1::uuid, 0) as cap_ms,'
  + " (public.hr_seed($1::uuid, 0, 'accrue:' || (to_jsonb(ps.accrued_to) #>> '{}')) & 4294967295)::bigint as seed"
  + ' from public.player_state ps where ps.user_id = $1::uuid and ps.slot = 0', [U])).rows;
const env = row.state;

// THE TICK — one fire, cadence = flush, so one engine call over one window.
const fire = (await runTick({
  exec, body: { op: 'tick', roster: [{ user_id: U, slot: 0 }], cadence_ms: WINDOW_MS, flush_ms: WINDOW_MS },
})).body;
const shadow = await one(`select window_from, window_to, delta from public.hr_tick_shadow
                           where user_id = '${U}' order by window_to limit 1`);
judge('P1', !!shadow && fire.shadowed === 1,
  `the shipped runTick journalled one shadow window (${shadow && new Date(shadow.window_from).toISOString()} → `
  + `${shadow && new Date(shadow.window_to).toISOString()})`,
  `no shadow row: ${JSON.stringify(fire)}`);
if (!shadow) { console.log('\nworld-tick-perks-parity: RED — nothing to compare'); process.exit(1); }

// THE ACCRUE PATH — index.ts's literal, over the same window.
const fromMs = Date.parse(env.state.accrued_to);
const toMs = fromMs + WINDOW_MS;
const accrueWith = (perks) => computeAccrual({
  userId: U, slot: 0, nowMs: toMs,
  ...engineInputsFromEnvelope(env, toMs),
  accruedToMs: fromMs, capMs: Number(row.cap_ms) || 0, actionBudget: null, attended: null,
  seed: Number(row.seed), bestiaryKills: null, perks,
  items: ITEMS, monsters: {}, recipes: FUEL_RUNS,
  caller: 'accrue', callerAuthority: CALLER_AUTHORITY,
});
const withPerks = accrueWith(perkEnv);
const zero = accrueWith(null);
const xpOf = (d) => Number(((d && d.xp) || {})[SKILL] || 0);
const tickXp = xpOf(shadow.delta);
const accrueXp = withPerks.accrued ? xpOf(withPerks.delta) : 0;
const zeroXp = zero.accrued ? xpOf(zero.delta) : 0;

judge('P2', accrueXp > zeroXp && zeroXp > 0,
  `the control: the accrue path pays ${accrueXp} xp with the perk against ${zeroXp} without it `
  + `(+${(((accrueXp / zeroXp) - 1) * 100).toFixed(2)}%)`,
  `the perk does not move the accrue path's number (${accrueXp} vs ${zeroXp}) — this arm would pass on the defect`);
judge('P3', tickXp === accrueXp,
  `tick XP ${tickXp} == accrue XP ${accrueXp} over the same window, envelope, perks and seed`,
  `THE TICK UNDER-PAYS THE PERK: tick ${tickXp} xp vs accrue ${accrueXp} `
  + `(${(((tickXp / accrueXp) - 1) * 100).toFixed(2)}%; zero-perk price ${zeroXp})`);

/* --mutate is GREEN when the mutant is caught: P3 red, and the controls
   (P0–P2) still green so the red is the perks and not the harness. */
if (MUTATE) {
  const caught = problems.length === 1 && problems[0] === PLANTED;
  console.log(caught
    ? '\nworld-tick-perks-parity --mutate: green — removing the perks read turns P3 red, and only P3.'
    : `\nworld-tick-perks-parity --mutate: RED — wanted exactly [P3] red, got [${problems.join(', ')}]`);
  process.exit(caught ? 0 : 1);
}
if (problems.length) {
  console.log(`\nworld-tick-perks-parity: RED — ${problems.join(', ')}`);
  process.exit(1);
}
console.log('\nworld-tick-perks-parity: green — a tick window prices the perks an accrue prices.');
