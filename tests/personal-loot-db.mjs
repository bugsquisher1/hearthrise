#!/usr/bin/env node
// tests/personal-loot-db.mjs — PERSONAL LOOT IS THE SERVER'S: THE FROZEN RULE, EACH SEAT'S OWN BAG, BOTH PATHS (1076-personal-loot.sql,
// lane/p1-personal-loot, backend-architect, 2026-11-27; 20-v030-the-roads.md section 4 P1 "a viewed and a closed four store the same loot per
// seat", 21-flame-temper-imbue-loot.md section 4, CLAUDE.md §1, §4 both paths, §6). The engine's half is tests/personal-loot-play.mjs.
//
//   node tests/personal-loot-db.mjs            the guard
//   node tests/personal-loot-db.mjs --mutate   the proof: each planted SQL or edge defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite), the shipped world tick (browser closed, the `fire` door) and the viewed hello (hunt viewed,
// the `viewed` door) through tools/settle-cost.mjs, the real engine: a Level 60 four of steel from four accounts on Muster Barrows on Steady.
//   PLD-0 LIVE AS APPLIED (lane/personal-loot-live, 2026-12-05; 1140-arm-personal-loot.sql): the chain end holds the switch ON, and with it
//         untouched a four AND a lone hero, each on both doors (browser closed and hunt viewed, from one anchor), freeze personal_loot true,
//         land every window, store the same bag and journal a seat on both doors, and store other bags than the same heroes dark (each hero
//         rolled its own); the four's finds reach at least two seats. RED if the switch is ever set back off.
//   PLD-1 DARK AND FROZEN (a hunt running when 1140 lit the switch): with the switch dark as the hunt begins the instance freezes
//         personal_loot false and the read hands false; lighting the switch mid-hunt, or an UPDATE that names the column, moves no running
//         instance's rule (the read still hands false).
//   PLD-2 BOTH PATHS: with the switch lit before the four enters, the closed and the viewed hunt from one anchor store the SAME bag for every
//         seat (player_inventory) and journal the same items on each seat's own ledger rows; at least two seats found loot; the read hands
//         true; and the bags differ from the same four dark (the rule moved the loot: each hero rolled its own).
//   PLD-3 PER SEAT, THROUGH THE REAL COMMIT: on a lit hunt, a proposal with one seat's find inflated past that seat's own bound refuses the
//         whole settle value_over and lands nothing; the untampered proposal then lands.
//   PLD-4 A BASE AND ITS CUTS ARE ONE FAMILY (S-110, 1249-gear-cuts-family-bound.sql): on a seat's real window with K kills, a family the
//         ground's kill bounds name at count c (a base with two cuts in hr_item_cuts): the base, its `_reinforced` and its `_fitted` at
//         K x c each (3x the row, every id alone within the base's count) is refused value_over and lands nothing, and so is the base at
//         K x c plus one cut; the same window carrying one cut (one unit of the family) lands, and the cut is in the seat's bag.
//
// mutant-anchors: supabase/migrations/1076-personal-loot.sql supabase/migrations/1140-arm-personal-loot.sql supabase/migrations/1249-gear-cuts-family-bound.sql supabase/functions/hr-accrue/hunt-settle.js
// ci-step: in-page-7 | Personal loot - the instance's frozen rule, each seat's own bag both paths, the per-seat bound through the real commit (1076)
// ci-run: node tests/personal-loot-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/personal-loot-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { plant } from './hunt-core/fixtures/h1.js';

const MUSTER = 'muster_barrows';
const ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0);
const HELD = 20;
const WINDOWS = 4;
const GEAR = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });
const START = Object.freeze({ cooked_shrimp: true });
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const exec = (db) => async (text, params) => { await db.exec('set role hr_engine'); try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); } };

/* the held step and the stance (danger-db's planWith), and the switch as the party enters: `lit` true or false sets it, absent leaves the
   chain's own (PLD-0: as 1140 applied it) */
const fixture = ({ lit }) => async ({ db, uids, asUser, one: q, idem: id }) => {
  for (const uid of uids) {
    await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, $3) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, MUSTER, HELD]);
  }
  await asUser(uids[0]);
  const r = await q(db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['steady', id()]);
  if (!r || r.ok !== true) throw new Error('the stance was refused: ' + JSON.stringify(r).slice(0, 200));
  if (typeof lit === 'boolean') await db.query("update public.hr_flags set enabled = $1 where key = 'personal_loot'", [lit]);
};

