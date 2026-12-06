// ============================================================================
// tests/world-tick-writer-authz.mjs — SECURITY PROOF TESTS for
// lane/world-tick-gather (supabase/migrations/2026-09-20-world-tick-roster.sql
// + services/world-tick/gather.js).
//
// ── 2026-09-21: TWO ARMS WERE RE-POINTED, AND WHY ──────────────────────────
// S-1 and S-3 originally asked their questions of RAW `hr_apply` called as
// `hr_tick`, because that is what 2026-09-20-world-tick-roster.sql §5 granted.
// `lane/world-tick-m1` took the verdict's own preferred route (§3 condition 1,
// "prefer the alternative that needs no splice") one step further and WITHDREW
// that grant: the tick reaches the writer only through `hr_tick_settle`, a
// lease-checked SECURITY DEFINER fence, and holds raw hr_apply and raw hr_seed
// no longer. So the original arms' premise — "the role §5 grants hr_apply to" —
// is no longer true of §5, and asking them unchanged would test a door that was
// deliberately welded shut.
//
// The arms were therefore re-pointed at the fence, and NOTHING WAS WEAKENED:
// each kept its original question, and S-1c / S-1d were ADDED to assert the
// withdrawal itself (hr_tick must reach neither raw hr_apply nor the fence).
// Coverage went up, not down. The raw-hr_apply replay measurement Security
// made is retained verbatim as an informational line under S-3, so that the
// reason the fence is load-bearing stays on the record.
//
// ⚠ THIS GUARD IS RED ON THE LANE AS STAGED, ON PURPOSE. It is the executed
//   half of the security verdict in docs/planning/SEC_WORLD_TICK_GATHER_2026-09-19.md
//   and it exists so that "the tick cannot write" and "the watermark is belt
//   and braces" stop being assertions and become exit codes. It turns green
//   when the lane closes S-1, S-3 and S-4; it is deliberately NOT registered in
//   .github/workflows/smoke.yml, because a red guard on a shared workflow makes
//   the CI gate unreachable for every other lane (CLAUDE.md §4) and this one is
//   owned by a review, not by the release.
//
// It writes NOTHING to production. Every arm runs against a PGlite database
// rebuilt from supabase/migrations in tests/schema-apply-order.json order, and
// the probe character is a synthetic uuid that gen_random_uuid() cannot mint
// (not a v4). No live credential is read and no live query is issued.
//
// Run:  node tests/world-tick-writer-authz.mjs
//       node tests/world-tick-writer-authz.mjs --mutate   five planted defects, each RED at its named arm
//
// mutant-anchors: supabase/migrations/ services/world-tick/
//   (the mutants plant into the REPLAYED bodies of hr_apply / hr_tick_settle / hr_tick_roster, which
//    any later migration may restate; 14 s, so any migration re-proves it)
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-5, step "World tick — the security verdict, executed"):
//  THE SECURITY VERDICT, AS AN EXIT CODE. Every arm of
//  SEC_WORLD_TICK_GATHER_2026-09-19.md, executed: the tick reaches the
//  writer only through the fence (S-1), the version CAS prevents a
//  tick/accrue double pay (S-2), a replayed window is refused on the
//  watermark alone (S-3), one gather roster call leases one channel and
//  returns the character once (S-4), and an honest deferral is no longer
//  counted as an overlap (S-5). It was RED BY DESIGN and deliberately
//  unregistered while the review was open; it is green, so it is here.
// ============================================================================

import { bootReplay } from './schema-replay.mjs';
/* The fuel runs left with the old skill (lane/cloud-retire-flame-skill); the artisan channel this guard drives is inert machinery
   until its own retirement: the fixture rows are planted in the replayed catalogue and the shipped edge index (tests/_fuel-runs.mjs). */
