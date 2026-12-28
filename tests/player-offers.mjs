#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/player-offers.mjs — TRADE BETWEEN PLAYERS: A WEIGHHOUSE LISTING RESERVED FOR ONE PLAYER (audit 2026-11-29 R-08;
//   supabase/migrations/1092-market-reserved.sql; docs/design/redesign/13-market.md 2.10 "list for a friend"; CLAUDE.md §1, §6).
//
//   node tests/player-offers.mjs                 the guard (the replayed chain, the real edge market verbs, the real client modules)
//   node tests/player-offers.mjs --arm=PO-X      one arm
//   node tests/player-offers.mjs --mutate        every planted defect must turn an arm red (--mutant=<part of a name>)
//
// ci-step: in-page-7 | Trade between players - an offer is a listing only the named player sees and takes, on the book's own rules
// ci-run: node tests/player-offers.mjs
// ci-run: node tools/mutant-gate.mjs node tests/player-offers.mjs --mutate
//
// mutant-anchors: supabase/migrations/1092-market-reserved.sql supabase/migrations/1129-press-keys-hold.sql supabase/migrations/3110-offer-names.sql src/session/offer-intents.js src/shell/windows/market/offers.js
//
// THE FIXTURE: three accounts, each one fresh hero: A (the seller, Storage stocked), B (the friend, a hero name the server knows),
// C (a stranger). The market switched on at Level 1 (the eligibility rule is tests/market-v2.mjs M5b's). Every write goes the way
// the game sends it: an offer and a decline through src/session/offer-intents.js to the client RPCs as the signed-in player; a
// take and a cancel through src/session/market-intents.js and the REAL edge verbs (hr-accrue request.js + market.js) as hr_engine.
//   PO-OFFER   A offers 6 by B's hero name typed in another case: the envelope is taken as the character, the answer names B by
//              the SERVER's name, the row is reserved for B, A's Storage and purse move by the units and the fee, one ledger row
//              says reserved and names no account
//   PO-HIDDEN  the open book (browse, the item page and its summary, through the edge) shows no trace of it to C or to B; C's buy
//              is gone and C's decline is gone, nothing moves; A's own buy is own_listing
//   PO-VIEW    hr_offer_view both ways (the server's names, no account id), nothing for C; the model (market-news.js offersOf)
//   PO-TAKE    B takes 4 into Storage and 1 into the bag (BOTH DELIVERIES; the bag one settles first on the edge) at the offer's
//              price: Σ purses + cut + fees and Σ bags + Storage + escrow conserved, the cut is the book's, the receipt is marked
//              reserved, the price history (daily row, last sold) never sees it, one ledger row a side
//   PO-DECLINE B declines the rest: home to A's Storage, one ledger row on A, A's History says declined; the same key replays and
//              moves nothing
//   PO-FORGED  what a hostile client can send: a max_each under the ask (refused, nothing moves) or far over it (pays the ask, not
//              the max); a count over the offer; a price under the shop's bid or over the ceiling; a name nobody has, oneself, too
//              long; a key reused for another friend (intent_mismatch) or the same request (replayed, one listing); a block; the
//              11th open offer to one player; a Game Master's walled account as the recipient; the account-trusting body and the engine verb called as a client (refused); the
//              reservation changed or cleared under the table
//   PO-PANEL   the Trade tab's presses (src/shell/windows/market/offers.js actOffers) on the real session layer: Offer sends what
//              the form holds; an answer lost on the way back keeps its key, so the second press is replayed (one listing)
//   PO-ASK     Take asks first, as Buy does (played 2026-12-23: one press paid the whole offer, and the row said only the price each): the
//              first press moves nothing and names the total, the second takes it; Cancel, or an offer that moved, asks anew; a lost
//              answer's retry does not ask twice
//   PO-SURFACE the grants: the three verbs the signed-in player's only, on the client baseline; the one body nobody's
//   PO-ORACLE  a key decided for B, resent with the seller's read budget spent, answers B's name, B's other hero, B's account id, a name
//              nobody has and a stranger's id ALIKE and moves nothing (1129-press-keys-hold.sql; the pre-EA Security review 2026-12-04
//              Part A F2: 1121's early read resolved the name typed for free, so B's names answered `replayed` and every other name
//              `rate_limited`, a silent "is this name that player's alt?" oracle)
// Exit: 0 green · 1 red · 2 harness.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend. The lock order is asserted on the source by the migration's §8 (c) and by
// tests/market-v2.mjs M27; a take racing a decline or the sweep is the delete-as-arbiter's, played here in sequence. The panel's
// look (CSS, a phone) is the visual gate's.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile, mkdtemp, cp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { bootReplay, closeReplays, LAST_PATCHED, ROOT } from './schema-replay.mjs';
import { runMutationProof } from './mutation-proof.mjs';
import { isMain } from './_is-main.mjs';

const MIG = '1092-market-reserved.sql';
const MIG_PATH = 'supabase/migrations/' + MIG;
const RESERVED_LINE = "                     and l.reserved_for is null   -- MARKET-RESERVED (1091): nobody sees, so nobody presses, another's offer\n";

/* §8 disarmed under a mutant, so a planted defect must be caught by an ARM here, never by the file refusing to install. */
const SELF_CHECK_OFF = ["do $$\ndeclare\n  v_a constant uuid := '000000c0-0000-4000-a000-0000a2910a01';",
  "create or replace function pg_temp.hr_offer_selfcheck_off() returns void language plpgsql as $$\ndeclare\n  v_a constant uuid := '000000c0-0000-4000-a000-0000a2910a01';"];

/* 1129-press-keys-hold.sql's §4 disarmed the same way (it proves the no-oracle answer itself, and its post pins refuse a planted body). */
const HOLD = '1129-press-keys-hold.sql';
const HOLD_CHECK_OFF = ["do $chk$\ndeclare\n  c_a constant uuid := '000000c0-0000-4000-a000-0000f1290001';",
  "create or replace function pg_temp.hr_hold_selfcheck_off() returns void language plpgsql as $chk$\ndeclare\n  c_a constant uuid := '000000c0-0000-4000-a000-0000f1290001';"];
const CHECK_OFF = { [MIG]: SELF_CHECK_OFF, [HOLD]: HOLD_CHECK_OFF };

