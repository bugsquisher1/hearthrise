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
--   hr_hunt_roster_sharded: RESTATED WHOLE from 1619's image (§2 pins it). The packing is untouched; the bodies are then numbered by their furthest-behind party. The number
--     is the order pg_net sends them and the copy they ride, so the parties furthest behind reach a fresh worker first (it was the md5 of the party:
--     the same parties sat at the tail of every fire). And a filling fire spreads over at least as many calls as there are copies (1573 packs it
--     into half of hunt_bodies_max), so no copy stands idle while a call to another carries two parties.
--   hr_tick_cron_run: RESTATED WHOLE from 1619's image (§2 pins it), signature and grants kept, as the roster's are. One url a body. Both were already
--     two patches deep (tests/patch-chain-guard.mjs), so the text that runs is the text below.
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

-- ── §2 THE TWO BODIES (RESTATED WHOLE) ───────────────────────────────────
-- Each is the image this file was written over, or this file's own (a second apply lands the same text again).
do $$
declare v_r record; v_md5 text;
begin
  for v_r in select * from (values
    ('public.hr_tick_cron_run()', 'e3c0b17edab981e5c5a2c491777bded0', '44a31a3a8ea10487105a06937054cb5d'),
    ('public.hr_hunt_roster_sharded(text,integer,integer)', '1aefe83c15e5d80f806b16a80913465c', '788089c848482d591083f7f35632ae76')) as t(fn, pre, own) loop
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_r.fn::regprocedure;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.own then
      raise exception '1640 PIN: % is neither the image this was written over (%) nor its own - another file moved it; re-derive', v_r.fn, v_r.pre; end if;
  end loop;
end $$;

CREATE OR REPLACE FUNCTION public.hr_tick_cron_run()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_t0       timestamptz := clock_timestamp();
  v_cfg      public.hr_tick_config%rowtype;
  -- THE FAN-OUT (2026-10-11, world-tick scale S2). One POST per SHARD per
  -- fire, each to its own edge invocation, each under its own lease holder.
  -- Shard 0's holder is byte-identical to the single-POST driver's, so at
  -- shards = 1 every byte this function stamps, posts and logs is unchanged
  -- except the roster rows' dead `state` key (S1 made it NULL) and the
  -- cursor's home (hr_tick_shard_cursor).
  v_shards   int;
  k          int;
  v_holders  text[]  := '{}';
  v_urls     text[]  := '{}';                 -- SAVE-POOLS (1640-tick-save-pools.sql): where each body goes
  v_bodies   text[]  := '{}';
  v_counts   int[]   := '{}';
  v_auths    text[]  := '{}';
  v_holder   text;
  v_batch    jsonb;
  v_nk       int;
  v_n        int := 0;
  v_last_u   uuid;
  v_last_s   int;
  v_last_a   timestamptz;
  v_cur      public.hr_tick_shard_cursor%rowtype;
  v_wrapped  boolean := true;
  v_gateway  text;
  v_apikey   text;
  v_gate     jsonb;
  v_body_sha text;
  v_bucket   bigint;
  v_auth     text;
  -- The BOOLEAN the fire log carries, computed before the note rather than
  -- inside it. d8b's rule is blunt on purpose — no `hr_tick_cron_note(...)`
  -- argument list may name `v_auth` at all — and a rule with an exception for
  -- "but only in a predicate" is a rule that stops being checkable.
  v_have_tok boolean := true;
  v_eff      int := 0;
  -- THE ADMISSION COUNTER (2026-10-06, ruling 1: shadow-chain admission ends
  -- LOUDLY). Owned, on-channel, unpartied characters the roster's admission
  -- predicate dropped, by reason. NULL when nobody was dropped, so a healthy
  -- fire's log row does not grow.
  v_adm      jsonb;
  v_out      text;
  v_ms       int;
  v_posted   int := 0;
  -- HUNT SESSIONS (2026-10-22-hunt-sessions-settle.sql), PACKED BY LOAD
  -- (2026-11-04-hunt-tick-shards.sql): the due OPEN sessions, at most
  -- hr_tick_config.hunt_body_max INSTANCES per body, each body leased under its
  -- own holder and posted as its own edge invocation.
  v_hb       record;
  v_hprefix  text;
  v_nh       int := 0;
  v_nhb      int := 0;
  -- IDLE-CLOCK (2027-04-08-idle-clock.sql): could either half find anything this fire (hr_tick_owed)?
  v_owe_g    boolean;
  v_owe_h    boolean;
