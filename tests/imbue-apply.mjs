#!/usr/bin/env node
// tests/imbue-apply.mjs — THE IMBUE PRESS PLAYS APPLY, AND THE HUNT PLAYS WHAT IT PUT ON, VIEWED AND CLOSED (lane/imbue-live, systems-engineer,
// 2026-12-05; 1136-imbue-live.sql lights `imbuements`; docs/design/redesign/21-flame-temper-imbue-loot.md sections 3.2, 3.6, 7.3, 10, 11.6.3;
// CLAUDE.md §1, §4 both paths, §6 rule 11).
//
//   node tests/imbue-apply.mjs            the guard
//   node tests/imbue-apply.mjs --mutate   the proof: each planted server, switch or client defect turns its case red
//   node tests/imbue-apply.mjs --only <press|bothPaths>
//
// THE MEASURE: the replayed chain END (PGlite) with no switch forced (the switch is the chain's: 1136 lights it), the REAL client: a
// CharacterSession per hero over a server double that runs each RPC as its player, the Inventory's own imbue block (src/shell/windows/
// inventory/imbue-line.js imbueLineOf, actImbue) and press (src/session/imbue-intents.js), and the shipped hunt doors through
// tools/settle-cost.mjs: a Level 60 pair (a mithril sword and shield tank, a mithril hammer) on Hask's Ford on Steady.
//   IA-1 THE PRESS IN TOWN: the tank's weapon line offers Brute Edge, held 3 in the bag, with what it does for this hero (the card's
//        {pct}: +1.8% damage vs Brutes at Level 60) and Imbue at the server's own fee (hr_imbue_fee at its band); one press is ONE
//        hr_imbue_apply at that fee whose answer is the hero (no re-read: rule 11): the slot wears the Edge for the plain life, the bag holds
//        two, the purse is the fee lighter, one journal row. A second press only ASKS (it names what it replaces and the fee, nothing sent);
//        the next sends and replaces, journalling the hours lost. A reload (a fresh session, hr_load) shows the Edge. The hammer's one
//        Brute Edge sits in the account's Storage: its press takes it from there.
//   IA-2 BOTH PATHS: with the Edges put on by those presses, the closed hunt (90 s windows, the world tick) and the viewed one (30 s, the
//        player's hello) from one anchor store the same world and the same heroes; on both doors each Edge is exactly the hunted span
//        shorter (the timer); every live start point the viewer is handed carries its hero's Edge to the one run-out instant.
//   IA-3 IN TOWN ONLY: with the hunt open the line holds Imbue off and says why (the verb's own words); a press sends nothing; a press
//        forced past the line is refused hunt_open, reads "Leave the hunt to imbue", and moves nothing.
//
// mutant-anchors: supabase/migrations/1136-imbue-live.sql supabase/migrations/1078-imbue-fee-timer.sql
// mutant-anchors: src/shell/windows/inventory/imbue-line.js src/session/imbue-intents.js src/session/item-sections.js
// ci-step: in-page-25 | Imbue live - the Inventory's Imbue press plays apply from the bag and Storage, the hunt viewed and closed, the switch on (1136)
// ci-run: node tests/imbue-apply.mjs
// ci-run: node tools/mutant-gate.mjs node tests/imbue-apply.mjs --mutate
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays, ROOT } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { plant } from './hunt-core/fixtures/h1.js';

const GROUND = 'hasks_ford';
const ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0);
const HELD = 570;
/* the hunt: 180 s, two windows closed (the 90 s flush), six viewed (30 s) */
const SPAN_MS = 180000;
const TANK = Object.freeze({ weapon: 'mithril_sword', shield: 'coppercap_shield', body: 'mithril_platebody', helmet: 'steel_helm' });
const HAMMER = Object.freeze({ weapon: 'mithril_warhammer', shield: null, body: 'mithril_platebody', helmet: 'steel_helm' });
const gearOf = (i) => (i === 0 ? TANK : HAMMER);
const EDGE = 'brute_edge', EDGE_ITEM = 'imbue_brute_edge';
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const settle = async () => { for (let i = 0; i < 400; i++) await new Promise((ok) => setTimeout(ok, 2)); };

