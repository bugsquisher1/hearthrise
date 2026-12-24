#!/usr/bin/env node
// tests/break-down.mjs — A FREE RARE BREAKS DOWN INTO PARTS OF ITS TRAIT'S HOME GROUND, ONCE (1408-break-down.sql, src/core/break-down.js; lane/hunt-drops,
// 2026-12-20; docs/design/redesign/13-security-list.md S-138).
//
//   node tests/break-down.mjs            the guard
//   node tests/break-down.mjs --mutate   the proof: each planted defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite), every press as the client role.
//   BD-1 ONE RULE: for every Trait in the catalogue at ranks 1 to 3, and a piece of two Traits, the server's parts (hr_piece_break_parts) are the core's
//        (breakParts), which the screen says before the press; a home with several parts gives each of them to some piece.
//   BD-2 NEVER A RICHER SALE: the store's bids on the parts sum to under its bid on the piece, for every Trait at every rank, at the lowest item Level
//        a piece can have: breaking cannot walk round the day fuse on piece sales.
//   BD-3 THE PRESS: a free Rare goes and its parts are in the bag, no gold moves, the answer is the envelope without it; the same key again moves
//        nothing; a new key finds no piece.
//   BD-4 REFUSED AND KEPT: a Signature, a worn piece, a listed one, another account's, a hero out hunting, the switch off.
//   BD-5 THE ROW (doll.js breakWords): the first words are Break down, asked it names the parts, off in a hunt with why, and a Signature has no press.
//   BD-6 WHAT DROPS BREAKS DOWN (S-225 C-1): for every Trait and every pair of Traits an open ground can roll, each part its homes pay is an item
//        the server knows. A purple with a closed ground's Trait answered unknown_item for good.
//   BD-7 A FOUND PIECE OUTLIVES ITS TRAIT'S MOVE (S-240): a cape or jewel Trait lent to an open ground (traits.js `movesTo`) goes home when its own ground opens. Each
//        one's piece, found before, is then still worn, still gives its Trait, and still breaks down, into parts of the new home.
//
// mutant-anchors: supabase/migrations/1408-break-down.sql src/core/break-down.js src/shell/windows/inventory/doll.js
// ci-step: in-page-6 | Break down - a free Rare becomes its home ground's parts, once, never worth more than its sale (1408)
// ci-run: node tests/break-down.mjs
// ci-run: node tools/mutant-gate.mjs node tests/break-down.mjs --mutate
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { judge } from './_mutant-verdict.mjs';
import { bootReplay, closeReplays, ROOT } from './schema-replay.mjs';
import { breakParts } from '../src/core/break-down.js';
import { carryPartsOfGround } from '../src/data/carry-parts.js';
import { TRAITS } from '../src/data/traits.js';
import { pieceStoreBid } from '../src/core/piece-value.js';
import { GEAR_STEPS } from '../src/data/gear-steps.js';
import { OPEN_GROUNDS } from '../src/data/hunt-grounds.js';
import { rollableCells, veryRarePairs } from '../src/core/trait-roll.js';
import { DANGER_GROUNDS } from '../src/data/danger.js';
import { TRAIT_LADDER } from '../src/data/slot-ladders.js';

