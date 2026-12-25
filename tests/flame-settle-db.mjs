#!/usr/bin/env node
// tests/flame-settle-db.mjs — THE INNER FLAME IN THE SETTLE IS THE SERVER'S, BOTH PATHS (1074-inner-flame-luck.sql, lane/f1-inner-flame,
// backend-architect, 2026-11-27; 20-v030-the-roads.md F1, 21-flame-temper-imbue-loot.md section 1, CLAUDE.md §1, §4 both paths, §6).
//
//   node tests/flame-settle-db.mjs            the guard
//   node tests/flame-settle-db.mjs --mutate   the proof: each planted SQL or edge defect turns its case red
//   node tests/flame-settle-db.mjs --only=hearthPlayed[,dark]   those cases alone (a local re-run; with --mutate, those cases' mutants)
//
// THE MEASURE: the replayed chain (PGlite), the shipped world tick (browser closed, the `fire` door) and the viewed hello (hunt viewed, the
// `viewed` door) through tools/settle-cost.mjs, the real engine, a Level 60 four of steel on Muster Barrows on Steady (trait-pieces-db's),
// each hero its own account, every fire at 12,000 milli-points when its hunt begins
// (FS-2: at the top of a luck step).
//   FS-1 DARK: with the switches turned off (as a later file could set them) the read says no `flame`, the edge proposes no claim, a hunt
//        freezes no luck, burns no Remains and leaves the fire as it was; a commit that carries a claim anyway is refused flame_dark.
//   FS-2 THE DEFAULT STOKE RULE AS SHIPPED, BOTH PATHS (lane/cloud-company-flame): the chain's OWN switches, untouched (1136-arm-traits.sql
//        lights trait_drops, 1160-arm-inner-flame.sql inner_flame: red if either is off at the chain's end); the closed and the viewed hunt
//        from one anchor store the
//        SAME fires (height, Flame XP, carry, Level) and the same Remains burned for every hero; Keep full (the default) burns some and keeps
//        every fire under its room, and never a Remains a trade makes things from (Bones, Big Bones, Grave Dust: they stay for the jobs,
//        the Hearth's Burn takes them by hand); each hero's bag holds exactly what the same hunt on Off holds less what it burned (the gross is the net
//        plus the burn, never more); each hero's hunt journal names its burn; the read hands each hero the luck its hunt froze as it began,
//        after its fire moved to other luck (CONTROL: every fire's luck at the end, on both doors, differs from the frozen one, so a read of the
//        fire as it is now is seen); on Off nothing burns and the fire only burns down.
//   FS-5 THE DROPS AT THE FROZEN LUCK, BOTH PATHS: Rare hours planted short, every fire full when its hunt begins: the closed and the viewed
//        hunt store the same pieces and pity, and the pity differs from the same hunt on an empty fire (the luck reached the roll).
//   FS-3 THE CUT: the same closed hunt settled in 45-second windows stores the same fires, burns and bags as in 90-second windows.
//   FS-4 THE BOUNDS, THROUGH THE REAL COMMIT: a claim the edge proposes, tampered (more of an item than the delta carries, an instant past the
//        hero's span, a seq out of order, a malformed entry), refuses the whole settle with its code and moves no fire; the untampered
//        proposal then lands.
//   FS-6 THE HEARTH, PLAYED (lane/cloud-company-flame; the Hearth panel, src/session/flame-intents.js, src/shell/hearth-model.js): on the
//        chain as shipped a new hero's Bones go on the fire through the real Burn press against the real verbs, the panel's lines are the
//        ones a reload draws, and the fire, the bag and one journal row agree; Off through the real stoke press lands and reloads; with a
//        hero out hunting the stoke press is refused in the panel's words and the rule stays; a full fire refuses the burn and keeps the bag.
//        FS-2 and FS-5 are the browser-closed and hunt-viewed doors of what the stoke rule and the luck do on a hunt.
//   FS-7 SELL THE REST, BOTH PATHS (1250-flame-sell-rest.sql; 21 section 1.4): the stoke rule's sell_rest on Off (all of it is the rest): the
//        closed and the viewed hunt store the same fires, sales and bags; no window is refused (bag_full counts the sold kinds); every hero
//        holds none of the Remains the read hands (what the fire did not burn was sold), the same hunt on Off without sell_rest holds
//        exactly the sold units more, each hunt's sold_gold is its loot_sell rows' gold and the units x the vendor bid, the purse gained it,
//        and every sale row folds into its hour. CONTROL: something sold.
//   FS-8 SELL THE REST NEVER BREAKS AN HONEST gold_out, BOTH PATHS (Security S-112 C-1; 1250's gold_out splice): the engine never sees the
//        settle's sale, so the gold_out proof must read the purse less it. hunt-sessions-settle's thin-purse store hero (store food, floor 0)
//        on its fixture ground, the company fire Off with sell_rest, one of the ground's drops made a Remains the read hands (an hr_flame_fuel
//        row) at Pyre Field's Wraith Veil bid (294, over the dearest store row): a window the engine ends gold_out with a claim of it lands
//        (ok, the session ended gold_out, a loot_sell row paid the bid) on the closed and the viewed read. CONTROL: the same proposal with
//        sell_rest off lands too (the window is honest), and something is claimed.
//
// mutant-anchors: supabase/migrations/1074-inner-flame-luck.sql supabase/functions/hr-accrue/hunt-settle.js src/core/hunt-rewards.js
// mutant-anchors: supabase/migrations/1130-lever-sweep.sql supabase/migrations/1069-gear-phase-b-flame-temper-catalogue.generated.sql
// mutant-anchors: supabase/migrations/1160-arm-inner-flame.sql src/session/flame-intents.js src/shell/hearth-model.js
//   FS-9 THE HELD STOCK, BOTH PATHS (2821-hearth-stock-burn.sql): a stoke rule with `stock_keep` 500, 3,000 Bones in Storage and 400 in the
//        bag: the closed and the viewed hunt store the same fires, bags, Storage and rows; no window is refused; every fire ends within a
//        twentieth of its room of full; each account still holds 500 Bones or more, and what left is what the rows say, folded, and what the
//        hunt says it burned. The same hunt without the key (the default) burns none of it. CONTROL: something burned from Storage.
//
// mutant-anchors: supabase/migrations/1250-flame-sell-rest.sql supabase/migrations/2821-hearth-stock-burn.sql
// ci-step: in-page-6 | Inner Flame in the settle - the walk both paths and any cut, luck frozen per hunt, the claim bounds (1074)
// ci-run: node tests/flame-settle-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/flame-settle-db.mjs --mutate
import { jobRecipes } from '../src/core/trades.js';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { plant } from './hunt-core/fixtures/h1.js';
import { FLAME_FUEL } from '../src/data/inner-flame.js';
import { luckPm } from '../src/core/inner-flame.js';
import { DANGER_GROUNDS } from '../src/data/danger.js';
import { GROUND_PACKS } from '../src/data/grounds/index.js';
import { foldedPacks } from '../tools/pack/whole.mjs';
import { OUT_NAME as FLAME_OUT } from '../tools/gen-flame-temper.mjs';

const MUSTER = 'muster_barrows';
const ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0);
const HELD = 20;
const START_MPTS = 12000;
/* FS-2's start: the last height of its luck step from 1,500 up (the step 44 milli-points wide, a minute's decay 3), so a fire a few Remains feed
   leaves its step upward. At 12,000 the step is 91 wide and the burn and the decay nearly cancel: once Muster's drops under the floor fell
   (qa11-design2) the fires ended 24 to 42 under the start, at the start's own luck, and the read of the fire as it is now looked frozen. */
const STEP_MPTS = (() => { let h = 1500; while (luckPm(h + 1) === luckPm(h)) h++; return h; })();
const GEAR = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });
/* the fuel the server holds: 1069 (tools/gen-flame-temper.mjs) renders the whole view, the scale grounds of the packs it folds, so a
   staged pack's Remains (the Roost's dragon bones and scale) burn only once that pack ships (lane/flame-temper-shipped-packs) */
