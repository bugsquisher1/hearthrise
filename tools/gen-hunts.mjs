#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-hunts.mjs — GENERATE THE SERVER HUNT CATALOGUE (lane C1).
//
// src/data/hunts.js is the single source of the named hunts. Postgres must know
// two facts only it can read under the lock: a hunt's Level floor (hr_hunt_below_range's
// warning; the gate refuses no Level, Tyler 2026-11-04 UTC) and its spawn set
// (hr_apply's fight-carry void keeps a checkpoint only on one of THIS hunt's
// monsters). Both are emitted here as `hr_hunts` / `hr_hunt_spawns`; nothing
// else about a hunt (name, theme, art) goes to SQL.
//
//   Regenerate:  node tools/gen-hunts.mjs
//   Verify:      node tools/gen-hunts.mjs --check   (exit 1 on drift)
//   Selftest:    node tools/gen-hunts.mjs --selftest (the refusals bite)
//
// REFUSES (throws, nothing written): an unknown monster id, a hunt id that is
// also a monster id (the pointer would be ambiguous), a bad id shape, duplicate
// hunt or spawn ids, a non-positive/non-integer weight, an invalid band, and
// (Security C2) a spawn that carries its OWN gate — a skill requirement, or a
// boss/champion flag — because a hunt's only gate is band[0] and a gated
// monster inside a hunt would be fought without its own gate ever being asked.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-4, step "Hunts as named areas — generated catalogue, one engine, band gate"):
//  Lane C1 (2026-10-20-hunts-*.sql): hunts as named areas. The hunt catalogue
//  is GENERATED from src/data/hunts.js (unknown monster ids refused); the ONE
//  engine rolls the next foe from the hunt's weights on its seeded rng; the
//  attended loop and the away span agree on a mixed hunt (AWAY-1); the server
//  files per-monster bestiary ops; training prices as before; the chain
//  replays and re-applies byte-identically with the §4 band gate executed.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { HUNTS, OPEN_HUNTS, CALLED_HUNTS, OPEN_HALL_HUNTS, TRAINING_HUNTS, TOWER_HUNTS } from '../src/data/hunts.js';
import { WORLD_BOSS_HUNTS } from '../src/data/world-boss.js';
import { MONSTERS } from '../src/data/monsters.js';
import { isMain } from '../tests/_is-main.mjs';
import { wholeViewOrRerun } from './pack/whole.mjs';
import { guardLists } from './lib/whole-list.mjs';
import { retiredOn } from './lib/retired-spawns.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 2026-10-20 and 2026-10-24-hunts-catalogue.generated.sql are APPLIED history (the Sewer hunt
   landed in the 10-24 one); the Meadowbrook Thicket and the Coppercap Warrens (lane
   hunts-forest-cave, integration v0.2.1) landed in 2026-10-25 (APPLIED history). The core rebuild's
   Level bands (CORE_NUMBERS_2026-10-19 Q9: the cellar 1-8, the sewer 8-25) landed in 2026-10-27 (APPLIED
   history). Mosslight Glade opens on its style-1 art (lane b-mosslight-art, 2026-10-22) in this forward
   file, which rewrites the same tables. */
/* v0.2.31 integration: Mosslight Glade OPEN on its art (lane b-mosslight-art) landed in 2026-11-22 (APPLIED history).
   Wickstead opens on its painted ground (lane b-wickstead-art, 2026-10-28) in this forward file. */
/* 2027-02-06 is APPLIED history. The Orchard Boar (Wickstead) and the Brook Bear (Mosslight Glade) join the spawn mixes
   (lane b-unsourced-items, 2026-10-28) in this forward file. */
/* 2027-02-08 is APPLIED history. The called rooms (Call out, lane/c-boss-call) join hr_hunts in 2027-03-12, with no spawn row: hunts.js CALLED_HUNTS. */
/* 2027-03-12 is the file before this one. THE TRAINING GROUNDS (lane/c-combat-training, Tyler 2026-11-08; src/data/training.js) join hr_hunts in this
   forward file, with no spawn row (their one door is hr_training_start, like a called room's): hunts.js TRAINING_HUNTS. */