/* ── THE MUTATION CATALOGUE: [file, find, replace] each; a SQL one plants in the migration's text, a client one in a temp copy. ── */
const S = (find, repl) => [MIG_PATH, find, repl];
const MUTANTS = {
  buy_ignores_reservation: { why: 'hr_market_buy sells a reserved listing to anyone who has its id (a stranger takes a friend\'s offer)',
    patches: [S('  if v_route_for is not null and v_route_for is distinct from v_uid then\n', '  if false then\n')] },
  item_page_shows_offer: { why: 'the item page lists another player\'s offer among the asks (its id and price reach every player)',
    patches: [S(RESERVED_LINE, '')] },
  summary_counts_offer: { why: 'the summary counts a reserved listing as for sale (the lowest price and the count reach every player)',
    patches: [S('                          and l.reserved_for is null) a on true   -- MARKET-RESERVED (1091): the open book only', '                          ) a on true')] },
  browse_lists_offer: { why: 'browse lists an item only reserved as for sale',
    patches: [S("               and l.reserved_for is null   -- MARKET-RESERVED (1091): an item only reserved is not for sale\n", '')] },
  reserved_fill_prints_price: { why: 'a reserved fill writes the price history (two friends print any price the guide then shows)',
    patches: [S('    if v_row.reserved_for is null then\n    insert into public.market_item_daily', '    if true then\n    insert into public.market_item_daily')] },
  receipt_not_marked: { why: 'the receipt of a reserved fill is not marked, so last sold and recent sales show the friends\' price',
    patches: [S('       v_row.reserved_for is not null);   -- MARKET-RESERVED (1091)', '       false);   -- MUTATED')] },
  offer_skips_cut: { why: 'a reserved fill pays no cut (not the book\'s fees: a sink skipped)',
    patches: [S('    v_cut   := ceil(v_gross_n * v_cfg.house_tax_bp::numeric / 10000)::bigint;',
      '    v_cut   := case when v_row.reserved_for is null then ceil(v_gross_n * v_cfg.house_tax_bp::numeric / 10000)::bigint else 0 end;')] },
  offer_skips_fee: { why: 'an offer pays the least listing fee instead of the book\'s 1%',
    patches: [S('  v_fee := greatest(v_cfg.list_fee_min, ceil(p_qty::numeric * p_ask_each::numeric * v_cfg.list_fee_bp::numeric / 10000)::bigint);',
      '  v_fee := case when p_for is null then greatest(v_cfg.list_fee_min, ceil(p_qty::numeric * p_ask_each::numeric * v_cfg.list_fee_bp::numeric / 10000)::bigint) else v_cfg.list_fee_min end;')] },
  pair_cap_off: { why: 'no limit on open offers from one account to one player (one sender floods a player\'s list)',
    patches: [S('      if v_pair >= c_pair_max then', '      if false then')] },
  key_forgets_friend: { why: 'the offer\'s key does not bind the friend, so the same key for another player replays the first offer',
    patches: [S("    || case when p_for is null then '' else ':for:' || p_for::text end;", '    ;')] },
  decline_by_anyone: { why: 'anyone with an offer\'s id can decline it (a stranger sends a friend\'s offer home)',
    patches: [S('  if v_owner is null or v_for is distinct from v_uid then return', '  if v_owner is null then return'),
      S('    delete from public.market_listings where id = p_listing and reserved_for = v_uid returning * into v_row;',
        '    delete from public.market_listings where id = p_listing returning * into v_row;')] },
  decline_loses_goods: { why: 'a decline deletes the offer and never returns its units: the stack ceases to exist',
    patches: [S('    insert into public.account_bank as b (user_id, item_id, qty, updated_at)\n      values (v_row.user_id, v_row.item_id, v_row.qty, now())\n      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();\n    -- THE JOURNAL: one row, on the OWNER',
      '    -- THE JOURNAL: one row, on the OWNER')] },
  answer_names_typed: { why: 'the offer\'s answer names the friend by the text that was typed, not by the server',
    patches: [S("jsonb_build_object('to', public.hr_social_name(v_for))", "jsonb_build_object('to', v_to)")] },
  view_leaks_account: { why: 'the view hands the recipient the seller\'s account id',
    patches: [S("                  'from', public.hr_social_name(l.user_id),", "                  'from', l.user_id::text,")] },
  offer_reaches_walled: { why: 'an offer names a Game Master\'s walled account as its recipient (granted goods and gold wait one press from a real economy)',
    patches: [S("  for each row execute function public.hr_gm_wall_guard('user_id', 'reserved_for');", "  for each row execute function public.hr_gm_wall_guard('user_id');")] },
  offer_ignores_block: { why: 'an offer reaches a player who blocked the seller',
    patches: [S('  if public.hr_social_blocked(v_uid, v_for) or not public.hr_admitted(v_for) then', '  if not public.hr_admitted(v_for) then')] },
  reservation_mutable: { why: 'the immutability trigger lets a reservation change (an offer moved to another player, or onto the open book)',
    patches: [S('     or new.posted_at is distinct from old.posted_at\n     -- MARKET-RESERVED (1091): who a listing is for is part of what it is. A reserved row never joins the open book.\n     or new.reserved_for is distinct from old.reserved_for then',
      '     or new.posted_at is distinct from old.posted_at then')] },
  place_client_callable: { why: 'the account-trusting one body is executable by a signed-in client (it names any account)',
    patches: [S("insert into public.hr_client_rpc_baseline (proname, identity_args, grant", "grant execute on function public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid) to authenticated;\ninsert into public.hr_client_rpc_baseline (proname, identity_args, grant")] },
  client_drops_envelope: { why: 'the client throws away the envelope an offer answers with (the screen keeps the old Storage and purse)',
    patches: [['src/session/offer-intents.js', '    if (cs.status !== \'closed\') await cs.load(b);\n', '']] },
  panel_new_key_each_press: { why: 'a press after a lost answer sends a NEW key, so the server lists the offer twice',
    patches: [['src/shell/windows/market/offers.js', '  const g = f.gesture || holdGesture(f, {', '  const g = holdGesture(f, {']] },
  take_pays_at_one_press: { why: 'Take pays the whole offer at its first press, the total never said',
    patches: [['src/shell/windows/market/offers.js', "    if (row && takeAsks(sc, o.cs, row, uiIron(o.ctx.doc))) repaint(); else runRow(o, 'take', id);", "    runRow(o, 'take', id);"]] },
  take_asks_for_another_count: { why: 'an offer that moved after the question is taken on the old answer (the total asked is not the total paid)',
    patches: [['src/shell/windows/market/offers.js', "const takeKey = (o) => 'take:' + o.id + ':' + o.qty + ':' + o.each;", "const takeKey = (o) => 'take:' + o.id;"]] },
  take_retry_asks_again: { why: 'the retry of a lost answer asks again instead of sending the press it already confirmed',
    patches: [['src/shell/windows/market/offers.js', "  if (sc.offers.keys.has('take:' + o.id)) return false;\n", '']] },
  decided_key_resolves_name_free: { why: 'a decided key resolves the name typed with no read token (F2): a spent budget tells which names are the recipient\'s heroes',
    patches: [['supabase/migrations/' + HOLD, '    if v_read then v_for := public.hr_social_resolve(v_to); end if;\n    if not v_read or v_for = v_was then\n',
      '    v_for := public.hr_social_resolve(v_to);\n    if v_for = v_was then\n']] },
  /* `planted`: into the body the whole chain ends with (3110-offer-names.sql pins its bodies, so a patched text would be refused by the file) */
  list_names_first_hero: { why: 'the offers a player made name the first hero of the player each is for, not the hero it was sent to', patches: [],
    planted: ['public.hr_offer_view(integer)', 'public.hr_social_person_to(v_uid, l.reserved_for, l.for_slot, true)', 'public.hr_social_person_to(v_uid, l.reserved_for, null, false)'] },
  mine_names_first_hero: { why: 'the listings a player holds name the first hero of the player each is for', patches: [],
    planted: ['public.hr_market_mine(uuid,integer)', 'public.hr_social_person_to(v_uid, l.reserved_for, l.for_slot, true)', 'public.hr_social_person_to(v_uid, l.reserved_for, null, false)'] },
  journal_keeps_tail: { why: 'the journal\'s line of an offer says more than what was listed', patches: [],
    planted: ['public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)', "split_part(v_intent, ':for:', 1)", 'v_intent'] },
  key_takes_other_name: { why: 'a decided key answers under another name of the same player', patches: [],
    planted: ['public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', "or (v_said->>'to' is distinct from v_name and", 'or (false and'] },
  key_takes_id_for_name: { why: 'a key first sent by name answers to an account id, or the other way round', patches: [],
    planted: ['public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', "is distinct from (v_said ? 'by_id')", 'is null'] },
  refused_name_is_kept: { why: 'a press refused for another name changes the name kept with the first', patches: [],
    planted: ['public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', 'i.intent = v_head || v_for::text', 'left(i.intent, length(v_head)) = v_head'] },
};

