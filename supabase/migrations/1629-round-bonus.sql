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
    execute v_new;
  end loop;
end $mig$;

-- ── §3b THE THREE TOWN BODIES, RESTATED WHOLE (tests/patch-chain-guard.mjs PATCH-3: a splice here would leave each 2 or more deep): each is
--    the image that stood before this file with its ROUND-BONUS lines (the price by the account's switch, the hours, the Tavern's bonus).
CREATE OR REPLACE FUNCTION public.hr_town_show(p_slot integer, p_show text, p_price bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid   uuid := auth.uid();
  v_rule  public.hr_sink_rules%rowtype;
  v_verb  text; v_r jsonb; v_ver bigint; v_hunt text; v_map text; v_n int; v_price bigint;
  v_free  timestamptz; v_end timestamptz; v_a jsonb; v_quiet boolean; v_msg uuid; v_place jsonb; v_me jsonb; v_behind text;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_price is null or p_price < 1 or p_price > 1000000000 then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if p_show is null or p_show !~ '^[a-z0-9_]{1,32}$' then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'not_a_show')); end if;
  v_verb := 'town_show:' || p_show || ':' || p_price;
  -- A RETRY of a decided key answers that decision and charges nothing again
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('town_show', p_slot, v_r); end if;
  -- THE CATALOGUE: a show row names this offer
  select * into v_rule from public.hr_sink_rules r where p_show = any (r.offers) and r.seconds is not null;
  if not found then return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'not_a_show')); end if;
  v_map := (select m.map_id from public.hr_town_maps m where m.main);
  if v_map is null then return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  if not public.hr_rate_ok(v_uid, 'town_show', v_rule.per_minute, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE HERO: its lock, its row, its open hunt (the shows are in town)
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on that lock answers the first one's decision
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('town_show', p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select h.hunt_id into v_hunt from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.ended_at is null;
  if v_hunt is not null then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'hunting', 'hunt', v_hunt, 'sink', v_rule.sink_id)); end if;
  -- THE ACCOUNT'S DAY, under its key: two heroes pressing together pay the climb in order
  perform public.hr_sink_lock(v_uid);
  v_n := public.hr_sink_bought_today(v_uid, 'town_show', v_rule.offers);
  -- past the ladder's top is the day's cap: tools/gen-gold-sinks.mjs holds per_day to the ladder's length
  v_price := public.hr_town_sink_price(v_uid, v_rule.sink_id, v_n);
  if v_price is null then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'show_limit', 'sink', v_rule.sink_id, 'per_day', v_rule.per_day)); end if;
  if v_price <> p_price then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'sink', v_rule.sink_id, 'price', v_price, 'n', v_n, 'per_day', v_rule.per_day)); end if;
  -- THE TOWN'S QUEUE, read before the charge so the usual refusal charges nothing at all
  v_free := public.hr_town_show_free_at(v_map, v_rule.sink_id);
  if v_free > now() + make_interval(secs => v_rule.book_s) then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'show_busy', 'sink', v_rule.sink_id,
      'wait_s', ceil(extract(epoch from (v_free - now())) - v_rule.book_s)::int, 'booked_s', ceil(extract(epoch from (v_free - now())))::int)); end if;
  begin
    -- THE CHARGE: gold only, never an xp key and never an item. Exactly one journal row.
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'gold', -v_price,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'town_show', 'sink', v_rule.sink_id, 'n', v_n + 1, 'map', v_map))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      return public.hr_note_rejection('town_show', p_slot, v_a || jsonb_build_object('ok', false)); end if;
    -- THE TOWN'S KEY, LAST. A queue that filled while this waited raises and rolls back whole: nobody pays for a refused show.
    perform pg_advisory_xact_lock(hashtextextended(case when v_rule.sink_id = 'powder' then 'hr:hearth:' else 'hr:round:' end || v_map, 0));
    v_free := public.hr_town_show_free_at(v_map, v_rule.sink_id);
    if v_free > now() + make_interval(secs => v_rule.book_s) then raise exception using errcode = 'HR938', message = 'show_busy'; end if;
    v_end := v_free + make_interval(secs => v_rule.seconds);
    -- THE LINE: the server's sentence and the stamped name, no player text. A quiet hero pays and shows with no name and no line.
    select coalesce(ps.presence_quiet, false) into v_quiet from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot;
    if not v_quiet then
      v_msg := gen_random_uuid();
      -- from_name is stamped by hr_chat_name_authority; the placeholder never shows. A notice has no Level, which no player's line ever lacks.
      if v_rule.sink_id = 'powder' then
        insert into public.chat_messages (id, channel, from_id, from_name, from_slot, from_role, body)
        values (v_msg, public.hr_chat_zone_of(v_uid, p_slot), v_uid, 'Adventurer', p_slot, 'notice', 'threw ' || initcap(p_show) || ' on the Great Hearth.');
      else
        insert into public.chat_messages (id, channel, from_id, from_name, from_slot, body)
        values (v_msg, 'system', v_uid, 'Adventurer', p_slot, 'stood a round at the Tavern.');
      end if;
    end if;
    insert into public.town_shows (map_id, sink_id, show_id, user_id, slot, price, starts_at, ends_at, message_id)
    values (v_map, v_rule.sink_id, p_show, v_uid, p_slot, v_price, v_free, v_end, v_msg);
    perform public.hr_gold_given_add(v_uid, p_slot, v_price);
    -- ROUND-BONUS (1629-round-bonus.sql): this round's hours of party damage, from now or from the end of the hours still held, and never
    -- before the seed horizon of a hunt the account has open (hr_hunt_seed_horizon): a round bought as a death shows coming cannot reach it
    if v_rule.bonus_hours[v_n + 1] is not null and v_rule.bonus_pm is not null and public.hr_feature_on('round_bonus', v_uid) then
      insert into public.account_round_hours (user_id, from_at, until_at, pm)
        select v_uid, f.at, f.at + make_interval(hours => v_rule.bonus_hours[v_n + 1]), v_rule.bonus_pm
          from (select greatest(now(), coalesce(max(h.until_at), now()),
                                (select max(public.hr_hunt_seed_horizon(o.id)) from public.hunt_sessions o where o.user_id = v_uid and o.ended_at is null)) as at
                  from public.account_round_hours h where h.user_id = v_uid) f;
      delete from public.account_round_hours h where h.user_id = v_uid and h.until_at < now() - interval '30 days';
    end if;
    delete from public.town_shows s where s.map_id = v_map and s.sink_id = v_rule.sink_id and s.ends_at < now() - interval '30 days';
  exception when sqlstate 'HR938' then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'show_busy', 'sink', v_rule.sink_id,
      'wait_s', greatest(1, ceil(extract(epoch from (v_free - now())) - v_rule.book_s))::int, 'booked_s', ceil(extract(epoch from (v_free - now())))::int));
  end;
  -- A POWDER: THE HERO WALKS TO THE FIRE, a free fuel stand (display presence; nothing waits on it)
  if v_rule.sink_id = 'powder' then
    select f.item_id into v_behind from public.hearth_flames f where f.map_id = v_map and f.ends_at > now() order by f.ends_at desc limit 1;
    if public.hr_flag_on('town_presence') then
      insert into public.town_seen as ts (user_id, slot, seen_at) values (v_uid, p_slot, now())
        on conflict (user_id, slot) do update set seen_at = excluded.seen_at;
      v_place := public.hr_town_place(v_uid, p_slot, v_map, 'hearth', 'visit');
      if v_place->>'ok' = 'true' then v_me := v_place->'me'; end if;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'sink', v_rule.sink_id, 'show', p_show, 'price', v_price, 'n', v_n + 1, 'per_day', v_rule.per_day,
    'from_ms', floor(extract(epoch from v_free) * 1000)::bigint, 'until_ms', floor(extract(epoch from v_end) * 1000)::bigint, 'behind', v_behind, 'me', v_me);