/* 2027-04-16-combat-training is APPLIED history. THE FIVE MARCH PACKS FOLDED IN (lane/d-supply-prices, 2026-11-16): the income dial moves the open packs' own
   server rows (their kill bounds and drops' bids, restated by the whole hunt-sessions file), and tools/pack's GP-3 holds an applied pack file to what ship renders
   today unless every whole file carries the pack. This forward file is the same rows as 2027-04-16 with the five 2027-04-22 packs' hr_hunts rows folded in:
   no row moves. */
/* 2027-04-16 is the file before this one. THE BURNING TOWER (lane/c-tower-climb, Tyler 2026-11-14; src/data/tower.js) joins hr_hunts in this forward
   file, with no spawn row (its one door is hr_tower_start, its rooms the engine's: src/core/hunt/tower.js): hunts.js TOWER_HUNTS. It applies AFTER
   2027-04-24-tower-climb.sql, whose hr_hunt_admit sends the Tower to its one door before the ordinary gate reads hr_hunts, and its self-check
   refuses to land before that door stands: a Tower in hr_hunts with no door would be one the ordinary hr_hunt_enter opens. */
/* THE BURNING TOWER ON THE v0.2.135 SET (lane/c-tower-all, backend-architect, 2026-11-17; the Coordinator: one generator, ONE forward file regenerated on
   the assembled branch): 2027-04-27-march-folded-hunts-catalogue is the file before this one and this one carries it whole, the March packs folded in. It
   collapses 2027-04-24-tower-climb-hunts-catalogue (STAGED, never applied, now deleted): the Tower's one hr_hunts row joins here, and the file still
   refuses to land before 2027-04-24-tower-climb.sql's hr_hunt_admit sends the Tower to its one door. ORDER: right after 2027-04-24-tower-climb.sql. */
/* 2027-05-02-tower-hunts-catalogue is APPLIED history (v0.2.135). THE SEWER FROM LEVEL 5 (lane/d-party-pace, designer; Tyler 2026-11-18 "Yes, open at 5"): a four
   at Levels 5-7 in the Sewer earns about 1.6x the same heroes alone in the Thicket with no death (the board's "2026-11-18 Party pace"), so its band is 5-25.
   One hr_hunts row moves (millrace_sewer band_min 8 -> 5, hr_hunt_below_range's warning); no spawn row moves. ORDER: after everything applied with v0.2.138. */
/* 2027-05-06-sewer-from-five-hunts-catalogue is APPLIED history (v0.2.139). lane/c-catacombs (2026-11-18) moved it here: the descent's two wings join
   hr_hunts (hunts.js TOWER_HUNTS, the run hunts) once their one door stands, the Sewer's band 5-25 carried. */
/* 2027-05-08-catacombs-hunts-catalogue is APPLIED history. WICKSTEAD FROM LEVEL 10 (2026-12-12, one kind of hunt; level-curve C6: a four sent to Wickstead at
   Level 8 took 2.04x its Level 7 to make Level 9, the first hours of a new ground climbing from its floor; kept in the Thicket through Level 9, every step is
   1.6-1.85x): one hr_hunts row moves (wickstead band_min 8 -> 10, hr_hunt_below_range's warning); no spawn row moves. */
/* 1220-wickstead-from-ten-hunts-catalogue is APPLIED history; 1252-new-grounds-hunts-catalogue (lane/v0312-grounds, 2026-12-14): Hask's Ford re-cut 40-52 and the staged rows
   of Bellstone Cut, Hobb's Fell and the Saltings (re-derived on v0.3.11 from claude/project-thread-iyvgdp's 1245). */
