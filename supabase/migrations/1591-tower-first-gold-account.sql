-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1591-tower-first-gold-account.sql — THE TOWER PAYS A LANDING'S FIRST CLEAR ONCE AN ACCOUNT
--   (claude/project-thread-bgsjq3, 2026-12-22; Security S-190. fit-bar-v0.3.36.md C3: gold has nothing to buy from Level 11 to 19).
--
-- STATUS: supabase/migration-notes/1591-tower-first-gold-account.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1375-tower-first-gold.sql and 1452-tower-first-gold-all.sql. ONE transaction by the apply tool; never begin/commit here.
--   Ends with its §4 self-check. EDGE: none. CLIENT: reads `first_paid` when it is there and the hero's own best floor when it is not.
--
-- WHY. An account hunts as a party of four, and 1375 paid each landing to each hero: one climb to Floor 40 paid 145,600 gold (36,400 four
--   times), about four hours of the party's whole income in one evening. The rows are priced as one payment (Floor 40 about one hour's wage).
-- WHAT. hr_tower_first_paid, one row an account: the highest landing it has been paid to. hr_tower_first_pay (1375's deferred trigger,
--   RESTATED WHOLE, pinned in §0) takes that row under the purse's lock and pays only the landings past it, so four heroes landing together
--   pay once, a second party of the same account pays nothing under it, and a hero deleted and made again is not a second first clear.
--   LOCK ORDER: the purse, then the row (a settle already holds the purse when its commit fires this; the other order could deadlock two).
--   The ledger row stays in the name of the hero whose record landed first, so `last.first_gold` still adds up over the party's cards.
-- BACKFILL: each account starts at its heroes' highest landing (or the highest its ledger was paid). Nothing is taken back and nothing is owed.
-- hr_tower_section(user, slot): one line spliced in (`first_paid`), so the window names the next landing that still pays.
-- SURFACE: none new; no function here can be called by a player. A NEW PLAYER TABLE: on the wipe's list and the restore census.
-- REVERSIBLE: re-apply 1375-tower-first-gold.sql §2, drop the table, and take the spliced line out of hr_tower_section.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ──
do $mig$
declare v_def text; v_md5 text;
begin
  if to_regclass('public.hr_tower_first_gold') is null or to_regprocedure('public.hr_tower_first_pay()') is null
     or to_regprocedure('public.hr_purse_lock(uuid)') is null then
    raise exception 'PRECONDITION: apply 1375-tower-first-gold.sql first'; end if;
  v_def := pg_get_functiondef('public.hr_tower_first_pay()'::regprocedure);
  v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
  if v_md5 is distinct from 'a4d8b44786a2d690941519ee80a6f600' and strpos(v_def, 'TOWER-FIRST-ACCOUNT') = 0 then
    raise exception 'PIN: hr_tower_first_pay is neither 1375-tower-first-gold.sql''s nor this file''s: md5 %', v_md5; end if;
end $mig$;

