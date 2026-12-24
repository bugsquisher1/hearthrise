-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2130-party-start-rules.sql — WHO A PARTY'S START TAKES, WHAT ITS RECEIPT NAMES, AND WHERE A PARTY CALLS A BOSS OUT FROM
--
-- STATUS: supabase/migration-notes/2130-party-start-rules.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1912-party-told-before-bold.sql, whose Start and two doors §2 edits; 1995-full-party-start.sql touches none of the five.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-330.
-- splices: public.hr_hunt_party_start(integer,text,uuid)
-- splices: public.hr_carry_on_friend_stays(uuid,uuid,uuid,integer,timestamptz,text,text)
-- splices: public.hr_hunt_open_session(uuid,integer,text,uuid,integer,integer,uuid,timestamptz,integer)
-- splices: public.hr_boss_call(integer,text,integer,bigint,uuid)
-- splices: public.hr_boss_hall_enter(integer,text,uuid)
--
-- THE RULES.
--   OWN PRESS. A hero that died in a hunt another player's press took it into goes into its next hunt that can kill it on its own player's press. Until then a
--      leader's Start and a friend's Carry On leave it in town with its seat kept, named `bold_own` (1588's word) in `left`; everybody else goes. Its player is told
--      once a death while that line stands (`stayed`, a new notice kind). What counts as the press: a hunt its player sent it on (Enter, Join, its own Start or Carry On), or taking its
--      seat again after the death. Not a training session, nor a hunt the server's Keep Going opened. A fall that costs nothing (the Tower, the Catacombs) is no such death. A hunt on a Risk nobody dies in takes it along as before, and
--      changes nothing about the rule. A door that goes with every seat or none (a Boss Hall, the world boss) answers `not_ready` and names it.
--      A player's own heroes are never asked.
--      hr_own_press_due(user, slot, seated)  NEW, internal: the death still waiting for that press, or null. One read of the hero's kept hunts.
--      hr_hunt_open_session keeps that one hunt past the last `sessions_kept` while it waits: twenty hunts later the answer is the same. The hunt that names
--      a kept one (hr_keep_going_done) is kept with it, so a hunt the server opened is known as one for as long as it is read.
--   ONE KEY, ONE GROUND. The Start's receipt names its ground (`hunt_party_start:<ground>`): the same key on the same ground answers what it answered, on another it is
--      `intent_mismatch`, as hr_boss_call's and hr_boss_hall_enter's own receipts already are. Receipts of the last hour take the new text here, off the ground their own
--      answer names, so a press sent again across this apply still reads its answer.
--   A HALL KEY IS TAKEN FOR A HALL THAT OPENED: hr_boss_hall_enter spends one only with its own hero standing in that hall's hunt.
--   A PARTY CALLS A BOSS OUT FROM TOWN: hr_boss_call answers `party_hunting` while any seat has a hunt open, as the Burning Tower and the world boss do, and while
--      a hero whose seat is gone is still in the party's last room. The fights of a
--      series are the settle's (hr_boss_call_step's), never this verb's, so a series runs as before. Its answer names who stayed in town (`left`), as the Start's does.
-- LOCKS: none new. The read stands under the hero's lock the Start and Carry On hold already.
-- COST: one index read of at most 21 rows a friend's seat, on a Start that can kill; one more in the statement that opens a hunt. Nothing on a settle.
-- WHAT A CLIENT CAN MOVE: nothing new. No verb, argument, grant or column.
-- EDGE: none. CLIENT: either order. An older page reads `bold_own` in `left` as a seat that stayed in town, and skips a notice kind it does not know.
-- REVERSIBLE: put the five bodies back (1912, 1588, the owner of hr_hunt_open_session), drop hr_own_press_due, delete the `stayed` notices and put 1587's kind check back.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 WHAT THIS FILE STANDS ON ──
do $mig$
begin
  if to_regprocedure('public.hr_party_told_ms(uuid,integer,uuid,integer,text,text)') is null then
    raise exception 'PRECONDITION: apply 1912-party-told-before-bold.sql first (hr_party_told_ms)'; end if;
end $mig$;

