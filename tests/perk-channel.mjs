#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/perk-channel.mjs — the PERMANENT PERK CHANNEL, end to end, EXECUTED.
//
// THE CLAIM UNDER TEST, in one line: an unlock row written to the database
// reaches the accrual engine's bonus function with the same magnitude the
// player's own client computes, and nothing else does. (It was the Kitchen's
// `noBurn` reaching `burnChance`; the bench and its burn left with the
// one-town-work cut, so the rate it is measured on is the Shrine's `flameSpeed`,
// the one rate perk a server-priced town run still spends: the Hearth's fuel.)
//
// Every step of that chain runs for real:
//   player_progress row        (real table, real migration)
//     → public.hr_unlock_levels  (the seam, real SQL)
//     → public.hr_perks_of       (real SECURITY DEFINER function)
//     → normalisePerkState       (real src/core/perks.js)
//     → makeBonus('flameSpeed')  (real, shared with the client)
//     → fuelIntervalMs()         (real src/core/artisan-sim.js)
//
// PostgreSQL is real too — PGlite/WASM, PG 18, in process, with the migration
// files applied verbatim. The only scaffolding is tests/sql/pglite-fixture.sql
// (auth.uid, auth.users, profiles, the pg_cron shim, the four Supabase roles),
// which the rest of the SQL suite already uses.
//
// ── WHY THE PARITY HALF IS THE POINT ────────────────────────────────────
// A test that fed one perk state into one function and asserted the answer
// would prove nothing about drift — both sides would be the same call. The
// parity block instead starts from ONE SAVE and travels the two REAL
// adapters:
//
//   G (a save)  --clientPerkState()-->   permanentBonus()   -->  number
//   G (a save)  --unlock rows--> hr_perks_of --> normalise --> number
//
// The adapters are where drift actually lives — that is exactly how the
// client came to pay two Scarecrows and the shops catalogue to grant
// `plot:scarecrow` twice while a naive server read would have paid one.
//
// ── MUTATION ────────────────────────────────────────────────────────────
//   node tests/perk-channel.mjs --mutate
// plants six real defects, one at a time, and FAILS if any of them slips
// past. A guard that has never been shown to see failure is decoration; this
// repo is at instance #15 of that family.
//
// Run standalone:  node tests/perk-channel.mjs
// Also invoked as a preflight by tests/run-smoke.mjs.
// ════════════════════════════════════════════════════════════════════════

import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import './_pglite-clock.mjs';   // its PGlite serves now() to the microsecond, as production's does

import {
  ROOM_PERKS, CAPSTONE_PERKS, CASTLE_TIER,
  EMPTY_PERKS, PERMANENT_CAP, GOVERNED,
  normalisePerkState, permanentBonus, makeBonus, clampPermanent,
} from '../src/core/perks.js';
import { fuelIntervalMs } from '../src/core/artisan-sim.js';
import { zeroBonus, computeAccrual } from '../supabase/functions/hr-accrue/accrual.js';
import { bonusFor } from '../src/core/member.js';
import { huntAccrual } from './hunt-fixture.mjs';
/* Lane C2: combat accrues only on a hunt session (a pointer-only night answers
   hunt_required), so every P9 night runs as a training hunt on its monster with
   no respawn wait — the old pointer fight's kill rate, the same seed. */
const huntNight = (inp) => huntAccrual(inp, { seed: inp.seed, pull: { size: 1, respawnMs: 0 } });
import { ITEMS } from '../src/data/items.js';
import { MONSTERS } from '../src/data/monsters.js';
import { xpForLevel } from '../src/core/xp.js';
import { isMain } from './_is-main.mjs';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const MIG = (f) => join(ROOT, 'supabase', 'migrations', f);

/* Apply order. perk-channel needs player_state (the table + hr_create_character)
   and nothing else structural; the catalogue/budget/apply-engine trio rides
   along because hr_create_character's start kit reads the catalogue, and
   because a guard that applies a DIFFERENT subset from the real chain is
   testing a database nobody will ever run. */
/* ⚠ THIS SUBSET STOPS AT perk-channel ON PURPOSE (restated b352, when the
   artisan progress model replaced the seam this file drives).
   2026-08-16-artisan-progress-model.sql is THE authoritative
   `hr_unlock_levels`; perk-channel's own body is the create-if-absent DEFAULT
   that reads kind='flag'. That default is not dead code — it is what a database
   runs BETWEEN the two applies, and perk-channel.sql must work standalone or
   the intermediate state is broken with nothing to say so. So this file grades
   perk-channel.sql applied ALONE, which is what it installs, and
   tests/artisan-progress-model.mjs grades the FULL chain (whole
   schema-apply-order replay, kind='unlock' rooms, the guard trigger, the recipe
   gate) which is what production will run.
   Do NOT "fix" this by appending the b352 files: four of the six mutations
   below patch bodies that the later migration replaces, so they would silently
   become no-ops and this file's proof of its own teeth would evaporate. */
