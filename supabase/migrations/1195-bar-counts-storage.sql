-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1195-bar-counts-storage.sql — THE TOWN BAR COUNTS STORAGE: AN OWN SLOT'S ITEM HELD ONLY IN STORAGE IS NOT "NONE LEFT"
--   (lane/camera-edge-bar-storage, systems-engineer, 2026-12-09).
--
-- STATUS: supabase/migration-notes/1195-bar-counts-storage.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. It splices hr_hunt_settings_view and
--   hr_hunt_preset_project (1181-prep-bar-one-rule.sql's images, PINNED in §0). Applied as ONE transaction by the apply tool; never
--   begin/commit here. Ends with its §4 self-check.
--
-- ── THE BUG ──────────────────────────────────────────────────────────────────
-- In town (no open hunt) both bodies counted an own slot's item from the hero's bag (player_inventory) alone, so a food held only in the
-- account's Storage read count 0, usable false, why 'none_left', and the hotbar struck it "none left". A hunt's start draws Storage first
-- (1127-storage-first.sql, 1176-hunt-restock-storage.sql), so that slot fires from the first pull: the bar said one thing, the server did
-- another (CLAUDE.md §6).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- BAR-COUNTS-STORAGE: with no open hunt, an own slot's count is the hero's bag plus the account's Storage (account_bank) of that item, the
-- stock a start can draw. An open hunt still counts its own bag (hunt_bag.qty_left), unchanged. Same signatures, grants and keys.
-- REFUSAL CODES: none new. No table, column, client verb, grant, value, price or clamp moves. Reads only.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None: one more read of the caller's own account_bank row inside two owner-run reads. Not on the pre-EA Security list (no value moves).
-- ── COST ─────────────────────────────────────────────────────────────────────
-- One primary-key lookup per own slot per view; nothing grows at 100x.
-- EDGE: none. CLIENT: none (the bar already renders the view's count, usable and why).
-- REVERSIBLE: restate both bodies from the replay of 1181 (view 3cdfcfa5, projector 5ec96bfb). Post images: view 84448d2d, projector 01fa4397. No begin/commit. No cron.* write.
-- AMENDED IN PLACE (lane/party-storage-draw, 2026-12-10, while STAGED): 1197-party-storage-draw.sql rewrites this file's line (a food or
--   drink counts the hero's SHARE of Storage, the number its start draws), so §0 and §4(a) also accept 1197's images and §1 stands down
--   once 1197's marker is in a body (a second apply of the staged tail).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regclass('public.account_bank') is null then raise exception 'PRECONDITION: account_bank must exist'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_settings_view(uuid,integer)');
  if v_md5 is null or v_md5 not in ('3cdfcfa5a21009f732b7850cd4005b27', 'c63e199bb197791ab1af85a7de4248b0', '7ce1334ea2c4d5de9cdc8cdfe5901be5') then
    raise exception 'PIN: hr_hunt_settings_view is neither 1181-prep-bar-one-rule.sql''s image nor this file''s own: md5 %; re-derive', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_preset_project(uuid,integer,integer)');
  if v_md5 is null or v_md5 not in ('5ec96bfb7f3c76dcc4fe6355b63224f5', 'ae7bcbd1e7123cd93c1fb64f6a780e05', '146bdcbd37a50c64d27862fb9c8b7fa0') then
    raise exception 'PIN: hr_hunt_preset_project is neither 1181-prep-bar-one-rule.sql''s image nor this file''s own: md5 %; re-derive', v_md5; end if;
end $mig$;

-- ── §1 THE SPLICE (marker BAR-COUNTS-STORAGE; one anchor in each body) ───────
do $mig$
declare v_f text; v_def text; v_n int; v_find text; v_repl text;
  c_find constant text := $a$                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi
                         where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_e->'action'->>'id') end;
$a$;
  c_repl constant text := $b$                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi
                         where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_e->'action'->>'id')
                       -- BAR-COUNTS-STORAGE (1195-bar-counts-storage.sql): in town, Storage too (a start draws it first)
                       + coalesce((select ab.qty from public.account_bank ab where ab.user_id = p_user and ab.item_id = v_e->'action'->>'id'), 0) end;
