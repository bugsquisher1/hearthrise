#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/party-storage-draw.mjs — EACH HERO DRAWS ITS OWN SHARE OF STORAGE, AND ITS TOWN BAR COUNTS EXACTLY THAT
//   (lane/party-storage-draw, 2026-12-10; the 12-11 blind QA, P2; supabase/migrations/1197-party-storage-draw.sql).
//
// THE BUG: Brenna cooked 292 Cooked Shrimp. Every hero's hotbar read "Cooked Shrimp 292" (1195 counted all of Storage). The party's Start
// gave Sol 266, Mab 21 and Brenna, who leads slot 0, none (1127/1132 split Storage by each hero's last-hunt use, and her last hunt ate no
// food); she bought store shrimp under "Out of Cooked Shrimp". A solo start after she put 150 back gave her none too.
//
//   PD-EVEN   the rule (hr_hunt_draw_even) against evenOracle written here: wants that fit under the level are taken whole, the rest share
//             the level, the units left over one each to the lowest slots; never past the stock or a want; a hero that draws its share
//             first leaves every other share as it was
//   PD-QA     ★ THE QA REPRO through the real verbs: Brenna (0, her newest hunt ate nothing), Sol (1, 300 food and 200 drink an hour), Mab
//             (2, 30 food an hour) and Wren (3, no hunt yet), one party, 292 Cooked Shrimp and 292 Turnip Juice in Storage, none in a bag.
//             Each hero's town bar (the view and the Setup read alike) counts evenOracle of the claims (max(its hunt's worth, the fill
//             mark) less its bag), Brenna's above 0; the party Start carries exactly each bar's count, Storage ends at what no bar counted,
//             one bank_withdraw a hero and line; Brenna leading and Sol leading carry the same
//   PD-SOLO   (a) Brenna home, the other three out, 150 back in Storage: her bar counts 150 and her Enter carries 150. (b) three heroes in
//             town, no party, unequal claims (one holds 1,300 in its bag, one a no-food record): each bar counts the oracle's share; one
//             hero's Enter carries exactly its bar and leaves the other two bars as they were; the next one's Enter carries its bar too
//   PD-CARRY  Carry on, the four home again: the card's Storage lines are each hero's bar counts, the press withdraws exactly them and the
//             hunts carry them
//   PD-BOTH   BOTH PATHS, the real settle (play-ground.mjs run): the juice the party Start drew, played by the four as two parties of two
//             Level 3 Mages at The Sewer, the hunt viewed (10 s windows) and closed (10 min windows): every hero drinks its own and buys no
//             Thin Turnip Juice while its share lasts. CONTROL: the QA's start (Brenna 0, Sol 266, Mab 21, Wren 5) makes Brenna buy the store's
//   PD-SHOP   ★ OWN GOODS FIRST (the owner, 2026-12-23; 1670-own-version-first.sql): the same four with bars that name ONLY the Shop's food and
//             drink. Each slot's `own` counts the hero's share of its own version, the Start and Carry on draw exactly that, and (both paths,
//             the shop bar played) each hero drinks its own first and buys Thin Turnip Juice only once it is gone
//
//   node tests/party-storage-draw.mjs            the guard
//   node tests/party-storage-draw.mjs --mutate   planted SQL bodies and readings must each turn their own arm red
// ci-step: in-page-9 | Party storage draw - each hero draws its own even share of Storage and its town bar counts it, both paths
// ci-run: node tests/party-storage-draw.mjs
// ci-run: node tools/mutant-gate.mjs node tests/party-storage-draw.mjs --mutate
// mutant-anchors: supabase/migrations/1197-party-storage-draw.sql supabase/migrations/1670-own-version-first.sql
//   (every mutant patches a live SQL body on a booted replay, never a file, but each anchor is text that file writes into the body)
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { loadPlay } from './hunt-core/fixtures/play-ground.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const A = '00000000-0000-4000-8000-0000011970a1';
const C = '00000000-0000-4000-8000-0000011970c1';
const HUNT = 'millrace_sewer';
const FOOD = 'cooked_shrimp', DRINK = 'turnip_juice';
const SHOP = Object.freeze({ [FOOD]: 'salted_shrimp', [DRINK]: 'thin_turnip_juice' });   // each one's store row, whose slot spends it first
/* a bar that names only the Shop's food and drink, on the starter bar's own rules */
const SHOP_BAR = Object.freeze([['self_hp_pct', 60, FOOD], ['self_mana_pct', 30, DRINK]].map(([metric, value, own]) => Object.freeze({
  action: { type: 'consume', id: SHOP[own] }, conditions: [{ metric, op: 'lt', value }], join: 'and' })));
const NAMES = ['Brenna', 'Sol', 'Mab', 'Wren'];
const MAX_LINE = 100000;
const harness = (m) => Object.assign(new Error(m), { harness: true });
const one = async (db, q, v = []) => Object.values((await db.query(q, v)).rows[0] || {})[0];
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** THE EVEN SPLIT'S ORACLE (1197's rule, written again here): `wants` { slot: n }, `stock` n -> { slot: share } (shares above 0 only).
    The smallest wants that fit under the level are taken whole, the rest share the level, the units left over one each to the lowest
    slots among them. */
