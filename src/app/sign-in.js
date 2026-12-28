// ════════════════════════════════════════════════════════════════════════
// src/app/sign-in.js — THE SIGN-IN SCREENS.
//
// renderAuthScreen(box, auth, mode) draws one of:
//   'sign-in'       email + password; links to the other two, and to the Privacy Policy and the Terms
//   'create'        email + password + confirm; "By creating an account you agree to" the Terms and the Privacy Policy
//                   (both open over the screen: src/app/legal-reader.js)
//   'forgot'        email; sends the reset link
//   'set-password'  new password + confirm (the reset link landed here)
// and wires its form to src/net/auth.js. Every message shown is the auth
// module's plain-English answer. The screens hold no state of their own beyond
// the form fields; `onSignedIn` is called once the account is signed in.
// ════════════════════════════════════════════════════════════════════════

import { escapeHtml as esc } from '../utils/dom.js';
import { AUTH_COPY, DISCORD, EMAIL_WAIT_S } from '../net/auth.js';
import { PASSWORD_MIN_LENGTH } from '../data/account-rules.js';
import { MOBILE_QUERY } from '../render/mobile-query.js';
import { streamerOn } from '../render/streamer.js';
import { LEGAL_DOCS, openLegal } from './legal-reader.js';
import { BUILD } from '../build-info.js';
import { say, LANGUAGES, pageLang } from '../data/lang.js';

const FIELD = {
  email: '<label class="auth-field"><span>' + say('Email') + '</span><input name="email" type="email" autocomplete="email" required></label>',
  password: '<label class="auth-field"><span>' + say('Password') + '</span><input name="password" type="password" autocomplete="current-password" required></label>',
  /* The auth server's rule, said before the press (src/data/account-rules.js); the server still decides. */
  newPassword: '<label class="auth-field"><span>' + say('Password') + '</span><input name="password" type="password" autocomplete="new-password" minlength="' + PASSWORD_MIN_LENGTH + '" aria-describedby="auth-password-rule" required></label>'
    + '<p class="auth-lead" id="auth-password-rule">' + esc(AUTH_COPY.passwordRule) + '</p>',
  confirm: '<label class="auth-field"><span>' + say('Type it again') + '</span><input name="confirm" type="password" autocomplete="new-password" minlength="' + PASSWORD_MIN_LENGTH + '" required></label>',
};

/** The crest and the name over every account screen (pixel art of 90 px drawn at a whole 4 or 2 times, never between), and under them the
    language switch (its press is src/platform/language.js's: the pick kept, the page reloaded in it). */
const TONGUES = '<p class="auth-lang">' + LANGUAGES.map((l) => '<button type="button" class="auth-link" lang="' + l.value + '" data-lang="' + l.value + '" aria-pressed="' + (l.value === pageLang()) + '">' + l.label + '</button>').join('') + '</p>';
export const AUTH_BRAND = '<header class="auth-brand"><img class="auth-crest" src="assets/brand/hearthrise-crest.png?v=' + BUILD.cache + '" alt="" width="360" height="360">'
  + '<p class="auth-name">Hearthrise</p>'
  + TONGUES + '</header>';

/* The two pages a player can read from here (legal-reader.js), as presses. */
const legalLink = (which) => '<button type="button" class="auth-link" data-auth-legal="' + which + '">' + esc(LEGAL_DOCS[which].title) + '</button>';
/* Under the pitch, where the crest's column has room (the card's own height is spent on a phone, app.css): the sign-up
   says what pressing the button means; the sign-in just offers the pages, for everyone who joined before it did. */
const LEGAL_LINE = Object.freeze({
  create: '<p class="auth-legal">' + say('Creating an account means agreeing to the {x} and the {x2}.', { x: legalLink('terms'), x2: legalLink('privacy') }) + '</p>',
  'sign-in': '<p class="auth-legal is-links">' + legalLink('privacy') + legalLink('terms') + legalLink('credits') + '</p>',
});

const HERE_KEY = 'hr-signed-in-here';
/** This device has signed in before: the window says Welcome Back, and the front page's Play opens Sign In. Nothing is gated on it. */
export const knownHere = (win) => win.HearthriseStorage.get(HERE_KEY) === '1';
export const rememberHere = (win) => win.HearthriseStorage.set(HERE_KEY, '1');
/** The first screen of a page nobody is signed in on: Create Account for someone who pressed Play on the front page (play.html?new), or a friend's link, on a device that never
    signed in (third party audit 69: almost everyone from a store page has no account), else Sign In. Each has the other's press under it. */
export const firstMode = (win) => (/[?&](?:new\b|friend=[a-z0-9]{10}(?:&|$))/i.test(win.location.search) && !knownHere(win) ? 'create' : 'sign-in');

const RESEND = say('Send the email again');

const SCREENS = Object.freeze({
  'sign-in': { title: say('Sign in'), fields: ['email', 'password'], submit: say('Sign in'),
    links: [['create', say('Create an account')], ['forgot', say('Forgot password?')]] },
  create: { title: say('Create an account'), fields: ['email', 'newPassword', 'confirm'], submit: say('Create account'),
    links: [['sign-in', say('Back to sign in')]] },
  forgot: { title: say('Reset Password'), fields: ['email'], submit: say('Send reset link'),
    links: [['sign-in', say('Back to sign in')]] },
  'set-password': { title: say('Choose a new password'), fields: ['newPassword', 'confirm'], submit: say('Save password'), links: [] },
});


/**
 * @param {HTMLElement} box
 * @param {object} auth          createAuth(...)
 * @param {string} mode          'sign-in' | 'create' | 'forgot' | 'set-password'
 * @param {object} on            { signedIn(): void }
 * @param {string} [email]       what the last screen's email field held: Forgot your password after a wrong
 *                               password, or Back to sign in, never asks for it twice (door panel 2026-11-04)
 */
