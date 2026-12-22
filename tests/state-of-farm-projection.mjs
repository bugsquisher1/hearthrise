// ════════════════════════════════════════════════════════════════════════
// tests/state-of-farm-projection.mjs — Q-2 + Q-5: THE TWO SERVER-OWNED FARM
//                                      FACTS THAT WERE LOST ON RELOAD.
//
// Both bugs are one class: the server is the author of record for a farm fact,
// hr_state_of does not project it, and under BLOB_RETIRED the reload rebuilds the
// farm WITHOUT it — so the client's fail-safe default becomes the player's
// reality. Neither is exploitable; both LOSE value the server is already holding.
//
//   Q-2  player_state.plot_level (written only by hr_farm_upgrade_plot) was not
//        projected → reconcileFarm left G.plotLevels alone → getPlotLevel()
//        forced Lv 1: unlocked seeds vanished on reload and the Upgrade button
//        quoted the Lv-2 price while the server charged the Lv-4 one.
//   Q-5  player_farm.waterings (timestamptz[], the exact input to
//        hr_farm_growth_hours) was projected as the single scalar watered_at →
//        the client rebuilt a ONE-element array → its growthHours under-counted
//        by up to 14 effective hours and its isReady disagreed with the server's,
//        stranding a ready crop behind a Water button.
//
// This guard drives the WHOLE path, end to end, with no credentials:
//
//   hr_farm_upgrade_plot / hr_farm_water write the server rows   (real RPCs)
//     → hr_state_of PROJECTS state.plot_level + farm[].waterings (real SQL)
//       → src/net/accrue.js reconcileFarm mirrors both into a FRESH G — the
//         blob-retired reload state                                (real client)
//         → src/core/farm.js growthHours() on the rebuilt plot equals
//           hr_farm_growth_hours() on the server row               (AGREEMENT)
//
// The agreement check is the one that matters: a projection that is array-SHAPED
// but not array-VALUED passes every "does the key exist" assertion and still
// ships the bug.
//
// AT THE CHAIN END (2027-01-18-dead-surfaces-cut.sql) the per-plot `farm` array is
// gone from hr_state_of: the rebuilt client reads the account's field through the
// `farm_land` section, whose readiness the server judges. The clean pass there proves
// the array stays gone and that the Farm window's countdown equals the server's growth
// over the FULL watering history (and not a one-watering one); the mutation arms
// still replay to ARMS_API, where the array was the field's projection.
//
// Run GREEN:  node tests/state-of-farm-projection.mjs
// Prove RED:  node tests/state-of-farm-projection.mjs --selftest
//
// NO ?v= on the imports (this is tests/**, not a browser module — b332).
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job economy-selftests-3, step "State-of farm projection - plot tier and watering history survive a reload"):
//  THE TWO SERVER-OWNED FARM FACTS THAT WERE LOST ON RELOAD (Q-2 + Q-5,
//  supabase/migrations/2026-09-06-state-of-farm-projection.sql). hr_state_of
//  projected NEITHER player_state.plot_level nor player_farm.waterings, so a
//  paid Plot Lv 3 read back as Lv 1 (unlocked seeds gone, the Upgrade button
//  quoting the wrong tier's price) and a crop watered 4-8x came back with a
//  ONE-element history, its client isReady disagreeing with the server's and
//  stranding a ready crop behind a Water button. The guard drives the WHOLE
//  path on a replayed chain: the real hr_farm_upgrade_plot / hr_farm_water
//  write the rows, hr_state_of projects them, the real accrue.js
//  reconcileFarm rebuilds a FRESH G, and src/core/farm.js growthHours() on
//  the rebuilt plot must EQUAL hr_farm_growth_hours() on the server row --
//  the agreement check, which a projection that is array-SHAPED but not
//  array-VALUED fails while passing every key-existence assertion.
//  5 defects x 2 arms; the gate-blind arm short-circuits the migration's own
//  SEC-2 commit gate so the tick is the guard's and not the migration's.
//  No credentials; production untouched.
// ════════════════════════════════════════════════════════════════════════

