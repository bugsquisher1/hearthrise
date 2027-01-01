#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/crossbow-bolts.mjs — A CROSSBOW FIRES BOLTS ONLY, A BOW ARROWS ONLY
//   (lane/crossbow-bolts; Tyler 2026-12-23: "no they should fire bolts only"; supabase/migrations/1956-crossbow-bolts-only.sql).
//
//   CB-ROWS   every Ranged ammo row says which weapon looses it (items.js firedBy); each arrow rung has its bolt: the same requirement, the
//             same price in the store and in worth, the same wear; every ranged weapon is one of the two, or a javelin, which spends none
//   CB-FIRE   ★ BOTH PATHS, the real settle: the hunt viewed (16 s saves) and closed (2 min windows). A crossbow with Iron Bolts looses
//             bolts; with Iron Arrows it looses none of them and fights on its free bolts; a bow the mirror of it. (What a swing rolls is keyed by
//             the hunt's id, so two hunts differ by a few shots; one hunt cut both ways is tests/hunt-sessions-settle.mjs's)
//   CB-SWAP   ★ BOTH PATHS: a hero out hunting with a crossbow and Iron Arrows when the update lands (the migration's own hr_bolt_swap, before
//             the engine's rule): the bolts go on at once, with as many as it had arrows left, it shoots on, and its arrows come
//             home. A hunt nobody has played for 12 minutes (the new world's freeze) plays them all with bolts. In a full hunt bag the arrows' own line becomes the bolts', and the settle does not
//             fail on its line fuse; a hero on the free Bronze Arrows gets a free Bronze Bolt and shoots on
//   CB-HUNT   every way a hunting hero is moved: arrows used up in a full hunt bag, another line used up, ten lines in use with the store feeding
//             it, its last arrow, ten lines in use, room, arrows still on their way in, bolts of its own. Each kills on after the bolts land, and no bolt is made past its arrows
//   CB-AGAIN  the whole file applied three times to a hero who puts its arrows back on and goes out again: paid once; and a body a later file
//             changed is refused, never undone
//   CB-KEEP   the other paid arrows in its bag become bolts when its only bow is the Practice Bow, and stay arrows with a real one: in the bag, in
//             hand while the crossbow is on its way, in Storage, or a Rare one free on the account (trait_pieces, never a bag row)
//   CB-ARM    ★ the server tells a crossbow from a bow by its weapon type, never by the hands it fills (2620-crossbow-shield-off.sql): both fill
//             two, and every ranged weapon answers what src/data/hunt-roles.js shotArmOf does, on the chain's end
//   CB-EQUIP  in a hunt a bow does not become a crossbow (hunt_weapon_type, wears 'bow'), another bow does: the server and the client agree
//
//   node tests/crossbow-bolts.mjs            the guard
//   node tests/crossbow-bolts.mjs --mutate   planted bodies must each turn their own arm red
// ci-step: in-page-9 | A crossbow fires bolts only - the rule in both paths, and the bolts for heroes already out hunting
// ci-run: node tests/crossbow-bolts.mjs
// ci-run: node tools/mutant-gate.mjs node tests/crossbow-bolts.mjs --mutate
// mutant-anchors: supabase/migrations/1956-crossbow-bolts-only.sql supabase/migrations/2620-crossbow-shield-off.sql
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
  const bag = [...(o.load === 0 ? [] : [{ item: ammo, qty: o.load || 400 }]), ...(o.more || [])];
  const inv = Object.fromEntries(bag.map((l) => [l.item, l.qty]));
  return H.hunter(db, M, { fromMs: T0, level: 24, ...(o.options ? { options: o.options } : {}), inv: { ...inv, ...(o.inv || {}) }, bag, gold: o.gold || 0, beforeEnter: async () => {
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
    if (!fits && r.shot !== 0) out.push(`CB-FIRE ${path}: ${FIRE[arm].join(' with ')} loosed ${r.shot}, want none`);
    if (!fits && !(r.kills > 0)) out.push(`CB-FIRE ${path}: ${FIRE[arm].join(' with ')} killed ${r.kills}, want it on its free shots`);
  }
  return out;
}

/* ── CB-SWAP ──────────────────────────────────────────────────────────────── */
/* the migration drops its own mover at its end: read here from its text, so this proves the body that runs */
function moverSql() {
  const s = readFileSync(FILE, 'utf8').replace(/\r/g, '');
  const l = s.match(/create or replace function public\.hr_bolt_lines\([\s\S]*?\n\$fn\$;/), m = s.match(/create or replace function public\.hr_bolt_swap\([\s\S]*?end \$fn\$;/);
  if (!l || !m) throw harness('hr_bolt_lines or hr_bolt_swap is not in 1956-crossbow-bolts-only.sql');
  return l[0] + '\n' + m[0];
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
      let did, again;
      try { did = await one(db, 'select public.hr_bolt_swap($1, 0)', [U]); again = await one(db, 'select public.hr_bolt_swap($1, 0)', [U]); } catch (e) { return { err: 'the swap: ' + String(e && e.message), lines }; }
      const on = (await readOf(db, h.sid)).worn, coming = Number(await one(db, 'select count(*) from public.hunt_equip_pending where session_id = $1', [h.sid]));
      let err = null;
      try { await H.run(db, M, h.from, H.ticksOf(stepMs, 8 * MIN), { clock: pinNow(db) }); } catch (e) { err = String(e && e.message); }
      if (err) return { err, lines };
      const r = await readOf(db, h.sid);
      await db.query(`select public.hr_hunt_close($1, 'stamina', now(), true)`, [h.sid]);
      const home = await one(db, `select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = $1 and slot = 0 and (item_id like '%\\_arrows' or item_id like '%\\_bolts')`, [U]);
      return { did, again, on, coming, lines, worn: r.worn, kills: Number(r.kills || 0), shot: Number((r.own || {}).iron_bolts || 0), arrows: Number((r.own || {}).iron_arrows || 0), home, end: r.end };
    });
  }
  /* the hunt is last saved at 2 min, nobody plays it for 12 more, the swap lands, and the engine then plays all of it */
  out.frozen = await H.inTx(db, async () => {
    await db.exec(sql);
    const h = await hunt(db, M, 'oak_crossbow', 'iron_arrows', { more: [] }), from = h.from + 2 * MIN, upto = from + 12 * MIN;
    await underToday(M, () => H.run(db, M, h.from, () => [from], { clock: pinNow(db) }));
    const was = await readOf(db, h.sid);
    await pinNow(db)(upto);
    await one(db, 'select public.hr_bolt_swap($1, 0)', [U]);
    const r = { first: null };
    try {
      for (let i = 0; i < 12 && !(await readOf(db, h.sid)).end && Number((await readOf(db, h.sid)).settled) < upto; i++) {
        await H.run(db, M, h.from, () => [upto + i], { clock: pinNow(db) });
        if (r.first === null) r.first = Number((await readOf(db, h.sid)).kills || 0) - Number(was.kills || 0);
      }
    } catch (e) { r.err = String(e && e.message); }
    const x = await readOf(db, h.sid);
    return { ...r, end: x.end, shot: Number((x.own || {}).iron_bolts || 0), arrows: Number((x.own || {}).iron_arrows || 0) - Number((was.own || {}).iron_arrows || 0), wasShot: Number((was.own || {}).iron_arrows || 0), behind: upto - Number(x.settled) };
  });
  out.frozen.bow = await H.inTx(db, async () => {
    await db.exec(sql);
    const h = await hunt(db, M, 'longbow', 'iron_arrows', { more: [] });
    await db.query(`insert into public.hunt_equip_pending (session_id, user_id, slot, equip_slot, item_id, lands_at, intent_id) values ($1, $2, 0, 'weapon', 'oak_crossbow', to_timestamp($3::double precision / 1000), gen_random_uuid())`, [h.sid, U, h.from + 34000]);
    await one(db, 'select public.hr_bolt_swap($1, 0)', [U]);
    const at = async (slot) => Number(await one(db, `select floor(extract(epoch from lands_at) * 1000)::bigint from public.hunt_equip_pending where session_id = $1 and equip_slot = $2`, [h.sid, slot])) - h.from;
    return { now: (await readOf(db, h.sid)).worn, at: await at('ammo'), weapon: await at('weapon') };
  });
  return out;
}
export function swapRed(x) {
  const out = [];
  for (const [path, r] of Object.entries(x.room)) {
    if (r.err) { out.push(`CB-SWAP ${path}: the settle failed: ${r.err}`); continue; }
    if (r.did !== 'hunt' || r.again !== 'ready') out.push(`CB-SWAP ${path}: the swap answered ${r.did}, then ${r.again}; want hunt, then ready`);
    if (r.on !== 'iron_bolts' || r.coming) out.push(`CB-SWAP ${path}: right after the swap it wears ${r.on} with ${r.coming} on the way, want Iron Bolts on`);
    if (r.worn !== 'iron_bolts' || r.shot < 20 || r.kills < 1) out.push(`CB-SWAP ${path}: it wears ${r.worn}, loosed ${r.shot} bolts and killed ${r.kills}: it stopped shooting`);
    /* 400 arrows went out, 30 stayed in the bag and became bolts; 400 bolts were made, one of them worn; what was not shot comes home, the worn arrow too */
    if (r.home && (r.home.iron_arrows !== 401 - r.arrows || r.home.iron_bolts !== 429 - r.shot)) out.push(`CB-SWAP ${path}: ${JSON.stringify(r.home)} came home after ${r.arrows} arrows and ${r.shot} bolts loosed, want ${401 - r.arrows} and ${429 - r.shot}`);
  }
  for (const [path, r] of Object.entries(x.full)) {
    if (r.lines !== 10) { out.push(`CB-SWAP harness: the full hunt bag holds ${r.lines} lines, want 10`); continue; }
    if (r.err) out.push(`CB-SWAP ${path}, a full hunt bag: the settle failed: ${r.err}`);
    else if (r.worn !== 'iron_bolts' || r.kills < 1) out.push(`CB-SWAP ${path}, a full hunt bag: it wears ${r.worn} and killed ${r.kills}, want Iron Bolts and kills`);
  }
  if (x.frozen) {
    const r = x.frozen;
    if (r.err || r.end || r.arrows || !(r.first > 0) || !(r.shot > 20)) out.push(`CB-SWAP a hunt 12 min behind: ${r.first} kills in its first minutes, ${r.shot} bolts and ${r.arrows} arrows loosed, ended ${r.end} (${r.err || 'no error'}), want it killing from its last save on`);
    if (!r.bow || r.bow.now !== 'iron_arrows' || r.bow.at !== r.bow.weapon) out.push(`CB-SWAP a bow whose crossbow is on its way: ${JSON.stringify(r.bow)}, want its arrows on until the crossbow lands`);
  }
  for (const [path, r] of Object.entries(x.free)) if (r.err || r.worn !== 'bronze_bolts' || r.kills < 1) out.push(`CB-SWAP ${path}, on the free Bronze Arrows: it wears ${r.worn} and killed ${r.kills} (${r.err || 'no error'}), want Bronze Bolts and kills`);
  return out;
}

