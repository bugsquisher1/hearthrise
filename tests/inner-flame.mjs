#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/inner-flame.mjs — FEED THE HEARTH, RAISE YOUR INNER FLAME (Tyler 2026-10-25:
// Inner Flame replaces Prayer; 2027-01-31-inner-flame.sql + the 2027-01-31-*.generated.sql
// catalogues; src/data/hearth.js).
//
//   node tests/inner-flame.mjs             the guard
//   node tests/inner-flame.mjs --list      the mutation catalogue
//   node tests/inner-flame.mjs --selftest  every planted defect must turn its arm red
//   node tests/inner-flame.mjs --mutate=<id>
//
// The real chain replayed (PGlite), the real edge intent (supabase/functions/hr-accrue
// set-activity.js as hr_engine), the real client modules; production untouched:
//   IF-1 FUEL     a hero with Bones presses "Burn all": ONE set_activity artisan fuel_bones (the
//                 edge's own intent) puts its body on a Great Hearth fuel stand (the server's
//                 town read says station `hearth`: the walk the World plays), and the collect
//                 takes the bones and pays exactly the bench's Inner Flame XP, journalled as one
//                 `craft` ledger row naming the bones and the XP; a reload's tables say so.
//   IF-2 REFUSE   a named fuel is refused, in words, while hunting (the Hearth is in town), with
//                 none in the bag, and for an item that is not a named fuel (Bones: a bench run);
//                 nothing moves on any of them.
//   IF-3 NAMED    a Den Knot burns ONCE for a hero at Inner Flame 1 (1137-retire-old-flame-regen.sql:
//                 no Level asked, no XP paid): the item leaves the bag, one craft row (intent
//                 hearth_burn:den_knot) naming the burst, one system line naming the hero, the body
//                 at the Hearth, the answer's envelope; ON THE CHAIN AS SHIPPED (1138-arm-inner-flame.sql
//                 lights inner_flame) the company flame rises by its Level's burst, and a burn at the
//                 room stands it over the room by the burst once, never further; ANOTHER player's town
//                 read in the square carries the amber flame (the shared surface); a retried key burns
//                 nothing twice; a second named fuel queues behind the first.
//   IF-4 DISPLAY  the bag offers "Burn all N" / "Burn" from the server's counts and the
//                 named fuel's "Burn"; the town read's flame is held on the local clock
//                 and REPLACED by every answer; the World throws the hero's fuel only once it stands
//                 at its Hearth stand (never predicted), peers working at the Hearth throw, and a
//                 named flame swaps the fire's art. An ERRAND ("Burn" on one, 2027-04-27-hearth-
//                 errand.sql) throws its fuel ONCE when the visit reaches the fire, though the pointer
//                 moved on; a work stand throws on the beat; "Burn" sends a count of one and "Burn all" none, and
//                 neither press says "You stopped" or arms a timer (windows/inventory/bury.js).
//   IF-5 ERRAND   a hero burning a run of Lamp Jelly feeds ONE bone, the owner's browser open (its own town
//                 reads and settle): the body goes on a visit to the Hearth, the bone burns once (one bone's XP,
//                 one craft row), the pointer goes back to the same jelly run with its count, which burns again;
//                 the body works the fire again when the visit ends; nothing burns twice; the player's own Stop
//                 mid-errand stops the hero. (Re-aimed from a fisher by the bench cut, 09-crafting 4.17: no
//                 gathering pointer is left, and the hearth's fuel runs are the one job an errand can interrupt.)
//   IF-6 CLOSED   the same with the browser shut: the world tick ends the run and burns the jelly after,
//                 and another player's town reads move the body.
// The death loss Inner Flame keeps (both paths) is tests/hunt-sessions-settle.mjs DEATHXP-FLAME;
// the bench's XP rate is tests/hearth-fuel-rate.mjs. TRUE CONCURRENCY is unverified (PGlite is one
// backend); the lock order is the migration header's.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job economy-selftests-2, step "The Great Hearth — Inner Flame from fuel, named fuels colour the square"):
//  THE GREAT HEARTH (Tyler 2026-10-25: Inner Flame replaces Prayer): a hero fuels the
//  Hearth through the real edge intent (its body stands at a fuel stand, the collect pays
//  the bench's XP and journals it), a named fuel burns once through hr_hearth_burn (refused
//  in words while hunting, with none, for a non-fuel, below its level), the square's colour
//  reaches another player's town read, and the client offers, holds and draws it from the
//  server's answers. 10 planted defects.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const U1 = '000000c0-0000-4000-a000-00000f1a3e11';
const U2 = '000000c0-0000-4000-a000-00000f1a3e12';
const idem = () => crypto.randomUUID();
const BURN = 'public.hr_hearth_burn(integer,text,uuid)';
const ERRAND = 'public.hr_town_errand()';
const SETTLE = 'public.hr_town_moves_settle(text,integer,uuid,integer)';

/* ── THE PLANTED DEFECTS ─────────────────────────────────────────────────────
   db: a live body edited inside the arm's transaction (fn, find, replace). js: a client module, copied and
   edited. Each names the arm that must go red. */
