#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/live-events.mjs — LIVE EVENTS, STEPS 1 AND 2 (lane/c-live-events; the designer's plan, board "2026-11-07 Live events";
// src/data/live-events.js, tools/gen-live-events.mjs, supabase/migrations/2027-03-22-live-events*.sql, src/core/live-events.js,
// src/core/hunt/xp-share.js, supabase/functions/hr-accrue/accrual.js + hunt-settle.js). The browser's prediction of an event's kills
// is tests/hunt-live.mjs LV-EVENT (the hunt viewed, in the browser).
//
//   node tests/live-events.mjs            the guard
//   node tests/live-events.mjs --mutate   every planted defect must turn its arm red
//
// mutant-anchors: supabase/migrations/2027-03-22-live-events.sql supabase/migrations/2027-04-24-boss-call-series.sql supabase/migrations/1043-hearthrise.sql
//
// ARMS (no database)
//   LE-PMAT    pmAt: a window holds [from, to): its start in, its end out; a malformed window is no window; no hook when nobody has one
//   LE-KILL    a kill pays the dial of ITS OWN time, to the hero whose account holds the window only: inside, Level XP x1.25 with the
//              added part as `ev`; at the end instant and before the start, the row as written and no `ev`
//   LE-FIND    A GROUND WEEKEND'S ROLL (MM-42): at +25% each Signature and Rare band row hits at exactly 1.25 times its chance, a Rare and a Very Rare
//              at pityLift(1.25) times (1.425: what brings 1.25 times the finds past their pity, personal-loot.js), and no more; a Trophy, a cache, a key and a plain row at exactly their own; a miss leaves the pity a miss leaves
//              with no event (the server refuses pity that grows faster), and a weekend adds 20% to 30% more Rares over long play
//   LE-FINDS   A FOUR ON THE GLADE, the real settle (Level 20, Steady, a dial of x10 so an hour shows it, from minute 10): more finds, every
//              added one inside the window and to the heroes whose account holds it; Level XP, coin, kills, falls and store gold to the unit;
//              16 s settles (viewed) and ten-minute ones (browser closed) find the same pieces
// ARMS (the real replayed chain, PGlite, as hr_engine; the real Mill Cellar; a Level 20 hero; an event row +25% from minute 3)
//   LE-CAT     the server's catalogues are tools/gen-live-events.mjs catalogueOf(the data), row for row (with the fire's sizing and a world
//              boss's row, D-7, and the fire rule); every type's switch is off, as every guard boots them (tests/schema-replay.mjs
//              quietCalendar; the chain arms them, tests/arm-switches.mjs AS-ROWS)
//   LE-CLOSED  BROWSER CLOSED (the tick's slices): the hero's Level XP is the switch-off run's plus exactly the tally's xp_event (> 0, less
//              than a quarter of the run: the first minutes are outside); coin, items, skill XP, kills, deaths, the bag and the hunt
//              ledger are the switch-off run's to the unit; the closed session's personal best is the switch-off run's (the event's
//              part left out)
//   LE-VIEWED  HUNT VIEWED (the player door's 16 s settles): the same hunt lands the same Level XP, xp_event, coin, items, world
//   LE-SWITCH  the switch off mid-hunt: the next windows add nothing; on again, they add again. Every flip is a row, none a release
//   LE-PARTY   `accounts` on for the leader only: the leader's kills pay the dial, the member's exactly what they pay with it off
//   LE-BOUND   the commit re-proves the claim: the Level XP bound grows by the account's own dial and nothing else (kills x the
//              ground's best kill x headroom x 1.25 lands, one more is refused; the same without the event is refused); an event
//              part with no event live, or more than the dial could add, is refused (bad_xp_event)
//   LE-FIRE    THE HEARTHRISE ON A CLOSED HUNT BY THE SERVER CLOCK (D-7, 1043-hearthrise.sql): a fire-sized row lit at +25% pays the hunt
//              exactly what a typed +25% row pays (Level XP and the event's part to the unit); unlit, it pays exactly the floor (+10%)
//   LE-FOLD    THE REMAINS PLAYERS BURN FEED THE FIRE (1613-hearth-fire-remains.sql, systems audit item 3): Remains burned by hand through
//              hr_flame_burn and Remains a hunt burned as they dropped each add one fuel an item, once, up to the account's day cap; loot
//              a hunt kept or sold adds nothing
//   LE-FEE     A FEE DIAL WAIVES GOLD ONLY (2027-04-24-boss-call-series.sql: a series of fights, each costing stamina and a fee; Open Halls,
//              its only row, is retired by D-7, so the arm plants its own fee type): the
//              quote is 0 gold for the account the switch holds while the window holds now; its call seats the party, moves none of
//              ITS gold, journals its row (fee_pm 0, the event) and still spends a fight's stamina; a member whose account the switch
//              does not hold pays its own full fee (the dial is each account's own); the same 0 with the switch off is a stale price
//              (quote_changed) that moves nothing
//   LE-SECTION the envelope's `live_events` lists the next window of each event within one cycle (28 days) for this account's switches;
//              a stranger's is null
//   LE-FINDSDB THE SERVER'S HALF (1583-ground-weekends.sql): a four of real sessions on the Glade, settled as hr_engine. The switch off is
//              the run with no event row, to the byte; on for one account, that member's Rares alone come likelier, no window is refused
//              (pity_over, traits_over, value_over), and nothing but finds moves; viewed and closed land the same state
//   LE-JOIN    ONE EVENT IN TWO ROWS THAT MEET (src/data/live-events.js `joins`): a hunt across the join earns exactly what one row over the same hours
//              pays, to the byte, browser closed and hunt viewed alike; a row that ends mid-hunt pays its own minutes and no more
//   LE-HOLIDAY THE CATALOGUE'S OWN CHRISTMAS, on its own dates: +25% and never more from its first instant to its last, nothing a second either side,
//              Mossback's window included; one System line at the start, none at the join, one at the end
//   LE-ANNOUNCE one System line a window edge, once, its words filled in UTC; a testers' event says nothing to everyone
//
// Exit: 0 green · 1 red · 2 harness.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-11, step "Live events — the XP dial, the fee dial, the section and the announcer, both paths"):
//  LIVE EVENTS, STEPS 1 AND 2 (2027-03-22-live-events*.sql, lane/c-live-events): a Level XP dial paid by each kill's own time to the
//  accounts whose switch is on, browser closed and hunt viewed alike, kept apart on the tally so a personal best leaves it out; the
//  commit's bound grows by the account's own dial only; Open Halls makes a Call out free through the quote, journalled and counted;
//  the section and the announcer. The catalogue is GENERATED from src/data/live-events.js (tools/gen-live-events.mjs).
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MUTATE = process.argv.includes('--mutate');
const V = sourceQuery(ROOT);
const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
const MIN = 60000;
const ARMS = ['LE-PMAT', 'LE-KILL', 'LE-FIND', 'LE-FINDS', 'LE-FINDSDB', 'LE-CAT', 'LE-CLOSED', 'LE-FIRE', 'LE-FOLD', 'LE-VIEWED', 'LE-SWITCH', 'LE-PARTY', 'LE-BOUND', 'LE-FEE', 'LE-SECTION', 'LE-JOIN', 'LE-HOLIDAY', 'LE-ANNOUNCE'];

// ═══════════════════════════════════════════════════════════════════════
// ENGINE ARMS
// ═══════════════════════════════════════════════════════════════════════
function lePmat(M) {
  const { pmAt, xpMultFor } = M.LE;
  const bad = [];
  const W = [[1000, 2000, 1250], [3000, 4000, 1100]];
  for (const [at, want] of [[999, 1000], [1000, 1250], [1999, 1250], [2000, 1000], [3500, 1100], [4000, 1000]]) {
    if (pmAt(W, at) !== want) bad.push('pmAt at ' + at + ' answered ' + pmAt(W, at) + ', want ' + want);
  }
  for (const [w, why] of [[[[0, 10, 1250.5]], 'a fractional dial'], [[[0, 'x', 1250]], 'a window with no end'], [[[0, 10]], 'a window of two numbers'], ['x', 'no list']]) {
    if (pmAt(w, 5) !== 1000) bad.push(why + ' gave ' + pmAt(w, 5));
  }
  if (pmAt(W, NaN) !== 1000) bad.push('no instant gave ' + pmAt(W, NaN));
  const sides = [{ mi: { key: 'a' }, member: { unitId: 1 } }, { mi: { key: 'b' }, member: { unitId: 2 } }];
  if (xpMultFor(sides, () => null) !== null || xpMultFor(sides, () => []) !== null || xpMultFor([], () => W) !== null) bad.push('a hook is set with no window');
  const f = xpMultFor(sides, (s) => (s.mi.key === 'a' ? W : null));
  if (!f || f({ id: 1 }, 1500) !== 1.25 || f({ id: 2 }, 1500) !== 1 || f({ id: 9 }, 1500) !== 1 || f({ id: 1 }, 2000) !== 1) bad.push('the hook is not each hero\'s own dial at the instant');
  return bad;
}

