#!/usr/bin/env node
// tests/temper-pane.mjs — THE TEMPER SECTION UNDER THE SHOP'S SERVICES PLAYS A RANK AND A RE-SEAT, HIDES WHILE ITS SWITCH IS OFF, HOLDS OFF
// MID-HUNT, AND THE HUNT PLAYS THE RANK IT BOUGHT, VIEWED AND CLOSED (lane/temper-pane, systems-engineer, 2026-12-05;
// docs/design/redesign/21-flame-temper-imbue-loot.md sections 2.2, 2.6, 7.5; CLAUDE.md §1, §4 both paths, §6 rule 11).
//
//   node tests/temper-pane.mjs            the guard
//   node tests/temper-pane.mjs --mutate   the proof: each planted server or client defect turns its case red
//   node tests/temper-pane.mjs --only <press|bothPaths>
//
// THE MEASURE: the replayed chain END (PGlite). The fixture plants the `temper_steps` switch OFF first (as a database before
// 1142-temper-armed.sql holds it: the pane must merge before the arm is applied) and reads the dark section, then plants it ON (as 1142
// leaves it). The REAL client: a CharacterSession per hero over a
// server double that runs each RPC as its player, the Services tab's own Temper section (src/shell/windows/temper-pane.js temperPaneOf,
// patchTemperPane, actTemperPane) and its presses (src/session/temper-intents.js), and the shipped hunt doors through tools/settle-cost.mjs:
// a Level 60 pair on Hask's Ford on Steady.
//   TP-0 DARK: with the switch off the hero's envelope carries no `temper_steps`, the section reads nothing and patches
//        itself hidden, the smith's crier fact stays off, and a press forced past it answers not_open ("Tempering is not open yet").
//   TP-1 THE PRESS IN TOWN (21 7.5 step 5): lit, the Level 60 hero's Steel sword row reads Temper 0, the next rank's server quote (the band's
//        Fine Tempering Salts and the fee, hr_temper_rank_quote) and the salts held in the bag and Storage; its body row (Mithril, no Mithril
//        salts held) is off and says how many more. The first press only ASKS (its words name the salts, the gold and the purse left); the
//        next is ONE hr_temper_rank at the quoted fee whose answer is the hero (no re-read: rule 11): rank 1 seated, Item Level 44 (+4), rank 2 open at Level 50 and short of salts, the
//        salts taken from the bag then Storage, the purse the fee lighter, one journal row. A reload reads it. Worn Mithril, the row says
//        Not seated and offers the server's seat price; ask, then ONE hr_temper_seat: seated on the new tier.
//   TP-2 BOTH PATHS: the closed hunt (90 s windows, the world tick) and the viewed one (30 s, the player's hello) from one anchor store the same
//        world and the same heroes; the hunt's member read (hr_perks_of) carries the bought rank, and so does every live start point the
//        viewer is handed (its own perks, the engine's input: src/core/member.js temperSteps).
//   TP-3 IN TOWN ONLY: with the hunt open the second hero's open rank is held off and says why (the verb's own words); a press sends nothing;
//        a press forced past the section is refused hunt_open (1130-lever-sweep.sql), reads "Leave the hunt to temper", and moves nothing.
//
// mutant-anchors: supabase/migrations/1071-tp-im-server.sql supabase/migrations/1063-flame-temper.sql supabase/migrations/1130-lever-sweep.sql
// mutant-anchors: src/shell/windows/temper-pane.js src/session/temper-intents.js src/session/item-sections.js
// ci-step: in-page-25 | Temper pane - the Shop's Services Temper section plays a rank and a re-seat, hides while dark, the hunt viewed and closed
// ci-run: node tests/temper-pane.mjs
// ci-run: node tools/mutant-gate.mjs node tests/temper-pane.mjs --mutate
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays, ROOT } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { plant } from './hunt-core/fixtures/h1.js';
import { TEMPER_STEPS } from '../src/data/temper.js';

const RISE = TEMPER_STEPS.ilPerRank;   // item Levels a rank gives

