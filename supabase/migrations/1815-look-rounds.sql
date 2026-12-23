-- 1815-look-rounds.sql (claude/project-thread-m4q94d, 2026-12-23): THE SAVE ROUNDS RUN AN OPEN HUNT'S LOOK-AHEAD, SO A PAGE'S OWN ENGINE ONLY ANSWERS
--
-- STATUS: supabase/migration-notes/1815-look-rounds.sql.json. ORDER: this name's sequence, after 1618, 1619 and 1700. One transaction, no begin/commit;
--   ends with its self-check. EDGE: hr-accrue first or after, either is safe (the dial lands off; an engine older than this file saves the hunt instead).
--
-- WHY. A hunt open in a page is simulated once between two saves (1618), and the page's own ask ran it: about 80% of the CPU of the copy the pages use
--   (traced 2026-12-23). Asks arrive one by one, so a worker there gets one or two fights into its life where a round of saves packs two to four, and
--   every other ask in that worker waits for them. A round now runs an open hunt's look-ahead beside the saves, and the page reads it: its copy only
--   answers. 90 open pages at live's speed, one copy for saves and one for pages: views stood still 20% of the time before, 4% with S-262, never with
--   this, and the middle answer took 0.05 s where it took 0.6.
-- THE CONTRACT.
--   hr_tick_config.look_rounds boolean NOT NULL DEFAULT false   NEW dial. Counts only while rounds are on (save_every_s > 0, 1700). Off: a page is told
--     what it was.
--   hunt_look.wanted boolean NOT NULL DEFAULT false   NEW. A row with it set holds no look-ahead: it asks a round for one. Set by the page's own ask, in two
--     places: the save it just landed (so the next stretch is ready before the page's next ask) and an ask that found none. A mark older than 2 minutes
--     asks for nothing: the page is gone, or its hunt was saved since.
--   hr_hunt_look: SPLICED (md5-pinned). With the dial on, a page that finds no look-ahead is answered `wait` with its hunt's last save (id, secret, world
--     and clocks), and the engine tells it to play on from there (hunt-settle.js savedCheck: no run). FOR THREE ASKS: a mark no round has served in 44 s
--     (rounds come every 2) is taken down and that ask runs the hunt itself, as before. Never while a Leave or a change is pending, never inside the 15 s
--     floor, never past 10 s after the tick's own turn (flush + watched grace).
--     p_bucket '~tick' is a round's own ask: no rate counter, no watched mark, never a check or a save, only the read with what proves it, or `held` when
--     a look-ahead already stands.
--   hr_hunt_look_put: SPLICED (md5-pinned). A stored look-ahead takes the mark down.
--   hr_hunt_roster_sharded: SPLICED (md5-pinned). A marked hunt is due, leased and packed like any other, and takes its place in the queue as a hunt
--     whose save came due a poll before the mark: its page is on screen, and a closed hunt saved some seconds later shows nobody anything. The order is
--     by age, so neither a save nor a look-ahead is ever starved.
--   hr_tick_cron_run: SPLICED (md5-pinned). A marked hunt makes a round, and its selectors carry `look: true`.
-- CONCURRENCY / IDEMPOTENCY. A look-ahead writes no hunt: it is the row 1618 already keeps, used only when every input is proved unchanged. A round and a
--   page's save at once: the store lands on a hunt that moved on, is never used, and the page's next ask marks it again.
-- WHAT A PLAYER SEES. The view plays on as it does between any two checks, and it knows a death or the end of the stamina by itself. A Level, a full bag
--   or a rare find is told at the very ask it is told at today once a round has looked ahead; in a stretch no round has looked at yet, at the first ask after
--   one has (a hunt just opened, a hero changed, more hunts than the copies carry), and at the fourth ask, some 48 s, when no round comes at all.
--   MONEY SURFACE: none new (what a save pays is 1618's proof, untouched).
-- OFF SWITCH (no deploy): update public.hr_tick_config set look_rounds = false where id;   hr_tick_rounds(0, 0) stops it too.
-- GUARDS: tests/hunt-look.mjs (LOOKED), tests/hunt-tick-shards.mjs (LOOKS), this self-check.

do $$
begin
  if to_regprocedure('public.hr_tick_rounds(integer,integer)') is null or to_regclass('public.hunt_look') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_tick_config' and column_name = 'watched_grace_s') then
    raise exception '1815 PRECONDITION: 1618, 1619 and 1700 first'; end if;
end $$;

-- ── §1 THE DIAL AND THE MARK ────────────────────────────────────────────
alter table public.hr_tick_config add column if not exists look_rounds boolean not null default false;
comment on column public.hr_tick_config.look_rounds is '1815-look-rounds.sql: the save rounds also run an open hunt''s look-ahead, so its page''s ask runs no engine. Counts only while save_every_s > 0.';
alter table public.hunt_look add column if not exists wanted boolean not null default false;
comment on column public.hunt_look.wanted is '1815-look-rounds.sql: this row holds no look-ahead, it asks a save round for one.';
create index if not exists hunt_look_wanted on public.hunt_look (at) where wanted;

-- ── §2 THE SPLICES ──────────────────────────────────────────────────────
-- Each function's image this file was written over, or this file's own (a second apply leaves it alone). Every anchor exactly once.
do $mig$
declare v_f record; v_r record; v_def text;
begin
  for v_f in select * from (values
      ('public.hr_hunt_look(uuid,integer,text,bigint)', '86df5ce41231dc58afcbc0144ab9639a'),
      ('public.hr_hunt_look_put(uuid,bigint,text,text,bigint,jsonb,jsonb,text)', '6f23ad13fb94a02d3e7b48a99578a6c6'),
      ('public.hr_hunt_roster_sharded(text,integer,integer)', '788089c848482d591083f7f35632ae76'),
      ('public.hr_tick_cron_run()', '2a9ae6a056d2e142dbc36e187f63393f')) as t(fn, pin) loop
    v_def := pg_get_functiondef(v_f.fn::regprocedure);
    if position('1815-look-rounds.sql' in v_def) > 0 then continue; end if;
    if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_f.fn::regprocedure) is distinct from v_f.pin then
      raise exception '1815 PIN: % is neither the image this was written over nor its own - another file moved it; re-derive', v_f.fn; end if;
    for v_r in select * from (values
      -- the ask
      ('public.hr_hunt_look(uuid,integer,text,bigint)', 1, $a$  v_base  jsonb;
begin$a$,
        $b$  v_base  jsonb;
  -- LOOK-ROUNDS (1815-look-rounds.sql): a save round's own ask; whether the rounds run the look-aheads; and how old a save a page may play on from
  v_tick   boolean := coalesce(p_bucket = '~tick', false);
  v_rounds boolean := false;
  v_upto   bigint;
  v_mark   boolean;
begin$b$),
      ('public.hr_hunt_look(uuid,integer,text,bigint)', 2, $a$  if p_bucket is not null and public.hr_rate_gate($a$,
        $b$  if p_bucket is not null and not v_tick and public.hr_rate_gate($b$),
      ('public.hr_hunt_look(uuid,integer,text,bigint)', 3, $a$ and l.sig = v_sig;
  if v_l.instance_id is not null and$a$,
        $b$ and l.sig = v_sig;
  select c.look_rounds and c.save_every_s > 0, (c.flush_seconds + c.watched_grace_s + 10) * 1000 into v_rounds, v_upto from public.hr_tick_config c where c.id;
  v_rounds := coalesce(v_rounds, false);
  if v_tick and v_l.instance_id is not null then return v_base || jsonb_build_object('look', 'held'); end if;
  if v_l.instance_id is not null and$b$),
      ('public.hr_hunt_look(uuid,integer,text,bigint)', 4, $a$    v_l := null;
  end if;$a$,
        $b$    v_l := null;
  end if;
  -- LOOK-ROUNDS: nothing stands for this stretch. A round is asked for it, and the page plays on from the last save meanwhile. A mark that has stood 44 s
  -- (three asks) comes down, and this ask runs the hunt itself below: the rounds are stopped, or have more hunts than their copies carry.
  if v_rounds and not v_tick and v_l.instance_id is null
     and v_now - ceil(extract(epoch from v_i.settled_to) * 1000)::bigint between c_floor and v_upto - 1
     and coalesce((select c.enabled from public.hr_hunt_config c where c.id), false)
     and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_i.id and h.ended_at is null and (h.leave_at is not null or h.change_at is not null)) then
    insert into public.hunt_look as l (instance_id, world_swing, sig, digest, quiet_ms, light, proposal, answer, wanted, at)
      values (v_i.id, v_i.world_swing, '', '', 0, '{}', '{}', '', true, to_timestamp(v_now / 1000.0))
    on conflict (instance_id) do update set world_swing = excluded.world_swing, sig = '', digest = '', quiet_ms = 0, light = '{}', proposal = '{}', answer = '',
        wanted = not (l.wanted and l.world_swing = excluded.world_swing), at = excluded.at
      where l.world_swing <> excluded.world_swing or (not l.wanted and l.sig <> v_sig) or (l.wanted and l.at < excluded.at - interval '44 seconds')
    returning l.wanted into v_mark;
    if v_mark is distinct from false then   -- null: its turn has not come yet
      select ps.version into v_ver from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
      perform public.hr_hunt_watch_note(p_user, p_slot);
      return v_base || jsonb_build_object('look', 'wait', 'version', v_ver, 'inst', jsonb_build_object('id', v_i.id, 'world', v_i.world, 'world_swing', v_i.world_swing,
        'settled_to_ms', ceil(extract(epoch from v_i.settled_to) * 1000)::bigint, 'next_swing_at_ms', ceil(extract(epoch from v_i.next_swing_at) * 1000)::bigint,
        'secret', public.hr_seed(null, 0, 'hunt:' || v_i.id::text)::text));
    end if;
  end if;$b$),
      ('public.hr_hunt_look(uuid,integer,text,bigint)', 5, $a$    if v_res is not null then$a$,
        $b$    if v_res is not null then
      if v_rounds then   -- LOOK-ROUNDS: the next stretch, asked for now so it stands before this page's next ask
        insert into public.hunt_look (instance_id, world_swing, sig, digest, quiet_ms, light, proposal, answer, wanted, at)
          select i.id, i.world_swing, '', '', 0, '{}', '{}', '', true, to_timestamp(v_now / 1000.0) from public.hunt_instances i where i.id = v_i.id on conflict (instance_id) do nothing;
      end if;$b$),
      ('public.hr_hunt_look(uuid,integer,text,bigint)', 6, $a$  perform public.hr_hunt_watch_note(p_user, p_slot);
  return v_base || jsonb_build_object('look', 'read'$a$,
        $b$  if not v_tick then perform public.hr_hunt_watch_note(p_user, p_slot); end if;
  return v_base || jsonb_build_object('look', 'read'$b$),
      -- the store
      ('public.hr_hunt_look_put(uuid,bigint,text,text,bigint,jsonb,jsonb,text)', 1, $a$answer = excluded.answer, at = excluded.at;$a$,
        $b$answer = excluded.answer, at = excluded.at, wanted = false;   -- LOOK-ROUNDS (1815-look-rounds.sql): the mark comes down$b$),
      -- the roster
      ('public.hr_hunt_roster_sharded(text,integer,integer)', 1, $a$  return query
  with due0 as ($a$,
        $b$  return query
  with want as materialized (
    -- LOOK-ROUNDS (1815-look-rounds.sql): the hunts whose open page asked a round for a look-ahead, each with the clock it queues
    -- by: a hunt whose save came due a poll before the mark
    select k.instance_id as inst, k.at - (v_flush * v_fold + v_grace) as clock
      from public.hunt_look k
     where k.wanted and k.at > now() - interval '2 minutes'
       and exists (select 1 from public.hr_tick_config c where c.id and c.look_rounds and c.save_every_s > 0)
  ), due0 as ($b$),
      ('public.hr_hunt_roster_sharded(text,integer,integer)', 2, $a$    select h.id, h.instance_id as inst, h.settled_to
      from public.hunt_sessions h
$a$,
        $b$    select h.id, h.instance_id as inst, least(h.settled_to, (select w.clock from want w where w.inst = h.instance_id)) as settled_to
      from public.hunt_sessions h
$b$),
      ('public.hr_hunt_roster_sharded(text,integer,integer)', 3, $a$h.change_at is not null or not v_enabled
$a$,
        $b$h.change_at is not null or not v_enabled or exists (select 1 from want w where w.inst = h.instance_id)
$b$),
      ('public.hr_hunt_roster_sharded(text,integer,integer)', 4, $a$           min(d.st) over (partition by d.inst) as inst_from,
$a$,
        $b$           least(min(d.st) over (partition by d.inst), (select w.clock from want w where w.inst = d.inst)) as inst_from,
$b$),
      -- the fire
      ('public.hr_tick_cron_run()', 1, $a$  v_every := coalesce(v_every, 0); v_round := coalesce(v_round, false);$a$,
        $b$  v_every := coalesce(v_every, 0); v_round := coalesce(v_round, false);
  -- LOOK-ROUNDS (1815-look-rounds.sql): an open hunt's page asked for a look-ahead, so this fire has hunts to post
  v_looks := coalesce((select c.look_rounds and c.save_every_s > 0 from public.hr_tick_config c where c.id), false)
             and exists (select 1 from public.hunt_look k where k.wanted and k.at > now() - interval '2 minutes');$b$),
      ('public.hr_tick_cron_run()', 2, $a$  v_busy     boolean := false;$a$,
        $b$  v_looks    boolean := false;                -- LOOK-ROUNDS (1815-look-rounds.sql)
  v_busy     boolean := false;$b$),
      ('public.hr_tick_cron_run()', 3, $a$  if coalesce(v_owe_h, true) and not v_busy then$a$,
        $b$  v_owe_h := coalesce(v_owe_h, true) or v_looks;
  if coalesce(v_owe_h, true) and not v_busy then$b$),   -- the line itself as 1700's self-check reads it (a second apply)
      ('public.hr_tick_cron_run()', 4, $a$'session_id', r.session_id)
                     order by r.ord) as sel,$a$,
        $b$'session_id', r.session_id)
                     || case when v_looks and exists (select 1 from public.hunt_sessions s join public.hunt_look k on k.instance_id = s.instance_id and k.wanted
                                                       where s.id = r.session_id) then '{"look": true}'::jsonb else '{}'::jsonb end
                     order by r.ord) as sel,$b$)) as t(fn, n, find, repl) where t.fn = v_f.fn order by n loop
      if length(v_def) - length(replace(v_def, replace(v_r.find, chr(13), ''), '')) <> length(replace(v_r.find, chr(13), '')) then
        raise exception '1815 SPLICE: % does not hold anchor % exactly once', v_f.fn, v_r.n; end if;
      v_def := replace(v_def, replace(v_r.find, chr(13), ''), replace(v_r.repl, chr(13), ''));
    end loop;
    execute v_def;
  end loop;
end $mig$;

-- ── §3 SELF-CHECK ───────────────────────────────────────────────────────
do $$
declare v_fn text; v_role text; v_look text := (select prosrc from pg_proc where oid = 'public.hr_hunt_look(uuid,integer,text,bigint)'::regprocedure);
begin
  foreach v_fn in array array['public.hr_hunt_look(uuid,integer,text,bigint)', 'public.hr_hunt_look_put(uuid,bigint,text,text,bigint,jsonb,jsonb,text)',
                              'public.hr_hunt_roster_sharded(text,integer,integer)', 'public.hr_tick_cron_run()'] loop
    if position('1815-look-rounds.sql' in pg_get_functiondef(v_fn::regprocedure)) = 0 then raise exception '1815 §3: % was not spliced', v_fn; end if;
    for v_role in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_tick') loop
      if has_function_privilege(v_role, v_fn, 'execute') then raise exception '1815 §3: % is executable by %', v_fn, v_role; end if; end loop;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') and has_table_privilege('hr_engine', 'public.hunt_look', 'select') then
    raise exception '1815 §3: the engine reads hunt_look itself'; end if;
  -- a wait answers before the hunt is read, and never reaches the save
  if not (position('''look'', ''wait''' in v_look) between 1 and position('hr_hunt_instance_read' in v_look)) or position('if v_tick and v_l.instance_id is not null then return' in v_look) = 0 then
    raise exception '1815 §3: a page still waits for a whole read, or a round could land a save'; end if;
  if (select c.look_rounds and c.save_every_s = 0 from public.hr_tick_config c where c.id) then
    raise notice '1815: look_rounds is on and rounds are off: nothing changes until hr_tick_rounds turns them on'; end if;
  raise notice '1815 look-rounds: %', case when (select c.look_rounds from public.hr_tick_config c where c.id) then 'the save rounds run open hunts'' look-aheads' else 'off, as it lands' end;
end $$;
