-- supabase/current/hr_room_split.sql: hr_room_split AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_room_split

CREATE OR REPLACE FUNCTION public.hr_room_split(p_user uuid, p_slot integer, p_items jsonb, p_freed integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_new text[]; v_cap int; v_stacks int; v_free int; v_over text[]; v_used int; v_seeds text[]; v_home jsonb := '{}'::jsonb; v_kinds int := 0;
begin
  -- SEED-HOME (3691-seeds-to-storage.sql): a seed is the account's, as the field is. It goes to Storage while Storage has a place for it, and only
  -- then to the bag; the rest of p_items is split as before, in the room that leaves.
  v_seeds := array(select t.key from jsonb_each_text(coalesce(p_items, '{}'::jsonb)) t where t.value::bigint > 0 and public.hr_is_seed(t.key));
  if cardinality(v_seeds) > 0 then
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0));   -- Storage's key, in its one place
    v_new := array(select s.item from unnest(v_seeds) s(item)
                    where not exists (select 1 from public.account_bank b where b.user_id = p_user and b.item_id = s.item)
                      and not exists (select 1 from public.market_listings l where l.user_id = p_user and l.item_id = s.item) order by s.item collate "C");
    v_free := greatest(0, public.hr_storage_room_cap(p_user) - public.hr_storage_room_used(p_user));
    v_kinds := least(v_free, cardinality(v_new));
    v_home := (select coalesce(jsonb_object_agg(s.item, p_items->s.item), '{}'::jsonb) from unnest(v_seeds) s(item) where not s.item = any (v_new[v_free + 1 : ]));
    p_items := p_items - array(select jsonb_object_keys(v_home));
  end if;
  -- ROOM-SPLIT (2342-farm-to-storage.sql): { bag: {item: qty}, storage: {item: qty} }, each item whole in one of them, or null when the bag and Storage
  -- together lack the room (then nothing is to be written). p_items is the server's own map; p_freed the stacks the caller is about to empty.
  -- THE CALLER HOLDS THE HERO (its key or its player_state row), and no purse: the account's Storage key is taken here, only when the bag falls short,
  -- in its place in the one lock order (hero, farm, Storage, listing, purse).
  v_new := array(select t.key from jsonb_each_text(coalesce(p_items, '{}'::jsonb)) t
                  where t.value::bigint > 0
                    and not exists (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = p_slot and i.item_id = t.key)
                    -- a chest key goes on the hero's Key Ring, never in a slot (hr_key_ring_on_bag)
                    and not (exists (select 1 from public.hr_chest_keys k where k.item_id = t.key) and public.hr_key_ring_owned(p_user, p_slot)));
  if cardinality(v_new) = 0 then return jsonb_build_object('bag', coalesce(p_items, '{}'::jsonb), 'storage', v_home); end if;
  select s.bank_cap into v_cap from public.player_state s where s.user_id = p_user and s.slot = p_slot;
  select count(*)::int into v_stacks from public.player_inventory i where i.user_id = p_user and i.slot = p_slot;
  -- a bag can stand over its cap (a hunt's bag comes home unchecked): a stack the caller empties is a space of its own then too
  v_free := greatest(0, coalesce(v_cap, 0) - v_stacks) + coalesce(p_freed, 0);
  if cardinality(v_new) <= v_free then return jsonb_build_object('bag', p_items, 'storage', v_home); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0));
  -- the bag's slots go to the kinds Storage has no place for yet, so its room lasts longest
  v_over := (array(select n.item from unnest(v_new) n(item)
                    order by exists (select 1 from public.account_bank b where b.user_id = p_user and b.item_id = n.item)
                          or exists (select 1 from public.market_listings l where l.user_id = p_user and l.item_id = n.item), n.item collate "C"))[v_free + 1 : ];
  v_used := public.hr_storage_room_used(p_user) + v_kinds;
  if v_used + (select count(*) from unnest(v_over) x(item)
                where not exists (select 1 from public.account_bank b where b.user_id = p_user and b.item_id = x.item)
                  and not exists (select 1 from public.market_listings l where l.user_id = p_user and l.item_id = x.item))
     > greatest(v_used, public.hr_storage_room_cap(p_user)) then return null; end if;
  return jsonb_build_object('bag', p_items - v_over,
                            'storage', v_home || (select jsonb_object_agg(x.item, p_items->x.item) from unnest(v_over) x(item)));
end $function$;