const GROUND = 'hasks_ford';
const ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0);
const HELD = 570;
/* the hunt: 180 s, two windows closed (the 90 s flush), six viewed (30 s) */
const SPAN_MS = 180000;
const GEAR = Object.freeze({ weapon: 'steel_sword', shield: 'coppercap_shield', body: 'mithril_platebody', helmet: 'steel_helm' });
const SALTS = 'fine_temper_salts', NEW_WEAPON = 'mithril_sword';
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const settle = async () => { for (let i = 0; i < 400; i++) await new Promise((ok) => setTimeout(ok, 2)); };

/* the client modules, from the tree or a planted copy of it (--mutate) */
async function clientOf(root) {
  const u = (p) => pathToFileURL(join(root, p)).href;
  return { CSN: await import(u('src/session/character-session.js')), IS: await import(u('src/session/item-sections.js')),
    TP: await import(u('src/shell/windows/temper-pane.js')), TI: await import(u('src/session/temper-intents.js')),
    IW: await import(u('src/shell/intent-words.js')), RW: await import(u('src/data/refusal-words.js')), CF: await import(u('src/session/crier-facts.js')),
    T: await import(u('src/render/player-text.js')), F: await import(u('src/render/format.js')), B: await import(u('src/shell/widgets/bits.js')) };
}

/* A STAND-IN FOR THE TAB'S DOM: the section's box (its `hidden` is what patchTemperPane writes first) and its answer line, no rows: a patch
   says whether the section shows and what its line reads. */
const tab = () => {
  const msg = { textContent: '' };
  const box = { hidden: true, querySelector: (q) => (q === '.hw-temper-msg' ? msg : null), classList: { contains: () => false, toggle() {} } };
  return { box, msg, root: { querySelector: (q) => (q === '.hw-temper' ? box : null) } };
};

/* ONE HERO'S CLIENT: a real CharacterSession over a server double that runs each RPC as this player (inside the fixture's transaction while
   it is open, else in a transaction of its own), its timers off; the Services tab's context */
function heroClient(C, db, uid, inTx) {
  const calls = [];
  const as = async (sql, params) => {
    if (!inTx()) await db.query('begin');
    try {
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
      await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);   // presses a moment apart, as a player's are
      const r = await one(db, sql, params);
      if (!inTx()) await db.query('commit');
      return r;
    } catch (e) { if (!inTx()) await db.query('rollback'); throw e; }
  };
  const server = { rpc: async (name, args) => {
    calls.push(name);
    const k = Object.keys(args);
    return { ok: true, status: 200, body: await as('select public.' + name + '(' + k.map((x, i) => x + ' => $' + (i + 1)).join(', ') + ')', k.map((x) => args[x])) };
  } };
  let clock = 1e6;
  const cs = new C.CSN.CharacterSession({ slot: 0, uid, server, now: () => (clock += 1000), setTimer: () => 0, clearTimer: () => {} });
  const view = tab();
  const ctx = { character: cs, account: { server }, doc: null, glyphs: null };
  /* one press of a row's Temper or Re-seat, as the Shop's click hands it (shop.js -> services.js actServicesPane -> actTemperPane), settled */
  const press = async (slot) => { C.TP.actTemperPane(ctx, view.root, 'temper', { type: 'click' }, { getAttribute: (k) => (k === 'data-slot' ? slot : null) }); await settle(); };
  const row = (slot) => { const v = C.TP.temperPaneOf(cs); return v ? v.rows.find((r) => r.slot === slot) || null : null; };
  const msg = () => view.msg.textContent;
  return { cs, calls, press, row, msg, view, ctx };
}

const held = async (db, uid, item) => ({
  bag: Number(await one(db, 'select coalesce(sum(qty), 0)::text from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [uid, item])),
  storage: Number(await one(db, 'select coalesce(sum(qty), 0)::text from public.account_bank where user_id = $1 and item_id = $2', [uid, item])) });
const hold = async (db, uid, item, bag, storage) => {
  await db.query('delete from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [uid, item]);
  await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [uid, item]);
  if (bag) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3)', [uid, item, bag]);
  if (storage) await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3)', [uid, item, storage]);
};
const journal = async (db, uid) => (await db.query(`select intent, gold::text as gold, meta from public.player_ledger where user_id = $1 and (intent like 'temper:%' or intent like 'temper\\_seat:%') order by id`, [uid])).rows;
const temperRows = async (db, uid) => (await db.query('select equip_slot, rank, seated_tier from public.hero_temper where user_id = $1 and slot = 0 order by equip_slot', [uid])).rows;
const purse = async (db, uid) => Number(await one(db, 'select gold::text from public.account_wallet where user_id = $1', [uid]));

