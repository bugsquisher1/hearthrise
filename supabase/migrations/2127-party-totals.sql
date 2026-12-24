-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2127-party-totals.sql — AN ENDED HUNT'S PARTY FIGURES STAND AS THAT HUNT LEFT THEM
--
-- STATUS: supabase/migration-notes/2127-party-totals.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name: after 1913 (hr_hunt_view's last splice). No later file restates these three bodies.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-327.
-- ── THE RULE ──────────────────────────────────────────────────────────────
-- While a hero hunts, its party's figures are the party's, live, as before. Once its own hunt has ended they are that hunt's: what its party had come to by
-- then, and nothing the rest do after it.
-- ── WHAT CHANGES, one splice each, md5 pinned before and after ─────────────
--   hr_hunt_analyzer_of   `party` of an ended hunt counts this hero's hunt and every hunt of its party that had ended by then (hr_hunt_view's `party_ends`, the
--                         same heroes: 1913); `heroes` says how many. A hunt still running, or one that ended later, is its own hero's.
--   hr_hunt_view          the report's `seats`: a seat is named by the hero that held it last before this hunt ended, never one who took it afterwards.
--   hr_hunt_section_view  `instance`: the room's clock and swing count (`settled_to`, `world_swing`) go to a hero hunting in it; an ended hunt keeps the
--                         room's id and kind.
-- LOCKS: none (three reads). No new verb, table, grant, statement or refusal word.
-- EDGE: none. CLIENT: none. The HUD's Party figures and the party's drops are drawn during a hunt only (src/shell/shell-hud.js huntUp); no screen reads
-- `party` of an ended hunt or `instance`. The report's damage by seat keeps the names it had when the hunt ended.
-- REVERSIBLE: put the old lines back (§1 holds both texts).
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICES ──
do $mig$
declare f record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_hunt_analyzer_of(uuid,integer,uuid)', '68c6f149da52f167b8750f5f53c203a2', 'b834cb56187deafd6b1badec0f530adb',
     $o$     and h.entered_at <= coalesce(v_s.ended_at, now())
$o$,
     $n$     and h.entered_at <= coalesce(v_s.ended_at, now())
     -- PARTY-TOTALS (2127-party-totals.sql): an ended hunt counts the hunts that had ended by then (hr_hunt_view's party_ends), so its figures stand
     and (v_s.ended_at is null or h.ended_at <= v_s.ended_at)
$n$),
    ('public.hr_hunt_view(uuid)', '91fec1b9062b0521724b97a6081eb18b', 'd928faad5b2069752957f2b01d654148',
     $o$                                          where o.instance_id = s.instance_id and o.seat = q.key::int
$o$,
     $n$                                          where o.instance_id = s.instance_id and o.seat = q.key::int
                                            and (s.ended_at is null or o.entered_at <= s.ended_at)   -- PARTY-TOTALS (2127-party-totals.sql): by the hunt's end
$n$),
    ('public.hr_hunt_section_view(uuid,integer)', 'aa3b58b138503aeb3b8bc7fdcd5a0abe', '68f976eb898da160c6e9693ee70d56a8',
     $o$    'instance', jsonb_build_object('id', i.id, 'kind', i.kind, 'world_swing', i.world_swing, 'settled_to', i.settled_to))
$o$,
     $n$    -- PARTY-TOTALS (2127-party-totals.sql): the room's clock is its hunters'
    'instance', jsonb_build_object('id', i.id, 'kind', i.kind)
      || case when s.ended_at is null then jsonb_build_object('world_swing', i.world_swing, 'settled_to', i.settled_to) else '{}'::jsonb end)
$n$)) q(sig, pre, post, was, now) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'PARTY-TOTALS: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    if (length(v_def) - length(replace(v_def, f.was, ''))) <> length(f.was) then
      raise exception 'PARTY-TOTALS: % does not hold this line exactly once: %', f.sig, left(f.was, 80); end if;
    execute replace(v_def, f.was, f.now);
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'PARTY-TOTALS: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- Three heroes hunt one room; seat 1 went home first. (a) while seat 0 hunts, its party's figures are all three's and the room's clock is on its page; (b) its
-- hunt over, they are its own and seat 1's, and stay so while seat 2 earns more; (c) after seat 2's hunt ends as well, still so, and seat 2's own ended hunt
-- counts all three; (d) the report names seat 1 by who held it in that hunt, not by who takes it later; (e) no client role executes the three.
do $chk$
declare
  v_u constant uuid[] := array['000000c0-0000-4000-a000-000000212701', '000000c0-0000-4000-a000-000000212702', '000000c0-0000-4000-a000-000000212703']::uuid[];
  v_s uuid[] := '{}'; v jsonb; v_id uuid; v_room uuid; v_hunt text; v_fn text; v_t timestamptz := date_trunc('second', now()); i int;