export function evenOracle(wants, stock) {
  const rows = Object.entries(wants || {}).map(([s, w]) => ({ s: Number(s), w: Math.floor(Number(w) || 0) })).filter((r) => r.w >= 1)
    .sort((a, b) => a.w - b.w || a.s - b.s);
  let rest = Math.max(0, Math.floor(Number(stock) || 0));
  const out = {};
  let i = 0;
  while (i < rows.length && rows[i].w * (rows.length - i) <= rest) { out[rows[i].s] = rows[i].w; rest -= rows[i].w; i++; }
  if (i < rows.length) {
    const left = rows.slice(i).map((r) => r.s).sort((a, b) => a - b);
    const level = Math.floor(rest / left.length), spare = rest - level * left.length;
    left.forEach((s, j) => { const n = level + (j < spare ? 1 : 0); if (n > 0) out[s] = n; });
  }
  return Object.fromEntries(Object.keys(out).sort((a, b) => a - b).map((k) => [k, out[k]]));
}

/** ONE HERO'S CLAIM'S ORACLE: the first line of its kind wants its hunt's worth (hr_hunt_draw_target over its stamina, tests/storage-first.mjs
    SF1-RULE) but never under the line's fill mark (the consumable lane's most in 10 minutes), less what its bag holds, never a line past
    100,000. */
export const claimOracle = ({ target, fill, held }) => Math.max(0, Math.min(Math.max(Math.max(target, fill) - held, 0), MAX_LINE - held));