const EVIDENCE = [];
async function door(db, which, o = {}) {
  const run = await prepare({ heroes: o.heroes || 4, windows: WINDOWS, hunt: MUSTER, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: GEAR,
    edgeRoot: o.edgeRoot, beforeEnter: fixture(o) });
  await run.warm();
  for (let w = 2; w <= WINDOWS + 1; w++) await run.step(w);
  const inst = (await db.query('select id, refusals, personal_loot, world::text as world from public.hunt_instances where hunt_id = $1', [MUSTER])).rows[0];
  return { run, db, inst, users: run.users };
}

/* each seat's bag, the start kit left out: [[seat, [[item, qty], ...]], ...] in seat order */
const bagsOf = async (db) => {
  const rows = (await db.query(`select s.seat, i.item_id, i.qty::text as qty from public.player_inventory i
      join public.hunt_sessions s on s.user_id = i.user_id and s.slot = i.slot and s.hunt_id = $1 order by s.seat, i.item_id`, [MUSTER])).rows;
  const out = new Map();
  for (const r of rows) { if (START[r.item_id]) continue; if (!out.has(r.seat)) out.set(r.seat, []); out.get(r.seat).push([r.item_id, Number(r.qty)]); }
  return JSON.stringify([...out.entries()]);
};
/* each seat's journalled hunt items, summed over its own ledger rows (a party seat's row carries `items`; a lone hero's settle row the
   compact delta, `delta.i`) */
const journalOf = async (db) => JSON.stringify((await db.query(`select s.seat, x.key as item, sum((x.value #>> '{}')::numeric)::text as qty
    from public.player_ledger l join public.hunt_sessions s on s.id = l.session_id and s.hunt_id = $1
    cross join lateral jsonb_each(case when jsonb_typeof(l.meta->'items') = 'object' then l.meta->'items'
                                       when jsonb_typeof(l.meta->'delta'->'i') = 'object' then l.meta->'delta'->'i' else '{}'::jsonb end) x
   where jsonb_typeof(x.value) = 'number'
   group by s.seat, x.key order by s.seat, x.key`, [MUSTER])).rows.map((r) => [r.seat, r.item, r.qty]));

/* PLD-0: the switch as the chain leaves it (1140 lit it), a four and a lone hero, both doors each, nobody touching the switch */
async function live(boot) {
  const problems = [];
  const { db: first } = await boot();
  const on = await one(first, "select enabled from public.hr_flags where key = 'personal_loot'");
  if (on !== true) problems.push('PLD-0 the chain end holds personal_loot ' + JSON.stringify(on) + ': 1140-arm-personal-loot.sql lights it');
  for (const [who, heroes] of [['four', 4], ['lone hero', 1]]) {
    const closed = await door(who === 'four' ? first : (await boot()).db, 'fire', { heroes });
    const viewed = await door((await boot()).db, 'viewed', { heroes });
    for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) {
      if (Number(r.inst.refusals) !== 0) problems.push('PLD-0 ' + who + ', ' + name + ': ' + r.inst.refusals + ' window(s) refused');
      if (r.inst.personal_loot !== true) problems.push('PLD-0 ' + who + ', ' + name + ': a hunt begun on the chain as applied froze ' + r.inst.personal_loot);
    }
    const read = await one(closed.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [closed.users[0]]);
    if (!read || !read.instance || read.instance.personal_loot !== true) problems.push('PLD-0 ' + who + ': the read hands ' + JSON.stringify(read && read.instance && read.instance.personal_loot));
    const a = await bagsOf(closed.db), b = await bagsOf(viewed.db);
    const ja = await journalOf(closed.db), jb = await journalOf(viewed.db);
    if (a !== b) problems.push('PLD-0 ' + who + ': the doors stored different bags:\n      closed ' + a.slice(0, 300) + '\n      viewed ' + b.slice(0, 300));
    if (ja !== jb) problems.push('PLD-0 ' + who + ': the doors journalled different items a seat:\n      closed ' + ja.slice(0, 300) + '\n      viewed ' + jb.slice(0, 300));
    if (ja === '[]') problems.push('PLD-0 ' + who + ' CONTROL: no seat journalled an item');
    if (closed.inst.world !== viewed.inst.world) problems.push('PLD-0 ' + who + ': the doors stored different worlds');
    const seats = JSON.parse(a).filter(([, items]) => items.length).length;
    if (heroes > 1 && seats < 2) problems.push('PLD-0 four: only ' + seats + ' seat(s) found anything');
    if (heroes === 1) {
      /* a lone hero's personal roll is the whole row on its own stream (l:<unit>), the party roll's on the swing's: the same rate, other dice */
      const dark = await door((await boot()).db, 'fire', { heroes, lit: false });
      const d = await bagsOf(dark.db);
      if (dark.inst.personal_loot !== false) problems.push('PLD-0 lone hero CONTROL: the dark run froze ' + dark.inst.personal_loot);
      if (a === d) problems.push('PLD-0 lone hero: the lit hunt stored the dark hunt\'s bag: nothing rolled personally');
      EVIDENCE.push('PLD-0 lone hero dark bag ' + d.slice(0, 200));
    }
    EVIDENCE.push('PLD-0 ' + who + ' as applied: frozen ' + closed.inst.personal_loot + ' / ' + viewed.inst.personal_loot + ', bags by seat ' + a.slice(0, 220) + (a === b ? ' (both doors identical)' : ' (doors DIFFER)'));
    await closeReplays();
  }
  return problems;
}