-- ── §1 THE READ AND THE NOTICE ──
create or replace function public.hr_own_press_due(p_user uuid, p_slot integer, p_seated timestamptz)
returns uuid language sql stable set search_path = public, pg_catalog as $fn$
  -- OWN-PRESS (2130-party-start-rules.sql)
  select d.id from public.hunt_sessions d
   where d.user_id = p_user and d.slot = p_slot and d.end_reason = 'died' and d.started_by_user is not null and d.entered_at >= p_seated
     -- a fall that costs nothing (the Tower's, a Catacombs wing's) is no death here
     and not exists (select 1 from public.hr_ground_session_modes g join public.hr_session_modes c on c.mode_id = g.mode_id where g.hunt_id = d.hunt_id and c.death_loss_pm = 0)
     and not exists (select 1 from public.hunt_sessions o
                      where o.user_id = d.user_id and o.slot = d.slot and o.entered_at > d.entered_at and o.started_by_user is null
                        and not exists (select 1 from public.hr_training_grounds t where t.hunt_id = o.hunt_id)
                        -- the hunt before it names the one the server's own sweep opened after it (hr_keep_going_done)
                        and not exists (select 1 from public.hunt_sessions k where k.user_id = o.user_id and k.slot = o.slot and k.after_done->>'session' = o.id::text))
   order by d.entered_at desc, d.id limit 1
$fn$;
revoke all on function public.hr_own_press_due(uuid, integer, timestamptz) from public, anon, authenticated, service_role;

alter table public.party_notices drop constraint if exists party_notices_kind_check;
alter table public.party_notices add constraint party_notices_kind_check
  check (kind in ('declined', 'removed', 'disbanded', 'left', 'dropped', 'ground_warn', 'lead', 'room', 'led', 'brought', 'stayed'));

-- ── §2 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_hunt_party_start(integer,text,uuid)', 'fbd7979828f2114dfb8394df3ece0e03', '0d623f8649049a6ed081b365b267117d'),
    ('public.hr_carry_on_friend_stays(uuid,uuid,uuid,integer,timestamptz,text,text)', '5407b696ccc168e61442ba5dab416df7', 'd5e8fb039c1d96871349e26acbe3778f'),
    ('public.hr_hunt_open_session(uuid,integer,text,uuid,integer,integer,uuid,timestamptz,integer)', '1d11b50cc126642e0be083dc13411b00', '035b33f0ca001c0013a059448b016614'),
    ('public.hr_boss_call(integer,text,integer,bigint,uuid)', '4ae85184aeb3b1255475ccb4c85c017c', '92c28da1cf7d24e23813b03fc4086eeb'),
    ('public.hr_boss_hall_enter(integer,text,uuid)', '70e1b51339a46f9d05c87659fd184db4', 'd649d9bc6abb3236700a0ccaf40e3d3d')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = to_regprocedure(f.sig);
    if v_md5 is null then raise exception 'PARTY-START-RULES: % is missing', f.sig; end if;
    continue when v_md5 = f.post or position('(2130-party-start-rules.sql)' in v_def) > 0;   -- in already: a second apply changes nothing, a later file's edit included
    if v_md5 is distinct from f.pre then raise exception 'PARTY-START-RULES: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      -- (1) the Start: its receipt names the ground
      ('public.hr_hunt_party_start(integer,text,uuid)',
       $o$  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
$o$,
       $n$  -- ONE KEY, ONE GROUND (2130-party-start-rules.sql): the receipt names the ground, so a key answers for no other.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb || ':' || coalesce(left(p_hunt, 64), ''));