/* A probe account with `n` heroes made by the real verb, signed in, idle, no Storage, none of the two items in a bag. */
async function account(db, uid, n) {
  await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [uid]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'party-storage-draw') on conflict do nothing`, [uid]);
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  await db.query('update public.hr_hunt_config set enabled = true where id');
  for (let s = 0; s < n; s++) {
    const r = await one(db, 'select public.hr_create_character($1)', [s]);
    if (!r || (r.ok !== true && r.created !== true)) throw harness('hr_create_character refused: ' + JSON.stringify(r));
  }
  await db.query(`update public.player_state set active_kind = 'idle', active_id = null where user_id = $1`, [uid]);
  await db.query('delete from public.account_bank where user_id = $1', [uid]);
  await db.query('delete from public.player_inventory where user_id = $1 and item_id = any($2::text[])', [uid, [FOOD, DRINK]]);
}
const free = (db, uid) => db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
const store = (db, uid, rows) => db.query(`insert into public.account_bank (user_id, item_id, qty, updated_at)
  select $1, k, v::bigint, now() from jsonb_each_text($2::jsonb) x(k, v) where v::bigint > 0
  on conflict (user_id, item_id) do update set qty = excluded.qty`, [uid, JSON.stringify(rows)]);
const storageOf = async (db, uid) => (await one(db, `select coalesce(jsonb_object_agg(item_id, qty), '{}') from public.account_bank where user_id = $1`, [uid])) || {};
const huntBagOf = async (db, uid, slot) => (await one(db, `select coalesce(jsonb_object_agg(b.item_id, b.qty_loaded), '{}') from public.hunt_bag b
  join public.hunt_sessions h on h.id = b.session_id where h.user_id = $1 and h.slot = $2 and h.ended_at is null`, [uid, slot])) || {};
const closeAll = async (db, uid) => {
  await db.query(`select public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null`, [uid]);
  await db.query(`update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = $1 and ended_at is not null`, [uid]);
};
/* Each hero's newest hunt, an hour long, ate `use[slot]` ({ item: n }; null: no hunt at all). */
async function lastHunts(db, uid, use) {
  for (let slot = 0; slot < use.length; slot++) {
    if (!use[slot]) continue;
    await free(db, uid);
    const e = await one(db, `select public.hr_hunt_enter($1, $2, '[]'::jsonb, 0, null, gen_random_uuid())`, [slot, HUNT]);
    if (!e || e.ok !== true) throw harness('hero ' + slot + ' enter refused: ' + JSON.stringify(e));
    const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is null', [uid, slot]);
    await closeAll(db, uid);
    await db.query(`update public.hunt_session_tally set paid_ms = 3600000, bought = '{}', supplies = $2::jsonb where session_id = $1`, [sid, JSON.stringify(use[slot])]);
  }
  await db.query('delete from public.player_inventory where user_id = $1 and item_id = any($2::text[])', [uid, [FOOD, DRINK]]);
}
/* A hero's town bar count of `item` and the Setup read's, by slot: the view's slot that names it, or with `shop` the slot of its store row (`own`). */
async function barOf(db, uid, slot, item, shop = false) {
  const want = shop ? SHOP[item] : item;
  const view = ((await one(db, 'select public.hr_hunt_settings_view($1, $2)->\'slots\'', [uid, slot])) || []).find((s) => s && s.action && s.action.id === want);
  const proj = ((await one(db, 'select public.hr_hunt_preset_project($1, $2, public.hr_hunt_active_set($1, $2))->\'slots\'', [uid, slot])) || [])
    .find((s) => s && s.action && s.action.id === want);
  const n = !view ? null : shop ? (view.own && view.own.item === item && view.count === null ? view.own.count : null) : view.count;
  return { count: n === null ? null : Number(n), same: sameJson(view, proj) };
}
/* The claim's inputs for hero `slot`, as the server holds them: its hunt's worth over its stamina, the fill mark, its bag. */
export async function claimIn(db, uid, slot, item) {
  return {
    target: Number(await one(db, 'select public.hr_hunt_draw_target($1, $2, $3, public.hr_stamina_of($1, $2, now()))', [uid, slot, item])),
    fill: Math.floor(600000 / Number(await one(db, `select ms from public.hr_hunt_lanes where lane = 'consumable' and active`))) + 1,
    held: Number(await one(db, 'select coalesce((select qty from public.player_inventory where user_id = $1 and slot = $2 and item_id = $3), 0)', [uid, slot, item])),
  };
}
/* Every town hero's claim inputs and bar counts for both items. */
async function town(db, uid, slots, shop = false) {
  const out = {};
  for (const item of [FOOD, DRINK]) {
    out[item] = {};
    for (const s of slots) out[item][s] = { ...(await claimIn(db, uid, s, item)), bar: await barOf(db, uid, s, item, shop) };
  }
  return out;
}
/* The four in one party behind the hero that leads (`order`). */
async function gather(db, uid, order) {
  for (const s of order.slice(1)) {
    await free(db, uid);
    const r = await one(db, 'select public.hr_hunt_party_invite_own($1, $2, gen_random_uuid())', [order[0], s]);
    if (!r || r.ok !== true) throw harness('the own invite refused: ' + JSON.stringify(r));
  }
}
/* PD-CARRY's reading: every hero home, 292 of each in Storage, the town bars, the card, the press and the hunts. */
async function carryOn(db, uid, shop) {
  const c = {};
  await closeAll(db, uid);
  await db.query('delete from public.player_inventory where user_id = $1 and item_id = any($2::text[])', [uid, [FOOD, DRINK]]);
  await db.query('delete from public.account_bank where user_id = $1', [uid]);
  await store(db, uid, { [FOOD]: 292, [DRINK]: 292 });
  c.town = await town(db, uid, [0, 1, 2, 3], shop);
  await free(db, uid);
  c.plan = await one(db, 'select public.hr_carry_on_plan_of($1, array[0, 1, 2, 3])', [uid]);
  await free(db, uid);
  c.press = await one(db, 'select public.hr_carry_on(array[0, 1, 2, 3], $1, gen_random_uuid()) - \'envelopes\'', [Number(c.plan.gold)]);
  c.bags = [];
  for (let s = 0; s < 4; s++) c.bags.push(await huntBagOf(db, uid, s));
  c.storage = await storageOf(db, uid);
  return c;
}

/** THE READINGS, each case its own rolled-back transaction. */
export async function readings(db) {
  const out = { even: [], party: [], solo: {}, carry: {}, shop: {} };
  /* PD-EVEN: the server's split of fixed wants */
  for (const [wants, stock] of [
    [{ 0: 301, 1: 3000, 2: 301, 3: 1460 }, 292], [{ 0: 301, 1: 3000, 2: 301, 3: 1460 }, 2000], [{ 0: 50, 1: 96 }, 146],
    [{ 2: 10, 0: 10, 1: 10 }, 5], [{ 0: 1, 3: 5 }, 4], [{ 0: 7, 1: 9 }, 0], [{ 0: 10, 1: 10, 2: 10 }, 2], [{ 0: 2, 1: 10, 2: 10 }, 9],
    [{ 0: 2, 2: 10 }, 5], [{ 3: 400, 1: 1, 0: 399 }, 600], [{}, 50],
  ]) out.even.push({ wants, stock, got: await one(db, 'select public.hr_hunt_draw_even($1::jsonb, $2)', [JSON.stringify(wants), stock]) });

  /* PD-QA: the four, one party, both seat orders */
  for (const lead of [0, 1]) {
    await db.exec('begin');
    try {
      await account(db, A, 4);
      await lastHunts(db, A, [{}, { [FOOD]: 300, [DRINK]: 200 }, { [FOOD]: 30 }, null]);
      const order = lead === 0 ? [0, 1, 2, 3] : [1, 0, 2, 3];
      await gather(db, A, order);
      await store(db, A, { [FOOD]: 292, [DRINK]: 292 });
      const t = await town(db, A, [0, 1, 2, 3]);
      await free(db, A);
      const start = await one(db, 'select public.hr_hunt_party_start($1, $2, gen_random_uuid())', [order[0], HUNT]);
      const seats = (await db.query('select slot from public.hunt_sessions where user_id = $1 and ended_at is null order by seat', [A])).rows.map((x) => x.slot);
      const bags = [];
      for (let s = 0; s < 4; s++) bags.push(await huntBagOf(db, A, s));
      const ledger = (await db.query(`select slot, item_id, qty from public.player_ledger where user_id = $1 and intent = 'bank_withdraw' order by item_id, slot`, [A])).rows
        .map((x) => [x.item_id, x.slot, Number(x.qty)]);
      out.party.push({ lead, seats, town: t, start: start && { ok: start.ok, error: start.error, entered: start.entered }, bags, storage: await storageOf(db, A), ledger });

      /* PD-SOLO (a), once: Brenna home, the other three out, 150 back in Storage, her own Enter */
      if (lead === 0) {
        await db.query(`select public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.slot = 0 and h.ended_at is null`, [A]);
        await db.query('delete from public.player_inventory where user_id = $1 and slot = 0 and item_id = any($2::text[])', [A, [FOOD, DRINK]]);
        await db.query('delete from public.account_bank where user_id = $1', [A]);
        await store(db, A, { [FOOD]: 150 });
        const bar = await barOf(db, A, 0, FOOD);
        await free(db, A);
        await db.query(`update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = 0`, [A]);
        const enter = await one(db, `select public.hr_hunt_enter(0, $1, public.hr_hunt_saved_bag($2, 0), 0, null, gen_random_uuid())`, [HUNT, A]);
        out.solo.a = { bar, enter: enter && enter.ok === true ? true : enter, bag: await huntBagOf(db, A, 0), storage: await storageOf(db, A) };

        /* PD-CARRY: every hero home, 292 of each in Storage: the card, the press and the hunts */
        out.carry = await carryOn(db, A, false);
      }
    } finally { await db.exec('rollback'); }
  }

  /* PD-SHOP: the same four, bars that name only the Shop's food and drink: the party Start, then Carry on */
  await db.exec('begin');
  try {
    await account(db, A, 4);
    await lastHunts(db, A, [{}, { [FOOD]: 300, [DRINK]: 200 }, { [FOOD]: 30 }, null]);
    for (let s = 0; s < 4; s++) {
      await free(db, A);
      const r = await one(db, 'select public.hr_action_set_options($1, 0, $2::jsonb, gen_random_uuid())', [s, JSON.stringify({ slots: SHOP_BAR })]);
      if (!r || r.ok !== true) throw harness('the shop bar was refused: ' + JSON.stringify(r).slice(0, 300));
    }
    await gather(db, A, [0, 1, 2, 3]);
    await store(db, A, { [FOOD]: 292, [DRINK]: 292 });
    const t = await town(db, A, [0, 1, 2, 3], true);
    await free(db, A);
    const start = await one(db, 'select public.hr_hunt_party_start(0, $1, gen_random_uuid())', [HUNT]);
    const bags = [];
    for (let s = 0; s < 4; s++) bags.push(await huntBagOf(db, A, s));
    /* hunting, the slot counts what its hunt holds */
    const out4 = await town(db, A, [0, 1, 2, 3], true);
    out.shop = { town: t, start: start && { ok: start.ok, error: start.error, entered: start.entered }, bags, hunting: out4, storage: await storageOf(db, A), carry: await carryOn(db, A, true) };
  } finally { await db.exec('rollback'); }

  /* PD-SOLO (b): three heroes in town, no party, unequal claims; hero 1 starts, then hero 0 */
  await db.exec('begin');
  try {
    const s = out.solo;
    await account(db, C, 3);
    await lastHunts(db, C, [null, null, { [DRINK]: 1 }]);
    await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 1300)`, [C, FOOD]);
    await store(db, C, { [FOOD]: 1200 });
    s.before = await town(db, C, [0, 1, 2]);
    await free(db, C);
    const e1 = await one(db, `select public.hr_hunt_enter(1, $1, public.hr_hunt_saved_bag($2, 1), 0, null, gen_random_uuid())`, [HUNT, C]);
    s.enter1 = e1 && e1.ok === true ? true : e1;
    s.bag1 = await huntBagOf(db, C, 1);
    s.after = { 0: await barOf(db, C, 0, FOOD), 2: await barOf(db, C, 2, FOOD) };
    await free(db, C);
    const e0 = await one(db, `select public.hr_hunt_enter(0, $1, public.hr_hunt_saved_bag($2, 0), 0, null, gen_random_uuid())`, [HUNT, C]);
    s.enter0 = e0 && e0.ok === true ? true : e0;
    s.bag0 = await huntBagOf(db, C, 0);
    s.storage = await storageOf(db, C);
  } finally { await db.exec('rollback'); }
  return out;
}

