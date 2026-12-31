#!/usr/bin/env node
// tests/ground-caches-db.mjs — A GROUND'S CACHE ON THE REPLAYED CHAIN: OPENED, PICKED, OPENED BY PLAN, EVERY REFUSAL (1438-ground-caches.sql,
// lane/hunt-drops-3, 2026-12-20; CLAUDE.md §1, §4, §6).
//
//   node tests/ground-caches-db.mjs            the guard
//   node tests/ground-caches-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//   --case=<name> one case (played, refusals, planned, room, waited, drops, upgrades, steered, keepBest); --mutant=<part of a name> those mutants only
//
// THE MEASURE: the replayed chain (PGlite), every press as the CLIENT ROLE.
//   GC-1 PLAYED: the quote's fee and coin are the core's (src/core/ground-caches.js cacheRowsOf); the paid press takes one cache and the fee,
//        draws `offers` offers of different kinds, each the catalogue's; a replayed key moves nothing and shows the same offer; each kind,
//        picked, pays exactly what it says once (goods into the bag, gold into the purse, one rank 1 Trait piece of the ground); the offer
//        closes; each press journals one row.
//   GC-2 EVERY REFUSAL MOVES NOTHING: pieces_dark (an offer's Trait piece once the switch is off), quote_changed (its fee), bad_quote, bad_idem, bad_intent, unknown_cache, no_cache, offer_open,
//        no_offer (another account's), not_offered, cache_day_cap, insufficient_gold (the draw never shown), not_open, hunt_open.
//   GC-3 THE PLAN: an open plan is a cache's alone (not_a_cache); with none a stack is not opened (no_plan); a planned stack opens what the
//        purse, the day and one press allow, takes a Trait piece if offered, else the plan's first kind, and pays the coin it says.
//   GC-4 THE DROP: every open ground's monsters may drop its own cache (hr_hunt_kill_bounds), and no monster drops another ground's.
//   GC-5 A PICK WORTH MAKING (lane/cache-picks): a hero who wears little at the ground is always offered gear, and it is an upgrade for a
//        hero of the company (hr_cache_upgrade_for); a hero who outwears every row is not (gear then only as often as any kind), and no
//        hero is offered a piece above its Level or over a plain piece of the same item Level.
//
//   GC-7 ONCE EACH (2321-cache-steer-once.sql; a player was offered one pair of gloves in 11 caches of 11): a hero with one slot behind is led to
//        its piece by the first cache and not by the ones after, a bare hero to each upgrade once, and a cache nobody paid for is not counted. With none
//        left, the pieces of the opener's role take turns: none comes again before the others have.
//   GC-6 THE ROOM (2120-cache-room.sql, 2345-caches-to-storage.sql): a planned press opens as many caches as the bag and Storage surely hold. Both at
//        their cap: bag_and_storage_full, nothing moves. Two free spaces in either: two open, and what went to Storage is there and said. A find
//        already held takes no space; one cache alone opens in its own. The day's inflow limit is asked for the most the caches could hold. A pick
//        goes to Storage when the bag is full, and with no room there either the offer stays open.
//   GC-10 ONE BY ONE (3590-cache-own-rate.sql): opening and keeping count on their own rate, 120 a minute, never the hunt's 30; past it nothing moves.
//   GC-9 KEEP BEST (3190-caches-keep-best.sql): a pile opened in one press keeps from each cache the reward the Shop pays the most for, never a Rare. It
//        stops with the rewards open on a Rare, on a piece better than any own hero wears (the opener or another; over a worn Rare of a lower item Level too) once
//        a hero and a piece, and never for one already owned, and on a reward neither the bag nor Storage holds, with what was kept before it safe. It
//        opens what the purse, the day and one press pay for; a replay, a locked pile, an open offer, another fee and an empty purse move nothing.
//   GC-8 THE WAIT (2345): gold spent by another hero while a planned press waits: it opens what the purse still pays for, or says insufficient_gold,
//        and nothing moves.
//
// mutant-anchors: supabase/migrations/1438-ground-caches.sql supabase/migrations/2120-cache-room.sql supabase/migrations/2321-cache-steer-once.sql supabase/migrations/2345-caches-to-storage.sql supabase/migrations/3190-caches-keep-best.sql
// ci-step: in-page-6 | Ground caches - opened, picked, opened by plan, every refusal (1438)
// ci-run: node tools/gen-ground-caches.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-ground-caches.mjs --selftest
// ci-run: node tests/ground-caches-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/ground-caches-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { cacheRowsOf } from '../src/core/ground-caches.js';
import { CACHE, CACHE_PLANS, cacheItemOf } from '../src/data/ground-caches.js';
import { HUNT_GROUNDS, OPEN_GROUNDS } from '../src/data/hunt-grounds.js';
import { DANGER_GROUNDS } from '../src/data/danger.js';

const GROUND = 'mosslight_glade', CACHE_ID = cacheItemOf(GROUND), GOLD = 50000000;
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const brief = (x) => String(JSON.stringify(x)).slice(0, 220);
/* one offer as one string whatever its key order (jsonb sorts its keys) */
const same = (x, y) => { const c = (o) => JSON.stringify(Object.keys(o || {}).sort().map((k) => [k, o[k]])); return c(x) === c(y); };
async function asClient(db, uid, sql, params) {
  const was = await one(db, "select coalesce(current_setting('request.jwt.claim.sub', true), '')");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [was]); }
}
const quote = (db, uid) => asClient(db, uid, 'select public.hr_cache_quote(0)');
const open = (db, uid, fee, key = idem(), item = CACHE_ID) => asClient(db, uid, 'select public.hr_cache_open(0, $1, $2::bigint, $3::uuid)', [item, fee, key]);
const pick = (db, uid, offer, n, key = idem()) => asClient(db, uid, 'select public.hr_cache_pick(0, $1::uuid, $2, $3::uuid)', [offer, n, key]);
const many = (db, uid, fee, key = idem()) => asClient(db, uid, 'select public.hr_cache_open_many(0, $1, $2::bigint, $3::uuid)', [CACHE_ID, fee, key]);
const best = (db, uid, fee, key = idem(), slot = 0, most = 1000) => asClient(db, uid, 'select public.hr_cache_open_best($4, $1, $2::bigint, $5::int, $3::uuid)', [CACHE_ID, fee, key, slot, most]);
const rule = (db, uid, item, plan) => asClient(db, uid, 'select public.hr_loot_rule_set(0, $1, $2, $3::uuid)', [item, plan, idem()]);
const ON = "update public.hr_flags set enabled = true where key in ('ground_caches', 'trait_pieces')";

