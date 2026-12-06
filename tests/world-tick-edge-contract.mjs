#!/usr/bin/env node
// ============================================================================
// tests/world-tick-edge-contract.mjs — THE op:'tick' ENTRY AGAINST A REAL
// POSTGRES, NOT AGAINST A STUB.
//
// Security, OP:TICK REVIEW 2026-09-21 (docs/planning/SEC_WORLD_TICK_M1_2026-09-21.md).
//
// ── WHY THIS FILE EXISTS ────────────────────────────────────────────────────
// `tests/edge-tick-gate.mjs` is a good guard and it was GREEN through both of
// the P0s below. It drives `runTick` through a hand-written `exec` stub, and
// that stub answered `select now()` with an ISO **string** and `hr_state_of`
// with `now: <string>`. The real driver — `postgres` in the edge, PGlite here,
// both of them — parses OID 1184 into a JS **Date**. The entry then did
// `String(<Date>)` and handed the result BACK to Postgres as a `$::timestamptz`
// bind parameter, which is a spelling Postgres refuses (22P02), so
// `probeWatermark` — the FIRST engine statement of every character of every
// fire — threw, `runTick` counted a refusal per character, the fire returned
// HTTP 200 with `processed:0`, and the 48 h shadow parity run would have
// journalled ZERO rows with every dashboard green.
//
// The stub was more forgiving than the transport, so the guard could not see
// it. That is the lesson `supabase/functions/hr-accrue/cors.js` is already
// written around: **a check that does not use the transport the caller uses is
// checking a different system.** So this file uses the transport. (T-3 taught
// the stub to return Dates and to refuse an unparseable bound — `edge-tick-gate`
// arm `T-T1`, mutation `M7` — but a stub that models the driver is not a
// substitute for a guard that uses one, which is why this file stands.)
//
// The same class covers the SEED LABEL. The accrue path labels a window
// `'accrue:' + String(st.accrued_to)` where `st` is the `hr_state_of` JSONB
// envelope (index.ts:699, :785) — Postgres's JSON rendering of a timestamptz,
// microseconds and `+00:00` included. The tick used to label it
// `'accrue:' + new Date(ms).toISOString()` and the roster used a
// `to_char(... 'MS"Z"')` template: three spellings of one instant, and the
// only two that agreed were the two that had never paid a player. `hr_seed`
// hashes the LABEL, so a different spelling is a different stream — which is
// the one thing the 48 h shadow parity run must not have. Both now let
// POSTGRES render the label (`tick.js` SEED_LABEL_EXPR, roster
// `to_jsonb(l.mark) #>> '{}'`), so the spelling cannot drift from `hr_state_of`
// again without this file going red.
//
// ── HOW THE ARMS ARE BUILT ─────────────────────────────────────────────────
// The arms that carry the verdict DRIVE the shipped thing rather than restating
// it: EC-2a calls `runTick` — the function index.ts calls — through a real
// connection and lets it do its own round trips; EC-3a executes tick.js's own
// exported `SEED_LABEL_EXPR`; EC-3b calls `hr_tick_roster` itself and reads the
// `seed` column the driver ships. An arm that quoted the source back at itself
// would go green the moment somebody edited the quote, which is the failure
// mode this whole review is about, and it is why EC-2a drives the ENTRY rather
// than `probeWatermark`: the value Postgres refused was computed inside
// `tickOne`, which is not exported, so nothing smaller than the entry can see
// it. (EC-1a/b/c are the unit statement of the same fact — what the driver
// returns, what the entry's spelling does with it, what the old spelling still
// does — and EC-1b does restate one expression. It is the localiser, not the
// verdict: EC-2a is the arm that goes red when tickOne changes.)
//
// The arms marked (control) are the negatives: they pin the OLD spellings as
// still wrong, so a revert is still caught.
//
// ── EC-4, THE COMBAT DRIVER (Security S-8, added 2026-09-23; lane C2) ───────
// Nothing in the edge settled combat until S-8: `tick.js` imported one
// `CHANNEL` — gather's — and used it as the probe's `p_channel`, as the kind a
// pointer had to equal, and as the settle's `p_channel`. S-8 wired the solo
// combat channel; LANE C2 (hunt sessions, ruling HR-2026-10-14) RETIRED it —
// a solo fight is a hunt session, settled from the `hunts` cohort only.
// EC-4a now drives the shipped `runTick` over a level-61 fighter on the combat
// channel and requires it skipped `channel_not_driven` on two fires with no
// shadow and no ledger row; EC-4b requires the artisan channel (the Hearth's fuel
// run; gather until the one-town-work cut) to still settle through the same
// dispatch; EC-4c pins a wrong channel as still refused by the fence; EC-4d
// reads `hr_tick_config_channels_ck` out of the catalogue and requires every
// channel it admits to be DRIVEN or DECLARED-UNDRIVEN (combat and gather now
// the latter), so the roster can never lease what the edge cannot settle. EC-4e
// (the displaced second solo window) went with the channel. The hunt cohort
// is driven through runTick on this transport by tests/hunt-sessions-settle.mjs
// TICK-0. The 2026-09-23 proof below describes the S-8 arms as they stood.
//
// MUTATION PROOF for EC-4, run 2026-09-23 with each revert applied to the real
// source and then restored (exit codes observed, not expected):
//   · tick.js dispatch -> today's shape (`CHANNELS[GATHER_CHANNEL]`, pointer
//     must equal gather): exit 1, EC-4a RED with
//     `reasons {"channel_moved":1}` and NO shadow row — S-8's own signature.
//     EC-4b/c/d stayed green, so the arm is specific.
//   · tick.js session build -> `mark_text` line deleted: exit 1, EC-4e RED
//     with `error:rosterWatermarkText: no server rendering of the watermark`
//     and 1 -> 1 shadow rows, while EC-4a stayed GREEN. The two arms isolate
//     different defects: the first window settles without `mark_text` and
//     every window after it throws.
//
// MUTATION PROOF (run by hand 2026-09-22, each revert applied to the real
// source): tick.js `String(read0[0].now)` -> EC-2a red; tick.js
// `SEED_LABEL_EXPR` back to the `to_char`/`toISOString` spelling -> EC-3a and
// EC-3c red; the roster's `seed` column back to `to_char` -> EC-3b red.
// EC-3d's proof is no longer by hand: `--selftest` plants four defects in the
// control's own verdict (a converged tick spelling, a converged roster
// spelling, a label hash that canonicalises its input, an accrue rendering that
// is no longer Postgres's) and two negative controls that must stay silent, one
// of them the off-UTC session that made this arm red on 2026-09-22 (below).
// `tick.js:438`'s `String(row.now)` is the one change with no arm behind it and
// that is not an oversight: JS parses what Postgres refuses, so there is no
// observable defect to catch there — Security says as much in T-1. It is fixed
// because the next reader should not have to rediscover why one of two
// identical-looking expressions was safe.
//
// 2026-09-22, EC-3d: the control was red on every machine whose clock is not
// UTC and green on GitHub, because it asserted the literal `+00:00` — a
// property of the replay's session TimeZone (PGlite takes that GUC from the
// host offset at initdb), not of the spellings it was built to separate. The
// claims it meant are now stated zone-independently and in the SEED as well as
// the string. Note for whoever reads this next: the replay's session zone is
// still the host's, so any guard that pins a rendered timestamptz literal is
// machine-dependent by construction.
//
// Run: node tests/world-tick-edge-contract.mjs
//      node tests/world-tick-edge-contract.mjs --selftest   (EC-3d's control, mutated)
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-13, step "World tick — EC-3d control, mutation proof"):
//  EC-3d, the control, carries its own proof since 2026-09-22. It shipped
//  asserting the literal `+00:00` on the accrue path's rendering, which is
//  the replay session's TimeZone talking — PGlite takes that GUC from the
//  host's UTC offset — so the arm was red on any machine off UTC and green
//  here, where the runner is UTC, with a failure message naming a spelling
//  collision that had not happened. Database-free and milliseconds: the
//  verdict is a pure function of three renderings and a label hash, and
//  --selftest plants four defects in it (a converged tick spelling, a
//  converged roster spelling, a canonicalising hr_seed, an accrue rendering
//  that is no longer Postgres's) plus the two negative controls — a UTC
//  session and an off-UTC one — that must stay silent. Per C4 the plain run
//  above stays registered: only it answers "is this green when it should
//  be" against the real Postgres renderings.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-5, step "World tick — the entry against the transport it deploys on"):
//  AND DOES THE ENTRY SPEAK THE TRANSPORT IT DEPLOYS ON?
//  (SEC_WORLD_TICK_M1_2026-09-21.md OP:TICK REVIEW findings T-1 and T-2,
//  both P0.) tests/edge-tick-gate.mjs drives the same entry and was GREEN
//  through both of them, because its `exec` stub answered `select now()`
//  with an ISO STRING while `postgres` — and PGlite — parse OID 1184 into a
//  JS Date. The entry did `String(<Date>)` and handed the result back as a
//  `$::timestamptz`, which Postgres refuses (22P02), so probeWatermark —
//  the FIRST engine statement of every character of every fire — threw, the
//  fire still answered HTTP 200, and the 48 h shadow parity run that GATES
//  arming would have journalled zero rows with every dashboard green.
//
//  The same class covers the per-window PRNG label: hr_seed hashes the
//  LABEL, and the accrue path spells the instant the way Postgres renders a
//  timestamptz into JSON (`.739123+00:00`, index.ts:785) while the tick and
//  the roster spelled it `.739Z`. Same instant, different stream, so the
//  parity number would have measured the PRNG rather than the tick.
//
//  So this file uses the transport: a real Postgres, the shipped `runTick`
//  driving its own round trips through it, tick.js's own SEED_LABEL_EXPR
//  and hr_tick_roster itself — no arm quotes the source back at itself.
//  EC-1c, EC-2b, EC-2c and EC-3d are the negatives and they stay: EC-2c in
//  particular pins a property nothing else asserts (the watermark probe is
//  WRITE-CAPABLE and what stops it is hr_tick_settle step (7)'s null-version
//  refusal — Security I-5). It was RED BY DESIGN and deliberately
//  unregistered while the review was open; it is green, so it is here.
// ============================================================================

