#!/usr/bin/env node
// tests/signature-upgrade-db.mjs — A SIGNATURE TAKES A BETTER ITEM'S LEVEL AND STATS, FOR THAT ITEM AND THE GOLD, ONCE
// (2833-signature-upgrade.sql, 3330-signature-armor-upgrade.sql, src/core/signature-upgrade.js; Tyler, 2026-12-24 and 27; docs/design/redesign/13-security-list.md S-375, S-450).
//
//   node tests/signature-upgrade-db.mjs            the guard
//   node tests/signature-upgrade-db.mjs --mutate   the proof: each planted defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite), every press as the client role.
//   SU-1 ONE RULE: for every Signature weapon, armor piece and shield that drops and every item worn in any slot, the server's answer (hr_signature_upgrade_target) is the
//        core's (upgradeTo), which the screen shows before the press: the same yes or no and why, the same item Level, the same gold.
//   SU-2 NEVER A RICHER SALE: no rise of the store's bid for the Signature reaches the gold the upgrade burned, over every pair of item Levels, at every slot's price.
//   SU-3 THE PRESS: the piece keeps its id, Signature and name and takes the weapon's item and item Level; the weapon goes (the bag's first, then
//        Storage's), the gold goes once, one ledger row says both; the same key again moves nothing; the same weapon again is no better.
//   SU-4 REFUSED, AND NOTHING MOVES: a Rare, a worn, stored or listed Signature, another account's, a price that is not the server's, too little gold, a
//        weapon nobody holds, one the hero has locked (in the bag or in Storage), a locked Signature (2950), another kind, a Tower weapon, another Signature's own item, a hero out hunting, the switch off.
//   SU-5 THE UPGRADED ONE STILL PLAYS: worn, it is the hero's Signature, on the stats of its new weapon.
//   SU-7 THE STORE'S PRICE (2836-signature-own-price.sql): for every Signature, the price shown and paid is the core's (piece-value.js pieceStoreBid),
//        and none pays more an hour of hunting than the rarity's hours do.
//   SU-8 THE MARKET TAKES THE SUGGESTED PRICE: a Klub goes up at the price the Sell sheet fills in (market-pieces.js pieceChips over the server's rules
//        and `sell`) and sells at it; a gold under the store's price is refused, for the Klub and for a Signature at the rarity's hours; no Wanted
//        meets a Signature, whatever it offers.
//   SU-9 ARMOR AND SHIELDS: a body, a belt, a cape and a shield each take a better one of their weight or kind, a Fine and a named piece included, at their
//        slot's price; another weight, a spellbook for a shield, another slot and jewelry are refused; worn, the hero plays the Signature on the new stats.
//   SU-10 THE SAME DEAL IN EVERY SLOT: each slot's steps are the weapon's for its share of a hero's gear (GEAR_STEPS.slotPm).
//   SU-6 TWO HEROES, ONE WEAPON: the second press of the account finds it gone and pays nothing.
//
// mutant-anchors: supabase/migrations/2833-signature-upgrade.sql supabase/migrations/3330-signature-armor-upgrade.sql supabase/migrations/2836-signature-own-price.sql src/core/signature-upgrade.js
// ci-step: in-page-6 | Signature upgrade - a Signature takes a better item's Level and stats, once, for that item and the server's gold (2833, 3330)
// ci-run: node tests/signature-upgrade-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/signature-upgrade-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { judge } from './_mutant-verdict.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { upgradeTo, upgradeFee } from '../src/core/signature-upgrade.js';
import { pieceStoreBid } from '../src/core/piece-value.js';
import { SIGNATURES, SIGNATURE_DROPS } from '../src/data/signatures.js';
import { ITEMS } from '../src/data/items.js';
import { pieceChips } from '../src/shell/market-pieces.js';
import { rulesOf } from '../src/shell/market-model.js';
import { DROP_HOURS } from '../src/data/drop-hours.js';
import { SIGNATURE_UPGRADE } from '../src/data/carry-ranks.js';
import { GEAR_STEPS } from '../src/data/danger.js';