/* TP-0 and TP-1: dark, then lit, in town, inside the fixture's transaction before anyone enters. `out` collects problems, `ev` evidence. */
async function townPresses(C, { db, uids }, out, ev) {
  const [A, B] = uids;
  await hold(db, A, SALTS, 1, 5);
  await hold(db, B, SALTS, 6, 0);
  /* ── TP-0: the switch off, as a database before 1142-temper-armed.sql holds it ── */
  await db.query("update public.hr_flags set enabled = false where key = 'temper_steps'");
  const dark = heroClient(C, db, A, () => true);
  await dark.cs.load();
  dark.view.box.hidden = false;
  C.TP.patchTemperPane(dark.view.root, dark.ctx);
  const forced = await C.TI.rankTemper(dark.ctx.account, dark.cs, 'weapon', 1);
  if (dark.cs.read('temper_steps') !== null || C.IS.temperStepsOf(dark.cs) !== null || C.TP.temperPaneOf(dark.cs) !== null || dark.view.box.hidden !== true
      || C.CF.crierFactsOf(dark.cs).untempered !== false) {
    out.push('TP-0 dark, the section reads ' + JSON.stringify({ sent: dark.cs.read('temper_steps'), pane: C.TP.temperPaneOf(dark.cs), hidden: dark.view.box.hidden, crier: C.CF.crierFactsOf(dark.cs).untempered }) + ', want nothing, hidden, the smith silent');
  }
  if (forced.ok || forced.error !== 'not_open' || C.IW.refusalText(forced, dark.cs) !== 'Tempering is not open yet' || (await journal(db, A)).length) {
    out.push('TP-0 a forced press while dark answered ' + JSON.stringify(forced) + ' reading ' + JSON.stringify(C.IW.refusalText(forced, dark.cs)));
  }
  dark.cs.close();
  ev.push('TP-0 dark: no section, the pane hidden, the smith silent, a forced press answered not_open');
  /* ── TP-1: the switch on, as 1142-temper-armed.sql leaves it ── */
  await db.query("update public.hr_flags set enabled = true where key = 'temper_steps'");
  const il = Number(await one(db, 'select item_level from public.hr_item_levels where item_id = $1', [GEAR.weapon]));
  const Q = await one(db, "select public.hr_temper_rank_quote('weapon', 1, $1)", [il]);
  const kit = await one(db, 'select public.hr_temper_kit_at($1)', [il]);
  if (il !== 40 || kit !== SALTS || !Q || !(Q.kits >= 2)) { out.push('TP-1 HARNESS: Steel is item Level ' + il + ', kit ' + kit + ', quote ' + JSON.stringify(Q)); return; }
  const a = heroClient(C, db, A, () => true);
  await a.cs.load();
  a.view.box.hidden = true;
  C.TP.patchTemperPane(a.view.root, a.ctx);
  const r0 = a.row('weapon'), body = a.row('body');
  if (a.view.box.hidden !== false || !r0 || r0.kind !== 'rank' || r0.rank !== 0 || r0.fee !== Q.fee || r0.kits !== Q.kits || r0.kit !== SALTS || r0.held !== 6 || r0.why !== '' || r0.level !== 40) {
    out.push('TP-1 lit, the weapon row reads ' + JSON.stringify(r0) + ' (hidden ' + a.view.box.hidden + '), want rank 0 at ' + JSON.stringify(Q) + ' in ' + SALTS + ', 6 held, open');
  }
  const bodyKit = await one(db, 'select public.hr_temper_kit_at(item_level) from public.hr_item_levels where item_id = $1', [GEAR.body]);
  const bodyWhy = body && C.T.t('shop.temper_kits_short', { more: C.F.whole(body.kits), kit: C.B.itemName(bodyKit) });
  if (!body || body.kind !== 'rank' || body.held !== 0 || body.kit !== bodyKit || body.why !== bodyWhy) out.push('TP-1 the body row with no ' + bodyKit + ' reads ' + JSON.stringify(body) + ', want off with ' + JSON.stringify(bodyWhy));
  /* the first press asks, and sends nothing */
  const g0 = await purse(db, A);
  a.calls.length = 0;
  await a.press('weapon');
  const asked = C.T.t('shop.temper_ask', { slot: 'Weapon', next: 1, kits: C.F.whole(Q.kits), kit: C.B.itemName(SALTS), gold: C.F.gold(Q.fee), left: C.F.gold(g0 - Q.fee) });
  if (a.calls.length || a.msg() !== asked) out.push('TP-1 the first press sent ' + JSON.stringify(a.calls) + ' and says ' + JSON.stringify(a.msg()) + ', want only the ask ' + JSON.stringify(asked));
  /* the answer: ONE hr_temper_rank, the hero from its envelope */
  await a.press('weapon');
  const r1 = a.row('weapon'), h1 = await held(db, A, SALTS), j1 = await journal(db, A);
  if (JSON.stringify(a.calls) !== '["hr_temper_rank"]' || !r1 || r1.rank !== 1 || r1.kind !== 'rank' || !r1.why || r1.level !== 40 + RISE || r1.nextAt !== 2 * TEMPER_STEPS.rankEvery
      || C.IS.goldOf(a.cs) !== g0 - Q.fee || await purse(db, A) !== g0 - Q.fee || h1.bag !== 0 || h1.storage !== 5 - (Q.kits - 1)
      || j1.length !== 1 || j1[0].intent !== 'temper:weapon:' + Q.fee || a.msg() !== C.T.t('shop.temper_done', { slot: 'Weapon', rank: 1 })) {
    out.push('TP-1 the answered press sent ' + JSON.stringify(a.calls) + ' and the hero reads ' + JSON.stringify({ row: r1, gold: C.IS.goldOf(a.cs), was: g0, fee: Q.fee, held: h1, journal: j1, line: a.msg() }));
  }
  /* a reload: a fresh session reads the rank from the server's projection */
  const again = heroClient(C, db, A, () => true);
  await again.cs.load();
  const r2 = again.row('weapon');
  if (!r2 || r2.rank !== 1 || r2.level !== 40 + RISE) out.push('TP-1 a reload reads ' + JSON.stringify(r2));
  again.cs.close();
  /* a higher tier worn: the rank waits for its re-seat at the server's price */
  await db.query("update public.player_equipment set item_id = $2 where user_id = $1 and slot = 0 and equip_slot = 'weapon'", [A, NEW_WEAPON]);
  await a.cs.load();
  const ilNew = Number(await one(db, 'select item_level from public.hr_item_levels where item_id = $1', [NEW_WEAPON]));
  const seat = Number(await one(db, "select public.hr_temper_seat_price('weapon', 1, $1)", [ilNew]));
  const s0 = a.row('weapon');
  if (!s0 || s0.kind !== 'seat' || s0.fee !== seat || s0.why !== '') out.push('TP-1 worn ' + NEW_WEAPON + ', the row reads ' + JSON.stringify(s0) + ', want a re-seat at ' + seat);
  const g1 = await purse(db, A);
  a.calls.length = 0;
  await a.press('weapon');
  await a.press('weapon');
  const s1 = a.row('weapon'), t1 = await temperRows(db, A);
  if (JSON.stringify(a.calls) !== '["hr_temper_seat"]' || !s1 || s1.kind !== 'rank' || s1.level !== ilNew + RISE || await purse(db, A) !== g1 - seat
      || t1.length !== 1 || t1[0].seated_tier !== Math.floor(ilNew / 20) || a.msg() !== C.T.t('shop.temper_seat_done', { slot: 'Weapon' })) {
    out.push('TP-1 the re-seat sent ' + JSON.stringify(a.calls) + ' and reads ' + JSON.stringify({ row: s1, rows: t1, paid: g1 - await purse(db, A), seat, line: a.msg() }));
  }
  a.cs.close();
  /* the other hero: its rank is open in town (TP-3 plays it mid-hunt) */
  const b = heroClient(C, db, B, () => true);
  await b.cs.load();
  const rb = b.row('weapon');
  if (!rb || rb.kind !== 'rank' || rb.why !== '' || rb.held !== 6) out.push('TP-1 the second hero\'s weapon row reads ' + JSON.stringify(rb) + ', want open with 6 held');
  b.cs.close();
  ev.push('TP-1 lit: rank 1 at ' + Q.fee + ' gp and ' + Q.kits + ' ' + SALTS + ' (bag then Storage) after one ask, a reload reads it, Mithril re-seated at ' + seat + ' gp');
}

