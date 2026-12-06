// ============================================================================
// tests/activity-seam.mjs — THE ACTIVITY INTENT REFUSES WHAT THE ENGINE CANNOT PAY.
//
// A lockout, not a display bug: if `set_activity` lets the pointer hold an id the accrual engine cannot price, the
// engine refuses the COLLECT, the refused collect refuses every later SWITCH, and the player is stuck until a STOP
// forfeits the window. So the intent answers on SHAPE, before any database statement, for everything the engine
// cannot price. Re-aimed at the one-town-work cut (09-crafting.md 4.17): the bench and gathering left, and the
// `artisan` kind kept only the Great Hearth's fuel runs. Re-aimed again when the old Inner Flame skill retired with
// those runs (lane/cloud-retire-flame-skill, 2026-12-05): no artisan id is payable, so every one is refused on shape.
//
//   S1  a `gather` declaration is refused 409 `activity_unsupported` ON SHAPE: the kind still parses, so it is
//       refused by name, never as malformed, and never reaches the rate gate
//   S2  every `artisan` id is refused 409 `unknown_activity` ON SHAPE: a cut bench row and every retired fuel run
//       (tests/_fuel-runs.mjs, the last rows the game held); CONTROL: an idle declaration is not refused on shape (it
//       reaches the database), so "refuse everything" cannot pass
//   S3  the engine's FUEL_RUNS is EMPTY: a fuel row there is a run the game retired, payable again
//   S4  a fuel run takes a count ("Burn" is a count of one), a whole number 1..100000; an unreadable count, a count on
//       anything else and any `next` are refused 400 `bad_activity` on shape (a count silently dropped burns the whole
//       stack when the player asked for one); and the count rides the statement hr_apply stores
//
// Node-only, no network. `runAll()` is imported by tests/run-smoke.mjs.
// ============================================================================

import { isMain } from './_is-main.mjs';
import { FIXTURE_FUEL_RUNS } from './_fuel-runs.mjs';

const ROOT = new URL('../', import.meta.url);
const mod = (p) => new URL(p, ROOT).href;

const problems = [];
const fail = (m) => problems.push(m);

const USER = '00000000-0000-4000-8000-000000000056';
const KEY = '00000000-0000-4000-8000-000000000001';
const NO_DB = async () => { throw new Error('reached the database: this declaration must be refused on shape'); };
/* A bench recipe the cut removed. It must be refused whatever src/data still holds. */
const CUT_BENCH_ID = 'forge_iron_platebody';

export async function runAll() {
  problems.length = 0;
  let server; let catalogue; let request;
  try {
    [server, catalogue, request] = await Promise.all([
      import(mod('supabase/functions/hr-accrue/set-activity.js')),
      import(mod('supabase/functions/hr-accrue/catalogue.js')),
      import(mod('supabase/functions/hr-accrue/request.js')),
    ]);
  } catch (e) {
    fail('the activity seam could not be loaded, so NOTHING below ran: ' + (e && e.message));
    return problems;
  }
  const set = (activity, exec = NO_DB) => server.runSetActivity({ exec, user: USER, slot: 0, intentId: KEY, activity });

  /* ── S1 — gather is refused by name, on shape. */
  {
    const r = await set({ kind: 'gather', id: 'normal_tree' }).catch((e) => ({ status: 0, body: { error: String(e.message) } }));
    if (r.status !== 409 || !r.body || r.body.error !== 'activity_unsupported') {
      fail(`S1: set_activity answered ${r.status} ${JSON.stringify(r.body)} for a gather declaration. It must be 409 `
        + 'activity_unsupported on shape, or a gather pointer the engine cannot price can be set.');
    }
  }

  /* ── S2 — every artisan id is refused on shape: a cut bench row and every retired fuel run. */
  const fuelIds = Object.keys(catalogue.FUEL_RUNS);
  const retired = Object.keys(FIXTURE_FUEL_RUNS);
  if (!retired.length) fail('S2: the fixture holds no retired fuel run, so S2 compared nothing.');
  for (const id of [CUT_BENCH_ID, ...retired]) {
    const r = await set({ kind: 'artisan', id }).catch((e) => ({ status: 0, body: { error: String(e.message) } }));
    if (r.status !== 409 || !r.body || r.body.error !== 'unknown_activity') {
      fail(`S2: set_activity answered ${r.status} ${JSON.stringify(r.body)} for the artisan id '${id}'. It must be `
        + '409 unknown_activity on shape, or the pointer holds a run the engine refuses (the switch lockout).');
    }
  }
  /* CONTROL: an idle declaration is NOT refused on shape (it reaches the database). */
  {
    let reached = false;
    await set({ kind: 'idle', id: null }, async () => { reached = true; throw new Error('stop here'); }).catch(() => null);
    if (!reached) fail('S2 CONTROL: an idle declaration was refused on shape: "refuse everything" would pass S2.');
  }

  /* ── S3 — the engine prices no fuel run. */
  if (fuelIds.length) {
    fail(`S3: FUEL_RUNS holds [${fuelIds.join(', ')}], but the fuel runs retired with the old Inner Flame skill: each is payable again.`);
  }

  /* ── S4 — a fuel run takes a count; nothing takes a next. */
  const fuelId = retired[0] || 'fuel_bones';
  const tries = [
    ...[null, 0, -1, 1.5, 100001].map((count) => ({ kind: 'artisan', id: fuelId, count })),
    { kind: 'idle', id: null, count: 1 }, { kind: 'artisan', id: fuelId, next: 'wait' },
    { kind: 'artisan', id: fuelId, count: 1, next: 'wait' },
  ];
  for (const raw of tries) {
    /* Through the parser the shell runs: what reaches the intent is request.js's reading of the body. */
    const r = await set(request.parseIntent({ verb: 'set_activity', activity: raw }).activity).catch((e) => ({ status: 0, body: { error: String(e.message) } }));
    if (r.status !== 400 || !r.body || r.body.error !== 'bad_activity') {
      fail(`S4: set_activity answered ${r.status} ${JSON.stringify(r.body)} for ${JSON.stringify(raw)}. It must be 400 bad_activity `
        + 'on shape: a count silently dropped burns the whole stack.');
    }
  }
  for (const count of [1, 100000]) {
    const read = request.parseIntent({ verb: 'set_activity', activity: { kind: 'artisan', id: fuelId, count } }).activity;
    const r = await set(read).catch(() => ({ status: 0, body: { error: 'database' } }));
    if (read.count !== count || (r.status === 400 && r.body && r.body.error === 'bad_activity')) {
      fail(`S4: a count of ${count} on an artisan id was refused as malformed (read ${JSON.stringify(read)}, ${r.status} ${JSON.stringify(r.body)}): "Burn" is a count of one.`);
    }
    const d = server.activityDelta('artisan', fuelId, null, count);
    if (d.activity.count !== count) fail(`S4: the statement for a run of ${count} carries ${JSON.stringify(d.activity)}: hr_apply keeps no count and the run burns the stack.`);
  }
  if ('count' in server.activityDelta('artisan', fuelId, null, undefined).activity || 'count' in server.activityDelta('idle', null, null, 1).activity) {
    fail('S4: a statement with no count, or an idle, carries one.');
  }
  return problems;
}

if (isMain(import.meta.url)) {
  const found = await runAll();
  if (found.length) {
    for (const p of found) console.error('FAIL: ' + p + '\n');
    console.error(`activity-seam: ${found.length} problem(s)`);
    process.exit(1);
  }
  console.log('activity-seam: OK (S1, S2, S3, S4)');
}