function leKill(M) {
  const { xpMultFor } = M.LE;
  const bad = [];
  const sides = [{ mi: { key: 'a' }, member: { unitId: 1 } }, { mi: { key: 'b' }, member: { unitId: 2 } }];
  const hook = xpMultFor(sides, (s) => (s.mi.key === 'a' ? [[1000, 2000, 1250]] : null));
  const pp = Math.round(1000 * M.DZ.partyPayOf(2));   /* the one party pay (the class table retired 2026-12-12, one kind of hunt) */
  const kill = (atMs, withHook) => {
    const events = [];
    const inst = { world: { units: [{ id: 1, side: 'hero', alive: true, role: 'tank', heroLv: 10 }, { id: 2, side: 'hero', alive: true, role: 'tank', heroLv: 10 }] }, ground: null };
    M.XS.shareKillXp(inst, { t: 99, u: 1, xp: 200 }, { atMs, emit: (e) => events.push(e), ...(withHook ? { xpMultOf: hook } : {}) });
    return Object.fromEntries(events.filter((e) => e.type === 'xp').map((e) => [e.u, e]));
  };
  const plain = Math.floor((100 * pp) / 1000 + 1e-9), boosted = Math.floor((100 * pp * 1.25) / 1000 + 1e-9);
  const inside = kill(1500, true);
  if (!inside[1] || inside[1].amount !== boosted || inside[1].ev !== boosted - plain || !(inside[1].ev > 0)) bad.push('inside the window the event hero earned ' + JSON.stringify(inside[1]) + ', want ' + boosted + ' with ev ' + (boosted - plain));
  if (!inside[2] || inside[2].amount !== plain || inside[2].ev !== undefined) bad.push('the hero with no window earned ' + JSON.stringify(inside[2]) + ', want ' + plain + ' and no ev');
  for (const at of [999, 2000]) {
    const k = kill(at, true);
    if (!k[1] || k[1].amount !== plain || k[1].ev !== undefined) bad.push('at ' + at + ' (outside) the event hero earned ' + JSON.stringify(k[1]));
  }
  const none = kill(1500, false);
  if (!none[1] || none[1].amount !== plain || none[1].ev !== undefined) bad.push('with no hook the hero earned ' + JSON.stringify(none[1]));
  /* the member's tally keeps the event's part apart (member.js addLevelXp's third argument, hunt-rewards.js passes it) */
  const src = readFileSync(join(M.root, 'src/core/hunt-rewards.js'), 'utf8');
  if (!src.includes("call(m.fx, 'addLevelXp', ev.amount, ev.raw, ev.ev);")) bad.push('hunt-rewards.js does not hand the event\'s part to the member');
  return bad;
}

/* The least draw that misses, by halving: a roller's chance as it plays it (`hits(draw)` is whether that draw finds). */
function chanceBy(hits) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 48; i++) { const mid = (lo + hi) / 2; if (hits(mid)) lo = mid; else hi = mid; }
  return lo;
}

function leFind(M) {
  const bad = [];
  const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, b);
  const swing = (o = {}) => M.TR.traitSwing({ luckPm: { a: 100 }, pity: { a: { ...(o.pity || {}) } }, found: [] }, M.HG.HUNT_GROUNDS.mosslight_glade, 2, { kills: 600 });
  const tr0 = swing();
  if (!tr0) return ['CONTROL: the Glade rolls no Rare'];
  /* THE RARES: one rarity at a time, with and without pity banked; the draw that finds, and what a miss leaves */
  for (const rarity of tr0.rolls) {
    for (const owed of [0, 900000]) {
      const one = (event, draw) => {
        const tr = swing({ pity: { [rarity]: owed } });
        tr.rolls = [rarity];
        let n = 0;
        const got = M.TR.rollKillFor(tr, 'a', 1, 4, { next: () => (n++ ? 0.5 : draw) }, 1000, 7, {}, undefined, 1, event);
        return { got: !!got, pity: tr.pity.a[rarity] };
      };
      const plain = chanceBy((d) => one(1, d).got), on = chanceBy((d) => one(1.25, d).got);
      if (!(plain > 0) || !near(on, plain * 1.425)) bad.push('a ' + rarity + ' with ' + owed + ' owed hits at ' + on + ' in a weekend, ' + plain + ' without (want x1.425)');
      if (one(1.25, 0.999999).pity !== one(1, 0.999999).pity || !(one(1, 0.999999).pity > owed)) bad.push('a missed ' + rarity + ' in a weekend leaves ' + one(1.25, 0.999999).pity + ' owed, ' + one(1, 0.999999).pity + ' without');
    }
  }
  /* THE ROWS: every row of the Glade's monsters, by its band */
  const seen = { rare: 0, other: 0 };
  for (const g of ['mosslight_glade', 'bellstone_cut', 'coppercap_warrens']) {
    for (const id of new Set(M.HG.HUNT_GROUNDS[g].pockets.flatMap((p) => p.spawns.map((x) => x.monster)))) {
      const mon = M.MON.MONSTERS[id];
      for (const row of (mon && mon.drops) || []) {
        const a = M.DR.effectiveDropChance(row, { depthPm: 1000 }), b = M.DR.effectiveDropChance(row, { depthPm: 1000, featuredMult: 1.25 });
        const want = row.band === 'rare' && row.ch < 1 ? 1.25 : 1;
        if (row.band === 'rare') seen.rare++; else seen.other++;
        if (!near(b, Math.min(1, a * want))) bad.push(id + '\'s ' + row.id + ' (' + (row.band || 'no band') + ') drops at ' + b + ' in a weekend, ' + a + ' without (want x' + want + ')');
      }
    }
  }
  if (!(seen.rare >= 6 && seen.other >= 20)) bad.push('CONTROL: read ' + JSON.stringify(seen) + ' rows of the three grounds');
  /* THE SIGNATURES: the hero the dial names, and nobody else */
  const kind = 'mon';
  const sigHits = (id, d) => {
    const sg = { chance: { [kind]: 0.01 }, hall: false, rngOf: () => ({ next: () => d }), found: [], homes: { [kind]: [{ id: 'probe', slot: 'ring', base: 'probe', iL: 1 }] } };
    M.SG.rollSignatures({ sg, kind, n: 1, by: [id], ids: [1, 2], present: [{ key: 'a' }, { key: 'b' }] }, 7, 1000, 1, (u) => (u === 1 ? 1.25 : 1));
    return sg.found.length > 0;
  };
  const s1 = chanceBy((d) => sigHits(1, d)), s2 = chanceBy((d) => sigHits(2, d));
  if (!near(s1, 0.0125) || !near(s2, 0.01)) bad.push('a Signature at 1% hits at ' + s1 + ' for the hero with the weekend and ' + s2 + ' for the one without');
  /* THE LONG RUN: 8,000,000 kills of one hero with its pity, on and off, from one stream each */
  const long = (event) => {
    const tr = swing(); tr.rolls = ['rare'];
    let x = 123456789;
    const rng = { next: () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; } };
    for (let i = 0; i < 8000000; i++) M.TR.rollKillFor(tr, 'a', 1, 4, rng, i, 7, {}, undefined, 1, event);
    return tr.found.length;
  };
  const off = long(1), on = long(1.25);
  if (!(off > 1600) || !(on / off > 1.18) || !(on / off < 1.32)) bad.push('over 8,000,000 kills a hero found ' + on + ' Rares with the weekend on and ' + off + ' without');
  console.log('  LE-FIND 8,000,000 kills of one hero on the Glade: ' + off + ' Rares, ' + on + ' with a +25% weekend (x' + (on / off).toFixed(3) + ', the pity the same)');
  return bad;
}

const FOUR = ['tank', 'healer', 'ranger', 'mage'];
async function leFinds(M) {
  const bad = [];
  const T0 = Date.UTC(2026, 9, 18, 12, 0, 0), START = T0 + 10 * MIN;
  const P = await M.PG.loadPlay(M.root);
  const play = (who, windowMs) => {
    const td = { luckPm: {}, pity: {}, found: [] };
    const out = P.run('mosslight_glade', 20, FOUR, { fullSet: true, spanMs: 60 * MIN, windowMs, personalLoot: true, plan: { risk: 'steady', danger: 2 }, gold: 1000000,
      traitDrops: td, signatureDrops: { found: [] }, ...(who ? { liveFinds: (role) => (who(role) ? [[START, T0 + 600 * MIN, 10000]] : null) } : {}) });
    const finds = Object.fromEntries(out.heroes.map((k) => [k, ((out.heroRares[k] || []).slice().sort()).concat(td.found.filter((f) => f.key === k).map((f) => f.rarity + ' ' + f.base + '@' + f.atMs))]));
    return { out, td, finds, n: Object.values(finds).flat().length, plain: JSON.stringify([out.totals.levelXp, out.totals.coin, out.totals.kills, out.totals.falls, out.totals.store, out.heroXp]) };
  };
  const off = play(null, 10 * MIN), on = play(() => true, 10 * MIN), one = play((r) => r === 'mage', 10 * MIN), viewed = play(() => true, 16000);
  if (!(on.n > off.n)) bad.push('the four found ' + on.n + ' with the weekend and ' + off.n + ' without');
  for (const [name, x] of [['the weekend', on], ['one hero\'s weekend', one]]) if (x.plain !== off.plain) bad.push(name + ' moved something besides finds: ' + firstDiff(x.plain, off.plain));
  if (on.td.found.some((f) => f.atMs < START)) bad.push('a Rare came at the dial before its window: ' + JSON.stringify(on.td.found.map((f) => f.atMs - T0)));
  for (const k of off.out.heroes) if (!k.endsWith(':mage') && JSON.stringify(one.finds[k]) !== JSON.stringify(off.finds[k])) bad.push(k + ' found another\'s weekend: ' + JSON.stringify(one.finds[k]));
  if (JSON.stringify(one.finds) === JSON.stringify(off.finds)) bad.push('the one hero with the weekend found nothing more');
  if (JSON.stringify(viewed.finds) !== JSON.stringify(on.finds) || viewed.plain !== on.plain) bad.push('16 s settles found another set than ten-minute ones: ' + firstDiff(JSON.stringify(viewed.finds), JSON.stringify(on.finds)));
  console.log('  LE-FINDS a Level 20 four, an hour of the Glade, x10 from minute 10: ' + off.n + ' finds without, ' + on.n + ' with, ' + one.n + ' with it on for the Mage alone');
  return bad;
}