export const MUTANTS = {
  burn_while_hunting: { arm: 'IF-2', why: 'a named fuel burns while the hero is out hunting',
    db: [BURN, '  if v_hunt is not null then', '  if false then'] },
  burn_any_item: { arm: 'IF-2', why: 'any item the catalogue does not name burns as a named fuel',
    db: [BURN, '  select * into v_fuel from public.hr_hearth_named where item_id = p_item;\n  if not found then',
      '  select * into v_fuel from public.hr_hearth_named limit 1;\n  if not found then'] },
  /* (burn_level_ignored left with the gate it planted on, 1137: a named fuel asks no Inner Flame Level) */
  burn_keeps_item: { arm: 'IF-3', why: 'the burn keeps the fuel',
    db: [BURN, "             'items', jsonb_build_object(p_item, -1),\n", ''] },
  /* (lane/cloud-company-flame, 1137) the old skill trains again; the burst is lost, or stacks past room + burst */
  burn_trains_old_skill: { arm: 'IF-3', why: 'a named fuel pays the old Inner Flame skill its catalogue XP again',
    db: [BURN, "             'items', jsonb_build_object(p_item, -1),\n", "             'items', jsonb_build_object(p_item, -1), 'xp', jsonb_build_object('inner_flame', v_fuel.xp),\n"] },
  burst_lost: { arm: 'IF-3', why: 'the lit burn journals a burst and never raises the company flame',
    db: [BURN, '      update public.company_flame set height_mpts = v_h1, updated_at = now() where user_id = v_uid;', '      null;'] },
  burst_unbounded: { arm: 'IF-3', why: 'a burn over the room stacks another burst',
    db: [BURN, 'least(v_fl.height_mpts + v_burst, public.hr_flame_room_mpts(v_fl.flame_level) + v_burst)', 'v_fl.height_mpts + v_burst'] },
  flame_not_shared: { arm: 'IF-3', why: 'the town read never carries the flame to the square',
    db: ['public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', "    'hearth', public.hr_hearth_flame_of(p_map),\n", "    'hearth', null,\n"] },
  queue_overlaps: { arm: 'IF-3', why: 'a second named fuel starts now, over the first colour',
    db: [BURN, "    perform pg_advisory_xact_lock(hashtextextended('hr:hearth:' || v_map, 0));\n    v_start := greatest(now(), coalesce((select max(f.ends_at) from public.hearth_flames f where f.map_id = v_map), now()));",
      "    perform pg_advisory_xact_lock(hashtextextended('hr:hearth:' || v_map, 0));\n    v_start := now();"] },
  fuel_not_at_hearth: { arm: 'IF-1', why: 'the Hearth hosts no skill: a fuelling hero stands on the square, not at the fire',
    ddl: "delete from public.hr_town_station_hosts where skill = 'inner_flame'" },
  bag_no_fuel_all: { arm: 'IF-4', why: 'a stack of bones offers no "Burn all N"',
    js: ['src/shell/windows/inventory/bury.js', [["  return qty > e.need ? 'Burn all ' + whole(qty) : 'Burn';", "  return 'Burn';"]]] },
  throw_before_arrival: { arm: 'IF-4', why: 'the World throws the fuel before the hero stands at the fire (a prediction)',
    js: ['src/world/hearth-burn.js', [['      const there = me && arrivedAt !== null && atStand(e.place, me);', '      const there = !!me;']]] },
  flame_merged: { arm: 'IF-4', why: 'an answer with no flame keeps the last one (merged upward, not replaced)',
    js: ['src/session/town-presence.js', [['    this._hearth = hearthOf(b.hearth, this._now());', '    this._hearth = hearthOf(b.hearth, this._now()) || this._hearth;']]] },
  /* THE ERRAND (2027-04-27-hearth-errand.sql): each half of the fix, undone */
  errand_no_way_back: { arm: 'IF-5', why: 'the run of one ends and the hero stays idle (the job stopped for good: the report)',
    db: [ERRAND, "  if new.active_kind = 'idle'\n     and not exists", "  if false\n     and not exists"] },
  errand_no_way_back_tick: { arm: 'IF-6', why: 'the same, the run ended by the world tick with the browser closed',
    db: [ERRAND, "  if new.active_kind = 'idle'\n     and not exists", "  if false\n     and not exists"] },
  errand_not_noted: { arm: 'IF-6', why: 'the note does not name the errand: the body works the fire until the run ends, no visit',
    db: ['public.hr_town_note_move()', '          case when public.hr_hearth_errand(new.active_kind, new.active_id, new.active_left) then new.active_id end);', '          null);'] },
  errand_visit_is_work: { arm: 'IF-5', why: 'the errand\'s read sets the body to work at the fire, not on a visit',
    db: [SETTLE, "      perform public.hr_town_place(r.user_id, r.slot, p_map, v_go, 'visit', null, v_from);", "      perform public.hr_town_place(r.user_id, r.slot, p_map, v_go, 'work', null, v_from);"] },
  errand_ignores_stop: { arm: 'IF-5', why: 'the player\'s own Stop mid-errand sends the hero back to its job',
    db: [ERRAND, "     and not exists (select 1 from public.player_intents i\n                      where i.at = now() and i.user_id = old.user_id and i.slot = old.slot and i.intent = 'set_activity:idle')\n", ''] },
  errand_no_throw: { arm: 'IF-4', why: 'the World throws an errand\'s fuel only while the pointer names it (the report: no throw)',
    js: ['src/world/hearth-burn.js', [['      for (const b of [env.burn, env.errand]) if', '      for (const b of [env.burn]) if']]] },
  errand_beat_on_visit: { arm: 'IF-4', why: 'a visit throws its one fuel on the beat like a bench run',
    js: ['src/world/hearth-burn.js', [['      const chunk = there && me.work && e.active ? chunkOfRecipe(e.active) : null;', '      const chunk = there && e.active ? chunkOfRecipe(e.active) : null;']]] },
  /* (the bench's armed Stop and its "Stopped fishing" words left with src/shell/town-work.js, 09-crafting 4.17: the bag's press is
     windows/inventory/bury.js, which arms nothing and replaces no job) */
  errand_burns_the_stack: { arm: 'IF-4', why: '"Burn" sends no count, so one press burns the whole stack',
    js: ['src/shell/windows/inventory/bury.js', [['  const n = count === 1 ? 1 : null;', '  const n = null;']]] },
};

async function q(db, sql, params) { return (await db.query(sql, params)).rows; }
async function one(db, sql, params) { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; }
const asUser = (db, uid) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid || '']);
const makeExec = (db) => async (text, params) => {
  await db.exec('set role hr_engine');
  try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); }
};

