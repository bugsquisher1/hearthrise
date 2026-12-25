// ════════════════════════════════════════════════════════════════════════
// src/net/auth.js — SIGN IN, CREATE AN ACCOUNT, RESET A PASSWORD, SIGN OUT.
//
// createAuth wraps one supabase-js client (src/net/supabase-bootstrap.js). It
// owns the account's sign-in and nothing about characters. Every answer is
// { ok, message } in plain English, never a throw.
//
// HONEST COPY, AND NO ACCOUNT PROBING. Creating an account with an email that
// already has one gets the same answer as a new one ("check your email … if you
// already have an account, sign in"), and a reset request always answers "if
// that email has an account, a link is on its way". The copy is true in every
// case and never says which emails exist.
//
// A REFUSAL SAYS WHY (Tyler 10-24: a 9-character password read "try again in a
// minute"). authErrorCopy reads supabase-js's error.code, then its status, then
// its message, and names the AUTH_COPY line that answers it: too short, leaked,
// address refused, too many tries, sign-ups closed, email not confirmed yet. Each
// call takes only the answers that cannot probe an account (sign-in tells apart
// nothing but "not confirmed yet", which the auth server says only to the right
// password); anything unknown reads as that call's own generic line.
//
// SIGN-OUT CLEARS EVERY COPY: supabase-js forgets the session, then every key
// that can hold a token on this device — the auth key in BOTH the device and
// the tab store, any `sb-*` key, the retired pre-reset keys — and the tab's
// session id and the heroes it had open, so the next sign-in is a new session
// that starts at the characters screen.
//
// THE RECOVERY LINK: a password-reset email opens the client with a recovery
// token in the URL; supabase-js signs the link in and reports PASSWORD_RECOVERY,
// which the app turns into the set-new-password screen (onChange 'recovery').
//
// THE TOKEN EVERY SERVER CALL CARRIES (live 2026-10-20: one player's tabs sent a
// token dead for 14 h, 805 times). supabase-js stops its refresh timer while a
// tab is hidden, so the cached access token went stale and every hunt poll from
// a background tab was refused (401) and the live view starved. Now:
//   freshToken()    a token valid for at least TOKEN_MARGIN_MS more; a stale one
//                   is refreshed first. One refresh at a time, shared by every
//                   caller in the tab (all CharacterSessions use one link).
//   renewToken(bad) after a 401: a newer token if one already arrived, else one
//                   forced refresh (shared the same way).
//   A refresh the server refuses ends the session: the token is gone, every later
//   call sends nothing (no request without a token), and onChange hears
//   'expired' so the app shows sign-in. A refresh lost to the network keeps the
//   session and simply sends nothing this time.
//   Waking a hidden tab checks the token before anything else is sent.
//
// THE BOOT READ NEVER WAITS ON THE AUTH LOCK (QA on live v0.2.74: a third of
// reloads reached the roster in 5.7-11.7 s instead of 1.1 s, each with gotrue's
// 'Lock "lock:hr-auth" was not released within 5000ms ... Forcefully acquiring').
// supabase-js serialises getSession behind a cross-tab Web Lock; whoever holds it
// (another tab refreshing, this page's own refresh in flight, a frozen tab) kept
// the first read, and the roster with it, waiting until supabase-js stole the lock
// at 5 s. refresh() now reads a stored session that still lasts straight from the
// store supabase-js keeps it in, which is what getSession would answer; only a
// missing or stale one waits for supabase-js.
//
// AND SUPABASE-JS ITSELF ASKS NO OTHER TAB UNLESS A REFRESH IS DUE (lane/a-boot-lock,
// src/net/auth-lock.js is its `auth.lock`): on the local world, a stale token behind a
// tab that never lets go took 7.5-12.5 s to the roster with 1-4 forced steals, because each
// request queued in the holder was granted to it in turn. A forced refresh here says so
// (o.lock.refreshing), since its token's expiry says it needs no lock: one refresher across tabs.
//
// ANOTHER ACCOUNT SIGNED IN ON THIS DEVICE (Andy 2026-11-06: "now i have 500k"). The session lives in the
// device store, so a sign-in to another account in another tab reaches this tab too (supabase-js's broadcast,
// its refresh tick, getSession's re-read), while this page still plays the first account: every call went out
// as the new one, its heroes drew under the old account's purse. Taking another account's session says
// 'switched' once (the page reloads as that account, src/app/boot.js), and tokensFor(uid) hands a login's
// calls that login's token only, so nothing made for one account is ever sent as another.
//
// A THROWN ERROR IS NOT A REFUSAL. Only the auth server's own answer ends a session; a step that
// failed for any other reason (the lock, say) keeps the session and sends nothing this time.
// Ending it there signs out the whole device.
// ════════════════════════════════════════════════════════════════════════