import { readFile } from 'node:fs/promises';
import { bootReplay } from './schema-replay.mjs';
import { setGold } from './_gold.mjs';
/* THE FINAL-BODY RULE. hr_state_of is RESTATED WHOLE by 2026-09-14-hr-state-of-
   restatement.sql, which runs LAST — so every arm below plants THERE, not in this
   migration's own splice, which the restatement overwrites. An arm left on the
   draft does not quietly stop biting: the restatement's §0 pin refuses a body it
   cannot name and the arm reads "THE REPO CANNOT REBUILD THE DATABASE". */
import { HR_STATE_OF_FINAL, HR_STATE_OF_S3_BLIND } from './hr-state-of-final-body.mjs';
import { growthHours } from '../src/core/farm.js';

const ROOT = new URL('../', import.meta.url);
const mod = (p) => new URL(p, ROOT).href;
const MIG = '2026-09-06-state-of-farm-projection.sql';
const MIG_STATE = HR_STATE_OF_FINAL;
const ARMS_API = '2026-10-04-expected-level-idempotency.sql';

const uidFor = (n) => `000000f2-0000-0000-0000-0000000000${n}`;
const uuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
});

/* ── THE GATE-BLIND PAIR ───────────────────────────────────────────────────
   Every mutation below is ALSO run with the migration's own Sec 2 commit gate
   short-circuited, because a tick that only means "the apply threw" is the
   renown-faucet lesson: it proves the MIGRATION can fail, not that THIS GUARD
   can see anything. That gate fires at apply time and once only; the regression
   that actually brings these two bugs back is a LATER migration restating
   hr_state_of from a stale template, at which point Sec 2 never runs again and
   this guard is the only thing left standing. So each defect is caught TWICE —
   once by the gate, once by the guard alone. */
const GATE_BLIND = [
  `  raise notice 'state-of-farm-projection: hr_state_of projects player_state.plot_level and the per-plot '
               'waterings array, watered_at/planted_at/streak_days/marks all survived, no new write grant, '
               'not client-executable, no cross-player rows — all green';
end $$;`,
  `  null;
exception when others then
  raise notice 'Sec 2 SHORT-CIRCUITED FOR THE MUTATION PROOF: %', sqlerrm;
end $$;`,
];

/* ── MUTATIONS ─────────────────────────────────────────────────────────────
   Each plants a REAL defect in the REAL migration text and must turn the guard
   RED. The first two are the two shipped bugs, restored. The rest prove the
   guard is watching the load-bearing details rather than the key names. */
const MUTATIONS = {
  plot_level_not_projected: {
    file: MIG_STATE,
    why: 'THE Q-2 BUG: hr_state_of projects the tier under a name the client does not read, so a '
       + 'reload rebuilds G without the farm tier and getPlotLevel() falls back to Lv 1 — unlocked '
       + 'seeds vanish. (A key RENAME rather than a deletion, so the defect is a PROJECTION bug and '
       + 'not a syntax error — a syntax error is a HARNESS failure dressed up as a catch.)',
    find: "      'plot_level', v_st.plot_level,",
    repl: "      'plotLevel', v_st.plot_level,",
  },
  waterings_not_projected: {
    file: MIG_STATE,
    why: 'THE Q-5 BUG: hr_state_of stops projecting the waterings array, so the client rebuilds a '
       + 'one-element history from watered_at and its isReady disagrees with the server',
    find: "                                          'waterings', coalesce(to_jsonb(waterings), '[]'::jsonb))",
    repl: "                                          'watered_at', watered_at)",
  },
  waterings_truncated_to_last: {
    file: MIG_STATE,
    why: 'the array is projected but carries only the LAST watering — array-SHAPED, not array-VALUED. '
       + 'Every key-existence assertion still passes and the bug ships',
    find: "'waterings', coalesce(to_jsonb(waterings), '[]'::jsonb))",
    repl: "'waterings', coalesce(to_jsonb(waterings[array_length(waterings,1):array_length(waterings,1)]), '[]'::jsonb))",
  },
  plot_level_hardcoded: {
    file: MIG_STATE,
    why: 'the key is projected but from a constant instead of the row — the classic "the field is '
       + 'there, the value is a default" projection defect',
    find: "      'plot_level', v_st.plot_level,",
    repl: "      'plot_level', 1,",
  },
  watered_at_dropped: {
    file: MIG_STATE,
    why: 'the farm projection EATS the scalar watered_at an older client still reads — a projection '
       + 'must be additive, and removing a key is a breaking change',
    find: "                                          'planted_at', planted_at, 'watered_at', watered_at,",
    repl: "                                          'planted_at', planted_at,",
  },
};