const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
async function asClient(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
const press = (db, uid, piece, key = idem(), slot = 0) => asClient(db, uid, 'select public.hr_piece_break($1, $2::uuid, $3::uuid)', [slot, piece, key]);
const bagOf = async (db, uid, item) => Number(await one(db, 'select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)', [uid, item]));
const objOf = (parts) => Object.fromEntries((parts || []).map((x) => [x.id, x.qty]));
const same = (a, b) => JSON.stringify(Object.entries(a || {}).sort()) === JSON.stringify(Object.entries(b || {}).sort());

let kill = 0;
async function plant(db, uid, o) {
  return one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
                  values ($1, 0, 'steel_platebody', 'body', 60, $2, $3::jsonb, $4, 'muster_barrows', 600, 3, gen_random_uuid(), $5, $6) returning id`,
    [uid, o.rarity || 'rare', JSON.stringify(o.traits), o.signature || null, ++kill, kill]);
}

async function guard({ mutate, words } = {}) {
  const out = [];
  const { db } = await bootReplay();
  if (mutate) {
    const def = (await one(db, 'select pg_get_functiondef($1::regprocedure)', [mutate.fn])).replace(/\r/g, '');
    if (!def.includes(mutate.find)) throw new Error('HARNESS: ' + mutate.fn + ' has no ' + JSON.stringify(mutate.find.slice(0, 60)));
    await db.exec(def.replace(mutate.find, () => mutate.repl));
  }
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const [a, b] = H.UIDS;
  await db.query('begin');
  for (const uid of [a, b]) await H.character(db, M, uid, { level: 60, inv: {}, gold: 1000 });
  await db.query('commit');
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'piece_break')");

  /* BD-1 and BD-2, on rows that are never stored */
  const partsSql = `select public.hr_piece_break_parts(jsonb_populate_record(null::public.trait_pieces, $1::jsonb))`;
  const ids = Object.keys(TRAITS), seen = new Map(), low = {};
  const bids = new Map((await db.query('select item_id, unit from public.hr_hunt_vendor_value')).rows.map((r) => [r.item_id, Number(r.unit)]));
  let k = 0, priced = 0;
  const check = async (traits) => {
    const id = '11111111-1111-4111-8111-' + (++k * 7919).toString(16).padStart(12, '0');
    const js = objOf(words.breakParts({ id, traits })), sql = await one(db, partsSql, [JSON.stringify({ id, traits })]);
    if (!Object.keys(js).length || !same(js, sql)) out.push('BD-1 ' + JSON.stringify(traits) + ' breaks into ' + JSON.stringify(js) + ' on the screen, ' + JSON.stringify(sql) + ' on the server');
    return js;
  };
  for (const id of ids) {
    for (const rank of [1, 2, 3]) {
      const js = await check([{ id, rank }]), home = TRAITS[id].source;
      seen.set(home, new Set([...(seen.get(home) || []), ...Object.keys(js)]));
      const worth = Object.keys(js).reduce((n, it) => n + (bids.get(it) || 0) * js[it], 0), sale = pieceStoreBid({ rarity: 'rare', il: 1, traits: [{ id, rank }] });
      if (worth > 0) priced++;
      if (!(worth < sale)) low[id] = worth + ' of ' + sale;
    }
  }
  /* BD-6 */
  const known = new Set((await db.query('select item_id from public.hr_items')).rows.map((r) => r.item_id)), lost = new Map();
  let rolled = 0;
  for (const [gid, ground] of Object.entries(OPEN_GROUNDS)) {
    for (const [slot, cell] of Object.entries(rollableCells(ground))) {
      const pairs = words.pairsOf(gid, slot);
      rolled += pairs.length;
      for (const id of [...cell, ...pairs.flat()]) for (const part of carryPartsOfGround(TRAITS[id].source)) if (!known.has(part)) lost.set(id, gid + ' ' + slot + ': ' + part);
    }
  }
  if (lost.size) out.push('BD-6 a piece that drops cannot be broken down: ' + [...lost].map(([id, at]) => id + ' (' + at + ')').join(', ').slice(0, 400));
  if (rolled < 100) out.push('BD-6 CONTROL: only ' + rolled + ' pairs read');
  const pair = ids.slice(0, 2);
  await check(pair.map((id, i) => ({ id, rank: i + 1 })));
  for (const [home, got] of seen) {
    const all = carryPartsOfGround(home);
    if (got.size < Math.min(2, all.length)) out.push('BD-1 every piece of ' + home + ' breaks into ' + [...got] + ', of ' + all);
  }
  if (Object.keys(low).length) out.push('BD-2 the parts sell for as much as the piece: ' + JSON.stringify(low).slice(0, 300));
  if (priced < ids.length) out.push('BD-2 CONTROL: the store bids on the parts of only ' + priced + ' of ' + ids.length * 3 + ' breaks, so the sum proves nothing');

  /* BD-3 */
  const T = [{ id: 'first_rank', rank: 2 }];
  const p = await plant(db, a, { traits: T }), want = objOf(breakParts({ id: p, traits: T })), item = Object.keys(want)[0], key = idem();
  const g0 = Number(await one(db, 'select public.hr_purse_of($1)', [a])), n0 = await bagOf(db, a, item);
  const r = await press(db, a, p, key);
  if (!r || r.ok !== true || !same(r.broke, want)) out.push('BD-3 the press answered ' + JSON.stringify(r).slice(0, 240) + ', want ' + JSON.stringify(want));
  const gone = async () => !(await one(db, 'select exists (select 1 from public.trait_pieces where id = $1)', [p]));
  if (!(await gone())) out.push('BD-3 the piece is still held');
  if (r && r.ok && (!r.pieces || (r.pieces.pieces || []).some((x) => x.id === p))) out.push('BD-3 the answer is no envelope, or still lists the piece');
  const landed = async (label, n) => { const h = await bagOf(db, a, item); if (h !== n) out.push('BD-3 ' + label + ': ' + h + ' ' + item + ' in the bag, want ' + n); };
  await landed('after the press', n0 + want[item]);
  const again = await press(db, a, p, key);
  if (!again || again.replayed !== true) out.push('BD-3 the same key answered ' + JSON.stringify(again).slice(0, 160));
  const twice = await press(db, a, p);
  if (!twice || twice.error !== 'unknown_piece') out.push('BD-3 a second break answered ' + JSON.stringify(twice).slice(0, 160));
  await landed('after the replay', n0 + want[item]);
  if (Number(await one(db, 'select public.hr_purse_of($1)', [a])) !== g0) out.push('BD-3 gold moved');

  /* BD-4: each refusal, and the piece is still there */
  const refused = async (label, code, piece, uid = a) => {
    const x = await press(db, uid, piece);
    if (!x || x.error !== code) out.push('BD-4 ' + label + ' answered ' + JSON.stringify(x).slice(0, 160) + ', want ' + code);
    if (!(await one(db, 'select exists (select 1 from public.trait_pieces where id = $1)', [piece]))) out.push('BD-4 ' + label + ' lost the piece');
  };
  const q = await plant(db, a, { traits: T });
  await refused('another account\'s piece', 'unknown_piece', q, b);
  await db.query("update public.trait_pieces set worn_slot = 0, worn_equip_slot = 'body', worn_at = now() where id = $1", [q]);
  await refused('a worn piece', 'piece_worn', q);
  await db.query("update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null, escrow = 'market' where id = $1", [q]);
  await refused('a listed piece', 'piece_escrowed', q);
  await db.query('update public.trait_pieces set escrow = null where id = $1', [q]);
  const sig = await one(db, 'select min(signature_id) from public.hr_piece_signatures');
  await refused('a Signature', 'signature', await plant(db, a, { traits: [], rarity: 'signature', signature: sig }));
  await db.query("update public.hr_flags set enabled = false where key = 'piece_break'");
  await refused('the switch off', 'not_open', q);
  await db.query("update public.hr_flags set enabled = true where key = 'piece_break'");
  const src = await one(db, "select prosrc from pg_proc where oid = 'public.hr_piece_break(integer,uuid,uuid)'::regprocedure");
  if (!/v_r := public\.hr_hunt_open_refusal\(c_verb, v_uid, p_slot\);\s+if v_r is not null then return v_r; end if;/.test(src)) out.push('BD-4 a hero out hunting is not refused');
  const last = await press(db, a, q);
  if (!last || last.ok !== true) out.push('BD-4 CONTROL: the freed piece would not break: ' + JSON.stringify(last).slice(0, 160));

  /* BD-7: the new home stands for the one not open yet, whose parts the server does not know before its own files */
  const lent = ids.filter((id) => TRAITS[id].movesTo && Object.hasOwn(TRAIT_LADDER, TRAITS[id].slot)), NEW_HOME = 'lime_kilns';
  /* once every lent one is home, one cape or jewel Trait stands for the next to move */
  if (!lent.length) lent.push(...ids.filter((id) => Object.hasOwn(TRAIT_LADDER, TRAITS[id].slot) && Object.hasOwn(DANGER_GROUNDS, TRAITS[id].source) && TRAITS[id].source !== NEW_HOME).slice(0, 1));
  if (!lent.length) out.push('BD-7 CONTROL: no cape or jewel Trait to move, so nothing is read');
  for (const id of lent) {
    const { slot, source } = TRAITS[id], base = await one(db, 'select min(item_id) from public.hr_piece_bases where hunt_id = $1 and slot = $2', [source, slot]), T7 = [{ id, rank: 1 }];
    const pid = await one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
                                values ($1, 0, $2, $3, $4, 'rare', $5::jsonb, $6, 0, 1, gen_random_uuid(), $7, $8) returning id`, [a, base, slot, DANGER_GROUNDS[source].gearLevel, JSON.stringify(T7), source, ++kill, kill]);
    await db.query('update public.hr_piece_traits set source = $2 where trait_id = $1', [id, NEW_HOME]);
    await db.query('delete from public.hr_rate_counters where user_id = $1', [a]);
    const wore = await asClient(db, a, 'select public.hr_piece_wear(0, $1::uuid, null, $2::uuid)', [pid, idem()]);
    const has = await one(db, 'select public.hr_worn_traits_of($1, 0)', [a]);
    if (!wore || wore.ok !== true || !(has || []).some((t) => t.id === id && t.rank === 1)) out.push('BD-7 ' + id + ' found at ' + source + ' and moved home: the wear answered ' + JSON.stringify(wore).slice(0, 120) + ', the hero has ' + JSON.stringify(has));
    await db.query("delete from public.player_equipment where user_id = $1 and item_id = $2", [a, base]);
    await db.query('update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = $1', [pid]);
    const parts = new Set(carryPartsOfGround(NEW_HOME)), b7 = await press(db, a, pid);
    if (!b7 || b7.ok !== true || !Object.keys(b7.broke || {}).length || !Object.keys(b7.broke).every((x) => parts.has(x))) out.push('BD-7 ' + id + ' moved home breaks into ' + JSON.stringify(b7 && (b7.broke || b7.error)));
    await db.query('update public.hr_piece_traits set source = $2 where trait_id = $1', [id, source]);
  }

  /* BD-5 */
  const row = { id: '11111111-1111-4111-8111-000000000001', rarity: 'rare', traits: T };
  const w = words.breakWords;
  if (w(row, false, null).text !== 'Break Down' || !/^The shop pays .+ gp\. Break it down for 4 [A-Z].* instead\?$/.test(w({ ...row, sell: 6465 }, true, null).text) || !/^This suits Sol\. Break it down for 4 [A-Z]/.test(w(row, true, null, 'Sol').text)) out.push('BD-5 the press reads ' + JSON.stringify([w(row, false, null), w(row, true, null)]));
  if (w(row, true, 'Out hunting').off !== 'Out hunting') out.push('BD-5 the press stays on in a hunt');
  if (w({ ...row, rarity: 'signature' }, false, null) !== null) out.push('BD-5 a Signature offers Break down');
  return out;
}