/* ── CB-HUNT: every way a hunting hero is moved (the security read of 2026-12-24) ── */
const STORE = { supply_source: 'mine', on_empty: 'switch', gold_floor: 0, slots: [] }, STOP = { supply_source: 'mine', on_empty: 'end', slots: [] };
const ones = (n) => FULL.slice(0, n).map((item) => ({ item, qty: 5 }));
/* name: the hunt bag it holds, the line emptied before the swap, how it is moved, what it wears after, whether bolts of its rung may be made */
export const MOVES = Object.freeze({
  used_up:  { load: 1, more: ones(9), empty: 'iron_arrows', options: STORE, gold: 100000, how: 'free', worn: 'bronze_bolts' },
  other:    { load: 0, more: [...ones(9), { item: 'cooked_trout', qty: 5 }], empty: 'cooked_trout', options: STORE, gold: 100000, how: 'free', worn: 'bronze_bolts' },
  store:    { load: 0, more: [...ones(9), { item: 'cooked_trout', qty: 5 }], options: STORE, gold: 100000, how: 'store', worn: 'iron_bolts', made: 1 },
  last:     { load: 1, more: ones(9), options: STOP, how: 'free', worn: 'bronze_bolts' },
  line:     { load: 400, more: ones(9), options: STOP, how: 'line', worn: 'iron_bolts', made: 400 },
  room:     { load: 400, more: [], options: STOP, how: 'made', worn: 'iron_bolts', made: 400 },
  coming:   { load: 1, more: ones(9), coming: 60, options: STOP, how: 'free', worn: 'bronze_bolts', made: 60 },
  own:      { load: 400, more: [{ item: 'iron_bolts', qty: 300 }], options: STOP, how: 'own', worn: 'iron_bolts', made: 0 },
});
const held = (db, like) => one(db, `select (coalesce((select sum(qty) from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)
  + coalesce((select sum(b.qty_left) from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id where h.user_id = $1 and h.slot = 0 and h.ended_at is null and b.item_id = $2), 0)
  + coalesce((select sum(p.qty) from public.hunt_bag_pending p where p.user_id = $1 and p.item_id = $2), 0)
  + coalesce((select count(*) from public.hunt_equip_pending p where p.user_id = $1 and p.item_id = $2), 0)
  + (select count(*) from public.player_equipment e where e.user_id = $1 and e.slot = 0 and e.item_id = $2))::int`, [U, like]);
