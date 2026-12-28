-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3592-hero-back.sql — A HERO THAT FALLS ON BOLD COMES BACK (Tyler 2026-12-28, "Yes, all three")
--
-- STATUS: supabase/migration-notes/3592-hero-back.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), after 3591 (hr_danger_rules.back_s and back_drop, src/data/danger.js FALLEN).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- THE RULE. A hero that dies on a hunt whose Risk is Bold waits in town for back_s seconds (15 minutes), then walks back to its party by itself, on the same Risk.
-- The death is the death it always was: the session ends `died` in its own settle, with the XP and the Blessings it costs. What is new is what follows.
--   the Depth Limit   each death lowers the hunt's own (hunt_instances.depth_limit, never the player's setting) by back_drop, never under depth_limit_min
--   the last step     a death at depth_limit_min, unless a death that did lower it is still on the way back, has no Depth left to lower: that hero comes back, and the hunt keeps the safer
--                     Risk the death already set (src/data/danger.js RISKS afterDeath). `calm` on the row. So no party dies on Bold all night.
--   the whole party   when nobody is left, they wait for the last one's 15 minutes and go together
--   not at all        when the leader's setting sends everyone home on a death, off the Danger scale, in a boss room or the Tower, for a hero taken out of its party
--                     or told to leave, with the hours the player set used up; and the player may keep the hero in town (hr_hunt_back_cancel)
--   the party home    a hunt the others ended another way is over: the hero does what the player set for the end of a hunt, as on every end before this
-- Built as Keep Going is (1186-keep-going.sql): the hunt's after_done says `back`, the after-hunt sweep presses, and a press that cannot go falls back to
-- hr_hunt_resume, whole. The hero enters by the ONE door, hr_hunt_enter_for, with every check of it.
--
-- hr_hunt_back_of        NEW, internal: does this death bring the hero back, and with what (read by the settle and by hr_steady_after_wipe, so they agree)
-- hr_hunt_back_done, _fall, _press   NEW, internal: the outcome journalled; the end without a return; the return
-- hr_hunt_back_on        NEW, internal: a hero that came back sets the hunt's Risk again, once nobody else is on the way
-- hr_hunt_fell_leaving   NEW, trigger: a hero that fell with its Leave already pressed stays home
-- hr_hunt_back_cancel    NEW, client verb: the caller's own hero stays in town. Moves no value.
-- hr_hunt_resume, hr_hunt_after_sweep, hr_hunt_party_sweep, hr_party_alone, hr_account_quiet   one splice each, pinned
-- hr_hunt_instance_read   restated whole, its last image pinned (three splices deep since 1583)
-- hr_steady_after_wipe   restated: no plan is set to Steady while its party is coming back
--
-- EXPLOIT SURFACE: no client value is read but a slot and a key. No gold, item or XP moves here; what a hunt pays is the settle's, bounded as before. A return is a
-- Start the player could press by hand, later and at a lower Depth Limit. Races: the party's row, its heroes by seat, their accounts sorted, and everything is decided after.
-- COST: one partial index, empty unless a hero waits; one lookup by index for each hero a settle reads.
-- REVERSIBILITY: take each HERO-BACK block out, restore 2581's body, drop the functions, set after_done to a wait where it says `back`.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if not exists (select 1 from public.hr_danger_rules r where r.id and r.back_s >= 60 and r.back_drop >= 1) then
    raise exception 'PRECONDITION: apply 3591-bold-danger-danger-catalogue.generated.sql first (hr_danger_rules.back_s, back_drop)'; end if;
  if to_regprocedure('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)') is null or to_regprocedure('public.hr_keep_going_press(uuid)') is null then
    raise exception 'PRECONDITION: hr_hunt_enter_for and hr_keep_going_press must exist'; end if;
end $mig$;

-- WHAT CAME OF A HUNT'S END gains two states (1186's CHECK, restated with them): back (the hero waits to walk back), returned (it did)
do $mig$
begin
  if not exists (select 1 from pg_constraint where conname = 'hunt_sessions_after_ck' and conrelid = 'public.hunt_sessions'::regclass and strpos(pg_get_constraintdef(oid), '''returned''') > 0) then
    alter table public.hunt_sessions drop constraint if exists hunt_sessions_after_ck;
    alter table public.hunt_sessions add constraint hunt_sessions_after_ck
      check ((after_choice is null or after_choice ~ '^[a-z_]{1,24}$') and (after_skill is null or after_skill ~ '^[a-z_]{1,32}$')
         and (after_done is null or (jsonb_typeof(after_done) = 'object'
              and after_done->>'state' in ('resumed', 'waited', 'pending', 'started', 'keep', 'kept', 'back', 'returned')))) not valid;
    alter table public.hunt_sessions validate constraint hunt_sessions_after_ck;
  end if;
end $mig$;
create index if not exists hunt_sessions_after_back on public.hunt_sessions (instance_id) where (after_done->>'state') = 'back';

