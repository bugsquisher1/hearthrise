#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/steam-demo.mjs — THE FREE STEAM DEMO ENDS AT ITS LEVEL, TRADES WITH NOBODY, CLOSES WITH ONE SWITCH, AND BUYING THE GAME LIFTS ALL OF IT
//   (supabase/migrations/2521-steam-demo.sql, src/shell/windows/play-cap-door.js; Tyler 2026-12-24; S-371).
//
//   node tests/steam-demo.mjs            the guard (every arm), on the replayed chain, through the verbs a player calls
//   node tests/steam-demo.mjs --mutate   each planted break in a live body turns its arm red
//
//   SD-RULE    the words name the server's last Level, every refusal has its words, and both ends open the popup, a party's held seat too
//   SD-START   one Level under the end a demo hero hunts; at it Enter, a gathering or training start behind the pointer's trigger, both job verbs and
//              its party seat are demo_over and nothing opens; a hunt under way is not touched; an account made by email plays on at the same Level
//   SD-TRADE   a demo account lists, buys, orders and sells nothing (stacks and pieces): demo_no_trade, and no gold, goods, listing or sale moves;
//              its goods and its piece never reach somebody's Wanted order, and its Sell plan goes to the shop
//   SD-GIFT    a Rare is not given by a demo account, nor to one: demo_no_gift, and the piece stays
//   SD-CHANGE  a hunt under way changes ground only where the hero could start one
//   SD-WIPE    once a wipe is announced, an account the demo made is held from trade and gifts though it bought the game: wipe_hold; its resting
//              order and listing are passed over, not in anybody's way; an account made by email trades on
//   SD-CLOSED  the switch off: every hero of a demo account is demo_closed, whatever its Level, and its heroes are all still there
//   SD-BOUGHT  the full game's sign-in on record: the same hero starts and trades, with the demo closed too
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
//
// mutant-anchors: supabase/migrations/2521-steam-demo.sql
// mutant-writes-tree: no — each mutant is planted on the chain end inside a rolled-back transaction
// ci-step: db-replay-16 | Steam demo - ends at its Level, no trade, one switch closes it, the full game lifts it
// ci-run: node tests/steam-demo.mjs
// ci-run: node tools/mutant-gate.mjs node tests/steam-demo.mjs --mutate
//
// WHAT IT CANNOT PROVE: the real Steam's word that a copy was bought (tests/steam-sign-in.mjs SI-DEMO holds how game_at is written).
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { REFUSAL_WORDS } from '../src/data/refusal-words.js';
import { playCapOf } from '../src/shell/intent-words.js';

const DEMO_LEVEL_END = 20;   // Tyler 2026-12-24

const D = '000000c0-0000-4000-a000-000002521001', E = '000000c0-0000-4000-a000-000002521002';   // the demo's account, and one made by email
const STEAM = { [D]: '76561198000025211', [E]: '76561198000025212' };
const HELD = ['demo_no_trade', 'wipe_hold'];
const key = () => crypto.randomUUID();
const js = (v) => JSON.stringify(v).slice(0, 200);
const one = async (db, sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };

/** As PostgREST calls it. */
async function as(db, uid, sql, p) {
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { return await one(db, sql, p); }
  finally { await db.exec('reset role').catch(() => {}); await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)").catch(() => {}); }
}
const said = (r) => (r && r.ok === true ? 'ok' : r && r.error);

