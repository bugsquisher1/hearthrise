// ════════════════════════════════════════════════════════════════════════
// src/session/account-login.js — THE LOGIN ITSELF, CHANGED FROM INSIDE THE GAME (?ui=iron: Settings, Account & Privacy).
//
// A new email, a new password, and every other device signed out, all the auth server's to do (src/net/auth.js). The first two want the password
// typed again, because a game left open on a shared computer is not its owner. Answers { ok, message } in the auth server's words, or { ok: false,
// code: 'password' } for the wrong password. Nothing typed is kept.
// ════════════════════════════════════════════════════════════════════════
import { AUTH_COPY } from '../net/auth.js';

/** An address with only its first letter and its host shown (someone may be watching the screen). Pure. */
export const maskedEmail = (email) => String(email || '').replace(/^(.)[^@]*(?=@)/, '$1••••');

async function proven(auth, password) {
  if (!password) return { ok: false, code: 'password' };
  const r = await auth.signIn(auth.email(), password);
  return r.ok ? null : r.message === AUTH_COPY.signInFailed ? { ok: false, code: 'password' } : r;
}

/** Ask for another email. { ok: true, pending }: `pending` true while the letter's link has not been opened (the old address still signs in). */
export async function changeEmail(account, email, password) {
  const auth = account.auth, to = String(email || '').trim();
  if (!auth.goodEmail(to)) return { ok: false, message: AUTH_COPY.badEmail };
  if (to.toLowerCase() === String(auth.email()).toLowerCase()) return { ok: false, code: 'same' };
  const no = await proven(auth, password);
  if (no) return no;
  const r = await auth.change({ email: to });
  return r.ok ? { ok: true, pending: String(auth.email()).toLowerCase() !== to.toLowerCase() } : r;
}

/** Another password, then every other device signed out. { ok: true, others }: `others` false when only the second half failed. */
export async function changePassword(account, was, password, again) {
  const auth = account.auth, bad = auth.badPassword(password, again);
  if (bad) return { ok: false, message: bad };
  const no = await proven(auth, was);
  if (no) return no;
  const r = await auth.change({ password });
  return r.ok ? { ok: true, others: (await auth.signOutOthers()).ok } : r;
}

export const signOutOthers = (account) => account.auth.signOutOthers();
