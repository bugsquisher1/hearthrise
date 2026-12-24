-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1912-party-told-before-bold.sql — NO HERO IS TAKEN INTO A HUNT THAT CAN KILL IT ON A RISK ITS PLAYER WAS NOT SHOWN
--
-- STATUS: supabase/migration-notes/1912-party-told-before-bold.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1911-party-hunt-risk.sql (hr_party_hunt_risk). §2 pins the eleven bodies it edits.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-269.
-- splices: public.hr_hunt_party_start(integer,text,uuid)
-- splices: public.hr_world_boss_enter(integer,uuid)
-- splices: public.hr_boss_call(integer,text,integer,bigint,uuid)
-- splices: public.hr_boss_hall_enter(integer,text,uuid)
-- splices: public.hr_hunt_party_warn(integer,text,uuid)
-- splices: public.hr_hunt_enter(integer,text,jsonb,integer,integer,uuid)
-- splices: public.hr_carry_on(integer[],bigint,uuid)
-- splices: public.hr_carry_on_plan_of(uuid,integer[])
-- splices: public.hr_hunt_restart(integer,uuid,uuid)
-- splices: public.hr_load(integer)
-- splices: public.hr_boot(integer[],integer,boolean)
--
-- WHY. Only Bold can kill a hero, and the leader alone picks the Risk. Two gaps the safety read of 1911 found: a leader's Start took the friends seated with it into
--   Bold and told them afterwards, and a friend's own press into a running hunt went through when that hunt had been started again on Bold since the page last read it.
-- THE RULE.
--   §1 A START TELLS FIRST. hr_hunt_party_start on a Risk that can kill takes another account's hero only ten seconds after that hero's page read the far-pick notice
--      (ground, Risk), and while it still stands (two minutes, hr_party_notices_view's own life). A Start that finds one untold starts nothing, writes the notice, and answers
--      { ok: false, error: 'party_told', wait_ms, seats }: the page waits that long and presses again. Everybody else ready is asked first: a Start another seat holds
--      back (`not_ready`) tells nobody (a door's own refusal after it, a room's price or Level, can still come behind a line).
--      AN ABSENT FRIEND NEVER HOLDS IT AND IS NEVER TAKEN: an away seat stays in town as before (1127), and so does one whose page has not read its line when the ten seconds
--      are up (party_notices.read_at, which hr_load and hr_boot stamp: the nudge a line sends makes an open page load that hero). A page just closed, or a hero open in no
--      page, is not `away` for another minute and was taken in (safety read, 2026-12-23). One whose page read it and who does nothing goes.
--      hr_hunt_party_warn (the leader's own far-pick question) tells the same seats on such a ground, whatever their Level, as it already does for a boss room (1117); one
--      already out in a hunt is told by the Start.
--      Three doors start a party through hr_hunt_party_start (hr_world_boss_enter, hr_boss_call, hr_boss_hall_enter): each hands that answer on before it has charged or
--      spent anything, the notice kept. A Start into a hunt already running tells of the Risk that hunt plays.
--   §2 A JOIN SAYS WHICH RISK IT WAS SHOWN. hr_hunt_enter and hr_hunt_restart gain p_risk and hr_carry_on p_risks ({ slot: risk }), what the page showed for a hunt another
--      player leads ('none': it showed none). A higher one now is refused, { error: 'risk_changed', risk } or { ..., plan }, nothing written; the page reads again and asks again.
--      A lower one is let in: a death took it down since, and the player had agreed to more.
--      JUDGED ONCE THE HERO IS IN (hr_party_risk_above), in the subtransaction that let it in: from there this press holds the hunt's row, and a refusal takes the hero out again.
--      Judged before, the settle that ends the party's last hunter could land between the check and the walk in, and the leader's next hunt opened on Bold (safety read,
--      two connections: 8 of 16). The Start takes that row before it reads the Risk, for the same reason.
--      A press that names none (a page from before this file, a hero planned beside its own hero in a friend's party) walks into no hunt that can kill. The server's own Keep
--      Going names none either: hr_carry_on holds such a hero back from a hunt already running that can kill (`bold_own`, 1588's word) unless its own Risk there can kill
--      too, or it was in that very run of the hunt.
--      hr_carry_on_plan_of names the Risk (`risk`) of a friend's hunt already running too (`running`), as it did for one the press would start.
-- LOCKS: no new order. The Start takes the hunt's row (hunt_instances) after its seats, where hr_hunt_enter_for takes it a moment later; hr_hunt_party_warn takes the party's
--      row before it writes a line, whose foreign key holds the told hero's own row: the order of every Start.
-- COST: on a Start on Bold with a friend seated, one read by the notices' own index for each friend, and one more press; on a load, one probe of that index. Nothing on a settle.
-- WHAT A CLIENT CAN MOVE: nothing new. p_risk and p_risks are compared and never stored; a forged one only opens the caller's own hero to a Risk it could enter anyway.
-- EDGE: none. CLIENT: this file first. The page sends p_risk for a hunt another player leads (a planned hero's too), p_risks with every plan it showed, and reads party_told and risk_changed.
-- REVERSIBLE: drop the four functions and the column, put the eleven bodies back from the files that own them, the three with a new argument on their old ones and grants.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 WHAT THIS FILE STANDS ON ──
do $mig$
begin
  if to_regprocedure('public.hr_party_hunt_risk(uuid)') is null then raise exception 'PRECONDITION: apply 1911-party-hunt-risk.sql first (hr_party_hunt_risk)'; end if;
end $mig$;

-- ── §1 THE TWO READS ──
-- When this hero's own page read the line (hr_load, hr_boot). Null: nobody has.
alter table public.party_notices add column if not exists read_at timestamptz;
create or replace function public.hr_party_told_read(p_user uuid, p_slots integer[])
returns void language sql set search_path = public, pg_catalog as $fn$
  -- TOLD-FIRST (1912-party-told-before-bold.sql)
  update public.party_notices n set read_at = now() where n.user_id = p_user and n.slot = any (p_slots) and n.kind = 'ground_warn' and n.read_at is null
     and exists (select 1 from jsonb_array_elements(public.hr_party_notices_view(p_user, n.slot)) x where x->>'id' = n.id::text)   -- a line eight newer ones push off the page is not read
$fn$;
revoke all on function public.hr_party_told_read(uuid, integer[]) from public, anon, authenticated, service_role;

-- Has this hero been told that its leader takes it to this ground on this Risk? Null: no, or so long ago that its line is gone. Else the ms a Start still waits for it:
-- ten seconds from its page's read; -1: ten seconds on, nobody has read it.
create or replace function public.hr_party_told_ms(p_user uuid, p_slot integer, p_leader uuid, p_leader_slot integer, p_hunt text, p_risk text)
returns integer language sql stable set search_path = public, pg_catalog as $fn$
  -- TOLD-FIRST (1912-party-told-before-bold.sql)
  select case when min(n.at) is null then null
              when coalesce(min(n.read_at), min(n.at)) + interval '10 seconds' > now() then ceil(extract(epoch from coalesce(min(n.read_at), min(n.at)) + interval '10 seconds' - now()) * 1000)::int
              when min(n.read_at) is null then -1 else 0 end
    from public.party_notices n
   where n.user_id = p_user and n.slot = p_slot and n.kind = 'ground_warn' and n.actor_user = p_leader and n.actor_slot = p_leader_slot
     and n.hunt_id = p_hunt and n.risk = p_risk and n.at > now() - interval '2 minutes'
$fn$;
revoke all on function public.hr_party_told_ms(uuid, integer, uuid, integer, text, text) from public, anon, authenticated, service_role;

-- Would a press nobody showed the Risk to walk this hero into a running hunt that can kill it? Not where its own Risk there can kill too (its last hunt no death),
-- nor back into the run it came out of: `p_last`, its last hunt, is of this party, and a hero still out in it was already there then.
create or replace function public.hr_party_risk_unseen(p_party uuid, p_user uuid, p_slot integer, p_hunt text, p_risk text, p_last uuid)
returns boolean language sql stable set search_path = public, pg_catalog as $fn$
  -- RISK-SHOWN (1912-party-told-before-bold.sql)
  select exists (select 1 from public.hr_danger_stances s where s.risk = p_risk and not s.break_off)
     and not (exists (select 1 from public.hr_danger_stances s where s.risk = public.hr_hero_risk_for(p_user, p_slot, p_hunt) and not s.break_off)
              and not exists (select 1 from public.hunt_sessions l where l.id = p_last and l.end_reason = 'died'))
     and not exists (select 1 from public.hunt_sessions l join public.hunt_sessions o on o.instance_id = l.instance_id
                      where l.id = p_last and l.instance_id = p_party and o.ended_at is null and o.entered_at < l.ended_at)
$fn$;
revoke all on function public.hr_party_risk_unseen(uuid, uuid, integer, text, text, uuid) from public, anon, authenticated, service_role;

-- Is this hero in a hunt another player leads, on a higher Risk than its player was shown? Shown nothing (null): on one that can kill.
create or replace function public.hr_party_risk_above(p_party uuid, p_user uuid, p_shown text)
returns boolean language sql stable set search_path = public, pg_catalog as $fn$
  -- RISK-SHOWN (1912-party-told-before-bold.sql)
  select exists (select 1 from public.hunt_parties p join public.hr_danger_stances s on s.risk = public.hr_party_hunt_risk(p.id)
                   left join public.hr_danger_stances k on k.risk = p_shown
                  where p.id = p_party and p.leader_user <> p_user and s.rank > coalesce(k.rank, -1) and (p_shown is not null or not s.break_off))
$fn$;
revoke all on function public.hr_party_risk_above(uuid, uuid, text) from public, anon, authenticated, service_role;

-- ── §2 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
-- `old_sig`: the arguments a function had before this file gave it one more; it is made again under the new ones, and the old one is dropped below.
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_hunt_party_start(integer,text,uuid)', null, 'ea7694066cf6c9d22452d7ede8a49c5a', 'fbd7979828f2114dfb8394df3ece0e03'),
    ('public.hr_world_boss_enter(integer,uuid)', null, '5b651c64d2e99ec74157215d4b3ebfb3', 'f9e3ebb78b7dbebfde2dec351063f47f'),
    ('public.hr_boss_call(integer,text,integer,bigint,uuid)', null, '9a2c22e1f1179abe48081b5dafd7a0dd', '4ae85184aeb3b1255475ccb4c85c017c'),
    ('public.hr_boss_hall_enter(integer,text,uuid)', null, '514b3def843070bed0a49829764646ed', '70e1b51339a46f9d05c87659fd184db4'),
    ('public.hr_hunt_party_warn(integer,text,uuid)', null, '394480069cfc1ea2f77da2be4d08c071', '4566fcf0186fc4e4a08edad72fe00a6a'),
    ('public.hr_hunt_enter(integer,text,jsonb,integer,integer,uuid,text)', 'public.hr_hunt_enter(integer,text,jsonb,integer,integer,uuid)', '7ecb43a1f3d1a5b41a8832e3110d4e3a', 'fc35f2e7147a1a9ab7ae4c9ecfb043e3'),
    ('public.hr_carry_on(integer[],bigint,uuid,jsonb)', 'public.hr_carry_on(integer[],bigint,uuid)', 'acb988403a74d7551a979d51d6f01c51', '819414d6190c2c30da0eafe1a06fe4af'),
    ('public.hr_carry_on_plan_of(uuid,integer[])', null, '2ca7108c13c1937059e6b4b44b8d15ae', 'b868126c04ecc1e621aee5c0bd12ce60'),
    ('public.hr_hunt_restart(integer,uuid,uuid,text)', 'public.hr_hunt_restart(integer,uuid,uuid)', '9aea3d5eae4f58d28effc2c2e7a16f8f', 'c89ab40380269518287359c7a3e44823'),
    ('public.hr_load(integer)', null, '5bb605fb3fe971b3d6ffcdcf1bca7e82', 'ac6e85da152cb47c666afe0786140236'),
    ('public.hr_boot(integer[],integer,boolean)', null, '0442f9c5d6d4436d315316f3a758c53f', '53f830fc2c570dac37a1d5573af5ec24')) q(sig, old_sig, pre, post) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p
     where p.oid = coalesce(to_regprocedure(f.sig), to_regprocedure(f.old_sig));
    if v_md5 is null then raise exception 'TOLD-FIRST: % is missing', f.sig; end if;
    continue when v_md5 = f.post or position('(1912-party-told-before-bold.sql)' in v_def) > 0;   -- in already: a second apply changes nothing, a later file's edit included
    if v_md5 is distinct from f.pre then raise exception 'TOLD-FIRST: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      -- (1) the Start
      ('public.hr_hunt_party_start(integer,text,uuid)',
       $o$  v_envs jsonb;
begin
$o$,
       $n$  v_envs jsonb;
  -- TOLD-FIRST (1912-party-told-before-bold.sql): the Risk this Start plays where it can kill, the friends not told of it for long enough yet, and the longest wait.
  v_bold text; v_told int; v_wait int; v_tell jsonb := '[]'::jsonb; v_untold jsonb := '[]'::jsonb;
begin
$n$),
      ('public.hr_hunt_party_start(integer,text,uuid)',
       $o$  perform public.hr_play_lock_seats(v_pid);
$o$,
       $n$  perform public.hr_play_lock_seats(v_pid);
  -- TOLD-FIRST: the hunt's own row, so a settle in hand commits before its Risk is read.
  perform 1 from public.hunt_instances where id = v_pid for update;
  select s.risk into v_bold from public.hr_danger_stances s
   where s.risk = coalesce(public.hr_party_hunt_risk(v_pid), public.hr_hero_risk_for(v_uid, p_slot, p_hunt)) and not s.break_off;
$n$),
      ('public.hr_hunt_party_start(integer,text,uuid)',
       $o$      if coalesce(v_why->>'ok', 'false') = 'true' then
        select * into v_last from$o$,
       $n$      -- TOLD-FIRST: another account's hero, ready to go into a hunt that can kill it, waits until it has been told for its ten seconds; nobody read it: away.
      if v_bold is not null and v_m.user_id <> v_uid and coalesce(v_why->>'ok', 'false') = 'true' then
        v_told := public.hr_party_told_ms(v_m.user_id, v_m.slot, v_uid, p_slot, p_hunt, v_bold);
        if v_told = -1 then
          v_left := v_left || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot), 'error', 'away'));
          continue;
        end if;
        if v_told is distinct from 0 then
          if v_told is null then v_tell := v_tell || jsonb_build_array(jsonb_build_object('user', v_m.user_id, 'slot', v_m.slot)); end if;
          v_wait := greatest(coalesce(v_wait, 0), coalesce(v_told, 10000));
          v_untold := v_untold || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot)));
          continue;
        end if;
      end if;
      if coalesce(v_why->>'ok', 'false') = 'true' then
        select * into v_last from$n$),
      ('public.hr_hunt_party_start(integer,text,uuid)',
       $o$    if jsonb_array_length(v_not) > 0 then raise exception using errcode = 'HR878', message = 'not_ready'; end if;
$o$,
       $n$    if jsonb_array_length(v_not) > 0 then raise exception using errcode = 'HR878', message = 'not_ready'; end if;
    if v_wait is not null then raise exception using errcode = 'HR877', message = 'party_told'; end if;
$n$),
      ('public.hr_hunt_party_start(integer,text,uuid)',
       $o$'error', 'not_ready', 'seats', v_not));
  end;