export function renderAuthScreen(box, auth, mode, on, email) {
  const s = SCREENS[mode] || SCREENS['sign-in'];
  if (auth.warm) auth.warm();
  /* no switch over a password reset: the link works once, and the reload would open the game with the old password */
  box.innerHTML = (mode === 'set-password' ? AUTH_BRAND.replace(TONGUES, '') : AUTH_BRAND).replace('</header>', (LEGAL_LINE[mode] || '') + '</header>') + '<form class="auth-card" data-auth="' + esc(mode) + '" novalidate>'
    + '<h1 class="auth-title">' + esc(s.title) + '</h1>'
    + (s.lead ? '<p class="auth-lead">' + esc(s.lead) + '</p>' : '')
    + s.fields.map((f) => (f === 'email' && streamerOn() ? FIELD.email.replace('</span>', ' · ' + say('Hidden by Streamer Mode') + '</span>') : FIELD[f])).join('')
    + '<p class="auth-message" role="status" aria-live="polite"></p>'
    + '<button type="submit" class="hh-tool is-primary auth-submit">' + esc(s.submit) + '</button>'
    + (s.links.length ? '<p class="auth-links">' + s.links.map(([to, label]) => '<button type="button" class="auth-link" data-auth-go="' + esc(to) + '">' + esc(label) + '</button>').join('') + '</p>' : '')
    + '</form>';
  const form = box.querySelector('form');
  const msg = form.querySelector('.auth-message');
  const tell = (text, good) => { msg.textContent = text || ''; msg.classList.toggle('is-good', !!good); };
  const val = (n) => { const el = form.elements.namedItem(n); return el ? el.value : ''; };
  const emailField = form.elements.namedItem('email');
  if (emailField && email) emailField.value = email;
  /* The pages open over this screen, never in place of it: what is typed here stays typed. */
  const legal = box.querySelector('.auth-legal');
  if (legal) legal.addEventListener('click', (e) => {
    const b = e.target.closest('[data-auth-legal]');
    if (b) openLegal(box, b.getAttribute('data-auth-legal'), b);
  });

  /* The press is here only while the auth server's own answer is "not confirmed", and once a sign-up's email went (2026-12-18: a lost email left a new
     player with no press at all). auth.js resendConfirmation. */
  const offerResend = (wanted) => {
    const had = form.querySelector('[data-auth-resend]');
    if (wanted && !had) msg.insertAdjacentHTML('afterend', '<button type="button" class="auth-link" data-auth-resend>' + RESEND + '</button>');
    else if (!wanted && had) had.remove();
    return form.querySelector('[data-auth-resend]');
  };
  /* Off for `s` seconds after an email went, counted on the press: the auth server refuses a second one to the address sooner. */
  const cool = (press, s) => {
    const until = Date.now() + s * 1000;
    const tick = () => {
      const left = Math.ceil((until - Date.now()) / 1000);
      press.disabled = left > 0;
      press.textContent = left > 0 ? RESEND + ' (' + say('{s}s', { s: left }) + ')' : RESEND;
      if (left > 0 && press.isConnected) setTimeout(tick, 1000);
    };
    tick();
  };

  form.addEventListener('click', async (e) => {
    const go = e.target.closest('[data-auth-go]');
    if (go) renderAuthScreen(box, auth, go.getAttribute('data-auth-go'), on, val('email'));
    const resend = e.target.closest('[data-auth-resend]');
    if (resend && !resend.disabled) {
      resend.disabled = true;
      tell('');
      const r = await auth.resendConfirmation(val('email'));
      resend.disabled = false;
      if (r.ok || r.wait) cool(resend, r.wait || EMAIL_WAIT_S);
      tell(r.message, r.ok);
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('.auth-submit');
    btn.disabled = true;
    tell('');
    let r;
    if (mode === 'create') r = await auth.signUp(val('email'), val('password'), val('confirm'));
    else if (mode === 'forgot') r = await auth.requestReset(val('email'));
    else if (mode === 'set-password') r = await auth.setNewPassword(val('password'), val('confirm'));
    else r = await auth.signIn(val('email'), val('password'));
    btn.disabled = false;
    tell(r.message, r.ok);
    if (r.message === AUTH_COPY.signUpFull) msg.insertAdjacentHTML('beforeend', ' <a class="auth-link" href="' + esc(DISCORD) + '" target="_blank" rel="noopener noreferrer">' + say('Join the Discord') + '</a>');
    const sent = mode === 'create' && !!r.ok && !r.signedIn;
    const again = offerResend(!!r.unconfirmed || sent);
    if (sent && again) cool(again, EMAIL_WAIT_S);
    /* Sent: the fields and their button stand aside, or the message pushes the way back off a phone's screen (phone panel 2026-11-01). */
    form.classList.toggle('is-sent', !!r.ok && mode === 'create');
    if (r.ok && (mode === 'sign-in' || mode === 'set-password' || r.signedIn)) on.signedIn();
  });
  /* the first field still empty: back from Create an account the email is kept, so the caret waits in Password (keys-2) */
  focusOffTouch(Array.from(form.querySelectorAll('input')).find((i) => !i.value) || form.querySelector('input'));
}

/**
 * Focus a screen's first field where a keyboard is there anyway. On a phone or a touch screen a focus throws the
 * keyboard up over a screen the player has not read yet (phone playtest 2026-10-31): the first press does it.
 */
export function focusOffTouch(input) {
  if (!input) return;
  const win = input.ownerDocument && input.ownerDocument.defaultView;
  if (!win || !win.matchMedia('(pointer: coarse), ' + MOBILE_QUERY).matches) input.focus();
}