const idem = () => crypto.randomUUID();
const js = (x) => JSON.stringify(x === undefined ? null : x).slice(0, 200);
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
async function asClient(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
/* the Market's verbs answer the edge alone: its role, the verified account passed */
async function asEdge(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await db.exec('set role hr_engine');
  try { const r = (await db.query(sql, [uid, ...params])).rows[0]; return r ? Object.values(r)[0] : undefined; } finally { await db.exec('reset role'); }
}
const press = (db, uid, piece, base, o = {}) => asClient(db, uid, 'select public.hr_signature_upgrade($1, $2::uuid, $3, $4, $5::uuid)',
  [o.slot || 0, piece, base, o.fee === undefined ? upgradeFee(ITEMS[base].slot, ITEMS[base].iL) : o.fee, o.key || idem()]);
const WEAPON_SIGNATURES = Object.keys(SIGNATURES).filter((id) => SIGNATURES[id].slot === 'weapon' && SIGNATURE_DROPS[id]);
const WEAPONS = Object.keys(ITEMS).filter((id) => ITEMS[id].slot === 'weapon');
const SLOTS = Object.keys(SIGNATURE_UPGRADE.steps), DROPPING = Object.keys(SIGNATURES).filter((id) => SLOTS.includes(SIGNATURES[id].slot) && SIGNATURE_DROPS[id]);
const WORN = Object.keys(ITEMS).filter((id) => ITEMS[id].slot);

let kill = 0;
const plant = (db, uid, o = {}) => one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
  values ($1, 0, $2, $9, $3, $4, $5::jsonb, $6, 'muster_barrows', 600, 3, gen_random_uuid(), $7, $8) returning id`,
[uid, o.base || 'klappas_club', ITEMS[o.base || 'klappas_club'].iL, o.rarity || 'signature', JSON.stringify(o.traits || []), o.rarity ? null : o.signature || 'klappas_club', ++kill, kill, o.slot || ITEMS[o.base || 'klappas_club'].slot]);

async function guard({ sql, core = upgradeTo } = {}) {
  const out = [];
  const { db } = await bootReplay();
  if (sql) {
    const def = (await one(db, 'select pg_get_functiondef($1::regprocedure)', [sql.fn])).replace(/\r/g, '');
    if (!def.includes(sql.find)) throw new Error('HARNESS: ' + sql.fn + ' has no ' + JSON.stringify(sql.find.slice(0, 60)));
    await db.exec(def.replace(sql.find, () => sql.repl));
  }
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const [a, b] = H.UIDS, GOLD = 5000000;
  await db.query('begin');
  for (const uid of [a, b]) await H.character(db, M, uid, { level: 60, inv: {}, gold: GOLD });
  await db.query('commit');
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'signature_upgrade')");
  const hold = (uid, item, n, slot = 0) => db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, $4) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [uid, slot, item, n]);
  const bag = async (uid, item) => Number(await one(db, 'select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)', [uid, item]));
  const bank = async (uid, item) => Number(await one(db, 'select coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)', [uid, item]));
  const purse = async (uid) => Number(await one(db, 'select public.hr_purse_of($1)', [uid]));
  const pieceOf = async (id) => (await db.query('select id, base, item_level, rarity, signature, worn_slot from public.trait_pieces where id = $1', [id])).rows[0];

  /* SU-1: every Signature by every item worn; `yes` counts the pairs that may go, so an answer of no to everything is no pass */
  /* (a closed ground's weapon is no item to the server yet, and nobody can hold one) */
  const known = new Set((await db.query('select item_id from public.hr_items')).rows.map((x) => x.item_id)), worn = WORN.filter((w) => known.has(w));
  if (worn.length < WORN.length * 0.9) out.push('SU-1 CONTROL: the server knows only ' + worn.length + ' of ' + WORN.length + ' items worn');
  let no = 0; const yes = Object.fromEntries(SLOTS.map((s) => [s, 0]));
  const target = 'select w.id, public.hr_signature_upgrade_target(jsonb_populate_record(null::public.trait_pieces, $1::jsonb), w.id) as a from unnest($2::text[]) w(id)';
  for (const id of DROPPING) {
    const base = SIGNATURE_DROPS[id].base, il = ITEMS[base].iL;
    const slot = SIGNATURES[id].slot;
    for (const { id: w, a: s } of (await db.query(target, [JSON.stringify({ rarity: 'signature', signature: id, slot, base, item_level: il }), worn])).rows) {
      const c = core({ rarity: 'signature', slot, base, il }, w);
      if (c.ok) yes[slot]++; else no++;
      if (!!s.ok !== c.ok || (c.ok ? s.il !== c.il || s.fee !== c.fee : s.error !== c.error)) { if (out.length < 6) out.push('SU-1 ' + id + ' with ' + w + ': the screen says ' + js(c) + ', the server ' + js(s)); }
    }
  }
  if (yes.weapon < WEAPON_SIGNATURES.length * 5 || SLOTS.some((s) => yes[s] < 2) || no < 100 || DROPPING.length < 25) out.push('SU-1 CONTROL: ' + DROPPING.length + ' Signatures, ' + js(yes) + ' pairs may go, ' + no + ' may not');

  /* SU-2, on the server's own bid and fee */
  const levels = [...new Set(WORN.map((w) => ITEMS[w].iL).filter(Number.isInteger))];
  const rich = (await db.query(`select a.il lo, b.il hi, public.hr_piece_store_bid('signature', b.il, null) - public.hr_piece_store_bid('signature', a.il, null) as rise, (select min(public.hr_signature_upgrade_fee(s, b.il)) from unnest($2::text[]) s) as fee
                                  from unnest($1::int[]) a(il) join unnest($1::int[]) b(il) on b.il > a.il`, [levels, SLOTS])).rows;
  for (const r of rich.filter((x) => !(Number(x.rise) < Number(x.fee))).slice(0, 3)) out.push('SU-2 item Level ' + r.lo + ' to ' + r.hi + ' raises the store\'s bid by ' + r.rise + ' for a fee of ' + r.fee);
  if (rich.length < 20 || !(pieceStoreBid({ rarity: 'signature', il: 160, traits: [] }) > pieceStoreBid({ rarity: 'signature', il: 5, traits: [] }))) out.push('SU-2 CONTROL: the bid does not rise with item Level, so nothing is read');

  /* SU-3: once from the bag, once from Storage */
  const UP = 'steel_warhammer', TOP = 'rune_warhammer', p = await plant(db, a), key = idem();
  await hold(a, UP, 2);
  await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 1), ($1, $3, 1)', [a, UP, TOP]);
  const r = await press(db, a, p, UP, { key });
  const after = await pieceOf(p), listed = ((r && r.pieces && r.pieces.pieces) || []).find((x) => x.id === p);
  if (!r || r.ok !== true) out.push('SU-3 the press answered ' + js(r));
  if (!after || after.base !== UP || after.item_level !== ITEMS[UP].iL || after.signature !== 'klappas_club' || after.rarity !== 'signature') out.push('SU-3 the piece reads ' + js(after));
  if (!listed || listed.base !== UP || listed.il !== ITEMS[UP].iL) out.push('SU-3 the answer is no envelope with the upgraded piece: ' + js(listed));
  if (await bag(a, UP) !== 1 || await bank(a, UP) !== 1) out.push('SU-3 the weapon used came from ' + (await bag(a, UP)) + ' left in the bag and ' + (await bank(a, UP)) + ' in Storage, want 1 and 1');
  if (await purse(a) !== GOLD - upgradeFee('weapon', ITEMS[UP].iL)) out.push('SU-3 the purse holds ' + (await purse(a)));
  const rows = (await db.query("select gold, meta from public.player_ledger where user_id = $1 and intent = $2", [a, 'signature_upgrade:' + p + ':' + UP])).rows;
  if (rows.length !== 1 || Number(rows[0].gold) !== -upgradeFee('weapon', ITEMS[UP].iL) || rows[0].meta.from.base !== 'klappas_club' || rows[0].meta.to.base !== UP) out.push('SU-3 the ledger says ' + js(rows));
  const again = await press(db, a, p, UP, { key });
  if (!again || again.replayed !== true || await purse(a) !== GOLD - upgradeFee('weapon', ITEMS[UP].iL) || await bag(a, UP) !== 1) out.push('SU-3 the same key again moved something, or answered ' + js(again));
  const same = await press(db, a, p, UP);
  if (!same || same.error !== 'not_higher') out.push('SU-3 the same weapon a second time answered ' + js(same));
  const top = await press(db, a, p, TOP);
  if (!top || top.ok !== true || await bank(a, TOP) !== 0 || (await pieceOf(p)).base !== TOP) out.push('SU-3 a weapon in Storage did not go in: ' + js(top && (top.error || top.ok)));

  /* SU-4: each refusal by name, with the piece, the weapon and the gold where they were */
  await hold(a, UP, 1); await hold(b, UP, 1);
  const refused = async (label, code, piece, base, o = {}, uid = a) => {
    const state = async () => js([await pieceOf(piece), await bag(uid, base), await bank(uid, base), await purse(uid)]);
    const was = await state(), x = await press(db, uid, piece, base, o);
    if (!x || x.error !== code) out.push('SU-4 ' + label + ' answered ' + js(x) + ', want ' + code);
    if (await state() !== was) out.push('SU-4 ' + label + ' moved something');
  };
  const q = await plant(db, a), set = (sqlSet) => db.query('update public.trait_pieces set ' + sqlSet + ' where id = $1', [q]);
  await refused('a Rare', 'not_signature', await plant(db, a, { rarity: 'rare', base: 'iron_warhammer', traits: [{ id: 'first_rank', rank: 1 }] }), UP);
  await set("worn_slot = 0, worn_equip_slot = 'weapon', worn_at = now()");
  await refused('a worn Signature', 'piece_worn', q, UP);
  await set('worn_slot = null, worn_equip_slot = null, worn_at = null, stored = true');
  await refused('a stored Signature', 'piece_stored', q, UP);
  await set("stored = false, escrow = 'market'");
  await refused('a listed Signature', 'piece_escrowed', q, UP);
  await set('escrow = null');
  /* 2950-rare-lock.sql's mark on the piece; this chain may end before that file */
  await db.query('alter table public.trait_pieces add column if not exists locked boolean not null default false');
  await set('locked = true');
  await refused('a locked Signature', 'item_locked', q, UP);
  await set('locked = false');
  await refused('another account\'s Signature', 'unknown_piece', q, UP, {}, b);
  await refused('a price of the player\'s own', 'quote_changed', q, UP, { fee: 1 });
  await refused('a weapon nobody holds', 'no_base', q, 'mithril_warhammer');
  const lock = (on) => db.query('insert into public.player_item_rules (user_id, slot, item_id, locked) values ($1, 0, $2, true) on conflict (user_id, slot, item_id) do update set locked = true', [a, UP]).then(() => (on ? null : db.query('delete from public.player_item_rules where user_id = $1 and item_id = $2', [a, UP])));
  await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [a, UP]);
  await lock(true);
  await refused('a locked weapon', 'item_locked', q, UP);
  await db.query('delete from public.player_inventory where user_id = $1 and item_id = $2', [a, UP]);
  await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 1)', [a, UP]);
  await refused('a locked weapon in Storage', 'item_locked', q, UP);
  await lock(false); await hold(a, UP, 1);
  const others = { 'another kind': ['wrong_kind', 'mithril_sword'], 'a weapon that always has a Trait': ['not_plain', WEAPONS.find((w) => upgradeTo({ rarity: 'signature', slot: 'weapon', base: 'klappas_club', il: 5 }, w).error === 'not_plain' && w !== 'klappas_club')] };
  for (const [label, [code, w]] of Object.entries(others)) { await hold(a, w, 1); await refused(label, code, q, w); }
  await hold(a, 'klappas_club', 1);
  await refused('the Klub\'s own item', 'not_plain', q, 'klappas_club');
  await db.query("update public.hr_flags set enabled = false where key = 'signature_upgrade'");
  await refused('the switch off', 'not_open', q, UP);
  await db.query("update public.hr_flags set enabled = true where key = 'signature_upgrade'");
  await db.query('select public.hr_purse_move($1, 5 - public.hr_purse_of($1), 0)', [a]);
  await refused('too little gold', 'insufficient_gold', q, UP);
  await db.query('select public.hr_purse_move($1, $2 - public.hr_purse_of($1), 0)', [a, GOLD]);
  const src = await one(db, "select prosrc from pg_proc where oid = 'public.hr_signature_upgrade(integer,uuid,text,bigint,uuid)'::regprocedure");
  if (!/v_r := public\.hr_hunt_open_refusal\(c_verb, v_uid, p_slot\);\s+if v_r is not null then return v_r; end if;/.test(src)) out.push('SU-4 a hero out hunting is not refused');

  /* SU-6: the account's last one, pressed twice for two Signatures */
  const q2 = await plant(db, a), g0 = await purse(a);
  await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [a, UP]);
  const first = await press(db, a, q, UP), second = await press(db, a, q2, UP);
  if (!first || first.ok !== true || !second || second.error !== 'no_base' || await purse(a) !== g0 - upgradeFee('weapon', ITEMS[UP].iL)) out.push('SU-6 one weapon answered ' + js(first && (first.error || first.ok)) + ' then ' + js(second && (second.error || second.ok)));

  /* SU-7: every Signature at five item Levels; then the section's `sell`, which the press must name */
  let own = 0;
  for (const id of Object.keys(SIGNATURE_DROPS)) {
    for (const il of [0, 5, 40, 100, 160]) {
      const s = Number(await one(db, 'select public.hr_piece_bid(jsonb_populate_record(null::public.trait_pieces, $1::jsonb))', [JSON.stringify({ rarity: 'signature', signature: id, slot: SIGNATURES[id].slot, item_level: il, traits: [] })]));
      const c = pieceStoreBid({ rarity: 'signature', signature: id, il, traits: [] }), all = pieceStoreBid({ rarity: 'signature', il, traits: [] });
      if (s !== c) out.push('SU-7 ' + id + ' at item Level ' + il + ' sells for ' + s + ', the core says ' + c);
      const hours = SIGNATURE_DROPS[id].hours || DROP_HOURS.rarity.signature.everyHours;
      if (hours !== DROP_HOURS.rarity.signature.everyHours) own++;
      if (c / hours > all / DROP_HOURS.rarity.signature.everyHours + 1) out.push('SU-7 ' + id + ' pays ' + (c / hours).toFixed(1) + ' gp an hour of hunting, a Signature ' + (all / DROP_HOURS.rarity.signature.everyHours).toFixed(1));
    }
  }
  if (!own) out.push('SU-7 CONTROL: no Signature has drop hours of its own');
  const q3 = await plant(db, a), view = await one(db, 'select public.hr_trait_pieces_view($1, 0)', [a]), shown = view.pieces.find((x) => x.id === q3), want = pieceStoreBid({ rarity: 'signature', signature: 'klappas_club', il: ITEMS.klappas_club.iL, traits: [] });
  if (!shown || shown.sell !== want) out.push('SU-7 the Klub is shown at ' + js(shown && shown.sell) + ', want ' + want);
  const g1 = await purse(a), sold = await asClient(db, a, 'select public.hr_piece_sell(0, $1::uuid, $2, $3::uuid)', [q3, want, idem()]);
  if (!sold || sold.ok !== true || await purse(a) !== g1 + want) out.push('SU-7 the sale answered ' + js(sold && (sold.error || sold.ok)) + ' and paid ' + (await purse(a) - g1));

  /* SU-8: listed at the price the Sell sheet fills in, then bought by the other account */
  await db.query('update public.hr_market_config set enabled = true');
  await db.query('update public.player_state set level_xp = 100000000 where user_id = any($1::uuid[])', [[a, b]]);
  const rules = rulesOf(await one(db, "select jsonb_build_object('enabled', enabled, 'fee_bp', list_fee_bp, 'fee_min', list_fee_min, 'cut_bp', house_tax_bp) from public.hr_market_config"));
  const list = (id, ask) => asEdge(db, a, 'select public.hr_market_piece_list($1::uuid, 0, $2::uuid, $3::uuid, $4)', [idem(), id, ask]);
  const klub = await plant(db, a), rarityFloor = pieceStoreBid({ rarity: 'signature', il: ITEMS.klappas_club.iL, traits: [] });
  const ask = pieceChips(rules, (await one(db, 'select public.hr_trait_pieces_view($1, 0)', [a])).pieces.find((x) => x.id === klub), null)[0].ask;
  if (!(ask > want && ask < rarityFloor)) out.push('SU-8 CONTROL: the sheet fills in ' + ask + ', not between ' + want + ' and ' + rarityFloor);
  const wanted = await asEdge(db, b, "select public.hr_market_want_piece_place($1::uuid, 0, $2::uuid, 'weapon', '{}'::text[], 1, 'rare', $3)", [idem(), rarityFloor + 1000]);
  const offers = await asEdge(db, a, 'select public.hr_market_piece_wants($1::uuid, 0, $2::uuid[])', [[klub]]);
  if (!wanted || wanted.ok !== true || !offers || offers.ok !== true || js(offers.wants) !== '{}') out.push('SU-8 a Wanted answered ' + js(wanted && (wanted.error || wanted.ok)) + ' and offers the Klub ' + js(offers));
  const under = await list(klub, want - 1), up = await list(klub, ask);
  if (!under || under.error !== 'price_below_shop' || Number(under.floor) !== want) out.push('SU-8 a gold under the store answered ' + js(under));
  if (!up || up.ok !== true || !up.listed || !up.listed.listing_id) out.push('SU-8 the suggested ' + ask + ' gp answered ' + js(up && (up.ok ? up.listed : up)));
  else {
    const buy = await asEdge(db, b, 'select public.hr_market_piece_buy($1::uuid, 0, $2::uuid, $3::uuid, $4)', [idem(), up.listed.listing_id, ask]);
    if (!buy || buy.ok !== true || await one(db, 'select user_id from public.trait_pieces where id = $1', [klub]) !== b) out.push('SU-8 the buyer was answered ' + js(buy && (buy.error || buy.ok)));
  }
  const other = WEAPON_SIGNATURES.find((id) => !SIGNATURE_DROPS[id].hours), plain = await plant(db, a, { base: SIGNATURE_DROPS[other].base, signature: other });
  const floor = pieceStoreBid({ rarity: 'signature', signature: other, il: ITEMS[SIGNATURE_DROPS[other].base].iL, traits: [] }), low = await list(plain, floor - 1), fair = await list(plain, floor);
  if (!low || low.error !== 'price_below_shop' || Number(low.floor) !== floor || !fair || fair.ok !== true) out.push('SU-8 ' + other + ' answered ' + js(low) + ' under its price and ' + js(fair && (fair.error || fair.ok)) + ' at it');

  /* SU-9: the armor and the shield, then each one's refusals; the price is the slot's */
  await db.query('select public.hr_purse_move($1, $2 - public.hr_purse_of($1), 0)', [a, GOLD]);
  const ARMOR = [['lamplighters_robe', 'warlock_body_fine', ['wrong_kind', 'mithril_platebody'], ['wrong_kind', 'warlock_pants']], ['quarry_chain', 'steel_belt', ['wrong_kind', 'scholar_belt'], ['not_higher', 'iron_belt']],
    ['sergeants_sash', 'shadowsilk_cape', ['wrong_kind', 'mithril_belt'], ['not_higher', 'houndskin_cloak']], ['bannermans_pavise', 'mithril_faced_shield', ['wrong_kind', 'maple_spellbook'], ['wrong_kind', UP]],
    ['slake_waders', 'mithril_boots', ['wrong_kind', 'warlock_boots'], ['not_plain', 'slake_waders']]];
  for (const [sig, better, ...no2] of ARMOR) {
    const id = await plant(db, a, { base: SIGNATURE_DROPS[sig].base, signature: sig });
    for (const [code, item] of no2) if (known.has(item)) { await hold(a, item, 1); await refused(sig + ' with ' + item, code, id, item); }
    await hold(a, better, 1);
    const g = await purse(a), x = await press(db, a, id, better), now = await pieceOf(id);
    if (!x || x.ok !== true || !now || now.base !== better || now.item_level !== ITEMS[better].iL || now.signature !== sig) out.push('SU-9 ' + sig + ' with ' + better + ' answered ' + js(x && (x.error || x.ok)) + ' and reads ' + js(now));
    if (await bag(a, better) !== 0 || await purse(a) !== g - upgradeFee(ITEMS[better].slot, ITEMS[better].iL)) out.push('SU-9 ' + sig + ' left ' + (await bag(a, better)) + ' ' + better + ' in the bag and paid ' + (g - await purse(a)));
    if (sig === 'slake_waders') {
      const on = await asClient(db, a, 'select public.hr_piece_wear(0, $1::uuid, null, $2::uuid)', [id, idem()]), feet = await one(db, "select item_id from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'boots'", [a]);
      if (!on || on.ok !== true || feet !== better || await one(db, 'select public.hr_worn_signature_of($1, 0)', [a]) !== sig) out.push('SU-9 worn, the feet hold ' + feet + ' (' + js(on && (on.error || on.ok)) + ')');
      /* off again, so SU-5 reads the weapon's Signature */
      await db.query('update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = $1', [id]);
      await db.query("delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'boots'", [a]);
    }
  }
  const jewel = Object.keys(SIGNATURE_DROPS).find((id) => SIGNATURES[id].slot === 'ring'), better = Object.keys(ITEMS).find((i) => ITEMS[i].slot === 'ring' && ITEMS[i].iL > ITEMS[SIGNATURE_DROPS[jewel].base].iL);
  await hold(a, better, 1);
  await refused('a Signature ring', 'wrong_slot', await plant(db, a, { base: SIGNATURE_DROPS[jewel].base, signature: jewel }), better, { fee: 1000 });

  /* SU-10 */
  for (const s of SLOTS) {
    const want = Math.round((SIGNATURE_UPGRADE.steps.weapon * GEAR_STEPS.slotPm[s]) / GEAR_STEPS.slotPm.weapon);
    if (SIGNATURE_UPGRADE.steps[s] !== want) out.push('SU-10 ' + s + ' pays ' + SIGNATURE_UPGRADE.steps[s] + ' steps, its share of the weapon\'s is ' + want);
  }

  /* SU-5 */
  await db.query("delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'shield'", [a]);
  const wore = await asClient(db, a, 'select public.hr_piece_wear(0, $1::uuid, null, $2::uuid)', [q, idem()]);
  const hand = await one(db, "select item_id from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'weapon'", [a]), plays = await one(db, 'select public.hr_worn_signature_of($1, 0)', [a]);
  if (!wore || wore.ok !== true || hand !== UP || plays !== 'klappas_club') out.push('SU-5 worn, the hand holds ' + hand + ' and the hero plays ' + plays + ' (' + js(wore && (wore.error || wore.ok)) + ')');
  return out;
}

const VERB = 'public.hr_signature_upgrade(integer,uuid,text,bigint,uuid)', TARGET = 'public.hr_signature_upgrade_target(public.trait_pieces,text)';
const REFUSAL = 'public.hr_signature_upgrade_refusal(public.trait_pieces)', FEE = 'public.hr_signature_upgrade_fee(text,integer)', KIND = 'public.hr_signature_upgrade_kind(text)';
const MUTANTS = [
  ['SU-1', 'the server charges for ten steps', { sql: { fn: FEE, find: "when 'weapon' then 40", repl: "when 'weapon' then 10" } }],
  ['SU-1', 'the screen lets any weapon in', { core: (p, w) => { const x = upgradeTo(p, w); return x.error === 'wrong_kind' ? { ok: true, il: ITEMS[w] && ITEMS[w].iL, fee: 1 } : x; } }],
  ['SU-1', 'the server takes a weapon no better', { sql: { fn: TARGET, find: 'v_il <= p_piece.item_level', repl: 'v_il < p_piece.item_level' } }],
  ['SU-1', 'armor pays the weapon\'s price', { sql: { fn: FEE, find: "when 'body' then 11", repl: "when 'body' then 40" } }],
  ['SU-1', 'any weight of armor goes in', { sql: { fn: KIND, find: "coalesce(i.armour_weight, '')", repl: "''" } }],
  ['SU-1', 'a spellbook goes into a shield', { sql: { fn: KIND, find: "then 'shield' else 'spellbook' end", repl: "then 'shield' else 'shield' end" } }],
  ['SU-4', 'a Signature ring goes in', { sql: { fn: REFUSAL, find: "'cape', 'belt')", repl: "'cape', 'belt', 'ring')" } }],
  ['SU-3', 'the weapon is kept', { sql: { fn: VERB, find: 'v_take := public.hr_materials_take(v_uid, p_slot, jsonb_build_object(p_base, 1), true);', repl: "v_take := '{\"ok\": true}'::jsonb;" } }],
  ['SU-3', 'the item Level stays the old one', { sql: { fn: VERB, find: "set base = p_base, item_level = (v_q->>'il')::int", repl: 'set base = p_base' } }],
  ['SU-3', 'the gold is not burned', { sql: { fn: VERB, find: "'gold', -v_fee,", repl: "'gold', -1," } }],
  ['SU-4', 'a listed Signature changes under its buyer', { sql: { fn: REFUSAL, find: 'if p_piece.escrow is not null then', repl: 'if false then' } }],
  ['SU-4', 'a worn Signature changes', { sql: { fn: REFUSAL, find: 'if p_piece.worn_slot is not null then', repl: 'if false then' } }],
  ['SU-4', 'another account\'s Signature', { sql: { fn: VERB, find: 'where id = p_piece and user_id = v_uid for update', repl: 'where id = p_piece for update' } }],
  ['SU-4', 'a locked weapon goes in', { sql: { fn: VERB, find: 'if public.hr_item_locked(v_uid, p_slot, p_base) then', repl: 'if false then' } }],
  ['SU-7', 'the Klub sells at a Signature\'s 45 hours', { sql: { fn: 'public.hr_signature_hours_pm(text)', find: 'then 10000::bigint', repl: 'then 45000::bigint' } }],
  ['SU-8', 'the Market holds the Klub to a Signature\'s 45 hours', { sql: { fn: 'public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)', find: 'v_floor := public.hr_piece_bid(v_p);', repl: 'v_floor := v_floor;' } }],
  ['SU-4', 'a locked Signature changes', { sql: { fn: REFUSAL, find: "if (to_jsonb(p_piece)->>'locked')::boolean then", repl: 'if false then' } }],
  ['SU-4', 'the player names the price', { sql: { fn: VERB, find: 'if v_fee is distinct from p_fee then', repl: 'v_fee := p_fee; if false then' } }],
  ['SU-4', 'a hunting hero upgrades', { sql: { fn: VERB, find: 'v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);', repl: 'v_r := null;' } }],
];

if (isMain(import.meta.url)) {
  let bad = 0;
  if (!process.argv.includes('--mutate')) {
    const out = await guard();
    for (const x of out) console.error('  ✗ ' + x);
    bad = out.length;
    if (!bad) console.log('signature-upgrade-db: ' + DROPPING.length + ' Signatures by ' + WORN.length + ' items say what the server says; the press takes the item and the gold once, and every refusal moves nothing');
  } else {
    for (const [code, what, m] of MUTANTS) {
      const v = await judge(() => guard(m));
      await closeReplays();
      if (!(v.kind === 'caught' && v.rule === code)) { bad++; console.error('  ✗ NOT CAUGHT: ' + code + ' ' + what + ' → ' + (v.kind === 'caught' ? 'by ' + v.rule : v.kind === 'harness' ? v.why : 'escaped')); }
    }
    if (!bad) console.log('signature-upgrade-db --mutate: ' + MUTANTS.length + ' of ' + MUTANTS.length + ' caught');
  }
  await closeReplays();
  process.exit(bad ? 1 : 0);
}