$o$,
       $n$'error', 'not_ready', 'seats', v_not));
  -- TOLD-FIRST: nobody went in. The friends are told now, and the page presses again once they have had their time: a step of the Start, not a refusal on record.
  when sqlstate 'HR877' then
    for v_m in select (e->>'user')::uuid as user_id, (e->>'slot')::int as slot from jsonb_array_elements(v_tell) e loop
      -- one pick stands (hr_hunt_party_warn's rule): a page is sent the newest eight lines, so an older one of this leader's may be one it never got
      delete from public.party_notices n where n.user_id = v_m.user_id and n.slot = v_m.slot and n.kind = 'ground_warn' and n.actor_user = v_uid and n.actor_slot = p_slot;
      perform public.hr_party_notice(v_m.user_id, v_m.slot, 'ground_warn', v_uid, p_slot, p_hunt, v_bold);
    end loop;
    return jsonb_build_object('ok', false, 'error', 'party_told', 'wait_ms', v_wait, 'seats', v_untold);
  end;
$n$),
      -- (2) the three doors that start a party through it
      ('public.hr_world_boss_enter(integer,uuid)',
       $o$    if coalesce(v_r->>'ok', 'false') <> 'true' then v_no := v_r;$o$,
       $n$    -- TOLD-FIRST (1912-party-told-before-bold.sql): the Start told a friend first and opened nothing; its answer goes out as it is, and what it told stands.
    if v_r->>'error' = 'party_told' then return v_r; end if;
    if coalesce(v_r->>'ok', 'false') <> 'true' then v_no := v_r;$n$),
      ('public.hr_boss_call(integer,text,integer,bigint,uuid)',
       $o$    if coalesce(v_r->>'ok', 'false') <> 'true' then
      v_no := v_r; raise$o$,
       $n$    -- TOLD-FIRST (1912-party-told-before-bold.sql): the Start told a friend first and opened nothing; nothing is charged yet, and what it told stands.
    if v_r->>'error' = 'party_told' then return v_r; end if;
    if coalesce(v_r->>'ok', 'false') <> 'true' then
      v_no := v_r; raise$n$),
      ('public.hr_boss_hall_enter(integer,text,uuid)',
       $o$    if coalesce(v_r->>'ok', 'false') <> 'true' then
      v_no := v_r; raise$o$,
       $n$    -- TOLD-FIRST (1912-party-told-before-bold.sql): the Start told a friend first and opened nothing; no key is spent yet, and what it told stands.
    if v_r->>'error' = 'party_told' then return v_r; end if;
    if coalesce(v_r->>'ok', 'false') <> 'true' then
      v_no := v_r; raise$n$),
      -- (3) the leader's far-pick question
      ('public.hr_hunt_party_warn(integer,text,uuid)',
       $o$  v_kills := exists (select 1 from public.hr_danger_stances s where s.risk = v_room and not s.break_off);
$o$,
       $n$  -- TOLD-FIRST (1912-party-told-before-bold.sql): a ground on such a Risk is told the same way; a seat under its floor is named to the leader as well.
  v_kills := exists (select 1 from public.hr_danger_stances s where s.risk = v_risk and not s.break_off);
$n$),
      ('public.hr_hunt_party_warn(integer,text,uuid)',
       $o$  select * into v_p from public.hunt_parties where id = v_pid;
$o$,
       $n$  select * into v_p from public.hunt_parties where id = v_pid for update;   -- TOLD-FIRST: the party before its heroes, as every Start takes them
$n$),
      ('public.hr_hunt_party_warn(integer,text,uuid)',
       $o$    if v_kills then
      perform public.hr_party_notice(v_m.user_id, v_m.slot, 'ground_warn', v_uid, p_slot, p_hunt, v_risk);
    elsif v_lv < v_floor then
      v_under := v_under || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot), 'level', v_lv));
