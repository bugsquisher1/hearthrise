// ════════════════════════════════════════════════════════════════════════
// tools/lib/step-back.mjs — A RELEASE THAT CHANGES TABLES, UNDONE WITHOUT A RESTORE. The SQL of tools/step-back.local.mjs; no I/O.
//
// tools/lib/rollback.mjs puts function bodies back and nothing else. A release that drops a table or a column needs its data back too, and a
// restore from a backup loses every player's play since that backup. This keeps, inside the database and right before the release:
//   hr_stepback.defs    every function, constraint, index, trigger, policy, table and column of `public` and `hr_ops`, as they stand
//   hr_stepback."k:<t>" the rows of each table named in `tables` (the catalogues the release rewrites, and PLAYER_TABLES)
// The step back is ONE transaction: it compares what stands with what was kept, puts the difference back, and refuses whole (nothing changed)
// unless the shape and the kept catalogues read back as saved. Rows players made since stay. What a dropped column or table held at that moment
// is copied to hr_stepback."lost:<t>" first.
// AN ITEM THE OLD GAME HAS NO ROW FOR (2026-12-24, three new weapons): it becomes its twin where there is one, else every row that names it is set
// aside in hr_aside.rows (worn, bag, Storage, clan, Market, Rares whole; an imbuement's worn and saved hours, which go by its name). giveBackSql() puts them in their owner's Storage once the release is on again.
// Nothing here names a migration, so a release that grows another table or function is covered without an edit. RELEASE_STEPS holds the few
// rows of play that need a rule of their own, each guarded by what it finds, so it does nothing in a database it does not fit.
// ════════════════════════════════════════════════════════════════════════

export const KEEP_SCHEMA = 'hr_stepback';
/** Items of a release that was undone, held for their owners. Outlives the keep: DROP_SQL never touches it. */
export const ASIDE_SCHEMA = 'hr_aside';
const ASIDE_DDL = `create schema if not exists ${ASIDE_SCHEMA};
    revoke all on schema ${ASIDE_SCHEMA} from public;
    create table if not exists ${ASIDE_SCHEMA}.rows (id bigint generated always as identity primary key, release text not null, at timestamptz not null default now(),
      tbl text not null, item_id text not null, was jsonb not null, back_at timestamptz);`;
const SCHEMAS = `('public', 'hr_ops')`;
const NAME = /^[a-z_][a-z0-9_]*$/;
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

/** Tables of play whose rows the release rewrites in place: kept whole. */
export const PLAYER_TABLES = Object.freeze(['hero_talents', 'hero_talent_builds', 'player_talent_resets', 'hunt_setup_holds']);
/** Catalogue tables that play or the clock writes too: their rows are never put back. */
export const LIVING_TABLES = Object.freeze(['hr_live_events', 'hr_live_event_notices', 'hr_world_notices', 'hr_server_secrets', 'hr_flags', 'hr_feature_switches', 'hr_tick_config', 'hr_db_samples',
  'hr_settings', 'hr_wipe_log', 'hr_hunt_config', 'hr_rate_counters', 'hr_access_allowlist']);

/** The catalogue tables these migration files write, sorted: `hr_` tables outside a function body, less LIVING_TABLES. Pure. */
export function catalogueTables(sqls) {
  const out = new Set();
  for (const raw of sqls) {
    const sql = String(raw).replace(/\r/g, '').replace(/--[^\n]*/g, '')
      .replace(/create\s+(?:or\s+replace\s+)?(?:function|procedure)[\s\S]*?\bas\s+(\$\w*\$)[\s\S]*?\1/gi, ' ');
    const re = /\b(?:insert\s+into|update|delete\s+from|truncate(?:\s+table)?|alter\s+table(?:\s+if\s+exists)?(?:\s+only)?|drop\s+table(?:\s+if\s+exists)?)\s+((?:public\.)?hr_[a-z0-9_]+(?:\s*,\s*(?:public\.)?hr_[a-z0-9_]+)*)/gi;
    for (const m of sql.matchAll(re)) for (const t of m[1].split(',')) out.add(t.trim().toLowerCase().replace(/^public\./, ''));
  }
  return [...out].filter((t) => !LIVING_TABLES.includes(t)).sort();
}