// ═══════════════════════════════════════════════════════════════════════
// DATABASE ARMS
// ═══════════════════════════════════════════════════════════════════════
const { one, q, inTx, makeExec, UIDS } = H;
const UID = UIDS[0];
const asUser = (db, uid) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
const key = () => crypto.randomUUID();
/* THE GROUND: a real one with no exit (the Mill Cellar's hunt ends at Level 5, hunt-grounds.js endsAtLevel, lane/d-first-day-path): these arms are the
   event's, so a Level 20 hero hunts the Thicket, whose band it is past, as it hunted the Cellar before. */
const GROUND = 'meadowbrook_thicket';
const HERO = { level: 20, inv: { cooked_shrimp: 60 }, bag: [{ item: 'cooked_shrimp', qty: 50 }], gold: 1000000, realGround: true, hunt: GROUND };
const flip = (db, sw, scope, accounts = []) => db.query('update public.hr_feature_switches set scope = $2, accounts = $3::uuid[], updated_at = now() where switch_id = $1', [sw, scope, accounts]);
/* An event row of the arm's own (the catalogue's two cleared first, so a real weekend on the clock never joins in) */
async function event(db, id, type, pm, scope, firstMs, hours, o = {}) {
  await db.query(`insert into public.hr_live_events (event_id, type_id, pm, scope, first_at, hours, every_days, until_at, name, start_words, end_words, sized_by)
                  values ($1, $2, $3, $4::text[], to_timestamp($5::bigint / 1000.0), $6, $7, null, 'Probe', $8, $9, $10)`,
  [id, type, pm, scope, Math.floor(firstMs), hours, o.everyDays ?? null, o.start || 'The probe started.', o.end || 'The probe ended.', o.sized || null]);
}
/* A FEE TYPE of the arm's own (Open Halls, the catalogue's only fee row, is retired by D-7): the generic fee dial is still the server's. */
async function feeType(db) {
  await db.query(`insert into public.hr_feature_switches (switch_id, scope, note) values ('event_zz_le_fee', 'off', 'live-events LE probe') on conflict (switch_id) do nothing`);
  await db.query(`insert into public.hr_live_event_types (type_id, switch_id, dial, lo, hi, stack, scope_kind) values ('zz_le_fee', 'event_zz_le_fee', 'feePm', 0, 1000, 'min', 'calls')`);
}
const nowMs = async (db) => Number(await one(db, 'select floor(extract(epoch from now()) * 1000)::bigint::text'));
/* the session's end, then its fold now (hr_hunt_best_on_end is a deferred constraint trigger: it folds at COMMIT, and an arm rolls back) */
const close = async (db, sid) => { await db.query(`select public.hr_hunt_close($1::uuid, 'server', now(), true)`, [sid]); await db.query('select public.hr_hunt_best_fold($1::uuid)', [sid]); };
const bestOf = async (db, uid) => (await q(db, `select xp_h::text as x from public.hunt_bests where user_id = $1 and slot = 0 and hunt_id = $2 and mode = 'solo'`, [uid, GROUND]))[0];
const lx = (s) => Number(s.level_xp);
const xpEventOf = (s) => Number((s.tally && s.tally.xp_event) || 0);
/* every field a live event must leave alone (the snapshot less Level XP, the tally's XP and the instance world, whose open "+XP" group carries the paid amounts) */
const others = (s) => {
  const t = { ...(s.tally || {}) };
  delete t.xp; delete t.xp_event;
  return JSON.stringify({ gold: s.gold, skills: s.skills, inv: s.inv, bag: s.bag, ledger: s.ledger, deaths: s.deaths, death_xp: s.death_xp, hp: s.hp,
    stats: s.stats, session: s.session, tally: t });
};
const every = (from, step, span) => Array.from({ length: Math.ceil(span / step) }, (_, i) => Math.min(from + (i + 1) * step, from + span));
async function cuts(db, M, list, o = {}) { for (const t of list) { const r = await H.settleTo(db, M, t, o); if (r && r.skipped === 'no_hunt') break; } }
const firstDiff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(Math.max(0, i - 60), i + 60) + '  vs  ' + b.slice(Math.max(0, i - 60), i + 60); };

