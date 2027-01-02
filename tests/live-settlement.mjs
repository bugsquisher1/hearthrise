// ════════════════════════════════════════════════════════════════════════
// tests/live-settlement.mjs — PHASE 0 OF LIVE SETTLEMENT, GRADED.
//
//   node tests/live-settlement.mjs             # the guard (engine + SQL)
//   node tests/live-settlement.mjs --engine    # engine half only (fast, no DB)
//   node tests/live-settlement.mjs --mutate    # plant real defects, prove RED
//
// Spec: docs/design/live-settlement.md §0 (finding P3), §2.2, §10 PHASE 0.
//
// ── THE DEFECT THIS EXISTS FOR ──────────────────────────────────────────
// `computeAccrual` built `state = { monsterHp: 0, monsterMaxHp: 0 }` on every
// call, so every accrual window started a FRESH monster at full HP and threw
// away all damage dealt since the last watermark. Any target whose time-to-kill
// exceeds the window therefore paid ZERO — not less, zero — at every cadence,
// forever. It is also a LIVE under-payment today on every `set_activity`
// collect, because a collect is a window boundary too.
//
// ── WHY THE DRAGON, AND WHY IT IS AN HONEST FIXTURE ─────────────────────
// The measurement needs a fight the window cannot finish, and it needs the
// character to SURVIVE the hour — a fixture that dies mid-span ends the span,
// and every later window is then unpayable, which reads as "the carry did not
// work" when it was only ever the death check (the same trap tools/race-test.mjs
// documents). So SLOW is a real 520 HP dragon against real mediocre offence
// (~488 ticks per kill, about 20 minutes at the honest 2.4 s swing) and a
// player HP pool large enough to outlast the hour. Nothing else is tuned.
//
// ── WHAT IT ASSERTS ─────────────────────────────────────────────────────
//   SETTLE-1   an hour of 60/90/120/300 s windows pays the SAME kills as one
//              60-minute window (3, not 0). Since lane S1 a fight is a hunt
//              INSTANCE and the in-flight monster is a unit of its WORLD, carried
//              across every window (src/core/combat-sim.js; the database half,
//              through hunt_instances.world, is hunt-sessions-settle TICK-1).
//              Mutation-proven: a world dropped at a window boundary goes red.
//   RETIRED (lane S1): SETTLE-1a / 1d / 1e and the engine half of 1c graded the
//              pointer-era `fight` checkpoint (normaliseFight, the no-column
//              switch, the monster-id read guard). The hunt engine reads and
//              writes no `fight` key; the world's shape, ground and swing are
//              re-proved by hr_hunt_apply_instance (hunt-sessions-settle VALUE).
//   SETTLE-1b  a fight is VOIDED by an activity change, in hr_apply, on real
//              PostgreSQL — including a switch back to the SAME monster. This
//              is "can you bank a nearly-dead boss?", answered.
//   SETTLE-1c  hostile `fight` deltas (negative hp, hp above the monster's max,
//              a different monster, a town work row, a non-integer, an unknown
//              key, a huge kill count) are REFUSED by hr_apply against the
//              GENERATED catalogue — not by the engine, and not clamped.
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { huntSpan } from './hunt-fixture.mjs';
import { ITEMS } from '../src/data/items.js';
import { MONSTERS } from '../src/data/monsters.js';
import { GROUND_PACKS } from '../src/data/grounds/index.js';
/* A STAGED ground pack's rows (src/data/grounds, status staged) are in src/data and in no migration until tools/pack.mjs ship writes its file
   (lane/d-packs-retune 2026-11-12, the pattern from lane/b-slake-and-ford): nobody can fight one, so the ceiling sweep leaves them out. */
/* (a staged pack's keyed hall brings its room's own rows, shape.js `hall`: unserved with it) */
const UNSERVED = new Set(GROUND_PACKS.filter((p) => p.status !== 'open').flatMap((p) => [...Object.keys(p.monsters || {}), ...Object.keys((p.hall && p.hall.monsters) || {})]));
import { bootReplay, plantedEnv, ROOT } from './schema-replay.mjs';
/* The fuel runs left with the old skill (lane/cloud-retire-flame-skill); the town run this guard settles is inert machinery until
   its own retirement, driven by the fixture rows planted in the replayed catalogue and the loaded edge (tests/_fuel-runs.mjs). */
import { plantFuelRuns } from './_fuel-runs.mjs';
import { isMain } from './_is-main.mjs';
import { loadApplyOrder } from '../tools/lib/apply-order.mjs';

const problems = [];
const ok = (cond, msg) => { if (!cond) problems.push(msg); };

const NOW = Date.UTC(2026, 2, 15, 12, 0, 0);
const HOUR = 3600000;
const TARGET = 'dragon';

/* Mediocre offence, a body that outlasts the hour (a defence the dragon rarely
   lands on). See the header for why the survival term is a fixture property. */
function hourOf(windowMs) {
  const st = { activeMonster: TARGET, playerHp: 200000, playerMaxHp: 200000, gold: 0, skills: {}, stats: {} };
  let gold = 0;
  const out = huntSpan(st, {
    fromMs: NOW - HOUR, toMs: NOW, monsters: MONSTERS, items: ITEMS, style: null, def: 2000,
    playerRolls: () => ({ accuracy: 0.6, maxHit: 4 }),
    fx: { onLoot(g) { gold += g; } },
  }, { seed: 42, windowMs });
  return { kills: out.kills, deaths: out.deaths, gold };
}

