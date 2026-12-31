-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2962-clan-boss-party-weight.sql — THE CLAN BOSS: A PARTY ADDS THE HEALTH IT CAN REMOVE
--
-- STATUS: supabase/migration-notes/2962-clan-boss-party-weight.sql.json (STAGED; a balance change, applied only once the owner has seen it).
-- ORDER: the sequence in this file's name: after 2785 (the four bodies it splices), and only while no Clan Boss fight is open (§1 refuses otherwise). A second apply of 2785 puts the old lines and spoils numbers back: apply this file again after it.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-388.
--
-- ── WHY ─────────────────────────────────────────────────────────────────────
-- His Health grew by a quarter party for each hero, but heroes together do far more than heroes apart: a hero alone removed about a tenth of what a four does,
-- so it needed six hours to remove the Health it added, and a clan that let its lone heroes in lost to him.
--
-- ── WHAT ────────────────────────────────────────────────────────────────────
--   hr_clan_boss_rule.party_weight   what a party of one, two, three and four heroes adds, in thousandths of a hero (4000 is a full party), from what each size
--                                    removes an hour on the real engine (tools/balance-program/clan-boss.mjs). src/data/clan-boss.js partyWeight.
--   hr_clan_boss_credit              a member's weight builds up to that, over its first hour, as before.
--   hr_clan_boss_tick, _view         never under the largest party's weight, and the times an attack must be countered with it.
--   hr_clan_boss_lay                 the Spoils count the heroes brought, evenly (hero_first 1, hero_next 1); a member counts for what it brings. A weight is
--                                    read back as heroes off the same table. Who came after the fall is paid for by the points past his Health, the cheapest
--                                    hero first (400 for a member's first, then 900, 1300 for its fourth, 1400 for its third), so nobody who joins or returns
--                                    can take a piece away.
-- A full party of four adds, removes and earns what it did.
-- EXPLOIT SURFACE: no verb, argument, grant or table added. The number of heroes is the server's own count (hr_hunt_apply_instance's members), as before.
-- LOCKS, EDGE: none. CLIENT: src/data/clan-boss.js's numbers in one tooltip.
-- REVERSIBLE: put the old lines back (§2 holds both), hero_first 2, drop the column.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE RULE ──
do $mig$
begin
  if to_regprocedure('public.hr_clan_boss_lay(uuid,bigint)') is null then raise exception 'PRECONDITION: 2785 first (the Clan Boss)'; end if;
  /* a weight saved on 2785's scale would read back as more heroes on this one: no fight may be open while the scale changes */
  if (select p.prosrc not like '%PARTY-WEIGHT%' from pg_proc p where p.oid = 'public.hr_clan_boss_lay(uuid,bigint)'::regprocedure)
     and exists (select 1 from public.hr_clan_boss_fights f where f.claims_end is null and f.closed_at is null) then raise exception 'PRECONDITION: a Clan Boss fight is open; apply this once its Spoils are laid'; end if;
end $mig$;
alter table public.hr_clan_boss_rule add column if not exists party_weight int[] not null default '{400,1300,2700,4000}';
update public.hr_clan_boss_rule set party_weight = '{400,1300,2700,4000}', hero_first = 1, hero_next = 1 where id;

-- ── §2 THE SPLICES, md5 pinned before and after ──
-- the two bodies named below are hr_clan_boss_tick as 3391-mace-swing-chat.sql leaves it, before and after: 3391 went live first, and the replay runs it second
do $mig$
declare f record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_clan_boss_credit(text,integer,timestamptz,timestamptz,jsonb)', '626e8f5545825460f8d27464b7f42ad2', '661c673be719a336cef927c997ef811d',
     $o$           weight = greatest(h.weight, least(v_m.n * 1000, h.weight + v_m.n * 1000 * (x.fight_ms + v_left) / (r.weigh_minutes * 60000) - v_m.n * 1000 * x.fight_ms / (r.weigh_minutes * 60000)))::int
$o$,
     $n$           -- PARTY-WEIGHT (2962-clan-boss-party-weight.sql): what a party of this many removes, not its number of heroes
           weight = greatest(h.weight, least(r.party_weight[v_m.n], h.weight + r.party_weight[v_m.n] * (x.fight_ms + v_left) / (r.weigh_minutes * 60000) - r.party_weight[v_m.n] * x.fight_ms / (r.weigh_minutes * 60000)))::int