const purse = async (db, uid) => Number(await one(db, 'select public.hr_purse_of($1)', [uid]));
const held = async (db, uid, item) => Number(await one(db, 'select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [uid, item]));
const stored = async (db, uid, items) => Number(await one(db, 'select coalesce(sum(qty), 0) from public.account_bank where user_id = $1 and item_id = any ($2::text[])', [uid, items]));
const give = (db, uid, item, qty) => db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [uid, item, qty]);
const snapshot = async (db, uid) => JSON.stringify({ purse: await purse(db, uid),
  bag: (await db.query('select item_id, qty from public.player_inventory where user_id = $1 order by item_id', [uid])).rows,
  pieces: Number(await one(db, 'select count(*) from public.trait_pieces where user_id = $1', [uid])),
  steered: (await db.query('select slot, item_id from public.cache_steered where user_id = $1 order by slot, item_id', [uid])).rows,
  offers: (await db.query('select id, offers from public.cache_offers where user_id = $1', [uid])).rows,
  day: await one(db, 'select opened from public.cache_days where user_id = $1', [uid]),
  ledger: Number(await one(db, 'select count(*) from public.player_ledger where user_id = $1', [uid])) });

async function heroes(db) {
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS, M = await H.loadEdge(H.ROOT), [a, b] = H.UIDS;
  await db.query('begin');
  for (const uid of [a, b]) await H.character(db, M, uid, { level: 60, gold: GOLD });
  await db.query('commit');
  await db.query(ON);
  for (const uid of [a, b]) await give(db, uid, CACHE_ID, 40);
  return { a, b };
}

/* an offer the server keeps for the hero, as if it had drawn it (the draw is the server's own dice: GC-1 reads its shape, this pins a kind) */
async function plantOffer(db, uid, offers) {
  const id = idem();
  await db.query('delete from public.cache_offers where user_id = $1 and slot = 0', [uid]);
  await db.query('insert into public.cache_offers (user_id, slot, id, item_id, offers) values ($1, 0, $2, $3, $4::jsonb)', [uid, id, CACHE_ID, JSON.stringify(offers)]);
  return id;
}

async function rowsOf(db) {
  return { goods: (await db.query('select kind, item_id as item, qty from public.hr_cache_rows where cache = $1 order by kind, item_id', [CACHE_ID])).rows,
    traits: (await db.query('select trait_id as trait, slot, base from public.hr_cache_traits where cache = $1 order by trait_id, base', [CACHE_ID])).rows };
}

async function played(boot) {
  const problems = [], { db } = await boot(), { a } = await heroes(db), core = cacheRowsOf(GROUND, () => 0), cat = await rowsOf(db);
  const q = await quote(db, a);
  if (!q || q.ok !== true || !q.caches[CACHE_ID] || q.caches[CACHE_ID].fee !== core.fee || q.caches[CACHE_ID].coin !== core.coin || q.offer !== null || q.day.done !== 0)
    return ['GC-1 the quote reads ' + brief(q) + ', the core\'s fee ' + core.fee + ' coin ' + core.coin];
  const fee = core.fee, g0 = await purse(db, a), key = idem(), r = await open(db, a, fee, key);
  if (!r || r.ok !== true || !r.state || !r.cache || !r.cache.offer) return ['GC-1 the paid press answered ' + brief(r)];
  const offer = r.cache.offer, kinds = offer.offers.map((o) => o.kind);
  if (offer.offers.length !== CACHE.offers || new Set(kinds).size !== CACHE.offers) problems.push('GC-1 the offer is ' + brief(offer.offers));
  for (const o of offer.offers) {
    const ok = o.kind === 'coin' ? o.qty === core.coin
      : o.kind === 'trait' ? o.rank === 1 && cat.traits.some((t) => t.trait === o.trait && t.base === o.base && t.slot === o.slot)
        : cat.goods.some((x) => x.kind === o.kind && x.item === o.item && x.qty === o.qty);
    if (!ok) problems.push('GC-1 an offer off the catalogue: ' + brief(o));
  }
  if (await purse(db, a) !== g0 - fee || await held(db, a, CACHE_ID) !== 39) problems.push('GC-1 the purse moved ' + (await purse(db, a) - g0) + ', caches held ' + await held(db, a, CACHE_ID));
  const s = await snapshot(db, a), again = await open(db, a, fee, key);
  if (!again || again.replayed !== true || !again.cache || brief(again.cache.offer) !== brief(offer) || await snapshot(db, a) !== s) problems.push('GC-1 a replayed key answered ' + brief(again && again.cache));
  /* each kind, picked, pays what it says once */
  const goods = ['gear', 'parts', 'bench'].map((k) => cat.goods.find((x) => x.kind === k)).filter(Boolean).map((x) => ({ kind: x.kind, item: x.item, qty: x.qty }));
  const kindsOf = [...goods, { kind: 'coin', qty: core.coin }, { kind: 'trait', trait: cat.traits[0].trait, rank: 1, slot: cat.traits[0].slot, base: cat.traits[0].base }];
  for (const o of kindsOf) {
    const id = await plantOffer(db, a, [o]), g = await purse(db, a), n = o.item ? await held(db, a, o.item) : 0;
    const pieces = Number(await one(db, 'select count(*) from public.trait_pieces where user_id = $1', [a])), k = idem(), t = await pick(db, a, id, 0, k);
    if (!t || t.ok !== true || !same(t.took, o) || t.cache.offer !== null) { problems.push('GC-1 picking ' + o.kind + ' answered ' + brief(t)); continue; }
    if (await purse(db, a) - g !== (o.kind === 'coin' ? core.coin : 0)) problems.push('GC-1 picking ' + o.kind + ' moved the purse ' + (await purse(db, a) - g));
    if (o.item && await held(db, a, o.item) !== n + o.qty) problems.push('GC-1 picking ' + o.item + ' landed ' + (await held(db, a, o.item) - n));
    const now = Number(await one(db, 'select count(*) from public.trait_pieces where user_id = $1', [a]));
    if (now - pieces !== (o.kind === 'trait' ? 1 : 0)) problems.push('GC-1 picking ' + o.kind + ' wrote ' + (now - pieces) + ' pieces');
    const s2 = await snapshot(db, a), r2 = await pick(db, a, id, 0, k), r3 = await pick(db, a, id, 0);
    if (!r2 || r2.replayed !== true || !r3 || r3.error !== 'no_offer' || await snapshot(db, a) !== s2) problems.push('GC-1 a closed ' + o.kind + ' offer answered ' + brief(r2) + ' / ' + brief(r3));
  }
  /* every draw holds kinds that differ (a few more caches, each answered). Eight draws let a fault that repeats a kind through once in 60 runs, by luck */
  const DRAWS = 20;
  for (let i = 0; i < DRAWS; i++) {
    const r2 = await open(db, a, fee), ks = r2 && r2.cache && r2.cache.offer ? r2.cache.offer.offers.map((o) => o.kind) : [];
    if (ks.length !== CACHE.offers || new Set(ks).size !== ks.length) { problems.push('GC-1 the offer is ' + brief(ks)); break; }
    await pick(db, a, r2.cache.offer.id, ks.findIndex((k) => k !== 'trait'));
  }
  const p = (await db.query("select base, rarity, traits, hunt_id, escrow from public.trait_pieces where user_id = $1", [a])).rows[0];
  if (!p || p.base !== cat.traits[0].base || p.rarity !== 'rare' || brief(p.traits) !== brief([{ id: cat.traits[0].trait, rank: 1 }]) || p.hunt_id !== GROUND || p.escrow !== null)
    problems.push('GC-1 the Trait piece reads ' + brief(p));
  const led = (await db.query("select kind, gold::text as g from public.player_ledger where user_id = $1 and (intent like 'cache_%') order by id", [a])).rows;
  if (led.length !== 1 + kindsOf.length + 1 + 2 * DRAWS || led[0].kind !== 'shop' || Number(led[0].g) !== -fee) problems.push('GC-1 the journal holds ' + brief(led));
  return problems;
}

async function refusals(boot) {
  const problems = [], { db } = await boot(), { a, b } = await heroes(db), fee = cacheRowsOf(GROUND, () => 0).fee;
  const under = async (sql, undo, press) => { await db.query(sql); try { return await press(); } finally { await db.query(undo); } };
  const theirs = await open(db, b, fee);
  if (!theirs || theirs.ok !== true) return ['GC-2 CONTROL: another account\'s first open refused ' + brief(theirs)];
  /* a draw leaves no mark when none of its three is gear (one in four), so a press that must not draw is pressed six times */
  const often = async (press) => { let r; for (let i = 0; i < 6; i++) r = await press(); return r; };
  const cases = [
    ['quote_changed', () => open(db, a, fee + 1), (r) => r.fee === fee],
    ['bad_quote', () => open(db, a, -1)],
    ['bad_idem', () => open(db, a, fee, null)],
    ['bad_intent', () => open(db, a, fee, idem(), 'Cache!')],
    ['unknown_cache', () => open(db, a, fee, idem(), 'bones')],
    ['no_cache', () => under(`delete from public.player_inventory where user_id = '${a}' and item_id = '${CACHE_ID}'`,
      `insert into public.player_inventory (user_id, slot, item_id, qty) values ('${a}', 0, '${CACHE_ID}', 40)`, () => open(db, a, fee))],
    ['no_offer', () => pick(db, a, theirs.cache.offer.id, 0)],
    ['not_open', () => under("update public.hr_flags set enabled = false where key = 'ground_caches'", ON, () => open(db, a, fee))],
    ['cache_day_cap', () => under(`insert into public.cache_days (user_id, day, opened) values ('${a}', (now() at time zone 'utc')::date, ${CACHE.dayMax})`,
      `delete from public.cache_days where user_id = '${a}'`, () => often(() => open(db, a, fee)))],
    ['insufficient_gold', () => under('update public.account_wallet set gold = ' + (fee - 1), 'update public.account_wallet set gold = ' + GOLD, () => often(() => open(db, a, fee))), (r) => !r.cache],
    ['hunt_open', () => under(`insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at) values ('${a}', 0, '${GROUND}', now(), now(), now())`, `delete from public.hunt_sessions where user_id = '${a}'`, () => open(db, a, fee))],
  ];
  for (const [want, press, more] of cases) {
    const before = await snapshot(db, a);
    let r;
    try { r = await press(); } catch (e) { problems.push('GC-2 want ' + want + ', the press threw: ' + String(e && e.message).slice(0, 160)); continue; }
    if (!r || r.error !== want || (more && !more(r))) problems.push('GC-2 want ' + want + ', got ' + brief(r));
    if (await snapshot(db, a) !== before) problems.push('GC-2 a refused ' + want + ' moved something');
  }
  const r = await open(db, a, fee);
  if (!r || r.ok !== true) return [...problems, 'GC-2 CONTROL: the open refused ' + brief(r)];
  let before = await snapshot(db, a);
  let second, past;
  try { second = await open(db, a, fee); } catch (e) { second = { threw: String(e && e.message).slice(0, 120) }; }
  past = await pick(db, a, r.cache.offer.id, CACHE.offers);
  if (!second || second.error !== 'offer_open' || !past || past.error !== 'not_offered' || await snapshot(db, a) !== before) problems.push('GC-2 want offer_open and not_offered, got ' + brief(second) + ' / ' + brief(past));
  /* the Trait pieces' switch thrown after the draw: that offer refuses, nothing moves, the offer stays */
  const traitRow = (await db.query('select trait_id as trait, slot, base from public.hr_cache_traits where cache = $1 limit 1', [CACHE_ID])).rows[0];
  const dark = await plantOffer(db, a, [{ kind: 'trait', trait: traitRow.trait, rank: 1, slot: traitRow.slot, base: traitRow.base }, { kind: 'coin', qty: 5 }]);
  await db.query("update public.hr_flags set enabled = false where key = 'trait_pieces'");
  before = await snapshot(db, a);
  const pd = await pick(db, a, dark, 0);
  await db.query(ON);
  if (!pd || pd.error !== 'pieces_dark' || await snapshot(db, a) !== before) problems.push('GC-2 want pieces_dark, got ' + brief(pd));
  await db.query('delete from public.cache_offers where user_id = $1', [a]);
  before = await snapshot(db, a);
  const bones = await rule(db, a, 'bones', 'open_gear');
  if (!bones || bones.error !== 'not_a_cache' || await snapshot(db, a) !== before) problems.push('GC-2 want not_a_cache, got ' + brief(bones));
  return problems;
}

async function planned(boot) {
  const problems = [], { db } = await boot(), { a } = await heroes(db), core = cacheRowsOf(GROUND, () => 0), fee = core.fee;
  let before = await snapshot(db, a);
  const none = await many(db, a, fee);
  if (!none || none.error !== 'no_plan' || await snapshot(db, a) !== before) problems.push('GC-3 want no_plan, got ' + brief(none));
  /* a plan that is no opening opens nothing either: Deposit, a rule the table keeps (Keep is the default and leaves no row) */
  const dep = await rule(db, a, CACHE_ID, 'deposit');
  if (!dep || dep.ok !== true) problems.push('GC-3 CONTROL: Deposit refused on a cache: ' + brief(dep));
  before = await snapshot(db, a);
  const kept = await many(db, a, fee);
  if (!kept || kept.error !== 'no_plan' || await snapshot(db, a) !== before) problems.push('GC-3 want no_plan under Deposit, got ' + brief(kept));
  const set = await rule(db, a, CACHE_ID, 'open_coin');
  if (!set || set.ok !== true) return [...problems, 'GC-3 the cache refused its open plan: ' + brief(set)];
  const g0 = await purse(db, a), key = idem(), r = await many(db, a, fee, key);
  if (!r || r.ok !== true || !r.opened) return [...problems, 'GC-3 the planned stack answered ' + brief(r)];
  const n = Math.min(40, CACHE.pressMax), o = r.opened;
  if (o.n !== n || o.left !== 40 - n || await held(db, a, CACHE_ID) !== 40 - n || o.fee !== n * fee) problems.push('GC-3 opened ' + brief(o) + ', want ' + n);
  if (await purse(db, a) !== g0 + o.coin - n * fee) problems.push('GC-3 the purse moved ' + (await purse(db, a) - g0) + ', the answer says ' + (o.coin - n * fee));
  /* the coin plan takes a Trait piece if offered, else the first of its kinds the cache drew */
  const meta = await one(db, "select meta from public.player_ledger where user_id = $1 and intent = $2 order by id desc limit 1", [a, 'cache_open_many:' + CACHE_ID]);
  for (const x of (meta && meta.opened) || []) {
    const ks = x.offers.map((y) => y.kind), want = ks.includes('trait') ? 'trait' : CACHE_PLANS.open_coin.find((k) => ks.includes(k));
    if (x.took.kind !== want) { problems.push('GC-3 the coin plan took ' + x.took.kind + ' from ' + brief(ks)); break; }
  }
  if (!meta || meta.opened.length !== n || o.coin !== meta.opened.filter((x) => x.took.kind === 'coin').length * core.coin) problems.push('GC-3 the journal holds ' + brief(meta && meta.opened.length) + ' openings, coin ' + o.coin);
  const pieces = Number(await one(db, 'select count(*) from public.trait_pieces where user_id = $1', [a]));
  if (pieces !== o.pieces.length || pieces !== meta.opened.filter((x) => x.took.kind === 'trait').length) problems.push('GC-3 ' + pieces + ' pieces written, ' + o.pieces.length + ' said');
  before = await snapshot(db, a);
  const again = await many(db, a, fee, key);
  if (!again || again.replayed !== true || await snapshot(db, a) !== before) problems.push('GC-3 a replayed stack answered ' + brief(again));
  /* the purse pays every fee from what it holds now */
  await db.query('update public.account_wallet set gold = $2 where user_id = $1', [a, fee * 3 + 1]);
  const poor = await many(db, a, fee);
  if (!poor || poor.ok !== true || poor.opened.n !== 3) problems.push('GC-3 a purse of three fees opened ' + brief(poor && poor.opened));
  return problems;
}

async function room(boot) {
  const problems = [], { db } = await boot(), { a } = await heroes(db), fee = cacheRowsOf(GROUND, () => 0).fee;
  const set = await rule(db, a, CACHE_ID, 'open_gear');
  if (!set || set.ok !== true) return ['GC-6 the cache refused its open plan: ' + brief(set)];
  const cap = Number(await one(db, 'select bank_cap from public.player_state where user_id = $1 and slot = 0', [a]));
  const finds = (await db.query('select distinct item_id from public.hr_cache_rows where cache = $1 order by item_id', [CACHE_ID])).rows.map((r) => r.item_id);
  const other = (await db.query("select item_id from public.hr_items where item_id !~ '^cache_' and item_id !~ 'key' and item_id <> all ($1::text[]) order by item_id limit $2", [finds, cap])).rows.map((r) => r.item_id);
  /* the bag as it is: `caches` of the stack, `holds` of the finds and other goods up to the cap less `free` */
  const bag = async (free, caches, holds = 0) => {
    await db.query('delete from public.player_inventory where user_id = $1 and slot = 0', [a]);
    await give(db, a, CACHE_ID, caches);
    await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) select $1, 0, x, 1 from unnest($2::text[]) x', [a, [...finds.slice(0, holds), ...other].slice(0, cap - 1 - free)]);
  };
  /* Storage with `free` spaces left, holding none of the finds (2345-caches-to-storage.sql: what the bag has no space for goes there) */
  const store = async (free) => { await db.query('delete from public.account_bank where user_id = $1', [a]);
    await db.query(`insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i where i.item_id !~ '^cache_' and i.item_id <> all ($2::text[]) order by i.item_id
      limit greatest(0, public.hr_storage_room_cap($1) - $3::int)`, [a, finds, free]); };
  const opens = async (what, scene, want, left) => {
    await bag(...scene);
    const r = await many(db, a, fee);
    if (!r || r.ok !== true || r.opened.n !== want || r.opened.left !== left || await held(db, a, CACHE_ID) !== left) problems.push('GC-6 ' + what + ': want ' + want + ' opened, got ' + brief(r && (r.opened || r)));
  };
  await store(0);
  await bag(0, 13);
  await db.query('update public.account_wallet set gold = $2 where user_id = $1', [a, fee + 5]);
  const before = await snapshot(db, a);
  for (let i = 0; i < 6; i++) {
    const r = await many(db, a, fee);
    if (!r || r.error !== 'bag_and_storage_full' || await snapshot(db, a) !== before) { problems.push('GC-6 a bag at its cap answered ' + brief(r && (r.opened || r))); break; }
  }
  await db.query('update public.account_wallet set gold = $2 where user_id = $1', [a, GOLD]);
  await opens('two free spaces', [2, 5], 2, 3);
  await opens('finds already held', [0, 5, finds.length], 5, 0);
  await opens('one cache alone', [0, 1], 1, 0);
  /* the bag at its cap and Storage not: as many as its spaces open, what they hold is there and the answer says so */
  await store(2);
  await bag(0, 5);
  { const g = await purse(db, a), was = await stored(db, a, finds), r = await many(db, a, fee), now = await stored(db, a, finds), said = Object.values((r && r.opened && r.opened.stored) || {}).reduce((x, y) => x + Number(y), 0);
    if (!r || r.ok !== true || r.opened.n !== 2 || r.opened.left !== 3 || now - was !== said || said !== Object.values(r.opened.items).reduce((x, y) => x + Number(y), 0) || await purse(db, a) !== g - 2 * fee + r.opened.coin)
      problems.push('GC-6 a full bag with two spaces in Storage: want 2 opened into it, got ' + brief(r && (r.opened || r)) + ', Storage took ' + (now - was)); }
  /* a pick with no space goes to Storage; with none there either the offer stays open */
  { const part = (await rowsOf(db)).goods.find((x) => x.kind !== 'gear'), o = { kind: part.kind, item: part.item, qty: Number(part.qty) };
    await store(0); await bag(0, 1);
    const id = await plantOffer(db, a, [o]), before2 = await snapshot(db, a), no = await pick(db, a, id, 0);
    if (!no || no.error !== 'bag_and_storage_full' || await snapshot(db, a) !== before2) problems.push('GC-6 a pick with no room anywhere answered ' + brief(no));
    await store(1);
    const yes = await pick(db, a, id, 0);
    if (!yes || yes.ok !== true || Number((yes.stored || {})[o.item]) !== o.qty || await stored(db, a, [o.item]) !== o.qty || await held(db, a, o.item) !== 0) problems.push('GC-6 a pick for a full bag answered ' + brief(yes)); }
  /* the day's inflow, one short of its limit: refused for the most three caches could hold, and nothing moves */
  await bag(20, 3);
  const limit = Number(await one(db, "select public.hr_day_budget_limits()->>'qty'")), most = 3 * Number(await one(db, 'select max(qty) from public.hr_cache_rows where cache = $1', [CACHE_ID]));
  await db.query("insert into public.player_ledger (user_id, slot, kind, intent, qty_in) values ($1, 0, 'admin', 'probe', $2)", [a, limit - 1]);
  const was = await snapshot(db, a), r = await many(db, a, fee);
  if (!r || r.error !== 'daily_budget' || Number(r.add) !== most || await snapshot(db, a) !== was) problems.push('GC-6 the day\'s inflow: want daily_budget for ' + most + ', got ' + brief(r && (r.opened || r)));
  return problems;
}