-- ── §1 THE RULE ──────────────────────────────────────────────────────────────
create or replace function public.hr_hunt_back_of(p_user uuid, p_slot int, p_session uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  v_s public.hunt_sessions%rowtype; v_i public.hunt_instances%rowtype; r public.hr_danger_rules%rowtype;
  v_limit int; v_hours int; v_left numeric; v_calm boolean; v_w jsonb := nullif(current_setting('hr.danger_window', true), '')::jsonb;
begin
  select * into v_s from public.hunt_sessions h where h.id = p_session and h.user_id = p_user and h.slot = p_slot;
  if v_s.id is null or v_s.end_reason is distinct from 'died' or v_s.ended_at is null or v_s.after_done is not null
     or current_setting('hr.fell_leaving', true) = p_session::text then return null; end if;
  select * into v_i from public.hunt_instances i where i.id = v_s.instance_id;
  select * into r from public.hr_danger_rules x where x.id;
  -- a Risk that fights to the end (Bold), on a hunting ground of the Danger scale, on an ordinary hunt
  if v_i.id is null or r.back_s is null or v_i.hunt_id is distinct from v_s.hunt_id
     or not exists (select 1 from public.hr_danger_stances st where st.risk = v_i.risk and not st.break_off)
     or not exists (select 1 from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id and g.deep_steps > 0)
     or not exists (select 1 from public.hr_session_modes m where m.mode_id = v_i.session_mode and m.is_default) then return null; end if;
  -- the hunt keeps the Risk it was opened on, and plays Steady after a fall: a death on it (risk_end) is what a death on Steady is, unless it belongs to the fall of a hero
  -- that fell on Bold and is still on the way. So a hunt left on Steady brings nobody back again
  if exists (select 1 from public.hr_danger_stances st where st.risk = v_s.risk_end and st.break_off)
     and not exists (select 1 from public.hunt_sessions o join public.hr_danger_stances st on st.risk = o.risk_end
                      where o.instance_id = v_i.id and o.id <> v_s.id and (o.after_done->>'state') = 'back' and not st.break_off)
     -- (one save closes its heroes by account and slot, not by who fell first: the one that fell on Bold may be next. hr.danger_window `ends`: the Risk each left on in this save)
     and not exists (select 1 from jsonb_each(case when v_w->>'instance' = v_i.id::text and jsonb_typeof(v_w->'ends') = 'object' then v_w->'ends' else '{}'::jsonb end) e
                      join public.hr_danger_stances st on st.risk = e.value->>'risk' where e.key <> v_s.id::text and not st.break_off) then return null; end if;
  -- the party's own setting for a death, and a hero no longer in the party it hunted with
  if public.hr_party_fall_together_of(p_user, p_slot, v_i.id) then return null; end if;
  if exists (select 1 from public.hunt_parties p where p.id = v_i.id) and public.hr_hunt_party_of(p_user, p_slot) is distinct from v_i.id then return null; end if;
  -- the hours the player set for this hunt, less the hours hunted and the wait
  if v_s.hours_limit is not null then
    v_left := v_s.hours_limit * 3600 - extract(epoch from v_s.ended_at - coalesce(v_s.hunt_from, v_s.entered_at)) - r.back_s;
    if v_left <= 0 then return null; end if;
    v_hours := greatest(public.hr_hunt_limit('hours_min'), least(v_s.hours_limit, round(v_left / 3600)))::int;
  end if;
  v_limit := coalesce(v_i.depth_limit, r.depth_limit_start);
  -- (one fall of several heroes is one fall: while a hero whose own death still lowered the limit is on the way, the others' are not calm either)
  v_calm := v_limit <= r.depth_limit_min
    and not exists (select 1 from public.hunt_sessions o where o.instance_id = v_i.id and o.id <> v_s.id and (o.after_done->>'state') = 'back'
                       and coalesce((o.after_done->>'calm')::boolean, false) = false);
  return jsonb_build_object('state', 'back', 'at', v_s.ended_at + make_interval(secs => r.back_s), 'hunt', v_s.hunt_id,
                            'from', v_limit, 'limit', greatest(r.depth_limit_min, v_limit - r.back_drop), 'calm', v_calm)
      || case when v_hours is not null then jsonb_build_object('hours', v_hours) else '{}'::jsonb end;
end $fn$;

-- A HERO THAT FELL ON ITS WAY OUT (the player had pressed Leave or picked another ground, and the death landed inside the exit window) was going home: it stays there. The
-- close clears the pressed Leave, so it is noted here for the same settle: transaction-local, and no client role can set it for the server's own statement.
create or replace function public.hr_hunt_fell_leaving()
returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
begin
  perform set_config('hr.fell_leaving', new.id::text, true);
  return new;
end $fn$;
drop trigger if exists hr_hunt_fell_leaving on public.hunt_sessions;
create trigger hr_hunt_fell_leaving before update of ended_at on public.hunt_sessions for each row
  when (old.ended_at is null and new.ended_at is not null and new.end_reason = 'died' and (old.leave_at is not null or old.change_at is not null)) execute function public.hr_hunt_fell_leaving();

-- Does the hero of `p_session` set its hunt's Risk again (hr_hunt_instance_read `back`)? It came back, by itself or by its player's own press before the time was up, not
-- calm, nobody else is on the way, and nobody has died there since. Asked on every settle, not only as it stands up: a hero still on the way then may be kept in town later.
create or replace function public.hr_hunt_back_on(p_user uuid, p_slot int, p_session uuid, p_instance uuid)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  return exists (select 1 from public.hunt_sessions d where d.user_id = p_user and d.slot = p_slot and (d.after_done->>'state') = 'returned'
                    and d.instance_id = p_instance and d.after_done->>'session' = p_session::text and coalesce((d.after_done->>'calm')::boolean, false) = false
                  union all
                  select 1 from public.hunt_sessions d where d.instance_id = p_instance and d.user_id = p_user and d.slot = p_slot and d.id <> p_session
                    and (d.after_done->>'state') = 'back' and coalesce((d.after_done->>'calm')::boolean, false) = false)
     and not exists (select 1 from public.hunt_sessions o where o.instance_id = p_instance and not (o.user_id = p_user and o.slot = p_slot) and (o.after_done->>'state') = 'back')
     and not exists (select 1 from public.hunt_sessions l join public.hunt_sessions n on n.id = p_session
                      where l.instance_id = p_instance and l.end_reason = 'died' and l.ended_at > n.entered_at);
end $fn$;

create or replace function public.hr_hunt_back_done(p_uid uuid, p_slot int, p_session uuid, p_done jsonb)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
begin
  update public.hunt_sessions set after_done = p_done where id = p_session and (after_done->>'state') = 'back';
  if found then
    insert into public.player_ledger (user_id, slot, kind, intent, meta)
      values (p_uid, p_slot, 'hunt', 'hero_back', p_done || jsonb_build_object('hunt_session', p_session));
  end if;
end $fn$;

-- No return: what the end of a hunt does without one (hr_hunt_resume, whole), and why on the row.
create or replace function public.hr_hunt_back_fall(p_uid uuid, p_slot int, p_session uuid, p_why text)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
begin
  if not exists (select 1 from public.hunt_sessions where id = p_session and (after_done->>'state') = 'back') then return; end if;
  perform public.hr_hunt_resume(p_uid, p_slot, p_session, 'died', 0);
  update public.hunt_sessions set after_done = coalesce(after_done, '{}'::jsonb) || jsonb_build_object('back', p_why) where id = p_session;
  insert into public.player_ledger (user_id, slot, kind, intent, meta)
    values (p_uid, p_slot, 'hunt', 'hero_back', jsonb_build_object('state', 'stayed', 'why', p_why, 'hunt_session', p_session, 'at', now()));
end $fn$;

-- THE RETURN of every hero of one hunt that is due. Answers how many went, or null when the party's row is held by another press (the next minute).
create or replace function public.hr_hunt_back_press(p_instance uuid)
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_s public.hunt_sessions%rowtype; v_party public.hunt_parties%rowtype; r public.hr_danger_rules%rowtype;
  v_x jsonb; v_hand uuid; v_open boolean; v_n int := 0; v_inst uuid; v_limit int; v_ended timestamptz;
begin
  -- THE LOCKS, the house order (a party's Start, hr_hunt_party_start): the party, its waiting heroes by seat, then every account and network the entries below count
  -- against, each sorted. Everything below is read after them.
  if exists (select 1 from public.hunt_parties p where p.id = p_instance) then
    select * into v_party from public.hunt_parties p where p.id = p_instance for update skip locked;
    if not found then return null; end if;
  end if;
  for v_s in select * from public.hunt_sessions h where h.instance_id = p_instance and (h.after_done->>'state') = 'back' and h.ended_at is not null order by h.seat, h.user_id, h.slot loop
    perform public.hr_hunt_lock(v_s.user_id, v_s.slot);
  end loop;
  if v_party.id is not null then perform public.hr_play_lock_seats(v_party.id); end if;
  select * into r from public.hr_danger_rules x where x.id;

  -- WHO STILL COMES BACK: a hero the player moved first (a hunt since, a job set) made its own choice; one that left the party, or whose party moved on, stays
  for v_s in select * from public.hunt_sessions h where h.instance_id = p_instance and (h.after_done->>'state') = 'back' and h.ended_at is not null order by h.user_id, h.slot loop
    -- (its player sent it back to this very hunt before the time was up: it is back)
    select n.id into v_hand from public.hunt_sessions n where n.user_id = v_s.user_id and n.slot = v_s.slot and n.instance_id = p_instance and n.entered_at > v_s.entered_at and n.ended_at is null;
    if v_hand is not null then
      perform public.hr_hunt_back_done(v_s.user_id, v_s.slot, v_s.id, jsonb_build_object('state', 'returned', 'why', 'by_hand', 'hunt', v_s.hunt_id, 'session', v_hand,
        'limit', (v_s.after_done->>'limit')::int, 'calm', coalesce((v_s.after_done->>'calm')::boolean, false), 'at', now()));
    elsif exists (select 1 from public.hunt_sessions n where n.user_id = v_s.user_id and n.slot = v_s.slot and n.entered_at > v_s.entered_at)
       or coalesce((select ps.active_kind from public.player_state ps where ps.user_id = v_s.user_id and ps.slot = v_s.slot), 'gone') <> 'idle' then
      perform public.hr_hunt_back_done(v_s.user_id, v_s.slot, v_s.id, jsonb_build_object('state', 'waited', 'why', 'moved_on', 'at', now()));
    elsif public.hr_hunt_party_of(v_s.user_id, v_s.slot) is distinct from v_party.id or v_party.id is not null and (v_party.closed_at is not null or v_party.hunt_id is distinct from v_s.hunt_id) then
      perform public.hr_hunt_back_fall(v_s.user_id, v_s.slot, v_s.id, 'party_moved');
    elsif (v_s.after_done->>'at')::timestamptz < now() - interval '1 hour' then
      -- (a server that was down: an hour late is another evening, not this hunt)
      perform public.hr_hunt_back_fall(v_s.user_id, v_s.slot, v_s.id, 'stale');
    end if;
  end loop;

  v_open := exists (select 1 from public.hunt_sessions h where h.instance_id = p_instance and h.ended_at is null);
  if not v_open then
    -- NOBODY IS OUT: the hunt ended when its last hero did. Another end than a death was the party's own, and it stands.
    select max(h.ended_at) into v_ended from public.hunt_sessions h where h.instance_id = p_instance;
    if exists (select 1 from public.hunt_sessions h where h.instance_id = p_instance and h.ended_at = v_ended and h.end_reason <> 'died') then
      for v_s in select * from public.hunt_sessions h where h.instance_id = p_instance and (h.after_done->>'state') = 'back' order by h.user_id, h.slot loop
        perform public.hr_hunt_back_fall(v_s.user_id, v_s.slot, v_s.id, 'over');
      end loop;
      return 0;
    end if;
    -- ...and a party that fell whole goes together, once the last of them is due
    if exists (select 1 from public.hunt_sessions h where h.instance_id = p_instance and (h.after_done->>'state') = 'back' and (h.after_done->>'at')::timestamptz > now()) then return 0; end if;
  end if;

  -- (the lowest limit any of them carries: the hunt's own, which each death lowered)
  select min((h.after_done->>'limit')::int) into v_limit from public.hunt_sessions h where h.instance_id = p_instance and (h.after_done->>'state') = 'back';
  for v_s in select * from public.hunt_sessions h
              where h.instance_id = p_instance and (h.after_done->>'state') = 'back' and (h.after_done->>'at')::timestamptz <= now() order by h.seat, h.user_id, h.slot loop
    -- THE ONE DOOR: the bag as the hero's own Start packs it, the Setup it has now, the hours left
    v_x := public.hr_hunt_enter_for(v_s.user_id, v_s.slot, v_s.hunt_id, public.hr_hunt_saved_bag(v_s.user_id, v_s.slot), public.hr_hunt_active_set(v_s.user_id, v_s.slot),
                                    (v_s.after_done->>'hours')::int);
    if coalesce(v_x->>'ok', 'false') = 'true' then
      -- a hunt that started again froze the player's own Depth Limit: this night's lower one goes on
      select h.instance_id into v_inst from public.hunt_sessions h where h.id = (v_x->>'session_id')::uuid;
      update public.hunt_instances i set depth_limit = v_limit, danger = least(i.danger, public.hr_danger_deepest(i.hunt_id, i.risk, v_limit)),
                                         danger_top = least(i.danger_top, public.hr_danger_deepest(i.hunt_id, i.risk, v_limit))
       where i.id = v_inst and i.world is null and i.risk is not null and i.depth_limit > v_limit;
      perform public.hr_hunt_back_done(v_s.user_id, v_s.slot, v_s.id, jsonb_build_object('state', 'returned', 'hunt', v_s.hunt_id, 'session', v_x->'session_id',
        'limit', v_limit, 'calm', coalesce((v_s.after_done->>'calm')::boolean, false), 'at', now()));
      v_n := v_n + 1;
    elsif v_x->>'error' in ('hunts_paused', 'rate_limited') then
      continue;                                                       -- the next minute asks again
    else
      perform public.hr_hunt_back_fall(v_s.user_id, v_s.slot, v_s.id, coalesce(v_x->>'error', 'refused'));
    end if;
  end loop;
  return v_n;
end $fn$;

-- THE PLAYER'S OWN: the hero stays in town, and does what was set for the end of a hunt.
create or replace function public.hr_hunt_back_cancel(p_slot int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'hunt_back_cancel'; v_uid uuid := auth.uid(); v_r jsonb; v_party uuid; v_id uuid;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_party := public.hr_hunt_party_of(v_uid, p_slot);
  if v_party is not null then perform 1 from public.hunt_parties where id = v_party for update; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  select h.id into v_id from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and (h.after_done->>'state') = 'back' order by h.entered_at desc, h.id limit 1;
  if v_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_waiting')); end if;
  perform public.hr_hunt_back_fall(v_uid, p_slot, v_id, 'stayed');
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  v_r := jsonb_build_object('ok', true);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

-- ── §2 THE SPLICES: each function's one image, pinned; a second apply finds its own mark and leaves it ──
do $mig$
declare v_def text; v_md5 text; v_n int; r record;
begin
  for r in select * from (values
    ('public.hr_hunt_resume(uuid,integer,uuid,text,bigint)', 'b60cad0cca0b20b410b30c27dfc5b0ee', 1,
      $o$  -- KEEP-GOING (1186-keep-going.sql): the company's switch is on$o$,
      $n$  -- HERO-BACK (3592-hero-back.sql): a hero that fell on Bold waits, then walks back by itself (hr_hunt_back_press, the after-hunt sweep), and this hunt's own
  -- Depth Limit drops now. A return that cannot go runs this body again (the hunt then carries `back`), whole.
  if p_end = 'died' then
    v_done := public.hr_hunt_back_of(p_user, p_slot, p_session);
    if v_done is not null then
      update public.hunt_sessions set after_done = v_done where id = p_session;
      update public.hunt_instances i set depth_limit = (v_done->>'limit')::int
        from public.hunt_sessions h where h.id = p_session and i.id = h.instance_id and i.depth_limit is distinct from (v_done->>'limit')::int;
      return;
    end if;
  end if;
  -- KEEP-GOING (1186-keep-going.sql): the company's switch is on$n$),
    ('public.hr_hunt_after_sweep(integer)', '2342d7e0564f69f5526e7c24ca443059', 1,
      $o$  return v_n;$o$,
      $n$  -- HERO-BACK (3592-hero-back.sql): the heroes that fell on Bold and are due, one hunt at a time (hunt_sessions_after_back)
  for v_id in select s.instance_id from public.hunt_sessions s
               where (s.after_done->>'state') = 'back' and s.ended_at is not null and (s.after_done->>'at')::timestamptz <= now()
               group by s.instance_id order by min(s.ended_at) limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if coalesce(public.hr_hunt_back_press(v_id), 0) > 0 then v_n := v_n + 1; end if;
    exception when others then
      -- one hunt's return can never stop the others': its heroes stay waiting, and an hour on they do without one
      raise warning 'hr_hunt_after_sweep: hero back % for hunt %', sqlerrm, v_id;
    end;
  end loop;
  return v_n;$n$),
    -- a hero on its way back keeps its seat, as one hunting does, and its party stays open
    ('public.hr_hunt_party_sweep(integer)', '50a4411a716595a2c3dd0a423f3d7e43', 2,
      $o$h.slot = m.slot and h.ended_at is null)$o$,
      $n$h.slot = m.slot and (h.ended_at is null or (h.after_done->>'state') = 'back' /* HERO-BACK (3592-hero-back.sql) */))$n$),
    ('public.hr_party_alone(uuid,uuid,integer)', '6f3200ff77a2945710859b8414e285b4', 1,
      $o$h.instance_id = p.id and h.ended_at is null)$o$,
      $n$h.instance_id = p.id and (h.ended_at is null or (h.after_done->>'state') = 'back' /* HERO-BACK (3592-hero-back.sql) */))$n$),
    ('public.hr_account_quiet(uuid,boolean)', '3503e7d259e4782a34a34c95a7691433', 1,
      $o$(after_done->>'state') in ('pending', 'keep')$o$,
      $n$(after_done->>'state') in ('pending', 'keep', 'back' /* HERO-BACK (3592-hero-back.sql) */)$n$)
  ) x(sig, pin, n, a, b) loop
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    if strpos(v_def, 'HERO-BACK (3592-hero-back.sql)') > 0 then continue; end if;
    v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
    if v_md5 <> r.pin then raise exception 'PIN: % is neither the image this file was cut from nor its own: md5 % - another file moved it; re-derive', r.sig, v_md5; end if;
    v_n := (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a);
    if v_n <> r.n then raise exception 'SPLICE: % holds its anchor % times, not %', r.sig, v_n, r.n; end if;
    execute replace(v_def, r.a, r.b);
  end loop;
  v_md5 := md5(regexp_replace(replace(pg_get_functiondef('public.hr_steady_after_wipe()'::regprocedure), chr(13), ''), '[[:space:]]+', ' ', 'g'));
  if v_md5 <> '6de7b4a49723b8b41ae2c2549646f856' and strpos(pg_get_functiondef('public.hr_steady_after_wipe()'::regprocedure), 'HERO-BACK (3592-hero-back.sql)') = 0 then
    raise exception 'PIN: hr_steady_after_wipe moved: md5 %; re-derive', v_md5; end if;
end $mig$;
do $mig$
declare v_md5 text;
begin
  v_md5 := md5(regexp_replace(replace(pg_get_functiondef('public.hr_hunt_instance_read(uuid,integer)'::regprocedure), chr(13), ''), '[[:space:]]+', ' ', 'g'));
  if v_md5 <> '1c251c3c1e716102f14e16cb97650d5c' and strpos(pg_get_functiondef('public.hr_hunt_instance_read(uuid,integer)'::regprocedure), 'HERO-BACK (3592-hero-back.sql)') = 0 then
    raise exception 'PIN: hr_hunt_instance_read moved: md5 %; re-derive', v_md5; end if;
end $mig$;

CREATE OR REPLACE FUNCTION public.hr_hunt_instance_read(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_role text;
  v_s    public.hunt_sessions%rowtype;
  v_i    public.hunt_instances%rowtype;
begin
  -- PARTY-LEADER (2026-11-01-party-leader-density.sql): each member says whether it leads the instance's party.
  -- DENSITY-BOUNDS (2026-11-16-hunt-density-bounds.sql): every member plays the density frozen on the instance
  -- (its options.density overlaid), the one the settle bounds count; NULL (opened before the freeze) = as stored.
  -- SETTLE-COST (2027-02-02-settle-cost.sql): each member's `state` is its ENGINE INPUTS (hr_hunt_member_state),
  -- never its whole envelope: the engine reads eleven fields of it, and nine envelopes a settle were its cost.
  -- RETIRE-TIER-CHAIN (1072-retire-tier-chain.sql): no tier and no scale; off the Danger scale a member plays the ground's rows as written.
  -- TARGET-KIND (2027-04-22-target-kind.sql): RESTATED WHOLE (the two splices below folded in). Each member's options carry its own
  -- First target on this ground (options.target_kind, hunt-spawn.js heroSetup), read afresh every settle, never frozen.
  -- SESSION-MODES (2027-04-23-session-modes.sql): the instance carries the session mode the server froze at its start (session_mode),
  -- the engine's only source of it (hunt-settle.js; none, or one it has no row for, and it proposes nothing).
  -- TOWER-CLIMB (2027-04-24-tower-climb.sql): the instance carries the Burning Tower's floor whose room stands or stands next (tower_floor:
  -- hr_tower_floor_of, the server's own record), the engine's only source of it; null on every other ground.
  -- LEVER-HORIZON (1005-lever-horizon.sql): RESTATED WHOLE. The First target is the member read's (the window's setup, held past a
  -- lever inside the seed horizon), still only a kind the ground fields; its key is dropped from the session, which is byte-identical.
  -- TRAIT-PIECES (1071-trait-pieces.sql): RESTATED WHOLE (1053-lever-gates.sql's body and 1056-danger-scale.sql's splice folded in). Each
  -- member carries the pieces it wears (worn_traits, worn_signature) and what its Trait roll reads (drops); the instance whether the roll
  -- is on (trait_drops). Each is null or false while its switch is off, so the engine plays and rolls exactly what it always did.
  -- PERSONAL-LOOT (1076-personal-loot.sql): RESTATED WHOLE (1071's body with 1074-inner-flame-luck.sql's splice folded in). The instance
  -- carries its own loot rule (personal_loot: hunt_instances.personal_loot, frozen from the switch when its hunt began on its ground by the
  -- trigger hr_hunt_loot_freeze), the engine's only source of it (hunt-settle.js); false while the switch is off: every kill rolls as before.
  -- WORN-IMBUES (1077-worn-imbues.sql): RESTATED WHOLE (1076's body). Each member carries the imbuements it wears (worn_imbues:
  -- hr_worn_imbues_of, the server's own hero_worn_imbue rows on a worn piece, msLeft at its session's settled_to); the engine plays each
  -- to settled_to + msLeft, one instant on both doors. Null while the switch imbuements is off: the engine plays none, as before.
  -- SIGNATURE-DROPS (1157-signature-drops.sql): RESTATED WHOLE (1077's body with 1117-boss-room-risk.sql's splice folded in). The instance
  -- carries whether its kills roll Signatures (signature_drops: the switch signatures); false while it is off, so the engine rolls none.
  -- PARTY-GUIDE (1369-party-guide.sql): RESTATED WHOLE (1157's body). A member's Level XP windows are its session's (hr_hunt_xp_windows): the
  -- live events', and its party's Drillmaster's beside them.
  -- HERO-BACK (3592-hero-back.sql): RESTATED WHOLE (1583's body and the splices since folded in), with `back` the one line added.
  -- GROUND-WEEKENDS (1583-ground-weekends.sql): RESTATED WHOLE (1369's body). Each member carries its ground weekend's windows (live_finds).
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role in ('anon', 'authenticated', 'service_role') then
    raise exception 'hr_hunt_instance_read: not callable by %', v_role using errcode = '42501';
  end if;
  if p_user is null or p_slot is null then return null; end if;
  select * into v_s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null;
  if not found then return jsonb_build_object('open', false); end if;
  select * into v_i from public.hunt_instances i where i.id = v_s.instance_id;
  if not found then return jsonb_build_object('open', false); end if;
  return jsonb_build_object(
    'open', true,
    'instance', jsonb_build_object(
      'id', v_i.id, 'hunt', v_i.hunt_id, 'kind', v_i.kind, 'world', v_i.world, 'world_swing', v_i.world_swing,
      'density', v_i.density,
      'session_mode', v_i.session_mode,
      'tower_floor', public.hr_tower_floor_of(v_i.id),
      -- CLAN-BOSS (2785-clan-boss.sql): the attacks this clan has Broken, null on every other ground: the engine leaves them out.
      'broken_attacks', case when v_i.session_mode = 'clan_boss' then public.hr_clan_boss_broken(p_user) end,
      -- PARTY-HOLD (2026-12-08-party-hold.sql): the seat whose tank holds every lap (hunt_parties.hold_seat), null = take turns.
      'hold_seat', (select public.hr_party_hold_played(p, v_i.settled_to) from public.hunt_parties p where p.id = v_i.id and p.closed_at is null),
      -- DEPLOY-NO-FORFEIT (2026-12-11-hunt-deploy-no-forfeit.sql): the catalogue's world shape; an engine of another proposes nothing.
      'world_shape', (select jsonb_build_object('v', w.version, 's', w.shape) from public.hr_hunt_world_shape w where w.id),
      'settled_to_ms', ceil(extract(epoch from v_i.settled_to) * 1000)::bigint,
      'next_swing_at_ms', ceil(extract(epoch from v_i.next_swing_at) * 1000)::bigint,
      'enabled', coalesce((select c.enabled from public.hr_hunt_config c where c.id), false),
      -- TRAIT-PIECES (1071-trait-pieces.sql): whether this window's kills roll Traits (the switch trait_drops; hunt-settle.js traitDropsOf).
      'trait_drops', public.hr_flag_on('trait_drops'),
      -- SIGNATURE-DROPS (1157-signature-drops.sql): whether this window's kills roll Signatures (the switch signatures; hunt-settle.js
      -- signatureDropsOf).
      'signature_drops', public.hr_flag_on('signatures'),
      -- HEARTH-MOLDS (2672-hearth-molds.sql): whether this window's kills roll Hearth Molds (the switch hearth_molds, on a ground that lands them;
      -- hunt-settle.js moldDropsOf).
      'hearth_molds', public.hr_mold_drops_on(v_i.hunt_id),
      -- INNER-FLAME (1074-inner-flame-luck.sql): the Remains items the company fires burn (hr_flame_fuel), null while the switch inner_flame
      -- is off (hunt-settle.js flameDropsOf): the edge names each one a hero picks up only then, and only these. TRADE-SPARE (lane/sig-flame,
      -- the Coordinator's playtest: Keep full burned the Bones a rune job needs): a Remains a trade recipe makes things from (hr_trade_recipes
      -- inputs: Bones, Big Bones, Grave Dust) never goes on the fire by the stoke rule; the Hearth's Burn (hr_flame_burn) still takes it by hand.
      'flame', case when public.hr_flag_on('inner_flame') then (select coalesce(jsonb_agg(f.item_id order by f.item_id), '[]'::jsonb) from public.hr_flame_fuel f
                                                                where not exists (select 1 from public.hr_trade_recipes r where r.inputs ? f.item_id)) end,
      -- PERSONAL-LOOT (1076-personal-loot.sql): whether this instance's kills roll personal loot (its frozen rule; hunt-settle.js personalLoot).
      'personal_loot', v_i.personal_loot,
      -- THE INSTANCE'S KEYED SEED SECRET (hunt-seed.js): reachable by the engine only.
      'secret', public.hr_seed(null, 0, 'hunt:' || v_i.id::text)::text),
    'members', coalesce((select jsonb_agg(jsonb_build_object(
                 'user', h.user_id, 'slot', h.slot, 'seat', h.seat, 'unit_id', h.unit_id,
                 -- LEAVE-TOGETHER (2026-12-18-party-leave-together.sql): the member's own box (combat-sim.js cascadeFrom).
                 'leave_together', public.hr_party_leave_together_of(h.user_id, h.slot, v_i.id),
                 -- FALL-TOGETHER (1913-party-fall-together.sql): the same leader's answer for a companion's death or full bag.
                 'fall_together', public.hr_party_fall_together_of(h.user_id, h.slot, v_i.id),
                 -- HERO-BACK (3592-hero-back.sql): a hero back in the hunt it fell from sets the hunt's own Risk again (combat-sim.js)
                 'back', public.hr_hunt_back_on(h.user_id, h.slot, h.id, v_i.id),
                 -- KICKED: still hunting in its party's instance but no longer seated in that party: only the leader's
                 -- hr_hunt_party_kick does that (Leave party and Disband refuse while hunting, the sweep skips
                 -- hunters). Its end sends nobody home (Coordinator ruling 2026-10-23).
                 'kicked', exists (select 1 from public.hunt_parties p where p.id = v_i.id)
                           and not exists (select 1 from public.hunt_party_members pm
                                            where pm.party_id = v_i.id and pm.user_id = h.user_id and pm.slot = h.slot),
                 -- THE PARTY LEADER (hunt_parties.leader_*; a party instance's id is its party's): its density sets the pull.
                 'leads', exists (select 1 from public.hunt_parties p where p.id = v_i.id and p.closed_at is null
                                    and p.leader_user = h.user_id and p.leader_slot = h.slot),
                 'session', case when v_i.density is null then mr.r
                                 else jsonb_set(mr.r, '{options}', coalesce(mr.r->'options', '{}'::jsonb) || jsonb_build_object('density', v_i.density)
                                   -- DANGER-SCALE (1056-danger-scale.sql): the stance and start step the instance froze, null on a tier hunt (overlaid last)
                                   -- BOSS-ROOM-RISK (1117-boss-room-risk.sql): a boss room's frozen Risk, its step null
                                   || jsonb_build_object('risk', coalesce(v_i.risk, v_i.room_risk), 'danger', v_i.danger)
                                   -- DEPTH-LIMIT (1929-depth-limit.sql): how deep Bold may go, the limit the instance froze; null plays the start
                                   || jsonb_build_object('depth_limit', v_i.depth_limit)) end,
                 -- LIVE-EVENTS (2027-03-22-live-events.sql): the member's own Level XP windows from the instance's clock to an hour past now
                 -- (hr_live_xp_windows: its switches, its ground, summed and capped); [] when none, so the engine sets no hook.
                 'live_xp', public.hr_hunt_xp_windows(h.id, h.user_id, v_i.hunt_id, v_i.settled_to, now() + interval '1 hour'),
                 -- GROUND-WEEKENDS (1583-ground-weekends.sql): how much likelier this hero's Rares are here, the same windows (hr_live_find_windows);
                 -- [] when none, so the engine sets no hook.
                 'live_finds', public.hr_live_find_windows(h.user_id, v_i.hunt_id, v_i.settled_to, now() + interval '1 hour'),
                 -- ROUND-BONUS (1629-round-bonus.sql): the hours of party damage this member's account bought, the same windows (hr_round_windows);
                 -- [] when none, so the engine sets no hook.
                 'round_bonus', public.hr_round_windows(h.user_id, v_i.settled_to, now() + interval '1 hour'),
                 -- BOSS-DAILY (2027-04-25-boss-daily.sql): in a keyed hall, whether this hero's daily prize is still to take today
                 -- (hr_boss_prize_left: no player_boss_loot_day row of today's); null on every other hunt. The engine rolls only on true.
                 'prize_left', public.hr_boss_prize_left(h.user_id, h.slot, v_i.hunt_id),
                 -- ...and whether that roll is this hero's FIRST on the boss, ever (hr_boss_prize_first): the engine makes it a sure one.
                 'prize_first', public.hr_boss_prize_first(h.user_id, h.slot, v_i.hunt_id),
                 -- TRAIT-PIECES (1071-trait-pieces.sql): the Traits of the pieces this hero wears ([{ id, rank }]) and the Signature of the first
                 -- one it put on, the server's own rows only; and what its Trait roll reads at this window's start (pity, luck). Null while dark.
                 'worn_traits', public.hr_worn_traits_of(h.user_id, h.slot),
                 'worn_signature', public.hr_worn_signature_of(h.user_id, h.slot),
                 -- WORN-IMBUES (1077-worn-imbues.sql): the imbuements this hero wears ([{ id, band, msLeft }], hr_worn_imbues_of). Null while dark.
                 'worn_imbues', public.hr_worn_imbues_of(h.user_id, h.slot),
                 'drops', public.hr_trait_drops_of(h.user_id, h.slot),
                 'mold', public.hr_mold_read(h.user_id, h.slot),
                 -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): with Storage's room beside the bag's (hr_hunt_room_of)
                 'state', public.hr_hunt_room_of(h.id, h.user_id, public.hr_hunt_member_state(h.user_id, h.slot)))
                 order by h.user_id, h.slot)
               from public.hunt_sessions h cross join lateral (select public.hr_hunt_member_read(h) as r0 offset 0) m0
               -- TARGET-KIND: the member's OWN First target on this ground (LEVER-HORIZON: the window's, from the member read), only a kind
               -- the catalogue holds there; none, no key. Any options.target_kind is dropped first (hr_action_set_options refuses the key;
               -- this read does not lean on that alone), and so is the member read's own target_kind key.
               cross join lateral (select jsonb_set(m0.r0 - 'target_kind', '{options}', (coalesce(m0.r0->'options', '{}'::jsonb) - 'target_kind') || coalesce(
                   (select jsonb_build_object('target_kind', g.monster_id) from public.hr_hunt_ground_spawns g
                     where g.hunt_id = v_i.hunt_id and g.monster_id = m0.r0->>'target_kind'), '{}'::jsonb)) as r offset 0) mr
              where h.instance_id = v_i.id and h.ended_at is null), '[]'::jsonb),
    'now_ms', floor(extract(epoch from now()) * 1000)::bigint);
end $function$;

create or replace function public.hr_steady_after_wipe()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- STEADY-AFTER-WIPE (2581-steady-after-a-wipe.sql). hunt_sessions.risk_from is the Risk the hunt was entered on (hr_danger_end_stamp).
  if exists (select 1 from public.hunt_sessions h where h.instance_id = new.instance_id and h.id <> new.id
                and (h.ended_at is null or (h.ended_at = new.ended_at and h.end_reason <> 'died'))) then return null; end if;
  -- HERO-BACK (3592-hero-back.sql): the party is coming back on the same Risk, at a lower Depth Limit. Once there is no Depth left to lower, this rule stands.
  if (public.hr_hunt_back_of(new.user_id, new.slot, new.id)->>'calm')::boolean = false then return null; end if;
  with fell as (
    select hp.user_id, hp.slot from public.hero_plans hp
     where hp.risk = 'bold' and exists (select 1 from public.hunt_sessions h where h.instance_id = new.instance_id and h.hunt_id = new.hunt_id and h.user_id = hp.user_id
                                           and h.slot = hp.slot and h.end_reason = 'died' and h.risk_from = 'bold' and h.entered_at < new.ended_at and h.ended_at > new.entered_at
                                           and not exists (select 1 from public.hunt_sessions l where l.user_id = h.user_id and l.slot = h.slot and l.id <> h.id and l.entered_at >= h.ended_at))
     order by hp.user_id, hp.slot for update skip locked),
  steady as (update public.hero_plans hp set risk = 'steady' from fell f where hp.user_id = f.user_id and hp.slot = f.slot returning hp.user_id, hp.slot),
  seen as (select s.user_id, s.slot from public.player_state s join steady d using (user_id, slot) order by s.user_id, s.slot for update of s skip locked)
  update public.player_state s set version = s.version + 1 from seen w
   where s.user_id = w.user_id and s.slot = w.slot and not (s.user_id = new.user_id and s.slot = new.slot);   -- the hero that ends here is told by its own settle
  return null;
end $fn$;

-- ── §3 WHO MAY CALL WHAT ─────────────────────────────────────────────────────
revoke all on function public.hr_hunt_back_of(uuid, int, uuid), public.hr_hunt_back_on(uuid, int, uuid, uuid), public.hr_hunt_back_done(uuid, int, uuid, jsonb),
  public.hr_hunt_back_fall(uuid, int, uuid, text), public.hr_hunt_back_press(uuid), public.hr_hunt_fell_leaving(), public.hr_steady_after_wipe() from public, anon, authenticated, service_role;
revoke all on function public.hr_hunt_back_cancel(int, uuid) from public, anon, service_role;
grant execute on function public.hr_hunt_back_cancel(int, uuid) to authenticated;
do $mig$
declare v_role text; v_fn text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach v_fn in array array['hr_hunt_back_of(uuid,int,uuid)', 'hr_hunt_back_on(uuid,int,uuid,uuid)', 'hr_hunt_back_done(uuid,int,uuid,jsonb)', 'hr_hunt_back_fall(uuid,int,uuid,text)',
                                'hr_hunt_back_press(uuid)', 'hr_hunt_back_cancel(int,uuid)'] loop
      execute format('revoke all on function public.%s from %I', v_fn, v_role);
    end loop;
  end loop;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_hunt_back_cancel';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_hunt_back_cancel', 'p_slot integer, p_idem uuid', 'authenticated',
   'added 3592 (hero-back): the caller''s own fallen hero stays in town instead of walking back to its hunt; own slot, idempotent, the hunt gate; moves no value');

-- ── §4 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) a death on Bold at Depth Limit 30: back in back_s, the hunt's limit 25, the player's setting untouched. (b) the next at the lowest limit, with the first on its way:
--     not calm. (c) at the lowest limit with nobody on the way: calm, and the plans go to Steady; before it they stay on Bold. (d) Steady, and a hero that was leaving, bring
--     nobody back. (e) the verb is the player's alone and refuses a hero that is not waiting. (f) a second apply writes the same.
do $chk$
declare v_u constant uuid := '000000c0-0000-4000-a000-000000003579'; v_inst uuid := gen_random_uuid(); v_g text; v_t timestamptz := date_trunc('second', now()); v jsonb; v_id uuid[]; v_role text; r record;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_hunt_back_press(uuid)', 'execute') or has_function_privilege(v_role, 'public.hr_hunt_back_fall(uuid,integer,uuid,text)', 'execute')
       or has_function_privilege(v_role, 'public.hr_hunt_back_done(uuid,integer,uuid,jsonb)', 'execute') or has_function_privilege(v_role, 'public.hr_hunt_back_of(uuid,integer,uuid)', 'execute') then
      raise exception 'hero-back §4(e): % runs an internal function', v_role; end if;
    if has_function_privilege(v_role, 'public.hr_hunt_back_cancel(integer,uuid)', 'execute') <> (v_role = 'authenticated') then
      raise exception 'hero-back §4(e): the verb''s grant to % is wrong', v_role; end if;
  end loop;
  select g.hunt_id into v_g from public.hr_danger_grounds g where g.deep_steps > 0 order by g.hunt_id limit 1;
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) select v_u, n from generate_series(0, 2) n;
    insert into public.hero_plans (user_id, slot, risk, depth_limit) select v_u, n, 'bold', 30 from generate_series(0, 2) n;
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_inst, v_g, 'party', v_t, v_t);
    insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, entered_at, hunt_from, settled_to, next_swing_at)
      select v_u, n, v_g, v_inst, v_t, v_t, v_t, v_t from generate_series(0, 2) n;
    select array_agg(h.id order by h.slot) into v_id from public.hunt_sessions h where h.instance_id = v_inst;
    update public.hunt_instances set risk = 'bold', danger = 0, danger_top = 0, depth_limit = 30 where id = v_inst;
    -- (a)
    update public.hunt_sessions set ended_at = v_t + interval '1 minute', end_reason = 'died' where id = v_id[1];
    perform public.hr_hunt_resume(v_u, 0, v_id[1], 'died', 0);
    select h.after_done || jsonb_build_object('now', i.depth_limit, 'plan', hp.depth_limit) into v
      from public.hunt_sessions h join public.hunt_instances i on i.id = h.instance_id join public.hero_plans hp on hp.user_id = h.user_id and hp.slot = h.slot where h.id = v_id[1];
    if v->>'state' <> 'back' or v->>'now' <> '25' or v->>'limit' <> '25' or v->>'plan' <> '30' or (v->>'calm')::boolean
       or (v->>'at')::timestamptz <> v_t + interval '1 minute' + make_interval(secs => (select x.back_s from public.hr_danger_rules x where x.id)) then raise exception 'hero-back §4(a): %', v; end if;
    -- (b)
    update public.hunt_instances set depth_limit = 20 where id = v_inst;
    update public.hunt_sessions set ended_at = v_t + interval '2 minutes', end_reason = 'died' where id = v_id[2];
    perform public.hr_hunt_resume(v_u, 1, v_id[2], 'died', 0);
    select h.after_done into v from public.hunt_sessions h where h.id = v_id[2];
    if v->>'state' <> 'back' or v->>'limit' <> '20' or (v->>'calm')::boolean then raise exception 'hero-back §4(b): %', v; end if;
    -- (c)
    update public.hunt_sessions set after_done = jsonb_build_object('state', 'waited') where id = any (v_id[1:2]);
    update public.hunt_sessions set ended_at = v_t + interval '3 minutes', end_reason = 'died' where id = v_id[3];
    perform public.hr_hunt_resume(v_u, 2, v_id[3], 'died', 0);
    select h.after_done || jsonb_build_object('plans', (select string_agg(hp.risk, ',') from public.hero_plans hp where hp.user_id = v_u)) into v from public.hunt_sessions h where h.id = v_id[3];
    if v->>'state' <> 'back' or not (v->>'calm')::boolean or v->>'plans' <> 'steady,steady,steady' then raise exception 'hero-back §4(c): %', v; end if;
    -- (d)
    for r in select * from (values ('steady', false), ('bold', true)) x(risk, leaving) loop
      update public.hunt_sessions set after_done = null, ended_at = null, end_reason = null, leave_at = case when r.leaving then v_t end where id = v_id[3];
      update public.hunt_instances set risk = r.risk where id = v_inst;
      update public.hunt_sessions set ended_at = v_t + interval '3 minutes', end_reason = 'died', leave_at = null where id = v_id[3];
      if public.hr_hunt_back_of(v_u, 2, v_id[3]) is not null then raise exception 'hero-back §4(d): % leaving % came back', r.risk, r.leaving; end if;
    end loop;
    -- (e)
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    if public.hr_hunt_back_cancel(0, gen_random_uuid())->>'error' is distinct from 'not_waiting' then raise exception 'hero-back §4(e): a hero that is not waiting was cancelled'; end if;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  if exists (select 1 from auth.users where id = v_u) then raise exception 'hero-back §4: the probe leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