/* the stance and the held step (danger-db's planWith), then the presses */
const fixture = (C, out, ev) => async (f) => {
  for (const uid of f.uids) {
    await f.db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, $3) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, GROUND, HELD]);
  }
  await f.asUser(f.uids[0]);
  /* the leader's name (settle-cost names the others): hr_load answers needs_name to a hero with none */
  const n = await f.one(f.db, 'select public.hr_character_name_set(0, $1, $2::uuid)', ['Costhero A', f.idem()]);
  if (!n || n.ok !== true) throw new Error('the name was refused: ' + JSON.stringify(n).slice(0, 200));
  const r = await f.one(f.db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['steady', f.idem()]);
  if (!r || r.ok !== true) throw new Error('the stance was refused: ' + JSON.stringify(r).slice(0, 200));
  await townPresses(C, f, out, ev);
};

async function door(db, which, C, o) {
  const windowMs = which === 'viewed' ? 30000 : 90000;
  const windows = SPAN_MS / windowMs - 1;
  const run = await prepare({ heroes: 2, windows, windowMs, hunt: GROUND, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: GEAR, beforeEnter: fixture(C, o.out, o.ev) });
  if (o.enterOnly) return { run, db, users: run.users };
  await run.warm();
  for (let w = 2; w <= windows + 1; w++) await run.step(w);
  const inst = (await db.query('select refusals, world::text as world, ceil(extract(epoch from settled_to) * 1000)::bigint::text as to_ms from public.hunt_instances where hunt_id = $1', [GROUND])).rows[0];
  return { run, db, inst, users: run.users, evidence: which === 'viewed' ? await run.evidence() : null };
}

