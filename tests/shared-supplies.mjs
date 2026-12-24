#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/shared-supplies.mjs — AN ACCOUNT'S HEROES SHARE THEIR FOOD AND DRINK
//   (feat/shared-supplies, 2026-12-23; supabase/migrations/1970-supplies-home-to-storage.sql, 1971-bag-supplies-to-storage.sql).
//
// THE REPORT (a player, 2026-12-23): "if all items is shared across account, why not share all supplies/food across all?" What a hunt brought
// home stayed in that hero's bag, and a hero that left without food bought the Shop's all hunt beside fresh cooking in Storage.
//
//   SS-HOME   ★ BOTH PATHS, the real settle and the real Leave: what the hunt did not eat goes to Storage, none to the bag, no unit made or lost
//   SS-NEXT   ★ the report itself: another hero of the account, with nothing of its own, then sets out with that food
//   SS-KEEP   what stays in the bag: a locked kind, arrows and runes, the stack the hunt never packed, a new kind with Storage full
//   SS-FRESH  ★ BOTH PATHS: a hunt that left with no food; at minute 4 a job lands 60 in Storage: the hunt takes them, eats
//             them and buys none from minute 8 on (CONTROL, nothing lands: it buys to the end). Food the bar doesn't name is never taken; at bag_lines none is
//             A Storage row untouched for ten minutes doesn't have the bar read again (Security F3, the cost of a settle)
//   SS-ONCE   1971 (and another account's hero picking up food meanwhile doesn't stop it): unlocked food and drink of every hero go to Storage, the locked, the ammo and the runes stay, a second apply moves nothing; short of locks, it refuses
//
//   node tests/shared-supplies.mjs            the guard
//   node tests/shared-supplies.mjs --mutate   planted SQL bodies must each turn their own arm red
// ci-step: in-page-9 | Shared supplies - a hunt's leftovers go to Storage and a running hunt picks up food it left without, both paths
// ci-run: node tests/shared-supplies.mjs
// ci-run: node tools/mutant-gate.mjs node tests/shared-supplies.mjs --mutate
// mutant-anchors: supabase/migrations/1970-supplies-home-to-storage.sql
//   (every mutant patches a live SQL body on a booted replay, never a file, but each anchor is text that file writes into the body)
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { HARNESS as H } from './hunt-sessions-settle.mjs';

const U = H.UIDS[0];
const MIN = 60000, T0 = Date.UTC(2026, 11, 1, 12, 0, 0);
const FOOD = 'cooked_shrimp', DRINK = 'turnip_juice', SHOT = 'iron_arrows', OTHER = 'cooked_shark';
const PATHS = Object.freeze({ viewed: 16000, closed: 120000 });
const HOME = 'public.hr_hunt_supplies_home(uuid)', REST = 'public.hr_hunt_depot_restock(uuid)';
const ONCE = readFileSync(new URL('../supabase/migrations/1971-bag-supplies-to-storage.sql', import.meta.url), 'utf8');
const harness = (m) => Object.assign(new Error(m), { harness: true });
const one = async (db, q, v = []) => Object.values((await db.query(q, v)).rows[0] || {})[0];
/* THE SAME DICE IN EVERY HUNT, so a hunt with food landed plays the fight of the one without, and a planted fault the guard's own (run
   51560036644: the dice ran on from fault to fault, one drew a hunt that ate nothing after minute 8, and its fault went unjudged). */
const DICE = 1000;
const rewind = (db) => db.query(`select setval('public.hr_test_uuid_seq', $1::bigint, false)`, [DICE]);
const clockOf = (db) => (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
const ghouls = () => { const g = H.mixedRow(); return { ...g, pockets: g.pockets.map((p) => ({ ...p, spawns: p.spawns.map((s) => ({ ...s, monster: 'ghoul' })) })) }; };
const bagOf = (db, slot = 0) => one(db, `select coalesce(jsonb_object_agg(item_id, qty), '{}') from public.player_inventory where user_id = $1 and slot = $2`, [U, slot]);
const storeOf = (db) => one(db, `select coalesce(jsonb_object_agg(item_id, qty), '{}') from public.account_bank where user_id = $1`, [U]);
const ate = (db, sid) => one(db, `select jsonb_build_object('own', coalesce(t.supplies, '{}'), 'shop', coalesce((select sum((x.value #>> '{}')::bigint) from jsonb_each(t.bought) x
  join public.hr_hunt_basic_supplies q on q.basic_id = x.key and q.kind = 'heal'), 0)) from public.hunt_session_tally t where t.session_id = $1`, [sid]);
const put = (db, table, item, qty, slot = 0) => (table === 'bag'
  ? db.query(`insert into public.player_inventory as p (user_id, slot, item_id, qty) values ($1, $2, $3, $4) on conflict (user_id, slot, item_id) do update set qty = p.qty + excluded.qty`, [U, slot, item, qty])
  : db.query(`insert into public.account_bank as p (user_id, item_id, qty, updated_at) values ($1, $2, $3, now()) on conflict (user_id, item_id) do update set qty = p.qty + excluded.qty, updated_at = now()`, [U, item, qty]));
const asU = async (db) => { await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [U]); await db.query('delete from public.hr_rate_counters where user_id = $1', [U]); };
const leave = async (db) => { await asU(db); const r = await one(db, 'select public.hr_hunt_leave(0, gen_random_uuid())'); if (!r || r.ok !== true) throw harness('leave: ' + JSON.stringify(r)); };