const MIGRATIONS = [
  ['player-state', MIG('2026-08-11-player-state.sql')],
  ['catalogue', MIG('2026-08-11-catalogue.generated.sql')],
  ['daily-budget', MIG('2026-08-11-daily-budget.sql')],
  ['apply-engine', MIG('2026-08-11-apply-engine.sql')],
  ['perk-channel', MIG('2026-08-15-perk-channel.sql')],
];

const USER = '00000000-0000-4000-b000-9e9e9e9e9e9e';

let problems = [];
const ok = (cond, msg) => { if (!cond) problems.push(msg); };
const near = (a, b) => Math.abs(a - b) < 1e-9;
/* The Hearth's fuel run the rate arms price: the last bones row the game held (tests/_fuel-runs.mjs: 400 ms authored). The fuel runs
   retired with the old Inner Flame skill (2026-12-05); the inert machinery is still the one that spends a rate perk. */
const BONES = { id: 'fuel_bones', input: 'bones', output: null, xp: 40, req: 1, ms: 400 };

async function boot(patch) {
  let PGlite;
  /* THROW, never process.exit(): this guard is imported by run-smoke.mjs, and
     a guard that cannot run must fail as ONE guard rather than decide the
     outcome of the other 700. Deliberately not a silent skip — an unrunnable
     guard that reports success is the always-null probe. */
  try { ({ PGlite } = await import('@electric-sql/pglite')); }
  catch {
    throw new Error(
      '@electric-sql/pglite is not installed, so the perk channel guard could not run. It '
      + 'exercises a real PostgreSQL in process; without it a "pass" would assert nothing. '
      + 'Install it:  npm i -D @electric-sql/pglite');
  }
  const db = await PGlite.create();
  await db.exec(await readFile(join(ROOT, 'tests', 'sql', 'pglite-fixture.sql'), 'utf8'));
  /* hr_utc_day_key is a PRE-EXISTING production object (2026-08-08-clan-seat.sql)
     that daily-budget fails closed without. Lifted by its EXACT BYTES so there
     is never a second definition of "what a UTC day is" in the tree. */
  const seat = await readFile(MIG('2026-08-08-clan-seat.sql'), 'utf8');
  const dayKey = seat.match(/create or replace function public\.hr_utc_day_key[\s\S]*?\$\$;/);
  if (!dayKey) throw new Error('could not lift hr_utc_day_key out of 2026-08-08-clan-seat.sql');
  await db.exec(dayKey[0]);
  await db.exec(`revoke execute on function public.hr_utc_day_key(timestamptz)
                   from public, anon, authenticated, service_role`);
  for (const [name, path] of MIGRATIONS) {
    let sql = (await readFile(path, 'utf8')).replace(/\r\n/g, '\n');
    if (patch) sql = patch(name, sql);
    await db.exec(sql);
  }
  /* Our own identity. The fixture seeds ONE user id and the SQL suite shares
     it; this guard uses a distinct one so a leaked row from another guard
     could never be mistaken for this one's. */
  await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [USER]);
  return db;
}

async function asPlayer(db, sql, params = []) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [USER]);
  const r = await db.query(sql, params);
  return r.rows[0];
}

const perksOf = (db, slot = 0) =>
  db.query('select public.hr_perks_of($1::uuid,$2::int) as p', [USER, slot])
    .then((r) => r.rows[0].p);

/* Write unlock rows the way a future unlock intent will: one row per unlock id,
   holding the RESOLVED value. Deliberately a plain INSERT and not an RPC — no
   unlock intent exists yet, and inventing one here would be this test asserting
   about a function nobody wrote.

   ⚠ kind='flag' here matches perk-channel's DEFAULT seam, which is the only
   thing installed in this subset. Under the full chain the kind comes from
   hr_unlocks instead (rooms and the property tier are 'unlock', plot buildings
   are 'stat') and the guard trigger refuses anything else — see
   tests/artisan-progress-model.mjs and the note on MIGRATIONS above. */
async function grantUnlocks(db, rows, slot = 0) {
  for (const [key, value] of Object.entries(rows)) {
    await db.query(
      `insert into public.player_progress (user_id, slot, kind, key, value)
       values ($1,$2,'flag',$3,$4)
       on conflict (user_id, slot, kind, key, period_key) do update set value = excluded.value`,
      [USER, slot, key, value]);
  }
}

/* ── THE CLIENT ADAPTER, as src/legacy.js clientPerkState() writes it ─────
   Restated here rather than imported because legacy.js is a classic script
   Node cannot import. That is a second copy and it is guarded: mutation M6
   below drops the rooms the way an unhoused read would, and the parity block
   goes red. (It carried the plot buildings' COUNT until they were cut,
   lane/c-dead-plot-deed 2026-11-07.) */
function clientPerkStateFromSave(G) {
  return {
    rooms: G.rooms || {},
    propertyTier: (G.homestead && G.homestead.tier) || 0,
    renownAllXp: G.renownAllXp || 0,
    clanPerks: {},
    castle: null,
  };
}