export async function movesReading(db, M, { sql = moverSql(), only = Object.keys(MOVES) } = {}) {
  const out = {};
  for (const name of only) out[name] = await H.inTx(db, async () => {
    const m = MOVES[name];
    await db.exec(sql);
    const h = await hunt(db, M, 'oak_crossbow', 'iron_arrows', { load: m.load, more: m.more, options: m.options, gold: m.gold });
    if (m.empty) await db.query('update public.hunt_bag set qty_left = 0 where session_id = $1 and item_id = $2', [h.sid, m.empty]);
    const how = async () => one(db, `select meta->>'how' from public.player_ledger where user_id = $1 and intent = 'crossbow_bolts' and meta ? 'how' order by id desc limit 1`, [U]);
    if (m.coming) await db.query(`insert into public.hunt_bag_pending (session_id, user_id, slot, item_id, qty, lands_at, intent_id) values ($1, $2, 0, 'iron_arrows', $3, to_timestamp($4::double precision / 1000), gen_random_uuid())`, [h.sid, U, m.coming, h.from + 40000]);
    const before = { bolts: await held(db, 'iron_bolts'), arrows: await held(db, 'iron_arrows') };
    try { await one(db, 'select public.hr_bolt_swap($1, 0)', [U]); } catch (e) { return { err: 'the swap: ' + String(e && e.message) }; }
    const r = { how: await how(), made: await held(db, 'iron_bolts') - before.bolts, arrows: await held(db, 'iron_arrows') - before.arrows,
      left: await one(db, `select coalesce(sum(b.qty_left), 0)::int from public.hunt_bag b where b.session_id = $1 and b.item_id = 'bronze_bolts'`, [h.sid]) };
    const cuts = H.ticksOf(16000, 8 * MIN)(h.from), late = h.from + 150000;
    try {
      await H.run(db, M, h.from, () => cuts.filter((t) => t <= late), { clock: pinNow(db) });
      r.early = Number((await readOf(db, h.sid)).kills || 0);
      await H.run(db, M, h.from, () => cuts.filter((t) => t > late), { clock: pinNow(db) });
    } catch (e) { return { ...r, err: String(e && e.message) }; }
    const x = await readOf(db, h.sid);
    return { ...r, kills: Number(x.kills || 0), worn: x.worn, end: x.end, lines: Object.keys(x.bag || {}).length };
  });
  return out;
}
export function movesRed(x) {
  const out = [];
  for (const [name, r] of Object.entries(x)) {
    const m = MOVES[name], made = m.made || 0, at = `CB-HUNT ${name}:`;
    if (r.err) { out.push(`${at} the settle failed: ${r.err}`); continue; }
    if (r.how !== m.how || r.worn !== m.worn) out.push(`${at} moved as ${r.how} and wears ${r.worn}, want ${m.how} and ${m.worn}`);
    if (r.end || !(r.kills > r.early)) out.push(`${at} it stopped killing once the swap landed: ${r.early} kills at 2 min 30 s, ${r.kills} at 8 min, ended ${r.end}`);
    /* (read from the bag: with none in it the hero now looses its free bolts all the same, tests/hunt-core/free-shot.mjs) */
    if (m.how === 'free' && !(r.left > 0)) out.push(`${at} the swap left ${r.left} free bolts in the hunt bag, want one`);
    if (r.made !== made) out.push(`${at} the swap made ${r.made} Iron Bolts, want ${made}`);
    if (r.arrows !== (m.how === 'line' ? -400 : -(m.coming || 0))) out.push(`${at} the swap moved the hero's Iron Arrows by ${r.arrows}`);
    if (r.lines > 10) out.push(`${at} the hunt bag holds ${r.lines} lines`);
  }
  return out;
}

