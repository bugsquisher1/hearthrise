#!/usr/bin/env node
// ci-step: in-page-78 | A day skip, played - a hunt across a UTC midnight, the day's allowance reset
// ci-run: node tools/mutant-gate.mjs node tests/day-skip-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/day-skip-world.mjs — A DAY SKIP CROSSES A UTC MIDNIGHT THE WAY LIVE DOES: THE SERVER'S CLOCK MOVES, NO ROW DOES.
//
//   node tests/day-skip-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness
//
// tools/qa/local-world.mjs world.days(n) (`skip --days N`): the real play.html and hr-accrue engine on the replayed chain, a
// brand-new account from the sign-in screen. Nothing is set by hand: the gold given is the start purse, the Level the Cellar's own.
// Audit 2026-11-29b H-1: a skip moved rows back and never crossed a day key, so the auditor aged ledger rows by hand.
//
//   DS-1  days(1) moves the database's now() and current_date, the engine's Date.now() and the driven page's clock one day on together;
//         current_date is the UTC day, the session in production's zone on any machine (local-world SERVER_ZONE)
//   DS-2  A DAY CAP RESETS: the Weighhouse's daily gift (hr_town_works_view per_day) given into on day D reads given 100 there; after the
//         day the server's own view reads given 0 and the whole per_day left, and the next gift counts on the new day alone
//   DS-3  a hunt across the midnight is settled as it goes: every combat row journalled within two steps of its window's end, so the
//         windows before midnight land on day D and the ones after on D+1, the supply buys on each day's own count, and the Cellar
//         ends itself (outgrown), never "server" (too_many_buys was H-1's end)
//   DS-4  the driven page stays signed in across the day (no refused call, no console error) and reloads into town on the server's day
//   DS-5  close() puts the process's clock back on the wall; nothing left the machine
// mutant-anchors: none: a walk of the real game (the clock rule's own proof is local-world.mjs --selftest)
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve as resolvePath } from 'node:path';
import { openWorld, serverClock } from '../tools/qa/local-world.mjs';

const DAY = 86400000;
const args = process.argv.slice(2);
const shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
if (shots) mkdirSync(shots, { recursive: true });
const fails = [];
const t0 = performance.now();
const step = (name, ok, got) => {
  console.log((ok ? '  ok   ' : '  RED  ') + name + (ok ? '' : ' -- ' + String(got).slice(0, 700)) + '  (' + Math.round((performance.now() - t0) / 1000) + ' s)');
  if (!ok) fails.push(name);
};
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

