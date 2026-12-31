#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-clan-map.mjs — GENERATE THE TORN MAP'S SERVER CATALOGUE (src/data/clan-map.js).
//
//   hr_clan_map_rule    one row              CLAN_MAP
//   hr_clan_map_foes    a row a creature     its ground, the ground's Level, its own Level and Health, how many of it a dig takes
//   hr_clan_map_facts   a row a true thing   what a scrap can say of it, as the Bestiary states it (its Level and Health against the rule's marks are worked out)
//
//   node tools/gen-clan-map.mjs            write OUT_NAME
//   node tools/gen-clan-map.mjs --check    exit 1 if OUT_NAME is not what it would write
//   node tools/gen-clan-map.mjs --selftest every refusal bites
//
// REFUSES: a creature two grounds share (a dig there would be on either), a fact outside CLAN_MAP_FACTS, and a rule that cannot be played: at some Level
// a clan's grounds hold a creature its facts never single out.
// THE FORWARD-FILE RULE: an applied file is never regenerated in place; a moved row is a new file (OUT_NAME).
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { CLAN_MAP, CLAN_MAP_DIG, CLAN_MAP_FACTS, CLAN_MAP_NEVER } from '../src/data/clan-map.js';
import { OPEN_HUNTS } from '../src/data/hunts.js';
import { foeSays } from '../src/shell/clan-map-facts.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT_NAME = '3901-clan-map-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
const FIVES = Array.from({ length: 32 }, (_, i) => 10 + 5 * i), HEALTH = [125, 150, 175, 200, 250, 300, 350, 400, 500, 600, 700, 800, 900, 1000, 1200, 1400, 1600];

/* worked out on the server from the creature's Level and Health (3902-clan-map.sql hr_clan_map_says) */
const WORKED = ['over', 'under', 'tough', 'frail'];

/** Everything a scrap can say of a creature, as [fact, value] rows: ids, never words. */
export function factsOf(id) {
  const c = foeSays(id);
  return c.facts.concat(FIVES.map((n) => [c.level >= n ? 'over' : 'under', String(n)]), HEALTH.map((n) => [c.health >= n ? 'tough' : 'frail', String(n)]));
}

