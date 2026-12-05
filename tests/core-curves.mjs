#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/core-curves.mjs — THE CORE MODEL'S CURVES AGREE IN JS AND POSTGRES.
//
// docs/design/CORE_MODEL.md: Level (kills only, endless), the combat skills'
// uncapped curve, the capped 99 curve of every other skill, max HP / max mana
// from Level and armour weight, the regen rate and the monsters' levels
// are computed in TWO places: src/core/xp.js + src/core/vitals.js (the edge
// engine and the browser's display) and the SQL twins of
// 2026-10-27-core-bodies.sql (hr_char_xp_for_level, hr_char_level,
// hr_skill_xp_for_level, hr_skill_level, hr_max_hp, hr_max_mana,
// hr_vitals_of's regen_pm, hr_monster_level). The server re-validates every hunt
// settle with the SQL half, so one integer of drift refuses a legitimate
// settle (or worse, admits a forged one). This guard replays the chain
// (PGlite) and compares every boundary value, exactly.
//
// AND THE ENVELOPE'S OWN LEVEL (lane/c-level-from-server): the client draws the
// Level from hr_state_of's `level` block { xp, level, into, need } and works
// none of it out, so that block is held to hr_char_level / hr_char_xp_for_level
// at 0, one XP under and on every boundary, and deep into the curve, with the
// Level the vitals are worked from beside it (readEnvelopeLevels).
//
// AND THE ENVELOPE'S SKILL BARS (lane/c-skills-from-server): the skill ledgers draw
// each skill's level and two XP marks from hr_state_of's `skill_levels` section
// (hr_skill_block: { xp, level, into, need }, every skill in the catalogue), so that
// section is held to hr_skill_level / hr_skill_xp_for_level and to this build's
// skill curves at 0, one XP under and on every level boundary (every capped level,
// the combat curve to 120) and past the cap and deep, beside `skills`' own level
// (readEnvelopeSkills); its keys are SKILLS_DEF's, beside one PLANTED capped row (below).
//
// NO SKILL IS CAPPED SINCE THE BENCH CUT (09-crafting 4.17: the trades left SKILLS_DEF for the job slice's own table), but both twins
// keep the capped 99 curve for any skill the catalogue does not call combat (src/core/xp.js isCapped; hr_skill_level's first branch). So
// the probe plants ONE capped catalogue row, PLANTED_CAPPED: the capped curve is compared on it, and its last level must read "Mastered".
//
// AND CURVE-HOLD (2026-11-19; raise-only 2026-11-20): the newest Level curve file (tools/gen-level-curve.mjs)
// takes no live hero's Level; a hero who would read lower refuses it, one a lowered gap lifts applies and
// reads its higher Level, one off the gaps applies (curveHold below).
//
//   node tests/core-curves.mjs              compare; exit 1 on any mismatch
//   node tests/core-curves.mjs --selftest   each planted drift must be named (JS drifts, then
//                                           drifts planted in the database's envelope)
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-8, step "Core model — curves JS = SQL, Level rows, Hearth fuel rate"):
//  THE CORE MODEL (docs/design/CORE_MODEL.md, 2026-10-19): the Level curve, the
//  combat skills' uncapped curve, max HP / mana, the regen rate (no skill's: the old Inner Flame regen is retired) and monster levels
//  agree in JS and SQL on every boundary (core-curves, PGlite replay); the Level
//  curve's server rows are generated from the data (gen-level-curve);
//  a bone burnt in the Great Hearth pays exactly its Inner Flame XP through the real
//  edge accrual, and a boneless creature's fuel pays the same (hearth-fuel-rate); the
//  Hearth's named fuels catalogue is src/data/hearth.js (gen-hearth-catalogue). Each
//  carries its own --selftest / --mutate proof. The Level HOURS (tests/level-curve.mjs) are
//  a step of their own, registered by its header (it plays the engine): T-02 re-aimed 2026-11-22
//  (12-targets 2.6), a Steady four at its held depth earns the hours table +-20%.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import * as XP from '../src/core/xp.js';
import * as VIT from '../src/core/vitals.js';
import { SKILLS_DEF } from '../src/data/skills.js';
import { MONSTERS, monsterLevelOf } from '../src/data/monsters.js';
import { GROUND_PACKS } from '../src/data/grounds/index.js';

const LEVELS = [...Array.from({ length: 120 }, (_, i) => i + 1), 150, 199, 200, 201, 250, 300, 400];
/* the character's Level curve also past them: its late brackets' edges and deep into the last one (it runs forever) */
const CHAR_LEVELS = [...LEVELS, 299, 301, 500, 750, 1000, 2500, 10000];
const COMBAT = Object.keys(SKILLS_DEF).filter((k) => SKILLS_DEF[k].cat === 'combat');
/* the capped skills compared: the catalogue's own (none since the bench cut), else the planted row the probe hero holds (below) */
const PLANTED_CAPPED = 'zz_capped_probe';
const CAPPED = (() => { const own = Object.keys(SKILLS_DEF).filter((k) => SKILLS_DEF[k].cat !== 'combat').slice(0, 2); return own.length ? own : [PLANTED_CAPPED]; })();

