#!/usr/bin/env node
// tests/carry-over-db.mjs — CARRY-OVER ON THE REPLAYED CHAIN: THE CARRY PLAYED, EVERY REFUSAL, THE KEY, BOTH PATHS (1144-carry-over.sql,
// lane/carry-over, backend-architect, 2026-12-05; 21-flame-temper-imbue-loot.md section 2.3, D-6; CLAUDE.md §1, §4 both paths, §6).
//
//   node tests/carry-over-db.mjs            the guard
//   node tests/carry-over-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite). Every press goes in as the CLIENT ROLE (`authenticated`, the JWT subject), so the grants are
// exercised, not assumed; the hunt is the shipped world tick (browser closed, the `fire` door) and the viewed hello (hunt viewed, the
// `viewed` door) through tools/settle-cost.mjs.
//   CO-1 DARK: with trait_pieces off the read and the press answer pieces_dark; with carry_over off, not_open; nothing moves.
//   CO-2 THE CARRY PLAYED: a Level 60 hero reads the quote for a Rare (First Rank II, a steel body, item Level 40): every base in its bag
//        and its account's Storage that fits the slot, each one's fee, steps and parts the core's own (src/core/carry-over.js carryQuote),
//        a lower tier refused there, no base of another slot listed. The press at the read's fee rewrites the row (the new base and its
//        item Level; Traits, rarity, id and find line kept), takes one base and the parts (the fullest stack first, Storage counted),
//        burns the fee, spends one work-hour of the hero's town day, journals ONE row, and answers the envelope with the piece on its new
//        base; the key pressed again moves nothing.
//   CO-3 EVERY REFUSAL MOVES NOTHING: a wrong fee (quote_changed, its fresh quote), a lower tier, another slot, a base that carries a
//        Trait, none in hand (its quote), parts short (its quote), a worn piece, a listed one, a Signature, another account's, a busy hero,
//        the town day spent, the day's carries spent, the purse short (its quote), a key used for another piece (intent_mismatch), a bad
//        fee and a bad base. The purse, the bag, Storage and the piece read the same around each.
//   CO-4 THE KEY: (a) the raced press: the live body with its first key read cut out (what a second press of one key runs once it got
//        the hero's lock after the first committed: PGlite is one backend, so the race is played as what it runs) answers the first
//        press's decision and moves nothing; (b) two heroes of one account, two keys, one piece, one base in Storage: the first carries,
//        the second is refused no_base with its fresh quote, the purse charged once.
//   CO-5 BOTH PATHS: the leader of a four carries a Rare (First Rank III) onto a Mithril body and wears it through hr_piece_wear before the
//        hunt: the read hands the wearer the carried Traits, the closed and the viewed hunt from one anchor store one world, and that
//        world differs from the same four with the carried piece left free and a plain Mithril body worn (the Traits moved and play). A
//        carry pressed while the hunt is open is refused hunt_open (the lever rule, 1130-lever-sweep.sql) and moves nothing.
//   CO-6 A CARRY PART IS NO BASE (Security S-73 C-1, its probe PR-8): a catalogue row that makes a carry part a fitting base (made here
//        in the replay: the Coffin Nail a body at item Level 80; none is today) is refused not_plain by the read and the press, and nothing
//        moves (before the fix the press carried and took 1 of 5 nails for 4 parts and the base).
//   CO-7 CARRY THEN SELL NEVER BEATS SELLING AS FOUND (Security 2026-12-05 R-1, probe PR-7): every piece Level a Trait ground drops, onto
//        every base Level of a carry slot at or over its tier, every Rare rank and Very Rare rank pair: the store bid a carry adds stays
//        under its fee at the chain's own dials. Its mutants are Security's triggers as catalogue rows: the fee dial at 30, at 44 with
//        the raise all but free, a Level 600 base at the old Very Rare hours, a Very Rare's value hours twentyfold.
//   CO-9 A GROWN PIECE IS GIVEN TO NOBODY (1410-changed-trait-no-give.sql, Security S-135 F1): carried onto its own base, its friend's seat goes
//   CO-8 A CARRIED TRAIT GROWS (1379-carry-ranks.sql, lane/carry-rank): onto every rank's first base Level and the last one under it, each rank is
//        quoted at the rank that gear holds, never lower than it has, at the core's own parts and gold (src/core/carry-over.js); the press
//        writes the quoted ranks and the read hands the wearer them; a rank gained costs more than carrying that rank; the journal
//        holds both lists.
//   --case=<name> runs one case; --mutate --mutant=<part of a name> those mutants only.
//
// mutant-anchors: supabase/migrations/1144-carry-over.sql supabase/migrations/1379-carry-ranks.sql supabase/migrations/2835-carry-item-lock.sql
// ci-step: in-page-6 | Carry-over - the carry played, every refusal, the key, both paths (1144), the rank it grows to (1379)
// ci-run: node tools/gen-carry-over.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-carry-over.mjs --selftest
// ci-run: node tests/carry-over-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/carry-over-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { carryQuote, carryFee, raiseFee } from '../src/core/carry-over.js';
import { CARRY_RANK_FROM } from '../src/data/carry-ranks.js';

const MUSTER = 'muster_barrows';
const ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0);
const HELD = 20;
const WINDOWS = 4;
const GEAR = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });
const STEEL = 'steel_platebody', MITHRIL = 'mithril_platebody', RUNE = 'rune_platebody', BRONZE = 'bronze_platebody', SWORD = 'mithril_sword';
const FLAGS = ['trait_pieces', 'signatures', 'trait_drops', 'carry_over'];
const ON = ['trait_pieces', 'carry_over'];
const HOUR_MS = 3600000;
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };

/* ONE PRESS AS THE CLIENT: the JWT subject and the `authenticated` role, as PostgREST runs it */
async function asClient(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
const quotes = (db, uid, slot, piece) => asClient(db, uid, 'select public.hr_carry_quotes($1, $2::uuid)', [slot, piece]);
const carry = (db, uid, slot, piece, base, fee, key = idem()) => asClient(db, uid, 'select public.hr_carry_over($1, $2::uuid, $3, $4::bigint, $5::uuid)', [slot, piece, base, fee, key]);
const wear = (db, uid, slot, piece) => asClient(db, uid, 'select public.hr_piece_wear($1, $2::uuid, null, $3::uuid)', [slot, piece, idem()]);
const flags = (db, on) => db.query('update public.hr_flags set enabled = (key = any ($1::text[])) where key = any ($2::text[])', [on, FLAGS]);

/* a piece row planted as the settle's land would write it (the land has its own guard, trait-pieces-db TP-4) */
async function plant(db, uid, o) {
  return one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms, escrow)
                  values ($1, 0, $2, $3, $4, $5, $6::jsonb, $7, $8, 600, 3, gen_random_uuid(), $9, $10, $11) returning id`,
    [uid, o.base || STEEL, o.slot || 'body', o.il ?? 40, o.rarity || 'rare', JSON.stringify(o.traits || [{ id: 'first_rank', rank: 2 }]) /* First Rank's home is Wickstead (lane loot-choices): its parts are the tusk and the web */, o.signature || null, MUSTER,
      o.kill || 1, o.at || Date.now(), o.escrow || null]);
}
const pieceOf = async (db, id) => (await db.query('select * from public.trait_pieces where id = $1', [id])).rows[0] || null;
const bagOf = async (db, uid, item, slot = 0) => Number(await one(db, 'select coalesce((select qty from public.player_inventory where user_id = $1 and slot = $3 and item_id = $2), 0)', [uid, item, slot]));
const storeOf = async (db, uid, item) => Number(await one(db, 'select coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)', [uid, item]));
const purseOf = async (db, uid) => Number(await one(db, 'select public.hr_purse_of($1)', [uid]));
const workOf = async (db, uid, slot = 0) => Number(await one(db, 'select work_ms from public.player_state where user_id = $1 and slot = $2', [uid, slot]));
const put = (db, uid, item, qty, slot = 0) => (qty > 0
  ? db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $4, $2, $3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [uid, item, qty, slot])
  : db.query('delete from public.player_inventory where user_id = $1 and slot = $3 and item_id = $2', [uid, item, slot]));
const stash = (db, uid, item, qty) => (qty > 0
  ? db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3) on conflict (user_id, item_id) do update set qty = excluded.qty', [uid, item, qty])
  : db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [uid, item]));
/* everything a refused press must leave as it was: the purse, the bag and Storage, the account's pieces, the hero's version and town day */
async function snapshot(db, uid) {
  return JSON.stringify({
    purse: await purseOf(db, uid),
    bag: (await db.query('select slot, item_id, qty from public.player_inventory where user_id = $1 order by 1, 2', [uid])).rows,
    store: (await db.query('select item_id, qty from public.account_bank where user_id = $1 order by 1', [uid])).rows,
    pieces: (await db.query('select id, base, item_level, traits, worn_slot from public.trait_pieces where user_id = $1 order by id', [uid])).rows,
    heroes: (await db.query('select slot, version, work_day, work_ms from public.player_state where user_id = $1 order by slot', [uid])).rows,
    ledger: Number(await one(db, 'select count(*) from public.player_ledger where user_id = $1', [uid])),
  });
}

/* a Level 60 hero (two for an account where `second`), its kit the steel set, gold in the purse; and another account's */
async function heroes(db, { second = false, gold = 10000000 } = {}) {
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const [a, b] = H.UIDS;
  await db.query('begin');
  for (const uid of [a, b]) {
    await H.character(db, M, uid, { level: 60, gold });
    for (const [k, item] of Object.entries(GEAR)) {
      await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id', [uid, k, item]);
    }
  }
  if (second) {
    const c = await asClient(db, a, 'select public.hr_create_character(1)');
    if (!c || (c.ok !== true && c.created !== true)) throw new Error('HARNESS: a second hero refused ' + JSON.stringify(c).slice(0, 160));
    await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [a]);
    await db.query('update public.player_state p set level_xp = q.level_xp from public.player_state q where p.user_id = $1 and p.slot = 1 and q.user_id = $1 and q.slot = 0', [a]);
    await db.query('delete from public.player_inventory where user_id = $1 and slot = 1', [a]);
  }
  await db.query('commit');
  return { a, b };
}

/* what the core quotes for `piece` onto base `base` at item Level `il` (src/core/carry-over.js: the rule the server's twins are pinned to) */
const core = (piece, base, il) => carryQuote({ slot: piece.slot, tier: Math.floor(piece.item_level / 20), traits: piece.traits }, { slot: piece.slot, tier: Math.floor(il / 20), traits: [], itemLevel: il });

async function dark(boot) {
  const problems = [];
  const { db } = await boot();
  const { a } = await heroes(db);
  const p = await plant(db, a, {});
  await put(db, a, MITHRIL, 1);
  const before = await snapshot(db, a);
  for (const [on, want] of [[[], 'pieces_dark'], [['trait_pieces'], 'not_open']]) {
    await flags(db, on);
    const r = await carry(db, a, 0, p, MITHRIL, 1);
    const q = await quotes(db, a, 0, p);
    if (!r || r.error !== want || !q || q.error !== want) problems.push('CO-1 with ' + JSON.stringify(on) + ' on, the press answered ' + JSON.stringify(r) + ' and the read ' + JSON.stringify(q));
  }
  if (await snapshot(db, a) !== before) problems.push('CO-1 a dark press moved something');
  return problems;
}

async function played(boot) {
  const problems = [];
  const { db } = await boot();
  const { a } = await heroes(db);
  await flags(db, ON);
  const p = await plant(db, a, {});
  const p0 = await pieceOf(db, p);
  for (const [item, qty] of [[MITHRIL, 1], [RUNE, 1], [BRONZE, 1], [SWORD, 1], ['orchard_boar_tusk', 2]]) await put(db, a, item, qty);
  await stash(db, a, 'loft_web', 5);
  /* THE READ: every base that fits the slot, each priced as the core prices it */
  const q = await quotes(db, a, 0, p);
  if (!q || q.ok !== true || q.why !== null || !Array.isArray(q.targets)) return ['CO-2 the read answered ' + JSON.stringify(q).slice(0, 300)];
  if (!q.work || q.work.need_ms !== HOUR_MS || !(q.work.left_ms >= HOUR_MS) || !q.day || q.day.done !== 0) problems.push('CO-2 the read\'s work and day read ' + JSON.stringify({ work: q.work, day: q.day }));
  const t = Object.fromEntries(q.targets.map((x) => [x.base, x.quote]));
  if (t[SWORD]) problems.push('CO-2 the read lists a base of another slot');
  if (!t[BRONZE] || t[BRONZE].error !== 'lower_tier') problems.push('CO-2 a lower tier reads ' + JSON.stringify(t[BRONZE]));
  for (const base of [MITHRIL, RUNE]) {
    const s = t[base];
    const il = Number(await one(db, 'select item_level from public.hr_item_levels where item_id = $1', [base]));
    const c = core(p0, base, il);
    if (!s || s.ok !== true || !c.ok || s.fee !== c.fee || s.fee !== carryFee(c.steps, il) + raiseFee(c.gained, il) || s.steps !== c.steps || s.il !== il || s.gained !== c.gained || JSON.stringify(s.traits) !== JSON.stringify(c.traits)
        || JSON.stringify((s.parts || []).map((x) => [x.ground, x.need, x.have])) !== JSON.stringify(Object.entries(c.parts).map(([ground, need]) => [ground, need, 7]))) {
      problems.push('CO-2 the read quotes ' + base + ' as ' + JSON.stringify(s) + ', the core as ' + JSON.stringify(c));
    }
  }
  const fee = t[MITHRIL] && t[MITHRIL].fee;
  if (!Number.isSafeInteger(fee)) return problems;
  /* THE PRESS */
  const g0 = await purseOf(db, a), key = idem();
  const r = await carry(db, a, 0, p, MITHRIL, fee, key);
  if (!r || r.ok !== true) return [...problems, 'CO-2 the carry refused ' + JSON.stringify(r).slice(0, 300)];
  const p1 = await pieceOf(db, p);
  if (p1.base !== MITHRIL || p1.item_level !== 60 || JSON.stringify(p1.traits) !== JSON.stringify(p0.traits) || p1.rarity !== p0.rarity
      || p1.hunt_id !== p0.hunt_id || p1.kill_unit !== p0.kill_unit || p1.depth !== p0.depth) problems.push('CO-2 the piece reads ' + JSON.stringify(p1));
  if (await bagOf(db, a, MITHRIL) !== 0) problems.push('CO-2 the base was not taken');
  /* the fullest stack first: four Urn Shards from Storage, the two Coffin Nails in the bag kept */
  if (await storeOf(db, a, 'loft_web') !== 1 || await bagOf(db, a, 'orchard_boar_tusk') !== 2) problems.push('CO-2 the parts left read urn ' + await storeOf(db, a, 'loft_web') + ', nail ' + await bagOf(db, a, 'orchard_boar_tusk'));
  if (await purseOf(db, a) !== g0 - fee) problems.push('CO-2 the purse moved ' + (await purseOf(db, a) - g0) + ', the fee is ' + fee);
  if (await workOf(db, a) !== HOUR_MS) problems.push('CO-2 the town day spent ' + await workOf(db, a) + ' ms');
  const led = (await db.query(`select gold, meta from public.player_ledger where user_id = $1 and kind = 'shop' and intent = $2`, [a, 'carry_over:' + p + ':' + MITHRIL])).rows;
  if (led.length !== 1 || Number(led[0].gold) !== -fee || led[0].meta.piece !== p || led[0].meta.from.base !== STEEL || led[0].meta.to.base !== MITHRIL
      || JSON.stringify(led[0].meta.parts) !== JSON.stringify({ loft_web: 4 })) problems.push('CO-2 the journal holds ' + JSON.stringify(led).slice(0, 300));
  if (!r.pieces || !Array.isArray(r.pieces.pieces) || !r.pieces.pieces.some((x) => x.id === p && x.base === MITHRIL && x.il === 60)) problems.push('CO-2 the answer is not the envelope with the piece on its new base');
  if (!r.work_day || r.work_day.today_ms !== HOUR_MS) problems.push('CO-2 the answer\'s town day reads ' + JSON.stringify(r.work_day));
  const v0 = await snapshot(db, a);
  const again = await carry(db, a, 0, p, MITHRIL, fee, key);
  if (!again || again.replayed !== true || await snapshot(db, a) !== v0) problems.push('CO-2 a replayed key moved something: ' + JSON.stringify(again).slice(0, 160));
  return problems;
}

async function refusals(boot) {
  const problems = [];
  const { db } = await boot();
  const { a, b } = await heroes(db);
  await flags(db, ON);
  const p = await plant(db, a, { kill: 1 });
  const worn = await plant(db, a, { kill: 2, base: MITHRIL, il: 60 });
  const listed = await plant(db, a, { kill: 3, escrow: 'market' });
  const sig = await one(db, `select s.signature_id from public.hr_piece_signatures s join public.hr_carry_slots c on c.trait_slot = s.slot where s.slot = 'body' limit 1`)
    || await one(db, 'select signature_id from public.hr_piece_signatures limit 1');
  const sigPiece = await plant(db, a, { kill: 4, rarity: 'signature', traits: [], signature: sig });
  const theirs = await plant(db, b, { kill: 5 });
  /* a named item that always carries a Trait, and a piece of its slot */
  const fixed = (await db.query(`select f.item_id, c.trait_slot from public.hr_piece_fixed f join public.hr_item_slots s on s.item_id = f.item_id
                                   join public.hr_carry_slots c on c.equip_slot = s.equip_slot join public.hr_item_levels l on l.item_id = f.item_id
                                  order by f.item_id limit 1`)).rows[0];
  for (const [item, qty] of [[MITHRIL, 2], [BRONZE, 1], [SWORD, 1], ['orchard_boar_tusk', 9]]) await put(db, a, item, qty);
  if (!(await wear(db, a, 0, worn) || {}).ok) return ['CO-3 CONTROL: the worn piece would not go on'];
  const q = await quotes(db, a, 0, p);
  const fee = q && q.ok && (q.targets.find((x) => x.base === MITHRIL) || {}).quote ? q.targets.find((x) => x.base === MITHRIL).quote.fee : null;
  if (!Number.isSafeInteger(fee)) return ['CO-3 CONTROL: the read answered ' + JSON.stringify(q).slice(0, 200)];
  const usedKey = idem();
  /* a key decided for another press: hr_apply's own claim (a sale of nothing is no press; a carry of the listed piece is refused unclaimed, so
     the key is claimed by a real carry of a second free piece, then reused) */
  const other = await plant(db, a, { kill: 6 });
  const landed = await carry(db, a, 0, other, MITHRIL, fee, usedKey);
  if (!landed || landed.ok !== true) return ['CO-3 CONTROL: the key\'s first carry refused ' + JSON.stringify(landed).slice(0, 200)];
  await put(db, a, MITHRIL, 2);
  await db.query('update public.player_state set work_ms = 0 where user_id = $1', [a]);
  const cases = [
    ['quote_changed', () => carry(db, a, 0, p, MITHRIL, fee + 1), (r) => r.fee === fee && r.quote && r.quote.fee === fee],
    ['lower_tier', () => carry(db, a, 0, p, BRONZE, fee)],
    ['wrong_slot', () => carry(db, a, 0, p, SWORD, fee)],
    ['unknown_item', () => carry(db, a, 0, p, 'no_such_item_at_all', fee)],
    ['bad_base', () => carry(db, a, 0, p, 'Not A Name', fee)],
    ['bad_quote', () => carry(db, a, 0, p, MITHRIL, -1)],
    ['piece_worn', () => carry(db, a, 0, worn, MITHRIL, fee)],
    ['piece_escrowed', () => carry(db, a, 0, listed, MITHRIL, fee)],
    ['signature', () => carry(db, a, 0, sigPiece, MITHRIL, fee)],
    ['unknown_piece', () => carry(db, a, 0, theirs, MITHRIL, fee)],
    ['intent_mismatch', () => carry(db, a, 0, p, MITHRIL, fee, usedKey)],
    ['no_base', async () => { await put(db, a, RUNE, 0); return carry(db, a, 0, p, RUNE, fee); }, (r) => r.quote && r.quote.bag === 0 && r.quote.storage === 0],
    /* the hero's lock on the item (2835-carry-item-lock.sql): the read says it, the press moves nothing */
    ['item_locked', async () => {
      await db.query('insert into public.player_item_rules (user_id, slot, item_id, locked) values ($1, 0, $2, true) on conflict (user_id, slot, item_id) do update set locked = true', [a, MITHRIL]);
      const read = await quotes(db, a, 0, p), r = await carry(db, a, 0, p, MITHRIL, fee);
      await db.query('delete from public.player_item_rules where user_id = $1 and item_id = $2', [a, MITHRIL]);
      return Object.assign({}, r, { read: ((read.targets || []).find((x) => x.base === MITHRIL) || { quote: {} }).quote.error });
    }, (r) => r.item === MITHRIL && r.read === 'item_locked'],
    ['short_parts', async () => {
      const had = await bagOf(db, a, 'orchard_boar_tusk');
      await put(db, a, 'orchard_boar_tusk', 1);
      const r = await carry(db, a, 0, p, MITHRIL, fee);
      await put(db, a, 'orchard_boar_tusk', had);
      return r;
    },
      (r) => r.quote && r.quote.short && r.quote.short.ground === 'wickstead' && r.quote.short.have === 1 && r.quote.short.need === 4],
    ['busy', async () => {
      await db.query("update public.player_state set active_kind = 'gather', active_id = 'copper_ore' where user_id = $1 and slot = 0", [a]);
      const r = await carry(db, a, 0, p, MITHRIL, fee);
      await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = 0", [a]);
      return r;
    }],
    ['work_cap', async () => {
      await db.query("update public.player_state set work_day = (now() at time zone 'utc')::date, work_ms = (public.hr_work_day_view($1, 0)->>'cap_ms')::bigint - 60000 where user_id = $1 and slot = 0", [a]);
      const r = await carry(db, a, 0, p, MITHRIL, fee);
      await db.query('update public.player_state set work_ms = 0 where user_id = $1 and slot = 0', [a]);
      return r;
    }, (r) => r.need_ms === HOUR_MS && r.left_ms === 60000],
    ['carry_day_cap', async () => {
      await db.query('update public.hr_carry_terms set day_max = 1 where id');
      const r = await carry(db, a, 0, p, MITHRIL, fee);
      await db.query('update public.hr_carry_terms set day_max = 60 where id');
      return r;
    }, (r) => r.done === 1 && r.max === 1],
    /* FAIL CLOSED (S-73 R-2): a fee of nothing (every Trait step dialled to 0) carries nothing */
    ['bad_quote', async () => {
      const steps = await one(db, 'select trait_steps from public.hr_carry_rules where id = 1');
      await db.query('update public.hr_carry_rules set trait_steps = array[0, 0, 0] where id = 1');
      const r = await carry(db, a, 0, p, MITHRIL, 0);
      await db.query('update public.hr_carry_rules set trait_steps = $1 where id = 1', [steps]);
      return r;
    }],
    ['insufficient_gold', async () => {
      const g = await purseOf(db, a);
      await db.query('update public.account_wallet set gold = $2 where user_id = $1', [a, fee - 1]);
      const r = await carry(db, a, 0, p, MITHRIL, fee);
      await db.query('update public.account_wallet set gold = $2 where user_id = $1', [a, g]);
      return r;
    }, (r) => r.quote && r.quote.fee === fee],
  ];
  if (fixed) {
    const fp = await plant(db, a, { kill: 7, slot: fixed.trait_slot, traits: [{ id: (await one(db, 'select trait_id from public.hr_piece_traits where slot = $1 order by trait_id limit 1', [fixed.trait_slot])), rank: 1 }] });
    await put(db, a, fixed.item_id, 1);
    cases.push(['not_plain', () => carry(db, a, 0, fp, fixed.item_id, fee)]);
  } else problems.push('CO-3 CONTROL: no named item carries a fixed Trait on this chain, so not_plain is not measured');
  for (const [want, press, more] of cases) {
    const before = await snapshot(db, a);
    let r;
    /* a press that throws is a refusal the server never said: the client reads an error, and the case names it */
    try { r = await press(); } catch (e) { problems.push('CO-3 want ' + want + ', the press threw: ' + String(e && e.message).slice(0, 160)); continue; }
    if (!r || r.error !== want || (more && !more(r))) problems.push('CO-3 want ' + want + ', got ' + JSON.stringify(r).slice(0, 220));
    /* the cases that restore their own fixture compare after it; the rest compare the press alone */
    if (!['no_base'].includes(want) && await snapshot(db, a) !== before) problems.push('CO-3 a refused ' + want + ' moved something');
  }
  if ((await pieceOf(db, p)).base !== STEEL) problems.push('CO-3 a refusal carried the piece');
  return problems;
}

/* CO-4 (a): THE RACED PRESS, played as what it runs: the body with its first key read (before the gate and the lock) cut out */
async function key(boot) {
  const problems = [];
  const { db } = await boot();
  const { a } = await heroes(db, { second: true });
  await flags(db, ON);
  const p = await plant(db, a, {});
  await put(db, a, MITHRIL, 2);
  await put(db, a, 'orchard_boar_tusk', 20);
  const q = await quotes(db, a, 0, p);
  const fee = q && q.ok ? (q.targets.find((x) => x.base === MITHRIL) || { quote: {} }).quote.fee : null;
  const k = idem();
  const first = await carry(db, a, 0, p, MITHRIL, fee, k);
  if (!first || first.ok !== true) return ['CO-4 CONTROL: the first press refused ' + JSON.stringify(first).slice(0, 200)];
  const def = (await one(db, "select pg_get_functiondef('public.hr_carry_over(integer,uuid,text,bigint,uuid)'::regprocedure)")).replace(/\r/g, '');
  const read = "  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);\n  if v_r is not null then\n"
    + "    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;\n"
    + "    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));\n  end if;\n";
  const at = def.indexOf(read);
  if (at < 0 || def.indexOf(read, at + read.length) < 0) return ['CO-4 HARNESS: the body does not read its key twice in the shape this case cuts'];
  const raced = def.slice(0, at) + def.slice(at + read.length);
  await db.exec(raced.replace('FUNCTION public.hr_carry_over(', 'FUNCTION public.hr_carry_over__raced('));
  await db.exec('grant execute on function public.hr_carry_over__raced(integer, uuid, text, bigint, uuid) to authenticated');
  const before = await snapshot(db, a);
  const second = await asClient(db, a, 'select public.hr_carry_over__raced($1, $2::uuid, $3, $4::bigint, $5::uuid)', [0, p, MITHRIL, fee, k]);
  if (!second || second.replayed !== true || await snapshot(db, a) !== before) problems.push('CO-4 the raced press of one key answered ' + JSON.stringify(second).slice(0, 160) + (await snapshot(db, a) !== before ? ' AND MOVED SOMETHING' : ''));
  await db.exec('drop function public.hr_carry_over__raced(integer, uuid, text, bigint, uuid)');
  /* (b) two heroes, two keys, one piece, one base, in Storage: the first carries, the second is refused with its fresh quote */
  const p2 = await plant(db, a, { kill: 2 });
  await put(db, a, MITHRIL, 0);
  await stash(db, a, RUNE, 1);
  const q2 = await quotes(db, a, 1, p2);
  const rune = q2 && q2.ok ? (q2.targets.find((x) => x.base === RUNE) || { quote: {} }).quote : {};
  await put(db, a, 'orchard_boar_tusk', 7, 1);   // rank II onto Rune grows to III: 2 + 3, and 2 for the rank gained (CO-8)
  if (rune.ok !== false || rune.error !== 'short_parts') problems.push('CO-4 CONTROL: hero 1 with no parts reads ' + JSON.stringify(rune));
  const fee2 = rune.fee;
  const g0 = await purseOf(db, a);
  const r0 = await carry(db, a, 0, p2, RUNE, fee2);
  const r1 = await carry(db, a, 1, p2, RUNE, fee2);
  if (!r0 || r0.ok !== true || !r1 || r1.error !== 'no_base' || !r1.quote || r1.quote.storage !== 0) problems.push('CO-4 two heroes on one piece and one base answered ' + JSON.stringify([r0 && (r0.ok || r0.error), r1 && r1.error]));
  if (await purseOf(db, a) !== g0 - fee2 || (await pieceOf(db, p2)).base !== RUNE) problems.push('CO-4 the purse was charged ' + (g0 - await purseOf(db, a)) + ' for one carry of ' + fee2);
  return problems;
}

/* CO-5: the hunt, the leader's piece carried before it; worn through the verb, or left free with a plain Mithril body worn */
const hunt = ({ worn }) => async ({ db, uids, asUser, one: q, idem: id }) => {
  for (const uid of uids) {
    await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, $3) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, MUSTER, HELD]);
  }
  await asUser(uids[0]);
  const r = await q(db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['steady', id()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: the stance was refused: ' + JSON.stringify(r).slice(0, 200));
  await flags(db, ON);
  const lead = uids[0];
  const p = await plant(db, lead, { traits: [{ id: 'first_rank', rank: 3 }] });
  await put(db, lead, MITHRIL, 1);
  await put(db, lead, 'orchard_boar_tusk', 5);
  const qt = await quotes(db, lead, 0, p);
  const t = qt && qt.ok ? qt.targets.find((x) => x.base === MITHRIL) : null;
  if (!t || !t.quote.ok) throw new Error('CO-5 the read before the hunt answered ' + JSON.stringify(qt).slice(0, 200));
  const c = await carry(db, lead, 0, p, MITHRIL, t.quote.fee);
  if (!c || c.ok !== true) throw new Error('CO-5 the carry before the hunt refused ' + JSON.stringify(c).slice(0, 200));
  if (worn) {
    const w = await wear(db, lead, 0, p);
    if (!w || w.ok !== true) throw new Error('CO-5 the wear of the carried piece refused ' + JSON.stringify(w).slice(0, 200));
  } else {
    await db.query("update public.player_equipment set item_id = $2 where user_id = $1 and slot = 0 and equip_slot = 'body'", [lead, MITHRIL]);
    await put(db, lead, STEEL, 1);
  }
  await asUser(lead);
};
async function door(db, which, o) {
  const run = await prepare({ heroes: 4, windows: WINDOWS, hunt: MUSTER, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: GEAR, beforeEnter: hunt(o) });
  await run.warm();
  const worlds = [];
  for (let w = 2; w <= WINDOWS + 1; w++) {
    await run.step(w);
    worlds.push((await db.query('select world::text as world from public.hunt_instances where hunt_id = $1', [MUSTER])).rows[0].world);
  }
  const inst = (await db.query('select id, refusals, world::text as world from public.hunt_instances where hunt_id = $1', [MUSTER])).rows[0];
  return { db, inst, users: run.users, worlds };
}
async function bothPaths(boot) {
  const problems = [];
  const closed = await door((await boot()).db, 'fire', { worn: true });
  const viewed = await door((await boot()).db, 'viewed', { worn: true });
  const plain = await door((await boot()).db, 'fire', { worn: false });
  for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed], ['plain body', plain]]) if (Number(r.inst.refusals) !== 0) problems.push('CO-5 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
  const read = await one(closed.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [closed.users[0]]);
  if (!read || !Array.isArray(read.members) || read.members.length !== 4) return [...problems, 'CO-5 CONTROL: the read holds ' + (read && read.members && read.members.length) + ' members'];
  for (const m of read.members) {
    const want = m.user === closed.users[0] ? JSON.stringify([{ id: 'first_rank', rank: 3 }]) : 'null';
    if (JSON.stringify(m.worn_traits) !== want) problems.push('CO-5 the read hands ' + (m.user === closed.users[0] ? 'the wearer' : 'another hero') + ' ' + JSON.stringify(m.worn_traits));
  }
  const plainRead = await one(plain.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [plain.users[0]]);
  if (!plainRead || plainRead.members.some((m) => m.worn_traits !== null)) problems.push('CO-5 a carried piece left free plays');
  if (closed.inst.world !== viewed.inst.world) problems.push('CO-5 the two doors stored different worlds');
  if (closed.worlds.join('|') === plain.worlds.join('|')) problems.push('CO-5 the carried Traits changed nothing: every window stored the plain body\'s world');
  console.log('  CO-5 the carried piece worn: doors ' + (closed.inst.world === viewed.inst.world ? 'store one world' : 'DIFFER') + ', ' + (closed.worlds.join('|') === plain.worlds.join('|') ? 'SAME' : 'different') + ' windows from a plain Mithril body');
  /* THE LEVER RULE: gear and what is done to it change in town; a carry pressed mid-hunt moves nothing */
  const db = closed.db, mid = closed.users[1];
  await flags(db, ON);
  const p2 = await plant(db, mid, { kill: 9 });
  await put(db, mid, MITHRIL, 1);
  await put(db, mid, 'orchard_boar_tusk', 9);
  const before = await snapshot(db, mid);
  const r = await carry(db, mid, 0, p2, MITHRIL, 1);
  if (!r || r.error !== 'hunt_open') problems.push('CO-5 a carry mid-hunt answered ' + JSON.stringify(r).slice(0, 160));
  if (await snapshot(db, mid) !== before) problems.push('CO-5 a carry mid-hunt moved something');
  return problems;
}

/* CO-6 (Security S-73 C-1, probe PR-8): a carry part a catalogue row makes a fitting base */
async function partBase(boot) {
  const problems = [];
  const { db } = await boot();
  const { a } = await heroes(db);
  await flags(db, ON);
  await db.query("insert into public.hr_item_slots (item_id, equip_slot) values ('orchard_boar_tusk', 'body') on conflict do nothing");
  await db.query("insert into public.hr_item_levels (item_id, item_level) values ('orchard_boar_tusk', 80) on conflict (item_id) do update set item_level = excluded.item_level");
  const p = await plant(db, a, { traits: [{ id: 'first_rank', rank: 2 }] });
  await put(db, a, 'orchard_boar_tusk', 5);
  const q = await quotes(db, a, 0, p);
  const t = q && q.ok ? q.targets.find((x) => x.base === 'orchard_boar_tusk') : null;
  if (!t || t.quote.error !== 'not_plain') problems.push('CO-6 the read quotes a carry part as a base: ' + JSON.stringify(t && t.quote));
  /* the price the read would show were it a base: the core's twin (First Rank II is 7 steps) */
  const fee = t && Number.isSafeInteger(t.quote.fee) ? t.quote.fee : carryFee(7, 80);
  const before = await snapshot(db, a);
  const r = await carry(db, a, 0, p, 'orchard_boar_tusk', fee);
  if (!r || r.error !== 'not_plain') problems.push('CO-6 a carry part as a base answered ' + JSON.stringify(r).slice(0, 120) + ', ' + await bagOf(db, a, 'orchard_boar_tusk') + ' of 5 nails left');
  if (await snapshot(db, a) !== before) problems.push('CO-6 a carry part as a base moved something');
  return problems;
}

/* CO-7 CARRY THEN SELL NEVER BEATS SELLING AS FOUND (Security 2026-12-05 carry-over R-1, its probe PR-7). The store's bid for a piece
   (hr_piece_store_bid, what hr_piece_sell pays) grows with item Level and rank, and a carry (hr_carry_fee_at, what hr_carry_target quotes) raises both: if
   the bid a carry adds ever passes its fee, carrying a Very Rare up and selling it mints gold. The sweep: every piece Level a Trait ground
   drops (hr_piece_bases), onto every base Level of a carry slot at or over its tier, every rank of a Rare and every rank pair of a Very Rare,
   at the chain's own dials: bid(new) - bid(old) - fee must stay under 0 (gold only: the base and the parts it also burns only make it worse).
   Red the day a dial or a row moves it: a fee dial under the edge the sweep finds (36 since 1655 cut a Very Rare's value tenfold,
   2026-12-23; 353 before it; the dial is 650 since lane loot-choices 2026-12-12, when every ground
   from the Mill Cellar became a Trait home and a Level 0 piece could ride to Level 160: 500 let a Very Rare 1+1 gain 17,060), a base at a
   higher Level, or the piece-value dials raised. The evidence names the margin and the fee dial's edge (the lowest hours_per_step_pm that
   still holds, found on the chain in a rolled-back transaction). */
const CARRY_SELL_SWEEP = `
  with pil as (select distinct l.item_level il from public.hr_piece_bases b join public.hr_item_levels l on l.item_id = b.item_id),
       bil as (select distinct l.item_level il from public.hr_item_levels l join public.hr_item_slots s on s.item_id = l.item_id
                join public.hr_carry_slots c on c.equip_slot = s.equip_slot),
       rk as (select r1, r2 from generate_series(1, 3) r1 cross join generate_series(0, 3) r2),
       c as (select pil.il old_il, bil.il new_il, case when rk.r2 = 0 then 'rare' else 'very_rare' end rarity, rk.r1, rk.r2
               from pil cross join bil cross join rk
              where bil.il / 20 >= pil.il / 20)
  select rarity, old_il, new_il, r1, r2,
         (public.hr_piece_store_bid(rarity, new_il, (select max((a->>'rank')::int) from jsonb_array_elements(public.hr_carry_raised(tr, new_il)) a))
           - public.hr_piece_store_bid(rarity, old_il, greatest(r1, r2)) - public.hr_carry_fee_at(tr, new_il))::bigint as gain
    from (select c.*, jsonb_build_array(jsonb_build_object('id', 'file_breaker', 'rank', r1))
                   || case when r2 = 0 then '[]'::jsonb else jsonb_build_array(jsonb_build_object('id', 'worrier', 'rank', r2)) end as tr from c) c order by gain desc, rarity, old_il, new_il, r1, r2`;
async function carryThenSell(boot) {
  const problems = [];
  const { db } = await boot();
  /* CONTROL: the sweep reads the verbs' own arithmetic */
  const uses = async (fn, callee) => String(await one(db, 'select prosrc from pg_proc where oid = $1::regprocedure', [fn])).includes('public.' + callee + '(');
  if (!(await uses('public.hr_piece_sell(integer,uuid,bigint,uuid)', 'hr_piece_bid')) || !(await uses('public.hr_piece_bid(trait_pieces)', 'hr_piece_store_bid')) || !(await uses(TARGET, 'hr_carry_fee_at')) || !(await uses('public.hr_carry_fee_at(jsonb,integer)', 'hr_carry_fee'))) {
    return ['CO-7 CONTROL: hr_piece_sell no longer prices with hr_piece_store_bid or hr_carry_target with hr_carry_fee_at: the sweep reads another sum'];
  }
  const rows = (await db.query(CARRY_SELL_SWEEP)).rows;
  const levels = [...new Set(rows.map((x) => x.old_il))].sort((a, b) => a - b);
  if (!rows.length || rows.some((x) => x.gain === null)) return ['CO-7 CONTROL: the sweep read ' + rows.length + ' combinations, ' + rows.filter((x) => x.gain === null).length + ' with no price'];
  const fmt = (x) => x.rarity + ' ' + x.r1 + (x.r2 ? '+' + x.r2 : '') + ' il ' + x.old_il + '->' + x.new_il + ': ' + (Number(x.gain) > 0 ? '+' : '') + x.gain;
  const best = rows[0];
  if (Number(best.gain) >= 0) {
    problems.push('CO-7 a carry then a sale beats selling the piece as found: ' + fmt(best) + ' gold (' + rows.filter((x) => Number(x.gain) >= 0).length + ' of ' + rows.length
      + ' combinations; piece Levels ' + levels.join('/') + ', hours_per_step_pm ' + await one(db, 'select hours_per_step_pm from public.hr_carry_rules where id = 1') + ')');
    return problems;
  }
  /* the fee dial's edge: the lowest hours_per_step_pm at which every combination still loses (rolled back) */
  const dial = Number(await one(db, 'select hours_per_step_pm from public.hr_carry_rules where id = 1'));
  let lo = 0, hi = dial;
  await db.query('begin');
  try {
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      await db.query('update public.hr_carry_rules set hours_per_step_pm = $1 where id = 1', [mid]);
      if (Number((await db.query(CARRY_SELL_SWEEP)).rows[0].gain) < 0) hi = mid; else lo = mid;
    }
  } finally { await db.query('rollback'); }
  console.log('  CO-7 ' + rows.length + ' combinations (piece Levels ' + levels.join('/') + '), the best ' + fmt(best) + '; the fee dial holds down to hours_per_step_pm '
    + hi + ' (today ' + dial + ')');
  return problems;
}

/* CO-8: THE RANK A CARRIED TRAIT GROWS TO */
async function grows(boot) {
  const problems = [];
  const { db } = await boot();
  const { a, b } = await heroes(db);
  await flags(db, ON);
  const stored = (await db.query('select rank, item_level from public.hr_carry_ranks order by rank')).rows.map((r) => r.item_level);
  if (JSON.stringify(stored) !== JSON.stringify(CARRY_RANK_FROM)) problems.push('CO-8 the server\'s ranks start at ' + JSON.stringify(stored) + ', the data\'s at ' + JSON.stringify(CARRY_RANK_FROM));
  await put(db, a, 'orchard_boar_tusk', 40);
  for (const b of [BRONZE, STEEL, MITHRIL, RUNE]) await put(db, a, b, 9);
  let kill = 100;
  for (let rank = 1; rank <= 3; rank++) {
    const p = await plant(db, a, { base: BRONZE, il: 0, kill: ++kill, traits: [{ id: 'first_rank', rank }] });
    const row = await pieceOf(db, p), q = await quotes(db, a, 0, p);
    for (const base of [BRONZE, STEEL, MITHRIL, RUNE]) {
      const il = Number(await one(db, 'select item_level from public.hr_item_levels where item_id = $1', [base])), c = core(row, base, il);
      const s = ((q && q.targets) || []).find((x) => x.base === base);
      const want = Math.max(rank, CARRY_RANK_FROM.filter((l) => il >= l).length);
      if (!c.ok || c.traits[0].rank !== want || !s || s.quote.ok !== true || s.quote.traits[0].rank !== want || s.quote.gained !== want - rank || s.quote.fee !== c.fee
          || s.quote.parts[0].need !== Object.values(c.parts)[0]) problems.push('CO-8 rank ' + rank + ' onto ' + base + ' (' + il + ') reads ' + JSON.stringify(s && s.quote).slice(0, 200) + ', want rank ' + want + ', the core ' + JSON.stringify(c));
    }
  }
  /* a rank gained costs more than carrying that rank */
  const one1 = carryQuote({ slot: 'body', tier: 0, traits: [{ id: 'first_rank', rank: 1 }] }, { slot: 'body', tier: 4, itemLevel: 80 });
  const one3 = carryQuote({ slot: 'body', tier: 0, traits: [{ id: 'first_rank', rank: 3 }] }, { slot: 'body', tier: 4, itemLevel: 80 });
  if (!(one1.fee > one3.fee && one1.parts.wickstead > one3.parts.wickstead)) problems.push('CO-8 growing to rank III costs no more than carrying a rank III');
  /* THE PRESS, then the wearer's read */
  const p = await plant(db, a, { base: BRONZE, il: 0, kill: ++kill, traits: [{ id: 'first_rank', rank: 1 }] });
  const t = (await quotes(db, a, 0, p)).targets.find((x) => x.base === STEEL);
  const r = await carry(db, a, 0, p, STEEL, t.quote.fee);
  const now = await pieceOf(db, p);
  if (!r || r.ok !== true || JSON.stringify(now.traits) !== JSON.stringify(t.quote.traits) || now.traits[0].rank !== 2) problems.push('CO-8 the press wrote ' + JSON.stringify(now.traits) + ', quoted ' + JSON.stringify(t.quote.traits) + ' (' + JSON.stringify(r && r.error) + ')');
  const led = (await db.query("select meta from public.player_ledger where user_id = $1 and intent = $2", [a, 'carry_over:' + p + ':' + STEEL])).rows[0];
  if (!led || led.meta.traits[0].rank !== 1 || led.meta.traits_to[0].rank !== 2 || led.meta.gained !== 1) problems.push('CO-8 the journal holds ' + JSON.stringify(led).slice(0, 240));
  if (!(await wear(db, a, 0, p) || {}).ok) problems.push('CO-8 the grown piece would not go on');
  /* CO-9: grown on a copy of its own base (base and item Level as they dropped), a piece is still not the one the hunt found: no friend's seat stays */
  const g = await plant(db, a, { base: RUNE, il: 80, kill: ++kill, traits: [{ id: 'first_rank', rank: 1 }] });
  await db.query("insert into public.trait_piece_seats (piece_id, user_id, to_user, to_slot, until_at, base, item_level) values ($1, $2, $3, 0, now() + interval '1 hour', $4, 80)", [g, a, b, RUNE]);
  const own = (await quotes(db, a, 0, g)).targets.find((x) => x.base === RUNE);
  const c9 = await carry(db, a, 0, g, RUNE, own.quote.fee);
  if (!c9 || c9.ok !== true) problems.push('CO-9 CONTROL: the carry onto its own base refused ' + JSON.stringify(c9).slice(0, 200));
  else if (Number(await one(db, 'select count(*) from public.trait_piece_seats where piece_id = $1', [g])) !== 0) problems.push('CO-9 a grown piece can still be given to a friend');
  const worn = await one(db, 'select public.hr_worn_traits_of($1, 0)', [a]).catch((e) => 'THREW ' + e.message);
  if (!JSON.stringify(worn).replace(/\\"|"|\s/g, '').includes('first_rank') || !/rank\W+2/.test(JSON.stringify(worn))) problems.push('CO-8 the wearer reads ' + JSON.stringify(worn));
  return problems;
}

/* --mutate: a SQL defect planted in a replayed function body */
const OVER = 'public.hr_carry_over(integer,uuid,text,bigint,uuid)';
const TARGET = 'public.hr_carry_target(uuid,integer,trait_pieces,text)';
const RAISED = 'public.hr_carry_raised(jsonb,integer)';
const FEE_AT = 'public.hr_carry_fee_at(jsonb,integer)';
const PIECE = 'public.hr_carry_piece_refusal(trait_pieces)';
const QUOTE = 'public.hr_carry_quote_of(uuid,integer,uuid)';
const MUTANTS = [
  { name: 'a grown piece keeps its friend\'s seat', fn: 'public.hr_piece_seats_drop()', find: 'piece_id = new.id', repl: 'piece_id = new.id and false', want: /^CO-9 a grown piece/, test: grows },
  { name: 'the fee is never compared', fn: OVER, find: 'if v_fee is distinct from p_fee then', repl: 'if false then', want: /^CO-3 want quote_changed/, test: refusals },
  { name: 'a fee of nothing carries', fn: OVER, find: 'if v_fee is null or v_fee < 1 or jsonb_typeof', repl: 'if false or jsonb_typeof', want: /^CO-3 want bad_quote/, test: refusals },
  { name: 'a locked item is used up', fn: TARGET, find: 'if public.hr_item_locked(p_user, p_slot, p_base) then', repl: 'if false then', want: /^CO-3 want item_locked/, test: refusals },
  { name: 'a carry part is a plain base', fn: TARGET, find: '\n     or exists (select 1 from public.hr_carry_parts c where c.item_id = p_base) then', repl: ' then', want: /^CO-6/, test: partBase },
  { name: 'a lower tier is let through', fn: TARGET, find: '< r.tier_min then', repl: '< -99 then', want: /^CO-[23] .*lower_tier/, test: refusals },
  { name: 'a worn piece is carried', fn: PIECE, find: 'if p_piece.worn_slot is not null then', repl: 'if false then', want: /^CO-3 want piece_worn/, test: refusals },
  { name: 'a listed piece is carried', fn: PIECE, find: 'if p_piece.escrow is not null then', repl: 'if false then', want: /^CO-3 want piece_escrowed/, test: refusals },
  { name: 'a Signature is carried', fn: PIECE, find: "if p_piece.rarity = 'signature' or p_piece.signature is not null then", repl: 'if false then', want: /^CO-3 want signature/, test: refusals },
  { name: 'a base with a Trait is plain', fn: TARGET,
    find: 'if exists (select 1 from public.hr_piece_signatures s where s.signature_id = p_base) or exists (select 1 from public.hr_piece_fixed f where f.item_id = p_base)\n',
    repl: 'if false\n', want: /^CO-3 want not_plain/, test: refusals },
  { name: 'a carry mid-hunt is let through', fn: OVER, find: 'v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);', repl: 'v_r := null;', want: /^CO-5 a carry mid-hunt/, test: bothPaths },
  { name: 'a busy hero carries', fn: OVER, find: "if (v_st.active_kind <> 'idle' and not public.hr_trains(v_uid, p_slot)) or exists", repl: 'if false and exists', want: /^CO-3 want busy/, test: refusals },
  { name: 'the base is not taken', fn: OVER, find: " || jsonb_build_object(p_base, coalesce((v_q->'take'->>p_base)::bigint, 0) + 1)", repl: '', want: /^CO-2 the base was not taken/, test: played },
  { name: 'the piece keeps its old item Level', fn: OVER, find: "set base = p_base, item_level = (v_q->>'il')::int", repl: 'set base = p_base', want: /^CO-2 the piece reads/, test: played },
  { name: 'the town day is not spent', fn: OVER, find: '(case when work_day = v_day then work_ms else 0 end) + v_need_ms', repl: '(case when work_day = v_day then work_ms else 0 end)', want: /^CO-2 the town day/, test: played },
  { name: 'the town day is not checked', fn: OVER, find: 'if v_need_ms is null or v_left_ms < v_need_ms then', repl: 'if false then', want: /^CO-3 want work_cap/, test: refusals },
  { name: 'the day fuse is cut', fn: OVER, find: 'if v_max is null or v_done >= v_max then', repl: 'if false then', want: /^CO-3 want carry_day_cap/, test: refusals },
  { name: 'Storage is no source of parts', fn: TARGET, find: "+ coalesce((select s.qty from public.account_bank s where s.user_id = p_user and s.item_id = p.item_id), 0)", repl: '', want: /^CO-2/, test: played },
  { name: 'the rarest part is spent first', fn: TARGET, find: 'order by 2 desc, p.item_id loop', repl: 'order by 2 asc, p.item_id loop', want: /^CO-2 (the parts left|the journal)/, test: played },
  { name: 'the read lists every slot', fn: QUOTE, find: 'and k.trait_slot = v_p.slot)', repl: 'or true)', want: /^CO-2 the read lists a base of another slot/, test: played },
  { name: 'a refusal carries no fresh quote', fn: OVER, find: "when v_q->>'error' in ('no_base', 'short_parts')", repl: "when false", want: /^CO-[34] .*(no_base|short_parts)/, test: refusals },
  { name: 'a rule refusal is let through to the take', fn: OVER, find: "  if coalesce(v_q->>'ok', 'false') <> 'true' then\n", repl: "  if false then\n", want: /^CO-3/, test: refusals },
  { name: 'a carried Trait keeps its rank', fn: OVER, find: ", traits = v_q->'traits' where id = v_p.id", repl: ' where id = v_p.id', want: /^CO-8 the press wrote/, test: grows },
  { name: 'a carry lowers a rank', fn: RAISED, find: "greatest((t->>'rank')::int, least(v_top", repl: 'coalesce(least(v_top', want: /^CO-8 rank 3 onto/, test: grows },
  { name: 'a rank gained is free', fn: FEE_AT, find: 't.raise_hours_pm', repl: '0', want: /^CO-8 rank 1 onto/, test: grows },
  /* CO-7: each trigger Security named, as a catalogue row the replay is given (no body moves) */
  /* (lane/carry-rank, 2026-12-20) a rank gained burns its own gold, so the edge the sweep finds fell from 588 to 353. (2026-12-23) 1655 cut a Very
     Rare's value from 400 hours to 40, so it fell to 36 and three triggers stopped paying: the triggers are the dial under that edge, 44 with the raise all
     but free (that edge is about 50), the old 400 hours with a base far past the ladder, and 800 hours, the value the doubled one had */
  { name: 'the carry fee falls to 30 permille an hour a step (under the edge, 36)', sql: 'update public.hr_carry_rules set hours_per_step_pm = 30 where id = 1',
    want: /^CO-7 a carry then a sale/, test: carryThenSell },
  { name: 'the carry fee at 44 permille and a rank gained all but free', sql: 'with r as (update public.hr_carry_terms set raise_hours_pm = 1 where id returning 1) update public.hr_carry_rules set hours_per_step_pm = 44 where id = 1 and exists (select 1 from r)',
    want: /^CO-7 a carry then a sale/, test: carryThenSell },
  { name: 'a base stands at item Level 600 with a Very Rare worth ten times its hours again', sql: "with h as (update public.hr_piece_value_hours set hours_pm = hours_pm * 10 where rarity = 'very_rare' returning 1) update public.hr_item_levels set item_level = 600 where item_id = 'cerecloth_body' and exists (select 1 from h)",
    want: /^CO-7 a carry then a sale/, test: carryThenSell },
  { name: 'the store\'s piece value rises (a Very Rare\'s hours twentyfold)', sql: "update public.hr_piece_value_hours set hours_pm = hours_pm * 20 where rarity = 'very_rare'",
    want: /^CO-7 a carry then a sale/, test: carryThenSell },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    const pick = (process.argv.find((x) => x.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    for (const m of list) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.fn) {
          const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
          if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
          await b.db.exec(def.replace(m.find, () => m.repl));
        }
        /* a catalogue row the replay is given (CO-7's triggers): it must move a row, or the mutant measures nothing */
        if (m.sql) { const r = await b.db.query(m.sql); if (!r.affectedRows) throw new Error('HARNESS: ' + m.name + ' moved no row'); }
        return b;
      };
      let got = [];
      try { got = await m.test(boot); } catch (e) { got = [(/HARNESS/.test(String(e && e.message)) ? '' : 'THREW ') + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got.find((p) => m.want.test(p)) || got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'carry-over-db --mutate: ' + escaped + ' ESCAPED' : 'carry-over-db --mutate: ' + list.length + '/' + list.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const boot = () => bootReplay();
  const problems = [];
  /* --case=<name>: one case (dark, played, refusals, key, bothPaths, partBase, carryThenSell, grows) */
  const only = (process.argv.find((x) => x.startsWith('--case=')) || '').slice(7);
  for (const c of [dark, played, refusals, key, bothPaths, partBase, carryThenSell, grows]) { if (only && c.name !== only) continue; problems.push(...await c(boot)); await closeReplays(); }
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'carry-over-db: ' + problems.length + ' FAILED' : 'carry-over-db: green (dark, the carry played, every refusal moves nothing, the key, both paths, a carry part is no base, carry then sell never beats selling as found)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
