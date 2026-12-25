#!/usr/bin/env node
// tests/trait-pieces-db.mjs — THE TRAIT PIECE IS THE SERVER'S: WHAT A HERO WEARS, WHAT ITS KILLS ROLL, BOTH PATHS (1071-trait-pieces.sql,
// lane/t1-traits-drop, backend-architect, 2026-11-26; 20-v030-the-roads.md T1, CLAUDE.md §1, §4 both paths, §6).
//
//   node tests/trait-pieces-db.mjs            the guard
//   node tests/trait-pieces-db.mjs --mutate   the proof: each planted SQL or edge defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite), the shipped world tick (browser closed, the `fire` door) and the viewed hello (hunt viewed,
// the `viewed` door) through tools/settle-cost.mjs, the real engine, a Level 60 four of steel on Muster Barrows on Steady (danger-db's).
//   TP-1 DARK: with the switches turned off (as a later file could set them) the read hands no worn piece, no pity and no roll, the edge
//        proposes no `traits`, and a settled hunt writes no piece, no pity and no Trait journal row; a commit that carries `traits` anyway is
//        refused traits_dark.
//   TP-2 THE ROLL AS SHIPPED, BOTH PATHS (lane/traits-live): the chain's OWN switches, untouched (1136-arm-traits.sql lights trait_drops and
//        trait_pieces, 1158-arm-signatures.sql lights signatures: red if any is off at the chain's end), on an edge whose Rare and Very Rare
//        hours are planted short (the server cannot re-prove an hour, so the guard plants the rate and proves the bounds): both rarities
//        land (12-targets 8.14), a Very Rare with two Traits, and no other; the closed and the viewed hunt from one anchor store the SAME pieces for the
//        same seats (base, Traits, step, depth, the kill, its instant) and the same pity; every piece is a Muster cell's at rank I (its
//        entry Level opens rank I only), its base a Muster piece of its slot at item Level 60, its depth the server's reading of its step,
//        its session the hero's, its base the kind its finder wears in that slot where Muster drops one (the designer's base rule,
//        12-targets 8.6: the four wear a steel sword, plate and a shield, so they find a Mithril Sword, mithril plate and the Mithril-Faced
//        Shield); one `trait` journal row a piece; more than one hero found (personal loot); the read hands each hero the
//        pity the server holds; the viewer's answers name every piece its kills made (the drop moment); the `pieces` section lists them
//        with their session (the return card's line). THE DROP IS NEWS (1207-piece-drop-notice.sql): every piece is ONE rare_drop event of
//        its finder's session at its kill, each event one world notice (a hero's first three of the day posted, the Rares after them capped, a Very Rare always posted:
//        1656-very-rare-told.sql), a posted
//        piece's System line the server's words from its row; both doors write the same piece events.
//   TP-3 THE WORN PIECE, BOTH PATHS: with trait_pieces and signatures lit, the leader wears a First Rank III piece on its steel body and
//        the second hero two Signature pieces (the Cairn Belt put on first): the read and the plan hand each to its hero alone, only the
//        first Signature plays, the viewer's live start point carries its own Traits and the peer's Signature on its frozen row, the
//        closed and the viewed hunt store the same world, and the world differs from the same four with the switches off (the Trait
//        played; a dark read hands nothing); a base that left its slot plays nothing.
//   TP-4 THE BOUNDS, THROUGH THE REAL COMMIT: a found piece the edge proposes, tampered (a rank over the ground's, a base off the ground's,
//        more pieces than kills, a pity past the kills' worth), refuses the whole settle with its code and lands nothing; the untampered proposal
//        then lands and answers what it found.
//   TP-5 A MOVED DEPTH STEP (S-207, 1631-piece-depth-hold.sql): the engine's own piece refused by steps the catalogue just moved is held for
//        30 minutes, never counted, then counts and ends at six as before; once the edge reads the new steps the owed window lands.
//
// mutant-anchors: supabase/migrations/1071-trait-pieces.sql supabase/migrations/2320-rare-rounds.sql supabase/migrations/1631-piece-depth-hold.sql supabase/functions/hr-accrue/hunt-settle.js
// ci-step: db-replay-17 | Trait pieces - the worn projection and the settle's Trait roll, both paths, the bounds through the real commit (1071)
// ci-run: node tools/gen-trait-pieces.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-trait-pieces.mjs --selftest
// ci-run: node tests/trait-pieces-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/trait-pieces-db.mjs --mutate
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { plant, ROOT } from './hunt-core/fixtures/h1.js';
import { decodeStored } from '../src/core/hunt/world-state.js';
import { pityStep, OUT_NAME as TRAIT_CATALOGUE } from '../tools/gen-trait-pieces.mjs';
import * as DR from '../src/core/drop-rate.js';
import * as DH from '../src/data/drop-hours.js';
import * as PARTY from '../src/data/party.js';
import * as FLAME from '../src/data/inner-flame.js';
import * as DANGER from '../src/data/danger.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';
import { ITEMS } from '../src/data/items.js';

const MUSTER = 'muster_barrows';
const ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0);
const HELD = 20;
const WINDOWS = 4;
const GEAR = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });
const FLAGS = ['trait_pieces', 'signatures', 'trait_drops'];
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const exec = (db) => async (text, params) => { await db.exec('set role hr_engine'); try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); } };

/* THE PLANTED RATE: a Rare and a Very Rare every 0.005 hunted hours each (src/data/drop-hours.js says 8 and 80), so four short windows find
   both. `more`: a mutant's own edge edits on
   the same plant. */
const PLANTED = Object.freeze({ rare: 0.005, very_rare: 0.005 });
/* ...and the server's pity step at the same planted hours (the one pity counts the finds owed, so its bound follows the rate: the guard
   plants it on both sides, as it plants the rate; tools/gen-trait-pieces.mjs pityStep, the catalogue's own formula) */
const plantedDh = { ...DH, DROP_HOURS: { ...DH.DROP_HOURS, rarity: { ...DH.DROP_HOURS.rarity,
  rare: { ...DH.DROP_HOURS.rarity.rare, everyHours: PLANTED.rare }, very_rare: { ...DH.DROP_HOURS.rarity.very_rare, everyHours: PLANTED.very_rare } } } };
