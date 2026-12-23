#!/usr/bin/env node
// tests/market-pieces-db.mjs — A RARE, VERY RARE OR SIGNATURE TRADES ON THE WEIGHHOUSE AS ITSELF, ON THE SERVER'S WORD (1271-market-pieces.sql,
// lane/market-pieces, backend-architect, 2026-12-15; 13-market.md 2.3, the designer's rulings; 13-security-list.md S-118; CLAUDE.md §1, §6).
//
//   node tests/market-pieces-db.mjs            the guard
//   node tests/market-pieces-db.mjs --mutate   the proof: each planted SQL defect turns its leg red (--mutant=<part of a name> for one)
//
// THE MEASURE: the replayed chain (PGlite). Every verb goes in as `hr_engine`, the role with no table privilege that the edge's market.js
// runs it as, so the grants are exercised, not assumed; the store sale goes in as the CLIENT (`authenticated`, the JWT subject). Four
// accounts: S sells (heroes 0, 1), B buys (heroes 0, 1), D is a second buyer, C is under the market's Level. The pieces are planted as the
// land writes them (tests/trait-pieces-db.mjs proves the land). Every expectation is read off the server's own catalogue or the JS twin
// (src/core/piece-value.js), never typed.
//   MP-1  THE BAND: the floor is the store's price for the piece, the ceiling least(1e9, the day's caps, greatest(ceiling_min, ceiling_mult x V)), V the
//         piece's book value: the server's band equals the JS twin's for a Rare, a Very Rare (top rank 2) and a Signature.
//   MP-2  THE LIST'S REFUSALS, each moving nothing: a worn piece, another account's, under the floor, over the ceiling, the market switched
//         off, the pieces dark, an account under the market's Level; no client role can reach a verb.
//   MP-3  THE LIST: the piece is held on its own row (escrow 'market'), the listing names it, the 1% fee is burned from the purse, one
//         market_list:piece row; the same key again moves nothing; the same piece again is piece_escrowed; the store will not buy it.
//   MP-4  THE BROWSE: by slot and rarity, cheapest first, a page at a time with the cursor (every listing once, in order); the row is
//         exactly { listing_id, ask, expires_at, mine, piece } and names no seller account, hero or piece id; a bad cursor is bad_request.
//   MP-5  THE BUY'S REFUSALS, each moving nothing: a self-buy (any hero of the account), a max under the ask, a listing that is not
//         there, a piece listing to the stack buy, an account under the Level, the market switched off, the day's spend cap.
//   MP-6  THE BUY: the buyer pays the LOCKED ask (never its max), the seller gets it less the 4% cut (rounded down, burned), the piece's row
//         is the buyer's (found by the buying hero, free, unworn), its give seats end, one receipt, one ledger row a side naming no other
//         account; the answer is the buyer's envelope holding the piece; a replayed key moves nothing; a second buyer reads `gone`.
//   MP-7  CANCEL AND EXPIRY: another account's cancel is not_yours; the owner's brings the piece back free (the fee kept); an expired
//         listing leaves the browse, cannot be bought, and the sweep brings it back free.
//   MP-8  MINE: the account's open piece listings with their pieces, History rows carrying the piece, today's count across both kinds.
//   MP-9  ONE CAP: the open listings are one count across stacks and pieces, for the stacks' list and the pieces'.
//   MP-10 THE LOCK ORDER, read off the replayed bodies (PGlite is one backend, so a race cannot be staged here; the double-buy above is
//         the arbiter's answer to the second press): list hero -> Storage lock -> piece -> listing -> purse; buy hero -> listing -> piece
//         -> seats -> both purses in user order; cancel listing -> piece.
//   MP-11 THE GATES SECURITY PLANTED PAST THIS FILE (S-118 C-1, C-2): an ask at the day's cap lists and sells; the seller's proceeds cap, a
//         hero holding a piece of the same kill (piece_twin), the new-listings-a-day cap and the Game Master's wall on both sides each
//         refuse and move nothing; a sale between accounts on one network is stamped same_network, and one that is not, is not.
//
// mutant-anchors: supabase/migrations/1271-market-pieces.sql
// ci-step: db-replay-14 | Market pieces - a Rare listed, bought whole at the locked ask, cancelled, expired, every gate (1271)
// ci-run: node tests/market-pieces-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/market-pieces-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import * as PV from '../src/core/piece-value.js';

export const UID = Object.freeze({
  S: '0000000a-0000-4000-a000-000000001269',
  B: '0000000b-0000-4000-a000-000000001269',
  C: '0000000c-0000-4000-a000-000000001269',
  D: '0000000d-0000-4000-a000-000000001269',
});
export const ACCOUNTS = Object.values(UID);
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const short = (v) => JSON.stringify(v && typeof v === 'object' && v.ok === true ? { ok: true, replayed: v.replayed, listed: v.listed, bought: v.bought, cancelled: v.cancelled } : v).slice(0, 200);
const keysOf = (o) => Object.keys(o || {}).sort().join(',');