/* 1252-new-grounds-hunts-catalogue is APPLIED history. THE WORLD BOSS'S ROOM (2026-12-22, src/data/world-boss.js) joins in 1563 with no spawn row, once
   1562-world-boss.sql's door stands: a ground with no hr_hunts row reads as Level 0, so every check that takes "the lowest ground" took his closed room. */
/* THE EARLY GROUND LEVELS (owner 2026-12-22): 1563-world-boss-hunts-catalogue.generated.sql is history; the hunt grounds whole: bands Sewer 5 to 9, Meadowbrook Thicket 8 to 14, Wickstead 12 to 18. */
/* THE CLAN BOSS (owner 2026-12-24, src/data/clan-boss.js): his room joins hr_hunts, once 2785-clan-boss.sql's door stands, whole after 1633. */
/* THE FIRST ADVENTURE (2026-12-25): 2786 is history. The Mill Cellar's new vermin join its spawn rows once 3120-first-adventure-items-catalogue has named them in hr_activities,
   beside the two it stopped fielding (security, 2026-12-26: either engine's save is accepted). */
export const OUT_NAME = '3122-mill-cellar-vermin-hunts-catalogue.generated.sql';
export const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
const ID = /^[a-z0-9_]{1,64}$/;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/* A monster field that gates fighting it. Any of these on a spawn is refused. */
const GATE_KEYS = ['reqSkill', 'reqLv', 'req', 'req_skill', 'req_lv', 'boss', 'champion'];

/** Validate `hunts` against `monsters`; returns normalised rows or throws. */
export function huntRows(hunts, monsters) {
  const seen = new Set();
  return hunts.map((h) => {
    if (!h || !ID.test(h.id)) throw new Error(`hunt id ${h && h.id} is not [a-z0-9_]{1,64}`);
    if (seen.has(h.id)) throw new Error(`hunt id ${h.id} is duplicated`);
    seen.add(h.id);
    if (own(monsters, h.id)) throw new Error(`hunt id ${h.id} is also a monster id`);
    for (const k of ['name', 'theme', 'family', 'art']) {
      if (typeof h[k] !== 'string' || !h[k]) throw new Error(`hunt ${h.id} has no ${k}`);
    }
    const [lo, hi] = Array.isArray(h.band) ? h.band : [];
    if (!(Number.isInteger(lo) && Number.isInteger(hi) && lo >= 0 && hi >= lo && hi <= 200)) {
      throw new Error(`hunt ${h.id} has an invalid band ${JSON.stringify(h.band)}`);
    }
    if (!Array.isArray(h.spawns) || h.spawns.length === 0) throw new Error(`hunt ${h.id} has no spawns`);
    const mons = new Set();
    const spawns = h.spawns.map((s) => {
      if (!s || !own(monsters, s.monster)) throw new Error(`hunt ${h.id} names unknown monster ${s && s.monster}`);
      if (mons.has(s.monster)) throw new Error(`hunt ${h.id} lists ${s.monster} twice`);
      const m = monsters[s.monster];
      /* A CALLED ROOM'S ONE DOOR IS ITS VERB (hr_boss_call): its boss is no spawn, so its hunt names none (below), and no other hunt may name him. */
      if (m.called === true && h.called !== true) throw new Error(`hunt ${h.id} spawn ${s.monster} is a called row`);
      /* A TRAINING DUMMY stands only on a training ground (src/data/training.js), and a training ground fields nothing else. */
      if ((m.dummy === true) !== !!h.train) throw new Error(`hunt ${h.id} spawn ${s.monster}: a dummy stands on a training ground, and only a dummy does`);
      /* (a keyed hall's boss is a boss row by design: src/data/boss-halls.js) */
      for (const g of h.called === true || h.hall === true || h.worldBoss === true ? [] : GATE_KEYS) {
        if (m[g] !== undefined && m[g] !== null && m[g] !== false) {
          throw new Error(`hunt ${h.id} spawn ${s.monster} carries its own gate (${g}); gated monsters are fought by declaration only`);
        }
      }
      mons.add(s.monster);
      if (!(Number.isInteger(s.w) && s.w >= 1 && s.w <= 1000)) {
        throw new Error(`hunt ${h.id} spawn ${s.monster} has invalid weight ${s.w}`);
      }
      return [s.monster, s.w];
    });
    if (!own(monsters, h.art)) throw new Error(`hunt ${h.id} art ${h.art} is not a monster id`);
    /* A called room's, a keyed hall's, a training ground's and the Tower's one door is its verb (hr_boss_call, hr_boss_hall_enter, hr_training_start,
       hr_tower_start): no spawn row names its foe. */
    return { id: h.id, lo, hi, spawns: h.called === true || h.hall === true || h.train || h.tower === true || h.worldBoss === true ? [] : spawns };
  }).sort((a, b) => (a.id < b.id ? -1 : 1));
}

