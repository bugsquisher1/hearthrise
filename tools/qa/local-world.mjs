#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/local-world.mjs — PLAY THE REAL GAME WITH NO PRODUCTION AND NO SECRETS.
//
// The real play.html + src/ on 127.0.0.1. Behind it: the replayed migration chain (PGlite,
// tests/schema-replay.mjs), OPENED by applying 2027-02-10-playtest-open.sql inside this database only;
// the real hr-accrue handler (index.ts, type-stripped by Node 24, PGlite behind a postgres.js shim);
// a small GoTrue shim (sign-up from the real screen, real ES256 tokens the real jwt.js verifies).
//
//   node tools/qa/local-world.mjs smoke [--shots DIR] [--viewport 1280x720] [--touch]
//        fresh account -> hero -> Mill Cellar -> skip until it ends itself at Level 5 (outgrown) -> its end card (the four at Level 5) -> Go on alone (into town while a coach card waits, then Hunts) -> a 2nd hunt there,
//        skipped 5 + 10 min past the 1st (it fights and earns in the skip) -> leave -> summary -> bag -> reload -> a town wait. Exit 0 green, 1 red, 2 harness, 3 refused.
//        A machine's first run replays the whole chain (75 s on the dev PC 2026-11-19); after that tests/pglite-template.mjs restores the longest cached prefix, shared by every worktree, so this is a
//        manual tool, not a CI guard. HR_LOCAL_WORLD_TRACE=1 logs every call over 500 ms. HR_CHROME picks the browser (tests/_chrome.mjs).
//   node tools/qa/local-world.mjs serve [--port 8787] [--no-tick]    a world for any browser: http://127.0.0.1:8787/play.html
//   smoke and serve take --site DIR: the client's files come from DIR (the Pages artifact, `node tools/build-site.mjs` -> _site), and a file
//        the page asks for that DIR lacks is a 404 the smoke counts. The engine and the chain stay the repository's. Without it the
//        repository's modules and pages are served stamped as the site build stamps them (tools/lib/version-stamp.mjs).
//   node tools/qa/local-world.mjs skip 30 [--port 8787]              skip 30 minutes in a world that is serving
//   node tools/qa/local-world.mjs wait 480 [--port 8787]             8 hours pass for everyone: hunts, and town too
//   node tools/qa/local-world.mjs wait 480 --away [--port 8787]      the same, for a player who CLOSED the page: the "While you were away" stamp moves too
//   node tools/qa/local-world.mjs skip --days 1 [--port 8787]         A DAY SKIP: the server's clock moves a day on, every UTC day key with it (below)
//   node tools/qa/local-world.mjs --selftest                         the production refusal, the skip's mover and the server clock, planted
//
//   import { openWorld } from './tools/qa/local-world.mjs';
//   const world = await openWorld();                     // { url, db, skip, wait, days, now, tick, play, close }; one world per process
//   openWorld({ liveCalendar: true })                    // the live events on the wall clock, as serve and smoke play them (default: the guards' quiet calendar)
//   openWorld({ tokenTtlS: 120 })                        // sign-ins run out after that many seconds (production: an hour) and a push topic is closed when its token does
//   openWorld({ dayTurns: true })                        // waits TURN THE DAY at each UTC midnight they cross (world.turnDay below): a long bot run's day caps reset
//   const p = await world.play({ account: 'marlow', viewport: { width: 1440, height: 900 }, touch: false, shots: 'art/review/x', scale: 1.25 });
//   play({ engine: 'webkit', device: devices['iPhone 15 landscape'] }) is another browser engine on a device of Playwright's list (tools/qa/safari-walk.mjs).
//   play({ touch: true }) is a phone or a tablet whose player went back to the Classic screens; with fresh: true, or a device, it draws what a new player's does.
//   play({ locale: 'pt-BR' }) is a browser set to that language: the page opens in it (src/platform/language.js).
//   await p.createHero('Marlow');  await p.enterHunt('mill_cellar');  await world.skip(30);  await world.wait(480);  await world.wait(480, { away: true });
//   await world.days(1);  world.now();                   // a day skip (0 < n <= 31, fractions too); the server's clock, ms (tests/day-skip-world.mjs)
//   await p.shot('after');  p.text();  p.errors;  p.offsite;  p.page /* raw Playwright */;  await p.reload();  await world.close();
//   await world.cron('hr-account-purge');                // run a scheduled job's own command (the pg_cron shim runs nothing by itself)
//   The closed game: before world.play, await world.db.query("update public.hr_flags set enabled = true where key = 'closed_mode'"): a new account lands on the
//   closed notice ([data-closed-notice]); insert its id into public.hr_access_allowlist (user_id, note) to admit it.
//
// A TIME SKIP compresses waiting and fakes no result: every open hunt's clocks AND every epoch value in its
// world JSON move back together (a hero idles if only one moves), then the real engine settles the window the
// way the world tick does, through the signed tick request. Every ENDED session's clocks move back with it, so history
// keeps its order (the newest session by entered_at is still the newest: the analyzer, the summary and the coach read
// it that way). A WAIT is a skip in which town time passes too: a hero not hunting rests (stamina_at), the shared land's
// crops grow (planted_at, waterings), a fuel run burns on (active_since, accrued_to) and a job works on (trade_jobs' own clocks), and every rate window
// (hr_rate_counters.window_start) is that much older. Only waiting moves, never a result.
// A skip moves the hunt back rather than the clock on, so the browser's last-seen stamp (residue `awaySeen`, away-recap.js) would read
// the real seconds that passed: "While you were away (10 min)" after 200 min (panel 2026-11-01). `away: true` moves the stamp with it, as a
// real absence does; use it with the page closed, since an open tab renews the stamp and was never away.
// An OPEN page holds its own copy of the Hunt Reports it keeps, on the old clock: reload it after a skip or a wait before reading a report of two hunts on one ground.
// Only this process's in-memory database moves.
//
// A DAY SKIP (world.days(n), `skip --days N`; audit 2026-11-29b H-1) is the other way to pass time: the CLOCK moves and no row does.
// A skip or a wait leaves now() on today, so it never crosses a UTC day key: every day cap, daily pay and reset (the supply cap,
// bought hours, Tamsin's day, the Works' day, the ledger's day) reads now(). A day skip moves this process's clock, the one
// PGlite's now() and the engine's Date.now() both read (THE SERVER'S CLOCK below), a step at a time, and fires the world tick at
// every step: each settle, journal row and day key lands on the server time it would live, so a day rolls over exactly as it does
// there. Time passes for everyone (a day skip is a wait: hunts run on and end as their stamina or ground says, heroes rest, jobs
// finish). Several skip --days in a row keep going forward; a minute skip or wait after one still works as above.
// A DRIVEN page (world.play) moves its Date with the server's, first, so it stays signed in (no call refused) and reads the server's
// day. Its performance.now() and its timers run on the wall, so a page left open across a day skip is stale until it RELOADS: a
// hunt view's clock offset eases in batch by batch (src/hunt-view/timeline.js T3) and its away stamp was never renewed (the next
// load reads "away" for the skip). Close it for the skip to see the away card as a returning player does, or reload it after.
// A browser this tool does NOT drive (serve, any Chrome) keeps the wall clock: it plays as a player whose PC clock runs N days
// behind would. Its next call after the skip is refused once (JWT expired) and renewed (src/net/auth.js renewToken); reload it.
// `--away` is a minute skip's only: a day skip moves every stamp the server holds with its clock.
// Ends with world.close(), which puts the process's clock back on the wall.
//
// SAFE BY CONSTRUCTION: refuses to start when any environment value names the production project; the client's
// project URL is rewritten to this server as the file is served; the engine's env is a closed map, never
// process.env; postgres.js resolves to the shim, so no socket can open; every non-local fetch in this process
// and every non-local browser request is refused and listed. It never reads ~/.supabase-token.
//
// A DAY TURN (openWorld({ dayTurns: true }), world.turnDay(); 2026-12-11): a wait whose time carries the world past a UTC midnight stops
// there, then the server's clock moves on by every minute the waits have passed and every stamp they moved moves forward by as much, so
// ages hold and only the day keys turn. The coverage bot plays with it (its store day cap forfeited every hunt from 173 h, run 47651478045).
// NOT COVERED: without dayTurns a minute skip or wait never crosses a UTC day key (use a day skip). A WORK-DAY READING: a wait that moves an open
// job's start back past UTC midnight puts that much of its work on the day before, so the Work window's day then reads only today's
// share (QA pass 18 P2-9: a 10 h job started at 00:07, then `wait 540`, read "8 h 55 m of 10 h" left); check a work day with a day
// skip, which runs the job on the server's clock as production does. Also not covered: the pg_cron jobs other than the tick, the
// Hearth's and the trade jobs' minute and Global chat's batch (world.cron runs one by name), in a skip or a day skip alike; pushes authorize nobody (any joined
// topic hears its frames); bug reports are kept in memory; emails (a new account is confirmed at once); Sentry
// and PostHog; PostgREST table reads (the client makes none); true concurrency (PGlite is one backend).
// mutant-anchors: none — --selftest plants its own values; a manual tool, not a CI guard
// ════════════════════════════════════════════════════════════════════════
import { createServer } from 'node:http';
import { createHash, createHmac, randomBytes, randomUUID, webcrypto } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import * as nodeModule from 'node:module';   // a namespace: registerHooks (Node 22.15/23.5+) is read only by loadEngine, so --selftest loads on CI's Node 20
import { extname, join, normalize, dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createContext, runInContext } from 'node:vm';
import { readBuild, stampFile, stampKind } from '../lib/version-stamp.mjs';
import { narrowSheet, narrowable } from '../lib/css-narrow.mjs';
import { testStatus } from '../site-status.mjs';
import { RECRUIT_GIVEN } from '../../src/data/recruits.js';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..', '..'));
const PRODUCTION_REF = 'nezapsylztqbbwuwembx';
const REFUSED = 3;
const PASSWORD = 'local-world-password';   // a throwaway value for accounts that live and die with this process
export const LOCAL_PASSWORD = PASSWORD;    // tools/load-bench.mjs signs its timed walks in with it
const OPEN_FILE = '2027-02-10-playtest-open.sql';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const SERVED = /^\/(play\.html$|status\.json$|CHANGELOG\.md$|src\/|assets\/|legal\/)/;   // status.json: the site notice the page reads beside play.html (tools/build-site.mjs PUBLISH)

// ── THE REFUSAL ──────────────────────────────────────────────────────────
/** Every environment entry that names the production project, as `NAME` only (a value may be a secret). */
export function productionPointers(env = process.env) {
  return Object.entries(env).filter(([, v]) => typeof v === 'string' && v.includes(PRODUCTION_REF)).map(([k]) => k);
}
function refuseProduction() {
  const hits = productionPointers();
  if (!hits.length) return;
  console.error('local-world: REFUSED. These environment values name the production project: ' + hits.join(', ') + '. Unset them; this tool plays a local database only.');
  process.exit(REFUSED);
}
/** No fetch leaves this process: the engine's only caller is its own auth check, at this server. */
function fenceFetch(origin, offsite) {
  const real = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    if (url.origin !== origin) { offsite.push(String(url)); return Promise.reject(new Error('local-world: refused an off-machine fetch to ' + url.origin)); }
    return real(input, init);
  };
  return () => { globalThis.fetch = real; };
}

// ── THE SKIP'S MOVER ─────────────────────────────────────────────────────
/** A copy of `v` with every integer that reads as epoch milliseconds moved back by `ms`. Generic on purpose: a new
    persisted clock in the world or a session's JSON moves too, with no list here to go stale. */
export function shiftEpochs(v, ms) {
  if (typeof v === 'number') return Number.isSafeInteger(v) && v > 1e12 && v < 4e12 ? v - ms : v;
  if (Array.isArray(v)) return v.map((e) => shiftEpochs(e, ms));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, e]) => [k, shiftEpochs(e, ms)]));
  return v;
}

const columnsOf = async (tx, table, types) => (await tx.query(`select column_name as c from information_schema.columns
  where table_schema = 'public' and table_name = $1 and data_type = any($2)`, [table, types])).rows.map((r) => r.c);

/* One row's clocks and JSON back by `ms`. ended_at never moves: only open sessions come here, and it is null on them. */
async function moveRow(tx, table, id, ms, clockCols, jsonCols) {
  if (clockCols.length) await tx.query(`update public.${table} set ` + clockCols.map((c) => `${c} = ${c} - make_interval(secs => $2::float8 / 1000)`).join(', ') + ' where id = $1', [id, ms]);
  for (const c of jsonCols) {
    const v = (await tx.query(`select ${c}::text as v from public.${table} where id = $1`, [id])).rows[0].v;
    if (v === null) continue;
    let parsed;
    try { parsed = JSON.parse(v); } catch { continue; }
    await tx.query(`update public.${table} set ${c} = $2 where id = $1`, [id, JSON.stringify(shiftEpochs(parsed, ms))]);
  }
}

/** The skip's mover, inside the caller's transaction: every clock a skip (and a wait, `how.town`) moves back by `ms`.
    Answers how many open hunts moved. --selftest runs it on a planted database. */