/* The oracle's shares for `t` (town(): { item: { slot: { target, fill, held } } }) over `stock` { item: n }, by item and slot. */
const sharesOf = (t, stock) => Object.fromEntries(Object.entries(t).map(([item, heroes]) => [item,
  evenOracle(Object.fromEntries(Object.entries(heroes).map(([s, h]) => [s, claimOracle(h)])), stock[item] || 0)]));

export function evenRed(x) {
  const out = [];
  for (const c of x.even) {
    const want = evenOracle(c.wants, c.stock);
    const got = Object.fromEntries(Object.keys(c.got || {}).sort((a, b) => a - b).map((k) => [k, Number(c.got[k])]));
    if (!sameJson(got, want)) out.push(`PD-EVEN wants ${JSON.stringify(c.wants)} over ${c.stock} split ${JSON.stringify(c.got)}, want ${JSON.stringify(want)}`);
    const sum = Object.values(got).reduce((a, n) => a + n, 0);
    if (sum > c.stock || Object.entries(got).some(([s, n]) => n > c.wants[s])) out.push(`PD-EVEN wants ${JSON.stringify(c.wants)} over ${c.stock}: ${JSON.stringify(got)} past the stock or a want`);
  }
  /* the oracle itself: a hero that draws its share first leaves every other share as it was */
  for (const [wants, stock] of [[{ 0: 2, 1: 10, 2: 10 }, 9], [{ 0: 301, 1: 3000, 2: 301, 3: 1460 }, 2000], [{ 0: 1210, 1: 1460, 2: 301 }, 1200]]) {
    const all = evenOracle(wants, stock);
    for (const s of Object.keys(wants)) {
      const rest = Object.fromEntries(Object.entries(wants).filter(([k]) => k !== s));
      const after = evenOracle(rest, stock - (all[s] || 0));
      for (const k of Object.keys(rest)) if ((after[k] || 0) !== (all[k] || 0)) out.push(`PD-EVEN CONTROL: the oracle moved slot ${k}'s share when ${s} drew first`);
    }
  }
  return out;
}