/* Every definition as text that runs again, one row each. search_path is pg_catalog wherever this runs, so every name comes out whole. */
const DEFS = `
  select 'fn' as kind, p.oid::regprocedure::text as obj, pg_get_functiondef(p.oid) as def,
         jsonb_build_object('owner', pg_get_userbyid(p.proowner), 'comment', obj_description(p.oid, 'pg_proc'),
           'acl', (select jsonb_agg(x.g order by x.g) from (select case when a.grantee = 0 then 'public' else quote_ident(pg_get_userbyid(a.grantee)) end as g
                     from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee <> p.proowner) x)) as extra
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ${SCHEMAS} and p.prokind in ('f', 'p')
     and not exists (select 1 from pg_depend d where d.objid = p.oid and d.classid = 'pg_proc'::regclass and d.deptype = 'e')
  union all
  select 'con', c.conrelid::regclass::text || '|' || quote_ident(c.conname), replace(pg_get_constraintdef(c.oid), ' NOT VALID', ''),
         jsonb_build_object('tbl', c.conrelid::regclass::text, 'name', quote_ident(c.conname), 'type', c.contype::text)
    from pg_constraint c join pg_namespace n on n.oid = c.connamespace where n.nspname in ${SCHEMAS} and c.conrelid <> 0 and c.contype in ('p', 'u', 'c', 'f', 'x') and c.conparentid = 0
  union all
  select 'idx', i.indexrelid::regclass::text, pg_get_indexdef(i.indexrelid), jsonb_build_object('tbl', i.indrelid::regclass::text)
    from pg_index i join pg_class t on t.oid = i.indrelid join pg_namespace n on n.oid = t.relnamespace
   where n.nspname in ${SCHEMAS} and not t.relispartition and not exists (select 1 from pg_constraint c where c.conindid = i.indexrelid and c.contype in ('p', 'u', 'x'))
  union all
  select 'trg', g.tgrelid::regclass::text || '|' || quote_ident(g.tgname), pg_get_triggerdef(g.oid),
         jsonb_build_object('tbl', g.tgrelid::regclass::text, 'name', quote_ident(g.tgname), 'on', g.tgenabled::text)
    from pg_trigger g join pg_class t on t.oid = g.tgrelid join pg_namespace n on n.oid = t.relnamespace
   where n.nspname in ${SCHEMAS} and not g.tgisinternal and g.tgparentid = 0
  union all
  select 'pol', format('%I.%I|%I', p.schemaname, p.tablename, p.policyname),
         format('create policy %I on %I.%I as %s for %s to %s', p.policyname, p.schemaname, p.tablename, p.permissive, p.cmd,
           (select string_agg(case when r = 'public' then 'public' else quote_ident(r) end, ', ' order by r) from unnest(p.roles) r))
           || coalesce(' using (' || p.qual || ')', '') || coalesce(' with check (' || p.with_check || ')', ''),
         jsonb_build_object('tbl', format('%I.%I', p.schemaname, p.tablename), 'name', quote_ident(p.policyname))
    from pg_policies p where p.schemaname in ${SCHEMAS}
  union all
  select 'tab', c.oid::regclass::text, c.relkind::text || c.relrowsecurity::text,
         jsonb_build_object('comment', obj_description(c.oid, 'pg_class'), 'rls', c.relrowsecurity,
           'acl', (select jsonb_agg(x.g order by x.g) from (select a.privilege_type || ' on ' || c.oid::regclass::text || ' to ' || case when a.grantee = 0 then 'public' else quote_ident(pg_get_userbyid(a.grantee)) end as g
                     from aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a where a.grantee <> c.relowner) x))
    from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ${SCHEMAS} and c.relkind in ('r', 'p', 'v', 'm') and not c.relispartition
  union all
  select 'col', c.oid::regclass::text || '|' || quote_ident(a.attname), format_type(a.atttypid, a.atttypmod) || case when a.attnotnull then ' not null' else '' end || coalesce(' default ' || pg_get_expr(d.adbin, d.adrelid), ''),
         jsonb_build_object('tbl', c.oid::regclass::text, 'name', quote_ident(a.attname), 'n', a.attnum, 'type', format_type(a.atttypid, a.atttypmod), 'notnull', a.attnotnull,
           'dflt', pg_get_expr(d.adbin, d.adrelid), 'made', a.attidentity::text || a.attgenerated::text, 'acl', a.attacl::text)
    from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
   where n.nspname in ${SCHEMAS} and c.relkind in ('r', 'p') and not c.relispartition
  union all
  select 'view', c.oid::regclass::text, pg_get_viewdef(c.oid), null from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ${SCHEMAS} and c.relkind in ('v', 'm')`;

const HEAD = `set local search_path = pg_catalog;\nset local lock_timeout = '5s';\nset local statement_timeout = '30s';\nset local check_function_bodies = false;\nset local client_min_messages = warning;\n`;

/**
 * The keep: one script, one transaction, taken right before the release's first file. Refuses when a kept copy is already there. Pure.
 * @param {{ release: string, tables: string[] }} o   tables: catalogueTables(the release's files); one the database lacks is skipped
 */
export function keepSql({ release, tables }) {
  const list = [...new Set([...tables, ...PLAYER_TABLES])].sort();
  for (const t of list) if (!NAME.test(t)) throw new Error(`not a table name: ${t}`);
  return `${HEAD}create schema ${KEEP_SCHEMA};
revoke all on schema ${KEEP_SCHEMA} from public;
create table ${KEEP_SCHEMA}.meta as select ${lit(release)}::text as release, now() as kept_at, null::timestamptz as back_at;
create table ${KEEP_SCHEMA}.defs as ${DEFS};
create table ${KEEP_SCHEMA}.tables (tbl text primary key, play boolean not null, n bigint);
create table ${KEEP_SCHEMA}.talent_auto as select user_id, slot, to_jsonb(p)->>'talent_auto' as talent_auto from public.player_state p;
do $keep$ declare t text; v_n bigint; begin
  foreach t in array array[${list.map(lit).join(', ')}]::text[] loop
    continue when to_regclass('public.' || t) is null;
    execute format('create table ${KEEP_SCHEMA}.%I as table public.%I', 'k:' || t, t);
    get diagnostics v_n = row_count;
    insert into ${KEEP_SCHEMA}.tables values (t, t = any (array[${PLAYER_TABLES.map(lit).join(', ')}]), v_n);
  end loop;
end $keep$;`;
}

/** What a keep holds, for a person: one row, one json. Pure. */
export const KEPT_QUERY = `select json_build_object('release', m.release, 'kept_at', m.kept_at, 'back_at', m.back_at, 'defs', (select count(*) from ${KEEP_SCHEMA}.defs),
  'tables', (select count(*) from ${KEEP_SCHEMA}.tables), 'rows', (select sum(n) from ${KEEP_SCHEMA}.tables), 'heroes', (select count(*) from ${KEEP_SCHEMA}.talent_auto)) as kept from ${KEEP_SCHEMA}.meta m`;
/* ── WHAT WAS SET ASIDE, GIVEN BACK ─────────────────────────────────────── */
/** Whose items wait, by release. Pure. */
export const ASIDE_QUERY = `select release, count(*) as rows, count(distinct was->>'user_id') as players, min(at) as since from ${ASIDE_SCHEMA}.rows where back_at is null group by 1`;
/**
 * Once the release is on again: every item set aside goes to its owner's Storage (a clan's to its stores, a Rare as the piece it was, unworn), one time.
 * Refuses whole while the catalogue lacks one of them. Pure.
 */