async function frozen(boot) {
  const problems = [];
  const r = await door((await boot()).db, 'fire', { lit: false });
  if (Number(r.inst.refusals) !== 0) problems.push('PLD-1 ' + r.inst.refusals + ' window(s) refused');
  const read = await one(r.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [r.users[0]]);
  if (!read || read.open !== true) return [...problems, 'PLD-1 CONTROL: the hunt is not open (' + JSON.stringify(read).slice(0, 120) + ')'];
  if (r.inst.personal_loot !== false || read.instance.personal_loot !== false) problems.push('PLD-1 a dark hunt froze ' + r.inst.personal_loot + ' and the read hands ' + JSON.stringify(read.instance.personal_loot));
  await r.db.query("update public.hr_flags set enabled = true where key = 'personal_loot'");
  const lit = await one(r.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [r.users[0]]);
  if (lit.instance.personal_loot !== false) problems.push('PLD-1 lighting the switch mid-hunt moved the running instance\'s rule (the read hands ' + JSON.stringify(lit.instance.personal_loot) + ')');
  await r.db.query('update public.hunt_instances set personal_loot = true where id = $1', [r.inst.id]);
  const forced = await one(r.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [r.users[0]]);
  if (forced.instance.personal_loot !== false) problems.push('PLD-1 an UPDATE naming the column set the frozen rule (the read hands ' + JSON.stringify(forced.instance.personal_loot) + ')');
  EVIDENCE.push('PLD-1 dark: frozen ' + r.inst.personal_loot + ', read ' + read.instance.personal_loot + ', after a mid-hunt light ' + lit.instance.personal_loot + ', after a forced UPDATE ' + forced.instance.personal_loot);
  return problems;
}