export function qaRed(x) {
  const out = [];
  if (x.party.length !== 2) return ['PD-QA harness: ' + x.party.length + ' readings'];
  for (const r of x.party) {
    const who = r.lead === 0 ? 'Brenna leading' : 'Sol leading';
    if (!r.start || r.start.ok !== true || r.start.entered !== 4) { out.push(`PD-QA ${who}: the Start answered ${JSON.stringify(r.start)}`); continue; }
    if (r.seats[0] !== r.lead) out.push(`PD-QA harness (${who}): the first seat is hero ${r.seats[0]}`);
    const f = r.town[FOOD];
    /* CONTROLS: Brenna's last hunt ate no food (the bug's zero), Sol's ate ten times Mab's, Wren has none on record */
    if (!(f[0].target === 0 && f[1].target > 2 * f[0].fill && f[2].target > 0 && f[3].target > 0)) out.push(`PD-QA CONTROL (${who}): the hunts' worth read ${JSON.stringify([0, 1, 2, 3].map((s) => f[s].target))}`);
    const shares = sharesOf(r.town, { [FOOD]: 292, [DRINK]: 292 });
    for (const item of [FOOD, DRINK]) {
      for (let s = 0; s < 4; s++) {
        const h = r.town[item][s], share = shares[item][s] || 0;
        if (h.bar.count === null) { out.push(`PD-QA harness (${who}): ${NAMES[s]}'s bar names no ${item}`); continue; }
        if (h.bar.count !== h.held + share) out.push(`PD-QA ${who}: ${NAMES[s]}'s town bar counts ${h.bar.count} ${item}, want her or his share ${share} (292 split evenly, each up to its claim)`);
        if (!h.bar.same) out.push(`PD-QA ${who}: ${NAMES[s]}'s Setup read counts ${item} otherwise than the bar`);
        if (h.bar.count > 0 && !((r.bags[s] || {})[item] > 0)) out.push(`PD-QA ${who}: ${NAMES[s]}'s bar said ${h.bar.count} ${item} and the hunt set out with none`);
        if (((r.bags[s] || {})[item] || 0) !== h.bar.count) out.push(`PD-QA ${who}: ${NAMES[s]}'s hunt carries ${(r.bags[s] || {})[item] || 0} ${item}, the bar said ${h.bar.count}`);
      }
      const left = 292 - Object.values(shares[item]).reduce((a, n) => a + n, 0);
      if ((r.storage[item] || 0) !== left) out.push(`PD-QA ${who}: Storage keeps ${r.storage[item] || 0} ${item}, want ${left}`);
    }
    if (!((shares[FOOD][0] || 0) > 0)) out.push(`PD-QA ${who}: the oracle gives Brenna no food`);
    const wantLed = [DRINK, FOOD].flatMap((item) => [0, 1, 2, 3].filter((s) => (shares[item][s] || 0) > 0).map((s) => [item, s, shares[item][s]]))
      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]));
    if (!sameJson(r.ledger, wantLed)) out.push(`PD-QA ${who}: the journal reads ${JSON.stringify(r.ledger)}, want one bank_withdraw a hero and line ${JSON.stringify(wantLed)}`);
  }
  const carried = (r) => JSON.stringify((r.bags || []).map((b) => [b[FOOD] || 0, b[DRINK] || 0]));
  if (x.party.length === 2 && carried(x.party[0]) !== carried(x.party[1])) out.push(`PD-QA the seat order moved the shares: Brenna leading ${carried(x.party[0])}, Sol leading ${carried(x.party[1])}`);
  return out;
}

export function soloRed(x) {
  const out = [];
  const a = x.solo.a || {};
  if (a.enter !== true) out.push('PD-SOLO harness: Brenna\'s Enter answered ' + JSON.stringify(a.enter));
  else {
    if (!a.bar || a.bar.count !== 150) out.push(`PD-SOLO (a) alone in town Brenna's bar counts ${a.bar && a.bar.count} Cooked Shrimp, want all 150`);
    if ((a.bag[FOOD] || 0) !== 150 || (a.storage[FOOD] || 0) !== 0) out.push(`PD-SOLO (a) her Enter carried ${a.bag[FOOD] || 0} Cooked Shrimp and Storage keeps ${a.storage[FOOD] || 0}, want 150 and 0`);
  }
  const s = x.solo;
  if (s.enter1 !== true || s.enter0 !== true) return out.concat('PD-SOLO harness: the Enters answered ' + JSON.stringify([s.enter1, s.enter0]));
  const f = s.before[FOOD];
  const claims = Object.fromEntries([0, 1, 2].map((k) => [k, claimOracle(f[k])]));
  const share = evenOracle(claims, 1200);
  /* CONTROL: the claims bind unequally, so order could matter: hero 0's bag leaves it a claim under the level (whole), hero 2's no-food
     record claims the fill mark (whole), and Storage runs out on hero 1 (levelled) */
  if (!(f[0].held === 1300 && claims[2] === f[2].fill && share[0] === claims[0] && share[2] === claims[2] && share[1] < claims[1]
        && Object.values(share).reduce((a2, n) => a2 + n, 0) === 1200)) out.push(`PD-SOLO CONTROL: the claims ${JSON.stringify(claims)} share ${JSON.stringify(share)}`);
  for (const k of [0, 1, 2]) {
    if (f[k].bar.count !== f[k].held + (share[k] || 0)) out.push(`PD-SOLO (b) hero ${k}'s town bar counts ${f[k].bar.count}, want its bag ${f[k].held} and its share ${share[k] || 0}`);
  }
  if ((s.bag1[FOOD] || 0) !== f[1].bar.count) out.push(`PD-SOLO (b) hero 1's Enter carried ${s.bag1[FOOD] || 0}, its bar said ${f[1].bar.count}`);
  for (const k of [0, 2]) {
    if (!s.after[k] || s.after[k].count !== f[k].bar.count) out.push(`PD-SOLO (b) hero 1's start moved hero ${k}'s bar from ${f[k].bar.count} to ${s.after[k] && s.after[k].count}`);
  }
  if ((s.bag0[FOOD] || 0) !== f[0].bar.count) out.push(`PD-SOLO (b) hero 0's Enter carried ${s.bag0[FOOD] || 0}, its bar said ${f[0].bar.count}`);
  if ((s.storage[FOOD] || 0) !== 1200 - (share[0] || 0) - (share[1] || 0)) out.push(`PD-SOLO (b) Storage keeps ${s.storage[FOOD] || 0}, want hero 2's ${share[2]}`);
  return out;
}

