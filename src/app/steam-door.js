// ════════════════════════════════════════════════════════════════════════
// src/app/steam-door.js — SIGN IN WITH STEAM, ON THE SIGN-IN CARD OF THE DESKTOP APP.
//
// boot.js opens this only inside the desktop shell with Steam running (src/net/steam.js), and game-half.js fetches it by URL then, so a
// browser never does. It asks the server one thing first: is Steam sign-in open (op 'status')? Anything but yes, an unreachable server
// included, and it draws nothing: the card is the email form exactly as it is (tests/steam-sign-in-card.mjs).
//
//   Sign in with Steam     a ticket from Steam, handed to the server (supabase/functions/steam-sign-in). It answers a session, which
//                          supabase-js takes like any other.
//   no account yet         the server never makes one silently, because most of these players already have one. The card offers both
//                          ways: sign in by email above and the two are linked, or a press that makes a new account.
// The client never says who it is: it carries the ticket, and the words it shows are its own for the server's code (STEAM_SAYS).
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { SUPABASE_CONFIG } from '../net/supabase-bootstrap.js';
import { STEAM_SAYS } from '../data/steam-sign-in.js';

const COPY = Object.freeze({
  go: 'Sign in with Steam',
  create: 'Create an account with Steam',
  unlinked: 'This Steam account has no Hearthrise account yet. Already have one? Sign in with your email above, and Steam is linked to it.',
  agree: 'Creating an account means agreeing to the Terms and the Privacy Policy.',
  goOn: 'Play without linking',
});
const says = (error) => STEAM_SAYS[error] || STEAM_SAYS.failed;

/**
 * @param {object} o
 * @param {HTMLElement} o.box     the auth screen's box (sign-in.js renderAuthScreen)
 * @param {{ ticket(): Promise<string> }} o.steam   steamShell(win)
 * @param {object} o.client       the supabase-js client
 * @param {object} o.auth         createAuth(...)
 * @param {{ signedIn(): void, drawn?: (mode: string) => void }} o.on   the screen's own hooks: `drawn` is called after every redraw
 * @param {typeof fetch} [o.fetch]
 * @returns {Promise<boolean>}    whether Steam sign-in is on the card
 */
export async function openSteamDoor(o) {
  const { box, on, auth, client } = o;
  const send = o.fetch || ((url, init) => fetch(url, init));

  async function ask(body, token) {
    const headers = { 'content-type': 'application/json', apikey: SUPABASE_CONFIG.publishableKey };
    if (token) headers.authorization = 'Bearer ' + token;
    try {
      const res = await send(SUPABASE_CONFIG.url + '/functions/v1/steam-sign-in?forceFunctionRegion=' + SUPABASE_CONFIG.functionRegion,
        { method: 'POST', headers, body: JSON.stringify(body) });
      const r = await res.json();
      return r && typeof r === 'object' ? r : { ok: false, error: 'failed' };
    } catch (e) { return { ok: false, error: 'failed' }; }
  }
  /* one ticket a call: it works once */
  async function withTicket(op, token) {
    let ticket;
    try { ticket = await o.steam.ticket(); } catch (e) { return { ok: false, error: 'refused' }; }
    return ask({ op, ticket }, token);
  }

  if ((await ask({ op: 'status' })).ok !== true) return false;

  let unlinked = false;
  const goOn = on.signedIn;

  /* The card's own message line (sign-in.js): one place for every word about a sign-in. */
  const say = (form, text) => { const m = form.querySelector('.auth-message'); m.textContent = text; m.classList.remove('is-good'); };
  const clear = (form) => { for (const el of form.querySelectorAll('[data-steam]')) el.remove(); };
  const button = (words, op) => '<button type="button" class="hh-tool auth-submit" data-steam="' + op + '">' + esc(words) + '</button>';
  const lead = (words) => '<p class="auth-lead" data-steam>' + esc(words) + '</p>';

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
    const form = box.querySelector('form[data-auth="sign-in"]');
    if (r.ok === true || !form) { goOn(); return; }
    clear(form);
    say(form, says(r.error));
    form.querySelector('.auth-submit').insertAdjacentHTML('afterend', button(COPY.goOn, 'go-on'));
    form.querySelector('[data-steam="go-on"]').addEventListener('click', goOn);
  };

  function draw(mode) {
    const form = mode === 'sign-in' && box.querySelector('form[data-auth="sign-in"]');
    if (!form) return;
    clear(form);
    const op = unlinked ? 'create' : 'sign-in';
    form.querySelector('.auth-submit').insertAdjacentHTML('afterend',
      unlinked ? lead(COPY.unlinked) + button(COPY.create, op) + lead(COPY.agree) : button(COPY.go, op));
    const b = form.querySelector('[data-steam="' + op + '"]');
    b.addEventListener('click', () => press(op, form, b));
  }

  on.drawn = draw;
  const now = box.querySelector('form[data-auth]');
  if (now) draw(now.getAttribute('data-auth'));
  return true;
}
