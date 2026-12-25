#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-signature-drops.mjs — GENERATE THE SERVER'S SIGNATURE DROP CATALOGUE (lane/cloud-signatures-drop, systems, 2026-12-05;
// docs/design/redesign/20-v030-the-roads.md 1.3, the 23; src/core/signature-roll.js the roll's rules).
//
// src/data/signatures.js SIGNATURE_DROPS is the one source of which Signature drops where and as what. The engine rolls from it through
// src/core/signature-roll.js homesOn (an open ground's or an open hall's homes); the server re-proves every Signature piece the settle
// proposes against this table (1157-signature-drops.sql hr_trait_pieces_land), so nothing is typed twice:
//   hr_signature_drops   one row a Signature that drops through the settle: signature_id, n, hunt_id (the ground's hunt, or the keyed
//                        hall's), monster_id (its home), slot (the Signature's), base (the item it is), item_level (the base's), hall (true:
//                        it rolls with the hall boss's daily prize, off the scale; false: on the scale ground's kills)
// The rows are exactly what homesOn answers over every open ground and open hall, so a row the engine cannot roll is never served, and a
// Chest's row (no ground) is left out of it.
// THE HEARTH CHEST'S (lane/cloud-chest-signatures, 2026-12-05; src/core/chest-signatures.js the rules), a second file OUT_CHEST_NAME:
//   hr_signature_chest_drops   one row a Signature a Hearth Chest lock finds: signature_id, n, key_id (the lock: the key row a key of it
//                        opens as), slot, base, item_level, chance_ppm (a key's chance at it, the rule's, in parts per million).
//                        Read by hr_chest_open only (1163-chest-signatures.sql), which rolls it on the server's own stream
// Its rows are exactly what chestHomes answers, so no row the rule does not price is served; its own table, so the settle's land
// (hr_signature_drops) can never prove a chest Signature from a hunt.
//
// THE DAY FUSE (lane/sec-followups, 2026-12-06; Security review 2026-12-06 SIG-FLAME R-3, F-4), a third file OUT_FUSE_NAME:
//   hr_signature_rules   one row: day_fuse, the most Signatures the settle's land takes for one hero in one UTC day (DAY_FUSE below).
//                        Read by hr_trait_pieces_land only (1173-signature-day-fuse.sql): past it the whole settle is refused, journalled
//                        (signature_day_cap). A fuse against an engine bug or compromise, never a balance figure: honest play is ~100x under.
//
// THE FORWARD-FILE RULE: an applied file is history and is never regenerated in place; new rows are a new sequence file (OUT_NAME).
//
//   node tools/gen-signature-drops.mjs            write OUT_NAME, OUT_CHEST_NAME and OUT_FUSE_NAME
//   node tools/gen-signature-drops.mjs --check    exit 1 if any is not what it would write
//   node tools/gen-signature-drops.mjs --selftest every refusal bites
//
// REFUSES (throws, nothing written): a drop row whose Signature is no row, or homed on no monster; a ground that is neither an open scale
// ground nor an open hall; a home monster with no share of its scale ground's kills, or not its hall's boss; a base that is no item, or an
// item of another slot; a row the engine's own homesOn does not answer (one it cannot roll); an id that is not [a-z0-9_]. A chest row:
// a Signature homed on no chest or on another lock, a lock that is no key row, a base that is no item or of another slot, a row
// chestHomes does not price, a lock whose Signatures together pass a sure thing, a row with both a ground and a chest.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 1156-signature-drops-catalogue is APPLIED history; 1302-six-grounds-signature-drops-catalogue (v0.3.20, 2026-12-17): the Tanyards, the Lime Kilns, Sallow Moss, the Cobalt Delvings, the Charwood and Gallowgate open. */
/* 1580-named-finds-signature-drops-catalogue (2026-12-22, named finds before Level 35): 1302 is APPLIED history and this forward file carries it whole.
   Bellstone Cut rolls Quarry Chain; no other row moves. ORDER: after 1579. EDGE: before the engine. */
/* 2831-klappas-klub-signature-drops-catalogue.generated.sql (claude/project-thread-j8kh6k, 2026-12-24): the file before it carried whole. Klappa's Klub is a Signature: the Thicket rolls it on the Gray Wolf Pup; no other row moves. ORDER: after 2830. EDGE: before the engine. */
/* 2992-bellowsmouth-signature-drops-catalogue (claude/project-thread-f9bg8m, 2026-12-25): 2831 is staged before it and this forward file carries it whole.
   The Greenfire Smelter rolls the Bellowsmouth Wand on The Old Furnace; no other row moves. ORDER: after 2991. EDGE: before the engine. */