/* AS THE EDGE: the engine role, its verified subject passed as p_user */
async function engine(db, sql, params) {
  await db.exec('set role hr_engine');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally { await db.exec('reset role'); }
}
/* AS THE CLIENT: the JWT subject and the `authenticated` role, as PostgREST runs it */
async function asClient(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
const list = (db, u, slot, piece, ask, key = idem()) =>
  engine(db, 'select public.hr_market_piece_list($1::uuid, $2::int, $3::uuid, $4::uuid, $5::bigint)', [u, slot, key, piece, String(ask)]);
const buy = (db, u, slot, listing, max, key = idem()) =>
  engine(db, 'select public.hr_market_piece_buy($1::uuid, $2::int, $3::uuid, $4::uuid, $5::bigint)', [u, slot, key, listing, String(max)]);
const browse = (db, u, slot, pieceSlot, rarity, after, limit) =>
  engine(db, 'select public.hr_market_pieces($1::uuid, $2::int, $3::text, $4::text, $5::text, $6::int)', [u, slot, pieceSlot ?? null, rarity ?? null, after ?? null, limit ?? null]);
/* by Trait and lowest rank (1550-market-trait-filter.sql) */
const byTrait = (db, u, trait, rank, pieceSlot = null) => engine(db,
  'select public.hr_market_pieces($1::uuid, 0, $2::text, null, null, 50, $3::text, $4::int)', [u, pieceSlot, trait, rank]);
const cancel = (db, u, slot, listing, key = idem()) =>
  engine(db, 'select public.hr_market_cancel($1::uuid, $2::int, $3::uuid, $4::uuid)', [u, slot, key, listing]);
const mine = (db, u) => engine(db, 'select public.hr_market_mine($1::uuid, 0)', [u]);
const purse = async (db, u) => Number(await one(db, 'select public.hr_purse_of($1::uuid)', [u]));
const pieceRow = (db, id) => one(db, `select jsonb_build_object('user', user_id, 'found', found_slot, 'escrow', escrow, 'worn', worn_slot)
                                        from public.trait_pieces where id = $1`, [id]);
/* every number and row a press could move, for "moved nothing" */
const snapshot = (db) => one(db, `select jsonb_build_object(
    'purses', (select jsonb_object_agg(u::text, public.hr_purse_of(u)) from unnest($1::uuid[]) u),
    'pieces', (select jsonb_agg(jsonb_build_object('id', id, 'u', user_id, 'f', found_slot, 'e', escrow, 'w', worn_slot) order by id)
                 from public.trait_pieces where user_id = any($1::uuid[])),
    'listings', (select jsonb_agg(id order by id) from public.market_piece_listings),
    'stacks', (select count(*) from public.market_listings),
    'sales', (select count(*) from public.market_piece_sales),
    'seats', (select count(*) from public.trait_piece_seats),
    'ledger', (select count(*) from public.player_ledger where user_id = any($1::uuid[]) and kind = 'trade'))`, [ACCOUNTS]);
/* key order is jsonb's (by length), so both sides are written canonically */
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const fresh = (db) => db.query('delete from public.hr_rate_counters');

export async function fixture(db) {
  await db.query('insert into auth.users (id) select unnest($1::uuid[]) on conflict (id) do nothing', [ACCOUNTS]);
  for (const [u, heroes] of [[UID.S, 2], [UID.B, 2], [UID.C, 1], [UID.D, 1]]) {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [u]);
    for (let s = 0; s < heroes; s++) {
      const r = await one(db, 'select public.hr_create_character($1)', [s]);
      if (!r || (r.ok !== true && r.created !== true)) throw new Error('HARNESS: hr_create_character(' + s + ') for ' + u + ' refused ' + short(r));
    }
    await db.query('select public.hr_purse_move($1::uuid, 1000000, 0)', [u]);
  }
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  /* the market's Level for S, B and D (hr_market_eligible); C stays a new account */
  await db.query('update public.player_state set level_xp = 100000000 where user_id = any($1::uuid[])', [[UID.S, UID.B, UID.D]]);
  await db.query('update public.hr_market_config set enabled = true');
  await db.query("update public.hr_flags set enabled = true where key = 'trait_pieces'");
  const base = await one(db, "select min(item_id) from public.hr_item_slots where equip_slot = 'body'");
  if (!base) throw new Error('HARNESS: no body base in hr_item_slots');
  const drop = Date.now() - 30 * 60000;
  const inst = idem();
  let unit = 0;
  const plant = async (u, found, rarity, traits, signature = null, kill = ++unit) => one(db,
    `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
     values ($1, $2, $3, 'body', 60, $4, $5::jsonb, $6, 'mill_cellar', 0, 3, $7, $8, $9) returning id`,
    [u, found, base, rarity, JSON.stringify(traits), signature, inst, kill, drop]);
  const R1 = [{ id: 'first_rank', rank: 1 }];
  const P = {
    cheap: await plant(UID.S, 0, 'rare', R1),
    dear: await plant(UID.S, 0, 'rare', R1),
    vr: await plant(UID.S, 1, 'very_rare', [{ id: 'first_rank', rank: 2 }, { id: 'second_rank', rank: 1 }]),
    sig: await plant(UID.S, 0, 'signature', [], 'cairn_belt'),
    worn: await plant(UID.S, 0, 'rare', R1),
    late: await plant(UID.S, 0, 'rare', R1),
    bs: await plant(UID.B, 0, 'rare', R1),
    cs: await plant(UID.C, 0, 'rare', R1),
    top: await plant(UID.S, 0, 'rare', R1),
    twin: await plant(UID.S, 0, 'rare', R1, null, 901),
    dTwin: await plant(UID.D, 0, 'rare', R1, null, 901),
    spare: await plant(UID.S, 0, 'rare', R1),
  };
  await db.query("update public.trait_pieces set worn_slot = 0, worn_equip_slot = 'body', worn_at = now() where id = $1", [P.worn]);
  /* a give seat on the cheap Rare (1267): D may be handed it until it is sold */
  await db.query("insert into public.trait_piece_seats (piece_id, user_id, to_user, to_slot, until_at, base, item_level) values ($1, $2, $3, 0, now() + interval '1 day', $4, 60)",
    [P.cheap, UID.S, UID.D, base]);
  /* the hunt session the cheap Rare dropped in: the seller's, so it must not cross */
  await db.query('update public.trait_pieces set session_id = $2 where id = $1', [P.cheap, idem()]);
  const cfg = await one(db, 'select to_jsonb(c) from public.hr_market_config c');
  return { P, base, cfg, R1 };
}

/* the band as the JS twin prices it, the config's ceiling rule on the book value */
export function jsBand(cfg, rarity, traits) {
  const p = { rarity, il: 60, traits };
  const floor = PV.pieceStoreBid(p);
  const ceil = Math.min(1e9, Number(cfg.max_spend_per_day), Number(cfg.max_proceeds_per_day), Number(cfg.max_gross), Math.max(Number(cfg.ceiling_min), PV.pieceValue(p) * Number(cfg.ceiling_mult)));
  return { floor, ceil };
}
export const feeOf = (cfg, ask) => Math.max(Number(cfg.list_fee_min), Math.ceil(ask * Number(cfg.list_fee_bp) / 10000));
export const cutOf = (cfg, ask) => Math.floor(ask * Number(cfg.house_tax_bp) / 10000);

