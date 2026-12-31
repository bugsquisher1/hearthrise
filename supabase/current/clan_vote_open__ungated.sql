-- supabase/current/clan_vote_open__ungated.sql: clan_vote_open__ungated AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_vote_open__ungated

CREATE OR REPLACE FUNCTION public.clan_vote_open__ungated(p_clan_id uuid, p_candidates jsonb, p_hours integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_clan public.clans%rowtype; v_role text;
  v_n int; v_h int; v_id uuid; v_out jsonb; b text; v_cur int; v_cands jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  select role into v_role from public.clan_members
   where clan_id = p_clan_id and user_id = auth.uid();
  if v_role is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  if not public.hr_clan_may_post(p_clan_id, auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'not_vice');
  end if;

  perform public.hr_clan_vote_settle(p_clan_id);
  if exists (select 1 from public.clan_order_votes where clan_id = p_clan_id and closed_at is null) then
    return jsonb_build_object('ok', false, 'error', 'vote_open');
  end if;

  perform public.clan_upkeep_settle(p_clan_id);
  select * into v_clan from public.clans where id = p_clan_id;
  if v_clan.upkeep_state = 'dormant' then return jsonb_build_object('ok', false, 'error', 'dormant'); end if;

  if p_candidates is null or jsonb_typeof(p_candidates) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'bad_candidates');
  end if;
  select count(distinct value) into v_n from jsonb_array_elements_text(p_candidates);
  if v_n < 2 or v_n > 4 then return jsonb_build_object('ok', false, 'error', 'bad_candidates'); end if;

  for b in select distinct value from jsonb_array_elements_text(p_candidates) loop
    if not exists (select 1 from public.hr_castle_buildings where building = b) then
      return jsonb_build_object('ok', false, 'error', 'no_building', 'building', b);
    end if;
    v_cur := coalesce(nullif(v_clan.upgrades->>b,'')::int, 0);
    if v_cur + 1 > least(10, v_clan.castle_tier * 2) then
      return jsonb_build_object('ok', false, 'error', 'too_high', 'building', b,
        'cap', v_clan.castle_tier * 2);
    end if;
    v_cands := v_cands || jsonb_build_array(jsonb_build_object('building', b, 'to_level', v_cur + 1));
  end loop;

  v_h := greatest(1, least(168, coalesce(p_hours, 24)));
  insert into public.clan_order_votes (clan_id, opened_by, deadline, candidates)
    values (p_clan_id, auth.uid(), now() + make_interval(hours => v_h), v_cands)
    returning id into v_id;

  insert into public.clan_ledger (clan_id, user_id, kind, item_id)
    values (p_clan_id, auth.uid(), 'role', 'vote_open');

  return jsonb_build_object('ok', true, 'vote_id', v_id, 'candidates', v_cands,
    'deadline', (select deadline from public.clan_order_votes where id = v_id), 'hours', v_h);
end $function$;