/* each seat's bag, Level XP, Temper rows and its hunt's tally: one text */
const stateOf = async (db) => JSON.stringify((await db.query(`select s.seat, p.level_xp::text as xp,
      (select coalesce(jsonb_agg(jsonb_build_array(i.item_id, i.qty::text) order by i.item_id), '[]'::jsonb) from public.player_inventory i where i.user_id = s.user_id and i.slot = s.slot) as bag,
      (select coalesce(jsonb_agg(jsonb_build_array(t.equip_slot, t.rank, t.seated_tier) order by t.equip_slot), '[]'::jsonb) from public.hero_temper t where t.user_id = s.user_id and t.slot = s.slot) as temper,
      (select jsonb_build_array(t.kills::text, t.dealt, t.taken, t.healed) from public.hunt_session_tally t where t.session_id = s.id) as tally
    from public.hunt_sessions s join public.player_state p on p.user_id = s.user_id and p.slot = s.slot
   where s.hunt_id = $1 order by s.seat`, [GROUND])).rows);

/* TP-0, TP-1 and TP-3: dark and lit in town, then the hunt open */
async function press(boot, o = {}) {
  const out = [], ev = [];
  const C = await clientOf(o.root || ROOT);
  const r = await door((await boot()).db, 'pieces', C, { out, ev, enterOnly: true });
  if (out.length) return out;
  const db = r.db, B = r.users[1];
  let tx = false;
  const b = heroClient(C, db, B, () => tx);
  await b.cs.load();
  const row = b.row('weapon');
  const why = C.RW.REFUSAL_VERB_WORDS.temper_rank.hunt_open;
  if (!row || row.kind !== 'rank' || row.why !== why) out.push('TP-3 with the hunt open the second hero\'s row reads ' + JSON.stringify(row) + ', want Temper off with ' + JSON.stringify(why));
  const before = JSON.stringify([await temperRows(db, B), await journal(db, B), await purse(db, B), await held(db, B, SALTS)]);
  b.calls.length = 0;
  await b.press('weapon');
  await b.press('weapon');
  if (b.calls.length) out.push('TP-3 a press on the held-off Temper sent ' + JSON.stringify(b.calls));
  const forced = await C.TI.rankTemper(b.ctx.account, b.cs, 'weapon', row ? row.fee : 1);
  const words = C.IW.refusalText(forced, b.cs);
  if (forced.ok || forced.error !== 'hunt_open' || words !== 'Leave the hunt to temper') out.push('TP-3 a forced press mid-hunt answered ' + JSON.stringify(forced) + ' reading ' + JSON.stringify(words));
  const after = JSON.stringify([await temperRows(db, B), await journal(db, B), await purse(db, B), await held(db, B, SALTS)]);
  if (after !== before) out.push('TP-3 a refused press moved something: ' + before + ' -> ' + after);
  b.cs.close();
  ev.push('TP-3 mid-hunt the row holds Temper off with "' + why + '"; a forced press answered ' + forced.error + ' ("' + words + '") and moved nothing');
  if (!out.length) for (const e of ev) console.log('  ' + e);
  return out;
}