import { plantFuelRuns, plantEdgeFuelRuns } from './_fuel-runs.mjs';
import { FUEL_RUNS as SHIPPED_FUEL_RUNS } from '../supabase/functions/hr-accrue/catalogue.js';
import { gatherDryRun, analyzeRows } from '../services/world-tick/replay.js';
import { settledWatermarkMs } from '../supabase/functions/hr-accrue/accrual.js';
plantEdgeFuelRuns(SHIPPED_FUEL_RUNS);

/* A synthetic uuid, v-nibble 4 but a fixed body: it is not a value
   gen_random_uuid() produces, so it cannot collide with a real character
   (CLAUDE.md §2 — player state is never fabricated). */
const U = '00000000-0000-4000-8000-0000000abcde';

const problems = [];
const bad = (id, msg) => { problems.push(`${id}: ${msg}`); console.log(`  ✗ ${id} — ${msg}`); };
const good = (id, msg) => console.log(`  ✓ ${id} — ${msg}`);

// ── ARM S-5. Offline, no database: the dry run's OVERLAP metric ─────────────
// `tools/world-tick-replay.mjs --gather` prints "an OVERLAP would be a double
// pay" over a count computed as `from < prevTo`. Since settledWatermarkMs
// landed (2026-09-16) that is the shape of EVERY honest deferred window, so the
// metric cannot distinguish the two — and replay.js's own replayStream, on the
// identical rows, proves the same boundary correct.
function armOverlapMetric() {
  console.log('\nS-5  the gather dry run\'s "overlap" count vs. a textbook deferral');
  const T0 = Date.parse('2026-09-18T00:00:00.000Z');
  const TICK = 3000; const TICKS = 3; const SPAN = 10000;
  const w1 = settledWatermarkMs({ nowMs: T0 + SPAN, grantMs: SPAN, capped: false },
    { ticks: TICKS, recoverMs: 0, idleMs: 0 }, TICK, {});
  const row = (fromMs, toMs) => ({
    user_id: U, slot: 0, kind: 'gather', at: new Date(toMs).toISOString(),
    meta: {
      from: new Date(fromMs).toISOString(), to: new Date(toMs).toISOString(),
      ms: toMs - fromMs, ticks: TICKS, qty: TICKS, capped: false,
      delta: { g: 0, i: {}, x: {} },
    },
  });
  const rows = [row(T0, T0 + SPAN), row(w1, w1 + SPAN)];
  const overlap = gatherDryRun(rows, { flushMs: 90000 }).total.overlap;
  const bucket = analyzeRows(rows).byBucket;

  if (bucket.watermark_exact !== 1) {
    bad('S-5a', `replayStream did not call the honest pair watermark_exact (${JSON.stringify(bucket)})`);
  } else {
    good('S-5a', 'replayStream classifies the deferred boundary watermark_exact — it is CORRECT');
  }
  if (overlap !== 0) {
    bad('S-5b', `gatherDryRun reports overlap=${overlap} for a boundary settledWatermarkMs itself `
      + `produced (deferral ${T0 + SPAN - w1} ms). The tool's legend calls an overlap "a double pay", `
      + 'so every deferred window reads as one. Classify with settledWatermarkMs, as replayStream does, '
      + 'or drop the claim.');
  } else {
    good('S-5b', 'gatherDryRun no longer counts a deferral as an overlap');
  }
}

// ── The database arms ───────────────────────────────────────────────────────
/* THE TOWN CHANNEL IS THE HEARTH'S (bench cut, 09-crafting.md 4.17): no gather activity survives the cut, and the town channel the
   tick still settles (armed at the chain end) is `artisan`, whose one run is a Great Hearth fuel run. The probe sits on one that
   does not burn bones, so the bones marker below is never the run's own fuel line. */
const HEARTH_RUN_SQL = "select activity_id from public.hr_activities where kind = 'artisan' and activity_id like 'fuel\\_%' "
  + "and activity_id <> 'fuel_bones' order by activity_id limit 1";
