#!/usr/bin/env node
// tests/trait-reroll-db.mjs — THE TRAIT REROLL ON THE REPLAYED CHAIN: PAID, PICKED, KEPT, EVERY REFUSAL, BOTH PATHS (1368-trait-reroll.sql,
// lane/trait-reroll, 2026-12-19; flat prices and Very Rares, 2031-flat-rerolls.sql, 2026-12-24; CLAUDE.md §1, §4 both paths, §6).
//
//   node tests/trait-reroll-db.mjs            the guard
//   node tests/trait-reroll-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//   --case=<name> one case (played, veryRare, refusals, plays); --mutant=<part of a name> those mutants only
//
// THE MEASURE: the replayed chain (PGlite), every press as the CLIENT ROLE; the hunt is the shipped world tick (browser closed, the `fire`
// door) and the viewed hello (`viewed`) through tools/settle-cost.mjs.
//   TR-1 PLAYED: the quote's fee is the core's (src/core/group-sinks.js rerollFee); the paid press burns it, shows two other Traits of the slot
//        whose home ground is open, distinct, and leaves the piece as it is; the offer stands on a second read; taking one writes it at
//        the piece's own rank and closes the offer, rarity, base, item Level and Store price kept; the next reroll costs the same; Keep changes
//        nothing but the offer; each press journals one row; a replayed key moves nothing and shows the same offer.
//   TR-2 EVERY REFUSAL MOVES NOTHING: quote_changed (its fresh quote), bad_quote, bad_idem, unknown_piece (another account's), signature,
//        no_trait, trait_gone, piece_escrowed, piece_worn (another hero's), no_offer, not_offered, reroll_day_cap, insufficient_gold, no_other_trait, not_open.
//   TR-3 THE POOL: every Trait slot's rerolls over many draws show only Traits of that slot, never the piece's own, never Long Draw off a bow.
//   TR-5 A VERY RARE: each Trait has its own price; the chosen one rerolls, in its place and at its rank, and the other stays; a paid press on
//        the other replaces the open offer; no offer holds the piece's other Trait or one that may not stand beside it (one key, a banned pair):
//        every pair of open Traits in every slot, against the roller's own veryRarePairs.
//   TR-4 BOTH PATHS: the leader wears a Rare whose Trait was rerolled: the read hands the taken Trait, the closed and the viewed hunt store
//        one world, and it differs from the same hunt with the Trait it had (the new Trait plays). A reroll mid-hunt is hunt_open, nothing moved.
//
// mutant-anchors: supabase/migrations/2031-flat-rerolls.sql
// ci-step: in-page-6 | The Trait reroll - paid, picked, kept, every refusal, both paths (1368, 2031)
// ci-run: node tests/trait-reroll-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/trait-reroll-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { rerollFee } from '../src/core/group-sinks.js';
import { REROLL } from '../src/data/group-sinks.js';
import { veryRarePairs } from '../src/core/trait-roll.js';
import { TRAITS, GEAR_STEPS } from '../src/data/gear-steps.js';

const MUSTER = 'muster_barrows';
const ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0);
const GEAR = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });
const STEEL = 'steel_platebody';
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const brief = (x) => String(JSON.stringify(x)).slice(0, 220);
async function asClient(db, uid, sql, params) {
  const was = await one(db, "select coalesce(current_setting('request.jwt.claim.sub', true), '')");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [was]); }
}
const quote = (db, uid, p, slot = 0) => asClient(db, uid, 'select public.hr_reroll_quote($1, $2::uuid)', [slot, p]);
const pay = (db, uid, p, fee, key = idem(), slot = 0, trait = null, times = null) => asClient(db, uid, 'select public.hr_trait_reroll($1, $2::uuid, $3::bigint, $4::uuid, $5, $6::int)', [slot, p, fee, key, trait, times]);
const pick = (db, uid, p, trait, key = idem()) => asClient(db, uid, 'select public.hr_reroll_pick(0, $1::uuid, $2, $3::uuid)', [p, trait, key]);
const wear = (db, uid, p) => asClient(db, uid, 'select public.hr_piece_wear(0, $1::uuid, null, $2::uuid)', [p, idem()]);
const ON = "update public.hr_flags set enabled = true where key in ('trait_pieces', 'trait_reroll', 'signatures')";

