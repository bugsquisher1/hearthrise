-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3160-wanted-list.sql — EVERYTHING OTHER PLAYERS WANT, IN ONE READ
--
-- STATUS: supabase/migration-notes/3160-wanted-list.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1705-wanted-top-quantity.sql.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-401.
--
-- WHY. A Wanted could be seen only on the page of the item it names, so a seller had to guess what other players want (owner, 2026-12-26).
-- WHAT. hr_market_wants with no item named answers every item other accounts want, and, while Rares are open, the Rares they want: one row per
--   kind asked for (slot, rarity, lowest rank, Traits) with the highest price and how many ask, the highest price first, 100 at most. The named
--   read is what it was, to the key. As hr_market_browse: the named items, or all of them.
-- WHO SEES WHAT. As the named read: a price, a quantity and a count. No order id, account, hero, name or time; the caller's own are left out.
--   Behind the same gate, the same rate bucket and the same market switch. Same signature, so its grants (hr_engine alone) stand.
-- EDGE: market.js lets the verb through with no items (before this file is applied it answers bad_request). CLIENT: Browse's Wanted page.
-- REVERSIBLE: the edge first, then 1705's body back.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN ──
do $mig$
declare v_src text := (select replace(p.prosrc, chr(13), '') from pg_proc p where p.oid = to_regprocedure('public.hr_market_wants(uuid,integer,text[])'));
begin
  if v_src is null then raise exception 'WANTED-LIST: hr_market_wants is missing'; end if;
  if md5(v_src) is distinct from '33f947de4216871118c038fbe4fe5691' and position('3160-wanted-list.sql' in v_src) = 0 then
    raise exception 'WANTED-LIST: hr_market_wants is neither 1705''s body nor this file''s (md5 %); re-derive', md5(v_src); end if;
end $mig$;

-- ── §1 THE READ (1705's body; this file's lines: WANTED-LIST) ──
create or replace function public.hr_market_wants(p_user uuid, p_slot integer, p_items text[])
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_g jsonb; v_uid uuid; v_w jsonb;
  v_r jsonb := '[]'::jsonb;   -- WANTED-LIST (3160-wanted-list.sql)
begin
  -- MARKET-WANTED (1457-market-wanted.sql)
  v_g := public.hr_market_read_gate(p_user, p_slot, 'market_wants');
  if v_g is not null then return v_g; end if;
  if not (select enabled from public.hr_market_config) then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  v_uid := case when coalesce(nullif(current_setting('role', true), 'none'), session_user) = 'hr_engine'
                then coalesce(p_user, auth.uid()) else auth.uid() end;
  if cardinality(p_items) > 50
     or exists (select 1 from unnest(p_items) i where i is null or i !~ '^[a-z0-9_]{1,64}$') then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'items')); end if;
  select coalesce(jsonb_object_agg(x.item_id, jsonb_build_object('best_each', x.best, 'best_qty', x.best_qty, 'qty', x.qty, 'orders', x.n)), '{}'::jsonb)
    into v_w
    from (select w.item_id, max(w.max_each) as best, sum(w.qty_left) as qty, count(*) as n,
                 sum(w.qty_left) filter (where w.top) as best_qty   -- WANTED-TOP (1705): how many are wanted at best_each itself
            from (select y.*, y.max_each = max(y.max_each) over (partition by y.item_id) as top from public.market_wanted y
                   where y.kind = 'item' and (p_items is null or y.item_id = any (p_items)) and y.expires_at > now() and y.user_id <> v_uid) w
           group by w.item_id) x;
  if p_items is not null then return jsonb_build_object('ok', true, 'wants', v_w); end if;
  -- WANTED-LIST: the Rares wanted, one row per kind asked for (an order keeps its Traits sorted, so the same ones are the same kind).
  if public.hr_flag_on('trait_pieces') then
    select coalesce(jsonb_agg(jsonb_build_object('crit', x.crit, 'best', x.best, 'orders', x.n) order by x.best desc, x.crit::text), '[]'::jsonb)
      into v_r
      from (select w.crit, max(w.max_each) as best, count(*) as n
              from public.market_wanted w
             where w.kind = 'piece' and w.expires_at > now() and w.user_id <> v_uid
             group by w.crit
             order by best desc, w.crit::text
             limit 100) x;
  end if;
  return jsonb_build_object('ok', true, 'wants', v_w, 'rares', v_r);
