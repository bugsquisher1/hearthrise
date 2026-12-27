// ════════════════════════════════════════════════════════════════════════
// src/app/iron/account-forms.js — SIGNING IN AT THE GREAT HEARTH (?ui=iron; owner-approved prototype 2026-12-22): the forms, each wired to the
// same calls as today's (../sign-in.js; src/net/auth.js decides everything).
//
//   accountScreen(S, mode)   a stage screen for 'sign-in' | 'create' | 'forgot' | 'set-password' | 'expired', and after a press 'sent' (the
//                            confirmation email) and 'reset-sent'. S is the controller's (./entry.js): { win, doc, auth, go, signedIn, ... }
// The server never says whether an address has an account, and neither does any line here.
// ════════════════════════════════════════════════════════════════════════
import { AUTH_COPY, DISCORD, EMAIL_WAIT_S } from '../../net/auth.js';
import { shownEmail, streamerOn } from '../../render/streamer.js';
import { PASSWORD_MIN_LENGTH } from '../../data/account-rules.js';
import { LANGUAGES, pageLang } from '../../data/lang.js';
import { BUILD } from '../../build-info.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { IK } from '../../render/iron-kit.js';
import { t } from '../../render/player-text.js';
import { openLegal } from '../legal-reader.js';
import { focusOffTouch } from '../sign-in.js';
import '../../data/text/late/entry.js';
import { node, link, messageHtml } from './parts.js';

const EYE_KEY = 'hr-signed-in-here';
/** This device has signed in before: the window says Welcome Back. A greeting only. */
export const knownHere = (win) => win.HearthriseStorage.get(EYE_KEY) === '1';
export const rememberHere = (win) => win.HearthriseStorage.set(EYE_KEY, '1');

/* auth.js answers in its own words; the same answer here is said in this screen's */
const SAID = Object.freeze(['badEmail', 'signInFailed', 'notConfirmed', 'rateLimited', 'network', 'shortPassword', 'leakedPassword', 'weakPassword', 'samePassword', 'mismatch',
  'signUpsClosed', 'emailRefused', 'emailLimit', 'signUpLimit', 'signUpFull', 'signUpFailed', 'linkSent', 'captcha']);
/** auth.js's answer as this screen says it; one it has no line for stays as it came. Pure. */
export function wordsFor(message) {
  if (!message) return '';
  if (message === AUTH_COPY.passwordFailed || message === AUTH_COPY.linkExpired) return t('entry.expired_lead');
  const key = SAID.find((k) => AUTH_COPY[k] === message);
  return key ? t('entry.msg_' + key.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()), { count: PASSWORD_MIN_LENGTH }) : message;
}

/* one field in its well; a password has an eye */
function field(name, label, type, auto, small = '') {
  return '<label class="id-field"><span>' + esc(label) + (small ? '<small>' + esc(small) + '</small>' : '') + '</span><span class="id-well"><input name="' + name + '" type="' + type + '" autocomplete="' + auto + '" spellcheck="false" required>'
    + (type === 'password' ? '<button type="button" class="id-eye" aria-pressed="false" aria-label="' + esc(t('entry.show_password')) + '"></button>' : '') + '</span></label>';
}
const rule = () => t('entry.password_rule', { count: PASSWORD_MIN_LENGTH });
const FIELDS = {
  email: (auto) => field('email', t('entry.email'), 'email', auto, streamerOn() ? t('entry.email_hidden') : ''),
  password: () => field('password', t('entry.password'), 'password', 'current-password'),
  fresh: (label) => field('password', label, 'password', 'new-password', rule()),
  confirm: () => field('confirm', t('entry.confirm_password'), 'password', 'new-password'),
};
const or = (words) => '<div class="id-or"><span>' + esc(words) + '</span></div>';
const wide = (words, attrs) => IK.btn(words, { cls: 'id-wide', attrs });
const back = () => '<p class="id-mid">' + link(t('entry.back_to_sign_in'), { 'data-id-go': 'sign-in' }) + '</p>';
const legal = (which, words) => link(words, { 'data-id-legal': which });
/* the servers, the language and the pages to read, under every form a stranger sees */
const footHtml = () => '<footer class="id-foot"><p class="id-servers" data-id-servers hidden><i></i><span></span></p>'
  + '<div class="id-langs" role="group" aria-label="' + esc(t('entry.language')) + '">' + LANGUAGES.map((l) => '<button type="button" class="id-lang" lang="' + l.value + '" data-lang="' + l.value + '" aria-pressed="' + (l.value === pageLang()) + '">' + esc(l.label) + '</button>').join('') + '</div>'
  + '<p class="id-legal">' + legal('privacy', t('entry.privacy')) + legal('terms', t('entry.terms')) + legal('credits', t('entry.credits')) + '<span>v' + esc(BUILD.version) + '</span></p></footer>';