/* A CALLED ROW HAS NO SERVER LEVEL (src/data/boss-calls.js): tools/catalogue-rows.mjs gives it no hr_activities row, so no
   combat pointer, fight clamp or renown `is_boss` join names it (live-settlement SETTLE-1c), and hr_monster_level reads 0. The
   one server reader, the settle's Defense bound, is then 0 in a called room, which pays nothing on any route (hunt-rewards.js
   calledSwing). The engine's own level for him (mitigation) never crosses to the server. */
/* THE TRAINING DUMMY (src/data/training.js) has none either, for the same reason: its yard pays Defense at the hero's own Level, never its row's. */
/* A STAGED GROUND PACK'S ROWS (src/data/grounds, status staged; its keyed hall's room rows with it) are in src/data and in no migration
   until tools/pack.mjs ship writes its file (tests/live-settlement.mjs UNSERVED, the same set): nobody can fight one, so the server
   must read 0 for it. A served row that reads 0 is still a disagreement. */
const UNSERVED = new Set(GROUND_PACKS.filter((p) => p.status !== 'open').flatMap((p) => [...Object.keys(p.monsters || {}), ...Object.keys((p.hall && p.hall.monsters) || {})]));
const serverLevelOf = (id) => (MONSTERS[id].called === true || MONSTERS[id].dummy === true || UNSERVED.has(id) ? 0 : monsterLevelOf(MONSTERS[id]));

/* the old Inner Flame skill's XP the regen probe plants: none, Level 2, about Level 15 (22,539), deep */
const REGEN_XP = [0, 15, 22539, 10000000];

/* The JS half, as one object, so --selftest can hand a drifted copy to the same comparison. */
const JS = Object.freeze({
  charXp: XP.charXpForLevel, charLevel: XP.charLevelFromXp,
  skillXp: XP.skillXpForLevel, skillLevel: XP.skillLevelFromXp,
  maxHp: VIT.maxHpFor, maxMana: VIT.maxManaFor, regen: (xp) => VIT.vitalsOf({ levelXp: 0, skills: { inner_flame: xp } }).regenPm,
  monster: serverLevelOf,
});

/** Read every SQL value once (one round trip per family). */
async function readSql(db) {
  const one = async (sql, args) => (await db.query(sql, args)).rows;
  const lv = LEVELS;
  const out = {};
  out.charXp = await one('select l, public.hr_char_xp_for_level(l)::text as v from unnest($1::int[]) l', [CHAR_LEVELS]);
  const xs = [];
  for (const l of CHAR_LEVELS) { const x = XP.charXpForLevel(l); xs.push(x - 1, x, x + 1); }
  out.charLevel = await one('select x::text as x, public.hr_char_level(x) as v from unnest($1::bigint[]) x', [xs.filter((x) => x >= 0).map(String)]);
  out.skill = [];
  for (const s of [...COMBAT, ...CAPPED]) {
    const ls = lv.filter((l) => XP.isCapped(s) ? l <= XP.MAX_LEVEL : true);
    const r = await one('select l, public.hr_skill_xp_for_level($2, l)::text as v from unnest($1::int[]) l', [ls, s]);
    out.skill.push(...r.map((x) => ({ s, l: x.l, v: x.v })));
    const sx = [];
    for (const l of ls) { const x = XP.skillXpForLevel(s, l); sx.push(x - 1, x); }
    const rl = await one('select x::text as x, public.hr_skill_level($2, x) as v from unnest($1::bigint[]) x', [sx.filter((x) => x >= 0).map(String), s]);
    out.skill.push(...rl.map((x) => ({ s, x: x.x, lv: x.v })));
  }
  out.vit = await one(`select l, a, public.hr_max_hp(l, a) as hp, public.hr_max_mana(l, a) as mana
                         from unnest($1::int[]) l, generate_series(0, 6) a`, [lv]);
  /* THE REGEN RATE READS NO SKILL (the old Inner Flame's regen retired, lane/cloud-company-flame): the probe hero holds each XP in
     REGEN_XP on the old skill's row and hr_vitals_of answers its regen_pm, which the JS vitalsOf must equal (1000, the base) */
  await db.exec(`insert into auth.users (id) values ('${ENV_HERO}') on conflict do nothing;
    insert into public.player_state (user_id, slot, version) values ('${ENV_HERO}', 0, 1) on conflict (user_id, slot) do nothing;`);
  out.regen = [];
  for (const x of REGEN_XP) {
    await db.query(`insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, 0, 'inner_flame', $2)
                      on conflict (user_id, slot, skill_id) do update set xp = excluded.xp`, [ENV_HERO, x]);
    const r = await one(`select (public.hr_vitals_of($1, 0)->>'regen_pm')::int as v`, [ENV_HERO]);
    out.regen.push({ p: x, v: r[0].v });
  }
  await db.query(`delete from public.player_skills where user_id = $1`, [ENV_HERO]);
  const ids = Object.keys(MONSTERS);
  out.monster = await one('select m, public.hr_monster_level(m) as v from unnest($1::text[]) m', [ids]);
  out.env = await readEnvelopeLevels(db);
  out.skillEnv = await readEnvelopeSkills(db);
  return out;
}