/* A STAGED hunt (hunts.js `staged`: built, art pending) is not served: hr_hunts never names it. */
export function render(...a) { return guardLists(renderRaw(...a), OUT_NAME); }
function renderRaw(hunts = [...OPEN_HUNTS, ...CALLED_HUNTS, ...OPEN_HALL_HUNTS, ...TRAINING_HUNTS, ...TOWER_HUNTS, ...WORLD_BOSS_HUNTS], monsters = MONSTERS) {
  const r = huntRows(hunts, monsters);
  /* the engine before this one can still save (tools/lib/retired-spawns.mjs): what it fields and this one doesn't, after the hunt's own rows */
  for (const h of r) if (h.spawns.length) for (const x of retiredOn(h.id, h.spawns.map(([m]) => m), monsters)) h.spawns.push([x.monster, x.w]);
  /* THE TOWER'S DOOR FIRST (2027-04-24-tower-climb.sql): its hunt is in hr_hunts only where hr_hunt_admit already sends it to hr_tower_start */
  const towers = hunts.filter((h) => h.tower === true).map((h) => `'${h.id}'`);
  const doorFirst = towers.length ? `do $$
begin
  if strpos(coalesce((select prosrc from pg_proc where oid = to_regprocedure('public.hr_hunt_admit(uuid,integer,text)')), ''), 'tower_only') = 0
     or (select count(*) from public.hr_tower_rules r where r.hunt_id = any (array[${towers.join(', ')}]::text[])) <> ${towers.length}
     or (to_regprocedure('public.hr_catacomb_start(integer,text,integer,uuid)') is null and exists (select 1 from public.hr_tower_rules r where r.wing is not null)) then
    raise exception 'PRECONDITION: apply 2027-04-24-tower-climb.sql (the Tower) and 2027-05-08-catacombs.sql (the Catacombs'' wings) first: a run ground joins hr_hunts only once hr_hunt_admit sends it to its one door and that door stands';
  end if;
end $$;

` : '';
  /* HIS DOOR FIRST (1562-world-boss.sql): the ordinary Enter must already refuse his room */
  const bossFirst = hunts.some((h) => h.worldBoss === true) ? `do $$
begin
  if to_regprocedure('public.hr_world_boss_enter(integer,uuid)') is null
     or strpos(coalesce((select prosrc from pg_proc where oid = to_regprocedure('public.hr_hunt_admit(uuid,integer,text)')), ''), 'world_boss_only') = 0
     or to_regprocedure('public.hr_clan_boss_enter(integer,uuid)') is null
     or strpos((select prosrc from pg_proc where oid = to_regprocedure('public.hr_hunt_admit(uuid,integer,text)')), 'clan_boss_only') = 0 then
    raise exception 'PRECONDITION: apply 1562-world-boss.sql and 2785-clan-boss.sql first: an event room joins hr_hunts only once its one door stands'; end if;
end $$;

` : '';
  const digest = createHash('sha256').update(JSON.stringify(r)).digest('hex');
  const nSpawns = r.reduce((n, h) => n + h.spawns.length, 0);
  const huntValues = r.map((h) => `  ('${h.id}', ${h.lo}, ${h.hi})`).join(',\n');
  const spawnValues = r.flatMap((h) => h.spawns.map(([m, w]) => `  ('${h.id}', '${m}', ${w})`)).join(',\n');
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE HUNT CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-hunts.mjs from src/data/hunts.js.
--   Any hand edit FAILS \`node tools/gen-hunts.mjs --check\`.
--
--   hunt digest: ${digest}
--   ${r.length} hunts, ${nSpawns} spawns
--
-- Read by hr_apply (2026-10-20-hunts-start-gate.sql): the band floor and the
-- spawn set. Server-only: RLS on, NO policy, no client grant (the client reads
-- src/data/hunts.js). Idempotent: delete+insert inside the migration.
-- THE BURNING TOWER (lane/c-tower-climb, 2026-11-15): its hunt joins with no spawn row, and only once its one door stands (the check below).
-- THE UNMARKED CATACOMBS' WINGS (lane/c-catacombs, 2026-11-18): the descent's two run hunts join the same way, once hr_catacomb_start stands.
-- THE WORLD BOSS'S ROOM (2026-12-22): his one door is hr_world_boss_enter, so it joins with no spawn row too. 
-- THE CLAN BOSS'S ROOM (2026-12-24): his one door is hr_clan_boss_enter, so it joins with no spawn row as well. ORDER: right AFTER 2785-clan-boss.sql (1562 is long before it).
-- ════════════════════════════════════════════════════════════════════════

${doorFirst}${bossFirst}create table if not exists public.hr_hunts (
  hunt_id  text primary key check (hunt_id ~ '^[a-z0-9_]{1,64}$'),
  band_min int  not null check (band_min >= 0),
  band_max int  not null,
  constraint hr_hunts_band_ck check (band_max >= band_min)
);
create table if not exists public.hr_hunt_spawns (
  hunt_id    text not null references public.hr_hunts (hunt_id) on delete cascade,
  monster_id text not null,
  w          int  not null check (w between 1 and 1000),
  primary key (hunt_id, monster_id)
);
alter table public.hr_hunts enable row level security;
alter table public.hr_hunt_spawns enable row level security;
revoke all on public.hr_hunts, public.hr_hunt_spawns from public, anon, authenticated, service_role;

delete from public.hr_hunt_spawns;
delete from public.hr_hunts;
insert into public.hr_hunts (hunt_id, band_min, band_max) values
${huntValues};
insert into public.hr_hunt_spawns (hunt_id, monster_id, w) values
${spawnValues};

do $$
declare v_n int; v_role text;
begin
  select count(*) into v_n from public.hr_hunts;
  if v_n <> ${r.length} then raise exception 'hr_hunts has % rows, expected ${r.length}', v_n; end if;
  select count(*) into v_n from public.hr_hunt_spawns;
  if v_n <> ${nSpawns} then raise exception 'hr_hunt_spawns has % rows, expected ${nSpawns}', v_n; end if;
  -- Every spawn is a catalogued combat target, and no hunt id is one (disjoint pointers).
  if exists (select 1 from public.hr_hunt_spawns s where not exists (
               select 1 from public.hr_activities a where a.kind = 'combat' and a.activity_id = s.monster_id)) then
    raise exception 'hr_hunt_spawns names a monster that is not in hr_activities'; end if;
  if exists (select 1 from public.hr_hunts h join public.hr_activities a on a.activity_id = h.hunt_id) then
    raise exception 'a hunt id collides with an hr_activities id'; end if;
  -- Security C2: no spawn carries its own gate (a skill requirement or a boss flag).
  if exists (select 1 from public.hr_hunt_spawns s join public.hr_activities a
               on a.kind = 'combat' and a.activity_id = s.monster_id
              where a.req_skill is not null or a.req_lv is not null or a.is_boss) then
    raise exception 'a hunt spawn carries its own gate (req_skill / req_lv / is_boss)'; end if;
  -- No client role reads or writes either table; no policy exists.
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.hr_hunts', 'select,insert,update,delete,truncate')
       or has_table_privilege(v_role, 'public.hr_hunt_spawns', 'select,insert,update,delete,truncate') then
      raise exception '% holds a privilege on the hunt catalogue', v_role; end if;
  end loop;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename in ('hr_hunts', 'hr_hunt_spawns')) then
    raise exception 'a policy exists on the hunt catalogue'; end if;
end $$;
`;
}

