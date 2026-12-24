// ════════════════════════════════════════════════════════════════════════
// tests/_gm-lock.mjs — A TEST'S GAME MASTER, UNLOCKED (supabase/migrations/2070-gm-lock.sql). Not a guard: tests/gm-lock.mjs is.
//
// gmPass(db, uid) opens this account's session as its owner would after a code (written by the database's owner, no call of the game), gives back a code
// not yet spent, and returns the claims a request of that session carries. On a chain from before the lock it returns the plain claims.
// ════════════════════════════════════════════════════════════════════════
export const GM_SESSION = '000000c9-0000-4000-8000-00000000207a';

export const gmClaims = (uid, o = {}) => {
  const at = Math.floor(Date.now() / 1000) + (o.ago ? -o.ago : 0);
  return { sub: uid, role: 'authenticated', aal: o.aal || 'aal2', session_id: o.session || GM_SESSION,
    amr: [...(o.aal === 'aal1' ? [] : [{ method: 'totp', timestamp: at }]), { method: 'password', timestamp: at - 5 }] };
};

export async function gmPass(db, uid) {
  if (!(await db.query("select to_regclass('public.hr_gm_unlocks') is not null as on")).rows[0].on) return { sub: uid, role: 'authenticated' };
  await db.query(`insert into public.hr_gm_unlocks (user_id, session_id, until_at, spent_at) values ($1, $2, clock_timestamp() + interval '1 hour', 0)
    on conflict (user_id, session_id) do update set until_at = excluded.until_at, spent_at = 0`, [uid, GM_SESSION]);
  return gmClaims(uid);
}