async function bothPaths(boot, o = {}) {
  const problems = [];
  const edge = o.edits && o.edits.length ? plant(o.edits, ['supabase/functions/hr-accrue']) : null;
  try {
    const closed = await door((await boot()).db, 'fire', { lit: true, edgeRoot: edge && edge.root });
    const viewed = await door((await boot()).db, 'viewed', { lit: true, edgeRoot: edge && edge.root });
    const dark = await door((await boot()).db, 'fire', { lit: false, edgeRoot: edge && edge.root });
    for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed], ['dark', dark]]) if (Number(r.inst.refusals) !== 0) problems.push('PLD-2 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
    const a = await bagsOf(closed.db), b = await bagsOf(viewed.db), d = await bagsOf(dark.db);
    const seats = JSON.parse(a).filter(([, items]) => items.length).length;
    EVIDENCE.push('PLD-2 lit bags by seat ' + a.slice(0, 260) + (a === b ? ' (both doors identical)' : ' (doors DIFFER)'));
    EVIDENCE.push('PLD-2 dark bags by seat ' + d.slice(0, 260));
    if (a !== b) problems.push('PLD-2 the doors stored different bags:\n      closed ' + a.slice(0, 400) + '\n      viewed ' + b.slice(0, 400));
    const ja = await journalOf(closed.db), jb = await journalOf(viewed.db);
    if (ja !== jb) problems.push('PLD-2 the doors journalled different items a seat:\n      closed ' + ja.slice(0, 300) + '\n      viewed ' + jb.slice(0, 300));
    if (ja === '[]') problems.push('PLD-2 CONTROL: no seat journalled an item');
    if (seats < 2) problems.push('PLD-2 personal loot: only ' + seats + ' seat(s) found anything');
    if (a === d) problems.push('PLD-2 the lit hunt stored the dark hunt\'s bags: nothing rolled personally');
    if (closed.inst.world !== viewed.inst.world) problems.push('PLD-2 the doors stored different worlds');
    if (closed.inst.personal_loot !== true) problems.push('PLD-2 a hunt begun lit froze ' + closed.inst.personal_loot);
    const read = await one(closed.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [closed.users[0]]);
    if (!read || read.instance.personal_loot !== true) problems.push('PLD-2 a lit read hands ' + JSON.stringify(read && read.instance.personal_loot));
  } finally { if (edge) edge.done(); }
  return problems;
}

async function bounds(boot) {
  const problems = [];
  const { db } = await boot();
  const run = await prepare({ heroes: 4, windows: 8, hunt: MUSTER, door: 'pieces', db, level: 60, anchorMs: ANCHOR, gear: GEAR, beforeEnter: fixture({ lit: true }) });
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const ex = exec(db);
  let found = null;
  for (let w = 1; w <= 8 && !found; w++) {
    const plan = await M.HS.readHuntSettle({ exec: ex, user: run.users[0], slot: 0, atMs: run.fromMs + w * 90000 }, 'tick');
    if (plan.answer) return ['PLD-3 CONTROL: window ' + w + ' skipped (' + plan.answer.reason + ')'];
    const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
    const i = p.commit.members.findIndex((m) => m.delta && m.delta.items && Object.keys(m.delta.items).some((k) => !START[k]));
    if (i >= 0) { found = { p, i }; break; }
    const res = await M.HS.commitHuntSettle(ex, { ...p.commit, project: null });
    if (!res || res.ok !== true) return ['PLD-3 CONTROL: window ' + w + ' refused ' + JSON.stringify(res).slice(0, 160)];
  }
  if (!found) return ['PLD-3 CONTROL: no proposal found an item in 8 windows'];
  const inv = async () => (await db.query('select coalesce(sum(qty), 0)::text as n from public.player_inventory')).rows[0].n;
  const before = await inv();
  const item = Object.keys(found.p.commit.members[found.i].delta.items).find((k) => !START[k]);
  const tampered = { ...found.p.commit, project: null, members: found.p.commit.members.map((m, j) => {
    if (j !== found.i) return m;
    const c = JSON.parse(JSON.stringify(m));
    c.delta.items[item] = 1000000;
    return c;
  }) };
  const res = await M.HS.commitHuntSettle(ex, tampered);
  if (!res || res.ok !== false || res.error !== 'value_over') problems.push('PLD-3 a seat claiming 1,000,000 ' + item + ' answered ' + JSON.stringify(res).slice(0, 160));
  if (await inv() !== before) problems.push('PLD-3 a refused commit moved a bag');
  const ok = await M.HS.commitHuntSettle(ex, { ...found.p.commit, project: null });
  if (!ok || ok.ok !== true) problems.push('PLD-3 CONTROL: the untampered proposal answered ' + JSON.stringify(ok).slice(0, 200));
  EVIDENCE.push('PLD-3 seat ' + found.i + ' claimed 1,000,000 ' + item + ': ' + (res && res.error) + '; the untampered window ' + (ok && ok.ok === true ? 'landed' : 'REFUSED'));
  return problems;
}

/* PLD-4: the family bound, through the real commit (S-110). The seat's real proposal for a window with kills; a family read from the server's own
   rows (hr_item_cuts joined to the ground's kill bounds: a base with two cuts); each forged copy refused value_over with no bag moved; one cut
   added to the real window lands. */