/* 3091-new-weapon-signatures-drops-catalogue (claude/project-thread-mvthgn, 2026-12-25): 2992 is staged before it and this forward file carries it whole. Six grounds roll
   one more each: Hobb, the Gatekeeper, the Ledger Wight, the Ash Sower, the Yard Bull and the Moss Hag; no other row moves. ORDER: after 3090. EDGE: before the engine. */
export const OUT_NAME = '3091-new-weapon-signatures-drops-catalogue.generated.sql';
const FIRST_NAME = '1156-signature-drops-catalogue.generated.sql';   // the applied chest file names the table's first file
export const OUT_CHEST_NAME = '1161-chest-signatures-catalogue.generated.sql';
export const OUT_FUSE_NAME = '1172-signature-day-fuse-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
const OUT_CHEST = join(ROOT, 'supabase', 'migrations', OUT_CHEST_NAME);
const OUT_FUSE = join(ROOT, 'supabase', 'migrations', OUT_FUSE_NAME);

/* THE DAY FUSE: Signatures one hero's settles may land in one UTC day (a fuse under the window's FOUND_MAX, as FOUND_MAX is under the kill
   bound: tools/gen-trait-pieces.mjs). MEASURED 2026-12-06 (lane/sec-followups) on the real settle (tests/hunt-core/fixtures/play-ground.mjs,
   one hour, full own-tier kit, Steady and Bold): the busiest hero is a Level 99 lone sword on Muster Barrows, 98 kills an hour, 0.149
   Signatures an hour (1.68x the ground's reference 0.089; a Level 99 four there 0.116 a hero, Hask's Ford 0.116, the Slake 0.081, the Pyre
   Field 0.080, Krell's Hold 0.060). A UTC day holds at most 24 hunted hours: at 0.149 an hour, 3.6 a day, and P(32 or more) ~ 1e-19; at
   three times that rate (a deeper pull nobody has played), P ~ 1e-7. tests/signature-drops-db.mjs SD-DB-3 holds the dial over the data's
   reference rates at that headroom; a forged engine lands at most this many a hero a day instead of FOUND_MAX a window. */
export const DAY_FUSE = 32;
const ID = /^[a-z0-9_]{1,64}$/;
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

async function load(root) {
  const v = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + v);
  const [sig, roll, grounds, halls, items, dr, gs, danger, chest, chests, dropHours] = await Promise.all([imp('src/data/signatures.js'), imp('src/core/signature-roll.js'),
    imp('src/data/hunt-grounds.js'), imp('src/data/boss-halls.js'), imp('src/data/items.js'), imp('src/core/drop-rate.js'),
    imp('src/data/gear-steps.js'), imp('src/data/danger.js'), imp('src/core/chest-signatures.js'), imp('src/data/chests.js'), imp('src/data/drop-hours.js')]);
  return { sig, roll, grounds, halls, items, dr, gs, danger, chest, chests, dropHours };
}

