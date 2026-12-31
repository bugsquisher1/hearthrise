#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/loadout-race.mjs — SAVED LOADOUTS UNDER REAL CONCURRENCY (PostgreSQL 17; supabase/migrations/1794-setup-keeps-gear.sql, S-249).
//
//   HR_PG_BIN=<bin dir of 17> node tests/loadout-race.mjs [--only=L1,L2] [--rounds=N] [--seed=N] [--without]
//   --without   the same races on a chain that lacks 1794, to compare: HR_PG_TEMPLATE names a template built before it; its loadout rules are not judged
//   --mutate    a defect planted in the live body; the race it belongs to must go red (--mutant=<part of its name> plays that one)
//
// PGlite has one backend, so tests/setup-slots.mjs and tests/piece-verbs-db.mjs prove what each press writes, never two at once. Here each actor is
// its own connection, parked on the hero's real lock (pg_blocking_pids says so) and let go together, in both orders. One Rare is named by a
// loadout of each of two heroes; an account's own two heroes and a friend's hero play.
//   L1 Equip Loadout on both heroes at once            one wears the Rare, the other is refused piece_worn, whole
//   L2 Start Hunt on both heroes at once, two tabs     each ground asks for the loadout that names the Rare: one hunts in it, the other stays home
//   L3 Save during a Start                             the loadout holds one whole set, the one the hunt opened in when it is in use
//   L4 a sale during a Start: the Rare, a plain body   sold or worn, never both, and a loadout that lost it is refused whole. The plain sale pressed
//      just after the Start is ended by the server (40P01, whole): hr_apply takes its rate row before the hero's lock, older than 1794 and left as is
//   L5 Equip Loadout, Save and the settle that ends the hunt
//   L6 a friend's Start and the hero's own Equip Loadout: the friend's loadouts never move
//   L7 the storm: every door at once, rounds of it; deadlocks are counted and each is a press refused whole
// After every race: each item's units are what they were less what was sold, the Rare is one row worn at most once on its own base, each loadout names
// only a set its hero had on, a hero has one open hunt at most.
//
// Env as tests/hunt-carry-race.mjs.
//
// ci-step: pg17 | Saved loadout races - Equip Loadout, a Save, a sale and a hunt's end beside a Start (PostgreSQL 17)
// ci-run: node tests/loadout-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/loadout-race.mjs --mutate
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { HARNESS as H } from './hunt-sessions-settle.mjs';
import { ownHeroSlots } from './_slots.mjs';