const PLANTED_STEP = Object.freeze(Object.fromEntries(['rare', 'very_rare'].map((r) => [r, pityStep({ dr: DR, dh: plantedDh, party: PARTY, flame: FLAME, danger: DANGER }, HUNT_GROUNDS[MUSTER], r)])));
function fastEdge(more = []) {
  return plant([
    ['src/data/drop-hours.js', 'rare: Object.freeze({ everyHours: 8, valueHours: 20, band', 'rare: Object.freeze({ everyHours: 0.005, valueHours: 20, band'],
    ['src/data/drop-hours.js', 'very_rare: Object.freeze({ everyHours: 80, valueHours', 'very_rare: Object.freeze({ everyHours: 0.005, valueHours'],
    /* (lane/signatures-drop) the Signatures are lit at the chain's end (1158-arm-signatures.sql): this guard measures the Trait roll, so
       its edge plants the Signature hours past any run (tests/signature-drops-db.mjs measures that roll) */
    ['src/data/drop-hours.js', 'signature: Object.freeze({ everyHours: 45, band', 'signature: Object.freeze({ everyHours: 1e12, band'],
    ...more], ['supabase/functions/hr-accrue']);
}

/* the plan and held steps (danger-db's planWith), the switches (CHAIN: the chain's own, untouched, as production holds them once 1136 is
   applied), and `wear`: a piece the leader wears */