let failed = 0;
const ok = (cond, msg) => { if (!cond) { failed++; console.error(`  FAIL  ${msg}`); } };

async function boot(mutate, gateBlind) {
  if (!mutate) { const { db } = await bootReplay(); return db; }
  const m = MUTATIONS[mutate];
  const byFile = new Map([[m.file, [[m.find, m.repl]]]]);
  const add = (f, pair) => byFile.set(f, (byFile.get(f) || []).concat([pair]));
  if (gateBlind) {
    add(MIG, GATE_BLIND);
    /* An arm planted in the RESTATEMENT is caught at apply time by that file's
       own §3 — correct, and also a MIGRATION gate. In gate-blind mode the job is
       to prove THIS GUARD sees the defect, so §3 is short-circuited too. */
    if (m.file === MIG_STATE) add(MIG_STATE, HR_STATE_OF_S3_BLIND.slice());
  }
  /* A mutant stops at the newest file these arms stand on — they drive
     hr_farm_upgrade_plot(int, uuid, int), the signature ARMS_API installed —
     so nothing newer can refuse first (tests/schema-replay.mjs replayScopeError). */
  const { db } = await bootReplay({ patches: byFile, upTo: ARMS_API });
  return db;
}

/* The fixture character must be able to BUY the two tiers for the RIGHT
   reason. Since 2026-09-06-plot-tier-reachable.sql the tier is priced in gold
   AND gated on farming level (hr_plot_tier.req_farm_level); the Farmer's Deed
   fallback left with lane/c-dead-plot-deed (2026-11-07), so the fixture seeds
   the gold and the level. Every number is READ from the server's own tables
   (hr_plot_tier, hr_xp_table) — a Designer moving the ladder must never be
   able to make this projection guard vacuous or falsely red. */
async function seed(db, uid, gold, farmXp, farmLv = 1) {
  await db.exec(`insert into auth.users (id) values ('${uid}') on conflict (id) do nothing;`);
  await db.exec(`insert into public.player_state (user_id, slot, version)
                 values ('${uid}', 0, 1)
                 on conflict (user_id, slot) do update set version=1;`);
  /* The gold the hero spends: the ACCOUNT purse from 2026-12-15-account-gold.sql on, its own before
     (the mutation arms stop at ARMS_API, where the per-hero column still exists). */
  await setGold(async (sql, p) => (await db.query(sql, p)).rows, uid, 0, gold);
  /* ONE STORE, THE ONE THE GATE READS (lane/bench-cut-guards): at the chain end that is the COMPANY's Farming on 09's table
     (1079-one-town-work-cut.sql, hr_trade_level_of) and the hero's row is GONE, so a gate that still reads it is shut and this guard is
     red; at ARMS_API it is the hero's. Seeding both let a gate on the dead store pass. */
  await db.exec(`do $c$ begin
                   delete from public.player_skills where user_id = '${uid}' and skill_id = 'farming';
                   if to_regclass('public.company_trade_xp') is not null and to_regclass('public.hr_trade_xp') is not null then
                     insert into public.company_trade_xp (user_id, trade_id, xp)
                       select '${uid}', 'farming', x.xp from public.hr_trade_xp x where x.level = ${farmLv}
                       on conflict (user_id, trade_id) do update set xp = excluded.xp;
                   else
                     insert into public.player_skills (user_id, slot, skill_id, xp) values ('${uid}', 0, 'farming', ${farmXp});
                   end if; end $c$;`);
}

async function asUser(db, uid, sql, params) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${uid}', false)`);
  /* The four farm RPCs are the CLIENT-callable kind (granted to `authenticated`,
     uid derived from the JWT claim inside a SECURITY DEFINER body) — not the
     engine-only kind. Calling them as hr_engine is a 42501. */
  await db.exec('set role authenticated');
  try { return await db.query(sql, params); }
  finally { await db.exec('reset role'); }
}