$o$,
       $n$    if v_lv < v_floor then
      v_under := v_under || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot), 'level', v_lv)); end if;
    if (v_kills and not exists (select 1 from public.hunt_sessions h where h.user_id = v_m.user_id and h.slot = v_m.slot and h.ended_at is null))   -- one out is told by the Start
       or (not v_kills and v_lv < v_floor) then
$n$),
      -- (4) a hero's own press into its party's running hunt
      ('public.hr_hunt_enter(integer,text,jsonb,integer,integer,uuid,text)',
       $o$p_hours integer, p_idem uuid)
$o$,
       $n$p_hours integer, p_idem uuid, p_risk text DEFAULT NULL::text)
$n$),
      ('public.hr_hunt_enter(integer,text,jsonb,integer,integer,uuid,text)',
       $o$message = 'enter_refused'; end if;
      return public.hr_note_rejection(c_verb, p_slot, v_r);
    end if;
$o$,
       $n$message = 'enter_refused'; end if;
      return public.hr_note_rejection(c_verb, p_slot, v_r);
    end if;
    -- RISK-SHOWN (1912-party-told-before-bold.sql): it is in, and holds the hunt's row; on a higher Risk than the page showed this press it comes out again.
    if public.hr_party_risk_above(v_party, v_uid, p_risk) then
      v_r := jsonb_build_object('ok', false, 'error', 'risk_changed', 'risk', public.hr_party_hunt_risk(v_party));
      raise exception using errcode = 'HRQ02', message = 'risk_changed'; end if;
$n$),
      ('public.hr_hunt_restart(integer,uuid,uuid,text)',
       $o$p_session uuid, p_idem uuid)
