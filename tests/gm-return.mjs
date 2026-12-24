#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gm-return.mjs — RETURN ITEM (supabase/migrations/2073-gm-return.sql): only what the player's own journal says it sold or broke down comes back, once,
// and what it was paid goes back out in the same press.
//
//   node tests/gm-return.mjs [--only=GR-DOOR,…]   the guard, on the replayed chain
//   node tests/gm-return.mjs --mutate             every planted defect must turn its arm red
//
//   GR-DOOR    ★ everyone but the unlocked Game Master is refused by each call, nothing moves, no table or helper is open; a return and an undo take a new code
//   GR-SOLD    ★ a stack of a sale of many: that stack alone to Storage, exactly its own gold out; a second press, a second key and a lost answer move nothing
//   GR-RECORD  ★ another player's row, a row that sold nothing, an item not in it, a found item and a row past the read's 90-day bound return nothing
//   GR-SHORT   ★ a purse or a bag that no longer holds the price: refused, and nothing moved
//   GR-PIECE   ★ a sold piece returns as itself (id, Traits, Level, where found), and never beside itself
//   GR-BROKEN  a broken piece returns for its parts, from Storage first and then the bag; a hunting hero's bag is not touched
//   GR-OWN     ★ never to the Game Master's own accounts: the walled one, nor one of the same mailbox
//   GR-DAY     five a day; an undo is not held by it
//   GR-UNDO    ★ back out within a day while it lies in Storage: gold and parts as they were; not when worn, spent, late or twice; a row returns twice at most
//   GR-TOLD    the player reads its own line until it closes it, another never does, and no one closes another's
//   GR-LEDGER  every movement is a ledger row: its sums equal what Storage and the purse did
//
// Exit: 0 green · 1 red · 2 harness.
// mutant-anchors: supabase/migrations/2073-gm-return.sql
// ci-step: db-replay-11 | Return Item - Game Master only, from the player's own ledger row, once, its price taken back
// ci-run: node tests/gm-return.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gm-return.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { GM, P, Q, call, js, key, one, play, reach, strangers } from './_gm-arms.mjs';

let A, B, PART, BASE, TRAIT;   // two plain items, a part, a piece's base, a Trait
const SIGNATURE = 'probe_signature';
const PIECE = '000000c9-0000-4000-8000-0000000fee01';
const ret = (db, row, item, o = {}) => call(db, 'hr_gm_return', [['uuid', o.user || P], ['bigint', row], ['text', item], ['text', o.why === undefined ? 'sold by mistake' : o.why], ['boolean', o.check === true], ['uuid', o.idem === undefined ? key() : o.idem]], o);
const undo = (db, id, o = {}) => call(db, 'hr_gm_return_undo', [['bigint', id], ['text', o.why === undefined ? 'wrong one' : o.why], ['uuid', o.idem || key()]], o);
const items = (db, what, o = {}) => call(db, 'hr_gm_items', [['uuid', o.user || P], ['text', what], ['bigint', null]], o);
const seen = (db, uid, id) => call(db, 'hr_return_seen', [['int', 0], ['bigint', id]], { uid });
const gold = async (db, u = P) => Number(await one(db, 'select gold from public.account_wallet where user_id = $1', [u]));
const stored = async (db, item, u = P) => Number(await one(db, 'select qty from public.account_bank where user_id = $1 and item_id = $2', [u, item]) || 0);
const bag = async (db, item) => Number(await one(db, 'select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [P, item]) || 0);
const all = async (db) => [await gold(db), await gold(db, Q), (await db.query('select user_id, item_id, qty from public.account_bank where user_id in ($1, $2) order by 1, 2', [P, Q])).rows,
  (await db.query('select item_id, qty from public.player_inventory where user_id = $1 order by 1', [P])).rows, (await db.query('select id, traits from public.trait_pieces where user_id in ($1, $2) order by 1', [P, Q])).rows,
  await one(db, 'select count(*)::int from public.hr_gm_returns'), await one(db, 'select count(*)::int from public.player_ledger where user_id in ($1, $2)', [P, Q])];
const row = (db, o) => one(db, `insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta, at) values ($1, 0, $2, $3, $4, $5, $6, 0, 0, 0, 0, $7::jsonb, now() - $8::interval) returning id::int`,
  [o.user || P, o.kind, o.intent, o.item || null, o.qty || 0, o.gold || 0, js(o.meta || {}), o.ago || '1 hour']);
const sale = (db, lines, o = {}) => row(db, { kind: 'shop', intent: 'vendor_sell_many:' + Object.keys(lines).length + ':probe', gold: Object.values(lines).reduce((s, [n, g]) => s + n * g, 0), meta: { lines }, ...o });
const PMETA = () => ({ piece: PIECE, base: BASE, slot: 'weapon', il: 20, rarity: 'rare', traits: [{ id: TRAIT, rank: 1 }], ground: 'mosslight_glade', depth: 6, found_by: 0, at_ms: 1797837754376 });
const soldPiece = (db) => row(db, { kind: 'shop', intent: 'piece_sell:' + PIECE, gold: 90, meta: { ...PMETA(), signature: null, unit_gold: 90 } });
const brokenPiece = (db) => row(db, { kind: 'equip', intent: 'piece_break:' + PIECE, meta: { ...PMETA(), parts: { [PART]: 3 } } });
const put = (db, item, n) => db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3) on conflict (user_id, item_id) do update set qty = excluded.qty', [P, item, n]);
const inBag = (db, item, n) => db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [P, item, n]);
const view = (db, u) => one(db, 'select public.hr_notices_view($1::uuid, 0)', [u]);