-- ── §1 THE ACCOUNT'S CLAIM ──
create table if not exists public.hr_tower_first_paid (
  user_id uuid primary key references auth.users (id) on delete cascade,
  landing int not null check (landing >= 0)
);
alter table public.hr_tower_first_paid enable row level security;
-- the account's data (1322-account-privacy.sql): deleted with it, in its export
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why)
  values ('hr_tower_first_paid', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs: the highest Tower landing the account was paid for. Its foreign key deletes it.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;
revoke all on public.hr_tower_first_paid from public, anon, authenticated, service_role;
comment on table public.hr_tower_first_paid is '1591-tower-first-gold-account.sql: the highest Burning Tower landing an account''s first clear has been paid to. Written only by hr_tower_first_pay; no client reads it.';
insert into public.hr_tower_first_paid (user_id, landing)
  select x.user_id, max(x.landing) from (
    select p.user_id, p.best_landing as landing from public.tower_progress p
      join public.hr_tower_rules r on r.id and r.hunt_id = p.hunt_id where p.best_landing > 0
    union all
    select l.user_id, (l.meta->>'landing')::int from public.player_ledger l
      where l.intent = 'tower_first' and (l.meta->>'landing') ~ '^[0-9]{1,6}$'
  ) x join auth.users u on u.id = x.user_id group by x.user_id
  on conflict (user_id) do update set landing = greatest(public.hr_tower_first_paid.landing, excluded.landing);

-- ── §2 THE PAY, AT COMMIT (RESTATED WHOLE from 1375) ──
create or replace function public.hr_tower_first_pay()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_from int := 0; v_sid uuid; g record;
begin
  -- TOWER-FIRST-GOLD (1375-tower-first-gold.sql); TOWER-FIRST-ACCOUNT (1591-tower-first-gold-account.sql): once an account
  if tg_op = 'UPDATE' then v_from := coalesce(old.best_landing, 0); end if;
  if coalesce(new.best_landing, 0) <= v_from then return null; end if;
  if not exists (select 1 from public.hr_tower_rules r where r.id and r.hunt_id = new.hunt_id) then return null; end if;
  -- a hero deleted in this same transaction is paid nothing
  if not exists (select 1 from public.player_state ps where ps.user_id = new.user_id and ps.slot = new.slot) then return null; end if;
  -- the purse first, then the claim: the order every settle already holds them in
  perform public.hr_purse_lock(new.user_id);
  insert into public.hr_tower_first_paid (user_id, landing) values (new.user_id, 0) on conflict (user_id) do nothing;
  select f.landing into v_from from public.hr_tower_first_paid f where f.user_id = new.user_id for update;
  if new.best_landing <= v_from then return null; end if;
  update public.hr_tower_first_paid set landing = new.best_landing where user_id = new.user_id;
  select t.session_id into v_sid from public.tower_runs t
   where t.user_id = new.user_id and t.slot = new.slot and t.hunt_id = new.hunt_id order by t.started_at desc limit 1;
  for g in select f.landing, f.gold from public.hr_tower_first_gold f
            where f.landing > v_from and f.landing <= new.best_landing order by f.landing loop
    perform public.hr_purse_move(new.user_id, g.gold, 0);
    insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, session_id, meta)
      values (new.user_id, new.slot, 'hunt', 'tower_first', g.gold, g.gold, 0, 0, v_sid,
              jsonb_build_object('reason', 'tower_first', 'landing', g.landing, 'gold', g.gold, 'session', v_sid));
  end loop;
  return null;
end $fn$;
revoke all on function public.hr_tower_first_pay() from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    execute format('revoke all on function public.hr_tower_first_pay() from %I', v_role);
    execute format('revoke all on table public.hr_tower_first_paid from %I', v_role);
  end loop;
end $mig$;

-- ── §3 THE SECTION SAYS WHERE THE ACCOUNT STANDS (one anchored line) ──
do $mig$
declare
  c_at constant text := $o$    'best_floor', v_best,$o$;
  c_to constant text := $n$    'best_floor', v_best,
    -- TOWER-FIRST-ACCOUNT (1591-tower-first-gold-account.sql): the landing this account's first clears have been paid to
    'first_paid', coalesce((select f.landing from public.hr_tower_first_paid f where f.user_id = p_user), 0),$n$;
  v_def text;
begin
  v_def := pg_get_functiondef('public.hr_tower_section(uuid,integer)'::regprocedure);
  if strpos(v_def, 'TOWER-FIRST-ACCOUNT') > 0 then return; end if;
  if length(v_def) - length(replace(v_def, c_at, '')) <> length(c_at) then
    raise exception 'PIN: hr_tower_section no longer holds its best_floor line once; re-derive'; end if;
  execute replace(v_def, c_at, c_to);
end $mig$;
revoke all on function public.hr_tower_section(uuid, integer) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000001591001';
  v_o constant uuid := '000000c0-0000-4000-a000-000001591002';
  v_hunt text; v jsonb; v_g0 bigint; v_30 bigint; v_40 bigint; v_n int; i int;
