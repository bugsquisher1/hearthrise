/* tests/_old-room-stance.mjs — A BOSS ROOM ON ANOTHER STANCE, for the arms that fight one to the end (boss-call-db.mjs, boss-hall-db.mjs).
   Since 3691-boss-no-risk.sql every boss room opens on the default stance and nobody can pick another, but a room opened before it keeps what it froze, and the
   server and the engine still play that out (a death in the room, its cascade, its Level XP). `playOn` makes the shipped hr_room_risk_of answer `risk` for this
   hero and room, in the test's own database only; with '' the shipped function answers, over an old saved pick and a deep Depth Limit. */
export async function playOn(db, uid, hunt, risk) {
  await db.exec(`do $h$ begin
    if to_regclass('public.harness_room_stance') is null then
      create table public.harness_room_stance (user_id uuid, hunt_id text, risk text, primary key (user_id, hunt_id));
      alter function public.hr_room_risk_of(uuid, integer, text) rename to harness_room_risk_shipped;
      execute $f$create function public.hr_room_risk_of(p_user uuid, p_slot integer, p_hunt text) returns text language sql stable set search_path = public, pg_catalog as $b$
        select coalesce((select x.risk from public.harness_room_stance x where x.user_id = p_user and x.hunt_id = p_hunt), public.harness_room_risk_shipped(p_user, p_slot, p_hunt)) $b$$f$;
    end if; end $h$`);
  await db.query('delete from public.harness_room_stance where user_id = $1 and hunt_id = $2', [uid, hunt]);
  if (risk) { await db.query('insert into public.harness_room_stance values ($1, $2, $3)', [uid, hunt, risk]); return; }
  await db.query(`insert into public.hero_plans (user_id, slot, depth_limit, room_risk) values ($1, 0, 100, jsonb_build_object($2::text, 'bold'))
    on conflict (user_id, slot) do update set depth_limit = 100, room_risk = excluded.room_risk`, [uid, hunt]);
}