async function family(boot) {
  const problems = [];
  const { db } = await boot();
  const run = await prepare({ heroes: 4, windows: 8, hunt: MUSTER, door: 'pieces', db, level: 60, anchorMs: ANCHOR, gear: GEAR, beforeEnter: fixture({ lit: true }) });
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const ex = exec(db);
  const fam = (await db.query(`select c.base_id as base, max((d.value #>> '{}')::int) as n,
        max(c.cut_id) filter (where c.cut_id like '%\_reinforced') as rf, max(c.cut_id) filter (where c.cut_id like '%\_fitted') as ft
      from public.hr_hunt_kill_bounds b join public.hr_hunt_ground_spawns sp on sp.monster_id = b.monster_id and sp.hunt_id = $1,
           jsonb_each(b.drops) d join public.hr_item_cuts c on c.base_id = d.key
     group by c.base_id having count(distinct c.cut_id) >= 2 and max(c.cut_id) filter (where c.cut_id like '%\_fitted') is not null
     order by 1 limit 1`, [MUSTER])).rows[0];
  if (!fam || !fam.rf || !fam.ft) return ['PLD-4 HARNESS: no armor family with two cuts on ' + MUSTER];
  let found = null;
  for (let w = 1; w <= 8 && !found; w++) {
    const plan = await M.HS.readHuntSettle({ exec: ex, user: run.users[0], slot: 0, atMs: run.fromMs + w * 90000 }, 'tick');
    if (plan.answer) return ['PLD-4 CONTROL: window ' + w + ' skipped (' + plan.answer.reason + ')'];
    const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
    const i = p.commit.members.findIndex((m) => m.delta && m.delta.journal && m.delta.journal.meta && Number(m.delta.journal.meta.kills) >= 1);
    if (i >= 0) { found = { p, i, k: Number(p.commit.members[i].delta.journal.meta.kills) }; break; }
    const res = await M.HS.commitHuntSettle(ex, { ...p.commit, project: null });
    if (!res || res.ok !== true) return ['PLD-4 CONTROL: window ' + w + ' refused ' + JSON.stringify(res).slice(0, 160)];
  }
  if (!found) return ['PLD-4 CONTROL: no proposal carried a kill in 8 windows'];
  const inv = async () => (await db.query('select coalesce(sum(qty), 0)::text as n from public.player_inventory')).rows[0].n;
  const withItems = (add) => ({ ...found.p.commit, project: null, members: found.p.commit.members.map((m, j) => {
    if (j !== found.i) return m;
    const c = JSON.parse(JSON.stringify(m));
    c.delta.items = { ...(c.delta.items || {}) };
    for (const [id, q] of Object.entries(add)) c.delta.items[id] = (Number(c.delta.items[id]) || 0) + q;
    return c;
  }) });
  const cap = found.k * fam.n, before = await inv();
  for (const [what, add] of [['base + _reinforced + _fitted at ' + cap + ' each', { [fam.base]: cap, [fam.rf]: cap, [fam.ft]: cap }],
                             ['the base at ' + cap + ' and one ' + fam.rf, { [fam.base]: cap, [fam.rf]: 1 }],
                             ['the base at ' + cap + ' and one ' + fam.base + '_fine', { [fam.base]: cap, [fam.base + '_fine']: 1 }]]) {
    const res = await M.HS.commitHuntSettle(ex, withItems(add));
    if (!res || res.ok !== false || res.error !== 'value_over') problems.push('PLD-4 a seat with ' + found.k + ' kill(s) landing ' + what + ' answered ' + JSON.stringify(res).slice(0, 200));
    if (await inv() !== before) problems.push('PLD-4 a refused family commit moved a bag');
    EVIDENCE.push('PLD-4 ' + found.k + ' kill(s), ' + fam.base + ' count ' + fam.n + ': ' + what + ' -> ' + (res && (res.error || (res.ok && 'LANDED'))));
  }
  const ok = await M.HS.commitHuntSettle(ex, withItems({ [fam.ft]: 1 }));
  if (!ok || ok.ok !== true) problems.push('PLD-4 the real window carrying one ' + fam.ft + ' (one unit of its family) answered ' + JSON.stringify(ok).slice(0, 200));
  else {
    const held = (await db.query('select coalesce(sum(qty), 0)::int as n from public.player_inventory where user_id = $1 and item_id = $2', [found.p.commit.members[found.i].user, fam.ft])).rows[0];
    if (!held || held.n < 1) problems.push('PLD-4 the landed ' + fam.ft + ' is not in the seat\'s bag');
  }
  EVIDENCE.push('PLD-4 the real window plus one ' + fam.ft + ': ' + (ok && ok.ok === true ? 'landed' : 'REFUSED'));
  return problems;
}

