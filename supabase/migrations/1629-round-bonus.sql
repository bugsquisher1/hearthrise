-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1629-round-bonus.sql — A TAVERN ROUND GIVES THE PARTY 5% MORE DAMAGE FOR THE HOURS IT ADDS (owner 2026-12-22: "Buying a
--   round should boost your parties damage by 5%", "for 4 hour - 12 hours - 20 hours": the first, second and third round of the day).
--
-- STATUS: supabase/migration-notes/1629-round-bonus.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-206.
-- ORDER: after 1583-ground-weekends.sql and 1626-havora-remembers.sql, whose bodies it splices (pinned in §3). 1630 brings the hours and both ladders.
--
-- THE SWITCH. `round_bonus` (hr_feature_switches), inserted OFF. Off: a powder and a round cost what they did
--   (hr_sink_rules.prices_before), a round adds no hours, the Tavern's read says nothing of a bonus, and the settle is handed []: every hunt plays
--   and every price reads exactly as it does now. On: the dearer ladder (`prices`) and the hours, together.
-- THE RULE. A round bought while the switch is on adds hr_sink_rules.bonus_hours[n] hours to the buyer's account, from now or from the end of the
--   hours it still holds. They run on the real clock, in town too. While any member standing in a party has an hour running, every hero in that
--   party deals bonus_pm permille of its damage, once: two buyers are worth one, and another round adds time, never damage. The engine reads the
--   window at each swing's own time (src/core/live-events.js partyDmgFor), so a settle that lands late pays the hours bought and no others.
-- EXPLOIT SURFACE DELTA. No new verb and no client value: the hours come from the catalogue by the server's own count of the day, under the account
--   key hr_town_show already holds, in the transaction that takes the gold. A replayed key adds nothing (hr_intent_replay answers first).
-- COST. One short index read a member inside the settle's own read; off, one row of hr_feature_switches. No write and no ledger row added to a settle.
-- EDGE: hr-accrue reads `round_bonus`. Either order; deploy it before the switch goes on.
-- REVERSIBLE: turn the switch off. To undo whole: re-apply 1583 §3, 2027-02-27-town-shows.sql's hr_town_show and 1626, then drop the table.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SWITCH, THE CATALOGUE'S TWO COLUMNS AND THE HOURS BOUGHT ──
insert into public.hr_feature_switches (switch_id, scope, note) values
  ('round_bonus', 'off', '1629-round-bonus.sql: whose Tavern rounds add hours of 5% party damage. Off until it is measured with the rank and co-op bonuses.')
  on conflict (switch_id) do nothing;

-- prices_before: the ladder an account pays while the switch is off for it; null, `prices` always
alter table public.hr_sink_rules add column if not exists prices_before bigint[];
alter table public.hr_sink_rules add column if not exists bonus_hours int[];
alter table public.hr_sink_rules add column if not exists bonus_pm int check (bonus_pm between 1001 and 1100);

create table if not exists public.account_round_hours (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references auth.users (id) on delete cascade,
  from_at  timestamptz not null,
  until_at timestamptz not null,
  pm       int not null check (pm between 1001 and 1100),
  check (until_at > from_at and until_at <= from_at + interval '48 hours')
);
create index if not exists account_round_hours_until on public.account_round_hours (user_id, until_at);
alter table public.account_round_hours enable row level security;
revoke all on public.account_round_hours from public, anon, authenticated, service_role;
comment on table public.account_round_hours is '1629-round-bonus.sql: the hours of party damage an account''s Tavern rounds bought, one row a round, never overlapping. Written only by hr_town_show; no client reads it.';
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why)
  values ('account_round_hours', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs: the hours of party damage their Tavern rounds bought. Its foreign key deletes it.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE WINDOWS: one account's bought hours inside [p_from, p_to), [[from_ms, to_ms, pm]], oldest first; [] with none or with the switch off ──
create or replace function public.hr_round_windows(p_user uuid, p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  if p_user is null or p_from is null or p_to is null or p_to <= p_from or not public.hr_feature_on('round_bonus', p_user) then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_array(floor(extract(epoch from greatest(h.from_at, p_from)) * 1000)::bigint,
                                       floor(extract(epoch from least(h.until_at, p_to)) * 1000)::bigint, h.pm) order by h.from_at)
      from public.account_round_hours h
     where h.user_id = p_user and h.until_at > p_from and h.from_at < p_to), '[]'::jsonb);
end $fn$;
revoke all on function public.hr_round_windows(uuid, timestamptz, timestamptz) from public, anon, authenticated, service_role;

-- ONE PRICE for a town show, by the account's own switch: the ladder before it, or hr_sink_price's.
create or replace function public.hr_town_sink_price(p_user uuid, p_sink text, p_bought int)
returns bigint language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_before bigint[];
begin
  select r.prices_before into v_before from public.hr_sink_rules r where r.sink_id = p_sink;
  if v_before is not null and not public.hr_feature_on('round_bonus', p_user) then return v_before[p_bought + 1]; end if;
  return public.hr_sink_price(p_sink, p_bought);