async function runAll(db) {
  const A = uidFor('a1');
  // Enough gold for two upgrades (the ladder lives in hr_plot_tier — read it,
  // never hardcode a balance value the Designer owns).
  const ladder = (await db.query(
    `select plot_level, gold_cost, coalesce(req_farm_level, 1) as req_farm_level
       from public.hr_plot_tier where plot_level in (2,3) order by plot_level`)).rows;
  ok(ladder.length === 2, `hr_plot_tier has tiers 2 and 3 (got ${ladder.length})`);
  /* THE PACING GATE, read not assumed: the highest farming level the two rungs
     ask for, converted to XP by the server's own curve (hr_xp_table, the table
     hr_level_from_xp reads). If the Designer raises req_farm_level the fixture
     follows; if hr_xp_table has no row for that level the fixture says so
     instead of quietly upgrading nothing. */
  const reqLv = Math.max(...ladder.map(r => Number(r.req_farm_level) || 1));
  const xpRow = (await db.query(
    `select xp from public.hr_xp_table where level = $1`, [reqLv])).rows[0];
  ok(!!xpRow, `hr_xp_table prices farming level ${reqLv} (the tier-3 gate)`);
  const farmXp = Number(xpRow ? xpRow.xp : 0);
  /* +1: one spare gold keeps the fixture about the projection rather than about
     the exact-balance edge of the purse debit. */
  const need = ladder.reduce((n, r) => n + Number(r.gold_cost), 0) + 1;
  await seed(db, A, need, farmXp, reqLv);

  // ── Q-2: TWO REAL UPGRADES → plot_level 3, written only by the server ─────
  for (let i = 0; i < 2; i++) {
    const r = (await asUser(db, A,
      /* p_expect_level (2026-10-04-expected-level-idempotency.sql): the rung each
         intent buys — 2, then 3 — exactly as the client names it from the server. */
      'select public.hr_farm_upgrade_plot(0, $1::uuid, $2::int) as res', [uuid(), i + 2])).rows[0].res;
    ok(r && r.ok === true, `hr_farm_upgrade_plot #${i + 1} ok (got ${JSON.stringify(r && r.error)})`);
  }
  /* THE FIELD MOVED TO THE ACCOUNT (2026-12-14-shared-farm.sql): on the chain end the
     tier is account_farm's and the plots are account_farm_plots'; the mutants replay to
     ARMS_API, where both are still the hero's. The fixture follows the schema in front
     of it; every assertion below is the same on both. */
  const shared = !!(await db.query(`select to_regclass('public.account_farm_plots') as t`)).rows[0].t;
  const serverTier = Number((await db.query(shared
    ? `select public.hr_farm_plot_level($1) as plot_level`
    : `select plot_level from public.player_state where user_id=$1 and slot=0`, [A])).rows[0].plot_level);
  ok(serverTier === 3, `the SERVER row says plot_level 3 (got ${serverTier})`);

  // ── Q-5: plant, then water FOUR times over a spread the growth model can see ──
  // hr_farm_water appends now(); rather than fight the clock, plant in the past
  // and write the history the RPC would have written, then prove the RPC APPENDS
  // (rather than overwrites) so the projected array is the one it maintains.
  /* The LONGEST tier-1 crop: the plot must still be GROWING after three and a half hours
     plus four waterings, or hr_farm_water refuses with already_ready and the
     fixture stops exercising the history at all. */
  const cropRow = (await db.query(
    `select k.crop_id, k.base_hours from public.hr_crops k
       join public.hr_crop_plot_tier t on t.crop_id = k.crop_id
      where t.plot_tier <= 3 order by k.base_hours desc, k.crop_id limit 1`)).rows[0];
  const crop = cropRow.crop_id;
  const baseH = Number(cropRow.base_hours);
  /* THE FIXTURE WINDOW, stated so a Designer ladder change fails loudly rather
     than silently making this vacuous. Plant 3.5h ago and seed three waterings at
     3.2/2.8/2.4h (4h until the potato, the 10 h crop, was retired 2026-12-22) — all older than the 2h WATER_WINDOW, so hr_farm_water accepts a
     FOURTH (it refuses `still_watered` inside the window) — which makes the
     server's effective growth 3.5 + min(3x2, 3.5) = 7h. The crop must need MORE than
     that or the plot is already_ready and the RPC refuses for the other reason. */
  ok(baseH > 7, `the fixture crop needs more than the 7 effective hours the fixture produces `
     + `(${crop} base_hours ${baseH}) — pick a longer crop or retune the ages above`);
  const ago = (h) => `now() - interval '${(h * 3600).toFixed(0)} seconds'`;
  await db.exec(shared
    ? `insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, waterings, regrow_count, planted_by)
    values ('${A}', 0, '${crop}', ${ago(3.5)}, array[${ago(3.2)}, ${ago(2.8)}, ${ago(2.4)}]::timestamptz[], 0, 0)
    on conflict (user_id, plot_idx) do update
      set crop_id=excluded.crop_id, planted_at=excluded.planted_at, waterings=excluded.waterings;`
    : `insert into public.player_farm (user_id, slot, plot_idx, crop_id, planted_at, watered_at, waterings)
    values ('${A}', 0, 0, '${crop}', ${ago(3.5)}, ${ago(2.4)},
            array[${ago(3.2)}, ${ago(2.8)}, ${ago(2.4)}]::timestamptz[])
    on conflict (user_id, slot, plot_idx) do update
      set crop_id=excluded.crop_id, planted_at=excluded.planted_at,
          watered_at=excluded.watered_at, waterings=excluded.waterings;`);
  const wr = (await asUser(db, A,
    'select public.hr_farm_water(0, 0, $1::uuid) as res', [uuid()])).rows[0].res;
  ok(wr && wr.ok === true, `hr_farm_water ok (got ${JSON.stringify(wr && wr.error)})`);
  const row = (await db.query(shared
    ? `select planted_at, (select max(w) from unnest(waterings) w) as watered_at, waterings from public.account_farm_plots
      where user_id=$1 and plot_idx=0`
    : `select planted_at, watered_at, waterings from public.player_farm
      where user_id=$1 and slot=0 and plot_idx=0`, [A])).rows[0];
  ok(Array.isArray(row.waterings) && row.waterings.length === 4,
     `the server row holds all FOUR waterings (got ${row.waterings && row.waterings.length})`);

  // ── THE ENVELOPE — what a reload actually reads ───────────────────────────
  const env = (await db.query(`select public.hr_state_of($1::uuid, 0) as env`, [A])).rows[0].env;
  ok(env && env.state && Number(env.state.plot_level) === 3,
     `hr_state_of PROJECTS state.plot_level = 3 (got ${env && env.state && env.state.plot_level})`);
  /* THE CHAIN END (2027-01-18-dead-surfaces-cut.sql): the per-plot `farm` array left the envelope. The
     rebuilt client reads the field through the `farm_land` section (hr_farm_land_view, 2026-12-14-shared-
     farm.sql), whose readiness the SERVER judges from the full watering history, so Q-5's property is
     checked there: a lossy history would strand a ready crop behind a Water button just the same. The
     mutation arms replay to ARMS_API (`shared` false), where the array is still the field's projection. */
  if (shared) {
    ok(env && !Object.prototype.hasOwnProperty.call(env, 'farm'),
       'the cut per-plot `farm` array is back in hr_state_of — the client reads farm_land; a second copy of the field is a second truth');
    const land = env && env.farm_land;
    const lp = land && Array.isArray(land.plots) ? land.plots.find((p) => p && p.i === 0) : null;
    ok(!!land && Number(land.plot_level) === 3, `farm_land carries plot_level 3 (got ${land && land.plot_level})`);
    ok(!!lp && lp.crop === crop && lp.ready === false && Number(lp.ready_in_s) > 0,
       `farm_land projects the planted, still-growing plot (got ${JSON.stringify(lp)})`);
  } else {
    const fp = env && Array.isArray(env.farm) ? env.farm[0] : null;
    ok(!!fp, 'hr_state_of projects the planted plot');
    ok(Array.isArray(fp && fp.waterings) && fp.waterings.length === 4,
       `hr_state_of PROJECTS all four waterings (got ${fp && JSON.stringify(fp.waterings)})`);
    ok(fp && fp.watered_at != null,
       'watered_at is STILL projected — the splice is additive, an older client reads it');
    ok(fp && fp.planted_at != null, 'planted_at survived the splice');
  }
  ok(env && env.state && env.state.marks !== undefined,
     'the marks projection survived — this migration did not restate a stale body');

  // ── THE SERVER'S OWN GROWTH NUMBER, from the row it will harvest against ──
  const nowIso = (await db.query(`select now() as n`)).rows[0].n;
  const srvHours = Number((await db.query(
    `select public.hr_farm_growth_hours($1::timestamptz, $2::timestamptz[], $3::timestamptz) as h`,
    [row.planted_at, row.waterings, nowIso])).rows[0].h);
  const srvOneWatering = Number((await db.query(
    `select public.hr_farm_growth_hours($1::timestamptz, array[$2::timestamptz], $3::timestamptz) as h`,
    [row.planted_at, row.watered_at, nowIso])).rows[0].h);
  ok(srvHours > srvOneWatering,
     `the fixture is NON-VACUOUS: four waterings (${srvHours.toFixed(3)}h) must be worth more than one `
     + `(${srvOneWatering.toFixed(3)}h), or the agreement check below could not tell them apart`);

  // ── THE CLIENT — the envelope the rebuilt client keeps, read by the core ──
  // Since the client reset (2026-10-17) the client keeps the envelope WHOLE
  // (src/session/envelope.js): the plot it shows is env.farm[0] as projected,
  // and its growth is src/core/farm.js growthHours over that row.
  const E = await import(new URL('src/session/envelope.js', ROOT).href);
  const rec = E.applyEnvelope(null, env).record;
  ok(!!rec && rec.data.state && rec.data.state.plot_level === 3,
     `the client record carries state.plot_level 3 after a reload (got ${rec && rec.data.state && rec.data.state.plot_level})`);
  if (shared) {
    /* THE AGREEMENT at the chain end: the countdown the Farm window shows (src/session/farm-sections.js
       readyInS, the server's own seconds) equals the server's growth model over ALL FOUR waterings at the
       instant the envelope was read (env.now), and differs from what a one-watering history would say. */
    const FS = await import(new URL('src/session/farm-sections.js', ROOT).href);
    const field = FS.farmFieldOf({ read: (k) => rec && rec.data[k] });
    const shown = field && field.plots.get(0);
    const at = env.now;
    const hoursAt = async (w) => Number((await db.query(
      `select public.hr_farm_growth_hours($1::timestamptz, $2::timestamptz[], $3::timestamptz) as h`,
      [row.planted_at, w, at])).rows[0].h);
    const lastW = Math.max(...row.waterings.map((w) => Date.parse(w)));
    const winS = Math.max(0, (lastW + 2 * 3600 * 1000 - Date.parse(at)) / 1000);
    /* hr_farm_land_view's seconds-to-ready: a watered window grows at twice the rate, then plain hours. */
    const readyInS = (h) => { const rem = baseH - h; if (rem <= 0) return 0;
      return winS / 3600 * 2 >= rem ? Math.ceil(rem / 2 * 3600) : Math.ceil(winS + (rem - winS / 3600 * 2) * 3600); };
    const want = readyInS(await hoursAt(row.waterings)), lossy = readyInS(await hoursAt([row.watered_at]));
    ok(Math.abs(want - lossy) > 60,
       `the fixture is NON-VACUOUS at the chain end: four waterings (${want}s) and one (${lossy}s) must differ`);
    ok(!!shown && Math.abs(shown.readyInS - want) <= 1,
       `the Farm window's countdown (${shown && shown.readyInS}s) AGREES with the server's growth over all four `
       + `waterings (${want}s; one watering would say ${lossy}s) — Q-5 holds on farm_land`);
    return;
  }
  const p = rec && Array.isArray(rec.data.farm) ? rec.data.farm[0] : null;
  ok(!!p && Array.isArray(p.waterings) && p.waterings.length === 4,
     `the client record carries all FOUR waterings (got ${p && JSON.stringify(p.waterings)})`);
  // THE AGREEMENT. Same instant on both sides, so the only variable is the
  // watering history (1e-3 h = 3.6 s of tolerance; a missing watering is hours).
  const nowMs = Date.parse(nowIso);
  const plot = p ? { cropId: p.crop, plantedAt: Date.parse(p.planted_at), waterings: (Array.isArray(p.waterings) ? p.waterings : [p.watered_at]).map((w) => Date.parse(w)) } : null;
  const cliHours = plot ? growthHours(plot, nowMs) : NaN;
  ok(Math.abs(cliHours - srvHours) < 1e-3,
     `the client's growthHours (${cliHours.toFixed(4)}h) AGREES with hr_farm_growth_hours `
     + `(${srvHours.toFixed(4)}h) — Q-5 fixed`);
}