export function giveBackSql() {
  return `set local lock_timeout = '5s';
set local statement_timeout = '30s';
create temp table sb_back (n bigint) on commit drop;
do $give$ declare r record; v_n bigint := 0; begin
  if exists (select 1 from ${ASIDE_SCHEMA}.rows h where h.back_at is null and not exists (select 1 from public.hr_items i where i.item_id = h.item_id)) then
    raise exception 'give back: the game has no row for %', (select string_agg(distinct h.item_id, ', ') from ${ASIDE_SCHEMA}.rows h where h.back_at is null and not exists (select 1 from public.hr_items i where i.item_id = h.item_id)); end if;
  -- a Rare that comes home is not found again: hr.buyback holds the lifetime count (1992), and its hunt is written back after, so its ground's round stands (2320)
  perform set_config('hr.buyback', 'on', true);
  insert into public.trait_pieces select p.* from ${ASIDE_SCHEMA}.rows h, jsonb_populate_record(null::public.trait_pieces, h.was || '{"worn_slot":null,"worn_equip_slot":null,"worn_at":null,"escrow":null,"chest_id":null,"stored":true,"session_id":null}') p
    where h.tbl = 'trait_pieces' and h.back_at is null and exists (select 1 from auth.users u where u.id = p.user_id) on conflict (id) do nothing;
  perform set_config('hr.buyback', 'off', true);
  update public.trait_pieces t set session_id = (h.was->>'session_id')::uuid from ${ASIDE_SCHEMA}.rows h
    where h.tbl = 'trait_pieces' and h.back_at is null and t.id = (h.was->>'id')::uuid and exists (select 1 from public.hunt_sessions s where s.id = (h.was->>'session_id')::uuid);
  insert into public.trait_rerolls select p.* from ${ASIDE_SCHEMA}.rows h, jsonb_populate_record(null::public.trait_rerolls, h.was) p
    where h.tbl = 'trait_rerolls' and h.back_at is null and exists (select 1 from public.trait_pieces t where t.id = p.piece_id) on conflict do nothing;
  -- a piece or a carry on its way to a hunt has already left the bag, so it counts here; a Rare on its way (piece_id) came home above
  for r in select (h.was->>'user_id')::uuid as user_id, h.item_id, sum(case when h.tbl in ('player_equipment', 'hunt_equip_pending') then 1 when h.tbl = 'hunt_bag' then (h.was->>'qty_left')::bigint else (h.was->>'qty')::bigint end) as qty
             from ${ASIDE_SCHEMA}.rows h where h.back_at is null and h.tbl in ('player_equipment', 'hunt_equip_pending', 'hunt_bag', 'hunt_bag_pending', 'player_inventory', 'account_bank', 'company_stock', 'market_listings')
              -- a worn Rare is one piece with two rows: it came home as itself above
              and not (h.tbl = 'player_equipment' and exists (select 1 from ${ASIDE_SCHEMA}.rows t where t.tbl = 'trait_pieces' and t.back_at is null and t.release = h.release and t.item_id = h.item_id
                and t.was->>'user_id' = h.was->>'user_id' and t.was->>'worn_slot' = h.was->>'slot' and t.was->>'worn_equip_slot' = h.was->>'equip_slot'))
              and h.was->>'piece_id' is null and exists (select 1 from auth.users u where u.id = (h.was->>'user_id')::uuid) group by 1, 2 loop
    continue when r.qty <= 0;
    insert into public.account_bank as b (user_id, item_id, qty, updated_at) values (r.user_id, r.item_id, r.qty, now()) on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
      select r.user_id, min(p.slot), 'admin', 'give_back', r.item_id, r.qty, '{"at":"storage"}' from public.player_state p where p.user_id = r.user_id having count(*) > 0;
    v_n := v_n + r.qty;
  end loop;
  insert into public.clan_stores as c select p.* from ${ASIDE_SCHEMA}.rows h, jsonb_populate_record(null::public.clan_stores, h.was) p where h.tbl = 'clan_stores' and h.back_at is null and exists (select 1 from public.clans c2 where c2.id = p.clan_id)
    on conflict (clan_id, item_id) do update set qty = c.qty + excluded.qty;
  -- an imbuement's hours, worn or saved, come home as saved hours: the hero may wear another by now, and Imbue puts them back on
  if exists (select 1 from ${ASIDE_SCHEMA}.rows h where h.back_at is null and h.tbl in ('hero_worn_imbue', 'company_imbue_hours')) then
    insert into public.company_imbue_hours as c (user_id, imbue_id, ms_left) select (h.was->>'user_id')::uuid, h.was->>'imbue_id', sum((h.was->>'ms_left')::bigint) from ${ASIDE_SCHEMA}.rows h
      where h.back_at is null and h.tbl in ('hero_worn_imbue', 'company_imbue_hours') and exists (select 1 from auth.users u where u.id = (h.was->>'user_id')::uuid) group by 1, 2
      on conflict (user_id, imbue_id) do update set ms_left = c.ms_left + excluded.ms_left, updated_at = now();
  end if;
  update ${ASIDE_SCHEMA}.rows set back_at = now() where back_at is null;
  update public.player_state s set version = version + 1, updated_at = now() where exists (select 1 from ${ASIDE_SCHEMA}.rows h where h.back_at = now() and h.was->>'user_id' = s.user_id::text);
  insert into sb_back values (v_n);
end $give$;
select n as items_given_back from sb_back;`;
}

export const DROP_SQL = `drop schema ${KEEP_SCHEMA} cascade;`;