/* what each screen is: its window's name, the form's fields and press, what stands before and after it */
const FORMS = {
  'sign-in': (S) => ({ title: t(knownHere(S.win) ? 'entry.welcome_back' : 'entry.sign_in'), fields: FIELDS.email('username') + FIELDS.password(), submit: t('entry.sign_in'),
    side: '<p class="id-forgot">' + link(t('entry.forgot'), { 'data-id-go': 'forgot' }) + '</p>',
    after: or(t('entry.new_here')) + wide(t('entry.create_account'), { 'data-id-go': 'create' }) + footHtml() }),
  create: () => ({ title: t('entry.create_account'), fields: FIELDS.email('email') + FIELDS.fresh(t('entry.password')) + FIELDS.confirm(), submit: t('entry.create_account'),
    after: '<p class="id-agree">' + esc(t('entry.age')) + ' ' + t('entry.agree', { terms: legal('terms', t('entry.terms')), privacy: legal('privacy', t('entry.privacy')) }) + '</p>'
      + or(t('entry.have_account')) + wide(t('entry.sign_in'), { 'data-id-go': 'sign-in' }) + footHtml() }),
  forgot: () => ({ title: t('entry.reset'), lead: t('entry.reset_lead'), fields: FIELDS.email('username'), submit: t('entry.reset_go'), after: back() }),
  'set-password': () => ({ title: t('entry.new_password'), fields: FIELDS.fresh(t('entry.new_password')) + FIELDS.confirm(), submit: t('entry.save_password'), after: '' }),
  expired: () => ({ title: t('entry.expired'), lead: t('entry.expired_lead'), fields: FIELDS.email('username'), submit: t('entry.expired_go'),
    after: '<p class="id-mid">' + link(t('entry.forgot'), { 'data-id-go': 'forgot' }) + '</p>' + back() }),
};

/* the two screens that end on an email */
function mailScreen(S, mode) {
  const sent = mode === 'sent', email = '<b>' + esc(shownEmail(S.typed.email)) + '</b>';
  return { title: t(sent ? 'entry.confirm_email' : 'entry.reset'),
    html: '<p class="id-para">' + t(sent ? 'entry.confirm_sent' : 'entry.reset_sent', { email }) + '</p>' + '<p class="id-para">' + t(sent ? 'entry.check_spam' : 'entry.reset_late') + '</p>' + '<div class="id-gap"></div>'
      + (sent ? messageHtml() + wide(t('entry.resend'), { 'data-id-resend': '' }) + or(t('entry.have_account')) + wide(t('entry.sign_in'), { 'data-id-go': 'sign-in' }) : back()) };
}

/* the press waits out the auth server's own pause between two emails to one address, counted on it */
function cool(win, press, seconds) {
  const until = Date.now() + seconds * 1000;
  const tick = () => {
    const left = Math.ceil((until - Date.now()) / 1000);
    press.disabled = left > 0;
    press.textContent = left > 0 ? t('entry.resend_in', { count: left }) : t('entry.resend');
    if (left > 0 && press.isConnected) win.setTimeout(tick, 500);
  };
  tick();
}