/** The resolved rows of the data, refused on a defect. */
export function rowsOf(d) {
  const { SIGNATURES, SIGNATURE_DROPS } = d.sig;
  const { OPEN_GROUNDS, OPEN_HALL_GROUNDS } = d.grounds;
  const ITEMS = d.items.ITEMS, TS = d.gs.GEAR_STEPS.traitSlots;
  const rows = [];
  for (const id of Object.keys(SIGNATURE_DROPS).sort()) {
    const dr = SIGNATURE_DROPS[id];
    if (!ID.test(id)) throw new Error(id + ': not an id');
    if (!own(dr, 'ground')) continue;
    const s = SIGNATURES[id];
    if (!s) throw new Error(id + ': a drop row with no Signature');
    if (!s.home || s.home.kind !== 'monster' || !ID.test(s.home.id)) throw new Error(id + ': a ground drop homed on no monster');
    const hall = own(OPEN_HALL_GROUNDS, dr.ground);
    const g = hall ? OPEN_HALL_GROUNDS[dr.ground] : OPEN_GROUNDS[dr.ground];
    if (!g || (!hall && !own(d.danger.DANGER_GROUNDS, dr.ground))) throw new Error(id + ': ' + dr.ground + ' is neither an open scale ground nor an open hall');
    if (hall ? d.halls.hallBossOf(g) !== s.home.id : !((d.dr.killShares(g) || {})[s.home.id] > 0)) {
      throw new Error(id + ': its home ' + s.home.id + ' is not ' + (hall ? 'the hall\'s boss' : 'killed on ' + dr.ground));
    }
    const it = ITEMS[dr.base];
    if (!it || !ID.test(dr.base)) throw new Error(id + ': base ' + dr.base + ' is no item');
    if (d.dr.traitSlotOf(it.slot, TS) !== d.dr.traitSlotOf(s.slot, TS)) throw new Error(id + ': base ' + dr.base + ' fills ' + it.slot + ', not ' + s.slot);
    const home = (d.roll.homesOn(dr.ground)[s.home.id] || []).find((h) => h.id === id);
    if (!home || home.base !== dr.base) throw new Error(id + ': the engine does not roll it on ' + dr.ground + ' (signature-roll.js homesOn)');
    rows.push({ id, n: s.n, hunt: dr.ground, monster: s.home.id, slot: s.slot, base: dr.base, il: home.iL, hall });
  }
  /* the other way: every home the engine rolls on an open ground or hall is a row here */
  for (const gid of [...Object.keys(OPEN_GROUNDS), ...Object.keys(OPEN_HALL_GROUNDS)]) {
    for (const list of Object.values(d.roll.homesOn(gid))) for (const h of list) if (!rows.some((r) => r.id === h.id && r.hunt === gid)) throw new Error(h.id + ': rolled on ' + gid + ' with no row');
  }
  return rows;
}

/** The Hearth Chest's resolved rows (src/core/chest-signatures.js chestHomes), refused on a defect. */
export function chestRowsOf(d) {
  const { SIGNATURES, SIGNATURE_DROPS } = d.sig;
  const ITEMS = d.items.ITEMS, TS = d.gs.GEAR_STEPS.traitSlots;
  const keys = d.chests.HEARTH_CHEST_KEYS;
  const homes = d.chest.chestHomes(SIGNATURE_DROPS, SIGNATURES, keys);
  const rows = [];
  for (const id of Object.keys(SIGNATURE_DROPS).sort()) {
    const dr = SIGNATURE_DROPS[id];
    if (!own(dr, 'chest')) continue;
    if (!ID.test(id)) throw new Error(id + ': not an id');
    if (own(dr, 'ground')) throw new Error(id + ': a row with a ground and a chest (one home)');
    const s = SIGNATURES[id];
    if (!s) throw new Error(id + ': a chest row with no Signature');
    if (!s.home || s.home.kind !== 'chest' || s.home.id !== dr.chest) throw new Error(id + ': homed on ' + JSON.stringify(s.home) + ', not the ' + dr.chest + ' lock');
    if (!keys.some((k) => k.id === dr.chest)) throw new Error(id + ': the ' + dr.chest + ' lock is no key row (src/data/chests.js)');
    const it = ITEMS[dr.base];
    if (!it || !ID.test(String(dr.base))) throw new Error(id + ': base ' + dr.base + ' is no item');
    if (d.dr.traitSlotOf(it.slot, TS) !== d.dr.traitSlotOf(s.slot, TS)) throw new Error(id + ': base ' + dr.base + ' fills ' + it.slot + ', not ' + s.slot);
    const home = (homes[dr.chest] || []).find((h) => h.id === id);
    if (!home || home.base !== dr.base || !(home.ppm >= 1 && home.ppm <= 1000000)) throw new Error(id + ': the rule does not price it on the ' + dr.chest + ' lock (chest-signatures.js chestHomes)');
    rows.push({ id, n: s.n, lock: dr.chest, slot: s.slot, base: dr.base, il: home.iL, ppm: home.ppm });
  }
  /* the other way: every home the rule prices is a row here; and a lock's rows stack inside a sure thing (one draw a key) */
  for (const [lock, list] of Object.entries(homes)) {
    for (const h of list) if (!rows.some((r) => r.id === h.id && r.lock === lock)) throw new Error(h.id + ': priced on the ' + lock + ' lock with no row');
    if (list.reduce((a, h) => a + h.ppm, 0) > 1000000) throw new Error('the ' + lock + ' lock\'s Signatures add up past a sure thing');
  }
  return rows;
}

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";