/* ── THE FEW ROWS OF PLAY WITH A RULE OF THEIR OWN ───────────────────────── */
export const RELEASE_STEPS = Object.freeze({
  /* before any shape moves. A changed key or new columns throughout: the table is copied, dropped, and made again from what was kept. */
  before: `
  if to_regclass('public.hero_talent_builds') is not null and exists (select 1 from hr_stepback.defs d where d.kind = 'col' and d.obj = 'public.hero_talent_builds|hunt_id')
     and not exists (select 1 from sb_now d where d.kind = 'col' and d.obj = 'public.hero_talent_builds|hunt_id') then
    execute 'create table hr_stepback."lost:hero_talent_builds" as table public.hero_talent_builds';
    execute 'drop table public.hero_talent_builds';
  end if;
  -- an imbuement's hours go by its name, not by an item: a worn one the old game has no rule for, and the saved hours, whole where the old game
  -- has no table for them (it is dropped below). Its made ones are items, set aside with the rest
  if to_regclass('${KEEP_SCHEMA}."k:hr_imbue_rules"') is not null and to_regclass('public.hero_worn_imbue') is not null then
    ${ASIDE_DDL}
    insert into ${ASIDE_SCHEMA}.rows (release, tbl, item_id, was) select m.release, 'hero_worn_imbue', i.item_id, to_jsonb(w) from public.hero_worn_imbue w join public.hr_imbue_rules i on i.imbue_id = w.imbue_id, ${KEEP_SCHEMA}.meta m
      where not exists (select 1 from ${KEEP_SCHEMA}."k:hr_imbue_rules" o where o.imbue_id = w.imbue_id);
    get diagnostics v_n = row_count;
    delete from public.hero_worn_imbue w where not exists (select 1 from ${KEEP_SCHEMA}."k:hr_imbue_rules" o where o.imbue_id = w.imbue_id);
    v_said := v_said || jsonb_build_object('worn_imbuements_set_aside', v_n);
    if to_regclass('public.company_imbue_hours') is not null then
      insert into ${ASIDE_SCHEMA}.rows (release, tbl, item_id, was) select m.release, 'company_imbue_hours', i.item_id, to_jsonb(h) from public.company_imbue_hours h join public.hr_imbue_rules i on i.imbue_id = h.imbue_id, ${KEEP_SCHEMA}.meta m
        where not exists (select 1 from ${KEEP_SCHEMA}.defs d where d.kind = 'tab' and d.obj = 'public.company_imbue_hours') or not exists (select 1 from ${KEEP_SCHEMA}."k:hr_imbue_rules" o where o.imbue_id = h.imbue_id);
      get diagnostics v_n = row_count;
      delete from public.company_imbue_hours h where not exists (select 1 from ${KEEP_SCHEMA}.defs d where d.kind = 'tab' and d.obj = 'public.company_imbue_hours') or not exists (select 1 from ${KEEP_SCHEMA}."k:hr_imbue_rules" o where o.imbue_id = h.imbue_id);
      v_said := v_said || jsonb_build_object('saved_imbuement_hours_set_aside', v_n);
    end if;
  end if;`,
  /* after the columns, before the constraints and the bodies: the learned Talents, the saved plans, the count of resets and the auto setting */
  rows: `
  if exists (select 1 from hr_stepback.defs d where d.kind = 'col' and d.obj = 'public.hero_talents|nodes') then
    -- what the release itself noted of each hero as it began is newer than the copy
    execute $q$ create temp table sb_learned on commit drop as
      select k.user_id, k.slot, coalesce(l.nodes, k.nodes) as nodes, case when l.nodes is null then k.spent else l.n end as spent
        from hr_stepback."k:hero_talents" k
        left join lateral (select g.meta->'nodes' as nodes, g.n from public.hero_talent_log g, hr_stepback.meta m
                            where g.user_id = k.user_id and g.slot = k.slot and g.verb = 'refund' and g.at >= m.kept_at and jsonb_typeof(g.meta->'nodes') = 'object' order by g.id limit 1) l on true $q$;
    execute 'delete from public.hero_talents';
    execute $q$ insert into public.hero_talents (user_id, slot, nodes, spent, updated_at) select s.user_id, s.slot, s.nodes, s.spent, now() from sb_learned s
      where exists (select 1 from public.player_state p where p.user_id = s.user_id and p.slot = s.slot) $q$;
    get diagnostics v_n = row_count; v_said := v_said || jsonb_build_object('heroes_with_their_old_talents', v_n);
    execute $q$ update public.player_talent_resets r set resets = k.resets, last_at = k.last_at from hr_stepback."k:player_talent_resets" k where k.user_id = r.user_id and k.slot = r.slot $q$;
    execute $q$ update public.hunt_setup_holds h set setup = h.setup - 'talents' where h.setup ? 'talents' $q$;
    execute $q$ update public.player_state p set talent_auto = k.talent_auto from hr_stepback.talent_auto k
      where k.user_id = p.user_id and k.slot = p.slot and k.talent_auto is distinct from p.talent_auto and (p.talent_auto is not null or k.talent_auto = 'route') $q$;
  end if;`,
  /* last, with the old bodies in place: an item the old game has no row for becomes its twin, wherever a hero holds it, one for one; and
     every hero whose points are spent for it spends what it gained since (the old walk, which the next Level would run anyway) */
  after: `
  create temp table sb_twin on commit drop as
    select i.item_id as new_id, replace(i.item_id, '_bolts', '_arrows') as old_id from sb_gone_items i
     where i.item_id like '%\\_bolts' and exists (select 1 from public.hr_items o where o.item_id = replace(i.item_id, '_bolts', '_arrows'));
  create temp table sb_aside on commit drop as select g.item_id from sb_gone_items g where not exists (select 1 from sb_twin t where t.new_id = g.item_id);
  -- an item with no twin is set aside for its owner, whole row by whole row, and comes back with giveBackSql() when its release does
  if exists (select 1 from sb_aside) then
    ${ASIDE_DDL}
    -- a hero left with nothing in hand holds a practice weapon of its own; a sword leaves the shield where it is
    create temp table sb_bare on commit drop as select e.user_id, e.slot, case when e.item_id like '%scythe%' then 'practice_club' when e.item_id like '%grimoire%' then 'practice_wand' else 'practice_sword' end as arm
      from public.player_equipment e join sb_aside a on a.item_id = e.item_id where e.equip_slot = 'weapon';
    -- gold a Wanted order holds goes home; the order is gone
    if to_regclass('public.market_wanted') is not null then
      update public.account_wallet w set gold = w.gold + x.held, version = w.version + 1 from (select m.user_id, sum(m.held) as held from public.market_wanted m join sb_aside a on a.item_id = m.item_id group by 1) x where w.user_id = x.user_id;
      insert into public.player_ledger (user_id, slot, kind, intent, gold, meta) select m.user_id, m.slot, 'admin', 'step_back', m.held, jsonb_build_object('wanted', m.item_id) from public.market_wanted m join sb_aside a on a.item_id = m.item_id where m.held > 0;
    end if;
    -- an opened cache that offers a new item would hold up its hero's next one: the cache goes to Storage unopened, and what opening it cost to the purse
    create temp table sb_offer on commit drop as select o.user_id, o.slot, o.item_id, coalesce((select g.fee from public.hr_cache_grounds g where g.item_id = o.item_id), 0) as fee
      from public.cache_offers o where o.item_id not in (select a.item_id from sb_aside a)
       and exists (select 1 from jsonb_array_elements(o.offers) e join sb_aside a on a.item_id in (e->>'item', e->>'base'));
    delete from public.cache_offers o using sb_offer x where o.user_id = x.user_id and o.slot = x.slot;
    insert into public.account_bank as b (user_id, item_id, qty, updated_at) select x.user_id, x.item_id, count(*), now() from sb_offer x group by 1, 2 on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    update public.account_wallet w set gold = w.gold + x.fee, version = w.version + 1 from (select user_id, sum(fee) as fee from sb_offer group by 1) x where w.user_id = x.user_id;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, meta) select x.user_id, x.slot, 'admin', 'step_back', x.item_id, 1, x.fee, '{"cache":"unopened","at":"storage"}' from sb_offer x;
    v_n := 0;
    -- a Rare's rerolls and seats hang on its row, so they are copied first and go with it
    for r in select * from (values (1, 'trait_rerolls', 'piece'), (2, 'trait_piece_seats', 'piece'), (3, 'market_piece_listings', 'piece'), (4, 'hunt_equip_pending', 'piece'), (5, 'trait_pieces', 'base'),
                                   (6, 'hunt_equip_pending', 'item_id'), (7, 'player_equipment', 'item_id'), (8, 'hunt_bag_pending', 'item_id'), (9, 'hunt_bag', 'item_id'), (10, 'player_inventory', 'item_id'),
                                   (11, 'account_bank', 'item_id'), (12, 'clan_stores', 'item_id'), (13, 'company_stock', 'item_id'), (14, 'market_listings', 'item_id'), (15, 'market_wanted', 'item_id'),
                                   (16, 'player_item_rules', 'item_id'), (17, 'cache_offers', 'item_id')) x(n, tbl, col) order by n loop
      continue when to_regclass('public.' || r.tbl) is null;
      if r.col = 'piece' then
        execute format('insert into ${ASIDE_SCHEMA}.rows (release, tbl, item_id, was) select m.release, %1$L, p.base, to_jsonb(x) from public.%1$I x join public.trait_pieces p on p.id = x.piece_id join sb_aside a on a.item_id = p.base, ${KEEP_SCHEMA}.meta m', r.tbl);
      else
        execute format('insert into ${ASIDE_SCHEMA}.rows (release, tbl, item_id, was) select m.release, %1$L, a.item_id, to_jsonb(x) from public.%1$I x join sb_aside a on a.item_id = x.%2$I, ${KEEP_SCHEMA}.meta m', r.tbl, r.col);
        execute format('delete from public.%1$I x using sb_aside a where a.item_id = x.%2$I', r.tbl, r.col);
      end if;
    end loop;
    select count(*) into v_n from ${ASIDE_SCHEMA}.rows h, ${KEEP_SCHEMA}.meta m where h.release = m.release;
    v_said := v_said || jsonb_build_object('rows_of_new_items_set_aside', v_n);
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) select b.user_id, b.slot, 'weapon', b.arm from sb_bare b where exists (select 1 from public.hr_items i where i.item_id = b.arm) on conflict do nothing;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta) select b.user_id, b.slot, 'admin', 'step_back', b.arm, 1, jsonb_build_object('at', 'worn', 'why', 'its weapon is set aside') from sb_bare b;
    -- a saved loadout forgets the piece, and keeps the rest
    update public.player_hunt_presets p set gear = (select coalesce(jsonb_object_agg(g.key, g.value), '{}'::jsonb) from jsonb_each(p.gear) g where not exists (select 1 from sb_aside a where to_jsonb(a.item_id) = g.value))
      where jsonb_typeof(p.gear) = 'object' and exists (select 1 from jsonb_each(p.gear) g join sb_aside a on to_jsonb(a.item_id) = g.value);
  end if;
  if exists (select 1 from sb_twin) then
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
      select v.user_id, v.slot, 'admin', 'step_back', t.old_id, v.qty, jsonb_build_object('from', t.new_id, 'at', 'bag') from public.player_inventory v join sb_twin t on t.new_id = v.item_id;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
      select b.user_id, (select min(p.slot) from public.player_state p where p.user_id = b.user_id), 'admin', 'step_back', t.old_id, b.qty, jsonb_build_object('from', t.new_id, 'at', 'storage')
        from public.account_bank b join sb_twin t on t.new_id = b.item_id where exists (select 1 from public.player_state p where p.user_id = b.user_id);
    for r in select * from (values ('player_inventory', 'user_id, slot', 'qty', 'qty'), ('account_bank', 'user_id', 'qty', 'qty'), ('clan_stores', 'clan_id', 'qty', 'qty'),
                                   ('company_stock', 'user_id, quality', 'qty', 'qty'), ('hunt_bag', 'session_id', 'qty_loaded, qty_left', 'qty_left'), ('player_item_rules', 'user_id, slot', '', '')) x(tbl, ks, qs, _) loop
      -- a stack of the twin takes it in; with none, the stack is renamed
      if r.qs <> '' then
        execute format('update public.%1$I o set %2$s from public.%1$I n join sb_twin t on t.new_id = n.item_id where o.item_id = t.old_id and (%3$s) = (%4$s)', r.tbl,
          (select string_agg(format('%1$I = o.%1$I + n.%1$I', trim(q)), ', ') from unnest(string_to_array(r.qs, ',')) q),
          (select string_agg('o.' || trim(k), ', ') from unnest(string_to_array(r.ks, ',')) k), (select string_agg('n.' || trim(k), ', ') from unnest(string_to_array(r.ks, ',')) k));
      end if;
      execute format('delete from public.%1$I n using sb_twin t where n.item_id = t.new_id and exists (select 1 from public.%1$I o where o.item_id = t.old_id and (%2$s) = (%3$s))', r.tbl,
        (select string_agg('o.' || trim(k), ', ') from unnest(string_to_array(r.ks, ',')) k), (select string_agg('n.' || trim(k), ', ') from unnest(string_to_array(r.ks, ',')) k));
      execute format('update public.%I n set item_id = t.old_id from sb_twin t where n.item_id = t.new_id', r.tbl);
    end loop;
    update public.player_equipment e set item_id = t.old_id from sb_twin t where e.item_id = t.new_id;
    update public.hunt_equip_pending e set item_id = t.old_id from sb_twin t where e.item_id = t.new_id;
    update public.hunt_bag_pending e set item_id = t.old_id from sb_twin t where e.item_id = t.new_id;
    update public.player_hunt_presets p set gear = jsonb_set(p.gear, '{ammo}', to_jsonb(t.old_id)) from sb_twin t where p.gear->>'ammo' = t.new_id;
    -- a job still being worked makes the twin: its recipe and what it puts in Storage; its kind and its terms stay, so it settles as it began
    update public.trade_jobs j set face = t.old_id,
           recipe = case when exists (select 1 from public.hr_trade_recipes o where o.recipe = j.recipe) then j.recipe else regexp_replace(j.recipe, '^bolt_', 'arrow_') end
      from sb_twin t where j.face = t.new_id and j.settled_at is null;
    get diagnostics v_n = row_count; v_said := v_said || jsonb_build_object('open_jobs_making_the_old_twin', v_n);
    -- goods for sale come home to Storage as the twin: a posted listing cannot change its item
    for r in select l.id, l.user_id, t.old_id, l.qty from public.market_listings l join sb_twin t on t.new_id = l.item_id loop
      insert into public.account_bank as b (user_id, item_id, qty, updated_at) values (r.user_id, r.old_id, r.qty, now()) on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty;
      delete from public.market_listings where id = r.id;
    end loop;
  end if;
  if to_regprocedure('public.hr_talent_walk(uuid,integer,text)') is not null then
    v_n := 0;
    for r in select p.user_id, p.slot, to_jsonb(p)->>'talent_auto' as plan from public.player_state p where to_jsonb(p)->>'talent_auto' in ('party', 'solo') loop
      perform public.hr_talent_walk(r.user_id, r.slot, r.plan); v_n := v_n + 1;
    end loop;
    v_said := v_said || jsonb_build_object('heroes_whose_points_are_spent_for_them', v_n);
  end if;
  update public.player_state set version = version + 1, updated_at = now();`,
});