const FOLDED = new Set(foldedPacks(FLAME_OUT));
const SERVED_DROPS = new Set(GROUND_PACKS.filter((p) => FOLDED.has(p.id) && Object.prototype.hasOwnProperty.call(DANGER_GROUNDS, p.id))
  .flatMap((p) => Object.values(p.monsters || {}).flatMap((m) => (m.drops || []).map((d) => d.id))));
const FUEL = FLAME_FUEL.map((r) => r.item).filter((item) => SERVED_DROPS.has(item));
/* (lane/sig-flame) what a trade makes things from (the job recipes' inputs: Bones, Big Bones, Grave Dust) stays off the fire's stoke rule */
const TRADE_INPUTS = new Set(jobRecipes().flatMap((j) => Object.keys(j.inputs || {})));
const AUTO_FUEL = FUEL.filter((item) => !TRADE_INPUTS.has(item));
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const exec = (db) => async (text, params) => { await db.exec('set role hr_engine'); try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); } };

/* the plan and held step (trait-pieces-db's), the switches, each account's fire and stoke rule, set before anyone enters */
/* CHAIN: the chain's own switches, untouched (as production holds them once 1136 and 1160 are applied); false: both turned off */
const CHAIN = null;
const fixture = ({ lit = false, keep = 'full', start = START_MPTS, flags = [], sellRest = false, stockKeep = null, storage = 0, bag = 0 }) => async ({ db, uids, asUser, one: q, idem: id }) => {
  for (const uid of uids) {
    await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, $3) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, MUSTER, HELD]);
    await db.query(`insert into public.company_flame (user_id, height_mpts, stoke) values ($1, $2, jsonb_build_object('keep', $3::text, 'own_first', true, 'buy_per_day', 0, 'cap_hours_pm', 0, 'sell_rest', $4::boolean))
                    on conflict (user_id) do update set height_mpts = excluded.height_mpts, stoke = excluded.stoke`, [uid, start, keep, sellRest]);
    if (stockKeep !== null) await db.query("update public.company_flame set stoke = public.hr_flame_stoke_clamp(stoke || jsonb_build_object('stock_keep', $2::int)) where user_id = $1", [uid, stockKeep]);
    if (storage) await db.query("insert into public.account_bank (user_id, item_id, qty) values ($1, 'bones', $2)", [uid, storage]);
    if (bag) await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'bones', $2) on conflict (user_id, slot, item_id) do update set qty = excluded.qty", [uid, bag]);
  }
  await asUser(uids[0]);
  const r = await q(db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['steady', id()]);
  if (!r || r.ok !== true) throw new Error('the stance was refused: ' + JSON.stringify(r).slice(0, 200));
  if (lit !== CHAIN) await db.query("update public.hr_flags set enabled = $1 where key in ('inner_flame', 'trait_drops')", [lit]);
  if (flags.length) await db.query('update public.hr_flags set enabled = true where key = any ($1::text[])', [flags]);
};

const EVIDENCE = [];
async function door(db, which, o = {}) {
  const windowMs = o.windowMs || 90000, windows = o.windows || 4;
  const run = await prepare({ heroes: 4, windows, windowMs, hunt: MUSTER, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: GEAR,
    edgeRoot: o.edgeRoot, beforeEnter: fixture(o) });
  await run.warm();
  for (let w = 2; w <= windows + 1; w++) await run.step(w);
  const inst = (await db.query('select id, refusals from public.hunt_instances where hunt_id = $1', [MUSTER])).rows[0];
  return { run, db, inst, users: run.users, sessions: run.sessions };
}

/* what the server stores: every fire, every hunt's flame and every bag's Remains, by seat */
async function stored(db) {
  const fires = (await db.query(`select s.seat, f.height_mpts::text as h, f.flame_points::text as p, f.carry_ms::text as c, f.flame_level as l
      from public.company_flame f join public.hunt_sessions s on s.user_id = f.user_id and s.hunt_id = $1 order by s.seat`, [MUSTER])).rows;
  const hunts = (await db.query(`select s.seat, h.luck_pm, h.top, h.units::text as units, h.burned from public.hunt_flame h
      join public.hunt_sessions s on s.id = h.session_id where s.hunt_id = $1 order by s.seat`, [MUSTER])).rows;
  const bags = (await db.query(`select s.seat, i.item_id, i.qty::text as qty from public.player_inventory i
      join public.hunt_sessions s on s.user_id = i.user_id and s.slot = i.slot and s.hunt_id = $1 where i.item_id = any ($2::text[]) order by s.seat, i.item_id`, [MUSTER, FUEL])).rows;
  const journal = (await db.query(`select s.seat, l.meta->'flame'->'burned' as burned from public.player_ledger l
      join public.hunt_sessions s on s.id = l.session_id and s.hunt_id = $1 where l.meta ? 'flame' order by s.seat, l.id`, [MUSTER])).rows;
  return { fires, hunts, bags, journal };
}
const canon = (x) => JSON.stringify(x);
const bagOf = (rows, seat) => Object.fromEntries(rows.filter((r) => r.seat === seat).map((r) => [r.item_id, Number(r.qty)]));

async function dark(boot) {
  const problems = [];
  const r = await door((await boot()).db, 'fire', { lit: false });
  if (Number(r.inst.refusals) !== 0) problems.push('FS-1 ' + r.inst.refusals + ' window(s) refused');
  const read = await one(r.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [r.users[0]]);
  if (!read || read.open !== true) return [...problems, 'FS-1 CONTROL: the hunt is not open'];
  if (read.instance.flame !== null) problems.push('FS-1 the read says flame ' + JSON.stringify(read.instance.flame));
  const s = await stored(r.db);
  if (s.hunts.length || s.journal.length || s.fires.some((f) => Number(f.h) !== START_MPTS || Number(f.p) !== 0)) problems.push('FS-1 a dark hunt moved a fire: ' + canon(s).slice(0, 300));
  if (!s.bags.some((b) => Number(b.qty) > 0)) problems.push('FS-1 CONTROL: no Remains dropped');
  const M = await (await import('./hunt-sessions-settle.mjs')).HARNESS.loadEdge((await import('./hunt-sessions-settle.mjs')).HARNESS.ROOT);
  const nowMs = Number(await one(r.db, 'select floor(extract(epoch from now()) * 1000)::bigint'));
  const plan = await M.HS.readHuntSettle({ exec: exec(r.db), user: r.users[0], slot: 0, atMs: nowMs }, 'tick');
  if (plan.answer) return [...problems, 'FS-1 CONTROL: no window to propose (' + plan.answer.reason + ')'];
  const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
  if (!p.commit) return [...problems, 'FS-1 CONTROL: nothing proposed (' + p.out.reason + ')'];
  if (p.commit.members.some((m) => 'flame' in m)) problems.push('FS-1 the edge proposed a claim on a dark read');
  const forged = { ...p.commit, members: p.commit.members.map((m, i) => (i ? m : { ...m, flame: [] })) };
  const res = await M.HS.commitHuntSettle(exec(r.db), { ...forged, project: null });
  if (!res || res.ok !== false || res.error !== 'flame_dark') problems.push('FS-1 a dark commit carrying a claim answered ' + canon(res).slice(0, 160));
  return problems;
}

