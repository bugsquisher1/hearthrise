#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-outfits.mjs — GENERATE THE SERVER OUTFIT CATALOGUE (character window).
//
// src/data/outfits.js is the single source of the outfits (id, premium, the
// regions its masks define, the bundle or the faction pieces that own an earned
// one, and the staged faction looks whose sheets have not landed) and
// src/styles/tokens.css of the dye colours (--dye-0 .. --dye-{DYE_COUNT-1}).
// Postgres must know them to enforce what only it can: that a saved outfit
// exists and is owned (premium, a bundle used, every faction piece claimed),
// that a dye names one of the outfit's regions and one of the dyes. Emitted here
// as `hr_outfits` / `hr_outfit_dyes`; a new outfit is a data row + this regen.
//
//   Regenerate:  node tools/gen-outfits.mjs
//   Verify:      node tools/gen-outfits.mjs --check     (exit 1 on drift)
//   Selftest:    node tools/gen-outfits.mjs --selftest  (the refusals bite)
//
// THE ROWS ARE UPSERTED, NEVER DELETED AND REINSERTED: player_outfits points at
// hr_outfits (on delete set null), so a delete-and-insert regen would undress
// every character. An outfit removed from the data is deleted (its wearers go
// back to their role's look); every other row is updated in place.
//
// REFUSES (throws, nothing written): an outfit with no sprite, a bad id, a
// region with no label or more regions than mask colours, a dye token that is
// missing or not #rrggbb, a dye that is not a world palette colour, a look naming
// a piece src/data/factions.js FACTION_OUTFITS lacks or pieces of two sides, or
// a faction piece no look is owned by (a claim that would dress nothing).
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-25, step "Outfit catalogue and the character sheet core"):
//  THE CHARACTER WINDOW (2026-10-25): the outfit catalogue is GENERATED
//  (gen-outfits --check); one XP formula, the sheet reads only what its
//  fingerprint covers, every put carries the engine version
//  (character-sheet-core); the sheet's numbers come only from the server's
//  section, after this opening's ask (a stale one shows none); nothing the
//  engine lacks is drawn; Save is ONE hr_outfit_set; the death log is the
//  server's; the trade skills hold no combat skill and each unlock names
//  its kind. The window's own run is registered by tests/character-window.mjs's header (the region
//  below), its two mutant shards in in-page-55 and in-page-56.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* THE FORWARD FILE (the second knight looks 2026-12-31): 3693 carries every row again with Veteran's Plate and Shieldmaiden's Plate; 3567 (Spirit Blades) stays as applied history.
   (Christmas outfits 2026-12-25): 2971 carries every row again with the gift looks and the instant each is given until (hr_outfits.gift_before, 2970-gift-looks.sql); 2625 stays as applied history.
   (hero creation 2026-12-23): 1675 carries every row again with the Grove Robe's hood, robe and boots and the Hooded Leathers' boots in their regions; 1269 stays as applied history.
   (art thread 2026-12-15): 1269 carried every row again with the five all-weapon looks (a version for every role); 1266 stays as applied history.
   (lane/wardrobe-dyes 2026-12-15): 1266 carried every row again with the nine dyed looks' regions; 1264 (the roles) stays as staged history.
   (lane/wardrobe-shop 2026-12-14): 1262-wardrobe-looks-outfits-catalogue.generated.sql (the sixteen wardrobe looks) stays as
   staged history; this one carries every row again WITH ITS ROLES (hr_outfits.roles: the weapon roles a look has a version for, null = every
   role's; src/data/hunt-outfits.js OUTFIT_VERSIONS) and applies after it (its §0 still refuses before 2027-05-19-faction-outfit-path.sql:
   under the reader before that file, every hero would own every faction look). hr_outfit_set reads the roles (1265-outfit-versions.sql). */
export const OUT_FILE = '3693-knight-looks-outfits-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_FILE);

/** The dye colours from the token sheet, index by index. */
export function dyesFrom(tokensCss, count) {
  return Array.from({ length: count }, (_, i) => {
    const m = tokensCss.match(new RegExp('--dye-' + i + ':\\s*(#[0-9a-fA-F]{6})\\b'));
    if (!m) throw new Error('gen-outfits: no --dye-' + i + ' token in src/styles/tokens.css');
    return m[1].toLowerCase();
  });
}