/* PD-SHOP: every hero's Shop slots count its share of its own version, the Start carries exactly that, the slot counts its hunt's, and Carry on the same. */
export function shopRed(x) {
  const out = [], r = x.shop;
  if (!r.start || r.start.ok !== true || r.start.entered !== 4) return ['PD-SHOP the Start answered ' + JSON.stringify(r.start)];
  const shares = sharesOf(r.town, { [FOOD]: 292, [DRINK]: 292 });
  for (const item of [FOOD, DRINK]) {
    for (let s = 0; s < 4; s++) {
      const h = r.town[item][s], share = shares[item][s] || 0, bag = (r.bags[s] || {})[item] || 0;
      if (h.bar.count !== h.held + share || !(share > 0)) out.push(`PD-SHOP ${NAMES[s]}'s ${SHOP[item]} slot counts ${h.bar.count} ${item}, want the share ${share}`);
      if (!h.bar.same) out.push(`PD-SHOP ${NAMES[s]}'s Setup read counts ${item} otherwise than the bar`);
      if (bag !== h.bar.count) out.push(`PD-SHOP ${NAMES[s]}'s hunt carries ${bag} ${item}, the ${SHOP[item]} slot said ${h.bar.count}`);
      if (r.hunting[item][s].bar.count !== bag || !r.hunting[item][s].bar.same) out.push(`PD-SHOP hunting, ${NAMES[s]}'s ${SHOP[item]} slot counts ${r.hunting[item][s].bar.count}, its hunt holds ${bag} ${item}`);
    }
    const left = 292 - Object.values(shares[item]).reduce((a, n) => a + n, 0);
    if ((r.storage[item] || 0) !== left) out.push(`PD-SHOP Storage keeps ${r.storage[item] || 0} ${item}, want ${left}`);
  }
  return out.concat(carryRed({ carry: r.carry }).map((m) => m.replace('PD-CARRY', 'PD-SHOP Carry on:')));
}

export function carryRed(x) {
  const out = [];
  const c = x.carry;
  if (!c.plan || !c.press) return ['PD-CARRY harness: no reading'];
  const go = (c.plan.heroes || []).filter((h) => h.state === 'go');
  if (go.length !== 4) return [`PD-CARRY harness: the card sends ${go.length} heroes: ${JSON.stringify((c.plan.heroes || []).map((h) => [h.slot, h.state, h.why]))}`];
  const shares = sharesOf(c.town, { [FOOD]: 292, [DRINK]: 292 });
  const lineOf = (h, item) => ((h && h.storage) || []).filter((l) => l.item === item).reduce((n, l) => n + Number(l.qty), 0);
  for (const item of [FOOD, DRINK]) {
    for (let s = 0; s < 4; s++) {
      const bar = c.town[item][s].bar.count, h = (c.plan.heroes || []).find((x2) => x2.slot === s), p = ((c.press.heroes || []).find((x2) => x2.slot === s));
      if (bar !== c.town[item][s].held + (shares[item][s] || 0)) out.push(`PD-CARRY ${NAMES[s]}'s town bar counts ${bar} ${item}, want her or his share ${shares[item][s] || 0}`);
      if (lineOf(h, item) !== bar) out.push(`PD-CARRY the card takes ${lineOf(h, item)} ${item} for ${NAMES[s]}, the bar says ${bar}`);
      if (lineOf(p, item) !== bar) out.push(`PD-CARRY the press took ${lineOf(p, item)} ${item} for ${NAMES[s]}, the bar says ${bar}`);
      if (((c.bags[s] || {})[item] || 0) !== bar) out.push(`PD-CARRY ${NAMES[s]}'s hunt carries ${(c.bags[s] || {})[item] || 0} ${item}, the bar says ${bar}`);
    }
  }
  if (c.press.ok !== true || c.press.went !== 4) out.push('PD-CARRY the press answered ' + JSON.stringify({ ok: c.press.ok, went: c.press.went, error: c.press.error }));
  return out;
}

/** PD-BOTH's reading: the four play the juice the party Start drew (`share`, by slot), by path, as two parties of two Level 3 Mages at the
    Sewer (Brenna and Sol, Mab and Wren: a Mage drinks in a party of two; four Level 3 Mages at the Cellar drink nothing in 20 minutes,
    measured 2026-12-10, so a party of four would prove nothing); the control plays the QA's start (Brenna 0, Sol 266, Mab 21, Wren 5).
    `shop`: the same with the bar that names only the Shop's (PD-SHOP), and a share it runs out of. Juice drunk and bought, per slot. */
export async function playParty(share) {
  const { run } = await loadPlay(ROOT);
  const play = (b, windowMs, bar = []) => {
    const uses = [{}, {}, {}, {}], buys = [{}, {}, {}, {}];
    const add = (to, from) => { for (const [id, n] of Object.entries(from || {})) if (/juice/.test(id)) to[id] = (to[id] || 0) + n; };
    for (const pair of [0, 1]) {
      run(HUNT, 3, ['mage', 'mage'], { spanMs: 20 * 60000, windowMs, secret: '42', bar: () => bar, holdLevel: true,
        bag: (role, seat) => (b[2 * pair + seat] ? { [DRINK]: { loaded: b[2 * pair + seat] } } : {}),
        onWindow: (w, members) => {
          for (const m of w.members || []) {
            const seat = members.findIndex((x) => x.key === m.key);
            if (seat >= 0) { add(uses[2 * pair + seat], m.hunt && m.hunt.uses); add(buys[2 * pair + seat], m.hunt && m.hunt.buys); }
          }
        } });
    }
    return { uses, buys };
  };
  return { share, viewed: play(share, 10000), closed: play(share, 600000), control: play([0, 266, 21, 5], 600000),
    shop: { viewed: play(share, 10000, SHOP_BAR), closed: play(share, 600000, SHOP_BAR), dry: { viewed: play(FEW, 10000, SHOP_BAR), closed: play(FEW, 600000, SHOP_BAR) } } };
}
/* PD-SHOP, played: with the share each hero drinks its own and buys none; with FEW it drinks those, then the thirsty seat of each two (Brenna, Mab)
   buys the Shop's (the second seat may want no more in 20 minutes). */