export async function moveClocks(tx, ms, how = {}) {
  const sessionClocks = (await columnsOf(tx, 'hunt_sessions', ['timestamp with time zone'])).filter((c) => c !== 'ended_at');
  const instanceClocks = await columnsOf(tx, 'hunt_instances', ['timestamp with time zone']);
  const sessionJson = await columnsOf(tx, 'hunt_sessions', ['json', 'jsonb']);
  const instanceJson = [...await columnsOf(tx, 'hunt_instances', ['json', 'jsonb']), 'world'];
  const open = (await tx.query(`select id, instance_id from public.hunt_sessions where ended_at is null`)).rows;
  for (const s of open) await moveRow(tx, 'hunt_sessions', s.id, ms, sessionClocks, sessionJson);
  for (const id of new Set(open.map((s) => s.instance_id).filter(Boolean))) await moveRow(tx, 'hunt_instances', id, ms, instanceClocks, instanceJson);
  /* the stamina pool's clock rides the session's: hr_hunt_apply refuses a pool written past settled_to (stamina_ahead), and refused settles forfeit the hunt */
  await tx.query(`update public.player_state p set stamina_at = p.stamina_at - make_interval(secs => $1::float8 / 1000)
    from public.hunt_sessions s where s.ended_at is null and s.user_id = p.user_id and s.slot = p.slot and p.stamina_at is not null`, [ms]);
  /* A held Blessing counts at a death only when bought_at <= the window's start (hr_blessing_take), so it is a clock the
     hunt's are compared with: left behind, a Blessing bought just before a skip reads as bought after every window the skip
     settles and the death ignores it (audit 2026-11-15, the Barrows). Every row moves, hunting or not: order is all it keeps. */
  await tx.query(`update public.player_blessings set bought_at = bought_at - make_interval(secs => $1::float8 / 1000)`, [ms]);
  /* A LEVER'S HOLD is a hunt clock too (1005-lever-horizon.sql hunt_setup_holds.until; 1053-lever-gates.sql hunt_parties.hold_seat_from):
     a setup, option or hold seat changed mid-hunt plays from the first window starting past it. Left on the wall while the hunt moved back,
     a reserve set before a 20 minute skip kept the old one for all 20 (QA pass 6: 100,000 gp to keep, the store still bought 190 gp of
     food). Every row moves, as every session does: order is all it keeps. */
  for (const t of ['hunt_setup_holds', 'hunt_rule_holds']) {   // the second: a lock or loot rule saved in a hunt (4031-account-item-rules.sql)
    if ((await tx.query(`select to_regclass('public.${t}') is not null as t`)).rows[0].t) await tx.query(`update public.${t} set until = until - make_interval(secs => $1::float8 / 1000)`, [ms]);
  }
  if ((await columnsOf(tx, 'hunt_parties', ['timestamp with time zone'])).includes('hold_seat_from')) {
    await tx.query(`update public.hunt_parties set hold_seat_from = hold_seat_from - make_interval(secs => $1::float8 / 1000) where hold_seat_from is not null`, [ms]);
  }
  /* A task taken DURING a hunt (1555-tally-daily-board.sql) counts from the first window starting past the take: left on the wall while the
     hunt moved back, every kill of the skip read as made before it. Only those rows move, and only while their hunt is open. */
  if ((await columnsOf(tx, 'hero_tally_tasks', ['uuid'])).includes('taken_in')) {
    await tx.query(`update public.hero_tally_tasks t set taken_at = t.taken_at - make_interval(secs => $1::float8 / 1000)
      where exists (select 1 from public.hunt_sessions s where s.id = t.taken_in and s.ended_at is null)`, [ms]);
  }
  /* History moves with the clock: an open session moved behind an ended one would read as the older (played 10-31: the
     Thicket's analyzer showed the Cellar hunt that ended before it, "Hunt Ended", after a skip of 25 minutes) */
  for (const s of (await tx.query(`select id from public.hunt_sessions where ended_at is not null`)).rows) {
    await moveRow(tx, 'hunt_sessions', s.id, ms, [...sessionClocks, 'ended_at'], []);
  }
  /* A session's report and its event rows are clocks too (the 2026-11-29b audit's B-04): the report's `dry` instants (1053-hunt-report.sql,
     epoch ms in hunt_session_tally.report) and each event's `at`. Left behind while entered_at moved back, a 180-minute skip after a stack
     ran dry at 18 minutes read "Out of Cooked Shrimp at 3 h 18 min" on the summary. Every session's, open or ended: order is all it keeps. */
  if ((await tx.query(`select to_regclass('public.hunt_session_tally') is not null as t`)).rows[0].t
      && (await columnsOf(tx, 'hunt_session_tally', ['jsonb'])).includes('report')) {
    for (const r of (await tx.query(`select session_id, report::text as v from public.hunt_session_tally where report <> '{}'::jsonb`)).rows) {
      await tx.query(`update public.hunt_session_tally set report = $2::jsonb where session_id = $1`, [r.session_id, JSON.stringify(shiftEpochs(JSON.parse(r.v), ms))]);
    }
  }
  if ((await tx.query(`select to_regclass('public.hunt_session_events') is not null as t`)).rows[0].t) {
    await tx.query(`update public.hunt_session_events set at = at - make_interval(secs => $1::float8 / 1000)`, [ms]);
  }
  /* The Hunt Reports the page keeps (residue `huntSummaries`) name each hunt's end on the same clock. Left on the wall, an earlier hunt lay inside the
     running one after a wait and its report told the two as one: the first one's Level, First Kills and start (12 of 20 reviewers, 2026-12-28; never on a real clock). */
  for (const r of (await tx.query(`select user_id, slot, (client_state->'huntSummaries')::text as v from public.player_state where jsonb_typeof(client_state->'huntSummaries') = 'array'`)).rows) {
    await tx.query(`update public.player_state set client_state = jsonb_set(client_state, '{huntSummaries}', $3::jsonb) where user_id = $1 and slot = $2`, [r.user_id, r.slot, JSON.stringify(shiftEpochs(JSON.parse(r.v), ms))]);
  }
  if (how.away) {
    await tx.query(`update public.player_state set client_state = jsonb_set(client_state, '{awaySeen,at}', to_jsonb((client_state->'awaySeen'->>'at')::bigint - $1::bigint))
      where jsonb_typeof(client_state->'awaySeen'->'at') = 'number'`, [ms]);
    /* ...and the server's watched mark (1060-watched-stamp.sql), the return's other baseline: the absence ages it as it ages the page's stamp */
    if ((await tx.query(`select to_regclass('public.hunt_watch') is not null as t`)).rows[0].t) {
      const at = (c) => `case when ${c} is null then null else jsonb_set(${c}, '{at}', to_jsonb((${c}->>'at')::bigint - $1::bigint)) end`;
      await tx.query(`update public.hunt_watch set mark = ${at('mark')}, away = ${at('away')}, at = at - make_interval(secs => $1::float8 / 1000),
        back = back - make_interval(secs => $1::float8 / 1000)`, [ms]);
    }
  }
  if (how.town) {
    const back = `make_interval(secs => $1::float8 / 1000)`;
    const idle = `not exists (select 1 from public.hunt_sessions s where s.ended_at is null and s.user_id = p.user_id and s.slot = p.slot)`;
    await tx.query(`update public.player_state p set stamina_at = p.stamina_at - ${back} where p.stamina_at is not null and ${idle}`, [ms]);
    await tx.query(`update public.player_state p set active_since = p.active_since - ${back}, accrued_to = p.accrued_to - ${back}
      where p.active_kind in ('artisan', 'gather') and p.active_since is not null and p.accrued_to is not null and ${idle}`, [ms]);
    /* a job (1073-k1-job-slice.sql) runs on its own clocks, the pointer idle */
    if ((await tx.query(`select to_regclass('public.trade_jobs') is not null as t`)).rows[0].t) {
      /* ...and a start moved back past a UTC midnight takes the hero's stored work day with it, by the days it crossed (QA pass 14: a wait
         put a job's start into yesterday, whose stored day was used up, and the close made nothing: hr_trade_work_stop reads the start's
         own day against player_state.work_day). The day key is a date, so it moves by whole days; the minutes are the job's */
      await tx.query(`update public.player_state p set work_day = p.work_day - ((j.started_at at time zone 'utc')::date - ((j.started_at - ${back}) at time zone 'utc')::date)
        from public.trade_jobs j where j.settled_at is null and j.user_id = p.user_id and j.slot = p.slot and p.work_day is not null`, [ms]);
      await tx.query(`update public.trade_jobs set started_at = started_at - ${back}, ends_at = ends_at - ${back} where settled_at is null`, [ms]);
    }
    await tx.query(`update public.account_farm_plots set planted_at = planted_at - ${back},
      waterings = array(select w - ${back} from unnest(waterings) w)`, [ms]);
    /* every rate window (hr_rate_ok: a minute, an hour) is a clock too: the minutes waited have passed for it. A bot that
       plays hours in wall minutes otherwise reads hr_load's 180 a minute as rate_limited (coverage bot, 2026-11-07) */
    await tx.query(`update public.hr_rate_counters set window_start = window_start - ${back}`, [ms]);
  }
  return open.length;
}

// ── THE SERVER'S CLOCK (a day skip) ──────────────────────────────────────
/* A skip moves rows back and leaves the clock where it is, so it never crosses a UTC day: every day key (the ledger's
   hr_utc_day_start(now()), a gift's `day`, a block's count, the supply cap) reads now(), and now() stayed on today. Audit
   2026-11-29b H-1: five long skips in one UTC day tripped the per-day supply cap (`too_many_buys`, the ledger stamped on the
   real clock) and the hunts ended "Stopped by the server". A DAY SKIP moves the clock itself and no row at all.
   In this process the clock is ONE value. PGlite's now(), current_date and clock_timestamp() read Date.now() (its wasm
   clock is the JS one, measured 2026-11-30), and the engine's own reads are Date.now() too (jwt.js expiry, tick.js tickGate's
   window, the body budget). So once a day skip installs it, Date.now(), a bare `new Date()` and `Date()` run `aheadMs` ahead
   of the wall. performance.now() never moves: Playwright's timeouts and the engine's CPU budget are monotonic. */
const DAY_MS = 86400000;
/* THE SERVER'S ZONE. Production's database runs in UTC, so its current_date and date_trunc('day', now()) are the UTC day. PGlite takes the
   MACHINE's zone unless told: 0.5.5 (the lockfile's, what `npm ci` installs) read Etc/GMT+6 on the dev PC, so a day on, current_date
   lagged now()'s UTC day six hours of every day (the selftest at 04:43 UTC, 2026-11-30); 0.5.16 happens to start in UTC. Every database
   this clock is read through is pinned by this one rule: the world's (bootDatabase; tests/schema-replay.mjs bootReplay pins its session
   too) and --selftest's planted one, which proves it under a planted hostile zone. */
const SERVER_ZONE = 'UTC';
async function serverZone(db) { await db.exec(`set time zone '${SERVER_ZONE}'`); }
const WALL = { Date: globalThis.Date, now: globalThis.Date.now };
const clock = { aheadMs: 0, on: false };
export const serverClock = {
  /** ms the server's clock runs ahead of the wall (0 until a day skip) */
  aheadMs: () => clock.aheadMs,
  install() {
    if (clock.on) return;
    clock.on = true;
    const D = WALL.Date;
    D.now = () => WALL.now.call(D) + clock.aheadMs;
    globalThis.Date = new Proxy(D, {
      construct: (t, a, nt) => Reflect.construct(t, a.length ? a : [D.now()], nt),
      apply: () => new D(D.now()).toString(),
    });
  },
  /** The clock moves on by `ms` (never back: a server clock that ran backwards would undo leases, windows and stamps). */
  forward(ms) {
    if (!clock.on) throw new Error('local-world: the server clock is not installed');
    if (!(ms >= 0)) throw new Error('local-world: the server clock only moves forward');
    clock.aheadMs += ms;
  },
  remove() {
    if (!clock.on) return;
    WALL.Date.now = WALL.now;
    globalThis.Date = WALL.Date;
    clock.on = false;
    clock.aheadMs = 0;
  },
};
/* THE PAGE'S CLOCK: the same rule inside a DRIVEN page (world.play), so a day passes for the tab too: its token, its countdowns
   and its away stamp read the server's day. It runs in the browser, so it is its own copy. A later call only moves `ms`. */
function pageClock(aheadMs) {
  const c = globalThis.__lwClock || (globalThis.__lwClock = { ms: 0, on: false });
  c.ms = aheadMs;
  if (c.on) return;
  c.on = true;
  const D = Date, wall = Date.now;
  D.now = () => wall.call(D) + c.ms;
  globalThis.Date = new Proxy(D, {
    construct: (t, a, nt) => Reflect.construct(t, a.length ? a : [D.now()], nt),
    apply: () => new D(D.now()).toString(),
  });
}
/* A STEP of a day skip. The page moves first and by at most a minute: a token a page still reads as lasting (src/net/auth.js
   TOKEN_MARGIN_MS, 60 s) is then good at the server for two steps (jwt.js SKEW_S, 60 s), so no call it sends across a step is
   refused. With no page driven a step is at most one hunt settle's span (hunt-settle.js HUNT_SETTLE_SPAN_MS). */
const PAGE_STEP_MS = 60000;
const CLOCK_STEP_MS = 120000;

// ── THE DATABASE ─────────────────────────────────────────────────────────
/* postgres.js's transaction surface over PGlite. int8 and numeric stay strings and json/timestamptz parse, as the
   driver answers them (index.ts's note on the pool). The DB_URL below only satisfies the pooler check; nothing dials it. */
const DRIVER_PARSERS = { 20: (x) => x, 1700: (x) => x };
function postgresShim(db) {
  const face = (tx) => {
    const run = (text, params) => tx.query(text, params || [], { parsers: DRIVER_PARSERS }).then((r) => r.rows);
    const t = (strings, ...vals) => run(strings.reduce((s, part, i) => s + '$' + i + part), vals);
    t.unsafe = run;
    let sp = 0;
    t.savepoint = async (fn) => {
      const name = 'lw_sp_' + (++sp);
      await tx.query('savepoint ' + name);
      try { const out = await fn(t); await tx.query('release savepoint ' + name); return out; }
      catch (e) { await tx.query('rollback to savepoint ' + name); throw e; }
    };
    return t;
  };
  return () => ({ begin: (fn) => db.transaction((tx) => fn(face(tx))) });
}

async function bootDatabase({ liveCalendar = false } = {}) {
  const { bootReplay } = await import(pathToFileURL(join(ROOT, 'tests/schema-replay.mjs')).href);
  const { SHIM_CRYPTO, SHIM_VAULT, SHIM_NET, K_SECRET } = await import(pathToFileURL(join(ROOT, 'tests/world-tick-token-shims.mjs')).href);
  const { db } = await bootReplay({ keepClosed: true, liveCalendar });
  await serverZone(db);   // THE SERVER'S ZONE: every day key a day skip rolls over reads it
  const open =(await readFile(join(ROOT, 'supabase/migrations', OPEN_FILE), 'utf8')).replace(/\r\n/g, '\n');
  await db.exec('begin;\n' + open + '\ncommit;');
  /* The betas play with every character premium (2026-12-17-beta-premium.sql); bootReplay turned it off for its guards. */
  await db.exec(`update public.hr_flags set enabled = true where key = 'beta_premium';`);
  /* The platform pieces the chain only probes: the push transport (the shape 2026-12-25-frame-push-revive.sql probes),
     and pg_net + Vault for the signed tick. */
  await db.exec(`create schema if not exists realtime;
    create table if not exists realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
      event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
    create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
      'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
    create or replace function realtime.topic() returns text language sql stable as 'select nullif(current_setting(''realtime.topic'', true), '''')::text';
    grant usage on schema realtime to authenticated, hr_engine;
    grant select, insert on realtime.messages to authenticated, hr_engine;
    grant execute on function realtime.topic() to authenticated;` + SHIM_CRYPTO + SHIM_VAULT + SHIM_NET);
  return { db, tickSecret: K_SECRET };
}

