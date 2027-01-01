-- supabase/current/hr_tick_stall_status.sql: hr_tick_stall_status AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_tick_stall_status

CREATE OR REPLACE FUNCTION public.hr_tick_stall_status(p_now timestamp with time zone DEFAULT now(), p_hours integer DEFAULT 2, p_min_rows_per_hour integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_cfg      public.hr_tick_config%rowtype;
  v_hours    int := least(greatest(coalesce(p_hours, 2), 1), 48);
  v_min      int := greatest(coalesce(p_min_rows_per_hour, 30), 1);
  v_buckets  jsonb;
  v_stalled  boolean;
  -- THE CHANNELS UNDER WATCH (2026-10-06, SEC_WORLD_TICK_CHANNEL_ARM_2026-10-05
  -- C2): every channel the tick owns that is NOT armed. Its windows land in
  -- hr_tick_shadow; an armed channel's land in player_ledger and are not
  -- counted here.
  v_armed    text[];
  v_unarmed  text[];
  v_sentinel boolean;
  v_judged   boolean;
  -- THE ARMED CHANNELS, JUDGED TOO (2026-10-07, SEC_GATHER_ARM_RUNBOOK F2).
  v_ch       text;
  v_kind     text;
  v_asent    boolean;
  v_ajudged  boolean;
  v_astall   boolean;
  v_abuckets jsonb;
  v_arm      jsonb   := '[]'::jsonb;
  v_any_aj   boolean := false;
  v_any_as   boolean := false;
  -- THE PER-CHARACTER LAG JUDGE (2026-10-10, gather widen; the residual
  -- "the aggregate floor hides one stalled gatherer once the cohort is above
  -- 1", SEC_GATHER_ARM_RUNBOOK armed-cap review).
  c_lag      constant interval := interval '15 minutes';
  v_lag      jsonb;
  v_lj       boolean;
  v_ls       boolean;
  v_any_lj   boolean := false;
  v_any_ls   boolean := false;
begin
  select * into v_cfg from public.hr_tick_config where id;
  v_armed   := coalesce(v_cfg.armed_channels, '{}'::text[]);
  v_unarmed := coalesce(array(select ch from unnest(v_cfg.channels) ch
                               where not (ch = any (v_armed)) order by ch), '{}'::text[]);

  -- WHO SHOULD HAVE BEEN WRITING SHADOW ROWS. With NOTHING armed every
  -- rostered fire rostered a shadow channel, so `rostered_fires` is that
  -- evidence by itself (the rule exactly as 2026-09-28 stated it). Once a
  -- channel is armed, a rostered fire may have rostered ONLY armed
  -- characters, and the fire log does not say which: an empty combat channel
  -- would read as a combat stall while gather pays. The evidence is then a
  -- SENTINEL — a character the roster admits in shadow on an unarmed channel
  -- (owned, on that channel, not partied, shadow-admitted by hr_tick_admit),
  -- whose activity has been unchanged since before the judged window opened
  -- (`active_since`, stamped only on a restart). No sentinel = no verdict,
  -- never a stall. Read only while something is armed; the scan is the
  -- cron admission counter's own cohort, bounded by `owned`.
  v_sentinel := cardinality(v_armed) = 0 or exists (
    select 1
      from public.hr_tick_ownership o
      join public.player_state ps on ps.user_id = o.user_id and ps.slot = o.slot
     where o.owned
       and o.channel = ps.active_kind
       and o.channel = any (v_unarmed)
       and ps.active_since <= p_now - make_interval(hours => v_hours)
       and not public.hr_partied(o.user_id, o.slot)
       and public.hr_tick_admit(false, ps.accrued_to,
             greatest(ps.accrued_to, coalesce(o.shadow_accrued_to, ps.accrued_to))) = 'admit');

  v_judged := coalesce(v_cfg.enabled, false) and cardinality(v_unarmed) > 0 and v_sentinel;

  with b as (
    select g as i,
           p_now - make_interval(hours => g + 1) as lo,
           p_now - make_interval(hours => g)     as hi
      from generate_series(0, v_hours - 1) g
  )
  select jsonb_agg(jsonb_build_object(
           'from', b.lo, 'to', b.hi,
           'rostered_fires', (select count(*) from public.hr_tick_cron_log l
                               where l.at >= b.lo and l.at < b.hi
                                 and l.outcome = 'posted' and l.rostered >= 1),
           -- UNARMED channels' rows only. With nothing armed that is every row,
           -- as before; with gather armed it is combat's (and any other
           -- unarmed channel's), so the combat shadow is still watched.
           'shadow_rows',    (select count(*) from public.hr_tick_shadow s
                               where s.at >= b.lo and s.at < b.hi
                                 and not (s.channel = any (v_armed))),
           'edge', (select jsonb_build_object(
                             'refused', coalesce(sum((l.detail#>>'{edge,refused}')::int), 0),
                             'shadowed', coalesce(sum((l.detail#>>'{edge,shadowed}')::int), 0),
                             'top_reason', (select l2.detail#>>'{edge,top_reason}'
                                              from public.hr_tick_cron_log l2
                                             where l2.at >= b.lo and l2.at < b.hi
                                               and l2.detail#>>'{edge,top_reason}' is not null
                                             group by 1 order by count(*) desc, 1 limit 1))
                      from public.hr_tick_cron_log l
                     where l.at >= b.lo and l.at < b.hi and l.detail ? 'edge'))
           order by b.i)
    into v_buckets
    from b;

  -- JUDGED PER UNARMED CHANNEL SET (2026-10-06, C2). The 2026-10-06
  -- channel-arm file stopped judging the moment ANY channel armed, so the
  -- combat shadow M3/M4 measure would go unwatched while gather pays.
  v_stalled := v_judged
    and not exists (select 1 from jsonb_array_elements(v_buckets) e
                     where (e->>'rostered_fires')::int < 1
                        or (e->>'shadow_rows')::int >= v_min);

  -- ── THE ARMED CHANNELS (2026-10-07, SEC_GATHER_ARM_RUNBOOK_2026-10-06 F2).
  --    Everything above judges UNARMED channels only, so the moment gather
  --    arms, a gather stall is silent. The same two-hour invariant, per ARMED
  --    channel: STALLED when EVERY bucket had >= 1 rostered fire AND fewer
  --    than v_min windows of that channel, a window being EITHER an armed
  --    tick payment (player_ledger, meta.src = 'tick', the channel's ledger
  --    kind) OR a shadow row of that channel. Counting both keeps the arm
  --    boundary honest: the hours before an arm are shadow rows, the hours
  --    after are ledger rows, and a disarm reads the same way back; either
  --    table alone would call a healthy transition a stall.
  --    THE SENTINEL is the unarmed rule's, on the ARMED fence: owned, on this
  --    channel, unpartied, its activity unchanged since before the judged
  --    window opened, raw `accrued_to` inside 24 h. A stalled tick leaves
  --    `accrued_to` aging, so a 2 h stall keeps its sentinel. No sentinel =
  --    no verdict, never a stall. A character with a CLIENT settle of this
  --    kind in the window is not a sentinel (F2b, 2026-10-08: online).
  --    LEDGER KIND: an artisan window journals as 'craft'
  --    (player_ledger_kind_check); every other channel journals as itself.
  --    COST: player_ledger's primary key is (at, id), so each bucket is a
  --    one-hour index range; at 100x (200 armed gatherers at 40 windows/h)
  --    that is ~16k rows read per call.
  --    NOT FOLDED INTO `judged`: that key keeps meaning "the unarmed shadow
  --    is watched" (the arm file's S2 reads it). `stalled`/`ok` are the
  --    union of both verdicts; `shadow_stalled` is the old verdict, verbatim.
  foreach v_ch in array coalesce(array(select distinct a from unnest(v_armed) a
                                        where a = any (coalesce(v_cfg.channels, '{}'::text[]))
                                        order by a), '{}'::text[]) loop
    v_kind := case v_ch when 'artisan' then 'craft' else v_ch end;
    v_asent := exists (
      select 1
        from public.hr_tick_ownership o
        join public.player_state ps on ps.user_id = o.user_id and ps.slot = o.slot
       where o.owned
         and o.channel = v_ch
         and ps.active_kind = v_ch
         and ps.active_since <= p_now - make_interval(hours => v_hours)
         and not public.hr_partied(o.user_id, o.slot)
         and public.hr_tick_admit(true, ps.accrued_to, null) = 'admit'
         -- ★ F2b (2026-10-08): NOT A SENTINEL WHILE ONLINE. A non-tick ledger
         --   row of this channel's kind inside the judged window is a client
         --   accrue settle: the player was online, and an online client
         --   settles before the tick's 90 s build-up, so zero tick windows is
         --   the tick working, not a stall (10-05: 250 such rows, 0 windows,
         --   ~2 h of false armed_stalled). A real stall leaves no client row
         --   either, so its sentinel stays. player_ledger_user_idx range.
         and not exists (
               select 1 from public.player_ledger pl
                where pl.user_id = o.user_id and pl.slot = o.slot
                  and pl.at >= p_now - make_interval(hours => v_hours)
                  and pl.at < p_now
                  and pl.kind = v_kind
                  and pl.meta->>'src' is distinct from 'tick')
         -- ★ PARKED IS NOT A SENTINEL (2026-10-10 presence horizon, Security #1
         --   on the widen review): a character refused past_horizon for its
         --   CURRENT absence is paid in full and waiting, so zero tick windows
         --   from it is the horizon working, not a stall. A parked-only cohort
         --   reads NOT JUDGED, never STALLED. Same predicate as the lag judge.
         and not exists (
               select 1 from public.hr_tick_horizon_log hz
                 join public.hr_return_anchor ra
                   on ra.user_id = hz.user_id and ra.slot = hz.slot and ra.real_return_at = hz.anchor_at
                where hz.user_id = o.user_id and hz.slot = o.slot
                  -- ...AND its mark has actually reached the horizon (Security,
                  -- scale review): a logged character still owed windows (a
                  -- fold or re-settle failing at the line) is NOT excused.
                  and ps.accrued_to + make_interval(secs => coalesce(v_cfg.flush_seconds, 90)) > hz.horizon_at));
    v_ajudged := coalesce(v_cfg.enabled, false) and v_asent;
    with b as (
      select g as i,
             p_now - make_interval(hours => g + 1) as lo,
             p_now - make_interval(hours => g)     as hi
        from generate_series(0, v_hours - 1) g
    )
    select jsonb_agg(jsonb_build_object(
             'from', b.lo, 'to', b.hi,
             'rostered_fires', (select count(*) from public.hr_tick_cron_log l
                                 where l.at >= b.lo and l.at < b.hi
                                   and l.outcome = 'posted' and l.rostered >= 1),
             'tick_rows',      (select coalesce(sum(coalesce(pl.folded, 1)), 0)::bigint from public.player_ledger pl
                                 where pl.at >= b.lo and pl.at < b.hi
                                   and pl.kind = v_kind and pl.meta->>'src' = 'tick'),
             'shadow_rows',    (select count(*) from public.hr_tick_shadow s
                                 where s.at >= b.lo and s.at < b.hi and s.channel = v_ch))
             order by b.i)
      into v_abuckets
      from b;
    v_astall := v_ajudged
      and not exists (select 1 from jsonb_array_elements(v_abuckets) e
                       where (e->>'rostered_fires')::int < 1
                          or (e->>'tick_rows')::int + (e->>'shadow_rows')::int >= v_min);
    -- ── ★ PER-CHARACTER LAG (2026-10-10, gather widen). The bucket verdict
    --    above is an AGGREGATE floor: with two or more armed characters, one
    --    of them can stop being paid while the others keep the hour above
    --    v_min, and nothing says so. This judges every armed character on its
    --    own: owned, on this channel, unpartied (the roster's own cohort,
    --    minus admission, so a character the tick has stopped admitting is
    --    COUNTED rather than hidden). LAG = p_now - raw accrued_to, which is
    --    where that character's next window starts in armed mode. STUCK =
    --    lag > c_lag AND no tick payment of this channel's ledger kind for it
    --    inside the last c_lag. The second half is what keeps a legitimate
    --    catch-up (after an arm, or after tick downtime, at one flush per
    --    fire) from reading as a stall: a catching-up character is far behind
    --    but MOVING. An online character settles itself (client accrue moves
    --    accrued_to), so its lag stays small and F2b needs no special case
    --    here. c_lag is 10 flush windows at the 90 s flush. A PARKED
    --    character (refused past_horizon for its current absence, journalled
    --    in hr_tick_horizon_log) is paid in full and waiting: never stuck.
    --    NOT FOLDED INTO ok / stalled / armed_stalled: the arm file's S2 reads
    --    those at the arm instant, when every boundary character is far behind
    --    and not yet moving (the same reasoning that kept armed_judged out of
    --    judged). Read lag_stalled (runbook V6).
    --    COST: one pass over the channel's owned rows plus one
    --    player_ledger_user_idx probe each.
    with j as (
      select o.user_id, o.slot,
             greatest(0::numeric, extract(epoch from (p_now - ps.accrued_to))) as lag_s,
             exists (select 1 from public.player_ledger pl
                      where pl.user_id = o.user_id and pl.slot = o.slot
                        and pl.at > p_now - c_lag and pl.at <= p_now
                        and pl.kind = v_kind
                        and pl.meta->>'src' = 'tick') as moving,
             -- PARKED (presence horizon): its tick was refused past_horizon for
             -- its CURRENT absence — paid in full, waiting for its return.
             exists (select 1 from public.hr_tick_horizon_log h
                       join public.hr_return_anchor a
                         on a.user_id = h.user_id and a.slot = h.slot and a.real_return_at = h.anchor_at
                      where h.user_id = o.user_id and h.slot = o.slot
                        -- the mark has REACHED the horizon (within one flush);
                        -- a logged character still owed windows is not parked.
                        and ps.accrued_to + make_interval(secs => coalesce(v_cfg.flush_seconds, 90)) > h.horizon_at) as parked
        from public.hr_tick_ownership o
        join public.player_state ps on ps.user_id = o.user_id and ps.slot = o.slot
       where o.owned
         and o.channel = v_ch
         and ps.active_kind = v_ch
         and not public.hr_partied(o.user_id, o.slot))
    select jsonb_build_object(
             'threshold_s', extract(epoch from c_lag)::int,
             'characters',  count(*),
             'stuck',       count(*) filter (where j.lag_s > extract(epoch from c_lag) and not j.moving and not j.parked),
             'parked',      count(*) filter (where j.parked),
             'worst_s',     coalesce(floor(max(j.lag_s)), 0)::bigint,
             'p50_s',       coalesce(floor(percentile_cont(0.5) within group (order by j.lag_s)), 0)::bigint,
             'p95_s',       coalesce(floor(percentile_cont(0.95) within group (order by j.lag_s)), 0)::bigint,
             'stuck_sample', coalesce((select jsonb_agg(jsonb_build_object(
                                         'user_id', x.user_id, 'slot', x.slot, 'lag_s', floor(x.lag_s)::bigint)
                                         order by x.lag_s desc, x.user_id, x.slot)
                                        from (select * from j j2
                                               where j2.lag_s > extract(epoch from c_lag) and not j2.moving and not j2.parked
                                               order by j2.lag_s desc, j2.user_id, j2.slot
                                               limit 10) x), '[]'::jsonb))
      into v_lag
      from j;
    v_lj := coalesce(v_cfg.enabled, false) and (v_lag->>'characters')::int > 0;
    v_ls := v_lj and (v_lag->>'stuck')::int > 0;
    v_lag := v_lag || jsonb_build_object('judged', v_lj, 'stalled', v_ls);
    v_arm := v_arm || jsonb_build_array(jsonb_build_object(
      'channel', v_ch, 'ledger_kind', v_kind, 'sentinel', v_asent,
      'judged', v_ajudged, 'stalled', v_astall, 'buckets', v_abuckets,
      'lag', v_lag));
    v_any_aj := v_any_aj or v_ajudged;
    v_any_as := v_any_as or v_astall;
    v_any_lj := v_any_lj or v_lj;
    v_any_ls := v_any_ls or v_ls;
  end loop;

  return jsonb_build_object(
    'ok', not (v_stalled or v_any_as),
    'stalled', v_stalled or v_any_as,
    'judged', v_judged,
    'shadow_stalled', v_stalled,
    'armed_judged', v_any_aj,
    'armed_stalled', v_any_as,
    'armed', v_arm,
    'lag_judged', v_any_lj,
    'lag_stalled', v_any_ls,
    'mode', case when not coalesce(v_cfg.enabled, false) then 'off'
                 when cardinality(v_armed) = 0 then 'shadow'
                 when cardinality(v_unarmed) = 0 then 'armed' else 'partial' end,
    'armed_channels', to_jsonb(v_armed),
    'watched_channels', to_jsonb(v_unarmed),
    'sentinel', v_sentinel,
    'hours', v_hours, 'min_rows_per_hour', v_min, 'at', p_now,
    'buckets', v_buckets);
end $function$;
