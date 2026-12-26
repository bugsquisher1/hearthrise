#!/usr/bin/env node
// tests/hearth-molds-db.mjs — THE HEARTH MOLD ON THE REPLAYED CHAIN: FOUND ON BOTH PATHS, FILLED, FORGED, AND THE THIRD TRAIT EVERYWHERE
//   (2672-hearth-molds.sql, 2670's catalogue, docs/design/hearthforged.md; claude/project-thread-lzs1uo, 2026-12-24; CLAUDE.md §1, §4 both paths, §6).
//
//   node tests/hearth-molds-db.mjs            the guard
//   node tests/hearth-molds-db.mjs --mutate   the proof: each planted SQL or edge defect turns its case red
//   --case=<name> one case (dark, found, parts, forging, trade); --mutant=<part of a name> those mutants only
//
// THE MEASURE: the replayed chain (PGlite), every press as the CLIENT ROLE; the hunt is the shipped world tick (browser closed, the `fire` door) and the viewed
// hello (`viewed`) through tools/settle-cost.mjs, the real engine, on an edge whose mold hours are planted short (as trait-pieces-db.mjs plants a Rare's).
//   HM-1 DARK, as the chain ends: the switch is off, the read says so and hands no pity, the edge proposes no `mold`, a commit that carries one is refused molds_dark,
//        and the hunt finds none.
//   HM-2 FOUND, BOTH PATHS: the closed and the viewed hunt store the SAME molds for the same seats (step, depth, kill, instant) and the same pity; no window is
//        refused; each has one recipe of its ground; one journal row and one rare_drop event each; no kill made a mold and a Rare for one hero; the Rares are the ones
//        the same hunt finds with the switch off (the mold's dice are its own).
//   HM-3 PARTS: the core's partsToAdd fills a mold in two presses and the server's piles are what it said; Storage pays after the bag; a wrong part, one too many,
//        more than is held, another account's mold and a key pressed twice move nothing; the parts come back whole; a mold with parts can't be sold, listed or given.
//   HM-4 FORGING: the fee is the core's forgeFee; a Rare becomes a Very Rare, that one Hearthforged; the item is held between the presses and every verb refuses it;
//        two Traits of its slot are offered, neither held, neither barred beside one it has; the pick lands at the best rank; every refusal moves nothing.
//   HM-5 THE THIRD TRAIT: worn, all three play; each rerolls alone; Carry Over moves all three and keeps the maker; it is listed, found by the Market's filter, bought
//        and still names its maker; sold to the store and bought back it is itself; broken down it gives the parts of all three. An empty mold is listed with its
//        recipe, bought, filled by its buyer; bought back from the store it keeps its recipe.
//
// mutant-anchors: supabase/migrations/2672-hearth-molds.sql src/core/hunt-rewards.js
// ci-step: db-replay-17 | Hearth Molds - found on both paths, filled, forged, and the third Trait everywhere (2670, 2672)
// ci-run: node tools/gen-hearth-molds.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-hearth-molds.mjs --selftest
// ci-run: node tests/hearth-molds-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hearth-molds-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { plant as edgeWith } from './hunt-core/fixtures/h1.js';
import { pityStep } from '../tools/gen-hearth-molds.mjs';
import { MOLD } from '../src/data/hearth-molds.js';
import { moldParts, partsToAdd, forgeFee } from '../src/core/hearth-mold.js';
import { wornTraitsOf } from '../src/core/hunt/trait-rules.js';
import { rerollFee } from '../src/core/group-sinks.js';
import * as DR from '../src/core/drop-rate.js';
import * as DH from '../src/data/drop-hours.js';
import * as PARTY from '../src/data/party.js';
import { FLAME } from '../src/data/inner-flame.js';
import { DANGER_GROUNDS } from '../src/data/danger.js';
import { HUNT_GROUNDS, OPEN_GROUNDS } from '../src/data/hunt-grounds.js';

const MUSTER = 'muster_barrows', ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0), WINDOWS = 4, HOURS = 0.02;
const GEAR = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });
const STEP = pityStep({ MOLD: { ...MOLD, everyHours: HOURS }, dh: DH, dr: DR, party: PARTY, FLAME, DANGER: DANGER_GROUNDS }, HUNT_GROUNDS[MUSTER]);
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const brief = (x) => String(JSON.stringify(x)).slice(0, 240);
const as = (role) => async (db, uid, sql, params) => {
  const was = await one(db, "select coalesce(current_setting('request.jwt.claim.sub', true), '')");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [role === 'authenticated' ? uid : '']);
  await db.exec('set role ' + role);
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [was]); }
};
const client = as('authenticated'), engine = as('hr_engine');
const fill = (db, u, m, items, key = idem()) => client(db, u, 'select public.hr_mold_fill(0, $1::uuid, $2::jsonb, $3::uuid)', [m, JSON.stringify(items), key]);
const empty = (db, u, m, key = idem()) => client(db, u, 'select public.hr_mold_empty(0, $1::uuid, $2::uuid)', [m, key]);
const forge = (db, u, m, p, fee, key = idem()) => client(db, u, 'select public.hr_forge(0, $1::uuid, $2::uuid, $3::bigint, $4::uuid)', [m, p, fee, key]);
const pick = (db, u, p, trait, key = idem()) => client(db, u, 'select public.hr_forge_pick(0, $1::uuid, $2, $3::uuid)', [p, trait, key]);
const list = (db, u, p, ask) => engine(db, u, 'select public.hr_market_piece_list($1::uuid, 0, $2::uuid, $3::uuid, $4::bigint)', [u, idem(), p, ask]);
const buy = (db, u, l, max) => engine(db, u, 'select public.hr_market_piece_buy($1::uuid, 0, $2::uuid, $3::uuid, $4::bigint)', [u, idem(), l, max]);

