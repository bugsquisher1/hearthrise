#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-crown-store.mjs — GENERATE THE SERVER'S CATALOGUE OF THE CROWNS STORE (lane/crowns-book, backend-architect, 2026-12-14;
//   docs/design/redesign/10-premium.md section 4, the wardrobe calls of 2026-12-14).
//
// The store is data (src/data/crown-store.js CROWN_STORE: one row a thing Crowns buy, in shelf order, each its price in whole Crowns;
// CROWN_STORE_RULE.perDay, the most an account buys a UTC day). This writes the server's copy, so no price is typed twice:
//   hr_crown_store_items   one row a store item: item (the id the verb takes), kind ('look'), look (the outfit id), crowns, ordinal.
//                          A row's shelf and every word about it are the data's (the client's), never the server's
//   hr_crown_store_rule    one row: per_day
// A STORE LOOK IS A PREMIUM OUTFIT. A look the store sells must be a premium row of src/data/outfits.js OUTFIT_ROWS (worn by any hero
// while its Premium runs; kept for good by an account that buys it), never a free row (everyone owns it: Crowns for nothing), a bundle's
// (a find) or a faction look's (an earning), and never a staged add-on. A look that OUTFIT_ROWS does not list YET is allowed and named:
// the wardrobe lane lands the 16 looks' outfit rows and sheets, and the buy refuses `catalogue_missing` for a look with no premium
// hr_outfits row, so nothing can be paid for that no hero can wear.
//
// THE FORWARD-FILE RULE: an applied file is history and is never regenerated in place; new rows are a new sequence file (OUT_NAME).
//
//   node tools/gen-crown-store.mjs            write OUT_NAME
//   node tools/gen-crown-store.mjs --check    exit 1 if OUT_NAME is not what it would write
//   node tools/gen-crown-store.mjs --selftest every refusal bites
//
// mutant-anchors: none — --selftest plants defects in an in-memory copy of the data; no tracked file is patched
//
// REFUSES (throws, nothing written): every problem src/data/crown-store.js crownStoreProblems names (an id that is not a short
// lower-case word, a kind the store does not sell, an item that is not kind_look, a look sold twice, a price that is not 1 to
// CROWN_PRICE_MAX whole Crowns, a day count past 1 to 100), and a look that OUTFIT_ROWS lists as free, a bundle's or a faction look's,
// or that STAGED_OUTFITS holds.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT_NAME = '1261-crown-store-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
export const RULE_FILE = 'src/data/crown-store.js';

async function load(root) {
  const q = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + q);
  const [store, outfits] = await Promise.all([imp(RULE_FILE), imp('src/data/outfits.js')]);
  return {
    CROWN_STORE: store.CROWN_STORE, CROWN_STORE_RULE: store.CROWN_STORE_RULE, crownStoreProblems: store.crownStoreProblems,
    CROWN_PRICE_MAX: store.CROWN_PRICE_MAX, OUTFIT_ROWS: outfits.OUTFIT_ROWS, STAGED_OUTFITS: outfits.STAGED_OUTFITS,
  };
}

/** The resolved rows of the data, refused on a defect: { rows, perDay, awaiting (looks OUTFIT_ROWS does not list yet) }. */
export function rowsOf(d) {
  const problems = [...d.crownStoreProblems(d.CROWN_STORE, d.CROWN_STORE_RULE)];
  const awaiting = [];
  for (const r of Array.isArray(d.CROWN_STORE) ? d.CROWN_STORE : []) {
    if (!r || typeof r.look !== 'string') continue;
    const o = d.OUTFIT_ROWS[r.look];
    if (d.STAGED_OUTFITS && d.STAGED_OUTFITS[r.look]) problems.push(r.item + ': its look is a staged faction add-on, never a Crowns look');
    if (!o) { awaiting.push(r.look); continue; }
    if (o.premium !== true) problems.push(r.item + ': its look is a free outfit (everyone owns it), so Crowns would buy nothing');
    if (o.bundle) problems.push(r.item + ': its look is owned through a bundle (a find), never sold for Crowns');
    if (o.pieces) problems.push(r.item + ': its look is a faction look (an earning), never sold for Crowns');
  }
  if (problems.length) throw new Error('gen-crown-store: ' + problems.join('; '));
  const rows = d.CROWN_STORE.map((r, n) => ({ item: r.item, kind: r.kind, look: r.look, crowns: r.crowns, ordinal: n }));
  return { rows, perDay: d.CROWN_STORE_RULE.perDay, priceMax: d.CROWN_PRICE_MAX, awaiting };
}