export function buildSql(rows) {
  const scale = rows.filter((r) => !r.hall).length, hall = rows.length - scale;
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE SIGNATURE DROP CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-signature-drops.mjs from src/data/signatures.js SIGNATURE_DROPS through src/core/signature-roll.js homesOn.
--   Any hand edit FAILS \`node tools/gen-signature-drops.mjs --check\`.
--
-- STATUS: supabase/migration-notes/${OUT_NAME}.json (STAGED until the Coordinator applies it).
-- WHAT (lane/cloud-signatures-drop, 2026-12-05; 20-v030-the-roads.md 1.3): the numbers 1157-signature-drops.sql re-proves a found Signature
-- against: hr_signature_drops (${rows.length} rows: ${scale} on a scale ground's kills, ${hall} with a keyed hall's daily prize), rewritten whole. A Hearth
-- Chest's Signature is not here: its lock's are ${OUT_CHEST_NAME}'s.
-- ORDER: ${OUT_NAME.slice(0, 4)} in its name, after the ground packs and the trait-pieces catalogue it is checked against; 1157-signature-drops.sql reads it. Idempotent: the table is made if missing and its rows
-- rewritten whole, so a second apply is byte-identical. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none added. A catalogue table, RLS on, no policy, no grant to any client role. No value moves here. ON THE PRE-EA
-- SECURITY LIST as the bounds of S-41 (what a found Signature may be, 13-security-list.md).
-- REVERSIBLE: drop the table (after 1157-signature-drops.sql's land is restated without it).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_hunt_grounds') is null or to_regclass('public.hr_items') is null or to_regclass('public.hr_boss_halls') is null
     or to_regclass('public.hr_piece_signatures') is null or to_regclass('public.hr_piece_grounds') is null then
    raise exception 'PRECONDITION: the hunt-sessions, items and trait-piece catalogues first (hr_hunt_grounds, hr_items, hr_boss_halls, hr_piece_signatures, hr_piece_grounds)'; end if;
end $mig$;

-- ── §1 THE TABLE ─────────────────────────────────────────────────────────────
create table if not exists public.hr_signature_drops (
  signature_id text primary key check (signature_id ~ '^[a-z0-9_]{1,64}$'),
  n            int  not null unique check (n >= 1),
  hunt_id      text not null check (hunt_id ~ '^[a-z0-9_]{1,64}$'),
  monster_id   text not null check (monster_id ~ '^[a-z0-9_]{1,64}$'),
  slot         text not null check (slot ~ '^[a-z0-9_]{1,32}$'),
  base         text not null check (base ~ '^[a-z0-9_]{1,64}$'),
  item_level   int  not null check (item_level >= 0),
  hall         boolean not null
);
create index if not exists hr_signature_drops_by_home on public.hr_signature_drops (hunt_id, monster_id);
alter table public.hr_signature_drops enable row level security;
revoke all on public.hr_signature_drops from public, anon, authenticated, service_role;
comment on table public.hr_signature_drops is '${OUT_NAME}: the Signatures that drop through the settle (src/data/signatures.js SIGNATURE_DROPS): the hunt and home monster whose kill rolls each, the piece it is and its item Level, and whether it rolls with a keyed hall''s daily prize. Read by hr_trait_pieces_land only.';

-- ── §2 THE ROWS ──────────────────────────────────────────────────────────────
delete from public.hr_signature_drops;
insert into public.hr_signature_drops (signature_id, n, hunt_id, monster_id, slot, base, item_level, hall) values
${rows.map((r) => `  (${q(r.id)}, ${r.n}, ${q(r.hunt)}, ${q(r.monster)}, ${q(r.slot)}, ${q(r.base)}, ${r.il}, ${r.hall})`).join(',\n')};

-- ── §3 SELF-CHECK (CLAUDE.md §4) ─────────────────────────────────────────────
do $mig$
begin
  if (select count(*) from public.hr_signature_drops) <> ${rows.length} or (select count(*) from public.hr_signature_drops where hall) <> ${hall} then
    raise exception 'VERIFY(a): the catalogue holds the wrong counts'; end if;
  if exists (select 1 from public.hr_signature_drops s where not exists (select 1 from public.hr_items i where i.item_id = s.base)) then
    raise exception 'VERIFY(a): a Signature''s base is no item'; end if;
  if exists (select 1 from public.hr_signature_drops s where not exists (select 1 from public.hr_piece_signatures p where p.signature_id = s.signature_id and p.slot = s.slot)) then
    raise exception 'VERIFY(a): a Signature''s slot is not the piece catalogue''s (hr_piece_signatures)'; end if;
  if exists (select 1 from public.hr_signature_drops s where not s.hall and not exists (select 1 from public.hr_piece_grounds g where g.hunt_id = s.hunt_id)) then
    raise exception 'VERIFY(a): a scale Signature''s ground is no open scale ground (hr_piece_grounds)'; end if;
  if exists (select 1 from public.hr_signature_drops s where s.hall and not exists (select 1 from public.hr_boss_halls h where h.hunt_id = s.hunt_id and h.monster_id = s.monster_id)) then
    raise exception 'VERIFY(a): a hall Signature is not its hall boss''s (hr_boss_halls)'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated']) g(r) where has_table_privilege(g.r, 'public.hr_signature_drops', 'select')) then
    raise exception 'VERIFY(b): a client role reads the Signature catalogue'; end if;
  raise notice 'gen-signature-drops: % Signatures drop (% with a hall''s prize); all green', ${rows.length}, ${hall};
end $mig$;
`;
}