async function setup(db) {
  [A, B] = (await db.query("select item_id from public.hr_items where kind is distinct from 'gear' order by item_id limit 2")).rows.map((r) => r.item_id);
  PART = await one(db, 'select item_id from public.hr_carry_parts order by 1 limit 1');
  BASE = await one(db, "select min(item_id) from public.hr_item_slots where equip_slot = 'weapon'");
  TRAIT = await one(db, 'select min(trait_id) from public.hr_piece_traits');
  await db.query('insert into public.player_state (user_id, slot) values ($1, 0), ($2, 0), ($3, 0)', [GM, P, Q]);
  await db.query('insert into public.account_wallet (user_id, gold) values ($1, 1000), ($2, 1000) on conflict (user_id) do update set gold = 1000', [P, Q]);
}

const ARMS = {
  'GR-DOOR': async (db) => {
    const r = await sale(db, { [A]: [2, 30] }), k = key(), s = await ret(db, r, A, { idem: k });
    if (!s || s.ok !== true) return ['CONTROL: the Game Master was answered ' + js(s)];
    const other = await sale(db, { [B]: [1, 5] });
    const bad = await strangers(db, [['items', (o) => items(db, 'sold', o)], ['return', (o) => ret(db, other, B, o)], ['return again', (o) => ret(db, r, A, { ...o, idem: k })], ['check', (o) => ret(db, other, B, { ...o, check: true })],
      ['undo', (o) => undo(db, s.id, o)]], () => all(db));
    bad.push(...await reach(db, '^(hr_gm_(item|return|storage|own)|hr_notices_)', '^hr_gm_returns', ['hr_gm_items', 'hr_gm_return', 'hr_gm_return_undo']));
    await ret(db, other, B);
    let c = await ret(db, await sale(db, { [B]: [1, 5] }), B, { same: true });
    if (c.error !== 'gm_code') bad.push('a return on a spent code was answered ' + js(c));
    c = await undo(db, s.id, { same: true });
    if (c.error !== 'gm_code') bad.push('an undo on a spent code was answered ' + js(c));
    return bad;
  },
  'GR-SOLD': async (db) => {
    const bad = [], r = await sale(db, { [A]: [2, 30], [B]: [1, 7] }), k = key();
    const c = await ret(db, r, A, { check: true }), was = js(await all(db));
    if (!c.ok || c.gold !== 60 || c.qty !== 2 || await stored(db, A) !== 0) bad.push('a check was answered ' + js(c) + ' or moved something');
    const s = await ret(db, r, A, { idem: k });
    if (!s.ok || await stored(db, A) !== 2 || await gold(db) !== 940 || await stored(db, B) !== 0) return ['a return was answered ' + js(s) + ': ' + js(await all(db)) + ' from ' + was];
    const after = js(await all(db)), lost = await ret(db, r, A, { idem: k }), again = await ret(db, r, A), other = await ret(db, r, B, { idem: k });
    if (lost.ok !== true || again.error !== 'already_returned' || other.error !== 'bad_idem') bad.push('the same press was answered ' + js(lost) + ', another ' + js(again) + ', its key on another item ' + js(other));
    if (js(await all(db)) !== after) bad.push('a repeat moved something');
    const b = await ret(db, r, B);
    if (!b.ok || await stored(db, B) !== 1 || await gold(db) !== 933) bad.push('the other stack of the same sale was answered ' + js(b));
    const l = await items(db, 'sold'), line = l.rows && l.rows[0] && l.rows[0].lines.find((x) => x.item === A);
    if (!line || line.qty !== 2 || line.gold !== 60 || !line.returned || line.returned.undo !== true) bad.push('the item history reads ' + js(l));
    return bad;
  },
  'GR-RECORD': async (db) => {
    const bad = [], theirs = await sale(db, { [A]: [2, 30] }, { user: Q }), mine = await sale(db, { [A]: [2, 30] }), old = await sale(db, { [A]: [2, 30] }, { ago: '91 days' }),
      found = await row(db, { kind: 'trait', intent: 'trait_piece', item: BASE, qty: 1, meta: { piece: PIECE } }), spent = await row(db, { kind: 'shop', intent: 'vendor_buy:x', item: A, qty: 2, gold: -60 }),
      forged = await sale(db, { [A]: [2, 3000] }, { gold: 60 }), moved = await row(db, { kind: 'bank', intent: 'bank_deposit', item: A, qty: -5 });
    const was = js(await all(db));
    for (const [what, r, item] of [["another player's sale", theirs, A], ['an item that sale does not hold', mine, B], ['a sale from before the 90 days', old, A], ['a piece that was found', found, BASE], ['a purchase', spent, A],
      ['a line worth more than its row', forged, A], ['a deposit', moved, A], ['no row at all', 2147483000, A], ['no item', mine, null]]) {
      const x = await ret(db, r, item);
      if (x.ok !== false || x.error !== 'no_record') bad.push(what + ' was answered ' + js(x));
    }
    const w = await ret(db, mine, A, { why: 'x' });
    if (w.error !== 'needs_reason') bad.push('a return with no reason was answered ' + js(w));
    if (js(await all(db)) !== was) bad.push('a refused return moved something');
    return bad;
  },
  'GR-SHORT': async (db) => {
    const bad = [], r = await sale(db, { [A]: [2, 30] }), b = await brokenPiece(db);
    await db.query('update public.account_wallet set gold = 59 where user_id = $1', [P]); await put(db, PART, 1); await inBag(db, PART, 1);
    const was = js(await all(db)), x = await ret(db, r, A), y = await ret(db, b, BASE);
    if (x.error !== 'gold_gone' || x.need !== 60 || x.have !== 59) bad.push('a purse one gold short was answered ' + js(x));
    if (y.error !== 'parts_gone' || y.need !== 3 || y.have !== 2) bad.push('parts one short were answered ' + js(y));
    if (js(await all(db)) !== was) bad.push('a short return moved something');
    return bad;
  },
  'GR-PIECE': async (db) => {
    const bad = [], r = await soldPiece(db), s = await ret(db, r, BASE);
    const p = (await db.query('select * from public.trait_pieces where user_id = $1', [P])).rows;
    if (!s.ok || p.length !== 1 || await gold(db) !== 910) return ['a sold piece was answered ' + js(s) + ', the account holds ' + js(p)];
    if (p[0].id !== PIECE || p[0].base !== BASE || p[0].item_level !== 20 || p[0].rarity !== 'rare' || js(p[0].traits) !== js([{ id: TRAIT, rank: 1 }]) || p[0].hunt_id !== 'mosslight_glade' || p[0].depth !== 6 || p[0].stored !== true) bad.push('the piece came back as ' + js(p[0]));
    if (await stored(db, BASE) !== 0) bad.push('a plain copy came beside it');
    // the same piece, broken down in another row while it stands: it can't be there twice
    await put(db, PART, 9);
    const twice = await ret(db, await brokenPiece(db), BASE);
    if (twice.error !== 'already_returned') bad.push('a piece that stands was returned again: ' + js(twice));
    // a Signature was counted as found the day it was: given back, it is not found again
    const rares = async () => Number(await one(db, "select value from public.player_progress where user_id = $1 and slot = 0 and kind = 'stat' and key = 'life:rares' and period_key = ''", [P]) || 0);
    await undo(db, s.id); await db.query('delete from public.player_progress where user_id = $1', [P]);
    await db.query("insert into public.player_progress (user_id, slot, kind, key, period_key, value, state) values ($1, 0, 'stat', 'life:rares', '', 4, 'active')", [P]);
    const sig = await ret(db, await row(db, { kind: 'shop', intent: 'piece_sell:' + PIECE, gold: 90, meta: { ...PMETA(), rarity: 'signature', traits: [], signature: SIGNATURE, unit_gold: 90 } }), BASE);
    if (!sig.ok || await rares() !== 4) bad.push('a Signature given back was answered ' + js(sig) + ' and the finds read ' + await rares());
    return bad;
  },
  'GR-BROKEN': async (db) => {
    const bad = [], b = await brokenPiece(db);
    await put(db, PART, 1); await inBag(db, PART, 5);
    await db.query("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at) values ($1, 0, 'mosslight_glade', now(), now(), now())", [P]);
    const h = await ret(db, b, BASE);
    if (h.error !== 'parts_gone' || await bag(db, PART) !== 5) bad.push("a hunting hero's bag was counted: " + js(h));
    await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1", [P]);
    const v = Number(await one(db, 'select version from public.player_state where user_id = $1', [P])), s = await ret(db, b, BASE);
    if (!s.ok || await stored(db, PART) !== 0 || await bag(db, PART) !== 3 || await gold(db) !== 1000 || await one(db, 'select count(*)::int from public.trait_pieces where id = $1', [PIECE]) !== 1) bad.push('a broken piece was answered ' + js(s) + ': ' + js(await all(db)));
    if (Number(await one(db, 'select version from public.player_state where user_id = $1', [P])) <= v) bad.push('the bag moved and the hero kept its version');
    return bad;
  },
  'GR-OWN': async (db) => {
    const bad = [], has = await one(db, "select exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'email')");
    if (!has) await db.exec('alter table auth.users add column email text');
    await db.query("update auth.users set email = 'Some.One+gm1@example.test' where id = $1", [GM]); await db.query("update auth.users set email = 'some.one@example.test' where id = $1", [P]);
    await db.query('insert into public.account_wallet (user_id, gold) values ($1, 1000) on conflict (user_id) do update set gold = 1000', [GM]);
    for (const [who, user] of [['the walled account', GM], ['the same mailbox', P]]) {
      const x = await ret(db, await sale(db, { [A]: [2, 30] }, { user }), A, { user });
      if (x.error !== 'own_account' || await stored(db, A, user) !== 0) bad.push(who + ' was answered ' + js(x));
    }
    await db.query("update auth.users set email = 'another@example.test' where id = $1", [Q]);
    const ok = await ret(db, await sale(db, { [A]: [2, 30] }, { user: Q }), A, { user: Q });
    if (!ok.ok) bad.push('another player was answered ' + js(ok));
    return bad;
  },
  'GR-DAY': async (db) => {
    const bad = []; let last;
    for (let i = 0; i < 5; i++) { last = await ret(db, await sale(db, { [A]: [1, 1] }), A); if (!last.ok) return ['return ' + (i + 1) + ' was answered ' + js(last)]; }
    const six = await ret(db, await sale(db, { [A]: [1, 1] }), A), u = await undo(db, last.id);
    if (six.error !== 'day_limit' || await stored(db, A) !== 4) bad.push('the sixth of a day was answered ' + js(six));
    if (!u.ok) bad.push('an undo on a full day was answered ' + js(u));
    return bad;
  },
  'GR-UNDO': async (db) => {
    const bad = [], r = await sale(db, { [A]: [2, 30] }), first = js((await all(db)).slice(0, 5)), s = await ret(db, r, A), k = key(), u = await undo(db, s.id, { idem: k });
    if (!u.ok || js((await all(db)).slice(0, 5)) !== first) bad.push('an undo was answered ' + js(u) + ' and left ' + js(await all(db)));
    const again = await undo(db, s.id);
    if (again.error !== 'no_return' || js((await all(db)).slice(0, 5)) !== first) bad.push('a second undo was answered ' + js(again));
    const s2 = await ret(db, r, A);
    if (!s2.ok || (await undo(db, s2.id, { idem: k })).ok !== true) bad.push('CONTROL: a row undone was answered ' + js(s2));
    await put(db, A, 1);
    if ((await undo(db, s2.id)).error !== 'item_used' || await stored(db, A) !== 1) bad.push('an item already used was taken back');
    await put(db, A, 2); await db.query("update public.hr_gm_returns set at = at - interval '25 hours' where id = $1", [s2.id]);
    if ((await undo(db, s2.id)).error !== 'undo_late') bad.push('a return from yesterday was undone');
    await db.query("update public.hr_gm_returns set at = clock_timestamp() where id = $1", [s2.id]);
    if (!(await undo(db, s2.id)).ok) bad.push('CONTROL: the second undo');
    if ((await ret(db, r, A)).error !== 'already_returned') bad.push('one row came back a third time');
    // a piece on a hero is no longer in Storage; its parts come back with an undo
    await put(db, PART, 3);
    const p = await ret(db, await brokenPiece(db), BASE);
    if (!p.ok) return bad.concat('CONTROL: ' + js(p));
    await db.query("update public.trait_pieces set stored = false, chest_id = null, worn_slot = 0, worn_equip_slot = 'weapon', worn_at = now() where id = $1", [PIECE]);
    if ((await undo(db, p.id)).error !== 'item_used') bad.push('a worn piece was taken back');
    await db.query('update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null, stored = true where id = $1', [PIECE]);
    // one its owner has changed since stays its owner's
    for (const [what, set, back] of [['raised', 'item_level = 21', 'item_level = 20'], ['rerolled', "traits = jsonb_set(traits, '{0,rank}', '2')", 'traits = $2::jsonb']]) {
      await db.query('update public.trait_pieces set ' + set + ' where id = $1', [PIECE]);
      if ((await undo(db, p.id)).error !== 'item_used') { bad.push('a piece ' + what + ' since was taken back'); return bad; }
      await db.query('update public.trait_pieces set ' + back + ' where id = $1', back.includes('$2') ? [PIECE, js([{ id: TRAIT, rank: 1 }])] : [PIECE]);
    }
    if (!(await undo(db, p.id)).ok || await stored(db, PART) !== 3 || await one(db, 'select count(*)::int from public.trait_pieces where id = $1', [PIECE]) !== 0) bad.push('an undone piece left ' + js(await all(db)));
    return bad;
  },
  'GR-TOLD': async (db) => {
    const bad = [], s = await ret(db, await sale(db, { [A]: [2, 30] }), A), v = await view(db, P);
    if (!v || v.length !== 1 || v[0].kind !== 'returned' || v[0].item !== A || v[0].qty !== 2 || v[0].gold !== 60 || v[0].state !== 'on') bad.push('the player reads ' + js(v));
    if (await view(db, Q) !== null) bad.push('another player reads ' + js(await view(db, Q)));
    await seen(db, Q, s.id);
    if (await view(db, P) === null) bad.push("another player closed it");
    const c = await seen(db, P, s.id);
    if (!c || c.ok !== true || !c.state || await view(db, P) !== null) bad.push('closing it was answered ' + js(c).slice(0, 200));
    await undo(db, s.id);
    if (((await view(db, P)) || [{}])[0].state !== 'canceled') bad.push('an undo is not told: ' + js(await view(db, P)));
    return bad;
  },
  /* 2071 applied again after this file leaves this file's hr_notices_view; the same block without its check would put its own back */
  'GR-TWICE': async (db) => {
    const bad = [], body = () => one(db, "select md5(prosrc) from pg_proc where oid = 'public.hr_notices_view(uuid,integer)'::regprocedure"), was = await body();
    const block = (/^do \$view\$[\s\S]*?^end \$view\$;/m.exec(readFileSync(new URL('../supabase/migrations/2071-gm-notices.sql', import.meta.url), 'utf8')) || [''])[0], check = /^  if v_md5 = '[0-9a-f]{32}' then return; end if;\n/m;
    if (!check.test(block)) return ['CONTROL: 2071 has no check to run'];
    await db.exec(block);
    if ((await body()) !== was) bad.push('2071 applied again put its own hr_notices_view back');
    await db.exec('savepoint planted'); let bit = false;
    try { await db.exec(block.replace(check, '')); bit = (await body()) !== was; } catch (e) { bit = /PIN/.test(e.message); }
    await db.exec('rollback to savepoint planted');
    if (!bit) bad.push('CONTROL: without its check the block changed nothing');
    return bad;
  },
  'GR-LEDGER': async (db) => {
    const bad = [], r = await sale(db, { [A]: [2, 30] });
    await put(db, PART, 1); await inBag(db, PART, 2);
    const s = await ret(db, r, A), p = await ret(db, await brokenPiece(db), BASE);
    if (!s.ok || !p.ok) return ['CONTROL: ' + js([s, p])];
    const sums = async (rows) => Object.fromEntries((await db.query("select coalesce(item_id, '-') as i, sum(qty)::int as q, sum(gold)::int as g from public.player_ledger where user_id = $1 and kind = 'admin' group by 1", [P])).rows.map((x) => [x.i, [x.q, x.g]]).concat(rows));
    const a = await sums([]);
    if (js(a[A]) !== '[2,-60]' || js(a[PART]) !== '[-3,0]' || js(a[BASE]) !== '[1,0]') bad.push('the journal reads ' + js(a));
    await undo(db, s.id); await undo(db, p.id);
    const z = await sums([]);
    if (js(z[A]) !== '[0,0]' || js(z[PART]) !== '[0,0]' || js(z[BASE]) !== '[0,0]') bad.push('after both undos the journal reads ' + js(z));
    const why = await one(db, "select string_agg(verb || ' ' || coalesce(reason, '-'), ', ' order by id) from public.hr_gm_log where outcome = 'ok' and idem is not null", []);
    if (why !== 'item_return sold by mistake, item_return sold by mistake, item_undo wrong one, item_undo wrong one') bad.push('the record reads ' + js(why));
    return bad;
  },
};