end $fn$;
revoke all on function public.hr_town_sink_price(uuid, text, int) from public, anon, authenticated, service_role;

-- ── §3 THE SPLICES: each body the image this file was written over, or this file's own (a second apply leaves it alone) ──
do $mig$
declare r record; v_src text; v_def text; v_new text;
begin
  for r in select * from (values
    ('public.hr_town_show(integer,text,bigint,uuid)', '4a0bf071020dac4563cc9554e2013f5c',
     $a$    perform public.hr_gold_given_add(v_uid, p_slot, v_price);
$a$,
     $b$    perform public.hr_gold_given_add(v_uid, p_slot, v_price);
    -- ROUND-BONUS (1629-round-bonus.sql): this round's hours of party damage, from now or from the end of the hours still held
    if v_rule.bonus_hours[v_n + 1] is not null and v_rule.bonus_pm is not null and public.hr_feature_on('round_bonus', v_uid) then
      insert into public.account_round_hours (user_id, from_at, until_at, pm)
        select v_uid, f.at, f.at + make_interval(hours => v_rule.bonus_hours[v_n + 1]), v_rule.bonus_pm
          from (select greatest(now(), coalesce(max(h.until_at), now())) as at from public.account_round_hours h where h.user_id = v_uid) f;
      delete from public.account_round_hours h where h.user_id = v_uid and h.until_at < now() - interval '30 days';
    end if;
$b$),
    ('public.hr_town_sink_quote(uuid,text,text)', '80422b0b619ca85302d151991867bed8',
     $a$'price', public.hr_sink_price(p_sink, v_n),$a$,
     $b$/* ROUND-BONUS (1629-round-bonus.sql): by the account's switch */ 'price', public.hr_town_sink_price(p_user, p_sink, v_n),$b$),
    ('public.hr_town_sinks_view(integer)', '23423382a90a34b7bf64daa7df4b1079',
     $a$    'round', public.hr_town_sink_quote(v_uid, v_map, 'round'),$a$,
     $b$    -- ROUND-BONUS (1629-round-bonus.sql): the hours each round of the day adds and when the account's hours end; null while the switch is off
    'round', public.hr_town_sink_quote(v_uid, v_map, 'round') || jsonb_build_object('bonus', (
      select jsonb_build_object('pm', k.bonus_pm, 'hours', to_jsonb(k.bonus_hours), 'until_ms',
               (select floor(extract(epoch from max(h.until_at)) * 1000)::bigint from public.account_round_hours h where h.user_id = v_uid and h.until_at > now()))
        from public.hr_sink_rules k where k.sink_id = 'round' and k.bonus_pm is not null and k.bonus_hours is not null and public.hr_feature_on('round_bonus', v_uid))),$b$),
    ('public.hr_hunt_instance_read(uuid,integer)', '4fd23846c71eb337cc7c7e86c892acbb',
     $a$                 -- BOSS-DAILY (2027-04-25-boss-daily.sql): in a keyed hall$a$,
     $b$                 -- ROUND-BONUS (1629-round-bonus.sql): the hours of party damage this member's account bought, the same windows (hr_round_windows);
                 -- [] when none, so the engine sets no hook.
                 'round_bonus', public.hr_round_windows(h.user_id, v_i.settled_to, now() + interval '1 hour'),
                 -- BOSS-DAILY (2027-04-25-boss-daily.sql): in a keyed hall$b$)) p(sig, pre, was, now_) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    continue when position('ROUND-BONUS (1629-round-bonus.sql)' in v_src) > 0;
    if md5(v_src) is distinct from r.pre then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    v_new := replace(v_def, r.was, r.now_);
    if length(v_new) - length(v_def) <> length(r.now_) - length(r.was) then raise exception 'SPLICE: % does not hold its anchor once', r.sig; end if;
    /* the price line of hr_town_show, beside its first splice */
    if r.sig like 'public.hr_town_show(%' then
      v_def := v_new; v_new := replace(v_def, 'v_price := public.hr_sink_price(v_rule.sink_id, v_n);', 'v_price := public.hr_town_sink_price(v_uid, v_rule.sink_id, v_n);');
      if length(v_new) - length(v_def) <> length('town_') + length('v_uid, ') then raise exception 'SPLICE: hr_town_show does not price a show once'; end if;
    end if;
    execute v_new;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) off: a round costs the ladder before, adds no hours and nothing says there is a bonus; (b) on: the dearer ladder, 4, 12, then 20 hours end to end, a replayed key adds none, the Tavern's