/* ONE CASE: every leg, problems collected (a mutant is judged by the leg it reddens) */
async function tradeCase(boot) {
  const problems = [];
  const bad = (m) => problems.push(m);
  const { db } = await boot();
  const { P, cfg, R1 } = await fixture(db);
  const VR_TRAITS = [{ id: 'first_rank', rank: 2 }, { id: 'second_rank', rank: 1 }];
  const band = {
    rare: jsBand(cfg, 'rare', R1),
    very_rare: jsBand(cfg, 'very_rare', VR_TRAITS),
    signature: jsBand(cfg, 'signature', []),
  };

  /* MP-1 THE BAND */
  for (const [rarity, traits] of [['rare', R1], ['very_rare', VR_TRAITS], ['signature', []]]) {
    const b = (await db.query('select floor_ask::text f, ceiling_ask::text c from public.hr_market_piece_band($1, 60, $2::jsonb)', [rarity, JSON.stringify(traits)])).rows[0];
    if (Number(b.f) !== band[rarity].floor || Number(b.c) !== band[rarity].ceil || !(band[rarity].floor > 0 && band[rarity].floor < band[rarity].ceil)) {
      bad(`MP-1 the ${rarity} band reads ${b.f}..${b.c}, the JS twin ${band[rarity].floor}..${band[rarity].ceil}`);
    }
  }
  const F = band.rare.floor;

  /* MP-2 THE LIST'S REFUSALS */
  await fresh(db);
  let before = await snapshot(db);
  const want2 = async (label, got, code, extra) => {
    if (!got || got.ok !== false || got.error !== code || (extra && !extra(got))) bad(`MP-2 ${label}: want ${code}, got ${short(got)}`);
  };
  await want2('a worn piece', await list(db, UID.S, 0, P.worn, F), 'piece_worn', (r) => r.worn && r.worn.slot === 0);
  await want2('another account\'s piece', await list(db, UID.S, 0, P.bs, F), 'unknown_piece');
  await want2('an ask under the floor', await list(db, UID.S, 0, P.cheap, F - 1), 'price_below_shop', (r) => Number(r.floor) === F);
  await want2('an ask over the ceiling', await list(db, UID.S, 0, P.cheap, band.rare.ceil + 1), 'price_above_cap', (r) => Number(r.ceiling) === band.rare.ceil);
  await db.query('update public.hr_market_config set enabled = false');
  await want2('the market closed', await list(db, UID.S, 0, P.cheap, F), 'market_closed');
  await db.query('update public.hr_market_config set enabled = true');
  await db.query("update public.hr_flags set enabled = false where key = 'trait_pieces'");
  await want2('the pieces dark', await list(db, UID.S, 0, P.cheap, F), 'pieces_dark');
  await db.query("update public.hr_flags set enabled = true where key = 'trait_pieces'");
  await want2('an account under the market\'s Level', await list(db, UID.C, 0, P.cs, F), 'market_locked');
  if (!same(before, await snapshot(db))) bad('MP-2 a refused list moved something');
  for (const role of ['authenticated', 'anon']) {
    for (const sig of ['hr_market_piece_list(uuid,integer,uuid,uuid,bigint)', 'hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)', 'hr_market_pieces(uuid,integer,text,text,text,integer,text,integer)']) {
      if (await one(db, 'select has_function_privilege($1, $2, \'execute\')', [role, 'public.' + sig])) bad(`MP-2 the client role ${role} can execute ${sig}`);
    }
  }
  for (const t of ['market_piece_listings', 'market_piece_sales']) {
    if (await one(db, "select has_table_privilege('hr_engine', $1, 'select, insert, update, delete')", ['public.' + t])) bad(`MP-2 the engine reaches ${t} directly`);
  }

  /* MP-3 THE LIST */
  await fresh(db);
  const ASK = { cheap: F + 100, dear: F + 300, vr: band.very_rare.floor, sig: band.signature.floor, late: F + 50 };
  const s0 = await purse(db, UID.S);
  const key1 = idem();
  const r3 = await list(db, UID.S, 0, P.cheap, ASK.cheap, key1);
  const L = {};
  if (!r3 || r3.ok !== true || !r3.listed) { bad('MP-3 the list refused ' + short(r3)); return problems; }
  L.cheap = r3.listed.listing_id;
  if (Number(r3.listed.fee) !== feeOf(cfg, ASK.cheap) || r3.listed.piece !== P.cheap || Number(r3.listed.ask) !== ASK.cheap) bad('MP-3 the answer reads ' + short(r3));
  if (await purse(db, UID.S) !== s0 - feeOf(cfg, ASK.cheap)) bad(`MP-3 the fee burned ${s0 - await purse(db, UID.S)}, want ${feeOf(cfg, ASK.cheap)}`);
  if ((await pieceRow(db, P.cheap)).escrow !== 'market') bad('MP-3 the listed piece is not held on its row');
  const lrow = (await db.query('select piece_id, user_id, slot, piece_slot, rarity, ask::text, fee::text from public.market_piece_listings where id = $1', [L.cheap])).rows[0];
  if (!lrow || lrow.piece_id !== P.cheap || lrow.user_id !== UID.S || lrow.rarity !== 'rare' || Number(lrow.ask) !== ASK.cheap) bad('MP-3 the listing row reads ' + JSON.stringify(lrow));
  if (await one(db, "select count(*)::int from public.player_ledger where user_id = $1 and kind = 'trade' and intent = $2 and gold = $3 and meta->'piece'->>'id' = $4",
    [UID.S, `market_list:piece:${P.cheap}:${ASK.cheap}`, -feeOf(cfg, ASK.cheap), P.cheap]) !== 1) bad('MP-3 the journal holds no market_list:piece row for the list');
  before = await snapshot(db);
  const again = await list(db, UID.S, 0, P.cheap, ASK.cheap, key1);
  if (!again || again.replayed !== true || !same(before, await snapshot(db))) bad('MP-3 a replayed list key moved something: ' + short(again));
  const twice = await list(db, UID.S, 0, P.cheap, ASK.cheap);
  if (!twice || twice.error !== 'piece_escrowed') bad('MP-3 the same piece listed twice: ' + short(twice));
  const sold = await asClient(db, UID.S, 'select public.hr_piece_sell(0, $1::uuid, $2::bigint, $3::uuid)', [P.cheap, String(F), idem()]);
  if (!sold || sold.error !== 'piece_escrowed') bad('MP-3 the store buys a listed piece: ' + short(sold));
  if (!same(before, await snapshot(db))) bad('MP-3 a refused second list or store sale moved something');
  for (const [k, slot] of [['dear', 0], ['vr', 1], ['sig', 0], ['late', 0]]) {
    const r = await list(db, UID.S, slot, P[k], ASK[k]);
    if (!r || r.ok !== true) { bad(`MP-3 the ${k} list refused ${short(r)}`); return problems; }
    L[k] = r.listed.listing_id;
  }

  /* MP-4 THE BROWSE */
  await fresh(db);
  const want4 = [L.late, L.cheap, L.dear, L.sig, L.vr].map((id) => ({ id, ask: { [L.late]: ASK.late, [L.cheap]: ASK.cheap, [L.dear]: ASK.dear, [L.sig]: ASK.sig, [L.vr]: ASK.vr }[id] }))
    .sort((a, b) => a.ask - b.ask || (a.id < b.id ? -1 : 1));
  const seen = [];
  let after = null; let pages = 0;
  do {
    const r = await browse(db, UID.B, 0, 'body', null, after, 2);
    if (!r || r.ok !== true) { bad('MP-4 the browse refused ' + short(r)); break; }
    for (const row of r.pieces) {
      seen.push(row);
      if (keysOf(row) !== 'ask,expires_at,listing_id,mine,piece' || keysOf(row.piece) !== 'base,depth,ground,il,rarity,signature,slot,traits') {
        bad('MP-4 a browse row reads ' + JSON.stringify(row).slice(0, 200));
      }
      const ids = JSON.stringify(row).match(UUID_RE) || [];
      if (ids.some((x) => x !== row.listing_id)) bad('MP-4 a browse row names an id that is not its listing: ' + ids.join(' '));
      if (row.mine !== false) bad('MP-4 a browse row marks another account\'s listing mine');
    }
    after = r.next; pages++;
  } while (after && pages < 10);
  if (seen.map((r) => r.listing_id).join() !== want4.map((w) => w.id).join() || seen.some((r, i) => Number(r.ask) !== want4[i].ask)) {
    bad('MP-4 the pages read ' + seen.map((r) => r.ask).join(',') + ', want ' + want4.map((w) => w.ask).join(','));
  }
  const vrOnly = await browse(db, UID.B, 0, 'body', 'very_rare', null, 50);
  if (!vrOnly || vrOnly.pieces.length !== 1 || vrOnly.pieces[0].listing_id !== L.vr || vrOnly.next !== null) bad('MP-4 the rarity filter reads ' + short(vrOnly));
  const own = await browse(db, UID.S, 0, 'body', 'signature', null, 50);
  if (!own || own.pieces.length !== 1 || own.pieces[0].mine !== true || !own.pieces[0].piece || own.pieces[0].piece.signature !== 'cairn_belt') bad('MP-4 the seller\'s own browse reads ' + short(own));
  for (const [label, r, field] of [['a bad cursor', await browse(db, UID.B, 0, null, null, 'nope', 50), 'after'],
    ['a bad rarity', await browse(db, UID.B, 0, null, 'legendary', null, 50), 'rarity'],
    ['a bad slot', await browse(db, UID.B, 0, 'Body!', null, null, 50), 'slot']]) {
    if (!r || r.error !== 'bad_request' || !r.detail || r.detail.field !== field) bad(`MP-4 ${label} answered ${short(r)}`);
  }

  /* the Trait filter: First Rank is on every Rare here and, at rank 2, on the Very Rare; Second Rank on the Very Rare alone; a Signature has no Trait */
  await fresh(db);
  const ids = (r) => (r && Array.isArray(r.pieces) ? r.pieces.map((x) => x.listing_id) : null);
  const wantIds = (keep) => want4.map((w) => w.id).filter((id) => keep.includes(id));
  for (const [label, r, keep] of [['First Rank', await byTrait(db, UID.B, 'first_rank', null), [L.late, L.cheap, L.dear, L.vr]],
    ['First Rank from rank 2', await byTrait(db, UID.B, 'first_rank', 2, 'body'), [L.vr]], ['Second Rank', await byTrait(db, UID.B, 'second_rank', 1), [L.vr]],
    ['Second Rank from rank 2', await byTrait(db, UID.B, 'second_rank', 2), []], ['any Trait from rank 2', await byTrait(db, UID.B, null, 2), [L.vr]],
    ['First Rank on a ring', await byTrait(db, UID.B, 'first_rank', null, 'ring'), []]]) {
    if (!same(ids(r), wantIds(keep))) bad(`MP-4 the Trait filter, ${label}: reads ${short(r)}, want ${wantIds(keep).length} piece(s)`);
  }
  for (const [label, r, field] of [['a bad Trait', await byTrait(db, UID.B, 'First Rank', null), 'trait'], ['a bad rank', await byTrait(db, UID.B, 'first_rank', 0), 'min_rank'],
    ['a rank past the last', await byTrait(db, UID.B, 'first_rank', 11), 'min_rank']]) {
    if (!r || r.error !== 'bad_request' || !r.detail || r.detail.field !== field) bad(`MP-4 ${label} answered ${short(r)}`);
  }

  /* the page says which filter it applied, so one the edge dropped never passes for filtered */
  for (const [trait, rank, said] of [['first_rank', 2, 'first_rank 2'], ['first_rank', null, 'first_rank 1'], [null, null, 'null 1']]) {
    const a = ((await byTrait(db, UID.B, trait, rank)) || {}).by_trait;
    if (!a || `${a.trait} ${a.min_rank}` !== said) bad(`MP-4 by_trait says ${JSON.stringify(a)}, want ${said}`);
  }
  /* and it looks up the open listings' pieces alone, never every piece ever found (S-170, finding 2) */
  const filter = /and \(\(p_trait is null and v_rank = 1\) or [\s\S]*?(?=\n\s*and \(v_after_ask)/.exec(await one(db, 'select prosrc from pg_proc where oid = $1::regprocedure', [BROWSE]));
  if (!filter) bad('MP-4 the Trait filter is not where this leg looks for it');
  else {
    await db.exec('begin; set local session_replication_role = replica');
    await db.query(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      select $1, 0, base, 'body', 60, 'rare', traits, null, hunt_id, step, depth, gen_random_uuid(), g, 1 from public.trait_pieces, generate_series(1, 2000) g where id = $2`, [UID.S, P.dear]);
    await db.exec(`insert into public.market_piece_listings (piece_id, user_id, slot, piece_slot, rarity, ask, fee, expires_at)
      select id, user_id, 0, 'body', 'rare', 1000 + kill_unit, 1, now() + interval '1 day' from public.trait_pieces where at_ms = 1 limit 100;
      analyze public.trait_pieces; analyze public.market_piece_listings;`);
    const plan = JSON.stringify((await db.query('explain select l.id from public.market_piece_listings l where l.expires_at > now() '
      + filter[0].replaceAll('p_trait', "nullif(current_setting('role'), 'x')").replaceAll('v_rank', '1') + ' order by l.ask, l.id limit 26')).rows);
    await db.exec('rollback');
    if (/Seq Scan on trait_pieces|hashed/i.test(plan)) bad('MP-4 a Trait asked reads every piece ever found: ' + plan.slice(0, 500));
  }

  /* MP-5 THE BUY'S REFUSALS */
  await fresh(db);
  before = await snapshot(db);
  const want5 = (label, got, code, extra) => {
    if (!got || got.ok !== false || got.error !== code || (extra && !extra(got))) bad(`MP-5 ${label}: want ${code}, got ${short(got)}`);
  };
  want5('a self-buy by another hero of the account', await buy(db, UID.S, 1, L.cheap, ASK.cheap), 'own_listing');
  want5('a max under the ask', await buy(db, UID.B, 0, L.cheap, ASK.cheap - 1), 'price_above_max', (r) => r.detail && Number(r.detail.ask) === ASK.cheap);
  want5('a listing that is not there', await buy(db, UID.B, 0, idem(), ASK.cheap), 'gone');
  want5('a piece listing to the stack buy', await engine(db, 'select public.hr_market_buy($1::uuid, 0, null, $2::uuid, $3::uuid, 1, $4::bigint, \'storage\')',
    [UID.B, idem(), L.cheap, String(ASK.cheap)]), 'gone');
  want5('an account under the market\'s Level', await buy(db, UID.C, 0, L.cheap, ASK.cheap), 'market_locked');
  await db.query('update public.hr_market_config set enabled = false');
  want5('the market closed', await buy(db, UID.B, 0, L.cheap, ASK.cheap), 'market_closed');
  await db.query('update public.hr_market_config set enabled = true');
  await db.query('update public.hr_market_config set max_spend_per_day = $1', [ASK.cheap - 1]);
  want5('over the day\'s spend cap', await buy(db, UID.B, 0, L.cheap, ASK.cheap), 'market_spend_daily_cap');
  await db.query('update public.hr_market_config set max_spend_per_day = $1', [cfg.max_spend_per_day]);
  if (!same(before, await snapshot(db))) bad('MP-5 a refused buy moved something');

  /* MP-6 THE BUY */
  await fresh(db);
  const b0 = await purse(db, UID.B); const s1 = await purse(db, UID.S); const d0 = await purse(db, UID.D);
  const MAX = ASK.cheap + 5000;
  const key6 = idem();
  const r6 = await buy(db, UID.B, 1, L.cheap, MAX, key6);
  const CUT = cutOf(cfg, ASK.cheap);
  if (!r6 || r6.ok !== true || !r6.bought) { bad('MP-6 the buy refused ' + short(r6)); return problems; }
  if (Number(r6.bought.gold_gross) !== ASK.cheap || Number(r6.bought.cut) !== CUT || r6.bought.piece !== P.cheap) bad('MP-6 the answer reads ' + short(r6));
  if (await purse(db, UID.B) !== b0 - ASK.cheap) bad(`MP-6 the buyer paid ${b0 - await purse(db, UID.B)}, want the locked ask ${ASK.cheap}`);
  if (await purse(db, UID.S) !== s1 + ASK.cheap - CUT) bad(`MP-6 the seller got ${await purse(db, UID.S) - s1}, want ${ASK.cheap - CUT} (the cut ${CUT} burned)`);
  const moved = await pieceRow(db, P.cheap);
  if (!same(moved, { user: UID.B, found: 1, escrow: null, worn: null })) bad('MP-6 the piece reads ' + JSON.stringify(moved) + ', want the buyer\'s hero 1, free and unworn');
  if (await one(db, 'select session_id from public.trait_pieces where id = $1', [P.cheap]) !== null) bad('MP-6 the bought piece carries the seller\'s hunt session');
  if (await one(db, 'select count(*)::int from public.trait_piece_seats where piece_id = $1', [P.cheap]) !== 0) bad('MP-6 the sold piece keeps its give seats');
  if (await one(db, 'select count(*)::int from public.market_piece_listings where id = $1', [L.cheap]) !== 0) bad('MP-6 the sold listing is still open');
  const rc = (await db.query('select seller_user_id, buyer_user_id, buyer_slot, gold_gross::text g, tax::text t, gold_net::text n, rarity, top_rank from public.market_piece_sales where listing_id = $1', [L.cheap])).rows;
  if (rc.length !== 1 || rc[0].seller_user_id !== UID.S || rc[0].buyer_user_id !== UID.B || rc[0].buyer_slot !== 1 || Number(rc[0].g) !== ASK.cheap || Number(rc[0].t) !== CUT
      || Number(rc[0].n) !== ASK.cheap - CUT || rc[0].rarity !== 'rare' || rc[0].top_rank !== 1) bad('MP-6 the receipt reads ' + JSON.stringify(rc));
  const lb = (await db.query("select meta::text m, gold::text g from public.player_ledger where user_id = $1 and kind = 'trade' and intent = $2", [UID.B, `market_buy:${L.cheap}:1:${MAX}:piece`])).rows;
  const ls = (await db.query("select meta::text m, gold::text g from public.player_ledger where user_id = $1 and kind = 'trade' and intent = $2", [UID.S, `market_sold:${L.cheap}:1`])).rows;
  if (lb.length !== 1 || Number(lb[0].g) !== -ASK.cheap || ls.length !== 1 || Number(ls[0].g) !== ASK.cheap - CUT) bad('MP-6 the journal holds ' + lb.length + ' buy and ' + ls.length + ' sold rows');
  if (lb.some((r) => r.m.includes(UID.S)) || ls.some((r) => r.m.includes(UID.B))) bad('MP-6 a ledger row names the other account');
  if (!(r6.pieces && Array.isArray(r6.pieces.pieces) && r6.pieces.pieces.some((p) => p.id === P.cheap && !p.escrow))) bad('MP-6 the buyer\'s envelope does not hold the piece');
  before = await snapshot(db);
  const replay = await buy(db, UID.B, 1, L.cheap, MAX, key6);
  if (!replay || replay.replayed !== true || !same(before, await snapshot(db))) bad('MP-6 a replayed buy key moved something: ' + short(replay));
  const second = await buy(db, UID.D, 0, L.cheap, MAX);
  if (!second || second.error !== 'gone' || !same(before, await snapshot(db)) || await purse(db, UID.D) !== d0) bad('MP-6 a second buyer of the sold piece read ' + short(second));

  /* MP-7 CANCEL AND EXPIRY */
  await fresh(db);
  const nc = await cancel(db, UID.B, 0, L.vr);
  if (!nc || nc.error !== 'not_yours') bad('MP-7 another account\'s cancel answered ' + short(nc));
  const s2 = await purse(db, UID.S);
  const c7 = await cancel(db, UID.S, 1, L.vr);
  if (!c7 || c7.ok !== true || !c7.cancelled || c7.cancelled.to !== 'pieces' || c7.cancelled.piece !== P.vr) bad('MP-7 the cancel answered ' + short(c7));
  if (!same(await pieceRow(db, P.vr), { user: UID.S, found: 1, escrow: null, worn: null })) bad('MP-7 the cancel did not bring the piece back free: ' + JSON.stringify(await pieceRow(db, P.vr)));
  if (await purse(db, UID.S) !== s2) bad('MP-7 the cancel moved gold (the fee is kept)');
  if (await one(db, "select count(*)::int from public.player_ledger where user_id = $1 and intent = $2 and meta->>'returned' = 'pieces'", [UID.S, `market_cancel:${L.vr}`]) !== 1) bad('MP-7 the cancel is not journalled');
  const gone = await cancel(db, UID.S, 0, L.vr);
  if (!gone || gone.error !== 'gone') bad('MP-7 a second cancel answered ' + short(gone));
  await db.query("update public.market_piece_listings set expires_at = now() - interval '1 second' where id = $1", [L.late]);
  const listed = await browse(db, UID.B, 0, 'body', 'rare', null, 50);
  if (!listed || !Array.isArray(listed.pieces) || listed.pieces.some((r) => r.listing_id === L.late)) bad('MP-7 an expired listing stays on the browse');
  const ex = await buy(db, UID.B, 0, L.late, ASK.late);
  if (!ex || ex.error !== 'expired') bad('MP-7 an expired listing answered the buy ' + short(ex));
  const n = Number(await one(db, 'select public.hr_market_expire(200, $1::uuid)', [UID.S]));
  if (n !== 1 || !same(await pieceRow(db, P.late), { user: UID.S, found: 0, escrow: null, worn: null })
      || await one(db, 'select count(*)::int from public.market_piece_listings where id = $1', [L.late]) !== 0
      || await one(db, "select count(*)::int from public.player_ledger where user_id = $1 and intent = $2 and meta->>'reason' = 'expired'", [UID.S, `market_expire:${L.late}`]) !== 1) {
    bad(`MP-7 the sweep returned ${n}, the piece reads ${JSON.stringify(await pieceRow(db, P.late))}`);
  }

  /* MP-8 MINE */
  await fresh(db);
  const m = await mine(db, UID.S);
  if (!m || m.ok !== true || !Array.isArray(m.pieces)) { bad('MP-8 mine answered ' + short(m)); return problems; }
  const openIds = m.pieces.map((x) => x.id).sort().join();
  if (openIds !== [L.dear, L.sig].sort().join() || m.pieces.some((x) => !x.piece || !x.piece.id)) bad('MP-8 mine lists ' + openIds);
  const stacksOpen = await one(db, 'select count(*)::int from public.market_listings where user_id = $1', [UID.S]);
  if (Number(m.today && m.today.open) !== stacksOpen + 2) bad('MP-8 today.open reads ' + (m.today && m.today.open) + ', want ' + (stacksOpen + 2));
  const soldRow = (m.history || []).find((h) => h.what === 'sold' && h.piece && h.piece.id === P.cheap);
  if (!soldRow || Number(soldRow.gold) !== ASK.cheap - CUT) bad('MP-8 History holds no sold row carrying the piece');
  const mb = await mine(db, UID.B);
  if (!mb || !(mb.history || []).some((h) => h.what === 'bought' && h.piece && h.piece.id === P.cheap)) bad('MP-8 the buyer\'s History holds no bought row carrying the piece');
  if (JSON.stringify(m).includes(UID.B) || JSON.stringify(mb).includes(UID.S)) bad('MP-8 a mine read names the other account');

  /* MP-9 ONE CAP */
  await fresh(db);
  const open = await one(db, 'select (select count(*) from public.market_listings where user_id = $1) + (select count(*) from public.market_piece_listings where user_id = $1)', [UID.S]);
  await db.query('update public.hr_market_config set max_listings = $1', [Number(open)]);
  const item = (await db.query('select item_id, floor_each::text f from public.hr_market_items where listable and floor_each > 0 order by item_id limit 1')).rows[0];
  const st = await engine(db, "select public.hr_market_list($1::uuid, 0, null, $2::uuid, 'storage', $3, 1, $4::bigint)", [UID.S, idem(), item.item_id, item.f]);
  if (!st || st.error !== 'too_many_listings') bad('MP-9 the stacks\' list does not count the open piece listings: ' + short(st));
  const pc = await list(db, UID.S, 1, P.vr, ASK.vr);
  if (!pc || pc.error !== 'too_many_listings') bad('MP-9 the pieces\' list does not count the open listings: ' + short(pc));
  await db.query('update public.hr_market_config set max_listings = $1', [cfg.max_listings]);

  /* MP-11 THE GATES SECURITY PLANTED PAST THIS FILE */
  await fresh(db);
  const want11 = async (label, press, code) => {
    const at = await snapshot(db);
    const got = await press();
    if (!got || got.ok !== false || got.error !== code) bad(`MP-11 ${label}: want ${code}, got ${short(got)}`);
    else if (!same(at, await snapshot(db))) bad(`MP-11 ${label}: the refusal moved something`);
  };
  const setCfg = (col, v) => db.query(`update public.hr_market_config set ${col} = $1`, [v]);
  const sumOf = (u, like, sign) => one(db, `select coalesce(sum(${sign} gold), 0)::text from public.player_ledger where user_id = $1 and kind = 'trade' and intent like $2`, [u, like]);
  /* piece_twin: D's hero 0 holds a piece of the kill this one dropped from */
  const tw = await list(db, UID.S, 0, P.twin, F);
  if (!tw || tw.ok !== true) { bad('MP-11 the twin list refused ' + short(tw)); return problems; }
  await want11('a hero holding a piece of the same kill', () => buy(db, UID.D, 0, tw.listed.listing_id, F), 'piece_twin');
  /* the seller's proceeds: one gold short of what this sale would bring the day to */
  const net = ASK.dear - cutOf(cfg, ASK.dear);
  await setCfg('max_proceeds_per_day', Number(await sumOf(UID.S, 'market_sold:%', '')) + net - 1);
  await want11('over the seller\'s proceeds cap', () => buy(db, UID.D, 0, L.dear, ASK.dear), 'market_proceeds_daily_cap');
  await setCfg('max_proceeds_per_day', cfg.max_proceeds_per_day);
  /* the new listings of the day */
  const today = await one(db, "select count(*)::int from public.player_ledger where user_id = $1 and kind = 'trade' and gold <> 0 and intent like 'market_list:%'", [UID.S]);
  await setCfg('max_lists_per_day', today);
  await want11('over the day\'s new listings', () => list(db, UID.S, 0, P.spare, F), 'list_daily_cap');
  await setCfg('max_lists_per_day', cfg.max_lists_per_day);
  /* the Game Master's wall, on each side (the table's own rule, an empty account only, is set aside in this database: these accounts have heroes to trade with) */
  await db.query('alter table public.hr_gm_accounts disable trigger user');
  const wall = (u) => db.query("insert into public.hr_gm_accounts (user_id, note) values ($1, 'market-pieces-db')", [u]);
  const unwall = (u) => db.query('delete from public.hr_gm_accounts where user_id = $1', [u]);
  await wall(UID.S);
  await want11('a walled account lists', () => list(db, UID.S, 0, P.spare, F), 'gm_walled');
  await want11('a walled account\'s listing sells', () => buy(db, UID.D, 0, L.dear, ASK.dear), 'gm_walled');
  await unwall(UID.S);
  await wall(UID.D);
  await want11('a walled account buys', () => buy(db, UID.D, 0, L.dear, ASK.dear), 'gm_walled');
  await unwall(UID.D);
  /* the stamp: off one network first (the MP-6 sale), then on one */
  const stamp = (id) => one(db, 'select same_network from public.market_piece_sales where listing_id = $1', [id]);
  if (await stamp(L.cheap) !== false) bad('MP-11 a sale between two networks is stamped same_network');
  const capAsk = band.rare.ceil;
  await db.query('select public.hr_purse_move($1::uuid, $2::bigint, 0)', [UID.D, capAsk]);
  await db.query("insert into public.account_play_net (user_id, net) values ($1, sha256('\\x0a'::bytea)), ($2, sha256('\\x0a'::bytea)) on conflict (user_id) do update set net = excluded.net", [UID.S, UID.D]);
  const tp = await list(db, UID.S, 0, P.top, capAsk);
  if (!tp || tp.ok !== true) { bad('MP-11 an ask at the day\'s cap refused ' + short(tp)); return problems; }
  const tb = await buy(db, UID.D, 0, tp.listed.listing_id, capAsk);
  if (!tb || tb.ok !== true) bad('MP-11 a piece at the day\'s cap does not sell: ' + short(tb));
  else if (await stamp(tp.listed.listing_id) !== true) bad('MP-11 a sale on one network is not stamped same_network');

  /* MP-10 THE LOCK ORDER, read off the replayed bodies */
  const src = async (sig) => (await one(db, 'select prosrc from pg_proc where oid = $1::regprocedure', [sig])).replace(/\r/g, '');
  const inOrder = (label, body, marks) => {
    let at = -1;
    for (const mk of marks) {
      const i = body.indexOf(mk, at + 1);
      if (i < 0 || i < at) { bad(`MP-10 ${label}: "${mk}" is not after the lock before it`); return; }
      at = i;
    }
  };
  inOrder('the list', await src('public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)'), [
    'perform public.hr_hunt_lock(v_uid, v_slot);', "hashtextextended('hr:depot:' || v_uid::text, 0)",
    'from public.trait_pieces where id = p_piece and user_id = v_uid for update', 'insert into public.market_piece_listings', 'public.hr_purse_move(v_uid, -v_fee, 0)']);
  inOrder('the buy', await src('public.hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)'), [
    'perform public.hr_hunt_lock(v_uid, v_slot);', 'from public.market_piece_listings where id = p_listing_id for update',
    'from public.trait_pieces where id = v_row.piece_id for update', 'delete from public.trait_piece_seats where user_id = v_row.user_id and piece_id = v_p.id',
    'perform public.hr_purse_lock(least(v_uid, v_row.user_id));', 'perform public.hr_purse_lock(greatest(v_uid, v_row.user_id));',
    'public.hr_purse_move(v_uid, -v_gross, 0)']);
  inOrder('the cancel', await src('public.hr_market_cancel(uuid,integer,uuid,uuid)'), [
    'perform public.hr_hunt_lock(v_uid, v_slot);', 'delete from public.market_piece_listings where id = p_listing_id', 'update public.trait_pieces set escrow = null']);
  return problems;
}

/* --mutate: a SQL defect planted in a replayed function body (or the schema), after the chain installed it */
const LIST = 'public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)';
const BUY = 'public.hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)';
const BROWSE = 'public.hr_market_pieces(uuid,integer,text,text,text,integer,text,integer)';
const BAND = 'public.hr_market_piece_band(text,integer,jsonb)';
const CANCEL = 'public.hr_market_cancel(uuid,integer,uuid,uuid)';
const EXPIRE = 'public.hr_market_expire(integer,uuid)';
const PLACE = 'public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)';
const MUTANTS = [
  { name: 'the browse may hash every piece ever found', fn: BROWSE, find: `(
                   select exists (select 1 from jsonb_array_elements(q.traits) e
                                   where (p_trait is null or e->>'id' = p_trait) and (e->>'rank')::int >= v_rank)
                     from public.trait_pieces q where q.id = l.piece_id)`,
    repl: `exists (select 1 from public.trait_pieces q cross join lateral jsonb_array_elements(q.traits) e
                    where q.id = l.piece_id and (p_trait is null or e->>'id' = p_trait) and (e->>'rank')::int >= v_rank)`, want: /^MP-4 a Trait asked reads every piece/ },
  { name: 'the browse says only that it can filter', fn: BROWSE, find: "jsonb_build_object('trait', p_trait, 'min_rank', v_rank)", repl: 'true', want: /^MP-4 by_trait says/ },
  { name: 'the browse forgets the rank', fn: BROWSE, find: "and (e->>'rank')::int >= v_rank", repl: '', want: /^MP-4 the Trait filter, First Rank from rank 2/ },
  { name: 'the browse forgets the Trait', fn: BROWSE, find: "(p_trait is null or e->>'id' = p_trait) and ", repl: '', want: /^MP-4 the Trait filter, Second Rank/ },
  { name: 'the buyer pays their max', fn: BUY, find: '    v_gross := v_row.ask;\n', repl: '    v_gross := p_max;\n', want: /^MP-6 the (buyer paid|answer)/ },
  { name: 'the seller keeps the cut', fn: BUY, find: '    v_spurse := public.hr_purse_move(v_row.user_id, v_net, 0);', repl: '    v_spurse := public.hr_purse_move(v_row.user_id, v_gross, 0);', want: /^MP-6 the seller got/ },
  { name: 'the piece stays the seller\'s', fn: BUY, find: '    update public.trait_pieces set escrow = null, user_id = v_uid, found_slot = v_slot, session_id = null where id = v_p.id;',
    repl: '    update public.trait_pieces set escrow = null where id = v_p.id;', want: /^MP-6 the piece reads/ },
  { name: 'the bought piece stays held', fn: BUY, find: '    update public.trait_pieces set escrow = null, user_id = v_uid, found_slot = v_slot, session_id = null where id = v_p.id;',
    repl: '    update public.trait_pieces set user_id = v_uid, found_slot = v_slot where id = v_p.id;', want: /^MP-6 the piece reads/ },
  { name: 'a sold piece keeps its seats', fn: BUY, find: '    delete from public.trait_piece_seats where user_id = v_row.user_id and piece_id = v_p.id;\n', repl: '', want: /^MP-6 the sold piece keeps its give seats/ },
  { name: 'the list holds nothing', fn: LIST, find: "    update public.trait_pieces set escrow = 'market' where id = v_p.id;\n", repl: '', want: /^MP-3 the listed piece is not held/ },
  /* the escrow check (trait_pieces_escrow_unworn) still refuses the hold, so the answer moves: the leg reads the answer */
  { name: 'the list takes a worn piece', fn: LIST, find: "    if v_p.worn_slot is not null then\n      perform public.hr_reject('piece_worn'", repl: "    if false then\n      perform public.hr_reject('piece_worn'", want: /^MP-2 a worn piece/,
    also: 'alter table public.trait_pieces drop constraint trait_pieces_escrow_unworn' },
  { name: 'the list takes another account\'s piece', fn: LIST, find: 'from public.trait_pieces where id = p_piece and user_id = v_uid for update', repl: 'from public.trait_pieces where id = p_piece for update', want: /^MP-2 another account's piece/ },
  { name: 'the list has no floor', fn: LIST, find: '    if p_ask < v_floor then', repl: '    if false then', want: /^MP-2 an ask under the floor/ },
  { name: 'the list has no ceiling', fn: LIST, find: '    if p_ask > v_ceil then', repl: '    if false then', want: /^MP-2 an ask over the ceiling/ },
  { name: 'the ceiling forgets the day\'s caps', fn: BAND, find: 'least(1000000000::numeric, v_day::numeric, greatest(', repl: 'least(1000000000::numeric, greatest(', want: /^MP-1 the rare band/ },
  { name: 'the bought piece keeps the seller\'s session', fn: BUY, find: ', session_id = null where id = v_p.id', repl: ' where id = v_p.id', want: /^MP-6 the bought piece carries the seller's hunt session/ },
  { name: 'the buy has no proceeds cap', fn: BUY, find: '    if v_recv + v_net > v_cfg.max_proceeds_per_day then', repl: '    if false then', want: /^MP-11 over the seller's proceeds cap/ },
  { name: 'a listing has no wall', also: 'drop trigger hr_gm_wall on public.market_piece_listings', want: /^MP-11 a walled account lists/ },
  { name: 'a sale has no wall', also: 'drop trigger hr_gm_wall on public.market_piece_sales', want: /^MP-11 a walled account('s listing sells| buys)/ },
  { name: 'the receipt forgets the network', fn: BUY, find: 'public.hr_market_same_network(v_row.user_id, v_uid)', repl: 'false', want: /^MP-11 a sale on one network/ },
  { name: 'the list has no day\'s cap', fn: LIST, find: '    if v_today >= v_cfg.max_lists_per_day then', repl: '    if false then', want: /^MP-11 over the day's new listings/ },
  { name: 'a hero buys its own kill\'s twin', fn: BUY, find: '                  and q.at_ms = v_p.at_ms and q.kill_unit = v_p.kill_unit) then', repl: '                  and false) then', want: /^MP-11 a hero holding a piece of the same kill/ },
  { name: 'the list ignores the switch', fn: LIST, find: "  if not v_cfg.enabled then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;\n", repl: '', want: /^MP-2 the market closed/ },
  { name: 'a fresh account lists', also: 'drop trigger trg_market_piece_listing_gate on public.market_piece_listings', want: /^MP-2 an account under the market's Level/ },
  /* the receipt's own check (market_piece_sales_two) refuses a same-account sale outright, so the mutant drops it with both guards */
  { name: 'a self-buy goes through', fn: BUY, find: '  if v_route_user = v_uid then\n', repl: '  if false then\n', want: /^MP-5 a self-buy/,
    post: (def) => def.replace('  if v_row.user_id <> v_route_user or v_row.user_id = v_uid then', '  if v_row.user_id <> v_route_user then'),
    also: 'alter table public.market_piece_sales drop constraint market_piece_sales_two' },
  { name: 'the buy ignores the switch', fn: BUY, find: "  if not v_cfg.enabled then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;\n", repl: '', want: /^MP-5 the market closed/ },
  { name: 'a fresh account buys', also: 'drop trigger trg_market_piece_sale_gate on public.market_piece_sales', want: /^MP-5 an account under the market's Level/ },
  { name: 'the buy has no spend cap', fn: BUY, find: '    if v_spent + v_gross > v_cfg.max_spend_per_day then', repl: '    if false then', want: /^MP-5 over the day's spend cap/ },
  { name: 'an expired listing sells', fn: BUY, find: '  if v_row.expires_at <= now() then', repl: '  if false then', want: /^MP-7 an expired listing answered the buy/ },
  { name: 'the browse names the seller', fn: BROWSE, find: "'listing_id', x.id, 'ask', x.ask,", repl: "'listing_id', x.id, 'seller', x.user_id, 'ask', x.ask,", want: /^MP-4 a browse row/ },
  { name: 'the cursor repeats a row', fn: BROWSE, find: '(l.ask, l.id) > (v_after_ask, v_after_id)', repl: '(l.ask, l.id) >= (v_after_ask, v_after_id)', want: /^MP-4 the pages read/ },
  { name: 'the browse shows an expired listing', fn: BROWSE, find: '           where l.expires_at > now()\n', repl: '           where true\n', want: /^MP-7 an expired listing stays on the browse/ },
  { name: 'cancel keeps the piece held', fn: CANCEL, find: '    update public.trait_pieces set escrow = null\n     where id = v_prow.piece_id', repl: '    update public.trait_pieces set escrow = escrow\n     where id = v_prow.piece_id',
    want: /^MP-7 the cancel did not bring the piece back free/ },
  { name: 'the sweep keeps the piece held', fn: EXPIRE, find: '      update public.trait_pieces set escrow = null where id = v_prow.piece_id', repl: '      update public.trait_pieces set escrow = escrow where id = v_prow.piece_id',
    want: /^MP-7 the sweep returned/ },
  { name: 'the stacks\' cap forgets the pieces', fn: PLACE, find: '      union all\n      select 1 from public.market_piece_listings where user_id = v_uid\n', repl: '', want: /^MP-9 the stacks' list/ },
  { name: 'the purses lock buyer first', fn: BUY, find: '    perform public.hr_purse_lock(least(v_uid, v_row.user_id));\n    perform public.hr_purse_lock(greatest(v_uid, v_row.user_id));',
    repl: '    perform public.hr_purse_lock(v_uid);\n    perform public.hr_purse_lock(v_row.user_id);', want: /^MP-10 the buy/ },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    const pick = (process.argv.find((x) => x.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    /* THE FLOOR FIRST (tests/mutation-proof.mjs's contract): a mutant planted into a red tree proves nothing */
    let floor;
    try { floor = await tradeCase(() => bootReplay()); } catch (e) { floor = ['THREW ' + String(e && e.message).slice(0, 200)]; }
    await closeReplays();
    if (floor.length) { console.log('  HARNESS the clean baseline is red: ' + floor[0]); process.exitCode = 2; return; }
    console.log('  ok      the clean baseline is green');
    for (const m of list) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.fn) {
          const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
          if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
          let planted = def.replace(m.find, () => m.repl);
          if (m.post) planted = m.post(planted);
          if (planted === def) throw new Error('HARNESS: ' + m.name + ' planted nothing');
          await b.db.exec(planted);
        }
        if (m.also) await b.db.exec(m.also);
        return b;
      };
      let got = [];
      try { got = await tradeCase(boot); } catch (e) { got = [(/HARNESS/.test(String(e && e.message)) ? '' : 'THREW ') + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got.find((p) => m.want.test(p)) || got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'market-pieces-db --mutate: ' + escaped + ' ESCAPED' : 'market-pieces-db --mutate: ' + list.length + '/' + list.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  let problems;
  try { problems = await tradeCase(() => bootReplay()); }
  finally { await closeReplays(); }
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'market-pieces-db: ' + problems.length + ' FAILED'
    : 'market-pieces-db: green (a piece listed on its own row inside the band, bought whole at the locked ask with the cut burned, cancelled and expired back free, one cap with the stacks, read with no seller)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