const R = 'public.hr_gm_return(uuid,bigint,text,text,boolean,uuid)', U = 'public.hr_gm_return_undo(bigint,text,uuid)';
const MUTANTS = [
  ['GR-DOOR', 'the return asks nobody who they are', R, 'if v_no is not null then return v_no; end if;', ''],
  ['GR-DOOR', 'the undo asks nobody who they are', U, 'if v_no is not null then return v_no; end if;', ''],
  ['GR-DOOR', 'the item history asks nobody who they are', 'public.hr_gm_items(uuid,text,bigint)', 'if v_no is not null then return v_no; end if;', ''],
  ['GR-SOLD', 'the gold stays with the player', R, 'v_purse := public.hr_purse_move(p_target, -x.gold, 0);', 'null;'],
  ['GR-SOLD', 'a row comes back as often as asked', R, "if r.id is not null and (r.undone_at is null or r.times >= 2) then v_err := 'already_returned';", "if false then v_err := 'already_returned';"],
  ['GR-SOLD', "a key answers for another item", R, "is distinct from (p_row::text, p_item)", 'is distinct from (p_row::text, v_no->>\'item\')'],
  ['GR-RECORD', "any player's row will do", R, 'g.user_id = p_target and g.id = p_row', 'g.id = p_row'],
  ['GR-RECORD', 'a found item counts as sold', R, "and y.how in ('sold', 'broken')", ''],
  ['GR-RECORD', 'a line may be worth more than its row', R, "or (x.how = 'sold' and x.gold > coalesce(l.gold, 0))", ''],
  ['GR-RECORD', 'the 90 days are not kept', R, "and g.at > now() - interval '90 days'", ''],
  ['GR-SHORT', 'a short purse is let through', R, "if coalesce(v_purse, 0) < x.gold then", 'if false then'],
  ['GR-PIECE', 'the piece loses its id', R, 'values (x.piece, p_target,', 'values (gen_random_uuid(), p_target,'],
  ['GR-PIECE', 'a piece that stands can come back', R, 'elsif x.piece is not null and exists (select 1 from public.trait_pieces t where t.id = x.piece) then', 'elsif false then'],
  ['GR-BROKEN', "a hunting hero's bag is counted", R, 'case when v_hunt.id is null then', 'case when true then'],
  ['GR-OWN', 'the same mailbox is anyone', 'public.hr_gm_own_account(uuid)', "'\\+[^@]*@', '@'", "'#', '#'"],
  ['GR-DAY', 'no bound a day', R, '>= c_day then', '>= 1000 then'],
  ['GR-UNDO', 'a worn piece is taken off a hero', U, 'and t.stored and t.worn_slot is null and t.escrow is null', ''],
  ['GR-UNDO', 'a raised piece is taken back', U, "and t.item_level = (g.meta->>'il')::int", ''],
  ['GR-UNDO', 'a rerolled piece is taken back', U, 'and t.traits = (select y.traits', 'and t.traits is distinct from (select null::jsonb'],
  ['GR-PIECE', 'a Signature is found twice', R, "if x.rarity = 'signature' then", 'if false then'],
  ['GR-UNDO', 'an undo has no end', U, "elsif r.at < now() - interval '24 hours' then v_err := 'undo_late';", ''],
  ['GR-UNDO', 'an undo pays each time', U, 'if r.id is null or r.undone_at is not null then', 'if r.id is null then'],
  ['GR-UNDO', 'a row comes back without end', R, 'or r.times >= 2', ''],
  ['GR-TOLD', "any player closes it", 'public.hr_return_seen(integer,bigint)', 'and r.user_id = v_uid', ''],
  ['GR-TOLD', "everyone reads it", 'public.hr_notices_view(uuid,integer)', 'r.user_id = p_user and', ''],
  ['GR-LEDGER', 'the parts leave no row', R, "p_target, l.slot, 'admin', 'item_parts:' || l.id, k.part, -k.n", "p_target, l.slot, 'admin', 'item_parts:' || l.id, k.part, 0"],
];
play('gm-return', ARMS, MUTANTS, setup, process.argv.includes('--mutate')).catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