const FEW = Object.freeze([5, 1, 5, 1]);
export function shopPlayRed(p) {
  const out = [];
  for (const path of ['viewed', 'closed']) {
    for (let seat = 0; seat < 4; seat++) {
      const of = (r) => [r.uses[seat][DRINK] || 0, r.buys[seat][SHOP[DRINK]] || 0];
      const [drank, bought] = of(p.shop[path]), [few, then] = of(p.shop.dry[path]);
      if (!(drank > 0) || bought) out.push(`PD-SHOP the hunt ${path}: over ${p.share[seat]} of its own ${NAMES[seat]} drank ${drank} and bought ${bought} Thin Turnip Juice`);
      if (few !== FEW[seat] || (seat % 2 === 0 && !(then > 0))) out.push(`PD-SHOP the hunt ${path}: over ${FEW[seat]} of its own ${NAMES[seat]} drank ${few} and bought ${then}, want ${FEW[seat]}, then the Shop's`);
    }
  }
  return out;
}
export function bothRed(p) {
  const out = [];
  if (!(p.share.every((n) => n > 0))) out.push(`PD-BOTH the party Start drew ${JSON.stringify(p.share)} Turnip Juice, a hero set out with none`);
  for (const k of ['viewed', 'closed']) {
    for (let seat = 0; seat < 4; seat++) {
      const drank = p[k].uses[seat][DRINK] || 0, bought = p[k].buys[seat].thin_turnip_juice || 0;
      if (!(drank > 0)) out.push(`PD-BOTH the hunt ${k}: ${NAMES[seat]} never drank the ${p.share[seat]} juice the Start drew (${JSON.stringify(p[k])})`);
      if (drank > p.share[seat]) out.push(`PD-BOTH the hunt ${k}: ${NAMES[seat]} drank ${drank} of a share of ${p.share[seat]}`);
      if (bought && drank < p.share[seat]) out.push(`PD-BOTH the hunt ${k}: ${NAMES[seat]} bought ${bought} Thin Turnip Juice with ${p.share[seat] - drank} of the share left`);
    }
  }
  /* CONTROL: the QA's start gave Brenna's and Mab's seats nothing of their own (Brenna 0, Mab 21 runs out): they buy the store's */
  if (!((p.control.buys[0].thin_turnip_juice || 0) > 0) || p.control.uses[0][DRINK]) out.push('PD-BOTH CONTROL: with none of her own Brenna drank ' + JSON.stringify(p.control));
  return out;
}

const sqlSwap = async (db, sig, from, to) => {
  const def = Object.values((await db.query('select replace(pg_get_functiondef($1::regprocedure), chr(13), \'\')', [sig])).rows[0])[0];
  if (def.split(from).length !== 2) throw harness(`mutant anchor held ${def.split(from).length - 1} times in ${sig}`);
  await db.exec(def.replace(from, to));
  return () => db.exec(def);
};
const redsOf = (x) => [...evenRed(x), ...qaRed(x), ...soloRed(x), ...carryRed(x), ...shopRed(x)];
const juiceShare = (x) => [0, 1, 2, 3].map((s) => (((x.party[0] || { bags: [] }).bags[s] || {})[DRINK] || 0));

async function guard() {
  const { db } = await bootReplay({});
  const x = await readings(db);
  const p = await playParty(juiceShare(x));
  const red = [...redsOf(x), ...bothRed(p), ...shopPlayRed(p)];
  for (const r of red) console.error('✗ ' + r);
  if (!red.length) {
    const f = x.party[0].bags.map((b) => b[FOOD] || 0);
    console.log(`✓ party storage draw: PD-EVEN (${x.even.length} cases), PD-QA (292 Cooked Shrimp: ${f.join(', ')}; bars = draws, either seat first), `
      + `PD-SOLO (150 alone; three in town, each start its bar, the others' bars unmoved), PD-CARRY (card = bars = press = hunts), `
      + `PD-BOTH (juice ${p.share.join(', ')}: each drank its own viewed and closed, no store juice), `
      + `PD-SHOP (bars of the Shop's only: ${x.shop.bags.map((b) => b[DRINK] || 0).join(', ')} juice drawn and drunk first, then the Shop's)`);
  }
  return red.length ? 1 : 0;
}