/* ── THE ENVELOPE'S OWN LEVEL (lane/c-level-from-server) ───────────────────────────────────────────────────
   The client draws the Level, the XP ring and every Level gate from hr_state_of's `level` block and works none of it out
   (src/session/character-sections.js levelOf; on 2026-11-10 its own copy of the curve said Level 20 for a hero the server
   fought as 19). So the block IS the contract, and it is held here against the server's own curve functions: one probe
   hero is set to each XP in ENV_XP and its whole envelope read back. */
const ENV_HERO = '1e0e1000-0000-4000-8000-0000000c0de5';
/* 0; every Level's boundary up to 60 and each curve bracket's first Level, one XP under it and on it; deep Levels; a huge one. */
const ENV_XP = (() => {
  const at = new Set([0, 1]);
  const edges = [...Array.from({ length: 59 }, (_, i) => i + 2), ...XP.levelCurveRows().map((r) => r.from), 120, 150, 299, 300, 301, 1000];
  for (const l of edges) { const x = XP.charXpForLevel(l); if (x > 0) at.add(x - 1); at.add(x); }
  at.add(XP.charXpForLevel(1000) + 123456789);
  at.add(XP.charXpForLevel(10000) + 987654321);   // about 1.6e14: deep in the last bracket, whole numbers still exact
  return [...at].sort((a, b) => a - b);
})();

/** One row per ENV_XP: what hr_state_of projected for a hero holding that Level XP, beside the server's curve functions' own answers. */
async function readEnvelopeLevels(db) {
  await db.exec(`insert into auth.users (id) values ('${ENV_HERO}') on conflict do nothing;
    insert into public.player_state (user_id, slot, version) values ('${ENV_HERO}', 0, 1) on conflict (user_id, slot) do nothing;
    create temp table if not exists hr_env_level_probe (x bigint primary key, env jsonb);
    truncate hr_env_level_probe;
    do $probe$
    declare v_x bigint;
    begin
      foreach v_x in array array[${ENV_XP.join(', ')}]::bigint[] loop
        update public.player_state set level_xp = v_x where user_id = '${ENV_HERO}' and slot = 0;
        insert into hr_env_level_probe values (v_x, public.hr_state_of('${ENV_HERO}', 0));
      end loop;
    end $probe$;`);
  return (await db.query(`select p.x::text as x, p.env->'level' as block, p.env->'vitals'->'level' as vitals, p.env->'state'->'level_xp' as state_xp,
           f.lv as fn, public.hr_char_xp_for_level(f.lv)::text as lo, public.hr_char_xp_for_level(f.lv + 1)::text as hi
      from hr_env_level_probe p cross join lateral (select public.hr_char_level(p.x) as lv) f order by p.x`)).rows;
}

/* ── THE ENVELOPE'S SKILL BARS (lane/c-skills-from-server) ─────────────────────────────────────────────────
   The ledgers draw a skill's level, its fill and "N XP to L+1" / "Mastered" from hr_state_of's `skill_levels` section and work
   none of it out (src/session/item-sections.js skillLevelsOf). The same probe hero holds a row for every skill; probe i sets each
   skill to the i-th XP of its own list (its last once the list is spent) and reads the envelope back. */
/* every catalogue skill, and the planted capped row when the catalogue holds no capped skill (a cell "Mastered" can be read on) */
const SKILL_IDS = [...Object.keys(SKILLS_DEF), ...CAPPED.filter((s) => !Object.prototype.hasOwnProperty.call(SKILLS_DEF, s))];
const SKILL_XP = Object.fromEntries(SKILL_IDS.map((s) => {
  const at = new Set([0, 1]);
  const top = XP.isCapped(s) ? XP.MAX_LEVEL : 120;
  for (let l = 2; l <= top; l++) { const x = XP.skillXpForLevel(s, l); at.add(x - 1); at.add(x); }
  if (XP.isCapped(s)) at.add(XP.skillXpForLevel(s, XP.MAX_LEVEL) + 123456);
  else { at.add(XP.skillXpForLevel(s, 200) + 5); at.add(XP.skillXpForLevel(s, 300)); }
  return [s, [...at].sort((a, b) => a - b)];
}));
const SKILL_PROBES = Math.max(...Object.values(SKILL_XP).map((a) => a.length));