// ── args ────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const argOf = (n) => { const h = argv.find((a) => a.startsWith(`--${n}=`)); return h === undefined ? null : h.slice(n.length + 3); };
const ONLY = argOf('arm');

let failures = 0; let checks = 0;
const problems = [];
const ok = (cond, msg) => { checks++; if (!cond) { failures++; problems.push(msg); } };
const brief = (o) => JSON.stringify(o === undefined ? null : o).slice(0, 300);
const uuid = () => crypto.randomUUID();
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const until = async (cond, n = 600) => { for (let i = 0; i < n && !cond(); i++) await new Promise((r) => setTimeout(r, 10)); return cond(); };

/** The modules, the repo's own bytes or a patched temp copy (edge + src at the same depth). */
async function loadModules(patches) {
  let base = ROOT;
  if (patches.length) {
    base = await mkdtemp(join(tmpdir(), 'hr-offers-'));
    await cp(join(ROOT, 'supabase', 'functions'), join(base, 'supabase', 'functions'), { recursive: true });
    await cp(join(ROOT, 'src'), join(base, 'src'), { recursive: true });
    for (const [file, find, repl] of patches) {
      const src = (await readFile(join(base, file), 'utf8')).replace(/\r\n/g, '\n');
      const n = src.split(find).length - 1;
      if (n !== 1) { const e = new Error(`mutation anchor matched ${n} times in ${file}: ${find.slice(0, 80)}`); e.harness = true; throw e; }
      await writeFile(join(base, file), src.replace(find, () => repl), 'utf8');
    }
  }
  const bust = `?t=${Date.now()}${Math.random()}`;
  const imp = (f) => import(pathToFileURL(join(base, f)).href + bust);
  return {
    base,
    req: await imp('supabase/functions/hr-accrue/request.js'),
    mk: await imp('supabase/functions/hr-accrue/market.js'),
    ei: await imp('src/session/edge-intents.js'),
    mi: await imp('src/session/market-intents.js'),
    oi: await imp('src/session/offer-intents.js'),
    mm: { ...await imp('src/shell/market-model.js'), ...await imp('src/shell/market-news.js') },
    st: await imp('src/shell/windows/market/state.js'),
    pane: await imp('src/shell/windows/market/offers.js'),
    tx: await imp('src/render/player-text.js'),
  };
}

// ════════════════════════════════════════════════════════════════════════
async function run(mutation) {
  failures = 0; problems.length = 0;
  const m = mutation ? MUTANTS[mutation] : null;
  if (mutation && !m) { const e = new Error(`unknown mutant ${mutation}`); e.harness = true; throw e; }
  const all = m ? m.patches : [];
  /* a SQL patch plants in its migration's text, that file's self-check disarmed with it (CHECK_OFF); the replay stops at the newest */
  const MIGS = 'supabase/migrations/';
  const sql = new Map();
  for (const [f, a, b] of all.filter(([f]) => f.startsWith(MIGS))) {
    const name = f.slice(MIGS.length);
    if (!CHECK_OFF[name]) { const e = new Error(`a SQL mutant in ${name}, whose self-check this guard cannot disarm`); e.harness = true; throw e; }
    if (!sql.has(name)) sql.set(name, []);
    sql.get(name).push([a, b]);
  }
  for (const [name, list] of sql) list.push(CHECK_OFF[name]);
  const mods = await loadModules(all.filter(([f]) => !f.startsWith(MIGS)));
  const { req, mk, ei, mi, oi, mm, st, pane, tx } = mods;
  let db;
  try {
    db = (await bootReplay(sql.size ? { patches: sql, upTo: LAST_PATCHED } : {})).db;
  } catch (e) {
    if (e.harness) throw e;
    ok(false, `the migration chain refused: ${String(e.message).split('\n')[0]}`);
    return;
  }
  if (m && m.planted) {
    const [sig, find, repl] = m.planted;
    const def = (await db.query("select replace(pg_get_functiondef($1::regprocedure), chr(13), '') d", [sig])).rows[0].d;
    if (def.split(find).length !== 2) { const e = new Error(`mutation anchor not in ${sig} exactly once: ${find.slice(0, 80)}`); e.harness = true; throw e; }
    await db.exec(def.replace(find, () => repl));
  }
  try { await legs(db, mods); } finally {
    await db.close?.();
    if (mods.base !== ROOT) await rm(mods.base, { recursive: true, force: true }).catch(() => {});
  }
}