const world = await openWorld({ tickMs: false });
step('world up: chain replayed and opened, engine loaded', true);
let code = 0;
try {
  const sql = async (q, a) => (await world.db.query(q, a)).rows;
  const p = await world.play({ account: 'dayskip', shots });
  const refused = [];
  p.page.on('response', (r) => { if (r.status() >= 400) refused.push(r.status() + ' ' + r.url().replace(/^.*\/(rpc|functions\/v1)\//, '')); });
  await p.createHero('Dayla');
  const uid = (await sql("select user_id from public.character_names where name = 'Dayla'"))[0].user_id;
  /* the account's own calls, beside the page, as a second device would make them (two tabs are two sessions, src/session/config.js) */
  const post = async (path, body, bearer) => {
    const r = await fetch(world.origin + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(bearer ? { authorization: 'Bearer ' + bearer } : {}) }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  const signIn = async () => (await post('/auth/v1/token?grant_type=password', { email: p.email, password: 'local-world-password' })).body.access_token;
  const works = async (token) => (await post('/rest/v1/rpc/hr_town_works_view', { p_slot: 0 }, token)).body;
  const give = async (token) => (await post('/rest/v1/rpc/hr_town_works_give', { p_slot: 0, p_project: 'weighhouse', p_amount: 100, p_idem: randomUUID() }, token)).body;
  /* the day as the server keys it: current_date in the session's zone, which must be production's UTC (local-world SERVER_ZONE), now and at midsummer */
  const dbNow = async () => (await sql(`select (extract(epoch from now()) * 1000)::float8 as ms, current_date::text as day,
    extract(timezone from now())::int as zone_s, extract(timezone from timestamptz '2026-07-01 00:00+00')::int as july_s`))[0];
  const pageNow = () => p.page.evaluate(() => Date.now());

  /* the four's first hunt is about two minutes, so the hunt that crosses midnight is their second: The Sewer */
  await p.firstHunt();

  /* TEN MINUTES BEFORE THE NEXT UTC MIDNIGHT, on the server's clock, so the hunt below runs across it whatever the wall says */
  let lead = Math.ceil(Date.now() / DAY) * DAY - Date.now() - 10 * 60000;
  if (lead < 5 * 60000) lead += DAY;
  await world.days(lead / DAY);
  /* a page open across a day skip reloads (the header: its monotonic clock and timers ran on the wall) */
  const reload = async () => {
    await p.reload();
    await p.page.waitForFunction(() => !!document.querySelector('.hs-launchers') || !!document.querySelector('[data-app="play"]'));
    if (await p.page.$('[data-app="play"]')) await p.page.click('[data-app="play"]');
    return p.page.waitForSelector('.hs-launchers', { timeout: 60000 }).then(() => true, () => false);
  };
  await reload();
  const midnight = Math.ceil(Date.now() / DAY) * DAY;
  const dayD = dayOf(midnight - 1), dayE = dayOf(midnight);

  // ── DS-2 (day D) ── the day's allowance, given into from the start purse
  let token = await signIn();
  const gaveD = await give(token);
  const viewD = await works(token);
  const perDay = Number(viewD && viewD.per_day);
  step('DS-2 day D: a gift of 100 counts on the day (given 100, per_day less 100 left)',
    gaveD && gaveD.ok === true && Number(viewD.given_today) === 100 && Number(viewD.left_today) === perDay - 100 && perDay > 100, JSON.stringify({ gaveD, viewD }));

  // ── DS-3 (enter) ── The Sewer, entered with the two presses a player makes, ten minutes before midnight
  await p.enterHunt('millrace_sewer');
  const session = (await sql(`select id from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null`, [uid]))[0];
  await p.shot('hunting-before-midnight');

  // ── DS-1 ── one day on, for everyone
  const before = { db: await dbNow(), page: await pageNow(), proc: Date.now(), wall: performance.timeOrigin + performance.now() };
  const moved = await world.days(1);
  /* the page's own polls while the clock jumped under it: its token ran out mid-step, and is renewed once (the header of local-world.mjs). None may follow */
  const during = [refused.splice(0), p.errors.splice(0)];
  step('DS-1 the skip itself refused nothing but a token the jump ran out', during[0].every((r) => /^401 /.test(r)) && during[1].every((e) => /status of 401/.test(e)), JSON.stringify(during));
  const after = { db: await dbNow(), page: await pageNow(), proc: Date.now(), wall: performance.timeOrigin + performance.now() };
  console.log('       ' + JSON.stringify(moved));
  const wallMs = after.wall - before.wall;
  const dbMs = after.db.ms - before.db.ms;
  step('DS-1 the database\'s now() moved one day on (plus the wall time the skip took), and current_date with it, on the UTC day',
    dbMs >= DAY && dbMs <= DAY + wallMs + 2000 && after.db.day === dayOf(Date.parse(before.db.day) + DAY) && after.db.day === dayOf(after.db.ms)
    && after.db.zone_s === 0 && after.db.july_s === 0, JSON.stringify({ before: before.db, after: after.db, wallMs }));
  step('DS-1 the engine\'s Date.now() reads the database\'s clock', Math.abs(after.proc - after.db.ms) < 2000 && serverClock.aheadMs() >= DAY,
    JSON.stringify({ proc: after.proc, db: after.db.ms, aheadMs: serverClock.aheadMs() }));
  step('DS-1 the driven page\'s clock moved with it', Math.abs(after.page - after.db.ms) < 5000 && after.page - before.page >= DAY,
    JSON.stringify({ before: before.page, after: after.page, db: after.db.ms }));

  // ── DS-2 (day D+1) ── the server's own view, then the next gift
  token = await signIn();
  const viewE = await works(token);
  step('DS-2 day D+1: the day cap reset, the server reads given 0 and the whole per_day left',
    viewE && Number(viewE.given_today) === 0 && Number(viewE.left_today) === perDay && Number(viewE.gold) === 100, JSON.stringify(viewE));
  const gaveE = await give(token);
  step('DS-2 day D+1: the next gift counts on the new day alone (given 100, not 200)',
    gaveE && gaveE.ok === true && Number(gaveE.given_today) === 100 && Number(gaveE.left_today) === perDay - 100, JSON.stringify(gaveE));
  const gifts = (await sql(`select day::text as day, day_gold::bigint as g, gold::bigint as total from public.town_works_gifts where user_id = $1`, [uid]))[0];
  step('DS-2 the gift row is keyed on the server\'s new day', gifts && gifts.day === dayOf(after.db.ms) && Number(gifts.g) === 100 && Number(gifts.total) === 200, JSON.stringify(gifts));

  // ── DS-3 ── the hunt, as the server settled it across the midnight
  const hunt = (await sql(`select end_reason, entered_at, ended_at from public.hunt_sessions where id = $1`, [session.id]))[0];
  const rows = await sql(`select (extract(epoch from l.at) * 1000)::float8 as at, (extract(epoch from (l.meta->>'to')::timestamptz) * 1000)::float8 as "to"
    from public.player_ledger l where l.user_id = $1 and l.kind = 'combat' and l.meta ? 'to' order by l.at`, [uid]);
  const worst = rows.reduce((m, r) => Math.max(m, Math.abs(r.at - r.to)), 0);
  const sides = rows.filter((r) => dayOf(r.at) !== dayOf(r.to)).length;
  step('DS-3 The Sewer ran across the midnight to its own end (stamina), not stopped by the server',
    hunt && hunt.end_reason === 'stamina' && Date.parse(hunt.ended_at) > midnight, JSON.stringify(hunt));
  step('DS-3 every combat row journalled within two steps of its window\'s end, each on its window\'s own day, on both days',
    rows.length > 4 && worst <= 120000 && sides === 0 && rows.some((r) => r.at < midnight) && rows.some((r) => r.at >= midnight),
    JSON.stringify({ rows: rows.length, worstMs: Math.round(worst), offDay: sides, late: rows.map((r, i) => [i, Math.round(r.at - r.to)]).filter((r) => Math.abs(r[1]) > 120000).slice(0, 12), first: rows[0], last: rows[rows.length - 1] }));
  const buys = await sql(`select (l.at at time zone 'utc')::date::text as day, count(*)::int as n from public.player_ledger l
    where l.user_id = $1 and l.kind = 'hunt' and l.intent = 'supply_buy' group by 1 order by 1`, [uid]);
  step('DS-3 the supply buys count on each day\'s own cap (rows on day D and D+1)',
    buys.length === 2 && buys[0].day === dayD && buys[1].day === dayE && buys.every((b) => b.n > 0), JSON.stringify(buys));

  // ── DS-4 ── the page, signed in throughout
  const inTown = await reload();
  const reloaded = await pageNow();
  const level = Number((await sql('select public.hr_level_of($1, 0) as l', [uid]))[0].l);
  const status = await p.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  step('DS-4 a reload after the day lands in town on the server\'s day, at the Level the hunt\'s end left',
    inTown && Math.abs(reloaded - Date.now()) < 5000 && /Havora Town Home/i.test(status) && level > 5 && new RegExp('(Lv\\.|Dayla) ' + level + '\\b').test(status), JSON.stringify({ inTown, level, reloaded, server: Date.now(), status: status.slice(0, 300) }));
  step('DS-4 no call the page made was refused across the day', refused.length === 0, refused.slice(0, 8).join(' | '));
  step('DS-4 no console errors', p.errors.length === 0, p.errors.slice(0, 5).join(' | '));
  await p.shot('reloaded');
  step('DS-5 nothing left the machine', p.offsite.length === 0 && world.offsite.length === 0, [...p.offsite, ...world.offsite].slice(0, 5).join(' | '));
} catch (e) {
  step('the walk finished', false, e && e.stack || e);
  code = 2;
} finally {
  await world.close();
}
const back = Math.abs(Date.now() - (performance.timeOrigin + performance.now()));
step('DS-5 close() puts the process\'s clock back on the wall', back < 2000 && serverClock.aheadMs() === 0 && new Date().getTime() - Date.now() <= 1, 'off by ' + back + ' ms');
console.log(fails.length ? 'day-skip-world: RED (' + fails.length + ') in ' + Math.round((performance.now() - t0) / 1000) + ' s'
  : 'day-skip-world: green in ' + Math.round((performance.now() - t0) / 1000) + ' s');
process.exit(code || (fails.length ? 1 : 0));