/* A probe hero, its kit kept, in an admitted account, the town presence on. */
async function hero(db, uid) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'inner-flame test') on conflict (user_id) do nothing`, [uid]);
  await db.query(`insert into public.hr_flags (key, enabled, note) values ('town_presence', true, 'inner-flame test') on conflict (key) do update set enabled = true`);
  await asUser(db, uid);
  const c = await one(db, 'select public.hr_create_character(0)');
  if (!c || c.ok !== true) throw new Error('probe hero refused: ' + JSON.stringify(c));
  await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = 0", [uid]);
}
const put = (db, uid, item, qty) => db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3)
  on conflict (user_id, slot, item_id) do update set qty = excluded.qty`, [uid, item, qty]);
const qty = async (db, uid, item) => Number((await one(db, 'select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [uid, item])) || 0);
const xp = async (db, uid) => Number((await one(db, "select xp from public.player_skills where user_id = $1 and slot = 0 and skill_id = 'inner_flame'", [uid])) || 0);
const setXp = (db, uid, v) => db.query("update public.player_skills set xp = $2 where user_id = $1 and slot = 0 and skill_id = 'inner_flame'", [uid, v]);
const levelXp = async (db, lv) => Number(await one(db, 'select min(xp) from public.hr_skill_curve where level = $1', [lv]));
async function burn(db, uid, item, key = idem()) {
  await asUser(db, uid);
  return one(db, 'select public.hr_hearth_burn(0, $1, $2::uuid)', [item, key]);
}

const ARMS = {
  'IF-1': async (db, M) => {
    const out = [];
    await hero(db, U1);
    await put(db, U1, 'bones', 6);
    const x0 = await xp(db, U1);
    const exec = makeExec(db);
    const call = (o) => M.SA.runSetActivity({ exec, user: U1, slot: 0, ...o });
    const go = await call({ intentId: idem(), activity: { kind: 'artisan', id: 'fuel_bones' } });
    if (go.status !== 200 || !go.body || go.body.ok !== true) return ['Burn all was refused: ' + JSON.stringify(go).slice(0, 300)];
    /* THE WALK: the server stands the hero at the Great Hearth (the World walks there from this answer) */
    await asUser(db, U1);
    const here = await one(db, "select public.hr_town_here(0, (select map_id from public.hr_town_maps where main))");
    if (!here || here.ok !== true || !here.me || here.me.station !== 'hearth') out.push('the fuelling hero stands at ' + JSON.stringify(here && here.me) + ', not a Hearth fuel stand');
    /* thirty seconds at the fire, then the collect */
    await db.query(`update public.player_state set accrued_to = now() - interval '30 seconds', active_since = now() - interval '30 seconds'
                     where user_id = $1 and slot = 0`, [U1]);
    const stop = await call({ intentId: idem(), activity: { kind: 'idle', id: null } });
    if (stop.status !== 200 || !stop.body || stop.body.ok !== true) return out.concat(['the collect was refused: ' + JSON.stringify(stop).slice(0, 300)]);
    const left = await qty(db, U1, 'bones');
    const gained = (await xp(db, U1)) - x0;
    const per = M.CM.FLAME_FUEL.xpPerBone;
    if (left !== 0) out.push(left + ' bones are still in the bag after 30 s at the Hearth');
    if (gained < 6 * Math.floor(per) || gained > Math.floor(6 * per)) out.push(`six bones paid ${gained} Inner Flame XP, not 6 x ${per}`);
    const rows = await q(db, `select kind, meta from public.player_ledger where user_id = $1 and slot = 0 and kind = 'craft' order by id`, [U1]);
    /* the craft row journals what the bench spent and paid (its delta: i = items, x = XP) */
    const d = (r) => (r.meta && r.meta.delta) || {};
    const row = rows.find((r) => d(r).i && Number(d(r).i.bones) === -6);
    if (!row || !d(row).x || Number(d(row).x.inner_flame) !== gained || row.meta.skill !== 'inner_flame' || row.meta.recipe !== 'fuel_bones') out.push('no craft ledger row names the six bones and the XP: ' + JSON.stringify(rows.map((r) => r.meta)).slice(0, 300));
    return out;
  },

  'IF-2': async (db) => {
    const out = [];
    await hero(db, U1);
    const say = (r, code) => { if (!r || r.ok !== false || r.error !== code) out.push(`want ${code}, the server answered ${JSON.stringify(r)}`); };
    const x0 = await xp(db, U1);
    /* none in the bag */
    say(await burn(db, U1, 'den_knot'), 'no_item');
    /* not a named fuel: Bones are a bench run */
    await put(db, U1, 'bones', 3);
    say(await burn(db, U1, 'bones'), 'not_a_fuel');
    /* hunting: the Hearth is in town */
    await put(db, U1, 'den_knot', 1);
    await setXp(db, U1, await levelXp(db, 5));
    const inst = idem();
    await db.query("insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) values ($1, 'mill_cellar', now(), now())", [inst]);
    await db.query(`insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
                     values ($1, $2, 0, 'mill_cellar', now(), now(), now(), now(), $3)`, [idem(), U1, inst]);
    say(await burn(db, U1, 'den_knot'), 'hunting');
    await db.query('delete from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null', [U1]);
    await setXp(db, U1, 0);
    /* (the "below its level" refusal left with the old skill's gate, 1137: IF-3 burns at Inner Flame 1) */
    /* nothing moved */
    if ((await qty(db, U1, 'den_knot')) !== 1 || (await qty(db, U1, 'bones')) !== 3 || (await xp(db, U1)) !== 0
      || Number(await one(db, 'select count(*) from public.hearth_flames where user_id = $1', [U1])) !== 0) out.push('a refused burn moved something');
    if (x0 < 0) out.push('CONTROL');
    return out;
  },

  'IF-3': async (db) => {
    const out = [];
    await hero(db, U1);
    await hero(db, U2);
    const fuel = await one(db, "select to_jsonb(n) from public.hr_hearth_named n where item_id = 'den_knot'");
    if (!fuel) return ['CONTROL: the generated catalogue has no Den Knot'];
    await put(db, U1, 'den_knot', 2);
    await put(db, U1, 'rat_kings_knot', 1);
    /* Inner Flame 1, under the Den Knot's old req_lv (1137: no Level is asked) */
    await setXp(db, U1, 0);
    if (!(fuel.req_lv > 1)) out.push('CONTROL: the Den Knot\'s old req_lv is ' + fuel.req_lv + ', so Level 1 proves no gate');
    /* THE CHAIN AS SHIPPED: 1138-arm-inner-flame.sql lights the company flame */
    if (await one(db, "select enabled from public.hr_flags where key = 'inner_flame'") !== true) out.push('the chain ends with inner_flame off: 1138-arm-inner-flame.sql lights it for v0.3.0');
    const burst = Number(await one(db, 'select public.hr_flame_burst_mpts(1)'));
    const room = Number(await one(db, 'select public.hr_flame_room_mpts(1)'));
    const x0 = await xp(db, U1);
    const key = idem();
    const r = await burn(db, U1, 'den_knot', key);
    if (!r || r.ok !== true) return ['the Den Knot was refused at Inner Flame 1: ' + JSON.stringify(r)];
    if ((await qty(db, U1, 'den_knot')) !== 1) out.push('the burn left ' + (await qty(db, U1, 'den_knot')) + ' Den Knots (want 1 of 2)');
    if ((await xp(db, U1)) !== x0 || 'xp' in r) out.push(`the burn paid ${(await xp(db, U1)) - x0} old Inner Flame XP (answer ${JSON.stringify(r.xp)}): the skill retired (1137)`);
    if (!r.envelope || typeof r.envelope !== 'object') out.push('the answer carries no envelope (rule 11)');
    const fire = async () => Number(await one(db, 'select height_mpts from public.company_flame where user_id = $1', [U1]));
    if (!(burst > 0) || Number(r.burst_mpts) !== burst || await fire() !== burst || Number(r.envelope && r.envelope.flame && r.envelope.flame.height) !== burst) out.push(`the lit burn rose the company flame to ${await fire()} (answer ${r.burst_mpts}), want the Level 1 burst ${burst}`);
    if (Number(await one(db, "select count(*) from public.player_ledger where user_id = $1 and kind = 'craft' and intent = 'hearth_burn:den_knot' and (meta->>'burst_mpts')::bigint = $2", [U1, burst])) !== 1) out.push('no single craft row for the burn naming its burst');
    if (Number(await one(db, "select count(*) from public.chat_messages where from_id = $1 and channel = 'system' and body = 'fed the Great Hearth a [[item:den_knot]].'", [U1])) !== 1) out.push('no system line for the burn');
    if (!r.me || r.me.station !== 'hearth') out.push('the burner is not set at the Hearth: ' + JSON.stringify(r.me));
    /* THE SHARED SURFACE: another player in the square reads the colour */
    await asUser(db, U2);
    const view = await one(db, "select public.hr_town_view(0, (select map_id from public.hr_town_maps where main), null, null, null, null, null)");
    if (!view || view.ok !== true || !view.hearth || view.hearth.flame !== fuel.flame) out.push('another player\'s town read carries ' + JSON.stringify(view && view.hearth) + ', not the ' + fuel.flame + ' flame');
    /* a retried key burns nothing twice */
    const again = await burn(db, U1, 'den_knot', key);
    if (!again || again.ok !== true || (await qty(db, U1, 'den_knot')) !== 1 || Number(await one(db, 'select count(*) from public.hearth_flames where user_id = $1', [U1])) !== 1) out.push('a retried key burnt again: ' + JSON.stringify(again));
    /* a second named fuel queues behind the first */
    const k2 = await burn(db, U1, 'rat_kings_knot');
    if (!k2 || k2.ok !== true) out.push('the second named fuel was refused: ' + JSON.stringify(k2));
    else if (k2.flame.from_ms !== r.flame.until_ms) out.push(`the second colour starts at ${k2.flame.from_ms}, not where the first ends (${r.flame.until_ms})`);
    /* AT THE ROOM: one burst over it, never a second (21 section 1.2: a named fuel over the room by at most its burst) */
    await db.query('update public.company_flame set height_mpts = $2 where user_id = $1', [U1, room]);
    await db.query('delete from public.hr_rate_counters where user_id = $1', [U1]);
    const k3 = await burn(db, U1, 'den_knot');
    if (!k3 || k3.ok !== true || await fire() !== room + burst) out.push(`a burn at the room stood the fire at ${await fire()}, want ${room + burst}: ` + JSON.stringify(k3 && { ok: k3.ok, error: k3.error }));
    await put(db, U1, 'den_knot', 1);
    await db.query('delete from public.hr_rate_counters where user_id = $1', [U1]);
    const k4 = await burn(db, U1, 'den_knot');
    if (!k4 || k4.ok !== true || await fire() !== room + burst || Number(k4.burst_mpts) !== 0) out.push(`a burn over the room stood the fire at ${await fire()}, want it held at ${room + burst}: ` + JSON.stringify(k4 && { ok: k4.ok, error: k4.error, burst: k4.burst_mpts }));
    return out;
  },

  'IF-4': async (db, M, X) => {
    const out = [];
    const { BU, ST, TP, HB, HD, IL } = X;
    /* THE BAG: Burn all N on a stack, Burn on one; the named fuel's own entry (the server's counts) */
    const cs = (inv, skills, st) => ({ slot: 0, read: (k) => (k === 'inventory' ? inv : k === 'skills' ? skills : k === 'state' ? st || { active_kind: 'idle', active_id: null } : null) });
    const bones = BU.buryRecipeOf('bones');
    if (!bones || BU.buryLabel(bones, 120) !== 'Burn all 120' || BU.buryLabel(bones, 1) !== 'Burn') out.push('the bones read ' + JSON.stringify(bones && [BU.buryLabel(bones, 120), BU.buryLabel(bones, 1)]));
    const st = { cs: cs({ den_knot: 1 }, { inner_flame: { xp: 0, level: 1 } }), qty: new Map([['den_knot', 1]]), eq: {}, bar: null, shop: null, rules: null };
    const prim = ST.primaryOf(st, 'den_knot');
    if (!prim || prim[0] !== 'hearth' || prim[1] !== 'Burn') out.push('the Den Knot offers ' + JSON.stringify(prim));
    /* (1137) a named fuel asks no Inner Flame Level: the Den Knot at Inner Flame 1 is offered, nothing blocks it */
    const why = BU.namedBlock(cs({ den_knot: 1 }, { inner_flame: { xp: 0, level: 1 } }), 'den_knot');
    if (why !== '' || !(HD.NAMED_FUELS.den_knot.req > 1)) out.push('the Den Knot at Inner Flame 1 says ' + JSON.stringify(why));
    if (!IL.usesOf('lamp_jelly').some((l) => /Great Hearth/.test(l))) out.push('the Lamp Jelly tooltip names no Hearth');
    /* THE TOWN READ'S FLAME: on the local clock, replaced by every answer */
    const clock = 1000;
    const withFlame = { ok: true, body: { ok: true, walkers: [], gone: [], cursor: 1, full: true, me: null,
      hearth: { flame: 'amber', item: 'den_knot', by: 'Harrow', from_ms: 5000, until_ms: 65000, now_ms: 6000, queued: 0 } } };
    let answer = withFlame;
    const tp = new TP.TownPresence({ server: { rpc: async () => answer }, slot: 0, timers: { setTimer: () => 1, clearTimer: () => {} }, now: () => clock });
    tp.show('town_common');
    await tp.read();
    const h1 = tp.hearth();
    if (!h1 || h1.flame !== 'amber' || h1.endsAt !== clock + 59000) out.push('the flame read as ' + JSON.stringify(h1));
    answer = { ok: true, body: { ok: true, walkers: [], gone: [], cursor: 2, full: true, me: null } };
    await tp.read();
    if (tp.hearth() !== null) out.push('an answer with no flame kept the last one: ' + JSON.stringify(tp.hearth()));
    tp.destroy();
    /* THE WORLD: no throw until the hero stands at its Hearth stand; then the bone, then the flare; peers throw;
       a named flame swaps the fire */
    const map = { T: 32, ambient: [{ id: 'hearth_fire', x: 117, y: 48, lift: 86 }] };
    const sprites = new Proxy({}, { get: (t, k) => ({ id: k }) });
    const view = HB.createHearthView(map, { sprites });
    /* "Burn all": the server holds the hero WORKING at its fuel stand (hr_town_me `work`) */
    const me = { station: 'hearth', stand: 3, since: 1, x: 114, y: 49, work: true };
    const walking = view.frame({ place: { x: 110, y: 52, gx: 114, gy: 49 }, units: [], walkers: [], me, active: 'fuel_bones', burn: null, flame: null, xp: 0, hero: { x: 110, y: 52 } }, 10000);
    if (walking.fx.length) out.push('the World threw before the hero reached the fire: ' + JSON.stringify(walking.fx.map((f) => f.id)));
    const at = { place: { x: 114, y: 49, gx: 114, gy: 49 }, units: [], walkers: [], me, active: 'fuel_bones', burn: null, flame: null, xp: 0, hero: { x: 114, y: 49 } };
    const first = view.frame(at, 20000);
    const flare = view.frame(at, 20000 + HD.BURN_SHOW.throwMs + 50);
    if (!first.fx.some((f) => f.id === 'fuel_bone') || !flare.fx.some((f) => f.id === 'hearth_flare')) out.push('at the fire: ' + JSON.stringify([first.fx.map((f) => f.id), flare.fx.map((f) => f.id)]));
    /* a bench run throws on the beat while it works there */
    const beats = (v, f, from) => Array.from({ length: 40 }, (_, i) => v.frame(f, from + i * 100).fx.some((x) => x.id === 'fuel_bone')).filter((b, i, a) => b && !a[i - 1]).length;
    if (beats(view, at, 20000 + HD.BURN_SHOW.throwEveryMs) < 2) out.push('"Burn all" at its work stand does not throw on the beat');
    /* AN ERRAND (2027-04-27-hearth-errand.sql): "Burn" while fishing. The press names the fuel; the run of one ends in
       seconds and the pointer moves on; the server holds the body on a VISIT for the ~25 s walk. ONE throw when it gets there. */
    const ev = HB.createHearthView(map, { sprites });
    const shore = { station: 'shore', stand: 2, since: 1, x: 60, y: 70, work: true };
    const visit = { station: 'hearth', stand: 4, since: 2, x: 115, y: 49, work: false };
    const fr = (o) => ({ place: { x: 60, y: 70, gx: 60, gy: 70 }, units: [], walkers: [], me: shore, active: null, burn: null, flame: null, xp: 0, hero: { x: 60, y: 70 }, ...o });
    const onWay = { place: { x: 90, y: 60, gx: 115, gy: 49 }, me: visit, hero: { x: 90, y: 60 } };
    const atFire = { place: { x: 115, y: 49, gx: 115, gy: 49 }, me: visit, hero: { x: 115, y: 49 } };
    const errandFx = [ev.frame(fr({ active: 'fuel_bones' }), 50000), ev.frame(fr({ active: 'fuel_bones', ...onWay }), 51000), ev.frame(fr(onWay), 60000)]
      .flatMap((r) => r.fx.map((f) => f.id));
    if (errandFx.length) out.push('the errand threw before its visit reached the fire: ' + JSON.stringify(errandFx));
    if (beats(ev, fr(atFire), 75000) !== 1) out.push(`the errand's visit threw ${beats(ev, fr(atFire), 75000)} times at the fire, not once (the pointer had moved on)`);
    const vv = HB.createHearthView(map, { sprites });
    vv.frame(fr({ active: 'fuel_bones' }), 50000);
    if (beats(vv, fr({ ...atFire, active: 'fuel_bones' }), 75000) !== 1) out.push('a visit with the run still on threw on the beat, not once');
    const nv = HB.createHearthView(map, { sprites });
    nv.frame(fr({}), 50000);
    if (beats(nv, fr(atFire), 75000) !== 0) out.push('a visit no fuel was named for threw');
    /* the visit ended at the shore: a later visit with no new press throws nothing */
    ev.frame(fr({}), 80000);
    if (beats(ev, fr({ ...atFire, me: { ...visit, since: 3 } }), 90000) !== 0) out.push('an errand thrown and walked away from threw again on a later visit');
    /* THE PRESS (windows/inventory/bury.js, 09-crafting 4.17): "Burn" is ONE set_activity on the fuel row with a count of one (the errand),
       "Burn all" one with no count (the stack); neither arms a timer, and neither answer says it stopped anything */
    const BURY = X.BURY;
    const sent = [];
    const burner = { slot: 0, read: (k) => (k === 'state' ? { active_kind: 'idle', active_id: null } : k === 'inventory' ? { bones: 5 } : k === 'skills' ? { inner_flame: { xp: 0, level: 1 } } : null),
      edgeIntent: async (verb, body) => { sent.push([verb, body]); return { ok: true }; } };
    const press = async (count) => {
      const st = globalThis.setTimeout; let n = 0;
      globalThis.setTimeout = (...a) => { n++; return st(() => {}, 0); };
      try { return { words: await BURY.startBury(burner, {}, 'bones', async (fn, busy, done) => { await fn(); return done({ ok: true }); }, null, count), n }; }
      finally { globalThis.setTimeout = st; }
    };
    const one1 = await press(1);
    const all = await press(undefined);
    const acts = sent.map(([v, b]) => v + ':' + JSON.stringify(b.activity));
    if (acts.join('|') !== 'set_activity:{"kind":"artisan","id":"fuel_bones","count":1}|set_activity:{"kind":"artisan","id":"fuel_bones"}') out.push('"Burn" and "Burn all" sent ' + JSON.stringify(acts));
    if (one1.n || all.n || /Stopped/i.test(one1.words + all.words)) out.push('the presses armed ' + (one1.n + all.n) + ' timer(s) and say ' + JSON.stringify([one1.words, all.words]));
    const peerAt = { ...at, active: null, me: null, units: [{ x: 115, y: 49, ref: { player: { id: 'p', slot: 1 } } }], walkers: [{ id: 'p', slot: 1, station: 'hearth', work: true }] };
    const peerRun = Array.from({ length: 16 }, (_, i) => view.frame(peerAt, 30000 + i * 100).fx.map((f) => f.id)).flat();
    if (!peerRun.includes('fuel_bone')) out.push('a peer working at the Hearth never throws');
    const idle = Array.from({ length: 16 }, (_, i) => view.frame({ ...peerAt, walkers: [{ id: 'p', slot: 1, station: 'hearth', work: false }] }, 30000 + i * 100).fx.length).reduce((a, n) => a + n, 0);
    if (idle) out.push('a peer standing at the Hearth without working throws');
    const named = view.frame({ ...at, flame: { flame: 'amber', startedAt: 40000 } }, 40100);
    if (!named.ambientSwap || named.ambientSwap.hearth_fire !== 'hearth_fire_amber') out.push('a named flame left the fire ' + JSON.stringify(named.ambientSwap));
    return out;
  },

  'IF-5': (db, M) => errandArm(db, M, false),
  'IF-6': (db, M) => errandArm(db, M, true),
};

/* ── THE ERRAND, BOTH PATHS (2027-04-27-hearth-errand.sql; Tyler 2026-11-16: fed the Hearth while fishing, no walk, no throw,
   fishing stopped for good). THE BENCH CUT (09-crafting 4.17) left no gathering pointer: the one job an errand can interrupt is a
   hearth fuel run, so the hero here burns a run of Lamp Jelly (JOB, JOB_COUNT of them) and presses "Burn" on one of three Bones:
   the player's own set_activity (artisan fuel_bones, count 1). Then the body goes on a VISIT to the Hearth (not work), the one bone
   burns ONCE (one bone's Inner Flame XP, one craft row), the pointer goes back to the same jelly run with its count (which burns
   again), and the body works the fire again when the visit ends. `closed`: the owner's browser is shut, so the world tick settles the
   run and another player's town reads move the body; else the owner's own reads and settle (the accrue verb's collect). ── */
const JOB = 'fuel_lamp_jelly', JOB_ITEM = 'lamp_jelly', JOB_COUNT = 1000;
async function errandArm(db, M, closed) {
  const out = [];
  await hero(db, U1);
  await hero(db, U2);
  await put(db, U1, 'bones', 3);
  await put(db, U1, JOB_ITEM, JOB_COUNT);
  const map = await one(db, 'select map_id from public.hr_town_maps where main');
  const stand = await one(db, "select public.hr_town_station_for($1, 'artisan', $2)", [map, JOB]);
  const fire = (await q(db, "select x, y from public.hr_town_stands where map_id = $1 and station_id = 'hearth' order by stand_no limit 1", [map]))[0];
  const exec = makeExec(db);
  const clear = () => db.query('delete from public.hr_rate_counters');
  const call = async (activity) => { await clear(); return M.SA.runSetActivity({ exec, user: U1, slot: 0, intentId: idem(), activity }); };
  const st = async () => (await q(db, 'select active_kind, active_id, active_left, errand_kind, errand_id from public.player_state where user_id = $1 and slot = 0', [U1]))[0];
  const body = async () => (await q(db, 'select station_id, why from public.town_bodies where user_id = $1 and slot = 0', [U1]))[0] || {};
  /* a town read: the owner's own (open browser), or another player's in the square (closed) */
  const read = async () => {
    if (closed) { await asUser(db, U2); await one(db, 'select public.hr_town_view(0, $1, $2, $3, null, null, null)', [map, fire.x, fire.y]); }
    else { await asUser(db, U1); await one(db, 'select public.hr_town_here(0, $1)', [map]); }
    await asUser(db, '');
    return body();
  };
  const back = (s) => db.query(`update public.player_state set accrued_to = accrued_to - make_interval(secs => $2), active_since = active_since - make_interval(secs => $2)
                                 where user_id = $1 and slot = 0`, [U1, s]);
  /* the run's settle: the world tick (closed) or the owner's settle (open) */
  const settle = async () => {
    await clear();
    if (closed) {
      /* the replay lands the tick disabled and gather disarmed (production runs both: tests/artisan-tick.mjs prepare) */
      await db.query("update public.hr_tick_config set enabled = true, armed_channels = (select array_agg(distinct x) from unnest(armed_channels || '{artisan}'::text[]) x) where id");
      await db.query('select public.hr_tick_enrol(200)');
      const holder = await one(db, "select left('cron:' || coalesce(current_database(), 'db'), 64)");
      await db.query('select count(*) from public.hr_tick_roster((select channels from public.hr_tick_config where id), 0, 200, $1, 30000, null, null, null)', [holder]);
      return M.TK.runTick({ exec, body: { op: 'tick', roster: [{ user_id: U1, slot: 0 }], cadence_ms: 10000, flush_ms: 90000 } });
    }
    const [r] = await exec(M.SA.READ_SQL, [U1, 0, 'accrue']);
    return M.SA.collectCurrentWindow({ exec, user: U1, slot: 0, env: r.state, st: r.state.state, nowMs: new Date(r.now).getTime(),
      capMs: Number(r.cap_ms) || 0, pointerSurvives: true });
  };
  const crafts = async () => (await q(db, "select meta from public.player_ledger where user_id = $1 and slot = 0 and kind = 'craft' and meta->>'recipe' = 'fuel_bones' order by id", [U1])).map((r) => r.meta);

  const jellies = async () => (await q(db, "select meta from public.player_ledger where user_id = $1 and slot = 0 and kind = 'craft' and meta->>'recipe' = $2 order by id", [U1, JOB])).map((r) => r.meta);
  /* THE JOB: a run of Lamp Jelly at the fire, the body working its stand */
  const job = await call({ kind: 'artisan', id: JOB, count: JOB_COUNT });
  if (job.status !== 200 || !job.body || job.body.ok !== true) return ['the jelly run was refused: ' + JSON.stringify(job).slice(0, 300)];
  if (closed) await db.query("update public.player_state set last_seen_at = null where user_id = $1 and slot = 0", [U1]);
  const b0 = await read();
  if (stand !== 'hearth' || b0.station_id !== stand || b0.why !== 'work') out.push('the jelly run stands the hero at ' + JSON.stringify(b0) + ', not working the ' + stand);
  const x0 = await xp(db, U1);
  /* "FUEL THE HEARTH": one bone, while the jelly burns */
  const go = await call({ kind: 'artisan', id: 'fuel_bones', count: 1 });
  if (go.status !== 200 || !go.body || go.body.ok !== true) return out.concat(['"Burn" was refused: ' + JSON.stringify(go).slice(0, 300)]);
  const s1 = await st();
  if (s1.errand_kind !== 'artisan' || s1.errand_id !== JOB) out.push('the errand did not remember the jelly run: ' + JSON.stringify(s1));
  /* THE WALK: the body goes to the Hearth on a visit (the World walks it there, and throws on arrival: IF-4) */
  const b1 = await read();
  if (b1.station_id !== 'hearth' || b1.why !== 'visit') out.push('the errand set the body at ' + JSON.stringify(b1) + ', not on a visit to the Hearth');
  /* THE BURN: the bone's moment passes (the tick's window, the owner's settle) */
  if (closed) await db.query('select public.hr_tick_enrol(200)');
  await back(90);
  const paid = await settle();
  const gained = (await xp(db, U1)) - x0;
  const rows = await crafts();
  const d = (r) => (r && r.delta) || {};
  if ((await qty(db, U1, 'bones')) !== 2) out.push(`the errand left ${await qty(db, U1, 'bones')} of 3 Bones (want 2): ${JSON.stringify(paid).slice(0, 300)}`);
  if (!(gained >= Math.floor(M.CM.FLAME_FUEL.xpPerBone) && gained <= Math.ceil(M.CM.FLAME_FUEL.xpPerBone))) out.push(`one bone paid ${gained} Inner Flame XP, not ~${M.CM.FLAME_FUEL.xpPerBone}`);
  if (rows.length !== 1 || Number((d(rows[0]).i || {}).bones) !== -1 || Number((d(rows[0]).x || {}).inner_flame) !== gained) out.push('the burn is not ONE craft row of one bone and its XP: ' + JSON.stringify(rows).slice(0, 300));
  if ((await jellies()).length) out.push('the jelly burnt while the errand held the pointer: ' + JSON.stringify(await jellies()).slice(0, 300));
  /* BACK TO THE JELLY RUN, with its count */
  const s2 = await st();
  if (s2.active_kind !== 'artisan' || s2.active_id !== JOB || s2.active_left !== JOB_COUNT || s2.errand_kind !== null) out.push('after the errand the hero is ' + JSON.stringify(s2) + ', not back on its ' + JOB_COUNT + ' Lamp Jelly');
  /* the body stays on its visit while it holds (the walk and the throw), then works the fire again */
  const b2 = await read();
  if (b2.station_id !== 'hearth' || b2.why !== 'visit') out.push('the jelly run ended the visit before it was over: ' + JSON.stringify(b2));
  await db.query('update public.town_bodies set visit_until = now() - interval \'1 second\' where user_id = $1 and slot = 0', [U1]);
  const b3 = await read();
  if (b3.station_id !== stand || b3.why !== 'work') out.push('the ended visit left the body at ' + JSON.stringify(b3) + ', not working the ' + stand);
  /* the jelly run burns again (and is still going: JOB_COUNT outlasts the window), and nothing burns twice */
  const f0 = await qty(db, U1, JOB_ITEM);
  if (closed) await db.query('select public.hr_tick_enrol(200)');
  await back(120);
  await settle();
  const f1 = await qty(db, U1, JOB_ITEM);
  if (!(f1 < f0) || !(f1 > 0) || !(await jellies()).length) out.push(`the jelly run burnt nothing after the errand (${f0} -> ${f1} Lamp Jelly, ${(await jellies()).length} rows)`);
  if ((await qty(db, U1, 'bones')) !== 2 || (await crafts()).length !== 1) out.push('a later settle burnt or paid the errand again');
  if (closed) return out;
  /* THE PLAYER'S OWN STOP mid-errand stops the hero (as every Stop does) */
  const again = await call({ kind: 'artisan', id: 'fuel_bones', count: 1 });
  const stop = await call({ kind: 'idle' });
  const s3 = await st();
  if (again.body.ok !== true || stop.body.ok !== true || s3.active_kind !== 'idle' || s3.errand_kind !== null) out.push('a Stop mid-errand left the hero ' + JSON.stringify(s3));
  return out;
}

async function loadReaders(root) {
  const u = (p) => pathToFileURL(join(root, p)).href + sourceQuery(root);
  return {
    BU: await import(u('src/shell/windows/inventory/bury.js')),
    ST: await import(u('src/shell/windows/inventory/state.js')),
    TP: await import(u('src/session/town-presence.js')),
    HB: await import(u('src/world/hearth-burn.js')),
    HD: await import(u('src/data/hearth.js')),
    IL: await import(u('src/shell/item-lore.js')),
    BURY: await import(u('src/shell/windows/inventory/bury.js')),
  };
}

async function loadEdge(root) {
  const u = (p) => pathToFileURL(join(root, p)).href;
  return { SA: await import(u('supabase/functions/hr-accrue/set-activity.js')), CM: await import(u('src/data/core-model.js')),
    TK: await import(u('supabase/functions/hr-accrue/tick.js')) };
}

/* One arm in its own transaction, the planted defect (if any) inside it. */
async function runArm(db, M, X, id, mutant) {
  await db.query('begin');
  try {
    if (mutant && mutant.db) {
      const [fn, find, repl] = mutant.db;
      let def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).split(String.fromCharCode(13)).join('');
      if (def.split(find).length !== 2) throw Object.assign(new Error(`mutant anchor not found once in ${fn}: ${find.slice(0, 80)}`), { harness: true });
      await db.exec(def.replace(find, () => repl));
    }
    if (mutant && mutant.ddl) await db.exec(mutant.ddl);
    return await ARMS[id](db, M, X);
  } finally { await db.query('rollback'); await asUser(db, ''); }
}

async function main() {
  if (process.argv.includes('--list')) { for (const [id, m] of Object.entries(MUTANTS)) console.log(`${id}  [${m.arm}]  ${m.why}`); return; }
  const { bootReplay } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(1); }
  const M = await loadEdge(ROOT);
  const X = await loadReaders(ROOT);
  const pick = (process.argv.find((a) => a.startsWith('--mutate=')) || '').slice(9);
  if (!(process.argv.includes('--selftest') || pick)) {
    let bad = 0;
    for (const id of Object.keys(ARMS)) {
      let p;
      try { p = await runArm(db, M, X, id, null); } catch (e) { p = ['threw: ' + String(e && e.stack || e).slice(0, 600)]; }
      if (p.length) { bad++; for (const m of p) console.error(`✗ ${id}: ${m}`); } else console.log(`✓ ${id}`);
    }
    console.log(bad ? `inner-flame: ${bad} arm(s) red` : `inner-flame: all ${Object.keys(ARMS).length} arms green`);
    process.exit(bad ? 1 : 0);
  }
  if (pick && !MUTANTS[pick]) { console.error('unknown mutant ' + pick); process.exit(2); }
  let missed = 0;
  const ids = pick ? [pick] : Object.keys(MUTANTS);
  for (const id of ids) {
    const m = MUTANTS[id];
    let p;
    try {
      if (m.js) {
        const dir = mkdtempSync(join(tmpdir(), 'hr-if-'));
        try {
          cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true, filter: (s) => !/\.(png|webp|jpg|ogg|mp3)$/.test(s) });
          const f = join(dir, m.js[0]);
          let src = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
          for (const [find, repl] of m.js[1]) {
            if (src.split(find).length !== 2) throw Object.assign(new Error('js mutant anchor not found once: ' + find.slice(0, 60)), { harness: true });
            src = src.replace(find, () => repl);
          }
          writeFileSync(f, src);
          p = await runArm(db, M, await loadReaders(dir), m.arm, null);
        } finally { rmSync(dir, { recursive: true, force: true }); }
      } else p = await runArm(db, M, X, m.arm, m);
    } catch (e) {
      if (e && e.harness) { console.error(`✗ ${id}: harness: ${e.message}`); missed++; continue; }
      p = ['threw: ' + String(e && e.message || e).slice(0, 200)];
    }
    if (p.length) console.log(`✓ ${m.arm} goes red on ${id}: ${m.why}`);
    else { console.error(`✗ ${m.arm} stayed GREEN on ${id}: ${m.why}`); missed++; }
  }
  console.log(missed ? `inner-flame --selftest: ${missed} of ${ids.length} mutant(s) survived` : `inner-flame --selftest: all ${ids.length} mutants killed`);
  process.exit(missed ? 1 : 0);
}

if (isMain(import.meta.url)) main();