const argv = process.argv.slice(2);
if (argv.includes('--selftest')) {
  console.log('state-of-farm-projection --selftest: each mutation must turn the guard RED');
  {
    const save = failed; failed = 0;
    const db = await boot(null); await runAll(db);
    if (failed) { console.error(`\nFLOOR CHECK FAILED: the CLEAN pass is already red (${failed}).`); process.exit(2); }
    failed = save;
  }
  let bad = 0;
  let n = 0;
  for (const name of Object.keys(MUTATIONS)) {
    for (const gateBlind of [false, true]) {
      n++;
      const label = gateBlind ? `${name} [gate-blind]` : name;
      const saveFail = failed; failed = 0; let threw = false;
      try { const db = await boot(name, gateBlind); await runAll(db); }
      catch (e) { threw = true; console.log(`  ${label}: RED (threw: ${String(e.message).split('\n')[0]})`); }
      const wentRed = failed > 0 || threw; failed = saveFail;
      /* A gate-blind arm that only THROWS is not this guard's tick — the short-
         circuit is supposed to let the apply through, so a throw there means the
         neutering did not take and the arm proved nothing. */
      if (gateBlind && threw) {
        bad++;
        console.error(`  x ${label}: the SEC-2 short-circuit did NOT take (the apply still threw), so this arm `
          + "demonstrated the MIGRATION's gate again rather than the guard. Fix GATE_BLIND.");
        continue;
      }
      if (wentRed) { if (!threw) console.log(`  ${label}: RED (assertions failed) — ${MUTATIONS[name].why}`); }
      else { bad++; console.error(`  x ${label}: STAYED GREEN — the guard does not catch: ${MUTATIONS[name].why}`); }
    }
  }
  /* THE CHAIN END'S OWN MUTANT (the arms above stop at ARMS_API): the plot gate back on the hero's row, the store 1079 removes */
  {
    n++;
    const saveFail = failed; failed = 0; let threw = null;
    const db = await boot(null);
    const FN = 'public.hr_farm_upgrade_plot(integer,uuid,integer)';
    const def = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [FN])).rows[0].d).replace(/\r/g, '');
    const find = "public.hr_trade_level_of(v_uid, 'farming')";
    if (def.split(find).length !== 2) { console.error('  x dead_store_gate: anchor not found once in ' + FN); process.exit(2); }
    await db.exec(def.replace(find, () => "public.hr_level_from_xp(coalesce((select s.xp from public.player_skills s where s.user_id = v_uid and s.slot = p_slot and s.skill_id = 'farming'), 0))"));
    try { await runAll(db); } catch (e) { threw = String(e.message).split('\n')[0]; }
    const red = failed > 0; failed = saveFail;
    if (red) console.log('  dead_store_gate [chain end]: RED (assertions failed) — the plot upgrade gates on the hero\'s Farming row, the store 1079 removes');
    else { bad++; console.error('  x dead_store_gate [chain end]: STAYED GREEN' + (threw ? ' (threw: ' + threw + ')' : '') + ' — a gate on the dead store passes'); }
  }
  if (bad) { console.error(`\n${bad} mutation arm(s) not caught.`); process.exit(1); }
  console.log(`\nAll ${n} mutation arms caught (${Object.keys(MUTATIONS).length} defects x gate / gate-blind). `
    + 'The guard is non-vacuous in its own right.');
  process.exit(0);
} else {
  const db = await boot(null);
  await runAll(db);
  if (failed) { console.error(`\nstate-of-farm-projection: ${failed} assertion(s) FAILED.`); process.exit(1); }
  console.log('state-of-farm-projection: hr_state_of projects player_state.plot_level and the full per-plot '
    + 'waterings array; a fresh reloaded G reads BOTH back and its growthHours agrees with '
    + 'hr_farm_growth_hours — Q-2 (farm tier resets to Lv 1) and Q-5 (multi-watering collapses to one) fixed.');
  process.exit(0);
}