begin
  foreach v_fn in array array['public.hr_hunt_analyzer_of(uuid,integer,uuid)', 'public.hr_hunt_view(uuid)', 'public.hr_hunt_section_view(uuid,integer)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute') then raise exception 'party-totals §2(e): a client role executes %', v_fn; end if;
  end loop;
  begin
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    for i in 1..3 loop
      insert into auth.users (id) values (v_u[i]) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u[i], 'party-totals probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u[i]::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-totals: hr_create_character refused: %', v - 'envelope'; end if;
      insert into public.character_names (user_id, slot, name, canonical) values (v_u[i], 0, 'Zq Totals ' || i, 'zq totals ' || i);
      v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-totals: enter refused: %', v - 'envelope'; end if;
      select id, instance_id into v_id, v_room from public.hunt_sessions where user_id = v_u[i] and slot = 0 and ended_at is null;
      v_s := v_s || v_id;
      update public.hunt_sessions set instance_id = (select h.instance_id from public.hunt_sessions h where h.id = v_s[1]), seat = i - 1, entered_at = v_t - interval '1 hour',
             hunt_from = v_t - interval '1 hour', settled_to = v_t - interval '30 minutes', next_swing_at = v_t - interval '30 minutes' where id = v_id;
      update public.hunt_session_tally set kills = i, coins = 10 ^ i, report = case when i = 1 then '{"took": {"0": 5, "1": 7}}'::jsonb else report end where session_id = v_id;
    end loop;
    select instance_id into v_room from public.hunt_sessions where id = v_s[1];
    update public.hunt_instances set settled_to = v_t - interval '30 minutes', world_swing = 77 where id = v_room;
    update public.hunt_sessions set ended_at = v_t - interval '40 minutes', end_reason = 'left' where id = v_s[2];
    -- (a)
    v := public.hr_hunt_analyzer_of(v_u[1], 0, v_s[1])->'party';
    if (v->>'coins')::numeric is distinct from 1110 or (v->>'heroes')::int is distinct from 3 then raise exception 'party-totals §2(a): a running hunt counts %', v; end if;
    v := public.hr_hunt_section_view(v_u[1], 0)->'instance';
    if (v->>'world_swing')::int is distinct from 77 or v->>'settled_to' is null then raise exception 'party-totals §2(a): a running hunt''s room reads %', v; end if;
    -- (b)
    update public.hunt_sessions set ended_at = v_t - interval '30 minutes', end_reason = 'left' where id = v_s[1];
    update public.hunt_session_tally set kills = 50, coins = 5000 where session_id = v_s[3];
    v := public.hr_hunt_analyzer_of(v_u[1], 0, v_s[1])->'party';
    if (v->>'coins')::numeric is distinct from 110 or (v->>'kills')::int is distinct from 3 or (v->>'heroes')::int is distinct from 2 then raise exception 'party-totals §2(b): the ended hunt counts %', v; end if;
    v := public.hr_hunt_section_view(v_u[1], 0)->'instance';
    if v is distinct from jsonb_build_object('id', v_room, 'kind', 'solo') then raise exception 'party-totals §2(b): the ended hunt''s room reads %', v; end if;
    -- (c)
    update public.hunt_sessions set settled_to = v_t, ended_at = v_t, end_reason = 'left' where id = v_s[3];
    v := public.hr_hunt_analyzer_of(v_u[1], 0, v_s[1])->'party';
    if (v->>'coins')::numeric is distinct from 110 then raise exception 'party-totals §2(c): after the last hunt ended the first counts %', v; end if;
    v := public.hr_hunt_analyzer_of(v_u[3], 0, v_s[3])->'party';
    if (v->>'coins')::numeric is distinct from 5110 or (v->>'heroes')::int is distinct from 3 then raise exception 'party-totals §2(c): the last hunt to end counts %', v; end if;
    -- (d)
    update public.hunt_sessions set seat = 1, entered_at = v_t - interval '20 minutes', hunt_from = v_t - interval '20 minutes' where id = v_s[3];
    v := public.hr_hunt_view(v_s[1])->'tally'->'report'->'seats';
    if v is distinct from '{"0": "Zq Totals 1", "1": "Zq Totals 2"}'::jsonb then raise exception 'party-totals §2(d): the ended hunt''s seats read %', v; end if;
    raise exception 'PARTY-TOTALS-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'PARTY-TOTALS-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