// ── SETTLE-1 — the engine half ───────────────────────────────────────────────
export function engineGuard() {
  const whole = hourOf(0);
  ok(whole.deaths === 0,
    'SETTLE-1: the reference fixture DIED inside the hour, so this guard would measure the knockout '
    + 'instead of the carry. Fix the fixture, not the test.');
  const ref = whole.kills;
  ok(ref >= 3,
    `SETTLE-1: the reference window pays ${ref} kills. The fixture must be a fight the WINDOW cannot `
    + 'finish and the HOUR can, or there is nothing to carry and the guard is vacuous.');
  const CADENCES = [60000, 90000, 120000, 300000];
  const at = {};
  for (const slice of CADENCES) {
    const carried = hourOf(slice);
    at[slice] = carried.kills;
    ok(carried.kills === ref,
      `SETTLE-1: an hour settled every ${slice / 1000}s pays ${carried.kills} kills against the `
      + `60-minute window's ${ref}. A settled span must be the SAME simulation carried across its `
      + 'cuts — if these differ, the world is losing or inventing progress at a boundary.');
    ok(carried.gold > 0, `SETTLE-1: an hour settled every ${slice / 1000}s paid ${carried.gold} gold`);
  }
  engineGuard.report = [
    `dragon (${MONSTERS[TARGET].hp} hp), 60 min: one window ${ref} kills / ${whole.gold}g · `
    + CADENCES.map((x) => `${x / 1000}s ${at[x]}k`).join(' · '),
  ];
}