/**
 * Every problem between the looks' pieces and the faction pieces (src/data/factions.js FACTION_OUTFITS), as strings. Empty = holds. Pure.
 * @param {Array<[string, {pieces?: readonly string[]|null}]>} looks  every row the catalogue writes
 * @param {Record<string, {side: string}>} factionPieces
 */
export function lookPieceProblems(looks, factionPieces) {
  const out = [];
  const named = new Set();
  for (const [id, r] of looks) {
    if (!r.pieces) continue;
    for (const p of r.pieces) { named.add(p); if (!Object.hasOwn(factionPieces, p)) out.push(id + ': ' + p + ' is no faction piece (factions.js FACTION_OUTFITS)'); }
    if (new Set(r.pieces.map((p) => factionPieces[p] && factionPieces[p].side)).size > 1) out.push(id + ': its pieces are of two sides');
  }
  for (const p of Object.keys(factionPieces)) if (!named.has(p)) out.push(p + ': a faction piece no look is owned by, so its claim would dress nothing');
  return out;
}

/** The rows the catalogue writes, in order: the listed outfits, then the staged faction looks (no sheet yet, so no regions). */
export function lookRows(O) {
  return [...O.OUTFIT_IDS.map((id) => [id, O.OUTFIT_ROWS[id]]),
    ...Object.entries(O.STAGED_OUTFITS || {}).map(([id, pieces]) => [id, { premium: false, regions: [], bundle: null, pieces, versions: null, gift: null }])];
}