// ── THE ENGINE ───────────────────────────────────────────────────────────
let engineLoaded = null;
/** The real handler. Deno.serve hands it to us; the closed env map is all it can read. One per process (module state). */
async function loadEngine(db, env) {
  if (engineLoaded) throw new Error('local-world: one world per process (the engine is module state)');
  if (!/^(2[3-9]|[3-9]\d)\./.test(process.versions.node)) throw new Error('local-world: needs Node 23.6+ (type stripping), this is ' + process.versions.node);
  globalThis.__hrLocalPostgres = db.engineSql ? () => db.engineSql : postgresShim(db);
  if (typeof nodeModule.registerHooks !== 'function') throw new Error('local-world: needs module.registerHooks (Node 23.6+), this is ' + process.versions.node);
  nodeModule.registerHooks({
    resolve(specifier, context, next) {
      if (specifier.startsWith('npm:postgres')) return { url: 'data:text/javascript,export default globalThis.__hrLocalPostgres', shortCircuit: true };
      return next(specifier, context);
    },
  });
  let handler = null;
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; return {}; } };
  engineLoaded = import(pathToFileURL(join(ROOT, 'supabase/functions/hr-accrue/index.ts')).href);
  await engineLoaded;
  if (!handler) throw new Error('local-world: index.ts registered no handler');
  /* THE HOST RETIRES A WORKER (hunt-settle.js THE WHOLE WORKER'S CPU): one past about 1 s of CPU is handed no new call. This process is
     every worker the world ever has, so its meter starts again there; without it a skip's fires were all deferred cpu_worker. */
  const { countWorkerCpu, workerMeter, WORKER_RETIRES_MS } = await import(pathToFileURL(join(ROOT, 'supabase/functions/hr-accrue/hunt-settle.js')).href);
  const worker = countWorkerCpu();
  return (req) => {
    if (worker.cpuMs >= WORKER_RETIRES_MS) Object.assign(worker, workerMeter());
    return handler(req);
  };
}

// ── THE AUTH SHIM (GoTrue's /auth/v1, what supabase-js calls) ────────────
function b64u(buf) { return Buffer.from(buf).toString('base64url'); }
async function createIssuer(origin) {
  const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const kid = randomUUID();
  const jwk = { ...(await webcrypto.subtle.exportKey('jwk', pair.publicKey)), kid, alg: 'ES256', use: 'sig' };
  const sign = async (claims) => {
    const body = b64u(JSON.stringify({ alg: 'ES256', kid, typ: 'JWT' })) + '.' + b64u(JSON.stringify(claims));
    return body + '.' + b64u(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, Buffer.from(body)));
  };
  return { jwks: { keys: [jwk] }, sign, issuer: origin + '/auth/v1' };
}