async function world(db) {
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query("update public.hr_flags set enabled = true where key in ('steam_demo', 'trade_jobs', 'work_benches', 'trait_pieces')");
  for (const uid of [D, E]) {
    await db.query('insert into auth.users (id) values ($1)', [uid]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'steam-demo') on conflict (user_id) do nothing", [uid]);
    await db.query('insert into public.steam_links (steam_id, user_id, made_by_demo) values ($1, $2, $3)', [STEAM[uid], uid, uid === D]);
    const c = await as(db, uid, 'select public.hr_create_character(0)');
    if (!c || c.ok !== true) throw new Error('HARNESS: hr_create_character answered ' + js(c));
    const n = await as(db, uid, 'select public.hr_character_name_set(0, $1, $2::uuid)', ['Demo ' + (uid === D ? 'Aldra' : 'Bremm'), key()]);
    if (!n || n.ok !== true) throw new Error('HARNESS: naming answered ' + js(n));
  }
  await db.query('delete from public.hr_rate_counters');
  const ground = 'millrace_sewer';
  const w = { ground };
  w.level = async (uid, lv) => {
    const xp = await one(db, 'select min(x)::bigint from (select (n * 50)::bigint x from generate_series(0, 200000) n) q where public.hr_char_level(x) >= $1', [lv]);
    await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [uid, xp]);
    const got = await one(db, 'select public.hr_level_of($1, 0)', [uid]);
    if (got !== lv) throw new Error('HARNESS: Level ' + got + ', not ' + lv);
  };
  w.enter = (uid) => as(db, uid, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [ground, '[]', key()]);
  w.job = (uid) => as(db, uid, 'select public.hr_trade_job_start(0, $1, 1, 0, $2::uuid)', ['no_such_recipe', key()]);
  w.order = (uid) => as(db, uid, 'select public.hr_trade_order_start(0, $1, 1, 0, $2::uuid)', ['no_such_recipe', key()]);
  /* the pointer's trigger: what the engine's town verb and training pass through */
  w.point = async (uid) => {
    await db.query('savepoint sd');
    try { await db.query("update public.player_state set active_kind = 'artisan', active_id = 'steam-demo-probe' where user_id = $1 and slot = 0", [uid]); return 'ok'; } catch (e) { return e.message; }
    finally { await db.query('rollback to savepoint sd'); }
  };
  w.seat = (uid) => one(db, 'select public.hr_play_refusal($1, 0, null, $2)', [uid, key()]);
  w.open = (uid) => one(db, 'select count(*)::int from public.hunt_sessions where user_id = $1 and ended_at is null', [uid]);
  /* every way to write a trade or a gift, straight at the tables each verb writes, on each side: the verbs' own doors come first and are their tests' */
  w.trades = async (uid) => {
    const out = {};
    for (const [t, who] of [['market_listings', 'user_id'], ['market_sales', 'buyer_user_id'], ['market_sales', 'seller_user_id'], ['market_piece_listings', 'user_id'],
      ['market_piece_sales', 'buyer_user_id'], ['market_piece_sales', 'seller_user_id'], ['market_wanted', 'user_id'], ['trait_piece_gifts', 'from_user'], ['trait_piece_gifts', 'to_user']]) {
      await db.query('savepoint sd');
      try { await db.query(`insert into public.${t} (${who}) values ($1)`, [uid]); out[t + '.' + who] = 'ok'; } catch (e) { out[t + '.' + who] = e.code === 'HR000' && HELD.includes(e.message) ? e.message : 'past it'; }
      finally { await db.query('rollback to savepoint sd'); }
    }
    return out;
  };
  w.change = (uid, to) => as(db, uid, 'select public.hr_hunt_change(0, $1, $2::uuid)', [to, key()]);
  /* the Market, open, with a purse and some goods for both */
  w.market = async () => {
    await db.query('update public.hr_market_config set enabled = true, min_level = 1, min_skill_level = 1');
    for (const u of [D, E]) await db.query('select public.hr_purse_move($1, 1000000, 0)', [u]);
    w.item = (await db.query(`select m.item_id, greatest(m.floor_each, v.unit + 1)::text as each, v.unit from public.hr_market_items m join public.hr_hunt_vendor_value v on v.item_id = m.item_id
      where m.listable and v.unit > 0 and v.unit + 1 between 2 and m.ceiling_each and not exists (select 1 from public.hr_trade_recipes t where t.face = m.item_id)
        and m.item_id not in (select item_id from public.hr_item_slots) and public.hr_loot_plan_refusal(m.item_id, 'sell') is null order by m.item_id limit 1`)).rows[0];
    for (const u of [D, E]) await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 20) on conflict (user_id, item_id) do update set qty = 20', [u, w.item.item_id]);
    for (const u of [D, E]) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 20) on conflict (user_id, slot, item_id) do update set qty = 20', [u, w.item.item_id]);
  };
  const engine = async (sql, p) => { await db.exec('set role hr_engine'); try { return await one(db, sql, p); } finally { await db.exec('reset role').catch(() => {}); } };
  w.want = (uid, n = 5) => engine('select public.hr_market_want_place($1, 0, $2::uuid, $3, $4::bigint, $5::bigint)', [uid, key(), w.item.item_id, n, w.item.each]);
  w.list = async (uid, n = 5) => engine('select public.hr_market_list($1, 0, null, $2::uuid, \'storage\', $3, $4::bigint, $5::bigint)', [uid, key(), w.item.item_id, n, w.item.each]);
  w.purse = (uid) => one(db, 'select public.hr_purse_of($1)::text', [uid]);
  w.has = (uid) => one(db, 'select (coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0) + coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0))::int', [uid, w.item.item_id]);
  /* a Rare found with the other's hero in the hunt, both friends: what hr_piece_give asks for */
  w.rare = async (from, to) => {
    const id = key();
    await db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid)) on conflict do nothing', [from, to]);
    await db.query(`insert into public.trait_pieces (id, user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values ($1, $2, 0, 'iron_sword', 'weapon', 10, 'rare', '["sd_trait"]', $3, 0, 1, gen_random_uuid(), 0, 1000)`, [id, from, ground]);
    await db.query("insert into public.trait_piece_seats (piece_id, user_id, to_user, to_slot, base, item_level, until_at) values ($1, $2, $3, 0, 'iron_sword', 10, now() + interval '1 day')", [id, from, to]);
    return id;
  };
  w.give = async (from, to, id) => {
    await db.query('savepoint sd');
    try { return await as(db, from, 'select public.hr_piece_give(0, $1::uuid, $2::uuid, 0, $3::uuid)', [id, to, key()]); }
    catch (e) { await db.query('rollback to savepoint sd'); return { ok: false, error: 'raised ' + e.message }; }
  };
  w.owner = (id) => one(db, 'select user_id from public.trait_pieces where id = $1', [id]);
  w.wantPiece = (uid, each) => engine("select public.hr_market_want_piece_place($1, 0, $2::uuid, 'weapon', '{}'::text[], 1, 'rare', $3::bigint)", [uid, key(), each]);
  w.listPiece = (uid, id, ask) => engine('select public.hr_market_piece_list($1, 0, $2::uuid, $3::uuid, $4::bigint)', [uid, key(), id, ask]);
  return w;
}