async function bothPaths(boot, o = {}) {
  const problems = [];
  const edge = o.edits && o.edits.length ? plant(o.edits, ['supabase/functions/hr-accrue']) : null;
  try {
    const closed = await door((await boot()).db, 'fire', { lit: CHAIN, start: STEP_MPTS, edgeRoot: edge && edge.root });
    const viewed = await door((await boot()).db, 'viewed', { lit: CHAIN, start: STEP_MPTS, edgeRoot: edge && edge.root });
    const off = await door((await boot()).db, 'fire', { lit: CHAIN, keep: 'off', start: STEP_MPTS, edgeRoot: edge && edge.root });
    /* (lane/cloud-company-flame) THE SWITCHES AS SHIPPED: the chain lights the flame and the roll it feeds */
    const sw = Object.fromEntries((await closed.db.query("select key, enabled from public.hr_flags where key in ('inner_flame', 'trait_drops')")).rows.map((x) => [x.key, x.enabled]));
    if (sw.inner_flame !== true || sw.trait_drops !== true) problems.push('FS-2 the chain ends with the switches ' + JSON.stringify(sw) + ': v0.3.0 lights inner_flame (1160-arm-inner-flame.sql) and trait_drops (1136-arm-traits.sql)');
    for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed], ['Off', off]]) if (Number(r.inst.refusals) !== 0) problems.push('FS-2 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
    const a = await stored(closed.db), b = await stored(viewed.db), z = await stored(off.db);
    const burned = a.hunts.reduce((n, h) => n + Number(h.units), 0);
    EVIDENCE.push('FS-2 Keep Full burned ' + burned + ' Remains over ' + a.hunts.length + ' hunts; fires ' + a.fires.map((f) => f.h).join('/') + ' mpts from ' + STEP_MPTS + '; doors ' + (canon(a) === canon(b) ? 'identical' : 'DIFFER') + '; Off fires ' + z.fires.map((f) => f.h).join('/'));
    if (canon(a) !== canon(b)) problems.push('FS-2 the doors stored different fires:\n      closed ' + canon(a).slice(0, 400) + '\n      viewed ' + canon(b).slice(0, 400));
    if (!(burned > 0) || a.hunts.length !== 4) problems.push('FS-2 CONTROL: Keep Full burned ' + burned + ' Remains over ' + a.hunts.length + ' frozen hunts');
    const room = Number(await one(closed.db, 'select public.hr_flame_room_mpts(1)'));
    if (a.fires.some((f) => Number(f.h) > room)) problems.push('FS-2 a fire stands over its room ' + room + ': ' + canon(a.fires));
    /* the gross is the net plus the burn: the same hunt on Off holds exactly the burned Remains more */
    for (const h of a.hunts) {
      const net = bagOf(a.bags, h.seat), gross = bagOf(z.bags, h.seat);
      for (const item of FUEL) {
        if ((gross[item] || 0) !== (net[item] || 0) + (h.burned[item] || 0)) { problems.push('FS-2 seat ' + h.seat + ' ' + item + ': Off holds ' + (gross[item] || 0) + ', Keep Full ' + (net[item] || 0) + ' and burned ' + (h.burned[item] || 0)); break; }
      }
      const named = a.journal.filter((j) => j.seat === h.seat).reduce((m, j) => { for (const [k, v] of Object.entries(j.burned)) m[k] = (m[k] || 0) + Number(v); return m; }, {});
      if (canon(Object.fromEntries(Object.entries(named).sort())) !== canon(Object.fromEntries(Object.entries(h.burned).map(([k, v]) => [k, Number(v)]).sort()))) problems.push('FS-2 seat ' + h.seat + '\'s journal names ' + canon(named) + ', its hunt burned ' + canon(h.burned));
    }
    /* every hunt row that names a burn folds into its hour (1047's model lists `flame`), never left as detail */
    const unfold = (await closed.db.query(`select l.id from public.player_ledger l where l.meta ? 'flame'
        and coalesce((public.hr_ledger_meta_plan(public.hr_ledger_fold_model(l.kind, l.intent), l.meta)->>'ok')::boolean, false) is not true`)).rows;
    if (unfold.length || !a.journal.length) problems.push('FS-2 ' + unfold.length + ' of ' + a.journal.length + ' burning hunt rows cannot fold into their hour');
    if (z.hunts.some((h) => Number(h.units) !== 0) || z.journal.length || z.fires.some((f) => !(Number(f.h) < STEP_MPTS) || !(Number(f.p) > 0))) problems.push('FS-2 Off burned or did not burn down: ' + canon(z).slice(0, 300));
    /* the luck each hunt rolls at is the one it froze as it began, after its fire moved */
    const want = Number(await one(closed.db, 'select public.hr_flame_luck_pm($1)', [STEP_MPTS]));
    const read = await one(closed.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [closed.users[0]]);
    if (!read || !Array.isArray(read.instance.flame) || JSON.stringify(read.instance.flame) !== JSON.stringify([...AUTO_FUEL].sort())) problems.push('FS-2 a lit read says flame ' + JSON.stringify(read && read.instance.flame) + ', want the fuel no trade uses ' + JSON.stringify([...AUTO_FUEL].sort()));
    /* FS-2 THE TRADES' MATERIALS (the Coordinator's playtest, 2026-12-06: Keep full burned the Bones a rune job needs): no hunt burned one */
    for (const h of a.hunts) for (const item of Object.keys(h.burned || {})) if (TRADE_INPUTS.has(item)) problems.push('FS-2 seat ' + h.seat + ' burned ' + item + ', a trade\'s material, by the stoke rule');
    if (!FUEL.some((item) => TRADE_INPUTS.has(item))) problems.push('FS-2 CONTROL: no served fuel is a trade\'s material, so the spare is not seen');
    for (const m of (read && read.members) || []) if (!m.drops || m.drops.luck_pm !== want) { problems.push('FS-2 the read hands luck ' + canon(m.drops) + ', the hunt froze ' + want); break; }
    if (a.hunts.some((h) => h.luck_pm !== want) || a.fires.every((f) => Number(f.h) === STEP_MPTS) || !(want > 0)) problems.push('FS-2 the frozen luck is not the start fire\'s (' + want + '): ' + canon(a.hunts.map((h) => h.luck_pm)));
    /* CONTROL: some fire ends at other luck than it froze, or a read of the fire as it is now hands the frozen number and nothing above sees it
       (one is enough: the read above flags any member whose luck is not the frozen one. Every one was asked while Keep Full burned the Bones;
       the trades keep them now (lane/sig-flame), the fires move less and two of four end inside their start step) */
    for (const [name, r, s] of [['browser closed', closed, a], ['hunt viewed', viewed, b]]) {
      const now = [];
      for (const f of s.fires) now.push(Number(await one(r.db, 'select public.hr_flame_luck_pm($1)', [f.h])));
      EVIDENCE.push('FS-2 ' + name + ': luck frozen ' + s.hunts.map((h) => h.luck_pm).join('/') + ', at the end ' + now.join('/'));
      if (now.length !== 4 || now.every((l) => l === want)) problems.push('FS-2 CONTROL: ' + name + ': the luck at the end (' + now.join('/') + ', fires ' + s.fires.map((f) => f.h).join('/') + ') must differ from the frozen one (' + want + ', fire ' + STEP_MPTS + ') for some hero');
    }
  } finally { if (edge) edge.done(); }
  return problems;
}

/* FS-7 SELL THE REST, BOTH PATHS (1250-flame-sell-rest.sql): Off (nothing burns, so every Remains the read hands is the rest), with and
   without sell_rest. The mix (some burned, the rest sold) is 1250's own §7(c) */