import { SESSION_CONFIG } from '../session/config.js';
import { PASSWORD_MIN_LENGTH } from '../data/account-rules.js';
import { say, pageLang } from '../data/lang.js';

/** A token closer than this to its expiry is refreshed before it is sent. */
export const TOKEN_MARGIN_MS = 60000;
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The game's Discord server, for an answer a player can't get past alone (signUpFull, a banned or closed account). */
export const DISCORD = 'https://discord.gg/NH44eMUYDK';
export const AUTH_COPY = Object.freeze({
  badEmail: say('Enter the email address for your account.'),
  passwordRule: say('At least {passwordminlength} characters.', { passwordminlength: PASSWORD_MIN_LENGTH }),
  shortPassword: say('Use at least {passwordminlength} characters.', { passwordminlength: PASSWORD_MIN_LENGTH }),
  leakedPassword: say('That password has shown up in a data leak. Pick a different one.'),
  weakPassword: say('That password is too easy to guess. Pick a different one.'),
  samePassword: say('That\'s the password you have now. Pick a new one.'),
  mismatch: say('The two passwords don\'t match.'),
  signInFailed: say('That email and password don\'t match an account.'),
  notConfirmed: say('Confirm your email using the link in your inbox, then sign in.'),
  signUpSent: say('Check your email for a link to finish creating your account. It can land in spam. If you already have an account, sign in instead.'),
  emailRefused: say('That email address can\'t be used. Check it, or use a different one.'),
  rateLimited: say('There\'ve been too many tries just now. Try again in a minute.'),
  /* the auth server's own limits on email: so many an hour for everyone, and a short wait between two to one address ({wait}, its own seconds) */
  emailLimit: say('Too many email requests right now. Try again in an hour.'),
  emailSoon: say('It\'s too soon to send another email. Try again in {wait}.'),
  signUpsClosed: say('New accounts can\'t be made right now. Sign-ups are closed.'),
  signUpLimit: say('Too many accounts were created from this connection today. Try again tomorrow.'),
  signUpFull: say('All spots for new players are taken. New spots are announced on Discord.'),
  captcha: say('The security check did not finish. Reload the page and try again.'),
  signUpFailed: say('Your account couldn\'t be created. Try again.'),
  resetSent: say('If that email has an account, a link to reset your password is on its way. It can land in spam.'),
  linkExpired: say('This link has expired or was already used. Sign in to request a new link, or select “Forgot password?” to reset your password.'),
  linkSent: say('A new link is on its way. It can land in spam.'),
  passwordSet: say('Your new password is saved. You\'re signed in.'),
  passwordFailed: say('That reset link has expired. Ask for a new one from the sign-in screen.'),
  network: say('Couldn\'t connect. Check your connection and try again.'),
  signedOut: say('You were signed out. Sign in again.'),
  loadFailed: say('Hearthrise couldn\'t finish loading. Check your connection and reload the page.'),
  /* the Reconnecting screen (src/app/boot.js showReconnecting) */
  reconnecting: say('Reconnecting'),
  reconnectLine: say('Couldn\'t connect. Retrying…'),
  signInAgain: say('Sign in again'),
  /* the sign-in screen's Credits page (src/app/legal-reader.js) */
  credits: say('Credits'),
});

export const fail = (message) => ({ ok: false, message });
export const isNetwork = (e) => !!e && (e.status === 0 || /fetch|network/i.test(String(e.message || '')));
const isRetryable = (e) => isNetwork(e) || (!!e && e.name === 'AuthRetryableFetchError');

