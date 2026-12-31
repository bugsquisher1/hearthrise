#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/inner-flame.mjs — THE GREAT HEARTH'S NAMED FUELS COLOUR THE SQUARE AND RAISE THE COMPANY FLAME
// (Tyler 2026-10-25: the Great Hearth; 2027-01-31-inner-flame.sql, 1155-retire-old-flame-regen.sql, 1160-arm-inner-flame.sql;
// src/data/hearth.js NAMED_FUELS).
//
//   node tests/inner-flame.mjs             the guard
//   node tests/inner-flame.mjs --list      the mutation catalogue
//   node tests/inner-flame.mjs --selftest  every planted defect must turn its arm red
//   node tests/inner-flame.mjs --mutate=<id>
//
// The real chain replayed (PGlite), the real client modules; production untouched:
//   IF-2 REFUSE   a named fuel is refused, in words, while hunting (the Hearth is in town), with
//                 none in the bag, and for an item that is not a named fuel (Bones: Remains for the
//                 company flame's stoke); nothing moves on any of them.
//   IF-3 NAMED    a Den Knot burns ONCE for any hero (no Level asked, no XP paid: the old Inner Flame
//                 skill is retired): the item leaves the bag, one craft row (intent hearth_burn:den_knot)
//                 naming the burst, one system line naming the hero, the body at the Hearth, the
//                 answer's envelope; ON THE CHAIN AS SHIPPED (1160-arm-inner-flame.sql lights inner_flame)
//                 the company flame rises by its Level's burst, and a burn at the room stands it over the
//                 room by the burst once, never further; ANOTHER player's town read in the square carries
//                 the amber flame (the shared surface); a retried key burns nothing twice; a second named
//                 fuel queues behind the first.
//   IF-4 DISPLAY  the bag offers the named fuel's "Burn" (nothing blocks it at any Level) and Bones
//                 nothing at the Hearth; the town read's flame is held on the local clock and REPLACED by
//                 every answer; the World throws a named fuel ONCE, only once the hero stands at the
//                 stand its answer set (never predicted), and a named flame swaps the fire's art.
// RETIRED with the old Inner Flame skill and its fuel runs (lane/cloud-retire-flame-skill, 2026-12-05; 09-crafting 4.13
// row 3, 4.17): IF-1 (a fuel run paid the skill's XP), IF-5 and IF-6 (the errand that interrupted a fuel run, both paths),
// and IF-4's "Burn all", beat and errand throws. That they stay gone is tests/retired-flame-skill.mjs.
// The company flame's own rules are tests/flame-rules.mjs and tests/flame-settle-db.mjs. TRUE CONCURRENCY is unverified
// (PGlite is one backend); the lock order is the migration header's.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job economy-selftests-2, step "The Great Hearth — named fuels colour the square"):
//  a named fuel burns once through hr_hearth_burn (refused in words while hunting, with none, for a non-fuel), raises the
//  company flame, the square's colour reaches another player's town read, and the client offers, holds and draws it from the
//  server's answers.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { dbRefused, planting } from './_mutant-verdict.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const U1 = '000000c0-0000-4000-a000-00000f1a3e11';
const U2 = '000000c0-0000-4000-a000-00000f1a3e12';
const idem = () => crypto.randomUUID();
const BURN = 'public.hr_hearth_burn(integer,text,uuid)';

/* ── THE PLANTED DEFECTS ─────────────────────────────────────────────────────
   db: a live body edited inside the arm's transaction (fn, find, replace). js: a client module, copied and
   edited. Each names the arm that must go red. */