/* THE GOLD SPENT WHILE THE PRESS WAITS: one backend can't wait, so the day's row, the press's first wait, spends it as it is taken: another hero's
   purchase landing in that instant. (Two real connections: tests/cache-room-race.mjs.) */
async function waited(boot) {
  const problems = [], { db } = await boot(), { a } = await heroes(db), fee = cacheRowsOf(GROUND, () => 0).fee, set = await rule(db, a, CACHE_ID, 'open_gear');
  if (!set || set.ok !== true) return ['GC-8 the cache refused its open plan: ' + brief(set)];
  await db.exec("create table public._spend (user_id uuid, left_gold bigint); revoke all on public._spend from public");
  const DAY = 'public.hr_cache_day_left(uuid)', def = (await one(db, 'select pg_get_functiondef($1::regprocedure)', [DAY])).replace(/\r/g, '');
  const at = '  return greatest(0, coalesce(v_max, 0) - v_done);';
  if (!def.includes(at)) throw new Error('HARNESS: hr_cache_day_left has no ' + at);
  await db.exec(def.replace(at, () => '  update public.account_wallet w set gold = s.left_gold from public._spend s where s.user_id = p_user and w.user_id = p_user;\n' + at));
  const spend = async (from, to) => { await db.query('delete from public._spend'); await db.query('update public.account_wallet set gold = $2 where user_id = $1', [a, from]); await db.query('insert into public._spend values ($1, $2)', [a, to]); };
  for (let i = 0; i < 6; i++) {
    await give(db, a, CACHE_ID, 40);
    await spend(20 * fee, 2 * fee + 1);
    const r = await many(db, a, fee);
    if (!r || r.ok !== true || r.opened.n !== 2 || r.opened.left !== 38) { problems.push('GC-8 gold for two after the wait: want 2 opened, got ' + brief(r && (r.opened || r))); break; }
    await spend(20 * fee, fee - 1);
    const b = await held(db, a, CACHE_ID), led = Number(await one(db, 'select count(*) from public.trait_pieces where user_id = $1', [a])), no = await many(db, a, fee);
    if (!no || no.error !== 'insufficient_gold' || no.have !== undefined || await held(db, a, CACHE_ID) !== b || led !== Number(await one(db, 'select count(*) from public.trait_pieces where user_id = $1', [a])))
      { problems.push('GC-8 the gold gone after the wait: want insufficient_gold and nothing moved, got ' + brief(no && (no.opened || no))); break; }
  }
  return problems;
}