$n$),
      ('public.hr_hunt_party_start(integer,text,uuid)',
       $o$    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
$o$,
       $n$    values (v_uid, p_idem, p_slot, c_verb || ':' || p_hunt, v_r, now()) on conflict (user_id, intent_id) do nothing;
$n$),
      -- ...and the friend its last such hunt killed waits for its own player
      ('public.hr_hunt_party_start(integer,text,uuid)',
       $o$      -- TOLD-FIRST: another account's hero, ready to go into a hunt that can kill it, waits$o$,
       $n$      -- OWN-PRESS (2130-party-start-rules.sql): another account's hero that died in a hunt a friend's press took it into goes back into one that can kill it on its own
      -- player's press: it stays in town, its seat kept, and is told once a death.
      if v_bold is not null and v_m.user_id <> v_uid and coalesce(v_why->>'ok', 'false') = 'true' then
        v_id := public.hr_own_press_due(v_m.user_id, v_m.slot, v_m.joined_at);
        if v_id is not null then
          v_left := v_left || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot), 'error', 'bold_own'));
          if not exists (select 1 from public.party_notices n where n.user_id = v_m.user_id and n.slot = v_m.slot and n.kind = 'stayed'
                            and n.at >= (select d.ended_at from public.hunt_sessions d where d.id = v_id)) then
            perform public.hr_party_notice(v_m.user_id, v_m.slot, 'stayed', v_uid, p_slot, p_hunt);
            perform public.hr_party_nudge(v_m.user_id, v_m.slot);
          end if;
          continue;
        end if;
      end if;
      -- TOLD-FIRST: another account's hero, ready to go into a hunt that can kill it, waits$n$),
      -- (2) a friend's Carry On reads the same rule
      ('public.hr_carry_on_friend_stays(uuid,uuid,uuid,integer,timestamptz,text,text)',
       $o$          or (select h.end_reason from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot order by h.entered_at desc, h.id limit 1) = 'died')
$o$,
       $n$          -- OWN-PRESS (2130-party-start-rules.sql): a death on another player's press waits for its own player's, a hunt nobody dies in since or not
          or public.hr_own_press_due(p_user, p_slot, p_joined) is not null
          or (select h.end_reason from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot order by h.entered_at desc, h.id limit 1) = 'died')
$n$),
      -- (3) the hunt the rule reads is kept while it waits
      ('public.hr_hunt_open_session(uuid,integer,text,uuid,integer,integer,uuid,timestamptz,integer)',
       $o$   where h.user_id = p_user and h.slot = p_slot and h.ended_at is not null
     and h.id not in ($o$,
       $n$   where h.user_id = p_user and h.slot = p_slot and h.ended_at is not null
     and h.id is distinct from (select public.hr_own_press_due(p_user, p_slot, '-infinity'))   -- OWN-PRESS (2130-party-start-rules.sql): kept until that press
     -- ...and the hunt that names a kept one (hr_keep_going_done), so a hunt the server opened is still known as one
     and coalesce(h.after_done->>'session', '') not in (select x.id::text from public.hunt_sessions x
                       where x.user_id = p_user and x.slot = p_slot and x.ended_at is not null
                       order by x.entered_at desc, x.id limit greatest(0, v_keep - 1))
     and h.id not in ($n$),
      -- (4) Call Out: the party stands in town
      ('public.hr_boss_call(integer,text,integer,bigint,uuid)',
       $o$    else
      -- Its own key: this one is the charge's$o$,
       $n$    elsif exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null)
       or exists (select 1 from public.hunt_party_members m join public.hunt_sessions h on h.user_id = m.user_id and h.slot = m.slot
                   where m.party_id = v_party and h.ended_at is null) then
      -- CALLED-FROM-TOWN (2130-party-start-rules.sql): the party's last room empty and every seat home first
      v_r := jsonb_build_object('ok', false, 'error', 'party_hunting', 'hunt', v_c.hunt_id);
    else
      -- Its own key: this one is the charge's$n$),
      ('public.hr_boss_call(integer,text,integer,bigint,uuid)',
       $o$                            'boss_call', public.hr_boss_call_quote(v_uid, p_slot, p_call));
end$o$,
       $n$                            'boss_call', public.hr_boss_call_quote(v_uid, p_slot, p_call))
      || case when v_r ? 'left' then jsonb_build_object('left', v_r->'left') else '{}'::jsonb end;   -- who stayed in town, as the Start names them
end$n$),
      -- (5) the Hall Key
      ('public.hr_boss_hall_enter(integer,text,uuid)',
       $o$    -- ONE KEY, FROM THE SEAT THAT HOLDS IT, journalled in that hero's own ledger.
$o$,
       $n$    -- THE HALL OPENED (2130-party-start-rules.sql): a key is taken only with this hero standing in the hall's own hunt.
    if not exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.hunt_id = v_h.hunt_id and h.ended_at is null) then
      v_no := jsonb_build_object('ok', false, 'error', 'no_hunt'); raise exception using errcode = 'HR879', message = 'hall_refused'; end if;
    -- ONE KEY, FROM THE SEAT THAT HOLDS IT, journalled in that hero's own ledger.