import { bootReplay } from './schema-replay.mjs';
/* The fuel runs left with the old skill (lane/cloud-retire-flame-skill); the artisan channel this guard drives is inert machinery
   until its own retirement: the fixture rows are planted in the replayed catalogue and the shipped edge index (tests/_fuel-runs.mjs). */
import { plantFuelRuns, plantEdgeFuelRuns } from './_fuel-runs.mjs';
import { FUEL_RUNS as SHIPPED_FUEL_RUNS } from '../supabase/functions/hr-accrue/catalogue.js';
import { setGold } from './_gold.mjs';
import {
  runTick, SEED_LABEL_EXPR, CHANNELS, UNDRIVEN_CHANNELS,
} from '../supabase/functions/hr-accrue/tick.js';
plantEdgeFuelRuns(SHIPPED_FUEL_RUNS);

const problems = [];
function judge(id, pass, good, bad) {
  if (pass) console.log(`  ✓ ${id} — ${good}`);
  else { console.log(`  ✗ ${id} — ${bad}`); problems.push(id); }
}
const group = (t) => console.log(`\n${t}`);

const U = (n) => `00000000-0000-4000-8000-0000000e${String(n).padStart(4, '0')}`;
const KEY0 = '00000000-0000-0000-0000-000000000000';

// ── EC-3d's VERDICT, AS A FUNCTION, BECAUSE THE CONTROL ITSELF WAS WRONG ────
// EC-3d shipped as ONE boolean over four propositions, and the last two of them
// were not claims about the SPELLINGS at all but about the machine the guard
// ran on: `nowCorrect.endsWith('+00:00') && oldTick.endsWith('Z')`.
// `to_jsonb(ts) #>> '{}'` renders a timestamptz in the SESSION's TimeZone, and
// PGlite takes that GUC from the host's UTC offset at initdb — TZ=America/
// Chicago gives `Etc/GMT+6` and the fixture renders `...11:55:55.739123-06:00`.
// So the arm was red on every developer machine off UTC (a fresh replay on
// Tyler's PC; a cached snapshot hides it until the cache is rebuilt) while
// printing "a previous spelling now AGREES with the accrue path" over two
// strings that plainly differ, and green on GitHub, whose runners are UTC. A
// control that reports a collision which did not happen teaches the next reader
// to distrust the arm instead of the tree, which is how a real revert gets
// waved through.
//
// What EC-3d MEANS does not depend on the session's zone, and is now said that
// way: for one instant, each shipped spelling must render a DIFFERENT STRING
// and hash to a DIFFERENT SEED than the accrue path's rendering, and the two
// renderings must still differ in the documented way — Postgres's JSON
// rendering carries microseconds and a numeric offset in whatever zone the
// session holds, while `new Date(ms).toISOString()` (planSeedLabels) and the
// roster's `to_char(... 'MS"Z"')` carry milliseconds and a literal `Z`.
//
// The SEED claims are the ones the brief asks for and they are not a restating
// of the string claims: `seedOf` is the real `hr_seed` in the arm below, so a
// label hash that canonicalised its input — parsed the timestamp, or trimmed
// the offset — would be caught here even though the three strings still differ.
// Two spellings drawing one stream is the only shape in which the defect EC-3a
// guards could survive EC-3a.
const MICROS_AND_OFFSET = /T\d{2}:\d{2}:\d{2}\.\d{4,6}[+-]\d{2}:\d{2}$/;
const MILLIS_AND_Z = /T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

