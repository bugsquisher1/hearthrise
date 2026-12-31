-- supabase/current/clan_vote_cast__ungated.sql: clan_vote_cast__ungated AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_vote_cast__ungated

CREATE OR REPLACE FUNCTION public.clan_vote_cast__ungated(p_clan_id uuid, p_vote uuid, p_building text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_role text; v_v public.clan_order_votes%rowtype;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  select role into v_role from public.clan_members
   where clan_id = p_clan_id and user_id = auth.uid();
  if v_role is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;

  select * into v_v from public.clan_order_votes where id = p_vote and clan_id = p_clan_id;
  if v_v.id is null then return jsonb_build_object('ok', false, 'error', 'no_vote'); end if;
  if v_v.closed_at is not null or v_v.deadline <= now() then
    -- Settle it on the way past, so the member who arrived a minute late sees
    -- the result rather than a dead ballot.
    perform public.hr_clan_vote_settle(p_clan_id);
    return jsonb_build_object('ok', false, 'error', 'vote_closed');
  end if;
  if not exists (select 1 from jsonb_array_elements(v_v.candidates) c
                  where c->>'building' = p_building) then
    return jsonb_build_object('ok', false, 'error', 'not_candidate');
  end if;

  insert into public.clan_order_ballots (vote_id, user_id, building)
    values (p_vote, auth.uid(), p_building)
    on conflict (vote_id, user_id) do update set building = excluded.building, cast_at = now();

  return jsonb_build_object('ok', true, 'vote_id', p_vote, 'my_vote', p_building,
    'tally', public.hr_clan_vote_tally(p_vote),
    'voters', (select count(*)::int from public.clan_order_ballots where vote_id = p_vote));
end $function$;