-- read says when they end; (c) the settle's read hands a hunting hero those windows, and [] with the switch off; (d) no role reaches the hours.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000016291'; v_b constant uuid := '000000c0-0000-4000-a000-000000016292'; v_who uuid; v jsonb; v_map text; v_r text; v_key uuid; v_p bigint; i int; v_now timestamptz := now();
begin
  begin
    foreach v_who in array array[v_u, v_b] loop
      perform set_config('request.jwt.claim.sub', v_who::text, true);
      insert into auth.users (id) values (v_who) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_who, 'Probe Tankard ' || right(v_who::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_who, 'round-bonus probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'round-bonus: hr_create_character refused: %', v; end if;
      update public.account_wallet set gold = 1000000 where user_id = v_who;
    end loop;
    -- a town of the probe's own, for the length of this block: the real town's queue is neither read nor touched
    v_map := (select m.map_id from public.hr_town_maps m where m.main);
    update public.hr_town_maps set main = false where map_id = v_map;
    insert into public.hr_town_maps select 'zz_bonus_probe', zone_id, w, h, players, heroes, view_w, view_h, margin, view_cap, true from public.hr_town_maps where map_id = v_map;
    update public.hr_sink_rules set prices = array[20000, 40000, 60000], prices_before = array[5000, 10000, 20000], bonus_hours = array[4, 12, 20], bonus_pm = 1050 where sink_id = 'round';
    -- (a) as the account the switch is not on for
    update public.hr_feature_switches set scope = 'accounts', accounts = array[v_u] where switch_id = 'round_bonus';
    v := public.hr_town_sinks_view(0);
    if v->'round'->'bonus' is distinct from 'null'::jsonb then raise exception 'round-bonus §4(a): off, the Tavern says %', v->'round'; end if;
    if (v->'round'->>'price')::bigint is distinct from 5000 then raise exception 'round-bonus §4(a): off, a round costs %', v->'round'->>'price'; end if;
    v := public.hr_town_show(0, 'round', 5000, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from public.account_round_hours where user_id = v_b) then raise exception 'round-bonus §4(a): off, a round answers % and adds hours', v; end if;
    delete from public.town_shows where map_id = 'zz_bonus_probe';
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    for i in 1 .. 3 loop
      v_key := gen_random_uuid(); v_p := (public.hr_town_sinks_view(0)->'round'->>'price')::bigint;
      if v_p is distinct from 20000 * i then raise exception 'round-bonus §4(b): round % costs %', i, v_p; end if;
      v := public.hr_town_show(0, 'round', v_p, v_key);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'round-bonus §4(b): round % answers %', i, v; end if;
      perform public.hr_town_show(0, 'round', v_p, v_key);
      update public.town_shows set starts_at = starts_at - interval '1 hour', ends_at = ends_at - interval '1 hour' where user_id = v_u;
    end loop;
    v := public.hr_round_windows(v_u, v_now - interval '1 hour', v_now + interval '60 hours');
    if (select string_agg((((w->>1)::bigint - (w->>0)::bigint) / 3600000)::text || ':' || (w->>2), ',' order by n) from jsonb_array_elements(v) with ordinality x(w, n)) is distinct from '4:1050,12:1050,20:1050'
       or (v->0->>0)::bigint is distinct from floor(extract(epoch from v_now) * 1000)::bigint or v->0->1 is distinct from v->1->0 or v->1->1 is distinct from v->2->0 then
      raise exception 'round-bonus §4(b): three rounds bought %', v; end if;
    if public.hr_town_sinks_view(0)->'round'->'bonus' is distinct from jsonb_build_object('pm', 1050, 'hours', jsonb_build_array(4, 12, 20), 'until_ms', v->2->1) then
      raise exception 'round-bonus §4(b): the Tavern says %', public.hr_town_sinks_view(0)->'round'; end if;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
      values (v_u, 0, 'mill_cellar', v_now - interval '10 minutes', v_now - interval '10 minutes', v_now - interval '5 minutes', v_now - interval '5 minutes');
    v := public.hr_hunt_instance_read(v_u, 0)->'members'->0->'round_bonus';
    if jsonb_array_length(v) is distinct from 1 or (v->0->>0)::bigint is distinct from floor(extract(epoch from v_now) * 1000)::bigint or (v->0->>2)::int is distinct from 1050 then
      raise exception 'round-bonus §4(c): the engine is handed %', v; end if;
    update public.hr_feature_switches set scope = 'off' where switch_id = 'round_bonus';
    if public.hr_hunt_instance_read(v_u, 0)->'members'->0->'round_bonus' is distinct from '[]'::jsonb then raise exception 'round-bonus §4(c): off, the engine is still handed hours'; end if;
    raise exception using errcode = 'HR629', message = 'round-bonus self-check complete - rolling back';
  exception when sqlstate 'HR629' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_b)) or exists (select 1 from public.hr_town_maps where map_id = 'zz_bonus_probe') then raise exception 'round-bonus: a probe account leaked'; end if;
  foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_r) and (has_function_privilege(v_r, 'public.hr_round_windows(uuid,timestamp with time zone,timestamp with time zone)', 'execute')
       or has_function_privilege(v_r, 'public.hr_town_sink_price(uuid,text,integer)', 'execute')
       or has_table_privilege(v_r, 'public.account_round_hours', 'select,insert,update,delete')) then raise exception 'round-bonus §4(d): % reaches the bought hours', v_r; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'round-bonus: 4, 12 and 20 hours end to end, never twice for one key, handed to the settle, nothing while off; all green';
end $chk$;