async function legs(db, { req, mk, ei, mi, oi, mm, st, pane, tx }) {
  const q = async (sql, p) => (await db.query(sql, p)).rows;
  const one = async (sql, p) => (await q(sql, p))[0];
  const A = uuid(); const B = uuid(); const C = uuid();
  const gate = () => q('delete from public.hr_rate_counters');

  /* A call as the signed-in player `uid` (auth.uid()), role authenticated, as PostgREST makes it. */
  const as = async (uid, sql, p) => {
    await q("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
    await db.exec('set role authenticated');
    try { const r = (await db.query(sql, p)).rows[0]; return r ? r.r : null; }
    finally { await db.exec('reset role'); await q("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)"); }
  };
  /* A call that must be REFUSED by the database itself (no grant): the error, or null when it ran. */
  const refusedAs = async (uid, sql, p) => {
    try { await as(uid, sql, p); return null; } catch (e) { await db.exec('reset role').catch(() => {}); return String(e.message); }
  };
  /* The engine's one-statement seam (index.ts hands every verb one), run as hr_engine. */
  const exec = async (text, params) => {
    await db.exec('set role hr_engine');
    try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); }
  };
  const route = {
    market_cancel: (o, i) => mk.runMarketCancel({ ...o, intentId: i.intentId, market: i.market }),
    market_buy: (o, i) => mk.runMarketBuy({ ...o, intentId: i.intentId, market: i.market }),
    market_browse: (o, i) => mk.runMarketBrowse({ ...o, market: i.market }),
    market_item: (o, i) => mk.runMarketItem({ ...o, market: i.market }),
    market_mine: (o) => mk.runMarketMine(o),
  };
  const edge = async (user, body) => {
    const i = req.parseIntent(JSON.parse(JSON.stringify(body)));
    if (!route[i.verb]) return { status: 400, body: { ok: false, error: 'not_in_this_test' } };
    return route[i.verb]({ exec, user, slot: i.slot }, i);
  };
  /* ONE PLAYER'S CLIENT: a CharacterSession as the market and offer modules see one (edgeIntent through the real edge; load
     takes the envelope), and its account (server.rpc as that player; `lose` drops the NEXT answer after the server acted). */
  const player = (user) => {
    const cs = { slot: 0, status: 'ready', loads: [], resyncs: 0,
      async load(b) { cs.loads.push(b); }, async resync() { cs.resyncs++; },
      async edgeIntent(verb, fields, read, intentId) {
        const body = ei.edgeBody(0, verb, fields, intentId || uuid());
        if (!body) return { ok: false, error: 'bad_intent' };
        await gate();
        const out = await edge(user, body);
        const ans = { ok: out.status === 200, status: out.status, body: out.body };
        if (read === true) return ei.edgeRead(ans);
        return ans.ok && out.body.ok === true ? { ok: true, body: out.body } : { ok: false, error: out.body.error, body: out.body };
      } };
    const account = { lose: 0, calls: [],
      characters: () => [cs],
      server: { rpc: async (name, args) => {
        account.calls.push(name);
        await gate();
        const keys = Object.keys(args);
        const body = await as(user, `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`, keys.map((k) => args[k]));
        if (account.lose > 0) { account.lose--; return { ok: false, status: 0, error: 'network' }; }
        return { ok: true, status: 200, body };
      } } };
    return { user, cs, account };
  };
  const pA = player(A); const pB = player(B); const pC = player(C);

  // ── the fixture ───────────────────────────────────────────────────────
  const NAMEB = 'Zw' + uuid().replace(/[^a-f]/g, '').slice(0, 7) + 'ren';
  for (const u of [A, B, C]) {
    await q('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
    await q("select set_config('request.jwt.claim.sub', $1, false)", [u]);
    const r = (await one('select public.hr_create_character(0) r')).r;
    if (!r || r.ok !== true) { const e = new Error(`fixture: hr_create_character refused ${brief(r)}`); e.harness = true; throw e; }
    await q('update public.account_wallet set gold = 1000000 where user_id = $1', [u]);
  }
  await q("select set_config('request.jwt.claim.sub', '', false)");
  await q('insert into public.character_names (user_id, slot, name, canonical, updated_at) values ($1, 0, $2, public.hr_canon_display_name($2), now())', [B, NAMEB]);
  await q('update public.hr_market_config set enabled = true, min_level = 1 where only_row');
  const goods = await q(`select item_id, floor_each::text f, ceiling_each::text c from public.hr_market_items
                          where listable and floor_each > 1 and ceiling_each < 1000000000
                            and item_id not in (select item_id from public.hr_item_slots) order by item_id limit 1`);
  if (!goods.length) { const e = new Error('fixture: no listable stackable good'); e.harness = true; throw e; }
  const ITEM = goods[0].item_id; const FLOOR = Number(goods[0].f); const CEIL = Number(goods[0].c);
  const rules = await one('select list_fee_bp f, list_fee_min::text m, house_tax_bp t from public.hr_market_config');
  const feeOf = (qty, ask) => Math.max(Number(rules.m), Math.ceil(qty * ask * rules.f / 10000));
  const cutOf = (gross) => Math.ceil(gross * rules.t / 10000);
  const nameOf = async (u) => (await one('select public.hr_social_name($1) n', [u])).n;
  const bag = async (u) => Number((await one('select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)::text q', [u, ITEM])).q);
  const store = async (u) => Number((await one('select coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)::text q', [u, ITEM])).q);
  const purse = async (u) => Number((await one('select coalesce((select gold from public.account_wallet where user_id = $1), 0)::text g', [u])).g);
  const escrow = async () => Number((await one('select coalesce(sum(qty), 0)::text q from public.market_listings where item_id = $1', [ITEM])).q);
  const sinks = async () => Number((await one(`select (coalesce((select sum(tax) from public.market_sales), 0)
     + coalesce((select sum(-gold) from public.player_ledger where kind = 'trade' and intent like 'market\\_list:%'), 0))::text s`)).s);
  const goldAll = async () => (await purse(A)) + (await purse(B)) + (await purse(C)) + (await sinks());
  const itemsAll = async () => (await bag(A)) + (await bag(B)) + (await bag(C)) + (await store(A)) + (await store(B)) + (await store(C)) + (await escrow());
  const stock = async (n = 40) => {
    await q('delete from public.market_listings where user_id = any($1::uuid[])', [[A, B, C]]);
    await q('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3) on conflict (user_id, item_id) do update set qty = $3', [A, ITEM, n]);
  };
  const daily = async () => Number((await one('select count(*)::int n from public.market_item_daily where item_id = $1', [ITEM])).n);
  const isEnv = (b) => !!b && typeof b === 'object' && Object.prototype.hasOwnProperty.call(b, 'version') && typeof b.now === 'string';
  const offer = (p, o) => oi.sendOffer(p.account, p.cs, { item: ITEM, qty: o.qty, askEach: o.ask ?? FLOOR, to: o.to, key: o.key });
  const leg = async (id, fn) => {
    if (ONLY && ONLY !== id) return;
    await gate();
    try { await fn(); } catch (e) { if (e.harness) throw e; ok(false, `${id} threw: ${String(e.message).split('\n')[0]}`); }
  };
  let LID = null;

  // ══ PO-OFFER ══════════════════════════════════════════════════════════
  await leg('PO-OFFER', async () => {
    await stock();
    const g0 = await goldAll(), i0 = await itemsAll(), pa0 = await purse(A);
    pA.cs.loads.length = 0;
    const r = await offer(pA, { qty: 6, to: '  ' + NAMEB.toLowerCase() + ' ' });
    ok(r && r.ok === true, `PO-OFFER: the offer answered ${brief(r)}`);
    if (!r || !r.ok) return;
    LID = r.body.listed && r.body.listed.listing_id;
    ok(pA.cs.loads.length === 1 && isEnv(pA.cs.loads[0]), 'PO-OFFER: the answer\'s envelope was not taken as the character');
    ok(r.body.to === await nameOf(B) && r.body.to === NAMEB, `PO-OFFER: the answer names the friend ${brief(r.body.to)}, not the server's ${NAMEB}`);
    const row = await one('select reserved_for::text f, qty::text q, ask_each::text a, source from public.market_listings where id = $1', [LID]);
    ok(row && row.f === B && Number(row.q) === 6 && Number(row.a) === FLOOR && row.source === 'storage', `PO-OFFER: the listing is ${brief(row)}`);
    ok(await store(A) === 34, 'PO-OFFER: Storage did not give up exactly 6');
    ok(await purse(A) === pa0 - feeOf(6, FLOOR), `PO-OFFER: the fee was ${pa0 - await purse(A)}, the book's is ${feeOf(6, FLOOR)}`);
    const led = await q(`select intent, meta::text m from public.player_ledger where user_id = $1 and kind = 'trade' and meta->>'listing' = $2`, [A, LID]);
    /* 3110-offer-names.sql: the line says what was listed; a planted run stops before that file */
    const tail = (await one("select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'market_listings' and column_name = 'for_slot') as x")).x ? '' : `:for:${B}`;
    ok(led.length === 1 && led[0].intent === `market_list:storage:${ITEM}:6:${FLOOR}${tail}` && JSON.parse(led[0].m).reserved === true,
      `PO-OFFER: the journal is ${brief(led)}`);
    ok(led.every((x) => !(x.m.match(UUID_RE) || []).some((u) => u.toLowerCase() !== String(LID).toLowerCase())), 'PO-OFFER: a ledger row names another account');
    ok(await goldAll() === g0 && await itemsAll() === i0, 'PO-OFFER: gold or goods not conserved');
  });

  // ══ PO-HIDDEN ═════════════════════════════════════════════════════════
  await leg('PO-HIDDEN', async () => {
    if (!LID) { ok(false, 'PO-HIDDEN: no offer to look for'); return; }
    for (const p of [pC, pB]) {
      const page = await mi.marketItem(p.cs, ITEM);
      ok(page && page.ok === true, `PO-HIDDEN: the item page answered ${brief(page)}`);
      const pb = page && page.body ? page.body : {};
      ok(!JSON.stringify(pb).includes(LID), 'PO-HIDDEN: the item page shows the offer\'s id');
      ok(pb.item && Number(pb.item.for_sale) === 0 && pb.item.lowest === null, `PO-HIDDEN: the summary counts the offer ${brief(pb.item)}`);
      const br = await mi.marketBrowse(p.cs, {});
      ok(br && br.ok === true && !(br.body.items || []).some((x) => x.item_id === ITEM), 'PO-HIDDEN: browse lists an item only offered');
    }
    const g0 = await goldAll(), i0 = await itemsAll();
    const cBuy = await mi.marketBuy(pC.account, pC.cs, { listing: LID, qty: 1, maxEach: FLOOR, deliver: 'storage' });
    ok(cBuy && cBuy.ok !== true && cBuy.error === 'gone', `PO-HIDDEN: a stranger's buy answered ${brief(cBuy)}`);
    const cDec = await oi.declineOffer(pC.account, pC.cs, LID);
    ok(cDec && cDec.ok !== true && cDec.error === 'gone', `PO-HIDDEN: a stranger's decline answered ${brief(cDec)}`);
    const aBuy = await mi.marketBuy(pA.account, pA.cs, { listing: LID, qty: 1, maxEach: FLOOR, deliver: 'storage' });
    ok(aBuy && aBuy.error === 'own_listing', `PO-HIDDEN: the owner's buy answered ${brief(aBuy)}`);
    ok(await goldAll() === g0 && await itemsAll() === i0 && await escrow() === 6, 'PO-HIDDEN: a refused press moved gold or goods');
  });

  // ══ PO-VIEW ═══════════════════════════════════════════════════════════
  await leg('PO-VIEW', async () => {
    if (!LID) { ok(false, 'PO-VIEW: no offer to read'); return; }
    const vb = await oi.readOffers(pB.account, pB.cs);
    const mb = vb.ok ? mm.offersOf(vb.body) : null;
    ok(mb && mb.forYou.length === 1 && mb.forYou[0].id === LID && mb.forYou[0].who === await nameOf(A) && mb.forYou[0].each === FLOOR
       && mb.forYou[0].qty === 6 && mb.yours.length === 0, `PO-VIEW: the friend's view is ${brief(vb.body)}`);
    ok(!JSON.stringify(vb.body).includes(A), 'PO-VIEW: the friend\'s view carries the seller\'s account id');
    const va = await oi.readOffers(pA.account, pA.cs);
    const ma = va.ok ? mm.offersOf(va.body) : null;
    ok(ma && ma.yours.length === 1 && ma.yours[0].who === NAMEB && ma.forYou.length === 0 && !JSON.stringify(va.body).includes(B),
      `PO-VIEW: the seller's view is ${brief(va.body)}`);
    const vc = await oi.readOffers(pC.account, pC.cs);
    ok(vc.ok && vc.body.for_you.length === 0 && vc.body.yours.length === 0, 'PO-VIEW: a stranger sees an offer');
    const mine = await mi.marketMine(pA.cs);
    const l = mine.ok ? (mine.body.listings || []).map(mm.listingOf).find((x) => x && x.id === LID) : null;
    ok(l && l.for === NAMEB, `PO-VIEW: My listings does not say who the offer is for ${brief(l)}`);
    ok(mm.offersOf({ for_you: [{ id: 'x' }, null, { id: LID, item_id: ITEM, qty: 2, each: 5, from: 'Ann' }], yours: 'bad' }).forYou.length === 1,
      'PO-VIEW: offersOf keeps a malformed row');
  });

  // ══ PO-TAKE ═══════════════════════════════════════════════════════════
  await leg('PO-TAKE', async () => {
    if (!LID) { ok(false, 'PO-TAKE: no offer to take'); return; }
    const g0 = await goldAll(), i0 = await itemsAll(), d0 = await daily();
    const pa0 = await purse(A), pb0 = await purse(B), sb0 = await store(B), bb0 = await bag(B);
    const t1 = await mi.marketBuy(pB.account, pB.cs, { listing: LID, qty: 4, maxEach: FLOOR, deliver: 'storage' });
    ok(t1 && t1.ok === true, `PO-TAKE: the take into Storage answered ${brief(t1)}`);
    const t2 = await mi.marketBuy(pB.account, pB.cs, { listing: LID, qty: 1, maxEach: FLOOR, deliver: 'bag' });
    ok(t2 && t2.ok === true, `PO-TAKE: the take into the bag answered ${brief(t2)}`);
    const cut = cutOf(4 * FLOOR) + cutOf(FLOOR);
    ok(await purse(B) === pb0 - 5 * FLOOR, `PO-TAKE: the friend paid ${pb0 - await purse(B)}, the offer says ${5 * FLOOR}`);
    ok(await purse(A) === pa0 + 5 * FLOOR - cut, `PO-TAKE: the seller got ${await purse(A) - pa0}, want ${5 * FLOOR - cut} (the book's cut)`);
    ok(await store(B) === sb0 + 4 && await bag(B) === bb0 + 1 && await escrow() === 1, 'PO-TAKE: the goods did not land where the takes sent them');
    ok(await goldAll() === g0 && await itemsAll() === i0, 'PO-TAKE: gold or goods not conserved');
    const sales = await q('select reserved, tax::text t from public.market_sales where listing_id = $1', [LID]);
    ok(sales.length === 2 && sales.every((x) => x.reserved === true) && sales.reduce((a, x) => a + Number(x.t), 0) === cut, `PO-TAKE: the receipts are ${brief(sales)}`);
    ok(await daily() === d0, 'PO-TAKE: a reserved fill wrote the price history');
    const page = await mi.marketItem(pC.cs, ITEM);
    ok(page.ok && page.body.item.last_each === null && (page.body.recent || []).length === 0, `PO-TAKE: the open book shows the friends' price ${brief(page.body && page.body.item)}`);
    const rows = await q(`select user_id::text u, gold::text g, meta->>'reserved' r from public.player_ledger where kind = 'trade' and meta->>'listing' = $1 and intent not like 'market\\_list:%'`, [LID]);
    ok(rows.length === 4 && rows.every((x) => x.r === 'true') && rows.filter((x) => x.u === B).length === 2, `PO-TAKE: the journal is ${brief(rows)}`);
  });

  // ══ PO-DECLINE ════════════════════════════════════════════════════════
  await leg('PO-DECLINE', async () => {
    if (!LID) { ok(false, 'PO-DECLINE: no offer to decline'); return; }
    const g0 = await goldAll(), i0 = await itemsAll(), sa0 = await store(A);
    const key = uuid();
    const d = await oi.declineOffer(pB.account, pB.cs, LID, key);
    ok(d && d.ok === true && d.body.declined && Number(d.body.declined.qty) === 1, `PO-DECLINE: the decline answered ${brief(d)}`);
    ok(await store(A) === sa0 + 1 && await escrow() === 0, 'PO-DECLINE: the rest did not go home to the seller\'s Storage');
    ok(Number((await one("select count(*)::int n from public.player_ledger where user_id = $1 and intent = $2", [A, 'market_declined:' + LID])).n) === 1,
      'PO-DECLINE: not one ledger row on the seller');
    const again = await oi.declineOffer(pB.account, pB.cs, LID, key);
    ok(again && again.ok === true && again.body.replayed === true, `PO-DECLINE: the retry answered ${brief(again)}`);
    ok(await store(A) === sa0 + 1 && await goldAll() === g0 && await itemsAll() === i0, 'PO-DECLINE: the retry moved goods, or goods were not conserved');
    const mine = await mi.marketMine(pA.cs);
    const h = mine.ok ? (mine.body.history || []).map(mm.historyRowOf).find((x) => x && x.what === 'declined') : null;
    ok(h && h.qty === 1 && mm.historyWords(h, Date.now()).line === tx.t('shop.offer_history_declined', { what: '1 ' + (await import(pathToFileURL(join(ROOT, 'src/shell/widgets/bits.js')).href)).itemName(ITEM) }),
      `PO-DECLINE: History does not say declined ${brief(h)}`);
  });

  // ══ PO-FORGED ═════════════════════════════════════════════════════════
  await leg('PO-FORGED', async () => {
    await stock();
    const r0 = await offer(pA, { qty: 5, to: NAMEB });
    ok(r0 && r0.ok === true, `PO-FORGED: the offer answered ${brief(r0)}`);
    const lid = r0.ok ? r0.body.listed.listing_id : null;
    const g0 = await goldAll(), i0 = await itemsAll();
    const under = await mi.marketBuy(pB.account, pB.cs, { listing: lid, qty: 1, maxEach: FLOOR - 1, deliver: 'storage' });
    ok(under && under.error === 'price_above_max', `PO-FORGED: a max under the ask answered ${brief(under)}`);
    const tooMany = await mi.marketBuy(pB.account, pB.cs, { listing: lid, qty: 6, maxEach: FLOOR, deliver: 'storage' });
    ok(tooMany && tooMany.error === 'not_enough', `PO-FORGED: a take over the offer answered ${brief(tooMany)}`);
    ok(await goldAll() === g0 && await itemsAll() === i0 && await escrow() === 5, 'PO-FORGED: a refused take moved something');
    const pb0 = await purse(B);
    const over = await mi.marketBuy(pB.account, pB.cs, { listing: lid, qty: 1, maxEach: 1000000000, deliver: 'storage' });
    ok(over && over.ok === true && await purse(B) === pb0 - FLOOR, `PO-FORGED: a max far over the ask paid ${pb0 - await purse(B)}, the offer is ${FLOOR}`);
    for (const [ask, code] of [[FLOOR - 1, 'price_below_shop'], [CEIL + 1, 'price_above_cap']]) {
      const r = await offer(pA, { qty: 1, ask, to: NAMEB });
      ok(r && r.error === code, `PO-FORGED: an offer at ${ask} answered ${brief(r)}`);
    }
    for (const [to, code] of [[NAMEB + 'q', 'no_player'], [A, 'self']]) {
      const r = await offer(pA, { qty: 1, to });
      ok(r && r.error === code, `PO-FORGED: an offer to ${to} answered ${brief(r)}`);
    }
    const long = await as(A, 'select public.hr_offer_send(0, $1::uuid, $2, 1, $3::bigint, $4) r', [uuid(), ITEM, FLOOR, 'x'.repeat(41)]);
    ok(long && long.error === 'bad_request', `PO-FORGED: a 41-letter name answered ${brief(long)}`);
    const key = uuid();
    const first = await offer(pA, { qty: 1, to: NAMEB, key });
    ok(first && first.ok === true, `PO-FORGED: an offer answered ${brief(first)}`);
    const same = await offer(pA, { qty: 1, to: NAMEB, key });
    ok(same && same.ok === true && same.body.replayed === true, `PO-FORGED: the same request again answered ${brief(same)}`);
    const other = await offer(pA, { qty: 1, to: C, key });
    ok(other && other.error === 'intent_mismatch', `PO-FORGED: the same key for another player answered ${brief(other)}`);
    ok(Number((await one('select count(*)::int n from public.market_listings where user_id = $1 and reserved_for is not null', [A])).n) === 2,
      'PO-FORGED: a replayed or mismatched key made a listing');
    await q('insert into public.chat_blocks (blocker_id, blocked_id) values ($1, $2) on conflict do nothing', [C, A]);
    const blocked = await offer(pA, { qty: 1, to: C });
    ok(blocked && blocked.error === 'unavailable', `PO-FORGED: an offer to a player who blocked the seller answered ${brief(blocked)}`);
    await q('delete from public.chat_blocks where blocker_id = $1', [C]);
    /* a Game Master's walled account (2027-03-13-gm-tools.sql): never an offer's recipient, whatever path writes the row */
    const D = uuid();
    await q('insert into auth.users (id) values ($1)', [D]);
    await q('insert into public.profiles (id) values ($1) on conflict (id) do nothing', [D]);
    await q("insert into public.hr_access_allowlist (user_id, note) values ($1, 'player-offers') on conflict (user_id) do nothing", [D]);
    await q("insert into public.hr_gm_accounts (user_id, note) values ($1, 'player-offers')", [D]);
    const walled = await offer(pA, { qty: 1, to: D });
    ok(walled && walled.error === 'gm_walled', `PO-FORGED: an offer to a walled account answered ${brief(walled)}`);
    for (let i = 0; i < 8; i++) {
      const r = await offer(pA, { qty: 1, to: NAMEB });
      ok(r && r.ok === true, `PO-FORGED: offer ${3 + i} of 10 answered ${brief(r)}`);
    }
    const eleventh = await offer(pA, { qty: 1, to: NAMEB });
    ok(eleventh && eleventh.error === 'too_many_offers' && eleventh.figures && eleventh.figures.limit === 10,
      `PO-FORGED: the 11th open offer to one player answered ${brief(eleventh)}`);
    const place = await refusedAs(C, 'select public.hr_market_place($1::uuid, 0, null, $2::uuid, \'storage\', $3, 1, $4::bigint, $5::uuid) r', [A, uuid(), ITEM, FLOOR, C]);
    ok(place && /permission denied/i.test(place), `PO-FORGED: a client ran the account-trusting body: ${place}`);
    const engineVerb = await refusedAs(C, 'select public.hr_market_list($1::uuid, 0, null, $2::uuid, \'storage\', $3, 1, $4::bigint) r', [C, uuid(), ITEM, FLOOR]);
    ok(engineVerb && /permission denied/i.test(engineVerb), `PO-FORGED: a client ran the engine's list: ${engineVerb}`);
    const sig = await one("select pg_get_function_identity_arguments('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)'::regprocedure) a");
    ok(!/uuid,|p_user/.test(sig.a.replace('p_idem uuid', '')), `PO-FORGED: the offer takes an account argument: ${sig.a}`);
    for (const set of ['reserved_for = null', `reserved_for = '${C}'::uuid`]) {
      let raised = null;
      try { await q(`update public.market_listings set ${set} where id = $1`, [lid]); } catch (e) { raised = String(e.message); }
      ok(raised && /only qty/.test(raised), `PO-FORGED: "${set}" on an offer was allowed`);
    }
  });

  // ══ PO-PANEL ══════════════════════════════════════════════════════════
  await leg('PO-PANEL', async () => {
    await stock();
    const ctx = { account: pA.account, refresh() {}, character: pA.cs };
    const sc = st.marketScratch(pA.cs);
    sc.rules = mm.rulesOf((await one('select public.hr_market_rules() r')).r);
    Object.assign(sc.offers, { item: ITEM, qty: '3', ask: String(FLOOR), to: NAMEB, gesture: null });
    const o = { ctx, cs: pA.cs, sc, repaint() {} };
    const press = async () => {
      pane.actOffers(o, 'of-send', { type: 'click' }, { disabled: false, getAttribute: () => null });
      await until(() => !sc.pending);
      await until(() => sc.busy.size === 0);
    };
    pA.account.lose = 1;   // the server lists it, the answer is lost on the way back
    await press();
    const n1 = Number((await one('select count(*)::int n from public.market_listings where user_id = $1 and reserved_for = $2', [A, B])).n);
    ok(n1 === 1 && sc.offers.gesture && sc.offers.gesture.qty === 3 && sc.offers.gesture.to === NAMEB, `PO-PANEL: after a lost answer ${n1} listing(s), gesture ${brief(sc.offers.gesture)}`);
    await press();
    const n2 = Number((await one('select count(*)::int n from public.market_listings where user_id = $1 and reserved_for = $2', [A, B])).n);
    ok(n2 === 1 && sc.offers.gesture === null, `PO-PANEL: the second press made ${n2} listing(s) (it must replay the first)`);
    ok(sc.msg === tx.t('shop.offer_sent', { qty: '3', item: (await import(pathToFileURL(join(ROOT, 'src/shell/widgets/bits.js')).href)).itemNameFor(ITEM, 3), name: NAMEB }),
      `PO-PANEL: the press said ${brief(sc.msg)}`);
    ok(await store(A) === 37, 'PO-PANEL: the offer did not take exactly 3 from Storage');
  });

  // ══ PO-ASK ════════════════════════════════════════════════════════════
  await leg('PO-ASK', async () => {
    await stock();
    const { itemNameFor } = await import(pathToFileURL(join(ROOT, 'src/shell/widgets/bits.js')).href);
    const sc = st.marketScratch(pB.cs);
    const o = { ctx: { account: pB.account, refresh() {}, character: pB.cs }, cs: pB.cs, sc, repaint() {} };
    let id = null;
    const press = async (act) => {
      pane.actOffers(o, act, { type: 'click' }, { disabled: false, getAttribute: () => id });
      await until(() => !sc.pending);
      await until(() => sc.busy.size === 0);
    };
    const left = async () => Number((await one('select coalesce(sum(qty), 0)::int n from public.market_listings where id = $1', [id])).n);
    const send = async (n) => {
      const r = await offer(pA, { qty: n, to: NAMEB });
      id = r && r.ok ? r.body.listed.listing_id : null;
      await oi.readOffers(pB.account, pB.cs);
    };
    const asks = (n) => tx.t('shop.market_buy_ask', { count: String(n), name: itemNameFor(ITEM, n), price: tx.t('market.gold', { n: (n * FLOOR).toLocaleString('en-US') }) });
    await send(4);
    const g0 = await purse(B);
    await press('of-take');
    ok(await left() === 4 && await purse(B) === g0, `PO-ASK: the first press on Take left ${await left()} of 4 and paid ${g0 - await purse(B)}`);
    ok(sc.msg === asks(4), `PO-ASK: the first press said ${brief(sc.msg)}, not the total`);
    await press('of-keep');
    ok(sc.msg === '' && !pane.takeAsked(sc, { id, qty: 4, each: FLOOR }), 'PO-ASK: Cancel left the question up');
    await press('of-take');
    ok(await left() === 4, 'PO-ASK: after Cancel one press takes the offer');
    await mi.marketBuy(pB.account, pB.cs, { listing: id, qty: 1, maxEach: FLOOR, deliver: 'storage', key: uuid() });   // one of them taken on another device
    await oi.readOffers(pB.account, pB.cs);
    ok(await left() === 3, `PO-ASK: the fixture's own buy left ${await left()} of 4`);
    const g1 = await purse(B);
    await press('of-take');
    ok(await left() === 3 && await purse(B) === g1 && sc.msg === asks(3), `PO-ASK: an offer that moved was not asked anew (left ${await left()}, said ${brief(sc.msg)})`);
    const real = pB.cs.edgeIntent;
    pB.cs.edgeIntent = async () => { pB.cs.edgeIntent = real; return { ok: false, status: 0, error: 'network' }; };
    await press('of-take');   // confirmed; the answer is lost
    ok(sc.msg === tx.t('shop.offer_lost') && await left() === 3, `PO-ASK: a lost answer said ${brief(sc.msg)}`);
    await press('of-take');
    ok(await left() === 0 && await purse(B) === g1 - 3 * FLOOR, `PO-ASK: the retry left ${await left()} and paid ${g1 - await purse(B)}, not ${3 * FLOOR}`);
    ok(sc.msg === tx.t('shop.offer_taken', { qty: '3', item: itemNameFor(ITEM, 3), name: await nameOf(A) }), `PO-ASK: the take said ${brief(sc.msg)}`);
  });

  // ══ PO-SURFACE ════════════════════════════════════════════════════════
  await leg('PO-SURFACE', async () => {
    for (const sig of ['hr_offer_send(integer,uuid,text,bigint,bigint,text)', 'hr_offer_decline(integer,uuid,uuid)', 'hr_offer_view(integer)']) {
      const g = await one(`select has_function_privilege('authenticated', $1, 'execute') au, has_function_privilege('anon', $1, 'execute') an,
                            has_function_privilege('hr_engine', $1, 'execute') en, has_function_privilege('service_role', $1, 'execute') sr`, ['public.' + sig]);
      ok(g.au === true && g.an === false && g.en === false && g.sr === false, `PO-SURFACE: ${sig} grants ${brief(g)}`);
      const b = await one(`select count(*)::int n from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = $1
                            and identity_args = pg_get_function_identity_arguments($2::regprocedure)`, [sig.split('(')[0], 'public.' + sig]);
      ok(b.n === 1, `PO-SURFACE: ${sig} is not on the client baseline with its identity`);
    }
    const p = await one(`select bool_or(has_function_privilege(r, 'public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)', 'execute')) x
                          from unnest(array['anon', 'authenticated', 'service_role', 'hr_engine']) r`);
    ok(p.x === false, 'PO-SURFACE: a client or the engine can run hr_market_place');
  });

  // ══ PO-ORACLE ═════════════════════════════════════════════════════════
  await leg('PO-ORACLE', async () => {
    await stock();
    /* B's second hero: another name of B's account */
    const NAMEB2 = 'Zx' + uuid().replace(/[^a-f]/g, '').slice(0, 7) + 'ard';
    await q("select set_config('request.jwt.claim.sub', $1, false)", [B]);
    const h = (await one('select public.hr_create_character(1) r')).r;
    await q("select set_config('request.jwt.claim.sub', '', false)");
    if (!h || h.ok !== true) { const e = new Error(`fixture: B's second hero refused ${brief(h)}`); e.harness = true; throw e; }
    await q('insert into public.character_names (user_id, slot, name, canonical, updated_at) values ($1, 1, $2, public.hr_canon_display_name($2), now())', [B, NAMEB2]);
    const key = uuid();
    const first = await offer(pA, { qty: 2, to: NAMEB, key });
    ok(first && first.ok === true, `PO-ORACLE: the offer answered ${brief(first)}`);
    if (!first || !first.ok) return;
    const g0 = await goldAll(), i0 = await itemsAll(), n0 = Number((await one('select count(*)::int n from public.market_listings where user_id = $1', [A])).n);
    /* the seller's 'market_read' budget spent (every bucket the first press filled), then one decided key resent under five names */
    await q('update public.hr_rate_counters set n = 100000, window_start = now() where user_id = $1', [A]);
    const names = [NAMEB, NAMEB2, B, NAMEB + 'q', C];
    const said = [];
    for (const to of names) said.push(await as(A, 'select public.hr_offer_send(0, $1::uuid, $2, 2, $3::bigint, $4) r', [key, ITEM, FLOOR, to]));
    const one0 = JSON.stringify(said[0]);
    ok(said.every((x) => JSON.stringify(x) === one0),
      `PO-ORACLE: with the read budget spent, one decided key answered names differently: ${names.map((n, i) => n.slice(0, 12) + ' ' + brief(said[i]).slice(0, 80)).join(' | ')}`);
    ok(await goldAll() === g0 && await itemsAll() === i0 && Number((await one('select count(*)::int n from public.market_listings where user_id = $1', [A])).n) === n0,
      'PO-ORACLE: a resend of a decided key moved something');
  });

  // ══ PO-NAMES (3110-offer-names.sql) ═══════════════════════════════════
  await leg('PO-NAMES', async () => {
    if (!(await one("select count(*)::int n from information_schema.columns where table_schema = 'public' and table_name = 'market_listings' and column_name = 'for_slot'")).n) return;
    await stock();
    const name = async (u, slot) => (await one('select name from public.character_names where user_id = $1 and slot = $2', [u, slot])).name;
    const shown = await name(B, 0), quiet = await name(B, 1), key = uuid();
    await q('update public.player_state set presence_quiet = (slot = 1) where user_id = $1', [B]);
    const r = await offer(pA, { qty: 2, to: quiet, key });
    ok(r && r.ok === true && r.body.to === quiet, `PO-NAMES: the offer answered ${brief(r && r.body && r.body.to)}`);
    const view = await oi.readOffers(pA.account, pA.cs), mine = await mi.marketMine(pA.cs);
    const lists = JSON.stringify([view.body.yours, mine.body.listings, mine.body.history]);
    ok(view.body.yours.length === 1 && view.body.yours[0].to === quiet && mine.body.listings.some((l) => l.for === quiet), `PO-NAMES: the lists read ${brief(lists)}`);
    ok(!lists.includes(shown) && !lists.includes(B), 'PO-NAMES: a list names another hero, or the account');
    const rows = await q('select to_jsonb(l)::text t from public.player_ledger l where user_id = $1', [A]);
    ok(rows.length > 0 && !rows.some((x) => x.t.includes(B)), 'PO-NAMES: a journal line names another account');
    const again = await offer(pA, { qty: 2, to: quiet, key });
    ok(again && again.ok === true && again.body.replayed === true && again.body.to === quiet, `PO-NAMES: the same press again answered ${brief(again)}`);
    const other = await offer(pA, { qty: 2, to: shown, key });
    ok(other && other.error === 'intent_mismatch', `PO-NAMES: the same key under another name answered ${brief(other)}`);
    /* a refused name changes nothing kept: whoever's it is, shown or not, the first name still answers */
    const cShown = 'Cwen Of Offers', cQuiet = 'Cadoc Of Offers';
    for (const [slot, n] of [[0, cShown], [1, cQuiet]]) {
      await q('insert into public.player_state (user_id, slot) values ($1, $2) on conflict do nothing', [C, slot]);
      await q('insert into public.character_names (user_id, slot, name, canonical, updated_at) values ($1, $2, $3, public.hr_canon_display_name($3), now()) on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical', [C, slot, n]);
    }
    await q('update public.player_state set presence_quiet = (slot = 1) where user_id = $1', [C]);
    for (const to of [shown, cShown, cQuiet, B, C]) {
      const no = await offer(pA, { qty: 2, to, key }), first = await offer(pA, { qty: 2, to: quiet, key });
      ok(no && no.error === 'intent_mismatch', `PO-NAMES: the same key for ${to} answered ${brief(no)}`);
      ok(first && first.ok === true && first.body.replayed === true && first.body.to === quiet && !('by_id' in first.body), `PO-NAMES: the first name after ${to} answered ${brief(first && (first.error || first.body.to))}`);
    }
    /* a first press by the shown hero's account answers to the account, and to no name */
    const key2 = uuid(), byId = await offer(pA, { qty: 3, to: B, key: key2 }), same = await offer(pA, { qty: 3, to: B, key: key2 });
    ok(byId && byId.ok === true && byId.body.to === shown && !('by_id' in byId.body), `PO-NAMES: by id the offer answered ${brief(byId && (byId.error || byId.body.to))}`);
    ok(same && same.ok === true && same.body.replayed === true && same.body.to === shown && !('by_id' in same.body), `PO-NAMES: by id again it answered ${brief(same && (same.error || same.body.to))}`);
    for (const to of [quiet, shown, cShown, cQuiet, C]) {
      const no = await offer(pA, { qty: 3, to, key: key2 });
      ok(no && no.error === 'intent_mismatch', `PO-NAMES: a key first sent by id answered ${to} with ${brief(no)}`);
    }
    await q('update public.player_state set presence_quiet = false where user_id = $1', [C]);
    const kept = await one("select redact from public.hr_account_data_map where tbl = 'market_listings' and col = 'user_id'");
    ok(kept.redact.includes('for_slot'), 'PO-NAMES: the download holds the slot of the hero an offer was for');
    await q('update public.player_state set presence_quiet = false where user_id = $1', [B]);
  });
}