/* TP-2: the hunt both doors play from the rank the press bought */
async function bothPaths(boot, o = {}) {
  const out = [], ev = [];
  const C = await clientOf(o.root || ROOT);
  const closed = await door((await boot()).db, 'fire', C, { out, ev });
  const viewed = await door((await boot()).db, 'viewed', C, { out, ev });
  if (out.length) return out;
  const want = { weapon: 1 };
  for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) {
    if (Number(r.inst.refusals) !== 0) out.push('TP-2 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
    if (Number(r.inst.to_ms) !== ANCHOR + SPAN_MS) out.push('TP-2 CONTROL: ' + name + ' settled to ' + r.inst.to_ms + ', want ' + (ANCHOR + SPAN_MS));
    const perks = await one(r.db, 'select public.hr_perks_of($1, 0)', [r.users[0]]);
    const other = await one(r.db, 'select public.hr_perks_of($1, 0)', [r.users[1]]);
    if (JSON.stringify(perks && perks.temperSteps) !== JSON.stringify(want) || JSON.stringify(other && other.temperSteps) !== '{}') {
      out.push('TP-2 ' + name + ': the hunt\'s member read carries ' + JSON.stringify([perks && perks.temperSteps, other && other.temperSteps]) + ', want ' + JSON.stringify([want, {}]));
    }
  }
  const a = await stateOf(closed.db), b = await stateOf(viewed.db);
  if (closed.inst.world !== viewed.inst.world) out.push('TP-2 the doors stored different worlds');
  if (a !== b) out.push('TP-2 the doors stored different heroes:\n      closed ' + a.slice(0, 300) + '\n      viewed ' + b.slice(0, 300));
  /* every live start point the viewer was handed carries its own rank as the engine's input */
  const lives = (viewed.evidence.answers || []).map((x) => x.hunt_live).filter(Boolean);
  const sessOf = Object.fromEntries(viewed.run.sessions.map((s, i) => [s, viewed.users[i]]));
  let carried = 0;
  for (const live of lives) {
    const self = live.members.find((m) => m.self);
    const sid = self && self.huntSession ? String(self.huntSession.id) : null;
    if (!sid || !sessOf[sid]) { out.push('TP-2 CONTROL: the own member of a live start point names session ' + sid); continue; }
    const mine = sessOf[sid] === viewed.users[0] ? want : {};
    const got = (self && self.perks && self.perks.temperSteps) || null;
    if (JSON.stringify(got) !== JSON.stringify(mine)) out.push('TP-2 a live start point at ' + live.instance.settled_to_ms + ' carries ' + JSON.stringify(got) + ', want ' + JSON.stringify(mine));
    else carried++;
  }
  if (!carried) out.push('TP-2 CONTROL: the viewer was handed no live start point');
  ev.push('TP-2 both doors: one world and the same heroes, the member read carries weapon rank 1; ' + carried + ' live start points carry it');
  if (!out.length) for (const e of ev) console.log('  ' + e);
  return out;
}