// ── SETTLE-1b + 1c — the SQL half, on real PostgreSQL ──────────────────────
export async function sqlGuard() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) {
    if (e.harness) throw e;   // the test's own set-up: never a finding, and never a catch
    problems.push(`SETTLE-SQL: the migration chain would not apply — ${e.message}`);
    return;
  }
  await plantFuelRuns(db);
  const uid = '000000fe-0000-4000-a000-0000000000fe';
  await db.query('insert into auth.users(id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query('insert into profiles(id, display_name) values ($1,$2) '
    + 'on conflict (id) do update set display_name = excluded.display_name', [uid, 'FightProbe']);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
  const cr = (await db.query('select hr_create_character(0) r')).rows[0].r;
  if (cr.ok !== true) {
    problems.push(`SETTLE-SQL: hr_create_character failed — ${JSON.stringify(cr)}`);
    return;
  }

  let version = Number((await db.query(
    'select version::text v from player_state where user_id=$1 and slot=0', [uid])).rows[0].v);
  let n = 0;
  const apply = async (delta) => {
    await db.exec('set role hr_engine');
    let r;
    try {
      r = (await db.query('select hr_apply($1,0,$2,$3,$4::jsonb) r',
        [uid, version, `00000000-0000-4000-b000-${String(++n).padStart(12, '0')}`,
          JSON.stringify(delta)])).rows[0].r;
    } catch (e) { r = { ok: false, error: '__exception', message: e.message }; }
    await db.exec('reset role');
    if (r && r.ok === true) version += 1;
    return r;
  };
  const fightRow = async () => (await db.query(
    'select fight from player_state where user_id=$1 and slot=0', [uid])).rows[0].fight;

  const MAX = MONSTERS[TARGET].hp;

  // A CONTROL FIRST. Everything below asserts a REFUSAL, and a probe that
  // cannot make an honest call succeed would report a clean bill for a
  // completely broken hr_apply.
  let r = await apply({ activity: { kind: 'combat', id: TARGET, restart: true },
                        journal: { kind: 'combat', intent: 'probe_start' } });
  ok(r && r.ok === true, `SETTLE-SQL control: could not start a fight — ${JSON.stringify(r)}`);
  r = await apply({ fight: { monster: TARGET, hp: Math.floor(MAX / 2), kills: 2 },
                    journal: { kind: 'combat', intent: 'probe_checkpoint' } });
  ok(r && r.ok === true,
    `SETTLE-SQL control: an HONEST checkpoint was refused — ${JSON.stringify(r)}. Every refusal `
    + 'asserted below would then pass for the wrong reason.');
  let stored = await fightRow();
  ok(stored && Number(stored.hp) === Math.floor(MAX / 2) && stored.monster === TARGET
     && Number(stored.kills) === 2,
    `SETTLE-SQL control: the honest checkpoint stored ${JSON.stringify(stored)}`);

  // ── SETTLE-1c — HOSTILE CHECKPOINTS, REFUSED BY THE DATABASE ────────────
  // Each is a forged delta a compromised Edge Function could send. The clamp is
  // re-derived from hr_activities.max_hp under the row lock; nothing here is
  // checked against a maximum the caller supplied.
  const HOSTILE = [
    ['hp above the monster max', { monster: TARGET, hp: MAX + 1, kills: 0 }, 'bad_fight_hp'],
    ['a wildly huge hp', { monster: TARGET, hp: 99999999, kills: 0 }, 'bad_fight_hp'],
    ['a negative hp', { monster: TARGET, hp: -1, kills: 0 }, 'bad_fight_hp'],
    ['a zero hp (a dead monster is not a fight)', { monster: TARGET, hp: 0, kills: 0 }, 'bad_fight_hp'],
    ['a fractional hp', { monster: TARGET, hp: 1.5, kills: 0 }, 'bad_fight_hp'],
    ['a monster that does not exist', { monster: 'ancient_wyrm_of_gold', hp: 1, kills: 0 }, 'unknown_monster'],
    /* a catalogue row of another kind (the hearth fuel run; the gather nodes left with the bench cut) */
    ['a TOWN WORK row as the monster', { monster: 'fuel_bones', hp: 1, kills: 0 }, 'unknown_monster'],
    ['a negative kill count', { monster: TARGET, hp: 5, kills: -1 }, 'bad_fight_kills'],
    ['an absurd kill count', { monster: TARGET, hp: 5, kills: 1e12 }, 'bad_fight_kills'],
    ['an unknown key', { monster: TARGET, hp: 5, kills: 0, xp: 999999 }, 'bad_fight'],
    /* ── OMISSION (Security F2, 2026-08-16) ─────────────────────────────
       These two were ACCEPTED before the presence test, and the reason is pure
       three-valued logic: `jsonb_typeof(v_fight->'hp')` of an absent key is SQL
       NULL, `NULL <> 'number'` is NULL, and a disjunction of NULLs is NULL — so
       the type gate never fired, and then `(v_fight->>'hp')::numeric` was NULL
       too, so every comparison in the CEILING CHECK was NULL and the clamp was
       skipped entirely. A checkpoint with NO HP AT ALL was stored. It happened
       to be an under-payment rather than a mint only because normaliseFight
       independently refuses a missing hp on the read side — i.e. the database's
       gate was decorative and the Edge Function was the only thing holding,
       which is the exact inversion of this file's posture. A gate that admits
       by omission is not a gate. */
    ['NO hp key at all', { monster: TARGET, kills: 0 }, 'bad_fight'],
    ['NO kills key at all', { monster: TARGET, hp: 5 }, 'bad_fight'],
    ['only a monster', { monster: TARGET }, 'bad_fight'],
    ['a string hp', { monster: TARGET, hp: '5', kills: 0 }, 'bad_fight'],
    ['an array instead of an object', [1, 2], 'bad_fight'],
    ['a scalar instead of an object', 7, 'bad_fight'],
  ];
  for (const [what, fight, code] of HOSTILE) {
    const before = await fightRow();
    const res = await apply({ fight, journal: { kind: 'combat', intent: 'probe_hostile' } });
    ok(res && res.ok === false && res.error === code,
      `SETTLE-1c: hr_apply accepted ${what} (${JSON.stringify(fight)}) — got `
      + `${JSON.stringify(res)}, expected error '${code}'. The engine's proposal must be CHECKED, `
      + 'not trusted: a forged 1 HP on the highest-value boss kills it on the first swing of every '
      + 'window, forever.');
    const after = await fightRow();
    ok(JSON.stringify(before) === JSON.stringify(after),
      `SETTLE-1c: ${what} was refused but the stored fight CHANGED (${JSON.stringify(before)} -> `
      + `${JSON.stringify(after)}). A rejected delta must roll back whole.`);
  }

  // ── SETTLE-1b — THE VOID. "Can you bank a nearly-dead boss?" ────────────
  // Arm the exploit properly: one HP off the highest-value target this fixture
  // can name, stored and confirmed.
  r = await apply({ fight: { monster: TARGET, hp: 1, kills: 9 },
                    journal: { kind: 'combat', intent: 'probe_bank' } });
  ok(r && r.ok === true, `SETTLE-1b: could not arm the bank — ${JSON.stringify(r)}`);
  stored = await fightRow();
  ok(stored && Number(stored.hp) === 1,
    `SETTLE-1b: the 1 HP bank did not store (${JSON.stringify(stored)}), so the void below proves `
    + 'nothing');

  const VOIDS = [
    ['switching to another monster', { kind: 'combat', id: 'goblin', restart: true }],
    /* town work: the one artisan run the bench cut left (a Great Hearth fuel run, Inner Flame 1; gather nodes left hr_activities, 1079) */
    ['switching to town work', { kind: 'artisan', id: 'fuel_bones', restart: true }],
    ['going idle', { kind: 'idle', id: null }],
    // THE ONE A DELTA-ONLY RULE WOULD MISS, and the exploit as actually stated:
    // re-declaring the SAME target. The post-state check cannot see this (the
    // row still says dragon), so it is the `p_delta ? 'activity'` arm alone that
    // refuses it — which is why both arms exist.
    ['re-declaring the SAME monster', { kind: 'combat', id: TARGET, restart: true }],
  ];
  for (const [what, activity] of VOIDS) {
    // Re-arm each time, so each case is tested against a real banked fight.
    await apply({ activity: { kind: 'combat', id: TARGET, restart: true },
                  journal: { kind: 'combat', intent: 'probe_rearm' } });
    await apply({ fight: { monster: TARGET, hp: 1, kills: 9 },
                  journal: { kind: 'combat', intent: 'probe_rearm2' } });
    const armed = await fightRow();
    ok(armed && Number(armed.hp) === 1, `SETTLE-1b: could not re-arm before "${what}"`);

    const res = await apply({ activity, journal: { kind: 'combat', intent: 'probe_switch' } });
    ok(res && res.ok === true, `SETTLE-1b: the switch (${what}) was refused — ${JSON.stringify(res)}`);
    const after = await fightRow();
    ok(after && Object.keys(after).length === 0,
      `SETTLE-1b: ${what} did NOT void the banked fight — player_state.fight is still `
      + `${JSON.stringify(after)}. That is the exploit: bank a nearly-dead boss, switch away, switch `
      + 'back, and finish it on the first swing. It must be voided on any activity change, including '
      + 'a switch back to the same target.');
  }

  // ...and the SAME delta carrying both keys cannot beat it. This is the
  // reason the `activity` arm is FIRST and unconditional in the CASE.
  await apply({ activity: { kind: 'combat', id: TARGET, restart: true },
                journal: { kind: 'combat', intent: 'probe_rearm3' } });
  r = await apply({ activity: { kind: 'combat', id: TARGET, restart: true },
                    fight: { monster: TARGET, hp: 1, kills: 0 },
                    journal: { kind: 'combat', intent: 'probe_combined' } });
  ok(r && r.ok === true, `SETTLE-1b: the combined delta was refused — ${JSON.stringify(r)}`);
  stored = await fightRow();
  ok(stored && Object.keys(stored).length === 0,
    'SETTLE-1b: a delta carrying BOTH `activity` and `fight` kept the fight '
    + `(${JSON.stringify(stored)}). The activity arm must win unconditionally, or the void is one `
    + 'extra delta key away from being bypassed.');

  // ── SETTLE-1f — THE INTENT KEY IS NOT BRICKED BY A REFUSAL (Security F3) ─
  // The accrual engine DERIVES its intent key from (user, slot, watermark,
  // version, salt). A `bad_fight_hp` moves neither the watermark nor the
  // version, so an honest retry re-derives a BYTE-IDENTICAL key — and a stored
  // rejection is replayed, not re-evaluated, until hr_intents_prune runs up to
  // 25 hours later. The trigger is routine rather than hostile: raise a
  // monster's HP in the payload before re-applying the catalogue and every
  // player on that monster is frozen for a day, with re-applying the catalogue
  // NOT unfreezing them. This asserts the SAME KEY works afterwards.
  {
    await apply({ activity: { kind: 'combat', id: TARGET, restart: true },
                  journal: { kind: 'combat', intent: 'probe_brick_setup' } });
    const key = '00000000-0000-4000-c000-00000000beef';
    const raw = async (v, delta) => {
      await db.exec('set role hr_engine');
      let out;
      try {
        out = (await db.query('select hr_apply($1,0,$2,$3,$4::jsonb) r',
          [uid, v, key, JSON.stringify(delta)])).rows[0].r;
      } catch (e) { out = { ok: false, error: '__exception', message: e.message }; }
      await db.exec('reset role');
      return out;
    };
    // 1. The refusal, on a freshly claimed key.
    const bad = await raw(version, { fight: { monster: TARGET, hp: MAX + 500, kills: 0 },
                                     journal: { kind: 'combat', intent: 'probe_brick' } });
    ok(bad && bad.ok === false && bad.error === 'bad_fight_hp',
      `SETTLE-1f: the setup refusal did not fire — ${JSON.stringify(bad)}; the retry below would `
      + 'then prove nothing');
    // 2. THE SAME KEY, an honest delta — exactly what a retry re-derives.
    const retry = await raw(version, { fight: { monster: TARGET, hp: 7, kills: 1 },
                                       journal: { kind: 'combat', intent: 'probe_brick' } });
    ok(retry && retry.ok === true,
      'SETTLE-1f: a bad_fight_hp rejection BRICKED the intent key — the honest retry on the same '
      + `derived key answered ${JSON.stringify(retry)} instead of succeeding. The engine cannot `
      + 'change that key (it is derived from an unmoved watermark and version), so the character is '
      + 'frozen until hr_intents_prune, up to 25 hours. Release the bad_fight* class in '
      + 'c_release_codes exactly as version_conflict is released.');
    if (retry && retry.ok === true) version += 1;
    const after = await fightRow();
    ok(after && Number(after.hp) === 7,
      `SETTLE-1f: the retry reported ok but stored ${JSON.stringify(after)} — a released key must be `
      + 'a genuine first run, not a replayed envelope');
  }

  // ── THE CEILING IS REAL, AND IT IS THE GENERATED ONE, FOR EVERY MONSTER ──
  // Security F4: one sample is not a verdict. `dragon` alone would not notice a
  // generator that emitted the wrong field, an off-by-one on a tier, or a
  // monster added to src/data with no ceiling — and the clamp is only as good
  // as the id it is looked up by.
  {
    const rows = (await db.query(
      "select activity_id, max_hp from hr_activities where kind='combat'")).rows;
    const inDb = new Map(rows.map((r) => [r.activity_id, r.max_hp === null ? null : Number(r.max_hp)]));
    /* A called boss (src/data/boss-calls.js) is no activity: one verb reaches his room, and no combat pointer or fight clamp may name him. */
    /* Nor is the training dummy (src/data/training.js): its one door is hr_training_start, and it is never killed, so no fight clamp names it. */
    const authored = Object.keys(MONSTERS).filter((id) => MONSTERS[id].called !== true && MONSTERS[id].dummy !== true && !UNSERVED.has(id));
    for (const id of Object.keys(MONSTERS)) ok(MONSTERS[id].called !== true || !inDb.has(id), `SETTLE-1c: the called row ${id} has an hr_activities row: a door of its own`);
    for (const id of Object.keys(MONSTERS)) ok(MONSTERS[id].dummy !== true || !inDb.has(id), `SETTLE-1c: the training dummy ${id} has an hr_activities row: a door of its own`);
    ok(authored.length > 50,
      `SETTLE-1c: only ${authored.length} authored monsters — the sweep would be near-vacuous`);
    ok(inDb.size === authored.length,
      `SETTLE-1c: hr_activities has ${inDb.size} combat rows against ${authored.length} authored `
      + 'monsters. A monster with no row cannot be fought; a row with no monster is a ceiling for '
      + 'something that does not exist.');
    const mismatched = [];
    for (const id of authored) {
      if (inDb.get(id) !== Math.trunc(Number(MONSTERS[id].hp))) {
        mismatched.push(`${id}: db ${inDb.get(id)} vs authored ${MONSTERS[id].hp}`);
      }
    }
    ok(mismatched.length === 0,
      `SETTLE-1c: ${mismatched.length} of ${authored.length} combat ceilings disagree with `
      + `src/data/monsters.js — ${mismatched.slice(0, 3).join('; ')}. The re-clamp IS this number, so `
      + 'a drift silently widens or narrows it for those monsters, and a raise deployed to the '
      + 'payload before the catalogue is re-applied 409s every window for them.');
    sqlGuard.report = [`ceiling parity: ${authored.length}/${authored.length} combat ids match `
      + `src/data/monsters.js (max ${Math.max(...authored.map((i) => MONSTERS[i].hp))} hp)`];
  }
  const nulls = (await db.query(
    "select count(*)::int n from hr_activities where kind='combat' and max_hp is null")).rows[0].n;
  ok(nulls === 0,
    `SETTLE-1c: ${nulls} combat activities carry no max_hp — the clamp is vacuous for them`);

  // ── NO CLIENT MAY WRITE ANY OF THIS ─────────────────────────────────────
  for (const role of ['anon', 'authenticated', 'service_role']) {
    const can = (await db.query(
      "select has_function_privilege($1,'public.hr_apply(uuid,integer,bigint,uuid,jsonb)','execute') c",
      [role])).rows[0].c;
    ok(can === false, `SETTLE-SQL: hr_apply is executable by ${role} — that is the whole game`);
  }
  const pol = (await db.query(
    "select count(*)::int n from pg_policies where schemaname='public' and tablename='player_state' "
    + "and cmd in ('INSERT','UPDATE','DELETE','ALL')")).rows[0].n;
  ok(pol === 0, `SETTLE-SQL: ${pol} client write policies on player_state — a client could author `
    + 'its own fight state');
}