const BREAK = 'public.hr_piece_break(integer,uuid,uuid)';
const PARTS = 'public.hr_piece_break_parts(public.trait_pieces)';
const WORN = 'public.hr_worn_traits_of(uuid,integer)';
const MUTANTS = [
  ['BD-1', 'the server picks by the id\'s first bits', { sql: { fn: PARTS, find: "right(replace(p_piece.id::text, '-', ''), 6)", repl: "left(replace(p_piece.id::text, '-', ''), 6)" } }],
  ['BD-1', 'every piece breaks into its ground\'s first part', { words: (w) => ({ ...w, breakParts: (p) => breakParts({ ...p, id: '00000000-0000-0000-0000-000000000000' }) }) }],
  ['BD-2', 'a break gives a hundred times the parts', { sql: { fn: PARTS, find: ', 0) + g.need)', repl: ', 0) + g.need * 100)' }, words: (w) => ({ ...w, breakParts: (p) => (breakParts(p) || []).map((x) => ({ ...x, qty: x.qty * 100 })) }) }],
  ['BD-3', 'a break keeps the piece', { sql: { fn: BREAK, find: 'delete from public.trait_pieces where id = v_p.id;', repl: 'perform 1;' } }],
  ['BD-4', 'a worn piece breaks', { sql: { fn: BREAK, find: 'v_r := public.hr_carry_piece_refusal(v_p);', repl: 'v_r := null;' } }],
  ['BD-4', 'another account\'s piece breaks', { sql: { fn: BREAK, find: 'where id = p_piece and user_id = v_uid for update', repl: 'where id = p_piece for update' } }],
  ['BD-4', 'a hunting hero breaks pieces into its bag', { sql: { fn: BREAK, find: 'v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);', repl: 'v_r := null;' } }],
  ['BD-6', 'a second Trait from a closed ground', { words: (w) => ({ ...w, pairsOf: (gid, slot) => veryRarePairs(TRAITS, GEAR_STEPS.veryRareBanned, gid, slot, () => true) }) }],
  ['BD-7', 'a piece gives its Trait only at the ground it was found on', { sql: { fn: WORN, find: 'where p.user_id = p_user and p.worn_slot = p_slot and p.escrow is null', repl: "where p.user_id = p_user and p.worn_slot = p_slot and p.escrow is null and exists (select 1 from public.hr_piece_traits h where h.trait_id = t.value->>'id' and h.source = p.hunt_id)" } }],
  ['BD-5', 'the ask never names the parts', { words: (w) => ({ ...w, breakWords: (p, asking, away, name) => w.breakWords(p, false, away, name) }) }],
];

