-- supabase/current/hr_hunt_after_start.sql: hr_hunt_after_start AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_after_start

CREATE OR REPLACE FUNCTION public.hr_hunt_after_start(p_session uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_s public.hunt_sessions%rowtype; v_c public.hr_hunt_after_choices%rowtype; v_q jsonb; v_r jsonb; v_done jsonb; v_why text;
  v_price bigint; v_sub text; v_claims text;
  v_key constant uuid := md5('hunt_after:' || p_session::text)::uuid;
begin
  select * into v_s from public.hunt_sessions where id = p_session for update skip locked;
  if not found or v_s.after_done->>'state' is distinct from 'pending' then return null; end if;
  -- STAMINA-TO-WORK (1575-stamina-to-work.sql): a hunt waiting to start its hero's last town job
  if v_s.after_done->>'kind' = 'trade_job' then return public.hr_hunt_after_trade_start(p_session); end if;
  select * into v_c from public.hr_hunt_after_choices c where c.choice = v_s.after_choice and c.runs = 'training';
  if not found then v_why := 'no_training';
  -- THE HERO MUST STILL BE WHERE THE HUNT LEFT IT: idle in town, with no hunt since. A player who came back and did something
  -- else has made their own choice.
  elsif exists (select 1 from public.hunt_sessions h where h.user_id = v_s.user_id and h.slot = v_s.slot and h.entered_at > v_s.entered_at)
        or coalesce((select ps.active_kind from public.player_state ps where ps.user_id = v_s.user_id and ps.slot = v_s.slot), 'gone') <> 'idle' then
    v_why := 'moved_on';
  else
    -- PARTY-ALONE (2027-05-11-party-alone.sql): a party this hero now sits in alone, with nothing to wait for, closes before the
    -- plan reads its membership (the other seat left while this hunt still ran), skip-locked.
    perform public.hr_party_close_if_alone(public.hr_hunt_party_of(v_s.user_id, v_s.slot), false);
    -- THE SERVER'S PRICE, on the server's clock, for the skill the hunt froze. Never a number a client sent.
    v_q := public.hr_training_quote(v_s.user_id, v_s.slot, v_s.after_skill, v_c.place);
    if v_q is null then v_why := 'no_training';
    elsif not (v_q->>'available')::boolean then v_why := v_q->>'why';
    else
      v_price := (v_q->>'price')::bigint;
      -- hr_training_start is the ONE door: called as the hunt's own hero (its JWT subject for this call, then put back).
      v_sub := current_setting('request.jwt.claim.sub', true); v_claims := current_setting('request.jwt.claims', true);
      perform set_config('request.jwt.claim.sub', v_s.user_id::text, true),
              set_config('request.jwt.claims', jsonb_build_object('sub', v_s.user_id, 'role', 'authenticated')::text, true);
      v_r := public.hr_training_start(v_s.slot, v_s.after_skill, v_c.place, v_price, v_key);
      perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
      if coalesce(v_r->>'ok', 'false') = 'true' then
        v_done := jsonb_build_object('state', 'started', 'skill', v_s.after_skill, 'place', v_c.place, 'fee', v_price,
                                     'session', v_r->'session_id', 'at', now());
      elsif v_r->>'error' in ('rate_limited', 'quote_changed', 'intent_in_flight') and v_s.ended_at > now() - interval '10 minutes' then
        return jsonb_build_object('state', 'pending', 'why', v_r->>'error');   -- the next sweep tries again
      else
        v_why := coalesce(v_r->>'error', 'refused');
      end if;
    end if;
  end if;
  if v_done is null then
    v_done := jsonb_build_object('state', 'waited', 'why', v_why, 'skill', v_s.after_skill, 'place', v_c.place, 'at', now())
      || case when coalesce(v_r->>'fee', v_q->>'price') is not null then jsonb_build_object('fee', coalesce((v_r->>'fee')::bigint, (v_q->>'price')::bigint)) else '{}'::jsonb end
      || case when v_r ? 'purse' then jsonb_build_object('purse', v_r->'purse') else '{}'::jsonb end
      || case when v_q ? 'need' then jsonb_build_object('need', v_q->'need', 'level', v_q->'level') else '{}'::jsonb end;
  end if;
  update public.hunt_sessions set after_done = v_done where id = p_session;
  -- THE PLAN'S OUTCOME, journalled (no gold: the fee is hr_training_start's own row). The hunt is named in meta, never in
  -- session_id: a session-stamped row folds into the hunt's own tally.
  insert into public.player_ledger (user_id, slot, kind, intent, meta)
    values (v_s.user_id, v_s.slot, 'hunt', 'after_hunt', v_done || jsonb_build_object('hunt_session', p_session, 'plan', v_s.after_choice));
  return v_done;
end $function$;