const DB_ARMS = {
  'LE-CAT': async (db, M) => {
    const bad = [];
    const G = await import(pathToFileURL(join(M.root, 'tools/gen-live-events.mjs')).href);
    const c = G.catalogueOf(await G.loadData(M.root));
    const types = await q(db, 'select type_id, switch_id, dial, lo, hi, stack, scope_kind from public.hr_live_event_types order by type_id');
    const fire = (await q(db, 'select share_pm, day_cap_shares, marks, floor_pm, step_pm, max_days, named_fuel, ref_day::int, per_active_day::int from public.hr_hearth_fire_rule'))[0];
    const wantF = [c.fire.sharePm, c.fire.dayCapShares, c.fire.marks, c.fire.floorPm, c.fire.stepPm, c.fire.maxDays, c.fire.namedFuel, c.fire.refDay, c.fire.perActiveDay].join(',');
    const haveF = fire ? [fire.share_pm, fire.day_cap_shares, fire.marks, fire.floor_pm, fire.step_pm, fire.max_days, fire.named_fuel, fire.ref_day, fire.per_active_day].join(',') : 'none';
    if (wantF !== haveF) bad.push('the fire rule is ' + haveF + ', the data ' + wantF);
    const wantT = c.types.map((t) => [t.id, t.switchId, t.dial, t.lo, t.hi, t.stack, t.scopeKind].join(','));
    const haveT = types.map((t) => [t.type_id, t.switch_id, t.dial, t.lo, t.hi, t.stack, t.scope_kind].join(','));
    if (wantT.join(';') !== haveT.join(';')) bad.push('the types are ' + haveT.join(';') + ', the data ' + wantT.join(';'));
    const evs = await q(db, `select event_id, type_id, pm, sized_by, boss, scope, to_char(first_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') f, hours, every_days,
                               to_char(until_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') u, name, start_words, end_words from public.hr_live_events order by event_id`);
    const wantE = c.events.map((e) => JSON.stringify([e.id, e.type, e.pm, e.sizedBy, e.boss, e.scope, e.first, e.hours, e.everyDays, e.until, e.name, e.start, e.end]));
    const haveE = evs.map((e) => JSON.stringify([e.event_id, e.type_id, e.pm, e.sized_by, e.boss, e.scope, e.f, e.hours, e.every_days, e.u, e.name, e.start_words, e.end_words]));
    if (wantE.join('\n') !== haveE.join('\n')) bad.push('the events differ from the data: ' + firstDiff(haveE.join('\n'), wantE.join('\n')));
    const sw = await q(db, `select switch_id, scope from public.hr_feature_switches where switch_id in (select switch_id from public.hr_live_event_types) order by 1`);
    if (sw.length !== c.types.length || sw.some((s) => s.scope !== 'off')) bad.push('the event switches read ' + JSON.stringify(sw) + ' (want every type\'s, off)');
    return bad;
  },

  'LE-CLOSED': async (db, M) => {
    const bad = [];
    const h = await H.hunter(db, M, { ...HERO, minutesAgo: 12 });
    await event(db, 'zz_le_bonus', 'xp_bonus', 1250, ['world'], h.from + 3 * MIN, 1);
    const lx0 = Number(M.XP.charXpForLevel(20));
    await db.query('savepoint le_paths');
    await flip(db, 'event_xp_bonus', 'everyone');
    await cuts(db, M, [h.from + 11 * MIN]);
    const on = await H.snapshot(db, h.sid, UID);
    await close(db, h.sid);
    const bestOn = await bestOf(db, UID);
    await db.query('rollback to savepoint le_paths');
    await cuts(db, M, [h.from + 11 * MIN]);
    const off = await H.snapshot(db, h.sid, UID);
    await close(db, h.sid);
    const bestOff = await bestOf(db, UID);
    const ev = xpEventOf(on), gained = lx(off) - lx0;
    if (!(ev > 0) || xpEventOf(off) !== 0) bad.push('the tally kept ' + ev + ' as the event\'s part with the switch on and ' + xpEventOf(off) + ' with it off');
    if (lx(on) - lx(off) !== ev) bad.push('the hero earned ' + (lx(on) - lx(off)) + ' Level XP more with the event, the tally says ' + ev);
    if (!(ev < gained * 0.25)) bad.push('the event added ' + ev + ' to a run of ' + gained + ': a quarter or more, so the minutes before the window paid it too');
    if (others(on) !== others(off)) bad.push('the event moved something besides Level XP: ' + firstDiff(others(on), others(off)));
    if (!bestOn || !bestOff || Math.abs(Number(bestOn.x) - Number(bestOff.x)) > 1) bad.push('the personal best reads ' + JSON.stringify(bestOn) + ' with the event, ' + JSON.stringify(bestOff) + ' without');
    console.log('  LE-CLOSED Cellar at Level 20, 11 min, +25% from minute 3: ' + gained + ' Level XP without, ' + (lx(on) - lx0) + ' with (' + ev
      + ' the event\'s); the best ' + (bestOn && bestOn.x) + ' an hour with it, ' + (bestOff && bestOff.x) + ' without');
    return bad;
  },

  'LE-FIRE': async (db, M) => {
    const bad = [];
    const h = await H.hunter(db, M, { ...HERO, minutesAgo: 9 });
    const start = h.from + 2 * MIN;
    await flip(db, 'event_xp_bonus', 'everyone');
    /* one run a row: a typed row at pm, then the fire's row lit at pm, then the fire's row unlit; one set of dice each */
    const run = async (setup) => {
      await db.query('savepoint le_fire');
      await setup();
      await cuts(db, M, [h.from + 8 * MIN]);
      const snap = await H.snapshot(db, h.sid, UID);
      await db.query('rollback to savepoint le_fire');
      return snap;
    };
    const typed = (pm) => () => event(db, 'zz_le_typed', 'xp_bonus', pm, ['world'], start, 1);
    const lit = (pm) => async () => {
      await event(db, 'zz_le_fire', 'xp_bonus', 1100, ['world'], start, 1, { sized: 'fire' });
      await db.query(`insert into public.hr_hearthrise_lit (event_id, starts, ends, pm, marks, fuel_marks, boss_marks, fuel, goal, actives)
                      values ('zz_le_fire', to_timestamp($1::bigint / 1000.0), to_timestamp($1::bigint / 1000.0) + interval '1 hour', $2, 5, 5, 0, 1, 1, 1)`, [Math.floor(start), pm]);
    };
    const unlit = () => event(db, 'zz_le_fire', 'xp_bonus', 1100, ['world'], start, 1, { sized: 'fire' });
    const t25 = await run(typed(1250)), f25 = await run(lit(1250)), t10 = await run(typed(1100)), u10 = await run(unlit);
    if (!(xpEventOf(f25) > 0) || lx(f25) !== lx(t25) || xpEventOf(f25) !== xpEventOf(t25)) bad.push('the fire lit at +25% paid ' + lx(f25) + ' (' + xpEventOf(f25) + ' the event\'s), a typed +25% ' + lx(t25) + ' (' + xpEventOf(t25) + ')');
    if (lx(u10) !== lx(t10) || xpEventOf(u10) !== xpEventOf(t10) || !(xpEventOf(u10) > 0) || !(xpEventOf(u10) < xpEventOf(f25))) bad.push('the fire unlit paid ' + lx(u10) + ' (' + xpEventOf(u10) + '), the floor typed ' + lx(t10) + ' (' + xpEventOf(t10) + ')');
    if (others(f25) !== others(t25)) bad.push('the fire\'s row moved something besides Level XP: ' + firstDiff(others(f25), others(t25)));
    console.log('  LE-FIRE closed hunt, 8 min, the window from minute 2: lit +25% ' + xpEventOf(f25) + ' (typed ' + xpEventOf(t25) + '), unlit ' + xpEventOf(u10) + ' (the floor typed ' + xpEventOf(t10) + ')');
    return bad;
  },

  'LE-FOLD': async (db, M) => {
    const bad = [];
    await H.character(db, M, UID, { level: HERO.level || 20, inv: { bones: 50 } });
    const cap = Number(await one(db, 'select (day_cap_shares::bigint * per_active_day)::text from public.hr_hearth_fire_rule where id'));
    const fold = async () => {
      await db.query("update public.hr_hearth_fire set folded_to = now() - interval '1 hour', fuel = 0 where id");
      await db.query('delete from public.hr_hearth_fire_day');
      const added = Number(await one(db, 'select public.hr_hearth_fire_fold(now())::text'));
      return { added, fuel: Number(await one(db, 'select fuel::text from public.hr_hearth_fire where id')), again: Number(await one(db, 'select public.hr_hearth_fire_fold(now())::text')) };
    };
    const row = (kind, intent, meta) => db.query('insert into public.player_ledger (user_id, slot, kind, intent, meta, at) values ($1, 0, $2, $3, $4::jsonb, now())', [UID, kind, intent, JSON.stringify(meta)]);
    /* by hand, through the real verb, for an idle hero with bones in the bag */
    await db.query('savepoint le_fold');
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [UID]);
    const hand = await one(db, "select public.hr_flame_burn('bones', 30, 0, gen_random_uuid())");
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    if (!hand || hand.ok !== true) throw new Error('HARNESS: the burn refused: ' + JSON.stringify(hand).slice(0, 200));
    const h = await fold();
    if (h.added !== 30 || h.fuel !== 30 || h.again !== 0) bad.push('30 bones burned by hand fed the fire ' + JSON.stringify(h));
    await db.query('rollback to savepoint le_fold');
    /* the minute job (2163-hearth-fire-late-saves.sql): a save that began 20 s ago may land after the job has read, so its instant is left to the next minute */
    await db.query('delete from public.hr_hearth_fire_day');
    await db.query("update public.hr_hearth_fire set folded_to = now() - interval '60 seconds', fuel = 0 where id");
    const tick = await one(db, 'select public.hr_hearthrise_tick()');
    await db.query(`insert into public.player_ledger (user_id, slot, kind, intent, meta, at) values ($1, 0, 'combat', 'accrue', '{"flame":{"burned":{"bones":7}}}', now() - interval '20 seconds')`, [UID]);
    const late = Number(await one(db, 'select public.hr_hearth_fire_fold(now())::text'));
    if (!tick || tick.ok !== true || tick.lit !== 0) throw new Error('HARNESS: the minute job answered ' + JSON.stringify(tick));
    if (late !== 7) bad.push('a save that landed as the minute job ran fed the fire ' + late + ' of its 7');
    await db.query('rollback to savepoint le_fold');
    /* in a hunt: the settle's row, its burned Remains counted, what it kept and sold not */
    await row('combat', 'accrue', { flame: { burned: { bones: 12, big_bones: 5 }, sold: { bones: 99 } }, items: { bones: 40 } });
    const w = await fold();
    if (w.added !== 17 || w.fuel !== 17) bad.push('17 Remains burned in a hunt fed the fire ' + JSON.stringify(w));
    await row('combat', 'accrue', { flame: { burned: { bones: 1000000 } } });
    const c = await fold();
    if (c.added !== cap || c.fuel !== cap) bad.push('a day past the cap of ' + cap + ' fed the fire ' + JSON.stringify(c));
    return bad;
  },

  'LE-VIEWED': async (db, M) => {
    const bad = [];
    const h = await H.hunter(db, M, { ...HERO, minutesAgo: 8 });
    await event(db, 'zz_le_bonus', 'xp_bonus', 1250, ['world'], h.from + 2 * MIN, 1);
    await flip(db, 'event_xp_bonus', 'everyone');
    await db.query('savepoint le_paths');
    /* BROWSER CLOSED: the tick's slices. HUNT VIEWED: the player door's 16 s settles. One instance, one set of dice. */
    await cuts(db, M, [h.from + 7 * MIN]);
    const closed = JSON.stringify(await H.snapshot(db, h.sid, UID));
    await db.query('rollback to savepoint le_paths');
    await cuts(db, M, every(h.from, 16000, 7 * MIN));
    const viewed = JSON.stringify(await H.snapshot(db, h.sid, UID));
    if (viewed !== closed) bad.push('the hunt viewed lands another state than the browser closed: ' + firstDiff(viewed, closed));
    if (!(xpEventOf(JSON.parse(viewed)) > 0)) bad.push('CONTROL: the event added nothing');
    return bad;
  },

  'LE-SWITCH': async (db, M) => {
    const bad = [];
    const h = await H.hunter(db, M, { ...HERO, minutesAgo: 10 });
    await event(db, 'zz_le_bonus', 'xp_bonus', 1250, [GROUND], h.from + MIN, 2);
    await flip(db, 'event_xp_bonus', 'everyone');
    await cuts(db, M, [h.from + 3 * MIN]);
    const e1 = xpEventOf(await H.snapshot(db, h.sid, UID));
    await flip(db, 'event_xp_bonus', 'off');
    await cuts(db, M, [h.from + 6 * MIN]);
    const e2 = xpEventOf(await H.snapshot(db, h.sid, UID));
    await flip(db, 'event_xp_bonus', 'everyone');
    await cuts(db, M, [h.from + 9 * MIN]);
    const e3 = xpEventOf(await H.snapshot(db, h.sid, UID));
    if (!(e1 > 0) || e2 !== e1 || !(e3 > e2)) bad.push('the event\'s part read ' + [e1, e2, e3].join(' / ') + ' on, off, on again (want > 0, the same, more)');
    return bad;
  },

  'LE-PARTY': async (db, M) => {
    const bad = [];
    const [A, B] = UIDS;
    const h = await H.hunter(db, M, { party: [{ ...HERO, minutesAgo: 8 }, { ...HERO }] });
    await event(db, 'zz_le_bonus', 'xp_bonus', 1250, ['world'], h.from + MIN, 1);
    await db.query('savepoint le_party');
    await flip(db, 'event_xp_bonus', 'accounts', [A]);
    await cuts(db, M, [h.from + 7 * MIN]);
    const onA = await H.snapshot(db, h.sids[0], A), onB = await H.snapshot(db, h.sids[1], B);
    await db.query('rollback to savepoint le_party');
    await cuts(db, M, [h.from + 7 * MIN]);
    const offA = await H.snapshot(db, h.sids[0], A), offB = await H.snapshot(db, h.sids[1], B);
    if (!(xpEventOf(onA) > 0) || lx(onA) - lx(offA) !== xpEventOf(onA)) bad.push('the leader (on) earned ' + (lx(onA) - lx(offA)) + ' more, the tally says ' + xpEventOf(onA));
    if (xpEventOf(onB) !== 0 || lx(onB) !== lx(offB)) bad.push('the member (not on) earned ' + (lx(onB) - lx(offB)) + ' more, the tally says ' + xpEventOf(onB));
    if (others(onA) !== others(offA) || others(onB) !== others(offB)) bad.push('the event moved something besides the leader\'s Level XP');
    return bad;
  },

  'LE-BOUND': async (db, M) => {
    const bad = [];
    const h = await H.hunter(db, M, { ...HERO, minutesAgo: 6 });
    await event(db, 'zz_le_bonus', 'xp_bonus', 1250, ['world'], h.from - MIN, 1);
    const exec = makeExec(db);
    const hd = Number(await one(db, `select public.hr_hunt_limit('value_headroom')::text`));
    const best = Number(await one(db, `select max(b.xp_max)::text from public.hr_hunt_kill_bounds b
                                         where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = '${GROUND}')`));
    const attempt = async (edit) => {
      const plan = await M.HS.readHuntSettle({ exec, user: UID, slot: 0, atMs: h.from + MIN }, 'tick');
      if (plan.answer) return { skipped: plan.answer.reason };
      const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
      const m = p.commit.members[0];
      const k = Number(m.delta.journal && m.delta.journal.meta && m.delta.journal.meta.kills);
      if (edit) edit(m, k * best * hd);
      return M.HS.commitHuntSettle(exec, { ...p.commit, project: null });
    };
    const cases = [
      ['off', 'Level XP at the plain bound', (m, b) => { m.delta.level_xp = b; }, true],
      ['off', 'one past the plain bound', (m, b) => { m.delta.level_xp = b + 1; }, 'value_over'],
      ['off', 'an event part with no event live', (m) => { m.hunt.xp_event = 1; }, 'bad_xp_event'],
      ['on', 'Level XP at the bound x1.25', (m, b) => { m.delta.level_xp = Math.floor(b * 1.25); }, true],
      ['on', 'one past the bound x1.25', (m, b) => { m.delta.level_xp = Math.floor(b * 1.25) + 1; }, 'value_over'],
      ['on', 'the whole window claimed as the event\'s', (m) => { m.hunt.xp_event = m.delta.level_xp; }, 'bad_xp_event'],
      ['on', 'the honest window', null, true],
      ['accounts', 'Level XP at the bound x1.25 for an account the switch does not hold', (m, b) => { m.delta.level_xp = Math.floor(b * 1.25); }, 'value_over'],
    ];
    await db.query('savepoint le_bound');
    for (const [scope, what, edit, want] of cases) {
      await flip(db, 'event_xp_bonus', scope === 'on' ? 'everyone' : scope, scope === 'accounts' ? [UIDS[3]] : []);
      const r = await attempt(edit);
      const ok = want === true ? r && r.ok === true : r && r.ok !== true && r.error === want;
      if (!ok) bad.push(scope + ': ' + what + ' answered ' + JSON.stringify(r).slice(0, 200) + ', want ' + (want === true ? 'ok' : want));
      await db.query('rollback to savepoint le_bound');
    }
    return bad;
  },

  'LE-FEE': async (db, M) => {
    const bad = [];
    const [a, b] = UIDS;
    for (const uid of [a, b]) await H.character(db, M, uid, { level: 20, gold: 100000 });
    /* NATURAL WINS BEFORE THE CALL (2027-05-05-entry-gates.sql): both heroes beat the Rat King on his ground the catalogue's count of times
       (his Bestiary counter, as the settle writes it), so this arm measures the fee dial, not the gate (tests/entry-gates.mjs holds that). */
    await db.query(`insert into public.player_progress (user_id, slot, kind, key, period_key, value, updated_at)
      select u, 0, 'stat', 'ev:kill_monster:' || c.boss_id, '', c.wins, now() from public.hr_boss_calls c, unnest($1::uuid[]) u where c.call_id = 'rat_king'`, [[a, b]]);
    await db.query('select public.hr_party_open($1::uuid, 0)', [a]);
    const pid = await one(db, 'select public.hr_hunt_party_of($1::uuid, 0)', [a]);
    await db.query('select public.hr_party_seat_into($1::uuid, $2::uuid, 0)', [pid, b]);
    /* CALL OUT COSTS STAMINA ONLY since Tyler's 2026-11-20 ruling (call 22-8): the shipped fee is 0 (tests/boss-call-db.mjs BD-FREE). The dial still
       reads the fee, so this arm plants one in its own transaction (rolled back with it) and keeps proving that the dial waives gold and only gold. */
    await db.query(`update public.hr_boss_calls set fight_fee = 50 where call_id = 'rat_king'`);
    const fee = Number(await one(db, `select fight_fee::text from public.hr_boss_calls where call_id = 'rat_king'`));
    const stam = Number(await one(db, `select fight_stamina_ms::text from public.hr_boss_calls where call_id = 'rat_king'`));
    const pool0 = Number(await one(db, 'select public.hr_stamina_of($1::uuid, 0, now())::text', [a]));
    await feeType(db);
    await event(db, 'zz_le_halls', 'zz_le_fee', 0, ['world'], (await nowMs(db)) - 60 * MIN, 12);
    const quote = () => one(db, `select public.hr_boss_call_quote($1::uuid, 0, 'rat_king')`, [a]);
    const call = async (price) => {
      await db.query('delete from public.hr_rate_counters where user_id = $1', [a]);
      await asUser(db, a);
      const r = await one(db, `select public.hr_boss_call(0, 'rat_king', 2, $1, $2::uuid)`, [price, key()]);
      await asUser(db, '');
      return r;
    };
    const purse = async () => Number(await one(db, 'select public.hr_purse_of($1::uuid)::text', [a]));
    const rows = () => q(db, `select intent, gold, meta from public.player_ledger where user_id = $1 and intent like 'boss\\_call:%'`, [a]);
    const seated = async () => Number(await one(db, 'select count(*) from public.hunt_sessions where instance_id = $1 and ended_at is null', [pid]));
    let v = await quote();
    if (Number(v.price) !== fee || v.fee_pm !== 1000 || v.event !== null) bad.push('off: the quote reads ' + JSON.stringify(v));
    v = await call(0);
    if (!v || v.error !== 'quote_changed' || await purse() !== 100000 || (await rows()).length || await seated()) bad.push('off: a free call answered ' + JSON.stringify(v));
    await flip(db, 'event_zz_le_fee', 'accounts', [a]);
    v = await quote();
    if (Number(v.price) !== 0 || v.fee_pm !== 0 || v.event !== 'zz_le_halls') bad.push('on: the quote reads ' + JSON.stringify(v));
    v = await call(0);
    const led = await rows();
    if (!v || v.ok !== true || await purse() !== 100000 || await seated() !== 2) bad.push('on: the free call answered ' + JSON.stringify(v).slice(0, 200) + ', the purse ' + await purse());
    if (led.length !== 1 || led[0].intent !== 'boss_call:rat_king:2:0' || Number(led[0].gold || 0) !== 0 || led[0].meta.fee_pm !== 0 || led[0].meta.event !== 'zz_le_halls')
      bad.push('on: the free call journalled ' + JSON.stringify(led));
    /* IT WAIVES GOLD ONLY: the fight's stamina is spent all the same */
    const pool1 = Number(await one(db, 'select stamina_ms::text from public.player_state where user_id = $1 and slot = 0', [a]));
    if (pool1 > pool0 - stam + 5000 || pool1 < pool0 - stam) bad.push('on: a fight with no fee left the pool at ' + pool1 + ' of ' + pool0 + ', want one fight (' + stam + ') off');
    /* THE DIAL IS EACH ACCOUNT'S OWN: the member's account is not in the switch, so its first fight costs the row's fee; the leader's series keeps 0 */
    const bGold = Number(await one(db, 'select public.hr_purse_of($1::uuid)::text', [b]));
    if (bGold !== 100000 - fee) bad.push('on: the member outside the switch paid ' + (100000 - bGold) + ', want its own fee ' + fee);
    const fees = await q(db, 'select user_id, call_fee::text as f from public.hunt_sessions where instance_id = $1 and ended_at is null order by seat', [pid]);
    if (fees.length !== 2 || Number(fees.find((x) => x.user_id === a).f) !== 0 || Number(fees.find((x) => x.user_id === b).f) !== fee) bad.push('on: the series keeps the fees ' + JSON.stringify(fees));
    v = await call(-1);
    if (!v || v.error !== 'bad_quote') bad.push('a price under 0 answered ' + JSON.stringify(v));
    return bad;
  },

  'LE-SECTION': async (db, M) => {
    const bad = [];
    const [a, b] = UIDS;
    for (const uid of [a, b]) await H.character(db, M, uid, { level: 5 });
    const t = await nowMs(db);
    await event(db, 'zz_le_soon', 'xp_bonus', 1250, ['world'], t + 2 * 24 * 60 * MIN, 3);
    await event(db, 'zz_le_late', 'xp_bonus', 1250, ['world'], t + 30 * 24 * 60 * MIN, 3);
    await feeType(db);
    await event(db, 'zz_le_halls', 'zz_le_fee', 0, ['world'], t - MIN, 3);
    await flip(db, 'event_xp_bonus', 'accounts', [a]);
    const sa = await one(db, `select public.hr_state_of($1::uuid, 0)->'live_events'`, [a]);
    const sb = await one(db, `select public.hr_state_of($1::uuid, 0)->'live_events'`, [b]);
    const ids = (sa || []).map((x) => x.id + ':' + x.live);
    if (ids.join(',') !== 'zz_le_soon:false') bad.push('the account\'s section lists ' + JSON.stringify(sa) + ' (want the bonus in 2 days, not on yet; not the one in 30 days, past the cycle; not the fee row, its switch off)');
    if (sb !== null && sb !== undefined) bad.push('a stranger\'s section reads ' + JSON.stringify(sb));
    await flip(db, 'event_zz_le_fee', 'everyone');
    const sc = await one(db, `select public.hr_state_of($1::uuid, 0)->'live_events'`, [b]);
    if (!sc || sc.map((x) => x.id + ':' + x.live).join(',') !== 'zz_le_halls:true') bad.push('the fee row on for everyone reads ' + JSON.stringify(sc) + ' for the stranger');
    return bad;
  },

  'LE-FINDSDB': async (db, M) => {
    const bad = [];
    const glade = { level: 24, inv: { cooked_shrimp: 200 }, bag: [{ item: 'cooked_shrimp', qty: 200 }], gold: 1000000, realGround: true, hunt: 'mosslight_glade' };
    const h = await H.hunter(db, M, { realGround: true, hunt: 'mosslight_glade', party: [0, 1, 2, 3].map((i) => (i ? { ...glade } : { ...glade, minutesAgo: 42 })) });
    await db.query("update public.hr_flags set enabled = true where key = any ($1::text[])", [['trait_drops', 'trait_pieces', 'signatures', 'personal_loot']]);
    /* A DIAL THE EYE CAN SEE: x60 for this arm alone (its transaction rolls back); the shape's own ceiling is held by 1582's self-check */
    await db.query('alter table public.hr_live_event_types drop constraint hr_live_event_types_shape, drop constraint hr_live_event_types_check');
    await db.query("update public.hr_live_event_types set hi = 60000 where type_id = 'ground_finds'");
    const state = async () => {
      const snaps = [];
      for (let i = 0; i < 4; i++) snaps.push(await H.snapshot(db, h.sids[i], UIDS[i]));
      /* the tally's first kills are a set: 1532 lists them in no promised order (LE-VIEWED is red on that order on set/v0.3.37 too) */
      for (const x of snaps) if (x.tally && Array.isArray(x.tally.first_kills)) x.tally.first_kills.sort();
      const pieces = await q(db, 'select user_id::text u, rarity, base from public.trait_pieces where user_id = any ($1::uuid[]) order by 1, 2, 3', [UIDS]);
      const pity = await q(db, 'select user_id::text u, rarity, misses::text m from public.hero_pity where user_id = any ($1::uuid[]) order by 1, 2', [UIDS]);
      return { snaps, pieces, pity };
    };
    const run = async (setup, list) => {
      await db.query('savepoint le_finds');
      if (setup) await setup();
      await cuts(db, M, list);
      const s = await state();
      await db.query('rollback to savepoint le_finds');
      return s;
    };
    const row = () => event(db, 'zz_le_find', 'ground_finds', 60000, ['mosslight_glade'], h.from + 5 * MIN, 2);
    const closed = [h.from + 40 * MIN];
    const none = await run(null, closed);
    const dark = await run(row, closed);
    const on = await run(async () => { await row(); await flip(db, 'event_ground_finds', 'accounts', [UIDS[0]]); }, closed);
    const viewed = await run(async () => { await row(); await flip(db, 'event_ground_finds', 'accounts', [UIDS[0]]); }, every(h.from, 16000, 40 * MIN));
    if (JSON.stringify(dark) !== JSON.stringify(none)) bad.push('with the switch off the row moved the hunt: ' + firstDiff(JSON.stringify(dark), JSON.stringify(none)));
    /* what a find is worth is the only thing that may move: the level, the purse, the falls, the kills stay */
    const still = (s) => JSON.stringify([s.level_xp, s.gold, s.hp, s.deaths, s.skills, s.session, s.instance && s.instance.world_swing]);
    for (let i = 0; i < 4; i++) if (still(on.snaps[i]) !== still(none.snaps[i])) bad.push('the weekend moved more than finds for hero ' + i + ': ' + firstDiff(still(on.snaps[i]), still(none.snaps[i])));
    const mine = (s, i) => JSON.stringify([s.snaps[i].inv, s.pieces.filter((p) => p.u === UIDS[i])]);
    for (let i = 1; i < 4; i++) if (mine(on, i) !== mine(none, i)) bad.push('hero ' + i + ' (not on) found another set: ' + firstDiff(mine(on, i), mine(none, i)));
    const got = (s) => s.pieces.filter((p) => p.u === UIDS[0]).length + Number((Object.entries(s.snaps[0].stats || {}).find(([k]) => /^stat:rare_drops:/.test(k)) || [0, 0])[1]);
    if (!(got(on) > got(none))) bad.push('the account with the weekend found ' + got(on) + ', ' + got(none) + ' without it');
    if (JSON.stringify(viewed) !== JSON.stringify(on)) bad.push('the hunt viewed lands another state than the browser closed: ' + firstDiff(JSON.stringify(viewed), JSON.stringify(on)));
    console.log('  LE-FINDSDB a four on the Glade, 40 min, x60 from minute 5 for one account: it found ' + got(on) + ' (' + got(none) + ' without); pieces ' + on.pieces.length + ' and ' + none.pieces.length);
    return bad;
  },

  'LE-JOIN': async (db, M) => {
    const bad = [];
    const h = await H.hunter(db, M, { ...HERO, minutesAgo: 12 });
    await flip(db, 'event_xp_bonus', 'everyone');
    const run = async (rows, list) => {
      await db.query('savepoint le_join');
      for (const [id, from, hours] of rows) await event(db, id, 'xp_bonus', 1250, ['world'], from, hours);
      await cuts(db, M, list);
      const s = await H.snapshot(db, h.sid, UID);
      await db.query('rollback to savepoint le_join');
      return s;
    };
    const closed = [h.from + 11 * MIN], join = h.from + 5 * MIN, first = join - 60 * MIN;
    const one = await run([['zz_le_one', first, 2]], closed), two = await run([['zz_le_a', first, 1], ['zz_le_b', join, 1]], closed);
    const half = await run([['zz_le_a', first, 1]], closed), viewed = await run([['zz_le_a', first, 1], ['zz_le_b', join, 1]], every(h.from, 16000, 11 * MIN));
    if (!(xpEventOf(one) > 0) || lx(two) !== lx(one) || xpEventOf(two) !== xpEventOf(one) || others(two) !== others(one)) bad.push('two rows that meet paid ' + lx(two) + ' (' + xpEventOf(two) + ' the event\'s), one row ' + lx(one) + ' (' + xpEventOf(one) + ')');
    if (lx(viewed) !== lx(two) || xpEventOf(viewed) !== xpEventOf(two)) bad.push('viewed, the hunt across the join earned ' + lx(viewed) + ', closed ' + lx(two));
    if (!(xpEventOf(half) > 0) || !(xpEventOf(half) < xpEventOf(two))) bad.push('an event that ended at minute 5 added ' + xpEventOf(half) + ', one that ran on ' + xpEventOf(two));
    console.log('  LE-JOIN 11 min, the join at minute 5: ' + xpEventOf(two) + ' the event\'s in two rows, ' + xpEventOf(one) + ' in one, ' + xpEventOf(half) + ' when it ends there');
    return bad;
  },

  'LE-HOLIDAY': async (db) => {
    const bad = [];
    const START = Date.parse('2026-12-25T06:00:00Z'), JOIN = Date.parse('2026-12-29T06:00:00Z'), END = Date.parse('2027-01-02T06:00:00Z'), HOUR = 60 * MIN;
    for (const s of ['event_xp_bonus', 'event_world_boss', 'event_ground_finds']) await flip(db, s, 'everyone');
    const windows = (from, to) => one(db, `select public.hr_live_xp_windows($1::uuid, $2, to_timestamp($3::bigint / 1000.0), to_timestamp($4::bigint / 1000.0))`, [UID, GROUND, from, to]);
    const all = await windows(START - 48 * HOUR, END + 48 * HOUR);
    if (JSON.stringify(all) !== JSON.stringify([[START, JOIN, 1250], [JOIN, END, 1250]])) bad.push('the Christmas windows read ' + JSON.stringify(all));
    for (const [from, to] of [[START - HOUR, START], [END, END + HOUR]]) if (JSON.stringify(await windows(from, to)) !== '[]') bad.push('outside it a hunt reads ' + JSON.stringify(await windows(from, to)));
    const most = await one(db, `select public.hr_live_xp_max_pm($1::uuid, $2, to_timestamp($3::bigint / 1000.0), to_timestamp($4::bigint / 1000.0))`, [UID, GROUND, START - HOUR, END + HOUR]);
    if (Number(most) !== 1250) bad.push('the most a kill may be paid reads ' + most);
    const said = async (ms) => {
      await db.query('delete from public.chat_messages where channel = \'system\'');
      for (const m of [0, 1, 2]) await db.query('select public.hr_live_events_announce(to_timestamp($1::bigint / 1000.0))', [ms + m * MIN]);
      return (await q(db, `select body from public.chat_messages where channel = 'system' order by body`)).map((r) => r.body).join(' / ');
    };
    const heard = [await said(START), await said(JOIN), await said(END)];
    const want = ['Christmas Event: +25% Level XP until Saturday 02 January at 06:00 UTC', '', 'Christmas Event ended'];
    if (JSON.stringify(heard) !== JSON.stringify(want)) bad.push('System said ' + JSON.stringify(heard));
    return bad;
  },

  'LE-ANNOUNCE': async (db) => {
    const bad = [];
    const t = await nowMs(db);
    await flip(db, 'event_xp_bonus', 'everyone');
    await event(db, 'zz_le_ann', 'xp_bonus', 1250, ['world'], t - 5 * MIN, 1, { everyDays: 7, start: 'The probe started. {pct}% until {end}.' });
    await db.query('select public.hr_live_events_announce(now())');
    await db.query('select public.hr_live_events_announce(now())');
    const lines = await q(db, `select body, from_name from public.chat_messages where channel = 'system' and body like 'The probe started.%'`);
    if (lines.length !== 1 || !/^The probe started\. 25% until [A-Z][a-z]+day at \d\d:\d\d UTC\.$/.test(lines[0].body) || lines[0].from_name !== 'Havora') bad.push('the start went out as ' + JSON.stringify(lines));
    await flip(db, 'event_xp_bonus', 'testers');
    await event(db, 'zz_le_quiet', 'xp_bonus', 1250, ['world'], t - 3 * MIN, 1, { start: 'The quiet probe started.' });
    await db.query('select public.hr_live_events_announce(now())');
    const quiet = await q(db, `select body from public.chat_messages where body like 'The quiet probe%'`);
    const note = await q(db, `select lines from public.hr_live_event_notices where event_id = 'zz_le_quiet' and edge = 'start'`);
    if (quiet.length || note.length !== 1 || note[0].lines !== 0) bad.push('a testers\' event went out as ' + JSON.stringify(quiet) + ' (notice ' + JSON.stringify(note) + ')');
    return bad;
  },
};

