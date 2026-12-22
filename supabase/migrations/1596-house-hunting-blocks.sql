-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1596-house-hunting-blocks.sql — A BIGGER HOUSE MAKES HUNTING BLOCKS CHEAPER
--   (claude/project-thread-bgsjq3, 2026-12-22; Security S-192; 12-targets 37. The systems audit's item 11: a deed past the House gave farm
--   beds alone and nobody had bought one since December 19, while hunting blocks were 64% of the gold spent in the Shop.)
--
-- STATUS: supabase/migration-notes/1596-house-hunting-blocks.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1071-work-blocks.sql (hr_time_quote's body) and 1090-party-hunting-blocks.sql (the party's quote sums each hero's).
--   ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check. EDGE: none. CLIENT: either order.
--
-- WHAT. hr_property_perks, one row a property tier: the permille the account's house takes off a hunting block (0, 0, 100, 150, 200, 250: the
--   Farmstead 10%, the Manor 15%, the Keep 20%, the Castle 25%). The twin of src/data/homestead-tiers.js `blockOffPm` (tests/hunting-blocks.mjs
--   HB-HOUSE). hr_time_quote, the one place a hunting block is priced, takes it off by a splice in its price expression, so the press, the
--   party's press and the standing rule all read it. Town work blocks are not touched.
-- BOUNDS. block_off_pm is checked 0 to 250: the largest discount leaves a block at 1.5 hours of wage an hour, over what the hour pays (1.0).
-- SURFACE: none new. The client's price is still only compared with the quote. A deed bought between a quote and its press answers quote_changed.
-- REVERSIBLE: take the spliced term out of hr_time_quote, then drop hr_property_perks.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE ROWS ──
create table if not exists public.hr_property_perks (
  tier          int primary key check (tier between 0 and 20),
  block_off_pm  int not null check (block_off_pm between 0 and 250)
);
alter table public.hr_property_perks enable row level security;
revoke all on public.hr_property_perks from public, anon, authenticated, service_role;
comment on table public.hr_property_perks is '1596-house-hunting-blocks.sql: what each house size takes off a bought hunting block, in permille (src/data/homestead-tiers.js blockOffPm). Catalogue; no client reads it.';
insert into public.hr_property_perks (tier, block_off_pm) values (0, 0), (1, 0), (2, 100), (3, 150), (4, 200), (5, 250)
  on conflict (tier) do update set block_off_pm = excluded.block_off_pm;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    execute format('revoke all on table public.hr_property_perks from %I', v_role);
  end loop;
end $mig$;

-- ── §2 THE QUOTE: one term in hr_time_quote's price ──
do $mig$
declare
  v_def text := pg_get_functiondef('public.hr_time_quote(uuid,integer,text)'::regprocedure);
  v_md5 text := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
  v_dec constant text := '  v_up int; v_max bigint;';
  v_why constant text := '  v_why := case when v_bought >= r.per_day';
  v_old constant text := 'public.hr_time_block_price(r.kind, v_lv, v_bought + 1) end)';
  v_new constant text := 'ceil(public.hr_time_block_price(r.kind, v_lv, v_bought + 1)::numeric * (1000 - v_off) / 1000)::bigint end)';
  v_read constant text := $s$  -- HOUSE-BLOCKS (1596-house-hunting-blocks.sql): the account's largest house takes its share off the block (no house: nothing)
  select coalesce(max(hp.block_off_pm), 0) into v_off from public.player_progress pp
    join public.hr_unlocks u on u.unlock_id = pp.key and u.progress_kind = pp.kind and u.namespace = 'property'
    join public.hr_property_perks hp on hp.tier <= pp.value
   where pp.user_id = p_user and pp.period_key = '' and pp.value > 0;
$s$;
  v_part text;
begin
  if strpos(v_def, 'HOUSE-BLOCKS') > 0 then return; end if;
  if v_md5 <> '909891039882b961019a1f346027c5cb' then
    raise exception 'PIN: hr_time_quote is not 1071-work-blocks.sql''s (md5 %): another file moved it; re-derive', v_md5; end if;
  foreach v_part in array array[v_dec, v_why, v_old] loop
    if array_length(string_to_array(v_def, v_part), 1) <> 2 then raise exception 'PIN: hr_time_quote has no single %', v_part; end if;
  end loop;
  v_def := replace(v_def, v_dec, v_dec || ' v_off int;');
  v_def := replace(v_def, v_why, v_read || v_why);
  execute replace(v_def, v_old, v_new);
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──
do $mig$
declare v_u uuid := gen_random_uuid(); v_full bigint; v_got bigint; v_kind text; v_off int;
begin
  -- a block never sells for what its hours pay, at the largest discount
  if exists (select 1 from public.hr_time_blocks b, public.hr_property_perks p
              where b.kind = 'hunt' and b.price_hour_pm * (1000 - p.block_off_pm) <= b.earns_pm * 1000) then
    raise exception '1596 §4: a house sells a hunting block for what its hours pay'; end if;
  if exists (select 1 from public.hr_property_perks a join public.hr_property_perks b on b.tier = a.tier + 1 where b.block_off_pm < a.block_off_pm) then
    raise exception '1596 §4: a larger house takes less off a block'; end if;
  select u.progress_kind into v_kind from public.hr_unlocks u where u.unlock_id = 'property:farmstead' and u.namespace = 'property';
  if v_kind is null then raise exception '1596 §4: the Farmstead has no unlock row to probe with'; end if;
  begin
    insert into auth.users (id, email) values (v_u, v_u || '@1596.invalid');
    insert into public.player_state (user_id, slot) values (v_u, 0), (v_u, 1);
    update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = v_u;
    v_full := (public.hr_time_quote(v_u, 0, 'hunt')->>'price')::bigint;
    if v_full is null or v_full is distinct from public.hr_time_block_price('hunt', 1, 1) then
      raise exception '1596 §4: with no house a block costs %, not the list price', v_full; end if;
    -- filed on hero 1, read by hero 0: the house is the account's
    insert into public.player_progress (user_id, slot, kind, key, period_key, value) values (v_u, 1, v_kind, 'property:farmstead', '', 2);
    v_got := (public.hr_time_quote(v_u, 0, 'hunt')->>'price')::bigint;
    select p.block_off_pm into v_off from public.hr_property_perks p where p.tier = 2;
    if v_off < 1 or v_got is distinct from ceil(v_full::numeric * (1000 - v_off) / 1000)::bigint then
      raise exception '1596 §4: a Farmstead''s block costs %, want % permille off %', v_got, v_off, v_full; end if;
    if (public.hr_time_quote(v_u, 0, 'work')->>'price')::bigint is distinct from public.hr_time_block_price('work', 1, 1)
       and (public.hr_time_quote(v_u, 0, 'work')->>'available')::boolean then
      raise exception '1596 §4: the house moved the town work block'; end if;
    raise exception using errcode = 'HR596', message = 'rolled back';
  exception when sqlstate 'HR596' then null;
  end;
end $mig$;