let kill = 0;
const plant = (db, uid, o = {}) => one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms, escrow)
    values ($1, 0, $2, $3, $4, $5, $6::jsonb, $7, $8, 600, 3, gen_random_uuid(), $9, $10, $11) returning id`,
  [uid, o.base || STEEL, o.slot || 'body', o.il ?? 40, o.rarity || 'rare', JSON.stringify(o.traits || [{ id: 'first_rank', rank: 2 }]), o.signature || null, MUSTER, ++kill, Date.now(), o.escrow || null]);
const pieceOf = async (db, id) => (await db.query(`select base, item_level, rarity, traits, hunt_id, depth, public.hr_piece_store_bid(rarity, item_level, (traits->0->>'rank')::int)::text as bid from public.trait_pieces p where id = $1`, [id])).rows[0];
const purse = async (db, uid) => Number(await one(db, 'select public.hr_purse_of($1)', [uid]));
const snapshot = async (db, uid) => JSON.stringify({ purse: await purse(db, uid), pieces: (await db.query('select id, base, traits, worn_slot from public.trait_pieces where user_id = $1 order by id', [uid])).rows,
  offers: (await db.query('select piece_id, times, from_trait, offer from public.trait_rerolls order by piece_id')).rows, ledger: Number(await one(db, 'select count(*) from public.player_ledger where user_id = $1', [uid])) });

async function heroes(db) {
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS, M = await H.loadEdge(H.ROOT), [a, b] = H.UIDS;
  await db.query('begin');
  for (const uid of [a, b]) await H.character(db, M, uid, { level: 60, gold: 50000000 });
  await db.query('commit');
  await db.query(ON);
  return { a, b };
}

async function played(boot) {
  const problems = [], { db } = await boot(), { a } = await heroes(db), p = await plant(db, a), p0 = await pieceOf(db, p);
  const fee = rerollFee({ itemLevel: 40, rank: 2 }, REROLL);
  const q = await quote(db, a, p);
  if (!q || q.ok !== true || q.why !== null || q.fee !== fee || q.offer !== null || q.shows !== REROLL.offers || q.trait !== 'first_rank') return ['TR-1 the quote reads ' + brief(q) + ', the core\'s fee ' + fee];
  const open = (await db.query("select t.trait_id from public.hr_piece_traits t where t.slot = 'body' and exists (select 1 from public.hr_piece_grounds g where g.hunt_id = t.source)")).rows.map((r) => r.trait_id);
  const g0 = await purse(db, a), key = idem(), r = await pay(db, a, p, fee, key);
  if (!r || r.ok !== true || !r.state || !r.reroll) return [...problems, 'TR-1 the paid press answered ' + brief(r)];
  const offer = r.reroll.offer;
  if (!Array.isArray(offer) || offer.length !== 2 || new Set(offer).size !== 2 || offer.includes('first_rank') || offer.some((x) => !open.includes(x))) problems.push('TR-1 the offer is ' + brief(offer));
  if (await purse(db, a) !== g0 - fee || JSON.stringify(await pieceOf(db, p)) !== JSON.stringify(p0)) problems.push('TR-1 the purse moved ' + (await purse(db, a) - g0) + ', the piece reads ' + brief(await pieceOf(db, p)));
  const s = await snapshot(db, a), again = await pay(db, a, p, fee, key), q2 = await quote(db, a, p);
  if (!again || again.replayed !== true || JSON.stringify(again.reroll.offer) !== JSON.stringify(offer) || await snapshot(db, a) !== s) problems.push('TR-1 a replayed key answered ' + brief(again && again.reroll));
  if (JSON.stringify(q2.offer) !== JSON.stringify(offer) || q2.fee !== fee || q2.times !== 1 || q2.day.done !== 1) problems.push('TR-1 a second read shows ' + brief(q2));
  /* a second screen still on the quote from before the paid press: the price is the same, so the count is what says it is old */
  const s1 = await snapshot(db, a), old = await pay(db, a, p, fee, idem(), 0, null, 0);
  if (!old || old.error !== 'quote_changed' || !old.quote || old.quote.times !== 1 || await snapshot(db, a) !== s1) problems.push('TR-1 a press from an old quote answered ' + brief(old && (old.error || old.reroll)));
  const t = await pick(db, a, p, offer[1]), p1 = await pieceOf(db, p);
  if (!t || t.ok !== true || t.reroll.offer !== null || t.reroll.trait !== offer[1]) problems.push('TR-1 the pick answered ' + brief(t && t.reroll) + ' ' + (t && t.error));
  if (JSON.stringify(p1) !== JSON.stringify({ ...p0, traits: [{ ...p0.traits[0], id: offer[1] }] })) problems.push('TR-1 the taken Trait wrote ' + brief(p1));
  if (!t || !t.pieces || !t.pieces.pieces.some((x) => x.id === p && x.traits[0].id === offer[1] && x.traits[0].rank === 2)) problems.push('TR-1 the pick\'s answer is not the envelope with the new Trait');
  const r3 = await pay(db, a, p, fee), k = await pick(db, a, p, null);
  if (!r3 || r3.ok !== true || r3.reroll.offer.includes(offer[1]) || !k || k.ok !== true || JSON.stringify(await pieceOf(db, p)) !== JSON.stringify(p1) || k.reroll.offer !== null || k.reroll.times !== 2 || k.reroll.fee !== fee) problems.push('TR-1 Keep answered ' + brief(k && k.reroll) + ' ' + (k && k.error));
  const led = (await db.query("select kind, gold::text as g, meta from public.player_ledger where user_id = $1 and (intent like 'trait_reroll:%' or intent like 'reroll_pick:%') order by id", [a])).rows;
  if (led.map((l) => l.kind + Number(l.g)).join() !== ['shop' + -fee, 'equip0', 'shop' + -fee, 'equip0'].join() || led[0].meta.from !== 'first_rank' || led[1].meta.to !== offer[1]) problems.push('TR-1 the journal holds ' + brief(led));
  /* TR-3 */
  const cells = (await db.query("select t.trait_id as id, t.slot from public.hr_piece_traits t where exists (select 1 from public.hr_piece_grounds g where g.hunt_id = t.source)")).rows;
  for (const { id, slot } of cells) {
    const base = slot === 'weapon' ? 'steel_sword' : STEEL, piece = await plant(db, a, { slot, base, traits: [{ id, rank: 1 }] });
    const pool = await one(db, 'select public.hr_reroll_pool(p, $2) from public.trait_pieces p where id = $1', [piece, id]);
    const want = cells.filter((c) => c.slot === slot && c.id !== id && !(slot === 'weapon' && Object.hasOwn(REROLL.only, c.id))).map((c) => c.id).sort();
    if (JSON.stringify(pool) !== JSON.stringify(want)) problems.push('TR-3 the pool of a ' + slot + ' with ' + id + ' is ' + brief(pool) + ', want ' + brief(want));
  }
  return problems;
}

async function veryRare(boot) {
  const problems = [], { db } = await boot(), { a } = await heroes(db);
  const cells = (await db.query("select t.trait_id as id, t.slot from public.hr_piece_traits t where exists (select 1 from public.hr_piece_grounds g where g.hunt_id = t.source)")).rows;
  const open = new Set(cells.map((c) => c.id)), pairs = (id) => veryRarePairs(TRAITS, GEAR_STEPS.veryRareBanned, TRAITS[id].source, TRAITS[id].slot, (g) => cells.some((c) => TRAITS[c.id].source === g))
    .filter((pr) => pr.includes(id)).map((pr) => (pr[0] === id ? pr[1] : pr[0])).filter((x) => open.has(x));
  const [kept, had] = ['first_rank', pairs('first_rank')[0]];
  const p = await plant(db, a, { il: 80, rarity: 'very_rare', traits: [{ id: kept, rank: 3 }, { id: had, rank: 2 }] }), p0 = await pieceOf(db, p);
  const f1 = rerollFee({ itemLevel: 80, rank: 3 }, REROLL), f2 = rerollFee({ itemLevel: 80, rank: 2 }, REROLL), q = await quote(db, a, p), g0 = await purse(db, a);
  if (!q || q.ok !== true || q.why !== null || JSON.stringify(q.traits.map((x) => [x.trait, x.rank, x.fee, x.shows])) !== JSON.stringify([[kept, 3, f1, 2], [had, 2, f2, 2]])) return ['TR-5 a Very Rare\'s quote reads ' + brief(q)];
  const r = await pay(db, a, p, f2, idem(), 0, had);
  if (!r || r.ok !== true || r.reroll.offer_for !== had || r.reroll.fee !== f2 || r.reroll.offer.some((x) => !pairs(kept).includes(x) || x === had)) return ['TR-5 the paid press on the second Trait answered ' + brief(r && r.reroll) + ' ' + (r && r.error)];
  const before = await snapshot(db, a), wrong = await pay(db, a, p, f2, idem(), 0, kept);
  if (!wrong || wrong.error !== 'quote_changed' || await snapshot(db, a) !== before) problems.push('TR-5 the first Trait at the second one\'s price answered ' + brief(wrong));
  const over = await pay(db, a, p, f1, idem(), 0, kept);
  if (!over || over.ok !== true || over.reroll.offer_for !== kept) problems.push('TR-5 a press on the other Trait left the open offer: ' + brief(over && over.reroll));
  /* a press that names no Trait takes the one the quote is for, never the first */
  await pay(db, a, p, f2, idem(), 0, had);
  const same = await plant(db, a, { il: 80, rarity: 'very_rare', traits: [{ id: kept, rank: 2 }, { id: had, rank: 2 }] });
  await pay(db, a, same, f2, idem(), 0, had);
  const bare4 = await pay(db, a, same, f2);
  if (!bare4 || bare4.ok !== true || bare4.reroll.offer_for !== had) problems.push('TR-5 a press that names no Trait rerolled ' + brief(bare4 && bare4.reroll));
  const back = await pay(db, a, p, f2, idem(), 0, had), took = back.reroll.offer[0], t = await pick(db, a, p, took), p1 = await pieceOf(db, p);
  if (!t || t.ok !== true || JSON.stringify(p1) !== JSON.stringify({ ...p0, traits: [p0.traits[0], { ...p0.traits[1], id: took }] })) problems.push('TR-5 the taken Trait wrote ' + brief(p1));
  if (await purse(db, a) !== g0 - f2 * 5 - f1) problems.push('TR-5 the purse moved ' + (await purse(db, a) - g0));
  /* the pool of either Trait is the roller's partners of the one that stays, less the bow's and the healer's on this sword */
  for (const id of cells.map((c) => c.id)) {
    const slot = TRAITS[id].slot, ok = pairs(id);
    for (const other of ok) {
      const row = { slot, base: slot === 'weapon' ? 'steel_sword' : STEEL, traits: [{ id, rank: 1 }, { id: other, rank: 1 }] };
      const pool = await one(db, "select public.hr_reroll_pool(jsonb_populate_record(p, $2::jsonb), $3) from public.trait_pieces p where id = $1", [p, JSON.stringify(row), other]);
      const want = ok.filter((x) => x !== other && !(slot === 'weapon' && Object.hasOwn(REROLL.only, x))).sort();
      if (JSON.stringify(pool) !== JSON.stringify(want)) { problems.push('TR-5 beside ' + id + ', ' + other + ' may become ' + brief(pool) + ', the roller allows ' + brief(want)); break; }
    }
  }
  return problems;
}

async function refusals(boot) {
  const problems = [], { db } = await boot(), { a, b } = await heroes(db), p = await plant(db, a);
  const listed = await plant(db, a, { escrow: 'market' }), theirs = await plant(db, b), bare = await plant(db, a, { traits: [] }).catch(() => null);
  const sig = await plant(db, a, { rarity: 'signature', traits: [], signature: await one(db, 'select signature_id from public.hr_piece_signatures limit 1') });
  const worn = await plant(db, a);
  await db.query("update public.trait_pieces set worn_slot = 1, worn_equip_slot = 'body', worn_at = now() where id = $1", [worn]);
  const fee = (await quote(db, a, p)).fee;
  /* one reroll of another piece today, so a day of one is spent */
  const spent = await plant(db, a), first = await pay(db, a, spent, fee);
  if (!first || first.ok !== true) return ['TR-2 CONTROL: a first reroll refused ' + brief(first)];
  const under = async (sql, undo, press) => { await db.query(sql); try { return await press(); } finally { await db.query(undo); } };
  const cases = [
    ['quote_changed', () => pay(db, a, p, fee + 1), (r) => r.quote && r.quote.fee === fee],
    ['bad_quote', () => pay(db, a, p, -1)],
    ['bad_idem', () => pay(db, a, p, fee, null)],
    ['unknown_piece', () => pay(db, a, theirs, fee)],
    ['signature', () => pay(db, a, sig, fee)],
    ...(bare ? [['no_trait', () => pay(db, a, bare, fee)]] : []),   // the table itself refuses a Rare with none
    ['trait_gone', () => pay(db, a, p, fee, idem(), 0, 'numbed')],
    ['trait_gone', () => pay(db, a, p, fee, idem(), 0, 'Not A Trait')],
    ['piece_escrowed', () => pay(db, a, listed, fee)],
    ['piece_worn', () => pay(db, a, worn, fee)],
    ['no_offer', () => pick(db, a, p, 'first_rank')],
    ['not_open', () => under("update public.hr_flags set enabled = false where key = 'trait_reroll'", "update public.hr_flags set enabled = true where key = 'trait_reroll'", () => pay(db, a, p, fee))],
    ['reroll_day_cap', () => under('update public.hr_reroll_rules set day_max = 1', 'update public.hr_reroll_rules set day_max = ' + REROLL.dayMax, () => pay(db, a, p, fee))],
    ['no_other_trait', () => under("update public.hr_piece_traits set slot = 'cape' where slot = 'body'", "update public.hr_piece_traits set slot = 'body' where slot = 'cape' and trait_id = any (select trait_id from body_traits)", () => pay(db, a, p, fee))],
    ['insufficient_gold', () => under('update public.account_wallet set gold = ' + (fee - 1), 'update public.account_wallet set gold = ' + (50000000 - fee), () => pay(db, a, p, fee)), (r) => r.quote && r.quote.fee === fee && !r.quote.offer],
  ];
  await db.query("create temp table body_traits as select trait_id from public.hr_piece_traits where slot = 'body'");
  for (const [want, press, more] of cases) {
    const before = await snapshot(db, a);
    let r;
    try { r = await press(); } catch (e) { problems.push('TR-2 want ' + want + ', the press threw: ' + String(e && e.message).slice(0, 160)); continue; }
    if (!r || r.error !== want || (more && !more(r))) problems.push('TR-2 want ' + want + ', got ' + brief(r));
    if (await snapshot(db, a) !== before) problems.push('TR-2 a refused ' + want + ' moved something');
  }
  /* a sealed Rare names its Traits to nobody, and takes no gold */
  const sealed = await plant(db, a);
  await db.query('update public.trait_pieces set unopened = true where id = $1', [sealed]);
  const g = await purse(db, a), sq = await quote(db, a, sealed), sp = await pay(db, a, sealed, fee);
  if (!sq || sq.error !== 'piece_sealed' || /first_rank/.test(JSON.stringify(sq)) || !sp || sp.error !== 'piece_sealed' || await purse(db, a) !== g) problems.push('TR-2 a sealed Rare answered ' + brief(sq) + ' ' + brief(sp && sp.error));
  const r = await pay(db, a, p, fee), before = await snapshot(db, a), n = await pick(db, a, p, 'first_rank');
  if (!r || r.ok !== true || !n || n.error !== 'not_offered' || await snapshot(db, a) !== before) problems.push('TR-2 want not_offered, got ' + brief(n));
  /* offered, then taken out of the slot by a later catalogue */
  const gone = r.reroll.offer[0], l = await under("update public.hr_piece_traits set slot = 'cape' where trait_id = '" + gone + "'", "update public.hr_piece_traits set slot = 'body' where trait_id = '" + gone + "'", () => pick(db, a, p, gone));
  if (!l || l.error !== 'not_offered') problems.push('TR-2 a Trait that left the slot was taken: ' + brief(l && (l.error || l.reroll)));
  return problems;
}

/* TR-4: the leader's worn body, its Trait rerolled (or not) in town, then the hunt */
async function hunt(boot, which, reroll) {
  const { db } = await boot();
  let worn = null, took = 'first_rank';
  const run = await prepare({ heroes: 4, windows: 4, hunt: MUSTER, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: GEAR, beforeEnter: async (x) => {
    await db.query(ON);
    await db.query('update public.account_wallet set gold = 50000000');
    for (const uid of x.uids) await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, 20) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, MUSTER]);
    const u = x.uids[0];
    worn = await plant(db, u, { traits: [{ id: 'first_rank', rank: 3 }] });
    const w = await wear(db, u, worn);
    if (!w || w.ok !== true) throw new Error('HARNESS: the wear refused ' + brief(w));
    if (!reroll) return;
    /* the draw is the server's own dice, so the offer is pinned for the two doors to wear one Trait */
    const r = await pay(db, u, worn, (await quote(db, u, worn)).fee);
    if (!r || r.ok !== true) throw new Error('HARNESS: the reroll refused ' + brief(r));
    took = await one(db, 'select min(x) from public.trait_pieces p, unnest(public.hr_reroll_pool(p, $2)) x where p.id = $1', [worn, 'first_rank']);
    await db.query('update public.trait_rerolls set offer = array[$2] where piece_id = $1', [worn, took]);
    const t = await pick(db, u, worn, took);
    if (!t || t.ok !== true) throw new Error('HARNESS: the pick refused ' + brief(t));
  } });
  await run.warm();
  const worlds = [];
  for (let w = 2; w <= 5; w++) { await run.step(w); worlds.push(await one(db, 'select world::text from public.hunt_instances where hunt_id = $1', [MUSTER])); }
  return { db, user: run.users[0], worn, took, worlds: worlds.join('|'), world: worlds[3], refusals: Number(await one(db, 'select refusals from public.hunt_instances where hunt_id = $1', [MUSTER])) };
}

async function plays(boot) {
  const problems = [];
  const viewed = await hunt(boot, 'viewed', true); await closeReplays();
  const had = await hunt(boot, 'fire', false); await closeReplays();
  const closed = await hunt(boot, 'fire', true);
  if (viewed.refusals || closed.refusals || had.refusals) problems.push('TR-4 window(s) refused: ' + [viewed.refusals, closed.refusals, had.refusals]);
  if (closed.world !== viewed.world) problems.push('TR-4 the two doors stored different worlds');
  if (closed.worlds === had.worlds) problems.push('TR-4 the taken Trait changed nothing: every window stored the old Trait\'s world');
  const read = await one(closed.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [closed.user]);
  const m = read && read.members && read.members.find((x) => x.user === closed.user);
  if (!m || JSON.stringify(m.worn_traits) !== JSON.stringify([{ id: closed.took, rank: 3 }])) problems.push('TR-4 the read hands the wearer ' + brief(m && m.worn_traits) + ', want ' + closed.took);
  const before = await snapshot(closed.db, closed.user), r = await pay(closed.db, closed.user, closed.worn, 1);
  if (!r || r.error !== 'hunt_open' || await snapshot(closed.db, closed.user) !== before) problems.push('TR-4 a reroll mid-hunt answered ' + brief(r));
  return problems;
}

const PAY = 'public.hr_trait_reroll(integer,uuid,bigint,uuid,text,integer)', PICK = 'public.hr_reroll_pick(integer,uuid,text,uuid)', RULE = 'public.hr_reroll_refusal(trait_pieces,integer)', POOL = 'public.hr_reroll_pool(trait_pieces,text)';
const MUTANTS = [
  { name: 'the fee is never compared', fn: PAY, find: 'if v_fee is distinct from p_fee or', repl: 'if', want: /^TR-2 want quote_changed/, test: refusals },
  { name: 'the day fuse is cut', fn: PAY, find: "if (v_q->'day'->>'max') is null or", repl: 'if false and', want: /^TR-2 want reroll_day_cap/, test: refusals },
  { name: 'a Trait never offered is taken', fn: PICK, find: 'p_trait = any (v_o.offer) and p_trait = any (public.hr_reroll_pool(v_p, v_own))', repl: 'true', want: /^TR-2 want not_offered/, test: refusals },
  { name: 'an offered Trait that no longer drops is taken', fn: PICK, find: ' and p_trait = any (public.hr_reroll_pool(v_p, v_own))', repl: '', want: /^TR-2 a Trait that left/, test: refusals },
  { name: 'another hero\'s worn piece', fn: RULE, find: 'if p_piece.worn_slot is not null and p_piece.worn_slot is distinct from p_slot then', repl: 'if false then', want: /^TR-2 want piece_worn/, test: refusals },
  { name: 'a listed piece', fn: RULE, find: 'if p_piece.escrow is not null then', repl: 'if false then', want: /^TR-2 want piece_escrowed/, test: refusals },
  { name: 'an old quote pays again', fn: PAY, find: 'and p_times is not null then', repl: 'and false then', want: /^TR-1 a press from an old/, test: played },
  { name: 'a sealed piece is read', fn: 'public.hr_reroll_quote_of(uuid,integer,uuid)', find: 'if v_p.unopened then', repl: 'if false then', want: /^TR-2 a sealed/, test: refusals },
  { name: 'the count stands still', fn: PAY, find: 'times = o.times + 1', repl: 'times = o.times', want: /^TR-1/, test: played },
  { name: 'the first Trait rerolls whichever is named', fn: PAY, find: "coalesce(p_trait, v_q->>'trait')", repl: "(v_p.traits->0->>'id')", want: /^TR-5/, test: veryRare },
  { name: 'the pick moves both Traits', fn: PICK, find: "when x.v->>'id' = v_own then", repl: 'when true then', want: /^TR-5 the taken/, test: veryRare },
  { name: 'a pair the roller refuses', fn: POOL, find: 'k.key = t.key or', repl: 'false or', want: /^TR-5/, test: veryRare },
  { name: 'a banned pair', fn: POOL, find: 'r.very_rare_banned && array', repl: "'{}'::text[] && array", want: /^TR-5/, test: veryRare },
  { name: 'the rank moves with the Trait', fn: PICK, find: "jsonb_build_object('id', p_trait)", repl: "jsonb_build_object('id', p_trait, 'rank', 3)", want: /^TR-1 the taken Trait/, test: played },
  { name: 'the offer outlives its pick', fn: PICK, find: 'update public.trait_rerolls set offer = null, from_trait = null, at = now() where piece_id = v_p.id and user_id = v_uid;', repl: 'update public.trait_rerolls set at = now() where piece_id = v_p.id;', want: /^TR-1 Keep/, test: played },
  { name: 'a bow\'s Trait on a sword', fn: POOL, find: 'not exists (select 1 from public.hr_reroll_only o where o.trait_id = t.trait_id)', repl: 'true', want: /^TR-3/, test: played },
  { name: 'a reroll mid-hunt', fn: PAY, find: 'v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);', repl: 'v_r := null;', want: /^TR-4 a reroll mid-hunt/, test: plays },
  { name: 'the taken Trait is never written', fn: PICK, find: 'if p_trait is not null then', repl: 'if false then', want: /^TR-4 the (read|taken)/, test: plays },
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
        await b.db.exec(def.replace(m.find, () => m.repl));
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
    console.log(escaped ? 'trait-reroll-db --mutate: ' + escaped + ' ESCAPED' : 'trait-reroll-db --mutate: ' + list.length + '/' + list.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = [], only = arg('--case=');
  for (const c of [played, veryRare, refusals, plays]) { if (only && only !== c.name) continue; problems.push(...await c(() => bootReplay())); await closeReplays(); }
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'trait-reroll-db: ' + problems.length + ' FAILED' : 'trait-reroll-db: green (paid, taken, kept, every refusal moves nothing, the pool, the taken Trait plays on both paths)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