/* One hunt of `pack`, left at minute 2 (the real verb), settled to its end; `before` seeds the bag and Storage once the hunt is out. */
const hunt = (db, M, stepMs, { pack, before = null, after = null }) => H.inTx(db, async () => {
  const clock = clockOf(db);
  await clock(T0);
  await rewind(db);
  const h = await H.hunter(db, M, { fromMs: T0, level: 24, row: ghouls, inv: pack, bag: Object.entries(pack).map(([item, qty]) => ({ item, qty })), gold: 100000 });
  const kept = await bagOf(db);
  if (before) await before();
  await H.run(db, M, h.from, H.ticksOf(stepMs, 2 * MIN), { clock });
  await leave(db);
  await H.run(db, M, h.from + 2 * MIN, H.ticksOf(stepMs, 4 * MIN), { clock });
  if (await one(db, 'select end_reason from public.hunt_sessions where id = $1', [h.sid]) !== 'left') throw harness('the hunt did not end on the Leave');
  const out = { kept, bag: await bagOf(db), storage: await storeOf(db), ate: await ate(db, h.sid),
    deposits: Number(await one(db, `select count(*) from public.player_ledger where user_id = $1 and intent = 'bank_deposit'`, [U])) };
  if (after) out.after = await after(h);
  return out;
});

async function homeReading(db, M) {
  const out = {};
  for (const [path, step] of Object.entries(PATHS)) {
    out[path] = await hunt(db, M, step, { pack: { [FOOD]: 200 }, after: async () => {
      await asU(db);
      const made = await one(db, 'select public.hr_create_character(1)');
      if (!made || (made.ok !== true && made.created !== true)) throw harness('the second hero: ' + JSON.stringify(made));
      await db.query('delete from public.player_inventory where user_id = $1 and slot = 1', [U]);
      const e = await one(db, `select public.hr_hunt_enter(1, 'mill_cellar', '[]'::jsonb, 0, null, gen_random_uuid())`);
      if (!e || e.ok !== true) throw harness('the second hero\'s enter: ' + JSON.stringify(e));
      return Number(await one(db, 'select coalesce(sum(qty_loaded), 0) from public.hunt_bag where session_id = $1 and item_id = $2', [e.session.id, FOOD]));
    } });
  }
  return out;
}
function homeRed(x) {
  const out = [];
  for (const [path, r] of Object.entries(x)) {
    const own = Number(r.ate.own[FOOD] || 0), left = 200 - own;
    if (!(own > 0 && left > 0)) { out.push(`SS-HOME harness: ${path} ate ${own} of 200`); continue; }
    if (r.bag[FOOD] || Number(r.storage[FOOD]) !== left || r.deposits !== 1) out.push(`SS-HOME ${path}: ate ${own} of 200, the bag has ${r.bag[FOOD] || 0}, Storage ${r.storage[FOOD] || 0} (want 0 and ${left}), ${r.deposits} deposits`);
    if (!(r.after > 0)) out.push(`SS-NEXT ${path}: the next hero set out with ${r.after} of the ${left} in Storage`);
  }
  return out;
}