if (isMain(import.meta.url)) {
  const { breakWords } = await import(pathToFileURL(join(ROOT, 'src/shell/windows/inventory/doll.js')).href);
  const words = { breakParts, breakWords, pairsOf: (gid, slot) => veryRarePairs(TRAITS, GEAR_STEPS.veryRareBanned, gid, slot) };
  let bad = 0;
  if (!process.argv.includes('--mutate')) {
    const out = await guard({ words });
    for (const x of out) console.error('  ✗ ' + x);
    bad = out.length;
    if (!bad) console.log('break-down: ' + Object.keys(TRAITS).length * 3 + ' breaks say what the server gives, under the sale, once, and every refusal keeps the piece; every pair an open ground rolls breaks down');
  } else {
    for (const [code, what, m] of MUTANTS) {
      const v = await judge(() => guard({ words: m.words ? m.words(words) : words, mutate: m.sql }));
      await closeReplays();
      if (!(v.kind === 'caught' && v.rule === code)) { bad++; console.error('  ✗ NOT CAUGHT: ' + code + ' ' + what + ' → ' + (v.kind === 'caught' ? 'by ' + v.rule : v.kind === 'harness' ? v.why : 'escaped')); }
    }
    if (!bad) console.log('break-down --mutate: ' + MUTANTS.length + ' of ' + MUTANTS.length + ' caught');
  }
  await closeReplays();
  process.exit(bad ? 1 : 0);
}