/** One row per (probe, skill): the section's cell, `skills`' level, and the server's curve functions' own answers for that XP. */
async function readEnvelopeSkills(db) {
  const xs = [];
  /* the planted capped row joins the catalogue (hr_skills holds no capped skill since the bench cut) */
  const PLANT_SQL = SKILL_IDS.filter((s) => !Object.prototype.hasOwnProperty.call(SKILLS_DEF, s))
    .map((s) => `insert into public.hr_skills (skill_id, name, cat) values ('${s}', 'Planted capped skill', 'gathering') on conflict do nothing;`).join(' ');
  for (const s of SKILL_IDS) for (let i = 0; i < SKILL_PROBES; i++) xs.push(`('${s}', ${i}, ${SKILL_XP[s][Math.min(i, SKILL_XP[s].length - 1)]})`);
  await db.exec(`insert into auth.users (id) values ('${ENV_HERO}') on conflict do nothing;
    insert into public.player_state (user_id, slot, version) values ('${ENV_HERO}', 0, 1) on conflict (user_id, slot) do nothing;
    ${PLANT_SQL}
    insert into public.player_skills (user_id, slot, skill_id, xp) select '${ENV_HERO}', 0, s, 0 from unnest(array[${SKILL_IDS.map((s) => `'${s}'`).join(', ')}]) s
      on conflict (user_id, slot, skill_id) do nothing;
    create temp table if not exists hr_env_skill_xp (s text, i int, x bigint, primary key (s, i));
    create temp table if not exists hr_env_skill_probe (i int primary key, sl jsonb, sk jsonb);
    truncate hr_env_skill_xp; truncate hr_env_skill_probe;
    insert into hr_env_skill_xp values ${xs.join(', ')};
    do $probe$
    declare v_i int; v_env jsonb;
    begin
      for v_i in 0 .. ${SKILL_PROBES - 1} loop
        update public.player_skills p set xp = t.x from hr_env_skill_xp t
         where p.user_id = '${ENV_HERO}' and p.slot = 0 and p.skill_id = t.s and t.i = v_i;
        v_env := public.hr_state_of('${ENV_HERO}', 0);
        insert into hr_env_skill_probe values (v_i, v_env->'skill_levels', v_env->'skills');
      end loop;
    end $probe$;`);
  return (await db.query(`select p.i, coalesce((select array_agg(k order by k) from jsonb_object_keys(coalesce(p.sl, '{}'::jsonb)) k), '{}') as keys,
           t.s, t.x::text as x, p.sl->t.s as cell, p.sk->t.s->'level' as sk_level,
           f.lv as fn, public.hr_skill_xp_for_level(t.s, f.lv)::text as lo, public.hr_skill_xp_for_level(t.s, f.lv + 1)::text as hi
      from hr_env_skill_probe p join hr_env_skill_xp t on t.i = p.i
      cross join lateral (select public.hr_skill_level(t.s, t.x) as lv) f order by p.i, t.s`)).rows;
}

/** Every way the envelope's `skill_levels` disagrees with the server's own curve functions, `skills` or the engine's curves. */
function compareSkillEnvelope(js, rows) {
  const bad = [];
  const want = [...SKILL_IDS].sort().join(',');
  if (rows.length !== SKILL_PROBES * SKILL_IDS.length) bad.push(`skill_levels: ${rows.length} of ${SKILL_PROBES * SKILL_IDS.length} cells read back`);
  for (const r of rows) {
    const x = Number(r.x), c = r.cell, lo = Number(r.lo), hi = Number(r.hi);
    const at = `skill_levels at ${r.s} ${r.x} XP: `;
    if ([...r.keys].join(',') !== want) { bad.push(at + `the section's skills are [${[...r.keys].join(',')}], SKILLS_DEF's [${want}]`); continue; }
    if (!c || typeof c !== 'object') { bad.push(at + 'no cell (the ledger would draw no bar)'); continue; }
    if (c.level !== r.fn) bad.push(at + `the cell says level ${c.level}, hr_skill_level ${r.fn}`);
    if (c.xp !== x || c.into !== x - lo || c.need !== hi - lo) bad.push(at + `the cell is ${JSON.stringify(c)}, the curve functions give xp ${x}, into ${x - lo}, need ${hi - lo}`);
    if (!(c.into >= 0) || !(c.need >= 0) || (c.need > 0 && !(c.into < c.need))) bad.push(at + `the marks do not hold the XP: into ${c.into} of ${c.need}`);
    if ((c.need === 0) !== (XP.isCapped(r.s) && c.level >= XP.MAX_LEVEL)) bad.push(at + `need ${c.need} at level ${c.level}: "Mastered" only at a capped skill's last level`);
    if (r.sk_level !== c.level) bad.push(at + `\`skills\` says level ${r.sk_level}, the section ${c.level}`);
    const jl = js.skillLevel(r.s, x), jlo = js.skillXp(r.s, jl), jhi = js.skillXp(r.s, jl + 1);
    if (jl !== c.level || x - jlo !== c.into || jhi - jlo !== c.need) bad.push(at + `the engine's curves (src/core/xp.js) say level ${jl}, ${x - jlo} of ${jhi - jlo}; the cell ${JSON.stringify(c)}`);
  }
  return bad;
}