begin
  select r.hunt_id into v_hunt from public.hr_tower_rules r where r.id;
  if v_hunt is null then raise exception '1591 §4: the Tower''s rules are not there to probe with'; end if;
  select sum(gold) filter (where landing <= 30), sum(gold) filter (where landing <= 40) into v_30, v_40 from public.hr_tower_first_gold;
  -- every account with a landing is claimed at or over it
  if exists (select 1 from public.tower_progress p join auth.users u on u.id = p.user_id left join public.hr_tower_first_paid f on f.user_id = p.user_id
              where p.hunt_id = v_hunt and p.best_landing > coalesce(f.landing, 0)) then
    raise exception '1591 §4: an account that has cleared a landing would be paid for it again'; end if;
  begin
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, '1591 §4 probe'), (v_o, '1591 §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1591 §4: hr_create_character refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1591 §4: hr_create_character refused: %', v; end if;
    -- three more heroes of the same account, as rows only (their rows leave with the probe)
    for i in 1..3 loop
      insert into public.player_state select (jsonb_populate_record(ps, jsonb_build_object('slot', i))).* from public.player_state ps where ps.user_id = v_u and ps.slot = 0;
    end loop;
    update public.hr_feature_switches set scope = 'accounts', accounts = array[v_u, v_o] where switch_id = 'burning_tower';
    v_g0 := public.hr_purse_lock(v_u);
    -- (a) a party of four lands on 30 in one commit: paid once, not four times
    insert into public.tower_progress (user_id, slot, hunt_id, best_floor, best_landing) select v_u, s, v_hunt, 31, 30 from generate_series(0, 3) s;
    set constraints public.hr_tower_first_pay immediate;
    if public.hr_purse_lock(v_u) - v_g0 <> v_30 then raise exception '1591 §4(a): four heroes to 30 paid %, want %', public.hr_purse_lock(v_u) - v_g0, v_30; end if;
    select count(*) into v_n from public.player_ledger where user_id = v_u and intent = 'tower_first' and gold = gold_in and purse is not null;
    if v_n <> 3 then raise exception '1591 §4(a): % ledger rows, want 3', v_n; end if;
    -- (b) one hero to 40 pays 40 alone; the others reaching it later pay nothing
    update public.tower_progress set best_floor = 41, best_landing = 40 where user_id = v_u and slot = 2 and hunt_id = v_hunt;
    update public.tower_progress set best_floor = 41, best_landing = 40 where user_id = v_u and slot <> 2 and hunt_id = v_hunt;
    if public.hr_purse_lock(v_u) - v_g0 <> v_40 then raise exception '1591 §4(b): the party to 40 paid %, want %', public.hr_purse_lock(v_u) - v_g0, v_40; end if;
    -- (c) a hero's record gone and climbed again is not a second first clear
    delete from public.tower_progress where user_id = v_u and slot = 3 and hunt_id = v_hunt;
    insert into public.tower_progress (user_id, slot, hunt_id, best_floor, best_landing) values (v_u, 3, v_hunt, 41, 40);
    if public.hr_purse_lock(v_u) - v_g0 <> v_40 then raise exception '1591 §4(c): a new hero''s climb paid the account again'; end if;
    -- (d) the section says it on every hero, and another account is untouched and paid its own
    if (public.hr_tower_section(v_u, 0)->>'first_paid')::int is distinct from 40 or (public.hr_tower_section(v_o, 0)->>'first_paid')::int is distinct from 0 then
      raise exception '1591 §4(d): the section reads % and %', public.hr_tower_section(v_u, 0)->'first_paid', public.hr_tower_section(v_o, 0)->'first_paid'; end if;
    v_g0 := public.hr_purse_lock(v_o);
    insert into public.tower_progress (user_id, slot, hunt_id, best_floor, best_landing) values (v_o, 0, v_hunt, 31, 30);
    if public.hr_purse_lock(v_o) - v_g0 <> v_30 then raise exception '1591 §4(d): a second account was paid %', public.hr_purse_lock(v_o) - v_g0; end if;
    raise exception using errcode = 'HRF91', message = '1591 §4 complete - rolling back';
  exception when sqlstate 'HRF91' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  set constraints public.hr_tower_first_pay deferred;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_function_privilege(g.r, 'public.hr_tower_first_pay()', 'execute') or has_table_privilege(g.r, 'public.hr_tower_first_paid', 'select')) then
    raise exception '1591 §4: a client role may read the claim or run the pay'; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.hr_tower_first_paid'::regclass) then raise exception '1591 §4: the claim has no row security'; end if;
  if exists (select 1 from public.player_state where user_id in (v_u, v_o)) or exists (select 1 from public.hr_tower_first_paid where user_id in (v_u, v_o))
     or exists (select 1 from auth.users where id in (v_u, v_o)) then raise exception '1591 §4: a probe row leaked'; end if;
end $chk$;