$n$),
    ('public.hr_clan_boss_tick()', '95fbfbbb383c2b6afa6716f47b20ffc5', '01adacb983b54212b08a7314d0aeb4d8',
     $o$greatest(coalesce(sum(x.weight), 0), coalesce(max(x.heroes) filter (where x.fight_ms > 0), 0) * 1000)$o$,
     $n$greatest(coalesce(sum(x.weight), 0), coalesce(r.party_weight[max(x.heroes) filter (where x.fight_ms > 0)], 0))$n$),
    ('public.hr_clan_boss_view(uuid,integer)', 'f0f8c83b6172eb8c0184a394f8035f9f', 'eb89528ef699b62ba646060e0f7a80d0',
     $o$ceil(a.break_each * greatest(v_heroes, 1) / r.party_full)$o$,
     $n$ceil(a.break_each * greatest(v_heroes, r.party_weight[1] / 1000.0) / r.party_full)$n$),
    ('public.hr_clan_boss_lay(uuid,bigint)', 'f8659a71a763eea22c1aa8f7ec8b7bd9', '9ba6096028b6ca69717c5af8372d8b6a',
     $o$  select coalesce(sum(least(q.weight, 1000)), 0)::bigint as one, coalesce(sum(greatest(q.weight - 1000, 0)), 0)::bigint as more,
         coalesce(sum(greatest(0, 1000 - q.weight)), 0)::bigint as late_one, coalesce(sum(greatest(0, q.heroes * 1000 - greatest(q.weight, 1000))), 0)::bigint as late_more
    into v_in from public.hr_clan_boss_fighters q where q.fight_id = p_fight and q.may_claim;
  v_n := ((v_in.one + least(v_in.late_one, v_paid)) * r.hero_first + (v_in.more + least(v_in.late_more, greatest(0, v_paid - v_in.late_one))) * r.hero_next)
         * r.spoils_of / (r.spoils_per * 1000 * (r.hero_first + r.hero_next * (r.party_full - 1)));
$o$,
     $n$  -- PARTY-WEIGHT (2962-clan-boss-party-weight.sql): each claimer's first, second, third and fourth hero is a step of the weights table. What its weight fills counts; the points
  -- past his Health pay for what is still owed, the cheapest step first, so one more member or one more hero never takes from what the rest already count
  select coalesce(floor(round(sum((s.had + least(s.owed, greatest(0, v_paid - s.before))) * 1000.0 * s.worth / s.step)
         * r.spoils_of / (r.spoils_per * 1000 * (r.hero_first + r.hero_next * (r.party_full - 1))), 6)), 0)::int into v_n
    from (select t.*, coalesce(sum(t.owed) over (order by t.step::numeric / t.worth, t.k rows between unbounded preceding and 1 preceding), 0) as before
            from (select w.k, w.step, w.worth, sum(least(w.step, greatest(0, q.weight - w.under))) as had,
                         sum(case when q.heroes >= w.k then greatest(0, w.step - greatest(0, q.weight - w.under)) else 0 end) as owed
                    from public.hr_clan_boss_fighters q
                   cross join (select k, coalesce(r.party_weight[k - 1], 0) as under, r.party_weight[k] - coalesce(r.party_weight[k - 1], 0) as step,
                                      case when k = 1 then r.hero_first else r.hero_next end as worth from generate_series(1, r.party_full) as g(k)) w
                   where q.fight_id = p_fight and q.may_claim group by w.k, w.step, w.worth) t) s;
$n$)) q(sig, pre, post, was, now) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 in (f.post, 'f3a3fd917ffbeb3e3d99c52d332763d8');   -- a second apply changes nothing
    if v_md5 not in (f.pre, 'b7b3b6ac352febd7d46786d3e507568c') then raise exception 'PARTY-WEIGHT: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    if (length(v_def) - length(replace(v_def, f.was, ''))) <> length(f.was) then raise exception 'PARTY-WEIGHT: % does not hold its line exactly once', f.sig; end if;
    execute replace(v_def, f.was, f.now);
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 not in (f.post, 'f3a3fd917ffbeb3e3d99c52d332763d8') then raise exception 'PARTY-WEIGHT: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- (a) the table holds one rising weight for each party size and a full party's is 1000 a hero; (b) an hour of a lone hero weighs party_weight[1], never more with
-- more hours; (c) the Spoils of a fight: six lone heroes and six in two parties (a four and a two) leave the same one piece, five leave none,
-- and a member who comes late, or comes back with more heroes, never takes a piece away; (d) no client role executes the four.
do $chk$
declare
  r public.hr_clan_boss_rule%rowtype; v_u uuid[] := '{}'; v_id uuid; v_f uuid := '00000000-0000-4000-8000-000000296200'; v_n int; v_from timestamptz := now() + interval '1 minute'; i int; c record; v_fn text;
