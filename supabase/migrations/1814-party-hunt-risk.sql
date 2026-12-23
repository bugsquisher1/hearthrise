-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1814-party-hunt-risk.sql — A PLAYER IS TOLD THE RISK OF A FRIEND'S RUNNING HUNT BEFORE JOINING IT
--
-- STATUS: supabase/migration-notes/1814-party-hunt-risk.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1706-party-invite-cancel.sql, whose image of hr_hunt_party_view it edits: 1706 applied again after this file refuses
--   and changes nothing, so this file goes into the release after the one that applies 1706.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-261.
--
-- WHY. Only Bold can kill a hero, and the Risk a hunt plays was sent only to the heroes already in it (hr_danger_view `playing`). A member coming back to
--   a friend's hunt, and a hero holding an invitation to one, joined it without knowing.
-- WHAT. hr_party_hunt_risk(party)  NEW, internal (no grant): the Risk the party's running hunt plays NOW, a boss room's too; null in town and off the scale.
--   hr_hunt_party_view gains `hunt_risk`, read only for a member who is NOT in that hunt, so a hunting hero's settle asks nothing more.
--   hr_party_invites_view gains `risk` on each invitation, beside the ground it already names, and leaves out one where either player blocked the other
--   (its Join is refused already).
-- WHO READS IT: the party's own members, who already read who hunts, and the hero an open invitation is for, who read the ground and now learns that a hunt is
--   under way there: they are asked to join it.
-- LOCKS: none; reads only. COST: one instance by key and its open sessions by index, for a seat in town and for each open invitation.
-- EDGE: none. CLIENT: src/session/party-sections.js `huntRisk` and the invitation's `risk`; without the keys nothing is said, as before.
-- REVERSIBLE: drop the function and the two views' added lines.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE RISK A PARTY'S HUNT PLAYS ──
-- The stored world's (a death on Bold lowers it), else the one the hunt began on, a ground's or a boss room's (never both, 1117). The instance outlives its
-- hunts and keeps the last one's Risk, so it is read only while a hero of the party is out in it.
create or replace function public.hr_party_hunt_risk(p_party uuid)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  -- HUNT-RISK (1814-party-hunt-risk.sql)
  select coalesce(nullif(public.hr_danger_world(i.world)->>'risk', ''), i.risk, i.room_risk)
    from public.hunt_instances i
   where i.id = p_party and exists (select 1 from public.hunt_sessions h where h.instance_id = i.id and h.ended_at is null)
$fn$;
revoke all on function public.hr_party_hunt_risk(uuid) from public, anon, authenticated, service_role;

-- ── §2 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_hunt_party_view(uuid,integer)', '537aa7dcd0eaab533afa596c763f7b82', '6e588ec48a87aca55a5f5c1103cd3650'),
    ('public.hr_party_invites_view(uuid,integer)', '53f2c751efaae75f840f991d9145c7f5', 'c5a6279ea139a1ee3aad47a8eeafb69d')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post or position('hr_party_hunt_risk(' in v_def) > 0;   -- in already: a second apply changes nothing, a later file's edit included
    if v_md5 is distinct from f.pre then raise exception 'HUNT-RISK: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_hunt_party_view(uuid,integer)',
       $o$    'id', v_pid, 'hunt', coalesce(v_p.hunt_id, v_own.hunt_id),
$o$,
       $n$    'id', v_pid, 'hunt', coalesce(v_p.hunt_id, v_own.hunt_id),
    -- HUNT-RISK (1814-party-hunt-risk.sql): the Risk the party's running hunt plays, for a member who is not in it; one who is reads its own (`danger`).
    'hunt_risk', case when v_pid is not null and v_own.instance_id is distinct from v_pid then public.hr_party_hunt_risk(v_pid) end,