/* --mutate: a SQL defect planted in a replayed function body or the chain end's rows (`sql`, run after the boot), or an edge defect planted
   on a copy of the edge */
const MUTANTS = [
  { name: 'personal loot switched back off (a later file sets the row false)', sql: "update public.hr_flags set enabled = false where key = 'personal_loot'",
    want: /^PLD-0/, test: live },
  { name: 'the read hands the switch, not the frozen rule', fn: 'public.hr_hunt_instance_read(uuid,integer)',
    find: "'personal_loot', v_i.personal_loot,", repl: "'personal_loot', public.hr_flag_on('personal_loot'),", want: /^PLD-1/, test: frozen },
  { name: 'an UPDATE sets the frozen rule', fn: 'public.hr_hunt_loot_freeze()',
    find: 'new.personal_loot := old.personal_loot;', repl: 'null;', want: /^PLD-1/, test: frozen },
  { name: 'the freeze never reads the switch', fn: 'public.hr_hunt_loot_freeze()',
    find: "new.personal_loot := public.hr_flag_on('personal_loot');", repl: 'new.personal_loot := false;', want: /^PLD-2/, test: bothPaths },
  { name: 'the edge never hands the engine the rule', edits: [['supabase/functions/hr-accrue/hunt-settle.js', '    ...(inst.personal_loot === true ? { personalLoot: true } : {}),\n', '']], want: /^PLD-2/, test: bothPaths },
  { name: 'the seat\'s item bound is off', fn: 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
    find: "     where g.qty > v_kills * coalesce((", repl: "     where false and g.qty > v_kills * coalesce((", want: /^PLD-3/, test: bounds },
  /* S-110's hole: each id read at its BASE's count, but never summed (every cut its own bound) */
  { name: 'the family sum dropped (each id alone at its base\'s count)', fn: 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
    find: "       group by 1) g", repl: "       ) g", also: [["select coalesce(c.base_id, e.key) as fam, sum((e.value #>> '{}')::numeric) as qty", "select coalesce(c.base_id, e.key) as fam, (e.value #>> '{}')::numeric as qty"]],
    want: /^PLD-4/, test: family },
  /* the cut map dropped: each id read by itself, so a cut (absent from the base-only kill bounds) is refused however honest */
  { name: 'the cut map dropped (each id read as itself)', fn: 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
    find: "select coalesce(c.base_id, e.key) as fam, sum((e.value #>> '{}')::numeric) as qty", repl: "select e.key as fam, sum((e.value #>> '{}')::numeric) as qty",
    want: /^PLD-4/, test: family },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.fn) {
          const def = await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn]);
          if (!def.replace(/\r/g, '').includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
          let src = def.replace(/\r/g, '').replace(m.find, () => m.repl);
          for (const [f, r] of m.also || []) {
            if (!src.includes(f)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(f.slice(0, 60)));
            src = src.replace(f, () => r);
          }
          await b.db.exec(src);
        }
        if (m.sql) await b.db.exec(m.sql);
        return b;
      };
      let got = [];
      try { got = await m.test(boot, { edits: m.edits || [] }); } catch (e) { got = [(/HARNESS/.test(String(e && e.message)) ? '' : 'THREW ') + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'personal-loot-db --mutate: ' + escaped + ' ESCAPED' : 'personal-loot-db --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const boot = () => bootReplay();
  /* one case's replays at a time (an unclosed replay is ~300 MB) */
  const problems = [];
  for (const c of [live, frozen, bothPaths, bounds, family]) { problems.push(...await c(boot)); await closeReplays(); }
  for (const e of EVIDENCE) console.log('  ' + e);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'personal-loot-db: ' + problems.length + ' FAILED' : 'personal-loot-db: green (live as applied: a four and a lone hero both paths; dark and frozen, each seat\'s own bag both paths, the per-seat bound through the real commit)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
