-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1112-party-notice-risk.sql — THE PARTY'S FAR-PICK NOTICE SAYS THE RISK: a member told its leader picked a ground
--   above its Level is told the Risk the party would hunt on, because only Bold can kill it (lane/qa11-risk-notice, backend-architect,
--   2026-12-02; docs/design/redesign/12-targets.md section 12, designer).
--
-- STATUS: supabase/migration-notes/1112-party-notice-risk.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 2027-02-18-party-truth.sql, whose hr_hunt_party_warn,
--   hr_party_notice and hr_party_notices_view it restates (no later file writes them; §0 pins all three), after 1056/1057 (hero_plans.risk,
--   hr_danger_rules.default_risk) and after 1105, whose hr_danger_freeze is the rule the Risk is read by (§4(g) executes both and compares).
--   Either half may land first: an old client ignores the key, a new one reads a missing key as no Risk.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- Only Bold kills (RD-Q3 a), a death costs the member's own Level XP, and the leader alone picks the Risk (Tyler 2026-10-20). A member
-- who reads only "above Sorrel's Level" cannot tell a safe slow night from 6% of its Level.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- party_notices.risk text null   a stance id of hr_danger_stances, on a ground_warn alone (party_notices_risk_ck); every other kind null.
-- hr_hunt_party_warn(slot, hunt, idem)   same signature, refusals, answer and grants. It also reads the Risk, on the server, never from an
--   argument: where hr_danger_grounds holds the ground, the LEADER's hero_plans.risk or else hr_danger_rules.default_risk, kept only when
--   hr_danger_stances holds it (what hr_danger_freeze would freeze that instant); off the scale, null. It hands it to each notice.
-- hr_party_notice(user, slot, kind, actor, actor_slot, hunt default null, risk default null)   dropped and made again with the trailing
--   argument (a second overload would make the 5 and 6 argument calls ambiguous). Every other caller passes none, so it writes null. Same
--   body otherwise, same revokes: no client role, no engine role.
-- hr_party_notices_view(user, slot)   each notice also carries 'risk'. Same readers (hr_state_of's party_notices section alone).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- No new lock and no new writer: one read of the caller's own plan in the verb's own transaction. A Risk set between the warning and the
-- Start is the client's to ask about again (its ask key carries the Risk, src/shell/go-ask.js); each press is a new key, so each tells the
-- seats what stood then; a replayed key answers the first answer and writes no second notice. The drop and the create are one transaction,
-- so no caller finds neither: plpgsql callers re-plan on the next call. A second apply is byte-identical.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None added. No verb, argument, grant or policy moves. The Risk is a catalogue id the server read off the leader's own plan, so nothing a
-- client typed reaches another player. A member learns the leader's stance for the ground it is being asked into, which the hunt would show
-- it anyway. Display only: no value moves and no gate reads it (not a money surface).
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- No row. One word (5 to 8 bytes) on a row that lives an hour, 16 a hero at most; up to 20 bytes a notice in the section. The verb
-- reads four more rows by primary key, on the ask alone. The settle reads none of it.
--
-- EDGE: none. RESIDUE: none.
-- REVERSIBLE: drop the 7 argument hr_party_notice, re-create the three bodies from 2027-02-18-party-truth.sql with its revokes (their images
--   are §0's pre pins), drop the column.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PINS ────────────────────────────────────────────────
-- Each restated body is the image this file was written over (2027-02-18-party-truth.sql's, on the replayed chain) or this file's own (a
-- second apply): md5 of prosrc with carriage returns removed. ...or 1115-far-pick-taken-back.sql's (`later`), or for the warning
-- 1117-boss-room-risk.sql's (`last`): this file restates its own, and 1115's and 1117's retries restate that.
do $mig$
declare v_md5 text; r record;
begin
  if to_regclass('public.party_notices') is null then raise exception 'PRECONDITION: apply 2027-02-18-party-truth.sql first (party_notices)'; end if;
  if to_regclass('public.hr_danger_grounds') is null or to_regclass('public.hr_danger_stances') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_danger_rules' and column_name = 'default_risk')
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hero_plans' and column_name = 'risk') then
    raise exception 'PRECONDITION: apply 1056-danger-scale.sql and 1057-danger-falls.sql first (hero_plans.risk, hr_danger_rules.default_risk)'; end if;
  for r in select * from (values
    ('public.hr_hunt_party_warn(integer,text,uuid)', '6d0d5844f7bdbf6f9de4a434cc0f0635', '8cb441b5b2edd1ee70f3c6ff6dafb80f', 'fb43a89f89d4ad421e11814972921b2e', '394480069cfc1ea2f77da2be4d08c071'),
    ('public.hr_party_notices_view(uuid,integer)', '8c2b4a4f6b684a6e1676aa136f30be42', 'dc1620bf82f93bed9bf113a289eae7c1', 'f727026247b88ac872811e08476f8979', null)
  ) p(sig, pre, post, later, last) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 is null then raise exception 'PIN: % is missing', r.sig; end if;
    if v_md5 is distinct from r.pre and v_md5 is distinct from r.post and v_md5 is distinct from r.later and v_md5 is distinct from r.last then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own (%): md5 % - another file moved it; restate from the new image',
        r.sig, r.pre, r.post, v_md5; end if;
  end loop;
  -- hr_party_notice: exactly one, the 6 argument image or this file's 7 argument one.
  if (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'hr_party_notice') <> 1 then
    raise exception 'PIN: hr_party_notice has % overloads, want one', (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'hr_party_notice'); end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'hr_party_notice';
  if not ((to_regprocedure('public.hr_party_notice(uuid,integer,text,uuid,integer,text)') is not null and v_md5 = '2ca13eab1279aff4f2fb7ec0bf3a73ef')
       or (to_regprocedure('public.hr_party_notice(uuid,integer,text,uuid,integer,text,text)') is not null and v_md5 = 'c8142d41d8497bd393c0f167f2d72153')) then
    raise exception 'PIN: hr_party_notice is neither the image this file was written over nor its own: md5 % - another file moved it; restate from the new image', v_md5; end if;
end $mig$;

-- ── §1 THE COLUMN ────────────────────────────────────────────────────────────
alter table public.party_notices add column if not exists risk text;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conname = 'party_notices_risk_ck' and conrelid = 'public.party_notices'::regclass) then
    alter table public.party_notices add constraint party_notices_risk_ck
      check (risk is null or (kind = 'ground_warn' and risk ~ '^[a-z0-9_]{1,64}$')); end if;
end $mig$;
comment on column public.party_notices.risk is '1112-party-notice-risk.sql: on a ground_warn, the Risk the leader''s plan played when it asked (hr_danger_stances), null off the Danger scale and on every other kind. Written only by hr_hunt_party_warn. Display only: no value, no gate reads it.';

-- ── §2 THE WRITER: hr_party_notice, one argument longer ──────────────────────
drop function if exists public.hr_party_notice(uuid, integer, text, uuid, integer, text);
create or replace function public.hr_party_notice(p_user uuid, p_slot integer, p_kind text, p_actor uuid, p_actor_slot integer, p_hunt text default null, p_risk text default null)
returns void language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  -- PARTY-TRUTH (2027-02-18-party-truth.sql). A courtesy over a move already made: any failure degrades to "no notice",
  -- never to a refused party verb. The actor's own account already knows (party-intents.js re-reads its heroes).
  -- PARTY-NOTICE-RISK (1112-party-notice-risk.sql): p_risk is hr_hunt_party_warn's alone; every other caller passes none.
  begin
    if p_user is null or p_slot is null or p_actor is null or p_actor_slot is null or p_user = p_actor then return; end if;
    delete from public.party_notices n where n.user_id = p_user and n.slot = p_slot
       and (n.at <= now() - interval '1 hour'
            or n.id in (select o.id from public.party_notices o where o.user_id = p_user and o.slot = p_slot order by o.at desc, o.id offset 15));
    insert into public.party_notices (user_id, slot, kind, actor_user, actor_slot, hunt_id, risk)
      values (p_user, p_slot, p_kind, p_actor, p_actor_slot, p_hunt, p_risk);
  exception when others then
    raise warning 'hr_party_notice: not written for %/% (%)', p_user, p_slot, sqlerrm;
  end;
end $$;

-- ── §3 THE READER AND THE VERB ───────────────────────────────────────────────
create or replace function public.hr_party_notices_view(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $$
#variable_conflict use_column
begin
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): the newest eight of the last hour; the client shows each id once.
  -- PARTY-NOTICE-RISK (1112-party-notice-risk.sql): 'risk', the stance a ground warning was asked on, else null.
  return (select coalesce(jsonb_agg(x.j order by x.at desc, x.id), '[]'::jsonb) from (
    select n.id, n.at, jsonb_build_object('id', n.id, 'kind', n.kind, 'who', left(public.hr_character_name(n.actor_user, n.actor_slot), 24), 'hunt', n.hunt_id, 'risk', n.risk) as j
      from public.party_notices n
     where n.user_id = p_user and n.slot = p_slot and n.at > now() - interval '1 hour'
     order by n.at desc, n.id limit 8) x);
end $$;

create or replace function public.hr_hunt_party_warn(p_slot integer, p_hunt text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  c_verb constant text := 'hunt_party_warn';
  v_uid uuid := auth.uid(); v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype; v_floor int; v_m record; v_lv int; v_under jsonb := '[]'::jsonb; v_risk text;
begin
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): the floor stays a warning (Tyler 2026-10-18) and the pick the leader's (10-20):
  -- this refuses nothing and starts nothing. It says which seats stand under the ground, to the leader and to each of them.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_hunt is null or not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = p_hunt) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_ground')); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  select * into v_p from public.hunt_parties where id = v_pid;
  if not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;
  -- PARTY-NOTICE-RISK (1112-party-notice-risk.sql; 12-targets section 12): the Risk this party would hunt on if it started now, read as
  -- hr_danger_freeze reads it: the LEADER's plan, else the catalogue's default, and only a stance the catalogue holds; off the scale, null.
  if exists (select 1 from public.hr_danger_grounds g where g.hunt_id = p_hunt) then
    select hp.risk into v_risk from public.hero_plans hp where hp.user_id = v_p.leader_user and hp.slot = v_p.leader_slot;
    if v_risk is null then select r.default_risk into v_risk from public.hr_danger_rules r where r.id; end if;
    if not exists (select 1 from public.hr_danger_stances s where s.risk = v_risk) then v_risk := null; end if;
  end if;
  select h.band_min into v_floor from public.hr_hunts h where h.hunt_id = p_hunt;
  if v_floor is not null then
    for v_m in select m.user_id, m.slot, m.seat from public.hunt_party_members m where m.party_id = v_pid order by m.seat loop
      v_lv := public.hr_level_of(v_m.user_id, v_m.slot);
      continue when v_lv >= v_floor;
      v_under := v_under || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot), 'level', v_lv));
      perform public.hr_party_notice(v_m.user_id, v_m.slot, 'ground_warn', v_uid, p_slot, p_hunt, v_risk);
    end loop;
  end if;
  v_r := jsonb_build_object('ok', true, 'floor', v_floor, 'under', v_under);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $$;

