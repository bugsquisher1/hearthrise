// ════════════════════════════════════════════════════════════════════════
// src/session/account-privacy.js — DELETING AN ACCOUNT, THE WAY BACK, AND A COPY OF ITS DATA: THREE ASKS.
//
// The server decides everything (supabase/migrations/1322-account-privacy.sql): who (its auth.uid(), so no id is sent), when (its
// clock: the date comes back in the answer), whether the sign-in is fresh (the token's own signed `amr`) and what a copy holds.
//   requestDeletion   the password is the auth server's to check: a real sign-in, which refreshes the token the request then carries.
//                     A wrong one asks nothing of the game's server. Then one hr_account_delete_request. A yes reads the door again (the
//                     roster), whose refusal moves every screen to the way back (src/app/account-leaving.js).
//   keepAccount       one hr_account_keep. Moves nothing else; the page reloads to the characters screen.
//   exportData        one hr_account_export: the server's JSON, three a day. The file is the window's to make.
// Each answer is { ok: true, ... } or { ok: false, code }: the words are the window's (src/data/text/account.js).
// ════════════════════════════════════════════════════════════════════════
import { AUTH_COPY } from '../net/auth.js';
import { ACCOUNT_DELETE_WORD } from '../data/account-rules.js';
import { newIdem } from './catch-up.js';

/** Did the player type the word? Spaces and capitals don't count: a phone's keyboard picks those, not the player. Pure. */
export function wordTyped(typed) { return String(typed || '').trim().toUpperCase() === ACCOUNT_DELETE_WORD; }

/* The server's refusals each screen names; any other is `other`. */
const REQUEST_CODES = new Set(['stale_signin', 'rate_limited', 'gm_account', 'hunt_open']);
const KEEP_CODES = new Set(['account_gone', 'rate_limited', 'purge_started']);
const EXPORT_CODES = new Set(['export_limit', 'rate_limited']);

const bodyOf = (ans) => (ans && ans.body && typeof ans.body === 'object' ? ans.body : {});

/**
 * Ask to delete this account. { ok: true, purgeAt } once the server holds the request (the AccountSession has been told), else
 * { ok: false, code }: word | password | network | stale_signin | rate_limited | gm_account | hunt_open | other.
 * @param {object} account  the AccountSession
 * @param {string} password
 * @param {string} typed    what the player typed
 * @param {string} [key]    the idempotency key: the same press retried keeps it
 */
export async function requestDeletion(account, password, typed, key) {
  if (!wordTyped(typed)) return { ok: false, code: 'word' };
  if (!password) return { ok: false, code: 'password' };
  const proof = await account.auth.signIn(account.auth.email(), password);
  if (!proof.ok) return { ok: false, code: proof.message === AUTH_COPY.network ? 'network' : proof.message === AUTH_COPY.rateLimited ? 'rate_limited' : proof.message === AUTH_COPY.captcha ? 'other' : 'password' };
  const ans = await account.server.rpc('hr_account_delete_request', { p_confirm: ACCOUNT_DELETE_WORD, p_idem: key || newIdem() });
  const body = bodyOf(ans);
  if (ans.ok && body.ok === true) {
    /* the door's own word, at once: the roster's read is refused hr_account_leaving, and the AccountSession hands every screen to the way back */
    await account.roster();
    return { ok: true, purgeAt: body.purge_at };
  }
  if (ans.status === 0) return { ok: false, code: 'network' };
  return { ok: false, code: REQUEST_CODES.has(body.error) ? body.error : 'other' };
}

/** Cancel the deletion. { ok: true } on the server's yes, else { ok: false, code }: network | account_gone | rate_limited | other. */
export async function keepAccount(account, key) {
  const ans = await account.server.rpc('hr_account_keep', { p_idem: key || newIdem() });
  const body = bodyOf(ans);
  if (ans.ok && body.ok === true) return { ok: true };
  if (ans.status === 0) return { ok: false, code: 'network' };
  return { ok: false, code: KEEP_CODES.has(body.error) ? body.error : 'other' };
}

/** This account's data as the server builds it. { ok: true, data } or { ok: false, code }: network | export_limit | rate_limited | other. */
export async function exportData(account) {
  const ans = await account.server.rpc('hr_account_export', {});
  const body = bodyOf(ans);
  if (ans.ok && body.ok === true) return { ok: true, data: body };
  if (ans.status === 0) return { ok: false, code: 'network' };
  return { ok: false, code: EXPORT_CODES.has(body.error) ? body.error : 'other' };
}