/** The generated SQL for these rows. Throws on anything the server would have to guess about. */
export function buildSql(...a) { return guardLists(buildSqlRaw(...a), OUT_FILE); }
function buildSqlRaw(O, dyes, palette, factionPieces) {
  const problems = O.validate();
  if (problems.length) throw new Error('gen-outfits: src/data/outfits.js is invalid: ' + problems.join('; '));
  const pal = new Set(Object.values(palette.ramps).flat().map((h) => h.toLowerCase()));
  for (const h of dyes) if (!pal.has(h)) throw new Error('gen-outfits: the dye ' + h + ' is not a world palette colour');
  /* A BUNDLE OUTFIT (src/data/outfits.js `bundle`, the Key Warden) is emitted WITH its bundle: hr_outfit_owned owns it only for a hero
     that used the bundle (2027-04-30-sweeps-coat.sql). A FACTION LOOK (`pieces`, and every staged look) is emitted WITH its pieces:
     hr_outfit_owned owns it only for a hero holding every one (2027-05-19-faction-outfit-path.sql). §0 below refuses this file until
     that body is the live one. */
  const looks = lookRows(O);
  const ids = looks.map(([id]) => id);
  for (const id of ids) if (!/^[a-z0-9_]{1,32}$/.test(id)) throw new Error('gen-outfits: bad outfit id ' + id);
  if (new Set(ids).size !== ids.length) throw new Error('gen-outfits: an outfit id is written twice');
  const lp = lookPieceProblems(looks, factionPieces || {});
  if (lp.length) throw new Error('gen-outfits: the faction looks and src/data/factions.js disagree: ' + lp.join('; '));
  const rowOf = Object.fromEntries(looks);
  const bundleOf = (id) => rowOf[id].bundle || null;
  const piecesOf = (id) => rowOf[id].pieces || null;
  /* THE WEAPON VERSIONS: the roles a look has a version for, in role order (null: every role's) */
  const roleList = O.VERSION_ROLES || []; const weaponKeys = O.VERSION_WEAPONS || [];
  /* a listed row's roles are the data's own reading (outfits.js versionRoles); a staged look has no sheet, so no versions */
  const rolesOf = (id) => (!rowOf[id].versions ? null : O.OUTFIT_ROWS[id] === rowOf[id] && O.versionRoles ? O.versionRoles(id)
    : roleList.filter((k) => Object.hasOwn(rowOf[id].versions, k)));
  for (const id of ids) {
    const v = rowOf[id].versions;
    if (v && (!Object.keys(v).length || Object.keys(v).some((k) => !roleList.includes(k) && !weaponKeys.includes(k)))) throw new Error('gen-outfits: ' + id + ' has a version for no role of ' + roleList.join(', '));
  }
  const rows = ids.map((id, i) => "  ('" + id + "', " + rowOf[id].premium + ", '{" + rowOf[id].regions.join(',') + "}', " + (i + 1)
    + ', ' + (bundleOf(id) ? "'" + bundleOf(id) + "'" : 'null') + ', ' + (piecesOf(id) ? "'{" + piecesOf(id).join(',') + "}'" : 'null')
    + ', ' + (rolesOf(id) ? "'{" + rolesOf(id).join(',') + "}'" : 'null') + ', ' + (rowOf[id].gift ? "'" + rowOf[id].gift + "'" : 'null') + ')');
  const gifts = ids.filter((id) => rowOf[id].gift).sort().map((id) => id + ':' + Date.parse(rowOf[id].gift) / 1000).join('|');
  const bundles = ids.filter(bundleOf).map((id) => id + ':' + bundleOf(id)).sort().join('|');
  const pieced = ids.filter(piecesOf).sort().map((id) => id + ':' + piecesOf(id).join('+')).join('|');
  const versioned = ids.filter(rolesOf).sort().map((id) => id + ':' + rolesOf(id).join('+')).join('|');
  const roleArr = 'array[' + roleList.map((k) => "'" + k + "'").join(', ') + ']::text[]';
  const dyeRows = dyes.map((h, i) => '  (' + i + ", '" + h + "')");
  return `-- ════════════════════════════════════════════════════════════════════════
-- GENERATED by tools/gen-outfits.mjs from src/data/outfits.js and the --dye-N
-- tokens of src/styles/tokens.css. Do not hand-edit:
--   Any hand edit FAILS \`node tools/gen-outfits.mjs --check\`.
-- The outfit catalogue (hr_outfits) and the dyes (hr_outfit_dyes) the Character
-- window's outfit save and hr_hero_colors_set are checked against. Cosmetic: nothing here moves value.
-- THE FORWARD FILE (lane/wardrobe-shop, 2026-12-14): 1262-wardrobe-looks-outfits-catalogue.generated.sql is staged history; this carries
-- every row again WITH ITS ROLES: hr_outfits.roles, the weapon roles (src/data/hunt-roles.js) a look has a version for (owner 2026-12-14:
-- a look is drawn holding one weapon; hr_outfit_set refuses no_version for any other role, 1265-outfit-versions.sql), null = every
-- role's (the base outfits). The sixteen WARDROBE LOOKS (the shop's place looks and showpieces: premium, no bundle, no pieces; nine take the hero's
-- dyes in the regions they name, seven keep their drawn colors) each name their roles. THE FACTION LOOKS (lane/c-faction-outfit-path, 2026-11-18) stay: each FACTION LOOK with the pieces it needs (hr_outfits.pieces: the Flamebearer and the Emberkeeper,
-- alone and with one of their add-ons each, owned only by a hero holding every piece; the two outfits with their factionwear sheets' regions,
-- the four add-on looks staged, no sheet and no regions yet). SINCE 2026-12-23 the Grove Robe takes dyes (hood, robe, boots) and the Hooded
-- Leathers' boots do: two rows' regions, against the applied 1269. STAGED,
-- NOT APPLIED. ORDER: after 1068-faction-company.sql (and 2027-05-19-faction-outfit-path.sql), which add the column and make hr_outfit_owned read the company's claims;
-- §0 refuses before it, because under the old body every hero would own every faction look.
-- Rows are UPSERTED (player_outfits references hr_outfits); a removed row is
-- deleted. No begin/commit (CLAUDE.md §2).
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regclass('public.hr_outfits') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_outfits' and column_name = 'bundle')
     or strpos((select prosrc from pg_proc where oid = 'public.hr_outfit_owned(uuid,integer)'::regprocedure), 'player_cosmetics') = 0 then
    raise exception 'PRECONDITION: apply 2027-04-30-sweeps-coat.sql first (hr_outfits.bundle, and hr_outfit_owned owning a bundle outfit only for the hero that used its bundle: before it, every hero would own one)'; end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_outfits' and column_name = 'pieces')
     or strpos((select prosrc from pg_proc where oid = 'public.hr_outfit_owned(uuid,integer)'::regprocedure), 'hr_faction_company_claims') = 0
     or to_regclass('public.hr_faction_outfits') is null then
    raise exception 'PRECONDITION: apply 1068-faction-company.sql first (hr_outfits.pieces, and hr_outfit_owned owning a faction look only for a company holding every piece: before it, every hero would own one)'; end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_outfits' and column_name = 'gift_before')
     or strpos((select prosrc from pg_proc where oid = 'public.hr_outfit_owned(uuid,integer)'::regprocedure), 'account_gift_look') = 0 then
    raise exception 'PRECONDITION: apply 2970-gift-looks.sql first (hr_outfits.gift_before, and hr_outfit_owned owning a gift look only for the account that picked it: before it, every hero would own one)'; end if;
end $mig$;

create table if not exists public.hr_outfits (
  outfit_id text primary key check (outfit_id ~ '^[a-z0-9_]{1,32}$'),
  premium   boolean not null,
  regions   text[]  not null default '{}' check (cardinality(regions) <= 8),
  sort      int     not null
);
create table if not exists public.hr_outfit_dyes (
  idx int  primary key check (idx between 0 and 63),
  hex text not null check (hex ~ '^#[0-9a-f]{6}$')
);
do $mig$
declare v_t text;
begin
  foreach v_t in array array['hr_outfits', 'hr_outfit_dyes'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
  end loop;
end $mig$;

-- THE WEAPON VERSIONS: the roles a look has a version for (null: every role's), one to all of the roles, none twice
alter table public.hr_outfits add column if not exists roles text[];
alter table public.hr_outfits drop constraint if exists hr_outfits_roles_shape;
alter table public.hr_outfits add constraint hr_outfits_roles_shape check (roles is null or (cardinality(roles) between 1 and ${roleList.length}
  and roles <@ ${roleArr} and array_position(roles, null) is null));
comment on column public.hr_outfits.roles is
  'tools/gen-outfits.mjs (src/data/hunt-outfits.js OUTFIT_VERSIONS): the weapon roles this look has a version for; null = every role. hr_outfit_set refuses no_version for any other.';

insert into public.hr_outfits (outfit_id, premium, regions, sort, bundle, pieces, roles, gift_before) values
${rows.join(',\n')}
  on conflict (outfit_id) do update set premium = excluded.premium, regions = excluded.regions, sort = excluded.sort, bundle = excluded.bundle,
    pieces = excluded.pieces, roles = excluded.roles, gift_before = excluded.gift_before;
delete from public.hr_outfits where outfit_id <> all (array[${ids.map((id) => "'" + id + "'").join(', ')}]);

insert into public.hr_outfit_dyes (idx, hex) values
${dyeRows.join(',\n')}
  on conflict (idx) do update set hex = excluded.hex;
delete from public.hr_outfit_dyes where idx >= ${dyes.length};

-- SELF-CHECK (CLAUDE.md §4): the rows are exactly the data's; each bundle outfit carries its bundle, a tradeable item, and is owned by
-- no hero that never used it; each faction look carries its pieces, every one a piece of the faction catalogue and every piece of it
-- dressing a look, and is owned by no hero that claimed none (executed: a hero no row names); no client reaches them.
do $$
declare v_role text;
begin
  if (select count(*) from public.hr_outfits) <> ${ids.length} or (select count(*) from public.hr_outfit_dyes) <> ${dyes.length}
     or (select count(*) from public.hr_outfits where premium) <> ${ids.filter((id) => rowOf[id].premium).length} then
    raise exception 'outfits-catalogue: the rows are not the generated set'; end if;
  if (select string_agg(outfit_id || ':' || bundle, '|' order by outfit_id || ':' || bundle collate "C") from public.hr_outfits where bundle is not null)
     is distinct from ${bundles ? "'" + bundles + "'" : 'null'} then
    raise exception 'outfits-catalogue: the bundle outfits are not the data''s'; end if;
  if exists (select 1 from public.hr_outfits o where o.bundle is not null
              and not exists (select 1 from public.hr_items i where i.item_id = o.bundle and i.tradeable and i.value > 0)) then
    raise exception 'outfits-catalogue: a bundle names no tradeable hr_items row of book value'; end if;
  if exists (select 1 from public.hr_outfits o where o.bundle is not null
              and o.outfit_id = any (public.hr_outfit_owned('00000000-0000-4000-8000-0000005c0a70'::uuid, 0))) then
    raise exception 'outfits-catalogue: a hero that used no bundle owns a bundle outfit'; end if;
  if (select string_agg(outfit_id || ':' || array_to_string(pieces, '+'), '|' order by outfit_id collate "C") from public.hr_outfits where pieces is not null)
     is distinct from ${pieced ? "'" + pieced + "'" : 'null'} then
    raise exception 'outfits-catalogue: the faction looks are not the data''s'; end if;
  if exists (select 1 from public.hr_outfits o cross join lateral unnest(o.pieces) p(piece_id)
              where not exists (select 1 from public.hr_faction_outfits f where f.piece_id = p.piece_id))
     or exists (select 1 from public.hr_faction_outfits f where not exists (select 1 from public.hr_outfits o where f.piece_id = any (o.pieces))) then
    raise exception 'outfits-catalogue: a look names a piece the faction catalogue lacks, or a claimable piece dresses no look'; end if;
  if exists (select 1 from public.hr_outfits o where o.pieces is not null
              and o.outfit_id = any (public.hr_outfit_owned('00000000-0000-4000-8000-0000005c0a70'::uuid, 0))) then
    raise exception 'outfits-catalogue: a hero that claimed no piece owns a faction look'; end if;
  if (select string_agg(outfit_id || ':' || array_to_string(roles, '+'), '|' order by outfit_id collate "C") from public.hr_outfits where roles is not null)
     is distinct from ${versioned ? "'" + versioned + "'" : 'null'} then
    raise exception 'outfits-catalogue: the weapon versions are not the data''s'; end if;
  if (select string_agg(outfit_id || ':' || extract(epoch from gift_before)::bigint, '|' order by outfit_id collate "C") from public.hr_outfits where gift_before is not null)
     is distinct from ${gifts ? "'" + gifts + "'" : 'null'} then
    raise exception 'outfits-catalogue: the gift looks are not the data''s'; end if;
  if exists (select 1 from public.hr_outfits o where o.gift_before is not null
              and o.outfit_id = any (public.hr_outfit_owned('00000000-0000-4000-8000-0000005c0a70'::uuid, 0))) then
    raise exception 'outfits-catalogue: an account that picked none owns a gift look'; end if;
  begin
    update public.hr_outfits set roles = '{wizard}' where outfit_id = (select min(outfit_id) from public.hr_outfits);
    raise exception 'outfits-catalogue: hr_outfits took a version for no role';
  exception when check_violation then null;
  end;
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.hr_outfits', 'select,insert,update,delete')
       or has_table_privilege(v_role, 'public.hr_outfit_dyes', 'select,insert,update,delete') then
      raise exception 'outfits-catalogue: % reaches the catalogue', v_role; end if;
  end loop;
  raise notice 'outfits-catalogue: ${ids.length} outfits (${ids.filter(rolesOf).length} with weapon versions), ${dyes.length} dyes; all green';
end $$;
`;
}