async function seed(db) {
  await db.exec(`insert into auth.users (id) values ('${U}') on conflict do nothing;`);
  await db.exec(`
    insert into public.player_state (user_id, slot, hp, version, accrued_to,
                                     active_kind, active_id, active_since)
    values ('${U}', 0, 10, 1, now() - interval '10 minutes',
            'artisan', (${HEARTH_RUN_SQL}),
            now() - interval '1 hour')
    on conflict (user_id, slot) do update set version = 1, accrued_to = now() - interval '10 minutes', active_kind = 'artisan';
  `);
}

/* THE VALUE MARKER IS AN ITEM, not gold (lane/bench-cut-guards): a town window moves no gold since 1079-one-town-work-cut.sql
   (town_window_gold), so a gold marker would be refused for the wrong reason and every "paid nothing" arm below would pass on nothing.
   A window pays `bones`; what the hero holds of them is what it was paid. */
const state = async (db) => (await db.query(
  `select version, coalesce((select i.qty from public.player_inventory i where i.user_id = player_state.user_id and i.slot = player_state.slot and i.item_id = 'bones'), 0) bones, accrued_to from public.player_state
    where user_id = '${U}' and slot = 0`)).rows[0];

/* One hr_apply call, made AS a named role — the transition PostgREST performs
   from `authenticator` on the JWT's `role` claim, and the only way either
   engine role is ever reached (both are `nologin`). */
async function applyAs(db, role, ver, key, bones, accruedSql) {
  await db.exec('begin');
  await db.exec(`set local role ${role}`);
  let out;
  try {
    out = (await db.query(
      `select public.hr_apply('${U}'::uuid, 0, ${ver}::bigint, '${key}'::uuid,
          jsonb_build_object('items', jsonb_build_object('bones', ${bones}), 'accrued_to', ${accruedSql},
            'journal', jsonb_build_object('kind','craft','intent','accrue',
              'meta', jsonb_build_object('src','tick')))) as r`)).rows[0].r;
  } catch (e) { out = { ok: false, error: 'RAISED: ' + e.message }; }
  await db.exec('commit');
  return out;
}

/* Arm the tick for a probe character: owned, leased to `holder`, config on.
   Every row is one this function inserted, under the synthetic uuid U. */
async function arm(db, { holder = 'proofs', shadow = false } = {}) {
  await seed(db);
  await db.exec(`delete from public.hr_tick_ownership where user_id = '${U}';`);
  await db.exec(`
    insert into public.hr_tick_ownership (user_id, slot, channel, owned, lease_holder, lease_until)
    values ('${U}', 0, 'artisan', true, '${holder}', now() + interval '5 minutes');`);
  await db.exec(`update public.hr_tick_config
                    set enabled = true, armed_channels = ${shadow ? 'array[]::text[]' : 'channels'} where id;`);
}

/* One settle through the FENCE, made AS a named role — the same `set local
   role` transition PostgREST performs, and the one the Edge Function performs
   before every apply it has made since 2026-08-11. */
async function settleAs(db, role, { holder = 'proofs', ver, key, bones = 100, fromSql, toSql }) {
  await db.exec('begin');
  await db.exec(`set local role ${role}`);
  let out;
  try {
    out = (await db.query(
      `select public.hr_tick_settle('${holder}', '${U}'::uuid, 0, 'artisan', ${ver}::bigint,
          ${fromSql}, ${toSql}, '${key}'::uuid,
          jsonb_build_object('items', jsonb_build_object('bones', ${bones}), 'accrued_to', to_jsonb(${toSql}),
            'journal', jsonb_build_object('kind','craft','intent','accrue',
              'meta', jsonb_build_object('src','tick')))) as r`)).rows[0].r;
  } catch (e) { out = { ok: false, error: 'RAISED: ' + e.message }; }
  await db.exec('commit');
  return out;
}