/** Every disagreement between `js` and the SQL rows, as strings. */
function compare(js, sql) {
  const bad = [];
  const push = (s) => { if (bad.length < 40) bad.push(s); };
  for (const r of sql.charXp) if (String(js.charXp(r.l)) !== r.v) push(`Level ${r.l}: JS needs ${js.charXp(r.l)} XP, SQL ${r.v}`);
  for (const r of sql.charLevel) if (js.charLevel(Number(r.x)) !== r.v) push(`${r.x} Level XP: JS Level ${js.charLevel(Number(r.x))}, SQL ${r.v}`);
  for (const r of sql.skill) {
    if (r.l !== undefined && String(js.skillXp(r.s, r.l)) !== r.v) push(`${r.s} ${r.l}: JS needs ${js.skillXp(r.s, r.l)} XP, SQL ${r.v}`);
    if (r.x !== undefined && js.skillLevel(r.s, Number(r.x)) !== r.lv) push(`${r.s} at ${r.x} XP: JS level ${js.skillLevel(r.s, Number(r.x))}, SQL ${r.lv}`);
  }
  for (const r of sql.vit) {
    if (js.maxHp(r.l, r.a) !== r.hp) push(`max HP at Level ${r.l}, ${r.a} heavy: JS ${js.maxHp(r.l, r.a)}, SQL ${r.hp}`);
    if (js.maxMana(r.l, r.a) !== r.mana) push(`max mana at Level ${r.l}, ${r.a} light: JS ${js.maxMana(r.l, r.a)}, SQL ${r.mana}`);
  }
  for (const r of sql.regen) if (js.regen(r.p) !== r.v || r.v !== 1000) push(`regen with ${r.p} old Inner Flame XP: JS ${js.regen(r.p)}, SQL ${r.v}, want the base 1000`);
  for (const r of sql.monster) {
    const j = js.monster(r.m);
    if ((j ?? null) !== (r.v ?? null)) push(`monster ${r.m}: JS level ${j}, SQL ${r.v}`);
  }
  bad.push(...compareEnvelope(js, sql.env || []).slice(0, 12));
  bad.push(...compareSkillEnvelope(js, sql.skillEnv || []).slice(0, 12));
  return bad;
}

/** Every way the envelope's `level` block disagrees with the server's own curve functions (and the engine's), as strings. */
function compareEnvelope(js, rows) {
  const bad = [];
  if (rows.length !== ENV_XP.length) bad.push(`envelope: ${rows.length} of ${ENV_XP.length} probes read back`);
  for (const r of rows) {
    const x = Number(r.x), b = r.block, lo = Number(r.lo), hi = Number(r.hi);
    const at = `envelope at ${r.x} Level XP: `;
    if (!b || typeof b !== 'object') { bad.push(at + 'hr_state_of projects no `level` block (the client would draw no Level)'); continue; }
    if (b.level !== r.fn) bad.push(at + `the block says Level ${b.level}, hr_char_level ${r.fn}`);
    if (b.xp !== x || b.into !== x - lo || b.need !== hi - lo) bad.push(at + `the block is ${JSON.stringify(b)}, the curve functions give xp ${x}, into ${x - lo}, need ${hi - lo}`);
    if (!(b.need >= 1) || !(b.into >= 0) || !(b.into < b.need)) bad.push(at + `the block's marks do not hold the XP: into ${b.into} of ${b.need}`);
    if (r.vitals !== b.level) bad.push(at + `vitals (max HP and mana) are worked from Level ${r.vitals}, the block says ${b.level}`);
    if (r.state_xp !== x) bad.push(at + `state.level_xp is ${r.state_xp}`);
    if (js.charLevel(x) !== b.level) bad.push(at + `the engine's curve (src/core/xp.js) says Level ${js.charLevel(x)}, the block ${b.level}`);
  }
  return bad;
}

/* Planted drifts: each must be named by compare(). */
const MUTANTS = [
  ['the Level curve\'s cubic term is 21', { charXp: (l) => XP.charXpForLevel(l) + (l - 1) ** 3 }],
  ['the Level is read one low at its boundary', { charLevel: (x) => XP.charLevelFromXp(Math.max(0, x - 1)) }],
  ['the skill curve grows 4.1% a level', { skillXp: (s, l) => (XP.isCapped(s) ? XP.skillXpForLevel(s, l) : Math.floor(XP.skillXpForLevel(s, l) * 1.001 ** l)) }],
  ['a capped skill walks the combat curve', { skillLevel: (s, x) => XP.skillLevelFromXp('melee', x) }],
  ['max HP adds 11 a Level', { maxHp: (l, a) => VIT.maxHpFor(l, a) + Math.max(0, l - 1) }],
  ['light armour adds nothing to mana', { maxMana: (l) => VIT.maxManaFor(l, 0) }],
  ['the old Inner Flame regen comes back', { regen: (x) => { const P = Math.max(1, XP.skillLevelFromXp('inner_flame', x)); return 1000 + Math.floor((1000 * P) / (P + 50)); } }],
  ['an unplaced monster reads its tier one higher', { monster: (m) => serverLevelOf(m) + (Number.isInteger(MONSTERS[m].level) ? 0 : 1) }],
  /* the called rows are compared exactly: one read at his engine level disagrees with the server's 0 (and an hr_activities row
     giving him one, the door SETTLE-1c forbids, disagrees the other way) */
  ['a called row is read at his engine level', { monster: (m) => monsterLevelOf(MONSTERS[m]) }],
];