async function sellRest(boot) {
  const problems = [];
  const sold = async (db) => (await db.query(`select s.seat, h.sold, h.sold_gold::text as g,
      (select coalesce(sum(l.gold), 0)::text from public.player_ledger l where l.session_id = s.id and l.intent = 'loot_sell') as lg,
      (select coalesce(sum(-l.qty), 0)::text from public.player_ledger l where l.session_id = s.id and l.intent = 'loot_sell') as lq,
      (select w.gold::text from public.account_wallet w where w.user_id = s.user_id) as purse
      from public.hunt_flame h join public.hunt_sessions s on s.id = h.session_id where s.hunt_id = $1 order by s.seat`, [MUSTER])).rows;
  const closed = await door((await boot()).db, 'fire', { lit: CHAIN, keep: 'off', sellRest: true });
  const viewed = await door((await boot()).db, 'viewed', { lit: CHAIN, keep: 'off', sellRest: true });
  const kept = await door((await boot()).db, 'fire', { lit: CHAIN, keep: 'off' });
  for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed], ['without sell_rest', kept]]) if (Number(r.inst.refusals) !== 0) problems.push('FS-7 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
  const a = { ...(await stored(closed.db)), sold: await sold(closed.db) }, b = { ...(await stored(viewed.db)), sold: await sold(viewed.db) };
  const z = { ...(await stored(kept.db)), sold: await sold(kept.db) };
  if (canon(a) !== canon(b)) problems.push('FS-7 the doors stored different sales:\n      closed ' + canon(a).slice(0, 400) + '\n      viewed ' + canon(b).slice(0, 400));
  const units = a.sold.reduce((n, s) => n + Number(s.lq), 0);
  EVIDENCE.push('FS-7 Sell the Rest sold ' + units + ' Remains for ' + a.sold.map((s) => s.g).join('/') + ' gold; burned ' + a.hunts.map((h) => h.units).join('/') + '; doors ' + (canon(a) === canon(b) ? 'identical' : 'DIFFER'));
  if (!(units > 0) || a.sold.length !== 4) problems.push('FS-7 CONTROL: sell_rest sold ' + units + ' Remains over ' + a.sold.length + ' hunts');
  if (z.sold.some((s) => Number(s.g) !== 0 || Number(s.lg) !== 0 || Object.keys(s.sold).length)) problems.push('FS-7 without sell_rest something sold: ' + canon(z.sold).slice(0, 300));
  const units0 = (await closed.db.query('select item_id, unit::text as u from public.hr_hunt_vendor_value where item_id = any ($1::text[])', [AUTO_FUEL])).rows;
  const bid = Object.fromEntries(units0.map((r) => [r.item_id, Number(r.u)]));
  for (const s of a.sold) {
    const net = bagOf(a.bags, s.seat), keptBag = bagOf(z.bags, s.seat), h = a.hunts.find((x) => x.seat === s.seat), hz = z.hunts.find((x) => x.seat === s.seat);
    for (const item of AUTO_FUEL) {
      if (net[item]) problems.push('FS-7 seat ' + s.seat + ' still holds ' + net[item] + ' ' + item + ' the fire did not take');
      if ((keptBag[item] || 0) !== (s.sold[item] || 0) + (Number((h.burned || {})[item]) || 0) - (Number((hz.burned || {})[item]) || 0)) {
        problems.push('FS-7 seat ' + s.seat + ' ' + item + ': without sell_rest ' + (keptBag[item] || 0) + ' held, with it ' + (s.sold[item] || 0) + ' sold'); break; }
    }
    const want = Object.entries(s.sold).reduce((g, [item, n]) => g + Number(n) * (bid[item] || 0), 0);
    if (Number(s.g) !== want || Number(s.lg) !== want) problems.push('FS-7 seat ' + s.seat + ': sold ' + canon(s.sold) + ' at the bid is ' + want + ', the hunt says ' + s.g + ', its rows ' + s.lg);
  }
  const gain = a.sold.reduce((g, s) => g + Number(s.g), 0);
  const purse = (rows) => rows.reduce((g, s) => g + Number(s.purse || 0), 0);
  if (gain > 0 && purse(a.sold) - purse(z.sold) <= 0) problems.push('FS-7 the purses did not gain the sale (' + purse(a.sold) + ' with, ' + purse(z.sold) + ' without)');
  const unfold = (await closed.db.query(`select l.id from public.player_ledger l where l.intent = 'loot_sell'
      and coalesce((public.hr_ledger_meta_plan(public.hr_ledger_fold_model(l.kind, l.intent), l.meta)->>'ok')::boolean, false) is not true`)).rows;
  if (unfold.length) problems.push('FS-7 ' + unfold.length + ' sale rows cannot fold into their hour');
  return problems;
}

/* FS-9 THE HELD STOCK, BOTH PATHS (2821-hearth-stock-burn.sql) */
async function heldStock(boot) {
  const problems = [], KEEP = 500, HAD = 3400;
  const o = { lit: CHAIN, storage: 3000, bag: 400 };
  const read = async (r) => ({ ...(await stored(r.db)),
    storage: (await r.db.query(`select s.seat, a.item_id, a.qty::text as qty from public.account_bank a join public.hunt_sessions s on s.user_id = a.user_id and s.hunt_id = $1
      where a.item_id = any ($2::text[]) order by s.seat, a.item_id`, [MUSTER, FUEL])).rows,
    rows: (await r.db.query(`select s.seat, l.qty::text as qty, l.meta from public.player_ledger l join public.hunt_sessions s on s.id = l.session_id and s.hunt_id = $1
      where l.kind = 'shop' and l.intent = 'flame_burn:stock' order by s.seat, l.id`, [MUSTER])).rows });
  const closed = await door((await boot()).db, 'fire', { ...o, stockKeep: KEEP });
  const viewed = await door((await boot()).db, 'viewed', { ...o, stockKeep: KEEP });
  /* the kept number binding: 3,300 of 3,400 leaves the fire far under full */
  const bound = await door((await boot()).db, 'fire', { ...o, stockKeep: 3300 }), bb = await read(bound);
  for (const f of bb.fires) {
    const has = (bagOf(bb.bags, f.seat).bones || 0) + Number((bb.storage.find((x) => x.seat === f.seat && x.item_id === 'bones') || { qty: 0 }).qty);
    if (has < 3300 || !bb.rows.some((x) => x.seat === f.seat)) problems.push('FS-9 seat ' + f.seat + ' keeps ' + has + ' Bones, not 3300, after ' + bb.rows.length + ' burn(s)');
  }
  const off = await door((await boot()).db, 'fire', o);
  for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed], ['without the key', off]]) if (Number(r.inst.refusals) !== 0) problems.push('FS-9 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
  const a = await read(closed), b = await read(viewed), z = await read(off);
  if (canon(a) !== canon(b)) problems.push('FS-9 the doors stored different fires:\n      closed ' + canon(a).slice(0, 500) + '\n      viewed ' + canon(b).slice(0, 500));
  if (z.rows.length || z.storage.length !== 4 || z.storage.some((x) => Number(x.qty) !== 3000)) problems.push('FS-9 without the key the stock moved: ' + canon([z.rows, z.storage]).slice(0, 300));
  const room = Number(await one(closed.db, 'select public.hr_flame_room_mpts(1)'));
  EVIDENCE.push('FS-9 keep ' + KEEP + ' of ' + HAD + ' Bones: fires ' + a.fires.map((f) => f.h).join('/') + ' of ' + room + ' (without it ' + z.fires.map((f) => f.h).join('/') + '), ' + a.rows.map((x) => -x.qty).join('/') + ' burned; doors ' + (canon(a) === canon(b) ? 'identical' : 'DIFFER'));
  if (!a.rows.length || !a.rows.some((x) => Number(x.meta.stored.bones) > 0)) problems.push('FS-9 CONTROL: nothing burned from Storage');
  for (const f of a.fires) {
    if (Number(f.h) > room || Number(f.h) < room - room / 20 - 100) problems.push('FS-9 seat ' + f.seat + "'s fire ends at " + f.h + ' of ' + room);
    const rows = a.rows.filter((x) => x.seat === f.seat), burned = (item) => rows.reduce((n, x) => n + Number(x.meta.items[item] || 0), 0);
    const h = a.hunts.find((x) => x.seat === f.seat), hz = z.hunts.find((x) => x.seat === f.seat), stock = Object.fromEntries(a.storage.filter((x) => x.seat === f.seat).map((x) => [x.item_id, Number(x.qty)]));
    for (const item of FUEL.filter((x) => TRADE_INPUTS.has(x))) {
      const has = (bagOf(a.bags, f.seat)[item] || 0) + (stock[item] || 0), had = (bagOf(z.bags, f.seat)[item] || 0) + (item === 'bones' ? 3000 : 0);
      if (has + burned(item) !== had) problems.push('FS-9 seat ' + f.seat + ' ' + item + ': ' + had + ' without the key, ' + has + ' held and ' + burned(item) + ' burned with it');
      if (has < Math.min(had, KEEP)) problems.push('FS-9 seat ' + f.seat + ' keeps ' + has + ' ' + item + ', not ' + KEEP);
      if (Number((h.burned || {})[item] || 0) !== burned(item)) problems.push('FS-9 seat ' + f.seat + ': the hunt says it burned ' + canon(h.burned) + ', its rows ' + burned(item) + ' ' + item);
    }
    if (rows.some((x) => -Number(x.qty) !== x.meta.units || Object.values(x.meta.items).reduce((n, v) => n + v, 0) !== x.meta.units)) problems.push('FS-9 seat ' + f.seat + ': a row does not add up: ' + canon(rows).slice(0, 200));
    if (!hz || Object.keys(hz.burned || {}).some((k) => TRADE_INPUTS.has(k))) problems.push('FS-9 without the key a trade material burned: ' + canon(hz));
  }
  return problems;
}