async function keepReading(db, M) {
  const step = PATHS.closed;
  return {
    mixed: await hunt(db, M, step, { pack: { [FOOD]: 200, [DRINK]: 50, [SHOT]: 40 }, before: async () => {
      await put(db, 'bag', FOOD, 7);
      await db.query('insert into public.player_item_rules (user_id, slot, item_id, locked) values ($1, 0, $2, true)', [U, DRINK]);
    } }),
    full: await hunt(db, M, step, { pack: { [FOOD]: 200 }, before: async () => {
      await db.query('delete from public.account_bank where user_id = $1', [U]);
      await put(db, 'storage', OTHER, 5);
      await db.query('update public.hr_depot_config set base_stacks = 1 where only_row');
      await db.query('delete from public.account_storage_chests where user_id = $1', [U]);
    } }),
  };
}
function keepRed({ mixed: m, full: f }) {
  const out = [];
  if (Number(m.bag[FOOD]) !== 7) out.push(`SS-KEEP the 7 the hunt never packed: the bag has ${m.bag[FOOD] || 0}`);
  if (!(m.bag[DRINK] > 0) || m.storage[DRINK]) out.push(`SS-KEEP a locked drink left the bag: ${m.bag[DRINK] || 0} there, ${m.storage[DRINK] || 0} in Storage`);
  if (!(m.bag[SHOT] > 0) || m.storage[SHOT]) out.push(`SS-KEEP the arrows left the bag: ${m.bag[SHOT] || 0} there, ${m.storage[SHOT] || 0} in Storage`);
  if (f.storage[FOOD] || Number(f.bag[FOOD]) !== 200 - Number(f.ate.own[FOOD] || 0)) out.push(`SS-KEEP Storage full: the bag has ${f.bag[FOOD] || 0}, Storage ${JSON.stringify(f.storage)}`);
  return out;
}

const LANDS = 4 * MIN, SPAN = 24 * MIN, FRESH = 60;
async function freshReading(db, M, { both = true } = {}) {
  const play = (step, land, fill = false, old = false, tie = false) => H.inTx(db, async () => {
    const clock = clockOf(db);
    await clock(T0);
    await rewind(db);
    const h = await H.hunter(db, M, { fromMs: T0, level: 24, row: ghouls, inv: {}, bag: [], gold: 100000 });
    if (fill) await db.query(`insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential)
      select $1, $2, 0, q.item_id, 1, 1, false from public.hr_hunt_supplies q where q.item_id not in ($3, $4)
       order by q.item_id limit public.hr_hunt_limit('bag_lines')`, [h.sid, U, FOOD, OTHER]);
    let landed = false, at8 = null;
    for (const t of H.ticksOf(step, SPAN)(h.from)) {
      const r = await H.settleTo(db, M, t, { clock });
      if (r.skipped === 'no_hunt') throw harness('SS-FRESH: the hunt ended early');
      if (at8 === null && t >= h.from + 8 * MIN) at8 = Number((await ate(db, h.sid)).shop);
      if (land && !landed && t >= h.from + (old ? 11 * MIN : tie ? 2 * MIN : LANDS)) { landed = true; await put(db, 'storage', FOOD, FRESH); await put(db, 'storage', OTHER, FRESH);
        if (tie) await db.query('update public.account_bank a set updated_at = s.entered_at from public.hunt_sessions s where s.id = $2 and a.user_id = $1', [U, h.sid]);
        if (old) await db.query('update public.account_bank set updated_at = $2 where user_id = $1', [U, new Date(t - 10 * MIN).toISOString()]); }
    }
    const end = await ate(db, h.sid);
    return { ate: end, late: Number(end.shop) - at8, storage: await storeOf(db), lines: await one(db, `select coalesce(jsonb_object_agg(item_id, qty_left), '{}') from public.hunt_bag where session_id = $1 and item_id in ($2, $3)`, [h.sid, FOOD, OTHER]),
      pend: Number(await one(db, 'select coalesce(sum(qty), 0) from public.hunt_bag_pending where session_id = $1', [h.sid])) };
  });
  const out = { control: await play(PATHS.closed, false), full: await play(PATHS.closed, true, true).catch((e) => ({ refused: String(e && e.message || e).slice(0, 160), storage: {} })), old: await play(PATHS.closed, true, false, true), tie: await play(PATHS.closed, true, false, false, true) };
  for (const [p, step] of Object.entries(PATHS)) if (both || p === 'closed') out[p] = await play(step, true);
  return out;
}
function freshRed(x) {
  const out = [];
  if (!(x.control.late > 0) || x.control.ate.own[FOOD]) return [`SS-FRESH harness: with nothing in Storage the hunt read ${JSON.stringify(x.control.ate)} (${x.control.late} bought from minute 8), want the Shop's food alone, to the end`];
  for (const p of Object.keys(PATHS)) {
    const r = x[p];
    if (!r) continue;
    const own = Number(r.ate.own[FOOD] || 0);
    if (!(own > 0) || r.late) out.push(`SS-FRESH ${p}: ate ${own} of its own, and bought ${r.late} from minute 8 on (with none in Storage: ${x.control.late})`);
    if (own + Number(r.storage[FOOD] || 0) + Number(r.lines[FOOD] || 0) + r.pend !== FRESH) out.push(`SS-FRESH ${p}: ${FRESH} landed; ${own} eaten, ${r.storage[FOOD] || 0} in Storage, ${r.lines[FOOD] || 0} carried, ${r.pend} on the way`);
    if (Number(r.storage[OTHER]) !== FRESH) out.push(`SS-FRESH ${p}: food the bar doesn't name was taken (${r.storage[OTHER] || 0} of ${FRESH} left)`);
  }
  if (x.full.refused) out.push(`SS-FRESH a hunt with no line free had its settle refused: ${x.full.refused}`);
  if (!(Number(x.tie.ate.own[FOOD]) > 0)) out.push('SS-FRESH food that reached Storage in the transaction that opened the hunt (a ground swap\'s carry) was never taken');
  if (Number(x.old.storage[FOOD]) !== FRESH) out.push(`SS-FRESH a row no one touched for ten minutes had the bar read for it (${x.old.storage[FOOD] || 0} of ${FRESH} left): that read is paid at every settle of the hunt`);
  if (!x.full.refused && Number(x.full.storage[FOOD]) !== FRESH) out.push(`SS-FRESH a hunt with no line free took ${FRESH - Number(x.full.storage[FOOD] || 0)}`);
  return out;
}

