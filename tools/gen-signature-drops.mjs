#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-signature-drops.mjs — GENERATE THE SERVER'S SIGNATURE DROP CATALOGUE (lane/cloud-signatures-drop, systems, 2026-12-05;
// docs/design/redesign/20-v030-the-roads.md 1.3, the 23; src/core/signature-roll.js the roll's rules).
//
// src/data/signatures.js SIGNATURE_DROPS is the one source of which Signature drops where and as what. The engine rolls from it through
// src/core/signature-roll.js homesOn (an open ground's or an open hall's homes); the server re-proves every Signature piece the settle
// proposes against this table (1138-signature-drops.sql hr_trait_pieces_land), so nothing is typed twice:
//   hr_signature_drops   one row a Signature that drops through the settle: signature_id, n, hunt_id (the ground's hunt, or the keyed
//                        hall's), monster_id (its home), slot (the Signature's), base (the item it is), item_level (the base's), hall (true:
//                        it rolls with the hall boss's daily prize, off the scale; false: on the scale ground's kills)
// The rows are exactly what homesOn answers over every open ground and open hall, so a row the engine cannot roll is never served, and a
// Chest's row (no ground) is left out: the chest's roll is owed (SIGNATURE_DROPS's header).
//
// THE FORWARD-FILE RULE: an applied file is history and is never regenerated in place; new rows are a new sequence file (OUT_NAME).
//
//   node tools/gen-signature-drops.mjs            write OUT_NAME
//   node tools/gen-signature-drops.mjs --check    exit 1 if OUT_NAME is not what it would write
//   node tools/gen-signature-drops.mjs --selftest every refusal bites
//
// REFUSES (throws, nothing written): a drop row whose Signature is no row, or homed on no monster; a ground that is neither an open scale
// ground nor an open hall; a home monster with no share of its scale ground's kills, or not its hall's boss; a base that is no item, or an
// item of another slot; a row the engine's own homesOn does not answer (one it cannot roll); an id that is not [a-z0-9_].
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT_NAME = '1137-signature-drops-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
const ID = /^[a-z0-9_]{1,64}$/;
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

async function load(root) {
  const v = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + v);
  const [sig, roll, grounds, halls, items, dr, gs, danger] = await Promise.all([imp('src/data/signatures.js'), imp('src/core/signature-roll.js'),
    imp('src/data/hunt-grounds.js'), imp('src/data/boss-halls.js'), imp('src/data/items.js'), imp('src/core/drop-rate.js'),
    imp('src/data/gear-steps.js'), imp('src/data/danger.js')]);
  return { sig, roll, grounds, halls, items, dr, gs, danger };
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
-- WHAT (lane/cloud-signatures-drop, 2026-12-05; 20-v030-the-roads.md 1.3): the numbers 1138-signature-drops.sql re-proves a found Signature
-- against: hr_signature_drops (${rows.length} rows: ${scale} on a scale ground's kills, ${hall} with a keyed hall's daily prize), rewritten whole. A Hearth
-- Chest's Signature is not here: the chest's roll is owed.
-- ORDER: ${OUT_NAME.slice(0, 4)} in its name, before 1138-signature-drops.sql (its reader). Idempotent: the table is made if missing and its rows
-- rewritten whole, so a second apply is byte-identical. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none added. A catalogue table, RLS on, no policy, no grant to any client role. No value moves here. ON THE PRE-EA
-- SECURITY LIST as the bounds of S-41 (what a found Signature may be, 13-security-list.md).
-- REVERSIBLE: drop the table (after 1138-signature-drops.sql's land is restated without it).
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

export async function generate(root = ROOT) { return buildSql(rowsOf(await load(root))); }

async function selftest() {
  const base = await load(ROOT);
  const bites = [];
  const SD = base.sig.SIGNATURE_DROPS, S = base.sig.SIGNATURES;
  const tryRows = (name, patch) => {
    try { rowsOf({ ...base, ...patch() }); bites.push(name + ': NOT refused'); } catch { /* refused */ }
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
  if (bites.length) { console.error('gen-signature-drops --selftest FAILED:\n  ' + bites.join('\n  ')); process.exit(1); }
  console.log('gen-signature-drops --selftest: 9 refusals bite, the 20 settle drops served, no Chest row');
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) await selftest();
  else {
    const sql = await generate();
    if (process.argv.includes('--check')) {
      const have = await readFile(OUT, 'utf8').catch(() => '');
      if (have.replace(/\r/g, '') !== sql) { console.error('gen-signature-drops --check FAILED: ' + OUT_NAME + ' is stale. Run: node tools/gen-signature-drops.mjs'); process.exit(1); }
      console.log('gen-signature-drops --check: catalogue matches src/data');
    } else {
      await writeFile(OUT, sql);
      console.log('wrote ' + OUT);
    }
  }
}