async function runArms(db, M, only) {
  const out = {};
  for (const name of ARMS) {
    if (only && !only.includes(name)) continue;
    if (name === 'LE-PMAT') { out[name] = lePmat(M); continue; }
    if (name === 'LE-KILL') { out[name] = leKill(M); continue; }
    if (name === 'LE-FIND') { out[name] = leFind(M); continue; }
    if (name === 'LE-FINDS') { out[name] = await leFinds(M); continue; }
    try {
      out[name] = await inTx(db, async () => {
        if (name !== 'LE-CAT' && name !== 'LE-HOLIDAY') { await db.query('delete from public.hr_live_event_notices'); await db.query('delete from public.hr_live_events'); }
        await db.query('savepoint le_arm');
        return DB_ARMS[name](db, M);
      });
    } catch (e) {
      /* a window the server refused (H.settleTo throws on one) is the arm's finding, never the harness's */
      const m = String(e && e.message);
      out[name] = [(/^settle to \S+ refused:/.test(m) ? 'a window was refused: ' : 'threw: ') + m.slice(0, 400)];
    }
  }
  return out;
}

/* DB mutants: one anchored edit of a live body (every occurrence), the arm that must go red. Engine mutants: one anchored edit of a temp copy. */
const SIG = { apply: 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)', windows: 'public.hr_live_xp_windows(uuid,text,timestamp with time zone,timestamp with time zone)',
  fee: 'public.hr_live_fee_of(uuid,text,timestamp with time zone)', quote: 'public.hr_boss_call_quote(uuid,integer,text)', view: 'public.hr_live_events_view(uuid,integer)',
  announce: 'public.hr_live_events_announce(timestamp with time zone)', best: 'public.hr_hunt_figures(uuid)', read: 'public.hr_hunt_instance_read(uuid,integer)',
  verb: 'public.hr_boss_call(integer,text,integer,bigint,uuid)',
  finds: 'public.hr_live_find_windows(uuid,text,timestamp with time zone,timestamp with time zone)' };