export const MUTANTS = {
  burn_while_hunting: { arm: 'IF-2', why: 'a named fuel burns while the hero is out hunting',
    db: [BURN, '  if public.hr_hunt_away(v_hunt) then', '  if false then'] },
  burn_any_item: { arm: 'IF-2', why: 'any item the catalogue does not name burns as a named fuel',
    db: [BURN, '  select * into v_fuel from public.hr_hearth_named where item_id = p_item;\n  if not found then',
      '  select * into v_fuel from public.hr_hearth_named limit 1;\n  if not found then'] },
  burn_keeps_item: { arm: 'IF-3', why: 'the burn keeps the fuel',
    db: [BURN, "             'items', jsonb_build_object(p_item, -1),\n", ''] },
  /* the retired skill trains again (lane/cloud-company-flame 1155; its catalogue XP column left with it, 1162) */
  burn_trains_old_skill: { arm: 'IF-3', why: 'a named fuel pays the retired Inner Flame skill XP again',
    db: [BURN, "             'items', jsonb_build_object(p_item, -1),\n", "             'items', jsonb_build_object(p_item, -1), 'xp', jsonb_build_object('inner_flame', 40),\n"] },
  burst_lost: { arm: 'IF-3', why: 'the lit burn journals a burst and never raises the company flame',
    db: [BURN, '      update public.company_flame set height_mpts = v_h1, updated_at = now() where user_id = v_uid;', '      null;'] },
  burst_unbounded: { arm: 'IF-3', why: 'a burn over the room stacks another burst',
    db: [BURN, 'least(v_fl.height_mpts + v_burst, public.hr_flame_room_mpts(v_fl.flame_level) + v_burst)', 'v_fl.height_mpts + v_burst'] },
  flame_not_shared: { arm: 'IF-3', why: 'the town read never carries the flame to the square',
    db: ['public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', "    'hearth', public.hr_hearth_flame_of(p_map),\n", "    'hearth', null,\n"] },
  queue_overlaps: { arm: 'IF-3', why: 'a second named fuel starts now, over the first colour',
    db: [BURN, "    perform pg_advisory_xact_lock(hashtextextended('hr:hearth:' || v_map, 0));\n    v_start := greatest(now(), coalesce((select max(f.ends_at) from public.hearth_flames f where f.map_id = v_map), now()));",
      "    perform pg_advisory_xact_lock(hashtextextended('hr:hearth:' || v_map, 0));\n    v_start := now();"] },
  throw_before_arrival: { arm: 'IF-4', why: 'the World throws the fuel before the hero stands at the fire (a prediction)',
    js: ['src/world/hearth-burn.js', [['      const there = me && arrivedAt !== null && atStand(e.place, me);', '      const there = !!me;']]] },
  flame_merged: { arm: 'IF-4', why: 'an answer with no flame keeps the last one (merged upward, not replaced)',
    js: ['src/session/town-presence.js', [['    this._hearth = hearthOf(b.hearth, this._now());', '    this._hearth = hearthOf(b.hearth, this._now()) || this._hearth;']]] },
  named_blocked: { arm: 'IF-4', why: 'the bag blocks a named fuel behind a Level again (the retired skill\'s gate)',
    js: ['src/shell/windows/inventory/bury.js', [["  if (!(heldOf(cs)[id] > 0)) return t('satchel.no_in_bag', { item: itemName(id) });\n", "  if (!(heldOf(cs)[id] > 0)) return t('satchel.no_in_bag', { item: itemName(id) });\n  return 'Requires Inner Flame 5';\n"]]] },
  /* (fuel_not_at_hearth, bag_no_fuel_all and the eight errand_* mutants retired with IF-1, IF-5, IF-6 and the fuel run's display:
     lane/cloud-retire-flame-skill) */
};

async function q(db, sql, params) { return (await db.query(sql, params)).rows; }
async function one(db, sql, params) { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; }
const asUser = (db, uid) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid || '']);
const makeExec = (db) => async (text, params) => {
  await db.exec('set role hr_engine');
  try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role').catch(() => {}); /* the verb's own error is the one to read */ }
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
/* the retired skill's rows: none may come back (1162 removed every one) */
const oldSkillRows = async (db, uid) => Number(await one(db, "select count(*) from public.player_skills where user_id = $1 and skill_id = 'inner_flame'", [uid]));
async function burn(db, uid, item, key = idem()) {
  await asUser(db, uid);
  return one(db, 'select public.hr_hearth_burn(0, $1, $2::uuid)', [item, key]);
}