/** The step back's own steps by name, so tests/step-back.mjs --mutate can take one out. */
export const BACK_STEPS = Object.freeze({ triggers: true, functions: true, columns: true, tables: true, rows: true, constraints: true, grants: true, play: true, check: true });

/**
 * The step back: one script, one transaction. Answers one row, one json (what it did). Raises, and so changes nothing, when anything it is meant to
 * put back does not read back as kept. Pure.
 */
export function backSql(k = {}) {
  const K = { ...BACK_STEPS, ...k };
  const on = (step, sql) => (K[step] ? sql : '');
  return `${HEAD}
-- every save waits here and none starts until this is done: player_state first, the lock every save takes first
lock table public.player_state in access exclusive mode;
create temp table sb_now on commit drop as ${DEFS};
create temp table sb_gone_items (item_id text) on commit drop;
create temp table sb_said (said jsonb) on commit drop;
do $back$
#variable_conflict use_column
declare r record; r2 record; v_n bigint; v_left text; v_cols text; v_pk text; v_said jsonb := '{}'; v_soft text[] := '{}';
begin
  if (select back_at from ${KEEP_SCHEMA}.meta) is not null then raise exception 'step back: already done at %', (select back_at from ${KEEP_SCHEMA}.meta); end if;
  if exists (select 1 from (select * from sb_now where kind = 'view') n full join (select * from ${KEEP_SCHEMA}.defs where kind = 'view') d using (obj) where n.def is distinct from d.def) then
    raise exception 'step back: the release changed a view, which this does not put back'; end if;
  if exists (select 1 from ${KEEP_SCHEMA}.tables t where t.tbl = 'hr_items') then
    insert into sb_gone_items select i.item_id from public.hr_items i where not exists (select 1 from ${KEEP_SCHEMA}."k:hr_items" x where x.item_id = i.item_id); end if;
${on('triggers', `
  for r in select n.extra from sb_now n left join ${KEEP_SCHEMA}.defs d using (kind, obj) where n.kind = 'trg' and n.def is distinct from d.def loop
    execute format('drop trigger %s on %s', r.extra->>'name', r.extra->>'tbl'); end loop;
  for r in select n.extra from sb_now n left join ${KEEP_SCHEMA}.defs d using (kind, obj) where n.kind = 'pol' and n.def is distinct from d.def loop
    execute format('drop policy %s on %s', r.extra->>'name', r.extra->>'tbl'); end loop;`)}
${on('play', RELEASE_STEPS.before)}
${on('constraints', `
  for r in select n.extra, n.extra->>'type' as ty from sb_now n left join ${KEEP_SCHEMA}.defs d using (kind, obj) where n.kind = 'con' and n.def is distinct from d.def order by (n.extra->>'type') = 'f' desc loop
    execute format('alter table if exists %s drop constraint if exists %s', r.extra->>'tbl', r.extra->>'name'); end loop;
  for r in select n.obj from sb_now n left join ${KEEP_SCHEMA}.defs d using (kind, obj) where n.kind = 'idx' and n.def is distinct from d.def loop execute format('drop index if exists %s', r.obj); end loop;`)}
${on('functions', `
  -- a body with no way back by "create or replace" (its answer or its argument names changed) goes first, with every body the release added
  for r in select n.obj from sb_now n left join ${KEEP_SCHEMA}.defs d using (kind, obj) where n.kind = 'fn' and d.obj is null loop execute 'drop routine ' || r.obj; end loop;`)}
${on('tables', `
  for r in select n.obj from sb_now n left join ${KEEP_SCHEMA}.defs d using (kind, obj) where n.kind = 'tab' and d.obj is null loop
    execute format('create table ${KEEP_SCHEMA}.%I as table %s', 'lost:' || replace(r.obj, 'public.', ''), r.obj);
    execute 'drop table ' || r.obj; end loop;
  for r in select d.obj, d.extra from ${KEEP_SCHEMA}.defs d where d.kind = 'tab' and to_regclass(case when d.kind = 'tab' then d.obj end) is null loop
    if to_regclass(format('${KEEP_SCHEMA}.%I', 'k:' || replace(r.obj, 'public.', ''))) is null then raise exception 'step back: % is gone and its rows were not kept', r.obj; end if;
    select string_agg((c.extra->>'name') || ' ' || c.def, ', ' order by (c.extra->>'n')::int) into v_cols from ${KEEP_SCHEMA}.defs c where c.kind = 'col' and c.extra->>'tbl' = r.obj;
    execute format('create table %s (%s)', r.obj, v_cols);
    execute format('revoke all on %s from public, anon, authenticated, service_role', r.obj);
    if (r.extra->>'rls')::boolean then execute format('alter table %s enable row level security', r.obj); end if;
    execute format('insert into %s select k.* from ${KEEP_SCHEMA}.%I k %s', r.obj, 'k:' || replace(r.obj, 'public.', ''),
      -- a hero deleted since has no row to come back to
      case when (select play from ${KEEP_SCHEMA}.tables where tbl = replace(r.obj, 'public.', '')) then 'where exists (select 1 from public.player_state p where p.user_id = k.user_id and p.slot = k.slot)' else '' end);
    v_said := v_said || jsonb_build_object('table ' || r.obj, 'made again');
  end loop;`)}
  truncate sb_now;   -- the tables stand as they did: what is left to compare is inside them
  insert into sb_now ${DEFS};
${on('columns', `
  for r in select n.extra->>'tbl' as tbl, array_agg(n.extra->>'name') as cols from sb_now n left join ${KEEP_SCHEMA}.defs d using (kind, obj)
            where n.kind = 'col' and d.obj is null group by 1 loop
    select string_agg(quote_ident(a.attname), ', ') into v_pk from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey) where i.indrelid = r.tbl::regclass and i.indisprimary;
    -- a whole column of nothing is not worth a copy
    execute format('create table ${KEEP_SCHEMA}.%I as select %s, %s from %s where num_nonnulls(%s) > 0', 'lost:' || replace(r.tbl, 'public.', ''), v_pk, array_to_string(r.cols, ', '), r.tbl, array_to_string(r.cols, ', '));
    execute format('alter table %s %s', r.tbl, (select string_agg('drop column ' || c, ', ') from unnest(r.cols) c));
  end loop;
  for r in select d.extra, d.def, n.extra as was from ${KEEP_SCHEMA}.defs d left join sb_now n using (kind, obj) where d.kind = 'col' and d.def is distinct from n.def
             order by d.extra->>'tbl', (d.extra->>'n')::int loop
    if r.was is null then execute format('alter table %s add column %s %s%s', r.extra->>'tbl', r.extra->>'name', r.extra->>'type', coalesce(' default ' || (r.extra->>'dflt'), '')); continue; end if;
    if r.was->>'type' <> r.extra->>'type' then
      execute format('alter table %s alter column %s drop default', r.extra->>'tbl', r.extra->>'name');
      execute format('alter table %1$s alter column %2$s type %3$s using %4$s', r.extra->>'tbl', r.extra->>'name', r.extra->>'type',
        case when r.extra->>'name' = 'talent_auto' and r.was->>'type' = 'boolean' then 'case when talent_auto then ''party'' end' else format('%s::text::%s', r.extra->>'name', r.extra->>'type') end);
    end if;
    execute format('alter table %s alter column %s %s', r.extra->>'tbl', r.extra->>'name', case when r.extra->>'dflt' is null then 'drop default' else 'set default ' || (r.extra->>'dflt') end);
    if not (r.extra->>'notnull')::boolean then execute format('alter table %s alter column %s drop not null', r.extra->>'tbl', r.extra->>'name'); end if;   -- "set not null" waits for the old rows, below
  end loop;`)}
${on('rows', `
  -- the catalogues. A table no other points at is emptied and filled; one others point at is matched row by row on its key, parents first
  for r in with recursive kept as (select t.tbl, to_regclass('public.' || t.tbl) as oid from ${KEEP_SCHEMA}.tables t where not t.play),
             deep as (select k.oid, 0 as lvl from kept k union all select c.conrelid, deep.lvl + 1 from deep join pg_constraint c on c.confrelid = deep.oid and c.contype = 'f' and c.conrelid <> c.confrelid where deep.lvl < 8)
           select k.tbl, exists (select 1 from pg_constraint c where c.contype = 'f' and c.confrelid = k.oid) as held, (select max(d.lvl) from deep d where d.oid = k.oid) as lvl from kept k where k.oid is not null order by 3, 1 loop
    select string_agg(c.extra->>'name', ', ' order by (c.extra->>'n')::int) into v_cols from ${KEEP_SCHEMA}.defs c where c.kind = 'col' and c.extra->>'tbl' = 'public.' || r.tbl;
    execute format('select count(*) from ((select %3$s from public.%1$I except select %3$s from ${KEEP_SCHEMA}.%2$I) union all (select %3$s from ${KEEP_SCHEMA}.%2$I except select %3$s from public.%1$I)) x', r.tbl, 'k:' || r.tbl, v_cols) into v_n;
    continue when v_n = 0;
    if not r.held then
      execute format('delete from public.%I', r.tbl);
      execute format('insert into public.%1$I (%3$s) select %3$s from ${KEEP_SCHEMA}.%2$I', r.tbl, 'k:' || r.tbl, v_cols);
    else
      select string_agg(quote_ident(a.attname), ', ') into v_pk from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey) where i.indrelid = to_regclass('public.' || r.tbl) and i.indisprimary;
      execute format('insert into public.%1$I (%3$s) select %3$s from ${KEEP_SCHEMA}.%2$I on conflict (%4$s) do update set %5$s', r.tbl, 'k:' || r.tbl, v_cols, v_pk,
        (select string_agg(trim(c) || ' = excluded.' || trim(c), ', ') from unnest(string_to_array(v_cols, ',')) c));
      begin execute format('delete from public.%1$I where (%3$s) not in (select %3$s from ${KEEP_SCHEMA}.%2$I)', r.tbl, 'k:' || r.tbl, v_pk);
      exception when foreign_key_violation then v_soft := v_soft || r.tbl; end;   -- a new row players point at stays; nothing old names it
    end if;
    v_said := v_said || jsonb_build_object('rows ' || r.tbl, v_n);
  end loop;
  -- a new row was still held by its own new children: they are gone now, so it goes too (children first). What stays, players point at. One left
  -- behind would make the release's own lists refuse when it goes out again (rehearsed on v0.3.49, 2026-12-25)
  for r in with recursive deep as (select to_regclass('public.' || x) as oid, x as tbl, 0 as lvl from unnest(v_soft) x union all select c.conrelid, deep.tbl, deep.lvl + 1 from deep join pg_constraint c on c.confrelid = deep.oid and c.contype = 'f' and c.conrelid <> c.confrelid where deep.lvl < 8)
           select tbl, max(lvl) as lvl from deep group by 1 order by 2, 1 loop
    select string_agg(quote_ident(a.attname), ', ') into v_pk from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey) where i.indrelid = to_regclass('public.' || r.tbl) and i.indisprimary;
    begin execute format('delete from public.%1$I where (%3$s) not in (select %3$s from ${KEEP_SCHEMA}.%2$I)', r.tbl, 'k:' || r.tbl, v_pk);
      v_soft := array_remove(v_soft, r.tbl);
    exception when foreign_key_violation then null; end;
  end loop;`)}
${on('play', RELEASE_STEPS.rows)}
${on('columns', `
  -- a column the release let be empty is held again only now: its new rows may have had nothing there
  for r in select d.extra from ${KEEP_SCHEMA}.defs d join pg_attribute a on a.attrelid = to_regclass(d.extra->>'tbl') and quote_ident(a.attname) = d.extra->>'name' and not a.attisdropped
            where d.kind = 'col' and (d.extra->>'notnull')::boolean and not a.attnotnull loop execute format('alter table %s alter column %s set not null', r.extra->>'tbl', r.extra->>'name'); end loop;`)}
${on('constraints', `
  for r in select d.def, d.extra from ${KEEP_SCHEMA}.defs d where d.kind = 'con' and not exists (select 1 from pg_constraint c where c.conrelid = to_regclass(d.extra->>'tbl') and quote_ident(c.conname) = d.extra->>'name')
            order by case d.extra->>'type' when 'p' then 0 when 'u' then 1 when 'f' then 3 else 2 end loop
    begin execute format('alter table %s add constraint %s %s', r.extra->>'tbl', r.extra->>'name', r.def);
    exception when check_violation then   -- a journal row the release wrote stays as history; new rows are held to the old rule
      execute format('alter table %s add constraint %s %s not valid', r.extra->>'tbl', r.extra->>'name', r.def);
      v_said := v_said || jsonb_build_object('old rows outside ' || (r.extra->>'name'), 'kept as history'); end;
    -- Postgres writes a rule made again from its own text with other brackets ("between"): what stands now is that text, so the check compares with it
    update ${KEEP_SCHEMA}.defs d set def = replace(pg_get_constraintdef(c.oid), ' NOT VALID', '') from pg_constraint c
      where d.kind = 'con' and d.extra->>'tbl' = r.extra->>'tbl' and d.extra->>'name' = r.extra->>'name' and c.conrelid = to_regclass(r.extra->>'tbl') and quote_ident(c.conname) = r.extra->>'name';
  end loop;
  for r in select d.def, d.obj from ${KEEP_SCHEMA}.defs d where d.kind = 'idx' and to_regclass(case when d.kind = 'idx' then d.obj end) is null loop execute r.def; end loop;`)}
${on('functions', `
  v_n := 0;
  for r in select d.obj, d.def, d.extra, n.obj is not null as there from ${KEEP_SCHEMA}.defs d left join sb_now n using (kind, obj) where d.kind = 'fn' and (n.def is distinct from d.def or n.extra is distinct from d.extra) loop
    begin execute r.def;
    exception when invalid_function_definition or wrong_object_type or duplicate_function then execute 'drop routine ' || r.obj; execute r.def; end;
    ${on('grants', `for r2 in select distinct case when a.grantee = 0 then 'public' else quote_ident(pg_get_userbyid(a.grantee)) end as who from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
               where p.oid = r.obj::regprocedure and a.grantee <> p.proowner loop execute format('revoke all on routine %s from %s', r.obj, r2.who); end loop;
    for r2 in select jsonb_array_elements_text(r.extra->'acl') as who where jsonb_typeof(r.extra->'acl') = 'array' loop execute format('grant execute on routine %s to %s', r.obj, r2.who); end loop;`)}
    execute format('alter routine %s owner to %I', r.obj, r.extra->>'owner');
    execute format('comment on routine %s is %L', r.obj, r.extra->>'comment');
    v_n := v_n + 1;
  end loop;
  v_said := v_said || jsonb_build_object('functions', v_n);`)}
${on('grants', `
  for r in select d.obj, d.extra from ${KEEP_SCHEMA}.defs d left join sb_now n using (kind, obj) where d.kind = 'tab' and n.extra is distinct from d.extra loop
    for r2 in select jsonb_array_elements_text(r.extra->'acl') as g where jsonb_typeof(r.extra->'acl') = 'array' loop execute 'grant ' || r2.g; end loop;
    execute format('comment on table %s is %L', r.obj, r.extra->>'comment');
  end loop;`)}
${on('play', RELEASE_STEPS.after)}
${on('triggers', `
  for r in select d.def, d.extra from ${KEEP_SCHEMA}.defs d where d.kind = 'trg' and not exists (select 1 from pg_trigger g where g.tgrelid = to_regclass(d.extra->>'tbl') and quote_ident(g.tgname) = d.extra->>'name') loop
    execute r.def;
    if r.extra->>'on' <> 'O' then execute format('alter table %s %s trigger %s', r.extra->>'tbl', case r.extra->>'on' when 'D' then 'disable' when 'A' then 'enable always' else 'enable replica' end, r.extra->>'name'); end if;
  end loop;
  for r in select d.def, d.extra from ${KEEP_SCHEMA}.defs d where d.kind = 'pol' and not exists (select 1 from pg_policies p where format('%I.%I', p.schemaname, p.tablename) = d.extra->>'tbl' and quote_ident(p.policyname) = d.extra->>'name') loop execute r.def; end loop;`)}
${on('check', `
  drop table sb_now;
  create temp table sb_now on commit drop as ${DEFS};
  /* a column's place in its table is the one thing that moves (a column put back is the last one) */
  select string_agg(coalesce(d.kind, n.kind) || ' ' || coalesce(d.obj, n.obj), ', ') into v_left from ${KEEP_SCHEMA}.defs d full join sb_now n using (kind, obj)
   where d.def is distinct from n.def or (d.extra - 'n') is distinct from (n.extra - 'n');
  if v_left is not null then raise exception 'step back: did not come back as kept, so nothing was changed: %', left(v_left, 1500); end if;
  for r in select t.tbl from ${KEEP_SCHEMA}.tables t where not t.play and t.tbl <> all (v_soft) loop
    select string_agg(c.extra->>'name', ', ' order by (c.extra->>'n')::int) into v_cols from ${KEEP_SCHEMA}.defs c where c.kind = 'col' and c.extra->>'tbl' = 'public.' || r.tbl;
    execute format('select count(*) from ((select %3$s from public.%1$I except select %3$s from ${KEEP_SCHEMA}.%2$I) union all (select %3$s from ${KEEP_SCHEMA}.%2$I except select %3$s from public.%1$I)) x', r.tbl, 'k:' || r.tbl, v_cols) into v_n;
    if v_n > 0 then raise exception 'step back: % rows of % did not come back as kept, so nothing was changed', v_n, r.tbl; end if;
  end loop;`)}
  if cardinality(v_soft) > 0 then v_said := v_said || jsonb_build_object('new rows left, players point at them', v_soft); end if;
  update ${KEEP_SCHEMA}.meta set back_at = now();
  insert into sb_said values (v_said);
end $back$;
select said from sb_said;`;
}