/* The same save, expressed as unlock rows — the shape a shop purchase will
   write. Rooms and property are ABSOLUTE (the rung/tier). */
function unlockRowsFromSave(G) {
  const rows = {};
  for (const [id, lv] of Object.entries(G.rooms || {})) if (lv > 0) rows[`room:${id}`] = lv;
  const tier = (G.homestead && G.homestead.tier) || 0;
  if (tier > 0) rows[`property:tier${tier}`] = tier;
  return rows;
}

/* Every key that can carry a permanent bonus — the union of the room table's
   keys, the capstone's and the governed set. Read from the DATA, never listed
   by hand: a hand-written list cannot notice a new key, which is the whole
   class of bug this file is a response to. */
const ALL_KEYS = [...new Set([
  ...Object.values(ROOM_PERKS).flatMap((l) => l.flatMap((m) => Object.keys(m))),
  ...Object.keys(CAPSTONE_PERKS),
  ...Object.keys(GOVERNED),
])].sort();

// ════════════════════════════════════════════════════════════════════════
async function run(patch) {
  const db = await boot(patch);

  const created = await asPlayer(db, 'select public.hr_create_character(0) as r');
  ok(created.r?.ok === true || created.r?.created === true,
    `SETUP: hr_create_character failed — ${JSON.stringify(created.r)}`);

  // ── P1 · THE DEGRADE PATH IS GENUINELY INERT ──────────────────────────
  // The design rests on "no unlock rows ⇒ behaves exactly as zeroBonus did".
  // That is a claim about executable behaviour, so it is executed rather than
  // asserted in a comment.
  {
    const fresh = await perksOf(db);
    ok(fresh?.ok === true, `P1: a fresh character returned ${JSON.stringify(fresh)}`);
    const b = makeBonus(fresh);
    const bad = ALL_KEYS.filter((k) => b(k) !== zeroBonus(k));
    ok(bad.length === 0, `P1: makeBonus(fresh) differs from zeroBonus on ${bad.join(', ')}`);
    const bEmpty = bonusFor(null);
    ok(ALL_KEYS.every((k) => bEmpty(k) === 0),
      'P1: bonusFor(null) is not inert — a database with no perk channel would not degrade');
    ok(fuelIntervalMs('inner_flame', BONES, { bonus: b }) === fuelIntervalMs('inner_flame', BONES, { bonus: zeroBonus }),
      'P1: a perkless character does not fuel at the base rate');
  }

  // ── P2 · THE RATE A SERVER-PRICED RUN SPENDS: flameSpeed, rung by rung ──
  // Measured expectations, from src/core/perks.js ROOM_PERKS.shrine: the Shrine's
  // rung read back through the database is the client's own, and the fuel run's
  // interval falls with it (each rung strictly faster than the one below).
  let lastMs = Infinity;
  for (let rung = 0; rung <= ROOM_PERKS.shrine.length; rung++) {
    await db.query('delete from public.player_progress where user_id=$1', [USER]);
    if (rung > 0) await grantUnlocks(db, { 'room:shrine': rung });
    const env = await perksOf(db);
    const b = makeBonus(env);
    const expected = rung > 0 ? ROOM_PERKS.shrine[rung - 1].flameSpeed : 0;
    ok(near(b('flameSpeed'), expected),
      `P2: Shrine ${rung} reads flameSpeed ${b('flameSpeed')} back from the database, expected ${expected}`);
    const ms = fuelIntervalMs('inner_flame', BONES, { bonus: b });
    ok(ms < lastMs, `P2: Shrine ${rung} fuels at ${ms} ms, no faster than the rung below (${lastMs} ms)`);
    lastMs = ms;
  }

  // ── P3 · THE ROUND TRIP CARRIES EVERY ROOM, AT EVERY RUNG ─────────────
  // Not just the Kitchen. A seam that special-cased one prefix would pass P2.
  {
    await db.query('delete from public.player_progress where user_id=$1', [USER]);
    const all = {};
    for (const id of Object.keys(ROOM_PERKS)) all[`room:${id}`] = ROOM_PERKS[id].length;
    await grantUnlocks(db, all);
    const env = await perksOf(db);
    const state = normalisePerkState(env);
    const missing = Object.keys(ROOM_PERKS).filter(
      (id) => state.rooms[id] !== ROOM_PERKS[id].length);
    ok(missing.length === 0, `P3: rooms lost in the round trip: ${missing.join(', ')}`);
    // And the top rung of every room actually pays.
    for (const id of Object.keys(ROOM_PERKS)) {
      const top = ROOM_PERKS[id][ROOM_PERKS[id].length - 1];
      for (const k of Object.keys(top)) {
        ok(permanentBonus(k, state) >= top[k] - 1e-9,
          `P3: ${id} at its top rung pays ${permanentBonus(k, state)} of ${k}, expected >= ${top[k]}`);
      }
    }
  }

  // ── P4 · PARITY: ONE SAVE, TWO REAL ADAPTERS ──────────────────────────
  // The block this file exists for. Six saves, each chosen because it breaks
  // a different naive implementation.
  const SAVES = [
    { name: 'empty', G: { rooms: {}, homestead: { tier: 0 } } },
    { name: 'kitchen-3', G: { rooms: { kitchen: 3 }, homestead: { tier: 2 } } },
    // Two benches at different rungs: a seam that kept one room id would pay one of them.
    // (Two Toolsheds were this save until the plot buildings were cut, 2026-11-07.)
    { name: 'workshop-2 + forge-4', G: { rooms: { workshop: 2, forge: 4 }, homestead: { tier: 1 } } },
    // The capstone, at exactly the tier that grants it.
    { name: 'castle capstone', G: { rooms: { library: 5 }, homestead: { tier: CASTLE_TIER } } },
    // One tier BELOW the capstone — the off-by-one that would hand every Keep
    // owner a free +2% allXP.
    { name: 'keep, no capstone', G: { rooms: { library: 5 }, homestead: { tier: CASTLE_TIER - 1 } } },
    { name: 'everything',
      G: { rooms: Object.fromEntries(Object.keys(ROOM_PERKS).map((id) => [id, 5])),
           homestead: { tier: CASTLE_TIER } } },
  ];
  for (const { name, G } of SAVES) {
    await db.query('delete from public.player_progress where user_id=$1', [USER]);
    await grantUnlocks(db, unlockRowsFromSave(G));
    const serverState = normalisePerkState(await perksOf(db));
    const clientState = normalisePerkState(clientPerkStateFromSave(G));
    for (const k of ALL_KEYS) {
      const c = permanentBonus(k, clientState);
      const s = permanentBonus(k, serverState);
      ok(near(c, s), `P4 [${name}]: ${k} — client ${c}, server ${s}. The two adapters disagree.`);
    }
  }

  // ── P5 · A HOSTILE PERK STATE CANNOT NAME A NUMBER ────────────────────
  // The security property, executed. `normalisePerkState` takes ids and
  // counts; every magnitude comes from the generated table. So the worst a
  // forged envelope can claim is a room the player has not built — which is a
  // claim only the database produces.
  {
    const hostile = normalisePerkState({
      rooms: { kitchen: 99, __proto__: 5, constructor: 9, notARoom: 5 },
      plots: { toolshed: 1e9, notAPlot: 50 },
      propertyTier: 9999,
      renownAllXp: 999,
      clanPerks: { allXP: 999, gatherSpeed: -5 },
    });
    ok(hostile.rooms.kitchen === ROOM_PERKS.kitchen.length,
      `P5: a rung of 99 was not clamped to the ladder (${hostile.rooms.kitchen})`);
    ok(!('notARoom' in hostile.rooms), 'P5: an unknown id survived normalisation');
    /* THE PLOT BUILDINGS ARE CUT (lane/c-dead-plot-deed, 2026-11-07): a `plots` map, from a forged state or from a
       perk read that still answered one, is not read at all and pays nothing on any key. The database half: this
       subset's hr_perks_of (2026-08-15) still answers `plots` for a plot:toolshed row, and that answer pays nothing. */
    ok(!('plots' in hostile), 'P5: a `plots` field survived normalisation, the cut plot buildings are back');
    const sheds = { rooms: {}, plots: { toolshed: 2, scarecrow: 2, watchtower: 1, farm_plot: 3 }, propertyTier: 0 };
    for (const k of ALL_KEYS) {
      ok(makeBonus(sheds)(k) === 0, `P5: a cut plot building pays ${makeBonus(sheds)(k)} ${k}`);
    }
    await db.query('delete from public.player_progress where user_id=$1', [USER]);
    await grantUnlocks(db, { 'plot:toolshed': 2 });
    const shedEnv = await perksOf(db);
    ok(shedEnv && shedEnv.plots && Number(shedEnv.plots.toolshed) === 2,
      `P5 CONTROL: this subset's hr_perks_of did not report the planted Tool Sheds (${JSON.stringify(shedEnv)}), so the line below proves nothing`);
    ok(makeBonus(shedEnv)('gatherSpeed') === 0,
      `P5: two Tool Sheds read back from the database pay ${makeBonus(shedEnv)('gatherSpeed')} gatherSpeed`);
    ok(!('constructor' in hostile.rooms),
      'P5: `constructor` survived — ROOM_PERKS[id] truthiness would have accepted it');
    ok(!('renownAllXp' in hostile) && !('clanPerks' in hostile) && !('castle' in hostile),
      'P5: a deleted perk source (renown/clan/castle) survived normalisation');
    for (const k of ALL_KEYS) {
      if (!GOVERNED[k]) continue;
      ok(makeBonus(hostile)(k) <= PERMANENT_CAP + 1e-9,
        `P5: ${k} reached ${makeBonus(hostile)(k)} — above the ${PERMANENT_CAP} permanent fuse`);
    }
    // The Kitchen's 99 still pays its REAL top rung, not nothing — a clamp
    // that zeroed would be a denial of service wearing a fuse's clothes.
    ok(near(makeBonus(hostile)('noBurn'), ROOM_PERKS.kitchen[4].noBurn),
      'P5 CONTROL: the clamped rung stopped paying at all');
  }

  // ── P6 · THE FUSE IS A CEILING ON GAIN, NOT A FLOOR ON LOSS ───────────
  {
    ok(clampPermanent('allXP', 0.9) === PERMANENT_CAP, 'P6: the fuse does not bind');
    ok(clampPermanent('allXP', -0.5) === -0.5, 'P6: the fuse turned a debuff into a buff');
    ok(clampPermanent('noBurn', 0.9) === 0.9, 'P6: an ungoverned key was clamped');
    ok(clampPermanent('farmYield', 8) === 8, 'P6: farmYield (a COUNT) was clamped as a rate');
  }

  // ── P7 · THE SEAM AND THE FUNCTION ARE NOT CLIENT-REACHABLE ───────────
  // §4(a) of the migration asserts this at apply time; asserting it again
  // here means a LATER migration that re-granted it fails this suite too.
  {
    const acl = await db.query(`
      select has_function_privilege('authenticated', p.oid, 'execute') as auth_can,
             has_function_privilege('anon', p.oid, 'execute')          as anon_can,
             has_function_privilege('hr_engine', p.oid, 'execute')     as eng_can,
             p.proname
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname='public' and p.proname in ('hr_perks_of','hr_unlock_levels')`);
    ok(acl.rows.length === 2, `P7: expected 2 functions, found ${acl.rows.length}`);
    for (const r of acl.rows) {
      ok(r.auth_can === false, `P7: ${r.proname} is executable by authenticated`);
      ok(r.anon_can === false, `P7: ${r.proname} is executable by anon`);
    }
    ok(acl.rows.find((r) => r.proname === 'hr_perks_of').eng_can === true,
      'P7: hr_perks_of is NOT executable by hr_engine — every night would price at zero perks');
    ok(acl.rows.find((r) => r.proname === 'hr_unlock_levels').eng_can === false,
      'P7: hr_unlock_levels is executable by hr_engine — a second, unfiltered read path');
    const grants = await db.query(
      `select count(*)::int n from information_schema.role_table_grants
        where grantee='hr_engine' and table_schema='public'`);
    ok(grants.rows[0].n === 0, `P7: hr_engine holds ${grants.rows[0].n} table grants`);
  }

  // ── P8 · NO ROOM PAYS RESTED XP (Master Design Reference §9, 2026-10-14) ─
  // The Library's Rested quantum left with every other home-granted XP, and the bank itself was cut on 2026-11-21
  // (S-9 c): the perk module carries no Rested payload and no rung names a Rested key.
  {
    const PERKS = await import('../src/core/perks.js');
    ok(!('restedPayload' in PERKS) && !('ROOM_RUNG_EXTRAS' in PERKS), 'P8: the perk module still carries the Library\'s Rested payload');
    for (const [room, rungs] of Object.entries(ROOM_PERKS)) {
      rungs.forEach((r, i) => {
        const bad = Object.keys(r || {}).filter((k) => /^rested/i.test(k));
        ok(!bad.length, `P8: ${room} rung ${i + 1} pays Rested (${bad})`);
      });
    }
  }

  // ── P9 · THE UNDER-PAY IS ACTUALLY CLOSED, MEASURED ───────────────────
  // Everything above proves the perk state REACHES the engine's bonus
  // function. This proves the engine SPENDS it: the same 12h absence, the
  // same seed, the same equipment, varying ONLY the perk state.
  //
  // Without it the whole change could be inert and every other block would
  // still be green — `computeAccrual` could build `bonus` and pass
  // `zeroBonus` to simulateSpan, and nothing else here would notice. That is
  // the always-null probe with the parts reversed.
  {
    const base = {
      userId: '00000000-0000-4000-8000-00000000b349',
      slot: 0,
      nowMs: Date.UTC(2026, 2, 15, 12, 0, 0),
      accruedToMs: Date.UTC(2026, 2, 15, 0, 0, 0),
      activeSinceMs: Date.UTC(2026, 2, 15, 0, 0, 0),
      activeKind: 'combat',
      /* THE GOBLIN, the C6 fixtures' monster. It was the weakest monster by
         HP until hit XP moved to damage DEALT (combat-sim.js, 2026-10-07): a
         maxed hitter now earns at most 4 x 8 HP a swing on an 8-HP foe, split
         three ways, and grantXp's ONE floor per grant swallows a +2 % rung on
         a ~10 XP grant (floor(10.6 x 1.02) = 10). Measured on a 12 h night:
         every monster up to 12 HP pays Trophy rung 2 EXACTLY what no perk
         pays, so a weakest-monster fixture can no longer tell "the engine
         spends the rung" from "the channel forwards a constant". The goblin
         (15 HP) resolves every rung. The floor-eats-small-perks behaviour was
         fixed by carrying the remainder (2026-10-07 ruling) and the weakest
         monster is back below, in P9-W, beside this case. Pinned by id and
         asserted present just below, so a rename is a loud red, never a
         silent `unknown_monster` skip. */
      activeId: 'goblin',
      capMs: 12 * 3600000,
      seed: 0x5eed1234,
      /* A MAXED CHARACTER, so the night is not truncated by a death. The
         bare level-1 fixture dies at 314s against a Slime — that is the live
         P0 the Field Licence exists for, and a night that ends in five
         minutes cannot measure a RATE bonus. Verified: `summary.died` is
         false here and `survivedMs` is the full span. */
      hp: 990, maxHp: 990, gold: 0,
      skills: {
        attack: xpForLevel(99), strength: xpForLevel(99),
        defense: xpForLevel(99), hitpoints: xpForLevel(99),
      },
      equipment: {}, inventory: {},
      items: ITEMS, monsters: MONSTERS,
      /* THE SERVER OWNS THE REMAINDER COLUMN (2026-10-09-xp-frac-carry.sql):
         the projection hands the engine a map, so grantXp carries. Without it
         the engine keeps the pre-column per-grant floor. */
      xpFrac: {},
    };
    ok(MONSTERS[base.activeId] && MONSTERS[base.activeId].hp > 12,
      `P9: the fixture monster ${base.activeId} is missing or at most 12 HP — a +2% rung floors away there`);
    const none = huntNight({ ...base, perks: null });
    /* MASTER DESIGN REFERENCE §9 (2026-10-14): a home never grants XP or a
       resource advantage. Every home source at its top — every room at rung 5
       and the Castle — must pay this combat night
       EXACTLY what a bare character is paid: same XP, same items, same kills. */
    const decked = huntNight({
      ...base,
      perks: {
        ok: true,
        rooms: Object.fromEntries(Object.keys(ROOM_PERKS).map((id) => [id, ROOM_PERKS[id].length])),
        propertyTier: CASTLE_TIER,
      },
    });
    ok(none.accrued === true && decked.accrued === true,
      `P9: a fixture did not accrue (${none.reason} / ${decked.reason}) — the block asserts nothing`);
    ok(none.summary && none.summary.died === false,
      'P9: the bare fixture DIED, so the night is truncated and nothing is measured here');
    if (none.accrued && decked.accrued) {
      ok(JSON.stringify(decked.delta.xp) === JSON.stringify(none.delta.xp)
         && JSON.stringify(decked.delta.items || {}) === JSON.stringify(none.delta.items || {}),
        `P9: a fully housed character was paid ${JSON.stringify(decked.delta.xp)} against a bare `
        + `${JSON.stringify(none.delta.xp)} — a home is granting XP or loot (Master Design Reference §9)`);
    }
    /* P9-S · THE ENGINE STILL SPENDS THE CHANNEL. The proof used to be the
       Trophy Room's combat XP, then the Tool Shed's gatherSpeed (cut with the
       plot buildings, 2026-11-07, its unlock was unreachable). It is now a KEPT,
       SOLD rate perk: the Shrine's flameSpeed (room:shrine, hr_unlock_buy) on a
       12 h Hearth night. Rung 4 must out-fuel rung 1, and rung 1 must out-fuel
       none, or the perk state reaches the bonus function and the engine drops it. */
    {
      /* the edge's own index is empty since the fuel runs retired (tests/retired-flame-skill.mjs): the inert machinery is
         driven on the fixture's last bones row */
      const { FIXTURE_FUEL_RUNS } = await import('./_fuel-runs.mjs');
      const a = {
        ...base, activeKind: 'artisan', activeId: 'fuel_bones', recipes: FIXTURE_FUEL_RUNS,
        skills: { ...base.skills, inner_flame: xpForLevel(99) }, inventory: { bones: 1e6 },
      };
      ok(!!FIXTURE_FUEL_RUNS.fuel_bones, 'P9-S: no fuel_bones run, the Hearth night has no anchor');
      const sumXp = (x) => Object.values((x.delta && x.delta.xp) || {}).reduce((p, q) => p + q, 0);
      const shrine = (n) => computeAccrual({ ...a, perks: { ok: true, rooms: { shrine: n }, propertyTier: 0 } });
      const s0 = computeAccrual({ ...a, perks: null }), s1 = shrine(1), s4 = shrine(4);
      ok(s0.accrued && s1.accrued && s4.accrued,
        `P9-S: a Hearth fixture did not accrue (${s0.reason} / ${s1.reason} / ${s4.reason})`);
      if (s0.accrued && s1.accrued && s4.accrued) {
        ok(sumXp(s4) > sumXp(s1) && sumXp(s1) > sumXp(s0),
          `P9-S: Shrine 0/1/4 paid ${sumXp(s0)} / ${sumXp(s1)} / ${sumXp(s4)} XP — the flameSpeed perk is not spent`);
        console.log(`  shrine lift on a 12h fuel_bones night: ${sumXp(s0)} -> ${sumXp(s1)} -> ${sumXp(s4)} XP`);
      }
    }
    /* CONTROL: an EMPTY perk envelope pays exactly what `perks: null` pays.
       This is the degrade path measured on the real engine rather than on
       makeBonus alone — a database with the channel installed but no unlocks
       written must be indistinguishable from one without the channel. */
    const emptyEnv = huntNight({
      ...base, perks: { ok: true, rooms: {}, propertyTier: 0 },
    });
    ok(JSON.stringify(emptyEnv.delta) === JSON.stringify(none.delta),
      'P9 CONTROL: an empty perk envelope paid differently from no envelope at all — the degrade '
      + 'path is not inert, so applying the migration would change every night before a single '
      + 'unlock exists');
  }

  // ── P10 · THE DEMOLITION MOVED NO KEPT NUMBER (2026-10-14) ────────────
  // renownAllXp / clanPerks / castle left the channel with their systems.
  // Every room, plot and property input must price byte-for-byte as it did
  // before: the hash was computed from origin/main 6ee379c8 perks.js over this
  // exact grid. RE-PINNED 2026-10-14 (936651e0 -> e99d9eac) for Master Design
  // Reference §9 ONLY: a home never grants XP or a resource advantage, so the
  // rooms' allXP/combatXP/farmYield/yield_* rungs, the Scarecrow and Watchtower
  // and the Castle capstone now read 0; every speed, noBurn, craftSave and
  // buffDuration number is unchanged (P9 measures the first half, P9-S the
  // channel still spending a kept perk). A deleted source smuggled back in (CONTROL) must
  // move nothing either. RE-PINNED 2026-10-22 (e99d9eac -> 2247d02f) for the room
  // purpose ruling ONLY: the Library pays runeSpeed, the Garden farmPlots, the
  // Trophy Room trophyMounts (three NEW keys, so the grid gained columns). Old vs
  // new makeBonus compared over this grid on every pre-existing key: 1157 cells,
  // 0 moved. RE-PINNED 2026-10-27 (2247d02f -> 6d5c58d6) for Inner Flame replacing Prayer ONLY (lane/b-inner-flame):
  // the Shrine's key prayerSpeed is renamed flameSpeed. Old (origin/main 437d66b6d) vs new makeBonus over this grid,
  // the renamed key read under its old name and every other key under its own: 81 inputs x 16 keys = 1296 cells,
  // 0 moved. RE-PINNED 2026-11-07 (6d5c58d6 -> c6b52418) for the plot buildings' cut ONLY (lane/c-dead-plot-deed):
  // the grid loses its 16 plot states, the max state its plots and each row its n.plots column (the Tool Shed's
  // gatherSpeed was the one number they priced, and its unlock was unreachable). Old (39d937577 perks.js) vs new
  // makeBonus over the new grid, every key: 65 inputs x 16 keys = 1040 cells, 0 moved. RE-PINNED 2026-12-27 (c6b52418 ->
  // a221f25c) for the Cellar ONLY (Tyler: it helps in a hunt now): its rungs pay `restore`, no longer buffDuration. Old
  // (bb88014004 perks.js) vs new makeBonus, every key of either: 65 inputs x 17 keys = 1105 cells, 14 moved, all of them
  // those two keys on the seven inputs with a Cellar.
  // ⚠ A FUTURE re-pin needs the same old-vs-new proof in its commit, never just the new hash.
  {
    const KEYS = [...new Set([...ALL_KEYS.filter((k) => k !== 'raidPower'),
      'allXP', 'combatXP', 'goldFind', 'gatherSpeed', 'cookSpeed', 'smithSpeed',
      'craftSpeed', 'flameSpeed', 'noBurn', 'notAKey', 'constructor'])].sort();
    const states = [{}];
    for (const id of Object.keys(ROOM_PERKS).sort()) {
      for (let lv = 0; lv <= ROOM_PERKS[id].length + 1; lv++) states.push({ rooms: { [id]: lv } });
    }
    for (let t = 0; t <= 6; t++) states.push({ propertyTier: t });
    const maxRooms = Object.fromEntries(Object.keys(ROOM_PERKS).map((id) => [id, ROOM_PERKS[id].length]));
    states.push({ rooms: maxRooms, propertyTier: 5 });
    const rows = states.map((st) => {
      const b = makeBonus(st);
      const n = normalisePerkState(st);
      return [JSON.stringify(st), KEYS.map((k) => b(k)), n.rooms, n.propertyTier];
    });
    const hash = createHash('sha256').update(JSON.stringify(rows)).digest('hex');
    ok(hash === 'a221f25c9997a899531707ccc6b87daffb0f981fe87e4aba57c6ad26861ec475',
      `P10: makeBonus over ${states.length} kept inputs x ${KEYS.length} keys hashed ${hash} — `
      + 'a kept perk number moved');
    const base = { rooms: maxRooms, propertyTier: 5 };
    const withDead = { ...base, renownAllXp: 0.04, clanPerks: { allXP: 0.05 }, castle: { allXP: 1 } };
    for (const k of KEYS) {
      ok(makeBonus(withDead)(k) === makeBonus(base)(k),
        `P10 CONTROL: a deleted source still pays ${k} (${makeBonus(withDead)(k)} vs ${makeBonus(base)(k)})`);
    }
  }

  await db.close?.();
}

