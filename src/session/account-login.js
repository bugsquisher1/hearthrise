// ════════════════════════════════════════════════════════════════════════
// src/session/account-login.js — THE LOGIN ITSELF, CHANGED FROM INSIDE THE GAME (?ui=iron: Settings, Account & Privacy).
//
// A new email, a new password, and every other device signed out, all the auth server's to do (src/net/auth.js). The first two want the password
// typed again, because a game left open on a shared computer is not its owner. Answers { ok, message } in the auth server's words, or { ok: false,
// code: 'password' } for the wrong password. Nothing typed is kept.
// ════════════════════════════════════════════════════════════════════════
import { AUTH_COPY, EMAIL, authErrorCopy, fail, isNetwork, wordsOf } from '../net/auth.js';
import { PASSWORD_MIN_LENGTH } from '../data/account-rules.js';

/** An address with only its first letter and its host shown (someone may be watching the screen). Pure. */
export const maskedEmail = (email) => String(email || '').replace(/^(.)[^@]*(?=@)/, '$1••••');

/* The auth server asked for { email } or { password }: { ok, user } or its no in its own words ('' for one with none). An email that has an account
   already reads as one that can't be used. */
/** @returns {Promise<{ ok: boolean, message?: string, user?: any }>} */
async function change(auth, what) {
  try {
    const { data, error } = await auth.client.updateUser(what, { emailRedirectTo: auth.redirectTo });
    if (!error) return { ok: true, user: (data && data.user) || null };
    const key = authErrorCopy(error);
    return fail(key === 'signUpSent' ? AUTH_COPY.emailRefused : key ? wordsOf(key, error) : error.status >= 500 ? AUTH_COPY.network : '');
  } catch (e) { return fail(AUTH_COPY.network); }
}

/** End every other device's login; this one stays. */
export async function signOutOthers(account) {
  try {
    const { error } = await account.auth.client.signOut({ scope: 'others' });
    return error ? fail(isNetwork(error) ? AUTH_COPY.network : '') : { ok: true };
  } catch (e) { return fail(AUTH_COPY.network); }
}

async function proven(auth, password) {
  if (!password) return { ok: false, code: 'password' };
  const r = await auth.signIn(auth.email(), password);
  return r.ok ? null : r.message === AUTH_COPY.signInFailed ? { ok: false, code: 'password' } : r;
}

/** Ask for another email. { ok: true, pending }: `pending` true while the letter's link has not been opened (the old address still signs in). */
export async function changeEmail(account, email, password) {
  const auth = account.auth, to = String(email || '').trim();
  if (!EMAIL.test(to)) return { ok: false, message: AUTH_COPY.badEmail };
  if (to.toLowerCase() === String(auth.email()).toLowerCase()) return { ok: false, code: 'same' };
  const no = await proven(auth, password);
  if (no) return no;
  const r = await change(auth, { email: to });
  return r.ok ? { ok: true, pending: !r.user || String(r.user.email).toLowerCase() !== to.toLowerCase() } : r;
}

/** Another password, then every other device signed out. { ok: true, others }: `others` false when only the second half failed. */
export async function changePassword(account, was, password, again) {
  const auth = account.auth;
  if (String(password || '').length < PASSWORD_MIN_LENGTH) return fail(AUTH_COPY.shortPassword);
  if (password !== again) return fail(AUTH_COPY.mismatch);
  const no = await proven(auth, was);
  if (no) return no;
  const r = await change(auth, { password });
  return r.ok ? { ok: true, others: (await signOutOthers(account)).ok } : r;
}
