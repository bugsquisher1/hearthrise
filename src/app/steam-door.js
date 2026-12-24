// ════════════════════════════════════════════════════════════════════════
// src/app/steam-door.js — SIGN IN WITH STEAM, ON THE SIGN-IN FORM OF THE DESKTOP APP.
//
// game-half.js fetches this only inside the desktop shell with Steam running (src/net/steam.js), so a browser never does. It asks the server
// one thing first: is Steam sign-in open (op 'status')? Anything but yes, an unreachable server included, and it draws nothing: the form is the
// email form exactly as it is (tests/steam-sign-in-card.mjs, in both interfaces).
//
//   Sign In with Steam     a ticket from Steam, handed to the server (supabase/functions/steam-sign-in). It answers a session, which
//                          supabase-js takes like any other.
//   the demo's app         (steam.demo) Steam is the only way in: boot.js marks the page, and the email form and every way to a new account by email
//                          are never shown there (app.css, iron-door.css [data-steam-only]). Steam not running or not answering is said instead.
//   the demo closed        the demo's app once its switch is off: the form says so and offers the full game's page.
//   no account yet         the server never makes one silently, because the player may already have one. The form offers both
//                          ways: sign in by email and the two are linked, or a press that makes a new account.
// The client never says who it is: it carries the ticket, and the words it shows are its own for the server's code (text/steam.js says_*).
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/steam.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { t, hasText } from '../render/player-text.js';
import { askSteamDoor } from '../session/server.js';
import { STEAM_APP_ID, isUnsetAppId } from '../data/steam-sign-in.js';
import { REFUSAL_WORDS } from '../data/refusal-words.js';

const wordFor = (error) => t('steam.says_' + (hasText('steam.says_' + error) ? error : 'failed'));
/* in the demo no line sends the player to an email form that isn't there */
const demoWordFor = (error) => (error === 'demo_closed' ? REFUSAL_WORDS.demo_closed : hasText('steam.demo_' + error) ? t('steam.demo_' + error)
  : hasText('steam.says_' + error) ? wordFor(error) : t('steam.demo_failed'));

/* The sign-in form of each interface: today's (./sign-in.js) and the new one's (./iron/account-forms.js), whose Steam press stands over the
   email fields. `form`: the sign-in form in `box`; `put`: where the presses go; `line` and `open`: this interface's own look. */
const SKINS = Object.freeze({
  plain: { form: 'form[data-auth="sign-in"]', put: (form, html) => form.querySelector('.auth-submit').insertAdjacentHTML('afterend', html), line: 'auth-lead', open: '<button type="button" class="hh-tool auth-submit"' },
  iron: { form: '[data-id-screen="sign-in"] form', put: (form, html, alone) => form.insertAdjacentHTML('afterbegin', html + (alone ? '' : '<div class="id-or" data-steam><span>' + esc(t('steam.or_email')) + '</span></div>')),
    line: 'id-para', open: '<button type="button" class="hw-primary is-on id-wide"' },
});
const skinOf = (box) => Object.values(SKINS).find((s) => box.querySelector(s.form));

/**
 * @param {object} o
 * @param {HTMLElement} o.box     where the sign-in form is drawn
 * @param {{ available: boolean, demo?: boolean, ticket(): Promise<string> }} o.steam   steamShell(win)
 * @param {object} o.client       the supabase-js client
 * @param {object} o.auth         createAuth(...)
 * @param {{ signedIn(): void, drawn?: (mode: string) => void }} o.on   the screen's own hooks: `drawn` is called after every redraw
 * @returns {Promise<boolean>}    whether this put anything on the form
 */
export async function openSteamDoor(o) {
  const { box, on, auth, client } = o;
  const demo = o.steam.demo === true, says = demo ? demoWordFor : wordFor;

  const ask = async (body, token) => {
    const r = await askSteamDoor(demo ? { ...body, app: 'demo' } : body, token);
    return r && typeof r === 'object' ? r : { ok: false, error: 'failed' };
  };
  /* one ticket a call: it works once */
  async function withTicket(op, token) {
    let ticket;
    try { ticket = await o.steam.ticket(); } catch (e) { return { ok: false, error: 'refused' }; }
    return ask({ op, ticket }, token);
  }

  const status = o.steam.available ? await ask({ op: 'status' }) : { ok: false, error: 'no_steam' };
  const closed = demo && status.error === 'demo_closed';
  if (status.ok !== true && !demo) return false;

  let unlinked = false;
  const goOn = on.signedIn;

  /* The form's own message line: one place for every word about a sign-in. */
  const say = (form, text) => { const m = form.querySelector('.auth-message'); m.textContent = text; m.classList.remove('is-good'); };
  const clear = (form) => { for (const el of form.querySelectorAll('[data-steam]')) el.remove(); };
  const button = (skin, words, op) => skin.open + ' data-steam="' + op + '">' + esc(words) + '</button>';
  const line = (skin, words) => '<p class="' + skin.line + '" data-steam>' + esc(words) + '</p>';

  async function press(op, form, b) {
    b.disabled = true;
    say(form, '');
    const r = await withTicket(op);
    if (r.ok === true && typeof r.access_token === 'string' && typeof r.refresh_token === 'string') {
      const set = await client.auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token }).catch(() => null);
      if (set && !set.error) { await auth.refresh(); if (auth.userId()) { goOn(); return; } }
    }
    b.disabled = false;
    unlinked = r.error === 'unlinked';
    if (unlinked) draw('sign-in');
    else say(form, says(r.error));
  }

  /* Signed in by email with a Steam account waiting: linked before the game opens, and a refusal is read before it does. */
  on.signedIn = async () => {
    if (!unlinked) { goOn(); return; }
    const r = await withTicket('link', auth.token());
    unlinked = false;
    const skin = skinOf(box), form = skin && box.querySelector(skin.form);
    if (r.ok === true || !form) { goOn(); return; }
    clear(form);
    say(form, says(r.error));
    skin.put(form, button(skin, t('steam.go_on'), 'go-on'));
    form.querySelector('[data-steam="go-on"]').addEventListener('click', goOn);
  };

  function draw(mode) {
    const skin = mode === 'sign-in' && skinOf(box);
    if (!skin) return;
    const form = box.querySelector(skin.form);
    clear(form);
    const put = (html) => skin.put(form, html, demo);
    const op = closed ? 'store' : unlinked ? 'create' : 'sign-in';
    if (closed) put(line(skin, says('demo_closed')) + (isUnsetAppId(STEAM_APP_ID) ? '' : button(skin, t('panes.view_on_steam'), op)));
    else if (demo && unlinked) put(button(skin, t('steam.create'), op) + line(skin, t('steam.agree')));
    else if (status.ok !== true) put(line(skin, says(status.error)) + (o.steam.available ? button(skin, t('steam.sign_in'), op) : ''));
    else put(unlinked ? line(skin, t('steam.unlinked')) + button(skin, t('steam.create'), op) + line(skin, t('steam.agree')) : button(skin, t('steam.sign_in'), op));
    const b = form.querySelector('[data-steam="' + op + '"]');
    if (b) b.addEventListener('click', () => (closed ? window.open('https://store.steampowered.com/app/' + STEAM_APP_ID + '/', '_blank', 'noopener') : press(op, form, b)));
  }

  on.drawn = draw;
  if (skinOf(box)) draw('sign-in');
  return true;
}