/* supabase-js error.code -> the AUTH_COPY line. An email that already has an account is answered exactly as a new one, never told apart. */
const CODE_COPY = Object.freeze({
  user_already_exists: 'signUpSent', email_exists: 'signUpSent',
  email_address_invalid: 'emailRefused',
  over_request_rate_limit: 'rateLimited',
  signup_disabled: 'signUpsClosed',
  captcha_failed: 'captcha',
  email_not_confirmed: 'notConfirmed',
  same_password: 'samePassword',
});
/* the same, for an answer without a code */
const MESSAGE_COPY = Object.freeze([
  [/already (registered|exists)/i, 'signUpSent'],
  [/password should be at least/i, 'shortPassword'],
  [/pwned|data leak|leaked/i, 'leakedPassword'],
  [/signups? not allowed|signups? (are )?disabled/i, 'signUpsClosed'],
  [/invalid format|email address .*invalid/i, 'emailRefused'],
  [/rate limit/i, 'rateLimited'],
  [/captcha/i, 'captcha'],
  [/email not confirmed/i, 'notConfirmed'],
]);
/* TWO LIMITS, ONE CODE: over_email_send_rate_limit is both the hourly limit on email ("email rate limit exceeded") and the wait between
   two emails to one address ("you can only request this after 42 seconds"). The message's seconds tell them apart. */
const waitOf = (error) => { const m = /after (\d+) seconds?/i.exec(String((error && error.message) || '')); return m ? Number(m[1]) : 0; };
function emailLimitCopy(error) {
  if (error.code !== 'over_email_send_rate_limit' && !/email rate limit/i.test(String(error.message || '')) && !waitOf(error)) return null;
  return waitOf(error) ? 'emailSoon' : 'emailLimit';
}
/* The line `key` as said for `error` (the wait in the server's own seconds). */
export const wordsOf = (key, error) => { const n = waitOf(error); return AUTH_COPY[key].replace('{wait}', n === 1 ? say('{n} second', { n }) : say('{n} seconds', { n })); };
/** The auth server's wait between two emails to one address: the sign-up screen's resend counts it out. */
export const EMAIL_WAIT_S = 60;
const WEAK_REASON_COPY = Object.freeze([['length', 'shortPassword'], ['pwned', 'leakedPassword']]);

/** The AUTH_COPY key for a refused auth call (by error.code, status, then message), or null. */
export function authErrorCopy(error) {
  if (!error) return null;
  if (isNetwork(error)) return 'network';
  const code = typeof error.code === 'string' ? error.code : '';
  const msg = String(error.message || '');
  const fromMessage = () => { for (const [re, key] of MESSAGE_COPY) if (re.test(msg)) return key; return null; };
  if (code === 'weak_password' || error.name === 'AuthWeakPasswordError') {
    const why = Array.isArray(error.reasons) ? error.reasons : [];
    for (const [reason, key] of WEAK_REASON_COPY) if (why.includes(reason)) return key;
    return fromMessage() || 'weakPassword';
  }
  if (Object.prototype.hasOwnProperty.call(CODE_COPY, code)) return CODE_COPY[code];
  const mail = emailLimitCopy(error);
  if (mail) return mail;
  if (/too many accounts/i.test(msg)) return 'signUpLimit';   // hr_beta_signup_message
  if (/spots for new players/i.test(msg)) return 'signUpFull';   // hr_signup_gate and its trigger (3070)
  if (error.status === 429) return 'rateLimited';
  return fromMessage();
}

/* what each call may say; anything else is its own generic line */
const SIGN_IN_SAYS = new Set(['network', 'captcha', 'rateLimited', 'notConfirmed']);
const SIGN_UP_SAYS = new Set(['network', 'captcha', 'shortPassword', 'leakedPassword', 'weakPassword', 'emailRefused', 'rateLimited', 'emailLimit', 'emailSoon', 'signUpsClosed', 'signUpLimit', 'signUpFull', 'signUpSent']);
const NEW_PASSWORD_SAYS = new Set(['network', 'shortPassword', 'leakedPassword', 'weakPassword', 'samePassword', 'rateLimited']);
const copyFor = (error, says, other) => { const key = authErrorCopy(error); return says.has(key) ? key : other; };

/**
 * @param {object} o
 * @param {object} o.client      the supabase-js client
 * @param {object} o.device      HearthriseStorage (device store)
 * @param {object} o.tab         HearthriseStorage.session (tab store)
 * @param {string} o.redirectTo  where a reset or confirmation email sends the player back
 * @param {object} [o.config]    defaults to SESSION_CONFIG
 * @param {object} [o.doc]       the document, to check the token when a hidden tab wakes
 * @param {() => number} [o.now] the clock, for tests
 * @param {object} [o.store]     the store supabase-js keeps the session in (default: config authStore's)
 * @param {object} [o.lock]      supabase-js's lock (src/net/auth-lock.js), told of a forced refresh
 */