/* hr_state_of's own text with one edit, re-created (the body is not restated here: whatever file last authored it is read from the catalogue). */
const patchStateOf = (from, to) => `do $plant$
declare v_def text := replace(pg_get_functiondef('public.hr_state_of(uuid,integer)'::regprocedure), chr(13), '');
begin
  if strpos(v_def, $a$${from}$a$) = 0 then raise exception 'core-curves --selftest: the hr_state_of anchor moved: ${from.replace(/'/g, "''")}'; end if;
  execute replace(v_def, $a$${from}$a$, $a$${to}$a$);
end $plant$;`;
/* Planted in the database, inside a transaction that is rolled back: [name, sql]. */
const ENV_DRIFTS = [
  ['the envelope reads the Level one XP late at each boundary', `create or replace function public.hr_level_block(p_xp bigint)
     returns jsonb language sql stable set search_path = public, pg_catalog as $f$
       select jsonb_build_object('xp', x, 'level', lv, 'into', x - public.hr_char_xp_for_level(lv),
                'need', public.hr_char_xp_for_level(lv + 1) - public.hr_char_xp_for_level(lv))
         from (select greatest(0, coalesce(p_xp, 0)) as x, public.hr_char_level(greatest(0, coalesce(p_xp, 0) - 1)) as lv) a $f$;`],
  ['the envelope\'s XP marks are the next Level\'s', `create or replace function public.hr_level_block(p_xp bigint)
     returns jsonb language sql stable set search_path = public, pg_catalog as $f$
       select jsonb_build_object('xp', x, 'level', lv, 'into', x - public.hr_char_xp_for_level(lv),
                'need', public.hr_char_xp_for_level(lv + 2) - public.hr_char_xp_for_level(lv + 1))
         from (select greatest(0, coalesce(p_xp, 0)) as x, public.hr_char_level(p_xp) as lv) a $f$;`],
  ['the envelope carries no level block', patchStateOf("'level', public.hr_level_block(v_st.level_xp),", '')],
  ['the envelope\'s Level is not the Level its vitals are worked from', patchStateOf("'level', public.hr_level_block(v_st.level_xp),", "'level', public.hr_level_block(v_st.level_xp + 100000),")],
];
/* hr_skill_block re-made with one change (plpgsql, as the file installs it): `lv`, `lo` and the jsonb are its three lines. */
const skillBlockWith = ({ lv = 'public.hr_skill_level(p_skill, x)', need = 'public.hr_skill_xp_for_level(p_skill, lv + 1) - lo' } = {}) =>
  `create or replace function public.hr_skill_block(p_skill text, p_xp bigint)
     returns jsonb language plpgsql stable set search_path = public, pg_catalog as $f$
     declare x bigint := greatest(0, coalesce(p_xp, 0)); lv int; lo bigint;
     begin
       lv := ${lv};
       lo := public.hr_skill_xp_for_level(p_skill, lv);
       return jsonb_build_object('xp', x, 'level', lv, 'into', x - lo, 'need', ${need});
     end $f$;`;
/* The skill arm's own drifts, planted in the database and rolled back: [name, sql]. */
const SKILL_DRIFTS = [
  ['a skill\'s level is read one XP late at each boundary', skillBlockWith({ lv: 'public.hr_skill_level(p_skill, greatest(0, x - 1))' })],
  ['a skill\'s XP marks are the next level\'s', skillBlockWith({ need: 'public.hr_skill_xp_for_level(p_skill, lv + 2) - public.hr_skill_xp_for_level(p_skill, lv + 1)' })],
  ['a skill at its cap reads a next level (never Mastered)', skillBlockWith({ need: 'greatest(1, public.hr_skill_xp_for_level(p_skill, lv + 1) - lo)' })],
  ['the envelope carries no skill_levels section', "delete from public.hr_state_sections where key = 'skill_levels';"],
];

/* ── CURVE-HOLD: A CURVE FILE TAKES NO LIVE LEVEL (2026-11-19, the Coordinator's no-Level-loss route; raise-only 2026-11-20) ──────────
   tools/gen-level-curve.mjs's newest file holds every hero's Level on the rows it replaces and refuses itself if one would read LOWER; a
   threshold it lowers lifts the hero standing in the gap (lane/c-levels-7-9: the quitters sit at Levels 7-9, so a no-move rule would never
   apply). Here the file runs again, inside a transaction that is rolled back, over prior rows:
     LOSS   rows one XP a step cheaper than the file's (every Level 2+ threshold under the file's), with a hero on that curve's Level 2: it
            must be refused, naming the one hero
     LIFT   the rows the chain held before it (the last earlier file that wrote hr_level_curve), with a hero on a Level the file lowered (when
            it lowers one): it must apply, and the hero must read the file's higher Level
     STILL  the same rows with only a hero at 0 XP: it must apply
   `fileSql` is the file's text, so --selftest can hand it a copy without the refusal, or with the old no-move rule. */