async function mutate() {
  const { db } = await bootReplay({});
  const misses = [];
  const want = (name, red, arm) => { const ok = red.some((r) => r.startsWith(arm)); console.log((ok ? '  ✓ caught: ' : '  ✗ MISSED: ') + name); if (!ok) misses.push(name); };
  const x0 = await readings(db);
  const clean = redsOf(x0);
  if (clean.length) { console.error('HARNESS: the control is red: ' + clean[0]); return 2; }
  const VIEW = 'public.hr_hunt_settings_view(uuid,integer)', PROJ = 'public.hr_hunt_preset_project(uuid,integer,integer)';
  const CLAIM = 'public.hr_hunt_draw_claim(uuid,integer,jsonb,text[])', SHARE = 'public.hr_hunt_draw_share(uuid,integer,jsonb)';
  const EVEN = 'public.hr_hunt_draw_even(jsonb,bigint)', TOP = 'public.hr_hunt_depot_topup(uuid,integer,uuid,jsonb,jsonb)';
  const WANTS = 'public.hr_hunt_draw_wants(uuid,integer,bigint,jsonb)';
  const bank = "coalesce((select ab.qty from public.account_bank ab where ab.user_id = p_user and ab.item_id = v_e->'action'->>'id'), 0)";
  for (const [name, sig, from, to, arm] of [
    ['the town bar counts all of Storage (1195: "Cooked Shrimp 292" on every hero)', VIEW,
      "then coalesce((v_share->>(v_e->'action'->>'id'))::bigint, 0)", 'then ' + bank, 'PD-QA'],
    ['the Setup read counts all of Storage', PROJ, "then coalesce((v_share->>(v_e->'action'->>'id'))::bigint, 0)", 'then ' + bank, 'PD-QA'],
    ['a claim is the last hunt\'s use alone, no fill mark (the QA: Brenna 0)', CLAIM,
      "    v_t := coalesce((public.hr_hunt_restock_need(p_uid, p_slot, null, v_l.item, null)->>'fill')::bigint, 0);\n", '    v_t := 0;\n', 'PD-QA'],
    ['the bag is not counted (a hero holding food claims its whole target again)', CLAIM,
      'v_want := least(greatest(v_t - v_held, 0), c_max - v_held);', 'v_want := least(v_t, c_max - v_held);', 'PD-SOLO'],
    ['Storage first come (each door its whole claim)', SHARE,
      '             (select b.qty from public.account_bank b where b.user_id = p_uid and b.item_id = v_item))->>(p_slot::text))::bigint, 0);',
      '             1000000)->>(p_slot::text))::bigint, 0);', 'PD-QA'],
    ['the share is the hero\'s alone (no other town hero claims)', SHARE, '              where ps.user_id = p_uid and ps.slot <> p_slot\n', '              where false\n', 'PD-QA'],
    ['a hero already out still claims (the town is every hero)', SHARE,
      '                and not exists (select 1 from public.hunt_sessions h where h.user_id = p_uid and h.slot = ps.slot and h.ended_at is null)\n', '', 'PD-QA'],
    ['the units left over go to the higher slots', EVEN, 'select array_agg(x order by x) into v_give', 'select array_agg(x order by x desc) into v_give', 'PD-EVEN'],
    ['a want that fits is levelled, not taken whole', EVEN, 'while v_i <= v_n and v_ws[v_i] * v_cnt <= v_rest loop', 'while false loop', 'PD-EVEN'],
    ['the start tops food up past its share (the QA: Sol 266)', TOP,
      "    continue when exists (select 1 from public.hr_hunt_supplies q where q.item_id = v_r.item_id and q.kind in ('heal', 'mana'));\n", '', 'PD-QA'],
    ['Carry on\'s card takes each hero\'s whole claim (split by want, not evenly)', WANTS,
      '  return public.hr_hunt_draw_share(p_uid, p_slot, null);',
      "  return public.hr_hunt_draw_claim(p_uid, p_slot, null, array(select b.item_id from public.account_bank b where b.user_id = p_uid and b.qty > 0));", 'PD-CARRY'],
    ['a start draws nothing for a bar of the Shop\'s only', CLAIM, 'coalesce(w.partner, ', 'coalesce(null, ', 'PD-SHOP'],
    ['a Shop slot counts none of the hero\'s own', VIEW, "then jsonb_build_object('item', v_twin, 'count', v_n) end", "then jsonb_build_object('item', v_twin, 'count', 0) end", 'PD-SHOP'],
    ['the Setup read counts none of the hero\'s own on a Shop slot', PROJ, "then jsonb_build_object('item', v_twin, 'count', v_n) end", "then jsonb_build_object('item', v_twin, 'count', 0) end", 'PD-SHOP'],
  ]) {
    const back = await sqlSwap(db, sig, from, to);
    try {
      let red;
      try { red = redsOf(await readings(db)); } catch (e) {
        if (e && e.harness) throw e;
        red = [`${arm} refused at the database: ${String(e && e.message || e).split('\n')[0]}`];
      }
      want(name, red, arm);
    } finally { await back(); }
  }
  /* PD-BOTH: the readings planted */
  const p = await playParty(juiceShare(x0));
  const played = [...bothRed(p), ...shopPlayRed(p)];
  if (played.length) { console.error('HARNESS: PD-BOTH control is red: ' + played[0]); return 2; }
  want('the closed hunt runs the QA\'s start (Brenna none)', bothRed({ ...p, closed: p.control }), 'PD-BOTH');
  want('the viewed hunt never drinks', bothRed({ ...p, viewed: { uses: [{}, {}, {}, {}], buys: p.viewed.buys } }), 'PD-BOTH');
  want('the Start drew Brenna nothing', bothRed({ ...p, share: [0, ...p.share.slice(1)] }), 'PD-BOTH');
  want('a Shop bar buys over its own juice, viewed', shopPlayRed({ ...p, shop: { ...p.shop, viewed: p.control } }), 'PD-SHOP');
  want('a Shop bar buys over its own juice, closed', shopPlayRed({ ...p, shop: { ...p.shop, closed: p.control } }), 'PD-SHOP');
  want('a Shop bar out of its own juice buys nothing', shopPlayRed({ ...p, shop: { ...p.shop, dry: { ...p.shop.dry, closed: p.shop.closed } } }), 'PD-SHOP');
  want('the control drinks juice it was never given', bothRed({ ...p, control: p.viewed }), 'PD-BOTH');
  console.log(misses.length ? misses.length + ' MISSED' : 'every mutant caught');
  return misses.length ? 1 : 0;
}

if (isMain(import.meta.url)) {
  let code;
  try { code = process.argv.includes('--mutate') ? await mutate() : await guard(); } catch (e) {
    console.error((e && e.harness ? 'HARNESS: ' : '') + (e && e.stack || e));
    code = 2;
  }
  try { await closeReplays(); } catch (e) { console.error(String(e && e.message || e)); code = code || 2; }
  process.exit(code);
}