async function drops(boot) {
  const problems = [], { db } = await boot();
  const rows = (await db.query("select b.monster_id as m, k.item as item from public.hr_hunt_kill_bounds b, jsonb_object_keys(b.drops) k(item) where k.item like 'cache\\_%'")).rows;
  const spawns = (await db.query('select hunt_id, monster_id from public.hr_hunt_ground_spawns')).rows;
  const home = new Map();
  for (const s of spawns) { if (!home.has(s.monster_id)) home.set(s.monster_id, new Set()); home.get(s.monster_id).add(s.hunt_id); }
  for (const r of rows) {
    const g = r.item.slice('cache_'.length);
    if (!home.has(r.m) || !home.get(r.m).has(g)) problems.push('GC-4 ' + r.m + ' may drop ' + r.item + ', which is not its ground\'s');
  }
  for (const g of Object.keys(HUNT_GROUNDS).filter((x) => OPEN_GROUNDS[x] && DANGER_GROUNDS[x])) {
    if (!rows.some((r) => r.item === cacheItemOf(g))) problems.push('GC-4 no monster of ' + g + ' may drop its cache');
  }
  return problems;
}

async function upgrades(boot) {
  const problems = [], { db } = await boot(), { a } = await heroes(db);
  /* the server's own draw, called straight (the paid press is GC-1's; its rate limit would cap a sample) */
  const draw = async () => (await one(db, 'select public.hr_cache_draw($1, 0, $2)', [a, CACHE_ID])) || [];
  const up = (item) => one(db, 'select public.hr_cache_upgrade_for($1, 0, c.item_id, c.keys) from public.hr_cache_rows c where c.cache = $2 and c.item_id = $3', [a, CACHE_ID, item]);
  const gearRows = (await db.query("select item_id from public.hr_cache_rows where cache = $1 and kind = 'gear'", [CACHE_ID])).rows.map((r) => r.item_id);
  /* the hero wearing every glade row's own item Level, its role's where one fits: no upgrade, gear drawn only as one kind of four */
  await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) select distinct on (s.equip_slot) $1::uuid, 0, s.equip_slot, c.item_id from public.hr_cache_rows c join public.hr_item_slots s on s.item_id = c.item_id where c.cache = $2 and c.kind = 'gear' order by s.equip_slot, (public.hr_hunt_weapon_of($1::uuid, 0) = any (c.keys)) desc, c.item_id on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id", [a, CACHE_ID]);
  const outworn = [];
  for (const g of gearRows) if (await up(g) !== null) outworn.push(g);
  if (outworn.length) problems.push('GC-5 a hero wearing the glade\'s own pieces is offered ' + outworn.slice(0, 3).join(', ') + ' as an upgrade');
  let without = 0;
  for (let i = 0; i < 40; i++) {
    const ks = (await draw()).map((o) => o.kind);
    if (ks.length !== CACHE.offers) { problems.push('GC-5 CONTROL: a draw is ' + brief(ks)); break; }
    if (!ks.includes('gear') && !ks.includes('trait')) without++;
  }
  if (!without) problems.push('GC-5 a hero who outwears the ground was offered gear in all 40 caches');
  await db.query("delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot <> 'weapon'", [a]);
  /* the same hero with only its weapon on: every cache offers gear (or the Trait piece in its place), and it is an upgrade */
  await db.query("delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot <> 'weapon'", [a]);
  for (let i = 0; i < 40; i++) {
    await db.query('delete from public.cache_steered where user_id = $1', [a]);   // a first cache every time: GC-7 is what follows one
    const offers = await draw();
    await db.query('delete from public.cache_steered where user_id = $1', [a]);
    const g = offers.find((o) => o.kind === 'gear');
    if (!g && !offers.some((o) => o.kind === 'trait')) { problems.push('GC-5 a bare hero was offered no gear: ' + brief(offers)); break; }
    if (g && await up(g.item) === null) { problems.push('GC-5 a bare hero was offered ' + g.item + ', no upgrade for anyone'); break; }
    if (offers.length !== CACHE.offers || new Set(offers.map((o) => o.kind)).size !== CACHE.offers) { problems.push('GC-5 the offer is ' + brief(offers)); break; }
  }
  /* the same item Level worn is no upgrade; a piece above the hero's Level is none */
  const armour = (await db.query("select c.item_id, s.equip_slot from public.hr_cache_rows c join public.hr_item_slots s on s.item_id = c.item_id where c.cache = $1 and c.kind = 'gear' and s.equip_slot <> 'weapon' and public.hr_cache_upgrade_for($2, 0, c.item_id, c.keys) is not null limit 1", [CACHE_ID, a])).rows[0];
  if (!armour) return [...problems, 'GC-5 CONTROL: no armor row is an upgrade for a bare hero'];
  await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3)', [a, armour.equip_slot, armour.item_id]);
  if (await up(armour.item_id) !== null) problems.push('GC-5 ' + armour.item_id + ' is an upgrade over itself');
  await db.query('delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = $2', [a, armour.equip_slot]);
  const high = (await db.query("select c.item_id from public.hr_cache_rows c join public.hr_items i on i.item_id = c.item_id join public.hr_item_slots s on s.item_id = c.item_id where c.kind = 'gear' and i.req_skill = 'level' and i.req_lv > 60 and s.equip_slot <> 'weapon' and $1 = any (c.keys) order by i.req_lv limit 1", [await one(db, 'select public.hr_hunt_weapon_of($1, 0)', [a])])).rows[0];
  if (!high) problems.push('GC-5 CONTROL: no row above Level 60 the hero\'s role wears');
  else if (await one(db, 'select public.hr_cache_upgrade_for($1, 0, $2, (select keys from public.hr_cache_rows where item_id = $2 limit 1))', [a, high.item_id]) !== null) problems.push('GC-5 ' + high.item_id + ' (above Level 60) is an upgrade for a Level 60 hero');

  return problems;
}