begin
  select * into r from public.hr_clan_boss_rule q where q.id;
  if array_length(r.party_weight, 1) is distinct from r.party_full or r.party_weight[1] < 1 or r.party_weight[r.party_full] <> 1000 * r.party_full
     or exists (select 1 from generate_series(2, r.party_full) k where r.party_weight[k] <= r.party_weight[k - 1]) then raise exception 'party-weight §3(a): the weights read %', r.party_weight; end if;
  foreach v_fn in array array['public.hr_clan_boss_credit(text,integer,timestamptz,timestamptz,jsonb)', 'public.hr_clan_boss_tick()', 'public.hr_clan_boss_view(uuid,integer)', 'public.hr_clan_boss_lay(uuid,bigint)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute') then raise exception 'party-weight §3(d): a client role executes %', v_fn; end if;
  end loop;
  begin
    insert into public.hr_clan_boss_fights (id, clan_id, week, ends) values (v_f, null, now(), now() + interval '9 hours');
    for i in 1..7 loop
      v_id := ('00000000-0000-4000-8000-0000002962' || lpad(i::text, 2, '0'))::uuid; v_u := v_u || v_id;
      insert into auth.users (id) values (v_id) on conflict (id) do nothing;
      insert into public.hr_clan_boss_fighters (fight_id, user_id, week, slot, level, heroes) values (v_f, v_id, now(), 0, 45, 1);
    end loop;
    for i in 0..1 loop
      perform public.hr_clan_boss_credit(null, public.hr_clan_boss_called(45), v_from + make_interval(hours => i), v_from + make_interval(hours => i + 1),
        jsonb_build_array(jsonb_build_object('user', v_u[1], 'slot', 0, 'delta', jsonb_build_object('journal', jsonb_build_object('meta', jsonb_build_object('kills', 9))))));
      select q.weight into v_n from public.hr_clan_boss_fighters q where q.fight_id = v_f and q.user_id = v_u[1];
      if v_n is distinct from r.party_weight[1] then raise exception 'party-weight §3(b): % hour(s) of a lone hero weigh %', i + 1, v_n; end if;
    end loop;
    /* `fought`: the party whose weight a member put in before the fall; `brought`: the most heroes it came with; `points`: dealt past his Health */
    for c in select * from (values
      (array[1, 1, 1, 1, 1, 1, 0], array[1, 1, 1, 1, 1, 1, 0], 0, 1), (array[4, 2, 0, 0, 0, 0, 0], array[4, 2, 0, 0, 0, 0, 0], 0, 1),
      (array[1, 1, 1, 1, 1, 0, 0], array[1, 1, 1, 1, 1, 0, 0], 0, 0), (array[4, 1, 0, 0, 0, 0, 0], array[4, 1, 0, 0, 0, 0, 0], 0, 0),
      (array[1, 1, 1, 1, 1, 0, 0], array[1, 1, 1, 1, 1, 1, 0], 314, 0), (array[1, 1, 1, 1, 1, 0, 0], array[1, 1, 1, 1, 1, 1, 0], 315, 1),
      (array[1, 1, 1, 1, 1, 0, 0], array[1, 1, 1, 1, 1, 1, 4], 447, 1), (array[1, 1, 1, 1, 1, 0, 0], array[4, 1, 1, 1, 1, 1, 0], 315, 1),
      (array[3, 2, 0, 0, 0, 0, 0], array[4, 2, 0, 0, 0, 0, 0], 1024, 1), (array[3, 2, 0, 0, 0, 0, 0], array[4, 4, 0, 0, 0, 0, 0], 1024, 1)) q(fought, brought, points, want) loop
      for i in 1..7 loop
        update public.hr_clan_boss_fighters set may_claim = c.brought[i] > 0, heroes = greatest(1, c.brought[i]), milli = 0, late_milli = case when i = 1 then c.points * 1000 else 0 end,
          weight = coalesce(r.party_weight[c.fought[i]], 0) where fight_id = v_f and user_id = v_u[i];
      end loop;
      delete from public.hr_clan_boss_spoils where fight_id = v_f;
      v_n := public.hr_clan_boss_lay(v_f, 0);
      if v_n is distinct from c.want then raise exception 'party-weight §3(c): % before the fall, % in all and % points left % piece(s), want %', c.fought, c.brought, c.points, v_n, c.want; end if;
    end loop;
    raise exception 'PARTY-WEIGHT-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'PARTY-WEIGHT-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