// ════════════════════════════════════════════════════════════════════════
// MUTATION — prove every block above can go red.
//
// Each mutation is a REAL defect: the SQL or the adapter is genuinely changed
// and the whole suite re-run. If a mutation passes, the block that should
// have caught it is decoration, and THAT is the failure this mode reports.
const MUTATIONS = [
  {
    name: 'M1 seam drops the room prefix (only plots survive)',
    patch: (name, sql) => (name !== 'perk-channel' ? sql
      : sql.replace("and (pp.key like 'room:%' or pp.key like 'plot:%' or pp.key like 'property:%')",
                    "and (pp.key like 'plot:%' or pp.key like 'property:%')")),
  },
  {
    name: 'M2 hr_perks_of returns rooms empty (the zeroBonus regression)',
    patch: (name, sql) => (name !== 'perk-channel' ? sql
      : sql.replace("'rooms', coalesce(v_rooms, '{}'::jsonb),", "'rooms', '{}'::jsonb,")),
  },
  {
    name: 'M3 propertyTier takes the FIRST property row, not the max',
    patch: (name, sql) => (name !== 'perk-channel' ? sql
      : sql.replace("coalesce(max(u.level) filter (where u.unlock_id like 'property:%'), 0)",
                    "coalesce(min(u.level) filter (where u.unlock_id like 'property:%'), 0)")),
  },
  {
    name: 'M4 the seam forwards level-0 unlocks',
    patch: (name, sql) => (name !== 'perk-channel' ? sql
      : sql.replace('and pp.value   > 0', 'and pp.value   >= 0')),
  },
  {
    name: 'M5 hr_perks_of is granted to authenticated',
    patch: (name, sql) => (name !== 'perk-channel' ? sql
      : sql.replace('grant execute on function public.hr_perks_of(uuid, int) to hr_engine;',
                    'grant execute on function public.hr_perks_of(uuid, int) to hr_engine, authenticated;')),
  },
  {
    name: 'M6 the client adapter reads every room one rung low',
    adapter: true,
  },
];