// S-1. Can the tick settle a rostered user at all — and is the raw door shut?
async function armWriterReachable(db) {
  console.log('\nS-1  can the world tick settle a rostered user, through the fence and only through it?');
  await arm(db);
  const W_FROM = `(now() - interval '10 minutes')::timestamptz`;
  const W_TO = `(now() - interval '5 minutes')::timestamptz`;
  const settled = await settleAs(db, 'hr_engine',
    { ver: 1, key: '22222222-2222-4222-8222-222222222222', fromSql: W_FROM, toSql: W_TO });
  const after = await state(db);

  if (settled.ok !== true || Number(after.bones) !== 100) {
    bad('S-1', `the tick could not settle through hr_tick_settle: ${JSON.stringify(settled)} `
      + `(bones=${after.bones}). The whole milestone rests on this arm: hr_apply's impersonation seam `
      + "tests `v_role = 'hr_engine'` literally, so the fence only works because the `role` GUC "
      + 'survives a SECURITY DEFINER boundary and the caller is the role the Edge Function already '
      + 'carries. If this is red, S-1 is NOT closed and the tick settles nothing.');
  } else {
    good('S-1', 'hr_engine settles a leased character through hr_tick_settle — the fence reaches '
      + "hr_apply as `hr_engine`, so the money function's seam is untouched and no live hash moves");
  }

  // S-1b. Control: the same delta through raw hr_apply as hr_engine still works,
  // so a red S-1 above would be about the FENCE and not about the delta.
  await seed(db);
  const engine = await applyAs(db, 'hr_engine', 1, '11111111-1111-4111-8111-111111111111', 100,
    `to_jsonb((now() - interval '5 minutes')::timestamptz)`);
  if (engine.ok !== true) {
    bad('S-1b', `the hr_engine control arm did not settle either (${engine.error}) — this arm is not `
      + 'measuring what it claims to measure');
  } else {
    good('S-1b', 'control: hr_engine settles the same delta through raw hr_apply, so S-1 is about '
      + 'the fence and not about the delta');
  }

  // S-1c / S-1d. THE WITHDRAWAL, asserted. `hr_tick` must reach neither the
  // money function nor the fence: raw hr_apply because it is raw, and the fence
  // because hr_apply's untouched seam would refuse `role = hr_tick` anyway and
  // journal a forbidden_impersonation alert on every flush.
  await arm(db);
  const tickRaw = await applyAs(db, 'hr_tick', 1, '33333333-3333-4333-8333-333333333333', 100,
    `to_jsonb((now() - interval '5 minutes')::timestamptz)`);
  /* The GRANT, not only the outcome (2026-11-13): with raw hr_apply re-granted, hr_apply's own seam still
     refuses `role = hr_tick`, so `ok !== true` stayed green with the second door open (mutant
     raw_hr_apply_regranted_to_tick survived). The withdrawal is the privilege; assert it. */
  const rawHeld = (await db.query(`select has_function_privilege('hr_tick',
      'public.hr_apply(uuid, integer, bigint, uuid, jsonb)', 'execute') as h`)).rows[0].h;
  if (tickRaw.ok === true || rawHeld) {
    bad('S-1c', `hr_tick still holds raw hr_apply (privilege ${rawHeld}, call ${JSON.stringify(tickRaw).slice(0, 80)}). The tick must reach the writer only through `
      + 'hr_tick_settle, which checks the lease and compare-and-sets the watermark; a raw grant '
      + 'is a second door with neither check (SEC_WORLD_TICK_GATHER_2026-09-19.md S-1/S-7).');
  } else {
    good('S-1c', `hr_tick cannot call raw hr_apply (${tickRaw.error}) — the grant is withdrawn`);
  }
  const tickFence = await settleAs(db, 'hr_tick',
    { ver: 1, key: '44444444-4444-4444-8444-444444444444', fromSql: W_FROM, toSql: W_TO });
  if (tickFence.ok === true) {
    bad('S-1d', 'hr_tick executed hr_tick_settle. That door cannot open — hr_apply would refuse '
      + '`role = hr_tick` and journal a forbidden_impersonation on every flush — so granting it '
      + 'installs an alarm generator, not a capability.');
  } else {
    good('S-1d', 'hr_tick cannot execute hr_tick_settle either — the selector and the settler are '
      + 'different roles, and neither is the tick host');
  }
}