const HOLD_MOVER = '1e0e1000-0000-4000-8000-00000000a0e1', HOLD_STILL = '1e0e1000-0000-4000-8000-00000000a0e2';
const parseCurveRows = (sql) => {
  const m = /insert into public\.hr_level_curve \(from_level, base_xp, first_xp, rise, bend\) values\s*([\s\S]*?);/.exec(sql);
  return m && [...m[1].matchAll(/\((\d+), (\d+), (\d+), (\d+), (\d+)\)/g)].map((r) => ({ from: +r[1], base: +r[2], first: +r[3], rise: +r[4], bend: +r[5] }));
};
const levelOn = (rows, x) => { let L = 1; while (L < 5000 && XP.xpForLevelOn(rows, L + 1) <= x) L++; return L; };
async function curveHoldCase(db, fileSql, prior, heroes) {
  await db.exec('begin');
  try {
    await db.exec(`delete from public.hr_level_curve;
      insert into public.hr_level_curve (from_level, base_xp, first_xp, rise, bend) values ${prior.map((r) => `(${r.from}, ${r.base}, ${r.first}, ${r.rise}, ${r.bend})`).join(', ')};
      ${heroes.map(([id, x]) => `insert into auth.users (id) values ('${id}') on conflict do nothing;
      insert into public.player_state (user_id, slot, version, level_xp) values ('${id}', 0, 1, ${x}) on conflict (user_id, slot) do update set level_xp = excluded.level_xp;`).join('\n')}`);
    const xs = (await db.query('select level_xp::text as x from public.player_state')).rows.map((r) => Number(r.x));
    const losers = xs.filter((x) => levelOn(prior, x) > XP.charLevelFromXp(x)).length;
    try { await db.exec(fileSql); } catch (e) { return { losers, refused: String(e.message || e), after: null }; }
    /* applied: the Level each planted hero reads on the file's rows, read back before the rollback */
    const after = Object.fromEntries((await db.query(`select user_id::text as id, public.hr_char_level(level_xp)::int as lv from public.player_state
      where user_id in (${heroes.map(([id]) => `'${id}'`).join(', ')})`)).rows.map((r) => [r.id, Number(r.lv)]));
    return { losers, refused: null, after };
  } finally { await db.exec('rollback'); }
}
async function curveHold(db, fileSql) {
  const { chainFiles } = await import('./schema-replay.mjs');
  const { readFile } = await import('node:fs/promises');
  const { OUT_NAME } = await import('../tools/gen-level-curve.mjs');
  const chain = await chainFiles(), at = chain.findIndex(([n]) => n === OUT_NAME);
  if (at < 0) return ['CURVE-HOLD: ' + OUT_NAME + ' is not in the chain'];
  let prior = null;
  for (let i = at - 1; i >= 0 && !prior; i--) prior = parseCurveRows(await readFile(chain[i][1], 'utf8'));
  if (!prior || !prior.length) return ['CURVE-HOLD: no earlier file writes hr_level_curve'];
  const now = XP.levelCurveRows();
  const bad = [];
  /* LOSS: on rows one XP a step cheaper, a hero at that curve's Level 2 reads Level 2 there and Level 1 on the file's rows */
  const cheaper = XP.levelCurveRowsOf({ first: now[0].first - 1, brackets: now.map((r) => ({ from: r.from, rise: r.rise, bend: r.bend })) });
  const lost = XP.xpForLevelOn(cheaper, 2);
  const a = await curveHoldCase(db, fileSql, cheaper, [[HOLD_MOVER, lost], [HOLD_STILL, 0]]);
  if (a.losers !== 1 || !a.refused || !a.refused.includes('1 live hero(es) would lose a Level')) {
    bad.push(`CURVE-HOLD: a hero at ${lost} Level XP (Level ${levelOn(cheaper, lost)} on rows one XP a step cheaper, ${XP.charLevelFromXp(lost)} on these) was not refused naming 1 hero: ${a.refused || 'the file applied'}`);
  }
  /* LIFT: a hero in a gap the file lowered against the rows the chain held before it reads its higher Level, and the file applies */
  let lifted = null;
  for (let L = 2; L < 3000 && lifted === null; L++) { const x = XP.xpForLevelOn(now, L); if (levelOn(prior, x) < XP.charLevelFromXp(x)) lifted = x; }
  if (lifted !== null) {
    const b = await curveHoldCase(db, fileSql, prior, [[HOLD_MOVER, lifted], [HOLD_STILL, 0]]);
    if (b.refused) bad.push(`CURVE-HOLD: a hero the file lifts (${lifted} Level XP: Level ${levelOn(prior, lifted)} before, ${XP.charLevelFromXp(lifted)} on these) refused the file: ${b.refused.slice(0, 200)}`);
    else if (b.after[HOLD_MOVER] !== XP.charLevelFromXp(lifted)) bad.push(`CURVE-HOLD: a hero the file lifts reads Level ${b.after[HOLD_MOVER]} after it, not ${XP.charLevelFromXp(lifted)}`);
  }
  const c = await curveHoldCase(db, fileSql, prior, [[HOLD_STILL, 0]]);
  if (c.refused) bad.push('CURVE-HOLD: with no hero in a moved gap the file refused itself: ' + c.refused.slice(0, 200));
  return bad;
}
/* the file as the chain applies it */
async function curveFileSql() {
  const { readFile } = await import('node:fs/promises');
  const { OUT_NAME } = await import('../tools/gen-level-curve.mjs');
  return readFile(new URL('../supabase/migrations/' + OUT_NAME, import.meta.url), 'utf8');
}

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) {
    console.error('core-curves: HARNESS — the chain did not replay: ' + e.message);
    process.exit(2);
  }
  /* CURVE-HOLD runs first, before the envelope probes plant their own heroes */
  const fileSql = await curveFileSql();
  const hold = await curveHold(db, fileSql);
  const selftest = process.argv.includes('--selftest');
  /* the file without its refusal (a loser applies), and with the 11-19 no-move rule back (a lifted hero refuses it) */
  const holdSaid = selftest ? await curveHold(db, fileSql.replace(/  if v_bad <> '0' then raise exception 'level-curve: % live hero\(es\) would lose a Level[^\n]*\n/, '')) : [];
  const strictSaid = selftest ? await curveHold(db, fileSql.replace('where public.hr_char_level(s.level_xp) < h.lv;', 'where public.hr_char_level(s.level_xp) <> h.lv;')) : [];
  const sql = await readSql(db);
  if (process.argv.includes('--selftest')) {
    let missed = 0;
    if (compare(JS, sql).length) { console.error('core-curves --selftest: the clean JS already disagrees'); process.exit(1); }
    if (hold.length) { console.error('core-curves --selftest: CURVE-HOLD is red on the clean file: ' + hold[0]); process.exit(1); }
    /* CURVE-HOLD's own drifts: the newest curve file without its refusal, and with the no-move rule that refuses a lifted hero */
    console.log(`  ${holdSaid.length ? 'ok  ' : 'MISS'} a curve file that takes a live Level${holdSaid.length ? ' (' + holdSaid[0].slice(0, 110) + ')' : ' — nothing said'}`);
    if (!holdSaid.length) missed++;
    console.log(`  ${strictSaid.length ? 'ok  ' : 'MISS'} a curve file that refuses a hero its lowered gap lifts${strictSaid.length ? ' (' + strictSaid[0].slice(0, 110) + ')' : ' — nothing said'}`);
    if (!strictSaid.length) missed++;
    for (const [name, over] of MUTANTS) {
      const caught = compare({ ...JS, ...over }, sql).length > 0;
      console.log(`  ${caught ? 'ok  ' : 'MISS'} ${name}`);
      if (!caught) missed++;
    }
    /* THE ENVELOPE ARM'S OWN DRIFTS, planted in the DATABASE (the block is the server's) and rolled back: each must be named. */
    for (const [name, plant] of ENV_DRIFTS) {
      await db.exec('begin');
      let said = [];
      try { await db.exec(plant); said = compareEnvelope(JS, await readEnvelopeLevels(db)); } finally { await db.exec('rollback'); }
      const caught = said.length > 0;
      console.log(`  ${caught ? 'ok  ' : 'MISS'} ${name}${caught ? ' (' + said.length + ' named: ' + said[0].slice(0, 110) + ')' : ' — nothing said'}`);
      if (!caught) missed++;
    }
    if (compareEnvelope(JS, await readEnvelopeLevels(db)).length) { console.error('core-curves --selftest: the envelope arm is red after its plants were rolled back'); missed++; }
    /* THE SKILL ARM'S DRIFTS, the same way (lane/c-skills-from-server) */
    for (const [name, plant] of SKILL_DRIFTS) {
      await db.exec('begin');
      let said = [];
      try { await db.exec(plant); said = compareSkillEnvelope(JS, await readEnvelopeSkills(db)); } finally { await db.exec('rollback'); }
      const caught = said.length > 0;
      console.log(`  ${caught ? 'ok  ' : 'MISS'} ${name}${caught ? ' (' + said.length + ' named: ' + said[0].slice(0, 110) + ')' : ' — nothing said'}`);
      if (!caught) missed++;
    }
    if (compareSkillEnvelope(JS, await readEnvelopeSkills(db)).length) { console.error('core-curves --selftest: the skill arm is red after its plants were rolled back'); missed++; }
    const total = MUTANTS.length + ENV_DRIFTS.length + SKILL_DRIFTS.length + 2;
    console.log(missed ? `core-curves --selftest: ${missed} drift(s) not caught` : `core-curves --selftest: all ${total} drifts caught`);
    process.exit(missed ? 1 : 0);
  }
  const bad = [...hold, ...compare(JS, sql)];
  for (const b of bad) console.error('  ✗ ' + b);
  const n = sql.charXp.length + sql.charLevel.length + sql.skill.length + sql.vit.length * 2 + sql.regen.length + sql.monster.length + sql.env.length + sql.skillEnv.length;
  console.log(bad.length ? `core-curves: ${bad.length} disagreement(s)` : `core-curves: JS and SQL agree on ${n} values`);
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main();