/* Every start this hero can make, and what each answers. */
const starts = async (w, uid) => ({ enter: said(await w.enter(uid)), job: said(await w.job(uid)), order: said(await w.order(uid)), point: await w.point(uid), seat: said(await w.seat(uid)) });

/* the hold comes off as the wipe takes it off (2027-02-25-character-wipe.sql, its last step) */
const asWipe = async (db) => { await db.query("select set_config('hr.char_wipe', 'done', true)"); await db.query("update public.hr_flags set enabled = false where key = 'wipe_announced'"); await db.query("select set_config('hr.char_wipe', '', true)"); };

const ARMS = {
  async 'SD-RULE'(db, w, no) {
    const end = await one(db, 'select level_end from public.hr_demo_rule');
    if (end !== DEMO_LEVEL_END) no('the server ends at Level ' + end + ', Tyler said ' + DEMO_LEVEL_END);
    if (!String(REFUSAL_WORDS.demo_over).includes('Level ' + end + '.')) no('the words name another Level: ' + REFUSAL_WORDS.demo_over);
    for (const c of ['demo_over', 'demo_closed']) if (playCapOf({ ok: false, error: c }) !== c || playCapOf({ ok: false, error: 'not_ready', seats: [{ name: 'A', error: c }] }) !== c) no(c + ' opens no popup');
    for (const c of ['demo_over', 'demo_closed', 'demo_no_trade', 'demo_no_gift', 'wipe_hold']) if (!REFUSAL_WORDS[c]) no(c + ' has no words');
    if (await one(db, "select ready from public.hr_gm_switch_list where key = 'steam_demo'") === undefined) no('the Game Master has no switch for it');
  },
  async 'SD-START'(db, w, no) {
    await w.level(D, DEMO_LEVEL_END - 1);
    const under = await starts(w, D);
    if (Object.values(under).some((v) => String(v).startsWith('demo_'))) no('one Level under the end: ' + js(under));
    if (under.enter !== 'ok') no('a demo hero under the end could not hunt: ' + under.enter);
    await w.level(D, DEMO_LEVEL_END);
    if (await w.open(D) !== 1) no('reaching the end closed the hunt under way');
    await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1", [D]);
    await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [D]);
    await db.query("select set_config('hr.play_stopped', '', true)");   // the pointer's trigger takes a start after a stop in one transaction for the same play
    const at = await starts(w, D);
    for (const [k, v] of Object.entries(at)) if (v !== 'demo_over') no('at the end, ' + k + ' answered ' + v);
    const r = await w.enter(D);
    if (r.level_end !== DEMO_LEVEL_END) no('the refusal names Level ' + r.level_end);
    if (await w.open(D)) no('a refused start opened a hunt');
    await w.level(E, DEMO_LEVEL_END + 5);
    if (said(await w.enter(E)) !== 'ok') no('an account made by email was stopped at Level ' + (DEMO_LEVEL_END + 5));
  },
  async 'SD-TRADE'(db, w, no) {
    for (const [t, v] of Object.entries(await w.trades(D))) if (v !== 'demo_no_trade') no('a demo account wrote ' + t);
    for (const [t, v] of Object.entries(await w.trades(E))) if (HELD.includes(v)) no('an account made by email is refused ' + t);
    /* and through the verbs, whole: the refusal is an answer, and nothing moved */
    await w.level(D, DEMO_LEVEL_END - 1);
    await w.market();
    const before = await w.purse(D);
    let r = await w.want(D);
    if (said(r) !== 'demo_no_trade') no('an order answered ' + js(r));
    if (await one(db, 'select count(*)::int from public.market_wanted where user_id = $1', [D])) no('a refused order rests');
    /* somebody else's resting order: neither a listing nor a Sell plan of the demo's fills it */
    r = await w.want(E);
    if (said(r) !== 'ok') { no('HARNESS an order made by email answered ' + js(r)); return; }
    r = await w.list(D);
    if (said(r) !== 'demo_no_trade') no('selling into an order answered ' + js(r));
    if (await w.purse(D) !== before || await w.has(D) !== 40) no('a refused trade moved gold or goods');
    await db.query("insert into public.player_item_rules (user_id, slot, item_id, loot_rule) values ($1, 0, $2, 'sell')", [D, w.item.item_id]);
    try { r = await as(db, D, 'select public.hr_loot_dispatch(0, $1::uuid)', [key()]); } catch (e) { no('a demo hero\'s Sell plan failed: ' + e.message); return; }
    if (said(r) !== 'ok' || js(r.to_players) !== '{}' || Number(r.sold.gold) !== 20 * Number(w.item.unit)) no('a demo hero\'s Sell plan answered ' + js(r));
    if (await one(db, 'select qty_left::int from public.market_wanted where user_id = $1', [E]) !== 5) no('the demo filled an order');
    /* a piece the same */
    r = await w.wantPiece(E, 20000);
    if (said(r) !== 'ok') { no('HARNESS a piece order answered ' + js(r)); return; }
    const p = await w.rare(D, E);
    r = await w.listPiece(D, p, 20000);
    if (said(r) !== 'demo_no_trade' || await w.owner(p) !== D) no('a piece sold into an order answered ' + js(r));
    if (await one(db, 'select (select count(*) from public.market_sales where seller_user_id = $1 or buyer_user_id = $1) + (select count(*) from public.market_piece_sales where seller_user_id = $1 or buyer_user_id = $1)', [D]) != 0) no('a sale names the demo account');
  },
  async 'SD-GIFT'(db, w, no) {
    for (const [from, to, what] of [[D, E, 'from'], [E, D, 'to']]) {
      const id = await w.rare(from, to), r = await w.give(from, to, id);
      if (said(r) !== 'demo_no_gift' || await w.owner(id) !== from) no('a Rare ' + what + ' a demo account answered ' + js(r));
    }
    await db.query('update public.steam_links set game_at = now() where user_id = $1', [D]);
    await db.query("update public.hr_flags set enabled = false where key = 'steam_demo'");
    await asWipe(db);   // as the wipe leaves it
    const id = await w.rare(E, D), r = await w.give(E, D, id);
    if (said(r) !== undefined && said(r) !== 'ok' || await w.owner(id) !== D) no('after buying the game a gift answered ' + js(r));
  },
  async 'SD-CHANGE'(db, w, no) {
    await w.level(D, DEMO_LEVEL_END - 1);
    if (said(await w.enter(D)) !== 'ok') { no('HARNESS the demo hero could not hunt'); return; }
    const to = await one(db, 'select g.hunt_id from public.hr_hunt_grounds g join public.hr_hunt_travel t on t.hunt_id = g.hunt_id where g.hunt_id <> $2 and public.hr_hunt_admit($1::uuid, 0, g.hunt_id) is null order by 1 limit 1', [D, w.ground]);
    const at = () => one(db, 'select change_to from public.hunt_sessions where user_id = $1 and ended_at is null', [D]);
    await w.level(D, DEMO_LEVEL_END + 5);
    if (said(await w.change(D, to)) !== 'demo_over') no('past the end the ground changed');
    await w.level(D, DEMO_LEVEL_END - 1);
    await db.query("update public.hr_flags set enabled = false where key = 'steam_demo'");
    if (said(await w.change(D, to)) !== 'demo_closed') no('with the demo closed the ground changed');
    if (await at() !== null || await w.open(D) !== 1) no('a refused change touched the hunt');
    await db.query("update public.hr_flags set enabled = true where key = 'steam_demo'");
    if (said(await w.change(D, to)) !== 'ok' || await at() !== to) no('under the end the ground could not change');
  },
  async 'SD-WIPE'(db, w, no) {
    await w.level(D, DEMO_LEVEL_END);
    await w.market();
    /* the demo is open, so the hold is on and can't come off; it stays when the demo closes, until the wipe turns it off */
    const hold = () => one(db, "select enabled from public.hr_flags where key = 'wipe_announced'");
    const off = async (wipe) => { await db.query('savepoint off'); try { if (wipe) await db.query("select set_config('hr.char_wipe', 'done', true)"); await db.query("update public.hr_flags set enabled = false where key = 'wipe_announced'"); await db.query("select set_config('hr.char_wipe', '', true)"); return true; } catch { await db.query('rollback to savepoint off'); return false; } };
    await db.query("update public.hr_flags set enabled = false where key = 'steam_demo'");
    if (await off()) { no('with the demo closed its accounts were freed before the wipe'); return; }
    if (!await off(true)) { no('the wipe could not turn the hold off'); return; }
    await db.query("update public.hr_flags set enabled = true where key = 'steam_demo'");
    if (await hold() !== true) no('the demo is open with its accounts free to trade once bought');
    if (await off()) { no('the hold came off under an open demo'); return; }
    await db.query("update public.hr_flags set enabled = false where key = 'steam_demo'");
    if (await hold() !== true) no('closing the demo let its accounts trade');
    if (await off()) { no('with the demo closed its accounts were freed before the wipe'); return; }
    if (!await off(true)) { no('the wipe could not turn the hold off'); return; }
    await db.query('update public.steam_links set game_at = now() where user_id = $1', [D]);
    const free = await w.trades(D);
    if (Object.values(free).some((v) => HELD.includes(v))) no('an account that bought the game is held with no wipe announced: ' + js(free));
    /* what rested before the announcement: an order and a listing, a stack's and a piece's */
    const pD = await w.rare(D, E), pE = await w.rare(E, D);
    for (const [what, r] of [['order', await w.want(D)], ['piece order', await w.wantPiece(D, 20000)]]) if (said(r) !== 'ok') { no('HARNESS the ' + what + ' answered ' + js(r)); return; }
    await db.query("update public.hr_flags set enabled = true where key = 'wipe_announced'");
    for (const [t, v] of Object.entries(await w.trades(D))) if (v !== 'wipe_hold') no('once a wipe is announced a kept account wrote ' + t);
    for (const [t, v] of Object.entries(await w.trades(E))) if (HELD.includes(v)) no('an account made by email is held: ' + t);
    let r = await w.list(E);
    if (said(r) !== 'ok' || await one(db, 'select count(*)::int from public.market_listings where user_id = $1', [E]) !== 1) no('a held order stopped somebody\'s listing: ' + js(r));
    r = await w.listPiece(E, pE, 20000);
    if (said(r) !== 'ok' || await w.owner(pE) !== E) no('a held piece order stopped somebody\'s listing: ' + js(r));
    for (const [from, to, id] of [[D, E, pD], [E, D, await w.rare(E, D)]]) { r = await w.give(from, to, id); if (said(r) !== 'wipe_hold' || await w.owner(id) !== from) no('a gift answered ' + js(r)); }
    /* its resting listings are passed over by an order, and refuse the one who buys them by name */
    await db.query('delete from public.market_listings');
    await asWipe(db);
    await db.query('delete from public.market_wanted');
    await db.query('update public.trait_pieces set escrow = null');
    await db.query('delete from public.market_piece_listings');
    for (const [what, x] of [['listing', await w.list(D)], ['piece listing', await w.listPiece(D, pD, 20000)]]) if (said(x) !== 'ok') { no('HARNESS the ' + what + ' answered ' + js(x)); return; }
    await db.query("update public.hr_flags set enabled = true where key = 'wipe_announced'");
    r = await w.want(E);
    if (said(r) !== 'ok' || await one(db, 'select qty_left::int from public.market_wanted where user_id = $1 and kind = \'item\'', [E]) !== 5) no('a held listing met an order: ' + js(r));
    r = await w.wantPiece(E, 20000);
    if (said(r) !== 'ok' || await w.owner(pD) !== D) no('a held piece listing met an order: ' + js(r));
    if (await one(db, 'select count(*)::int from public.market_sales') + await one(db, 'select count(*)::int from public.market_piece_sales')) no('something was sold');
  },
  async 'SD-CLOSED'(db, w, no) {
    await db.query("update public.hr_flags set enabled = false where key = 'steam_demo'");
    const at = await starts(w, D);
    for (const [k, v] of Object.entries(at)) if (v !== 'demo_closed') no('closed, ' + k + ' answered ' + v);
    const l = await as(db, D, 'select public.hr_load(0)');
    if (!l || l.ok !== true) no('a demo hero could not be looked at after the close: ' + js(l));
    if (said(await w.enter(E)) !== 'ok') no('the close stopped an account made by email');
  },
  async 'SD-BOUGHT'(db, w, no) {
    await w.level(D, DEMO_LEVEL_END);
    await db.query("update public.hr_flags set enabled = false where key = 'steam_demo'");
    await db.query('update public.steam_links set game_at = now() where user_id = $1', [D]);
    const at = await starts(w, D);
    if (at.enter !== 'ok' || Object.values(at).some((v) => String(v).startsWith('demo_'))) no('after buying the game: ' + js(at));
    await asWipe(db);   // as the wipe leaves it
    if (Object.values(await w.trades(D)).some((v) => HELD.includes(v))) no('after buying the game trade is refused');
  },
};