/* --mutate: a defect planted in the replayed chain (a function body) or in a copy of the client */
const MUTANTS = [
  { name: 'the section ignores its switch', fn: 'public.hr_temper_steps_view(uuid,integer)', find: "  if not public.hr_flag_on('temper_steps') then return null; end if;\n", repl: '', want: /^TP-0/, test: press },
  { name: 'the section goes dark when lit', fn: 'public.hr_temper_steps_view(uuid,integer)', find: "  if not public.hr_flag_on('temper_steps') then return null; end if;\n", repl: '  return null;\n', want: /^TP-1/, test: press },
  { name: 'the hunt reads no rank', fn: 'public.hr_temper_steps_of(uuid,integer)', find: "  if not public.hr_flag_on('temper_steps') then return '{}'::jsonb; end if;", repl: "  return '{}'::jsonb;", want: /^TP-2/, test: bothPaths },
  { name: 'the pane shows while dark', edits: [['src/shell/windows/temper-pane.js', '  if (!steps) return null;\n', '  if (!steps) return { rows: [] };\n']], want: /^TP-0/, test: press },
  { name: 'the press sends a price it never showed', edits: [['src/shell/windows/temper-pane.js', 'rankTemper(account, cs, r.slot, r.fee)', 'rankTemper(account, cs, r.slot, r.fee + 1)']], want: /^TP-1/, test: press },
  { name: 'the first press never asks', edits: [['src/shell/windows/temper-pane.js', '  if (asksFirst(sc, { key: askKey(r), words: askWords(cs, r) })) { repaint(); return true; }\n', '']], want: /^TP-1/, test: press },
  { name: 'a re-seat is sent as a rank', edits: [['src/shell/windows/temper-pane.js', "  if (r.kind === 'seat') runIntent(", '  if (false) runIntent(']], want: /^TP-1/, test: press },
  { name: 'the answer\'s envelope is dropped', edits: [['src/session/temper-intents.js', 'await cs.load(isObj(b.envelope) ? b.envelope : null);', 'void 0;']], want: /^TP-1/, test: press },
  { name: 'salts short go unsaid', edits: [['src/shell/windows/temper-pane.js', "kind === 'rank' && held < q.kits ?", 'false ?']], want: /^TP-1/, test: press },
  { name: 'the quote loses its kit', edits: [['src/session/item-sections.js', "kitsOwed: !kit || q.kits_owed !== false", 'kitsOwed: true']], want: /^TP-1/, test: press },
  { name: 'the pane offers Temper mid-hunt', edits: [['src/shell/windows/temper-pane.js', 'const hunting = outHunting(cs);', 'const hunting = false;']], want: /^TP-3/, test: press },
  { name: 'a refusal loses the verb\'s words', edits: [['src/session/temper-intents.js', 'return Object.assign(refusalOf(ans || {}), { verb });', 'return refusalOf(ans || {});']], want: /^TP-0|^TP-3/, test: press },
];

async function main() {
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    const list = MUTANTS.filter((m) => !only || m.test.name === only);
    for (const m of list) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.fn) {
          const def = await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn]);
          if (!def.replace(/\r/g, '').includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
          await b.db.exec(def.replace(/\r/g, '').replace(m.find, () => m.repl));
        }
        return b;
      };
      const tree = m.edits ? plant(m.edits, ['src']) : null;
      let got = [];
      try { got = await m.test(boot, { root: tree && tree.root }); } catch (e) { got = [(/HARNESS/.test(String(e && e.message)) ? '' : 'THREW ') + String(e && e.message).slice(0, 200)]; }
      finally { if (tree) tree.done(); }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'temper-pane --mutate: ' + escaped + ' ESCAPED' : 'temper-pane --mutate: ' + list.length + '/' + list.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const boot = () => bootReplay();
  const problems = [];
  for (const c of [press, bothPaths].filter((f) => !only || f.name === only)) { problems.push(...await c(boot)); await closeReplays(); }
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'temper-pane: ' + problems.length + ' FAILED' : 'temper-pane: green (dark hides it, a rank and a re-seat in town after one ask each, a reload, the hunt viewed and closed, held off mid-hunt)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main();
