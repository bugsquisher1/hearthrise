#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/crossbow-bolts.mjs — A CROSSBOW FIRES BOLTS ONLY, A BOW ARROWS ONLY
//   (lane/crossbow-bolts; Tyler 2026-12-23: "no they should fire bolts only"; supabase/migrations/1956-crossbow-bolts-only.sql).
//
//   CB-ROWS   every Ranged ammo row says which weapon looses it (items.js firedBy); each arrow rung has its bolt: the same requirement, the
//             same price in the store and in worth, the same wear; every ranged weapon is one of the two, or a javelin, which spends none
//   CB-FIRE   ★ BOTH PATHS, the real settle: the hunt viewed (16 s saves) and closed (2 min windows). A crossbow with Iron Bolts looses
//             bolts; with Iron Arrows it looses none and kills nothing; a bow the mirror of it. (What a swing rolls is keyed by
//             the hunt's id, so two hunts differ by a few shots; one hunt cut both ways is tests/hunt-sessions-settle.mjs's)
//   CB-SWAP   ★ BOTH PATHS: a hero out hunting with a crossbow and Iron Arrows when the update lands (the migration's own hr_bolt_swap, before
//             the engine's rule): the bolts go on at the seed horizon with as many as it had arrows left, it shoots on, and its arrows come
//             home. In a full hunt bag the arrows' own line becomes the bolts', and the settle does not
//             fail on its line fuse; a hero on the free Bronze Arrows gets a free Bronze Bolt and shoots on
//   CB-ARM    ★ the server tells a crossbow from a bow by its weapon type, never by the hands it fills (1980-crossbow-shield-off.sql): both fill
//             two, and every ranged weapon answers what src/data/hunt-roles.js shotArmOf does, on the chain's end
//   CB-EQUIP  in a hunt a bow does not become a crossbow (hunt_weapon_type, wears 'bow'), another bow does: the server and the client agree
//
//   node tests/crossbow-bolts.mjs            the guard
//   node tests/crossbow-bolts.mjs --mutate   planted bodies must each turn their own arm red
// ci-step: in-page-9 | A crossbow fires bolts only - the rule in both paths, and the bolts for heroes already out hunting
// ci-run: node tests/crossbow-bolts.mjs
// ci-run: node tools/mutant-gate.mjs node tests/crossbow-bolts.mjs --mutate
// mutant-anchors: supabase/migrations/1956-crossbow-bolts-only.sql supabase/migrations/1980-crossbow-shield-off.sql
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { HARNESS as H } from './hunt-sessions-settle.mjs';
import { ITEMS } from '../src/data/items.js';
import { BASIC_INDEX } from '../src/data/supply-basics.js';
import { shootsItem, shotArmOf } from '../src/data/hunt-roles.js';
import { huntSwapRefusal } from '../src/shell/gear-gate.js';