const ARMS = {
  'IF-2': async (db) => {
    const out = [];
    await hero(db, U1);
    const say = (r, code) => { if (!r || r.ok !== false || r.error !== code) out.push(`want ${code}, the server answered ${JSON.stringify(r)}`); };
    /* none in the bag */
    say(await burn(db, U1, 'den_knot'), 'no_item');
    /* not a named fuel: Bones are Remains (the company flame's stoke, src/data/inner-flame.js) */
    await put(db, U1, 'bones', 3);
    say(await burn(db, U1, 'bones'), 'not_a_fuel');
    /* hunting: the Hearth is in town */
    await put(db, U1, 'den_knot', 1);
    const inst = idem();
    await db.query("insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) values ($1, 'mill_cellar', now(), now())", [inst]);
    await db.query(`insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
                     values ($1, $2, 0, 'mill_cellar', now(), now(), now(), now(), $3)`, [idem(), U1, inst]);
    say(await burn(db, U1, 'den_knot'), 'hunting');
    await db.query('delete from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null', [U1]);
    /* (the "below its level" refusal left with the old skill's gate, 1155: IF-3 burns with no Level asked) */
    /* nothing moved */
    if ((await qty(db, U1, 'den_knot')) !== 1 || (await qty(db, U1, 'bones')) !== 3 || (await oldSkillRows(db, U1)) !== 0
      || Number(await one(db, 'select count(*) from public.hearth_flames where user_id = $1', [U1])) !== 0) out.push('a refused burn moved something');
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
    /* no Level is asked (1155) and the catalogue keeps none to ask (1162 dropped req_lv and xp) */
    if ('req_lv' in fuel || 'xp' in fuel) out.push('the named fuel row still carries the retired skill\'s columns: ' + JSON.stringify(fuel));
    /* THE CHAIN AS SHIPPED: 1160-arm-inner-flame.sql lights the company flame */
    if (await one(db, "select enabled from public.hr_flags where key = 'inner_flame'") !== true) out.push('the chain ends with inner_flame off: 1160-arm-inner-flame.sql lights it for v0.3.0');
    const burst = Number(await one(db, 'select public.hr_flame_burst_mpts(1)'));
    const room = Number(await one(db, 'select public.hr_flame_room_mpts(1)'));
    const key = idem();
    const r = await burn(db, U1, 'den_knot', key);
    if (!r || r.ok !== true) return ['the Den Knot was refused: ' + JSON.stringify(r)];
    if ((await qty(db, U1, 'den_knot')) !== 1) out.push('the burn left ' + (await qty(db, U1, 'den_knot')) + ' Den Knots (want 1 of 2)');
    if ((await oldSkillRows(db, U1)) !== 0 || 'xp' in r) out.push(`the burn paid the retired Inner Flame skill (answer ${JSON.stringify(r.xp)}, ${await oldSkillRows(db, U1)} skill rows)`);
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
    const { BU, ST, TP, HB, IL } = X;
    /* THE BAG: the named fuel's own entry (the server's counts), nothing at the Hearth for Bones */
    const cs = (inv, st) => ({ slot: 0, read: (k) => (k === 'inventory' ? inv : k === 'skills' ? {} : k === 'state' ? st || { active_kind: 'idle', active_id: null } : null) });
    const stOf = (inv) => ({ cs: cs(inv), qty: new Map(Object.entries(inv)), eq: {}, bar: null, shop: null, rules: null });
    const prim = ST.primaryOf(stOf({ den_knot: 1 }), 'den_knot');
    if (!prim || prim[0] !== 'hearth' || prim[1] !== 'Burn') out.push('the Den Knot offers ' + JSON.stringify(prim));
    const bonesPrim = ST.primaryOf(stOf({ bones: 120 }), 'bones');
    if (bonesPrim && bonesPrim[0] === 'hearth') out.push('Bones offer a Hearth press again: ' + JSON.stringify(bonesPrim));
    /* (1155) a named fuel asks no Level: the Den Knot with no skills at all is offered, nothing blocks it */
    const why = BU.namedBlock(cs({ den_knot: 1 }), 'den_knot');
    if (why !== '') out.push('the Den Knot with no skills says ' + JSON.stringify(why));
    if (BU.namedBlock(cs({}), 'den_knot') === '') out.push('CONTROL: the Den Knot with none in the bag is not blocked, so the arm above proves nothing');
    if (!IL.usesOf('bones').some((l) => /Great Hearth/.test(l))) out.push('the Bones tooltip names no Hearth (Remains feed the company flame)');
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
    /* THE WORLD: a named burn throws its chunk ONCE, never before the hero stands at the stand its answer set; then the flare;
       a named flame swaps the fire */
    const map = { T: 32, ambient: [{ id: 'hearth_fire', x: 117, y: 48, lift: 86 }] };
    const sprites = new Proxy({}, { get: (t, k) => ({ id: k }) });
    const view = HB.createHearthView(map, { sprites });
    const me = { station: 'hearth', stand: 3, since: 1, x: 114, y: 49, work: false };
    /* the server's yes lands 50 ms before the walking frame: a throw from it would be in the air there */
    const burnt = { item: 'den_knot', at: 9950, stand: { station: 'hearth', stand: 3, since: 1 } };
    const walking = view.frame({ place: { x: 110, y: 52, gx: 114, gy: 49 }, me, burn: burnt, flame: null, hero: { x: 110, y: 52 } }, 10000);
    if (walking.fx.length) out.push('the World threw before the hero reached the fire: ' + JSON.stringify(walking.fx.map((f) => f.id)));
    const at = { place: { x: 114, y: 49, gx: 114, gy: 49 }, me, burn: burnt, flame: null, hero: { x: 114, y: 49 } };
    const first = view.frame(at, 20000);
    const flare = view.frame(at, 20000 + 300 + 50);
    if (!first.fx.some((f) => f.id === 'fuel_den_knot') || !flare.fx.some((f) => /flare/.test(f.id))) out.push('at the fire: ' + JSON.stringify([first.fx.map((f) => f.id), flare.fx.map((f) => f.id)]));
    const throws = Array.from({ length: 80 }, (_, i) => view.frame(at, 20000 + i * 100).fx.some((x) => x.id === 'fuel_den_knot')).filter((b, i, a) => b && !a[i - 1]).length;
    if (throws !== 1) out.push(`the named burn was thrown ${throws} times, not once`);
    const named = view.frame({ ...at, burn: null, flame: { flame: 'amber', startedAt: 40000 } }, 40100);
    if (!named.ambientSwap || named.ambientSwap.hearth_fire !== 'hearth_fire_amber') out.push('a named flame left the fire ' + JSON.stringify(named.ambientSwap));
    return out;
  },
};