/** The chest catalogue's SQL. `d` the loaded modules: the header states the rule's own numbers, and the Signatures homed on a chest with no
    drop row (the ones that never drop: #40) are named in the self-check. */
export function buildChestSql(rows, d) {
  const { SIGNATURES, SIGNATURE_DROPS } = d.sig;
  const H = d.dropHours.DROP_HOURS.rarity.signature.everyHours;
  const locks = [...new Set(rows.map((r) => r.lock))];
  const kh = locks.map((l) => l + ' ' + d.chest.lockKeyHours(l).toFixed(2) + ' h').join(', ');
  const never = Object.keys(SIGNATURES).filter((id) => SIGNATURES[id].home && SIGNATURES[id].home.kind === 'chest' && !own(SIGNATURE_DROPS, id)).sort();
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE HEARTH CHEST'S SIGNATURE CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-signature-drops.mjs from src/data/signatures.js SIGNATURE_DROPS { chest, base } through
--   src/core/chest-signatures.js chestHomes. Any hand edit FAILS \`node tools/gen-signature-drops.mjs --check\`.
--
-- STATUS: supabase/migration-notes/${OUT_CHEST_NAME}.json (STAGED until the Coordinator applies it).
-- WHAT (lane/cloud-chest-signatures, 2026-12-05; 20-v030-the-roads.md 1.3 "The Tower, Hearth Chest"): the Signatures a key of a Hearth Chest
-- lock finds, read by hr_chest_open only (1163-chest-signatures.sql): hr_signature_chest_drops (${rows.length} rows on ${locks.length} locks), rewritten
-- whole. chance_ppm is the rule's (src/core/chest-signatures.js): a key's hours (the family's week over its opens: ${kh}) over
-- a Signature's ${H} h, each row its own share of one draw a key. Signatures homed on a chest with no drop row never drop: ${never.join(', ') || 'none'}.
-- ORDER: ${OUT_CHEST_NAME.slice(0, 4)} in its name, before 1163-chest-signatures.sql (its reader). Safe on either side of 1158-arm-signatures.sql: nothing
-- reads it until 1163. Idempotent: the table is made if missing and its rows rewritten whole, so a second apply is byte-identical. No
-- begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none added. A catalogue table, RLS on, no policy, no grant to any client role. No value moves here. ON THE PRE-EA
-- SECURITY LIST as the bounds of S-78 (what a chest's Signature may be and how often, 13-security-list.md).
-- REVERSIBLE: drop the table (after 1163-chest-signatures.sql's open is restated without it).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_chest_keys') is null or to_regclass('public.hr_items') is null or to_regclass('public.hr_piece_signatures') is null
     or to_regclass('public.hr_signature_drops') is null then
    raise exception 'PRECONDITION: the chest, items and trait-piece catalogues and ${FIRST_NAME} first (hr_chest_keys, hr_items, hr_piece_signatures, hr_signature_drops)'; end if;
end $mig$;

-- ── §1 THE TABLE ─────────────────────────────────────────────────────────────
create table if not exists public.hr_signature_chest_drops (
  signature_id text primary key check (signature_id ~ '^[a-z0-9_]{1,64}$'),
  n            int  not null unique check (n >= 1),
  key_id       text not null check (key_id ~ '^[a-z0-9_]{1,64}$'),
  slot         text not null check (slot ~ '^[a-z0-9_]{1,32}$'),
  base         text not null check (base ~ '^[a-z0-9_]{1,64}$'),
  item_level   int  not null check (item_level >= 0),
  chance_ppm   int  not null check (chance_ppm between 1 and 1000000)
);
create index if not exists hr_signature_chest_drops_by_key on public.hr_signature_chest_drops (key_id);
alter table public.hr_signature_chest_drops enable row level security;
revoke all on public.hr_signature_chest_drops from public, anon, authenticated, service_role;
comment on table public.hr_signature_chest_drops is '${OUT_CHEST_NAME}: the Signatures a key of a Hearth Chest lock finds (src/data/signatures.js SIGNATURE_DROPS { chest, base }): the lock (the key row a key opens as), the piece it is and its item Level, and a key''s chance at it in parts per million (src/core/chest-signatures.js). Read by hr_chest_open only.';

-- ── §2 THE ROWS ──────────────────────────────────────────────────────────────
delete from public.hr_signature_chest_drops;
insert into public.hr_signature_chest_drops (signature_id, n, key_id, slot, base, item_level, chance_ppm) values
${rows.map((r) => `  (${q(r.id)}, ${r.n}, ${q(r.lock)}, ${q(r.slot)}, ${q(r.base)}, ${r.il}, ${r.ppm})`).join(',\n')};

-- ── §3 SELF-CHECK (CLAUDE.md §4) ─────────────────────────────────────────────
do $mig$
begin
  if (select count(*) from public.hr_signature_chest_drops) <> ${rows.length} or (select count(distinct key_id) from public.hr_signature_chest_drops) <> ${locks.length} then
    raise exception 'VERIFY(a): the chest catalogue holds the wrong counts'; end if;
  if exists (select 1 from public.hr_signature_chest_drops s where not exists (select 1 from public.hr_items i where i.item_id = s.base)) then
    raise exception 'VERIFY(a): a chest Signature''s base is no item'; end if;
  if exists (select 1 from public.hr_signature_chest_drops s where not exists (select 1 from public.hr_piece_signatures p where p.signature_id = s.signature_id and p.slot = s.slot)) then
    raise exception 'VERIFY(a): a chest Signature''s slot is not the piece catalogue''s (hr_piece_signatures)'; end if;
  if exists (select 1 from public.hr_signature_chest_drops s where not exists (select 1 from public.hr_chest_keys k where k.key_id = s.key_id)) then
    raise exception 'VERIFY(a): a chest Signature''s lock is no key row (hr_chest_keys)'; end if;
  if exists (select 1 from public.hr_signature_chest_drops c join public.hr_signature_drops s on s.signature_id = c.signature_id) then
    raise exception 'VERIFY(a): a Signature has a chest row and a settle row (one home)'; end if;
  if exists (select 1 from public.hr_signature_chest_drops group by key_id having sum(chance_ppm) > 1000000) then
    raise exception 'VERIFY(a): a lock''s Signatures add up past a sure thing'; end if;
  if exists (select 1 from public.hr_signature_chest_drops where signature_id = any (array[${never.map(q).join(', ')}]::text[])) then
    raise exception 'VERIFY(a): a Signature that never drops has a chest row'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated']) g(r) where has_table_privilege(g.r, 'public.hr_signature_chest_drops', 'select')) then
    raise exception 'VERIFY(b): a client role reads the chest catalogue'; end if;
  raise notice 'gen-signature-drops: % chest Signatures on % locks; all green', ${rows.length}, ${locks.length};
end $mig$;
`;
}