async function steered(boot) {
  const problems = [], { db } = await boot(), { a } = await heroes(db);
  const draw = async () => ((await one(db, 'select public.hr_cache_draw($1, 0, $2)', [a, CACHE_ID])) || []);
  const memory = async () => (await db.query('select item_id from public.cache_steered where user_id = $1 and led order by item_id', [a])).rows.map((r) => r.item_id);
  const ups = async () => (await db.query("select c.item_id, (select s.equip_slot from public.hr_item_slots s where s.item_id = c.item_id order by 1 limit 1) as slot from public.hr_cache_rows c where c.cache = $2 and c.kind = 'gear' and public.hr_cache_upgrade_for($1, 0, c.item_id, c.keys) is not null order by c.item_id", [a, CACHE_ID])).rows;
  await db.query("delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot <> 'weapon'", [a]);
  /* a bare hero: each upgrade once, then the plain dice */
  const all = await ups(), led = [];
  if (all.length < 3) return ['GC-7 CONTROL: a bare hero has ' + all.length + ' upgrades'];
  for (let i = 0; i < 200 && (await ups()).length; i++) { const was = await memory(); const o = await draw(); const now = await memory(); if (now.length > was.length) led.push(...now.filter((x) => !was.includes(x)));
    const g = o.find((x) => x.kind === 'gear'); if (g && !now.includes(g.item)) problems.push('GC-7 ' + g.item + ' was shown as an upgrade and not remembered'); }
  if (led.length !== all.length || new Set(led).size !== all.length || (await ups()).length) problems.push('GC-7 a bare hero with ' + all.length + ' upgrades was led to ' + led.length + ', ' + (await ups()).length + ' still lead');
  /* the report: one slot behind, everything else as good as the ground gives */
  const last = all.find((x) => x.slot !== 'weapon');
  await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) select distinct on (s.equip_slot) $1::uuid, 0, s.equip_slot, c.item_id from public.hr_cache_rows c join public.hr_item_slots s on s.item_id = c.item_id where c.cache = $2 and c.kind = 'gear' and s.equip_slot <> $3 order by s.equip_slot, (public.hr_hunt_weapon_of($1::uuid, 0) = any (c.keys)) desc, c.item_id on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id", [a, CACHE_ID, last.slot]);
  await db.query('delete from public.cache_steered where user_id = $1', [a]);
  const lone = await ups(), N = 40;
  if (lone.length !== 1) return [...problems, 'GC-7 CONTROL: one slot behind leaves ' + brief(lone)];
  let first = null, after = 0;
  for (let i = 0; i < 30 && first === null; i++) { const o = await draw(); if (o.some((x) => x.item === lone[0].item_id)) first = i; else if (!o.some((x) => x.kind === 'trait')) { problems.push('GC-7 a cache led nowhere with ' + lone[0].item_id + ' due'); break; } }
  for (let i = 0; i < N; i++) if ((await draw()).some((x) => x.item === lone[0].item_id)) after++;
  if (after > N / 2) problems.push('GC-7 ' + lone[0].item_id + ' stood in ' + after + ' of the next ' + N + ' caches');
  /* with nothing left to lead to, the role's pieces take turns: any run as long as the role has pieces holds each once, several caches of one press too */
  const mine = (await db.query("select item_id from public.hr_cache_rows c where c.cache = $1 and c.kind = 'gear' and public.hr_hunt_weapon_of($2::uuid, 0) = any (c.keys)", [CACHE_ID, a])).rows.length, run = [];
  if (mine < 4 || (await ups()).length) return [...problems, 'GC-7 CONTROL: ' + mine + ' pieces of the role, ' + (await ups()).length + ' upgrades left'];
  for (let i = 0; i < 25; i++) for (const row of (await db.query('select public.hr_cache_draw($1, 0, $2) as o from generate_series(1, 4)', [a, CACHE_ID])).rows) run.push(...row.o.filter((x) => x.kind === 'gear').map((x) => x.item));
  if (run.length < mine * 3) problems.push('GC-7 CONTROL: ' + run.length + ' gear offers in 100 caches');
  for (let i = 0; i + mine <= run.length; i++) if (new Set(run.slice(i, i + mine)).size !== mine) { problems.push('GC-7 a piece came again before the role\'s ' + mine + ' had: ' + run.slice(i, i + mine).join()); break; }
  return problems;
}

/* what the Shop pays for a reward, as the shop section's bids say it */
async function bids(db) { return new Map((await db.query('select item_id, unit from public.hr_hunt_vendor_value')).rows.map((r) => [r.item_id, Number(r.unit)])); }
/* the same hero in the ground's own pieces, so nothing plain it draws is an upgrade */
const dressed = (db, uid, slot = 0) => db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) select distinct on (s.equip_slot) $1::uuid, $3::int, s.equip_slot, c.item_id from public.hr_cache_rows c join public.hr_item_slots s on s.item_id = c.item_id where c.cache = $2 and c.kind = 'gear' order by s.equip_slot, (public.hr_hunt_weapon_of($1::uuid, $3::int) = any (c.keys)) desc, c.item_id on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id", [uid, CACHE_ID, slot]);
const asks = (db, uid, offers, slot = 0) => one(db, 'select public.hr_cache_asks($1, $2, $3, $4::jsonb)', [uid, slot, CACHE_ID, JSON.stringify(offers)]);