/* the client modules, from the tree or a planted copy of it (--mutate) */
async function clientOf(root) {
  const u = (p) => pathToFileURL(join(root, p)).href;
  return { CSN: await import(u('src/session/character-session.js')), IS: await import(u('src/session/item-sections.js')),
    IL: await import(u('src/shell/windows/inventory/imbue-line.js')), II: await import(u('src/session/imbue-intents.js')),
    IW: await import(u('src/shell/intent-words.js')), RW: await import(u('src/data/refusal-words.js')), IMB: await import(u('src/core/imbue.js')),
    W: await import(u('src/shell/imbue-words.js')), T: await import(u('src/render/player-text.js')), F: await import(u('src/render/format.js')) };
}

/* ONE HERO'S CLIENT: a real CharacterSession over a server double that runs each RPC as this player (inside the fixture's transaction while
   it is open, else in a transaction of its own), its timers off (no poll fires into another case's statements); the Inventory's scratch
   with this hero's weapon slot open */
function heroClient(C, db, uid, inTx) {
  const calls = [];
  const as = async (sql, params) => {
    if (!inTx()) await db.query('begin');
    try {
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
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
  const st = { cs, account: { server }, sc: { slot: 'weapon', pending: false, msg: '', msgAt: null, asked: null, menu: null } };
  /* one press of the row's Imbue, as the slot line's click hands it (actions.js onDoll -> actImbue), settled */
  const press = async (id) => { C.IL.actImbue({}, st, 'imbue', { getAttribute: (k) => (k === 'data-imbue' ? id : null) }, () => {}); await settle(); };
  return { cs, st, calls, press, as };
}

const bagQty = (C, cs, id) => { const r = (C.IS.bagOf(cs) || []).find((x) => x.id === id); return r ? r.qty : 0; };
const worn = async (db, uid) => (await db.query('select equip_slot, imbue_id, ms_left::text as ms from public.hero_worn_imbue where user_id = $1 and slot = 0 order by equip_slot', [uid])).rows;
const journal = async (db, uid) => (await db.query(`select intent, gold::text as gold, meta from public.player_ledger where user_id = $1 and intent like 'imbue\\_apply:%' order by id`, [uid])).rows;

/* IA-1: the presses in town, inside the fixture's transaction before anyone enters. `out` collects problems, `ev` evidence. */
async function townPresses(C, { db, uids }, out, ev) {
  const fee = Number(await one(db, 'select public.hr_imbue_fee(band) from public.hr_imbue_rules where imbue_id = $1', [EDGE]));
  const life = C.IMB.lifeMs('plain');
  await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [uids[0], EDGE_ITEM]);
  await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 1) on conflict (user_id, item_id) do update set qty = excluded.qty', [uids[1], EDGE_ITEM]);
  const tank = heroClient(C, db, uids[0], () => true);
  await tank.cs.load();
  const line = C.IL.imbueLineOf(tank.st);
  const row = line && line.list.find((r) => r.id === EDGE);
  const effect = C.W.imbueEffect(EDGE, 70, 60);
  if (!line) { out.push('IA-1 the weapon line offers no imbuement (the section ' + JSON.stringify(tank.cs.read('imbues')) + ')'); return; }
  if (line.worn || !row || line.list.length !== 1 || row.held !== 3 || row.fee !== fee || row.why !== '' || row.effect !== effect || effect !== '+1.8% damage vs Brutes') {
    out.push('IA-1 the weapon line reads ' + JSON.stringify(line) + ', want Brute Edge held 3 at ' + fee + ' gp, ' + effect + ', open');
  }
  const g0 = C.IS.goldOf(tank.cs);
  tank.calls.length = 0;
  await tank.press(EDGE);
  const w1 = C.IS.imbuesOf(tank.cs);
  if (JSON.stringify(tank.calls) !== '["hr_imbue_apply"]' || !w1 || !w1.weapon || w1.weapon.id !== EDGE || w1.weapon.msLeft !== life
      || bagQty(C, tank.cs, EDGE_ITEM) !== 2 || C.IS.goldOf(tank.cs) !== g0 - fee || tank.st.sc.msg !== C.T.t('bag.imbue_done', { name: 'Brute Edge', hours: 20 })) {
    out.push('IA-1 the press sent ' + JSON.stringify(tank.calls) + ' and the hero reads ' + JSON.stringify({ worn: w1, bag: bagQty(C, tank.cs, EDGE_ITEM), gold: C.IS.goldOf(tank.cs), was: g0, fee, line: tank.st.sc.msg }));
  }
  /* the second press asks (what it replaces, the fee) and sends nothing; the next replaces */
  tank.calls.length = 0;
  await tank.press(EDGE);
  const asked = C.T.t('bag.imbue_ask', { name: 'Brute Edge', gold: C.F.gold(fee) });
  if (tank.calls.length || tank.st.sc.msg !== asked || (await journal(db, uids[0])).length !== 1) out.push('IA-1 a replacing press sent ' + JSON.stringify(tank.calls) + ' and says ' + JSON.stringify(tank.st.sc.msg) + ', want only the ask ' + JSON.stringify(asked));
  await tank.press(EDGE);
  const j = await journal(db, uids[0]);
  if (j.length !== 2 || j.some((x) => x.intent !== 'imbue_apply:' + EDGE + ':' + fee || Number(x.gold) !== -fee) || !j[1].meta.replaced || Number(j[1].meta.replaced.ms_lost) !== life
      || bagQty(C, tank.cs, EDGE_ITEM) !== 1) {
    out.push('IA-1 the answered ask journalled ' + JSON.stringify(j) + ' and the bag holds ' + bagQty(C, tank.cs, EDGE_ITEM));
  }
  /* a reload: a fresh session reads the Edge from the server's projection */
  const again = heroClient(C, db, uids[0], () => true);
  await again.cs.load();
  const w2 = C.IS.imbuesOf(again.cs);
  if (!w2 || !w2.weapon || w2.weapon.id !== EDGE || w2.weapon.msLeft !== life) out.push('IA-1 a reload reads ' + JSON.stringify(w2));
  /* the hammer's Edge from the account's Storage */
  const hammer = heroClient(C, db, uids[1], () => true);
  await hammer.cs.load();
  const hl = C.IL.imbueLineOf(hammer.st);
  const hr = hl && hl.list.find((r) => r.id === EDGE);
  if (!hr || hr.held !== 1 || bagQty(C, hammer.cs, EDGE_ITEM) !== 0) out.push('IA-1 the hammer\'s line reads ' + JSON.stringify(hl) + ' (its Edge is in Storage)');
  await hammer.press(EDGE);
  const hw = C.IS.imbuesOf(hammer.cs);
  if (!hw || !hw.weapon || hw.weapon.id !== EDGE || await one(db, 'select qty from public.account_bank where user_id = $1 and item_id = $2', [uids[1], EDGE_ITEM]) !== null) {
    out.push('IA-1 the press from Storage left ' + JSON.stringify({ worn: hw, storage: await one(db, 'select qty from public.account_bank where user_id = $1 and item_id = $2', [uids[1], EDGE_ITEM]), line: hammer.st.sc.msg }));
  }
  for (const c of [tank, again, hammer]) c.cs.close();
  ev.push('IA-1 the line offered Brute Edge at ' + fee + ' gp (' + effect + '); a press put it on for ' + life + ' ms, an ask then a replace journalled ' + j.length + ' rows, a reload reads it, the hammer\'s came from Storage');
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
  const run = await prepare({ heroes: 2, windows, windowMs, hunt: GROUND, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: gearOf, beforeEnter: fixture(C, o.out, o.ev) });
  if (o.enterOnly) return { run, db, users: run.users };
  await run.warm();
  for (let w = 2; w <= windows + 1; w++) await run.step(w);
  const inst = (await db.query('select refusals, world::text as world, ceil(extract(epoch from settled_to) * 1000)::bigint::text as to_ms from public.hunt_instances where hunt_id = $1', [GROUND])).rows[0];
  return { run, db, inst, users: run.users, evidence: which === 'viewed' ? await run.evidence() : null };
}

