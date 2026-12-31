-- supabase/current/hr_signup_gate.sql: hr_signup_gate AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_signup_gate

CREATE OR REPLACE FUNCTION public.hr_signup_gate(event jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- b457's FAILURE brake. Counts failures only — a valid code is never refused
  -- by it — because the alternative locks a fat-fingering player, or a whole
  -- CGNAT range, out to slow an attacker who can rent another IP for a cent.
  c_fail_limit    constant int := 30;
  -- NEW: the codeless-signup ACCOUNT brake, live only while the gate is open.
  -- 10/day/IP is far above a household or a shared flat and far below anything
  -- automated. See the header for why it is an ATTEMPT brake in practice.
  c_open_limit    constant int := 10;
  -- …and the shared ceiling for callers whose IP the payload did not carry.
  -- ONE bucket, generous, exactly the anon-rate-gate §2 fallback: collapsing
  -- every keyless caller into the 10/day bucket would turn a missing payload
  -- field into a total signup outage.
  c_unkeyed_limit constant int := 200;
  v_code   text;
  v_ip     text;
  v_net    bytea;
  v_email  text;
  v_domain text;
  v_reason text;
  v_open   boolean;
  v_key    uuid;
  v_bucket text;
  v_limit  int;
  v_weight bigint;
begin
  v_code  := public.hr_beta_code_norm(event #>> '{user,user_metadata,invite_code}');
  v_ip    := nullif(btrim(coalesce(event #>> '{metadata,ip_address}', '')), '');
  -- SIGNUP-NET (1321-signup-log-net.sql): the address is hashed here and never written; the brakes key on the hash.
  v_net   := public.hr_signup_net(v_ip);
  v_email := lower(nullif(btrim(coalesce(event #>> '{user,email}', '')), ''));
  v_domain := nullif(split_part(coalesce(v_email, ''), '@', 2), '');

  -- The admin bypass, read from app_metadata, which no client can write.
  if coalesce(event #>> '{user,app_metadata,hr_invite_bypass}', '') = 'true' then
    insert into public.beta_signup_log (outcome, code, net, email_domain, detail)
      values ('bypass_admin', v_code, v_net, v_domain,
              jsonb_build_object('layer', 'hook'));
    return '{}'::jsonb;
  end if;

  v_reason := public.hr_beta_gate_reason(v_code);

  if v_reason is null then
    -- ALLOWED. Two shapes, and only one of them is new.
    --
    -- A CODE-BEARING signup is bounded by the supply of codes and takes exactly
    -- b457's path: nothing is journalled here (the account does not exist yet
    -- and may still fail for an unrelated reason — the TRIGGER writes the
    -- 'granted' row, in the transaction that actually creates the account, with
    -- the real user id).
    --
    -- A CODELESS signup is only reachable while the gate is OPEN, and it is the
    -- one path a stranger can take at unlimited volume. It gets the brake.
    v_open := v_code is null and public.hr_beta_gate_is_open();
    if v_open then
      if v_net is not null then
        v_key := md5('beta-open-net:' || encode(v_net, 'hex'))::uuid; v_bucket := 'signup:open'; v_limit := c_open_limit;
      else
        v_key := md5('beta-open-unkeyed')::uuid; v_bucket := 'signup:open-unkeyed'; v_limit := c_unkeyed_limit;
      end if;
      if not public.hr_rate_ok(v_key, v_bucket, v_limit, interval '1 day') then
        -- SAMPLED, not per-call: an unconditional write here would make the
        -- server do more durable work the harder it is hammered, all serialised
        -- on one tuple (player-state.sql §6c-ii). hr_rate_sample_weight fires on
        -- the FIRST over-limit call and then at widening gaps, so a modest
        -- abuser still leaves a row and a flood does not leave a million.
        v_weight := public.hr_rate_sample_weight(public.hr_rate_over(v_key, v_bucket) - v_limit);
        if v_weight > 0 then
          perform public.hr_record_rejection(v_key, 0, 'anon:signup_open', 'rate_limited',
            jsonb_build_object('limit', v_limit, 'per', '1 day', 'gate', 'signup_open',
                               'anon', true, 'keyed', v_net is not null), v_weight);
          insert into public.beta_signup_log (outcome, net, email_domain, detail)
            values ('refused_signup_throttled', v_net, v_domain,
                    jsonb_build_object('layer', 'hook', 'limit', v_limit,
                                       'sampled', v_weight, 'keyed', v_net is not null));
        end if;
        return jsonb_build_object('error', jsonb_build_object(
          'http_code', 429,
          'message',   public.hr_beta_signup_message('refused_signup_throttled')));
      end if;
    end if;
    -- SIGNUP-SPOTS (3070-signup-spots.sql): the spots for new players are all taken. After the brake, so one connection writes few rows.
    if (public.hr_signup_spots() ->> 'left')::int <= 0 then
      if v_open then
        insert into public.beta_signup_log (outcome, net, email_domain, detail)
          values ('refused_spots_full', v_net, v_domain, jsonb_build_object('layer', 'hook'));
      end if;
      return jsonb_build_object('error', jsonb_build_object('http_code', 403,
        'message', 'All spots for new players are taken. Join the Discord to hear when more open.'));
    end if;
    return '{}'::jsonb;
  end if;

  -- A failure. Spend a token from this IP's hourly failure budget; once it is
  -- gone every further FAILED attempt is answered generically, so the oracle
  -- stops distinguishing "unknown" from "already used" for a caller who is
  -- clearly guessing.
  if v_net is not null
     and not public.hr_rate_ok(md5('beta-signup-net:' || encode(v_net, 'hex'))::uuid,
                               'signup:invite_fail', c_fail_limit, interval '1 hour') then
    v_reason := 'refused_throttled';
  end if;

  insert into public.beta_signup_log (outcome, code, net, email_domain, detail)
    values ('refused_' || replace(v_reason, 'invite_', ''), v_code,
            v_net, v_domain,
            jsonb_build_object('layer', 'hook', 'reason', v_reason,
                               'gate', case when public.hr_beta_gate_is_open() then 'off' else 'on' end));

  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message',   public.hr_beta_signup_message(v_reason)));
exception when others then
  -- FAIL CLOSED. A hook that throws is a hook GoTrue cannot interpret, and the
  -- one thing that must never happen is "the gate broke, so everybody is in".
  -- The trigger would still refuse, but a 500 with no explanation is worse for
  -- the player than a 403 with one.
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message',   'Account creation is temporarily unavailable. Please try again shortly.'));
end $function$;
