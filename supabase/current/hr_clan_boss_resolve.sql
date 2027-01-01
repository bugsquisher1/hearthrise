-- supabase/current/hr_clan_boss_resolve.sql: hr_clan_boss_resolve AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_clan_boss_resolve

CREATE OR REPLACE FUNCTION public.hr_clan_boss_resolve(p_fight uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare r public.hr_clan_boss_rule%rowtype; f public.hr_clan_boss_fights%rowtype; s record; h record; v_w uuid; v_roll int; v_id uuid; v_name text;
begin
  -- CLAN-BOSS (2785-clan-boss.sql)
  select * into r from public.hr_clan_boss_rule q where q.id;
  select * into f from public.hr_clan_boss_fights q where q.id = p_fight;
  insert into public.hr_clan_boss_claims (fight_id, user_id, n, auto)
    select p_fight, q.user_id, q.n, true from (select x.user_id, public.hr_clan_boss_fit(p_fight, x.user_id) as n from public.hr_clan_boss_fighters x
      where x.fight_id = p_fight and x.may_claim
        and not exists (select 1 from public.hr_clan_boss_claims c where c.fight_id = p_fight and c.user_id = x.user_id)) q where q.n is not null;
  update public.hr_clan_boss_claims c set roll = public.hr_clan_boss_die(r.roll_max),
         bonus = coalesce((select l.bonus from public.hr_clan_boss_luck l where l.user_id = c.user_id), 0) where c.fight_id = p_fight and c.n is not null and c.roll is null;
  for s in select q.* from public.hr_clan_boss_spoils q where q.fight_id = p_fight and q.winner_name is null
            order by (select count(*) = 0 from public.hr_clan_boss_claims c where c.fight_id = p_fight and c.n = q.n), q.n loop
    select c.user_id, c.roll + c.bonus into v_w, v_roll from public.hr_clan_boss_claims c where c.fight_id = p_fight and c.n = s.n
     order by c.roll + c.bonus desc, c.roll desc, c.at, c.user_id limit 1;
    if v_w is null then
      select x.user_id into v_w from public.hr_clan_boss_fighters x where x.fight_id = p_fight and x.may_claim
         and not exists (select 1 from public.hr_clan_boss_spoils o where o.fight_id = p_fight and o.winner = x.user_id)
         and not exists (select 1 from public.hr_clan_boss_claims c where c.fight_id = p_fight and c.user_id = x.user_id and c.n is null) order by gen_random_uuid() limit 1;
    end if;
    continue when v_w is null;
    select x.slot into h from public.hr_clan_boss_fighters x where x.fight_id = p_fight and x.user_id = v_w;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_w, h.slot, s.base, s.slot, s.item_level, s.rarity, s.traits, s.signature_id, s.hunt_id, 0, 1, p_fight, s.n, floor(extract(epoch from now()) * 1000)::bigint)
      returning id into v_id;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta)
      values (v_w, h.slot, 'trait', 'clan_boss_spoils', s.base, jsonb_strip_nulls(jsonb_build_object('reason', 'clan_boss_spoils', 'piece', v_id, 'fight', p_fight, 'n', s.n,
              'rarity', s.rarity, 'traits', s.traits, 'signature', s.signature_id, 'roll', v_roll)));
    v_name := public.hr_social_name(v_w);
    update public.hr_clan_boss_spoils q set winner = v_w, winner_name = v_name, won_roll = v_roll where q.fight_id = p_fight and q.n = s.n;
    perform public.hr_clan_boss_say(f.clan_id, v_name, 'won ' || coalesce((select g.name from public.hr_signature_names g where g.signature_id = s.signature_id), (select i.name from public.hr_items i where i.item_id = s.base), 'a piece') || ' from the Rat King'
      || case when v_roll is null then '.' else ' with a roll of ' || v_roll || '.' end);
  end loop;
  -- the luck: every fighter who rolled and won nothing, and every winner
  insert into public.hr_clan_boss_luck as l (user_id, bonus)
    select c.user_id, r.luck_each from public.hr_clan_boss_claims c where c.fight_id = p_fight and c.n is not null
       and not exists (select 1 from public.hr_clan_boss_spoils o where o.fight_id = p_fight and o.winner = c.user_id) order by c.user_id
    on conflict (user_id) do update set bonus = l.bonus + excluded.bonus;
  update public.hr_clan_boss_luck l set bonus = 0 where l.user_id in (select o.winner from public.hr_clan_boss_spoils o where o.fight_id = p_fight);
end $function$;