const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const ONLY = arg('only').split(',').filter(Boolean);
const WITHOUT = process.argv.includes('--without'), MUTATE = process.argv.includes('--mutate');
const ROUNDS = Number(arg('rounds')) || 60;
const TEMPLATE = process.env.HR_PG_TEMPLATE || undefined;
const FILE = '1794-setup-keeps-gear.sql';
const [FRIEND, UID] = H.UIDS;   /* the first of a party leads it */
const GROUND = 'muster_barrows';
const KIT = Object.freeze({ helmet: 'steel_helm', body: 'bronze_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });
/* the Rare's base, with a plain one of it in each bag (1716: a loadout saved with the plain one keeps the Rare on), and a third body to sell */
const BASE = 'steel_platebody', IRON = 'iron_platebody', BOW = 'practice_bow';
const idem = () => crypto.randomUUID();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (r) => !!r && r.ok === true;
const say = (v) => JSON.stringify(v === undefined ? null : v).slice(0, 260);
const caught = (p) => p.then((v) => v, (e) => ({ threw: String(e && e.message).split('\n')[0], code: e && e.code }));
const rows = async (c, sql, params) => (await c.query(sql, params)).rows;
const one = async (c, sql, params) => { const r = (await rows(c, sql, params))[0]; return r ? Object.values(r)[0] : undefined; };

let PLANT = null;

/* One press as PostgREST sends it: its own transaction, `authenticated`, the claim local to it. */
async function press(c, uid, sql, params) {
  await c.exec('begin');
  try {
    await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
    await c.exec('set local role authenticated');
    const v = await one(c, sql, params);
    await c.exec('commit');
    return v;
  } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
}
/* The engine's statements: each its own transaction as hr_engine, as the edge's pool runs them. */
const engine = (c) => async (text, params) => {
  await c.exec('begin');
  try { await c.exec('set local role hr_engine'); const r = await rows(c, text, params); await c.exec('commit'); return r; } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
};

/* ── THE WORLD: a fresh database, two heroes of one account and a friend's, one connection an actor ── */
async function world(M) {
  const { db, name } = await bootPg({ template: TEMPLATE, log: (s) => console.log(s) });
  const conns = [], w = { db, name, M, problems: [], notes: [], sold: {}, found: new Set(), bare: new Set() };
  const open = async (label) => { const c = await attachPg(name); c.label = label; c.pid = await one(c, 'select pg_backend_pid()'); conns.push(c); return c; };
  w.close = async () => { for (const c of conns) await c.close(); await db.close(); };
  try {
    if (WITHOUT && await one(db, "select to_regprocedure('public.hr_setup_arm(jsonb)')")) throw new Error('--without: this chain has ' + FILE + '; name a template built before it in HR_PG_TEMPLATE');
    if (!WITHOUT) await db.exec(readFileSync(join(H.ROOT, 'supabase', 'migrations', FILE), 'utf8').replace(/\r\n/g, '\n'));
    if (PLANT) await PLANT(db);
    [w.gate, w.watch, w.A, w.B, w.S] = [await open('gate'), await open('watch'), await open('A'), await open('B'), await open('settle')];
    w.more = []; for (let i = 0; i < 5; i++) w.more.push(await open('C' + i));
    await seed(w);
  } catch (e) { await w.close(); throw e; }
  return w;
}
const need = (what, r) => { if (!ok(r)) throw new Error(what + ' answered ' + say(r)); return r; };
const noRate = (w) => w.db.exec('delete from public.hr_rate_counters');
const equip = async (w, c, slot, ops, uid = UID) => { const r = await w.M.EQ.runEquip({ exec: engine(c), user: uid, slot, intentId: idem(), equip: ops }); return { ...r.body, ok: r.status === 200 }; };
const save = (c, slot, n, name, uid = UID) => press(c, uid, 'select public.hr_hunt_preset_save($1::int, $2::int, $3, $4::uuid)', [slot, n, name, idem()]);
const use = (c, slot, n, uid = UID) => press(c, uid, 'select public.hr_hunt_preset_apply($1::int, $2::int, $3::uuid)', [slot, n, idem()]);
const wear = (c, slot, piece) => press(c, UID, 'select public.hr_piece_wear($1::int, $2::uuid, null, $3::uuid)', [slot, piece, idem()]);
const leave = (c, slot) => press(c, UID, 'select public.hr_hunt_leave($1::int, $2::uuid)', [slot, idem()]);
const quote = async (c, slots) => Number((await press(c, UID, 'select public.hr_carry_on_plan($1::text::int[])', ['{' + slots.join() + '}'])).gold || 0);
const sellRare = (c, slot, piece, gold) => press(c, UID, 'select public.hr_piece_sell($1::int, $2::uuid, $3::bigint, $4::uuid)', [slot, piece, gold, idem()]);
const start = (c, slots, gold) => press(c, UID, 'select public.hr_carry_on($1::text::int[], $2::bigint, $3::uuid)', ['{' + slots.join() + '}', gold, idem()]);
const point = async (w, slot, n) => need('the ground\'s loadout', await press(w.A, UID, 'select public.hr_ground_setup_set($1::int, $2, $3::int, $4::uuid)', [slot, GROUND, n, idem()]));
const LOADOUT = Object.freeze({ PLAIN: 0, RARE: 1, IRON: 2, FREE: 3 });

async function seed(w) {
  const { db } = w;
  await db.exec('begin');
  for (const uid of [UID, FRIEND]) await H.character(db, w.M, uid, { level: 60, inv: { [BASE]: 1, [IRON]: 1, [BOW]: 1 }, gold: 5000000 });
  await ownHeroSlots((sql, p) => db.query(sql, p), UID, 1);
  await db.exec('commit');
  need('the second hero', { ok: true, ...(await press(w.A, UID, 'select public.hr_create_character(1)', [])) });
  await db.query("update public.player_state set active_kind = 'idle', active_id = null, talent_auto = true where user_id = any($1::uuid[])", [[UID, FRIEND]]);
  await db.query('update public.player_state p set level_xp = q.level_xp from public.player_state q where p.user_id = $1 and p.slot = 1 and q.user_id = $1 and q.slot = 0', [UID]);
  await db.query(`insert into public.player_skills as s (user_id, slot, skill_id, xp) select user_id, 1, skill_id, xp from public.player_skills where user_id = $1 and slot = 0
                  on conflict (user_id, slot, skill_id) do update set xp = excluded.xp`, [UID]);
  for (const [uid, slot, name] of [[UID, 0, 'Marlow'], [UID, 1, 'Bettany'], [FRIEND, 0, 'Corwin']]) {
    await db.query('delete from public.player_equipment where user_id = $1 and slot = $2', [uid, slot]);
    for (const [k, item] of Object.entries(KIT)) await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4)', [uid, slot, k, item]);
    await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, 1), ($1, $2, $4, 1), ($1, $2, $5, 1) on conflict (user_id, slot, item_id) do update set qty = 1', [uid, slot, BASE, IRON, BOW]);
    need('the name', await press(w.A, uid, 'select public.hr_character_name_set($1::int, $2, $3::uuid)', [slot, name, idem()]));
  }
  await db.exec("update public.hr_flags set enabled = true where key = 'trait_pieces'");
  await db.exec('update public.hr_hunt_config set enabled = true where id');
  w.rare = await one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
    values ($1, 0, $2, 'body', 60, 'rare', '[{"id":"first_rank","rank":1}]'::jsonb, $3, 600, 3, gen_random_uuid(), 1, $4) returning id`, [UID, BASE, GROUND, Date.now()]);
  for (const slot of [0, 1]) {
    await noRate(w);
    need('saving Plain', await save(w.A, slot, LOADOUT.PLAIN, 'Plain'));
    /* saved before the change and after it: without 1794 the one in use follows each equip, with it a Save keeps one */
    for (const [n, name, put] of [[LOADOUT.IRON, 'Iron', () => equip(w, w.A, slot, { body: IRON })], [LOADOUT.RARE, 'Rare', () => wear(w.A, slot, w.rare)]]) {
      need('saving ' + name, await save(w.A, slot, n, name));
      need(name + ' on', await put());
      need('saving ' + name + ' again', await save(w.A, slot, n, name));
    }
    need('back to Plain', await use(w.A, slot, LOADOUT.PLAIN));
    need('the plan', await press(w.A, UID, 'select public.hr_hero_plan_set($1::int, $2, $3::uuid)', [slot, GROUND, idem()]));
    await point(w, slot, LOADOUT.RARE);
  }
  w.bid = Number((await sellRare(w.A, 1, w.rare, 1)).gold);   /* the server's price: the quote refused */
  need('the friend\'s loadout', await save(w.A, 0, LOADOUT.PLAIN, 'Plain', FRIEND));
  await noRate(w);
  w.units = await unitsOf(w);
  w.friend = say(await loadoutsOf(w, FRIEND, 0));
  const seen = await loadoutsOf(w, UID, 0);
  if (!seen[LOADOUT.RARE] || seen[LOADOUT.RARE].piece !== w.rare || seen[LOADOUT.IRON].gear.body !== IRON || seen[LOADOUT.PLAIN].piece) throw new Error('the seeded loadouts are ' + say(seen));
}

/* ── THE BOOK ── */
/* every plain unit of the account that holds its gear, wherever it is: bag, worn (a slot that holds a Rare is that row, not a plain unit), Storage, on its way in a hunt */
const GEARS = [...new Set([...Object.values(KIT), BASE, IRON, BOW])];
const unitsOf = async (w) => Object.fromEntries((await rows(w.db, `select item_id, sum(n)::int n from (
    select item_id, qty n from public.player_inventory where user_id = $1
    union all select e.item_id, 1 from public.player_equipment e where e.user_id = $1 and not exists (select 1 from public.trait_pieces p
      where p.user_id = e.user_id and p.worn_slot = e.slot and p.worn_equip_slot = e.equip_slot and p.base = e.item_id)
    union all select item_id, qty from public.account_bank where user_id = $1
    union all select item_id, 1 from public.hunt_equip_pending where user_id = $1 and piece_id is null) u where item_id = any ($2::text[]) group by 1 order by 1`, [UID, GEARS])).map((r) => [r.item_id, Number(r.n)]));
const loadoutsOf = async (w, uid, slot) => Object.fromEntries((await rows(w.db, `select preset, gear, pieces->>'body' piece from public.player_hunt_presets where user_id = $1 and slot = $2 order by preset`, [uid, slot])).map((r) => [r.preset, { gear: r.gear, piece: r.piece || null }]));
const wornOf = async (w, slot, uid = UID) => ({ gear: Object.fromEntries((await rows(w.db, 'select equip_slot, item_id from public.player_equipment where user_id = $1 and slot = $2 order by 1', [uid, slot])).map((r) => [r.equip_slot, r.item_id])),
  piece: (await one(w.db, 'select id from public.trait_pieces where user_id = $1 and worn_slot = $2', [uid, slot])) || null });
const huntsOf = async (w, slot, uid = UID) => Number(await one(w.db, 'select count(*) from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is null', [uid, slot]));
const inUse = async (w, slot) => Number(await one(w.db, 'select public.hr_hunt_active_set($1::uuid, $2::int)', [UID, slot]));
const flat = (o) => JSON.stringify(Object.entries(o).sort());
const same = (a, b) => a.piece === b.piece && flat(a.gear) === flat(b.gear);

async function audit(w, label) {
  for (const r of await rows(w.db, `select item_id from public.player_inventory where user_id = $1 union select item_id from public.player_equipment where user_id = $1
    union select item_id from public.account_bank where user_id = $1`, [UID])) w.found.add(r.item_id);
  const swords = (await rows(w.db, 'select item_id from public.hr_hunt_weapons where weapon_type = (select k.weapon_type from public.hr_hunt_weapons k where k.item_id = $1)', [KIT.weapon])).map((r) => r.item_id);
  const now = await unitsOf(w), bad = (m) => w.problems.push(label + ': ' + m);
  for (const k of GEARS) if ((now[k] || 0) + (w.sold[k] || 0) !== (w.units[k] || 0)) bad(`UNITS: ${k} ${w.units[k] || 0} before, ${now[k] || 0} held and ${w.sold[k] || 0} sold after`);
  const p = await rows(w.db, `select p.worn_slot, p.worn_equip_slot, e.item_id = p.base as on_base from public.trait_pieces p
    left join public.player_equipment e on e.user_id = p.user_id and e.slot = p.worn_slot and e.equip_slot = p.worn_equip_slot where p.id = $1`, [w.rare]);
  if (p.length !== (w.sold.rare ? 0 : 1)) bad(`THE RARE: ${p.length} row(s), ${w.sold.rare ? '' : 'not '}sold`);
  if (p[0] && p[0].worn_slot !== null && p[0].on_base !== true) bad('THE RARE is worn where its base is not: ' + say(p[0]));
  for (const slot of [0, 1]) {
    if (await huntsOf(w, slot) > 1) bad(`hero ${slot} has two hunts`);
    for (const [n, l] of Object.entries(await loadoutsOf(w, UID, slot))) {
      if (l.piece && (l.piece !== w.rare || l.gear.body !== BASE)) bad(`LOADOUT ${n} of hero ${slot} names the Rare over ${l.gear.body}`);
      /* a sword loadout stays one: a sword, a shield, and in each slot the kit's or what a hunt dropped and the hero then wore */
      /* a dress that read the hero with its shield and wrote just after a bow took it off puts a sword on over no shield (2026-12-29): worn so, so saved so */
      const bare = w.bare.has(slot) && !l.gear.shield;
      const torn = !swords.includes(l.gear.weapon) || (!l.gear.shield && !bare) || Object.values(l.gear).some((item) => !GEARS.includes(item) && !w.found.has(item)) || Object.keys(KIT).some((k) => !l.gear[k] && !(bare && k === 'shield'));
      if (!WITHOUT && Number(n) < LOADOUT.FREE && torn) bad(`LOADOUT ${n} of hero ${slot} is a set no Save made: ${say(l.gear)}`);
      if (!WITHOUT && Number(n) >= LOADOUT.FREE && l.gear.weapon === BOW && l.gear.shield) bad(`LOADOUT ${n} of hero ${slot} holds a bow and a shield`);
    }
  }
}

/* ── THE GATE: the hero's own lock, both its steps (hr_hunt_lock: the advisory key, then the player_state row) ── */
async function gated(w, actors, heroes = [[UID, 0], [UID, 1]]) {
  await w.gate.exec('begin');
  for (const [u, s] of heroes) {
    await w.gate.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [u + ':' + s]);
    await w.gate.query('select 1 from public.player_state where user_id = $1 and slot = $2 for update', [u, s]);
  }
  const running = [];
  for (const [c, fn] of actors) { running.push(caught(fn(c))); w.notes.push(await parked(w, c)); }
  await w.gate.exec('commit');
  const out = await Promise.all(running);
  for (const [i, r] of out.entries()) if (r && r.threw && r.code !== w.expect) w.problems.push(`${actors[i][0].label} threw ${r.threw} (${r.code})`);
  return out;
}
/* A second press of one account may park on the rate row the first holds to its commit (`transactionid`): every hunt verb's order. */
async function parked(w, c) {
  const t0 = Date.now();
  for (;;) {
    const r = (await rows(w.watch, 'select wait_event_type t, wait_event e, pg_blocking_pids(pid) b from pg_stat_activity where pid = $1', [c.pid]))[0];
    if (r && r.t === 'Lock') return `${c.label} waits on ${r.e} behind ${say(r.b)}`;
    if (Date.now() - t0 > 8000) { w.problems.push(`CONTROL: ${c.label} never waited for a lock (${say(r)})`); return null; }
    await sleep(4);
  }
}
const went = (r, slot) => { const h = ((r && r.heroes) || []).find((x) => x.slot === slot); return h ? (h.state === 'went' ? 'went' : 'no:' + h.why) : say(r); };
/* both orders of one race, each in its own world */
const bothWays = (f) => async (M) => { const a = await f(M, false); const b = await f(M, true); b.problems.push(...a.problems.map((p) => 'first order: ' + p)); b.notes.unshift(...a.notes); await a.close(); return b; };
const ordered = async (w, flip, x, y, heroes) => { const r = await gated(w, flip ? [y, x] : [x, y], heroes); return flip ? [r[1], r[0]] : r; };

/* ── THE RACES ── */
const RACES = {
  L1: bothWays(async (M, flip) => {
    const w = await world(M);
    const [a, b] = await ordered(w, flip, [w.A, (c) => use(c, 0, LOADOUT.RARE)], [w.B, (c) => use(c, 1, LOADOUT.RARE)]);
    const first = flip ? b : a, second = flip ? a : b, loser = flip ? 0 : 1;
    if (!ok(first) || ok(second) || !second || second.error !== 'piece_worn') w.problems.push('L1: two heroes and one Rare answered ' + say([a, b]));
    if (await inUse(w, loser) !== LOADOUT.PLAIN || (await wornOf(w, loser)).piece || (await wornOf(w, 1 - loser)).piece !== w.rare) w.problems.push('L1: the refused press moved something');
    for (const s of [0, 1]) if ((await loadoutsOf(w, UID, s))[LOADOUT.RARE].piece !== w.rare) w.problems.push(`L1: hero ${s}'s loadout lost the Rare's name`);
    await audit(w, 'L1');
    w.notes.push(`L1: ${say([a && (a.error || a.ok), b && (b.error || b.ok)])}`);
    return w;
  }),
  L2: bothWays(async (M, flip) => {
    const w = await world(M), g = [await quote(w.A, [0]), await quote(w.A, [1])];
    const [a, b] = await ordered(w, flip, [w.A, (c) => start(c, [0], g[0])], [w.B, (c) => start(c, [1], g[1])]);
    const says = [went(a, 0), went(b, 1)], loser = flip ? 0 : 1;
    if (says[1 - loser] !== 'went' || !/^no:setup_piece_worn/.test(says[loser])) w.problems.push('L2: two Starts and one Rare answered ' + say([a, b]));
    if (await huntsOf(w, 1 - loser) !== 1 || await huntsOf(w, loser) !== 0 || (await wornOf(w, 1 - loser)).piece !== w.rare || !same(await wornOf(w, loser), { gear: KIT, piece: null })) w.problems.push('L2: the hunts or the worn sets are wrong');
    if (!WITHOUT) for (const s of [0, 1]) if ((await loadoutsOf(w, UID, s))[LOADOUT.RARE].piece !== w.rare) w.problems.push(`L2: hero ${s}'s loadout lost the Rare's name`);
    await audit(w, 'L2');
    w.notes.push(`L2: ${says.join(' / ')}`);
    return w;
  }),
  /* the company's Start from two tabs at once, one loadout with the Rare and one without: each hero hunts once, each in its own */
  async L2T(M) {
    const w = await world(M);
    await point(w, 1, LOADOUT.IRON); await noRate(w);
    const g = await quote(w.A, [0, 1]), two = await gated(w, [[w.A, (c) => start(c, [0, 1], g)], [w.B, (c) => start(c, [0, 1], g)]]);
    if (went(two[0], 0) !== 'went' || went(two[0], 1) !== 'went' || ok(two[1])) w.problems.push('L2T: two tabs answered ' + say(two));
    for (const s of [0, 1]) if (await huntsOf(w, s) !== 1 || !same((await loadoutsOf(w, UID, s))[s ? LOADOUT.IRON : LOADOUT.RARE], await wornOf(w, s))) w.problems.push(`L2T: hero ${s} hunts in ${say(await wornOf(w, s))}`);
    await audit(w, 'L2T');
    w.notes.push(`L2T: ${say(two.map((r) => (r && r.error) || (r && r.went)))}`);
    return w;
  },
  L3: bothWays(async (M, flip) => {
    const w = await world(M);
    for (const n of [LOADOUT.RARE, LOADOUT.PLAIN]) {
      const g = await quote(w.A, [n === LOADOUT.RARE ? 0 : 1]), slot = n === LOADOUT.RARE ? 0 : 1;
      if (slot === 1) { await point(w, 1, LOADOUT.IRON); await noRate(w); }
      const [s, r] = await ordered(w, flip, [w.A, (c) => save(c, slot, n, 'Overwritten')], [w.B, (c) => start(c, [slot], g)]);
      const l = await loadoutsOf(w, UID, slot), on = await wornOf(w, slot), at = await inUse(w, slot);
      if (went(r, slot) !== 'went') w.problems.push(`L3: the Start answered ${say(r)}`);
      if (!same(l[at] || {}, on)) w.problems.push(`L3: the loadout in use (${at}) reads ${say(l[at])}, the hunt opened in ${say(on)}`);
      if (!ok(s) && !['hunt_open', 'activity_running', 'hunting'].includes(s && s.error)) w.problems.push('L3: the Save answered ' + say(s));
      await audit(w, 'L3');
      w.notes.push(`L3 hero ${slot}: Save ${ok(s) ? 'landed' : s && s.error}, in use ${at}, ${on.piece ? 'the Rare' : on.gear.body} on`);
      await noRate(w);
    }
    return w;
  }),
  L4: bothWays(async (M, flip) => {
    const w = await world(M), g = await quote(w.A, [0]);
    const [sale, r] = await ordered(w, flip, [w.A, (c) => sellRare(c, 1, w.rare, w.bid)], [w.B, (c) => start(c, [0], g)]);
    if (ok(sale)) w.sold.rare = 1;
    if (flip ? (ok(sale) || sale.error !== 'piece_worn' || went(r, 0) !== 'went') : (!ok(sale) || went(r, 0) !== 'no:setup_piece_gone')) w.problems.push('L4: a sale of the Rare and a Start that wears it answered ' + say([sale, r]));
    await audit(w, 'L4 the Rare');
    /* the other hero's iron body: in its bag, named by its loadout Iron */
    await point(w, 1, LOADOUT.IRON); await noRate(w);
    const g1 = await quote(w.A, [1]), was = say(await loadoutsOf(w, UID, 1));
    const sell = async (c) => { const x = await M.VS.runVendorSell({ exec: engine(c), user: UID, slot: 1, intentId: idem(), item: IRON, qty: 1 }); return { ...x.body, ok: x.status === 200 }; };
    w.expect = flip ? '40P01' : null;
    const [plain, r1] = await ordered(w, flip, [w.A, sell], [w.B, (c) => start(c, [1], g1)]);
    if (ok(plain)) w.sold[IRON] = 1;
    const ended = !!plain && plain.code === '40P01' && flip;
    if (ended ? went(r1, 1) !== 'went' : ok(plain) === (went(r1, 1) === 'went')) w.problems.push('L4: a sale of the iron body and a Start that wears it answered ' + say([plain, r1]));
    if (ok(plain) && say(await loadoutsOf(w, UID, 1)) !== was) w.problems.push('L4: a refused Start rewrote a loadout');
    await audit(w, 'L4 the iron body');
    w.notes.push(`L4: the Rare ${ok(sale) ? 'sold' : sale && sale.error}, Start ${went(r, 0)}; the iron body ${ok(plain) ? 'sold' : ended ? 'not sold (40P01)' : plain && plain.error}, Start ${went(r1, 1)}`);
    return w;
  }),
  L5: bothWays(async (M, flip) => {
    const w = await world(M);
    need('the hunt', await start(w.A, [0], await quote(w.A, [0])));
    const sid = await backdate(w, 0, 25000);
    await w.db.query('update public.player_state p set stamina_ms = 12000, stamina_at = s.hunt_from from public.hunt_sessions s where s.id = $1 and p.user_id = s.user_id and p.slot = s.slot', [sid]);
    await noRate(w);
    const exec = engine(w.S);
    const plan = await M.HS.readHuntSettle({ exec, user: UID, slot: 0, grounds: H.groundsOf(M), atMs: Date.now() }, 'tick');
    if (plan.answer) throw new Error('the settle read answered ' + say(plan.answer));
    const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
    if (!p.out.accrued) throw new Error('the settle proposed ' + say(p.out));
    const settle = (c) => M.HS.commitHuntSettle(engine(c), { ...p.commit, project: null });
    const [u, res] = await ordered(w, flip, [w.A, (c) => use(c, 0, LOADOUT.PLAIN)], [w.S, settle]);
    if (!ok(res)) w.problems.push('L5: the settle answered ' + say(res));
    const end = await one(w.db, 'select end_reason from public.hunt_sessions where id = $1', [sid]);
    if (end !== 'stamina') w.problems.push('L5: CONTROL: the hunt ended ' + end);
    const l = await loadoutsOf(w, UID, 0), on = await wornOf(w, 0);
    if (l[LOADOUT.RARE].piece !== w.rare) w.problems.push('L5: the loadout the hunt was played in lost the Rare: ' + say(l[LOADOUT.RARE]));
    if (l[LOADOUT.PLAIN].piece) w.problems.push('L5: Plain took the Rare: ' + say(l[LOADOUT.PLAIN]));
    if (flip && (!ok(u) || !same(on, { gear: KIT, piece: null }))) w.problems.push(`L5: Equip Loadout after the end answered ${say(u)} wearing ${say(on)}`);
    await audit(w, 'L5');
    w.notes.push(`L5: Equip Loadout ${ok(u) ? (u.bar_only ? 'the bar only' : 'landed') : u && u.error}; the hunt ended ${end}`);
    return w;
  }),
  L6: bothWays(async (M, flip) => {
    const w = await world(M);
    need('the invite', await press(w.A, FRIEND, 'select public.hr_hunt_party_invite(0, $1, $2::uuid)', ['Marlow', idem()]));
    const inv = await one(w.db, 'select id from public.hunt_party_invites where to_user = $1 and to_slot = 0', [UID]);
    need('the seat', await press(w.A, UID, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [inv, idem()]));
    await noRate(w);
    const [u, r] = await ordered(w, flip, [w.A, (c) => use(c, 0, LOADOUT.RARE)], [w.B, (c) => press(c, FRIEND, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [GROUND, idem()])], [[UID, 0], [FRIEND, 0]]);
    if (!ok(r) || await huntsOf(w, 0) !== 1 || await huntsOf(w, 0, FRIEND) !== 1) w.problems.push('L6: the friend\'s Start answered ' + say(r));
    const l = await loadoutsOf(w, UID, 0), on = await wornOf(w, 0), at = await inUse(w, 0);
    if (say(await loadoutsOf(w, FRIEND, 0)) !== w.friend) w.problems.push('L6: the friend\'s loadout moved');
    if (!flip && (!ok(u) || on.piece !== w.rare || at !== LOADOUT.RARE)) w.problems.push(`L6: Equip Loadout before the Start answered ${say(u)} wearing ${say(on)}`);
    if (l[LOADOUT.PLAIN].piece || (!WITHOUT && l[LOADOUT.RARE].piece !== w.rare)) w.problems.push('L6: the loadouts read ' + say(l));
    await audit(w, 'L6');
    w.notes.push(`L6: Equip Loadout ${ok(u) ? (u.bar_only ? 'the bar only' : 'landed') : u && u.error}, in use ${at}, hunting in ${on.piece ? 'the Rare' : on.gear.body}`);
    return w;
  }),
  L7: storm,
};

/* an open hunt moved `ms` into the past, so a settle has a window to pay; its session id */
async function backdate(w, slot, ms) {
  const s = (await rows(w.db, 'select id, instance_id from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is null', [UID, slot]))[0];
  if (!s) return null;
  const t = `make_interval(secs => ${ms / 1000})`;
  await w.db.query(`update public.hunt_sessions set entered_at = entered_at - ${t}, hunt_from = hunt_from - ${t}, settled_to = settled_to - ${t}, next_swing_at = next_swing_at - ${t},
    leave_at = leave_at - ${t} where instance_id = $1 and ended_at is null`, [s.instance_id]);
  await w.db.query(`update public.hunt_instances set settled_to = settled_to - ${t}, next_swing_at = next_swing_at - ${t} where id = $1`, [s.instance_id]);
  await w.db.query(`update public.player_state set stamina_at = stamina_at - ${t} where user_id = $1 and slot = $2`, [UID, slot]);
  return s.id;
}

async function storm(M) {
  const w = await world(M), seen = {}, codes = {};
  let seedN = 20261223 + (Number(arg('seed')) || 0) * 7919;
  const roll = (n) => { seedN = (Math.imul(seedN, 1103515245) + 12345) & 0x7fffffff; return (seedN >>> 8) % n; };
  const note = (k, r) => { const v = k + ' ' + (r && r.threw ? 'THREW ' + r.code : ok(r) ? (r.heroes ? r.heroes.map((h) => (h.state === 'went' ? 'went' : 'home')).join('+') : 'ok') : (r && (r.error || r.reason || r.outcome)) || 'none'); seen[v] = (seen[v] || 0) + 1;
    if (r && r.threw) { codes[r.code] = (codes[r.code] || 0) + 1; if (!['40P01', '55P03', '40001'].includes(r.code)) w.problems.push(`L7: ${k} threw ${r.threw} (${r.code})`); } };
  const settle = async (c, slot) => { const sid = await one(c, 'select id from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is null', [UID, slot]);
    return sid ? M.HS.settleHunt({ exec: engine(c), user: UID, slot, grounds: H.groundsOf(M), atMs: Date.now(), mode: 'tick', session: sid }) : { ok: false, error: 'no_hunt' }; };
  const verbs = {
    use: (c, s) => use(c, s, roll(4)), save: (c, s) => save(c, s, LOADOUT.FREE + roll(2), 'Free'), start: async (c, s) => { const all = roll(3) === 0 ? [0, 1] : [s]; return start(c, all, await quote(c, all)); },
    body: (c, s) => equip(w, c, s, { body: [KIT.body, BASE, IRON][roll(3)] }), bow: (c, s) => equip(w, c, s, { weapon: BOW, shield: null }), sword: (c, s) => equip(w, c, s, { weapon: KIT.weapon, shield: KIT.shield }),
    rare: (c, s) => wear(c, s, w.rare), leave: (c, s) => leave(c, s), settle, dress: async (c) => { const r = await M.CW.runCompanyWear({ exec: engine(c), user: UID, slot: 0, intentId: idem(), slots: [0, 1] });
      for (const h of (r.status === 200 && r.body.heroes) || []) if (h.wore && h.wore.weapon) w.bare.add(h.slot); return { ...r.body, ok: r.status === 200, heroes: null }; },
  };
  const deck = ['use', 'use', 'use', 'save', 'start', 'start', 'body', 'bow', 'sword', 'rare', 'leave', 'leave', 'settle', 'settle', 'dress'];
  const crew = [w.A, w.B, w.S, ...w.more];
  for (let i = 1; i <= ROUNDS; i++) {
    await Promise.all(crew.map((c) => { const k = deck[roll(deck.length)], s = roll(2); return caught(verbs[k](c, s)).then((r) => note(k, r)); }));
    await noRate(w);
    for (const s of [0, 1]) await backdate(w, s, 20000);
    await audit(w, 'L7 round ' + i);
    if (w.problems.length > 3) break;
  }
  /* the storm writes a loadout with a bow in hand only by luck (in none of its 60 rounds about one time in seven), so each hero does it once more in town, a press at a time:
     a bow on a sword loadout, then another loadout. The first is written as it is left, and must still be the sword set. */
  for (const s of [0, 1]) {
    await leave(w.A, s);
    for (let i = 0; i < 6 && await huntsOf(w, s); i++) { await backdate(w, s, 20000); await settle(w.S, s); }   // a leave lands at the settle after it
    await noRate(w);
    need('a plain body', await equip(w, w.A, s, { body: KIT.body }));   // the Rare is free for either hero's loadout
  }
  for (const s of [0, 1]) {
    need('a sword loadout', await use(w.A, s, LOADOUT.PLAIN));
    need('the bow', await equip(w, w.A, s, { weapon: BOW, shield: null }));
    if ((await wornOf(w, s)).gear.weapon !== BOW) w.problems.push(`L7: CONTROL: hero ${s} holds no bow`);
    need('another loadout', await use(w.A, s, LOADOUT.IRON));
    await audit(w, `L7 hero ${s} left a sword loadout with a bow in hand`);
    need('a plain body again', await equip(w, w.A, s, { body: KIT.body }));
  }
  const n = (re) => Object.entries(seen).filter(([k]) => re.test(k)).reduce((x, [, v]) => x + v, 0);
  if (!(n(/^use ok/) > ROUNDS / 6) || !(n(/^start .*went/) > ROUNDS / 20) || !(n(/^save ok/) > 0) || !(n(/^settle paid/) > 0)) w.problems.push('L7: CONTROL: too little landed: ' + JSON.stringify(seen));
  w.notes.push(`L7: ${ROUNDS} rounds of ${crew.length} presses, deadlocks ${codes['40P01'] || 0}, thrown ${JSON.stringify(codes)}; ${Object.entries(seen).sort().map(([k, v]) => k + ' ' + v).join(', ')}`);
  return w;
}

/* ── MUTANTS ── */
const patch = (fn, find, to) => async (db) => {
  const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).split('\r').join('');
  if (def.split(find).length !== 2) throw new Error('mutant anchor not found exactly once: ' + find.slice(0, 60));
  await db.exec(def.replace(find, () => to));
};
const APPLY = 'public.hr_hunt_preset_apply(integer,integer,uuid)';
const MUTANTS = [
  { name: 'Equip Loadout takes no hero lock', plant: patch(APPLY, 'v_s := public.hr_hunt_lock(v_uid, p_slot);', 'select * into v_s from public.hunt_sessions where user_id = v_uid and slot = p_slot and ended_at is null;'), races: ['L5'], want: /never waited|L5/ },
  { name: 'a hunt that ends writes any worn set into the loadout in use', plant: patch('public.hr_setup_gear_write(uuid,integer)', 'coalesce(public.hr_setup_arm(p.gear) = public.hr_setup_arm(v_gear), public.hr_setup_arm(p.gear) is null)', 'true'), races: ['L7'], want: /a set no Save made/ },
];

async function runOne(M, name) {
  const t0 = Date.now();
  let w;
  try { w = await RACES[name](M); } catch (e) { return { name, problems: ['HARNESS: ' + String((e && e.stack) || e).slice(0, 700)], notes: [], ms: Date.now() - t0 }; }
  await w.close();
  return { name, problems: w.problems, notes: w.notes.filter(Boolean), ms: Date.now() - t0 };
}

async function main() {
  const u = (p) => pathToFileURL(join(H.ROOT, p)).href;
  const M = { ...(await H.loadEdge(H.ROOT)), EQ: await import(u('supabase/functions/hr-accrue/equip.js')), VS: await import(u('supabase/functions/hr-accrue/vendor-sell.js')), CW: await import(u('supabase/functions/hr-accrue/company-wear.js')) };
  let red = 0;
  if (MUTATE) {
    const only = arg('mutant'), played = MUTANTS.filter((m) => !only || m.name.includes(only));
    if (!played.length) throw new Error('no mutant is named ' + only);
    for (const m of played) for (const name of m.races) {
      PLANT = m.plant; const r = await runOne(M, name); PLANT = null;
      const hit = r.problems.find((p) => m.want.test(p));
      if (!hit) red++;
      console.log(hit ? `✓ ${name} goes red on: ${m.name} (${hit.slice(0, 160)})` : `✗ ${name} stayed green on: ${m.name} ${say(r.problems)}`);
    }
    console.log(red ? `loadout-race --mutate: ${red} survived` : `loadout-race --mutate: all ${played.length} caught`);
    process.exit(red ? 1 : 0);
  }
  const names = Object.keys(RACES).filter((n) => !ONLY.length || ONLY.includes(n));
  for (const name of names) {
    const r = await runOne(M, name);
    if (r.problems.length) red++;
    console.log(`${r.problems.length ? '✗' : '✓'} ${name} (${(r.ms / 1000).toFixed(1)} s)`);
    for (const p of r.problems) console.log('    RED ' + p);
    for (const n of r.notes) console.log('    ' + n);
  }
  console.log(red ? `loadout-race${WITHOUT ? ' --without' : ''}: ${red} of ${names.length} red` : `loadout-race${WITHOUT ? ' --without' : ''}: all ${names.length} green, no unit doubled or lost`);
  process.exit(red ? 1 : 0);
}
main().catch((e) => { console.error('HARNESS: ' + ((e && e.stack) || e)); process.exit(2); });