begin
  -- ── (1) THE ADVISORY LOCK, TAKEN FIRST. Unchanged: `_xact_` so pg_cron's own
  --        transaction releases it at commit even if this function raises, and
  --        `pg_try_` so a held lock means SKIP THIS FIRE rather than queue. ONE
  --        lock for every shard: the shards are one fire.
  if not pg_try_advisory_xact_lock(hashtext('hr_tick_cron_run')) then
    perform public.hr_tick_cron_note('locked', 0);
    return jsonb_build_object('ok', true, 'outcome', 'locked');
  end if;

  -- ── (1b) BY-ACTIVITY (2027-05-05-players-online-by-activity.sql): THE "N ONLINE" COUNT, ONCE A FIRE, under this fire's lock and
  --         before the kill switch (a switched-off tick still counts). Its own block: a count that fails is a WARNING, never a
  --         fire that stops. The social poll only reads the row it writes.
  begin
    perform public.hr_players_online_refresh();
  exception when others then
    raise warning 'hr_tick_cron_run: the players-online count failed (%): %', sqlstate, sqlerrm;
  end;

  -- ── (2) THE KILL SWITCH, FAILING CLOSED. A missing row is "off".
  select * into v_cfg from public.hr_tick_config where id;
  if not found or not v_cfg.enabled then
    perform public.hr_tick_cron_note('disabled', 0);
    return jsonb_build_object('ok', true, 'outcome', 'disabled');
  end if;
  if v_cfg.edge_url is null or v_cfg.edge_url = '' then
    perform public.hr_tick_cron_note('no_edge_url', 0);
    return jsonb_build_object('ok', false, 'outcome', 'no_edge_url');
  end if;
  -- The CHECK holds shards to 1..16; a NULL (impossible: NOT NULL) reads as 1.
  v_shards := least(greatest(coalesce(v_cfg.shards, 1), 1), 16);

  -- ── (2a) IDLE-CLOCK (2027-04-08-idle-clock.sql): WHAT COULD BE OWED, ASKED ONCE. hr_tick_owed answers two supersets
  --         (a hero either roster below or the admission counter could see; a session the hunt roster could lease). A
  --         half whose answer is no is skipped whole: its statements could only have found nothing. An idle fire runs the
  --         probe and the log row, nothing else.
  select o.gather, o.hunts into v_owe_g, v_owe_h from public.hr_tick_owed(v_cfg.channels, v_cfg.flush_seconds) o;
  if not coalesce(v_owe_g, true) then
    -- No roster: a cursor left mid-pass is cleared as an empty roster clears it below; a clear one is not rewritten.
    update public.hr_tick_shard_cursor set cursor_at = null, cursor_user = null, cursor_slot = null, updated_at = now()
     where cursor_at is not null or cursor_user is not null or cursor_slot is not null;
  else

  -- ── (2b) WHO ADMISSION DROPPED, COUNTED (2026-10-06). Unchanged: once per
  --         fire, over the whole owned cohort (every shard).
  select case when count(*) = 0 then null
              else jsonb_object_agg(x.why, x.n) end
    into v_adm
    from (select ad.why, count(*)::int as n
            from public.hr_tick_ownership o
            join public.player_state ps
              on ps.user_id = o.user_id and ps.slot = o.slot
           cross join lateral (
             select coalesce(o.channel = any (v_cfg.armed_channels), false) as armed) a
           cross join lateral (
             select public.hr_tick_admit(a.armed, ps.accrued_to,
                      case when not a.armed
                           then greatest(ps.accrued_to, coalesce(o.shadow_accrued_to, ps.accrued_to))
                           else ps.accrued_to end) as why) ad
           where o.owned
             and o.channel = ps.active_kind
             and ps.active_kind = any (v_cfg.channels)
             and not public.hr_partied(o.user_id, o.slot)
             and ad.why <> 'admit'
           group by ad.why) x;

  -- ── (3) THE BATCHES, ONE PER SHARD. `hr_shard_of` (a stable hash of user_id
  --        mod shards) partitions the owned cohort, so the shards' rosters are
  --        DISJOINT by construction; the per-shard holder makes a character
  --        leased by one shard unclaimable by another until that lease ends
  --        (the roster's lease predicate), which is what keeps a change of
  --        `shards` from ever handing one character to two invocations.
  --        `r.accrued_to` is the EFFECTIVE watermark (Security M-1).
  for k in 0 .. v_shards - 1 loop
    -- THE HOLDER. Shard 0: the single-POST driver's expression, unchanged.
    -- Shard k > 0: the same prefix cut to 58 so ':s<k>' always fits in 64 and
    -- can never be truncated into shard 0's name. tick.js TICK_HOLDER_SQL is
    -- the same expression; tests/world-tick-scale.mjs H1 drives both.
    v_holder := case when k = 0 then left('cron:' || coalesce(current_database(), 'db'), 64)
                     else left('cron:' || coalesce(current_database(), 'db'), 58) || ':s' || k end;
    select * into v_cur from public.hr_tick_shard_cursor where shard = k;
    if not found then
      v_cur.cursor_at := null; v_cur.cursor_user := null; v_cur.cursor_slot := null;
    end if;
    select jsonb_agg(jsonb_build_object(
             'user_id', r.user_id, 'slot', r.slot, 'shard', r.shard,
             'active_kind', r.active_kind, 'active_id', r.active_id,
             'active_since', r.active_since, 'accrued_to', r.accrued_to,
             'shadow_accrued_to', r.shadow_accrued_to,
             'version', r.version, 'seed', r.seed)
             order by r.accrued_to, r.user_id, r.slot),
           count(*),
           max(r.accrued_to)
      into v_batch, v_nk, v_last_a
      from public.hr_tick_roster(v_cfg.channels, k, v_cfg.batch_limit, v_holder,
                                 v_cfg.lease_ms, v_cur.cursor_at, v_cur.cursor_user,
                                 v_cur.cursor_slot) r;
    v_nk := coalesce(v_nk, 0);

    if v_nk < v_cfg.batch_limit then
      insert into public.hr_tick_shard_cursor (shard, cursor_at, cursor_user, cursor_slot, updated_at)
      values (k, null, null, null, now())
      on conflict (shard) do update set cursor_at = null, cursor_user = null,
             cursor_slot = null, updated_at = now();
    else
      v_wrapped := false;
      select (e->>'user_id')::uuid, (e->>'slot')::int
        into v_last_u, v_last_s
        from jsonb_array_elements(v_batch) e
       order by (e->>'accrued_to')::timestamptz desc, (e->>'user_id')::uuid desc, (e->>'slot')::int desc
       limit 1;
      insert into public.hr_tick_shard_cursor (shard, cursor_at, cursor_user, cursor_slot, updated_at)
      values (k, v_last_a, v_last_u, v_last_s, now())
      on conflict (shard) do update set cursor_at = excluded.cursor_at, cursor_user = excluded.cursor_user,
             cursor_slot = excluded.cursor_slot, updated_at = now();
    end if;

    if v_nk > 0 then
      v_n := v_n + v_nk;
      v_eff := greatest(v_eff,
        v_cfg.cadence_seconds * greatest(1, ceil(v_nk::numeric / greatest(1, v_cfg.batch_limit))::int));
      v_holders := v_holders || v_holder;
      v_urls := v_urls || v_cfg.edge_url;
      v_counts  := v_counts || v_nk;
      -- ── (4a) THE BODY, AS TEXT, BECAUSE THE MAC BINDS THE BYTES.
      --         `net.http_post` stores `convert_to(body::text,'UTF8')` and sends
      --         those bytes verbatim, so hashing this exact text and posting
      --         `v_body_txt::jsonb` hashes what leaves. `shard` is the one new
      --         key: the edge derives its holder from it (a SELECTOR, bound by
      --         the MAC like every byte here; the fence still refuses any
      --         character whose lease is not that holder's).
      v_bodies := v_bodies || (jsonb_build_object('op', 'tick', 'holder', v_holder,
                                   'shard', k,
                                   -- per channel since 2026-10-06; the
                                   -- edge IGNORES this key (tick.js reads
                                   -- the mode off the fence), it is here
                                   -- for the operator reading the queue.
                                   'armed', to_jsonb(v_cfg.armed_channels),
                                   'cadence_ms', v_cfg.cadence_seconds * 1000,
                                   'flush_ms', v_cfg.flush_seconds * 1000,
                                   -- CATCH-UP AND FOLD (2026-10-11, S3/S4):
                                   -- how many flush windows one visit may
                                   -- settle, and how many of them one settle
                                   -- (one ledger row) may carry. GEOMETRY
                                   -- like cadence/flush: clamped again by the
                                   -- edge; the fence decides every payment.
                                   'catchup_windows', v_cfg.catchup_windows,
                                   'fold_windows', v_cfg.fold_windows,
                                   'roster', v_batch)::text);
    end if;
  end loop;
  end if;   -- IDLE-CLOCK: the gather half

  -- The single-POST driver kept its cursor on the config row. Retired there
  -- (hr_tick_shard_cursor is the cursor now); cleared so nobody reads a stale one.
  -- IDLE-CLOCK: only when one is set (it was rewritten, unchanged, on every fire).
  update public.hr_tick_config set cursor_at = null, cursor_user = null,
         cursor_slot = null, updated_at = now()
   where id and (cursor_at is not null or cursor_user is not null or cursor_slot is not null);

  -- ── (3c) THE HUNTS, PACKED BY LOAD (2026-11-04-hunt-tick-shards.sql; was ONE
  --         body under shard 0's holder, 2026-10-22 lane C2). The due open hunt
  --         sessions (hr_hunt_roster_sharded: a pending leave/change or the kill
  --         switch at the next fire, an online character every flush, an away
  --         one every flush x fold) come back PACKED: at most hunt_body_max
  --         INSTANCES a body, every member of an instance in the same body, the
  --         instances ordered by md5(instance id) — a deterministic function of
  --         the fire's due set — and each body's sessions leased to its own
  --         holder `<prefix>:h<k>`. Each body rides its OWN POST (an empty
  --         roster and a `hunts` array), so every gather body above is
  --         byte-identical and N hunt bodies are N concurrent edge invocations:
  --         a fire's wall time is its slowest body's, not the sum. SELECTORS
  --         only: the edge re-reads every session and the character itself, and
  --         hr_hunt_apply_instance decides whether anything may land. `shard`
  --         stays 0 (the edge derives only its gather holder from it, and a hunt
  --         body has no gather roster); `hunt_body` is for the operator.
  v_hprefix := left('cron:' || coalesce(current_database(), 'db'), 58);
  -- IDLE-CLOCK: the packing roster only when a session could be due (hr_tick_owed above).
  if coalesce(v_owe_h, true) then
  for v_hb in
    select r.body,
           jsonb_agg(jsonb_build_object('user_id', r.user_id, 'slot', r.slot, 'session_id', r.session_id)
                     order by r.ord) as sel,
           count(*)::int as n
      from public.hr_hunt_roster_sharded(v_hprefix, v_cfg.hunt_body_max, v_cfg.lease_ms) r
     group by r.body
     order by r.body
  loop
    v_nh  := v_nh + v_hb.n;
    v_nhb := v_nhb + 1;
    v_holders := v_holders || (v_hprefix || ':h' || v_hb.body);
    v_urls := v_urls || (v_cfg.edge_url || case when v_cfg.save_pools > 0 then '-s' || (v_hb.body % v_cfg.save_pools + 1) else '' end);
    v_counts  := v_counts || v_hb.n;
    v_bodies := v_bodies || (jsonb_build_object('op', 'tick', 'holder', v_hprefix || ':h' || v_hb.body,
                                 'shard', 0,
                                 'hunt_body', v_hb.body,
                                 'armed', to_jsonb(v_cfg.armed_channels),
                                 'cadence_ms', v_cfg.cadence_seconds * 1000,
                                 'flush_ms', v_cfg.flush_seconds * 1000,
                                 'catchup_windows', 1,
                                 'fold_windows', 1,
                                 'roster', '[]'::jsonb,
                                 'hunts', v_hb.sel)::text);
  end loop;
  end if;   -- IDLE-CLOCK: the hunt half

  if v_n = 0 and v_nh = 0 then
    perform public.hr_tick_cron_note('empty',
     floor(extract(epoch from (clock_timestamp() - v_t0)) * 1000)::int, 0, null,
     case when v_adm is null then null else jsonb_build_object('admission', v_adm) end);
    return jsonb_build_object('ok', true, 'outcome', 'empty');
  end if;

  -- ── (4) THE GATEWAY KEY (2027-02-21-tick-gateway-apikey.sql). The project's
  --        PUBLISHABLE key, public by design (src/net/supabase-bootstrap.js), on
  --        the `apikey` header: the gateway checks it against the project's keys
  --        and `verify_jwt = true` stays on (tests/edge-jwt-gate.mjs --strict).
  --        Read from Vault only so a project move is a Vault write rather than a
  --        migration. `hr_tick_gateway_key`, the legacy anon JWT on
  --        `Authorization`, is read only while the publishable row is absent: it
  --        is the switch's way back. IT IS NOT THE TICK'S AUTHORISATION and must
  --        never be mistaken for it. hr_tick_gateway_headers owns the choice.
  if to_regclass('vault.decrypted_secrets') is null then
    v_gateway := null;
    v_apikey  := null;
  else
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1'
      into v_apikey using 'hr_tick_gateway_apikey';
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1'
      into v_gateway using 'hr_tick_gateway_key';
  end if;
  v_gate := public.hr_tick_gateway_headers(v_apikey, v_gateway);

  -- T-5.3's bucket, on `now()` (transaction time) exactly as the ruling spells
  -- it. The edge accepts {n-1, n, n+1}, so the ≤90 s window absorbs both the
  -- fire's own duration and any Postgres↔edge skew. One bucket per fire.
  v_bucket := floor(extract(epoch from now()) / 30)::bigint;

  -- ── (4b) THE DERIVATION, PER BODY. pgcrypto absent is `no_hmac` and NOTHING
  --         IS POSTED for any shard: there is no static fallback, by
  --         construction — this function has no code path that can put a
  --         long-lived secret on the wire. Every MAC is derived before any POST,
  --         so a fire either posts every shard's body or none.
  for k in 1 .. cardinality(v_bodies) loop
    v_body_sha := public.hr_tick_body_sha256(v_bodies[k]);
    if v_body_sha is null then
      perform public.hr_tick_cron_note('no_hmac',
       floor(extract(epoch from (clock_timestamp() - v_t0)) * 1000)::int, v_n, v_eff,
       jsonb_build_object('hint', 'pgcrypto is not reachable: create extension if not exists pgcrypto'));
      return jsonb_build_object('ok', false, 'outcome', 'no_hmac', 'rostered', v_n);
    end if;
    v_auth := public.hr_tick_auth_header(v_bucket, v_body_sha);
    v_have_tok := v_have_tok and v_auth is not null;
    v_auths := v_auths || v_auth;
  end loop;

  if not v_have_tok or v_gate is null then
    perform public.hr_tick_cron_note('no_secret',
     floor(extract(epoch from (clock_timestamp() - v_t0)) * 1000)::int, v_n, v_eff,
     -- ⚠ THE HINT DOES NOT NAME THE TICK SECRET, and that is load-bearing
     --   rather than coy: d9 asserts that `hr_tick_cron_run`'s installed body
     --   mentions it NOWHERE, which is what makes "exactly one routine in
     --   public can reach the plaintext" a checkable equality instead of a
     --   claim. §6 of 2026-09-22-world-tick-derived-token.sql carries both names
     --   for the operator.
     jsonb_build_object('hint', 'vault needs the tick token secret (>= 32 chars) and the gateway key'
                                ' — see §6 of 2026-09-22-world-tick-derived-token.sql',
                        'have_tick_token', v_have_tok,
                        'have_gateway_key', v_gate is not null));
    return jsonb_build_object('ok', false, 'outcome', 'no_secret', 'rostered', v_n);
  end if;

  -- ── (5) THE POSTS. Dynamic EXECUTE so this file APPLIES where pg_net is not
  --        installed; the job then reports `pg_net_absent` every fire, which is
  --        a visible, harmless, fixable state rather than a migration that will
  --        not replay. pg_net sends the queued requests CONCURRENTLY after this
  --        transaction commits: N shards are N parallel edge invocations.
  if to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then
    perform public.hr_tick_cron_note('pg_net_absent',
     floor(extract(epoch from (clock_timestamp() - v_t0)) * 1000)::int, v_n, v_eff,
     jsonb_build_object('hint', 'create extension if not exists pg_net'));
    return jsonb_build_object('ok', false, 'outcome', 'pg_net_absent', 'rostered', v_n);
  end if;

  v_out := 'posted';
  for k in 1 .. cardinality(v_bodies) loop
    begin
      execute 'select net.http_post($1, $2, $3, $4, $5)'
        using v_urls[k],
              v_bodies[k]::jsonb,
              '{}'::jsonb,
              -- the GATEWAY's gate...
              v_gate
                 -- ...and the tick's own, DERIVED PER BODY. The Vault secret is
                 -- not here and never was: this value is a mac over (bucket, body hash).
                 || jsonb_build_object('Content-Type', 'application/json',
                                       'X-HR-Tick-Auth', v_auths[k]),
              greatest(1000, v_cfg.cadence_seconds * 1000 - 1000);
      v_posted := v_posted + 1;
    exception when others then
      -- Nothing derived from a secret reaches the log even in an error path.
      -- The shards already queued stay queued (their sub-transactions
      -- committed); the fire is logged `error` with how many went out.
      perform public.hr_tick_cron_note('error',
       floor(extract(epoch from (clock_timestamp() - v_t0)) * 1000)::int, v_n, v_eff,
       jsonb_build_object('sqlstate', sqlstate, 'posted_shards', v_posted));
      return jsonb_build_object('ok', false, 'outcome', 'error', 'sqlstate', sqlstate);
    end;
  end loop;

  -- ⚠ THE MAC IS NOT JOURNALLED EITHER. It is not the secret, but it is a valid
  --   credential for one body for ≤90 s, and `hr_tick_cron_log` exists to be
  --   read by an operator. `bucket` is logged because it is a clock reading and
  --   nothing else. d8 executes the absence of any 64-hex run in `detail`.
  --   `shards` / `rostered_by_shard` appear only when the fire fanned out, so a
  --   one-shard fire's log row is the single-POST driver's, key for key.
  v_ms := floor(extract(epoch from (clock_timestamp() - v_t0)) * 1000)::int;
  perform public.hr_tick_cron_note(v_out, v_ms, v_n, v_eff,
    jsonb_build_object('armed', to_jsonb(v_cfg.armed_channels), 'holder', v_holders[1],
                       'auth', 'v1', 'bucket', v_bucket,
                       'cursor_wrapped', v_wrapped, 'hunts', v_nh, 'hunt_bodies', v_nhb)
    || case when v_shards > 1
            then jsonb_build_object('shards', v_shards, 'rostered_by_shard', to_jsonb(v_counts),
                                    'holders', to_jsonb(v_holders))
            else '{}'::jsonb end
    || case when v_adm is null then '{}'::jsonb else jsonb_build_object('admission', v_adm) end);
  return jsonb_build_object('ok', true, 'outcome', v_out, 'rostered', v_n,
                            'armed', to_jsonb(v_cfg.armed_channels), 'ms', v_ms,
                            'auth', 'v1',
                            'effective_cadence_seconds', v_eff, 'hunts', v_nh, 'hunt_bodies', v_nhb)
    || case when v_shards > 1 then jsonb_build_object('shards', v_shards, 'posts', v_posted)
            else '{}'::jsonb end;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_roster_sharded(p_prefix text, p_body_max integer, p_lease_ms integer DEFAULT 30000)
 RETURNS TABLE(user_id uuid, slot integer, session_id uuid, body integer, ord integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
#variable_conflict use_column
declare
  -- THE FAN-OUT CEILING: hunt bodies a fire — hr_tick_config.hunt_bodies_max (2027-02-03-tick-capacity.sql; was the
  -- literal 16), clamped 1..64 (pg_net batch 200; the 58 + ':h' + two digits holder name).
  c_bodies  int;
  -- TICK-PACK (1004-tick-pack-heroes.sql): the HEROES one body carries, hr_tick_config.hunt_body_heroes, clamped 1..64.
  c_heroes  int;
  -- TICK-SPREAD (1573-tick-spread.sql): the heroes a body carries while calls are free, hr_tick_config.hunt_body_spread, clamped 1..64.
  c_spread  int;
  v_role    text;
  v_per     int;
  v_lease   interval;
  v_prefix  text;
  v_flush   interval;
  v_fold    int;
  v_enabled boolean;
  -- WATCHED-GRACE (1619-hunt-save-every-3-min.sql): the page of a hunt open in a client saves it; the tick takes it one poll later
  v_grace   interval := make_interval(secs => coalesce((select c.watched_grace_s from public.hr_tick_config c where c.id), 16));
begin
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') then
    raise exception 'hr_hunt_roster_sharded: not callable by %', v_role using errcode = '42501';
  end if;
  v_per    := least(greatest(coalesce(p_body_max, 12), 1), 50);
  v_lease  := make_interval(secs => least(greatest(coalesce(p_lease_ms, 30000), 5000), 300000) / 1000.0);
  -- 58 + ':h' + two digits <= 62: a body's holder always fits, never truncates into another's.
  v_prefix := left(coalesce(nullif(p_prefix, ''), 'unnamed'), 58);
  select make_interval(secs => c.flush_seconds), c.fold_windows, c.hunt_bodies_max, c.hunt_body_heroes, c.hunt_body_spread
    into v_flush, v_fold, c_bodies, c_heroes, c_spread
    from public.hr_tick_config c where c.id;
  v_flush := coalesce(v_flush, interval '90 seconds');
  v_fold  := least(greatest(coalesce(v_fold, 1), 1), 8);
  c_bodies := least(greatest(coalesce(c_bodies, 16), 1), 64);
  c_heroes := least(greatest(coalesce(c_heroes, 16), 1), 64);
  c_spread := least(greatest(coalesce(c_spread, 64), 1), 64);
  v_enabled := coalesce((select c.enabled from public.hr_hunt_config c where c.id), false);
  return query
  with due0 as (
    -- hr_hunt_roster's due predicate, byte for byte, except the lease: a live
    -- lease is never re-claimed (§0 of the header, concurrency (b)) — unless it is SPENT
    -- (2027-02-04-tick-span.sql): the session's clock moved past the one it was leased at, so the
    -- settle it was leased for has LANDED and the next slice of a behind hunt is this fire's.
    select h.id, h.instance_id as inst, h.settled_to
      from public.hunt_sessions h
      join public.player_state ps on ps.user_id = h.user_id and ps.slot = h.slot
      left join public.hunt_tick_lease l on l.session_id = h.id
     where h.ended_at is null
       and h.settled_to <= now()                                  -- not walking, not ahead
       and (l.session_id is null or l.lease_until < now()
            or (l.settled_to is not null and h.settled_to > l.settled_to))
       and (h.leave_at is not null or h.change_at is not null or not v_enabled
            or h.settled_to <= now() - (
                 -- SERVER-PERF (2027-01-01-server-perf.sql): WATCHED = OPEN IN A CLIENT, the stamp the rebuilt
                 -- client writes (character_presence; hr_frame_wanted's 75 s window, never the future).
                 case when exists (select 1 from public.character_presence cp
                                    where cp.user_id = h.user_id and cp.slot = h.slot
                                      and cp.seen_at >  now() - interval '75 seconds'
                                      and cp.seen_at <= now() + interval '60 seconds')
                      then v_flush + v_grace else v_flush * v_fold end))
  ), inst as (
    -- TICK-PACK: each due instance, its due heroes, numbered most behind first with the heroes up to and including it.
    select d.inst, count(*)::int as n,
           (row_number() over (order by min(d.settled_to), d.inst))::int as k,
           (sum(count(*)) over (order by min(d.settled_to), d.inst))::int as cum
      from due0 d
     group by d.inst
  ), pick as (
    -- THE INSTANCES THIS FIRE TAKES: the most behind first, as many as the fan-out's bodies hold (TICK-PACK: in instances
    -- AND in heroes; an instance is taken whole or waits for the next fire).
    select i.inst
      from inst i
     where i.k <= v_per * c_bodies
       and i.cum <= c_heroes * c_bodies
  ), due as (
    -- Locked; re-checked open and not ahead under the lock (READ COMMITTED
    -- re-evaluates these on a row another transaction moved).
    select h.id, h.instance_id as inst, h.user_id as uid, h.slot as sl, h.settled_to as st
      from public.hunt_sessions h
     where h.id in (select d.id from due0 d join pick p on p.inst = d.inst)
       and h.ended_at is null
       and h.settled_to <= now()
     for update skip locked
  ), sized as (
    -- TICK-PACK: the packing order (md5 of the instance, a pure function of the due set), each instance's heroes and the
    -- heroes before it.
    select d.inst, count(*)::int as n,
           (dense_rank() over (order by md5(d.inst::text), d.inst))::int as r,
           (sum(count(*)) over (order by md5(d.inst::text), d.inst))::int - count(*)::int as before,
            -- TICK-SPREAD: the heroes a body of THIS fire carries: hunt_body_spread while the fire's heroes then ride at most half
            -- its calls, more as more are due, never past hunt_body_heroes (the fire's ceiling above is unchanged).
            least(c_heroes, greatest(c_spread, ceil(sum(count(*)) over () / greatest(c_bodies / 2, least((select c.save_pools from public.hr_tick_config c where c.id), c_bodies), 1))::int)) as per
      from due d
     group by d.inst
  ), packed as (
    -- THE PACKING: a pure function of the due set. Every member of an instance
    -- shares the instance's body: TICK-PACK, the later of its body by instances (v_per a body) and by heroes (TICK-SPREAD: `per` a
    -- body), so a body closes at whichever comes first. `inst_from`: the instance's clock, the
    -- body's order (most behind first: the edge's engine budget defers the tail, never
    -- the same instance every fire).
    select d.id, d.inst, d.uid, d.sl, d.st,
           min(d.st) over (partition by d.inst) as inst_from,
           greatest((z.r - 1) / v_per, z.before / z.per) as b
      from due d join sized z on z.inst = d.inst
  ), numbered as (
    -- SAVE-POOLS (1640-tick-save-pools.sql): the bodies as packed, numbered by their furthest-behind party. The number is the order they are
    -- sent in and the copy of the engine they ride, so the furthest behind reach a fresh worker first.
    select q.id, q.inst, q.uid, q.sl, q.st, q.inst_from, (dense_rank() over (order by q.body_from, q.b))::int - 1 as b
      from (select p.*, min(p.inst_from) over (partition by p.b) as body_from from packed p) q
  ), leased as (
    insert into public.hunt_tick_lease as t (session_id, holder, lease_until, settled_to)
    select p.id, v_prefix || ':h' || p.b, now() + v_lease, p.st from numbered p
    on conflict (session_id) do update set holder = excluded.holder, lease_until = excluded.lease_until,
                                           settled_to = excluded.settled_to
    returning t.session_id
  )
  select p.uid, p.sl, p.id, p.b,
         (row_number() over (order by p.b, p.inst_from, md5(p.inst::text), p.inst, p.id))::int
    from numbered p join leased x on x.session_id = p.id
   order by 5;
end $function$;

revoke execute on function public.hr_tick_cron_run(), public.hr_hunt_roster_sharded(text, integer, integer) from public;
revoke execute on function public.hr_tick_cron_run(), public.hr_hunt_roster_sharded(text, integer, integer) from anon, authenticated, service_role, hr_engine, hr_tick;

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