async function onceReading(db) {
  return H.inTx(db, async () => {
    await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [U]);
    await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'shared-supplies') on conflict do nothing`, [U]);
    await asU(db);
    for (const s of [0, 1]) { const r = await one(db, 'select public.hr_create_character($1)', [s]); if (!r || (r.ok !== true && r.created !== true)) throw harness('hero ' + s + ': ' + JSON.stringify(r)); }
    await db.query('delete from public.player_inventory where user_id = $1', [U]);
    await db.query('delete from public.account_bank where user_id = $1', [U]);
    for (const [s, i, q] of [[0, FOOD, 30], [0, DRINK, 20], [0, SHOT, 40], [1, FOOD, 12], [1, 'carved_fire_rune', 9]]) await put(db, 'bag', i, q, s);
    await db.query('insert into public.player_item_rules (user_id, slot, item_id, locked) values ($1, 0, $2, true)', [U, DRINK]);
    await db.query(`comment on function ${HOME} is 'not yet'`);
    /* players are on: another account's hero picks up food while the move runs (it stays there, and the move goes through) */
    const B = H.UIDS[1];
    await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [B]);
    await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'shared-supplies') on conflict do nothing`, [B]);
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [B]);
    await one(db, 'select public.hr_create_character(0)');
    await asU(db);
    await db.query('delete from public.player_inventory where user_id = $1', [B]);
    await db.query(`create function public.zz_ss_other() returns trigger language plpgsql as $f$ begin
      if new.user_id = '${U}' then insert into public.player_inventory (user_id, slot, item_id, qty) values ('${B}', 0, '${FOOD}', 3) on conflict do nothing; end if; return null; end $f$`);
    await db.query('create trigger zz_ss_other after insert on public.account_bank for each row execute function public.zz_ss_other()');
    /* THE LOCK ROOM: with none to spare it refuses, and nothing has moved (the full arm below reads the bags) */
    const room = ONCE.replace(')::bigint) / 4;', ')::bigint) * 0;');
    if (room === ONCE) throw harness('SS-ONCE: the lock room is not in the file as read');
    await db.query('savepoint lock_room');
    const full = await db.query(room).then(() => 'it ran', (e) => String(e.message));
    await db.query('rollback to savepoint lock_room');
    if (!/locks to hold/.test(full)) throw harness('SS-ONCE: no lock room, and ' + full);
    await db.query(ONCE);
    await db.query('drop trigger zz_ss_other on public.account_bank');
    const other = Number(await one(db, 'select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1', [B]));
    if (other !== 3) throw harness('SS-ONCE: the other account holds ' + other + ', want the 3 it picked up during the move');
    const first = { a: await bagOf(db, 0), b: await bagOf(db, 1), storage: await storeOf(db) };
    await put(db, 'bag', FOOD, 5, 1);
    await db.query(ONCE);
    return { first, again: await bagOf(db, 1) };
  });
}
function onceRed(x) {
  const got = H.canon(x.first), want = H.canon({ a: { [DRINK]: 20, [SHOT]: 40 }, b: { carved_fire_rune: 9 }, storage: { [FOOD]: 42 } });
  return [...(got === want ? [] : [`SS-ONCE read ${got}, want ${want}`]), ...(H.canon(x.again) === H.canon({ [FOOD]: 5, carved_fire_rune: 9 }) ? [] : [`SS-ONCE a second apply moved the bag: ${H.canon(x.again)}`])];
}