const DB_MUTANTS = [
  { arm: 'LE-FINDSDB', name: 'the weekend never asks the switch', fn: SIG.finds, find: 'public.hr_feature_on(t.switch_id, p_user)', replace: 'true' },
  { arm: 'LE-FINDSDB', name: 'the weekend is on every ground', fn: SIG.finds, find: 'e.scope @> array[p_ground]', replace: 'not (e.scope @> array[p_ground])' },
  { arm: 'LE-BOUND', name: 'the Level XP bound ignores the dial (an honest event window refused)', fn: SIG.apply,
    find: ' * public.hr_live_xp_max_pm(p_user, v_s.hunt_id, v_s.settled_to, v_to) / 1000.0 then', replace: ' then' },
  { arm: 'LE-BOUND', name: 'the Level XP bound doubles whatever is live', fn: SIG.apply, find: 'v_s.settled_to, v_to) / 1000.0 then', replace: 'v_s.settled_to, v_to) / 500.0 then' },
  { arm: 'LE-BOUND', name: 'an event part is taken with no event live', fn: SIG.apply, find: '(select case when q.m = 1000 then 0', replace: '(select case when false then 0' },
  /* the tally's one write a member (2027-04-08-member-write-once.sql folds the store bill into it, so xp_event is its third column) */
  { arm: 'LE-CLOSED', name: 'the event\'s part is never kept on the tally', fn: SIG.apply,
    find: 'xp_event = t.xp_event + coalesce((p_hunt->>\'xp_event\')::bigint, 0),\n           dealt = case', replace: 'dealt = case' },
  { arm: 'LE-CLOSED', name: 'a best keeps the event\'s part', fn: SIG.best,
    find: ' - coalesce(v_t.xp_event, 0) / v_wall_h', replace: '' },
  { arm: 'LE-CLOSED', name: 'the instance read hands the engine no windows', fn: SIG.read,
    find: "'live_xp', public.hr_hunt_xp_windows(h.id, h.user_id, v_i.hunt_id, v_i.settled_to, now() + interval '1 hour')", replace: "'live_xp', '[]'::jsonb" },
  { arm: 'LE-SWITCH', name: 'the XP windows never ask the switch', fn: SIG.windows, find: 'public.hr_feature_on(t.switch_id, p_user)', replace: 'true' },
  { arm: 'LE-PARTY', name: 'the XP windows are the first member\'s for every member', fn: SIG.read,
    find: 'public.hr_hunt_xp_windows(h.id, h.user_id,', replace: 'public.hr_hunt_xp_windows(h.id, (select h2.user_id from public.hunt_sessions h2 where h2.instance_id = v_i.id order by h2.entered_at, h2.user_id limit 1),' },
  { arm: 'LE-FEE', name: 'the quote ignores the fee dial', fn: SIG.quote, find: "v_price := (r.fight_fee::bigint * (v_fee->>'pm')::int + 999) / 1000;", replace: 'v_price := r.fight_fee::bigint;' },
  { arm: 'LE-FEE', name: 'the fee dial never asks the switch', fn: SIG.fee, find: 'and public.hr_feature_on(t.switch_id, p_user)', replace: '' },
  { arm: 'LE-FEE', name: 'a waived fee waives the stamina too', fn: SIG.verb, find: 'set stamina_ms = v_stam - v_c.fight_stamina_ms, stamina_at = v_m.hunt_from,', replace: 'set stamina_ms = v_stam - (case when v_fee = 0 then 0 else v_c.fight_stamina_ms end), stamina_at = v_m.hunt_from,' },
  { arm: 'LE-FEE', name: 'a member rides the leader\'s dial', fn: SIG.verb, find: "v_pm := (public.hr_live_fee_of(v_m.user_id, v_c.call_id, now())->>'pm')::int;", replace: "v_pm := (public.hr_live_fee_of(v_uid, v_c.call_id, now())->>'pm')::int;" },
  { arm: 'LE-SECTION', name: 'the section lists every event, switch or not', fn: SIG.view, find: '           where public.hr_feature_on(t.switch_id, p_user)) x;', replace: '           ) x;' },
  { arm: 'LE-FIRE', name: 'a fire-sized window pays its typed floor, not its lit size', fn: SIG.windows,
    find: "case when ev.sized_by = 'fire' then public.hr_hearthrise_pm(ev.event_id, x.starts) else ev.pm end", replace: 'ev.pm' },
  { arm: 'LE-FIRE', name: 'an unlit window pays the ceiling', fn: 'public.hr_hearthrise_pm(text,timestamp with time zone)',
    find: '(select r.floor_pm from public.hr_hearth_fire_rule r where r.id)', replace: '1250' },
  { arm: 'LE-FOLD', name: 'the minute job reads up to now', fn: 'public.hr_hearthrise_tick()', find: "now() - interval '30 seconds'", replace: 'now()' },
  { arm: 'LE-FOLD', name: 'the fold passes over a burn by hand', fn: 'public.hr_hearth_fire_fold(timestamp with time zone)', find: "or (l.kind = 'shop' and l.intent like 'flame\\_burn:%')", replace: '' },
  { arm: 'LE-FOLD', name: 'the fold passes over what a hunt burned', fn: 'public.hr_hearth_fire_remains(text,text,jsonb)', find: "when p_kind = 'combat' and", replace: 'when false and' },
  { arm: 'LE-FOLD', name: 'the fire day cap is gone', fn: 'public.hr_hearth_fire_fold(timestamp with time zone)', find: 'v_new := least(v_cap, v_old + b.fuel);', replace: 'v_new := v_old + b.fuel;' },
  { arm: 'LE-ANNOUNCE', name: 'a testers\' event is announced to everyone', fn: SIG.announce, find: "and f.scope = 'everyone');", replace: "and f.scope <> 'off');" },
  { arm: 'LE-JOIN', name: 'a row that meets the next pays nothing', fn: SIG.windows, find: 'w.a <= s.a and w.b >= s.b', replace: 'w.a <= s.a and w.b > s.b' },
  { arm: 'LE-HOLIDAY', name: 'the join is announced', fn: SIG.announce, find: 'continue when v_ins = 0 or not v_on;', replace: 'continue when not v_on;' },
  { arm: 'LE-ANNOUNCE', name: 'an edge is announced at every run', fn: SIG.announce, find: 'continue when v_ins = 0 or not v_on;', replace: 'continue when not v_on;' },
];
const JS_MUTANTS = [
  { arm: 'LE-FIND', name: 'a weekend\'s dial is counted in the pity a miss leaves', file: 'src/core/trait-roll.js', from: 'pityAfter(owed, p, hit)', to: 'pityAfter(owed, p * event, hit)' },
  { arm: 'LE-FIND', name: 'a Rare roll never reads the weekend', file: 'src/core/trait-roll.js', from: 'pityChance(p, owed) * pityLift(event)', to: 'pityChance(p, owed)' },
  { arm: 'LE-FIND', name: 'pity swallows half the weekend again', file: 'src/core/trait-roll.js', from: 'pityChance(p, owed) * pityLift(event)', to: 'pityChance(p, owed) * event' },
  { arm: 'LE-FIND', name: 'every row of the ground comes likelier, not the Rare band alone', file: 'src/core/drops.js', from: "m.featuredMult == null || row.band !== 'rare' ? 1", to: 'm.featuredMult == null ? 1' },
  { arm: 'LE-FIND', name: 'a Signature never reads the weekend', file: 'src/core/signature-roll.js', from: 'chance = eventOf ? p * eventOf(id) : p;', to: 'chance = p;' },
  { arm: 'LE-FINDS', name: 'a kill reads the weekend with no time', file: 'src/core/hunt-rewards.js', from: 'ctx.findMultOf({ id }, atMs) : 1)', to: 'ctx.findMultOf({ id }, Infinity) : 1)' },
  { arm: 'LE-FINDS', name: 'one hero\'s weekend is the whole party\'s', file: 'src/core/hunt-rewards.js', from: 'ctx.findMultOf({ id }, atMs) : 1)', to: 'Math.max(...Array.from({ length: 500 }, (_, i) => ctx.findMultOf({ id: i }, atMs))) : 1)' },
  { arm: 'LE-FINDSDB', name: 'the member input drops the weekend', file: 'supabase/functions/hr-accrue/hunt-settle.js',
    from: 'liveFinds: Array.isArray(m.live_finds) && m.live_finds.length ? m.live_finds : null,', to: 'liveFinds: null,' },
  { arm: 'LE-PMAT', name: 'a window holds its end instant', file: 'src/core/live-events.js', from: 'atMs >= from && atMs < to) return pm;', to: 'atMs >= from && atMs <= to) return pm;' },
  { arm: 'LE-PMAT', name: 'every hero takes the first windowed hero\'s dial', file: 'src/core/live-events.js',
    from: 'const hit = live.find(([s]) => s.member && s.member.unitId === (hero && hero.id));', to: 'const hit = live[0];' },
  { arm: 'LE-KILL', name: 'a kill reads its dial with no time', file: 'src/core/hunt/xp-share.js', from: 'const m = f ? f(hero, sc.atMs) : 1;', to: 'const m = f ? f(hero) : 1;' },
  { arm: 'LE-KILL', name: 'the event\'s part is not told apart', file: 'src/core/hunt/xp-share.js', from: 'ev: paid === plain ? 0 : Math.max(0, amount - at(plain))', to: 'ev: 0' },
  { arm: 'LE-CLOSED', name: 'the settle sets no hook', file: 'supabase/functions/hr-accrue/accrue-hunt.js', from: 'const xpMultOf = xpMultFor(sides, (sd) => sd.mi.liveXp);', to: 'const xpMultOf = null;' },
  { arm: 'LE-CLOSED', name: 'the member input drops the windows', file: 'supabase/functions/hr-accrue/hunt-settle.js',
    from: 'liveXp: Array.isArray(m.live_xp) && m.live_xp.length ? m.live_xp : null,', to: 'liveXp: null,' },
  { arm: 'LE-CLOSED', name: 'the proposal never sends the event\'s part', file: 'supabase/functions/hr-accrue/accrue-hunt.js',
    from: '...(xpEvent > 0 ? { xp_event: xpEvent } : {}),', to: '' },
  { arm: 'LE-CAT', name: 'the server\'s events drift from the data (the generator moved, the file not regenerated)', file: 'tools/gen-live-events.mjs',
    from: 'events.push({ id, type: e.type, pm, sizedBy, boss, scope,', to: 'events.push({ id, type: e.type, pm: pm + 1, sizedBy, boss, scope,' },
];

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  const { mkdtempSync, mkdirSync, cpSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(1); }
  await H.pinDice(db);
  /* the XP dial's bound is read on the Thicket's rows as written (a kill's row XP, the bound the plain settle allows), so its scale rows leave
     this database (tests/_off-scale.mjs; the re-aim onto the scale's own Level-share bound is named debt, CONFLICTS 2026-11-26) */
  await (await import('./_off-scale.mjs')).offScale(db, [GROUND]);
  const at = (root, f) => import(pathToFileURL(join(root, f)).href + V);
  const load = async (root) => ({ ...(await H.loadEdge(root)), root, LE: await at(root, 'src/core/live-events.js'), XS: await at(root, 'src/core/hunt/xp-share.js'),
    DZ: await at(root, 'src/core/hunt/danger.js'), TR: await at(root, 'src/core/trait-roll.js'), DR: await at(root, 'src/core/drops.js'), SG: await at(root, 'src/core/signature-roll.js'),
    HG: await at(root, 'src/data/hunt-grounds.js'), MON: await at(root, 'src/data/monsters.js'), PG: await import('./hunt-core/fixtures/play-ground.mjs') });
  if (MUTATE) {
    let bad = 0;
    const M = await load(ROOT);
    const need = (m, res) => {
      const p = (res[m.arm] || [])[0];
      if (!p) { console.error('✗ ' + m.arm + ' stayed GREEN on: ' + m.name); return 1; }
      if (/^threw/.test(p)) { console.error('✗ harness: ' + m.arm + ' threw on: ' + m.name + ' (' + p.slice(0, 160) + ')'); return 1; }
      console.log('✓ ' + m.arm + ' goes red on: ' + m.name + '  (' + p.slice(0, 110) + ')'); return 0;
    };
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
    for (const m of DB_MUTANTS.filter((x) => !pick || x.name.includes(pick))) {
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).split(String.fromCharCode(13)).join('');
      if (def.split(m.find).length < 2) { console.error('✗ db mutant "' + m.name + '": anchor not found in ' + m.fn); bad++; continue; }
      await db.exec(def.split(m.find).join(m.replace));
      try { bad += need(m, await runArms(db, M, [m.arm])); } finally { await db.exec(def); }
    }
    for (const m of JS_MUTANTS.filter((x) => !pick || x.name.includes(pick))) {
      const dir = mkdtempSync(join(tmpdir(), 'hr-le-'));
      try {
        for (const d of ['src/core', 'src/data', 'src/build-info.js', 'supabase/functions/hr-accrue', 'tools/gen-live-events.mjs', 'tools/lib/whole-list.mjs', 'tests/_is-main.mjs']) {
          mkdirSync(dirname(join(dir, d)), { recursive: true });
          cpSync(join(ROOT, d), join(dir, d), { recursive: true });
        }
        const p = join(dir, m.file);
        const src = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
        if (src.split(m.from).length !== 2) { console.error('✗ mutant "' + m.name + '": marker not found exactly once in ' + m.file); bad++; continue; }
        writeFileSync(p, src.replace(m.from, () => m.to));
        const Mx = await load(dir);
        bad += need(m, await runArms(db, Mx, [m.arm]));
      } finally { rmSync(dir, { recursive: true, force: true }); }
    }
    const total = DB_MUTANTS.length + JS_MUTANTS.length;
    console.log(bad ? 'live-events --mutate: ' + bad + ' mutant(s) survived' : 'live-events --mutate: all ' + (pick ? 'picked' : total) + ' mutants killed');
    process.exit(bad ? 1 : 0);
  }
  const M = await load(ROOT);
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const res = await runArms(db, M, onlyArg ? onlyArg.slice(7).split(',') : undefined);
  let red = 0;
  for (const [name, problems] of Object.entries(res)) {
    if (problems && problems.length) { red++; for (const p of problems) console.error('✗ ' + name + ': ' + p); }
    else console.log('✓ ' + name);
  }
  console.log(red ? 'live-events: ' + red + ' arm(s) red' : 'live-events: all ' + Object.keys(res).length + ' arms green');
  process.exit(red ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
