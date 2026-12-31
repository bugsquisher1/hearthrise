-- supabase/current/hr_cache_draw.sql: hr_cache_draw AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_cache_draw

CREATE OR REPLACE FUNCTION public.hr_cache_draw(p_user uuid, p_slot integer, p_item text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  g public.hr_cache_grounds%rowtype; t public.hr_cache_terms%rowtype; v_key text; v_kinds text[]; v_at int := 0; v_one jsonb; v_out jsonb := '[]'::jsonb; v_trait jsonb;
  v_up jsonb; v_lv int; v_hero int;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §2): one cache's offers, drawn here and nowhere else: gen_random_uuid() is the server's
  -- cryptographic source. Null for an item that is no cache, so a press fails closed.
  select * into g from public.hr_cache_grounds c where c.item_id = p_item;
  select * into t from public.hr_cache_terms where id;
  if g.item_id is null or t.id is null then return null; end if;
  -- a gear row that is an upgrade for a hero of the company, the opener's own first: then the gear offer always stands, and is it. ONCE a hero and an
  -- item (2321-cache-steer-once.sql): shown, it is written down and is no upgrade from then on, so the next cache leads to another or to the plain dice
  v_key := public.hr_hunt_weapon_of(p_user, p_slot);
  select jsonb_build_object('kind', 'gear', 'item', u.item_id, 'qty', u.qty), u.hero into v_up, v_hero
    from (select c.item_id, c.qty, public.hr_cache_upgrade_for(p_user, p_slot, c.item_id, c.keys) as hero
            from public.hr_cache_rows c where c.cache = p_item and c.kind = 'gear') u
   where u.hero is not null order by (u.hero = p_slot) desc, gen_random_uuid() limit 1;
  -- CACHE-STORAGE (2345-caches-to-storage.sql): what a cache led to is written against that hero's own row: a hero busy this instant is passed over
  if v_hero is distinct from p_slot then
    perform 1 from public.player_state h where h.user_id = p_user and h.slot = v_hero for key share skip locked;
    if not found then v_up := null; end if;
  end if;
  if v_up is not null then
    select array['gear'] || coalesce(array_agg(d.k), '{}') into v_kinds from (select x.k from (select distinct c.kind as k from public.hr_cache_rows c
                                            where c.cache = p_item and c.kind <> 'gear' union all select 'coin') x order by gen_random_uuid() limit t.offers - 1) d;
  else
    select array_agg(d.k) into v_kinds from (select x.k from (select distinct c.kind as k from public.hr_cache_rows c where c.cache = p_item union all select 'coin') x
                                              order by gen_random_uuid() limit t.offers) d;
  end if;
  if public.hr_flag_on('trait_pieces') and ('x' || substr(md5(gen_random_uuid()::text), 1, 8))::bit(32)::bigint % t.trait_one_in = 0 then
    select jsonb_build_object('kind', 'trait', 'trait', c.trait_id, 'rank', 1, 'slot', c.slot, 'base', c.base) into v_trait
      from public.hr_cache_traits c where c.cache = p_item order by gen_random_uuid() limit 1;
  end if;
  -- the Trait piece stands where the gear was drawn, else where the first offer that is not coin was
  if v_trait is not null then
    v_at := coalesce(array_position(v_kinds, 'gear'), (select min(x.i)::int from unnest(v_kinds) with ordinality x(k, i) where x.k <> 'coin'), 1); end if;
  v_lv := public.hr_level_of(p_user, p_slot);
  for i in 1 .. array_length(v_kinds, 1) loop
    if i = v_at then v_one := v_trait;
    elsif v_kinds[i] = 'coin' then v_one := jsonb_build_object('kind', 'coin', 'qty', g.coin);
    elsif v_kinds[i] = 'gear' and v_up is not null then v_one := v_up;
      insert into public.cache_steered (user_id, slot, item_id, led) values (p_user, v_hero, v_up->>'item', true)
        on conflict (user_id, slot, item_id) do update set led = true, at = excluded.at;
    else
      select jsonb_build_object('kind', c.kind, 'item', c.item_id, 'qty', c.qty) into strict v_one from public.hr_cache_rows c
       where c.cache = p_item and c.kind = v_kinds[i]
       order by (c.kind <> 'gear' or v_key = any (c.keys)) desc,
                -- 2321: of the gear the opener's role wears, what a cache has not shown the hero, then what it showed longest ago
                case when c.kind = 'gear' then (select cs.at from public.cache_steered cs where cs.user_id = p_user and cs.slot = p_slot and cs.item_id = c.item_id) end nulls first,
                (c.kind <> 'bench' or not exists (select 1 from public.hr_imbue_rules r where r.item_id = c.item_id and r.band > v_lv)) desc,
                gen_random_uuid() limit 1;
      if v_kinds[i] = 'gear' then
        insert into public.cache_steered (user_id, slot, item_id, led) values (p_user, p_slot, v_one->>'item', false)
          on conflict (user_id, slot, item_id) do update set at = excluded.at;
      end if;
    end if;
    v_out := v_out || jsonb_build_array(v_one);
  end loop;
  return v_out;
end $function$;