/* each seat's bag, Level XP, worn rows and its hunt's tally: one text */
const stateOf = async (db) => JSON.stringify((await db.query(`select s.seat, p.level_xp::text as xp,
      (select coalesce(jsonb_agg(jsonb_build_array(i.item_id, i.qty::text) order by i.item_id), '[]'::jsonb) from public.player_inventory i where i.user_id = s.user_id and i.slot = s.slot) as bag,
      (select coalesce(jsonb_agg(jsonb_build_array(w.equip_slot, w.imbue_id, w.ms_left::text) order by w.equip_slot), '[]'::jsonb) from public.hero_worn_imbue w where w.user_id = s.user_id and w.slot = s.slot) as worn,
      (select jsonb_build_array(t.kills::text, t.dealt, t.taken, t.healed) from public.hunt_session_tally t where t.session_id = s.id) as tally
    from public.hunt_sessions s join public.player_state p on p.user_id = s.user_id and p.slot = s.slot
   where s.hunt_id = $1 order by s.seat`, [GROUND])).rows);

/* IA-1 and IA-3: the presses in town, then the hunt open */
async function press(boot, o = {}) {
  const out = [], ev = [];
  const C = await clientOf(o.root || ROOT);
  const r = await door((await boot()).db, 'pieces', C, { out, ev, enterOnly: true });
  if (out.length) return out;
  const db = r.db, uid = r.users[0];
  const fee = Number(await one(db, 'select public.hr_imbue_fee(band) from public.hr_imbue_rules where imbue_id = $1', [EDGE]));
  let tx = false;
  const tank = heroClient(C, db, uid, () => tx);
  await tank.cs.load();
  const line = C.IL.imbueLineOf(tank.st);
  const row = line && line.list.find((x) => x.id === EDGE);
  const why = C.RW.REFUSAL_VERB_WORDS.imbue_apply.hunt_open;
  if (!row || row.why !== why || !line.worn || line.worn.id !== EDGE) out.push('IA-3 with the hunt open the line reads ' + JSON.stringify(line) + ', want Imbue off with ' + JSON.stringify(why));
  const before = JSON.stringify([await worn(db, uid), await journal(db, uid), await one(db, 'select gold::text from public.account_wallet where user_id = $1', [uid])]);
  tank.calls.length = 0;
  await tank.press(EDGE);
  if (tank.calls.length) out.push('IA-3 a press on the held-off Imbue sent ' + JSON.stringify(tank.calls));
  const forced = await C.II.applyImbue(tank.st.account, tank.cs, EDGE, 'weapon', fee);
  const words = C.IW.refusalText(forced, tank.cs);
  if (forced.ok || forced.error !== 'hunt_open' || words !== 'Leave the hunt to imbue') out.push('IA-3 a forced press mid-hunt answered ' + JSON.stringify(forced) + ' reading ' + JSON.stringify(words));
  const after = JSON.stringify([await worn(db, uid), await journal(db, uid), await one(db, 'select gold::text from public.account_wallet where user_id = $1', [uid])]);
  if (after !== before) out.push('IA-3 a refused press moved something: ' + before + ' -> ' + after);
  tank.cs.close();
  ev.push('IA-3 mid-hunt the line holds Imbue off with "' + why + '"; a forced press answered ' + forced.error + ' ("' + words + '") and moved nothing');
  if (!out.length) for (const e of ev) console.log('  ' + e);
  return out;
}