end $function$;

CREATE OR REPLACE FUNCTION public.hr_town_sink_quote(p_user uuid, p_map text, p_sink text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare r public.hr_sink_rules%rowtype; v_n int; v_free timestamptz;
begin
  select * into r from public.hr_sink_rules where sink_id = p_sink;
  if not found then return null; end if;
  v_n := public.hr_sink_bought_today(p_user, 'town_show', r.offers);
  v_free := public.hr_town_show_free_at(p_map, p_sink);
  return jsonb_build_object('sink', p_sink, 'offers', to_jsonb(r.offers), 'n', v_n, 'per_day', r.per_day, /* ROUND-BONUS (1629-round-bonus.sql): by the account's switch */ 'price', public.hr_town_sink_price(p_user, p_sink, v_n),
    'seconds', r.seconds, 'book_s', r.book_s, 'booked_s', ceil(extract(epoch from (v_free - now())))::int,
    'last', (select s.show_id from public.town_shows s where s.user_id = p_user and s.sink_id = p_sink order by s.id desc limit 1));
end $function$;

CREATE OR REPLACE FUNCTION public.hr_town_sinks_view(p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_uid uuid := auth.uid(); v_map text; v_mine jsonb; v_off jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'town_sinks', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  v_map := (select m.map_id from public.hr_town_maps m where m.main);
  if v_map is null then return jsonb_build_object('ok', false, 'error', 'catalogue_missing'); end if;
  -- THIS ACCOUNT'S POWDER still to burn, and the named flame it burns behind ("Your powder burns after the Rat King's Knot.")
  select jsonb_build_object('show', s.show_id, 'from_ms', floor(extract(epoch from s.starts_at) * 1000)::bigint, 'until_ms', floor(extract(epoch from s.ends_at) * 1000)::bigint,
           'behind', (select f.item_id from public.hearth_flames f where f.map_id = s.map_id and f.ends_at > now() and f.starts_at < s.ends_at order by f.ends_at desc limit 1))
    into v_mine
    from public.town_shows s
   where s.user_id = v_uid and s.sink_id = 'powder' and s.ends_at > now()
   order by s.ends_at desc
   limit 1;
  -- HEARTH-OFFERINGS (1535-hearth-offerings.sql): `recent`, the last four flames that have started, newest first, and `queued`, the next ten that wait, soonest first.
  -- Fuels thrown in (`named`) and powders bought (`bought`) in the one order they burn in. Ids, never names; a hero that hides is nobody.
  with f as (
    (select 'named' as kind, h.flame, h.item_id as item, h.user_id, h.slot, h.starts_at, h.ends_at, false as waits, h.id
       from public.hearth_flames h where h.map_id = v_map and h.starts_at <= now() order by h.ends_at desc limit 4)
    union all
    (select 'bought', s.show_id, null, s.user_id, s.slot, s.starts_at, s.ends_at, false, s.id
       from public.town_shows s where s.map_id = v_map and s.sink_id = 'powder' and s.starts_at <= now() order by s.ends_at desc limit 4)
    union all
    (select 'named', h.flame, h.item_id, h.user_id, h.slot, h.starts_at, h.ends_at, true, h.id
       from public.hearth_flames h where h.map_id = v_map and h.ends_at > now() and h.starts_at > now() order by h.ends_at limit 10)
    union all
    (select 'bought', s.show_id, null, s.user_id, s.slot, s.starts_at, s.ends_at, true, s.id
       from public.town_shows s where s.map_id = v_map and s.sink_id = 'powder' and s.ends_at > now() and s.starts_at > now() order by s.ends_at limit 10)
  ), o as (
    select f.*, row_number() over (partition by f.waits order by case when f.waits then f.starts_at end, f.starts_at desc, f.kind, f.id desc) as n from f
  ), t as (
    select o.waits, o.n, jsonb_build_object('kind', o.kind, 'flame', o.flame, 'item', o.item,
             'by', case when coalesce(ps.presence_quiet, false) then null else left(public.hr_character_name(o.user_id, o.slot), 24) end,
             'from_ms', floor(extract(epoch from o.starts_at) * 1000)::bigint, 'until_ms', floor(extract(epoch from o.ends_at) * 1000)::bigint) as j
      from o left join public.player_state ps on ps.user_id = o.user_id and ps.slot = o.slot
     where o.n <= case when o.waits then 10 else 4 end
  )
  select jsonb_build_object('recent', coalesce(jsonb_agg(t.j order by t.n) filter (where not t.waits), '[]'::jsonb),
                            'queued', coalesce(jsonb_agg(t.j order by t.n) filter (where t.waits), '[]'::jsonb)) into v_off from t;
  -- HAVORA-REMEMBERS (1626-havora-remembers.sql): the last four rounds that have started, newest first; a hero that hides is nobody
  return jsonb_build_object('ok', true, 'rounds', (select coalesce(jsonb_agg(jsonb_build_object(
             'by', case when coalesce(ps.presence_quiet, false) or public.hr_social_quiet(s.user_id) then null else left(public.hr_character_name(s.user_id, s.slot), 24) end,
             'from_ms', floor(extract(epoch from s.starts_at) * 1000)::bigint, 'until_ms', floor(extract(epoch from s.ends_at) * 1000)::bigint) order by s.ends_at desc, s.id desc), '[]'::jsonb)
      from (select t.id, t.user_id, t.slot, t.starts_at, t.ends_at from public.town_shows t
             where t.map_id = v_map and t.sink_id = 'round' and t.starts_at <= now() order by t.ends_at desc, t.id desc limit 4) s
      left join public.player_state ps on ps.user_id = s.user_id and ps.slot = s.slot),
    'offerings', v_off, 'now_ms', floor(extract(epoch from now()) * 1000)::bigint,
    'hunting', exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.ended_at is null),
    'level', public.hr_level_of(v_uid, p_slot),
    'powder', public.hr_town_sink_quote(v_uid, v_map, 'powder') || jsonb_build_object('mine', v_mine),
    -- ROUND-BONUS (1629-round-bonus.sql): the hours each round of the day adds and when the account's hours end; null while the switch is off
    'round', public.hr_town_sink_quote(v_uid, v_map, 'round') || jsonb_build_object('bonus', (
      select jsonb_build_object('pm', k.bonus_pm, 'hours', to_jsonb(k.bonus_hours), 'until_ms',
               (select floor(extract(epoch from max(h.until_at)) * 1000)::bigint from public.account_round_hours h where h.user_id = v_uid and h.until_at > now()))
        from public.hr_sink_rules k where k.sink_id = 'round' and k.bonus_pm is not null and k.bonus_hours is not null and public.hr_feature_on('round_bonus', v_uid))),
    'crier', public.hr_town_crier_quote(v_uid));
end $function$;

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