/* The swap lands on the engine BEFORE the rule: there a crossbow still looses arrows. */
async function underToday(M, fn) {
  const row = M.ITEMS.iron_arrows;
  if (Object.isFrozen(M.ITEMS)) throw harness('the engine\'s item rows are frozen: the engine before the rule cannot be stood up');
  M.ITEMS.iron_arrows = { ...row, firedBy: undefined };
  try { return await fn(); } finally { M.ITEMS.iron_arrows = row; }
}

/* The file is applied again where it ships: before 2620-crossbow-shield-off.sql and the item catalogue that makes a crossbow two-handed (2621). After
   them its own PIN refuses it, as it refuses any later file's body. So its hr_shot_arm and one-handed crossbows are stood up first. */
async function asItShips(db) {
  const m = readFileSync(FILE, 'utf8').replace(/\r/g, '').match(/create or replace function public\.hr_shot_arm\([\s\S]*?\n\$fn\$;/);
  if (!m) throw harness('hr_shot_arm is not in 1956-crossbow-bolts-only.sql');
  await db.query(`update public.hr_items i set two_handed = false from public.hr_hunt_weapons w where w.item_id = i.item_id and w.weapon_type = 'crossbow'`);
  await db.exec(m[0]);
}

/* ── CB-AGAIN: the whole file, applied again and again ── */
export async function againReading(db, M, { file = readFileSync(FILE, 'utf8') } = {}) {
  return H.inTx(db, async () => {
    await asItShips(db);
    const total = [], ways = [];
    const h = await hunt(db, M, 'oak_crossbow', 'iron_arrows', { load: 5000, more: [] });
    let sid = h.sid;
    for (let i = 0; i < 3; i++) {
      await db.exec(file);
      total.push(await held(db, 'iron_bolts'));
      ways.push(await one(db, `select meta->>'how' from public.player_ledger where user_id = $1 and intent = 'crossbow_bolts' and meta ? 'how' order by id desc limit 1`, [U]));
      /* the dupe: end the hunt, put the arrows back on, go out with them again. Its own bag's arrows are hidden from the town half, which would change them one for one */
      await db.query(`select public.hr_hunt_close($1, 'stamina', now(), true)`, [sid]);
      await db.query(`update public.player_equipment set item_id = 'iron_arrows' where user_id = $1 and slot = 0 and equip_slot = 'ammo'`, [U]);
      await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [U]);
      const all = Number(await one(db, `select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = 'iron_arrows'`, [U]));
      const e = await one(db, `select public.hr_hunt_enter(0, 'mill_cellar', $1::jsonb, 0, null, $2::uuid)`, [JSON.stringify([{ item: 'iron_arrows', qty: all }]), crypto.randomUUID()]);
      await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
      if (!e || e.ok !== true) throw harness('the second hunt was refused: ' + JSON.stringify(e));
      sid = e.session.id;
    }
    /* a later file moves a body: the re-apply refuses, and leaves it */
    await db.query('savepoint later');
    const def = String(await one(db, `select pg_get_functiondef('public.hr_hunt_equip(integer,jsonb,uuid)'::regprocedure)`));
    await db.exec(def.replace("  -- THE HUNT'S RULES", "  -- a later file\n  -- THE HUNT'S RULES"));
    let refused = null;
    try { await db.exec(file); } catch (e) { refused = String(e && e.message); }
    await db.query('rollback to savepoint later');
    return { total, ways, refused };
  });
}
export function againRed(x) {
  const out = [];
  if (x.ways[0] !== 'made' || x.total[0] !== 5000) out.push(`CB-AGAIN the first apply moved it as ${x.ways[0]} and it holds ${x.total[0]} Iron Bolts, want made and 5000`);
  if (Math.max(...x.total) > 5000) out.push(`CB-AGAIN paid again: ${x.total.join(', ')} Iron Bolts after each apply, want never more than 5000`);
  if (!/PIN: public\.hr_hunt_equip/.test(x.refused || '')) out.push(`CB-AGAIN a later file's hr_hunt_equip was undone by a re-apply (${x.refused || 'no refusal'})`);
  return out;
}