/** @returns {Promise<{pass:boolean, failed:string[], seeds:object}>} */
async function ec3dClaims({ accrueLabel, oldTick, oldRoster, seedOf }) {
  const failed = [];
  const claim = (key, ok) => { if (!ok) failed.push(key); };
  claim('tick_spelling_still_differs', oldTick !== accrueLabel);
  claim('roster_spelling_still_differs', oldRoster !== accrueLabel);
  // The fixture instant carries six significant fractional digits, so Postgres
  // renders six; {4,6} only tolerates a trailing zero being trimmed, and still
  // cannot be satisfied by the three-digit JS rendering.
  claim('accrue_rendering_is_postgres_json', MICROS_AND_OFFSET.test(accrueLabel));
  claim('old_renderings_are_js_millis_z',
    MILLIS_AND_Z.test(oldTick) && MILLIS_AND_Z.test(oldRoster));
  const a = String(await seedOf(accrueLabel));
  const t = String(await seedOf(oldTick));
  const r = String(await seedOf(oldRoster));
  claim('tick_seed_still_differs', t !== a);
  claim('roster_seed_still_differs', r !== a);
  return { pass: failed.length === 0, failed, seeds: { accrue: a, tick: t, roster: r } };
}

// ── THE MUTATION PROOF FOR THAT CONTROL ────────────────────────────────────
// A control is the one arm whose job is to be able to go red for the right
// reason, and this one went red for the wrong one for a day. So it now carries
// its own proof, and the proof runs without a database: the verdict is a pure
// function of three renderings and a label hash, which is exactly what can be
// mutated. The REAL renderings come from Postgres in the arm below — the plain
// run is the floor (guard-hygiene R3), and both halves are registered.
const SELFTEST_CASES = {
  utc_session_rendering: {
    what: 'THE FIRST NEGATIVE CONTROL. A UTC session: the tight case, and the one CI measures',
    expect: null,
    inputs: {
      accrueLabel: 'accrue:2026-09-21T17:55:55.739123+00:00',
      oldTick: 'accrue:2026-09-21T17:55:55.739Z',
      oldRoster: 'accrue:2026-09-21T17:55:55.739Z',
    },
  },
  off_utc_session_rendering: {
    what: 'THE SECOND NEGATIVE CONTROL, AND THE DEFECT THIS LANE FIXED. The same instant '
        + 'rendered by a session in America/Chicago. Nothing about the spellings changed, so '
        + 'the control must stay silent — it did not, before ec3dClaims',
    expect: null,
    inputs: {
      accrueLabel: 'accrue:2026-09-21T11:55:55.739123-06:00',
      oldTick: 'accrue:2026-09-21T17:55:55.739Z',
      oldRoster: 'accrue:2026-09-21T17:55:55.739Z',
    },
  },
  tick_spelling_came_back: {
    what: 'planSeedLabels re-spells the first window with `new Date(ms).toISOString()` and the '
        + 'projection renders the same — the T-2 revert, and the reason EC-3d exists',
    expect: 'tick_spelling_still_differs',
    inputs: {
      accrueLabel: 'accrue:2026-09-21T17:55:55.739Z',
      oldTick: 'accrue:2026-09-21T17:55:55.739Z',
      oldRoster: 'accrue:2026-09-21T17:55:55.739Z',
    },
  },
  roster_to_char_came_back: {
    what: 'the roster\'s `to_char(... \'MS"Z"\')` column agrees with the accrue rendering, so '
        + 'EC-3b could no longer tell the roster\'s label from the accrue path\'s',
    expect: 'roster_spelling_still_differs',
    inputs: {
      accrueLabel: 'accrue:2026-09-21T17:55:55.739123+00:00',
      oldTick: 'accrue:2026-09-21T17:55:55.739Z',
      oldRoster: 'accrue:2026-09-21T17:55:55.739123+00:00',
    },
  },
  label_hash_canonicalises: {
    what: 'THE ONE THE STRING CLAIMS CANNOT SEE. Three different strings, but hr_seed parses '
        + 'the instant out of the label, so the old spellings draw the SAME stream after all',
    expect: 'tick_seed_still_differs',
    inputs: {
      accrueLabel: 'accrue:2026-09-21T17:55:55.739123+00:00',
      oldTick: 'accrue:2026-09-21T17:55:55.739Z',
      oldRoster: 'accrue:2026-09-21T17:55:55.739Z',
    },
    seedOf: (label) => `by-instant:${Date.parse(label.slice('accrue:'.length))}`,
  },
  accrue_rendering_lost_its_microseconds: {
    what: 'the accrue path\'s label stops being Postgres\'s JSON rendering (milliseconds, and '
        + 'an offset pasted on), so "microseconds vs milliseconds" is no longer what these '
        + 'three strings differ by and the arm is describing a system that moved',
    expect: 'accrue_rendering_is_postgres_json',
    inputs: {
      accrueLabel: 'accrue:2026-09-21T17:55:55.739+00:00',
      oldTick: 'accrue:2026-09-21T17:55:55.739Z',
      oldRoster: 'accrue:2026-09-21T17:55:55.739Z',
    },
  },
};

// An honest stand-in for hr_seed: different label in, different number out.
// It is not a model of hr_seed and does not need to be — the arm below uses
// the real one; this only has to be injective over the planted strings.
const seedByString = (label) => {
  let h = 5381n;
  for (const ch of label) h = ((h * 33n) ^ BigInt(ch.codePointAt(0))) & 0xffffffffffffffffn;
  return h.toString();
};