export function buildSql(...a) { return guardLists(buildSqlRaw(...a), OUT_NAME); }
function buildSqlRaw(r) {
  const values = r.rows.map((w) => `  ('${w.item}', '${w.kind}', '${w.look}', ${w.crowns}, ${w.ordinal})`).join(',\n');
  const digest = r.rows.map((w) => w.ordinal + ':' + w.item + ':' + w.kind + ':' + w.look + ':' + w.crowns).join(',');
  const ids = r.rows.map((w) => `'${w.item}'`).join(', ');
  const byPrice = [...new Set(r.rows.map((w) => w.crowns))].sort((a, b) => a - b)
    .map((c) => r.rows.filter((w) => w.crowns === c).length + ' at ' + c).join(', ');
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE CROWNS STORE'S CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-crown-store.mjs from ${RULE_FILE} (CROWN_STORE, CROWN_STORE_RULE) and src/data/outfits.js (OUTFIT_ROWS:
--   a store look is a premium outfit). Any hand edit FAILS \`node tools/gen-crown-store.mjs --check\`.
--
-- WHAT (lane/crowns-book, backend-architect, 2026-12-14; 10-premium section 4, the wardrobe calls of 2026-12-14): the prices the server
-- sells a Crowns item at, so none is typed twice.
--   hr_crown_store_items   ${r.rows.length} rows, upserted, a removed row deleted: what Crowns buy, in shelf order (ordinal 0 to ${r.rows.length - 1}). Each its
--                          item (the id hr_crown_store_buy takes), kind ('look': a wardrobe look the ACCOUNT keeps), look (the
--                          hr_outfits id) and price in whole Crowns (${byPrice}). The shelves and words are the data's.
--   hr_crown_store_rule    one row: per_day ${r.perDay}, the most an account buys from the store a UTC day (a blast radius, not a price).
-- READERS: 1263-crowns-book.sql (the section \`crowns\` and the verb hr_crown_store_buy).
-- ORDER: 1261 in its name, before 1263-crowns-book.sql. Idempotent: the tables are made if missing, the rows upserted and a removed row
-- deleted (no table keys on them: an account's kept look is its own record), so a second apply is byte-identical. No begin/commit
-- (CLAUDE.md §2).
-- EXPLOIT SURFACE: none added here. Two catalogue tables, RLS on, no policy, no grant to any client role. No row of any player is read or
-- written, no Crowns exist (1263 makes the book, closed).
-- REVERSIBLE: drop hr_crown_store_items and hr_crown_store_rule (after 1263-crowns-book.sql's readers).
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE TABLES AND THEIR ROWS ─────────────────────────────────────────────
create table if not exists public.hr_crown_store_items (
  item    text   primary key check (item ~ '^[a-z0-9_]{1,40}$'),
  kind    text   not null check (kind in ('look')),
  look    text   not null unique check (look ~ '^[a-z0-9_]{1,32}$'),
  crowns  bigint not null check (crowns between 1 and ${r.priceMax}),
  ordinal int    not null check (ordinal >= 0),
  constraint hr_crown_store_items_item_names_look check (item = kind || '_' || look),
  -- deferred, so a reordered shelf upserts row by row and is checked whole at the commit
  constraint hr_crown_store_items_ordinal_key unique (ordinal) deferrable initially deferred
);
create table if not exists public.hr_crown_store_rule (
  only_row boolean primary key default true check (only_row),
  per_day  int     not null check (per_day between 1 and 100)
);
do $mig$
declare v_t text;
begin
  foreach v_t in array array['hr_crown_store_items', 'hr_crown_store_rule'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
  end loop;
end $mig$;
comment on table public.hr_crown_store_items is '${OUT_NAME}: what Crowns buy, one row an item in shelf order (src/data/crown-store.js CROWN_STORE), its price in whole Crowns; kind look: a wardrobe look the account keeps (tools/gen-crown-store.mjs).';
comment on table public.hr_crown_store_rule is '${OUT_NAME}: the Crowns store''s one rule row, per_day: the most an account buys a UTC day (src/data/crown-store.js CROWN_STORE_RULE).';

insert into public.hr_crown_store_items (item, kind, look, crowns, ordinal) values
${values}
  on conflict (item) do update set kind = excluded.kind, look = excluded.look, crowns = excluded.crowns, ordinal = excluded.ordinal;
delete from public.hr_crown_store_items where item <> all (array[${ids}]);
insert into public.hr_crown_store_rule (only_row, per_day) values (true, ${r.perDay})
  on conflict (only_row) do update set per_day = excluded.per_day;

-- ── §4 SELF-CHECK (CLAUDE.md §4) ──────────────────────────────────────────────
-- (a) the rows are the data's, in order, and the rule its one row; (b) no client role reads or writes either table, both RLS on;
-- (c) a store look hr_outfits already carries is a premium row with no bundle and no pieces (Crowns never buy a free look, a find or an
--     earning); a look it does not carry yet is named, not refused (the wardrobe lane lands it; the buy refuses catalogue_missing until then).
do $mig$
declare v_role text; v_wait text;
begin
  if (select string_agg(c.ordinal || ':' || c.item || ':' || c.kind || ':' || c.look || ':' || c.crowns, ',' order by c.ordinal) from public.hr_crown_store_items c)
     is distinct from '${digest}' then
    raise exception 'VERIFY(a): hr_crown_store_items is not the data''s ${r.rows.length} rows'; end if;
  if (select count(*) from public.hr_crown_store_rule) <> 1 or (select per_day from public.hr_crown_store_rule) is distinct from ${r.perDay} then
    raise exception 'VERIFY(a): hr_crown_store_rule is not the data''s one row (per_day ${r.perDay})'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(v_role, 'public.hr_crown_store_items', 'select,insert,update,delete')
       or has_table_privilege(v_role, 'public.hr_crown_store_rule', 'select,insert,update,delete') then
      raise exception 'VERIFY(b): % reaches the Crowns store''s catalogue', v_role; end if;
  end loop;
  if not (select c.relrowsecurity from pg_class c where c.oid = 'public.hr_crown_store_items'::regclass)
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.hr_crown_store_rule'::regclass) then
    raise exception 'VERIFY(b): a Crowns store table has no row level security'; end if;
  if exists (select 1 from public.hr_crown_store_items c join public.hr_outfits o on o.outfit_id = c.look
              where not o.premium or o.bundle is not null or o.pieces is not null) then
    raise exception 'VERIFY(c): a Crowns look is a free, bundle or faction outfit row: %',
      (select string_agg(c.look, ', ' order by c.ordinal) from public.hr_crown_store_items c join public.hr_outfits o on o.outfit_id = c.look
        where not o.premium or o.bundle is not null or o.pieces is not null); end if;
  select string_agg(c.look, ', ' order by c.ordinal) into v_wait from public.hr_crown_store_items c
   where not exists (select 1 from public.hr_outfits o where o.outfit_id = c.look);
  if v_wait is not null then
    raise notice 'gen-crown-store: hr_outfits carries no row yet for %: the buy refuses catalogue_missing for them until the wardrobe lands', v_wait; end if;
  raise notice 'gen-crown-store: % items, per_day %; all green', ${r.rows.length}, ${r.perDay};
end $mig$;
`;
}