/* ── CB-KEEP: which other arrows a crossbow hero keeps: those it has a real bow for, in its bag, in its hand or a Rare one free on the account ── */
export async function keepReading(db, M, { sql = moverSql() } = {}) {
  const out = {};
  for (const [name, bows] of [['practice', { practice_bow: 1 }], ['longbow', { practice_bow: 1, longbow: 1 }], ['rare', { practice_bow: 1 }], ['held', { practice_bow: 1 }], ['stored', { practice_bow: 1 }]]) out[name] = await H.inTx(db, async () => {
    await db.exec(sql);
    const h = await hunt(db, M, name === 'held' ? 'longbow' : 'oak_crossbow', 'iron_arrows', { inv: { rune_arrows: 2000, ...bows }, more: [] });
    if (name === 'rare') await db.query(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values ($1, 0, 'vigil_bow', 'weapon', 40, 'rare', '[{"id":"first_bloom","rank":1}]'::jsonb, 'mill_cellar', 0, 1, gen_random_uuid(), 0, $2)`, [U, T0]);
    if (name === 'stored') await db.query(`insert into public.account_bank (user_id, item_id, qty) values ($1, 'longbow', 1)`, [U]);
    if (name === 'held') await db.query(`insert into public.hunt_equip_pending (session_id, user_id, slot, equip_slot, item_id, lands_at, intent_id) values ($1, $2, 0, 'weapon', 'oak_crossbow', to_timestamp($3::double precision / 1000), gen_random_uuid())`, [h.sid, U, h.from + 34000]);
    await one(db, 'select public.hr_bolt_swap($1, 0)', [U]);
    const n = async (id) => Number(await one(db, 'select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [U, id]));
    return { arrows: await n('rune_arrows'), bolts: await n('rune_bolts') };
  });
  return out;
}
export function keepRed(x) {
  return Object.entries(x).filter(([name, r]) => (name === 'practice' ? r.bolts !== 2000 || r.arrows : r.arrows !== 2000 || r.bolts))
    .map(([name, r]) => `CB-KEEP ${name}: 2,000 Rune Arrows in the bag became ${r.arrows} arrows and ${r.bolts} bolts, want ${name === 'practice' ? 'bolts: its only bow is the Practice Bow' : 'them kept: it has a bow for them'}`);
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
  const fire = await fireReading(db, M), swap = await swapReading(db, M), moves = await movesReading(db, M), today = await underToday(M, () => movesReading(db, M)), again = await againReading(db, M), equip = await equipReading(db, M), keep = await keepReading(db, M);
  const red = [...rowsRed(), ...fireRed(fire), ...swapRed(swap), ...movesRed(moves), ...movesRed(today).map((x) => x + ' (the engine before the rule)'), ...againRed(again), ...equipRed(equip), ...keepRed(keep), ...armRed(await armReading(db))];
  for (const r of red) console.log('  ✗ ' + r);
  if (!red.length) console.log(`✓ a crossbow fires bolts only: CB-ROWS, CB-FIRE (${fire.bolts.viewed.shot} bolts and ${fire.arrows.viewed.shot} arrows loosed, both paths; none by the wrong weapon), `
    + `CB-SWAP (on at once, 12 min behind too, ${swap.room.viewed.shot} bolts loosed both paths; a full bag and the free rung too), CB-HUNT (${Object.keys(moves).length} ways, under the engine before the rule and after it), CB-AGAIN (${again.total.join(', ')} bolts after three applies), CB-KEEP, CB-EQUIP, CB-ARM`);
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
  want('the bolts wait for the seed horizon, and a hunt that is behind plays its time with nothing to fire', swapRed(await swapReading(db, M, { paths: one1, sql: textSwap(S, "v_at := date_trunc('milliseconds', v_s.settled_to);", 'v_at := public.hr_hunt_lever_at(p_user, p_slot);') })), 'CB-SWAP a hunt 12 min behind');
  want('the landing waits for the next save', swapRed(await swapReading(db, M, { paths: one1, sql: textSwap(S, 'update public.hunt_sessions set settled_to = settled_to where id = v_s.id;', '') })), 'CB-SWAP');
  want('a bow gets its bolts before its crossbow', swapRed(await swapReading(db, M, { paths: one1, sql: textSwap(S, "e.equip_slot = 'weapon')) is distinct from 'crossbow' then\n      v_at", "e.equip_slot = 'weapon')) is distinct from 'crossbow' and false then\n      v_at") })), 'CB-SWAP a bow');
  want('no bolts land beside the worn one', swapRed(await swapReading(db, M, { paths: one1, sql: textSwap(S, '    if v_land > 0 then\n', '    if false then\n') })), 'CB-SWAP');
  want('a full hunt bag is given an eleventh line', swapRed(await swapReading(db, M, { paths: one1, sql: textSwap(S, "'bag_lines'), 0);", "'bag_lines'), 0) + 9;") })), 'CB-SWAP');
  const kp = async (name, arm, from, to) => want(name, keepRed(await keepReading(db, M, { sql: textSwap(S, from, to) })), 'CB-KEEP ' + arm);
  await kp('the Practice Bow keeps arrows no hero will loose', 'practice', "and v.item_id <> 'practice_bow')", ')');
  await kp('a Rare bow is not seen', 'rare', 't.worn_slot is null and', 'false and');
  await kp('a bow in Storage is not seen', 'stored', 'b.user_id = p_user and b.qty > 0 and', 'false and');
  await kp('a bow still in hand is not seen', 'held', "and e.item_id <> 'practice_bow')", 'and false)');
  const mv = async (name, only, from, to) => want(name, movesRed(await movesReading(db, M, { only: [only], sql: textSwap(S, from, to) })), 'CB-HUNT');
  await mv('a used-up arrow line keeps its place in a full hunt bag', 'used_up', 'b.session_id = v_s.id and b.qty_left = 0', 'b.session_id = v_s.id and b.qty_left < 0');
  await mv('one bolt more than its arrows', 'room', 'v_land := v_left - 1;', 'v_land := v_left;');
  await mv('its last arrow leaves it nothing in the hunt bag', 'last', 'qty_loaded = 1, qty_left = 1 where', 'qty_loaded = 1, qty_left = 0 where');
  await mv('arrows on their way in land as an eleventh line', 'coming', 'p.session_id = v_s.id and p.item_id = v_arrow returning', 'p.session_id = v_s.id and false returning');
  const file = readFileSync(FILE, 'utf8').replace(/\r/g, ''), again = async (name, from, to) => want(name, againRed(await againReading(db, M, { file: textSwap(file, from, to) })), 'CB-AGAIN');
  await again('a hero out hunting is paid at every apply', "and l.meta->>'how' = 'made'", "and l.meta->>'how' = 'never'");
  await again('a re-apply undoes a later file', 'if v_md5 is distinct from v_r.before and v_md5', 'if false and v_md5');
  const undo = await sqlSwap(db, 'public.hr_hunt_equip(integer,jsonb,uuid)', 'if public.hr_shot_arm(v_after', 'if false and public.hr_shot_arm(v_after');
  try { want('a bow becomes a crossbow in a hunt', equipRed(await equipReading(db, M)), 'CB-EQUIP'); } finally { await undo(); }
  /* the rule 1956 shipped, right only while a crossbow is one-handed (2620 fills both hands and reads the weapon type) */
  const hands = await sqlSwap(db, 'public.hr_shot_arm(text)', "case w.weapon_type when 'crossbow' then 'crossbow' when 'ranged' then 'bow' when 'bow' then 'bow' end", "case when (select i.two_handed from public.hr_items i where i.item_id = w.item_id) then 'bow' else 'crossbow' end");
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