/* --selftest: every refusal bites, and the shipped data passes. */
const BOSS = Object.keys(MONSTERS).find((id) => MONSTERS[id].boss === true);

function selftest() {
  if (!BOSS) { console.error('gen-hunts --selftest CANNOT RUN: no boss in the roster'); process.exit(2); }
  const base = HUNTS.map((h) => ({ ...h, spawns: h.spawns.map((s) => ({ ...s })) }));
  const cases = {
    'unknown monster': (b) => { b[0].spawns[0].monster = 'not_a_monster'; },
    'hunt id is a monster id': (b) => { b[0].id = 'rat'; },
    'bad id shape': (b) => { b[0].id = 'Mill Cellar'; },
    'duplicate hunt': (b) => { b[1].id = b[0].id; },
    'duplicate spawn': (b) => { b[0].spawns[1].monster = b[0].spawns[0].monster; },
    'zero weight': (b) => { b[0].spawns[0].w = 0; },
    'fractional weight': (b) => { b[0].spawns[0].w = 1.5; },
    'inverted band': (b) => { b[0].band = [10, 5]; },
    'proto id': (b) => { b[0].spawns[0].monster = 'constructor'; },
    'skill-gated spawn': (b) => { b[0].spawns[0].monster = '__gated_probe'; },
    'boss spawn': (b) => { b[0].spawns[0].monster = BOSS; },
    'a dummy on a hunting ground': (b) => { b[0].spawns[0].monster = 'yard_dummy'; },
    'a training ground fielding a monster': (b) => { b.push({ ...TRAINING_HUNTS[0], spawns: [{ monster: 'rat', w: 1 }] }); },
  };
  let bad = 0;
  huntRows(base, MONSTERS);
  /* The skill-gate case needs a monster that carries one; none does today. */
  const withGated = { ...MONSTERS, __gated_probe: { ...MONSTERS.rat, reqSkill: 'attack', reqLv: 50 } };
  for (const [name, mut] of Object.entries(cases)) {
    const b = base.map((h) => ({ ...h, band: [...h.band], spawns: h.spawns.map((s) => ({ ...s })) }));
    mut(b);
    let threw = false;
    try { huntRows(b, withGated); } catch { threw = true; }
    console.log(`  ${threw ? 'ok ' : 'RED'} refuses: ${name}`);
    if (!threw) bad++;
  }
  if (bad) { console.error(`gen-hunts --selftest: ${bad} refusal(s) did not bite`); process.exit(1); }
  console.log('gen-hunts --selftest: every refusal bites; shipped data passes');
}

/* GROUND PACKS: a whole file carries the base and the folded packs only (tools/pack/whole.mjs), so a new pack re-issues nothing */
if (isMain(import.meta.url) && wholeViewOrRerun(import.meta.url, OUT_NAME)) {
  if (process.argv.includes('--selftest')) {
    selftest();
  } else {
    const wanted = render();
    if (process.argv.includes('--check')) {
      const have = await readFile(OUT, 'utf8').catch(() => '');
      if (have.replace(/\r\n/g, '\n') !== wanted) {
        console.error('gen-hunts --check FAILED: ' + OUT_NAME + ' is stale. Run: node tools/gen-hunts.mjs');
        process.exit(1);
      }
      console.log('gen-hunts --check: catalogue matches src/data/hunts.js');
    } else {
      await writeFile(OUT, wanted);
      console.log(`wrote ${OUT}`);
    }
  }
}