/* IA-2: the hunt both doors play from the presses' Edges */
async function bothPaths(boot, o = {}) {
  const out = [], ev = [];
  const C = await clientOf(o.root || ROOT);
  const closed = await door((await boot()).db, 'fire', C, { out, ev });
  const viewed = await door((await boot()).db, 'viewed', C, { out, ev });
  if (out.length) return out;
  const life = C.IMB.lifeMs('plain');
  for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) {
    if (Number(r.inst.refusals) !== 0) out.push('IA-2 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
    if (Number(r.inst.to_ms) !== ANCHOR + SPAN_MS) out.push('IA-2 CONTROL: ' + name + ' settled to ' + r.inst.to_ms + ', want ' + (ANCHOR + SPAN_MS));
    for (const uid of r.users) {
      const got = JSON.stringify(await worn(r.db, uid));
      const want = JSON.stringify([{ equip_slot: 'weapon', imbue_id: EDGE, ms: String(life - SPAN_MS) }]);
      if (got !== want) out.push('IA-2 ' + name + ': a hero\'s worn rows after ' + SPAN_MS + ' hunted ms are ' + got + ', want ' + want);
    }
  }
  const a = await stateOf(closed.db), b = await stateOf(viewed.db);
  if (closed.inst.world !== viewed.inst.world) out.push('IA-2 the doors stored different worlds');
  if (a !== b) out.push('IA-2 the doors stored different heroes:\n      closed ' + a.slice(0, 300) + '\n      viewed ' + b.slice(0, 300));
  /* every live start point the viewer was handed carries its hero's Edge to the one run-out instant */
  const lives = (viewed.evidence.answers || []).map((x) => x.hunt_live).filter(Boolean);
  let carried = 0;
  for (const live of lives) {
    const self = live.members.find((m) => m.self);
    const e = ((self && self.hero && self.hero.wornImbues) || []).find((w) => w.id === EDGE);
    if (!e || e.untilMs !== ANCHOR + life) out.push('IA-2 a live start point at ' + live.instance.settled_to_ms + ' carries ' + JSON.stringify(e || null));
    else carried++;
  }
  if (!carried) out.push('IA-2 CONTROL: the viewer was handed no live start point');
  ev.push('IA-2 both doors: one world and the same heroes, each Edge ' + SPAN_MS + ' ms shorter; ' + carried + ' live start points carry it to +' + life + ' ms');
  if (!out.length) for (const e of ev) console.log('  ' + e);
  return out;
}