/* THE EMAILS SPEAK THE PLAYER'S LANGUAGE: the auth server's letters (confirm, reset) read the account's user_metadata.language
   (tools/lang/mail.mjs). Only a language that is not English is written, so an English account's metadata stays as it was. */
const mailWord = () => (pageLang() === 'en' ? null : pageLang());

export function createAuth(o) {
  const cfg = o.config || SESSION_CONFIG;
  const auth = o.client.auth;
  const now = o.now || (() => Date.now());
  let session = null;
  let renewing = null;
  const forcedRefresh = (fn) => (o.lock ? o.lock.refreshing(fn) : fn());
  const changeFns = new Set();
  const tell = (ev) => { for (const fn of Array.from(changeFns)) { try { fn(ev); } catch (e) { console.error('[auth] a listener failed', e); } } };

  const checked = async () => { const t = o.captcha && await o.captcha.token().catch(() => null); return t ? { captchaToken: t } : {}; };   // ./captcha.js

  const tokenOf = (s) => (s && s.access_token) || null;
  const userOf = (s) => (s && s.user && typeof s.user.id === 'string' && s.user.id) || null;
  const lasts = (s) => !!tokenOf(s) && (!s.expires_at || s.expires_at * 1000 - now() > TOKEN_MARGIN_MS);
  const sessionStore = o.store || (cfg.authStore === 'tab' ? o.tab : o.device);

  /* The session supabase-js stored, read without its lock: one whole session (a token, a refresh token, its expiry
     and its user), else null. Never throws. */
  function storedSession() {
    try {
      const s = sessionStore ? JSON.parse(sessionStore.get(cfg.authKey) || 'null') : null;
      const whole = !!s && typeof s.access_token === 'string' && typeof s.refresh_token === 'string'
        && Number.isFinite(s.expires_at) && !!s.user && typeof s.user.id === 'string';
      return whole ? s : null;
    } catch (e) { return null; }
  }

  /* Every session this tab takes comes through here: one for ANOTHER account than the one it held says 'switched' (above). */
  function adopt(s) {
    const was = userOf(session);
    session = s || null;
    const now = userOf(session);
    if (was && now && was !== now) tell('switched');
  }

  /* THE AUTH SERVER OUT OF REACH AT BOOT (audit 2026-12-17 client #1): a stored login whose token has run out is renewed by
     getSession, which answers no session and a retryable error when the network or the auth server is down, and keeps the login.
     That is not a signed-out player: `unreachable` says so, and the boot waits and asks again instead of drawing the sign-in form.
     Only the auth server's own refusal (supabase-js then forgets the stored login) is a login that is over. */
  let unreachable = false;
  const keptAfter = (kept, e) => !!kept && !!storedSession() && (!e || isRetryable(e) || e.__isAuthError !== true);

  async function refresh() {
    const kept = storedSession();
    unreachable = false;
    if (lasts(kept)) { adopt(kept); return session; }
    try {
      const { data, error } = await auth.getSession();
      adopt((data && data.session) || null);
      unreachable = !session && !!error && isRetryable(error) && keptAfter(kept, error);
    } catch (e) { session = null; unreachable = keptAfter(kept, e); }
    return session;
  }

  /* The session is over: forget it here and tell the app once. */
  function expire() {
    if (!session) return null;
    session = null;
    tell('expired');
    return null;
  }

  /* One refresh at a time for the tab. `force` skips the stored copy (it is the one the server refused). */
  function renew(force) {
    if (renewing) return renewing;
    const p = (async () => {
      try {
        if (!force) {
          /* getSession re-reads the shared store (another tab may have refreshed already) and refreshes a stale one. */
          const { data } = await auth.getSession();
          const s = (data && data.session) || null;
          if (lasts(s)) { adopt(s); return tokenOf(s); }
        }
        const { data, error } = await forcedRefresh(() => auth.refreshSession());
        const s = (data && data.session) || null;
        if (lasts(s)) { adopt(s); return tokenOf(s); }
        if (error && isRetryable(error)) return null;
        return expire();
      } catch (e) {
        return e && e.__isAuthError === true && !isRetryable(e) ? expire() : null;
      }
    })();
    renewing = p;
    p.then(() => { if (renewing === p) renewing = null; });
    return p;
  }

  async function freshToken() {
    if (lasts(session)) return tokenOf(session);
    if (!session) return null;
    return renew(false);
  }

  async function renewToken(bad) {
    if (!session) return null;
    if (lasts(session) && tokenOf(session) !== bad) return tokenOf(session);
    return renew(true);
  }

  if (o.doc && typeof o.doc.addEventListener === 'function') {
    o.doc.addEventListener('visibilitychange', () => { if (o.doc.visibilityState === 'visible') freshToken(); });
  }

  /** Every key on this device that can hold a token or a tab session. */
  function clearCopies() {
    for (const store of [o.device, o.tab]) {
      if (!store) continue;
      for (const k of store.keys()) if (k === cfg.authKey || k.startsWith(cfg.authKey + '-') || k.startsWith('sb-')) store.remove(k);
      for (const k of cfg.retiredAuthKeys) store.remove(k);
    }
    if (o.tab) { o.tab.remove(cfg.tabKey); o.tab.remove(cfg.openKey); }
    if (o.device) o.device.remove(cfg.openKey);   // the heroes this device played last (account-session.js lastOpen)
  }

  return {
    /** The auth client itself, for the login's own changes (src/session/account-login.js, which loads with Settings). */
    client: auth, redirectTo: o.redirectTo,
    refresh,
    /** The last refresh() kept a stored login it could not renew because the auth server was not reached (see refresh). */
    unreachable: () => unreachable && !session,
    /** A whole login is stored on this device (read without supabase-js's lock): a returning player, signed in or not yet renewed. */
    hasStoredLogin: () => !!storedSession(),
    session: () => session,
    userId: () => (session && session.user && session.user.id) || null,
    email: () => (session && session.user && session.user.email) || null,
    token: () => tokenOf(session),
    freshToken,
    renewToken,
    /** freshToken and renewToken for ONE login (`uid`, the account a page plays): that account's token, else null, so the
        server link sends nothing (a session another tab swapped in is another account's: see adopt). */
    tokensFor(uid) {
      const mine = (t) => (t && uid && userOf(session) === uid && tokenOf(session) === t ? t : null);
      /* `held`: the token in hand NOW, not expired, with no refresh and no wait (a page being left has no time for one: server.js keepalive) */
      const held = () => { const t = tokenOf(session); return t && (!session.expires_at || session.expires_at * 1000 > now()) ? mine(t) : null; };
      const kept = () => !!uid && userOf(session) === uid;   // the login, its token run out or not
      return { fresh: async () => mine(await freshToken()), renew: async (bad) => mine(await renewToken(bad)), held, kept };
    },

    warm() { if (o.captcha) o.captcha.warm(); },

    async signIn(email, password) {
      const e = String(email || '').trim();
      if (!EMAIL.test(e)) return fail(AUTH_COPY.badEmail);
      if (!password) return fail(AUTH_COPY.signInFailed);
      try {
        const { data, error } = await auth.signInWithPassword({ email: e, password, options: await checked() });
        if (error) {
          /* a sign-in server in trouble (5xx) never blames the password (bugs audit 2026-12-18) */
          const key = copyFor(error, SIGN_IN_SAYS, error.status >= 500 ? 'network' : 'signInFailed');
          return { ok: false, message: AUTH_COPY[key], unconfirmed: key === 'notConfirmed' };
        }
        adopt(data.session || null);
        return { ok: !!session, message: session ? '' : AUTH_COPY.signInFailed };
      } catch (err) { return fail(AUTH_COPY.network); }
    },

    async signUp(email, password, confirm) {
      const e = String(email || '').trim();
      if (!EMAIL.test(e)) return fail(AUTH_COPY.badEmail);
      if (String(password || '').length < PASSWORD_MIN_LENGTH) return fail(AUTH_COPY.shortPassword);
      if (password !== confirm) return fail(AUTH_COPY.mismatch);
      try {
        const { data, error } = await auth.signUp({ email: e, password, options: { emailRedirectTo: o.redirectTo, ...(mailWord() && { data: { language: mailWord() } }), ...(await checked()) } });
        /* A session in the answer means the auth server confirms no email: the player is signed in, so no "check your email"
           (playtest 2026-12-01). No session: the link is on its way. */
        if (!error && data && data.session) {
          adopt(data.session);
          if (session) return { ok: true, signedIn: true, message: '' };
        }
        /* An email that already has an account gets the same words as a new one (CODE_COPY). */
        const key = error ? copyFor(error, SIGN_UP_SAYS, 'signUpFailed') : 'signUpSent';
        return key === 'signUpSent' ? { ok: true, message: AUTH_COPY.signUpSent } : fail(wordsOf(key, error));
      } catch (err) { return fail(AUTH_COPY.network); }
    },

    /* A CONFIRMATION LINK LASTS ONE HOUR (mailer_otp_exp, read off the live auth config 2026-09-05), so whoever opens their mail the next
       morning has a dead link, and "open the link we sent you" went round in a circle (door panel 2026-11-04). Offered after the
       auth server said "not confirmed", which it says only to the right password, and on the screen a sign-up ends on; it answers the same for
       every other refusal. `wait`: the seconds the auth server asks before another email to this address. */
    async resendConfirmation(email) {
      const e = String(email || '').trim();
      if (!EMAIL.test(e)) return fail(AUTH_COPY.badEmail);
      try {
        const { error } = await auth.resend({ type: 'signup', email: e, options: { emailRedirectTo: o.redirectTo, ...(await checked()) } });
        const key = error ? authErrorCopy(error) : null;
        if (key === 'emailSoon') return { ok: false, message: wordsOf(key, error), wait: waitOf(error) };
        if (key === 'network' || key === 'rateLimited' || key === 'captcha' || key === 'emailLimit') return fail(AUTH_COPY[key]);
        return { ok: true, message: AUTH_COPY.linkSent };
      } catch (err) { return fail(AUTH_COPY.network); }
    },

    async requestReset(email) {
      const e = String(email || '').trim();
      if (!EMAIL.test(e)) return fail(AUTH_COPY.badEmail);
      try {
        const { error } = await auth.resetPasswordForEmail(e, { redirectTo: o.redirectTo, ...(await checked()) });
        /* a refusal to email this address is not said: only one with an account gets it (entry.reset_late says when to ask again) */
        const key = error ? (isRetryable(error) ? 'network' : authErrorCopy(error)) : null;
        if (key === 'network' || key === 'rateLimited' || key === 'captcha') return fail(AUTH_COPY[key]);
        return { ok: true, message: AUTH_COPY.resetSent };
      } catch (err) { return fail(AUTH_COPY.network); }
    },

    async setNewPassword(password, confirm) {
      if (String(password || '').length < PASSWORD_MIN_LENGTH) return fail(AUTH_COPY.shortPassword);
      if (password !== confirm) return fail(AUTH_COPY.mismatch);
      try {
        const { error } = await auth.updateUser({ password });
        if (error) return fail(AUTH_COPY[copyFor(error, NEW_PASSWORD_SAYS, error.status >= 500 ? 'network' : 'passwordFailed')]);
        await refresh();
        return { ok: true, message: AUTH_COPY.passwordSet };
      } catch (err) { return fail(AUTH_COPY.network); }
    },

    /** The language the account's letters come in, as it was last told: 'pt-BR', 'pl-PL', or null for none told. */
    mailLanguage: () => (session && session.user && session.user.user_metadata && session.user.user_metadata.language) || null,

    /** Tell the auth server the language this page is read in, when the account's letters would come in another one. Never throws. */
    async tellMailLanguage() {
      const user = session && session.user, want = mailWord();
      if (!user || this.mailLanguage() === want) return false;
      try { return !(await auth.updateUser({ data: { language: want } })).error; } catch (e) { return false; }   // the next sign-in asks again
    },

    /** Forget the session everywhere on this device. Resolves after the copies are gone. */
    async signOut() {
      try { await auth.signOut({ scope: 'local' }); } catch (e) { /* the copies below are the guarantee */ }
      session = null;
      clearCopies();
    },

    /** fn('signed-in' | 'signed-out' | 'recovery' | 'refreshed' | 'expired' | 'switched') on every auth event. */
    onChange(fn) {
      changeFns.add(fn);
      const { data } = auth.onAuthStateChange((event, s) => {
        adopt(s);
        if (event === 'PASSWORD_RECOVERY') fn('recovery');
        else if (event === 'SIGNED_OUT') fn('signed-out');
        else if (event === 'TOKEN_REFRESHED') fn('refreshed');
        else if (s && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'USER_UPDATED')) fn('signed-in');
      });
      return () => { changeFns.delete(fn); try { data.subscription.unsubscribe(); } catch (e) { /* gone */ } };
    },
  };
}