// ════════════════════════════════════════════════════════════════════════
async function main() {
  if (argv.includes('--list')) { for (const [id, m] of Object.entries(MUTANTS)) console.log(`${id}\n    ${m.why}`); return; }
  if (argv.includes('--mutate') || argv.includes('--selftest')) {
    const only = argOf('mutant');
    const cases = Object.entries(MUTANTS).filter(([id]) => !only || id.includes(only)).map(([id, m]) => ({ id, why: m.why }));
    await runMutationProof({
      label: 'player-offers',
      cases,
      baseline: async () => { await run(null); await closeReplays(); },
      arm: async (id) => { await run(id); await closeReplays(); },
      failures: () => failures,
      reset: () => { failures = 0; problems.length = 0; },
    });
    return;
  }
  await run(null);
  if (failures) {
    console.error('PLAYER-OFFERS RED:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  if (!ONLY && checks < 80) { console.error('PLAYER-OFFERS HARNESS: only ' + checks + ' checks ran (an arm returned early)'); process.exit(2); }
  console.log('player-offers: green (' + checks + ' checks) — an offer is a listing only the named player sees and takes (Storage and the bag), declined home, '
    + 'kept off the open book and its price history, on the book\'s own fee, cut, caps and journal; forged values refused; the panel keeps its key');
}

if (isMain(import.meta.url)) {
  main().catch((e) => { console.error(e.harness ? `HARNESS: ${e.message}` : (e.stack || e.message)); process.exit(2); });
}