async function keepBest(boot) {
  const problems = [], { db } = await boot(), { a, b } = await heroes(db), core = cacheRowsOf(GROUND, () => 0), fee = core.fee, unit = await bids(db);
  const worth = (o) => (o.kind === 'coin' ? Number(o.qty) : Number(o.qty) * (unit.get(o.item) || 0));
  const clear = () => db.query('delete from public.cache_offers where user_id = $1', [a]);
  const free = () => db.query('delete from public.hr_rate_counters where user_id = $1', [a]);
  await dressed(db, a);
  /* a pile of 60: press after press, each stop answered by hand */
  await give(db, a, CACHE_ID, 60);
  const kinds = new Set();
  let presses = 0, rares = 0, total = 0;
  for (; await held(db, a, CACHE_ID) > 0 && presses < 60; presses++) {
    await free();
    const had = await held(db, a, CACHE_ID), g = await purse(db, a), was = {}, key = idem();
    for (const r of (await db.query('select item_id, qty from public.player_inventory where user_id = $1 and slot = 0', [a])).rows) was[r.item_id] = Number(r.qty);
    const r = await best(db, a, fee, key), o = r && r.opened;
    if (!r || r.ok !== true || !o) return [...problems, 'GC-9 a press answered ' + brief(r)];
    total += o.n;
    if (o.left !== had - o.n || await held(db, a, CACHE_ID) !== o.left || await purse(db, a) !== g + o.coin - o.n * fee || o.fee !== o.n * fee) problems.push('GC-9 the pile, the purse and the answer disagree: ' + brief(o));
    if (!o.stop && o.n !== Math.min(had, CACHE.pressMax)) problems.push('GC-9 opened ' + o.n + ' of ' + had + ' with nothing to stop for');
    for (const [id, n] of Object.entries(o.items)) if (await held(db, a, id) !== (was[id] || 0) + Number(n)) problems.push('GC-9 ' + id + ' said ' + n + ', landed ' + (await held(db, a, id) - (was[id] || 0)));
    const meta = await one(db, "select meta from public.player_ledger where user_id = $1 and intent = $2 order by id desc limit 1", [a, 'cache_open_best:' + CACHE_ID]);
    if (!meta || meta.opened.length !== o.n) return [...problems, 'GC-9 the journal holds ' + brief(meta && meta.opened && meta.opened.length) + ' openings of ' + o.n];
    meta.opened.forEach((x, i) => {
      const last = i === o.n - 1 && !!o.stop;
      if (last !== (x.took === null)) problems.push('GC-9 cache ' + i + ' of ' + o.n + ' kept ' + brief(x.took) + ', stop ' + o.stop);
      if (x.offers.some((y) => y.kind === 'trait') && !last) problems.push('GC-9 a Rare went by unasked: ' + brief(x.offers));
      if (x.took) { kinds.add(x.took.kind); if (worth(x.took) !== Math.max(...x.offers.map(worth))) problems.push('GC-9 kept ' + brief(x.took) + ' of ' + brief(x.offers)); }
    });
    if (o.stop ? !r.cache.offer || brief(r.cache.offer.offers) !== brief(meta.opened[o.n - 1].offers) : r.cache.offer !== null) problems.push('GC-9 stop ' + o.stop + ' left ' + brief(r.cache.offer));
    const s = await snapshot(db, a), again = await best(db, a, fee, key);
    if (!again || again.replayed !== true || await snapshot(db, a) !== s) problems.push('GC-9 a replayed press answered ' + brief(again && (again.error || again.opened)));
    if (o.stop) {
      if (o.stop !== 'rare') problems.push('GC-9 a hero in the ground\'s own pieces stopped on ' + o.stop + ': ' + brief(r.cache.offer.offers));
      rares++;
      let no;
      try { no = await best(db, a, fee); } catch (e) { no = { threw: String(e && e.message).slice(0, 120) }; }   // whether the pile gets as far as a second offer is luck
      if (!no || no.error !== 'offer_open' || await snapshot(db, a) !== s) problems.push('GC-9 want offer_open, got ' + brief(no));
      await free();
      const k = await pick(db, a, r.cache.offer.id, r.cache.offer.offers.findIndex((x) => x.kind === 'trait'));
      if (!k || k.ok !== true) problems.push('GC-9 the choice after a stop answered ' + brief(k));
    }
  }
  if (total !== 60 || presses > 30) problems.push('GC-9 60 caches took ' + presses + ' presses, ' + total + ' opened');
  if (!kinds.has('coin') || kinds.size < 2) problems.push('GC-9 CONTROL: only ' + [...kinds].join() + ' kept from 60 caches');
  /* never more than the player confirmed */
  { let o = null;
    /* a Rare among the first three (about one pile in five) stops it there and judges nothing: asked again until one runs its length */
    for (let i = 0; i < 12 && (i === 0 || (o && o.stop && o.n <= 3)); i++) {
      await clear(); await free(); await db.query('delete from public.player_inventory where user_id = $1 and item_id = $2', [a, CACHE_ID]);
      await give(db, a, CACHE_ID, 10);
      const r = await best(db, a, fee, idem(), 0, 3); o = r && r.opened;
      if (!o || o.n > 3 || (!o.stop && o.n !== 3)) problems.push('GC-9 asked for 3 at most, opened ' + brief(o || r));
    }
    if (o && o.stop && o.n <= 3) problems.push('GC-9 CONTROL: no pile of 3 ran its length');
    await clear(); await free();
    for (const bad of [0, -1, null]) { const no = await best(db, a, fee, idem(), 0, bad); if (!no || no.error !== 'bad_intent') problems.push('GC-9 at most ' + bad + ' answered ' + brief(no)); }
    await db.query('delete from public.player_inventory where user_id = $1 and item_id = $2', [a, CACHE_ID]); }
  /* another hero's row is never waited for (security 2026-12-26: this press holds Storage and the purse, a save holds that hero's row and may want them) */
  if (!/if h\.slot is distinct from p_slot then perform 1 from public\.player_state [^;]* for key share skip locked;[\s\S]*insert into public\.cache_steered/.test(await one(db, 'select pg_get_functiondef($1::regprocedure)', [ASKS]))) problems.push('GC-9 the stop waits for another hero\'s row');
  /* why it stops */
  const weaponKey = await one(db, 'select public.hr_hunt_weapon_of($1, 0)', [a]);
  const row = (await db.query("select c.item_id as item, s.equip_slot as slot from public.hr_cache_rows c join public.hr_item_slots s on s.item_id = c.item_id where c.cache = $1 and c.kind = 'gear' and s.equip_slot in ('boots', 'body', 'helmet') and $2 = any (c.keys) order by s.equip_slot, c.item_id limit 1", [CACHE_ID, weaponKey])).rows[0];
  if (!row) return [...problems, 'GC-9 CONTROL: no armor row for ' + weaponKey];
  const offer = [{ kind: 'gear', item: row.item, qty: 1 }, { kind: 'coin', qty: core.coin }], bare = (slot = 0) => db.query('delete from public.player_equipment where user_id = $1 and slot = $2 and equip_slot = $3', [a, slot, row.slot]);
  const forget = () => db.query('delete from public.cache_steered where user_id = $1', [a]), drop = () => db.query('delete from public.player_inventory where user_id = $1 and item_id = $2', [a, row.item]);
  const want = async (what, w, slot = 0) => { const got = await asks(db, a, offer, slot); if (got !== w) problems.push('GC-9 ' + what + ': want ' + w + ', got ' + got); };
  await forget(); await drop();
  await want('worn already', null);
  await bare();
  await want('an empty slot', 'upgrade');
  await want('the same piece again', null);
  await forget(); await give(db, a, row.item, 1);
  await want('one in the bag', null);
  await drop();
  await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 1) on conflict (user_id, item_id) do update set qty = 1', [a, row.item]);
  await want('one in Storage', null);
  await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [a, row.item]);
  /* a piece the hero's Level can't wear yet is the window's "Future upgrade": gold is never taken over it unasked, and one in the bag has answered it */
  const xp = await one(db, 'select level_xp from public.player_state where user_id = $1 and slot = 0', [a]), level = (n) => db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [a, n]);
  await level(0); await forget();
  if (await one(db, 'select public.hr_item_requirement_unmet($1, 0, $2)', [a, row.item]) === null) problems.push('GC-9 CONTROL: a Level 1 hero can wear ' + row.item);
  await want('a piece for a later Level', 'upgrade');
  await forget(); await give(db, a, row.item, 1);
  await want('a piece for a later Level in the bag', null);
  await drop(); await level(xp); await forget();
  /* a second hero of the same weapon: a stop for each, and for that one alone when the opener is dressed */
  await db.query('insert into public.player_state (user_id, slot, bank_cap, level_xp) select user_id, 1, bank_cap, level_xp from public.player_state where user_id = $1 and slot = 0 on conflict do nothing', [a]);
  await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) select user_id, 1, equip_slot, item_id from public.player_equipment where user_id = $1 and slot = 0 and equip_slot in ('weapon', 'shield') on conflict do nothing", [a]);
  await want('two heroes, the first', 'upgrade');
  await want('two heroes, the second', 'upgrade');
  await want('two heroes, both asked', null);
  await forget(); await dressed(db, a);
  await want('another hero\'s upgrade', 'upgrade');
  /* a worn Rare of a lower item Level: a cache never leads over it, and its choice is still the player's */
  await dressed(db, a, 1); await forget(); await bare();
  const lvl = Number(await one(db, 'select item_level from public.hr_item_levels where item_id = $1', [row.item])), tr = (await rowsOf(db)).traits[0];
  await db.query("insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, worn_slot, worn_equip_slot, worn_at) values ($1, 0, $2, $3, $4, 'rare', $5::jsonb, $6, 1, 1, gen_random_uuid(), 1, 1, 0, $3, now())",
    [a, row.item, row.slot, Math.max(1, lvl - 5), JSON.stringify([{ id: tr.trait, rank: 1 }]), GROUND]);
  await want('over a worn Rare of a lower item Level', 'upgrade');
  await db.query('update public.trait_pieces set item_level = $2 where user_id = $1 and worn_slot = 0', [a, lvl]);
  await forget();
  await want('under a worn Rare of its item Level', null);
  if (await asks(db, a, [{ kind: 'coin', qty: 1 }, { kind: 'trait', trait: tr.trait, rank: 1, slot: tr.slot, base: tr.base }]) !== 'rare') problems.push('GC-9 a Rare does not stop');
  await db.query('delete from public.trait_pieces where user_id = $1 and worn_slot is not null', [a]);
  await dressed(db, a);
  /* no room: gold still comes out, the first reward with no space waits, and what was kept before it is there */
  const cap = Number(await one(db, 'select bank_cap from public.player_state where user_id = $1 and slot = 0', [a]));
  await db.query('delete from public.player_inventory where user_id = $1 and slot = 0', [a]);
  await give(db, a, CACHE_ID, 40);
  const finds = (await db.query('select distinct item_id from public.hr_cache_rows where cache = $1', [CACHE_ID])).rows.map((r) => r.item_id);
  await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) select $1, 0, i.item_id, 1 from public.hr_items i where i.item_id !~ '^cache_' and i.item_id !~ 'key' and i.item_id <> all ($2::text[]) order by i.item_id limit $3", [a, finds, cap - 1]);
  await db.query('delete from public.account_bank where user_id = $1', [a]);
  await db.query("insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i where i.item_id !~ '^cache_' and i.item_id <> all ($2::text[]) order by i.item_id limit public.hr_storage_room_cap($1)", [a, finds]);
  let full = null;
  for (let i = 0; i < 25 && !full && await held(db, a, CACHE_ID) > 1; i++) { await free(); await clear(); const g = await purse(db, a), r = await best(db, a, fee);
    if (!r || r.ok !== true || Object.keys(r.opened.items).length || await purse(db, a) !== g + r.opened.coin - r.opened.fee) { problems.push('GC-9 with no room a press answered ' + brief(r && (r.opened || r))); break; }
    if (r.opened.stop === 'room') full = r; }
  if (!full || full.cache.offer.offers.some((o) => o.kind === 'coin' || o.kind === 'trait')) problems.push('GC-9 no room never stopped the pile: ' + brief(full && full.cache.offer));
  /* one space in Storage takes one kind, and the answer says it is there */
  await db.query('delete from public.account_bank where user_id = $1 and item_id = (select min(item_id) from public.account_bank where user_id = $1)', [a]);
  let put = null;
  for (let i = 0; i < 25 && !put; i++) { await free(); await clear(); await give(db, a, CACHE_ID, 40); const r = await best(db, a, fee); if (r && r.opened && Object.keys(r.opened.items).length) put = r; }
  if (!put || brief(put.opened.stored) !== brief(put.opened.items) || await stored(db, a, Object.keys(put.opened.items)) !== Object.values(put.opened.items).reduce((x, y) => x + Number(y), 0)) problems.push('GC-9 what the bag had no space for reads ' + brief(put && put.opened));
  /* what a press pays for, and every refusal */
  await db.query('delete from public.account_bank where user_id = $1', [a]);   // Storage has room again: only a Rare or an upgrade can stop these piles short
  let poor = null;
  for (let i = 0; i < 12 && (i === 0 || (poor && poor.opened && poor.opened.stop && poor.opened.n <= 2)); i++) {
    await clear(); await free(); await give(db, a, CACHE_ID, 40);
    await db.query('update public.account_wallet set gold = $2 where user_id = $1', [a, fee * 2 + 1]);
    poor = await best(db, a, fee);
    if (!poor || poor.ok !== true || poor.opened.n > 2) problems.push('GC-9 a purse of two fees opened ' + brief(poor && (poor.opened || poor)));
  }
  await clear();
  await db.query('update public.account_wallet set gold = $2 where user_id = $1', [a, GOLD]);
  await db.query('update public.cache_days set opened = $2 where user_id = $1', [a, CACHE.dayMax - 1]);
  const late = await best(db, a, fee);
  if (!late || late.ok !== true || late.opened.n !== 1) problems.push('GC-9 the day\'s last cache opened ' + brief(late && (late.opened || late)));
  await clear();
  const no = async (error, press) => { await free(); const s = await snapshot(db, a), r = await press(); if (!r || r.error !== error || await snapshot(db, a) !== s) problems.push('GC-9 want ' + error + ' and nothing moved, got ' + brief(r && (r.error || r.opened || r))); };
  await no('cache_day_cap', () => best(db, a, fee));
  await db.query('update public.cache_days set opened = 0 where user_id = $1', [a]);
  await no('quote_changed', () => best(db, a, fee - 1));
  await no('bad_idem', () => best(db, a, fee, null));
  await db.query('insert into public.player_item_rules (user_id, slot, item_id, locked) values ($1, 0, $2, true) on conflict (user_id, slot, item_id) do update set locked = true', [a, CACHE_ID]);
  await no('item_locked', () => best(db, a, fee));
  await db.query('delete from public.player_item_rules where user_id = $1', [a]);
  await db.query('update public.account_wallet set gold = $2 where user_id = $1', [a, fee - 1]);
  await no('insufficient_gold', () => best(db, a, fee));
  await db.query('update public.account_wallet set gold = $2 where user_id = $1', [a, GOLD]);
  await db.query("update public.hr_flags set enabled = false where key = 'ground_caches'");
  await no('not_open', () => best(db, a, fee));
  await db.query(ON);
  if (await held(db, b, CACHE_ID) !== 40) problems.push('GC-9 another account\'s caches moved');
  return problems;
}