-- ── THE GRANTS (unchanged; the re-made function starts with none) ────────────
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_party_notice(uuid,integer,text,uuid,integer,text,text)', 'public.hr_party_notices_view(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then
        execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;
revoke execute on function public.hr_hunt_party_warn(integer, text, uuid) from public, anon, service_role;
grant  execute on function public.hr_hunt_party_warn(integer, text, uuid) to authenticated;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the column, its check, the grants: no client or engine role runs either internal, no client role touches the table, one
--     hr_party_notice; (b) a leader on Bold, Steady and Careful, then on no stance, then with no plan at all, warns a member under the floor:
--     the notice reads bold, steady, careful, the default, the default, never the member's own plan; (c) a replayed key tells no seat twice;
-- (d) a ground off the scale reads null; (e) a stance the catalogue does not hold reads null; (f) every other kind writes null, and the
--     table refuses a Risk on one; (g) the notice read what hr_danger_freeze froze, by a Start in the same breath.
do $chk$
declare
  c_a   constant uuid := '000000d8-0000-4000-a000-000011120001';
  c_b   constant uuid := '000000d8-0000-4000-a000-000011120002';
  k     constant text := '000000d8-0000-4000-a000-0000';
  v jsonb; v_n jsonb; v_u uuid; v_on text; v_off text; v_def text; v_role text; v_fn text; v_pid uuid; v_i int := 0; v_set text; v_want text; v_other text;
begin
  -- (a)
  if (select data_type from information_schema.columns where table_schema = 'public' and table_name = 'party_notices' and column_name = 'risk') is distinct from 'text' then
    raise exception 'party-notice-risk §4(a): party_notices.risk is not a text column'; end if;
  if to_regprocedure('public.hr_party_notice(uuid,integer,text,uuid,integer,text)') is not null
     or (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'hr_party_notice') <> 1 then
    raise exception 'party-notice-risk §4(a): hr_party_notice is not one function: a 6 argument call is ambiguous'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach v_fn in array array['public.hr_party_notice(uuid,integer,text,uuid,integer,text,text)', 'public.hr_party_notices_view(uuid,integer)'] loop
      if has_function_privilege(v_role, v_fn::regprocedure, 'execute') then raise exception 'party-notice-risk §4(a): % runs %', v_role, v_fn; end if;
    end loop;
    if has_table_privilege(v_role, 'public.party_notices', 'select') or has_table_privilege(v_role, 'public.party_notices', 'insert')
       or has_table_privilege(v_role, 'public.party_notices', 'update') or has_table_privilege(v_role, 'public.party_notices', 'delete')
       or has_any_column_privilege(v_role, 'public.party_notices', 'select') or has_any_column_privilege(v_role, 'public.party_notices', 'update') then
      raise exception 'party-notice-risk §4(a): % reaches party_notices', v_role; end if;
  end loop;
  if not (select relrowsecurity from pg_class where oid = 'public.party_notices'::regclass)
     or exists (select 1 from pg_policy where polrelid = 'public.party_notices'::regclass) then
    raise exception 'party-notice-risk §4(a): party_notices lost its row security or gained a policy'; end if;
  if has_function_privilege('anon', 'public.hr_hunt_party_warn(integer,text,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_hunt_party_warn(integer,text,uuid)', 'execute') then
    raise exception 'party-notice-risk §4(a): the warn verb''s grants moved'; end if;
  perform public.hr_assert_grant_hygiene(true);

  -- a ground on the scale and one off it, both with a floor a fresh hero stands under
  select g.hunt_id into v_on from public.hr_danger_grounds g join public.hr_hunts h using (hunt_id)
   where h.band_min > 1 and exists (select 1 from public.hr_hunt_grounds x where x.hunt_id = g.hunt_id) order by h.band_min, g.hunt_id limit 1;
  select x.hunt_id into v_off from public.hr_hunt_grounds x join public.hr_hunts h using (hunt_id)
   where h.band_min > 1 and not exists (select 1 from public.hr_danger_grounds g where g.hunt_id = x.hunt_id) order by h.band_min, x.hunt_id limit 1;
  select r.default_risk into v_def from public.hr_danger_rules r where r.id;
  if v_on is null or v_off is null or v_def is null or (select count(*) from public.hr_danger_stances s where s.risk in ('careful', 'steady', 'bold')) <> 3 then
    raise exception 'party-notice-risk §4: CONTROL: ground on the scale %, off it %, default %', v_on, v_off, v_def; end if;

  begin
    update public.hr_hunt_config set enabled = true where id;
    foreach v_u in array array[c_a, c_b] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u, 'Probe Risk ' || right(v_u::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'party-notice-risk §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'party-notice-risk §4: CONTROL: hr_create_character refused: %', v; end if;
      update public.player_state set active_kind = 'idle', active_id = null where user_id = v_u and slot = 0;
      insert into public.social_presence (user_id, slot, seen_at) values (v_u, 0, now()) on conflict (user_id) do update set seen_at = now();
    end loop;
    delete from public.hr_rate_counters where user_id in (c_a, c_b);
    -- B (the member) plans Careful for itself, alone; then A leads and B sits with it
    v := public.hr_hunt_risk_set(0, 'careful', (k || '11120101')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-notice-risk §4: CONTROL: B''s own Risk answered %', v; end if;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_hunt_party_invite(0, 'Probe Risk 2', (k || '11120102')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-notice-risk §4: CONTROL: the invite answered %', v; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_hunt_party_accept(0, (public.hr_state_of(c_b, 0)->'party_invites'->0->>'id')::uuid, (k || '11120103')::uuid);
    v_pid := public.hr_hunt_party_of(c_a, 0);
    if coalesce(v->>'ok', '') <> 'true' or v_pid is null or public.hr_hunt_party_of(c_b, 0) is distinct from v_pid then
      raise exception 'party-notice-risk §4: CONTROL: B did not sit with A: %', v; end if;
    perform set_config('request.jwt.claim.sub', c_a::text, true);

    -- (b) (c) (d) (e): the leader's plan, the ground, what the member is told
    for v_set, v_other, v_want in select * from (values
        ('bold', v_on, 'bold'), ('steady', v_on, 'steady'), ('careful', v_on, 'careful'), ('none', v_on, v_def), ('-', v_on, v_def),
        ('bold', v_off, null), ('!', v_on, null)) t(s, g, w) loop
      v_i := v_i + 1;
      delete from public.party_notices where user_id = c_b;
      delete from public.hr_rate_counters where user_id in (c_a, c_b);
      if v_set = '-' then      -- no plan row at all
        delete from public.hero_plans where user_id = c_a and slot = 0;
      elsif v_set = '!' then   -- a stance the catalogue does not hold
        update public.hero_plans set risk = 'no_such_stance' where user_id = c_a and slot = 0;
        if not found then raise exception 'party-notice-risk §4(e): CONTROL: the leader has no plan row'; end if;
      else
        v := public.hr_hunt_risk_set(0, v_set, (k || '1112020' || v_i)::uuid);
        if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-notice-risk §4: CONTROL: the leader''s Risk % answered %', v_set, v; end if;
      end if;
      v := public.hr_hunt_party_warn(0, v_other, (k || '1112030' || v_i)::uuid);
      if coalesce(v->>'ok', '') <> 'true' or not exists (select 1 from jsonb_array_elements(v->'under') e where e->>'name' = 'Probe Risk 2') then
        raise exception 'party-notice-risk §4: CONTROL: probe % (% on %): the warning answered %', v_i, v_set, v_other, v; end if;
      v_n := public.hr_state_of(c_b, 0)->'party_notices';
      if jsonb_array_length(v_n) <> 1 or v_n->0->>'kind' is distinct from 'ground_warn' or v_n->0->>'hunt' is distinct from v_other
         or not (v_n->0 ? 'risk') or v_n->0->>'risk' is distinct from v_want then
        raise exception 'party-notice-risk §4(%): probe %: the leader on % at % told the member %, want risk %',
          case when v_i <= 5 then 'b' when v_i = 6 then 'd' else 'e' end, v_i, v_set, v_other, v_n, coalesce(v_want, 'null'); end if;
      -- (c) the same key again: the first answer, no second notice
      v := public.hr_hunt_party_warn(0, v_other, (k || '1112030' || v_i)::uuid);
      if jsonb_array_length(public.hr_state_of(c_b, 0)->'party_notices') <> 1 then
        raise exception 'party-notice-risk §4(c): a replayed key told the member twice'; end if;
    end loop;

    -- (f) every other kind is written with no Risk, and the table holds one to a ground_warn
    delete from public.party_notices where user_id = c_b;
    perform public.hr_party_notice(c_b, 0, 'left', c_a, 0);
    perform public.hr_party_notice(c_b, 0, 'removed', c_a, 0, null);
    if (select count(*) from public.party_notices where user_id = c_b and risk is null) <> 2 then
      raise exception 'party-notice-risk §4(f): another kind''s notice was not written, or carries a Risk: %', public.hr_state_of(c_b, 0)->'party_notices'; end if;
    begin
      insert into public.party_notices (user_id, slot, kind, actor_user, actor_slot, risk) values (c_b, 0, 'left', c_a, 0, 'bold');
      raise exception 'party-notice-risk §4(f): the table took a Risk on a leave';
    exception when check_violation then null;
    end;

    -- (g) ★ THE FREEZE SAYS THE SAME: the leader goes back to Bold, warns, and starts; the instance froze the Risk the notice told
    delete from public.party_notices where user_id = c_b;
    delete from public.hr_rate_counters where user_id in (c_a, c_b);
    v := public.hr_hunt_risk_set(0, 'bold', (k || '11120401')::uuid);
    v := public.hr_hunt_party_warn(0, v_on, (k || '11120402')::uuid);
    v_want := public.hr_state_of(c_b, 0)->'party_notices'->0->>'risk';
    v := public.hr_hunt_party_start(0, v_on, (k || '11120403')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-notice-risk §4(g): CONTROL: the start answered %', v; end if;
    if v_want is distinct from 'bold' or (select i.risk from public.hunt_instances i where i.id = v_pid) is distinct from v_want then
      raise exception 'party-notice-risk §4(g): the member was told %, the hunt froze %', v_want, (select i.risk from public.hunt_instances i where i.id = v_pid); end if;
    raise exception using errcode = 'HRN12', message = 'party-notice-risk §4 complete - rolling back';
  exception when sqlstate 'HRN12' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id in (c_a, c_b)) or exists (select 1 from auth.users where id in (c_a, c_b))
     or exists (select 1 from public.party_notices where user_id in (c_a, c_b)) or exists (select 1 from public.hero_plans where user_id in (c_a, c_b)) then
    raise exception 'party-notice-risk §4: a probe row leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'party-notice-risk §4 OK: a far pick''s notice says the leader''s Risk on % (default %), nothing on %', v_on, v_def, v_off;
end $chk$;