// S-2. The property concern (b) asks about, and it HOLDS.
async function armDoublePayVersion(db) {
  console.log('\nS-2  a tick and a client accrue settling the SAME window, both holding the same version');
  await seed(db);
  const W = `to_jsonb((now() - interval '5 minutes')::timestamptz)`;
  await applyAs(db, 'hr_engine', 1, 'dddddddd-0000-4000-8000-000000000001', 100, W);
  const after1 = await state(db);
  const second = await applyAs(db, 'hr_engine', 1, 'dddddddd-0000-4000-8000-000000000002', 100, W);
  const after2 = await state(db);

  if (second.error !== 'version_conflict' || Number(after2.bones) !== Number(after1.bones)) {
    bad('S-2', `the second settle on the same version was not refused (err=${second.error}, `
      + `bones ${after1.bones} -> ${after2.bones}) — the compare-and-set is not holding`);
  } else {
    good('S-2', 'refused version_conflict under the row lock; the window is paid exactly once. '
      + 'The prevention is in SQL (select … for update, then p_version <> v_st.version), '
      + 'not only in the edge code.');
  }
}

// S-3. The "second defence" — which did not exist, and now does.
async function armReplayedWindow(db) {
  console.log('\nS-3  a FRESH version carrying an ALREADY-SETTLED window — the "second defence"');

  // (a) THE MEASUREMENT SECURITY MADE, kept on the record. Raw hr_apply clamps
  //     the watermark and applies the value anyway, so a replayed window with a
  //     fresh version pays twice and moves accrued_to zero milliseconds. This is
  //     reported, not asserted: it is a property of the money function, which
  //     this lane deliberately does not touch, and it is the REASON the fence
  //     below has to exist.
  await seed(db);
  const W = `to_jsonb((now() - interval '5 minutes')::timestamptz)`;
  await applyAs(db, 'hr_engine', 1, 'eeeeeeee-0000-4000-8000-000000000001', 100, W);
  const rawBefore = await state(db);
  await applyAs(db, 'hr_engine', Number(rawBefore.version), 'eeeeeeee-0000-4000-8000-000000000002',
    100, `to_jsonb(('${rawBefore.accrued_to.toISOString()}'::timestamptz - interval '3 minutes'))`);
  const rawAfter = await state(db);
  console.log(`  ℹ raw hr_apply, replayed window, fresh version+key: bones ${rawBefore.bones} -> `
    + `${rawAfter.bones}, accrued_to ${rawAfter.accrued_to.toISOString() === rawBefore.accrued_to.toISOString()
      ? 'did NOT move' : 'moved'}. hr_apply clamps the TIMESTAMP (least(now(), greatest(old, `
    + 'proposed))) and applies the VALUE regardless — which is why the watermark was never the '
    + '"belt and braces" the lane claimed, and why hr_tick_settle supplies it.');

  // (b) THE DEFENCE, THROUGH THE FENCE. Same shape — a fresh version, a fresh
  //     idempotency key, a window already settled — and it must be refused on
  //     the watermark alone, under the row lock.
  await arm(db);
  const W_FROM = `(now() - interval '10 minutes')::timestamptz`;
  const W_TO = `(now() - interval '5 minutes')::timestamptz`;
  const first = await settleAs(db, 'hr_engine',
    { ver: 1, key: 'eeeeeeee-0000-4000-8000-00000000000a', fromSql: W_FROM, toSql: W_TO });
  const before = await state(db);
  if (first.ok !== true) {
    bad('S-3', `the first settle through the fence was refused (${JSON.stringify(first)}) — the `
      + 'replay arm cannot measure anything');
    return;
  }
  const replay = await settleAs(db, 'hr_engine',
    { ver: Number(before.version), key: 'eeeeeeee-0000-4000-8000-00000000000b',
      fromSql: W_FROM, toSql: W_TO });
  const after = await state(db);

  if (Number(after.bones) > Number(before.bones) || replay.ok === true) {
    bad('S-3', `the replayed window paid again through the fence (bones ${before.bones} -> `
      + `${after.bones}, result ${JSON.stringify(replay)}). The watermark compare-and-set in `
      + 'hr_tick_settle (2026-09-21-world-tick-settle-fence.sql §3 (6)) is not holding.');
  } else if (replay.error !== 'window_already_settled') {
    bad('S-3', `the replay was refused, but by "${replay.error}" rather than by the watermark `
      + 'compare-and-set. The defence must be the WATERMARK — independent of the key and of the '
      + 'version — or it is the same single defence Security found, wearing a new name.');
  } else {
    good('S-3', 'refused `window_already_settled` by a compare-and-set on the settled watermark, '
      + 'taken under `select … for update` on player_state. Independent of the idempotency key '
      + 'and of the version: three defences now, where the lane claimed two and had one.');
  }
}

