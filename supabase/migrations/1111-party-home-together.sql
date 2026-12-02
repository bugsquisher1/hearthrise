-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1111-party-home-together.sql — A PARTY COMES HOME TOGETHER UNLESS ITS LEADER SAYS "THE REST HUNT ON"
--   (lane/kit-sizes, game designer, 2026-12-02; QA pass 8: the leader's Leave hunt left the other three hunting).
--
-- STATUS: supabase/migration-notes/1111-party-home-together.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base (after 1051-company-start.sql and
--   1093-party-rule.sql, whose bodies it splices).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE RULING (game designer) ───────────────────────────────────────────────
-- A party is one company: one plan, one Start (redesign 02 section 4), so by default it has one end. The leader's line "If one comes
--   home" now reads ALL COME HOME until the leader says otherwise: a Leave, a death, stamina or supplies ends every seat's hunt with the
--   first, paid to that moment. "The rest hunt on" stays one press away on the party switch and the company card, and it is remembered
--   (the leader's player_state.party_leave_together = false), so a party that wants to carry on decides it once.
--
-- ── THE CONTRACT (three ANCHORED SPLICES, each anchor must match exactly once or the file raises; a re-apply finds the post text) ──
-- hr_party_leave_together_of   unsaid leader's line: false -> TRUE (an open party). No party, a closed party: still false.
-- hr_company_line_set          'hunt_on' writes FALSE, never null, so the card's choice is said and is not read as the new default.
-- hr_company_falls_of          an unsaid hero reads as all_home on the card, matching what a party it leads does.
-- Unchanged: hr_party_leave_together_set (writes true or false), the engine (combat-sim.js cascadeFrom reads the same boolean), the
--   settle's proof (reads the helper in the same settle), the view, the trigger. EDGE: none. CLIENT: none (the switch shows the server's).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None new: a cascade end only STOPS value (1093's proof); no verb, grant, table or credit.
-- REVERSIBLE: the three splices backwards.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare
  v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    ('public.hr_party_leave_together_of(uuid,integer,uuid)',
     'where p.id = p_party and p.closed_at is null), false)', 'where p.id = p_party and p.closed_at is null),
                  exists (select 1 from public.hunt_parties p2 where p2.id = p_party and p2.closed_at is null))'),
    ('public.hr_company_line_set(text,text,uuid)',
     'set party_leave_together = case when p_value = ''all_home'' then true end,', 'set party_leave_together = (p_value = ''all_home''),'),
    ('public.hr_company_line_set(text,text,uuid)',
     'party_leave_together is distinct from case when p_value = ''all_home'' then true end;', 'party_leave_together is distinct from (p_value = ''all_home'');'),
    ('public.hr_company_falls_of(uuid)',
     'case when bool_and(coalesce(ps.party_leave_together, false)) then ''all_home''
                      when not bool_or(coalesce(ps.party_leave_together, false)) then ''hunt_on''',
     'case when bool_and(coalesce(ps.party_leave_together, true)) then ''all_home''
                      when not bool_or(coalesce(ps.party_leave_together, true)) then ''hunt_on''')
  ) as t(fn, pre, post) loop
    if to_regprocedure(v_r.fn) is null then raise exception 'PRECONDITION: % is missing', v_r.fn; end if;
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.pre, ''))) / length(v_r.pre);
    if v_n = 1 then
      execute replace(v_def, v_r.pre, v_r.post);
    elsif v_n = 0 and strpos(v_def, v_r.post) > 0 then
      null;  -- a re-apply: already this file's
    else
      raise exception 'SPLICE: % anchor matched % times (want 1, or 0 with the post text present)', v_r.fn, v_n;
    end if;
  end loop;
end $mig$;