async function mutate() {
  const escapes = [];
  for (const m of MUTATIONS) {
    problems = [];
    let saved = null;
    if (m.adapter) {
      /* The one mutation that is not SQL. Swap the client adapter for one
         that reads each rung as the rung below (a 0- vs 1-based ladder index),
         which pays a Kitchen 3 as a Kitchen 2. Restored in `finally`. */
      saved = clientPerkStateFromSave;
      // eslint-disable-next-line no-func-assign
      clientPerkStateFromSave = (G) => {
        const rooms = {};
        for (const [id, lv] of Object.entries(G.rooms || {})) rooms[id] = Math.max(0, lv - 1);
        return {
          rooms,
          propertyTier: (G.homestead && G.homestead.tier) || 0,
          renownAllXp: G.renownAllXp || 0, clanPerks: {}, castle: null,
        };
      };
    }
    try {
      await run(m.patch);
    } catch (e) {
      /* A mutation that makes the MIGRATION refuse to install is the migration
         defending itself — that counts as caught, and loudly. */
      problems.push(`migration refused: ${e?.message || e}`);
    } finally {
      // eslint-disable-next-line no-func-assign
      if (saved) clientPerkStateFromSave = saved;
    }
    const caught = problems.length > 0;
    console.log(`  ${caught ? 'RED  ' : 'GREEN'}  ${m.name}${caught ? ` (${problems.length})` : ''}`);
    if (caught) console.log(`         first: ${problems[0]}`);
    else escapes.push(m.name);
  }
  problems = escapes.map((n) => `MUTATION ESCAPED — the guard did not see: ${n}`);
  return escapes.length === 0;
}

export async function perkChannelGuard() {
  problems = [];
  try { await run(null); }
  catch (e) { problems.push(`perk channel guard failed to run — ${e?.message || e}`); }
  return problems.slice();
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--mutate')) {
    console.log('perk channel — mutation run (every line must read RED):');
    const clean = await mutate();
    if (!clean) { for (const p of problems) console.log('  x ' + p); process.exit(1); }
    console.log(`All ${MUTATIONS.length} planted defects were caught.`);
    process.exit(0);
  }
  const ps = await perkChannelGuard();
  if (ps.length) {
    console.log('perk channel guard — FAILED:');
    for (const p of ps) console.log('  x ' + p);
    process.exit(1);
  }
  console.log('Perk channel guard — an unlock row reaches the engine\'s bonus with the client\'s own '
    + 'magnitude; the degrade path is inert; a forged state cannot name a number.');
}
