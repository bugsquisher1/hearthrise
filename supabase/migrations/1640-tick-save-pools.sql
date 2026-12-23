-- 1640-tick-save-pools.sql (claude/project-thread-m4q94d, 2026-12-23): THE TICK'S SAVES CAN RIDE SEVERAL COPIES OF THE ENGINE, AND A FIRE
--   NUMBERS ITS CALLS MOST BEHIND FIRST
--
-- STATUS: supabase/migration-notes/1640-tick-save-pools.sql.json. ORDER: this name's sequence. One transaction, no begin/commit; ends with its self-check.
--
-- WHY. The host keeps one live worker a function name and hands it every call until its CPU retires it (1 s soft, 2 s hard, over the worker's life).
--   Live, 2026-12-22 16:23 to 01:05 UTC: of 68 fires that posted two calls, 62 put both in one worker. A party's 90 s save is ~540 ms there, so a
--   fire saves about two parties however many calls it posts, and hunt_bodies_max (54) is never the limit. 506 of the 868 workers also served a
--   player's own page, which waits behind the saves. A second name is a second pool: calls to it never share a worker with the first's.
-- THE CONTRACT.
--   hr_tick_config.save_pools int NOT NULL DEFAULT 0, CHECK 0..64   NEW dial. 0: every body goes to edge_url, as today. N: hunt body b goes to
--     edge_url || '-s' || (b mod N + 1), a copy of the same function; the town's bodies stay on edge_url. Same bytes, same signed headers: the
--     tick's own mac is over (bucket, body), so which copy answers proves nothing and changes nothing.
--     The dial cannot leave 0 while edge_url is anything but the function's bare url (CHECK).
--   hr_hunt_roster_sharded: SPLICED (md5-pinned). The packing is untouched; the bodies are then numbered by their furthest-behind party. The number
--     is the order pg_net sends them and the copy they ride, so the parties furthest behind reach a fresh worker first (it was the md5 of the party:
--     the same parties sat at the tail of every fire). And a filling fire spreads over at least as many calls as there are copies (1573 packs it
--     into half of hunt_bodies_max), so no copy stands idle while a call to another carries two parties.
--   hr_tick_cron_run: SPLICED (md5-pinned). One url a body.
-- CONCURRENCY / IDEMPOTENCY. Leases, holders (':h' + the body's number) and the fence are untouched; hr_hunt_lease_free names the same holder. The
--   new number is a pure function of the due set. A second apply finds this file's own images and leaves them, and leaves a dial an operator moved.
-- WHAT A PLAYER SEES. Nothing new: the engine is cut-invariant, so which copy settles a window never moves its outcome.
-- MONEY SURFACE: none. COST: no statement, row or byte a settle; a call costs the same whichever copy answers it.
-- OFF SWITCH (no deploy): update public.hr_tick_config set save_pools = 0 where id;
-- GUARDS: tests/hunt-tick-shards.mjs (POOLS), this self-check.

do $$
begin
  if to_regprocedure('public.hr_tick_cron_run()') is null or to_regprocedure('public.hr_hunt_roster_sharded(text,integer,integer)') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_tick_config' and column_name = 'watched_grace_s') then
    raise exception '1640 PRECONDITION: the tick, its hunt roster or 1619''s dial is missing'; end if;
end $$;

-- ── §1 THE DIAL ─────────────────────────────────────────────────────────
alter table public.hr_tick_config add column if not exists save_pools int not null default 0 check (save_pools between 0 and 64);
-- the copy's name is appended to edge_url, so the url must end at the function's own name (a query string there would swallow it)
alter table public.hr_tick_config drop constraint if exists hr_tick_config_save_pools_url_ck;
alter table public.hr_tick_config add constraint hr_tick_config_save_pools_url_ck check (save_pools = 0 or edge_url like '%/functions/v1/hr-accrue');
comment on column public.hr_tick_config.save_pools is '1640-tick-save-pools.sql: how many copies of hr-accrue (hr-accrue-s1 up) the tick''s hunt saves are dealt over, a pool of workers each. 0: all to edge_url. Every copy must be live first (tools/deploy-edge.local.mjs).';

-- ── §2 THE SPLICES ──────────────────────────────────────────────────────
-- Each body the image this file was written over, or this file's own (a second apply leaves it alone). Every anchor exactly once.
do $mig$
declare r record; v_src text; v_new text; k int;
begin
  for r in select * from (values
    ('public.hr_tick_cron_run()', 'e3c0b17edab981e5c5a2c491777bded0', array[
      E'  v_holders  text[]  := ''{}'';',
      E'      v_holders := v_holders || v_holder;\n',
      E'    v_holders := v_holders || (v_hprefix || '':h'' || v_hb.body);\n',
      E'        using v_cfg.edge_url,\n'], array[
      E'  v_holders  text[]  := ''{}'';\n  v_urls     text[]  := ''{}'';                 -- SAVE-POOLS (1640-tick-save-pools.sql): where each body goes',
      E'      v_holders := v_holders || v_holder;\n      v_urls := v_urls || v_cfg.edge_url;\n',
      E'    v_holders := v_holders || (v_hprefix || '':h'' || v_hb.body);\n    v_urls := v_urls || (v_cfg.edge_url || case when v_cfg.save_pools > 0 then ''-s'' || (v_hb.body % v_cfg.save_pools + 1) else '''' end);\n',
      E'        using v_urls[k],\n']),
    ('public.hr_hunt_roster_sharded(text,integer,integer)', '1aefe83c15e5d80f806b16a80913465c', array[
      'ceil(sum(count(*)) over () / greatest(c_bodies / 2, 1))::int',
      E'  ), leased as (\n',
      'select p.id, v_prefix || '':h'' || p.b, now() + v_lease, p.st from packed p',
      E'    from packed p join leased x on x.session_id = p.id\n'], array[
      'ceil(sum(count(*)) over () / greatest(c_bodies / 2, least((select c.save_pools from public.hr_tick_config c where c.id), c_bodies), 1))::int',
      E'  ), numbered as (\n    -- SAVE-POOLS (1640-tick-save-pools.sql): the bodies as packed, numbered by their furthest-behind party. The number is the order they are\n'
        || E'    -- sent in and the copy of the engine they ride, so the furthest behind reach a fresh worker first.\n'
        || E'    select q.id, q.inst, q.uid, q.sl, q.st, q.inst_from, (dense_rank() over (order by q.body_from, q.b))::int - 1 as b\n'
        || E'      from (select p.*, min(p.inst_from) over (partition by p.b) as body_from from packed p) q\n  ), leased as (\n',
      'select p.id, v_prefix || '':h'' || p.b, now() + v_lease, p.st from numbered p',
      E'    from numbered p join leased x on x.session_id = p.id\n'])) as t(sig, pre, was, now_) loop
    select prosrc into v_src from pg_proc where oid = r.sig::regprocedure;
    continue when position('1640-tick-save-pools.sql' in v_src) > 0;
    if md5(v_src) is distinct from r.pre then
      raise exception '1640 PIN: % is neither the image this was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
    v_new := v_src;
    for k in 1 .. cardinality(r.was) loop
      if length(v_new) - length(replace(v_new, r.was[k], '')) <> length(r.was[k]) then raise exception '1640 SPLICE: % does not hold anchor % exactly once', r.sig, k; end if;
      v_new := replace(v_new, r.was[k], r.now_[k]);
    end loop;
    execute replace(pg_get_functiondef(r.sig::regprocedure), v_src, v_new);
  end loop;
end $mig$;

-- ── §3 SELF-CHECK ───────────────────────────────────────────────────────
do $$
declare v_run text := (select prosrc from pg_proc where oid = 'public.hr_tick_cron_run()'::regprocedure);
  v_ros text := (select prosrc from pg_proc where oid = 'public.hr_hunt_roster_sharded(text,integer,integer)'::regprocedure); f text;
begin
  if position('using v_urls[k],' in v_run) = 0 or position('using v_cfg.edge_url,' in v_run) > 0 or position('v_hb.body % v_cfg.save_pools + 1' in v_run) = 0 then
    raise exception '1640 §3: the tick does not send each body to its own url'; end if;
  if position('least((select c.save_pools from public.hr_tick_config c where c.id), c_bodies)' in v_ros) = 0 or position('from numbered p join leased x' in v_ros) = 0 or position('order by q.body_from, q.b' in v_ros) = 0 then
    raise exception '1640 §3: the roster does not number its bodies most behind first'; end if;
  foreach f in array array['public.hr_tick_cron_run()', 'public.hr_hunt_roster_sharded(text,integer,integer)'] loop
    if has_function_privilege('anon', f, 'execute') or has_function_privilege('authenticated', f, 'execute') or has_function_privilege('service_role', f, 'execute') then
      raise exception '1640 §3: % is executable by a client role', f; end if;
  end loop;
  begin
    update public.hr_tick_config set save_pools = 65 where id;
    raise exception '1640 §3: the dial took 65 pools';
  exception when check_violation then null; end;
  begin
    update public.hr_tick_config set save_pools = 1, edge_url = 'https://nezapsylztqbbwuwembx.supabase.co/functions/v1/hr-accrue?forceFunctionRegion=us-west-2' where id;
    raise exception '1640 §3: the dial left 0 with a url a copy''s name cannot follow';
  exception when check_violation then null; end;
  raise notice '1640 tick-save-pools: hunt saves ride % copies of the engine (0: the one the pages use)', (select save_pools from public.hr_tick_config where id);
end $$;
