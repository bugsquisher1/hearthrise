with s as (select h.id, h.user_id, h.slot, h.ended_at, extract(epoch from (h.settled_to-h.hunt_from))*1000 as moved,
  (select coalesce(sum((l.meta->>'ms')::numeric),0) from player_ledger l where l.session_id=h.id and l.kind='combat' and l.intent='accrue') as paid,
  (select coalesce(sum(case when jsonb_typeof(l.meta->'kills')='number' then (l.meta->>'kills')::int else 0 end),0) from player_ledger l where l.session_id=h.id) lk,
  coalesce(t.kills,0) tk from hunt_sessions h left join hunt_session_tally t on t.session_id=h.id)
select 'audit heroes='||count(*)||' time_mismatch='||count(*) filter (where moved<>paid)||' kill_mismatch='||count(*) filter (where lk<>tk)||' ended='||count(ended_at)||' kills='||sum(tk)||' double_intent='||(select count(*) from (select 1 from player_intents group by user_id,intent_id having count(*)>1) x)||
 ' state='||(select md5(string_agg(x,'|' order by x)) from (
   select user_id::text||slot||item_id||qty as x from player_inventory union all select user_id::text||slot||skill_id||xp from player_skills union all
   select user_id::text||slot||level_xp||coalesce(hp,0) from player_state union all select user_id::text||gold from account_wallet union all select id::text||world_swing||coalesce(world,'')||settled_to from hunt_instances) z)||
 ' rewards='||(select md5(string_agg(x,'|' order by x)) from (
   select user_id::text||slot||item_id||qty as x from player_inventory union all select user_id::text||slot||skill_id||xp from player_skills union all
   select user_id::text||slot||level_xp from player_state union all select user_id::text||gold from account_wallet) z) from s;