/* ── THE HUNT ── */
const fixture = (lit) => async ({ db, uids, asUser, one: q, idem: id }) => {
  for (const uid of uids) await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, 20) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, MUSTER]);
  await asUser(uids[0]);
  const r = await q(db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['steady', id()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: the stance was refused: ' + brief(r));
  if (!lit) return;
  await db.query("update public.hr_flags set enabled = true where key = 'hearth_molds'");
  await db.query('update public.hr_mold_grounds set pity_step = $2 where hunt_id = $1', [MUSTER, STEP]);
};
async function door(boot, which, lit, edgeRoot) {
  const { db } = await boot();
  const run = await prepare({ heroes: 4, windows: WINDOWS, hunt: MUSTER, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: GEAR, edgeRoot, beforeEnter: fixture(lit) });
  await run.warm();
  for (let w = 2; w <= WINDOWS + 1; w++) await run.step(w);
  return { db, users: run.users, refusals: Number(await one(db, 'select refusals from public.hunt_instances where hunt_id = $1', [MUSTER])) };
}
const foundRows = async (db, rarity) => (await db.query(`select s.seat, p.step, p.depth, p.kill_unit, p.at_ms::text as at, ${rarity === 'mold' ? "''" : 'p.base || p.traits::text'} as what
   from public.trait_pieces p join public.hunt_sessions s on s.id = p.session_id where (p.rarity = 'mold') = $1 order by 1, 5, 4`, [rarity === 'mold'])).rows;
const fast = (more = []) => edgeWith([['src/data/hearth-molds.js', 'everyHours: 90,', 'everyHours: ' + HOURS + ','],
  /* Rares as often, so a kill that would make both is met */
  ['src/data/drop-hours.js', 'rare: Object.freeze({ everyHours: 8, valueHours: 20, band', 'rare: Object.freeze({ everyHours: 0.02, valueHours: 20, band'], ...more], ['supabase/functions/hr-accrue']);
const rareStep = async (db) => db.query('update public.hr_piece_grounds set pity_step_rare = pity_step_rare * 400 where hunt_id = $1', [MUSTER]);
const withRares = (boot) => async () => { const b = await boot(); await rareStep(b.db); return b; };

async function dark(boot, more = []) {
  const problems = [], edge = fast(more);
  try {
    const r = await door(withRares(boot), 'fire', false, edge.root);
    if (await one(r.db, "select enabled from public.hr_flags where key = 'hearth_molds'") !== false) problems.push('HM-1 the chain ends with the switch on');
    if (r.refusals) problems.push('HM-1 ' + r.refusals + ' window(s) refused');
    if ((await foundRows(r.db, 'mold')).length || await one(r.db, "select count(*)::int from public.hero_pity where rarity = 'mold'")) problems.push('HM-1 a dark hunt found a mold or owed one');
    const read = await one(r.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [r.users[0]]);
    if (!read || !read.instance || read.instance.hearth_molds !== false || read.members.some((m) => m.mold !== null)) problems.push('HM-1 the dark read hands ' + brief(read && read.members && read.members[0].mold));
    const { HARNESS } = await import('./hunt-sessions-settle.mjs'), M = await HARNESS.loadEdge(HARNESS.ROOT);
    const exec = async (text, params) => { await r.db.exec('set role hr_engine'); try { return (await r.db.query(text, params)).rows; } finally { await r.db.exec('reset role'); } };
    const plan = await M.HS.readHuntSettle({ exec, user: r.users[0], slot: 0, atMs: Number(await one(r.db, 'select floor(extract(epoch from now()) * 1000)::bigint')) }, 'tick');
    const p = plan.answer ? null : await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
    if (!p || !p.commit) return [...problems, 'HM-1 HARNESS: no window to propose'];
    if (p.commit.members.some((m) => 'mold' in m)) problems.push('HM-1 the edge proposed a mold on a dark read');
    const res = await M.HS.commitHuntSettle(exec, { ...p.commit, project: null, members: p.commit.members.map((m, i) => (i ? m : { ...m, mold: { found: [], pity: 0 } })) });
    if (!res || res.error !== 'molds_dark') problems.push('HM-1 a dark commit carrying a mold answered ' + brief(res));
  } catch (e) {
    if (/HARNESS|plant:/.test(String(e && e.message))) throw e;
    problems.push('HM-1 the hunt could not be saved: ' + String(e && e.message).slice(0, 160));
  } finally { edge.done(); }
  return problems;
}

async function found(boot, more = []) {
  const problems = [], edge = fast(more);
  try {
    const [closed, viewed, off] = [await door(withRares(boot), 'fire', true, edge.root), await door(withRares(boot), 'viewed', true, edge.root), await door(withRares(boot), 'fire', false, edge.root)];
    for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) if (r.refusals) problems.push('HM-2 ' + name + ': ' + r.refusals + ' window(s) refused: ' + brief((await r.db.query("select code, meta from public.player_rejections order by at desc limit 1").catch(() => ({ rows: [] }))).rows));
    const a = await foundRows(closed.db, 'mold'), b = await foundRows(viewed.db, 'mold'), rares = await foundRows(closed.db, 'rare');
    if (a.length < 3 || new Set(a.map((x) => x.seat)).size < 2) problems.push('HM-2 CONTROL: ' + a.length + ' molds on the planted hours');
    if (JSON.stringify(a) !== JSON.stringify(b)) problems.push('HM-2 the doors stored different molds: ' + brief(a) + ' / ' + brief(b));
    if (JSON.stringify(rares) !== JSON.stringify(await foundRows(off.db, 'rare'))) problems.push('HM-2 the Rares moved with the mold\'s switch');
    if (rares.length < 3) problems.push('HM-2 CONTROL: ' + rares.length + ' Rares beside the molds');
    /* A GROUND THE SERVER LANDS NO MOLD ON: the switch is on, the read says no, so the engine rolls none and the hunt is saved */
    const shut = await door(async () => { const x = await withRares(boot)(); await x.db.query('delete from public.hr_mold_grounds where hunt_id = $1', [MUSTER]); return x; }, 'fire', true, edge.root)
      .catch((e) => { throw /HARNESS|plant:/.test(String(e && e.message)) ? e : Object.assign(new Error(String(e && e.message)), { shut: true }); });
    if (shut.refusals || (await foundRows(shut.db, 'mold')).length || JSON.stringify(await foundRows(shut.db, 'rare')) !== JSON.stringify(rares)) problems.push('HM-2 a ground with no mold row: ' + shut.refusals + ' window(s) refused, ' + (await foundRows(shut.db, 'mold')).length + ' molds');
    const told = (await closed.db.query("select g.hunt_id, public.hr_mold_drops_on(g.hunt_id) as on from public.hr_hunt_grounds g")).rows.filter((x) => x.on).map((x) => x.hunt_id);
    if (told.length < 20 || ['krells_hall', 'the_burning_tower', 'carters_rest', 'hobbs_fell', 'the_saltings', 'wyvern_roost', 'ox_road', 'unmarked_bone_wing', 'unmarked_flooded_wing'].some((x) => told.includes(x) && !Object.hasOwn(OPEN_GROUNDS, x)))
      problems.push('HM-2 the engine is told to roll on ' + brief(told));
    const pity = (d) => d.query("select user_id::text, misses::text from public.hero_pity where rarity = 'mold' order by 1").then((x) => JSON.stringify(x.rows.map((y) => y.misses)));
    if (await pity(closed.db) !== await pity(viewed.db)) problems.push('HM-2 the doors stored different pity');
    const bad = await closed.db.query(`select p.id, m.* from public.trait_pieces p left join public.hearth_molds m on m.piece_id = p.id left join public.hr_mold_parts n on n.item_id = m.named
      where p.rarity = 'mold' and (m.piece_id is null or m.main = m.second or not n.named or n.hunt_id = p.hunt_id or p.item_level <> 60
        or not exists (select 1 from public.hr_mold_parts x where x.hunt_id = p.hunt_id and x.type = m.main)
        or (select count(*) from public.player_ledger l where l.intent = 'mold_found' and l.meta->>'piece' = p.id::text) <> 1
        or (select count(*) from public.hunt_session_events e where e.type = 'rare_drop' and e.data->>'piece' = p.id::text) <> 1
        or not exists (select 1 from public.hr_world_notices w join public.chat_messages c on c.id = w.message_id where w.item_id = 'hearth_mold' and c.body = 'found a Hearth Mold in [[hunt:muster_barrows]].'))`);
    if (bad.rows.length) problems.push('HM-2 a mold breaks its recipe, journal, event or line: ' + brief(bad.rows[0]));
  } catch (e) {
    if (/HARNESS|plant:/.test(String(e && e.message))) throw e;
    problems.push((e && e.shut ? 'HM-2 a ground with no mold row: ' : 'HM-2 ') + 'the hunt could not be saved: ' + String(e && e.message).slice(0, 160));
  } finally { edge.done(); }
  return problems;
}