$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'PARTY-START-RULES: % does not hold this line exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure(f.sig);
    if v_md5 is distinct from f.post then raise exception 'PARTY-START-RULES: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §3 THE LAST HOUR'S RECEIPTS TAKE THE NEW TEXT, off the ground their own answer names ──
update public.player_intents i set intent = 'hunt_party_start:' || (i.result->'party'->>'hunt')
 where i.intent = 'hunt_party_start' and i.at > now() - interval '1 hour' and i.result->'party'->>'hunt' is not null;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- (a) nobody outside the server calls the read. A leader on Bold with a friend seated: (b) one key answers one ground, the same answer twice, and another ground intent_mismatch;
-- (c) a hall that did not open keeps its key; (d) a boss called out with the party in a hunt: party_hunting,
-- nothing charged; (e) after a death on the leader's Start the friend stays in town on Bold, named bold_own and told once however often the leader starts; (f) Steady takes it, and Bold
-- after that leaves it still, on a Carry On too; (g) its own press clears it, and so does a new seat; (h) neither a training session nor a hunt the server opened does, and a fall that costs nothing asks for none; (i) an own hero is never asked.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000213001'; v_b constant uuid := '000000c0-0000-4000-a000-000000213002'; v_h constant text := 'mill_cellar';
  v_k uuid := gen_random_uuid(); v_hk uuid := gen_random_uuid(); v jsonb; w jsonb; v_u uuid; v_pid uuid; v_role text; v_ground text; v_n int; v_d uuid; v_s uuid;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_role, 'public.hr_own_press_due(uuid,integer,timestamptz)', 'execute') then raise exception 'party-start §4(a): % calls the read', v_role; end if;
  end loop;
  begin
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'party-start probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-start: hr_create_character refused: %', v - 'envelope'; end if;
      insert into public.character_names (user_id, slot, name, canonical) values (v_u, 0, 'Start ' || right(v_u::text, 2), 'start ' || right(v_u::text, 2));   -- a page loads a named hero only
      insert into public.hero_plans (user_id, slot, risk) values (v_u, 0, 'bold') on conflict (user_id, slot) do update set risk = excluded.risk;
      insert into public.player_progress (user_id, slot, kind, key, period_key, value)
        select v_u, 0, 'stat', 'ev:kill_monster:' || c.call_id, '', 1000 from public.hr_boss_calls c on conflict do nothing;
    end loop;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_hunt_party_invite_player(0, v_b, 0, gen_random_uuid());
    v_pid := public.hr_hunt_party_of(v_a, 0);
    perform public.hr_party_seat_into(v_pid, v_b, 0);
    update public.hunt_party_members m set joined_at = now() - interval '2 hours' where m.party_id = v_pid;
    -- told of Bold long enough ago, on a page that read it (1912)
    perform public.hr_party_notice(v_b, 0, 'ground_warn', v_a, 0, v_h, 'bold');
    perform set_config('request.jwt.claim.sub', v_b::text, true); perform public.hr_social_poll(0, array[0]); perform public.hr_load(0); perform set_config('request.jwt.claim.sub', v_a::text, true);
    update public.party_notices n set at = now() - interval '20 seconds', read_at = now() - interval '15 seconds' where n.user_id = v_b;
    -- (b)
    v := public.hr_hunt_party_start(0, v_h, v_k);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 2 then raise exception 'party-start §4(b): the Start answered %', v - 'envelopes'; end if;
    w := public.hr_hunt_party_start(0, v_h, v_k);
    if coalesce(w->>'ok', '') <> 'true' or w->'entered' is distinct from v->'entered' then raise exception 'party-start §4(b): the same press again answered %', w - 'envelopes'; end if;
    w := public.hr_hunt_party_start(0, 'meadowbrook_thicket', v_k);
    if w->>'error' is distinct from 'intent_mismatch' then raise exception 'party-start §4(b): the key of one ground answered for another: %', w - 'envelopes'; end if;
    -- (d) the leader in the called room, the friend just home from it
    v_n := 0;
    for v_role, v_ground, v in select c.call_id, c.hunt_id, public.hr_boss_call_quote(v_a, 0, c.call_id) from public.hr_boss_calls c order by 1 loop
      continue when not coalesce((v->>'available')::boolean, false);
      v_n := v_n + 1;
      begin
        update public.hunt_parties p set hunt_id = v_ground where p.id = v_pid;
        update public.hunt_sessions h set hunt_id = v_ground where h.user_id in (v_a, v_b) and h.ended_at is null;
        update public.hunt_sessions h set ended_at = now(), end_reason = 'left' where h.user_id = v_b and h.ended_at is null;
        update public.player_state p set active_kind = 'idle', active_id = null where p.user_id = v_b;
        w := public.hr_boss_call(0, v_role, 1, (v->>'price')::bigint, gen_random_uuid());
        if w->>'error' is distinct from 'party_hunting' or exists (select 1 from public.hunt_sessions h where h.user_id = v_b and h.ended_at is null)
           or exists (select 1 from public.player_ledger l where l.user_id in (v_a, v_b) and l.intent like 'boss_call:%') then raise exception 'party-start §4(d): % called from a hunt: %', v_role, w; end if;
        raise exception using errcode = 'HR870', message = 'undo';
      exception when sqlstate 'HR870' then null; end;
    end loop;
    if v_n = 0 then raise exception 'party-start §4(d): no boss call was open to the probe'; end if;
    -- (e) the friend falls
    update public.hunt_sessions h set ended_at = now(), end_reason = 'died', entered_at = now() - interval '60 minutes' where h.user_id in (v_a, v_b) and h.ended_at is null;
    update public.player_state p set active_kind = 'idle', active_id = null where p.user_id in (v_a, v_b);
    v_d := public.hr_own_press_due(v_b, 0, now() - interval '2 hours');
    if v_d is null or public.hr_own_press_due(v_a, 0, now() - interval '2 hours') is not null then raise exception 'party-start §4(e): the read answers %, for the leader %', v_d, public.hr_own_press_due(v_a, 0, now() - interval '2 hours'); end if;
    for v_n in 1..2 loop
      v := public.hr_hunt_party_start(0, v_h, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 1 or v->'left'->0->>'error' is distinct from 'bold_own' or exists (select 1 from public.hunt_sessions h where h.user_id = v_b and h.ended_at is null)
         or (select count(*) from public.party_notices n where n.user_id = v_b and n.kind = 'stayed' and n.actor_user = v_a and n.hunt_id = v_h) <> 1 then raise exception 'party-start §4(e): Start % after the death: %', v_n, v - 'envelopes'; end if;
      update public.hunt_sessions h set ended_at = now(), end_reason = 'left', entered_at = now() - make_interval(mins => 50 - v_n) where h.user_id = v_a and h.ended_at is null;
      update public.player_state p set active_kind = 'idle', active_id = null where p.user_id in (v_a, v_b);
    end loop;
    -- (f)
    update public.hero_plans p set risk = 'steady' where p.user_id = v_a;
    v := public.hr_hunt_party_start(0, v_h, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 2 then raise exception 'party-start §4(f): Steady after the death: %', v - 'envelopes'; end if;
    update public.hunt_sessions h set ended_at = now(), end_reason = 'stamina', entered_at = now() - interval '40 minutes' where h.user_id in (v_a, v_b) and h.ended_at is null;
    update public.player_state p set active_kind = 'idle', active_id = null where p.user_id in (v_a, v_b);
    if public.hr_carry_on_friend_stays(v_a, v_pid, v_b, 0, now() - interval '2 hours', v_h, 'bold') is distinct from 'bold_own'
       or public.hr_carry_on_friend_stays(v_a, v_pid, v_b, 0, now() - interval '2 hours', v_h, 'steady') is not null then raise exception 'party-start §4(f): a Carry On asks another rule'; end if;
    update public.hero_plans p set risk = 'bold' where p.user_id = v_a;
    v := public.hr_hunt_party_start(0, v_h, gen_random_uuid());
    if v->'left'->0->>'error' is distinct from 'bold_own' then raise exception 'party-start §4(f): Bold after a Steady hunt: %', v - 'envelopes'; end if;
    -- (g)
    begin
      perform set_config('request.jwt.claim.sub', v_b::text, true);
      v := public.hr_hunt_enter(0, v_h, '[]'::jsonb, 0, null, gen_random_uuid(), 'bold');
      if coalesce(v->>'ok', '') <> 'true' or public.hr_own_press_due(v_b, 0, now() - interval '2 hours') is not null then raise exception 'party-start §4(g): its own press: %', v; end if;
      raise exception using errcode = 'HR870', message = 'undo';
    exception when sqlstate 'HR870' then null; end;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    if public.hr_own_press_due(v_b, 0, now()) is not null then raise exception 'party-start §4(g): a new seat still waits'; end if;
    -- (h)
    v_s := gen_random_uuid();
    insert into public.hunt_sessions (id, user_id, slot, hunt_id, preset, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
      select v_s, v_b, 0, t.hunt_id, 0, now() - interval '30 minutes', now(), now(), now(), now(), 'left' from (select g.hunt_id from public.hr_training_grounds g order by 1 limit 1) t;
    if public.hr_own_press_due(v_b, 0, now() - interval '2 hours') is distinct from v_d then raise exception 'party-start §4(h): a training session counts as the press'; end if;
    update public.hunt_sessions h set hunt_id = v_h where h.id = v_s;
    if public.hr_own_press_due(v_b, 0, now() - interval '2 hours') is not null then raise exception 'party-start §4(h): a hunt of its own does not count'; end if;
    update public.hunt_sessions h set after_done = jsonb_build_object('state', 'kept', 'session', v_s) where h.id = v_d;
    if public.hr_own_press_due(v_b, 0, now() - interval '2 hours') is distinct from v_d then raise exception 'party-start §4(h): a hunt the server opened counts as the press'; end if;
    begin
      update public.hunt_sessions h set hunt_id = (select g.hunt_id from public.hr_ground_session_modes g join public.hr_session_modes c on c.mode_id = g.mode_id where c.death_loss_pm = 0 order by 1 limit 1) where h.id = v_d;
      if public.hr_own_press_due(v_b, 0, now() - interval '2 hours') is not null then raise exception 'party-start §4(h): a fall that costs nothing waits for a press'; end if;
      raise exception using errcode = 'HR870', message = 'undo';
    exception when sqlstate 'HR870' then null; end;
    -- (i)
    update public.hunt_sessions h set ended_at = now(), end_reason = 'died', entered_at = now() - interval '20 minutes' where h.user_id = v_a and h.ended_at is null;
    update public.player_state p set active_kind = 'idle', active_id = null where p.user_id in (v_a, v_b);
    if public.hr_own_press_due(v_a, 0, now() - interval '2 hours') is not null then raise exception 'party-start §4(i): a hero its own player sent waits'; end if;
    -- (c)
    update public.hero_plans p set risk = 'steady' where p.user_id = v_a;
    v := public.hr_hunt_party_start(0, v_h, md5('boss_hall:start:' || v_hk::text)::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-start §4(c): the ordinary Start: %', v - 'envelopes'; end if;
    update public.hunt_sessions h set ended_at = now(), end_reason = 'left', entered_at = now() - interval '10 minutes' where h.user_id in (v_a, v_b) and h.ended_at is null;
    update public.player_state p set active_kind = 'idle', active_id = null where p.user_id in (v_a, v_b);
    insert into public.player_inventory (user_id, slot, item_id, qty) select v_a, 0, b.key_item, 1 from (select distinct key_item from public.hr_boss_halls) b;
    for v_role in select b.hall_id from public.hr_boss_halls b order by 1 loop
      v := public.hr_boss_hall_enter(0, v_role, v_hk);
      if v->>'error' is distinct from 'intent_mismatch' or exists (select 1 from public.hr_boss_halls b where not exists (select 1 from public.player_inventory i where i.user_id = v_a and i.item_id = b.key_item and i.qty = 1)) then
        raise exception 'party-start §4(c): % under a key already answered: %', v_role, v - 'envelopes'; end if;
    end loop;
    raise exception 'PARTY-START-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'PARTY-START-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