/** The catalogue: [{ id, hunt, level, kills, facts }], lowest ground first. */
export function catalogueOf(D = { map: CLAN_MAP, dig: CLAN_MAP_DIG, never: CLAN_MAP_NEVER, hunts: OPEN_HUNTS }) {
  const rows = [], met = new Map();
  for (const h of D.hunts.filter((x) => !D.never.includes(x.id))) {
    const all = h.spawns.reduce((n, s) => n + s.w, 0);
    for (const s of h.spawns) {
      if (met.has(s.monster)) throw new Error('gen-clan-map: ' + s.monster + ' lives on ' + met.get(s.monster) + ' and ' + h.id);
      met.set(s.monster, h.id);
      const kills = Math.max(D.dig.least, Math.round(D.dig.perHour * s.w / all / D.dig.step) * D.dig.step), facts = factsOf(s.monster), says = foeSays(s.monster);
      const odd = facts.find(([f, v]) => !CLAN_MAP_FACTS.includes(f) || !/^[a-z0-9_]{1,64}$/.test(v));
      if (odd) throw new Error('gen-clan-map: ' + s.monster + ' says ' + odd.join(' '));
      rows.push({ id: s.monster, hunt: h.id, level: h.band[0], kills, foe: says.level, health: says.health, facts });
    }
  }
  rows.sort((a, b) => a.level - b.level || (a.hunt < b.hunt ? -1 : a.hunt > b.hunt ? 1 : 0) || (a.id < b.id ? -1 : 1));
  for (const pool of poolsOf(rows, D.map)) {
    const bad = pool.foes.filter((f) => !singledOut(f, pool.foes, D.map));
    if (bad.length > pool.foes.length / 3) throw new Error('gen-clan-map: at Level ' + pool.level + ' no scraps single out ' + bad.map((f) => f.id).join(', '));
  }
  return rows;
}
/** Every pool a clan can draw from: one a Level at which the highest grounds change, from the third ground on (hr_clan_map_pool). */
export function poolsOf(rows, map) {
  const levels = [...new Set(rows.map((r) => r.level))].sort((a, b) => a - b);
  return levels.slice(2).map((level) => {
    const hunts = [...new Set(rows.filter((r) => r.level <= level).reverse().map((r) => r.hunt))].slice(0, map.grounds);
    return { level, foes: rows.filter((r) => hunts.includes(r.hunt)) };
  });
}
const has = (f, [k, v]) => f.facts.some(([a, b]) => a === k && b === v);
/** The facts of `f` a scrap may carry in this pool: true of at least `alone` creatures and not of all of them. */
export const usable = (f, foes, map) => f.facts.filter((x) => { const n = foes.filter((o) => has(o, x)).length; return n >= Math.min(map.alone, foes.length - 1) && n < foes.length; });
export const singledOut = (f, foes, map) => { const u = usable(f, foes, map); return foes.filter((o) => u.every((x) => has(o, x))).length === 1; };

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
export function buildSql(rows, map = CLAN_MAP) {
  const facts = rows.flatMap((r) => r.facts.filter(([f]) => !WORKED.includes(f)).map(([f, v]) => '(' + [q(r.id), q(f), q(v)].join(', ') + ')'));
  const lines = (l, n) => { const out = []; for (let i = 0; i < l.length; i += n) out.push('  ' + l.slice(i, i + n).join(', ')); return out.join(',\n'); };
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE TORN MAP'S CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-clan-map.mjs from src/data/clan-map.js, the open hunting grounds and the Bestiary. Any hand edit FAILS its --check.
--
-- STATUS: supabase/migration-notes/${OUT_NAME}.json (STAGED until the Coordinator applies it).
-- WHAT: three server-only catalogues, each rewritten whole. No function, grant or client verb.
-- ORDER: before 3902-clan-map.sql, which reads them.
-- Idempotent: made if absent, every row rewritten, so a second apply is byte-identical. No begin/commit.
-- REVERSIBLE: after 3902's own way back, drop the three tables.
-- ════════════════════════════════════════════════════════════════════════
create table if not exists public.hr_clan_map_rule (
  id           boolean primary key default true check (id),
  switch_id    text not null,
  scraps_min   int  not null check (scraps_min between 2 and 6),
  scraps_max   int  not null check (scraps_max between 2 and 6),
  members      int  not null check (members between 2 and 30),
  active_days  int  not null check (active_days between 1 and 30),
  share_hours  int  not null check (share_hours between 1 and 168),
  days         int  not null check (days between 1 and 30),
  gap_hours    int  not null check (gap_hours between 1 and 336),
  dig_hours    int  not null check (dig_hours between 1 and 72),
  grounds      int  not null check (grounds between 2 and 10),
  alone        int  not null check (alone between 2 and 20),
  caches       int  not null check (caches between 1 and 10),
  chest_hours  int  not null check (chest_hours between 1 and 336),
  level_marks  int[] not null,
  health_marks int[] not null,
  check (scraps_min <= scraps_max)
);
create table if not exists public.hr_clan_map_foes (
  monster_id text primary key check (monster_id ~ '^[a-z0-9_]{1,64}$'),
  hunt_id    text not null check (hunt_id ~ '^[a-z0-9_]{1,64}$'),
  level      int  not null check (level between 1 and 200),
  kills      int  not null check (kills between 1 and 1000),
  foe_level  int  not null check (foe_level between 1 and 250),
  health     int  not null check (health between 1 and 100000)
);
create table if not exists public.hr_clan_map_facts (
  monster_id text not null,
  fact       text not null check (fact in (${CLAN_MAP_FACTS.filter((f) => !WORKED.includes(f)).map(q).join(', ')})),
  value      text not null check (value ~ '^[a-z0-9_]{1,64}$'),
  primary key (monster_id, fact, value)
);
alter table public.hr_clan_map_rule enable row level security;
alter table public.hr_clan_map_foes enable row level security;
alter table public.hr_clan_map_facts enable row level security;
revoke all on public.hr_clan_map_rule, public.hr_clan_map_foes, public.hr_clan_map_facts from public, anon, authenticated, service_role;
comment on table public.hr_clan_map_rule is '${OUT_NAME}: the Torn Map''s rule (src/data/clan-map.js). Server-only.';
comment on table public.hr_clan_map_foes is '${OUT_NAME}: the creatures a Torn Map can lead to, and how many a dig takes. Server-only.';
comment on table public.hr_clan_map_facts is '${OUT_NAME}: what a scrap can say of each, as the Bestiary states it. Server-only.';

delete from public.hr_clan_map_rule;
insert into public.hr_clan_map_rule (switch_id, scraps_min, scraps_max, members, active_days, share_hours, days, gap_hours, dig_hours, grounds, alone, caches, chest_hours, level_marks, health_marks)
  values (${[q(map.switch), map.scrapsMin, map.scrapsMax, map.members, map.activeDays, map.shareHours, map.days, map.gapHours, map.digHours, map.grounds, map.alone, map.caches, map.chestHours, q('{' + FIVES + '}'), q('{' + HEALTH + '}')].join(', ')});
delete from public.hr_clan_map_foes;
insert into public.hr_clan_map_foes (monster_id, hunt_id, level, kills, foe_level, health) values
${lines(rows.map((r) => '(' + [q(r.id), q(r.hunt), r.level, r.kills, r.foe, r.health].join(', ') + ')'), 4)};
delete from public.hr_clan_map_facts;
insert into public.hr_clan_map_facts (monster_id, fact, value) values
${lines(facts, 6)};

do $chk$
begin
  if (select count(*) from public.hr_clan_map_foes) <> ${rows.length} or (select count(*) from public.hr_clan_map_facts) <> ${facts.length} then raise exception 'clan-map catalogue: the rows are not the file''s'; end if;
  if exists (select 1 from public.hr_clan_map_foes f where not exists (select 1 from public.hr_hunt_spawns s where s.hunt_id = f.hunt_id and s.monster_id = f.monster_id)) then
    raise exception 'clan-map catalogue: a creature is not on its ground here'; end if;
end $chk$;
`;
}

function selftest() {
  const good = { map: CLAN_MAP, dig: CLAN_MAP_DIG, never: CLAN_MAP_NEVER, hunts: OPEN_HUNTS }, bad = [];
  const sewer = OPEN_HUNTS.find((h) => h.id === 'millrace_sewer');
  const refused = (name, d) => { try { catalogueOf(d); bad.push(name); } catch (e) { if (!/^gen-clan-map/.test(e.message)) bad.push(name + ': ' + e.message); } };
  refused('a creature on two grounds', { ...good, hunts: [...OPEN_HUNTS, { ...sewer, id: 'again' }] });
  refused('scraps that never single one out', { ...good, map: { ...CLAN_MAP, alone: 13 } });
  return bad;
}

async function main() {
  if (process.argv.includes('--selftest')) {
    const bad = selftest();
    if (bad.length) { console.error('gen-clan-map: passed: ' + bad.join('; ')); process.exit(1); }
    console.log('gen-clan-map: both refusals bite'); return;
  }
  const sql = buildSql(catalogueOf());
  if (process.argv.includes('--check')) {
    const was = await readFile(OUT, 'utf8').catch(() => '');
    if (was.replace(/\r/g, '') !== sql) { console.error('gen-clan-map: ' + OUT_NAME + ' is not what src/data gives'); process.exit(1); }
    console.log('gen-clan-map: ' + OUT_NAME + ' is the data\'s'); return;
  }
  await writeFile(OUT, sql);
  console.log('wrote ' + OUT_NAME);
}
if (isMain(import.meta.url)) await main();