async function selftest() {
  console.log('world-tick-edge-contract --selftest: EC-3d, the control, against planted defects\n');
  let bad = 0;
  for (const [id, c] of Object.entries(SELFTEST_CASES)) {
    let got;
    try {
      got = await ec3dClaims(Object.assign({ seedOf: c.seedOf || seedByString }, c.inputs));
    } catch (e) {
      console.error(`  x  ${id} — UNEXPECTED ERROR: ${String(e && e.message).split('\n')[0]}`
        + `\n     ${c.what}`);
      bad += 1; continue;
    }
    if (c.expect === null) {
      if (got.pass) { console.log(`  ok  ${id.padEnd(38)} silent, as it must be`); continue; }
      console.error(`  x  ${id} — expected NO finding; got: ${got.failed.join(', ')}`
        + `\n     ${c.what}`);
      bad += 1; continue;
    }
    if (got.failed.includes(c.expect)) {
      console.log(`  ok  ${id.padEnd(38)} ${got.failed.join(', ')}`);
    } else {
      console.error(`  x  ${id} — expected the claim "${c.expect}" to fail; got: `
        + `${got.failed.join(', ') || '(nothing — the control did not bite)'}\n     ${c.what}`);
      bad += 1;
    }
  }
  if (bad) {
    console.error(`\n${bad} planted case(s) did not behave as the assertion written for them requires.`);
    process.exit(1);
  }
  console.log(`\nall ${Object.keys(SELFTEST_CASES).length} planted cases behaved as their named `
    + 'assertion requires — EC-3d bites on a converged spelling and on a canonicalising label '
    + 'hash, and is silent about the session\'s time zone.');
}

if (process.argv.slice(2).includes('--selftest')) {
  await selftest();
  process.exit(process.exitCode || 0);
}

console.log('world-tick-edge-contract: the op:\'tick\' entry against the transport it deploys on');

const { db, failures } = await bootReplay({});
await plantFuelRuns(db);
if (failures.length) {
  console.error('the schema replay did not complete:', failures);
  process.exit(2);
}