const inBody = (sig, from, to) => async (db) => {
  const def = (await db.query('select pg_get_functiondef($1::regprocedure) d', ['public.' + sig])).rows[0].d.replace(/\r\n/g, '\n');
  if (def.split(from).length !== 2) throw new Error('HARNESS: ' + sig + ' does not hold exactly one ' + JSON.stringify(from));
  await db.exec(def.replace(from, () => to));
};
const PLAY = 'hr_play_refusal(uuid,integer,bytea,uuid)', JOB = 'hr_trade_job_start(integer,text,integer,bigint,uuid)', ORDER = 'hr_trade_order_start(integer,text,bigint,bigint,uuid)';
const WHY = 'hr_demo_refusal(uuid,integer)', WHO = 'hr_demo_account(uuid)', TRADE = 'hr_demo_no_trade()', HOLD = 'hr_trade_held(uuid)', GIVE = 'hr_piece_give(integer,uuid,uuid,integer,uuid)';
const TAKE = 'hr_market_wanted_take(uuid,text,bigint,bigint,boolean,bigint,integer)';
const over = (who) => ' or public.hr_trade_held(' + who + ') is not null';
const MUTANTS = [
  ['SD-RULE', 'the server ends at another Level', (db) => db.query('update public.hr_demo_rule set level_end = level_end + 1')],
  ['SD-START', 'hunts forget the demo', inBody(PLAY, 'if public.hr_demo_refusal(p_uid, p_slot) is not null then', 'if false then')],
  ['SD-START', 'a job forgets the demo', inBody(JOB, 'if public.hr_demo_refusal(auth.uid(), p_slot) is not null', 'if false')],
  ['SD-START', 'an order forgets the demo', inBody(ORDER, 'if public.hr_demo_refusal(auth.uid(), p_slot) is not null', 'if false')],
  ['SD-START', 'the end comes a Level late', inBody(WHY, '>= v_end', '> v_end')],
  ['SD-START', 'everybody is a demo account', inBody(WHO, 'l.made_by_demo and ', '')],
  ['SD-TRADE', 'trade is open', inBody(TRADE, 'if v_why is not null', 'if false')],
  ['SD-TRADE', 'one table is forgotten', (db) => db.exec('drop trigger hr_demo_no_trade on public.market_piece_sales')],
  ['SD-TRADE', 'only the first side of a trade is asked', inBody(TRADE, 'foreach v_col in array tg_argv loop', 'foreach v_col in array tg_argv[0:0] loop')],
  ['SD-TRADE', 'a Sell plan meets the players\' orders', inBody(TAKE, over('p_seller'), '')],
  ['SD-GIFT', 'a gift is not asked', inBody(GIVE, 'if coalesce(public.hr_trade_held(v_uid), public.hr_trade_held(p_to_user)) is not null then', 'if false then')],
  ['SD-GIFT', 'only the giver is asked', inBody(GIVE, 'if coalesce(public.hr_trade_held(v_uid), public.hr_trade_held(p_to_user)) is not null then', 'if public.hr_trade_held(v_uid) is not null then')],
  ['SD-CHANGE', 'a change of ground is not asked', inBody('hr_hunt_change(integer,text,uuid)', 'v_r := public.hr_demo_refusal(v_uid, p_slot);', '')],
  ['SD-WIPE', 'buying the game frees a kept account before a wipe', inBody(HOLD, "when public.hr_flag_on('wipe_announced') then 'wipe_hold'", '')],
  ['SD-WIPE', 'kept accounts are always held', inBody(HOLD, "when public.hr_flag_on('wipe_announced') then", 'when true then')],
  ['SD-WIPE', 'the demo opens without the hold', inBody('hr_demo_flags()', "if new.key = 'steam_demo' and new.enabled then", 'if false then')],
  ['SD-WIPE', 'the hold comes off under an open demo', inBody('hr_demo_flags()', 'and public.hr_demo_hold_stays() then', 'and false then')],
  ['SD-WIPE', 'the hold comes off once the demo closes', inBody('hr_demo_hold_stays()', 'or exists (select 1 from public.steam_links l where l.made_by_demo)', '')],
  ['SD-WIPE', 'the wipe cannot take it off', inBody('hr_demo_hold_stays()', "<> 'done'", "<> 'never'")],
  ['SD-WIPE', 'a held order is met', inBody(TAKE, over('v_w.user_id'), '')],
  ['SD-WIPE', 'a held piece order is met', inBody('hr_market_piece_list(uuid,integer,uuid,uuid,bigint)', over('v_w.user_id'), '')],
  ['SD-WIPE', 'a held listing is met', inBody('hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)', over('v_l.user_id'), '')],
  ['SD-WIPE', 'a held piece listing is met', inBody('hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)', over('v_l.user_id'), '')],
  ['SD-CLOSED', 'the switch is not read', inBody(WHY, "if not public.hr_flag_on('steam_demo') then", 'if false then')],
  ['SD-BOUGHT', 'buying the game changes nothing', inBody(WHO, ' and l.game_at is null', '')],
];