end $fn$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- Two items and two kinds of Rare wanted by another account, and the caller's own: the read says the other's, each kind once at its highest
-- price, nobody named; the named read has no `rares` and says what the whole one says; no client role runs it.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000316001'; v_b constant uuid := '000000c0-0000-4000-a000-000000316002';
  v jsonb; w jsonb; r0 jsonb; v_u uuid; v_item text; v_other text; r record; v_fn constant text := 'public.hr_market_wants(uuid,integer,text[])';
begin
  begin
    update public.hr_market_config set enabled = true;
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'wanted-list probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'wanted-list: hr_create_character refused: %', v - 'envelope'; end if;
      update public.player_state set level_xp = public.hr_char_xp_for_level(60) where user_id = v_u and slot = 0;
    end loop;
    select min(m.item_id), max(m.item_id) into v_item, v_other from public.hr_market_items m where m.listable
      and not exists (select 1 from public.market_wanted x where x.item_id = m.item_id);   -- two items nobody wants: no player's row is touched
    for r in select * from (values (v_b, v_item, 1, 29), (v_b, v_item, 3, 15), (v_a, v_other, 9, 40)) q(u, i, n, each) loop
      insert into public.market_wanted (user_id, slot, kind, item_id, qty_wanted, qty_left, max_each, held, fee, expires_at)
        values (r.u, 0, 'item', r.i, r.n, r.n, r.each, r.n * r.each, 1, now() + interval '1 day');
    end loop;
    -- a slot no real piece has, so a player's own row never stands among the fixtures; the highest price there is, so the 100 keep them
    for r in select * from (values (v_b, 999999999, '["zz_a","zz_b"]'), (v_b, 999999998, '["zz_a","zz_b"]'), (v_b, 999999997, '[]'), (v_a, 1000000000, '[]')) q(u, each, traits) loop
      insert into public.market_wanted (user_id, slot, kind, crit, qty_wanted, qty_left, max_each, held, fee, expires_at)
        values (r.u, 0, 'piece', jsonb_build_object('slot', 'zz_probe', 'rarity', 'rare', 'min_rank', 1, 'traits', r.traits::jsonb), 1, 1, r.each, r.each, 1, now() + interval '1 day');
    end loop;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_market_wants(null, 0, null); w := public.hr_market_wants(null, 0, array[v_item, v_other]);
    if coalesce(v->>'ok', '') <> 'true' or v->'wants'->v_item is distinct from '{"best_each": 29, "best_qty": 1, "qty": 4, "orders": 2}'::jsonb
       or v->'wants' ? v_other then raise exception 'wanted-list: the items read %, %', v->'wants'->v_item, v->'wants'->v_other; end if;
    if w ? 'rares' or w->'wants' is distinct from jsonb_build_object(v_item, v->'wants'->v_item) then raise exception 'wanted-list: the named read moved: %', w; end if;
    select coalesce(jsonb_agg(e.v order by e.o), '[]'::jsonb) into r0 from jsonb_array_elements(v->'rares') with ordinality e(v, o) where e.v->'crit'->>'slot' = 'zz_probe';
    if public.hr_flag_on('trait_pieces') and r0 is distinct from
       '[{"crit": {"slot": "zz_probe", "rarity": "rare", "min_rank": 1, "traits": ["zz_a", "zz_b"]}, "best": 999999999, "orders": 2},
         {"crit": {"slot": "zz_probe", "rarity": "rare", "min_rank": 1, "traits": []}, "best": 999999997, "orders": 1}]'::jsonb then
      raise exception 'wanted-list: the Rares read %', r0; end if;
    if position(v_b::text in v::text) > 0 or exists (select 1 from public.market_wanted m where position(m.id::text in v::text) > 0) then
      raise exception 'wanted-list: the read names an account or an order'; end if;
    if coalesce(public.hr_market_wants(null, 0, array['NOT AN ID'])->>'error', '') <> 'bad_request' then raise exception 'wanted-list: a malformed id was read'; end if;
    raise exception 'WANTED-LIST-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'WANTED-LIST-PROBE-ROLLBACK' then raise; end if;
  end;
  if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute') then
    raise exception 'wanted-list: a client role can run it'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '3160: everything other accounts want, each Rare kind once, nobody named, the named read unchanged; all green';
end $chk$;
