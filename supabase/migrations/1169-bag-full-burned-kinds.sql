-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1169-bag-full-burned-kinds.sql — A FULL BAG IS COUNTED WITH THE FIRE LIT: the bag_full proof counts the kinds this window's
--   walk burned, and "the fire was lit" proves nothing (lane/sec-followups, backend architect, 2026-12-06; Security review 2026-12-06 SIG-FLAME
--   S-75 R-1, finding F-1, probe SF-1).
--
-- STATUS: supabase/migration-notes/1169-bag-full-burned-kinds.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1096-no-kills.sql (the body's restatement), 1117-boss-room-risk.sql (its
--   one splice, whose post image §0 pins) and 1159-flame-spares-cover.sql (hr_flame_settle's image, which sets hr.flame_burned). Applied as ONE
--   transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE HOLE (Security SF-1, ACCEPTED for 1160's apply, this file closes it) ──
-- 1096's bag_full arm answered `exists hunt_flame` before it counted. Lit (1160), every hunt has that row from its first instant
--   (hr_flame_session_freeze on the session insert; hr_flame_settle for a hunt that began dark), so the count never ran: a forged `bag_full`
--   end with 4 of 100 kinds in the bag, stoke Off, was taken and ended the hunt. tests/hunt-sessions-settle.mjs BAG-CAP proved the count only
--   with the fire dark.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_hunt_settle_session(p_user, p_slot, p_session, p_delta)   SPLICED (marker BAG-FULL-BURNED), its bag_full arm only: the escape
--   `exists (select 1 from public.hunt_flame ...) or` is gone, and the count's union gains every kind this window's walk burned for THIS
--   session: the GUC hr.flame_burned ({ session: { item: units } }), set by hr_flame_settle in the same transaction before
--   hr_hunt_apply_member lands the member net of it (1074, 1159), keyed by the session so another settle's value never matches, read only
--   while `inner_flame` is lit (dark nothing burns and the walk never runs). The engine counts gross Remains as bag kinds (src/core/member.js
--   THE BAG'S ROOM: a claimed pickup takes its space as every pickup does), and the walk takes them off the delta, so the count is exactly the
--   engine's: the bag after the window's net loot and its cover sale, the hunt-bag lines that come home, the kinds sold to cover, the kinds
--   the fire took. Every other line verbatim.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The proof runs inside the settle's own locks (hr_hunt_lock), as before; the GUC is transaction-local (set_config(.., true)) and reset by
--   hr_flame_settle at its start. The splice is anchored (exactly once, else it raises); a second apply finds the marker and changes nothing,
--   and §0 accepts the pre or the post image (tests/schema-drift.mjs: byte-identical).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Narrower: a forged `bag_full` end on a lit hunt is refused end_not_proven unless the bag (as the engine counts it) is full. No client value
--   reaches the GUC (the walk derives it from claims hr_flame_settle re-proves against the member's own delta). No grant, column or verb.
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- No row, no table. A settle that proposes bag_full (once a hunt, at its end) reads one flag and one GUC more; the hunt_flame probe is gone.
--   Every other settle runs no new statement.
--
-- EDGE: none (the engine already counts gross Remains). REVERSIBLE: restate the arm from §0's pre image (1117's post).
-- WIPE: nothing new to wipe.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
-- The body is the image this file splices (the replayed chain's after 1117-boss-room-risk.sql) or this file's own (a second apply): md5 of
-- prosrc with carriage returns removed.
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_flame_settle(uuid,text,jsonb)') is null
     or position('perform set_config(''hr.flame_burned'', v_out::text, true);' in (select prosrc from pg_proc where oid = 'public.hr_flame_settle(uuid,text,jsonb)'::regprocedure)) = 0
     or position('perform set_config(''hr.flame_burned'', '''', true);' in (select prosrc from pg_proc where oid = 'public.hr_flame_settle(uuid,text,jsonb)'::regprocedure)) = 0 then
    raise exception 'PRECONDITION: hr_flame_settle no longer resets and sets hr.flame_burned (1074, 1159): the burned kinds this proof reads are another shape'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)');
  if v_md5 is null then raise exception 'PIN: hr_hunt_settle_session is missing'; end if;
  if v_md5 is distinct from '7eaaba18533cd22d4d807a454a1ad37c' and v_md5 is distinct from '9c49d57e7a19251a90c458cd7159af94' then
    raise exception 'PIN: hr_hunt_settle_session is neither the image this file splices (7eaaba18, 1117''s post) nor its own (9c49d57e7a19251a90c458cd7159af94): md5 % - another file moved it; re-derive', v_md5;
  end if;
end $mig$;

-- ── §1 THE SPLICE (marker BAG-FULL-BURNED) ───────────────────────────────────
do $mig$
declare v_def text; v_old text; v_new text; v_n int;
begin
  v_def := replace(pg_get_functiondef('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure), chr(13), '');
  if strpos(v_def, 'BAG-FULL-BURNED') = 0 then
    v_old := $a$      -- drop that filled the bag freed a space the engine had counted). A lit Inner Flame (hunt_flame) burns Remains off the delta the
      -- engine counted, so there it is provable only as "the fire was lit". It can only stop value, never mint it.
      when 'bag_full' then exists (select 1 from public.hunt_flame f where f.session_id = p_session)
                           or (select count(*) from (
                                 select i.item_id from public.player_inventory i where i.user_id = p_user and i.slot = p_slot
                                 union
                                 select b.item_id from public.hunt_bag b where b.session_id = p_session and b.qty_left > 0
                                 union
                                 select c.key from public.hunt_session_tally t
                                  cross join lateral jsonb_each(case when jsonb_typeof(t.covered) = 'object' then t.covered else '{}'::jsonb end) c
                                  where t.session_id = p_session) k)
$a$;
    v_new := $a$      -- drop that filled the bag freed a space the engine had counted). BAG-FULL-BURNED (1169-bag-full-burned-kinds.sql; Security
      -- 2026-12-06 S-75 R-1): and, lit, every kind this window's walk burned for this session (hr.flame_burned, set by hr_flame_settle in this
      -- transaction before the member landed, keyed by the session): the engine counted it as it counts every pickup, and the walk took it
      -- off the delta. "The fire was lit" proves nothing. It can only stop value, never mint it.
      when 'bag_full' then (select count(*) from (
                                 select i.item_id from public.player_inventory i where i.user_id = p_user and i.slot = p_slot
                                 union
                                 select b.item_id from public.hunt_bag b where b.session_id = p_session and b.qty_left > 0
                                 union
                                 select c.key from public.hunt_session_tally t
                                  cross join lateral jsonb_each(case when jsonb_typeof(t.covered) = 'object' then t.covered else '{}'::jsonb end) c
                                  where t.session_id = p_session
                                 union
                                 select x.key from jsonb_each(case when public.hr_flag_on('inner_flame')
                                                                    and jsonb_typeof(nullif(current_setting('hr.flame_burned', true), '')::jsonb -> p_session::text) = 'object'
                                                                   then nullif(current_setting('hr.flame_burned', true), '')::jsonb -> p_session::text
                                                                   else '{}'::jsonb end) x
                                  where case when jsonb_typeof(x.value) = 'number' then (x.value #>> '{}')::numeric else 0 end > 0) k)
$a$;
    v_n := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
    if v_n <> 1 then raise exception 'hr_hunt_settle_session: BAG-FULL-BURNED anchor matched % times (need 1): the body moved; re-derive', v_n; end if;
    execute replace(v_def, v_old, v_new);
  end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the body is this file's post image; the escape is gone and the burned term is in;
-- (b) THE PROOF, through the real settle (lit): a hero whose bag holds cap - 1 kinds, none of them Bone Chips, proposes `bag_full` with the
--     walk having burned Bone Chips for its session (hr.flame_burned as hr_flame_settle leaves it): proven; the SAME end with nothing burned
--     (CONTROL: the old escape's case, a lit hunt with a hunt_flame row) is end_not_proven; and a burned value keyed by ANOTHER session
--     proves nothing;
-- (c) no probe row leaked; no client role reaches the body.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000000001169';
  v jsonb; v_s uuid; v_cap int; v_to timestamptz := now(); v_hunt text; v_flag boolean; v_err text; v_ok boolean;
  v_end jsonb;
begin
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure)
     is distinct from '9c49d57e7a19251a90c458cd7159af94' then
    raise exception '1169 §4(a): hr_hunt_settle_session is not this file''s post image (md5 %)',
      (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure); end if;
  if position('exists (select 1 from public.hunt_flame f where f.session_id = p_session)' in
              (select prosrc from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure)) > 0 then
    raise exception '1169 §4(a): the bag_full arm still answers "the fire was lit"'; end if;
  select f.enabled into v_flag from public.hr_flags f where f.key = 'inner_flame';
  select h.hunt_id into v_hunt from public.hr_hunts h order by h.hunt_id limit 1;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '1169 §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception '1169 §4-harness: hr_create_character refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    update public.hr_flags set enabled = true where key = 'inner_flame';
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u and slot = 0;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
      values (c_u, 0, v_hunt, v_to - interval '10 minutes', v_to - interval '10 minutes', v_to - interval '2 minutes', v_to) returning id into v_s;
    if not exists (select 1 from public.hunt_flame where session_id = v_s) then
      raise exception '1169 §4-harness: the lit hunt froze no fire (the escape''s case is not the one probed)'; end if;
    -- the bag: cap - 1 kinds, no Bone Chips, no hunt-bag line, nothing covered
    select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = c_u and ps.slot = 0;
    delete from public.player_inventory where user_id = c_u and slot = 0;
    insert into public.player_inventory (user_id, slot, item_id, qty)
      select c_u, 0, i.item_id, 1 from public.hr_items i where i.item_id <> 'bone_chips' order by i.item_id limit (v_cap - 1);
    if (select count(*) from public.player_inventory where user_id = c_u and slot = 0) <> v_cap - 1 then
      raise exception '1169 §4-harness: the bag holds % kinds, want %', (select count(*) from public.player_inventory where user_id = c_u and slot = 0), v_cap - 1; end if;
    v_end := jsonb_build_object('swing_from', 0, 'swing_to', 1, 'to', v_to, 'next_swing_at', v_to,
                                'ended', jsonb_build_object('reason', 'bag_full', 'at', v_to));
    -- (b) CONTROL: lit, nothing burned: the old escape took this; now it is counted, cap - 1 < cap
    perform set_config('hr.flame_burned', '', true);
    v_err := null;
    begin
      perform public.hr_hunt_settle_session(c_u, 0, v_s, v_end);
    exception when others then v_err := sqlerrm;
    end;
    if v_err is null or position('end_not_proven' in v_err) = 0 then
      raise exception '1169 §4(b): a lit bag_full end with % of % kinds and nothing burned answered %', v_cap - 1, v_cap, coalesce(v_err, 'ok'); end if;
    -- (b) a burned value keyed by another session proves nothing
    perform set_config('hr.flame_burned', jsonb_build_object(gen_random_uuid()::text, jsonb_build_object('bone_chips', 3))::text, true);
    v_err := null;
    begin
      perform public.hr_hunt_settle_session(c_u, 0, v_s, v_end);
    exception when others then v_err := sqlerrm;
    end;
    if v_err is null or position('end_not_proven' in v_err) = 0 then
      raise exception '1169 §4(b): another session''s burned Bone Chips proved this one''s bag_full (%)', coalesce(v_err, 'ok'); end if;
    -- (b) the walk burned Bone Chips for THIS session: the engine's last space, proven
    perform set_config('hr.flame_burned', jsonb_build_object(v_s::text, jsonb_build_object('bone_chips', 3))::text, true);
    v_err := null;
    begin
      v := public.hr_hunt_settle_session(c_u, 0, v_s, v_end);
    exception when others then v_err := sqlerrm;
    end;
    if v_err is not null and position('end_not_proven' in v_err) > 0 then
      raise exception '1169 §4(b): a bag full by the kind the fire burned was refused: %', v_err; end if;
    raise exception using errcode = 'HR169', message = '1169 §4 complete - rolling back';
  exception when sqlstate 'HR169' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('hr.flame_burned', '', true);
  -- (c)
  if (select f.enabled from public.hr_flags f where f.key = 'inner_flame') is distinct from v_flag then
    raise exception '1169 §4(c): the probe left the inner_flame switch moved'; end if;
  if exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from public.hunt_sessions where user_id = c_u)
     or exists (select 1 from public.hunt_flame where user_id = c_u) then
    raise exception '1169 §4(c): a probe row leaked'; end if;
  if has_function_privilege('anon', 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)', 'execute') then
    raise exception '1169 §4(c): a client role reaches hr_hunt_settle_session'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1169-bag-full-burned-kinds: a lit bag_full end is counted with the kinds the fire burned; "the fire was lit" proves nothing; all green';
end $chk$;