// S-4. The lease, and what one roster call touches.
async function armLease(db) {
  console.log('\nS-4  one ARTISAN roster call, on a character that also carries a COMBAT ownership row');
  await seed(db);
  await db.exec(`delete from public.hr_tick_ownership where user_id = '${U}';`);
  await db.exec(`
    insert into public.hr_tick_ownership (user_id, slot, channel, owned) values
      ('${U}', 0, 'artisan', true),
      ('${U}', 0, 'combat', false);
  `);
  const roster = await db.query(
    `select user_id, slot from public.hr_tick_roster(array['artisan'], 0, 200, 'proc-A', 30000)`);
  const own = (await db.query(
    `select channel, lease_holder from public.hr_tick_ownership
      where user_id = '${U}' order by channel`)).rows;

  if (roster.rows.length !== 1) {
    bad('S-4a', `the roster returned ${roster.rows.length} rows for ONE character. The \`leased\` CTE `
      + 'joins on (user_id, slot) but the primary key is (user_id, slot, channel) '
      + '(2026-09-20-world-tick-roster.sql:316-321), so RETURNING yields one row per ownership row '
      + 'and the tick builds N sessions for the same character — N-1 of which burn a flush on a '
      + 'version_conflict or replay a claimed idempotency key.');
  } else {
    good('S-4a', 'one roster row per character');
  }
  const stomped = own.find((r) => r.channel === 'combat' && r.lease_holder !== null);
  if (stomped) {
    bad('S-4b', `an artisan-only roster call stamped lease_holder="${stomped.lease_holder}" on the `
      + 'COMBAT row, which is neither owned nor the active kind, and which the `for update of o` '
      + 'in the claim CTE never locked. When the combat channel lands, the two channels\' tick '
      + 'processes will steal each other\'s leases and starve characters. Add `channel` to the '
      + 'claim projection and to the UPDATE\'s WHERE.');
  } else {
    good('S-4b', 'the roster leases only the channel it claimed');
  }
}