/* GC-10 ONE BY ONE AT A PLAYER'S PACE (a player on live, 2026-12-28: Open All stopped on "Too many changes at once" after about 15 caches): 40 caches opened and
   kept inside a minute, none refused, the hunt's thirty presses all left; past 120 both presses are refused with nothing moved, the rewards still up */
async function ownRate(boot) {
  const problems = [], { db } = await boot(), { a } = await heroes(db), fee = cacheRowsOf(GROUND, () => 0).fee;
  await give(db, a, CACHE_ID, 60);
  await db.query('delete from public.hr_rate_counters where user_id = $1', [a]);
  for (let i = 0; i < 40; i++) {
    const o = await open(db, a, fee);
    if (!o || o.ok !== true) return [...problems, 'GC-10 cache ' + (i + 1) + ' of a minute answered ' + brief(o)];
    const kept = await pick(db, a, o.cache.offer.id, 0);
    if (!kept || kept.ok !== true) return [...problems, 'GC-10 keeping from cache ' + (i + 1) + ' answered ' + brief(kept)];
  }
  if (await one(db, "select count(*)::int from public.hr_rate_counters where user_id = $1 and bucket = 'rpc:hunt'", [a]) !== 0) problems.push('GC-10 the presses spent the hunt\'s');
  const last = await open(db, a, fee);
  await db.query("update public.hr_rate_counters set n = 240 where user_id = $1 and bucket = 'cache_hand'", [a]);
  const was = await snapshot(db, a), no = await pick(db, a, last.cache.offer.id, 0), no2 = await open(db, a, fee);
  if (no.error !== 'rate_limited' || no2.error !== 'rate_limited' || await snapshot(db, a) !== was) problems.push('GC-10 past the limit it answered ' + brief([no.error, no2.error]));
  if (!(await one(db, "select coalesce(sum(n), 0)::int from public.hr_rejections where user_id = $1 and code = 'rate_limited'", [a]))) problems.push('GC-10 the refusal was not journalled');
  return problems;
}