/* FS-8 SELL THE REST NEVER BREAKS AN HONEST gold_out (Security S-112 C-1): the reviewer's probe, kept. Without 1250's gold_out term the
   proof reads the purse after the sale credited it and refuses the window end_not_proven; the sixth refusal forfeits the hunt. */
const SALE_ITEM = 'wheat', SALE_BID = 294;   // a Cellar rat's wheat: small_fang retired in the junk cut (src/data/retired-drops.js)
async function sellGoldOut(boot) {
  const problems = [];
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const UID = H.UIDS[0];
  const brief = (r) => canon(r && (r.ok === true ? { ok: true } : { ok: r && r.ok, error: r && r.error, detail: r && r.detail, refusals: r && r.refusals })).slice(0, 200);
  for (const [name, mode] of [['browser closed', 'tick'], ['hunt viewed', 'settle']]) {
    const { db } = await boot();
    await H.pinDice(db);
    const ex = H.makeExec(db);
    const commit = (p) => M.HS.commitHuntSettle(ex, { ...p.commit, project: null });
    let seen = null;
    /* the pinned dice must give one window that ends gold_out on a claim. Which purse does moves with every change to the fights, so each
       whole purse up to 60 is tried, 16 (v0.3.43's) first */
    for (const start of [16, ...Array.from({ length: 58 }, (_, i) => i + 3)]) {
      seen = await H.inTx(db, async () => {
        await db.query('insert into public.hr_flame_fuel (item_id, band) values ($1, 70) on conflict (item_id) do nothing', [SALE_ITEM]);
        await db.query('update public.hr_hunt_vendor_value set unit = $2 where item_id = $1', [SALE_ITEM, SALE_BID]);
        const h = await H.hunter(db, M, { minutesAgo: 25, inv: {}, bag: [], gold: start, level: 3,
          options: { supply_source: 'store', on_empty: 'end', gold_floor: 0,
            slots: [{ action: { type: 'consume', id: 'salted_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 99 }], join: 'and' }] } });
        await db.query(`insert into public.company_flame (user_id, stoke) values ($1, public.hr_flame_stoke_clamp('{"keep": "off", "sell_rest": true}'::jsonb))
                        on conflict (user_id) do update set stoke = excluded.stoke`, [UID]);
        for (const at of H.ticksOf(90000, 20 * 60000)(h.from)) {
          const plan = await M.HS.readHuntSettle({ exec: ex, user: UID, slot: 0, grounds: H.groundsOf(M), atMs: at }, mode);
          if (plan.answer) return null;
          if (!Array.isArray(plan.inst && plan.inst.flame) || !plan.inst.flame.includes(SALE_ITEM)) return { harness: 'the read does not hand ' + SALE_ITEM + ': ' + canon(plan.inst && plan.inst.flame) };
          const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
          if (!p.out.accrued) return null;
          const m0 = p.commit.members[0];
          const endOf = (x) => x && x.ended && x.ended.reason;
          const end = endOf(m0.hunt) || endOf(m0.delta);
          const claimed = (m0.flame || []).filter((c) => c[2] === SALE_ITEM).reduce((n, c) => n + c[3], 0);
          if (end === 'gold_out' && claimed > 0) {
            await db.query('savepoint fs8');
            await db.query(`update public.company_flame set stoke = stoke || '{"sell_rest": false}'::jsonb where user_id = $1`, [UID]);
            const off = await commit(p);
            await db.query('rollback to savepoint fs8');
            const on = await commit(p);
            const sess = (await db.query('select end_reason, refusals from public.hunt_sessions where id = $1', [h.sid])).rows[0];
            const sale = (await db.query(`select count(*)::int as n, coalesce(sum(gold), 0)::text as g from public.player_ledger
                                          where session_id = $1 and intent = 'loot_sell'`, [h.sid])).rows[0];
            return { start, claimed, off, on, sess, sale };
          }
          const r = await commit(p);
          if (!r || r.ok !== true) return { early: brief(r) };
          if (end) return null;
        }
        return null;
      });
      if (seen) break;
    }
    if (!seen) { problems.push('FS-8 CONTROL: ' + name + ': no window ended gold_out with a claim of ' + SALE_ITEM); continue; }
    if (seen.harness) { problems.push('FS-8 HARNESS: ' + seen.harness); continue; }
    if (seen.early) { problems.push('FS-8 CONTROL: ' + name + ': a window before the gold_out one was refused ' + seen.early); continue; }
    EVIDENCE.push('FS-8 ' + name + ': from ' + seen.start + ' g the engine ends gold_out claiming ' + seen.claimed + ' ' + SALE_ITEM + ' (bid ' + SALE_BID
      + '); sell_rest off ' + brief(seen.off) + ', on ' + brief(seen.on) + ', sold ' + seen.sale.g + ' g');
    if (!seen.off || seen.off.ok !== true) problems.push('FS-8 CONTROL: ' + name + ': the gold_out window without sell_rest answered ' + brief(seen.off));
    if (!seen.on || seen.on.ok !== true) problems.push('FS-8 ' + name + ': an honest gold_out window with sell_rest on answered ' + brief(seen.on));
    else if (!seen.sess || seen.sess.end_reason !== 'gold_out' || Number(seen.sess.refusals) !== 0) problems.push('FS-8 ' + name + ': the session ended ' + canon(seen.sess));
    else if (seen.sale.n !== 1 || !(Number(seen.sale.g) >= seen.claimed * SALE_BID)) problems.push('FS-8 ' + name + ': the window journalled ' + canon(seen.sale) + ' (want one loot_sell row of at least ' + seen.claimed * SALE_BID + ' g)');
  }
  return problems;
}

/* FS-5 THE DROPS, BOTH PATHS, AT THE FROZEN LUCK: Rare hours planted short (trait-pieces-db's plant, the pity step planted with them), every
   fire full when its hunt begins; the closed and the viewed hunt store the same pieces and the same pity, and the pity differs from the
   same hunt on an empty fire (the roll read the luck: a miss owes the find at the luck it had) */
const PLANTED = Object.freeze({ rare: 0.005, very_rare: 0.05 });
async function luckRolls(boot) {
  const problems = [];
  const DR = await import('../src/core/drop-rate.js'), DH = await import('../src/data/drop-hours.js'), PARTY = await import('../src/data/party.js');
  const FL = await import('../src/data/inner-flame.js'), DG = await import('../src/data/danger.js'), { HUNT_GROUNDS } = await import('../src/data/hunt-grounds.js');
  const { pityStep } = await import('../tools/gen-trait-pieces.mjs');
  const dh = { ...DH, DROP_HOURS: { ...DH.DROP_HOURS, rarity: { ...DH.DROP_HOURS.rarity,
    rare: { ...DH.DROP_HOURS.rarity.rare, everyHours: PLANTED.rare }, very_rare: { ...DH.DROP_HOURS.rarity.very_rare, everyHours: PLANTED.very_rare } } } };
  const step = Object.fromEntries(['rare', 'very_rare'].map((r) => [r, pityStep({ dr: DR, dh, party: PARTY, flame: FL, danger: DG }, HUNT_GROUNDS[MUSTER], r)]));
  const edge = plant([
    ['src/data/drop-hours.js', 'rare: Object.freeze({ everyHours: 8, valueHours: 20, band', 'rare: Object.freeze({ everyHours: 0.005, valueHours: 20, band'],
    ['src/data/drop-hours.js', 'very_rare: Object.freeze({ everyHours: 80, valueHours', 'very_rare: Object.freeze({ everyHours: 0.05, valueHours']], ['supabase/functions/hr-accrue']);
  const run = async (which, fire) => {
    const { db } = await boot();
    await db.query('update public.hr_piece_grounds set pity_step_rare = $2, pity_step_very_rare = $3 where hunt_id = $1', [MUSTER, step.rare, step.very_rare]);
    const r = await door(db, which, { lit: CHAIN, edgeRoot: edge.root, start: fire });
    const pieces = (await db.query("select s.seat, p.slot, p.base, p.traits, p.step, p.kill_unit, p.at_ms::text as at from public.trait_pieces p"
      + " join public.hunt_sessions s on s.user_id = p.user_id and s.slot = p.found_slot and s.hunt_id = $1 order by s.seat, p.at_ms, p.kill_unit", [MUSTER])).rows;
    const pity = (await db.query("select s.seat, h.rarity, h.misses::text as m from public.hero_pity h"
      + " join public.hunt_sessions s on s.user_id = h.user_id and s.slot = h.slot and s.hunt_id = $1 order by s.seat, h.rarity", [MUSTER])).rows;
    return { r, pieces, pity, luck: (await db.query('select luck_pm from public.hunt_flame order by session_id')).rows.map((x) => x.luck_pm) };
  };
  try {
    const full = 18750;   /* the room at Flame Level 1 (FR-1): the most luck a new company's fire gives */
    const closed = await run('fire', full), viewed = await run('viewed', full), empty = await run('fire', 0);
    for (const [name, x] of [['browser closed', closed], ['hunt viewed', viewed], ['an empty fire', empty]]) if (Number(x.r.inst.refusals) !== 0) problems.push('FS-5 ' + name + ': ' + x.r.inst.refusals + ' window(s) refused');
    EVIDENCE.push('FS-5 a full fire froze luck ' + closed.luck.join('/') + '; ' + closed.pieces.length + ' pieces, doors ' + (canon([closed.pieces, closed.pity]) === canon([viewed.pieces, viewed.pity]) ? 'identical' : 'DIFFER') + '; an empty fire ' + empty.pieces.length + ' pieces');
    if (closed.pieces.length < 2 || closed.luck.some((l) => !(l > 0))) problems.push('FS-5 CONTROL: ' + closed.pieces.length + ' pieces at luck ' + closed.luck.join('/'));
    if (canon([closed.pieces, closed.pity]) !== canon([viewed.pieces, viewed.pity])) problems.push('FS-5 the doors stored different drops at the frozen luck:\n      closed ' + canon([closed.pieces, closed.pity]).slice(0, 300) + '\n      viewed ' + canon([viewed.pieces, viewed.pity]).slice(0, 300));
    if (canon(closed.pity) === canon(empty.pity)) problems.push('FS-5 the lit fire\'s luck never reached the roll: the pity equals the empty fire\'s ' + canon(empty.pity).slice(0, 200));
    if (empty.luck.some((l) => l !== 0)) problems.push('FS-5 an empty fire froze luck ' + empty.luck.join('/'));
  } finally { edge.done(); }
  return problems;
}

async function cut(boot) {
  const problems = [];
  const long = await door((await boot()).db, 'fire', { lit: CHAIN });
  const short = await door((await boot()).db, 'fire', { lit: CHAIN, windowMs: 45000, windows: 9 });
  for (const [name, r] of [['90 s', long], ['45 s', short]]) if (Number(r.inst.refusals) !== 0) problems.push('FS-3 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
  const a = await stored(long.db), b = await stored(short.db);
  const strip = (s) => ({ fires: s.fires, hunts: s.hunts.map((h) => ({ ...h })), bags: s.bags });
  EVIDENCE.push('FS-3 5 windows of 90 s and 10 of 45 s: ' + (canon(strip(a)) === canon(strip(b)) ? 'the same fires, burns and bags' : 'DIFFER'));
  if (canon(strip(a)) !== canon(strip(b))) problems.push('FS-3 the cut moved the fire:\n      90 s ' + canon(strip(a)).slice(0, 400) + '\n      45 s ' + canon(strip(b)).slice(0, 400));
  return problems;
}

async function bounds(boot) {
  const problems = [];
  const { db } = await boot();
  const run = await prepare({ heroes: 4, windows: 6, hunt: MUSTER, door: 'pieces', db, level: 60, anchorMs: ANCHOR, gear: GEAR, beforeEnter: fixture({ lit: CHAIN }) });
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const ex = exec(db);
  let found = null;
  for (let w = 1; w <= 6 && !found; w++) {
    const plan = await M.HS.readHuntSettle({ exec: ex, user: run.users[0], slot: 0, atMs: run.fromMs + w * 90000 }, 'tick');
    if (plan.answer) return ['FS-4 CONTROL: window ' + w + ' skipped (' + plan.answer.reason + ')'];
    const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
    const i = p.commit.members.findIndex((m) => Array.isArray(m.flame) && m.flame.length >= 2);
    if (i >= 0) { found = { p, i }; break; }
    const res = await M.HS.commitHuntSettle(ex, { ...p.commit, project: null });
    if (!res || res.ok !== true) return ['FS-4 CONTROL: window ' + w + ' refused ' + canon(res).slice(0, 160)];
  }
  if (!found) return ['FS-4 CONTROL: no proposal claimed two Remains in 6 windows'];
  const fire = async () => canon((await db.query('select user_id, height_mpts, flame_points, carry_ms from public.company_flame order by user_id')).rows);
  const before = await fire();
  EVIDENCE.push('FS-4 a claim of ' + found.p.commit.members[found.i].flame.length + ' Remains tampered four ways');
  const tamper = (fn) => ({ ...found.p.commit, project: null, members: found.p.commit.members.map((m, j) => (j === found.i ? fn(JSON.parse(JSON.stringify(m))) : m)) });
  for (const [want, fn] of [
    ['flame_over', (m) => { m.flame.push([m.flame[m.flame.length - 1][0], 999999, m.flame[0][2], 50000]); return m; }],
    ['flame_when', (m) => { m.flame[0][0] = m.flame[0][0] + 10 * 3600000; return m; }],
    ['flame_order', (m) => { m.flame[1][1] = m.flame[0][1]; return m; }],
    ['bad_flame', (m) => { m.flame[0] = [m.flame[0][0], m.flame[0][1], 'Bones!', 1]; return m; }]]) {
    const res = await M.HS.commitHuntSettle(ex, tamper(fn));
    if (!res || res.ok !== false || res.error !== want) problems.push('FS-4 a forged ' + want + ' answered ' + canon(res).slice(0, 160));
  }
  if (await fire() !== before) problems.push('FS-4 a refused commit moved a fire');
  const res = await M.HS.commitHuntSettle(ex, { ...found.p.commit, project: null });
  if (!res || res.ok !== true) problems.push('FS-4 the untampered proposal answered ' + canon(res).slice(0, 200));
  if (await fire() === before) problems.push('FS-4 the untampered proposal moved no fire');
  return problems;
}

/* FS-6 THE HEARTH, PLAYED: the real presses (src/session/flame-intents.js) over the real verbs, a hero read as a CharacterSession reads it
   (each section from the envelope it last took), the panel's lines (src/shell/hearth-model.js) against a reload's */
const U6 = '000000c0-0000-4000-a000-0000000f1a06';
const CASTS = { p_item: 'text', p_count: 'integer', p_slot: 'integer', p_idem: 'uuid', p_rule: 'jsonb' };
function overDb(db, uid) {
  const claims = JSON.stringify({ sub: uid, role: 'authenticated' });
  const rpc = async (fn, args) => {
    if (!/^hr_[a-z_]+$/.test(fn)) throw new Error('HARNESS: rpc ' + fn);
    const keys = Object.keys(args);
    await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, claims]);
    try {
      const sql = 'select public.' + fn + '(' + keys.map((k, i) => k + ' => $' + (i + 1) + '::' + CASTS[k]).join(', ') + ') as r';
      const body = (await db.query(sql, keys.map((k) => (args[k] && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k])))).rows[0].r;
      return { ok: true, body };
    } finally { await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)"); }
  };
  const read = () => one(db, 'select public.hr_state_of($1::uuid, 0)', [uid]);
  let env = null;
  const cs = { slot: 0, status: 'ready', read: (k) => (env ? env[k] : undefined),
    load: async (e) => { env = e && typeof e === 'object' ? e : await read(); return true; }, resync: async () => { env = await read(); return true; } };
  return { cs, account: { characters: () => [cs], server: { rpc } }, read };
}
async function hearthPlayed(boot) {
  const problems = [];
  const { db } = await boot();
  const FI = await import('../src/session/flame-intents.js'), FL = await import('../src/session/flame-sections.js');
  const HM = await import('../src/shell/hearth-model.js'), IS = await import('../src/session/item-sections.js'), IW = await import('../src/shell/intent-words.js');
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [U6]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'flame-settle-db FS-6') on conflict (user_id) do nothing", [U6]);
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [U6, JSON.stringify({ sub: U6, role: 'authenticated' })]);
  const made = await one(db, 'select public.hr_create_character(0)');
  await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  if (!made || (made.ok !== true && made.created !== true)) return ['FS-6 HARNESS: the hero was refused ' + canon(made).slice(0, 160)];
  await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'bones', 30) on conflict (user_id, slot, item_id) do update set qty = 30", [U6]);
  const h = overDb(db, U6);
  await h.cs.load(null);
  const panel = (cs) => HM.hearthModel(FL.flameOf(cs), IS.bagOf(cs), false);
  const reload = async () => { const r = overDb(db, U6); await r.cs.load(null); return r.cs; };
  const m0 = panel(h.cs);
  if (!m0) return ['FS-6 the chain as shipped sends no flame section (1160-arm-inner-flame.sql lights it): the Hearth panel shows nothing'];
  const bones = m0.remains.find((r) => r.id === 'bones');
  if (!bones || bones.qty !== 30 || !bones.canBurn) problems.push('FS-6 the panel offers ' + canon(m0.remains));
  /* Burn: the real press, the server's counts, the panel from the answer equal to a reload's */
  const top = Number(await one(db, 'select public.hr_flame_top_of($1::uuid)', [U6]));
  const worth = Number(await one(db, "select public.hr_flame_worth_mpts(30, (select band from public.hr_flame_fuel where item_id = 'bones'), $1)", [top]));
  const b = await FI.burnRemains(h.account, h.cs, 'bones', 30);
  const fire = async () => Number(await one(db, 'select height_mpts from public.company_flame where user_id = $1', [U6]));
  const held = async () => Number((await one(db, "select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = 'bones'", [U6])) || 0);
  if (!b.ok || b.burned !== 30 || b.kept !== 0) problems.push('FS-6 Burn answered ' + canon(b).slice(0, 200));
  if (await fire() !== worth || !(worth > 0) || await held() !== 0) problems.push('FS-6 the fire stands at ' + (await fire()) + ' (want ' + worth + ') and the bag holds ' + (await held()) + ' Bones');
  const after = panel(h.cs), again = panel(await reload());
  if (canon(after) !== canon(again) || FL.flameOf(h.cs).height !== worth || after.remains.some((r) => r.id === 'bones')) problems.push('FS-6 the panel after Burn reads ' + canon(after).slice(0, 240) + ', a reload ' + canon(again).slice(0, 240));
  if (Number(await one(db, "select count(*) from public.player_ledger where user_id = $1 and intent = 'flame_burn:bones:30' and (meta->>'units')::int = 30 and (meta->>'height_after')::bigint = $2", [U6, worth])) !== 1) problems.push('FS-6 the burn is not one journal row naming 30 units and the height');
  /* Off: the real stoke press lands and reloads */
  const k = await FI.setStoke(h.account, h.cs, 'off');
  const keepNow = async () => one(db, "select stoke->>'keep' from public.company_flame where user_id = $1", [U6]);
  const kp = panel(h.cs), kr = panel(await reload());
  if (!k.ok || await keepNow() !== 'off' || FL.flameOf(h.cs).keep !== 'off' || canon(kp.keeps) !== canon(kr.keeps) || !kp.keeps.some((x) => x.keep === 'off' && x.on)) problems.push('FS-6 Off answered ' + canon(k).slice(0, 160) + ', the rule ' + (await keepNow()) + ', the panel ' + canon(kp.keeps));
  /* a hero out hunting: the stoke press is refused in the panel's words, the rule stays */
  await db.query(`insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
                  values ($1, 0, $2, now() - interval '1 hour', now() - interval '1 hour', now() - interval '1 hour', now())`, [U6, MUSTER]);
  const busy = await FI.setStoke(h.account, h.cs, 'full');
  if (busy.ok !== false || busy.error !== 'hunt_open' || IW.refusalText(busy, h.cs) !== 'Not while a hero is hunting' || await keepNow() !== 'off') problems.push('FS-6 the stoke press while hunting answered ' + canon(busy).slice(0, 160) + ' (' + IW.refusalText(busy, h.cs) + '), the rule ' + (await keepNow()));
  await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1 and ended_at is null", [U6]);
  /* a full fire refuses the burn and keeps the bag */
  const room = Number(await one(db, 'select public.hr_flame_room_mpts(1)'));
  await db.query('update public.company_flame set height_mpts = $2 where user_id = $1', [U6, room]);
  await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'bones', 5) on conflict (user_id, slot, item_id) do update set qty = 5", [U6]);
  await h.cs.load(null);
  const fullM = panel(h.cs);
  const nope = await FI.burnRemains(h.account, h.cs, 'bones', 5);
  if (!fullM || !fullM.full || fullM.remains.some((r) => r.canBurn)) problems.push('FS-6 a full fire\'s panel offers ' + canon(fullM && fullM.remains));
  if (nope.ok !== false || nope.error !== 'flame_full' || await held() !== 5 || await fire() !== room) problems.push('FS-6 a burn on a full fire answered ' + canon(nope).slice(0, 160) + ', the bag ' + (await held()) + ', the fire ' + (await fire()));
  EVIDENCE.push('FS-6 30 Bones burned to ' + worth + ' mpts at top Level ' + top + '; Off set and reloaded; the stoke refused hunt_open while hunting; a full fire refused the burn');
  return problems;
}