/** The six digits an authenticator holding `key` shows in half minute `step` (RFC 6238, SHA-1). */
export function totp(key, step = Math.floor(Date.now() / 30000)) {
  const at = Buffer.alloc(8); at.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', key).update(at).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}
function createAuthShim({ db, issuer, ttlS = 3600 }) {
  const byEmail = new Map(), refresh = new Map();
  let nextIp = 10;
  /* TWO-STEP CODES as GoTrue keeps them: an authenticator is the account's, a checked code is the session's (aal2, and its own `amr` line with the
     second it was checked), and both outlive a refresh. The game master's window needs them (2070-gm-lock.sql), and its lock reads the auth server's own
     two tables: every answer here leaves them as GoTrue would. */
  const factorJson = (f) => ({ id: f.id, friendly_name: f.name, factor_type: 'totp', status: f.status, created_at: f.at, updated_at: f.at });
  const userJson = (u) => ({ id: u.id, factors: (u.factors || []).map(factorJson), aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.at, confirmed_at: u.at,
    created_at: u.at, updated_at: u.at, app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: u.meta || {}, identities: [{ id: u.id, provider: 'email' }] });
  /* `signedIn`: when the password was typed. The token carries it as the real one does (amr), and a refresh keeps it: deleting an account
     needs a fresh sign-in (1322-account-privacy.sql) */
  async function session(u, signedIn = Math.floor(Date.now() / 1000), sid = randomUUID(), code = 0, factor = null) {
    const now = Math.floor(Date.now() / 1000), exp = now + ttlS;
    const access = await issuer.sign({ iss: issuer.issuer, sub: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, iat: now, exp, session_id: sid,
      aal: code ? 'aal2' : 'aal1', amr: [...(code ? [{ method: 'totp', timestamp: code }] : []), { method: 'password', timestamp: signedIn }] });
    const rt = randomUUID();
    refresh.set(rt, { u, signedIn, sid, code });
    await db.query(`insert into auth.sessions (id, user_id, aal, factor_id) values ($1, $2, $3, $4)
      on conflict (id) do update set aal = excluded.aal, factor_id = coalesce(excluded.factor_id, auth.sessions.factor_id), updated_at = now()`, [sid, u.id, code ? 'aal2' : 'aal1', factor]);
    return { access_token: access, token_type: 'bearer', expires_in: ttlS, expires_at: exp, refresh_token: rt, user: userJson(u) };
  }
  const refuse = (status, code, msg) => ({ status, body: { code: status, error_code: code, msg } });
  return {
    /* every account has its own address: the sign-up brake and the 4-per-network cap are per real player, and one PC hosts many */
    ipOf: (uid) => { for (const u of byEmail.values()) if (u.id === uid) return u.ip; return '198.51.100.1'; },
    userOfToken: (sub) => { for (const u of byEmail.values()) if (u.id === sub) return u; return null; },
    async signUp(body) {
      const email = String(body.email || '').trim().toLowerCase();
      if (!email || String(body.password || '').length < 6) return refuse(422, 'weak_password', 'Password should be at least 6 characters.');
      const had = byEmail.get(email);
      /* an email that already has an account answers like a new one (GoTrue with confirmation on) */
      if (had) return { status: 200, body: { ...userJson(had), id: randomUUID(), identities: [] } };
      const u = { id: randomUUID(), email, password: String(body.password), at: new Date().toISOString(), ip: '198.51.100.' + (nextIp++ % 250), meta: body.data || {} };
      const ev = { user: { id: u.id, email, user_metadata: {}, app_metadata: {} }, metadata: { ip_address: u.ip } };
      const hook = (await db.query('select public.hr_signup_gate($1::jsonb) as r', [JSON.stringify(ev)])).rows[0].r;
      if (hook && hook.error) return refuse(hook.error.http_code || 400, 'hook_refused', hook.error.message || 'refused');
      await db.query('insert into auth.users (id, email) values ($1, $2)', [u.id, email]);
      byEmail.set(email, u);
      return { status: 200, body: userJson(u) };
    },
    async token(grant, body) {
      if (grant === 'password') {
        const u = byEmail.get(String(body.email || '').trim().toLowerCase());
        if (!u || u.password !== body.password) return refuse(400, 'invalid_credentials', 'Invalid login credentials');
        return { status: 200, body: await session(u) };
      }
      if (grant === 'refresh_token') {
        const kept = refresh.get(body.refresh_token);
        if (!kept) return refuse(400, 'refresh_token_not_found', 'Invalid Refresh Token: Refresh Token Not Found');
        refresh.delete(body.refresh_token);
        return { status: 200, body: await session(kept.u, kept.signedIn, kept.sid, kept.code) };
      }
      return refuse(400, 'unsupported_grant_type', 'unsupported grant');
    },
    /** /factors and its children for the account `u`, asked by a token with `claims`. */
    async factors(method, path, body, u, claims) {
      const [id, what] = path.split('/').filter(Boolean), list = (u.factors = u.factors || []), f = list.find((x) => x.id === id);
      const sure = claims.aal === 'aal2' || !list.some((x) => x.status === 'verified');
      if (!id && method === 'POST') {
        if (!sure) return refuse(403, 'insufficient_aal', 'AAL2 required to enroll a new factor');
        if (list.some((x) => x.name === body.friendly_name)) return refuse(422, 'mfa_factor_name_conflict', 'A factor with that name exists');
        const made = { id: randomUUID(), name: body.friendly_name, status: 'unverified', at: new Date().toISOString(), key: randomBytes(20) };
        list.push(made);
        await db.query(`insert into auth.mfa_factors (id, user_id, friendly_name) values ($1, $2, $3)`, [made.id, u.id, made.name]);
        return { status: 200, body: { ...factorJson(made), type: 'totp', totp: { qr_code: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21"><path fill="#000" d="M0 0h7v7H0zM14 0h7v7h-7zM0 14h7v7H0zM9 9h3v3H9z"/></svg>', secret: made.key.toString('hex'), uri: 'otpauth://totp/local' } } };
      }
      if (!f) return refuse(404, 'mfa_factor_not_found', 'Factor not found');
      if (method === 'DELETE') { if (f.status === 'verified' && !sure) return refuse(403, 'insufficient_aal', 'AAL2 required to unenroll verified factor'); u.factors = list.filter((x) => x !== f);
        await db.query('delete from auth.mfa_factors where id = $1', [id]); await db.query(`update auth.sessions set aal = 'aal1', factor_id = null where factor_id = $1`, [id]); return { status: 200, body: { id } }; }
      if (what === 'challenge') return { status: 200, body: { id: randomUUID(), type: 'totp', expires_at: Math.floor(Date.now() / 1000) + 300 } };
      if (what !== 'verify') return refuse(404, 'not_found', 'not in the local auth shim');
      const now = Math.floor(Date.now() / 1000), step = Math.floor(now / 30);
      if (![step - 1, step, step + 1].some((n) => totp(f.key, n) === String(body.code))) return refuse(422, 'mfa_verification_failed', 'Invalid TOTP code entered');
      f.status = 'verified';
      await db.query(`update auth.mfa_factors set status = 'verified', updated_at = now() where id = $1`, [f.id]);
      return { status: 200, body: await session(u, now, claims.session_id, now, f.id) };
    },
    /** Signed out: this sign-in, or every one of the account's. */
    signOut: (claims, scope) => db.query('delete from auth.sessions where user_id = $1 and ($2 or id = $3)', [claims.sub, scope !== 'local', claims.session_id]),
    userJson,
  };
}

// ── THE REST SHIM (PostgREST's /rest/v1/rpc, as `authenticated`) ─────────
const STATUS_OF_SQLSTATE = (code) => (code === '42501' ? 403 : code === '42883' ? 404 : /^23/.test(code || '') ? 409 : 400);
function createRest({ db, ipOf, verify }) {
  const procs = new Map();
  async function procOf(name) {
    if (procs.has(name)) return procs.get(name);
    const { rows } = await db.query(`select p.oid::regprocedure::text as sig, p.proretset as setof, p.prorettype::regtype::text as ret, p.pronargdefaults as defaults,
        coalesce(p.proargnames[1:p.pronargs], '{}') as names,
        (select coalesce(array_agg(format_type(t, null) order by i), '{}') from unnest(p.proargtypes::oid[]) with ordinality a(t, i)) as types
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1`, [name]);
    procs.set(name, rows);
    return rows;
  }
  /* Named notation, overloads matched on the body's keys, the way PostgREST resolves a call. */
  function bind(rows, body) {
    const keys = Object.keys(body);
    const row = rows.find((p) => keys.every((k) => p.names.includes(k))
      && p.names.filter((n) => !keys.includes(n)).length <= p.defaults);
    if (!row) return null;
    const params = [], args = keys.map((k) => {
      const type = row.types[row.names.indexOf(k)];
      const v = body[k];
      if (v === null || v === undefined) { params.push(null); return k + ' := $' + params.length + '::text::' + type; }
      if (type.endsWith('[]') && Array.isArray(v)) {
        params.push(JSON.stringify(v));
        return k + ' := (select coalesce(array_agg(x), \'{}\')::' + type + ' from jsonb_array_elements_text($' + params.length + '::text::jsonb) x)';
      }
      params.push(typeof v === 'object' ? JSON.stringify(v) : String(v));
      return k + ' := $' + params.length + '::text::' + type;
    });
    return { row, args: args.join(', '), params };
  }
  return async function rpc(name, body, bearer) {
    let uid = null, amr, aal, session_id;
    if (bearer) {
      try { uid = await verify(bearer); ({ amr, aal, session_id } = JSON.parse(Buffer.from(bearer.split('.')[1], 'base64url').toString())); }
      catch { return { status: 401, body: { code: 'PGRST301', message: 'JWT expired', details: null, hint: null } }; }
    }
    const role = uid ? 'authenticated' : 'anon';
    const rows = await procOf(name);
    const call = rows.length ? bind(rows, body || {}) : null;
    if (!call) return { status: 404, body: { code: 'PGRST202', message: 'Could not find the function public.' + name, details: null, hint: null } };
    const fn = 'public.' + name + '(' + call.args + ')';
    const sql = call.row.setof ? 'select coalesce(jsonb_agg(t), \'[]\'::jsonb) as r from ' + fn + ' t'
      : call.row.ret === 'void' ? 'select ' + fn + ' as r' : 'select to_jsonb(' + fn + ') as r';
    try {
      return await db.transaction(async (tx) => {
        await tx.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true),
                               set_config('request.headers', $3, true), set_config('request.method', 'POST', true), set_config('role', $4, true), set_config('request.path', $5, true)`,
        [uid || '', JSON.stringify(uid ? { sub: uid, role, amr, aal, session_id } : { role }), JSON.stringify({ 'cf-connecting-ip': uid ? ipOf(uid) : '198.51.100.1', 'content-length': String(Buffer.byteLength(JSON.stringify(body || {}))) }), role, '/rpc/' + name]);
        await tx.query('set local role ' + role);
        await tx.query('select public.hr_access_check()');   // the pre-request hook (pgrst.db_pre_request)
        const out = (await tx.query(sql, call.params)).rows[0];
        return { status: call.row.ret === 'void' ? 204 : 200, body: call.row.ret === 'void' ? null : out.r };
      });
    } catch (e) {
      if (e.code === 'PGRST') {
        /* a raise with SQLSTATE PGRST: the message is the JSON body, the detail its status (closed-mode's hr_closed) */
        let msg = {}, det = {};
        try { msg = JSON.parse(e.message); det = JSON.parse(e.detail); } catch { /* the plain shape below */ }
        return { status: det.status || 400, body: msg };
      }
      return { status: STATUS_OF_SQLSTATE(e.code), body: { code: e.code || 'XX000', message: String(e.message), details: e.detail || null, hint: e.hint || null } };
    }
  };
}

// ── THE PUSH (Realtime's Phoenix socket over a bare RFC 6455) ────────────
/* `watch`: the topic's token is checked as Realtime checks it (openWorld tokenTtlS): a join with one that ran out is refused, and a topic whose
   token runs out is CLOSED unless the page sent a newer one first. Without it a topic lives as long as its socket. */
function createPush(db, { watch = false } = {}) {
  const sockets = new Set();
  let pushed = 0;
  const expOf = (jwt) => { try { return JSON.parse(Buffer.from(String(jwt).split('.')[1], 'base64url').toString()).exp * 1000; } catch { return 0; } };
  const drop = (s, topic) => { const at = s.topics.get(topic); s.topics.delete(topic); s.until.delete(topic); sendTo(s, { join_ref: at, ref: at, topic, event: 'phx_close', payload: {} }); };
  const expiry = watch ? setInterval(() => { for (const s of sockets) for (const [topic, at] of s.until) if (at <= Date.now()) drop(s, topic); }, 500) : null;
  if (expiry) expiry.unref();
  const frame = (text) => {
    const data = Buffer.from(text);
    const head = data.length < 126 ? Buffer.from([0x81, data.length])
      : data.length < 65536 ? Buffer.from([0x81, 126, data.length >> 8, data.length & 255])
        : Buffer.concat([Buffer.from([0x81, 127, 0, 0, 0, 0]), (() => { const b = Buffer.alloc(4); b.writeUInt32BE(data.length); return b; })()]);
    return Buffer.concat([head, data]);
  };
  function sendTo(s, m) {
    const text = s.array ? JSON.stringify([m.join_ref ?? null, m.ref ?? null, m.topic, m.event, m.payload]) : JSON.stringify(m);
    try { s.socket.write(frame(text)); } catch { /* it is closing */ }
  }
  function onMessage(s, raw) {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (Array.isArray(m)) { s.array = true; m = { join_ref: m[0], ref: m[1], topic: m[2], event: m[3], payload: m[4] }; }
    const ok = (response) => sendTo(s, { join_ref: m.join_ref, ref: m.ref, topic: m.topic, event: 'phx_reply', payload: { status: 'ok', response: response || {} } });
    if (m.event === 'phx_join') {
      if (s.topics.has(m.topic)) drop(s, m.topic);   // Phoenix closes the older join of the same topic, by ITS join ref
      const until = watch ? expOf(m.payload && m.payload.access_token) : 0;
      if (watch && until <= Date.now()) { sendTo(s, { join_ref: m.join_ref, ref: m.ref, topic: m.topic, event: 'phx_reply', payload: { status: 'error', response: { reason: 'InvalidJWTToken: Token has expired' } } }); return; }
      s.topics.set(m.topic, m.ref); if (watch) s.until.set(m.topic, until);
      ok({ postgres_changes: [] });
    } else if (m.event === 'phx_leave') {
      /* Phoenix: the leave of a join it no longer holds changes nothing, and a close always names the join it ends. Naming the leave's own (null for
         a join that never left the page) closed the topic the page had joined since, and its pushes stopped (2026-12-23). */
      const at = s.topics.get(m.topic);
      ok();
      if (at !== undefined && (m.join_ref === null || m.join_ref === undefined || m.join_ref === at)) drop(s, m.topic);
    } else if (m.event === 'access_token' && watch && s.topics.has(m.topic)) {
      const until = expOf(m.payload && m.payload.access_token);
      if (until <= Date.now()) drop(s, m.topic); else s.until.set(m.topic, until);
    } else ok();
  }
  function onData(s, chunk) {
    s.buf = Buffer.concat([s.buf, chunk]);
    for (;;) {
      if (s.buf.length < 2) return;
      const op = s.buf[0] & 15;
      let len = s.buf[1] & 127, at = 2;
      if (len === 126) { if (s.buf.length < 4) return; len = s.buf.readUInt16BE(2); at = 4; }
      else if (len === 127) { if (s.buf.length < 10) return; len = Number(s.buf.readBigUInt64BE(2)); at = 10; }
      if (s.buf.length < at + 4 + len) return;
      const mask = s.buf.subarray(at, at + 4), data = Buffer.from(s.buf.subarray(at + 4, at + 4 + len));
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i % 4];
      s.buf = s.buf.subarray(at + 4 + len);
      if (op === 8) { s.socket.end(); return; }
      if (op === 9) { s.socket.write(Buffer.concat([Buffer.from([0x8a, data.length]), data])); continue; }
      if (op === 1) onMessage(s, data.toString());
    }
  }
  return {
    upgrade(req, socket) {
      const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
      socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
      const s = { socket, buf: Buffer.alloc(0), topics: new Map(), until: new Map(), array: false };
      sockets.add(s);
      socket.on('data', (c) => onData(s, c));
      socket.on('close', () => sockets.delete(s));
      socket.on('error', () => sockets.delete(s));
    },
    /** Deliver what realtime.send queued, then forget it. Called after every request that can write. */
    async drain() {
      const { rows } = await db.query('delete from realtime.messages returning topic, event, payload');
      for (const r of rows) for (const s of sockets) {
        const topic = 'realtime:' + r.topic;
        if (s.topics.has(topic)) pushed++;
        if (s.topics.has(topic)) sendTo(s, { topic, event: 'broadcast', ref: null, join_ref: s.topics.get(topic), payload: { type: 'broadcast', event: r.event, payload: r.payload } });
      }
    },
    pushed: () => pushed,
    close() { clearInterval(expiry); for (const s of sockets) s.socket.destroy(); },
  };
}

// ── THE WORLD ────────────────────────────────────────────────────────────
const readBody = (req) => new Promise((res, rej) => { const parts = []; req.on('data', (c) => parts.push(c)); req.on('end', () => res(Buffer.concat(parts))); req.on('error', rej); });
function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body === null || body === undefined ? undefined : Buffer.isBuffer(body) || typeof body === 'string' ? body : JSON.stringify(body));
}

/* The files that name the outside world, rewritten as they are served; a moved anchor is a loud failure. The project's
   address lives in src/net/supabase-bootstrap.js's config, or, in a bundled --site, in whichever chunk the bundle put that
   config (tools/lib/site-delivery.mjs), written as the minifier writes it: so any served module that names production is
   rewritten, and must carry both anchors. */
const SERVED_CONFIG = /^src\/(?!vendor\/).*\.js$/;
function rewriteServed(rel, text, origin) {
  const must = (from, to) => { if (!from.test(text)) throw new Error('local-world: ' + rel + ' moved, no anchor ' + from); text = text.replace(from, to); };
  if (SERVED_CONFIG.test(rel) && text.includes(PRODUCTION_REF)) {
    must(/url\s*:\s*(['"])https:\/\/[a-z0-9]+\.supabase\.co\1/, (_, q) => 'url:' + q + origin + q);
    must(/publishableKey\s*:\s*(['"])[^'"]+\1/, (_, q) => 'publishableKey:' + q + 'local-world-publishable' + q);
  }
  if (rel === 'play.html') {
    must(/https:\/\/[a-z0-9]+\.supabase\.co wss:\/\/[a-z0-9]+\.supabase\.co /, '');   // the page's own CSP now refuses production too, in any browser
  }
  if (text.includes(PRODUCTION_REF)) throw new Error('local-world: ' + rel + ' still names production after its rewrite');
  return text;
}

/* A driven world reads each file once (a busy disk stalled a page load past 30 s on tiny files); `serve` re-reads, so an edit shows on reload. */
async function serveStatic(res, urlPath, origin, held, site, asked) {
  const f = normalize(join(site, urlPath));
  const rel = f.slice(site.length + 1).split('\\').join('/');
  if (!f.startsWith(site) || !SERVED.test('/' + rel)) { asked.missed.push(urlPath); return send(res, 404, 'not served', 'text/plain'); }
  const type = MIME[extname(f).toLowerCase()] || 'application/octet-stream';
  asked.served.add(rel);
  if (held && held.has(rel)) return send(res, 200, held.get(rel), type);
  const info = await stat(f).catch(() => null);
  if (!info || !info.isFile()) { asked.served.delete(rel); asked.missed.push(urlPath); return send(res, 404, 'not found', 'text/plain'); }
  const rewritten = rel === 'play.html' || SERVED_CONFIG.test(rel);
  /* from the repository, as the site build writes it (tools/lib/version-stamp.mjs): every module and page at the release's ?v= */
  const stamped = site === ROOT && stampKind(rel);
  let body;
  if (rewritten || stamped) {
    const text = await readFile(f, 'utf8');
    const served = stamped ? stampFile(rel, text, readBuild(ROOT).version) : text;
    body = rewritten ? rewriteServed(rel, served, origin) : served;
  } else body = held && rel === 'status.json' ? testStatus() : site === ROOT && narrowable(rel) ? narrowSheet(await readFile(f, 'utf8')) : await readFile(f);   // a guard's world; `serve` (no held files) plays the live switch
  /* a guard's page waits for status.json however busy the machine, as tests/_client-harness.mjs does, so it is played in the one interface it asked for
     (gm-lock-world never found today's sign-in beside two other tests, 2026-12-25) */
  if (held && rel === 'src/app/site-notice.js') body = String(body).replace('FIRST_WAIT_MS = 2500', 'FIRST_WAIT_MS = 60000');
  if (held) held.set(rel, body);
  return send(res, 200, body, type);
}

/**
 * @param {{port?: number, tickMs?: number|false, liveFiles?: boolean, site?: string, liveCalendar?: boolean, tokenTtlS?: number}} [o]  tickMs: how often the world tick fires (default 10 s, false: only
 *   on skip); liveFiles: re-read client files on every request (serve), else each is read once; site: the folder the client's files are
 *   served from (the Pages artifact, `node tools/build-site.mjs`), default the repository. The engine and the chain are always the repository's.
 *   liveCalendar: the live events armed as the chain arms them, on the wall clock (serve and smoke: the calendar production plays); default
 *   off, the quiet calendar every guard reads (tests/schema-replay.mjs quietCalendar), so a world test reads the same on any day.
 */
export async function openWorld(o = {}) {
  refuseProduction();
  const offsite = [], reports = [], held = o.liveFiles ? null : new Map();
  const site = o.site ? resolvePath(o.site) : ROOT, asked = { served: new Set(), missed: [] };
  /* `boot`: another database for the same world (tools/qa/chaos/pg-world.mjs: PostgreSQL 17 behind a pool, for true concurrency);
     its clock is the machine's, so a day skip or a day turn is refused there */
  const { db, tickSecret } = o.boot ? await o.boot() : await bootDatabase({ liveCalendar: o.liveCalendar === true });
  if (o.boot && o.dayTurns) throw new Error('local-world: a booted database keeps the machine clock; day turns need the PGlite world');
  let origin = '';
  const auth = { shim: null, issuer: null };
  let engine = null, rest = null, push = null, verifyJwtFn = null;

  const server = createServer(async (req, res) => {
    if (process.env.HR_LOCAL_WORLD_TRACE) {   // every slow call, by path: the first look when a page feels stuck (monotonic: a day skip moves Date)
      const t0 = performance.now();
      res.on('finish', () => { const ms = Math.round(performance.now() - t0); if (ms > 500) console.error('[local-world] ' + ms + ' ms ' + req.url); });
    }
    try {
      const url = new URL(req.url, origin);
      const p = url.pathname;
      if (p === '/') { res.writeHead(302, { Location: '/play.html' }); return res.end(); }
      if (p.startsWith('/auth/v1/')) return await authRoute(req, res, url);
      if (p.startsWith('/rest/v1/rpc/')) {
        const body = await readBody(req);
        const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
        const out = await rest(p.split('/').pop(), body.length ? JSON.parse(body) : {}, bearer);
        await push.drain();
        return send(res, out.status, out.body);
      }
      if (p === '/functions/v1/hr-accrue') {
        const body = req.method === 'POST' ? await readBody(req) : undefined;
        const headers = Object.fromEntries(Object.entries(req.headers).filter(([, v]) => typeof v === 'string'));
        const answer = await engine(new Request(origin + req.url, { method: req.method, headers, body }));
        await push.drain();
        res.writeHead(answer.status, Object.fromEntries(answer.headers));
        return res.end(Buffer.from(await answer.arrayBuffer()));
      }
      if (p === '/functions/v1/bug-report-bridge') { reports.push(JSON.parse(await readBody(req))); return send(res, 200, { ok: true }); }
      if (p === '/__world/skip') return send(res, 200, await world.skip(Number(url.searchParams.get('minutes'))));
      if (p === '/__world/wait') return send(res, 200, await world.wait(Number(url.searchParams.get('minutes')), { away: url.searchParams.has('away') }));
      if (p === '/__world/days') return send(res, 200, await world.days(Number(url.searchParams.get('n'))));
      if (p === '/__world/status') return send(res, 200, { ok: true, offsite, reports: reports.length, pushed: push.pushed() });
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, null);
      return await serveStatic(res, decodeURIComponent(p), origin, held, site, asked);
    } catch (e) {
      console.error('[local-world] ' + req.method + ' ' + req.url + ': ' + (e && e.stack || e));
      if (!res.headersSent) send(res, 500, { code: 'local_world', message: String(e && e.message || e) });
    }
  });

  async function authRoute(req, res, url) {
    const p = url.pathname.slice('/auth/v1/'.length);
    if (p === '.well-known/jwks.json') return send(res, 200, auth.issuer.jwks);
    if (p === 'health') return send(res, 200, { name: 'GoTrue', version: 'local' });   // the sign-in screen's Servers line (src/app/iron/servers.js)
    const raw = req.method === 'GET' ? null : await readBody(req);
    const body = raw && raw.length ? JSON.parse(raw) : {};
    if (p === 'signup') { const r = await auth.shim.signUp(body); return send(res, r.status, r.body); }
    if (p === 'token') { const r = await auth.shim.token(url.searchParams.get('grant_type'), body); return send(res, r.status, r.body); }
    if (p === 'logout') {
      const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (await verifyJwtFn(token).catch(() => null)) await auth.shim.signOut(JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')), url.searchParams.get('scope'));
      return send(res, 204, null);
    }
    if (p === 'recover' || p === 'resend') return send(res, 200, {});
    if (p === 'factors' || p.startsWith('factors/')) {
      const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''), sub = await verifyJwtFn(token).catch(() => null), u = sub && auth.shim.userOfToken(sub);
      if (!u) return send(res, 401, { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' });
      const r = await auth.shim.factors(req.method, p.slice(7), body, u, JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')));
      return send(res, r.status, r.body);
    }
    if (p === 'user') {
      const sub = await verifyJwtFn(String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')).catch(() => null);
      const u = sub && auth.shim.userOfToken(sub);
      if (!u) return send(res, 401, { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' });
      if (req.method === 'PUT' && body.password) u.password = String(body.password);
      if (req.method === 'PUT' && body.data) u.meta = { ...u.meta, ...body.data };
      return send(res, 200, auth.shim.userJson(u));
    }
    return send(res, 404, { code: 404, error_code: 'not_found', msg: 'not in the local auth shim: ' + p });
  }

  await new Promise((r) => server.listen(o.port || 0, '127.0.0.1', r));
  origin = 'http://127.0.0.1:' + server.address().port;
  server.on('upgrade', (req, socket) => (req.url.startsWith('/realtime/v1/websocket') ? push.upgrade(req, socket) : socket.destroy()));
  const unfence = fenceFetch(origin, offsite);

  auth.issuer = await createIssuer(origin);
  auth.shim = createAuthShim({ db, issuer: auth.issuer, ttlS: Number.isFinite(o.tokenTtlS) ? o.tokenTtlS : 3600 });
  const { verifyJwt } = await import(pathToFileURL(join(ROOT, 'supabase/functions/hr-accrue/jwt.js')).href);
  verifyJwtFn = (token) => verifyJwt(token, { jwksUrl: origin + '/auth/v1/.well-known/jwks.json', issuer: auth.issuer.issuer });
  rest = createRest({ db, ipOf: auth.shim.ipOf, verify: verifyJwtFn });
  push = createPush(db, { watch: Number.isFinite(o.tokenTtlS) });
  engine = await loadEngine(db, { HR_ENGINE_DB_URL: 'postgres://local-world@127.0.0.1:6543/local', HR_TICK_SHARED_SECRET: tickSecret, SUPABASE_URL: origin, SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_local_world"}' });

  /* THE WORLD TICK, the production path: the cron body queues signed POSTs (pg_net's shape), the handler verifies and settles them.
     The chain pins edge_url to production (Security M-5). Here pg_net is a queue this process drains into its own handler, so the URL
     goes nowhere: an unroutable value replaces it, and no config row in this database names production. */
  await db.exec('alter table public.hr_tick_config drop constraint hr_tick_config_edge_url_ck');
  await db.query(`update public.hr_tick_config set enabled = true, flush_seconds = 90, cadence_seconds = 10, batch_limit = 200, lease_ms = 30000, shards = 1, frame_push = true, edge_url = 'https://local-world.invalid/functions/v1/hr-accrue' where id`);
  let ticking = null, hearthAt = 0, jobsAt = 0;
  async function fireTick() {
    await db.query('select public.hr_tick_cron_run()');
    /* THE GREAT HEARTH'S MINUTE (1043 hr-hearthrise, pg_cron each minute in production): the shim runs no cron, so a burn never reached the
       fire here (played 2026-11-28: 461 Bones burned, the Hearth still read 0 / 5). Once a real minute, as production runs it. */
    if (Date.now() - hearthAt >= 60000 && (await db.query(`select to_regprocedure('public.hr_hearthrise_tick()') is not null as on`)).rows[0].on) {
      hearthAt = Date.now();
      await db.query('select public.hr_hearthrise_tick()');
    }
    /* THE TRADE JOBS' MINUTE (1073 hr-trade-jobs, pg_cron each minute in production): unswept here, a finished job never landed and held its
       hero out of every hunt for days (audit 2026-11-29 R-02, a harness gap production never had). Once a real minute, its own cron command,
       then hr-job-then's (1654): the training kept for after a job never started here (town review of the new UI, 2026-12-23). */
    if (Date.now() - jobsAt >= 60000) {
      jobsAt = Date.now();
      for (const name of ['hr-trade-jobs', 'hr-job-queue', 'hr-job-then']) {
        const job = (await db.query('select command from cron.job where jobname = $1', [name])).rows[0];
        if (job) await db.query(job.command);
      }
    }
    /* GLOBAL CHAT'S BATCH (1041 hr-chat-global, pg_cron every 5 s in production): unsent here, a Global line reached another page only on its
       next load (QA pass 11; the same harness gap). Its own cron command, with each fire's drain. */
    const chat = (await db.query(`select command from cron.job where jobname = 'hr-chat-global'`)).rows[0];
    if (chat) await db.query(chat.command);
    const { rows } = await db.query(`delete from net.http_request_queue returning headers, convert_from(body, 'UTF8') as body`);
    const answers = [];
    for (const r of rows) {
      const a = await engine(new Request(origin + '/functions/v1/hr-accrue', { method: 'POST', headers: r.headers, body: r.body }));
      answers.push({ status: a.status, body: await a.json().catch(() => null) });
    }
    await push.drain();
    return answers;
  }
  const tick = () => { ticking = ticking || fireTick().finally(() => { ticking = null; }); return ticking; };
  const tickMs = o.tickMs === undefined ? 10000 : o.tickMs;
  const ticker = tickMs ? setInterval(() => { tick().catch((e) => console.error('[local-world] tick: ' + e.message)); }, tickMs) : null;

  /* the ms the waits have moved the rows back since the last day turn (dayTurns only) */
  let waited = 0;
  const world = {
    url: origin + '/play.html', origin, db, offsite, reports, tick, pushed: () => push.pushed(),
    /** The client files this world was asked for: `served` (a Set of paths) and `missed` (every request answered 404). */
    asked,
    /** Skip `minutes` for every open hunt: move its clocks and world together, then settle the way the tick does. */
    async skip(minutes, how = {}) {
      if (!(minutes > 0)) throw new Error('local-world: skip(minutes) wants a positive number');
      const ms = Math.round(minutes * 60000);
      if (ticking) await ticking.catch(() => {});
      /* one transaction: a page's poll can never settle a session whose clocks moved and whose instance's did not */
      const moved = await db.transaction((tx) => moveClocks(tx, ms, how));
      jobsAt = 0;   // minutes passed: the trade jobs' sweep is due on the next fire, as pg_cron's would be
      return settleUp({ moved, minutes });
    },
    /** `minutes` pass for everyone: every open hunt as skip() moves it, and town time too (rest, crops, a bench job).
        With openWorld({ dayTurns: true }) a wait that carries the world past a UTC midnight also TURNS THE DAY (below). */
    async wait(minutes, how = {}) {
      if (!o.dayTurns) return world.skip(minutes, { ...how, town: true });
      let left = Math.round(minutes * 60000), out = null;
      while (left > 0) {
        /* the world's time is the server clock plus what the waits moved the rows back; a part never runs past its midnight */
        const lived = Date.now() + waited;
        const part = Math.min(left, DAY_MS - (lived % DAY_MS) + 1);
        out = await world.skip(part / 60000, { ...how, town: true });
        waited += part;
        left -= part;
        if (Math.floor((Date.now() + waited) / DAY_MS) > Math.floor(Date.now() / DAY_MS)) await world.turnDay();
      }
      return out;
    },
    /** THE DAY TURN (dayTurns; 2026-12-11, the coverage bot's frozen day): the server's clock catches up with the time the waits
        passed, and every stamp a wait moves moves forward by as much, so no age changes and nothing is settled twice: only the day
        keys (the store's day cap, bought hours, Tamsin's day, the Works' day, the ledger's day) read the new day, as production's do
        at midnight. A row no wait moves (the ledger's own created_at, a Trait's found_at) keeps its instant and reads as that much older. */
    async turnDay() {
      const ms = waited;
      if (!(ms > 0)) return { turned: 0 };
      serverClock.install();
      if (ticking) await ticking.catch(() => {});
      await db.transaction((tx) => moveClocks(tx, -ms, { town: true, away: true }));
      const pages = [...driver.contexts].flatMap((c) => c.pages());
      await Promise.all(pages.map((pg) => pg.evaluate(pageClock, clock.aheadMs + ms).catch(() => {})));
      serverClock.forward(ms);
      waited = 0;
      for (const c of driver.contexts) await c.addInitScript(pageClock, clock.aheadMs);
      return { turned: ms, now: new Date().toISOString() };
    },
    /** `n` days pass for everyone ON THE SERVER'S CLOCK (skip --days N): the clock the engine and the database read moves on a
        step at a time (a driven page's with it, first), and the world tick settles every step as production's does, so each
        settle, journal row and day key lands on the server time it would live. No row is moved. */
    async days(n) {
      if (!(n > 0 && n <= 31)) throw new Error('local-world: days(n) wants 0 < n <= 31');
      if (o.boot) throw new Error('local-world: a booted database keeps the machine clock; a day skip needs the PGlite world');
      serverClock.install();
      if (ticking) await ticking.catch(() => {});
      const total = Math.round(n * DAY_MS), from = Date.now();
      let steps = 0, fires = 0, last = { lagMs: 0, reasons: [] };
      for (let done = 0; done < total; steps++) {
        const pages = [...driver.contexts].flatMap((c) => c.pages());
        const step = Math.min(total - done, pages.length ? PAGE_STEP_MS : CLOCK_STEP_MS);
        done += step;
        /* a page mid-navigation has no document to move; its next one runs the init script below, and the next step moves it */
        await Promise.all(pages.map((pg) => pg.evaluate(pageClock, clock.aheadMs + step).catch(() => {})));
        serverClock.forward(step);
        last = await settleUp({});
        fires += last.fires;
      }
      for (const c of driver.contexts) await c.addInitScript(pageClock, clock.aheadMs);
      return { days: n, from: new Date(from).toISOString(), to: new Date().toISOString(), aheadMs: clock.aheadMs, steps, fires, lagMs: last.lagMs, reasons: last.reasons };
    },
    /** The server's clock as the engine and the database read it, ms (the wall clock until a day skip). */
    now: () => Date.now(),
    /** Run one scheduled job's own command, as pg_cron would (its shim runs nothing). */
    async cron(jobname) {
      const job = (await db.query('select command from cron.job where jobname = $1', [jobname])).rows[0];
      if (!job) throw new Error('local-world: no job named ' + jobname);
      const answer = (await db.query(job.command)).rows[0];
      await push.drain();
      return answer ? Object.values(answer)[0] : null;
    },
    play: (opts) => play(world, opts),
    /** The code this account's authenticator shows (`ahead` half minutes from now): its first one set up, checked or not. */
    codeOf: (uid, ahead = 0) => { const f = (auth.shim.userOfToken(uid).factors || [])[0]; return f ? totp(f.key, Math.floor(Date.now() / 30000) + ahead) : null; },
    async close() {
      if (ticker) clearInterval(ticker);
      if (ticking) await ticking.catch(() => {});
      for (const c of driver.contexts) await c.close().catch(() => {});
      driver.contexts.clear();
      if (driver.browser) await driver.browser.close().catch(() => {});
      for (const b of driver.scaled.values()) await (await b).close().catch(() => {});
      driver.scaled.clear();
      for (const b of driver.engines.values()) await b.then((x) => x.close()).catch(() => {});
      driver.engines.clear();
      push.close();
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
      unfence();
      await db.close().catch(() => {});
      serverClock.remove();
    },
  };
  /* Fire until every open hunt has caught up (a settle takes one slice of a long backlog) or has ended; leases are
     dropped between fires so the next one may claim the session at once. */
  async function settleUp(out) {
    let fires = 0, lagMs = 0, reasons = [];
    for (; fires < 400; fires++) {
      const answers = await tick();
      reasons = answers.map((a) => (a.body && a.body.hunts && a.body.hunts.reasons) || null).filter(Boolean);
      const bad = answers.find((a) => a.status !== 200);
      if (bad) throw new Error('local-world: the tick answered ' + bad.status + ' ' + JSON.stringify(bad.body));
      lagMs = Number((await db.query(`select coalesce(max(extract(epoch from now() - i.settled_to) * 1000), 0)::float8 as lag
        from public.hunt_sessions s join public.hunt_instances i on i.id = s.instance_id where s.ended_at is null`)).rows[0].lag);
      /* A skip fires faster than the clock: hr_apply's per-minute budget (240 an account, never reached in real time) reads the
         wall clock and would refuse rate_limited, six in a row a forfeit. The stretch a skip compresses is minutes long, so the count starts over. */
      await db.query(`delete from public.hr_rate_counters where bucket = 'apply'`);
      if (lagMs < 100000) break;
      await db.query('delete from public.hunt_tick_lease');
      /* each fire stands for minutes of the hunt's time: the per-user `apply` window (240 a minute, hr_rate_ok) starts
         afresh, or a party of one player's Heroes trips it in seconds of skip and forfeits (played 10-31: two Heroes of one
         account in the Sewer ended "server" after six rate_limited refusals; on the 10 s tick they make ~12 a minute) */
      await db.query(`delete from public.hr_rate_counters where bucket = 'apply'`);
    }
    return { ...out, fires: fires + 1, lagMs: Math.round(lagMs), reasons };
  }
  return world;
}

// ── THE DRIVER ───────────────────────────────────────────────────────────
const driver = { browser: null, scaled: new Map(), engines: new Map(), contexts: new Set() };
async function browserOf() {
  if (driver.browser && driver.browser.isConnected()) return driver.browser;
  const { chromium } = await import('playwright');
  const { launchOptions } = await import(pathToFileURL(join(ROOT, 'tests/_chrome.mjs')).href);
  driver.browser = await chromium.launch(launchOptions({ headless: true }));
  return driver.browser;
}
/* ANOTHER ENGINE (play({ engine: 'webkit' }), tools/qa/safari-walk.mjs): Playwright's own build of it, installed by `npx playwright install webkit`. */
function engineOf(engine) {
  if (!driver.engines.has(engine)) driver.engines.set(engine, import('playwright').then((pw) => pw[engine].launch({ headless: true })));
  return driver.engines.get(engine);
}
/* A DISPLAY SCALE AS WINDOWS SETS ONE (125 %, 150 %): Chromium's own device scale (--force-device-scale-factor, the page
   the window's size), never DevTools' deviceScaleFactor. Measured 2026-11-16: the emulation lays a 6 px border out at 7 CSS px
   at 1.25, where a real 125 % screen snaps it to 7 DEVICE px (5.6 CSS), so what it drew was not what a player sees.
   One browser per scale and window size, closed with the world. */
function scaledBrowserOf(scale, viewport) {
  const key = scale + '@' + viewport.width + 'x' + viewport.height;
  if (!driver.scaled.has(key)) driver.scaled.set(key, (async () => {
    const { chromium } = await import('playwright');
    const { launchOptions } = await import(pathToFileURL(join(ROOT, 'tests/_chrome.mjs')).href);
    return chromium.launch(launchOptions({ headless: true, args: ['--force-device-scale-factor=' + scale, '--window-size=' + viewport.width + ',' + viewport.height] }));
  })());
  return driver.scaled.get(key);
}

/** The sign-in form, and what the page draws once it is past it (the hero list, hero creation, the game or the closed notice), in either interface. */
export const SIGN_IN = 'form[data-auth="sign-in"], [data-id-screen="sign-in"] form';
export const HEROES = '.char-row, .id-heroes, .id-create, .hs-launchers, .ph-base, [data-closed-notice]';   // .ph-base: a phone's or a tablet's bottom (src/shell/widgets/phone-hud.js)
/** Does this page draw the new interface? */
export const isIron = (page) => page.evaluate(() => document.documentElement.getAttribute('data-ui') === 'iron');

/** A large window on a computer covers the row of window buttons: put away what lies over Hunts by its X, as a player does. */
export async function clearHunts(page) {
  const shut = page.locator('.hs-win:not([hidden], .is-leaving) [data-hs-close]:visible');
  for (let i = 0; i < 4 && !await page.isVisible('[data-hs-open="hunts"]') && await shut.count(); i++) {
    if (process.env.HR_WALK_SHOTS) await page.screenshot({ path: process.env.HR_WALK_SHOTS + '/covers-' + Date.now() + '.png' });
    await shut.last().click();
    await page.waitForTimeout(400);
  }
}
/** Sign `email` in from the screen the page stands on, by a player's own presses: the account is made first, once a run. */
export async function enterAccount(page, email) {
  await page.waitForSelector(SIGN_IN);
  /* a computer's screens (src/app/iron/), and the ones a phone or a tablet still draws */
  const iron = await isIron(page), F = iron ? '.id-win ' : '', to = iron ? 'data-id-go' : 'data-auth-go', send = iron ? '.id-main' : '.auth-submit';
  const fill = async (o) => { for (const [k, v] of Object.entries(o)) await page.fill(F + 'input[name=' + k + ']', v); await page.click(send); };
  if (!known.has(email)) {
    await page.click('[' + to + '="create"]');
    await page.waitForSelector(F + 'input[name=confirm]');
    await fill({ email, password: PASSWORD, confirm: PASSWORD });
    if (iron) await page.waitForSelector('[data-id-resend]');
    else await page.waitForFunction(() => /Check your email|seu e-mail|Sprawdź pocztę/.test(document.querySelector('.auth-message')?.textContent || ''));
    await page.click('[' + to + '="sign-in"]');
    await page.waitForSelector(SIGN_IN);
    known.add(email);
  }
  await fill({ email, password: PASSWORD });
  await page.waitForSelector(HEROES);
}

/** Make a hero in an empty slot from the hero list, or from hero creation, where a computer's new player lands. */
export async function makeHero(page, name, slot = 0, set = 'club') {
  if (!await isIron(page)) {
    await page.click('[data-app="create"][data-slot="' + slot + '"]');
    await page.fill('.hero-name', name);
    await page.click('.hero-way[data-hero-set="' + set + '"]');   // the pick at creation (GR-24): nothing is picked for the player
    return page.click('.hero-confirm');
  }
  if (!await page.$('.id-create')) {
    await page.click('[data-id-hero="' + slot + '"]');
    await page.click('[data-app="create"][data-slot="' + slot + '"]');
  }
  await page.click('[data-id-set="' + set + '"]');
  await page.fill('.id-create [name=hero]', name);
  await page.click('[data-id-enter]');
}

async function play(world, { account, viewport = { width: 1280, height: 720 }, touch = false, shots = null, scale = 1, locale = 'en-US', engine = 'chromium', device = null, fresh = false } = {}) {
  if (!/^[a-z0-9_-]{1,40}$/i.test(String(account || ''))) throw new Error('local-world: play({ account }) wants a plain name');
  /* scale: the display's devicePixelRatio (Windows laptops run 125-150 %: viewport 1536x864 at scale 1.25 is a 1920x1080
     panel); a touch screen keeps the emulation, which its viewport and touch need */
  const dpr = Number(scale) > 0 ? Number(scale) : 1;
  const real = dpr !== 1 && !touch;
  const browser = engine !== 'chromium' ? await engineOf(engine) : real ? await scaledBrowserOf(dpr, viewport) : await browserOf();
  /* device: one of Playwright's own descriptors (a phone's or a tablet's size, scale, touch and browser name), in place of the three above */
  /* a walk of the old windows (`// screen: tablet`, tests/_chrome.mjs): a touch screen with no mouse, which still draws them */
  const { ofTablet, classic } = await import(pathToFileURL(join(ROOT, 'tests/_chrome.mjs')).href), tablet = !touch && !device && ofTablet();
  const ctx = await browser.newContext(device ? { viewport: device.viewport, deviceScaleFactor: device.deviceScaleFactor, hasTouch: device.hasTouch, isMobile: device.isMobile, userAgent: device.userAgent, locale } : real ? { viewport: null, locale } : { viewport, deviceScaleFactor: dpr, hasTouch: !!touch || tablet, isMobile: !!touch, locale });
  driver.contexts.add(ctx);
  if ((touch || tablet) && !fresh && !device) await classic(ctx);
  const errors = [], offsite = [];
  const local = new URL(world.origin).host;
  await ctx.route((u) => u.host !== local && u.protocol !== 'data:' && u.protocol !== 'blob:', (r) => { offsite.push(r.request().url()); return r.abort(); });
  /* after a day skip a new tab opens on the server's day, as a real one would (before one, the page's clock is the browser's own) */
  if (clock.aheadMs) await ctx.addInitScript(pageClock, clock.aheadMs);
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);           // a busy machine: the steps wait, a dead end still fails
  page.setDefaultNavigationTimeout(180000);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  /* the most full reads the page ever had out together (src/session/one-load.js: one) */
  const full = { out: new Set(), peak: 0 };
  page.on('request', (r) => { if (/\/rpc\/hr_(load|boot)$/.test(r.url())) { full.out.add(r); full.peak = Math.max(full.peak, full.out.size); } });
  for (const e of ['requestfinished', 'requestfailed']) page.on(e, (r) => full.out.delete(r));
  page.on('framenavigated', () => full.out.clear());
  await page.goto(world.url, { waitUntil: 'load' });
  const email = account.toLowerCase() + '@local-world.test';
  await enterAccount(page, email);
  let n = 0;
  return {
    page, errors, offsite, email, full,
    text: () => page.evaluate(() => document.body.innerText),
    async shot(name) {
      if (!shots) return null;
      mkdirSync(shots, { recursive: true });
      const file = join(shots, String(++n).padStart(2, '0') + '-' + name + '.png');
      await page.screenshot({ path: file });
      return file;
    },
    /* the account's first hero (one hero first, Tyler RD-Q6 a: the rest come in the first screen's one press, which starts the Mill Cellar: enterHunt) */
    /* A new account's windows open one by one with its quests (src/data/quests.js), Hunts and Chat among them. A walk about something else plays an account done
       with them all, so every window answers; createHero's `{ quests: true }` keeps the quests, as a new player has them. */
    endQuests: () => world.db.query("insert into public.account_quests (user_id, quest_id, slot, paid) select u.id, q.quest_id, 0, '{0,1,2,3}' from auth.users u, public.hr_quests q where u.email = $1 on conflict do nothing", [email]),
    /* A NEW HERO STANDS AT THE HEARTH WITH ITS FIRST TASK TAKEN (src/app/first-entry.js): `{ task: true }` plays that, the first entry as a
       player meets it, and `{ hunt: true }` goes on into the Mill Cellar by the presses the coach names. The default refuses the page's
       one take (the server never sees it), for the walks that start with no task: the game's own refusal path. Harness only. */
    async createHero(name, slot = 0, set = 'club', { hunt = false, task = hunt, quests = false } = {}) {
      /* a recruit takes the first of these names nobody has, in an order the account's random id sets: a test hero called Wren was refused
         "name taken" in some runs and not in others (GitHub's three looks of 2027-01-01) */
      if (RECRUIT_GIVEN.includes(name)) throw new Error('local-world: createHero("' + name + '") is a name recruits take (RECRUIT_GIVEN, src/data/recruits.js): pick another');
      if (!quests) await this.endQuests();
      const FIRST = /\/rest\/v1\/rpc\/hr_tally_accept(\?|$)/;
      const refuse = (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'harness_town' }) });
      if (!task) await page.route(FIRST, refuse);
      await makeHero(page, name, slot, set);
      await page.waitForSelector('#panel-world[data-slot="' + slot + '"] .world-stage canvas').catch(async (e) => {
        e.message += ' (the creation screen says "' + await page.evaluate(() => (document.querySelector('.auth-message') || {}).textContent || '').catch(() => '') + '")';
        throw e;
      });
      await page.waitForSelector('.hs-launchers:visible, .ph-base');   // a phone keeps the computer's row, hidden, under its own
      if (!task) await page.unroute(FIRST, refuse);
      if (hunt) await this.enterHunt('mill_cellar');
    },
    /** Work by its key, and job `id` started: the bench of its trade on a computer, the jobs board on a touch screen. The window is left open. */
    async startJob(id) {
      const W = '[data-hs-win="skills-trade"]:not(.is-leaving) ';
      /* Work and its key open at Level 5 (key-locked.js), and a new hero has only ever worked */
      if (!await page.$('.hs-launchers :is([data-hs-too="skills-trade"], [data-hs-open="skills-trade"])')) await this.showEveryWindow();
      if (!await page.$(W)) await page.keyboard.press('g');
      if (await isIron(page)) {
        const line = W + '.wk-job[data-id="' + id + '"]';
        await page.waitForSelector(W + '.wk-tool');   // its code comes with the first press
        for (const b of await page.$$(W + '.wk-tool')) { if (await page.isVisible(line)) break; await b.click(); await page.waitForTimeout(150); }   // the bench that makes it
        await page.click(line);
        await page.click(W + '.wk-start:not([disabled])');
        return page.waitForSelector(W + '.wk-run:not([hidden])');
      }
      await page.click(W + '.hw-jobs-cat[data-jobs~="' + id + '"]');
      await page.click(W + '.hw-jobs-line[data-id="' + id + '"] .hw-jpick');
      await page.click(W + '.hw-job[data-id="' + id + '"] [data-hs-act="work-go"]:not([disabled])');
      return page.waitForSelector(W + '.hw-jobs-now.is-on');
    },
    /** Settings -> Show every window, as a player turns it on: a window the Path opens later (Work, at Level 5) then answers its key at once. */
    async showEveryWindow() {
      const box = '[data-hs-win="settings"] [data-sid="ui.showEveryWindow"]';
      await this.shutFirstScreen();   // Escape shuts it before it opens Settings
      await page.keyboard.press('Escape');
      await page.waitForSelector(box, { state: 'attached' });
      await page.$eval(box, (e) => { if (!e.checked) e.click(); });
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('[data-hs-win="settings"]'));
    },
    /** The first screen (src/app/first-entry.js) stands over a new party's hero on every entry until its hunt begins: put it away, as a player who shuts it. */
    async shutFirstScreen() {
      const first = '.hs-win:is([data-hs-win="characters"], [data-hs-win="recruit"]):not([hidden], .is-leaving)';
      for (let i = 0; i < 3 && await page.$(first); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
    },
    /** Hunts window -> the ground -> Enter (the same two presses a player makes). Entering the hunt it is in presses nothing. */
    async enterHunt(huntId) {
      const here = await page.waitForSelector('[data-hs-act="leave"]:not([hidden])', { timeout: 3000 }).then(() => true, () => false);
      const { HUNT_INDEX } = await import('../../src/data/hunts.js');
      if (here && (await page.evaluate(() => document.querySelector('.ht-name')?.textContent || '')) === (HUNT_INDEX[huntId] || {}).name) return;
      await this.shutFirstScreen();
      await clearHunts(page);
      await page.click('[data-hs-open="hunts"]');
      await page.click('.hw-hunt[data-hunt="' + huntId + '"]');
      await page.click('.hw-hunt-enter');
      /* a new player's first hunt is the four's: the press brings the first screen back (src/shell/coach-start.js), and its own press recruits them and starts the Cellar */
      const go = '.hs-win:not([hidden], .is-leaving) :is([data-hs-act="recruit-go"], [data-hs-act="recruit-send"])', out = '[data-hs-act="leave"]:not([hidden])';
      const next = await Promise.race([page.waitForSelector(out).then(() => ''), page.waitForSelector(go).then(() => go)]);
      if (next) {
        await page.click(go);
        /* on a computer that press only recruits: the Mill Cellar is then picked in Hunts like any ground (src/shell/quest-card.js, 2026-12-30) */
        if (/recruit-send/.test(go) && await page.evaluate(() => document.documentElement.getAttribute('data-ui') === 'iron')) {
          await page.waitForSelector('[data-hs-win="recruit"]:not(.is-leaving)', { state: 'detached' }).catch(() => {});
          if (!await page.isVisible('.hw-hunt[data-hunt="' + huntId + '"]')) await page.click('[data-hs-open="hunts"]');
          await page.click('.hw-hunt[data-hunt="' + huntId + '"]');
          await page.click('.hw-hunt-enter');
        }
      }
      await page.waitForSelector('[data-hs-act="leave"]');
    },
    /** The four's first hunt, played to its own end: about two minutes, home at Level 5. */
    async firstHunt() {
      await this.enterHunt('mill_cellar');
      /* on a computer the Gnawler's own card comes first, and its press opens the report */
      const report = page.locator('button:visible', { hasText: /^View Report$/ }).first(), summary = page.locator('[data-hs-win="hunt-summary"]').first();
      for (let i = 0; i < 6 && !await page.$('.hsum-card .hsum-title'); i++) {
        await world.skip(2);
        await report.or(summary).first().waitFor({ timeout: 15000 }).catch(() => null);
        if (await report.isVisible()) await report.click();
      }
      await page.waitForSelector('[data-hs-win="hunt-summary"] .hsum-card.is-on');
    },
    async reload() { await page.reload({ waitUntil: 'load' }); await page.waitForSelector(HEROES); },
    close: async () => { driver.contexts.delete(ctx); await ctx.close(); },
  };
}
const known = new Set();

// ── THE SMOKE ────────────────────────────────────────────────────────────
async function smoke({ shots, viewport, touch, site }) {
  const fails = [], t0 = Date.now();
  const step = (name, ok, got) => { console.log((ok ? '  ok   ' : '  RED  ') + name + (ok ? '' : ' -- ' + got) + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)'); if (!ok) fails.push(name); };
  const world = await openWorld({ tickMs: false, site, liveCalendar: true });
  step('world up: chain replayed and opened, engine loaded', true);
  try {
    const flag = (await world.db.query(`select enabled from public.hr_flags where key = 'closed_mode'`)).rows[0];
    step('the local chain is open', flag && flag.enabled === false, JSON.stringify(flag));
    const p = await world.play({ account: 'smoke', viewport, touch, shots });
    step('fresh account: created and signed in from the real screens', /Create Hero/.test(await p.text()), (await p.text()).slice(0, 120));
    await p.shot('characters');
    await p.createHero('Smokey', 0, 'club', { task: true });
    /* a new account's first screen is its party (src/app/first-entry.js): three recruits filled in, and one press that starts the first hunt */
    const card = await p.page.waitForSelector('.hs-win:is([data-hs-win="characters"], [data-hs-win="recruit"]):not([hidden], .is-leaving) :is([data-hs-act="recruit-go"], [data-hs-act="recruit-send"])', { timeout: 20000 }).then(() => true, () => false);
    await p.shot('town');
    const first = (await world.db.query(`select b.station_id, b.stand_no, (select count(*)::int from public.hunt_sessions) hunts from public.town_bodies b`)).rows[0];
    step('hero created, standing at the Hearth, the party to recruit on screen', card && first && first.station_id === 'hearth_square' && first.stand_no === 1 && first.hunts === 0, JSON.stringify({ card, first }));
    await p.enterHunt('mill_cellar');
    await p.shot('hunting');
    const sql = async (q) => (await world.db.query(q)).rows[0];
    const open0 = await sql(`select id, hunt_id, settled_to, ended_at from public.hunt_sessions where ended_at is null`);
    step('the server holds the Mill Cellar hunt', open0 && open0.hunt_id === 'mill_cellar', JSON.stringify(open0));
    /* THE CELLAR ENDS ITS HUNT AT LEVEL 5 (src/data/hunt-grounds.js endsAtLevel; the board's 2026-11-19 complete balance look, change 1): the
       fresh hero hunts on until it does. The end card opens by itself, says why, has no Hunt Again and names the next ground, and its
       button opens that ground in Hunts, where the second hunt goes: what a new player meets now. */
    /* (set v0.3.36) a fresh hero outgrows the Cellar in about 3 minutes (Kills 18, Level 1 -> 5), inside the first skip, so the skip that
       proves a hunting hero fights is the second hunt's, on a ground with no Level end (below) */
    const last = `select h.end_reason, h.ended_at, public.hr_level_of(h.user_id, h.slot) as lv from public.hunt_sessions h order by h.entered_at desc limit 1`;
    let closed = await sql(last);
    for (let i = 0; i < 8 && !closed.ended_at; i++) { await world.skip(5); closed = await sql(last); }
    step('the Cellar ends its own hunt at Level 5 (outgrown)', closed.end_reason === 'outgrown' && Number(closed.lv) >= 5, JSON.stringify(closed));
    /* on a computer the Gnawler's own card comes first, and its View Report opens the end card (as firstHunt) */
    const report = p.page.locator('button:visible', { hasText: /^View Report$/ }).first();
    await report.or(p.page.locator('.hsum-card .hsum-title')).first().waitFor({ timeout: 60000 }).catch(() => null);
    if (await report.isVisible()) await report.click();
    const ended = await p.page.waitForFunction(() => /Mill Cellar/.test(document.querySelector('.hsum-card')?.textContent || ''), null, { timeout: 60000 }).then(() => true, () => false);
    await p.shot('summary-outgrown');
    const summary = await p.page.evaluate(() => document.querySelector('.hsum-card')?.innerText.replace(/\s+/g, ' ') || '');
    const againOff = await p.page.evaluate(() => { const b = document.querySelector('[data-hs-win="hunt-summary"] [data-hs-act="again"]'); return !b || b.disabled; });
    /* The four hunted the Cellar together, so the card names all four at Level 5, asks nobody to recruit, and the next ground stands as its own row,
       "Next Hunting Ground" (never "Hunt on at", owner 2026-12-22) */
    const four = await sql(`select count(*)::int as n, min(public.hr_level_of(h.user_id, h.slot))::int as lv from public.hunt_sessions h where h.hunt_id = 'mill_cellar' and h.end_reason = 'outgrown'`);
    const five = (summary.match(/\b1 → 5 \+/g) || []).length;
    const lead = await p.page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win="hunt-summary"] button.is-primary')).filter((b) => b.offsetParent !== null).map((b) => b.textContent));
    const iron = await p.page.evaluate(() => document.documentElement.getAttribute('data-ui') === 'iron');
    let nextId;
    if (iron) {
      /* a computer's Hunt Report: the boss beaten, the four from Level 1 to 5, Close its one way out (no Hunt Again, nobody to recruit); then Hunts recommends the next ground */
      step('the Hunt Report: The Gnawler beaten in the Mill Cellar, the four at Level 5, nobody to recruit, no Hunt Again',
        ended && /The Gnawler Defeated/i.test(summary) && !lead.includes('Recruit Party') && (summary.match(/\b1 → 5\b/g) || []).length >= 4 && four.n === 4 && four.lv >= 5 && againOff,
        JSON.stringify({ againOff, lead, four, summary: summary.slice(0, 400) }));
      await p.page.locator('[data-hs-win="hunt-summary"] button:visible', { hasText: /^Close$/ }).first().click();
      await p.page.click('[data-hs-open="hunts"]');
      nextId = await p.page.waitForFunction(() => { const li = Array.from(document.querySelectorAll('.hw-hunt[data-hunt]')).find((x) => /Recommended/.test(x.textContent)); return li && li.dataset.hunt; }, null, { timeout: 20000 })
        .then((h) => h.jsonValue(), () => null);
      step('Hunts recommends the next ground: the Sewer or the Thicket', ['millrace_sewer', 'meadowbrook_thicket'].includes(nextId), String(nextId));
      await p.page.click(`.hw-hunt[data-hunt="${nextId}"]`);
      await p.shot('next-ground');
    } else {
      /* the next ground is the one the Hunts advice names for this hero (the Thicket or the Sewer, by way), not a fixed row */
      nextId = { 'Meadowbrook Thicket': 'meadowbrook_thicket', 'The Sewer': 'millrace_sewer' }[(/Next Hunting Ground (Meadowbrook Thicket|The Sewer)/.exec(summary) || [])[1]];
      /* why, in the card's own words (src/data/text/summary.js end_outgrown, summary-model.js), at the Cellar's Level */
      const why = (await import('../../src/data/text/summary.js')).SUMMARY_TEXT.end_outgrown.replace('{level}', '5');
      step('the end card opens by itself: why, the four at Level 5, the next ground, nobody to recruit, no Hunt Again',
        ended && /Level XP/.test(summary) && summary.includes(why) && !!nextId
        && !lead.includes('Recruit Party') && five === 4 && four.n === 4 && four.lv >= 5 && againOff,
        JSON.stringify({ againOff, lead, five, four, summary: summary.slice(0, 400) }));
      /* this walk goes on alone. Go on alone walks through town (back-in-town.js aloneWay, the designer's 2026-12-10 re-read): while the coach
         holds a town card the summary closes into town with that card up, and the player opens Hunts from the top bar as any town visit does;
         with no town card left it opens Hunts on that ground (a link, goto.js). Either way the second hunt goes there (on a phone the ground's
         page stands over the list, so its row is attached, not shown) */
      await p.page.click('[data-hs-win="hunt-summary"] .hsum-step[data-step="ground"] [data-hs-act="town"]');
      const picked = () => p.page.waitForSelector(`.hw-hunt.is-picked[data-hunt="${nextId}"]`, { state: 'attached', timeout: 15000 }).then(() => true, () => false);
      let shown = await picked();
      const town = shown ? null : await p.page.evaluate(() => ({
        summaryClosed: !document.querySelector('[data-hs-win="hunt-summary"] .hsum-card')?.offsetParent,
        coach: (document.querySelector('.hs-pointer')?.innerText || '').replace(/\s+/g, ' ').slice(0, 120),
      }));
      await p.shot('next-ground');
      if (town && town.summaryClosed) {
        await p.page.click('[data-hs-open="hunts"]');
        await p.page.click(`.hw-hunt[data-hunt="${nextId}"]`);
        shown = await picked();
      }
      step('Go on alone: into town while a coach card waits, then Hunts on that ground', shown && (!town || town.summaryClosed),
        JSON.stringify({ town, picked: await p.page.evaluate(() => Array.from(document.querySelectorAll('.hw-hunt.is-picked')).map((li) => li.dataset.hunt).join()) }));
    }
    /* A second hunt, on that ground, skipped further than the first one lasted: still the newest, so the analyzer reads IT (the skip moves
       ended sessions too; without that the open hunt's entered_at fell behind the ended one's and read "Hunt Ended"). */
    await p.page.click('.hw-hunt-enter');
    await p.page.waitForSelector('[data-hs-act="leave"]');
    const open1 = await sql(`select hunt_id from public.hunt_sessions where ended_at is null`);
    step('the second hunt is the next ground', open1 && open1.hunt_id === nextId, JSON.stringify(open1));
    /* Two skips: the second starts with packs dead, and their respawn clocks live in the world JSON. A skip that left them
       behind (the mutant this arm was proved on) keeps those packs away for the whole skip and the hero runs out of monsters.
       15 min in all, further than the Cellar hunt lasted. */
    await world.skip(5);
    const fight = `select (select level_xp::bigint from public.player_state limit 1) as xp,
      (select count(*)::int from public.player_ledger where kind = 'combat') as rows, (select coalesce(sum(gold), 0)::bigint from public.player_ledger where kind = 'combat') as gold`;
    const before = await sql(fight);
    const skipped = await world.skip(10);
    console.log('       ' + JSON.stringify(skipped));
    step('skip 10 min: the real tick settled it, no backlog left', skipped.moved === 4 && skipped.lagMs < 100000, JSON.stringify(skipped));
    const after = await sql(fight);
    /* (lane/scale-early-grounds) a kill pays a share of the hero's own Level by the hours a Level takes; the claim is that it fought IN this
       skip (a skip of the clocks alone idles): Level XP, combat rows and their coin all moved during it */
    step('the hero FOUGHT through the skip (Level XP, kills and their coin in 10 min; a skip of the clocks alone idles)',
      Number(after.xp) > Number(before.xp) && after.rows > before.rows && Number(after.gold) > Number(before.gold), JSON.stringify({ before, after, pushed: world.pushed() }));
    await p.page.waitForFunction(() => /\d/.test(document.querySelector('[data-hs-widget="analyzer"]')?.textContent || ''), null, { timeout: 30000 }).catch(() => {});
    await p.shot('after-skip');
    const newest = await sql(`select (public.hr_hunt_analyzer_of(s.user_id, s.slot, null)->'session'->>'ended_at') is null as open
      from public.hunt_sessions s where s.ended_at is null`);
    step('a skip keeps history in order: the open hunt is still the newest session', newest && newest.open === true, JSON.stringify(newest));
    for (let ask = 0; ask < 2; ask++) await p.page.click('[data-hs-act="leave"]');
    const nextName = nextId === 'millrace_sewer' ? 'The Sewer' : 'Meadowbrook Thicket';
    const left = await p.page.waitForFunction((name) => (document.querySelector('.hsum-card')?.textContent || '').includes(name), nextName, { timeout: 60000 }).then(() => true, () => false);
    await p.shot('summary');
    const closed2 = await sql(`select end_reason from public.hunt_sessions order by entered_at desc limit 1`);
    step('leave -> the summary opens, and the server ended the hunt (left)', left && closed2.end_reason === 'left', JSON.stringify(closed2));
    if (iron) await p.page.click('[data-hs-win="hunt-summary"] [data-hs-close]');   // the report stands alone: the dock is back once it closes
    const bagOf = async () => {
      await p.page.click('[data-hs-open="inventory"]');
      await p.page.waitForSelector('.hw-pocket[data-item]');
      return p.page.evaluate(() => Array.from(document.querySelectorAll('.hw-pocket[data-item]')).map((li) => li.getAttribute('data-item') + ' ' + li.innerText.trim()).sort().join('|'));
    };
    const bag = await bagOf();
    await p.shot('bag');
    await p.reload();
    await p.page.waitForFunction(() => !!document.querySelector('.hs-launchers') || !!document.querySelector('[data-app="play"]'));
    if (await p.page.$('[data-app="play"]')) await p.page.click('[data-app="play"]');
    await p.page.waitForSelector('.hs-launchers');
    const again = await bagOf();
    await p.shot('bag-after-reload');
    step('reload: the bag comes back from the server, loot included', /bones /.test(bag) && bag === again, bag + ' VS ' + again);
    const rest = `select public.hr_stamina_of(user_id, slot, now())::bigint as ms, public.hr_stamina_cap(user_id, slot, now())::bigint as cap from public.player_state limit 1`;
    const tired = await sql(rest);
    await world.wait(30);
    const rested = await sql(rest);
    /* 30 min back, or up to the day's cap when the hero was nearer full than that (a fast Cellar leaves a hero 29 min under a Premium 12 h) */
    step('a wait rests a hero in town (30 min of stamina back, or full)', Number(rested.ms) - Number(tired.ms) >= Math.min(29 * 60000, Number(tired.cap) - Number(tired.ms)) && Number(rested.ms) <= Number(rested.cap), JSON.stringify({ tired, rested }));
    step('no console errors', p.errors.length === 0, p.errors.slice(0, 5).join(' | '));
    step('every client file the page asked for was served (' + world.asked.served.size + ' files' + (site ? ' from ' + site : '') + ', ' + world.asked.missed.length + ' answered 404)',
      world.asked.served.size > 100 && world.asked.missed.length === 0, Array.from(new Set(world.asked.missed)).slice(0, 8).join(' | '));
    step('one full read at a time', p.full.peak === 1, p.full.peak + ' out together');
    step('nothing left the machine', p.offsite.length === 0 && world.offsite.length === 0, [...p.offsite, ...world.offsite].slice(0, 5).join(' | '));
  } catch (e) {
    step('the walk finished', false, e && e.stack || e);
  } finally {
    await world.close();
  }
  console.log(fails.length ? 'local-world smoke: RED (' + fails.length + ') in ' + Math.round((Date.now() - t0) / 1000) + ' s'
    : 'local-world smoke: green in ' + Math.round((Date.now() - t0) / 1000) + ' s');
  return fails.length ? 1 : 0;
}

// ── THE SELFTEST ─────────────────────────────────────────────────────────
async function selftest() {
  const fails = [];
  const self = fileURLToPath(import.meta.url);
  const env = { ...process.env, HR_ENGINE_DB_URL: 'postgres://x@db.' + PRODUCTION_REF + '.supabase.co:6543/postgres' };
  const r = spawnSync(process.execPath, [self, 'smoke'], { env, encoding: 'utf8', timeout: 60000 });
  if (r.status !== REFUSED || !/HR_ENGINE_DB_URL/.test(r.stderr) || r.stderr.includes(PRODUCTION_REF)) fails.push('an env value naming production did not refuse by name: exit ' + r.status + ' ' + r.stderr.slice(0, 200));
  const T = Date.UTC(2026, 9, 30);
  const moved = shiftEpochs({ v: 1, s: 99, w: [T, 'x', [T + 5, 12]], u: [[{ respawnAtMs: T + 9 }, 1200, null]] }, 60000);
  if (JSON.stringify(moved) !== JSON.stringify({ v: 1, s: 99, w: [T - 60000, 'x', [T + 5 - 60000, 12]], u: [[{ respawnAtMs: T + 9 - 60000 }, 1200, null]] })) fails.push('shiftEpochs moved the wrong values: ' + JSON.stringify(moved));
  /* THE SKIP KEEPS A BLESSING'S ORDER (audit 2026-11-15): moveClocks on a planted database holding the columns it reads. A hero
     enters at T, buys a Blessing at T + 1 min, settles to T + 2 min; a 30 min skip must leave the Blessing between the two. */
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite();
  try {
    const at = (min) => new Date(T + min * 60000).toISOString();
    await pg.exec(`create table public.hunt_sessions (id int primary key, instance_id int, user_id int, slot int, entered_at timestamptz, settled_to timestamptz, ended_at timestamptz, state jsonb);
      create table public.hunt_instances (id int primary key, settled_to timestamptz, world jsonb);
      create table public.player_state (user_id int, slot int, stamina_at timestamptz, client_state jsonb, active_kind text, active_since timestamptz, accrued_to timestamptz);
      create table public.player_blessings (user_id int, slot int, tier int, bought_at timestamptz);
      create table public.account_farm_plots (planted_at timestamptz, waterings timestamptz[]);
      create table public.hr_rate_counters (window_start timestamptz);`);
    await pg.query(`insert into public.hunt_sessions values (1, 1, 7, 0, $1, $2, null, '{}'), (2, null, 7, 1, $1, $1, $1, '{}')`, [at(0), at(2)]);
    await pg.query(`insert into public.hunt_instances values (1, $1, '{}')`, [at(2)]);
    await pg.query(`insert into public.player_blessings values (7, 0, 1, $1), (7, 1, 2, $1)`, [at(1)]);
    await pg.transaction((tx) => moveClocks(tx, 30 * 60000, {}));
    const rows = (await pg.query(`select (select settled_to from public.hunt_sessions where id = 1) as settled,
      array_agg(b.bought_at order by b.slot) as bought from public.player_blessings b`)).rows[0];
    const want = Date.parse(at(1 - 30));
    if (!rows.bought.every((d) => new Date(d).getTime() === want)) fails.push('a skip left player_blessings.bought_at behind: ' + JSON.stringify(rows.bought) + ' (want ' + at(1 - 30) + ')');
    if (new Date(rows.settled).getTime() !== Date.parse(at(2 - 30))) fails.push('a skip did not move the open hunt: ' + JSON.stringify(rows.settled));
    /* A WAIT TAKES A JOB'S WORK DAY OVER MIDNIGHT WITH ITS START (QA pass 14: a job's start moved into yesterday's used-up day made nothing).
       Hero 7/2 started a job 30 min after midnight T and hero 7/3 one 2 h after; a 60 min wait moves 7/2's stored day back one day, 7/3's not */
    await pg.exec(`alter table public.player_state add column work_day date;
      create table public.trade_jobs (user_id int, slot int, started_at timestamptz, ends_at timestamptz, settled_at timestamptz);`);
    await pg.query(`insert into public.player_state (user_id, slot, work_day) values (7, 2, $1::date), (7, 3, $1::date)`, [at(-60)]);
    await pg.query(`insert into public.trade_jobs values (7, 2, $1, $2, null), (7, 3, $3, $4, null)`, [at(30), at(40), at(120), at(130)]);
    await pg.transaction((tx) => moveClocks(tx, 60 * 60000, { town: true }));
    const days = (await pg.query(`select slot, work_day::text as d from public.player_state where slot in (2, 3) order by slot`)).rows.map((r) => r.d);
    const starts = (await pg.query(`select started_at from public.trade_jobs order by slot`)).rows.map((r) => new Date(r.started_at).getTime());
    if (JSON.stringify(days) !== JSON.stringify([at(-60 - 1440).slice(0, 10), at(-60).slice(0, 10)]) || starts[0] !== Date.parse(at(-30)) || starts[1] !== Date.parse(at(60)))
      fails.push('a wait across midnight left a job\'s work day behind its start: ' + JSON.stringify({ days, starts: starts.map((x) => new Date(x).toISOString()) }));
    /* A LEVER'S HOLD MOVES WITH THE HUNT (QA pass 6, a reserve set mid-hunt): a setup hold (1005) and a party's hold seat (1053), each one
       minute past the hunt's settled point, are still one minute past it after a skip in view and after one away (the browser closed) */
    await pg.exec(`create table public.hunt_setup_holds (session_id int, until timestamptz, setup jsonb, primary key (session_id, until));
      create table public.hunt_rule_holds (session_id int, until timestamptz);
      create table public.hunt_parties (id int primary key, hold_seat int, hold_seat_was int, hold_seat_from timestamptz)`);
    const settledNow = async () => new Date((await pg.query(`select settled_to from public.hunt_sessions where id = 1`)).rows[0].settled_to).getTime();
    const s0 = await settledNow();
    await pg.query(`insert into public.hunt_setup_holds values (1, $1, '{"gold_floor": 300}'), (2, $1, '{}')`, [new Date(s0 + 60000).toISOString()]);
    await pg.query(`insert into public.hunt_rule_holds values (3, $1)`, [new Date(s0 + 60000).toISOString()]);
    await pg.query(`insert into public.hunt_parties values (1, 2, 1, $1), (2, 0, null, null)`, [new Date(s0 + 60000).toISOString()]);
    for (const [path, how] of [['in view', {}], ['away', { away: true }]]) {
      await pg.transaction((tx) => moveClocks(tx, 20 * 60000, how));
      const s = await settledNow();
      const held = (await pg.query(`select until from (select session_id, until from public.hunt_setup_holds union all select session_id, until from public.hunt_rule_holds) h order by session_id`)).rows.map((r) => new Date(r.until).getTime() - s);
      const seat = (await pg.query(`select hold_seat_from from public.hunt_parties order by id`)).rows.map((r) => (r.hold_seat_from === null ? null : new Date(r.hold_seat_from).getTime() - s));
      if (s !== s0 - (path === 'in view' ? 1 : 2) * 20 * 60000 || held.some((d) => d !== 60000) || seat[0] !== 60000 || seat[1] !== null) {
        fails.push('a skip ' + path + ' left a lever\'s hold behind the hunt (want each 60000 ms past its settled point): ' + JSON.stringify({ held, seat, moved: s0 - s }));
      }
    }
    /* AN ABSENCE AGES THE SERVER'S WATCHED MARK (1060-watched-stamp.sql) as it ages the page's stamp; a skip in view leaves it */
    await pg.exec(`create table public.hunt_watch (user_id int, slot int, mark jsonb, at timestamptz, away jsonb, back timestamptz)`);
    await pg.query(`insert into public.hunt_watch values (7, 0, $1, $2, null, null)`, [JSON.stringify({ s: 'x', at: T + 120000, xp: 5 }), at(2)]);
    await pg.transaction((tx) => moveClocks(tx, 30 * 60000, {}));
    const still = (await pg.query(`select mark, at from public.hunt_watch`)).rows[0];
    if (still.mark.at !== T + 120000 || new Date(still.at).getTime() !== T + 120000) fails.push('a skip in view moved the watched mark: ' + JSON.stringify(still));
    await pg.transaction((tx) => moveClocks(tx, 30 * 60000, { away: true }));
    const aged = (await pg.query(`select mark, at, away from public.hunt_watch`)).rows[0];
    if (aged.mark.at !== T + 120000 - 30 * 60000 || new Date(aged.at).getTime() !== T + 120000 - 30 * 60000 || aged.mark.xp !== 5 || aged.away !== null) {
      fails.push('an absence did not age the watched mark (and only its clocks): ' + JSON.stringify(aged));
    }
    /* THE PAGE'S KEPT HUNT REPORTS MOVE TOO: the hunt that ended before the running one began still ends before it after a wait */
    await pg.query(`insert into public.player_state (user_id, slot, client_state) values (7, 9, $1)`, [JSON.stringify({ huntSummaries: [{ id: 'a', at: T, ms: 60000, kills: 49 }], other: T })]);
    await pg.transaction((tx) => moveClocks(tx, 30 * 60000, {}));
    const kept = (await pg.query(`select client_state as c from public.player_state where slot = 9`)).rows[0].c;
    if (kept.huntSummaries[0].at !== T - 30 * 60000 || kept.huntSummaries[0].ms !== 60000 || kept.huntSummaries[0].kills !== 49 || kept.other !== T) fails.push('a wait left a kept Hunt Report behind (and may move only its clock): ' + JSON.stringify(kept));
    /* THE REPORT'S DRY INSTANT AND THE EVENT ROWS MOVE WITH entered_at (audit 2026-11-29b B-04: "Out of Cooked Shrimp at 3 h 18 min") */
    await pg.exec(`create table public.hunt_session_tally (session_id int primary key, report jsonb not null default '{}'::jsonb);
      create table public.hunt_session_events (id int primary key, session_id int, at timestamptz)`);
    await pg.query(`insert into public.hunt_session_tally values (1, $1)`, [JSON.stringify({ close: 2, dry: { cooked_shrimp: T + 18 * 60000 } })]);
    await pg.query(`insert into public.hunt_session_events values (1, 1, $1)`, [at(18)]);
    const e0 = Date.parse((await pg.query(`select entered_at from public.hunt_sessions where id = 1`)).rows[0].entered_at);
    await pg.transaction((tx) => moveClocks(tx, 180 * 60000, {}));
    const t1 = (await pg.query(`select (select entered_at from public.hunt_sessions where id = 1) as e, (select report from public.hunt_session_tally) as r,
      (select at from public.hunt_session_events) as a`)).rows[0];
    const off = (x) => x - new Date(t1.e).getTime();
    if (new Date(t1.e).getTime() !== e0 - 180 * 60000 || off(t1.r.dry.cooked_shrimp) !== 18 * 60000 + (T - e0) || t1.r.close !== 2
        || off(new Date(t1.a).getTime()) !== 18 * 60000 + (T - e0)) {
      fails.push('a skip left the report\'s dry instant or the event rows behind entered_at: ' + JSON.stringify(t1));
    }
  } finally { await pg.close(); }
  /* THE SERVER'S CLOCK (a day skip, audit 2026-11-29b H-1): a day on, the database's now() and current_date, Date.now(), a bare
     new Date() and Date() read one day; removed, the wall again. A planted PGlite: its wasm clock is the JS one. */
  const pc = new PGlite();
  const RealDate = globalThis.Date;
  try {
    const wall = () => performance.timeOrigin + performance.now();
    const read = async () => (await pc.query(`select (extract(epoch from now()) * 1000)::float8 as ms, current_date::text as day`)).rows[0];
    const utcDay = (ms) => new RealDate(ms).toISOString().slice(0, 10);
    await read();
    serverClock.install();
    serverClock.forward(DAY_MS);
    /* THE HOST'S ZONE, PLANTED (2026-11-30: red at 04:43 UTC on the dev PC, Etc/GMT+6, green on CI's UTC). A machine may sit in any
       zone; UTC-12 and UTC+14 between them put current_date off the UTC day at every hour. Each is planted as a host's would be, then
       the world's own serverZone, and the day must be the server's UTC day each time. */
    /* the zone's own offset too, now and at midsummer, so a pin that only agrees with UTC at this hour or season is still red */
    const offsets = async () => (await pc.query(`select extract(timezone from now())::int as now_s, extract(timezone from timestamptz '2026-07-01 00:00+00')::int as july_s`)).rows[0];
    const zones = [];
    for (const z of ['Etc/GMT+12', 'Etc/GMT-14']) {
      await pc.exec(`set time zone '${z}'`);
      const host = await read();
      await serverZone(pc);
      const pinned = await read();
      zones.push({ z, host: host.day, day: pinned.day, want: utcDay(pinned.ms), ...await offsets() });
    }
    if (zones.some((x) => x.day !== x.want || x.now_s !== 0 || x.july_s !== 0)) {
      fails.push('a day on, current_date is not the server\'s UTC day under a host\'s zone: ' + JSON.stringify(zones));
    }
    if (!zones.some((x) => x.host !== x.want)) fails.push('the planted host zones never moved the day: the zone arm proves nothing ' + JSON.stringify(zones));
    const db = await read(), w = wall() + DAY_MS;
    const off = { db: db.ms - w, now: Date.now() - w, made: new Date().getTime() - w, said: Date.parse(Date()) - w };
    /* the day is read off the database's own instant (db.ms, already held to the wall plus a day): against `w`, read a moment later, a
       run that crossed a UTC midnight between the two reads went red with every clock in step (lane/b-econ2-skip) */
    const want = utcDay(db.ms), made = new Date() instanceof RealDate;
    if (Object.values(off).some((x) => Math.abs(x) > 2000) || db.day !== want || !made) {
      fails.push('a day on, the clocks disagree with the wall plus a day: ' + JSON.stringify({ off, day: db.day, want, made }));
    }
    let back = false;
    try { serverClock.forward(-1); } catch { back = true; }
    if (!back || serverClock.aheadMs() !== DAY_MS) fails.push('the server clock moved back (or by more than it was told): ' + serverClock.aheadMs());
    serverClock.remove();
    const after = await read();
    if (globalThis.Date !== RealDate || Math.abs(Date.now() - wall()) > 2000 || Math.abs(after.ms - wall()) > 2000 || serverClock.aheadMs() !== 0) {
      fails.push('remove() left the clock off the wall: ' + JSON.stringify({ now: Date.now() - wall(), db: after.ms - wall(), same: globalThis.Date === RealDate }));
    }
    /* the page's copy, in a realm of its own: the page's Date a day on, and a second call moves only its offset */
    const realm = createContext({});
    const page = runInContext('(' + pageClock + ')(' + DAY_MS + '); (' + pageClock + ')(' + 2 * DAY_MS + '); [Date.now(), new Date().getTime()]', realm);
    if (page.some((x) => Math.abs(x - (wall() + 2 * DAY_MS)) > 2000)) fails.push('the page clock is not two days on: ' + JSON.stringify(page.map((x) => x - wall())));
  } finally { serverClock.remove(); globalThis.Date = RealDate; await pc.close(); }
  for (const f of fails) console.log('  RED  ' + f);
  console.log(fails.length ? 'local-world --selftest: RED' : 'local-world --selftest: production refused by name; the mover moves epochs and nothing else; a skip keeps a Blessing before the window it was bought for and a lever\'s hold past the window it holds; a day skip moves the database\'s clock, the engine\'s and the page\'s together');
  return fails.length ? 1 : 0;
}

// ── THE CLI ──────────────────────────────────────────────────────────────
const { isMain } = await import(pathToFileURL(join(ROOT, 'tests/_is-main.mjs')).href);
if (isMain(import.meta.url)) {
  process.on('uncaughtException', (e) => { console.error('local-world: HARNESS: ' + String(e && e.message || e).split('\n')[0]); process.exit(2); });
  process.on('unhandledRejection', (e) => { console.error('local-world: HARNESS: ' + String(e && e.message || e).split('\n')[0]); process.exit(2); });
  const args = process.argv.slice(2);
  const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  if (args.includes('--selftest')) process.exit(await selftest());
  refuseProduction();
  const cmd = args[0];
  if (cmd === 'smoke') {
    const [w, h] = String(opt('--viewport') || '1280x720').split('x').map(Number);
    const code = await smoke({ shots: opt('--shots') ? resolvePath(opt('--shots')) : null, viewport: { width: w, height: h }, touch: args.includes('--touch'), site: opt('--site') });
    process.exit(code);
  } else if (cmd === 'serve') {
    const world = await openWorld({ port: Number(opt('--port') || 8787), tickMs: args.includes('--no-tick') ? false : 10000, liveFiles: true, site: opt('--site'), liveCalendar: true });
    console.log('local-world: open ' + world.url + '   (Ctrl-C ends the world; nothing is kept)');
  } else if (cmd === 'skip' || cmd === 'wait') {
    const days = args.includes('--days') ? Number(opt('--days')) : null;
    /* a day skip moves the clock for everyone, a driven page's too: there is no stamp left behind to age (see the header) */
    if (days !== null && args.includes('--away')) { console.error('local-world: --days moves the server clock for everyone; --away is for a minute skip (see the header)'); process.exit(2); }
    const path = days !== null ? '/__world/days?n=' + days : '/__world/' + cmd + '?minutes=' + Number(args[1]) + (args.includes('--away') ? '&away=1' : '');
    const res = await fetch('http://127.0.0.1:' + Number(opt('--port') || 8787) + path);
    console.log(await res.text());
    process.exit(res.ok ? 0 : 1);
  } else {
    console.error('usage: node tools/qa/local-world.mjs smoke | serve | skip <minutes> | wait <minutes> | skip --days <n> | --selftest (see the header)');
    process.exit(2);
  }
}