const OPEN = 'public.hr_cache_open(integer,text,bigint,uuid)', PICK = 'public.hr_cache_pick(integer,uuid,integer,uuid)', MANY = 'public.hr_cache_open_many(integer,text,bigint,uuid)';
const REFUSE = 'public.hr_loot_plan_refusal(text,text)', DRAW = 'public.hr_cache_draw(uuid,integer,text)', UP = 'public.hr_cache_upgrade_for(uuid,integer,text,text[])';
const BEST = 'public.hr_cache_open_best(integer,text,bigint,integer,uuid)', ASKS = 'public.hr_cache_asks(uuid,integer,text,jsonb)';
const MUTANTS = [
  { name: 'no upgrade is guaranteed', fn: DRAW, find: '  if v_up is not null then\n    select array', repl: '  if false then\n    select array', want: /^GC-5 a bare hero was offered no gear/, test: upgrades },
  { name: 'gear always drawn', fn: DRAW, find: 'public.hr_cache_upgrade_for(p_user, p_slot, c.item_id, c.keys) as hero', repl: 'coalesce(public.hr_cache_upgrade_for(p_user, p_slot, c.item_id, c.keys), p_slot) as hero', want: /^GC-5 (a hero who outwears|a bare hero was offered (\w+, no upgrade|no gear))/, test: upgrades },
  { name: 'the Level is not read', fn: UP, find: 'and public.hr_item_requirement_unmet(p_user, h.slot, p_item) is null', repl: 'and true', want: /^GC-5 \S+ \(above Level 60\)/, test: upgrades },
  { name: 'the same item Level is an upgrade', fn: UP, find: '), -1) < l.item_level)', repl: '), -1) <= l.item_level)', want: /^GC-5 (\S+ is an upgrade over itself|a level 60 kit)/, test: upgrades },
  { name: 'the same upgrade every cache', fn: UP, find: 'and not exists (select 1 from public.cache_steered cs where cs.user_id = p_user and cs.slot = h.slot and cs.item_id = p_item and cs.led)', repl: '', want: /^GC-7 .* (still lead|of the next)/, test: steered },
  { name: 'nothing is remembered', fn: DRAW, find: "insert into public.cache_steered (user_id, slot, item_id, led) values (p_user, v_hero, v_up->>'item', true)\n        on conflict (user_id, slot, item_id) do update set led = true, at = excluded.at;", repl: '', want: /^GC-7 \S+ was shown as an upgrade/, test: steered },
  { name: 'the role\'s pieces are drawn afresh', fn: DRAW, find: "case when c.kind = 'gear' then (select cs.at", repl: "case when false then (select cs.at", want: /^GC-7 a piece came again/, test: steered },
  { name: 'an unpaid cache is remembered', fn: OPEN, find: "    if public.hr_cache_day_left(v_uid) < 1 then raise", repl: "    null; exception when others then null; end;\n  perform public.hr_cache_draw(v_uid, p_slot, p_item);\n  begin\n    if public.hr_cache_day_left(v_uid) < 1 then raise", want: /^GC-2 a refused (cache_day_cap|insufficient_gold) moved/, test: refusals },
  { name: 'the fee is never compared', fn: OPEN, find: 'if v_fee is distinct from p_fee then', repl: 'if false then', want: /^GC-2 want quote_changed/, test: refusals },
  { name: 'the day fuse is cut', fn: OPEN, find: 'if public.hr_cache_day_left(v_uid) < 1 then raise', repl: 'if false then raise', want: /^GC-2 want cache_day_cap/, test: refusals },
  { name: 'a second cache over a standing offer', fn: OPEN, find: 'if exists (select 1 from public.cache_offers o where o.user_id = v_uid and o.slot = p_slot) then', repl: 'if false then', want: /^GC-2 want offer_open/, test: refusals },
  { name: 'an empty bag opens', fn: OPEN, find: 'if not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = p_item and i.qty > 0) then', repl: 'if false then', want: /^GC-2 want no_cache/, test: refusals },
  { name: 'another account\'s offer', fn: PICK, find: 'where o.user_id = v_uid and o.slot = p_slot and o.id = p_offer for update', repl: 'where o.id = p_offer for update', want: /^GC-2 want no_offer/, test: refusals },
  { name: 'an offer outlives its pick', fn: PICK, find: 'delete from public.cache_offers where id = v_o.id;', repl: 'perform 1;', want: /^GC-1 (a closed|picking)/, test: played },
  { name: 'a coin offer pays twice', fn: PICK, find: "when 'coin' then jsonb_build_object('gold', (v_one->>'qty')::bigint)", repl: "when 'coin' then jsonb_build_object('gold', 2 * (v_one->>'qty')::bigint)", want: /^GC-1 picking coin/, test: played },
  { name: 'two offers of one kind', fn: DRAW, find: 'select distinct c.kind as k', repl: 'select c.kind as k', want: /^GC-1 the offer is/, test: played },
  { name: 'a piece past its switch', fn: PICK, find: "if v_one->>'kind' = 'trait' and not public.hr_flag_on('trait_pieces') then", repl: 'if false then', want: /^GC-2 want pieces_dark/, test: refusals },
  { name: 'an open plan on bones', fn: REFUSE, find: "then case when exists (select 1 from public.hr_cache_grounds g where g.item_id = p_item) then null else 'not_a_cache' end", repl: 'then null', want: /^GC-2 want not_a_cache/, test: refusals },
  { name: 'a stack with no plan opens', fn: MANY, find: 'or not exists (select 1 from public.hr_cache_plans p where p.plan = v_rule.loot_rule) then', repl: 'or false then', want: /^GC-3 want no_plan under Deposit/, test: planned },
  { name: 'the plan pays past the purse', fn: MANY, find: 'public.hr_purse_of(v_uid) / v_fee', repl: '1000', also: ['public.hr_purse_lock(v_uid) / v_fee', '1000'], want: /^GC-3 a purse of three fees/, test: planned },
  { name: 'the purse is not read again after the wait', fn: MANY, find: 'public.hr_purse_lock(v_uid) / v_fee', repl: '1000', want: /^GC-8 gold for two after the wait/, test: waited },
  { name: 'the room is not read', fn: MANY, find: '> v_room then v_n := v_room; end if;', repl: '> v_room then null; end if;', want: /^GC-6 (a bag at its cap|two free spaces)/, test: room },
  { name: 'a used-up stack keeps its space', fn: MANY, find: '(case when v_n = v_have then 1 else 0 end)', repl: '0', all: true, want: /^GC-6 one cache alone/, test: room },
  { name: 'a find already held takes a space', fn: MANY, find: 'and i.slot = p_slot and i.item_id = c.item_id)', repl: 'and i.slot = p_slot and false)', all: true, want: /^GC-6 finds already held/, test: room },
  { name: 'Storage\'s room is not counted', fn: MANY, find: 'v_room := v_room + greatest(', repl: 'v_room := v_room + 0 * greatest(', want: /^GC-6 a full bag with two spaces in Storage/, test: room },
  { name: 'the day\'s inflow is not asked', fn: MANY, find: "if v_a is not null then raise exception using errcode = 'HRC06'", repl: "if false then raise exception using errcode = 'HRC06'", want: /^GC-6 the day's inflow/, test: room },
  { name: 'a pick with no room closes the offer', fn: PICK, find: "if v_room is null then raise exception using errcode = 'HRC06', message = 'cache_pick: no room'; end if;", repl: "if v_room is null then v_room := '{\"bag\": {}, \"storage\": {}}'; end if;", want: /^GC-6 a pick with no room anywhere/, test: room },
  { name: 'the cheapest reward is kept', fn: BEST, find: 'else coalesce(v.unit, 0) end) desc', repl: 'else coalesce(v.unit, 0) end) asc', want: /^GC-9 kept/, test: keepBest },
  { name: 'a Rare goes by', fn: ASKS, find: "o->>'kind' = 'trait') then return 'rare'", repl: "false) then return 'rare'", want: /^GC-9 .*Rare/, test: keepBest },
  { name: 'an upgrade stops every cache', fn: ASKS, find: 'elsif not h.asked then', repl: 'else', want: /^GC-9 the same piece again/, test: keepBest },
  { name: 'only the opener\'s upgrades stop', fn: ASKS, find: 'where ps.user_id = p_user and w.key', repl: 'where ps.user_id = p_user and ps.slot = p_slot and w.key', want: /^GC-9 (two heroes, the second|another hero)/, test: keepBest },
  { name: 'the pile opens past what was confirmed', fn: BEST, find: 'least(v_have, p_most,', repl: 'least(v_have,', want: /^GC-9 asked for 3 at most/, test: keepBest },
  { name: 'the stop waits for a hero mid-save', fn: ASKS, find: 'for key share skip locked', repl: 'for key share', want: /^GC-9 the stop waits/, test: keepBest },
  { name: 'a later Level\'s upgrade is sold unasked', fn: ASKS, find: 'w.key = any (v_keys)', repl: 'w.key = any (v_keys) and public.hr_item_requirement_unmet(p_user, ps.slot, v_item) is null', want: /^GC-9 a piece for a later Level:/, test: keepBest },
  { name: 'a copy in Storage is not counted', fn: ASKS, find: 'where b.user_id = p_user and b.item_id = v_item), 0)', repl: 'where false), 0)', want: /^GC-9 one in Storage/, test: keepBest },
  { name: 'a worn Rare is never questioned', fn: ASKS, find: 'coalesce((select tp.item_level', repl: 'coalesce((select 999', want: /^GC-9 over a worn Rare/, test: keepBest },
  { name: 'a pile with no room pays for nothing', fn: BEST, find: "is null then v_stop := 'room'; v_one := null;", repl: 'is null then null;', want: /^GC-9 (no room never|with no room)/, test: keepBest },
  { name: 'the pile is paid past the purse', fn: BEST, find: 'public.hr_purse_lock(v_uid) / v_fee', repl: '1000', want: /^GC-9 (a purse of two fees|want insufficient_gold)/, test: keepBest },
  { name: 'the pile opens past the day', fn: BEST, find: ', public.hr_cache_day_left(v_uid))::int', repl: ')::int', want: /^GC-9 (the day's last cache|want cache_day_cap)/, test: keepBest },
  { name: 'a locked pile opens', fn: BEST, find: 'and r.locked) then', repl: 'and false) then', want: /^GC-9 want item_locked/, test: keepBest },
  { name: 'a pile opens over a standing offer', fn: BEST, find: 'if exists (select 1 from public.cache_offers o', repl: 'if false and exists (select 1 from public.cache_offers o', want: /^GC-9 want offer_open/, test: keepBest },
  { name: 'one by one spends the hunt\'s presses', fn: OPEN, find: "public.hr_rate_ok(v_uid, 'cache_hand', 240, interval '1 minute')", repl: "public.hr_rpc_gate('hunt')", want: /^GC-10 /, test: ownRate },
  { name: 'keeping has no limit', fn: PICK, find: "if not public.hr_rate_ok(v_uid, 'cache_hand', 240, interval '1 minute')", repl: 'if false', want: /^GC-10 past the limit/, test: ownRate },
];

async function main() {
  const arg = (k) => (process.argv.find((x) => x.startsWith(k)) || '').slice(k.length);
  if (process.argv.includes('--mutate')) {
    const list = MUTANTS.filter((m) => m.name.includes(arg('--mutant=')));
    let escaped = 0;
    for (const m of list) {
      const boot = async () => {
        const b = await bootReplay();
        const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
        if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
        if (m.also && !def.includes(m.also[0])) throw new Error('HARNESS: ' + m.fn + ' has no ' + m.also[0]);
        const cut = m.all ? def.split(m.find).join(m.repl) : def.replace(m.find, () => m.repl);
        await b.db.exec(m.also ? cut.replace(m.also[0], () => m.also[1]) : cut);
        return b;
      };
      let got = [];
      try { got = await m.test(boot); } catch (e) { got = [String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.find((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'ground-caches-db --mutate: ' + escaped + ' ESCAPED' : 'ground-caches-db --mutate: ' + list.length + '/' + list.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = [], only = arg('--case=');
  for (const c of [played, refusals, planned, room, waited, drops, upgrades, steered, keepBest, ownRate]) { if (only && only !== c.name) continue; problems.push(...await c(() => bootReplay())); await closeReplays(); }
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'ground-caches-db: ' + problems.length + ' FAILED' : 'ground-caches-db: green (opened, every kind picked once, opened by plan, every refusal moves nothing, each ground drops its own)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