async function inputs(root) {
  const O = await import(pathToFileURL(join(root, 'src', 'data', 'outfits.js')).href);
  const { FACTION_OUTFITS } = await import(pathToFileURL(join(root, 'src', 'data', 'factions.js')).href);
  const tokens = await readFile(join(root, 'src', 'styles', 'tokens.css'), 'utf8');
  const palette = JSON.parse(await readFile(join(root, 'art', 'world', 'palette.json'), 'utf8'));
  return { O, dyes: dyesFrom(tokens, O.DYE_COUNT), palette, F: FACTION_OUTFITS };
}

async function selftest() {
  const { O, dyes, palette, F } = await inputs(ROOT);
  let bad = 0;
  /* a refusal must throw, and for the reason named when `why` is given (not some other refusal first) */
  const expectThrow = (name, fn, why) => {
    try { fn(); console.error('  MISSED  ' + name); bad++; } catch (e) {
      if (why && !why.test(String(e.message))) { console.error('  MISSED  ' + name + ' (it threw for another reason: ' + e.message + ')'); bad++; } else console.log('  caught  ' + name);
    }
  };
  expectThrow('a dye outside the world palette', () => buildSql(O, dyes.slice(0, -1).concat(['#123456']), palette, F));
  expectThrow('a missing dye token', () => dyesFrom('--dye-0: #2f2723;', 2));
  const bent = { ...O, validate: () => ['witch: region cape has no label'] };
  expectThrow('an invalid outfit row', () => buildSql(bent, dyes, palette, F));
  const idBad = { ...O, OUTFIT_IDS: ['Bad Id'], OUTFIT_ROWS: { 'Bad Id': { premium: false, regions: [] } } };
  expectThrow('a bad outfit id', () => buildSql(idBad, dyes, palette, F));
  /* THE FACTION LOOKS AGAINST THE FACTION DATA: a look names only real pieces, of one side; every claimable piece dresses a look */
  expectThrow('a look naming a piece the faction data lacks', () => buildSql({ ...O, STAGED_OUTFITS: { ...O.STAGED_OUTFITS, ghost: ['zz_nothing'] } }, dyes, palette, F), /ghost: zz_nothing is no faction piece/);
  expectThrow('a look of two sides', () => buildSql({ ...O, STAGED_OUTFITS: { ...O.STAGED_OUTFITS, mixed: ['flamebearer', 'emberkeeper'] } }, dyes, palette, F), /mixed: its pieces are of two sides/);
  expectThrow('a faction piece no look dresses', () => buildSql(O, dyes, palette, { ...F, zz_extra: { side: 'first_flame', hours: 1 } }), /zz_extra: a faction piece no look is owned by/);
  expectThrow('a look written twice', () => buildSql({ ...O, STAGED_OUTFITS: { ...O.STAGED_OUTFITS, knight: ['flamebearer'] } }, dyes, palette, F), /written twice/);
  if (!/on conflict \(outfit_id\) do update/.test(buildSql(O, dyes, palette, F))) { console.error('  MISSED  the rows are not upserted'); bad++; }
  /* a bundle outfit is written WITH its bundle, never as a free row, and the file refuses to land before hr_outfit_owned reads bundles */
  const bundled = Object.keys(O.OUTFIT_ROWS).filter((id) => O.OUTFIT_ROWS[id].bundle);
  const sql = buildSql(O, dyes, palette, F);
  const freeRowIn = (text, id) => new RegExp("\\('" + id + "', (true|false), '\\{[a-z,]*\\}', \\d+, null, null, (null|'\\{[a-z_,]*\\}'), null\\)").test(text);
  const withBundle = (id) => sql.includes(", '" + O.OUTFIT_ROWS[id].bundle + "', null, null, null)");
  if (!bundled.length || bundled.some((id) => freeRowIn(sql, id) || !withBundle(id)) || !sql.includes("'player_cosmetics') = 0 then")) {
    console.error('  MISSED  a bundle outfit reached hr_outfits as a free row, or the file lands before hr_outfit_owned reads bundles'); bad++;
  } else console.log('  caught  a bundle outfit carries its bundle, behind the owned-list precondition');
  const unbundled = { ...O, OUTFIT_ROWS: Object.fromEntries(Object.entries(O.OUTFIT_ROWS).map(([id, r]) => [id, { ...r, bundle: null }])) };
  const plain = buildSql(unbundled, dyes, palette, F);
  if (bundled.some((id) => !freeRowIn(plain, id))) { console.error('  MISSED  the free-row probe reads nothing'); bad++; }
  else console.log('  caught  the free-row probe sees a bundle outfit written without its bundle');
  /* a faction look is written WITH its pieces, never as a free row, and the file refuses to land before hr_outfit_owned reads claims */
  const looks = lookRows(O).filter(([, r]) => r.pieces).map(([id, r]) => [id, r.pieces]);
  const withPieces = (id, pieces) => sql.includes(", '{" + pieces.join(',') + "}', null, null)");
  if (looks.length < 2 || looks.some(([id, pieces]) => freeRowIn(sql, id) || !withPieces(id, pieces)) || !sql.includes("'hr_faction_company_claims') = 0")) {
    console.error('  MISSED  a faction look reached hr_outfits as a free row, or the file lands before hr_outfit_owned reads the claims'); bad++;
  } else console.log('  caught  a faction look carries its pieces, behind the claims precondition');
  /* every faction look, listed or staged, written with no pieces (the listed ones keep their regions) */
  const unpieced = { ...O, STAGED_OUTFITS: {}, OUTFIT_IDS: [...O.OUTFIT_IDS, ...Object.keys(O.STAGED_OUTFITS)],
    OUTFIT_ROWS: { ...Object.fromEntries(Object.entries(O.OUTFIT_ROWS).map(([id, r]) => [id, { ...r, pieces: null }])),
      ...Object.fromEntries(Object.keys(O.STAGED_OUTFITS).map((id) => [id, { premium: false, regions: [], bundle: null, pieces: null }])) } };
  const loose = buildSql(unpieced, dyes, palette, {});
  if (looks.some(([id]) => !freeRowIn(loose, id))) { console.error('  MISSED  the free-row probe reads no faction look'); bad++; }
  else console.log('  caught  the free-row probe sees a faction look written without its pieces');
  /* THE WEAPON VERSIONS: a look is written WITH its roles, a version for no role refuses, a row with none is every role's (null) */
  const vers = Object.keys(O.OUTFIT_ROWS).filter((id) => O.OUTFIT_ROWS[id].versions);
  const rolesIn = (text, id) => { const m = text.match(new RegExp("\\('" + id + "', [^\\n]*, ('\\{[a-z_,]*\\}'|null), (?:null|'[0-9TZ:-]+')\\)")); return m ? m[1] : undefined; };
  if (!vers.length || vers.some((id) => rolesIn(sql, id) === 'null' || rolesIn(sql, id) === undefined) || rolesIn(sql, 'knight') !== 'null') {
    console.error('  MISSED  a versioned look reached hr_outfits without its roles, or a base outfit with roles'); bad++;
  } else console.log('  caught  a versioned look carries its roles, a base outfit none');
  const flat = { ...O, OUTFIT_ROWS: Object.fromEntries(Object.entries(O.OUTFIT_ROWS).map(([id, r]) => [id, { ...r, versions: null }])) };
  if (vers.some((id) => rolesIn(buildSql(flat, dyes, palette, F), id) !== 'null')) { console.error('  MISSED  the roles probe reads nothing'); bad++; }
  else console.log('  caught  the roles probe sees a look written without its versions');
  /* a gift look is written WITH its day, never as a free row, and the file refuses to land before hr_outfit_owned reads it */
  const given = Object.keys(O.OUTFIT_ROWS).filter((id) => O.OUTFIT_ROWS[id].gift);
  const dated = (text, id) => text.includes(", '" + O.OUTFIT_ROWS[id].gift + "')") && !new RegExp("\\('" + id + "', [^\\n]*, null\\)").test(text);
  const undated = { ...O, OUTFIT_ROWS: Object.fromEntries(Object.entries(O.OUTFIT_ROWS).map(([id, r]) => [id, { ...r, gift: null }])) };
  if (!given.length || given.some((id) => !dated(sql, id) || dated(buildSql(undated, dyes, palette, F), id)) || !sql.includes("'account_gift_look') = 0 then")) {
    console.error('  MISSED  a gift look reached hr_outfits as a free row, or the file lands before hr_outfit_owned reads the day'); bad++;
  } else console.log('  caught  a gift look carries its day, behind its precondition');
  const wizard = { ...O, OUTFIT_ROWS: { ...O.OUTFIT_ROWS, [vers[0]]: { ...O.OUTFIT_ROWS[vers[0]], versions: { wizard: 'outfit_x' } } } };
  expectThrow('a version for no role', () => buildSql(wizard, dyes, palette, F), /has a version for no role/);
  if (bad) { console.error('gen-outfits --selftest: ' + bad + ' refusal(s) did not bite'); process.exit(1); }
  console.log('gen-outfits --selftest: every refusal bites');
}

async function main() {
  if (process.argv.includes('--selftest')) return selftest();
  const { O, dyes, palette, F } = await inputs(ROOT);
  const wanted = buildSql(O, dyes, palette, F);
  if (process.argv.includes('--check')) {
    const have = await readFile(OUT, 'utf8').catch(() => '');
    if (have.replace(/\r\n/g, '\n') !== wanted) {
      console.error('gen-outfits --check FAILED: ' + OUT_FILE + ' is stale. Run: node tools/gen-outfits.mjs');
      process.exit(1);
    }
    console.log('gen-outfits --check: catalogue matches src/data/outfits.js and the --dye-N tokens');
    return;
  }
  await writeFile(OUT, wanted);
  console.log('gen-outfits: wrote ' + OUT_FILE);
}

if (isMain(import.meta.url)) main();