let ACT;
try {
  ACT = (await db.query("select activity_id from public.hr_activities where kind = 'artisan' and activity_id = 'fuel_bones'"))
    .rows[0]?.activity_id;
  if (!ACT) { console.error('no fuel_bones run — nothing to point a probe character at'); process.exit(2); }

  // ── EC-1 ── THE DRIVER CONTRACT ─────────────────────────────────────────
  // tick.js tickOne:
  //     const read0 = await exec('select now()::timestamptz as now', []);
  //     const nowIso = String(read0[0].now);
  // and `nowIso` is then bound as `$7::timestamptz` AND written into
  // `delta.accrued_to`, which the fence compares with `= p_window_to`.
  group('EC-1  `select now()` -> the entry\'s spelling -> back to Postgres');
  {
    const v = (await db.query('select now()::timestamptz as now')).rows[0].now;
    judge('EC-1a', v instanceof Date,
      'the driver parses timestamptz into a JS Date, as `postgres` does in the edge '
      + `(got ${Object.prototype.toString.call(v)})`,
      `the driver did NOT return a Date (${Object.prototype.toString.call(v)}) — re-read this file`);

    // tick.js tickOne step (1), verbatim: `new Date(read0[0].now).toISOString()`.
    // This is the value bound as p_window_to AND written into delta.accrued_to.
    const asTheEntryBindsIt = new Date(v).toISOString();
    let accepted = false; let why = '';
    try {
      await db.query('select $1::timestamptz as t', [asTheEntryBindsIt]);
      accepted = true;
    } catch (e) { why = String(e.message).slice(0, 90); }
    judge('EC-1b', accepted,
      `the spelling tickOne binds round-trips as a timestamptz (${asTheEntryBindsIt})`,
      `the spelling tickOne binds is NOT a timestamptz Postgres accepts — it is bound as `
      + `p_window_to and as delta.accrued_to.\n           value : ${asTheEntryBindsIt}`
      + `\n           error : ${why}`);

    /* THE NEGATIVE. `String(<Date>)` is what tickOne bound before T-1 was
       fixed, and it is what a future edit reaches for first. It must stay
       refused, or this arm has stopped saying anything. */
    let stringAccepted = false; let stringWhy = '';
    try { await db.query('select $1::timestamptz as t', [String(v)]); stringAccepted = true; }
    catch (e) { stringWhy = String(e.message).slice(0, 60); }
    judge('EC-1c (control)', !stringAccepted,
      `\`String(now)\` is still refused (${stringWhy}) — the defect was the spelling, and an `
      + 'entry that reaches for it again is still caught here',
      `\`String(now)\` was ACCEPTED (${String(v)}). Either this engine is not Postgres or this `
      + 'arm has stopped being a control — read it before trusting EC-1b');
  }

  // ── EC-2 ── THE SAME THING THROUGH THE REAL FENCE ───────────────────────
  // probeWatermark is how the entry learns every character's watermark. It is
  // called once per character per fire and it is the FIRST engine statement of
  // the fire, so if it throws, the fire settles nothing at all.
  group('EC-2  the shipped runTick against the real hr_tick_settle');
  {
    const u = U(1);
    await db.exec(`insert into auth.users (id) values ('${u}') on conflict do nothing;`);
    await db.exec(`
      insert into public.player_state (user_id, slot, hp, version, accrued_to,
                                       active_kind, active_id, active_since)
      values ('${u}', 0, 10, 1, now() - interval '10 minutes',
              'artisan', '${ACT}', now() - interval '2 hours')
      on conflict (user_id, slot) do update set version = 1, accrued_to = now() - interval '10 minutes', active_kind = 'artisan', active_id = '${ACT}';`);
    await db.exec(`insert into public.player_inventory (user_id, slot, item_id, qty) values ('${u}', 0, 'bones', 500)
      on conflict (user_id, slot, item_id) do update set qty = 500;`);
    await db.exec(`delete from public.hr_tick_ownership where user_id = '${u}';`);
    await db.exec(`
      insert into public.hr_tick_ownership (user_id, slot, channel, owned, lease_holder, lease_until)
      values ('${u}', 0, 'artisan', true, 'proofs', now() + interval '5 minutes');`);
    await db.exec('update public.hr_tick_config set enabled = true, armed_channels = array[]::text[] where id;');

    const probe = async (nowSpelling) => {
      await db.exec('begin'); await db.exec('set local role hr_engine');
      let out;
      try {
        out = (await db.query(
          `select public.hr_tick_settle('proofs', $1::uuid, 0, 'artisan', null::bigint,
             '1970-01-01T00:00:00.000Z'::timestamptz, $2::timestamptz, $3::uuid,
             jsonb_build_object('accrued_to', $2::text)) as r`,
          [u, nowSpelling, KEY0])).rows[0].r;
      } catch (e) { out = { RAISED: String(e.message).slice(0, 90) }; }
      await db.exec('commit');
      return out;
    };

    /* THE SHIPPED ENTRY, ON A REAL CONNECTION. Not `probeWatermark` lifted out
       of it and not a re-implementation of `tickOne`: `runTick` — the function
       index.ts calls — handed the same one-statement `exec` seam index.ts gives
       it, doing its own round trips against this database. That is the only
       shape in which T-1 is visible, because the value Postgres refused was
       computed INSIDE tickOne, which is not exported and never will be.

       A second character, because EC-2c below asserts that the watermark probe
       wrote NOTHING and a real fire settles a real shadow row. */
    const u2 = U(2);
    const holder = (await db.query(
      "select left('cron:' || coalesce(current_database(), 'db'), 64) as h")).rows[0].h;
    await db.exec(`insert into auth.users (id) values ('${u2}') on conflict do nothing;`);
    await db.exec(`
      insert into public.player_state (user_id, slot, hp, version, accrued_to,
                                       active_kind, active_id, active_since)
      values ('${u2}', 0, 10, 1, now() - interval '10 minutes',
              'artisan', '${ACT}', now() - interval '2 hours')
      on conflict (user_id, slot) do update set version = 1, accrued_to = now() - interval '10 minutes', active_kind = 'artisan', active_id = '${ACT}';`);
    await db.exec(`insert into public.player_inventory (user_id, slot, item_id, qty) values ('${u2}', 0, 'bones', 500)
      on conflict (user_id, slot, item_id) do update set qty = 500;`);
    await db.exec(`delete from public.hr_tick_ownership where user_id = '${u2}';`);
    await db.exec(`
      insert into public.hr_tick_ownership (user_id, slot, channel, owned, lease_holder, lease_until)
      values ('${u2}', 0, 'artisan', true, '${holder}', now() + interval '5 minutes');`);

    const execSeam = async (text, params) => {
      await db.exec('begin'); await db.exec('set local role hr_engine');
      try { return (await db.query(text, params)).rows; }
      finally { await db.exec('commit'); }
    };

    let fire; let raised = '';
    try {
      fire = (await runTick({
        exec: execSeam,
        body: { op: 'tick', roster: [{ user_id: u2, slot: 0 }],
          cadence_ms: 10000, flush_ms: 90000 },
      })).body;
    } catch (e) { raised = String(e.message).slice(0, 120); }
    /* `error:<pg message>` is the reason runTick records when a statement
       THREW — which is what every character of every fire recorded while the
       entry bound `String(<Date>)`. A fire that names one has not run. */
    const reasons = Object.keys((fire && fire.reasons) || {});
    const threw = reasons.filter((r) => r.startsWith('error:'));
    judge('EC-2a', !raised && fire && fire.ok === true && threw.length === 0
        && (fire.shadowed + fire.processed + fire.skipped) === 1,
      'tick.js runTick drove its own round trips against the real hr_tick_settle and came back '
      + 'with a verdict per character: '
      + JSON.stringify(fire && { processed: fire.processed, shadowed: fire.shadowed,
        skipped: fire.skipped, refused: fire.refused, reasons: fire.reasons }),
      raised
        ? `the fire THREW: ${raised}`
        : 'the entry bound a value the database refused, so the statement threw. runTick catches '
          + 'it per character and counts `refused: error:…`, which means EVERY character of EVERY '
          + 'fire is refused and the 48 h shadow parity run journals ZERO rows while the fire '
          + `still answers HTTP 200.\n           ${JSON.stringify(fire)}`);

    const v = (await db.query('select now()::timestamptz as now')).rows[0].now;
    const asIso = await probe(new Date(v).toISOString());
    judge('EC-2b (control)', asIso.error === 'window_already_settled',
      `the ISO spelling reaches the fence and is answered \`${asIso.error}\` carrying `
      + `accrued_to=${asIso.accrued_to} — the probe design is sound; only the spelling is not`,
      `the ISO spelling was answered ${JSON.stringify(asIso)} rather than window_already_settled`);

    // The probe is WRITE-CAPABLE (hr_tick_settle is the money door) and is used
    // as a read. Nothing structural stops it at step (8)/(9) — what stops it is
    // that `p_version` is null and step (7) refuses a null version. That is
    // load-bearing and nothing asserts it, so assert it.
    const after = (await db.query(
      `select coalesce((select w.gold from public.account_wallet w where w.user_id = player_state.user_id), 0) gold, version, accrued_to from public.player_state where user_id = '${u}'`)).rows[0];
    const shadowRows = Number((await db.query(
      `select count(*) as n from public.hr_tick_shadow where user_id = '${u}'`)).rows[0].n);
    judge('EC-2c (control)', Number(after.gold) === 0 && Number(after.version) === 1 && shadowRows === 0,
      'the watermark probe wrote nothing — gold, version and accrued_to are unmoved and no shadow '
      + 'row was journalled (it is step (7)\'s null-version refusal that stops it, which is why '
      + 'this arm should stand)',
      `THE PROBE WROTE: gold=${after.gold} version=${after.version} shadow_rows=${shadowRows}`);
  }

  // ── EC-3 ── THE SEED LABEL: ONE INSTANT, ONE STREAM ─────────────────────
  // hr_seed hashes the LABEL. Three places name a window and all three must
  // spell the instant identically or the tick draws a different stream than the
  // accrue path would have, and the 48 h parity number measures the PRNG.
  // The accrue path is the incumbent — 200 days of live seeds — and does not
  // move; the other two derive from it.
  group('EC-3  the per-window seed label: accrue path vs tick vs roster');
  {
    const u = U(1);

    /* THE ACCRUE PATH'S LABEL, FROM THE ENVELOPE IT ACTUALLY READS.
       index.ts:785 is `'accrue:' + String(st.accrued_to)` where `st` is
       `hr_state_of(...)->'state'` — so this is not a restatement of the
       spelling, it IS the spelling, read out of the same projection. */
    const env = (await db.query(
      'select public.hr_state_of($1::uuid, $2::int) as state', [u, 0])).rows[0].state;
    const st = env.state || {};
    const accrueLabel = 'accrue:' + String(st.accrued_to);

    /* THE TICK'S LABEL, FROM tick.js's OWN EXPRESSION. `SEED_LABEL_EXPR` is the
       literal seedLadder() hands Postgres; the instant it is given is the one
       probeWatermark carried out of the fence (`markText`), which is what
       planSeedLabels puts at the head of the ladder. Nothing here re-spells
       anything — the server renders the label, in both paths. */
    const mark = (await db.query(
      `select to_jsonb(accrued_to) #>> '{}' as t from public.player_state
        where user_id = $1::uuid and slot = 0`, [u])).rows[0].t;
    const tickLabel = (await db.query(
      `select ${SEED_LABEL_EXPR} as label from (select $1::text as ts) l`, [mark])).rows[0].label;

    judge('EC-3a', tickLabel === accrueLabel,
      `the tick labels a window exactly as the accrue path labels it (${tickLabel})`,
      'the tick and the accrue path label the SAME instant differently, so hr_seed returns a '
      + 'DIFFERENT STREAM for the same window and the 48 h parity number measures the PRNG, not '
      + `the tick.\n           accrue path : ${accrueLabel}\n           tick        : ${tickLabel}`);

    /* THE ROSTER'S LABEL, FROM hr_tick_roster ITSELF. The function is called,
       not quoted: its `seed` column is the number the driver ships, and it must
       be hr_seed over the accrue path's label for the same character. */
    await db.exec(`update public.hr_tick_ownership set lease_until = now() - interval '1 minute'
                    where user_id = '${u}';`);
    const rosterSeed = (await db.query(
      `select r.seed from public.hr_tick_roster(array['artisan']::text[], 0, 200, 'proofs', 30000,
                 null::timestamptz, null::uuid, null::int) r
        where r.user_id = $1::uuid and r.slot = 0`, [u])).rows[0]?.seed;
    const accrueSeed = (await db.query(
      'select public.hr_seed($1::uuid, 0, $2) as s', [u, accrueLabel])).rows[0].s;
    judge('EC-3b', rosterSeed !== undefined && String(rosterSeed) === String(accrueSeed),
      'hr_tick_roster\'s `seed` column is hr_seed over the accrue path\'s label — the driver '
      + `ships the stream an accrue would have drawn (${rosterSeed})`,
      '2026-09-20-world-tick-roster.sql derives the label "EXACTLY as hr-accrue/index.ts derives '
      + `it". It does not.\n           roster seed : ${rosterSeed}`
      + `\n           accrue seed : ${accrueSeed}  (label ${accrueLabel})`);

    const seeds = (await db.query(
      'select public.hr_seed($1::uuid, 0, $2) as a, public.hr_seed($1::uuid, 0, $3) as b',
      [u, accrueLabel, tickLabel])).rows[0];
    judge('EC-3c', String(seeds.a) === String(seeds.b),
      'the accrue label and the tick label hash to the same seed, so one window is one stream',
      `the two spellings draw DIFFERENT streams (hr_seed ${seeds.a} vs ${seeds.b}) — every RNG `
      + 'outcome in the shadow journal (drops, rare drops, crits) diverges from what accrual paid '
      + 'BY CONSTRUCTION, which is the measurement milestone 1 exists to take');

    /* THE NEGATIVE. Both defects were a spelling, and a spelling is exactly
       what a later edit restores without noticing. These are the two that were
       shipped — `new Date(ms).toISOString()` in planSeedLabels and the roster's
       `to_char(... 'MS"Z"')` — and they must both still be WRONG for the same
       instant, in the string AND in the seed, or the three arms above have
       stopped distinguishing anything. The renderings are Postgres's, in
       whatever zone this session holds; the claims are ec3dClaims', which is
       where the zone stops mattering (see its header) and which --selftest
       mutates. */
    const r = (await db.query(`
      select to_jsonb(ts) #>> '{}'                                            as accrue_spelling,
             to_char(ts at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')   as roster_to_char,
             ts                                                               as raw
        from (select '2026-09-21 17:55:55.739123+00'::timestamptz as ts) q`)).rows[0];
    const oldTick = 'accrue:' + new Date(r.raw).toISOString();
    const oldRoster = 'accrue:' + r.roster_to_char;
    const nowCorrect = 'accrue:' + r.accrue_spelling;
    const zone = (await db.query('select current_setting(\'TimeZone\') as z')).rows[0].z;
    const ctl = await ec3dClaims({
      accrueLabel: nowCorrect,
      oldTick,
      oldRoster,
      seedOf: async (label) => (await db.query(
        'select public.hr_seed($1::uuid, 0, $2) as s', [u, label])).rows[0].s,
    });
    judge('EC-3d (control)', ctl.pass,
      'the two PREVIOUS spellings are still wrong for the same instant — microseconds and a '
      + `numeric offset vs milliseconds and \`Z\` (${nowCorrect} vs ${oldTick}, session `
      + `TimeZone ${zone}) — and they hash to different seeds (${ctl.seeds.accrue} vs `
      + `${ctl.seeds.tick}/${ctl.seeds.roster}), so a revert in either tick.js or the roster is `
      + 'still caught by EC-3a/EC-3b',
      'a previous spelling is no longer distinguishable from the accrue path, so EC-3a/EC-3b can '
      + `no longer tell the fix from the defect.\n           failed claims : ${ctl.failed.join(', ')}`
      + `\n           accrue     : ${nowCorrect}  seed ${ctl.seeds.accrue}`
      + `\n           old tick   : ${oldTick}  seed ${ctl.seeds.tick}`
      + `\n           old roster : ${oldRoster}  seed ${ctl.seeds.roster}`
      + `\n           session TimeZone : ${zone}  (the renderings above are Postgres's, in that `
      + 'zone; none of the claims depend on it)');
  }

  // ── EC-4 ── THE COMBAT DRIVER (Security S-8) ────────────────────────────
  // Until 2026-09-23 NOTHING IN THE EDGE SETTLED COMBAT. `tick.js` imported a
  // single `CHANNEL` from `tick-gather.js`, fenced every character under
  // 'gather', and `settleCombatSession` had no production caller at all — its
  // only callers were three test files, and `services/` is not in the payload.
  // Arming `combat` would have leased combat characters under a stamped lease
  // and then asked the fence about them under the wrong channel, where the
  // lease lookup is `(user, slot, channel)` and finds nothing. Result: zero
  // `hr_tick_shadow` combat rows, one `batch_limit` slot burned per character
  // per fire out of the running gather cohort, and a 48 h parity read that is
  // empty BY CONSTRUCTION while every dashboard stays green.
  //
  // These arms drive the shipped `runTick` — not a re-implementation — against
  // the real fence, so reverting tick.js to the constant turns EC-4a red.
  group('EC-4  the combat driver: a solo combat row is skipped by name (lane C2), an artisan one still settles');
  {
    const FIGHT_MONSTER = 'goblin';
    const XP_AT_61 = 302288;
    const holder = (await db.query(
      "select left('cron:' || coalesce(current_database(), 'db'), 64) as h")).rows[0].h;

    /* THE LEVEL-61 FIGHTER, the same shape world-tick-hydration seeds: armed,
       fed, auto-eat on, mid-fight, six deaths today and sixty in the ladder,
       an enchanted weapon and a chosen style. Nothing here is a round default
       — a character who cannot kill cannot prove that the settler ran. */
    const seedFighter = async (u, channel) => {
      await db.exec(`insert into auth.users (id) values ('${u}') on conflict do nothing;`);
      for (const t of ['player_skills', 'player_inventory', 'player_equipment', 'player_progress']) {
        await db.exec(`delete from public.${t} where user_id = '${u}';`);
      }
      await db.exec(`
        insert into public.player_state (user_id, slot, hp, version, accrued_to,
          active_kind, active_id, active_since, tool_carry, combat_xp_accrued_to,
          fight, buffs, enchant)
        values ('${u}', 0, 99, 7, now() - interval '10 minutes',
          'combat', '${FIGHT_MONSTER}', now() - interval '2 hours', '{}'::jsonb,
          now() - interval '3 hours',
          '{"id":"${FIGHT_MONSTER}","hp":11}'::jsonb, '[]'::jsonb, '{"weapon":"fire"}'::jsonb)
        on conflict (user_id, slot) do update set version = 7, hp = 99, accrued_to = now() - interval '10 minutes',
          active_kind = 'combat', active_id = '${FIGHT_MONSTER}';`);
      /* the fighter's 1,234 gold: its ACCOUNT purse (2026-12-15-account-gold.sql) */
      await setGold((sql, p) => db.query(sql, p).then((r) => r.rows), u, 0, 1234);
      await db.exec(`
        insert into public.player_skills (user_id, slot, skill_id, xp) values
          ('${u}', 0, 'attack',    ${XP_AT_61}),
          ('${u}', 0, 'strength',  ${XP_AT_61}),
          ('${u}', 0, 'defence',   150000),
          ('${u}', 0, 'hitpoints', ${XP_AT_61});`);
      await db.exec(`
        insert into public.player_inventory (user_id, slot, item_id, qty) values
          ('${u}', 0, 'cooked_trout', 40), ('${u}', 0, 'bones', 2);`);
      await db.exec(`
        insert into public.player_equipment (user_id, slot, equip_slot, item_id)
        values ('${u}', 0, 'weapon', 'mithril_sword');`);
      await db.exec(`
        insert into public.player_progress (user_id, slot, kind, key, period_key, value) values
          ('${u}', 0, 'stat', 'deaths', '', 60),
          ('${u}', 0, 'stat', 'deaths', public.hr_utc_day_key(now()), 6);`);
      await db.exec(`delete from public.hr_tick_ownership where user_id = '${u}';`);
      await db.exec(`
        insert into public.hr_tick_ownership (user_id, slot, channel, owned, lease_holder, lease_until)
        values ('${u}', 0, '${channel}', true, '${holder}', now() + interval '5 minutes');`);
    };

    const execSeam = async (text, params) => {
      await db.exec('begin'); await db.exec('set local role hr_engine');
      try { return (await db.query(text, params)).rows; }
      finally { await db.exec('commit'); }
    };
    const fire = async (u) => {
      try {
        return (await runTick({
          exec: execSeam,
          body: { op: 'tick', roster: [{ user_id: u, slot: 0 }],
            cadence_ms: 10000, flush_ms: 90000 },
        })).body;
      } catch (e) { return { RAISED: String(e.message).slice(0, 160) }; }
    };

    /* THE CHANNEL IS ADMITTED FOR THIS GUARD ONLY, and put back as it stood after; the point here is that the EDGE can
       settle what an armed roster would hand it, which is the precondition the
       arm is blocked on — not a recommendation to arm. */
    const channelsBefore = (await db.query('select channels from public.hr_tick_config where id')).rows[0].channels;
    await db.exec("update public.hr_tick_config set channels = array['combat','artisan']::text[],"
      + ' enabled = true, armed_channels = array[]::text[] where id;');

    const uc = U(10);
    await seedFighter(uc, 'combat');
    await db.exec(`delete from public.hr_tick_shadow where user_id = '${uc}';`);
    const ledgerBefore = Number((await db.query(
      `select count(*) as n from public.player_ledger where user_id = '${uc}'`)).rows[0].n);
    const combatFire = await fire(uc);
    const combatFire2 = await fire(uc);
    const shadowRows = Number((await db.query(
      `select count(*) as n from public.hr_tick_shadow where user_id = '${uc}'`)).rows[0].n);
    const ledgerAfter = Number((await db.query(
      `select count(*) as n from public.player_ledger where user_id = '${uc}'`)).rows[0].n);
    const skippedByName = (f) => f && f.ok === true && f.skipped === 1 && f.shadowed === 0
      && f.processed === 0 && f.reasons && f.reasons.channel_not_driven === 1;

    /* EC-4a, AFTER LANE C2 (ruling HR-2026-10-14). Until hunt sessions the edge
       settled a SOLO combat roster row through settleCombatSession (Security
       S-8 wired it). A solo fight is now a HUNT SESSION, settled only from the
       `hunts` cohort (hr_hunt_roster -> ./hunt-settle.js; tests/hunt-sessions-
       settle.mjs TICK-0 drives that cohort through runTick on this transport).
       So the property flips and stays a property of the SHIPPED entry: a combat
       row the channel roster still hands out is skipped BY NAME, twice in a
       row, and writes nothing — no shadow row, no ledger row. */
    judge('EC-4a', skippedByName(combatFire) && skippedByName(combatFire2)
        && shadowRows === 0 && ledgerAfter === ledgerBefore,
      'a SOLO combat roster row is skipped `channel_not_driven` on two fires and journals nothing '
      + `(shadow rows ${shadowRows}, ledger rows ${ledgerBefore} -> ${ledgerAfter})`,
      'the retired solo combat channel did something: '
      + `${JSON.stringify(combatFire)} / ${JSON.stringify(combatFire2)}, ${shadowRows} shadow row(s), `
      + `ledger ${ledgerBefore} -> ${ledgerAfter}. A solo fight is priced only by the hunt settle.`);

    /* THE ARTISAN PATH IS UNTOUCHED (the gather path until the one-town-work cut). The dispatch table is the
       change; the channel that already worked must still work, or S-8's fix has traded one
       empty parity read for another. */
    const ug = U(11);
    await db.exec(`insert into auth.users (id) values ('${ug}') on conflict do nothing;`);
    await db.exec(`
      insert into public.player_state (user_id, slot, hp, version, accrued_to,
                                       active_kind, active_id, active_since)
      values ('${ug}', 0, 10, 1, now() - interval '10 minutes',
              'artisan', '${ACT}', now() - interval '2 hours')
      on conflict (user_id, slot) do update set version = 1, accrued_to = now() - interval '10 minutes', active_kind = 'artisan', active_id = '${ACT}';`);
    await db.exec(`insert into public.player_inventory (user_id, slot, item_id, qty) values ('${ug}', 0, 'bones', 500)
      on conflict (user_id, slot, item_id) do update set qty = 500;`);
    await db.exec(`delete from public.hr_tick_ownership where user_id = '${ug}';`);
    await db.exec(`
      insert into public.hr_tick_ownership (user_id, slot, channel, owned, lease_holder, lease_until)
      values ('${ug}', 0, 'artisan', true, '${holder}', now() + interval '5 minutes');`);
    await db.exec(`delete from public.hr_tick_shadow where user_id = '${ug}';`);
    const gatherFire = await fire(ug);
    const gRows = Number((await db.query(
      `select count(*) as n from public.hr_tick_shadow
        where user_id = '${ug}' and channel = 'artisan'`)).rows[0].n);
    judge('EC-4b', gatherFire.ok === true && gatherFire.shadowed === 1 && gRows === 1,
      'and the artisan path (the Hearth\'s fuel run) still reaches settleArtisanSession through the same dispatch — '
      + `${gRows} shadow row, fire ${JSON.stringify({ shadowed: gatherFire.shadowed, skipped: gatherFire.skipped, reasons: gatherFire.reasons })}`,
      `the dispatch broke the channel that already worked: ${JSON.stringify(gatherFire)}, `
      + `${gRows} artisan shadow rows`);

    /* ── EC-4c (control) — TODAY'S SHAPE, PINNED AS STILL WRONG ─────────────
       The defect was not "combat settled badly", it was "combat was asked
       about under gather's channel". Ask the fence the OLD question about the
       combat character and require it to be REFUSED: the lease lookup is
       `(user, slot, channel)` (2026-09-21-world-tick-settle-fence.sql step 4),
       so a combat character probed as 'gather' has no lease row at all. This
       is why the old code could not have settled one, and it stays red if
       anyone re-hardcodes the channel. */
    const probeAs = async (u, channel) => {
      await db.exec('begin'); await db.exec('set local role hr_engine');
      let out;
      try {
        out = (await db.query(
          `select public.hr_tick_settle($1::text, $2::uuid, 0, $3::text, null::bigint,
             '1970-01-01T00:00:00.000Z'::timestamptz, now()::timestamptz, $4::uuid,
             jsonb_build_object('accrued_to', now()::text)) as r`,
          [holder, u, channel, KEY0])).rows[0].r;
      } catch (e) { out = { RAISED: String(e.message).slice(0, 90) }; }
      await db.exec('commit');
      return out;
    };
    const asGather = await probeAs(uc, 'artisan');
    const asCombat = await probeAs(uc, 'combat');
    judge('EC-4c (control)', asGather.ok !== true && asGather.error !== 'window_already_settled'
        && asCombat.error === 'window_already_settled',
      "the OLD spelling is still wrong: probing the combat character under another channel ('artisan') is refused "
      + `\`${asGather.error}\` (no lease row on that channel), while its OWN channel reads the `
      + `watermark back (\`${asCombat.error}\`, accrued_to=${asCombat.accrued_to}). That pair is `
      + 'exactly why a hard-coded channel journalled nothing',
      'the two spellings are no longer distinguishable, so EC-4a can no longer tell the fix from '
      + `the defect: as-gather=${JSON.stringify(asGather)} as-combat=${JSON.stringify(asCombat)}`);

    /* ── EC-4d — THE ROSTER MUST NEVER LEASE WHAT THE EDGE CANNOT SETTLE ────
       `hr_tick_config_channels_ck` is the set of values an operator can put in
       `channels`, and the roster hands out a lease for every one of them. Any
       value the edge neither DRIVES nor explicitly DECLARES UNDRIVEN is a
       channel that can be armed into silence — S-8 exactly. Read the CHECK
       from the catalogue rather than restating it, so widening the constraint
       without wiring or declaring the channel goes red HERE. */
    const ck = (await db.query(
      `select pg_get_constraintdef(oid) as def from pg_constraint
        where conname = 'hr_tick_config_channels_ck'`)).rows[0];
    const admitted = ck ? [...new Set([...String(ck.def).matchAll(/'([a-z_]+)'::text/g)]
      .map((m) => m[1]))].sort() : [];
    const driven = Object.keys(CHANNELS).sort();
    const declaredUndriven = Object.keys(UNDRIVEN_CHANNELS).sort();
    const unaccounted = admitted.filter(
      (c) => !driven.includes(c) && !declaredUndriven.includes(c));
    const undrivenNotAdmitted = declaredUndriven.filter((c) => !admitted.includes(c));
    judge('EC-4d', admitted.length > 0 && unaccounted.length === 0
        && undrivenNotAdmitted.length === 0 && declaredUndriven.includes('combat') && declaredUndriven.includes('gather')
        && driven.includes('artisan'),
      `every channel the CHECK admits is accounted for — admitted [${admitted.join(', ')}], `
      + `driven [${driven.join(', ')}], declared undriven [${declaredUndriven.join(', ')}] `
      + '(an undriven channel is refused by name as `channel_not_driven`, never fenced under '
      + 'another channel)',
      admitted.length === 0
        ? 'hr_tick_config_channels_ck was not found — the CHECK this arm reads is gone, so nothing '
          + 'bounds what an operator can arm'
        : `the roster can lease a channel the edge cannot settle: [${unaccounted.join(', ')}] is `
          + `admitted by the CHECK but neither in tick.js CHANNELS [${driven.join(', ')}] nor `
          + `declared in UNDRIVEN_CHANNELS [${declaredUndriven.join(', ')}]`
          + (undrivenNotAdmitted.length
            ? `; and [${undrivenNotAdmitted.join(', ')}] is declared undriven but the CHECK no `
              + 'longer admits it, so the declaration is stale' : ''));

    /* EC-4e (the displaced SECOND solo combat window) retired with the solo
       channel in lane C2: there is no solo combat window to displace. EC-4a
       fires twice and requires the second to be skipped by name too. */

    /* Leave the singleton as production holds it. A guard that arms a channel
       and walks away is a guard that changed the thing it measures. */
    await db.query('update public.hr_tick_config set channels = $1::text[] where id', [channelsBefore]);
  }
} finally {
  await db.close();
}

console.log('');
if (problems.length) {
  console.log(`world-tick-edge-contract: ${problems.length} failure(s) — ${problems.join(', ')}`);
  process.exitCode = 1;
} else {
  console.log('world-tick-edge-contract: green — the entry speaks the transport it deploys on, and '
    + 'one instant has one seed label.');
}