/** The day fuse's SQL (hr_signature_rules, one row). Refuses a fuse that is not a whole number of at least 1. */
export function buildFuseSql(fuse = DAY_FUSE) {
  if (!Number.isSafeInteger(fuse) || fuse < 1) throw new Error('DAY_FUSE ' + fuse + ' is not a whole number of at least 1');
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE SIGNATURE DAY FUSE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-signature-drops.mjs (DAY_FUSE, its measurement beside it). Any hand edit FAILS
--   \`node tools/gen-signature-drops.mjs --check\`.
--
-- STATUS: supabase/migration-notes/${OUT_FUSE_NAME}.json (STAGED until the Coordinator applies it).
-- WHAT (lane/sec-followups, 2026-12-06; Security review 2026-12-06 SIG-FLAME R-3, F-4): hr_signature_rules, one row: day_fuse ${fuse}, the most
-- Signatures the settle's land takes for one hero in one UTC day. Read by hr_trait_pieces_land only (1173-signature-day-fuse.sql). A fuse
-- against an engine bug or compromise (a forged engine landed up to FOUND_MAX 32 a window a hero), never a balance figure.
-- ORDER: ${OUT_FUSE_NAME.slice(0, 4)} in its name, before 1173-signature-day-fuse.sql (its reader). Idempotent: the table is made if missing and its row
-- rewritten whole, so a second apply is byte-identical. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: narrower. A catalogue table, RLS on, no policy, no grant to any client role. No value moves here.
-- REVERSIBLE: drop the table (after 1173-signature-day-fuse.sql's land is restated without it).
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE TABLE ─────────────────────────────────────────────────────────────
create table if not exists public.hr_signature_rules (
  id       boolean primary key default true check (id),
  day_fuse int     not null check (day_fuse >= 1)
);
alter table public.hr_signature_rules enable row level security;
revoke all on public.hr_signature_rules from public, anon, authenticated, service_role;
comment on table public.hr_signature_rules is '${OUT_FUSE_NAME}: the Signature drop''s server fuses (tools/gen-signature-drops.mjs DAY_FUSE): day_fuse, the most Signatures the settle''s land takes for one hero in one UTC day. Read by hr_trait_pieces_land only.';

-- ── §2 THE ROW ───────────────────────────────────────────────────────────────
delete from public.hr_signature_rules;
insert into public.hr_signature_rules (id, day_fuse) values (true, ${fuse});

-- ── §3 SELF-CHECK (CLAUDE.md §4) ─────────────────────────────────────────────
do $mig$
begin
  if (select count(*) from public.hr_signature_rules) <> 1 or (select day_fuse from public.hr_signature_rules where id) <> ${fuse} then
    raise exception 'VERIFY(a): hr_signature_rules does not hold the one fuse row (${fuse})'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated']) g(r) where has_table_privilege(g.r, 'public.hr_signature_rules', 'select')) then
    raise exception 'VERIFY(b): a client role reads the Signature fuse'; end if;
  raise notice 'gen-signature-drops: the Signature day fuse is % a hero a UTC day; all green', ${fuse};
end $mig$;
`;
}