$o$,
       $n$p_session uuid, p_idem uuid, p_risk text DEFAULT NULL::text)
$n$),
      ('public.hr_hunt_restart(integer,uuid,uuid,text)',
       $o$message = 'restart_refused'; end if;
      return public.hr_note_rejection('hunt_restart', p_slot, v_r);
    end if;
$o$,
       $n$message = 'restart_refused'; end if;
      return public.hr_note_rejection('hunt_restart', p_slot, v_r);
    end if;
    -- RISK-SHOWN (1912-party-told-before-bold.sql): a hero planned beside its own hero in a friend's party walked into that friend's hunt, as hr_hunt_enter judges it.
    if public.hr_party_risk_above(public.hr_hunt_party_of(v_uid, p_slot), v_uid, p_risk) then
      v_r := jsonb_build_object('ok', false, 'error', 'risk_changed', 'risk', public.hr_party_hunt_risk(public.hr_hunt_party_of(v_uid, p_slot)));
      raise exception using errcode = 'HRQ02', message = 'risk_changed'; end if;
$n$),
      -- (5) Carry On
      ('public.hr_carry_on(integer[],bigint,uuid,jsonb)',
       $o$p_gold bigint, p_idem uuid)
$o$,
       $n$p_gold bigint, p_idem uuid, p_risks jsonb DEFAULT NULL::jsonb)