/* --mutate: a defect planted in the replayed chain (a function body, or the switch) or in a copy of the client */
const MUTANTS = [
  { name: 'the switch goes back off', sql: "update public.hr_flags set enabled = false where key = 'imbuements'", want: /^IA-1/, test: press },
  { name: 'the section loses the band lock', fn: 'public.hr_imbues_view(uuid,integer)', find: "    'wearable', (select", repl: "    'wears', (select", want: /^IA-1/, test: press },
  { name: 'the timer counts nothing', fn: 'public.hr_flame_temper_settle()', find: "  if public.hr_flag_on('imbuements') then\n", repl: '  if false then\n', want: /^IA-2/, test: bothPaths },
  { name: 'the press sends a price it never showed', edits: [['src/shell/windows/inventory/imbue-line.js', 'applyImbue(st.account, st.cs, r.id, slot, r.fee)', 'applyImbue(st.account, st.cs, r.id, slot, r.fee + 1)']], want: /^IA-1/, test: press },
  { name: 'a replacing press never asks', edits: [['src/shell/windows/inventory/imbue-line.js', '  if (v.worn && !askStands(sc, askKey(slot, r)))', '  if (false)']], want: /^IA-1/, test: press },
  { name: 'the answer\'s envelope is dropped', edits: [['src/session/imbue-intents.js', 'await cs.load(isObj(b.envelope) ? b.envelope : null);', 'void 0;']], want: /^IA-1/, test: press },
  { name: 'the press goes to another slot', edits: [['src/shell/windows/inventory/imbue-line.js', 'applyImbue(st.account, st.cs, r.id, slot, r.fee)', "applyImbue(st.account, st.cs, r.id, 'helmet', r.fee)"]], want: /^IA-1/, test: press },
  { name: 'the line offers Imbue mid-hunt', edits: [['src/shell/windows/inventory/imbue-line.js', 'const hunting = !!h && !h.ended;', 'const hunting = false;']], want: /^IA-3/, test: press },
  { name: 'a refusal loses the verb\'s words', edits: [['src/session/imbue-intents.js', 'return Object.assign(refusalOf(ans || {}), { verb: VERB });', 'return refusalOf(ans || {});']], want: /^IA-3/, test: press },
];

async function main() {
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    const list = MUTANTS.filter((m) => !only || m.test.name === only);
    for (const m of list) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.sql) await b.db.exec(m.sql);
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
    console.log(escaped ? 'imbue-apply --mutate: ' + escaped + ' ESCAPED' : 'imbue-apply --mutate: ' + list.length + '/' + list.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const boot = () => bootReplay();
  const problems = [];
  for (const c of [press, bothPaths].filter((f) => !only || f.name === only)) { problems.push(...await c(boot)); await closeReplays(); }
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'imbue-apply: ' + problems.length + ' FAILED' : 'imbue-apply: green (the press in town from the bag and Storage, an ask before a replace, a reload, the hunt viewed and closed, held off mid-hunt)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main();