async function loadReaders(root) {
  const u = (p) => pathToFileURL(join(root, p)).href + sourceQuery(root);
  return {
    BU: await import(u('src/shell/windows/inventory/bury.js')),
    ST: await import(u('src/shell/windows/inventory/state.js')),
    TP: await import(u('src/session/town-presence.js')),
    HB: await import(u('src/world/hearth-burn.js')),
    IL: await import(u('src/shell/item-lore.js')),
  };
}


/* One arm in its own transaction, the planted defect (if any) inside it. */
async function runArm(db, M, X, id, mutant) {
  await db.query('begin');
  try {
    if (mutant && mutant.db) {
      const [fn, find, repl] = mutant.db;
      let def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).split(String.fromCharCode(13)).join('');
      if (def.split(find).length !== 2) throw Object.assign(new Error(`mutant anchor not found once in ${fn}: ${find.slice(0, 80)}`), { harness: true });
      await planting(() => db.exec(def.replace(find, () => repl)));
    }
    if (mutant && mutant.ddl) await planting(() => db.exec(mutant.ddl));
    return await ARMS[id](db, M, X);
  } finally { await db.query('rollback'); await asUser(db, ''); }
}

async function main() {
  if (process.argv.includes('--list')) { for (const [id, m] of Object.entries(MUTANTS)) console.log(`${id}  [${m.arm}]  ${m.why}`); return; }
  const { bootReplay } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(1); }
  const M = null;   // (the edge's set-activity and tick left with IF-1, IF-5 and IF-6)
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
      if (!dbRefused(e)) { console.error(`✗ ${id}: HARNESS, not a catch: ${e && e.harness ? '' : 'it threw '}${String(e && e.message || e).slice(0, 300)}`); missed++; continue; }
      p = ['the database refused: ' + e.message];
    }
    if (p.length) console.log(`✓ ${m.arm} goes red on ${id}: ${m.why}`);
    else { console.error(`✗ ${m.arm} stayed GREEN on ${id}: ${m.why}`); missed++; }
  }
  console.log(missed ? `inner-flame --selftest: ${missed} of ${ids.length} mutant(s) survived` : `inner-flame --selftest: all ${ids.length} mutants killed`);
  process.exit(missed ? 1 : 0);
}

if (isMain(import.meta.url)) main();