$n$),
      ('public.hr_carry_on(integer[],bigint,uuid,jsonb)',
       $o$  if coalesce((v_plan->>'go')::int, 0) = 0 then
$o$,
       $n$  -- RISK-SHOWN (1912-party-told-before-bold.sql): a hunt another player leads plays a higher Risk than the one the page showed for this hero.
  if p_risks is not null and exists (select 1 from jsonb_array_elements(v_plan->'heroes') h
         join public.hr_danger_stances s on s.risk = h->>'risk' left join public.hr_danger_stances k on k.risk = p_risks->>(h->>'slot')
       where h->>'state' = 'go' and s.rank > coalesce(k.rank, -1)) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'risk_changed', 'plan', v_plan)); end if;
  if coalesce((v_plan->>'go')::int, 0) = 0 then
$n$),
      ('public.hr_carry_on(integer[],bigint,uuid,jsonb)',
       $o$    begin
      -- (1) LOOT BY PLAN$o$,
       $n$    begin
      -- RISK-SHOWN: a press that named no Risk (Keep Going, an older page) leaves this hero in town rather than walk it into a running hunt it was never shown.
      if p_risks is null and v_h->>'running' = 'true'
         and public.hr_party_risk_unseen(public.hr_hunt_party_of(v_uid, v_slot), v_uid, v_slot, v_h->>'hunt', v_h->>'risk', (v_h->>'session')::uuid) then
        raise exception using errcode = 'HRC70', message = 'bold_own'; end if;
      -- (1) LOOT BY PLAN$n$),
      ('public.hr_carry_on(integer[],bigint,uuid,jsonb)',
       $o$      -- (8) TAMSIN'S TASK$o$,
       $n$      -- RISK-SHOWN: in, and holding the hunt's row; the plan was read before that, and a hunt on Bold it did not name keeps nobody it was not shown to.
      if public.hr_party_risk_above(v_id, v_uid, (select s.risk from public.hr_danger_stances s where s.risk = v_h->>'risk' and not s.break_off)) then
        raise exception using errcode = 'HRC70', message = 'bold_own'; end if;
      -- (8) TAMSIN'S TASK$n$),
      -- (6) ...and its plan
      ('public.hr_carry_on_plan_of(uuid,integer[])',
       $o$      'risk', case when v_why is null and v_p.leader_user <> p_uid
                        and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null)
                   then public.hr_carry_on_risk_of(v_party, p_uid, v_hunt) end,
$o$,
       $n$      -- RISK-SHOWN (1912-party-told-before-bold.sql): of a hunt already running, the Risk it plays now; else the one the press would start on.
      'risk', case when v_why is null and v_p.leader_user <> p_uid then
                   case when exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then public.hr_party_hunt_risk(v_party)
                        else public.hr_carry_on_risk_of(v_party, p_uid, v_hunt) end end,
      'running', case when v_why is null and v_p.leader_user <> p_uid and exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then true end,
$n$),
      -- (7) the page's own reads, the receipt of a line
      ('public.hr_load(integer)',
       $o$  return public.hr_state_of(v_uid, coalesce(p_slot, 0));
$o$,
       $n$  perform public.hr_party_told_read(v_uid, array[coalesce(p_slot, 0)]);   -- TOLD-FIRST (1912-party-told-before-bold.sql): its page has the lines it was told
  return public.hr_state_of(v_uid, coalesce(p_slot, 0));
$n$),
      ('public.hr_boot(integer[],integer,boolean)',
       $o$  -- THE HEROES, in slot order$o$,
       $n$  perform public.hr_party_told_read(v_uid, v_open);   -- TOLD-FIRST (1912-party-told-before-bold.sql), as hr_load
  -- THE HEROES, in slot order$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'TOLD-FIRST: % does not hold this line exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure(f.sig);
    if v_md5 is distinct from f.post then raise exception 'TOLD-FIRST: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- the three that gained an argument, under the arguments they had: no second overload is left
drop function if exists public.hr_hunt_enter(integer, text, jsonb, integer, integer, uuid);
drop function if exists public.hr_carry_on(integer[], bigint, uuid);
drop function if exists public.hr_hunt_restart(integer, uuid, uuid);

-- ── §3 THE GRANTS of the three made again: a signed-in player's, nobody else's ──
revoke all on function public.hr_hunt_enter(integer, text, jsonb, integer, integer, uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.hr_carry_on(integer[], bigint, uuid, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.hr_hunt_restart(integer, uuid, uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.hr_hunt_restart(integer, uuid, uuid, text) to authenticated;
grant execute on function public.hr_hunt_enter(integer, text, jsonb, integer, integer, uuid, text) to authenticated;
grant execute on function public.hr_carry_on(integer[], bigint, uuid, jsonb) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_hunt_enter', 'hr_hunt_restart', 'hr_carry_on');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_hunt_enter', 'p_slot integer, p_hunt text, p_bag jsonb, p_preset integer, p_hours integer, p_idem uuid, p_risk text', 'authenticated',
   '1912-party-told-before-bold.sql: the hunt''s door for one hero; p_risk, the Risk the page showed for a friend''s running hunt, is compared and never stored'),
  ('hr_hunt_restart', 'p_slot integer, p_session uuid, p_idem uuid, p_risk text', 'authenticated',
   '1912-party-told-before-bold.sql: a hero''s last hunt again; p_risk as hr_hunt_enter''s, for a hero planned beside its own hero in a friend''s party'),
  ('hr_carry_on', 'p_slots integer[], p_gold bigint, p_idem uuid, p_risks jsonb', 'authenticated',
   '1912-party-told-before-bold.sql: the account''s one Carry On press; p_risks, the Risk the page showed for each hero that joins a friend''s hunt, is compared and never stored');

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- (a) one body for each verb, a signed-in player's only, and nobody outside the server calls the two reads. A leader on Bold with a friend seated: (b) the Start opens
-- nothing and tells the friend once, a second press at once neither; (c) ten seconds on it takes both in, (c2) but not a friend whose page never read it; (d) told of another Risk or ground, or too long ago: told
-- again; (e) an away friend holds nothing back and is told nothing; (f) on Steady nobody is told and nobody waits; (g) a friend who cannot go: not_ready, nobody told.
-- The friend's own press into the running hunt: (h) shown Steady, none or nothing, it is refused and nothing is written; (i) Carry On the same, with the plan; naming no Risk, it stays in
-- town; (j) shown Bold, each goes in.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000191201'; v_b constant uuid := '000000c0-0000-4000-a000-000000191202'; v_h constant text := 'mill_cellar';
  v jsonb; v_u uuid; v_pid uuid; v_role text; v_n int; r record;
begin
  for r in select q.f, q.open from (values ('public.hr_party_told_ms(uuid,integer,uuid,integer,text,text)', false), ('public.hr_party_risk_unseen(uuid,uuid,integer,text,text,uuid)', false),
      ('public.hr_party_told_read(uuid,integer[])', false), ('public.hr_party_risk_above(uuid,uuid,text)', false), ('public.hr_hunt_restart(integer,uuid,uuid,text)', true),
      ('public.hr_hunt_enter(integer,text,jsonb,integer,integer,uuid,text)', true), ('public.hr_carry_on(integer[],bigint,uuid,jsonb)', true)) q(f, open) loop
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_role, r.f, 'execute') is distinct from (r.open and v_role = 'authenticated') then raise exception 'told-first §4(a): % on %', v_role, r.f; end if;
    end loop;
  end loop;
  if (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('hr_hunt_enter', 'hr_hunt_restart', 'hr_carry_on')) <> 3 then raise exception 'told-first §4(a): an old signature is left'; end if;
  begin
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'told-first probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'told-first: hr_create_character refused: %', v - 'envelope'; end if;
      insert into public.character_names (user_id, slot, name, canonical) values (v_u, 0, 'Told ' || right(v_u::text, 2), 'told ' || right(v_u::text, 2));   -- a page loads a named hero only
      insert into public.hero_plans (user_id, slot, risk) values (v_u, 0, case when v_u = v_a then 'bold' else 'steady' end)
        on conflict (user_id, slot) do update set risk = excluded.risk;
    end loop;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_hunt_party_invite_player(0, v_b, 0, gen_random_uuid());
    v_pid := public.hr_hunt_party_of(v_a, 0);
    perform public.hr_party_seat_into(v_pid, v_b, 0);
    -- (b)
    v := public.hr_hunt_party_start(0, v_h, gen_random_uuid());
    if v->>'error' is distinct from 'party_told' or (v->>'wait_ms')::int <> 10000 or jsonb_array_length(v->'seats') <> 1 then raise exception 'told-first §4(b): a Start on Bold answered %', v - 'envelopes'; end if;
    v := public.hr_hunt_party_start(0, v_h, gen_random_uuid());
    select count(*) into v_n from public.party_notices n where n.user_id = v_b and n.kind = 'ground_warn' and n.actor_user = v_a and n.hunt_id = v_h and n.risk = 'bold';
    if v->>'error' is distinct from 'party_told' or v_n <> 1 or exists (select 1 from public.hunt_sessions h where h.user_id in (v_a, v_b)) or exists (select 1 from public.party_notices n where n.user_id = v_a) then
      raise exception 'told-first §4(b): % notices, %', v_n, v - 'envelopes'; end if;
    -- (d)
    update public.party_notices n set at = now() - interval '11 seconds' where n.user_id = v_b;
    if public.hr_party_told_ms(v_b, 0, v_a, 0, v_h, 'bold') <> -1 then raise exception 'told-first §4(d): nobody read it, and it counts'; end if;
    perform set_config('request.jwt.claim.sub', v_b::text, true); perform public.hr_load(0); perform set_config('request.jwt.claim.sub', v_a::text, true);
    if public.hr_party_told_ms(v_b, 0, v_a, 0, v_h, 'bold') is distinct from 10000 then raise exception 'told-first §4(d): read a moment ago, and its ten seconds are gone'; end if;
    update public.party_notices n set read_at = now() - interval '10 seconds' where n.user_id = v_b;
    if public.hr_party_told_ms(v_b, 0, v_a, 0, v_h, 'bold') is distinct from 0 or public.hr_party_told_ms(v_b, 0, v_a, 0, v_h, 'steady') is not null
       or public.hr_party_told_ms(v_b, 0, v_a, 0, 'mill_pond', 'bold') is not null or public.hr_party_told_ms(v_b, 0, v_b, 0, v_h, 'bold') is not null then raise exception 'told-first §4(d): told of one, read for another'; end if;
    update public.party_notices n set at = now() - interval '121 seconds' where n.user_id = v_b;
    if public.hr_party_told_ms(v_b, 0, v_a, 0, v_h, 'bold') is not null then raise exception 'told-first §4(d): a notice that is gone still counts'; end if;
    -- (g)
    delete from public.party_notices n where n.user_id = v_b;
    begin
      update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = v_b and slot = 0;
      v := public.hr_hunt_party_start(0, v_h, gen_random_uuid());
      if v->>'error' is distinct from 'not_ready' or exists (select 1 from public.party_notices n where n.user_id = v_b) then raise exception 'told-first §4(g): a friend who cannot go: %', v - 'envelopes'; end if;
      raise exception using errcode = 'HR870', message = 'undo';
    exception when sqlstate 'HR870' then null; end;
    -- (e)
    begin
      update public.hunt_party_members m set joined_at = now() - interval '1 day' where m.party_id = v_pid and m.user_id = v_b;
      delete from public.social_presence s where s.user_id = v_b;
      v := public.hr_hunt_party_start(0, v_h, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 1 or jsonb_array_length(v->'left') <> 1 or exists (select 1 from public.party_notices n where n.user_id = v_b and n.kind = 'ground_warn') then
        raise exception 'told-first §4(e): an away friend: %', v - 'envelopes'; end if;
      raise exception using errcode = 'HR870', message = 'undo';
    exception when sqlstate 'HR870' then null; end;
    -- (f)
    begin
      update public.hero_plans p set risk = 'steady' where p.user_id = v_a;
      v := public.hr_hunt_party_start(0, v_h, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 2 or exists (select 1 from public.party_notices n where n.user_id = v_b and n.kind = 'ground_warn') then raise exception 'told-first §4(f): a Start on Steady: %', v - 'envelopes'; end if;
      raise exception using errcode = 'HR870', message = 'undo';
    exception when sqlstate 'HR870' then null; end;
    -- (c)
    begin
      perform public.hr_party_notice(v_b, 0, 'ground_warn', v_a, 0, v_h, 'bold');
      update public.party_notices n set at = now() - interval '10 seconds' where n.user_id = v_b;
      begin   -- (c2) nobody read it: that friend stays in town, and the leader goes
        v := public.hr_hunt_party_start(0, v_h, gen_random_uuid());
        if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 1 or v->'left'->0->>'error' is distinct from 'away' then raise exception 'told-first §4(c2): a line nobody read: %', v - 'envelopes'; end if;
        raise exception using errcode = 'HR871', message = 'undo';
      exception when sqlstate 'HR871' then null; end;
      perform set_config('request.jwt.claim.sub', v_b::text, true); perform public.hr_boot(array[0], 0, false); perform set_config('request.jwt.claim.sub', v_a::text, true);
      update public.party_notices n set read_at = n.read_at - interval '10 seconds' where n.user_id = v_b;
      v := public.hr_hunt_party_start(0, v_h, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 2 then raise exception 'told-first §4(c): told for ten seconds: %', v - 'envelopes'; end if;
      raise exception using errcode = 'HR870', message = 'undo';
    exception when sqlstate 'HR870' then null; end;
    -- the leader out alone on Bold, the friend back in town with its party's hunt running
    begin
      update public.hunt_party_members m set joined_at = now() - interval '1 day' where m.party_id = v_pid and m.user_id = v_b;
      v := public.hr_hunt_party_start(0, v_h, gen_random_uuid());
      if public.hr_party_hunt_risk(v_pid) is distinct from 'bold' then raise exception 'told-first: the leader''s hunt did not stand on Bold: %', v - 'envelopes'; end if;
      perform set_config('request.jwt.claim.sub', v_b::text, true);
      -- (h)
      v := public.hr_hunt_enter(0, v_h, '[]'::jsonb, 0, null, gen_random_uuid(), 'steady');
      if v->>'error' is distinct from 'risk_changed' or v->>'risk' is distinct from 'bold' or exists (select 1 from public.hunt_sessions h where h.user_id = v_b) then raise exception 'told-first §4(h): shown Steady: %', v; end if;
      v := public.hr_hunt_enter(0, v_h, '[]'::jsonb, 0, null, gen_random_uuid(), 'none');
      if v->>'error' is distinct from 'risk_changed' then raise exception 'told-first §4(h): shown none: %', v; end if;
      v := public.hr_hunt_enter(0, v_h, '[]'::jsonb, 0, null, gen_random_uuid());
      if v->>'error' is distinct from 'risk_changed' or exists (select 1 from public.hunt_sessions h where h.user_id = v_b) then raise exception 'told-first §4(h): a press that names none: %', v; end if;
      -- (i)
      v := public.hr_carry_on(array[0], 0, gen_random_uuid(), '{"0":"steady"}'::jsonb);
      if v->>'error' is distinct from 'risk_changed' or v->'plan'->'heroes'->0->>'risk' is distinct from 'bold' or v->'plan'->'heroes'->0->>'running' is distinct from 'true' then raise exception 'told-first §4(i): shown Steady: %', v - 'envelopes'; end if;
      v := public.hr_carry_on(array[0], 0, gen_random_uuid(), '{}'::jsonb);
      if v->>'error' is distinct from 'risk_changed' then raise exception 'told-first §4(i): shown none: %', v - 'envelopes'; end if;
      v := public.hr_carry_on(array[0], 0, gen_random_uuid());
      if (v->>'went')::int is distinct from 0 or v->'heroes'->0->>'why' is distinct from 'bold_own' or exists (select 1 from public.hunt_sessions h where h.user_id = v_b) then raise exception 'told-first §4(i): no Risk named: %', v - 'envelopes'; end if;
      -- (j)
      begin
        v := public.hr_carry_on(array[0], 0, gen_random_uuid(), '{"0":"bold"}'::jsonb);
        if (v->>'went')::int is distinct from 1 then raise exception 'told-first §4(j): Carry On shown Bold: %', v - 'envelopes'; end if;
        raise exception using errcode = 'HR871', message = 'undo';
      exception when sqlstate 'HR871' then null; end;
      v := public.hr_hunt_enter(0, v_h, '[]'::jsonb, 0, null, gen_random_uuid(), 'bold');
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'told-first §4(j): shown Bold: %', v; end if;
      raise exception using errcode = 'HR870', message = 'undo';
    exception when sqlstate 'HR870' then null; end;
    raise exception 'TOLD-FIRST-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'TOLD-FIRST-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