/* ── THE PRESSES ── */
let kill = 1000;
async function heroes(boot) {
  const { db } = await boot(), H = (await import('./hunt-sessions-settle.mjs')).HARNESS, M = await H.loadEdge(H.ROOT), [a, b] = H.UIDS;
  await db.query('begin');
  for (const uid of [a, b]) await H.character(db, M, uid, { level: 60, gold: 20000000 });
  await db.query('commit');
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'hearth_molds', 'trait_reroll', 'carry_over', 'piece_break')");
  await db.query('update public.hr_market_config set enabled = true');
  return { db, a, b };
}
const piece = (db, uid, o = {}) => one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, escrow, unopened)
    values ($1, 0, $2, $3, $4, $5, $6::jsonb, $7, 600, 3, gen_random_uuid(), $8, $9, $10, $11) returning id`,
  [uid, o.base || 'steel_platebody', o.slot || 'body', o.il ?? 60, o.rarity || 'rare', JSON.stringify(o.traits || [{ id: 'first_rank', rank: 2 }]), MUSTER, ++kill, Date.now(), o.escrow || null, !!o.unopened]);
/* a mold as hr_mold_land leaves one (HM-2 lands them through the settle): band 1 fits to item Level 79 */
async function mold(db, uid, o = {}) {
  const id = await piece(db, uid, { base: 'hearth_mold', slot: 'mold', rarity: 'mold', traits: [], unopened: o.unopened });
  await db.query('insert into public.hearth_molds (piece_id, band, main, second, named, parts) values ($1, $2, $3, $4, $5, $6::jsonb)', [id, o.band ?? 1, 'raider', 'beast', o.named || NAMED, JSON.stringify(o.parts || {})]);
  return id;
}
const PARTS = moldParts(), NAMED = PARTS.find((p) => p.named && p.band === 1 && p.type === 'raider').item;
const of = (type, band, not = NAMED) => PARTS.filter((p) => p.type === type && p.band === band && p.item !== not).map((p) => p.item);
const FULL = () => ({ [of('raider', 0)[0]]: 1150, [of('beast', 0)[0]]: 750, [NAMED]: 100 });
const row = (env, id) => ((env && env.pieces && env.pieces.pieces) || []).find((x) => x.id === id);
const view = async (db, uid, id) => row(await one(db, 'select public.hr_state_of($1::uuid, 0)', [uid]), id);
const purse = async (db, uid) => Number(await one(db, 'select public.hr_purse_of($1)', [uid]));
const held = async (db, uid) => Object.fromEntries((await db.query(`select item_id, sum(qty)::int as n from (select item_id, qty from public.player_inventory where user_id = $1 and slot = 0
    union all select item_id, qty from public.account_bank where user_id = $1) x group by 1`, [uid])).rows.map((x) => [x.item_id, x.n]));
const bank = async (db, uid, items) => { for (const [id, n] of Object.entries(items)) await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3) on conflict (user_id, item_id) do update set qty = public.account_bank.qty + excluded.qty', [uid, id, n]); };
const snap = async (db, uid) => JSON.stringify([await purse(db, uid), await held(db, uid), (await db.query('select id, rarity, traits, escrow from public.trait_pieces order by id')).rows,
  (await db.query('select piece_id, parts from public.hearth_molds order by 1')).rows, (await db.query('select piece_id, offer from public.hearth_forgings order by 1')).rows, await one(db, 'select count(*)::int from public.player_ledger where user_id = $1', [uid])]);
async function refused(db, uid, problems, tag, cases) {
  for (const [want, press] of cases) {
    const s = await snap(db, uid), r = await press();
    if (!r || r.ok !== false || r.error !== want) problems.push(tag + ' ' + want + ' answered ' + brief(r && (r.error || r)));
    if (await snap(db, uid) !== s) problems.push(tag + ' ' + want + ' moved something');
  }
}

async function parts(boot) {
  const problems = [], { db, a, b } = await heroes(boot), m = await mold(db, a);
  const [r0, r1, b0] = [of('raider', 0)[0], of('raider', 1)[0], of('beast', 0)[0]];
  await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 30)', [a, r0]);
  await bank(db, a, { [r0]: 170, [r1]: 300, [b0]: 200, [NAMED]: 700 });
  const v0 = (await view(db, a, m)).mold;
  if (!v0 || v0.top !== 79 || JSON.stringify(v0.piles.map((p) => [p.kind, p.what, p.have, p.need])) !== JSON.stringify([['main', 'raider', 0, 1150], ['second', 'beast', 0, 750], ['named', NAMED, 0, 100]])) return ['HM-3 the section reads ' + brief(v0)];
  const add = partsToAdd(v0, await held(db, a)), key = idem(), r = await fill(db, a, m, add.items, key);
  if (!r || r.ok !== true) return ['HM-3 the first press answered ' + brief(r)];
  /* the named part fills its own pile, then the 600 left count double as raider parts: 575 of them fill it */
  if (JSON.stringify(add.items) !== JSON.stringify({ [NAMED]: 675, [b0]: 200 })) problems.push('HM-3 the core offers ' + brief(add.items));
  if (JSON.stringify(row(r, m).mold.piles.map((p) => p.have)) !== '[1150,200,100]') problems.push('HM-3 the piles read ' + brief(row(r, m).mold.piles));
  if ((await held(db, a))[NAMED] !== 25 || (await held(db, a))[b0]) problems.push('HM-3 the parts left are ' + brief(await held(db, a)));
  const s = await snap(db, a), again = await fill(db, a, m, add.items, key);
  if (!again || again.replayed !== true || await snap(db, a) !== s) problems.push('HM-3 a replayed key answered ' + brief(again && again.replayed));
  await bank(db, a, { [b0]: 600, wolf_pelt: 50 });
  const theirs = await mold(db, b), shut = await mold(db, a, { unopened: true });
  const other = PARTS.find((p) => p.type === 'plant').item;
  await bank(db, a, { [other]: 5 });
  await refused(db, a, problems, 'HM-3', [
    ['too_many', () => fill(db, a, m, { [b0]: 551 })], ['too_many', () => fill(db, a, m, { [r0]: 1 })], ['wrong_part', () => fill(db, a, m, { [other]: 5 })],
    ['wrong_part', () => fill(db, a, m, { wolf_pelt: 5 })], ['bad_parts', () => fill(db, a, m, { [b0]: 0 })], ['bad_parts', () => fill(db, a, m, { [b0]: -5 })], ['bad_parts', () => fill(db, a, m, { [b0]: 1.5 })],
    ['bad_parts', () => fill(db, a, m, {})], ['unknown_mold', () => fill(db, a, theirs, { [b0]: 5 })], ['unknown_mold', () => fill(db, a, null, { [b0]: 5 })], ['unknown_mold', () => empty(db, a, null)], ['piece_sealed', () => fill(db, a, shut, { [b0]: 5 })], ['unknown_mold', () => empty(db, a, theirs)],
    ['mold_holds_parts', () => client(db, a, 'select public.hr_piece_sell(0, $1::uuid, 1, $2::uuid)', [m, idem()])], ['mold_empty', async () => { const x = await mold(db, a); const out = await empty(db, a, x); await db.query('delete from public.hearth_molds where piece_id = $1', [x]); await db.query('delete from public.trait_pieces where id = $1', [x]); return out; }],
  ]);
  /* (these two journal the refusal: nothing but the count moves) */
  const l = await list(db, a, m, 15000);
  if (!l || l.error !== 'mold_holds_parts' || (await one(db, 'select escrow from public.trait_pieces where id = $1', [m]))) problems.push('HM-3 a mold with parts was listed: ' + brief(l));
  await db.query("insert into public.trait_piece_seats (piece_id, user_id, to_user, to_slot, until_at, base, item_level) values ($1, $2, $3, 0, now() + interval '1 hour', 'hearth_mold', 60)", [m, a, b]);
  await db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid)) on conflict do nothing', [a, b]);
  const give = () => client(db, a, 'select public.hr_piece_give(0, $1::uuid, $2::uuid, 0, $3::uuid)', [m, b, idem()]);
  const g0 = await give();
  if (!g0 || g0.error !== 'mold_holds_parts') problems.push('HM-3 a mold with parts was given: ' + brief(g0));
  /* back out, whole; the bag then holds what the mold did */
  const before = await held(db, a), out = await empty(db, a, m), after = await held(db, a);
  if (!out || out.ok !== true || after[NAMED] !== (before[NAMED] || 0) + 675 || after[b0] !== before[b0] + 200 || brief(row(out, m).mold.parts) !== '{}') problems.push('HM-3 the parts came back as ' + brief(after));
  const g1 = await give();
  if (!g1 || g1.ok !== true || !(await view(db, b, m)).mold) problems.push('HM-3 an empty mold was not given: ' + brief(g1 && g1.error));
  const f2 = await one(db, "select enabled from public.hr_flags where key = 'hearth_molds'");
  await db.query("update public.hr_flags set enabled = false where key = 'hearth_molds'");
  const x = await mold(db, a, { parts: { [b0]: 3 } });
  await refused(db, a, problems, 'HM-3', [['not_open', () => fill(db, a, x, { [b0]: 5 })]]);
  if ((await empty(db, a, x)).ok !== true) problems.push('HM-3 the switch off holds the parts');
  await db.query("update public.hr_flags set enabled = $1 where key = 'hearth_molds'", [f2]);
  return problems;
}

async function forging(boot) {
  const problems = [], { db, a, b } = await heroes(boot), m = await mold(db, a, { parts: FULL() }), p = await piece(db, a);
  const fee = forgeFee({ itemLevel: 60, rarity: 'rare', traits: [{ rank: 2 }] }), g0 = await purse(db, a);
  if ((await view(db, a, p)).forge_fee !== fee || !(fee > 0)) return ['HM-4 the section\'s fee is ' + (await view(db, a, p)).forge_fee + ', the core\'s ' + fee];
  const low = await mold(db, a, { band: 0, named: PARTS.find((x) => x.named && x.band === 0).item, parts: {} }), thin = await mold(db, a, { parts: { ...FULL(), [NAMED]: 99 } });
  await db.query('update public.hearth_molds set parts = $2::jsonb where piece_id = $1', [low, JSON.stringify({ [of('raider', 0)[0]]: 550, [of('beast', 0)[0]]: 350, [await one(db, 'select named from public.hearth_molds where piece_id = $1', [low])]: 100 })]);
  const [listed, theirs, shut, sig, hf] = [await piece(db, a, { escrow: 'market' }), await piece(db, b), await piece(db, a, { unopened: true }), null, await piece(db, a, { rarity: 'hearthforged', traits: [{ id: 'a', rank: 1 }, { id: 'b', rank: 1 }, { id: 'c', rank: 1 }] })];
  const worn = await piece(db, a);
  await db.query("update public.trait_pieces set worn_slot = 0, worn_equip_slot = 'body', worn_at = now() where id = $1", [worn]);
  void sig;
  await refused(db, a, problems, 'HM-4', [
    ['quote_changed', () => forge(db, a, m, p, fee - 1)], ['bad_quote', () => forge(db, a, m, p, 0)], ['mold_not_full', () => forge(db, a, thin, p, fee)], ['mold_too_low', () => forge(db, a, low, p, fee)],
    ['unknown_piece', () => forge(db, a, m, theirs, fee)], ['unknown_piece', () => forge(db, a, m, m, fee)], ['unknown_mold', () => forge(db, a, p, p, fee)], ['piece_escrowed', () => forge(db, a, m, listed, fee)],
    ['piece_sealed', () => forge(db, a, m, shut, fee)], ['piece_worn', () => forge(db, a, m, worn, fee)], ['no_other_trait', () => forge(db, a, m, hf, fee)], ['no_offer', () => pick(db, a, p, 'first_rank')],
    ['insufficient_gold', async () => { await db.query('begin'); try { await one(db, 'select public.hr_purse_move($1, $2, 0)', [a, -(g0 - fee + 1)]); return await forge(db, a, m, p, fee); } finally { await db.query('rollback'); } }],
  ]);
  const key = idem(), r = await forge(db, a, m, p, fee, key), f = r && row(r, p) && row(r, p).forge;
  if (!r || r.ok !== true || !f || f.offer.length !== 2 || f.rank !== 2) return [...problems, 'HM-4 the paid press answered ' + brief(r && (r.error || row(r, p)))];
  if (await purse(db, a) !== g0 - fee || row(r, m) || row(r, p).rarity !== 'rare' || row(r, p).escrow !== 'forge') problems.push('HM-4 the paid press left ' + brief(row(r, p)));
  const cells = (await db.query("select t.trait_id as id, t.key from public.hr_piece_traits t where t.slot = 'body' and exists (select 1 from public.hr_piece_grounds g where g.hunt_id = t.source)")).rows;
  if (new Set(f.offer).size !== 2 || f.offer.includes('first_rank') || f.offer.some((x) => !cells.some((c) => c.id === x))) problems.push('HM-4 the offer is ' + brief(f.offer));
  const s = await snap(db, a), again = await forge(db, a, m, p, fee, key);
  if (!again || again.replayed !== true || await snap(db, a) !== s) problems.push('HM-4 a replayed forging answered ' + brief(again && again.replayed));
  const verb = (sql, ...args) => () => client(db, a, sql, [p, ...args, idem()]);
  await refused(db, a, problems, 'HM-4 held:', [
    ['piece_escrowed', verb('select public.hr_piece_break(0, $1::uuid, $2::uuid)')], ['piece_escrowed', verb('select public.hr_piece_sell(0, $1::uuid, $2::bigint, $3::uuid)', 5)], ['piece_escrowed', verb('select public.hr_piece_give(0, $1::uuid, $2::uuid, 0, $3::uuid)', b)],
    ['piece_escrowed', verb('select public.hr_piece_wear(0, $1::uuid, null, $2::uuid)')], ['piece_escrowed', verb('select public.hr_trait_reroll(0, $1::uuid, $2::bigint, $3::uuid)', 5)], ['piece_escrowed', verb("select public.hr_carry_over(0, $1::uuid, 'mithril_platebody', $2::bigint, $3::uuid)", 5)],
    ['piece_escrowed', async () => forge(db, a, thin, p, fee).then(async (x) => (x.error === 'mold_not_full' ? forge(db, a, await mold(db, a, { parts: FULL() }).then((id) => id), p, fee) : x)).finally(async () => { await db.query("delete from public.hearth_molds m using public.trait_pieces t where t.id = m.piece_id and t.kill_unit = $1", [kill]); await db.query('delete from public.trait_pieces where kill_unit = $1', [kill]); })],
    ['not_offered', () => pick(db, a, p, 'first_rank')], ['not_offered', () => pick(db, a, p, null)]]);
  /* the pick answers with the switch off */
  await db.query("update public.hr_flags set enabled = false where key = 'hearth_molds'");
  const t1 = await pick(db, a, p, f.offer[1]);
  await db.query("update public.hr_flags set enabled = true where key = 'hearth_molds'");
  if (!t1 || t1.ok !== true || row(t1, p).rarity !== 'very_rare' || JSON.stringify(row(t1, p).traits) !== JSON.stringify([{ id: 'first_rank', rank: 2 }, { id: f.offer[1], rank: 2 }]) || row(t1, p).escrow || row(t1, p).forged_by) return [...problems, 'HM-4 the Rare\'s pick left ' + brief(t1 && (t1.error || row(t1, p)))];
  /* the second climb: Hearthforged */
  const m2 = await mold(db, a, { parts: FULL() }), fee2 = forgeFee({ itemLevel: 60, rarity: 'very_rare', traits: row(t1, p).traits }), r2 = await forge(db, a, m2, p, fee2), f2 = r2 && row(r2, p) && row(r2, p).forge;
  if (!f2 || fee2 !== 2 * fee || f2.offer.some((x) => x === 'first_rank' || x === f.offer[1])) return [...problems, 'HM-4 the second forging answered ' + brief(r2 && (r2.error || row(r2, p)))];
  const t2 = await pick(db, a, p, f2.offer[0]), name = await one(db, 'select public.hr_character_name($1, 0)', [a]);
  if (!t2 || t2.ok !== true || row(t2, p).rarity !== 'hearthforged' || row(t2, p).traits.length !== 3 || row(t2, p).forged_by !== name) return [...problems, 'HM-4 the second pick left ' + brief(t2 && (t2.error || row(t2, p)))];
  await refused(db, a, problems, 'HM-4', [['no_offer', () => pick(db, a, p, f2.offer[1])]]);
  /* WHO FORGED IT, as another account reads it: the name as it is now, none for a hero kept off the lists, none once that hero is gone; the maker always reads its own */
  const signed = async (uid) => (await one(db, 'select public.hr_mold_facts(p) from public.trait_pieces p where p.id = $1', [p])).forged_by ?? null;
  const own = async (uid) => { await db.query('update public.trait_pieces set user_id = $2 where id = $1', [p, uid]); return signed(uid); };
  if (await own(b) !== name) problems.push('HM-4 the maker\'s name reads ' + brief(await own(b)) + ' for its new owner');
  await db.query('update public.player_state set presence_quiet = true where user_id = $1 and slot = 0', [a]);
  if (await own(b) !== null) problems.push('HM-4 the maker is hidden and its item names it: ' + brief(await own(b)));
  if (await own(a) !== name) problems.push('HM-4 the maker is hidden and its own item is unsigned');
  await db.query('update public.player_state set presence_quiet = false where user_id = $1 and slot = 0', [a]);
  await db.query("insert into public.character_names (user_id, slot, name, canonical) values ($1, 0, 'Renamed Smith', 'renamedsmith') on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical", [a]);
  if (await own(b) !== 'Renamed Smith') problems.push('HM-4 the maker\'s name does not follow its rename: ' + brief(await own(b)));
  await db.query('update public.hearth_forgings set slot = 5 where piece_id = $1', [p]);
  if (await own(b) !== null) problems.push('HM-4 the maker is gone and its item names ' + brief(await own(b)));
  await db.query('update public.hearth_forgings set slot = 0 where piece_id = $1', [p]);
  if (await own(a) !== 'Renamed Smith') problems.push('HM-4 CONTROL: the item did not come back');
  const said = (await db.query("select body from public.chat_messages where from_id = $1 and body like 'forged%'", [a])).rows;
  if (said.length !== 1 || said[0].body !== 'forged a Hearthforged [[hearthforged:steel_platebody]] at the Great Hearth.') problems.push('HM-4 the System line is ' + brief(said));
  const led = (await db.query("select kind, gold::int as g, meta->>'reason' as r from public.player_ledger where user_id = $1 and (intent like 'hearth_forge:%' or intent like 'forge_pick:%') order by id", [a])).rows;
  if (JSON.stringify(led) !== JSON.stringify([{ kind: 'shop', g: -fee, r: 'hearth_forge' }, { kind: 'equip', g: 0, r: 'forge_pick' }, { kind: 'shop', g: -fee2, r: 'hearth_forge' }, { kind: 'equip', g: 0, r: 'forge_pick' }])) problems.push('HM-4 the journal holds ' + brief(led));
  /* A REROLL LEFT OPEN BEFORE THE FORGING: still open after, for the Trait it was drawn for; never the Trait the Hearth added, and the added one stays */
  {
    await db.query('delete from public.hr_rate_counters');   // the day's presses so far are this file's, not a player's
    const q = await piece(db, a, { rarity: 'rare' }), cost = async () => (await client(db, a, 'select public.hr_reroll_quote(0, $1::uuid)', [q])), quote = await cost();
    const fee0 = Number(((quote.reroll || quote.quote || quote).traits || [])[0].fee), rr = await client(db, a, 'select public.hr_trait_reroll(0, $1::uuid, $2::bigint, $3::uuid)', [q, fee0, idem()]);
    const open = rr && rr.reroll && rr.reroll.offer;
    if (!open || !open.length) problems.push('HM-4 CONTROL: the reroll answered ' + brief(rr && (rr.error || rr.reroll)));
    else {
      const mq = await mold(db, a, { parts: FULL() }), fr = await forge(db, a, mq, q, forgeFee({ itemLevel: 60, rarity: 'rare', traits: [{ rank: 2 }] }));
      /* the Hearth draws the very Trait the reroll shows */
      await db.query('update public.hearth_forgings set offer = $2::text[] where piece_id = $1', [q, [open[0], open[1] || open[0]]]);
      const held1 = await client(db, a, 'select public.hr_reroll_pick(0, $1::uuid, $2, $3::uuid)', [q, open[0], idem()]);
      if (!fr || fr.ok !== true || held1.error !== 'piece_escrowed') problems.push('HM-4 a held item\'s open reroll answered ' + brief(held1 && (held1.error || held1.ok)));
      const pk = await pick(db, a, q, open[0]), twice = await client(db, a, 'select public.hr_reroll_pick(0, $1::uuid, $2, $3::uuid)', [q, open[0], idem()]);
      const now = async () => one(db, 'select traits from public.trait_pieces where id = $1', [q]);
      if (!pk || pk.ok !== true || twice.error !== 'not_offered' || JSON.stringify(await now()) !== JSON.stringify([{ id: 'first_rank', rank: 2 }, { id: open[0], rank: 2 }])) problems.push('HM-4 the open reroll put the Hearth\'s Trait on twice: ' + brief([twice.error, await now()]));
      const keep = await client(db, a, 'select public.hr_reroll_pick(0, $1::uuid, null, $2::uuid)', [q, idem()]);
      if (!keep || keep.ok !== true || (await now()).length !== 2 || (await now())[1].id !== open[0]) problems.push('HM-4 closing the open reroll left ' + brief([keep && keep.error, await now()]));
    }
  }
  /* THE POOL, every slot: beside any two Traits a Very Rare may hold, what is offered never shares a key or a barred pair with either */
  const wrong = (await db.query(`with t as (select x.* from public.hr_piece_traits x where exists (select 1 from public.hr_piece_grounds g where g.hunt_id = x.source)),
      pairs as (select x.slot, x.trait_id as a, y.trait_id as b from t x join t y on y.slot = x.slot and y.trait_id > x.trait_id and y.key <> x.key cross join public.hr_piece_rules r
                 where r.id and not (x.trait_id || '+' || y.trait_id = any (r.very_rare_banned))),
      offered as (select q.*, o.id as c from pairs q cross join lateral unnest(public.hr_forge_pool(jsonb_populate_record(null::public.trait_pieces, jsonb_build_object('slot', q.slot, 'base', 'steel_sword',
                    'traits', jsonb_build_array(jsonb_build_object('id', q.a, 'rank', 1), jsonb_build_object('id', q.b, 'rank', 1)))))) o(id))
      select count(*)::int as n, count(*) filter (where o.c in (o.a, o.b) or exists (select 1 from t k join t c on c.trait_id = o.c where k.trait_id in (o.a, o.b) and (k.key = c.key or c.slot <> k.slot))
         or exists (select 1 from public.hr_piece_rules r where r.very_rare_banned && array[o.a || '+' || o.c, o.c || '+' || o.a, o.b || '+' || o.c, o.c || '+' || o.b]))::int as bad from offered o`)).rows[0];
  if (!(wrong.n > 100) || wrong.bad) problems.push('HM-4 the pool offers ' + wrong.bad + ' Traits of ' + wrong.n + ' beside one they may not stand with');
  return problems;
}

async function trade(boot) {
  const problems = [], { db, a, b } = await heroes(boot);
  const p = await piece(db, a, { rarity: 'very_rare', traits: [{ id: 'first_rank', rank: 1 }, { id: await second(db, 'first_rank'), rank: 2 }] }), m = await mold(db, a, { parts: FULL() });
  const f = await forge(db, a, m, p, (await view(db, a, p)).forge_fee), done = f && f.ok ? await pick(db, a, p, row(f, p).forge.offer[0]) : f;
  if (!done || done.ok !== true) return ['HM-5 HARNESS: the forging answered ' + brief(done && done.error)];
  const maker = await one(db, 'select public.hr_character_name($1, 0)', [a]), three = row(done, p).traits;
  /* worn: all three play */
  await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'body', 'steel_platebody') on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id", [a]);
  await db.query("update public.trait_pieces set worn_slot = 0, worn_equip_slot = 'body', worn_at = now() where id = $1", [p]);
  const wt = await one(db, 'select public.hr_worn_traits_of($1, 0)', [a]);
  if (JSON.stringify(wt) !== JSON.stringify(three) || (wornTraitsOf(wt) || []).length !== 3) problems.push('HM-5 worn, ' + brief(wt) + ' plays ' + brief(wornTraitsOf(wt)));
  if ((await one(db, 'select public.hr_worn_rarity_of($1, 0)', [a])).body !== 'hearthforged') problems.push('HM-5 the fight reads another rarity');
  await db.query('update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = $1', [p]);
  /* one of the three rerolls alone */
  const fee = rerollFee({ itemLevel: 60, rank: three[2].rank }), rr = await client(db, a, 'select public.hr_trait_reroll(0, $1::uuid, $2::bigint, $3::uuid, $4)', [p, fee, idem(), three[2].id]);
  if (!rr || rr.ok !== true || rr.reroll.traits.length !== 3 || rr.reroll.offer.some((x) => three.some((y) => y.id === x))) return [...problems, 'HM-5 the third Trait\'s reroll answered ' + brief(rr && (rr.error || rr.reroll))];
  const rp = await client(db, a, 'select public.hr_reroll_pick(0, $1::uuid, $2, $3::uuid)', [p, rr.reroll.offer[0], idem()]), now3 = rp && row(rp, p) && row(rp, p).traits;
  if (JSON.stringify(now3) !== JSON.stringify([three[0], three[1], { id: rr.reroll.offer[0], rank: three[2].rank }])) problems.push('HM-5 the rerolled Trait left ' + brief(now3 || rp));
  /* carried over: all three, the maker kept */
  await bank(db, a, { mithril_platebody: 1 });
  for (const x of (await db.query('select item_id from public.hr_carry_parts')).rows) await bank(db, a, { [x.item_id]: 60 });
  const q = await one(db, "select public.hr_carry_target($1, 0, p, 'mithril_platebody') from public.trait_pieces p where p.id = $2", [a, p]);
  const co = await client(db, a, "select public.hr_carry_over(0, $1::uuid, 'mithril_platebody', $2::bigint, $3::uuid)", [p, q.fee, idem()]), cp = co && row(co, p);
  if (!cp || cp.base !== 'mithril_platebody' || cp.traits.length !== 3 || cp.rarity !== 'hearthforged' || cp.forged_by !== maker) return [...problems, 'HM-5 the carry answered ' + brief(co && (co.error || cp)) + ' ' + brief(q)];
  /* listed, filtered, bought, still the maker's */
  const band = (await db.query('select b.floor_ask::int as f from public.trait_pieces p cross join lateral public.hr_market_piece_band(p.rarity, p.item_level, p.traits) b where p.id = $1', [p])).rows[0];
  const l = await list(db, a, p, band.f + 1000), e = await mold(db, a), le = await list(db, a, e, Number(await one(db, "select public.hr_piece_store_bid('mold', 60, 1)")) + 500);
  if (!l || l.ok !== true || !le || le.ok !== true) return [...problems, 'HM-5 the listings answered ' + brief(l && l.error) + ' ' + brief(le && le.error)];
  const seen = async (rarity) => (await engine(db, b, 'select public.hr_market_pieces($1::uuid, 0, null, $2)', [b, rarity])).pieces;
  const [sh, sm] = [await seen('hearthforged'), await seen('mold')];
  if (sh.length !== 1 || sh[0].piece.traits.length !== 3 || JSON.stringify(sh).includes(maker)) problems.push('HM-5 the Market shows ' + brief(sh));
  if (sm.length !== 1 || !sm[0].piece.mold || sm[0].piece.mold.piles.length !== 3) problems.push('HM-5 a listed mold shows ' + brief(sm));
  const bp = await buy(db, b, l.listed.listing_id, band.f + 1000), bm = await buy(db, b, le.listed.listing_id, 1e9);
  if (!bp || bp.ok !== true || !bm || bm.ok !== true) return [...problems, 'HM-5 the purchases answered ' + brief(bp && bp.error) + ' ' + brief(bm && bm.error)];
  const got = await view(db, b, p);
  if (!got || got.forged_by !== maker || got.traits.length !== 3) problems.push('HM-5 the buyer holds ' + brief(got));
  await bank(db, b, { [NAMED]: 5 });
  const bf = await fill(db, b, e, { [NAMED]: 5 });
  if (!bf || bf.ok !== true || row(bf, e).mold.piles[2].have !== 5) problems.push('HM-5 the buyer\'s mold answered ' + brief(bf && bf.error));
  await empty(db, b, e);
  /* to the store and back: the item is itself, the mold keeps its recipe */
  for (const id of [p, e]) {
    const was = await view(db, b, id), sold = await client(db, b, 'select public.hr_piece_sell(0, $1::uuid, $2::bigint, $3::uuid)', [id, was.sell, idem()]);
    const sale = (await client(db, b, 'select public.hr_buyback_view()')).sales.find((x) => x.piece && x.piece.id === id);
    const back = sold && sold.ok && sale ? await client(db, b, 'select public.hr_store_buyback(0, $1::bigint, $2, $3::uuid)', [sale.sale, sale.item, idem()]) : sold, is = await view(db, b, id);
    if (!is || JSON.stringify([is.rarity, is.traits, is.forged_by, is.mold]) !== JSON.stringify([was.rarity, was.traits, was.forged_by, was.mold])) problems.push('HM-5 back from the store: ' + brief(is || (back && back.error)) + ' was ' + brief(was));
  }
  /* broken down: the parts of all three */
  const need = await one(db, 'select public.hr_carry_need(traits) from public.trait_pieces where id = $1', [p]), br = await client(db, b, 'select public.hr_piece_break(0, $1::uuid, $2::uuid)', [p, idem()]);
  const sum = (o) => Object.values(o || {}).reduce((x, y) => x + Number(y), 0);
  if (!br || br.ok !== true || sum(br.broke) !== sum(need) || !(sum(need) >= 9)) problems.push('HM-5 the break gave ' + brief(br && (br.error || br.broke)) + ', the carry needs ' + brief(need));
  return problems;
}
const second = (db, id) => one(db, `select t.trait_id from public.hr_piece_traits t join public.hr_piece_traits k on k.trait_id = $1 cross join public.hr_piece_rules r
  where t.slot = k.slot and t.key <> k.key and exists (select 1 from public.hr_piece_grounds g where g.hunt_id = t.source) and not (r.very_rare_banned && array[k.trait_id || '+' || t.trait_id, t.trait_id || '+' || k.trait_id]) order by 1 limit 1`, [id]);

const F = { fill: 'public.hr_mold_fill(integer,uuid,jsonb,uuid)', empty: 'public.hr_mold_empty(integer,uuid,uuid)', forge: 'public.hr_forge(integer,uuid,uuid,bigint,uuid)', pick: 'public.hr_forge_pick(integer,uuid,text,uuid)',
  land: 'public.hr_mold_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamptz,timestamptz)', room: 'public.hr_mold_room(public.hearth_molds,text)', pool: 'public.hr_forge_pool(public.trait_pieces)', facts: 'public.hr_mold_facts(public.trait_pieces)' };
const MUTANTS = [
  { name: 'the parts are never taken', fn: F.fill, find: 'v_take := public.hr_materials_take(v_uid, p_slot, p_items, true);', repl: "v_take := '{\"ok\": true, \"from\": {}}'::jsonb;", want: /^HM-3 the parts left/, test: parts },
  { name: 'a pile takes past its need', fn: F.fill, find: 'if e.qty > v_room then', repl: 'if false then', want: /^HM-3 too_many/, test: parts },
  { name: 'any part fits', fn: F.fill, find: 'if v_room is null then', repl: 'v_room := coalesce(v_room, 999999); if false then', want: /^HM-3 wrong_part/, test: parts },
  { name: 'the parts come back and stay in', fn: F.empty, find: "update public.hearth_molds set parts = '{}'::jsonb where piece_id = v_p.id;", repl: '', want: /^HM-3 the parts came back/, test: parts },
  { name: 'a forging of a mold not full', fn: F.forge, find: 'where x.have < x.need', repl: 'where false', want: /^HM-4 mold_not_full/, test: forging },
  { name: 'the mold is not spent', fn: F.forge, find: 'delete from public.trait_pieces where id = v_o.id;', repl: '', want: /^HM-4 the paid press left/, test: forging },
  { name: 'the item is not held', fn: F.forge, find: "update public.trait_pieces set escrow = 'forge' where id = v_p.id;", repl: '', want: /^HM-4/, test: forging },
  { name: 'any price is taken', fn: F.forge, find: 'if v_fee <> p_fee then', repl: 'v_fee := p_fee; if false then', want: /^HM-4 quote_changed/, test: forging },
  { name: 'a mold for any Level', fn: F.forge, find: 'if v_p.item_level > v_top then', repl: 'if false then', want: /^HM-4 mold_too_low/, test: forging },
  { name: 'a Trait never offered', fn: F.pick, find: 'not (p_trait = any (v_f.offer))', repl: 'false', want: /^HM-4 held: not_offered/, test: forging },
  { name: 'a Trait beside its own key', fn: F.pool, find: 'or k.key = t.key', repl: '', want: /^HM-4 the pool/, test: forging },
  { name: 'a hidden maker is named', fn: F.facts, find: 'and public.hr_hero_shows_to(p_piece.user_id, v_f.user_id, v_f.slot)', repl: '', want: /^HM-4 the maker is hidden and its item/, test: forging },
  { name: 'the maker is forgotten', fn: F.facts, find: "jsonb_build_object('forged_by', public.hr_character_name(v_f.user_id, v_f.slot))", repl: "'{}'::jsonb", want: /^HM-4 the second pick/, test: forging },
  { name: 'the settle writes no recipe', fn: F.land, find: 'insert into public.hearth_molds (piece_id, band, main, second, named) values (v_id, v_r.band, v_r.main, v_r.second, v_r.named);', repl: '', want: /^HM-2 a mold breaks/, test: found },
  { name: 'the engine is told to roll on any ground', fn: 'public.hr_mold_drops_on(text)', find: 'and exists (', repl: 'and true or exists (', want: /^HM-2 a ground with no mold row/, test: found },
  { name: 'a kill makes a Rare and a mold', edits: [['src/core/hunt-rewards.js', 'if (!had.has(key) && rollMoldFor(', 'if (rollMoldFor(']], want: /^HM-2/, test: found },
  /* two locks: the switch, and a read that says no room. Both picked */
  { name: 'the engine rolls with the switch off', edits: [['supabase/functions/hr-accrue/hunt-settle.js', 'if (!inst || inst.hearth_molds !== true) return null;', 'if (!inst) return null;'],
    ['supabase/functions/hr-accrue/hunt-settle.js', 'full[m.key] = d.room !== true;', 'full[m.key] = false;']], want: /^HM-1/, test: dark },
];

async function main() {
  const arg = (k) => (process.argv.find((x) => x.startsWith(k)) || '').slice(k.length);
  if (process.argv.includes('--mutate')) {
    const all = MUTANTS.filter((m) => m.name.includes(arg('--mutant=')));
    let escaped = 0;
    for (const m of all) {
      const boot = async () => {
        const b = await bootReplay();
        if (!m.fn) return b;
        const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
        if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
        await b.db.exec(def.replace(m.find, () => m.repl));
        return b;
      };
      let got = [];
      try { got = await m.test(boot, m.edits || []); } catch (e) { got = [(/HARNESS|plant:/.test(String(e && e.message)) ? 'HARNESS ' : 'HM threw ') + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got.find((p) => /HARNESS/.test(p))); process.exitCode = 2; return; }
      const hit = got.find((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'hearth-molds-db --mutate: ' + escaped + ' ESCAPED' : 'hearth-molds-db --mutate: ' + all.length + '/' + all.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = [], only = arg('--case=');
  for (const c of [dark, found, parts, forging, trade]) { if (only && only !== c.name) continue; problems.push(...await c(() => bootReplay())); await closeReplays(); }
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'hearth-molds-db: ' + problems.length + ' FAILED' : 'hearth-molds-db: green (dark, found on both paths, filled, forged, and the third Trait worn, rerolled, carried, traded and broken down)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