$b$;
begin
  v_find := replace(c_find, chr(13), ''); v_repl := replace(c_repl, chr(13), '');   -- the file's line endings never reach the bodies
  foreach v_f in array array['public.hr_hunt_settings_view(uuid,integer)', 'public.hr_hunt_preset_project(uuid,integer,integer)'] loop
    v_def := replace(pg_get_functiondef(v_f::regprocedure), chr(13), '');
    if strpos(v_def, v_repl) > 0 then continue; end if;   -- a second apply
    if strpos(v_def, 'PARTY-STORAGE-DRAW (1197-party-storage-draw.sql)') > 0 then continue; end if;   -- 1197 rewrote this line after it
    v_n := (length(v_def) - length(replace(v_def, v_find, ''))) / length(v_find);
    if v_n is distinct from 1 then raise exception 'BAR-COUNTS-STORAGE: % holds its anchor % times, want 1', v_f, v_n; end if;
    execute replace(v_def, v_find, v_repl);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) both bodies landed on their post pins (or 1197-party-storage-draw.sql's, on a second apply); neither reaches anon.
-- (b) ★ a new hero in town holds no Cooked Shrimp in its bag and 40 in Storage: the view's d_food slot reads usable, count 40, no why,
--     and the preset read's projector answers the same slot; with Storage emptied too it reads none_left again.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000c5e01193';
  v jsonb; v_s jsonb;
begin
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settings_view(uuid,integer)'::regprocedure) not in ('c63e199bb197791ab1af85a7de4248b0', '7ce1334ea2c4d5de9cdc8cdfe5901be5')
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_preset_project(uuid,integer,integer)'::regprocedure) not in ('ae7bcbd1e7123cd93c1fb64f6a780e05', '146bdcbd37a50c64d27862fb9c8b7fa0') then
    raise exception 'bar-counts-storage §4(a): a body did not land on its post pin'; end if;
  if has_function_privilege('anon', 'public.hr_hunt_settings_view(uuid,integer)', 'execute')
     or has_function_privilege('anon', 'public.hr_hunt_preset_project(uuid,integer,integer)', 'execute') then
    raise exception 'bar-counts-storage §4(a): anon reaches a body'; end if;
  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_u, 'Probe Store') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'bar-counts-storage §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'bar-counts-storage §4-harness: hr_create_character refused: %', v; end if;
    delete from public.player_inventory where user_id = c_u and item_id = 'cooked_shrimp';
    insert into public.account_bank (user_id, item_id, qty) values (c_u, 'cooked_shrimp', 40);
    select e into v_s from jsonb_array_elements(public.hr_hunt_settings_view(c_u, 0)->'slots') e where e->>'id' = 'd_food';
    if v_s is null then raise exception 'bar-counts-storage §4(b)-harness: the new hero''s bar has no d_food slot'; end if;
    if (v_s->>'usable')::boolean is not true or (v_s->>'count')::int <> 40 or v_s ? 'why' and jsonb_typeof(v_s->'why') <> 'null' then
      raise exception 'bar-counts-storage §4(b): Cooked Shrimp only in Storage reads %', v_s; end if;
    select e into v from jsonb_array_elements(public.hr_hunt_preset_project(c_u, 0, public.hr_hunt_active_set(c_u, 0))->'slots') e where e->>'id' = 'd_food';
    if v is distinct from v_s then raise exception 'bar-counts-storage §4(b): the preset read answers % where the view answers %', v, v_s; end if;
    delete from public.account_bank where user_id = c_u and item_id = 'cooked_shrimp';
    select e into v_s from jsonb_array_elements(public.hr_hunt_settings_view(c_u, 0)->'slots') e where e->>'id' = 'd_food';
    if v_s->>'why' is distinct from 'none_left' then raise exception 'bar-counts-storage §4(b): none held anywhere reads %', v_s; end if;
    raise exception using errcode = 'HR190', message = 'bar-counts-storage §4 complete - rolling back';
  exception when sqlstate 'HR190' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.account_bank where user_id = c_u) then
    raise exception 'bar-counts-storage §4: a probe row outlived the check'; end if;
  raise notice 'bar-counts-storage: the town bar counts Storage, in the view and the preset read alike; all green';
end $chk$;