const U = H.UIDS[0], MIN = 60000, T0 = Date.UTC(2026, 11, 1, 12, 0, 0);
const FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'migrations', '1956-crossbow-bolts-only.sql');
const harness = (m) => Object.assign(new Error(m), { harness: true });
const one = async (db, q, v = []) => Object.values((await db.query(q, v)).rows[0] || {})[0];
const pinNow = (db) => (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
const PATHS = [['viewed', 16000], ['closed', 120000]];

/* ── CB-ROWS ──────────────────────────────────────────────────────────────── */
export function rowsRed(items = ITEMS, basics = BASIC_INDEX) {
  const out = [];
  const shots = Object.keys(items).filter((id) => items[id].slot === 'ammo' && items[id].reqSkill === 'ranged');
  for (const id of shots) {
    const arm = /_bolts$/.test(id) ? 'crossbow' : 'bow';
    if (items[id].firedBy !== arm) out.push(`CB-ROWS ${id} is fired by ${items[id].firedBy}, want ${arm}`);
    if (shootsItem('ranger', items[id], arm === 'bow' ? 'crossbow' : 'bow')) out.push(`CB-ROWS ${id} is loosed by the other weapon`);
  }
  for (const id of shots.filter((x) => /_arrows$/.test(x))) {
    const b = id.replace('_arrows', '_bolts'), A = items[id], B = items[b];
    if (!B) { out.push(`CB-ROWS ${id} has no bolt: a crossbow of that Level has nothing to fire`); continue; }
    for (const k of ['reqSkill', 'reqLv', 'v', 'ammoPerShot', 'madeLv']) if (A[k] !== B[k]) out.push(`CB-ROWS ${b} ${k} ${B[k]}, ${id} ${A[k]}`);
    const p = basics['plain_' + id], q = basics['plain_' + b];
    if (!!p !== !!q) out.push(`CB-ROWS the store sells one of plain_${id} and plain_${b}`);
  }
  for (const [id, it] of Object.entries(items)) if (it.slot === 'weapon' && it.weaponType === 'ranged' && !(it.discipline === 'javelin' ? shotArmOf(it) === null : ['bow', 'crossbow'].includes(shotArmOf(it)))) out.push(`CB-ROWS ${id} fires ${shotArmOf(it)}: a bow, a crossbow, or a javelin that fires nothing`);
  return out;
}

/* ── the hunts ────────────────────────────────────────────────────────────── */
/* One hero on the fixture ground with this weapon and ammo, the store shut (no plain shot stands in). */
async function hunt(db, M, weapon, ammo, o = {}) {
  await pinNow(db)(T0);
  const bag = [{ item: ammo, qty: o.load || 400 }, ...(o.more || [])];
  const inv = Object.fromEntries(bag.map((l) => [l.item, l.qty]));
  return H.hunter(db, M, { fromMs: T0, level: 24, inv: { ...inv, ...(o.inv || {}) }, bag, gold: o.gold || 0, beforeEnter: async () => {
    await db.query(`delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot in ('weapon', 'shield', 'ammo')`, [U]);
    await db.query(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', $2), ($1, 0, 'ammo', $3)`, [U, weapon, ammo]);
  } });
}
const readOf = async (db, sid) => one(db, `select jsonb_build_object(
    'own', (select t.supplies from public.hunt_session_tally t where t.session_id = $1),
    'kills', (select t.kills from public.hunt_session_tally t where t.session_id = $1),
    'bag', (select jsonb_object_agg(b.item_id, b.qty_left) from public.hunt_bag b where b.session_id = $1),
    'worn', (select e.item_id from public.player_equipment e where e.user_id = $2 and e.slot = 0 and e.equip_slot = 'ammo'),
    'end', (select h.end_reason from public.hunt_sessions h where h.id = $1),
    'settled', (select floor(extract(epoch from h.settled_to) * 1000)::bigint from public.hunt_sessions h where h.id = $1))`, [sid, U]);

export const FIRE = Object.freeze({ bolts: ['oak_crossbow', 'iron_bolts'], cross_arrows: ['oak_crossbow', 'iron_arrows'], arrows: ['longbow', 'iron_arrows'], bow_bolts: ['longbow', 'iron_bolts'] });
export async function fireReading(db, M, paths = PATHS) {
  const out = {};
  for (const [arm, [weapon, ammo]] of Object.entries(FIRE)) for (const [path, stepMs] of paths) {
    (out[arm] = out[arm] || {})[path] = await H.inTx(db, async () => {
      const h = await hunt(db, M, weapon, ammo);
      await H.run(db, M, h.from, H.ticksOf(stepMs, 6 * MIN), { clock: pinNow(db) });
      const r = await readOf(db, h.sid);
      return { shot: Number((r.own || {})[ammo] || 0), kills: Number(r.kills || 0), end: r.end };
    });
  }
  return out;
}
export function fireRed(x) {
  const out = [];
  for (const arm of Object.keys(FIRE)) for (const [path, r] of Object.entries(x[arm])) {
    const fits = arm === 'bolts' || arm === 'arrows';
    if (fits && !(r.shot > 20 && r.kills > 0)) out.push(`CB-FIRE ${path}: ${FIRE[arm].join(' with ')} loosed ${r.shot} and killed ${r.kills}, want it shooting`);
    if (!fits && (r.shot !== 0 || r.kills !== 0)) out.push(`CB-FIRE ${path}: ${FIRE[arm].join(' with ')} loosed ${r.shot} and killed ${r.kills}, want none`);
  }
  return out;
}

/* ── CB-SWAP ──────────────────────────────────────────────────────────────── */
/* the migration drops its own mover at its end: read here from its text, so this proves the body that runs */
function moverSql() {
  const s = readFileSync(FILE, 'utf8').replace(/\r/g, '');
  const m = s.match(/create or replace function public\.hr_bolt_swap\([\s\S]*?end \$fn\$;/);
  if (!m) throw harness('hr_bolt_swap is not in 1956-crossbow-bolts-only.sql');
  return m[0];
}
const FULL = ['cooked_shrimp', 'coarse_whetstone', 'chalked_fire_rune', 'steel_arrows', 'mithril_arrows', 'rune_arrows', 'emberhead_arrows', 'dawnpoint_arrows', 'iron_whetstone'];
export async function swapReading(db, M, { sql = moverSql(), paths = PATHS } = {}) {
  const out = {};
  for (const [name, more] of [['room', []], ['full', FULL.map((item) => ({ item, qty: 1 }))], ['free', []]]) for (const [path, stepMs] of (name === 'room' ? paths : paths.slice(0, 1))) {
    (out[name] = out[name] || {})[path] = await H.inTx(db, async () => {
      await db.exec(sql);
      const h = name === 'free' ? await hunt(db, M, 'oak_crossbow', 'bronze_arrows', { inv: { bronze_arrows: 50 }, more: [{ item: 'cooked_shrimp', qty: 5 }], load: 1 })
        : await hunt(db, M, 'oak_crossbow', 'iron_arrows', { inv: { iron_arrows: 430, longbow: 1 }, more });
      const lines = Number(await one(db, 'select count(*) from public.hunt_bag where session_id = $1', [h.sid]));
      const did = await one(db, 'select public.hr_bolt_swap($1, 0)', [U]);
      const again = await one(db, 'select public.hr_bolt_swap($1, 0)', [U]);
      const lands = Number(await one(db, `select floor(extract(epoch from lands_at) * 1000)::bigint from public.hunt_equip_pending where session_id = $1 and equip_slot = 'ammo'`, [h.sid]));
      let err = null;
      try { await H.run(db, M, h.from, H.ticksOf(stepMs, 8 * MIN), { clock: pinNow(db) }); } catch (e) { err = String(e && e.message); }
      if (err) return { err, lines };
      const r = await readOf(db, h.sid);
      await db.query(`select public.hr_hunt_close($1, 'stamina', now(), true)`, [h.sid]);
      const home = await one(db, `select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = $1 and slot = 0 and (item_id like '%\\_arrows' or item_id like '%\\_bolts')`, [U]);
      return { did, again, lands: lands - h.from, lines, worn: r.worn, kills: Number(r.kills || 0), shot: Number((r.own || {}).iron_bolts || 0), arrows: Number((r.own || {}).iron_arrows || 0), home, end: r.end };
    });
  }
  return out;
}
export function swapRed(x) {
  const out = [];
  for (const [path, r] of Object.entries(x.room)) {
    if (r.err) { out.push(`CB-SWAP ${path}: the settle failed: ${r.err}`); continue; }
    if (r.did !== 'hunt' || r.again !== 'ready') out.push(`CB-SWAP ${path}: the swap answered ${r.did}, then ${r.again}; want hunt, then ready`);
    if (!(r.lands >= 32000)) out.push(`CB-SWAP ${path}: the bolts land ${r.lands} ms on, inside the swings already shown (want 32 s at least)`);
    if (r.worn !== 'iron_bolts' || r.shot < 20 || r.kills < 1) out.push(`CB-SWAP ${path}: it wears ${r.worn}, loosed ${r.shot} bolts and killed ${r.kills}: it stopped shooting`);
    /* 400 arrows went out, 30 stayed in the bag and became bolts; 400 bolts landed with the worn one; what was not shot comes home, the worn arrow too */
    if (r.home && (r.home.iron_arrows !== 401 - r.arrows || r.home.iron_bolts !== 430 - r.shot)) out.push(`CB-SWAP ${path}: ${JSON.stringify(r.home)} came home after ${r.arrows} arrows and ${r.shot} bolts loosed, want ${401 - r.arrows} and ${430 - r.shot}`);
  }
  for (const [path, r] of Object.entries(x.full)) {
    if (r.lines !== 10) { out.push(`CB-SWAP harness: the full hunt bag holds ${r.lines} lines, want 10`); continue; }
    if (r.err) out.push(`CB-SWAP ${path}, a full hunt bag: the settle failed: ${r.err}`);
    else if (r.worn !== 'iron_bolts' || r.kills < 1) out.push(`CB-SWAP ${path}, a full hunt bag: it wears ${r.worn} and killed ${r.kills}, want Iron Bolts and kills`);
  }
  for (const [path, r] of Object.entries(x.free)) if (r.err || r.worn !== 'bronze_bolts' || r.kills < 1) out.push(`CB-SWAP ${path}, on the free Bronze Arrows: it wears ${r.worn} and killed ${r.kills} (${r.err || 'no error'}), want Bronze Bolts and kills`);
  return out;
}

/* ── CB-EQUIP ─────────────────────────────────────────────────────────────── */
export async function equipReading(db, M) {
  return H.inTx(db, async () => {
    await hunt(db, M, 'longbow', 'iron_arrows', { inv: { iron_arrows: 400, oak_crossbow: 1, fowling_bow: 1 } });
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [U]);
    const press = async (id) => { await db.query('delete from public.hr_rate_counters where user_id = $1', [U]); return one(db, 'select public.hr_hunt_equip(0, $1::jsonb, $2::uuid)', [JSON.stringify({ weapon: id }), crypto.randomUUID()]); };
    const cross = await press('oak_crossbow'), bow = await press('fowling_bow');
    const base = { weapon: 'longbow', ammo: 'iron_arrows' };
    return { cross: { error: cross.error || null, wears: cross.wears || null }, bow: bow.error || null, client: { cross: huntSwapRefusal(base, { weapon: 'oak_crossbow' }), bow: huntSwapRefusal(base, { weapon: 'fowling_bow' }) } };
  });
}
export function equipRed(x) {
  const out = [];
  if (x.cross.error !== 'hunt_weapon_type' || x.cross.wears !== 'bow') out.push(`CB-EQUIP the server answered a bow-to-crossbow swap in a hunt with ${JSON.stringify(x.cross)}, want hunt_weapon_type, wears bow`);
  if (x.bow !== null) out.push(`CB-EQUIP CONTROL: the server refused one bow for another: ${x.bow}`);
  if (!x.client.cross || x.client.cross.error !== 'hunt_weapon_type' || x.client.cross.wears !== 'bow' || x.client.bow !== null) out.push(`CB-EQUIP the client offers what the server refuses: ${JSON.stringify(x.client)}`);
  return out;
}

/* ── CB-ARM ───────────────────────────────────────────────────────────────── */
export async function armReading(db) {
  const { rows } = await db.query(`select w.item_id, i.two_handed, public.hr_shot_arm(w.item_id) as arm from public.hr_hunt_weapons w join public.hr_items i using (item_id)`);
  return rows;
}
export function armRed(rows, items = ITEMS) {
  const out = [], n = { bow: 0, crossbow: 0 };
  for (const r of rows) {
    const it = items[r.item_id];
    if (!it) continue;
    const want = shotArmOf(it);
    if (want) n[want]++;
    if (want && !r.two_handed) out.push(`CB-ARM ${r.item_id} is one-handed on the server`);
    if ((r.arm || null) !== want) out.push(`CB-ARM the server says ${r.item_id} fires as ${r.arm || 'nothing'}, the game says ${want || 'nothing'}`);
  }
  if (n.bow < 10 || n.crossbow < 10) out.push(`CB-ARM harness: only ${n.bow} bows and ${n.crossbow} crossbows were read`);
  return out;
}

async function boot() {
  const { db } = await bootReplay({});
  const M = await H.loadEdge(H.ROOT);
  await H.pinDice(db);
  return { db, M };
}
async function guard() {
  const { db, M } = await boot();
  const fire = await fireReading(db, M), swap = await swapReading(db, M), equip = await equipReading(db, M);
  const red = [...rowsRed(), ...fireRed(fire), ...swapRed(swap), ...equipRed(equip), ...armRed(await armReading(db))];
  for (const r of red) console.log('  ✗ ' + r);
  if (!red.length) console.log(`✓ a crossbow fires bolts only: CB-ROWS, CB-FIRE (${fire.bolts.viewed.shot} bolts and ${fire.arrows.viewed.shot} arrows loosed, both paths; none by the wrong weapon), `
    + `CB-SWAP (on at ${swap.room.viewed.lands} ms, ${swap.room.viewed.shot} bolts loosed both paths; a full bag and the free rung too), CB-EQUIP, CB-ARM`);
  return red.length ? 1 : 0;
}

const sqlSwap = async (db, sig, from, to) => {
  const def = String(await one(db, 'select replace(pg_get_functiondef($1::regprocedure), chr(13), \'\')', [sig]));
  if (def.split(from).length !== 2) throw harness(`mutant anchor held ${def.split(from).length - 1} times in ${sig}`);
  await db.exec(def.replace(from, () => to));
  return () => db.exec(def);
};
const textSwap = (s, from, to) => { if (s.split(from).length !== 2) throw harness('mutant anchor held ' + (s.split(from).length - 1) + ' times in hr_bolt_swap: ' + from.slice(0, 60)); return s.replace(from, () => to); };
async function mutate() {
  const { db, M } = await boot();
  const misses = [];
  const want = (name, red, arm) => { const ok = red.some((r) => r.startsWith(arm)); console.log((ok ? '  ✓ caught: ' : '  ✗ MISSED: ') + name); if (!ok) misses.push(name); };
  const one1 = PATHS.slice(0, 1);
  const no = { ...ITEMS }; delete no.rune_bolts;
  want('an arrow rung with no bolt', rowsRed(no), 'CB-ROWS');
  want('an arrow any weapon looses', rowsRed({ ...ITEMS, iron_arrows: { ...ITEMS.iron_arrows, firedBy: undefined } }), 'CB-ROWS');
  /* the engine's own ITEMS (its ?v= instance): arrows with no arm are the rule before this lane */
  const row = M.ITEMS.iron_arrows, desc = Object.getOwnPropertyDescriptor(M.ITEMS, 'iron_arrows');
  if (!desc || (!desc.writable && !Object.isFrozen(M.ITEMS))) throw harness('the engine\'s item rows cannot be planted');
  if (!Object.isFrozen(M.ITEMS)) {
    M.ITEMS.iron_arrows = { ...row, firedBy: undefined };
    try { want('a crossbow looses arrows (the rule before)', fireRed(await fireReading(db, M, one1)), 'CB-FIRE'); } finally { M.ITEMS.iron_arrows = row; }
  } else console.log('  - the engine\'s item rows are frozen; CB-FIRE\'s mutant is tests/hunt-core/damage.mjs\'s');
  const S = moverSql();
  want('the bolts go on at the press, inside the swings already shown', swapRed(await swapReading(db, M, { paths: one1, sql: textSwap(S, 'v_at := public.hr_hunt_lever_at(p_user, p_slot);', 'v_at := v_s.settled_to;') })), 'CB-SWAP');
  want('no bolts land beside the worn one', swapRed(await swapReading(db, M, { paths: one1, sql: textSwap(S, '    if v_left is not null then\n', '    if false then\n') })), 'CB-SWAP');
  want('a full hunt bag is given an eleventh line', swapRed(await swapReading(db, M, { paths: one1, sql: textSwap(S, "'bag_lines'), 0) then", "'bag_lines'), 0) + 9 then") })), 'CB-SWAP');
  const undo = await sqlSwap(db, 'public.hr_hunt_equip(integer,jsonb,uuid)', 'if public.hr_shot_arm(v_after', 'if false and public.hr_shot_arm(v_after');
  try { want('a bow becomes a crossbow in a hunt', equipRed(await equipReading(db, M)), 'CB-EQUIP'); } finally { await undo(); }
  /* the rule 1956 ships, right only while a crossbow is one-handed */
  const hands = await sqlSwap(db, 'public.hr_shot_arm(text)', "case w.weapon_type when 'crossbow' then 'crossbow' when 'ranged' then 'bow' end", "case when (select i.two_handed from public.hr_items i where i.item_id = w.item_id) then 'bow' else 'crossbow' end");
  try { want('a crossbow told from a bow by its hands', armRed(await armReading(db)), 'CB-ARM'); } finally { await hands(); }
  if (misses.length) { console.error('crossbow-bolts --mutate: MISSED ' + misses.length); return 1; }
  console.log('✓ crossbow-bolts: every mutant caught');
  return 0;
}

if (isMain(import.meta.url)) {
  let code = 2;
  try { code = await (process.argv.includes('--mutate') ? mutate() : guard()); } catch (e) { console.error('crossbow-bolts: HARNESS: ' + (e && e.stack || e)); code = 2; }
  await closeReplays();
  process.exit(code);
}