revoke execute on function public.hr_party_leave_together_of(uuid, int, uuid) from public, anon, authenticated, service_role;
revoke execute on function public.hr_company_falls_of(uuid) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) unsaid: every seat of an open party reads all come home; (b) the leader's "The rest hunt on" (false) is every seat's;
-- (c) no party and a closed party read off; (d) the company card's hunt_on writes false and reads hunt_on, all_home reads all_home;
-- (e) the helper stays owner-only.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-0000a9a71111';
  v_b constant uuid := '000000c0-0000-4000-a000-0000a9a71112';
  k   constant text := '000000c0-0000-4000-a000-0000a9a7f';
  v jsonb; v_party uuid; v_fn text;
begin
  if has_function_privilege('authenticated', 'public.hr_party_leave_together_of(uuid,integer,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_party_leave_together_of(uuid,integer,uuid)', 'execute') then
    raise exception 'party-home §4(e): the helper is reachable by a client role'; end if;
  begin
    foreach v_fn in array array[v_a::text, v_b::text] loop
      insert into auth.users (id) values (v_fn::uuid) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_fn::uuid, 'Probe Home') on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_fn::uuid, 'party-home §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_fn, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-home §4: hr_create_character refused: %', v; end if;
    end loop;
    insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at)
      values (v_a, 0, 'flag', 'character_slot:1', 1, '', null, now()) on conflict do nothing;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-home §4: the second hero refused: %', v; end if;
    if public.hr_party_leave_together_of(v_a, 0, null) then raise exception 'party-home §4(c): a hero in no party reads on'; end if;
    v := public.hr_hunt_party_invite_own(0, 1, (k || '001')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-home §4: the own invite answered %', v; end if;
    v_party := public.hr_hunt_party_of(v_a, 0);
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_party, v_b, 0, 3);
    update public.player_state set party_leave_together = null where user_id in (v_a, v_b);
    -- (a) ★ THE RULING: unsaid, every seat comes home together
    if not public.hr_party_leave_together_of(v_a, 0, v_party) or not public.hr_party_leave_together_of(v_a, 1, v_party)
       or not public.hr_party_leave_together_of(v_b, 0, v_party) then
      raise exception 'party-home §4(a): an unsaid leader''s party does not come home together'; end if;
    -- (b) the leader says the rest hunt on: every seat reads off
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_party_leave_together_set(0, false, (k || '002')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or public.hr_party_leave_together_of(v_a, 1, v_party) or public.hr_party_leave_together_of(v_b, 0, v_party) then
      raise exception 'party-home §4(b): the leader''s "rest hunt on" is not every seat''s (%)', v; end if;
    -- (d) the company card
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_company_line_set('if_one_falls', 'hunt_on', (k || '003')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from public.player_state where user_id = v_a and party_leave_together is distinct from false)
       or public.hr_company_falls_of(v_a) <> 'hunt_on' or public.hr_party_leave_together_of(v_b, 0, v_party) then
      raise exception 'party-home §4(d): the card''s hunt_on reads % / %', v, public.hr_company_falls_of(v_a); end if;
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_company_line_set('if_one_falls', 'all_home', (k || '004')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or public.hr_company_falls_of(v_a) <> 'all_home' or not public.hr_party_leave_together_of(v_b, 0, v_party) then
      raise exception 'party-home §4(d): the card''s all_home reads % / %', v, public.hr_company_falls_of(v_a); end if;
    update public.player_state set party_leave_together = null where user_id = v_a;
    if public.hr_company_falls_of(v_a) <> 'all_home' then raise exception 'party-home §4(d): an unsaid company reads %', public.hr_company_falls_of(v_a); end if;
    -- (c) a closed party: off
    update public.hunt_parties set closed_at = now() where id = v_party;
    if public.hr_party_leave_together_of(v_a, 1, v_party) then raise exception 'party-home §4(c): a closed party reads on'; end if;
    raise exception using errcode = 'HRA11', message = 'party-home §4 complete - rolling back';
  exception when sqlstate 'HRA11' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id in (v_a, v_b)) or exists (select 1 from auth.users where id in (v_a, v_b)) then
    raise exception 'party-home §4: a probe row leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'party-home §4 OK: a party comes home together unless its leader says the rest hunt on';
end $chk$;