// ── --mutate: THE MUTATION PROOF (2026-11-13, audit lane/a-audit-guards) ──────
// Each mutant plants its defect into the REPLAYED database after the whole chain
// has run — the shipped body as pg_get_functiondef returns it, one anchor that
// must match exactly once, or one grant — so no later migration can restate the
// planted function and silently un-plant it. HR_MUTANT_CONTROL=1 plants NOTHING
// (tests/mutant-control.mjs): every arm must then read `survived`.
const MUTANTS = [
  { id: 'raw_hr_apply_regranted_to_tick', expect: 'S-1c',
    what: 'hr_tick holds raw hr_apply again: a second door with no lease and no watermark check',
    sql: ['grant execute on function public.hr_apply(uuid, integer, bigint, uuid, jsonb) to hr_tick'] },
  { id: 'fence_revoked_from_engine', expect: 'S-1',
    what: 'hr_engine loses the fence, so the tick settles nothing',
    sql: ['revoke execute on function public.hr_tick_settle(text, uuid, integer, text, bigint, timestamptz, timestamptz, uuid, jsonb, jsonb) from hr_engine'] },
  { id: 'version_cas_removed', expect: 'S-2', fn: 'hr_apply',
    what: 'hr_apply stops comparing the caller version, so a tick and an accrue on one version both pay',
    from: 'if p_version is null or p_version <> v_st.version then', to: 'if p_version is null then' },
  { id: 'watermark_cas_removed', expect: 'S-3', fn: 'hr_tick_settle',
    what: 'the fence no longer refuses a window at or behind the settled watermark',
    from: '  if p_window_from < v_mark then', to: '  if false and p_window_from < v_mark then',
    from2: '  if p_window_to <= v_mark then', to2: '  if false and p_window_to <= v_mark then' },
  { id: 'roster_lease_ignores_channel', expect: 'S-4b', fn: 'hr_tick_roster',
    what: 'the roster stamps its lease on every channel row of the character, not the one it claimed',
    from: 'where o.user_id = c.user_id and o.slot = c.slot and o.channel = c.channel',
    to: 'where o.user_id = c.user_id and o.slot = c.slot' },
];

async function plant(db, m) {
  if (process.env.HR_MUTANT_CONTROL) return;
  for (const s of m.sql || []) await db.exec(s);
  if (!m.fn) return;
  const r = await db.query(`select pg_get_functiondef(p.oid) d from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                             where n.nspname = 'public' and p.proname = $1`, [m.fn]);
  if (r.rows.length !== 1) throw Object.assign(new Error(`${m.id}: ${m.fn} has ${r.rows.length} overloads`), { harness: true });
  let def = r.rows[0].d;
  for (const [a, b] of [[m.from, m.to], [m.from2, m.to2]]) {
    if (!a) continue;
    const n = def.split(a).length - 1;
    if (n !== 1) throw Object.assign(new Error(`${m.id}: anchor matched ${n} times in ${m.fn} — fix the anchor, never the arm`), { harness: true });
    def = def.replace(a, b);
  }
  await db.exec(def);
}

async function runDbArms(m) {
  const { db, failures } = await bootReplay({});
  await plantFuelRuns(db);
  if (failures.length) {
    console.error('the schema replay did not complete:', failures);
    process.exit(2);
  }
  try {
    if (m) await plant(db, m);
    await armWriterReachable(db);
    await armDoublePayVersion(db);
    await armReplayedWindow(db);
    await armLease(db);
  } finally {
    await db.close();
  }
}

if (process.argv.includes('--mutate')) {
  console.log(`[mutants] ${MUTANTS.length}`);
  let slipped = 0;
  for (const m of MUTANTS) {
    problems.length = 0;
    console.log(`\n── MUTANT ${m.id}: ${m.what}`);
    await runDbArms(m);
    const caught = problems.some((p) => p.startsWith(m.expect + ':'));
    console.log(`[mutant] ${m.id} ${caught ? 'caught' : 'survived'}`);
    if (!caught && !process.env.HR_MUTANT_CONTROL) slipped++;
  }
  console.log('');
  if (slipped) {
    console.log(`world-tick-writer-authz --mutate: ${slipped} mutant(s) SLIPPED — the arm is decoration.`);
    process.exit(1);
  }
  console.log(`world-tick-writer-authz --mutate: all ${MUTANTS.length} mutant(s) RED at their named arm, as required.`);
  process.exit(0);
}

// ── main ────────────────────────────────────────────────────────────────────
console.log('world-tick-writer-authz: security proof arms for lane/world-tick-gather');
armOverlapMetric();
await runDbArms(null);

console.log('');
if (problems.length) {
  console.log(`world-tick-writer-authz: ${problems.length} open finding(s) — see`);
  console.log('docs/planning/SEC_WORLD_TICK_GATHER_2026-09-19.md for the verdict and the required changes.');
  process.exitCode = 1;
} else {
  console.log('world-tick-writer-authz: green — every arm of the security verdict is closed.');
}
