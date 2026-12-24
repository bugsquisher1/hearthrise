// ════════════════════════════════════════════════════════════════════════
// tests/_gm-lock.mjs — A TEST'S GAME MASTER, UNLOCKED (supabase/migrations/2070-gm-lock.sql). Not a guard: tests/gm-lock.mjs is.
//
// gmPass(db, uid) opens this account's session as its owner would after a code (written by the database's owner, no call of the game), gives back a code
// not yet spent, and returns the claims a request of that session carries. On a chain from before the lock it returns the plain claims.
// gmSignIn(db, uid, session) is the sign-in alone: as the auth server holds it, on the one authenticator the lock's list names, with the tools on.
// ════════════════════════════════════════════════════════════════════════
export const GM_SESSION = '000000c9-0000-4000-8000-00000000207a';
export const GM_FACTOR = '000000c9-0000-4000-8000-0000000f207a';

export const gmClaims = (uid, o = {}) => {
  const at = Math.floor(Date.now() / 1000) + (o.ago ? -o.ago : 0);
  return { sub: uid, role: 'authenticated', aal: o.aal || 'aal2', session_id: o.session || GM_SESSION,
    amr: [...(o.aal === 'aal1' ? [] : [{ method: 'totp', timestamp: at }]), { method: 'password', timestamp: at - 5 }] };
};

export async function gmSignIn(db, uid, session = GM_SESSION, factor = GM_FACTOR) {
  await db.query(`insert into auth.sessions (id, user_id, aal, factor_id) values ($1, $2, 'aal2', $3) on conflict (id) do update set user_id = excluded.user_id, aal = excluded.aal, factor_id = excluded.factor_id`, [session, uid, factor]);
  await db.query('update public.hr_gm_lock set tools_on = true, factors = array[$1::uuid] where id and (not tools_on or factors <> array[$1::uuid])', [GM_FACTOR]);
}

export async function gmPass(db, uid) {
  if (!(await db.query("select to_regclass('public.hr_gm_unlocks') is not null as on")).rows[0].on) return { sub: uid, role: 'authenticated' };
  await gmSignIn(db, uid);
  await db.query(`insert into public.hr_gm_unlocks (user_id, session_id, until_at, spent_at) values ($1, $2, clock_timestamp() + interval '1 hour', 0)
    on conflict (user_id, session_id) do update set until_at = excluded.until_at, spent_at = 0`, [uid, GM_SESSION]);
  return gmClaims(uid);
}