$n$),
      ('public.hr_party_invites_view(uuid,integer)',
       $o$jsonb_build_object('id', i.id, 'party', i.party_id, 'hunt', p.hunt_id,
$o$,
       $n$jsonb_build_object('id', i.id, 'party', i.party_id, 'hunt', p.hunt_id,
                                                  'risk', public.hr_party_hunt_risk(p.id),   -- HUNT-RISK (1814-party-hunt-risk.sql): of its running hunt
$n$),
      ('public.hr_party_invites_view(uuid,integer)',
       $o$     where i.to_user = p_user and i.to_slot = p_slot and i.created_at > now() - public.hr_party_invite_ttl()
     order$o$,
       $n$     where i.to_user = p_user and i.to_slot = p_slot and i.created_at > now() - public.hr_party_invite_ttl()
       and not public.hr_social_blocked(p_user, i.from_user)   -- HUNT-RISK: a blocked player is told nothing of the party
     order$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'HUNT-RISK: % does not hold this line exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'HUNT-RISK: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- (a) nobody outside the server may call the read; (b) in town the party and its invitation name no Risk; (c) the leader out on Bold: the member in town and the
-- invited hero read bold, the leader itself nothing here; (c2) fallen to Steady in the stored world: both read steady; (d) a boss room's Risk is read; (e) the hunt over:
-- nothing, though the instance keeps its Risk; (f) a stranger reads nothing, and an invited hero the leader blocks loses the invitation.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000181401'; v_b constant uuid := '000000c0-0000-4000-a000-000000181402';
  v_c constant uuid := '000000c0-0000-4000-a000-000000181403'; v_d constant uuid := '000000c0-0000-4000-a000-000000181404';
  v jsonb; v_u uuid; v_id uuid; v_pid uuid; v_role text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_role, 'public.hr_party_hunt_risk(uuid)', 'execute') then raise exception 'hunt-risk §3(a): % may call it', v_role; end if;
  end loop;
  begin
    foreach v_u in array array[v_a, v_b, v_c, v_d] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'hunt-risk probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'hunt-risk: hr_create_character refused: %', v - 'envelope'; end if;
    end loop;
    -- a leads, b sits beside it in town, c holds an invitation, d is a stranger
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_hunt_party_invite_player(0, v_b, 0, gen_random_uuid());
    v_pid := public.hr_hunt_party_of(v_a, 0);
    perform public.hr_party_seat_into(v_pid, v_b, 0);
    v := public.hr_hunt_party_invite_player(0, v_c, 0, gen_random_uuid());
    if public.hr_hunt_party_of(v_b, 0) is distinct from v_pid or jsonb_array_length(public.hr_party_invites_view(v_c, 0)) <> 1 then raise exception 'hunt-risk: the party did not stand: %', v; end if;
    -- (b)
    if public.hr_hunt_party_view(v_b, 0)->>'hunt_risk' is not null or not public.hr_hunt_party_view(v_b, 0) ? 'hunt_risk' or public.hr_party_invites_view(v_c, 0)->0->>'risk' is not null then
      raise exception 'hunt-risk §3(b): a party in town names a Risk'; end if;
    -- (c)
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_pid, 'mill_cellar', 'party', now(), now()) on conflict (id) do nothing;
    insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
      values (gen_random_uuid(), v_a, 0, 'mill_cellar', now(), now(), now(), now(), v_pid) returning id into v_id;
    update public.hunt_instances set risk = 'bold', room_risk = null where id = v_pid;
    if public.hr_hunt_party_view(v_b, 0)->>'hunt_risk' is distinct from 'bold' or public.hr_party_invites_view(v_c, 0)->0->>'risk' is distinct from 'bold' then
      raise exception 'hunt-risk §3(c): the member read %, the invited hero %', public.hr_hunt_party_view(v_b, 0)->'hunt_risk', public.hr_party_invites_view(v_c, 0)->0->'risk'; end if;
    if public.hr_hunt_party_view(v_a, 0)->>'hunt_risk' is not null then raise exception 'hunt-risk §3(c): a hero in the hunt is read twice'; end if;
    -- (c2) the instance keeps the Risk it froze; the world it stores plays the lower one
    update public.hunt_instances set world = (select jsonb_build_object('v', s.version, 's', s.shape, 'w',
        (select jsonb_agg(case when g = (s.fields->'world'->>'risk')::int then to_jsonb('steady'::text) else 'null'::jsonb end order by g)
           from generate_series(0, (select max(x.value::int) from jsonb_each_text(s.fields->'world') x)) g))::text
      from public.hr_hunt_world_shape s where s.id) where id = v_pid;
    if public.hr_hunt_party_view(v_b, 0)->>'hunt_risk' is distinct from 'steady' or public.hr_party_invites_view(v_c, 0)->0->>'risk' is distinct from 'steady' then
      raise exception 'hunt-risk §3(c2): a hunt that fell to Steady read %', public.hr_hunt_party_view(v_b, 0)->'hunt_risk'; end if;
    update public.hunt_instances set world = null where id = v_pid;
    -- (d)
    update public.hunt_instances set risk = null, danger = null, room_risk = 'steady' where id = v_pid;
    if public.hr_hunt_party_view(v_b, 0)->>'hunt_risk' is distinct from 'steady' then raise exception 'hunt-risk §3(d): a boss room''s Risk read %', public.hr_hunt_party_view(v_b, 0)->'hunt_risk'; end if;
    -- (e)
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_id;
    if public.hr_hunt_party_view(v_b, 0)->>'hunt_risk' is not null or public.hr_party_invites_view(v_c, 0)->0->>'risk' is not null then raise exception 'hunt-risk §3(e): a hunt that is over names a Risk'; end if;
    -- (f)
    if public.hr_hunt_party_view(v_d, 0) is not null or public.hr_party_invites_view(v_d, 0) <> '[]'::jsonb then raise exception 'hunt-risk §3(f): a stranger reads the party'; end if;
    insert into public.chat_blocks (blocker_id, blocked_id) values (v_a, v_c);
    if public.hr_party_invites_view(v_c, 0) <> '[]'::jsonb then raise exception 'hunt-risk §3(f): a blocked player keeps the invitation'; end if;
    raise exception 'HUNT-RISK-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'HUNT-RISK-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