export function accountScreen(S, mode) {
  const { win, doc, auth, stage } = S, mail = mode === 'sent' || mode === 'reset-sent';
  const f = mail ? null : (FORMS[mode] || FORMS['sign-in'])(S), m = mail ? mailScreen(S, mode) : null;
  const body = node(doc, '<div class="id-body" data-id-screen="' + esc(mode) + '">' + (m ? m.html : (f.lead ? '<p class="id-para">' + esc(f.lead) + '</p>' : '')
    + '<form novalidate>' + f.fields + (f.side || '') + messageHtml() + '<button type="submit" class="hw-primary is-on id-wide id-main">' + esc(f.submit) + '</button></form>' + f.after) + '</div>');
  const form = body.querySelector('form'), msg = /** @type {HTMLElement} */ (body.querySelector('.auth-message'));
  const input = (n) => (form ? /** @type {HTMLInputElement | null} */ (form.elements.namedItem(n)) : null);
  const val = (n) => (input(n) ? input(n).value : '');
  const tell = (words, good) => { if (msg) { msg.textContent = words || ''; msg.classList.toggle('is-good', !!good); } };
  if (input('email')) input('email').value = S.typed.email || '';
  const keep = () => { if (input('email')) S.typed.email = val('email').trim(); };

  async function send(press) {   // the confirmation email again
    press.disabled = true;
    tell('');
    const r = await auth.resendConfirmation(S.typed.email);
    if (!body.isConnected) return;
    press.disabled = false;
    if (r.ok || r.wait) cool(win, press, r.wait || EMAIL_WAIT_S);
    tell(wordsFor(r.message), r.ok);
  }
  async function resendFromForm() {   // "Email not confirmed", or a link that ran out: a new email, then its own screen
    const r = await auth.resendConfirmation(S.typed.email);
    if (!body.isConnected) return;
    if (r.ok || r.wait) { S.typed.wait = r.wait || EMAIL_WAIT_S; S.go('sent'); } else tell(wordsFor(r.message));
  }
  body.addEventListener('click', (e) => {
    const hit = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('button'));
    if (!hit) return;
    if (hit.classList.contains('id-eye')) {
      const on = hit.getAttribute('aria-pressed') !== 'true';
      for (const b of body.querySelectorAll('.id-eye')) { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', t(on ? 'entry.hide_password' : 'entry.show_password')); }
      for (const i of body.querySelectorAll('.id-eye')) /** @type {HTMLInputElement} */ (i.previousElementSibling).type = on ? 'text' : 'password';
      return;
    }
    if (hit.hasAttribute('data-id-legal')) { frameLegal(stage.el, hit.getAttribute('data-id-legal'), hit); return; }
    if (hit.hasAttribute('data-id-resend')) { if (mail) send(hit); else { hit.remove(); resendFromForm(); } return; }
    const to = hit.getAttribute('data-id-go');
    if (to) { keep(); S.go(to); }
  });
  if (form) form.addEventListener('submit', async (e) => {
    e.preventDefault();
    keep();
    const press = /** @type {any} */ (form.querySelector('.id-main'));
    const again = form.querySelector('[data-id-resend]');
    if (again) again.remove();
    if (mode === 'sign-in' && !val('password') && /@/.test(S.typed.email)) { tell(t('entry.msg_no_password')); input('password').focus(); return; }
    press.disabled = true;
    tell('');
    if (mode === 'expired') { await resendFromForm(); press.disabled = false; return; }
    const r = mode === 'create' ? await auth.signUp(S.typed.email, val('password'), val('confirm')) : mode === 'forgot' ? await auth.requestReset(S.typed.email)
      : mode === 'set-password' ? await auth.setNewPassword(val('password'), val('confirm')) : await auth.signIn(S.typed.email, val('password'));
    if (!body.isConnected) return;
    press.disabled = false;
    if (r.ok && (mode === 'sign-in' || mode === 'set-password' || r.signedIn)) { rememberHere(win); S.signedIn(); return; }
    if (r.ok) { S.typed.wait = EMAIL_WAIT_S; S.go(mode === 'forgot' ? 'reset-sent' : 'sent'); return; }
    tell(wordsFor(r.message));
    if (r.unconfirmed) msg.insertAdjacentHTML('beforeend', ' ' + link(t('entry.resend'), { 'data-id-resend': '' }));
    if (r.message === AUTH_COPY.signUpFull) msg.insertAdjacentHTML('beforeend', ' <a class="hh-tool is-link" href="' + esc(DISCORD) + '" target="_blank" rel="noopener noreferrer">' + esc(t('entry.join_discord')) + '</a>');
  });
  for (const b of body.querySelectorAll('.id-eye')) stage.tip(b, () => IK.tip({ name: t(b.getAttribute('aria-pressed') === 'true' ? 'entry.hide_password' : 'entry.show_password') }));
  const press = /** @type {any} */ (mail && body.querySelector('[data-id-resend]'));
  return { key: 'account:' + mode, door: true, title: f ? f.title : m.title, width: 430, body,
    /* once it is on the page: the first empty field is ready to type in, and the email's pause counts down */
    shown() { if (auth.warm) auth.warm(); if (form) focusOffTouch(Array.from(form.querySelectorAll('input')).find((i) => !i.value) || form.querySelector('input')); else if (press) cool(win, press, S.typed.wait || EMAIL_WAIT_S); } };
}

/** The Privacy Policy, the Terms or the Credits (../legal-reader.js) in this interface's own frame. */
function frameLegal(box, which, opener) {
  const host = openLegal(box, which, opener), card = host && host.querySelector('.auth-doc-card');
  if (!card) return;
  card.classList.add('ik-win', 'ik', 'id-win');
  card.insertAdjacentHTML('afterbegin', IK.fire());
  const name = card.querySelector('.auth-doc-name'), close = /** @type {HTMLElement} */ (card.querySelector('.auth-doc-close'));
  name.classList.add('ik-plate');
  close.classList.add('ik-cell', 'is-close');
  close.setAttribute('aria-label', close.textContent);
  close.textContent = '';
}