async function run(db, names, plant) {
  const reds = [];
  for (const name of names) {
    await db.query('begin');
    try {
      const w = await world(db);
      if (plant) await plant(db);
      await ARMS[name](db, w, (m) => reds.push(name + ' ' + m));
    } finally { await db.query('rollback'); }
  }
  return reds;
}

async function main() {
  const { db } = await bootReplay();
  const names = Object.keys(ARMS);
  const clean = await run(db, names);
  for (const r of clean) console.error('FAIL ' + r);
  if (!process.argv.includes('--mutate')) {
    if (!clean.length) console.log('ok   steam-demo: ' + names.length + ' arms green');
    return clean.length ? 1 : 0;
  }
  if (clean.length) { console.error('HARNESS the clean run is red'); return 2; }
  let missed = 0;
  for (const [arm, what, plant] of MUTANTS) {
    const reds = await run(db, [arm], plant);
    console.log((reds.length ? 'caught ' : 'MISSED ') + arm + ' ' + what + (reds.length ? '  -> ' + reds[0].slice(0, 140) : ''));
    if (!reds.length) missed++;
  }
  console.log('steam-demo: ' + (MUTANTS.length - missed) + '/' + MUTANTS.length + ' mutants caught');
  return missed ? 1 : 0;
}

if (isMain(import.meta.url)) {
  let code;
  try { code = await main(); } catch (e) { console.error('HARNESS ' + ((e && e.stack) || e)); code = 2; }
  await closeReplays();
  process.exit(code);
}