/* --mutate: a SQL defect planted in a replayed function body, or an edge defect planted on a copy of the edge */
const MUTANTS = [
  { name: 'the settle never walks the fire', fn: 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)',
    find: "if p_members @? '$[*].flame' then perform public.hr_flame_settle(p_instance, v_i.hunt_id, p_members); end if;", repl: 'null;', want: /^FS-2/, test: bothPaths },
  { name: 'a member lands its gross', fn: 'public.hr_flame_net(jsonb)',
    find: "if p_m is null or not (p_m ? 'flame') then return p_m->'delta'; end if;", repl: "return p_m->'delta';", want: /^FS-2/, test: bothPaths },
  { name: 'the roller reads the fire as it is now', fn: 'public.hr_trait_drops_of(uuid,integer)',
    find: "'luck_pm', coalesce(v_l, 0),", repl: "'luck_pm', public.hr_flame_luck_pm(coalesce((select f.height_mpts from public.company_flame f where f.user_id = p_user), 0)),", want: /^FS-2/, test: bothPaths },
  /* the luck no longer reads the height: frozen and now are one number, which only FS-2's control sees */
  { name: 'every height gives one luck', fn: 'public.hr_flame_luck_pm(bigint)',
    find: 'greatest(0, coalesce(p_height, 0)) + r.luck_half_mpts', repl: 'greatest(1, coalesce(p_height, 0)) * 30', want: /^FS-2 CONTROL: (browser closed|hunt viewed): the luck at the end/, test: bothPaths },
  { name: 'a hunt freezes no luck', fn: 'public.hr_flame_session_freeze()',
    find: "if not public.hr_flag_on('inner_flame') then return null; end if;", repl: 'return null;', want: /^FS-2/, test: bothPaths },
  { name: 'the stoke burns a trade\'s material', fn: 'public.hr_hunt_instance_read(uuid,integer)',
    find: '\n                                                                where not exists (select 1 from public.hr_trade_recipes r where r.inputs ? f.item_id)) end,', repl: ') end,', want: /^FS-2/, test: bothPaths },
  { name: 'the walk ignores the stoke rule', fn: 'public.hr_flame_settle(uuid,text,jsonb)',
    find: "select coalesce((r.keeps->>(f.stoke->>'keep'))::int, 0) into v_keep", repl: 'select 1000 into v_keep', want: /^FS-2/, test: bothPaths },
  { name: 'the walk burns every drop at the window end', fn: 'public.hr_flame_walk(bigint,bigint,bigint,jsonb,jsonb,integer,jsonb)',
    find: 'v_at := least(v_end, (v_x->>0)::bigint);', repl: 'v_at := v_end;', want: /^FS-3/, test: cut },
  { name: 'a claim past the delta is trusted', fn: 'public.hr_flame_settle(uuid,text,jsonb)',
    find: "perform public.hr_reject('flame_over',", repl: "perform public.hr_reject_nothing('flame_over',", want: /^FS-4/, test: bounds, prelude: 'create or replace function public.hr_reject_nothing(text, jsonb) returns void language sql as $f$ select null::void $f$;' },
  { name: 'an instant past the span is trusted', fn: 'public.hr_flame_settle(uuid,text,jsonb)',
    find: "perform public.hr_reject('flame_when',", repl: "perform public.hr_reject_nothing('flame_when',", want: /^FS-4/, test: bounds, prelude: 'create or replace function public.hr_reject_nothing(text, jsonb) returns void language sql as $f$ select null::void $f$;' },
  { name: 'the dark switch is ignored', fn: 'public.hr_flame_settle(uuid,text,jsonb)',
    find: "if not public.hr_flag_on('inner_flame') then perform public.hr_reject('flame_dark'); end if;", repl: '', want: /^FS-1/, test: dark },
  /* an edge defect: the engine never notes a drop, so nothing burns */
  { name: 'the engine notes no Remains', edits: [['src/core/hunt-rewards.js', 'if (ctx.flameDrops && ctx.flameDrops.fuel.has(ev.id)) ctx.flameDrops.list.push(', 'if (false) ctx.flameDrops.list.push(']], want: /^FS-2/, test: bothPaths },
  /* the hour fold (1047) does not know the burn, so every hunt row that burned keeps its detail */
  { name: 'the hour fold does not know the flame', fn: 'public.hr_ledger_fold_model(text,text)',
    find: '      "flame": {"burned": {"*": "sum"}},\n', repl: '', want: /^FS-2/, test: bothPaths },
  /* (lane/cloud-company-flame) the switches as shipped: a chain that leaves the flame dark */
  { name: 'the chain leaves inner_flame off', sql: "update public.hr_flags set enabled = false where key = 'inner_flame'", want: /^FS-2/, test: bothPaths },
  { name: 'the chain leaves the Hearth panel dark', sql: "update public.hr_flags set enabled = false where key = 'inner_flame'", want: /^FS-6/, test: hearthPlayed },
  /* the Hearth's verbs: the stoke rule moves under a hunt; the burn ignores the room */
  { name: 'the stoke rule changes while a hero hunts', fn: 'public.hr_flame_stoke_set(jsonb,integer,uuid)',
    find: "  if v_s is not null then\n    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_s)); end if;", repl: '', want: /^FS-6/, test: hearthPlayed },
  { name: 'the burn ignores the room', fn: 'public.hr_flame_burn_units(bigint,integer,bigint,integer,integer)',
    find: 'v_space := greatest(0, public.hr_flame_room_mpts(p_fl) - v_h);', repl: 'v_space := 1000000000000;', want: /^FS-6/, test: hearthPlayed },
  /* the roller hands every hunt no luck: the lit hunt finds what the dark one finds */
  /* (1250) the settle never reads sell_rest: nothing sells */
  { name: 'the settle ignores sell_rest', fn: 'public.hr_flame_settle(uuid,text,jsonb)', find: "if jsonb_typeof(f.stoke->'sell_rest') = 'boolean' and (f.stoke->>'sell_rest')::boolean then", repl: 'if false then', want: /^FS-7/, test: sellRest },
  /* (1250) the member lands the sold units too: minted twice */
  { name: 'the net forgets the sale', fn: 'public.hr_flame_net(jsonb)', find: "v_s := nullif(current_setting('hr.flame_sold', true), '')::jsonb -> (p_m->>'session');", repl: 'v_s := null;', want: /^FS-7/, test: sellRest },
  /* (1250) a sale priced at ten times the bid */
  { name: 'the sale is mispriced', fn: 'public.hr_flame_settle(uuid,text,jsonb)', find: 'v_g := v_g + v_n * v_unit;', repl: 'v_g := v_g + v_n * v_unit * 10;', want: /^FS-7/, test: sellRest },
  /* (1250, S-112 C-1) the gold_out proof reads the purse with the sale in it: an honest gold_out window is refused end_not_proven */
  { name: 'the gold_out proof forgets the sale', fn: 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)',
    find: "\n                           - coalesce((nullif(current_setting('hr.flame_sold_gold', true), '')::jsonb ->> p_user::text)::bigint, 0)", repl: '', want: /^FS-8 (browser closed|hunt viewed): an honest/, test: sellGoldOut },
  /* (2821) held stock never burns, burns with no rule asking for it, or below the kept number */
  { name: 'the settle never burns held stock', fn: 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)', find: 'perform public.hr_flame_stock_burn(v_u, p_members);', repl: 'null;', want: /^FS-9/, test: heldStock },
  { name: 'the kept number is ignored', fn: 'public.hr_flame_stock_burn(uuid,jsonb)', find: 'a.item_id = v_r.item_id), 0) - v_keep;', repl: 'a.item_id = v_r.item_id), 0);', want: /^FS-9 seat \d keeps/, test: heldStock },
  { name: 'a burn leaves Storage as it was', fn: 'public.hr_flame_stock_burn(uuid,jsonb)', find: 'else update public.account_bank set qty = qty - v_take', repl: 'else update public.account_bank set qty = qty', want: /^FS-9 seat/, test: heldStock },
  { name: 'the roller reads no luck', fn: 'public.hr_trait_drops_of(uuid,integer)', find: "'luck_pm', coalesce(v_l, 0),", repl: "'luck_pm', 0,", want: /^FS-5/, test: luckRolls },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
    const picked = MUTANTS.filter((m) => !only.length || only.includes(m.test.name));
    for (const m of picked) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.prelude) await b.db.exec(m.prelude);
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
    console.log(escaped ? 'flame-settle-db --mutate: ' + escaped + ' ESCAPED' : 'flame-settle-db --mutate: ' + picked.length + '/' + picked.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const boot = () => bootReplay();
  /* one case's replays at a time (an unclosed replay is ~300 MB) */
  const problems = [];
  /* --only=<case>[,<case>]: those cases alone (a local re-run of one; the guard is every case) */
  const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
  for (const c of [dark, bothPaths, luckRolls, cut, bounds, hearthPlayed, sellRest, sellGoldOut, heldStock]) {
    if (only.length && !only.includes(c.name)) continue;
    problems.push(...await c(boot)); await closeReplays();
  }
  for (const e of EVIDENCE) console.log('  ' + e);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'flame-settle-db: ' + problems.length + ' FAILED' : only.length ? 'flame-settle-db: green (' + only.join(', ') + ' only)' : 'flame-settle-db: green (dark, the default stoke rule as shipped both paths, the drops at the frozen luck both paths, the cut, the claim bounds through the real commit, the Hearth played, sell the rest both paths, an honest gold_out with sell the rest both paths)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