export async function generate(root = ROOT) { return buildSql(rowsOf(await load(root))); }

async function selftest() {
  const base = await load(ROOT);
  const bites = [];
  const firstLook = base.CROWN_STORE[0].look;
  const plant = (name, patch) => {
    const d = { ...base, CROWN_STORE: base.CROWN_STORE.map((r) => ({ ...r })), CROWN_STORE_RULE: { ...base.CROWN_STORE_RULE },
      OUTFIT_ROWS: { ...base.OUTFIT_ROWS }, STAGED_OUTFITS: { ...base.STAGED_OUTFITS } };
    patch(d);
    try { rowsOf(d); bites.push(name + ': NOT refused'); } catch { /* refused */ }
  };
  const n = base.CROWN_STORE.length;
  plant('no rows', (d) => { d.CROWN_STORE = []; });
  plant('an item id with a capital', (d) => { d.CROWN_STORE[0].item = 'Look_' + d.CROWN_STORE[0].look; });
  plant('an item id with a quote', (d) => { d.CROWN_STORE[0].item = "look_gr'ave"; });
  plant('an item that does not name its look', (d) => { d.CROWN_STORE[0].item = d.CROWN_STORE[n - 1].item + '_x'; });
  plant('a kind the store does not sell', (d) => { d.CROWN_STORE[0].kind = 'gold'; d.CROWN_STORE[0].item = 'gold_' + d.CROWN_STORE[0].look; });
  plant('a look sold twice', (d) => { d.CROWN_STORE[n - 1].look = d.CROWN_STORE[0].look; d.CROWN_STORE[n - 1].item = d.CROWN_STORE[0].item + '_2'; });
  plant('an item listed twice', (d) => { d.CROWN_STORE[n - 1] = { ...d.CROWN_STORE[0] }; });
  plant('a free price', (d) => { d.CROWN_STORE[0].crowns = 0; });
  plant('a part of a Crown', (d) => { d.CROWN_STORE[0].crowns = 400.5; });
  plant('a price past the cap', (d) => { d.CROWN_STORE[0].crowns = base.CROWN_PRICE_MAX + 1; });
  plant('a shelf that is not one', (d) => { d.CROWN_STORE[0].shelf = 'gold'; });
  plant('no day count', (d) => { d.CROWN_STORE_RULE.perDay = 0; });
  plant('a store look that is a free outfit', (d) => { d.OUTFIT_ROWS[firstLook] = { premium: false, bundle: null, pieces: null }; });
  plant('a store look owned through a bundle', (d) => { d.OUTFIT_ROWS[firstLook] = { premium: false, bundle: 'a_bundle', pieces: null }; });
  plant('a store look that is a faction look', (d) => { d.OUTFIT_ROWS[firstLook] = { premium: false, bundle: null, pieces: ['flamebearer'] }; });
  plant('a store look that is a staged add-on', (d) => { d.STAGED_OUTFITS[firstLook] = ['flamebearer', firstLook]; });
  if (n < 2) bites.push('the shipped data has ' + n + ' row(s): the twice plants need two');
  const shipped = rowsOf(base);
  if (shipped.rows.length !== n) bites.push('the shipped data makes ' + shipped.rows.length + ' rows, not its ' + n);
  /* a premium row passes (the control: the store is not refused for the shape the wardrobe lane lands) */
  const ok = { ...base, OUTFIT_ROWS: { ...base.OUTFIT_ROWS, [firstLook]: { premium: true, bundle: null, pieces: null } } };
  try { rowsOf(ok); } catch (e) { bites.push('a premium outfit row for a store look is refused: ' + e.message); }
  const sql = buildSql(shipped);
  for (const k of ['VERIFY(a)', 'VERIFY(b)', 'VERIFY(c)', 'hr_crown_store_items', 'hr_crown_store_rule']) if (!sql.includes(k)) bites.push('the file does not carry ' + k);
  if (bites.length) { console.error('gen-crown-store --selftest FAILED:\n  ' + bites.join('\n  ')); process.exit(1); }
  console.log('gen-crown-store --selftest: 16 refusals bite, a premium look passes');
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) await selftest();
  else {
    const r = rowsOf(await load(ROOT));
    const sql = buildSql(r);
    if (r.awaiting.length) console.log('gen-crown-store: src/data/outfits.js lists no row yet for ' + r.awaiting.length + ' store look(s) (' + r.awaiting.join(', ') + '): the buy refuses catalogue_missing until the wardrobe lands them');
    if (process.argv.includes('--check')) {
      const have = await readFile(OUT, 'utf8').catch(() => '');
      if (have.replace(/\r/g, '') !== sql) { console.error('gen-crown-store --check FAILED: ' + OUT_NAME + ' is stale. Run: node tools/gen-crown-store.mjs'); process.exit(1); }
      console.log('gen-crown-store --check: catalogue matches CROWN_STORE and CROWN_STORE_RULE');
    } else {
      await writeFile(OUT, sql);
      console.log('wrote ' + OUT);
    }
  }
}
