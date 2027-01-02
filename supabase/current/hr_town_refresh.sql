-- supabase/current/hr_town_refresh.sql: hr_town_refresh AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_refresh

CREATE OR REPLACE FUNCTION public.hr_town_refresh(p_zone text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- The presence window. A character not seen for 15 minutes has left town.
  c_window constant interval := interval '15 minutes';
  -- The crowd cap. The study's designer half says ONE Commons until a place
  -- measurably exceeds ~60 concurrent; past that the answer is a second zone,
  -- not a longer list. `here` still reports the TRUE count, so the cap is
  -- visible rather than a silent truncation.
  c_cap    constant int := 60;
  -- The crier window and depth. world_finds is already pruned by
  -- hr_world_finds_prune; this is the read-side clamp.
  c_crier  constant interval := interval '24 hours';
  c_crier_n constant int := 40;

  v_zone  text := coalesce(p_zone, public.hr_town_zone());
  v_peers jsonb;
  v_here  int;
  v_crier jsonb;
begin
  if v_zone <> public.hr_town_zone() then
    raise exception 'hr_town_refresh: unknown zone % (Week 1 has exactly one)', v_zone;
  end if;

  -- ZONE COOLDOWN (Security 2026-09-13). A rebuild is a bounded indexed scan,
  -- but hr_set_presence_quiet triggers one and is client-callable, so at scale
  -- "everybody toggles" is a ~50x multiple of the cron job's 2,400/day. A REAL
  -- payload younger than 3 s is already the answer; the flag-off placeholder is
  -- exempt so that "turn it on and build" is deterministic (see the file header).
  if exists (select 1 from public.town_snapshot
              where zone_id = v_zone
                and built_at > now() - interval '3 seconds'
                and coalesce(payload->>'off', '') <> 'true') then
    return jsonb_build_object('ok', true, 'coalesced', true, 'zone', v_zone);
  end if;

  -- THE FLAG IS CHECKED FIRST AND THE JOB NO-OPS WHILE OFF — and after the
  -- first pass it writes NOTHING at all, so "off" costs one indexed read every
  -- 25 s and zero row versions. The row is blanked once so a snapshot built
  -- before the flag was turned off can never be served if it is turned back on
  -- with the cron job stopped.
  if not public.hr_flag_on('town_presence') then
    update public.town_snapshot
       set payload = jsonb_build_object('zone', v_zone, 'off', true,
                                        'peers', '[]'::jsonb, 'crier', '[]'::jsonb, 'here', 0),
           built_at = now()
     where zone_id = v_zone and coalesce(payload->>'off', '') <> 'true';
    return jsonb_build_object('ok', true, 'off', true, 'zone', v_zone);
  end if;

  -- THE PEERS. Internal shape: `seen_at` is ABSOLUTE, because the reader turns it
  -- into seen_ago_s/away at READ time — a snapshot that pre-computed "4 s ago"
  -- would be up to 25 s wrong by the time anybody saw it, and "away" would flap.
  with live as (
    select distinct on (ps.user_id)
           ps.user_id, ps.slot, ps.last_seen_at, ps.active_kind, ps.active_id
      from public.player_state ps
     where ps.last_seen_at > now() - c_window
       and not coalesce(ps.presence_quiet, false)
     order by ps.user_id, ps.last_seen_at desc
  ), capped as (
    select * from live order by last_seen_at desc limit c_cap
  ), shaped as (
    select c.last_seen_at,
           jsonb_build_object(
             -- THE NAME AUTHORITY. profiles.display_name, which
             -- 2026-08-11-chat-name-authority.sql made non-PATCHable and
             -- claim_display_name() keeps unique. Never a client-sent string.
             'name', coalesce(pr.display_name, 'Adventurer'),
             'activity_kind', c.active_kind,
             -- VALIDATED against the catalogue: an active_id the catalogue does
             -- not know becomes NULL rather than reaching another player's screen.
             'activity_id', a.activity_id,
             'activity_label', public.hr_activity_label(c.active_kind, c.active_id),
             -- COARSE: the band, never the level, and never the XP.
             'level_band', ((coalesce(public.hr_total_level(c.user_id, c.slot), 0) / 10) * 10),
             'seen_at', c.last_seen_at) as peer
      from capped c
      left join public.profiles pr on pr.id = c.user_id
      left join public.hr_activities a
             on a.kind = c.active_kind and a.activity_id = c.active_id
  )
  select coalesce(jsonb_agg(peer order by last_seen_at desc), '[]'::jsonb),
         (select count(*)::int from live)
    into v_peers, v_here
    from shaped;

  -- THE CRIER. world_finds REUSED, never duplicated. The table stores no name;
  -- the name is joined here from profiles. A QUIET character's find is filtered
  -- out — but see the header's Security P2 note: that is DEFENCE IN DEPTH for a
  -- door that is still open (world_finds grants SELECT on user_id to anon and
  -- authenticated, and the shipped Hearthfind chat line already names finders
  -- from it), NOT a privacy guarantee. It buys nothing today and costs one
  -- indexed lookup per crier line; it is kept so that the feed is already
  -- correct on the day that column is revoked.
  select coalesce(jsonb_agg(jsonb_build_object(
           'name', coalesce(pr.display_name, 'Adventurer'),
           'item_id', w.item_id,
           'source_kind', w.source_kind,
           'source_id', w.source_id,
           'one_in', w.one_in,
           'found_at', w.found_at) order by w.found_at desc), '[]'::jsonb)
    into v_crier
    from (select f.user_id, f.slot, f.item_id, f.source_kind, f.source_id, f.one_in, f.found_at
            from public.world_finds f
           where f.found_at > now() - c_crier
           order by f.found_at desc
           limit c_crier_n) w
    left join public.profiles pr on pr.id = w.user_id
   where not exists (select 1 from public.player_state q
                      where q.user_id = w.user_id and q.slot = w.slot and q.presence_quiet);

  insert into public.town_snapshot (zone_id, built_at, payload)
  values (v_zone, now(),
          jsonb_build_object('zone', v_zone, 'peers', v_peers, 'here', v_here,
                             'crier', v_crier, 'cap', c_cap))
  on conflict (zone_id) do update
     set built_at = excluded.built_at, payload = excluded.payload;

  return jsonb_build_object('ok', true, 'zone', v_zone, 'here', v_here,
                            'shown', jsonb_array_length(v_peers),
                            'crier', jsonb_array_length(v_crier));
end $function$;