/* THE FOUR LINES THAT ARE THE RE-CLAMP (SETTLE-1g). Each is asserted in every
   file that restates hr_apply from fight-carry onward. They are quoted as CODE,
   not paraphrased: the lookup, the unknown-id refusal, the null-ceiling refusal
   and the upper bound. Drop any one and a forged checkpoint becomes legal —
   the lookup's absence admits any id, the ceiling's absence admits any hp. */
const CEILING_TERMS = [
  'select max_hp into v_fight_max from public.hr_activities',
  "hr_reject('unknown_monster'",
  'if v_fight_max is null then',
  "(v_fight->>'hp')::numeric > v_fight_max",
];

// ── The derivation is not hand-edited ──────────────────────────────────────
export async function derivationGuard() {
  const order = loadApplyOrder(ROOT);
  /* ── LAST TOUCHER OF hr_state_of, AND OF hr_apply UNLESS SOMETHING DERIVES
        FROM IT (b366) ────────────────────────────────────────────────────────
     This used to read "fight-carry must be LAST in the apply order", full stop,
     and that was the right assertion for a world in which nothing came after
     it. It is the WRONG generalisation, and the difference matters: a later
     file that `create or replace`s hr_apply is safe IF AND ONLY IF its body was
     DERIVED from this one — which is exactly what tests/run-sql-tests.mjs PART
     1f-ii re-derives, link by link, byte for byte. Keeping the crude form would
     have forced the next author to either weaken this test or hand-edit a
     57 KB body, and both roads end at the thing this test exists to prevent.

     So the property is split into the two facts it was always standing in for,
     and BOTH are now membership checks against a derivation chain:

       (1) Anything after fight-carry that replaces hr_state_of must be ON the
           hr_state_of derivation chain (HR_STATE_OF_CHAIN in run-sql-tests.mjs).
           Until ELEMENTS v1 there was NO such chain, so this read "nothing may
           replace hr_state_of" — a later toucher would have silently deleted the
           `fight` projection and every span would start a fresh monster at full
           HP (the P3 confiscation) with every self-check green. The chain now
           exists and PART 1f-ii diffs each link, so the crude ban becomes the
           same membership check as (2): a replacement is allowed iff it is
           derived from its predecessor and proven so, byte for byte.
       (2) Anything after it that replaces hr_apply must be ON the hr_apply
           derivation chain. Membership is the whole check; PART 1f-ii proves
           the bytes.

     ⚠ NOTE WHAT IS NOT ASSERTED HERE: that the LATER file is correct. That is
       its own file's job. This one only refuses to let it exist unaccounted
       for. */
  const idx = order.order.indexOf('2026-08-17-fight-carry.sql');
  ok(idx >= 0, 'SETTLE-SQL: fight-carry is not in the apply order at all');
  const after = order.order.slice(idx + 1);
  const chainSrc = await readFile(join(ROOT, 'tests', 'run-sql-tests.mjs'), 'utf8');
  /* THE ARRAY IS EXTRACTED BY INDEX, NOT MATCHED BY REGEX. A regex over a JS
     array literal is a parser written in one line, and the failure mode of a
     wrong one here is a FALSE RED that the next person fixes by deleting the
     assertion. Two indexOf calls cannot be subtly wrong. */
  const onChain = (marker, f) => {
    const at = chainSrc.indexOf(marker);
    return at >= 0 && chainSrc.slice(at, chainSrc.indexOf('];', at)).includes(`'${f}'`);
  };
  /* ⚠ THE SCAN READS THE **CODE**, NOT THE FILE — the run-sql-tests.mjs lesson,
     learned again here. Both regexes below look for the literal header text
     `create or replace function public.hr_state_of(`, and the migrations that
     patch those bodies PROGRAMMATICALLY (pg_get_functiondef + a guarded anchor
     replace — the 2026-08-28-client-state.sql idiom) all say so IN A COMMENT,
     quoting the header they deliberately do NOT carry:

       -- ⚠ IT TAKES OVER NO LAST-TOUCHER ROLE. hr_state_of and hr_rpc_gate are
       --   patched PROGRAMMATICALLY …, so this file carries no literal
       --   `create or replace function public.hr_state_of(` header …

     Read raw, that sentence IS the match. 2026-08-23-trait-buy.sql (live, and
     correctly on no chain) therefore failed this assertion for documenting
     itself, which is precisely the incentive run-sql-tests.mjs warns about:
     "the pressure a false-positive lint creates is to stop writing the comment".
     Stripping `--` comments first keeps the assertion exactly as strong — a real
     create-or-replace is still a statement — and stops it taxing the prose. The
     stripper is quote-aware and is the same one run-sql-tests.mjs uses. */
  const stripSql = (sql) => sql.split('\n').map((line) => {
    let q = false;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === "'") q = !q;
      else if (!q && line[i] === '-' && line[i + 1] === '-') return line.slice(0, i);
    }
    return line;
  }).join('\n');
  /* CONTROL: the stripper must not have blinded the scan. fight-carry itself
     genuinely restates both bodies, so it must still match after stripping. */
  {
    const fc = stripSql(await readFile(
      join(ROOT, 'supabase', 'migrations', '2026-08-17-fight-carry.sql'), 'utf8'));
    ok(/create\s+or\s+replace\s+function\s+public\.hr_state_of\s*\(/i.test(fc)
       && /create\s+or\s+replace\s+function\s+public\.hr_apply\s*\(/i.test(fc),
      'SETTLE-SQL: the comment stripper BLINDED the last-toucher scan — it no longer sees '
      + 'fight-carry\'s own create-or-replace of hr_state_of/hr_apply, so every later file '
      + 'would pass by being invisible');
  }
  for (const f of after) {
    const body = stripSql(await readFile(join(ROOT, 'supabase', 'migrations', f), 'utf8'));
    if (/create\s+or\s+replace\s+function\s+public\.hr_state_of\s*\(/i.test(body)) {
      ok(onChain('const HR_STATE_OF_CHAIN = [', f),
        `SETTLE-SQL: ${f} replaces hr_state_of after fight-carry but is NOT on HR_STATE_OF_CHAIN in `
        + 'tests/run-sql-tests.mjs. Unchained, nothing diffs its body against the one it replaces, so '
        + 'the `fight` projection could vanish and every accrual window would start a fresh monster at '
        + 'full HP again — the P3 confiscation, with every self-check still passing.');
    }
    if (/create\s+or\s+replace\s+function\s+public\.hr_apply\s*\(/i.test(body)) {
      ok(onChain('const HR_APPLY_CHAIN = [', f),
        `SETTLE-SQL: ${f} replaces hr_apply after fight-carry but is NOT on HR_APPLY_CHAIN in `
        + 'tests/run-sql-tests.mjs. Unchained, its body is a hand-retyped 57 KB restatement that '
        + 'nothing compares against the one it replaces — which is how b346’s ownership flag, '
        + 'b348’s tool_carry key and this file’s entire fight block disappear in one commit '
        + 'with a green suite.');
      /* ── SETTLE-1g — THE RE-CLAMP MUST SURVIVE EVERY RESTATEMENT ─────────
         Security review, 2026-09-16. The `no-hp-ceiling` and `no-monster-lookup`
         mutants SLIPPED, and the reason is not that the property is unguarded —
         SETTLE-1c proves it behaviourally on the REPLAYED body — but that both
         mutants edit `2026-08-17-fight-carry.sql`, which has not been the last
         toucher of hr_apply since 2026-08-18. Six later links re-install the
         whole body, so deleting the ceiling from the file that INTRODUCED it
         changes nothing the database ever executes: a behaviourally inert
         mutation, graded green, reading as "no detector".

         The three SQL mutants that were CAUGHT were caught by the flat
         `sql.includes(term)` list below — a text check on that same superseded
         file — so every textual catch here was already one restatement away
         from being decorative, and the two that slipped are simply the two
         terms nobody added to the list.

         The honest property is not "fight-carry still says it": it is that the
         re-clamp is present in EVERY link that restates hr_apply, because the
         live body is the LAST link and any one of them dropping it is the mint
         (name the highest-value boss, claim 1 HP, kill it on the first swing of
         every window, forever). Membership on HR_APPLY_CHAIN says a restatement
         is accounted for; this says what it must still contain. Both halves are
         cheap and neither replaces the behavioural SETTLE-1c. */
      for (const term of CEILING_TERMS) {
        ok(body.includes(term),
          `SETTLE-1g: ${f} restates hr_apply but its body no longer contains "${term}". The `
          + 'fight re-clamp — the monster-id lookup against hr_activities and the hp ceiling — must '
          + 'be carried by EVERY link of the chain, because the live body is the last one. Without '
          + 'it a forged checkpoint names the highest-value boss at 1 HP and every accrual window '
          + 'kills it on the first swing.');
      }
    }
  }
  const sql = await readFile(
    join(ROOT, 'supabase', 'migrations', '2026-08-17-fight-carry.sql'), 'utf8');
  /* The file that INTRODUCED the re-clamp is a chain link too, and it is the
     one the mutation harness plants in — assert the same terms on it directly,
     so a deletion there is red here and not only in a later link's diff. */
  for (const term of CEILING_TERMS) {
    ok(stripSql(sql).includes(term),
      `SETTLE-1g: 2026-08-17-fight-carry.sql no longer contains "${term}" — the re-clamp has been `
      + 'removed from the file that states the property, so every later link derives from a body '
      + 'that never had it.');
  }
  for (const term of ['hr_activities', 'bad_fight_hp', "when p_delta ? 'activity' then '{}'::jsonb",
    'player_state_fight_object', 'v_fight_max',
    "v_fight ? 'monster' and v_fight ? 'hp' and v_fight ? 'kills'",   // F2
    'any (c_release_codes)']) {                                       // F3
    ok(sql.includes(term), `SETTLE-SQL: the migration no longer contains "${term}"`);
  }
  /* Security F5 — THE STANDING RULE MUST BE WRITTEN WHERE THE OPERATOR LOOKS.
     A monster's hp is now a deploy-order dependency, and an ordering rule that
     lives only in a review thread is an ordering rule nobody follows at 2am. */
  ok(/STANDING RULE — A MONSTER'S HP IS NOW A DEPLOY-ORDER DEPENDENCY/.test(sql),
    'SETTLE-SQL: the migration header no longer states the standing ship-order rule (catalogue '
    + 're-apply BEFORE the Edge payload). Raising a monster\'s hp payload-first 409s every combat '
    + 'window for that monster.');
  const notes = loadApplyOrder(ROOT)._order_notes || {};
  ok(/monsters\.js/.test(notes['2026-08-17-fight-carry.sql'] || ''),
    'SETTLE-SQL: _order_notes for the fight-carry migration no longer names the src/data/monsters.js '
    + 'deploy-order dependency — the apply order is where the operator reads what must run first');
}

export async function runAll({ engineOnly = false } = {}) {
  problems.length = 0;
  engineGuard();
  await derivationGuard();
  if (!engineOnly) await sqlGuard();
  return problems.slice();
}

// ── The mutation harness — a guard that cannot fail is not a guard ─────────
const MUTANTS = [
  {
    /* Re-anchored lane S1: the in-flight fight is the instance WORLD; drop it at
       a window boundary and every window starts fresh monsters (the P3 defect). */
    id: 'world-not-carried',
    what: 'the engine drops the instance world at a window boundary (the shipped P3 defect, instance-shaped)',
    file: 'src/core/combat-sim.js',
    from: '  let world = inst.world && !(ctx.ground && ctx.ground.pockets && Array.isArray(inst.world.packs) && inst.world.packs.length !== ctx.ground.pockets.length) ? inst.world : null;',
    to: '  let world = null; for (const m of inst.members) m.unitId = null;',
  },
  {
    id: 'no-void',
    what: 'an activity change no longer voids the banked fight',
    file: 'supabase/migrations/2026-08-17-fight-carry.sql',
    from: "           fight        = case when p_delta ? 'activity' then '{}'::jsonb\n",
    to: '           fight        = case when false then \'{}\'::jsonb\n',
  },
  {
    id: 'no-hp-ceiling',
    what: 'the hp upper bound is dropped (a forged 1-HP boss becomes legal at any value)',
    file: 'supabase/migrations/2026-08-17-fight-carry.sql',
    from: "           or (v_fight->>'hp')::numeric > v_fight_max then",
    to: "           or false then",
  },
  {
    /* Security F2. Reinstates the SHIPPED hole exactly: without the presence
       test, jsonb_typeof of an absent key is NULL and the whole gate — type AND
       ceiling — is skipped by three-valued logic. */
    id: 'no-presence-test',
    what: 'the key-presence test is dropped, so an omitted hp skips the whole ceiling check',
    file: 'supabase/migrations/2026-08-17-fight-carry.sql',
    from: "        if not (v_fight ? 'monster' and v_fight ? 'hp' and v_fight ? 'kills') then",
    to: '        if false then',
  },
  {
    /* Security F3. Reinstates the shipped narrow release. */
    id: 'narrow-release',
    what: 'only version_conflict releases the intent key, so bad_fight_hp bricks it for ~25h',
    file: 'supabase/migrations/2026-08-17-fight-carry.sql',
    from: "     and v_out->>'error' = any (c_release_codes) then",
    to: "     and v_out->>'error' = 'version_conflict' then",
  },
  {
    id: 'no-monster-lookup',
    what: 'the monster ceiling is not looked up at all, so any id is admitted',
    file: 'supabase/migrations/2026-08-17-fight-carry.sql',
    from: '        if v_fight_max is null then',
    to: '        v_fight_max := 999999999;\n        if false then',
  },
  {
    /* ── THE BITE-PROOF FOR THE CHAIN ITSELF (2026-09-16) ──────────────────
       derivationGuard above only asserts MEMBERSHIP: that a later toucher of
       hr_state_of is named on HR_STATE_OF_CHAIN. The body diff — "is it the
       predecessor's body plus insertions?" — is run-sql-tests.mjs PART 1f-ii,
       so membership is worth exactly as much as that diff is. THIS mutant is
       the proof that it is worth something: it registers nothing new, changes
       no list, and simply DELETES the `fight` projection from the restatement
       that is now the chain's last link. That is the P3 confiscation in one
       line — every accrual window would start a fresh monster at full HP —
       and it must go red.

       ⚠ GRADED BY run-sql-tests.mjs, NOT by this file, and the distinction is
         the whole point: this file would stay GREEN (the file is still on the
         chain, still last in the apply order), which is precisely why the
         membership check is not sufficient on its own. */
    id: 'chain-drops-fight',
    what: 'the restatement silently loses the `fight` projection (PART 1f-ii must diff it and go red)',
    file: 'supabase/migrations/2026-09-14-hr-state-of-restatement.sql',
    from: "      'fight', v_st.fight,\n",
    to: '',
    grader: 'tests/run-sql-tests.mjs',
  },
  {
    /* ── CLAIM AND SIM BOTH CREDITED (2026-09-17) ──────────────────────────
       2026-09-17-attended-xp-on-settle.sql lets a deferred ATTENDED combat-XP
       claim be priced over the span the settle just closed, because the retry
       arrives with elapsed ~ 0 and would otherwise be capped to nothing (the
       window then keeps the AWAY price, 60-99% low). The single line that makes
       that INSTEAD OF the away price rather than ON TOP of it is the
       subtraction of what the simulation already paid for the same span:

           v_topup := greatest(0, hr_combat_xp_cap(v_dmg_lvl, v_span_ms) - v_span_sim);

       Drop `- v_span_sim` and the character holds sim_xp PLUS the full cap for
       one span - a double-pay on a RANKED surface, and precisely the shape a
       reviewer cannot see by reading a header. The migration's own §4 GATE(c2)
       is the judge, so the grader is the file that REPLAYS the chain.

       ⚠ GRADED BY schema-drift.mjs, not by this file: this file never executes
         the migration, so asked as judge it would report SLIPPED and read as
         "the property is unguarded" when the truth is "the wrong judge". */
    id: 'topup-pays-on-top',
    what: 'the attended top-up stops subtracting the away simulation, so claim AND sim are both credited for one span',
    file: 'supabase/migrations/2026-09-17-attended-xp-on-settle.sql',
    from: '      v_topup    := greatest(0, public.hr_combat_xp_cap(v_dmg_lvl, v_span_ms) - v_span_sim);',
    to: '      v_topup    := greatest(0, public.hr_combat_xp_cap(v_dmg_lvl, v_span_ms));',
    grader: 'tests/schema-drift.mjs',
  },
];

/* ⚠ EACH MUTANT RUNS IN A CHILD PROCESS, and that is not a style choice. The
   first draft re-imported this module through a cache-busting URL — which busts
   THIS module's cache and not `accrual.js`'s, so every engine mutant ran
   against the ORIGINAL engine still resident in the module registry and
   reported SLIPPED. Four real, correctly-planted defects graded as undetectable
   by a harness that never loaded them: the "planted bug that was never planted"
   family, one level up. A fresh process has a fresh registry, and the SQL
   mutants need one anyway because bootReplay caches nothing across a run. */
async function mutate() {
  const { writeFile } = await import('node:fs/promises');
  const { spawnSync } = await import('node:child_process');
  const { childVerdict } = await import('./_mutant-verdict.mjs');
  const { snapshot, assertNoResidue, noteDirtyTree, finish } = await import('./mutation-safety.mjs');
  let bad = 0;
  /* THE SAME HAZARD THIS HARNESS'S NEIGHBOUR SHIPPED, closed before it could
     produce the same incident. A `finally` covers a throw; it does not cover a
     SIGTERM from a harness timeout, which is exactly how artisan-accrual's M1
     left an item-duplication bug in the deployed accrual engine on 2026-08-16.
     Two of the mutants below edit that SAME file, and one edits the migration
     hr_apply is generated from. See tests/mutation-safety.mjs. */
  assertNoResidue(MUTANTS.map((m) => ({ file: join(ROOT, m.file), from: m.from, to: m.to })));
  noteDirtyTree([...new Set(MUTANTS.map((m) => m.file))], { cwd: ROOT });
  for (const m of MUTANTS) {
    const path = join(ROOT, m.file);
    const original = snapshot(path);
    const hits = original.split(m.from).length - 1;
    if (hits !== 1) {
      console.log(`  ! ${m.id}: anchor matched ${hits} times, must match 1 — the mutant is not being `
        + 'planted, so its "caught" verdict would be meaningless');
      bad++;
      continue;
    }
    const mutated = original.replace(m.from, m.to);
    if (mutated === original) {
      console.log(`  ! ${m.id}: the patch changed nothing`);
      bad++;
      continue;
    }
    await writeFile(path, mutated, 'utf8');
    let out;
    try {
      /* A mutant may name a DIFFERENT grader. The membership half of the
         derivation property lives here; the body-diff half lives in
         run-sql-tests.mjs PART 1f-ii, and a mutant that this file cannot see
         by construction has to be scored by the file that can — otherwise it
         would report SLIPPED and read as "the chain is blind" when the truth
         is "the wrong judge was asked". */
      out = spawnSync(process.execPath,
        [join(ROOT, m.grader || 'tests/live-settlement.mjs'),
          ...(!m.grader && !m.file.endsWith('.sql') ? ['--engine'] : [])],
        { encoding: 'utf8', timeout: 900000, ...(m.file.startsWith('supabase/migrations/') ? { env: plantedEnv(m.file) } : {}) });
    } finally {
      await writeFile(path, original, 'utf8');
    }
    const v = childVerdict(out);
    if (v.kind === 'harness') { console.log(`  ! ${m.id} HARNESS, not a catch: ${v.why}`); bad++; } else if (v.kind === 'caught') {
      const n = (out.stdout || '').split('\n').filter((l) => l.startsWith('  x ')).length;
      console.log(`  ✓ ${m.id} CAUGHT (${n || '?'}) — ${m.what}`);
    } else { console.log(`  ✗ ${m.id} SLIPPED — ${m.what}`); bad++; }
  }
  return bad;
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--mutate')) {
    console.log('Live-settlement Phase 0 — mutation harness:');
    const bad = await mutate();
    // Restores, RE-HASHES against the pre-mutation snapshot, and exits 3 naming
    // the file if anything is still mutated.
    (await import('./mutation-safety.mjs')).finish(bad ? 1 : 0);
  }
  const found = await runAll({ engineOnly: process.argv.includes('--engine') });
  if (found.length) {
    console.log('Live settlement Phase 0 — FAILED:');
    for (const p of found) console.log('  x ' + p);
    process.exit(1);
  }
  console.log('Live settlement Phase 0 — the in-flight fight is server state, carried and re-clamped.');
  for (const line of engineGuard.report || []) console.log(`  ${line}`);
  /* Printed on every run, deliberately: the ceiling-parity count is the number
     that tells an operator the catalogue and src/data still agree, and a number
     nobody sees is a number nobody notices moving. */
  for (const line of sqlGuard.report || []) console.log(`  ${line}`);
}