const READ = { home: homeReading, keep: keepReading, fresh: freshReading, once: onceReading };
const RED = { home: homeRed, keep: keepRed, fresh: freshRed, once: onceRed };
async function boot() {
  const { db } = await bootReplay({});
  const M = await H.loadEdge(H.ROOT);
  await H.pinDice(db);
  return { db, M };
}
async function guard() {
  const { db, M } = await boot();
  const red = [], x = {};
  for (const k of Object.keys(READ)) { x[k] = await READ[k](db, M); red.push(...RED[k](x[k])); }
  for (const r of red) console.log('  ✗ ' + r);
  if (!red.length) console.log(`✓ shared supplies: SS-HOME (viewed ${x.home.viewed.storage[FOOD]}, closed ${x.home.closed.storage[FOOD]} of 200 to Storage), SS-NEXT (the next hero left with ${x.home.closed.after}), SS-KEEP, `
    + `SS-FRESH (from minute 8 the Shop's food: ${x.fresh.control.late} without, none on both paths with ${FRESH} cooked at minute 4), SS-ONCE`);
  return red.length ? 1 : 0;
}

const MUTANTS = [
  ['an ended hunt keeps its food in the bag (the report)', REST, 'perform public.hr_hunt_supplies_home(p_session); return 0;', 'return 0;', 'SS-HOME', 'home'],
  ['a locked kind goes to Storage', HOME, 'public.hr_item_locked(v_s.user_id, v_s.slot, v_r.item_id)', 'false', 'SS-KEEP', 'keep'],
  ['ammo and runes go to Storage', HOME, ' and q.kind in (\'heal\', \'mana\')', '', 'SS-KEEP', 'keep'],
  ['the whole stack goes, not what the hunt brought home', HOME, 'v_n := least(v_r.qty, ', 'v_n := greatest(v_r.qty, ', 'SS-KEEP', 'keep'],
  ['a hunt never opens a line it left without', REST, '  if cardinality(v_new) > 0 then\n', '  if false then\n', 'SS-FRESH', 'fresh'],
  ['a hunt with no line free opens one', REST, 'coalesce(public.hr_hunt_limit(\'bag_lines\'), 0) - count(*) filter (where x.hunt)', '99', 'SS-FRESH', 'fresh'],
  ['the bar is read for the rest of the hunt after one touch', REST, "interval '5 minutes'", "interval '10 hours'", 'SS-FRESH', 'fresh'],
  ['a ground swap\'s own carry is not new', REST, 'a.updated_at >= v_s.entered_at', 'a.updated_at > v_s.entered_at', 'SS-FRESH', 'fresh'],
  ['a hunt takes supplies its bar doesn\'t name', REST, 'from public.hr_hunt_restock_items(v_s.user_id, v_s.slot, v_held) i\n', 'from (select u as item_id, 60::bigint as per_hour from unnest(v_new) u) i\n', 'SS-FRESH', 'fresh'],
];
async function mutate() {
  const { db, M } = await boot();
  let missed = 0;
  for (const [name, sig, from, to, arm, k] of MUTANTS) {
    const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [sig])).replace(/\r/g, '');
    if (def.split(from).length !== 2) throw harness('the anchor of "' + name + '" is there ' + (def.split(from).length - 1) + ' times');
    await db.exec(def.replace(from, () => to));
    const red = RED[k](await READ[k](db, M, { both: false }));
    await db.exec(def);
    const ok = red.some((r) => r.startsWith(arm) && !r.includes('harness'));
    if (!ok) missed++;
    console.log((ok ? '  ✓ caught: ' : '  ✗ MISSED: ') + name + (ok ? '' : ' ' + JSON.stringify(red)));
  }
  console.log(missed ? `shared-supplies --mutate: ${missed} missed` : `✓ shared-supplies --mutate: ${MUTANTS.length}/${MUTANTS.length} caught`);
  return missed ? 1 : 0;
}

if (isMain(import.meta.url)) {
  let code = 2;
  try { code = await (process.argv.includes('--mutate') ? mutate() : guard()); } catch (e) { console.error('shared-supplies: HARNESS: ' + (e && e.stack || e)); code = 2; }
  await closeReplays();
  process.exit(code);
}
