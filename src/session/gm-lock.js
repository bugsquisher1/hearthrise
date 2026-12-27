// ════════════════════════════════════════════════════════════════════════
// src/session/gm-lock.js — THE GAME MASTER'S LOCK, SESSION SIDE (2070-gm-lock.sql, no UI). Loaded with the window's body alone.
//
// The lock is the server's: this file only carries a code to the auth server and asks to be let in. A page that skipped all of it would be answered
// `gm_locked` by every tool.
//   gmLockState(account)          { tools_on, until, now, two_step }
//   gmUnlock(account, code)       a code from an authenticator app, checked by the auth server, then this session opened for 2 hours (3320-gm-unlock-two-hours.sql)
//   gmRelock(account)             every session of this account locked
//   gmShutOff(account)            every tool off (only the database's switch turns them on), then this account signed out everywhere
//   gmDevices(account)            the authenticators set up: [{ id, name, at }], or null when the auth server was not reached
//   gmDeviceNew / gmDeviceOn / gmDeviceOff(account, …)   set one up: its picture and key, then its first code; or remove one
//   askGm(account, verb, send)    one tool's ask, for every page: `gm_code` asks for a new code (codeFrom) and sends again; `gm_locked` and `gm_off` tell the window
//   codeFrom(account, fn)         the window's prompt: fn(again) resolves true once a new code was checked, false when it was put away
//   lockHeard(account, fn)        fn() once the server says the tools are locked
// A code is never kept: it is sent once and forgotten. The setup key is held only until its first code.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { refusalOf } from './refusal.js';

const PROMPTS = new WeakMap(), HEARD = new WeakMap();
export const codeFrom = (account, fn) => { PROMPTS.set(account, fn); };
export const lockHeard = (account, fn) => { HEARD.set(account, fn); };
/* How many new codes one press may ask for: a code typed twice in its own half minute is asked for again. */
const TRIES = 3;

/** The server's answer: { ok:true, ...body }, or the refusal the window reads as words. */
export const answerOf = (ans) => (ans && ans.ok && ans.body && ans.body.ok === true ? ans.body : refusalOf(ans || {}));
const rpc = async (account, verb, name) => answerOf(await askVia(account, verb, () => account.server.rpc(name, {})));

/** One tool's ask through the lock. `run` sends it and answers what answerOf does. */
export async function throughLock(account, run) {
  let r = await run();
  for (let i = 0; i < TRIES && r && r.error === 'gm_code' && PROMPTS.has(account); i++) {
    if (!(await PROMPTS.get(account)(i > 0))) return { ok: false, error: 'gm_code' };
    r = await run();
  }
  if (r && (r.error === 'gm_locked' || r.error === 'gm_off') && HEARD.has(account)) HEARD.get(account)();
  return r;
}
export const askGm = (account, verb, send) => throughLock(account, async () => answerOf(await askVia(account, verb, send)));

export const gmLockState = (account) => rpc(account, 'gm_lock_state', 'hr_gm_lock_state');
export const gmRelock = (account) => rpc(account, 'gm_relock', 'hr_gm_relock');

/* ── The auth server's half ── */
const mfaOf = (account) => account.auth.client.mfa;
/* Why the auth server said no, as one of the window's own words. */
function noOf(error) {
  if (!error) return 'gm_code_wrong';
  if (error.status === 0 || error.name === 'AuthRetryableFetchError' || /fetch|network/i.test(String(error.message || ''))) return 'network';
  if (error.status === 429) return 'gm_code_rate';
  if (error.code === 'mfa_totp_enroll_not_enabled' || error.code === 'mfa_totp_verify_not_enabled') return 'gm_code_off';
  if (error.code === 'insufficient_aal') return 'gm_code';
  return 'gm_code_wrong';
}
const refused = (error) => ({ ok: false, error: noOf(error) });
const caught = async (run) => { try { return await run(); } catch (e) { return { ok: false, error: 'network' }; } };

async function factors(account) {
  const { data, error } = await mfaOf(account).listFactors();
  return error ? { error } : { all: (data && data.all) || [] };
}
const verified = (list) => list.filter((f) => f.factor_type === 'totp' && f.status === 'verified');

export async function gmDevices(account) {
  try {
    const { error, all } = await factors(account);
    return error ? null : verified(all).map((f) => ({ id: f.id, name: f.friendly_name || '', at: f.created_at }));
  } catch (e) { return null; }
}

/** One code, tried on each authenticator set up. The token that comes back carries the check. */
export const gmCheckCode = (account, code) => caught(async () => {
  if (!/^\d{6}$/.test(String(code || ''))) return { ok: false, error: 'gm_code_wrong' };
  const { error, all } = await factors(account);
  if (error) return refused(error);
  let last = null;
  for (const f of verified(all)) {
    const r = await mfaOf(account).challengeAndVerify({ factorId: f.id, code });
    if (!r.error) { await account.auth.refresh(); return { ok: true }; }
    last = r.error;
    if (noOf(last) !== 'gm_code_wrong') break;
  }
  return refused(last);
});

/** Open this session on the code its token already carries. */
export const gmOpen = (account) => rpc(account, 'gm_unlock', 'hr_gm_unlock');
export async function gmUnlock(account, code) {
  const r = await gmCheckCode(account, code);
  return r.ok ? gmOpen(account) : r;
}

/** Off first, then out: a sign-out that fails leaves the tools off all the same. */
export async function gmShutOff(account) {
  const r = await rpc(account, 'gm_shut_off', 'hr_gm_shut_off');
  if (r.ok) await caught(() => account.auth.client.signOut({ scope: 'global' }));
  return r;
}

/** Start one: { ok, id, picture, key }. What an earlier try left half set up is taken away first. */
export const gmDeviceNew = (account, name) => caught(async () => {
  const { error, all } = await factors(account);
  if (error) return refused(error);
  for (const f of all.filter((x) => x.status !== 'verified')) await mfaOf(account).unenroll({ factorId: f.id });
  const r = await mfaOf(account).enroll({ factorType: 'totp', issuer: 'Hearthrise', friendlyName: name });
  return r.error ? refused(r.error) : { ok: true, id: r.data.id, picture: r.data.totp.qr_code, key: r.data.totp.secret };
});
export const gmDeviceOn = (account, id, code) => caught(async () => {
  if (!/^\d{6}$/.test(String(code || ''))) return { ok: false, error: 'gm_code_wrong' };
  const r = await mfaOf(account).challengeAndVerify({ factorId: id, code });
  if (r.error) return refused(r.error);
  await account.auth.refresh();
  return { ok: true };
});
export const gmDeviceOff = (account, id) => caught(async () => {
  const r = await mfaOf(account).unenroll({ factorId: id });
  if (r.error) return refused(r.error);
  await account.auth.client.refreshSession();
  await account.auth.refresh();
  return { ok: true };
});