const CHAIN = null;
const fixture = ({ flags = [], wear = null, mark = null }) => async ({ db, uids, asUser, one: q, idem: id }) => {
  for (const uid of uids) {
    await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, $3) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, MUSTER, HELD]);
  }
  await asUser(uids[0]);
  const r = await q(db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['steady', id()]);
  if (!r || r.ok !== true) throw new Error('the stance was refused: ' + JSON.stringify(r).slice(0, 200));
  /* the wearer fights Balanced: on a tank's default (Defensive since 1621) this low step never hurts it, and First Rank has no damage to cut */
  const st = await q(db, 'select public.hr_action_set_options(0, 0, $1::jsonb, $2::uuid)', [JSON.stringify({ stance: 'balanced' }), id()]);
  if (!st || st.ok !== true) throw new Error('the fighting style was refused: ' + JSON.stringify(st).slice(0, 200));
  if (flags !== CHAIN) await db.query('update public.hr_flags set enabled = (key = any ($1::text[])) where key = any ($2::text[])', [flags, FLAGS]);
  if (flags === CHAIN || flags.includes('trait_drops')) {
    await db.query('update public.hr_piece_grounds set pity_step_rare = $2, pity_step_very_rare = $3 where hunt_id = $1', [MUSTER, PLANTED_STEP.rare, PLANTED_STEP.very_rare]);
  }
  if (wear) {
    await db.query(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms,
                      worn_slot, worn_equip_slot, worn_at) values ($1, 0, $2, $3, 60, 'rare', $4::jsonb, $5, 600, 3, gen_random_uuid(), 1, 1, 0, $3, now())`,
      [uids[0], wear.base, wear.slot, JSON.stringify(wear.traits), MUSTER]);
    /* the second hero wears two Signature pieces, the Cairn Belt put on first: only it plays (15 "one a hero") */
    const belt = await q(db, `select min(item_id) from public.hr_item_slots where equip_slot = 'belt'`);
    const neck = await q(db, `select min(item_id) from public.hr_item_slots where equip_slot = 'necklace'`);
    await db.query(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'belt', $2), ($1, 0, 'necklace', $3)
                    on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id`, [uids[1], belt, neck]);
    await db.query(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms,
                      worn_slot, worn_equip_slot, worn_at) values
                      ($1, 0, $2, 'belt', 60, 'signature', 'cairn_belt', $4, 600, 3, gen_random_uuid(), 2, 2, 0, 'belt', now() - interval '1 hour'),
                      ($1, 0, $3, 'necklace', 60, 'signature', 'lurchers_collar', $4, 600, 3, gen_random_uuid(), 3, 3, 0, 'necklace', now())`,
      [uids[1], belt, neck, MUSTER]);
  }
  /* `mark`: the pity rows as they stand once the heroes exist, before anyone enters (a hero is born owed a part of a Rare,
     1243-first-rare-pity.sql: that seed is the hero's making, not the hunt's; TP-1 measures the hunt from here) */
  if (mark) mark.pity = await pityRows(db);
};
const pityRows = async (db) => (await db.query(`select user_id::text || '/' || slot || '/' || rarity || '=' || misses as row from public.hero_pity order by 1`)).rows.map((x) => x.row);

const trace = (...a) => { if (process.env.TP_TRACE) console.log('  .', new Date().toISOString().slice(11, 19), ...a); };
/* what each case measured, printed under the verdict (evidence, not only a green word) */
const EVIDENCE = [];
async function door(db, which, o = {}) {
  trace(which, 'prepare');
  const run = await prepare({ heroes: 4, windows: WINDOWS, hunt: MUSTER, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: GEAR,
    edgeRoot: o.edgeRoot, beforeEnter: fixture(o) });
  trace(which, 'warm');
  await run.warm();
  const worlds = [];   // the world each window stored: a Trait that eased a blow can be healed over by the last one
  for (let w = 2; w <= WINDOWS + 1; w++) { trace(which, 'window', w); await run.step(w); worlds.push(await one(db, 'select world::text from public.hunt_instances where hunt_id = $1', [MUSTER])); }
  const inst = (await db.query('select id, refusals, world::text as world from public.hunt_instances where hunt_id = $1', [MUSTER])).rows[0];
  return { run, db, inst, worlds, users: run.users, sessions: run.sessions, evidence: which === 'viewed' ? await run.evidence() : null };
}

const piecesOf = async (db) => (await db.query(`select s.seat, p.id, p.user_id, p.rarity, p.slot, p.base, p.traits, p.signature, p.step, p.depth, p.kill_unit,
      p.at_ms::text as at_ms, p.item_level, p.hunt_id, p.found_slot, (p.session_id = s.id) as own_session,
      public.hr_piece_depth_of(p.hunt_id, p.step) as server_depth,
      exists (select 1 from public.hr_piece_bases b where b.hunt_id = p.hunt_id and b.slot = p.slot and b.item_id = p.base) as known_base,
      exists (select 1 from public.hr_piece_traits t where t.trait_id = p.traits->0->>'id' and t.source = p.hunt_id and t.slot = p.slot) as home_trait
    from public.trait_pieces p join public.hunt_sessions s on s.user_id = p.user_id and s.slot = p.found_slot and s.hunt_id = $1
    order by s.seat, p.at_ms, p.kill_unit`, [MUSTER])).rows;
const pityOf = async (db) => (await db.query(`select s.seat, h.rarity, h.misses::text as misses from public.hero_pity h
    join public.hunt_sessions s on s.user_id = h.user_id and s.slot = h.slot and s.hunt_id = $1 order by s.seat, h.rarity`, [MUSTER])).rows;
const canon = (rows) => JSON.stringify(rows.map((p) => [p.seat, p.rarity, p.slot, p.base, p.traits, p.step, p.depth, p.kill_unit, p.at_ms]));

async function dark(boot) {
  const problems = [];
  const mark = {};
  const r = await door((await boot()).db, 'fire', { mark });
  if (Number(r.inst.refusals) !== 0) problems.push('TP-1 ' + r.inst.refusals + ' window(s) refused');
  if (!Array.isArray(mark.pity)) return [...problems, 'TP-1 HARNESS: the fixture marked no pity before Enter'];
  const read = await one(r.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [r.users[0]]);
  if (!read || read.open !== true) return [...problems, 'TP-1 CONTROL: the hunt is not open (' + JSON.stringify(read).slice(0, 120) + ')'];
  if (read.instance.trait_drops !== false) problems.push('TP-1 the read says trait_drops ' + JSON.stringify(read.instance.trait_drops));
  for (const m of read.members) if (m.worn_traits !== null || m.worn_signature !== null || m.drops !== null) problems.push('TP-1 a dark read hands ' + JSON.stringify({ t: m.worn_traits, s: m.worn_signature, d: m.drops }));
  const counts = (await r.db.query(`select (select count(*) from public.trait_pieces)::int as pieces,
      (select count(*) from public.player_ledger where kind = 'trait')::int as journal`)).rows[0];
  /* pity: every row the hunt added, changed or removed since the heroes were made (a row as it stood at Enter is the hero's own seed) */
  const after = await pityRows(r.db), before = new Set(mark.pity), now = new Set(after);
  counts.pity = after.filter((x) => !before.has(x)).length + mark.pity.filter((x) => !now.has(x)).length;
  EVIDENCE.push('TP-1 pity rows at Enter ' + mark.pity.length + ', moved by the dark hunt ' + counts.pity);
  if (counts.pieces || counts.pity || counts.journal) problems.push('TP-1 a dark hunt wrote ' + JSON.stringify(counts));
  /* the edge proposes no traits on a dark read, and a commit that carries them is refused */
  const M = await (await import('./hunt-sessions-settle.mjs')).HARNESS.loadEdge((await import('./hunt-sessions-settle.mjs')).HARNESS.ROOT);
  const nowMs = Number(await one(r.db, 'select floor(extract(epoch from now()) * 1000)::bigint'));
  const plan = await M.HS.readHuntSettle({ exec: exec(r.db), user: r.users[0], slot: 0, atMs: nowMs }, 'tick');
  if (plan.answer) return [...problems, 'TP-1 CONTROL: no window to propose (' + plan.answer.reason + ')'];
  const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
  if (!p.commit) return [...problems, 'TP-1 CONTROL: nothing proposed (' + p.out.reason + ')'];
  if (p.commit.members.some((m) => 'traits' in m)) problems.push('TP-1 the edge proposed traits on a dark read');
  const forged = { ...p.commit, members: p.commit.members.map((m, i) => (i ? m : { ...m, traits: { found: [], pity: { rare: 0 } } })) };
  const res = await M.HS.commitHuntSettle(exec(r.db), { ...forged, project: null });
  if (!res || res.ok !== false || res.error !== 'traits_dark') problems.push('TP-1 a dark commit carrying traits answered ' + JSON.stringify(res).slice(0, 160));
  return problems;
}

async function roll(boot, o = {}) {
  const problems = [];
  const edge = fastEdge(o.edits || []);
  try {
    const mark = {};
    const closed = await door((await boot()).db, 'fire', { flags: CHAIN, edgeRoot: edge.root, mark });
    const viewed = await door((await boot()).db, 'viewed', { flags: CHAIN, edgeRoot: edge.root });
    /* (lane/traits-live, lane/signatures-drop) THE SWITCHES AS SHIPPED: the chain lights both Trait switches (1136-arm-traits.sql) and
       the Signatures (1158-arm-signatures.sql) */
    const sw = Object.fromEntries((await closed.db.query("select key, enabled from public.hr_flags where key = any ($1::text[])", [FLAGS])).rows.map((x) => [x.key, x.enabled]));
    if (sw.trait_drops !== true || sw.trait_pieces !== true || sw.signatures !== true) problems.push('TP-2 the chain ends with the switches ' + JSON.stringify(sw) + ': v0.3.0 lights trait_drops and trait_pieces (1136-arm-traits.sql) and signatures (1158-arm-signatures.sql)');
    for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) if (Number(r.inst.refusals) !== 0) problems.push('TP-2 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
    const a = await piecesOf(closed.db), b = await piecesOf(viewed.db);
    if (a.length < 3) problems.push('TP-2 CONTROL: the closed hunt found ' + a.length + ' pieces on the planted hours');
    /* RARES AND VERY RARES (12-targets 8.14): both land, and nothing else does */
    for (const [name, rows] of [['browser closed', a], ['hunt viewed', b]]) {
      for (const rar of ['rare', 'very_rare']) if (!rows.some((p) => p.rarity === rar)) problems.push('TP-2 ' + name + ': no ' + rar + ' among ' + rows.length + ' pieces on the planted hours');
      const other = rows.find((p) => p.rarity !== 'rare' && p.rarity !== 'very_rare');
      if (other) problems.push('TP-2 ' + name + ': a ' + other.rarity + ' from the Trait roll');
    }
    EVIDENCE.push('TP-2 ' + a.length + ' pieces (' + a.filter((p) => p.rarity === 'very_rare').length + ' Very Rare) on seats ' + [...new Set(a.map((p) => p.seat))].join('/') + ', ' + new Set(a.map((p) => p.base)).size + ' bases, both doors ' + (canon(a) === canon(b) ? 'identical' : 'DIFFER'));
    if (new Set(a.map((p) => p.seat)).size < 2) problems.push('TP-2 personal loot: only seat(s) ' + [...new Set(a.map((p) => p.seat))].join(',') + ' found anything');
    if (canon(a) !== canon(b)) problems.push('TP-2 the doors stored different pieces:\n      closed ' + canon(a).slice(0, 300) + '\n      viewed ' + canon(b).slice(0, 300));
    const pa = await pityOf(closed.db), pb = await pityOf(viewed.db);
    if (JSON.stringify(pa) !== JSON.stringify(pb)) problems.push('TP-2 the doors stored different pity: ' + JSON.stringify(pa) + ' / ' + JSON.stringify(pb));
    /* the roll banked pity: a hero is born owed a part of a Rare (1243-first-rare-pity.sql), so a row that stands is no proof; a row the
       hunt moved since Enter is (the edge carried it back and the server held it) */
    const atEnter = new Set(mark.pity || []), nowRows = await pityRows(closed.db);
    if (!Array.isArray(mark.pity)) problems.push('TP-2 HARNESS: the fixture marked no pity before Enter');
    else if (!nowRows.some((x) => x.includes('/rare=') && !atEnter.has(x))) problems.push('TP-2 CONTROL: no hero\'s Rare pity moved since Enter (' + JSON.stringify(pa) + ')');
    for (const p of a) {
      const bad = [p.hunt_id !== MUSTER && 'ground', p.item_level !== 60 && 'item Level', !p.known_base && 'base', !p.home_trait && 'first Trait',
        p.traits.some((t) => t.rank !== 1) && 'rank', p.depth !== p.server_depth && 'depth', !p.own_session && 'session', p.found_slot !== 0 && 'hero',
        p.traits.length !== (p.rarity === 'rare' ? 1 : 2) && 'Trait count'].filter(Boolean);
      if (bad.length) { problems.push('TP-2 a piece breaks its ' + bad.join(', ') + ': ' + JSON.stringify(p)); break; }
    }
    /* (designer, lane/designer-pity) the base is the kind its finder wears there: every hero wears GEAR, Muster drops each of its kinds */
    const kinds = new Map();
    for (const p of a) {
      const worn = GEAR[p.slot];
      if (!worn) continue;
      kinds.set(p.slot, p.base);
      if (DR.kindOf(ITEMS[p.base]) !== DR.kindOf(ITEMS[worn])) { problems.push('TP-2 a hero in ' + worn + ' found a ' + p.slot + ' piece on ' + p.base + ', not its kind'); break; }
    }
    EVIDENCE.push('TP-2 bases by worn slot ' + JSON.stringify(Object.fromEntries(kinds)));
    /* THE GROUND'S ROUND, BOTH PATHS (2320-rare-rounds.sql): the server counts each account's Rares there, a Very Rare not, and the engine reads
       it back window to window: no account's Rare is in the slot of the one before it */
    for (const [name, d, rows] of [['browser closed', closed.db, a], ['hunt viewed', viewed.db, b]]) {
      const kept = new Map((await d.query('select user_id, n, last from public.rare_rounds where ground = $1', [MUSTER])).rows.map((x) => [x.user_id, x]));
      const of = new Map();
      for (const p of rows) if (p.rarity === 'rare') of.set(p.user_id, [...(of.get(p.user_id) || []), p]);
      for (const [u, list] of of) {
        const ids = list.sort((x, y) => Number(x.at_ms) - Number(y.at_ms)).map((p) => p.traits[0].id), k = kept.get(u);
        if (!k || k.n !== ids.length || JSON.stringify(k.last) !== JSON.stringify(ids.slice(-12))) problems.push('TP-2 ' + name + ': the round holds ' + JSON.stringify(k) + ' for the Rares ' + ids.join());
        if (list.some((p, i) => i > 0 && p.slot === list[i - 1].slot)) problems.push('TP-2 ' + name + ': a Rare in the slot of the one before it: ' + list.map((p) => p.slot).join());
      }
      EVIDENCE.push('TP-2 ' + name + ': rounds of ' + [...of.values()].map((x) => x.length).join('/') + ' Rares an account');
    }
    const journal = (await closed.db.query(`select meta->>'piece' as piece from public.player_ledger where kind = 'trait' and intent = 'trait_piece'`)).rows.map((x) => x.piece).sort();
    if (JSON.stringify(journal) !== JSON.stringify(a.map((p) => p.id).sort())) problems.push('TP-2 the journal names ' + journal.length + ' pieces, the table holds ' + a.length);
    /* THE DROP IS NEWS, BOTH PATHS (1207-piece-drop-notice.sql; fast-forward round 3: a piece was told nowhere outside the summary): every piece
       landed is ONE rare_drop event of its finder's own session, at its kill, naming it (its base and rarity); each event has one world-notice
       row, the first three of a hero's day posted, the rest capped (the rare_drop rule); a posted piece's System line is the server's words
       from its row, "found a Rare: [[rare:<base>]] ([[trait:<id>:<rank>]])."; the two doors write the same piece events */
    const said = {};
    for (const [name, d, rows] of [['browser closed', closed.db, a], ['hunt viewed', viewed.db, b]]) {
      const ev = (await d.query(`select s.seat, e.id::text as id, e.data->>'piece' as piece, e.data->>'item' as item, e.data->>'rarity' as rarity,
          floor(extract(epoch from e.at) * 1000)::bigint::text as at_ms, (e.session_id = s.id and e.user_id = s.user_id and e.slot = s.slot) as own
        from public.hunt_session_events e join public.hunt_sessions s on s.id = e.session_id
        where e.type = 'rare_drop' and e.data ? 'piece' order by e.id`)).rows;
      const byPiece = new Map(rows.map((p) => [p.id, p]));
      const wrong = ev.filter((x) => { const p = byPiece.get(x.piece); return !p || !x.own || x.item !== p.base || x.rarity !== p.rarity || x.seat !== p.seat || x.at_ms !== p.at_ms; });
      if (ev.length !== rows.length || new Set(ev.map((x) => x.piece)).size !== ev.length || wrong.length)
        problems.push('TP-2 ' + name + ': ' + ev.length + ' piece event(s) for ' + rows.length + ' pieces' + (wrong.length ? ', one wrong: ' + JSON.stringify(wrong[0]) : ''));
      said[name] = JSON.stringify(ev.map((x) => [x.seat, x.item, x.rarity, x.at_ms]));
      const told = (await d.query(`select s.seat, w.status, w.event_id::text as event, m.body, (e.data ? 'piece') as piece, e.data->>'piece' as pid, e.data->>'rarity' as rarity
        from public.hunt_session_events e join public.hunt_sessions s on s.id = e.session_id
        left join public.hr_world_notices w on w.event_id = e.id left join public.chat_messages m on m.id = w.message_id
        where e.type = 'rare_drop' order by e.id`)).rows;
      const perSeat = new Map();
      for (const x of told) { const k = perSeat.get(x.seat) || []; k.push(x); perSeat.set(x.seat, k); }
      for (const [seat, list] of perSeat) {
        /* (1656-very-rare-told.sql) the day's three hold a Rare back, never a Very Rare; a told one still counts toward them */
        let n = 0;
        const want = list.map((x) => { if (n >= 3 && x.rarity !== 'very_rare') return 'capped'; n += 1; return 'posted'; });
        if (JSON.stringify(list.map((x) => x.status)) !== JSON.stringify(want)) { problems.push('TP-2 ' + name + ': seat ' + seat + '\'s notices read ' + JSON.stringify(list.map((x) => x.status)) + ', want ' + JSON.stringify(want)); break; }
      }
      const lines = told.filter((x) => x.piece && x.status === 'posted');
      if (!lines.length) problems.push('TP-2 ' + name + ' CONTROL: no piece was told (' + told.length + ' rare_drop events)');
      for (const x of lines) {
        const p = byPiece.get(x.pid);
        const want = p && 'found a ' + (p.rarity === 'very_rare' ? 'Very Rare' : 'Rare') + ': [[' + p.rarity + ':' + p.base + ']] (' + p.traits.map((tr) => '[[trait:' + tr.id + ':' + tr.rank + ']]').join(' · ') + ').';
        if (x.body !== want) { problems.push('TP-2 ' + name + ': a piece\'s System line reads ' + JSON.stringify(x.body) + ', want ' + JSON.stringify(want)); break; }
      }
      EVIDENCE.push('TP-2 ' + name + ': ' + ev.length + ' piece events, ' + lines.length + ' piece line(s) posted, ' + told.filter((x) => x.status === 'capped').length + ' capped');
    }
    if (said['browser closed'] !== said['hunt viewed']) problems.push('TP-2 the doors wrote different piece events:\n      closed ' + said['browser closed'].slice(0, 300) + '\n      viewed ' + said['hunt viewed'].slice(0, 300));
    /* the read hands each hero the pity the server holds */
    const read = await one(closed.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [closed.users[0]]);
    const seatOf = new Map((await closed.db.query('select user_id, seat from public.hunt_sessions where hunt_id = $1', [MUSTER])).rows.map((x) => [x.user_id, x.seat]));
    for (const m of (read && read.members) || []) {
      const held = Object.fromEntries(pa.filter((x) => x.seat === seatOf.get(m.user)).map((x) => [x.rarity, Number(x.misses)]));
      for (const rar of ['rare', 'very_rare']) if (((m.drops || {}).pity || {})[rar] !== (held[rar] || 0)) { problems.push('TP-2 the read hands seat ' + seatOf.get(m.user) + ' pity ' + JSON.stringify(m.drops) + ', the server holds ' + JSON.stringify(held)); break; }
    }
    if (read && read.instance.trait_drops !== true) problems.push('TP-2 a lit read says trait_drops ' + JSON.stringify(read.instance.trait_drops));
    /* the drop moment: the viewer's answers name every piece its kills made in the measured windows */
    const viewerPieces = b.filter((p) => p.user_id === viewed.users[0]);
    const named = new Set((viewed.evidence.answers || []).flatMap((x) => ((x.hunt_settle && x.hunt_settle.found) || []).map((f) => f.id)));
    const warmIds = new Set((await viewed.db.query(`select p.id from public.trait_pieces p where p.at_ms < $1`, [viewed.run.fromMs + 90000])).rows.map((x) => x.id));
    const owed = viewerPieces.filter((p) => !warmIds.has(p.id));
    if (owed.some((p) => !named.has(p.id))) problems.push('TP-2 the viewer\'s answers named ' + named.size + ' of its ' + owed.length + ' pieces');
    /* the return card: the section lists the account's pieces with their session */
    const sec = (await one(viewed.db, 'select public.hr_state_of($1::uuid, 0)', [viewed.users[0]])).pieces;
    if (!sec || !Array.isArray(sec.pieces) || sec.pieces.length !== viewerPieces.length
        || sec.pieces.some((x) => x.session !== viewed.sessions[0] || !viewerPieces.some((p) => p.id === x.id))) {
      problems.push('TP-2 the pieces section reads ' + JSON.stringify(sec).slice(0, 200) + ' for ' + viewerPieces.length + ' pieces');
    }
  } finally { edge.done(); }
  return problems;
}

async function worn(boot) {
  const problems = [];
  const wear = { base: GEAR.body, slot: 'body', traits: [{ id: 'first_rank', rank: 3 }] };
  const closed = await door((await boot()).db, 'fire', { flags: ['trait_pieces', 'signatures'], wear });
  const viewed = await door((await boot()).db, 'viewed', { flags: ['trait_pieces', 'signatures'], wear });
  const off = await door((await boot()).db, 'fire', { flags: [], wear });
  for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed], ['switch off', off]]) if (Number(r.inst.refusals) !== 0) problems.push('TP-3 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
  const read = await one(closed.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [closed.users[0]]);
  for (const m of (read && read.members) || []) {
    const want = m.user === closed.users[0] ? JSON.stringify(wear.traits) : 'null';
    if (JSON.stringify(m.worn_traits) !== want) problems.push('TP-3 the read hands ' + (m.user === closed.users[0] ? 'the wearer' : 'another hero') + ' ' + JSON.stringify(m.worn_traits));
    /* the Signature: the second hero's FIRST put on (the Cairn Belt, an hour before its Collar), nobody else's */
    const sig = m.user === closed.users[1] ? 'cairn_belt' : null;
    if (m.worn_signature !== sig) problems.push('TP-3 the read hands ' + (sig ? 'the Signature wearer' : 'another hero') + ' Signature ' + JSON.stringify(m.worn_signature));
  }
  const offRead = await one(off.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [off.users[0]]);
  if (!offRead || offRead.members.some((m) => m.worn_traits !== null || m.worn_signature !== null)) problems.push('TP-3 a dark read hands a worn piece');
  if (!read || read.members.length !== 4) problems.push('TP-3 CONTROL: the read holds ' + (read && read.members.length) + ' members');
  /* the plan hands it to that hero alone; the viewer's live start point carries it */
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const nowMs = Number(await one(closed.db, 'select floor(extract(epoch from now()) * 1000)::bigint'));
  const plan = await M.HS.readHuntSettle({ exec: exec(closed.db), user: closed.users[0], slot: 0, atMs: nowMs }, 'tick');
  if (plan.answer) problems.push('TP-3 CONTROL: no plan (' + plan.answer.reason + ')');
  else for (const m of plan.members) {
    const got = JSON.stringify(m.hero.wornTraits || null), want = m.user === closed.users[0] ? JSON.stringify(wear.traits) : 'null';
    if (got !== want) problems.push('TP-3 the plan hands ' + m.key + ' ' + got);
    if ((m.hero.wornSignature || null) !== (m.user === closed.users[1] ? 'cairn_belt' : null)) problems.push('TP-3 the plan hands ' + m.key + ' Signature ' + JSON.stringify(m.hero.wornSignature));
  }
  const live = (viewed.evidence.answers || []).map((x) => x.hunt_live).find(Boolean);
  const self = live && live.members.find((m) => m.self);
  if (!self || JSON.stringify(self.hero && self.hero.wornTraits) !== JSON.stringify(wear.traits)) problems.push('TP-3 the viewer\'s live start point carries ' + JSON.stringify(self && self.hero && self.hero.wornTraits));
  /* a peer's frozen row carries its Signature, so the browser plays the hero the settle plays (member.js frozenOf) */
  const peers = live ? live.members.filter((m) => !m.self) : [];
  if (peers.length !== 3 || peers.filter((m) => JSON.stringify(m.frozen || {}).includes('"wornSignature":"cairn_belt"')).length !== 1) {
    problems.push('TP-3 the viewer\'s peers carry the Signature on ' + peers.filter((m) => JSON.stringify(m.frozen || {}).includes('cairn_belt')).length + ' of ' + peers.length + ' frozen rows (want 1)');
  }
  if (closed.inst.world !== viewed.inst.world) problems.push('TP-3 the two doors stored different worlds');
  const same = closed.worlds.every((w, i) => w === off.worlds[i]);
  if (same) problems.push('TP-3 the worn Trait changed nothing: the lit hunt stored the dark hunt\'s world');
  EVIDENCE.push('TP-3 worn First Rank III: doors ' + (closed.inst.world === viewed.inst.world ? 'store one world' : 'DIFFER') + ', ' + (same ? 'the SAME' : 'a different') + ' world from the switch off');
  const w = closed.inst.world ? decodeStored(JSON.parse(closed.inst.world)) : null;
  if (!w || !w.risk) problems.push('TP-3 CONTROL: the stored world is not on the scale');
  /* a base that left its slot plays nothing */
  await closed.db.query(`update public.player_equipment set item_id = (select min(i.item_id) from public.hr_item_slots i where i.equip_slot = 'body' and i.item_id <> $2)
                          where user_id = $1 and slot = 0 and equip_slot = 'body'`, [closed.users[0], GEAR.body]);
  if ((await one(closed.db, 'select public.hr_worn_traits_of($1::uuid, 0)', [closed.users[0]])) !== null) problems.push('TP-3 a piece whose base left its slot still plays');
  return problems;
}

async function bounds(boot) {
  const problems = [];
  const edge = fastEdge();
  try {
    const { db } = await boot();
    const run = await prepare({ heroes: 4, windows: 12, hunt: MUSTER, door: 'pieces', db, level: 60, anchorMs: ANCHOR, gear: GEAR, edgeRoot: edge.root,
      beforeEnter: fixture({ flags: ['trait_drops', 'trait_pieces'] }) });
    const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
    const M = await H.loadEdge(edge.root);
    const ex = exec(db);
    let found = null;
    for (let w = 1; w <= 12 && !found; w++) {
      const plan = await M.HS.readHuntSettle({ exec: ex, user: run.users[0], slot: 0, atMs: run.fromMs + w * 90000 }, 'tick');
      if (plan.answer) return ['TP-4 CONTROL: window ' + w + ' skipped (' + plan.answer.reason + ')'];
      const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
      const i = p.commit.members.findIndex((m) => m.traits && m.traits.found.length);
      if (i >= 0) { found = { p, i }; break; }
      const res = await M.HS.commitHuntSettle(ex, { ...p.commit, project: null });
      if (!res || res.ok !== true) return ['TP-4 CONTROL: window ' + w + ' refused ' + JSON.stringify(res).slice(0, 160)];
    }
    if (!found) return ['TP-4 CONTROL: no proposal found a piece in 12 windows'];
    const before = Number(await one(db, 'select count(*) from public.trait_pieces'));
    EVIDENCE.push('TP-4 a proposal of ' + found.p.commit.members[found.i].traits.found.length + ' piece(s) tampered four ways');
    const tamper = (fn) => ({ ...found.p.commit, project: null, members: found.p.commit.members.map((m, j) => (j === found.i ? fn(JSON.parse(JSON.stringify(m))) : m)) });
    for (const [want, fn] of [
      ['piece_rank', (m) => { m.traits.found[0].traits[0].rank = 2; return m; }],
      ['piece_base', (m) => { m.traits.found[0].base = 'rune_sword'; return m; }],
      /* forty pieces of forty different kills: only the kill bound (and the fuse) stands between them and the table */
      ['traits_over', (m) => { m.traits.found = Array.from({ length: 40 }, (_, k) => ({ ...m.traits.found[0], kill: 900000 + k })); return m; }],
      /* the one pity counts the finds owed: a window may add at most its kills times the ground's pity step (12 digits is the shape's cap) */
      ['pity_over', (m) => { m.traits.pity.rare = 999999999999; return m; }]]) {
      const res = await M.HS.commitHuntSettle(ex, tamper(fn));
      if (!res || res.ok !== false || res.error !== want) problems.push('TP-4 a forged ' + want + ' answered ' + JSON.stringify(res).slice(0, 160));
    }
    if (Number(await one(db, 'select count(*) from public.trait_pieces')) !== before) problems.push('TP-4 a refused commit landed a piece');
    const res = await M.HS.commitHuntSettle(ex, { ...found.p.commit, project: null });
    const own = res && res.ok === true && (res.members || []).find((x) => String(x.user) === String(found.p.commit.members[found.i].user));
    if (!own || !Array.isArray(own.hunt_settle && own.hunt_settle.found) || own.hunt_settle.found.length !== found.p.commit.members[found.i].traits.found.length) {
      problems.push('TP-4 the untampered proposal answered ' + JSON.stringify(res).slice(0, 200));
    }
    if (Number(await one(db, 'select count(*) from public.trait_pieces')) !== before + found.p.commit.members.reduce((n, m) => n + ((m.traits && m.traits.found.length) || 0), 0)) {
      problems.push('TP-4 the untampered proposal landed ' + (Number(await one(db, 'select count(*) from public.trait_pieces')) - before) + ' pieces');
    }
  } finally { edge.done(); }
  return problems;
}

/* TP-5 A MOVED DEPTH STEP NEVER ENDS A HUNT (Security S-207, 1631-piece-depth-hold.sql, 1635): the catalogue moves Muster's steps the way its
   own file does, minutes before the edge that reads them. The engine's own piece is refused piece_depth, deterministically: inside 30
   minutes it is held (seven in a row, no count on seat or instance, the hunt open); past them it counts and the sixth ends the hunt. */
async function moved(boot) {
  const problems = [];
  const edge = fastEdge();
  try {
    const { db } = await boot();
    const run = await prepare({ heroes: 4, windows: 12, hunt: MUSTER, door: 'pieces', db, level: 60, anchorMs: ANCHOR, gear: GEAR, edgeRoot: edge.root,
      beforeEnter: fixture({ flags: ['trait_drops', 'trait_pieces'] }) });
    const M = await (await import('./hunt-sessions-settle.mjs')).HARNESS.loadEdge(edge.root);
    const ex = exec(db);
    let commit = null;
    for (let w = 1; w <= 12 && !commit; w++) {
      const plan = await M.HS.readHuntSettle({ exec: ex, user: run.users[0], slot: 0, atMs: run.fromMs + w * 90000 }, 'tick');
      if (plan.answer) return ['TP-5 CONTROL: window ' + w + ' skipped (' + plan.answer.reason + ')'];
      const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
      if (p.commit.members.some((m) => m.traits && m.traits.found.length)) { commit = { ...p.commit, project: null }; break; }
      const res = await M.HS.commitHuntSettle(ex, p.commit);
      if (!res || res.ok !== true) return ['TP-5 CONTROL: window ' + w + ' refused ' + JSON.stringify(res).slice(0, 160)];
    }
    if (!commit) return ['TP-5 CONTROL: no proposal found a piece in 12 windows'];
    /* the shipped catalogue file's own mark: it stamps the move when a step really changes, and a second apply of the same rows stamps nothing */
    const file = readFileSync(join(ROOT, 'supabase/migrations', TRAIT_CATALOGUE), 'utf8');
    const mark = (/do \$moved\$[\s\S]*?end \$moved\$;/.exec(file) || [])[0];
    if (!mark) return ['TP-5 HARNESS: ' + TRAIT_CATALOGUE + ' has no move mark'];
    const at = () => one(db, 'select extract(epoch from now() - moved_at)::float8 from public.piece_depth_move where id');
    const settle = () => M.HS.commitHuntSettle(ex, commit);
    const counts = async () => (await db.query(`select i.refusals + (select sum(h.refusals) from public.hunt_sessions h where h.instance_id = i.id) as n,
        (select count(*) from public.hunt_sessions h where h.instance_id = i.id and h.ended_at is null)::int as open from public.hunt_instances i where i.hunt_id = $1`, [MUSTER])).rows[0];
    await db.query('update public.piece_depth_move set moved_at = null where id');
    await db.exec(mark);
    if (await at() !== null) problems.push('TP-5 the same steps applied again were stamped as a move');
    await db.query('update public.hr_piece_depths set depth = depth + 100 where hunt_id = $1', [MUSTER]);
    await db.exec(mark);
    const age = await at();
    if (age === null || Math.abs(age) > 60) problems.push('TP-5 the catalogue moved Muster\'s steps and stamped ' + age);
    for (let i = 1; i <= 7; i++) {
      const r = await settle();
      if (!r || r.ok !== false || r.error !== 'piece_depth' || r.counted !== false || r.forfeit) { problems.push('TP-5 refusal ' + i + ' inside the gap answered ' + JSON.stringify(r).slice(0, 160)); break; }
    }
    const held = await counts();
    if (Number(held.n) !== 0 || held.open !== 4) problems.push('TP-5 the gap left ' + held.open + ' open hunts and a count of ' + held.n + ' (want 4 and 0)');
    await db.query('begin');
    await db.query("update public.piece_depth_move set moved_at = now() - interval '31 minutes' where id");
    let last = null;
    for (let i = 1; i <= 6; i++) {
      last = await settle();
      if (!last || last.error !== 'piece_depth' || Number(last.refusals) !== i || !!last.forfeit !== (i === 6)) { problems.push('TP-5 refusal ' + i + ' past the gap answered ' + JSON.stringify(last).slice(0, 160)); break; }
    }
    if ((await counts()).open !== 3) problems.push('TP-5 the sixth past the gap left ' + (await counts()).open + ' open hunts (want the finder\'s ended)');
    await db.query('rollback');
    /* the deploy lands: the engine that reads the new steps settles the same owed window, nothing lost */
    await db.query('update public.hr_piece_depths set depth = depth - 100 where hunt_id = $1', [MUSTER]);
    const done = await settle();
    if (!done || done.ok !== true) problems.push('TP-5 after the deploy the owed window answered ' + JSON.stringify(done).slice(0, 160));
    EVIDENCE.push('TP-5 a moved step: 7 refusals held, then past the gap ' + (last && last.refusals) + ' counted; the owed window landed after the deploy');
  } finally { edge.done(); }
  return problems;
}

/* --mutate: a SQL defect planted in a replayed function body (danger-db's harness), or an edge defect planted on the fast edge */
const MUTANTS = [
  { name: 'the land skips the rank', fn: 'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)',
    find: 'if v_top < 1 or v_rank > v_top or v_rank < greatest(1, v_top - 1) then', repl: 'if false then', want: /^TP-4/, test: bounds },
  { name: 'the land trusts the pity', fn: 'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)',
    find: 'if v_after > v_before + v_kills * v_pstep or (v_rar = any (v_found) and v_after > v_kills * v_pstep) then', repl: 'if false then', want: /^TP-4/, test: bounds },
  { name: 'the land counts no kills', fn: 'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)',
    find: 'if v_n > v_kills or v_n > r.found_max then', repl: 'if false then', want: /^TP-4/, test: bounds },
  { name: 'a moved step counts at once (hold)', fn: 'public.hr_hunt_settle_refused(uuid,bigint,jsonb,jsonb)',
    find: "if v_ans->>'error' = 'piece_depth'", repl: "if v_ans->>'error' = 'never'", want: /^TP-5 refusal \d inside/, test: moved },
  { name: 'a wrong Depth is held for good (hold)', fn: 'public.hr_hunt_settle_refused(uuid,bigint,jsonb,jsonb)',
    find: 'm.moved_at > now() - c_depth_grace', repl: 'm.moved_at is not null', want: /^TP-5 refusal \d past/, test: moved },
  { name: 'the settle never lands the pieces', fn: 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)',
    find: "      if v_m ? 'traits' and jsonb_typeof(v_m->'traits') <> 'null'", repl: "      if false and v_m ? 'traits' and jsonb_typeof(v_m->'traits') <> 'null'", want: /^TP-2/, test: roll },
  { name: 'the read hands no pity', fn: 'public.hr_trait_drops_of(uuid,integer)',
    find: "'rare', coalesce((select misses from public.hero_pity where user_id = p_user and slot = p_slot and rarity = 'rare'), 0)", repl: "'rare', 0", want: /^TP-2/, test: roll },
  { name: 'the read hands no round (rounds)', fn: 'public.hr_trait_drops_of(uuid,integer)', find: 'r.user_id = p_user and r.ground =', repl: 'false and r.ground =', want: /^TP-2 .*slot of the one before/, test: roll },
  { name: 'the edge drops the round (rounds)', edits: [['supabase/functions/hr-accrue/hunt-settle.js', '...(Object.keys(seen).length ? { seen } : {}),', '']], want: /^TP-2 .*slot of the one before/, test: roll },
  { name: 'the read hands no worn Traits', fn: 'public.hr_worn_traits_of(uuid,integer)',
    find: "if not public.hr_flag_on('trait_pieces') then return null; end if;", repl: 'return null;', want: /^TP-3/, test: worn },
  { name: 'the last Signature put on plays, not the first', fn: 'public.hr_worn_signature_of(uuid,integer)',
    find: 'order by p.worn_at, p.id limit 1', repl: 'order by p.worn_at desc, p.id limit 1', want: /^TP-3/, test: worn },
  { name: 'a worn piece plays with its base gone', fn: 'public.hr_worn_traits_of(uuid,integer)',
    find: 'and e.equip_slot = p.worn_equip_slot and e.item_id = p.base\n', repl: 'and e.equip_slot = p.worn_equip_slot\n', want: /^TP-3/, test: worn },
  /* a dark settle that banks pity anyway (the seed a hero is born with stands before Enter; a write during the hunt is the hunt's) */
  { name: 'the dark settle banks pity', fn: 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)',
    find: "      if v_m ? 'traits' and jsonb_typeof(v_m->'traits') <> 'null'",
    repl: "      insert into public.hero_pity (user_id, slot, rarity, misses) values ((v_m->>'user')::uuid, (v_m->>'slot')::int, 'rare', 1)\n"
      + "        on conflict (user_id, slot, rarity) do update set misses = public.hero_pity.misses + 1;\n      if v_m ? 'traits' and jsonb_typeof(v_m->'traits') <> 'null'",
    want: /^TP-1 a dark hunt wrote/, test: dark },
  { name: 'the dark switch is ignored', fn: 'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)',
    find: "if not public.hr_flag_on('trait_drops') then perform public.hr_reject('traits_dark'); end if;", repl: '', want: /^TP-1/, test: dark },
  /* (1207-piece-drop-notice.sql) a landed piece is news: the land that writes no event, the line that trusts the event's words */
  { name: 'the land tells no piece (notice)', fn: 'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)',
    find: '  if p_session is not null and jsonb_array_length(v_out) > 0 then', repl: '  if false then', want: /^TP-2/, test: roll },
  { name: 'the line tells a piece as a stack rare (notice)', fn: 'public.hr_world_notice_rare()',
    find: "  if new.data ? 'piece' then", repl: "  if false then", want: /^TP-2/, test: roll },
  { name: 'the day\'s cap hides a Very Rare (notice)', fn: 'public.hr_world_notice_rare()',
    find: " and coalesce(v_p.rarity, 'rare') = 'rare' then 'capped'", repl: " then 'capped'", want: /^TP-2/, test: roll },
  /* (lane/traits-live; 12-targets 8.14) the switches as shipped, and both rarities: a chain that leaves the roll off, an edge that rolls no Very Rare */
  { name: 'the chain leaves trait_drops off', sql: "update public.hr_flags set enabled = false where key = 'trait_drops'", want: /^TP-2/, test: roll },
  { name: 'the chain leaves trait_pieces off', sql: "update public.hr_flags set enabled = false where key = 'trait_pieces'", want: /^TP-2/, test: roll },
  { name: 'the edge rolls no Very Rares', edits: [['src/data/drop-hours.js', "  rolls: Object.freeze(['very_rare', 'rare']),", "  rolls: Object.freeze(['rare']),"]], want: /^TP-2/, test: roll },
  /* an edge defect: the edge never carries pity back, so the server holds none and the read hands none */
  { name: 'the edge drops the pity', edits: [['supabase/functions/hr-accrue/hunt-settle.js', '  return found.length || moved || named.length ? { found: [...found, ...named], pity: after } : null;',
    '  return found.length || named.length ? { found: [...found, ...named], pity: {} } : null;']], want: /^TP-2/, test: roll },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    /* --only=<words>: the mutants whose name holds them (a lane re-proves its own in minutes; the release runs them all) */
    const only = (process.argv.find((x) => x.startsWith('--only=')) || '').slice(7);
    const picked = MUTANTS.filter((m) => !only || m.name.includes(only));
    if (!picked.length) { console.log('  HARNESS: no mutant matches --only=' + only); process.exitCode = 2; return; }
    for (const m of picked) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.fn) {
          const def = await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn]);
          if (!def.replace(/\r/g, '').includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
          await b.db.exec(def.replace(/\r/g, '').replace(m.find, () => m.repl));
        }
        if (m.sql) await b.db.exec(m.sql);
        return b;
      };
      let got = [];
      try { got = await m.test(boot, { edits: m.edits || [] }); } catch (e) { got = ['THREW ' + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'trait-pieces-db --mutate: ' + escaped + ' ESCAPED' : 'trait-pieces-db --mutate: ' + picked.length + '/' + picked.length + ' caught' + (only ? ' (--only=' + only + ', of ' + MUTANTS.length + ')' : ''));
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const boot = () => bootReplay();
  /* ONE CASE'S REPLAYS AT A TIME (boss-call-db's lesson): an unclosed replay is ~300 MB that is never collected, and seven of them stalled a
     loaded machine; each case closes what it booted */
  const problems = [];
  for (const c of [dark, roll, worn, bounds, moved]) { problems.push(...await c(boot)); await closeReplays(); }
  for (const e of EVIDENCE) console.log('  ' + e);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'trait-pieces-db: ' + problems.length + ' FAILED' : 'trait-pieces-db: green (dark, the roll as shipped both paths, Rares and Very Rares, the worn piece both paths, the bounds through the real commit)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