export async function generate(root = ROOT) { return guardLists(buildSql(rowsOf(await load(root))), OUT_NAME); }
export async function generateChest(root = ROOT) { const d = await load(root); return guardLists(buildChestSql(chestRowsOf(d), d), OUT_CHEST_NAME); }

async function selftest() {
  const base = await load(ROOT);
  const bites = [];
  const SD = base.sig.SIGNATURE_DROPS, S = base.sig.SIGNATURES;
  const tryRows = (name, patch) => {
    try { rowsOf({ ...base, ...patch() }); bites.push(name + ': NOT refused'); } catch { /* refused */ }
  };
  const tryChest = (name, patch) => {
    try { chestRowsOf({ ...base, ...patch() }); bites.push(name + ': NOT refused'); } catch { /* refused */ }
  };
  const drops = (o) => ({ sig: { ...base.sig, SIGNATURE_DROPS: { ...SD, ...o } } });
  tryRows('a drop row with no Signature', () => drops({ no_such_signature: { ground: 'muster_barrows', base: 'mithril_belt' } }));
  tryRows('a ground drop homed on a chest', () => ({ sig: { ...base.sig, SIGNATURES: { ...S, cairn_belt: { ...S.cairn_belt, home: { kind: 'chest', id: 'bronze' } } } } }));
  tryRows('a staged ground', () => drops({ cairn_belt: { ground: 'carters_rest', base: 'mithril_belt' } }));
  tryRows('a home not killed on its ground', () => drops({ cairn_belt: { ground: 'hasks_ford', base: 'mithril_belt' } }));
  tryRows('a hall Signature not its boss\'s', () => drops({ cairn_belt: { ground: 'krells_hold_hall', base: 'mithril_belt' } }));
  tryRows('a base that is no item', () => drops({ cairn_belt: { ground: 'muster_barrows', base: 'no_such_belt' } }));
  tryRows('a base of another slot', () => drops({ cairn_belt: { ground: 'muster_barrows', base: 'mithril_sword' } }));
  tryRows('a row the engine cannot roll', () => ({ roll: { ...base.roll, homesOn: () => ({}) } }));
  tryRows('a home the engine rolls with no row', () => ({ roll: { ...base.roll, homesOn: (g) => (g === 'the_slake' ? { ...base.roll.homesOn(g), mudlark: [...base.roll.homesOn(g).mudlark, { id: 'cairn_belt', base: 'mithril_belt' }] } : base.roll.homesOn(g)) } }));
  /* the served rows: no Chest row, every ground open */
  { const r = rowsOf(base); if (r.some((x) => !x.hunt) || r.length < 20) bites.push('the served rows are ' + r.length + ' with a Chest row or fewer than the 20 settle drops'); }
  /* THE CHEST'S ROWS (lane/cloud-chest-signatures) */
  const lock = (o) => ({ sig: { ...base.sig, SIGNATURE_DROPS: { ...SD, ...o } } });
  tryChest('a chest row with no Signature', () => lock({ no_such_signature: { chest: 'gold', base: 'archmage_pants' } }));
  tryChest('a chest row on another lock than its home', () => lock({ lychgate_leggings: { chest: 'silver', base: 'archmage_pants' } }));
  tryChest('a chest row on a lock that is no key', () => ({ sig: { ...base.sig, SIGNATURES: { ...S, lychgate_leggings: { ...S.lychgate_leggings, home: { kind: 'chest', id: 'iron' } } },
    SIGNATURE_DROPS: { ...SD, lychgate_leggings: { chest: 'iron', base: 'archmage_pants' } } } }));
  tryChest('a chest row whose Signature is a monster\'s', () => lock({ cairn_belt: { chest: 'gold', base: 'mithril_belt' } }));
  tryChest('a chest base that is no item', () => lock({ lychgate_leggings: { chest: 'gold', base: 'no_such_pants' } }));
  tryChest('a chest base of another slot', () => lock({ lychgate_leggings: { chest: 'gold', base: 'archmage_body' } }));
  tryChest('a row with a ground and a chest', () => lock({ lychgate_leggings: { chest: 'gold', ground: 'muster_barrows', base: 'archmage_pants' } }));
  tryChest('a chest row the rule does not price', () => ({ chest: { ...base.chest, chestHomes: () => ({}) } }));
  tryChest('a lock past a sure thing', () => ({ chest: { ...base.chest, chestHomes: (...a) => Object.fromEntries(Object.entries(base.chest.chestHomes(...a)).map(([k, l]) => [k, l.map((h) => ({ ...h, ppm: 600000 }))])) } }));
  /* the served chest rows: the Bronze and Gold locks' three, #40 never */
  { const r = chestRowsOf(base); if (r.length !== 3 || r.some((x) => x.id === 'hearth_masons_cloak' || x.lock === 'platinum')) bites.push('the chest rows are ' + JSON.stringify(r)); }
  /* THE DAY FUSE (R-3): a fuse of no Signature, a fraction or none at all is refused; the served one is DAY_FUSE */
  for (const bad of [0, -1, 1.5, null]) { try { buildFuseSql(bad); bites.push('a day fuse of ' + bad + ': NOT refused'); } catch { /* refused */ } }
  if (!buildFuseSql().includes('values (true, ' + DAY_FUSE + ');')) bites.push('the served fuse is not DAY_FUSE ' + DAY_FUSE);
  if (bites.length) { console.error('gen-signature-drops --selftest FAILED:\n  ' + bites.join('\n  ')); process.exit(1); }
  console.log('gen-signature-drops --selftest: 22 refusals bite, the 20 settle drops served with no Chest row, the chest\'s three served and no #40, the day fuse ' + DAY_FUSE);
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) await selftest();
  else {
    const files = [[OUT, OUT_NAME, await generate()], [OUT_CHEST, OUT_CHEST_NAME, await generateChest()], [OUT_FUSE, OUT_FUSE_NAME, guardLists(buildFuseSql(), OUT_FUSE_NAME)]];
    if (process.argv.includes('--check')) {
      for (const [path, name, sql] of files) {
        const have = await readFile(path, 'utf8').catch(() => '');
        if (have.replace(/\r/g, '') !== sql) { console.error('gen-signature-drops --check FAILED: ' + name + ' is stale. Run: node tools/gen-signature-drops.mjs'); process.exit(1); }
      }
      console.log('gen-signature-drops --check: the three catalogues match src/data and DAY_FUSE');
    } else {
      for (const [path, , sql] of files) { await writeFile(path, sql); console.log('wrote ' + path); }
    }
  }
}
