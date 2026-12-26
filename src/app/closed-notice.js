// ════════════════════════════════════════════════════════════════════════
// src/app/closed-notice.js — THE FIRST SCREEN OF AN ACCOUNT THAT IS NOT ON THE LIST YET.
//
// Hearthrise is invite-only: a signed-in account the server does not admit yet (403 hr_closed) lands here,
// usually someone invited who signed up before being added. The screen gives them their next step:
//   their account id   the session's own uuid (auth.userId), the one thing whoever invited them needs to add
//                      them; nothing else about the account shows. A press copies it, and a clipboard that
//                      refuses leaves it selected and says what to do instead.
//   Check again        admission takes effect at once on the server, so ONE read asks (AccountSession.admission,
//                      the button off until it answers). In: the page reloads and signs back in from the stored
//                      session, no second sign-in. Not yet, or no answer: the line says which.
// Sign out stays on the card: its press is boot.js's (data-app).
// THE BETA'S OPENING (src/data/beta-doors.js): while the door is shut for the wipe every account lands here, so the card names the hour
// instead of an invite, shows no id to pass on, and from the hour on asks by itself, each tab at its own moment so a crowd is not one spike.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { AUTH_BRAND } from './sign-in.js';
import { say, whenLocale } from '../data/lang.js';
import { DOORS_OPEN_AT, DOORS_TEXT, doorsAt } from '../data/beta-doors.js';

const CHECK = Object.freeze({ idle: say('Check again'), busy: say('Checking…') });
const SAY = Object.freeze({
  closed: say('Not on the invite list yet'),
  unanswered: say('Couldn\'t connect. Try again.'),
  copied: say('Copied'),
  selected: say('Couldn\'t copy the ID. It\'s selected so you can copy it manually.'),
});

/** Copy `value`: the clipboard, else the browser's copy of a selection. 'copied', or 'selected' with `el` left selected. */
async function copyText(win, el, value) {
  const select = () => { const s = win.getSelection(), r = win.document.createRange(); r.selectNodeContents(el); s.removeAllRanges(); s.addRange(r); };
  try { await win.navigator.clipboard.writeText(value); select(); return 'copied'; } catch (e) { /* no permission, or no clipboard here: next way */ }
  select();
  try { return win.document.execCommand('copy') ? 'copied' : 'selected'; } catch (e) { return 'selected'; }
}

/**
 * Draw the notice in `root`.
 * @param {HTMLElement} root
 * @param {object} o
 * @param {string} o.id           the account's own id
 * @param {string} o.discord      the Discord invite
 * @param {Window} o.win
 * @param {() => Promise<'in'|'closed'|'unanswered'>} o.admission  one read of the server's answer for this account
 */
/** A banned account's screen: the door's own word, plain, and the way out. It offers no Check again: nothing the player does lifts it. */
export function renderBannedNotice(root, o) {
  root.innerHTML = '<main class="auth">' + AUTH_BRAND + '<div class="auth-card" data-banned-notice>'
    + '<h1 class="auth-title">' + say('This account has been banned') + '</h1>'
    + '<p class="auth-lead">' + say('The Game Master banned this account. You can appeal on Discord.') + '</p>'
    + '<p class="auth-links"><a class="auth-link" href="' + esc(o.discord) + '" target="_blank" rel="noopener">' + say('Join the Discord') + '</a>'
    + '<button type="button" class="auth-link" data-app="sign-out">' + say('Sign out') + '</button></p></div></main>';
}

export function renderClosedNotice(root, o) {
  const now = o.now || Date.now;
  const doors = doorsAt(now());
  const head = doors ? '<h1 class="auth-title">' + esc(doors === 'late' ? DOORS_TEXT.late
    : DOORS_TEXT.soon + ' ' + new Date(DOORS_OPEN_AT).toLocaleString(whenLocale(), { weekday: 'long', hour: 'numeric', minute: '2-digit' })) + '</h1>'
    + '<p class="auth-lead">' + esc(DOORS_TEXT.ready) + '</p>'
    : '<h1 class="auth-title">' + say('Signed up') + '</h1>'
    + '<p class="auth-lead">' + say('Hearthrise is invite only, and this account isn\'t on the list yet.') + '</p>'
    + '<p class="auth-lead">' + say('Send this Account ID to the player who sent the invite') + '</p>'
    + '<div class="auth-id"><code class="auth-id-value">' + esc(o.id || '') + '</code>'
    + '<button type="button" class="hh-tool" data-closed="copy">' + say('Copy') + '</button></div>';
  root.innerHTML = '<main class="auth">' + AUTH_BRAND + '<div class="auth-card" data-closed-notice>' + head
    + '<p class="auth-message" role="status" aria-live="polite"></p>'
    + '<button type="button" class="hh-tool is-primary auth-submit" data-closed="check">' + CHECK.idle + '</button>'
    + '<p class="auth-links"><a class="auth-link" href="' + esc(o.discord) + '" target="_blank" rel="noopener">' + say('Join the Discord') + '</a>'
    + '<button type="button" class="auth-link" data-app="sign-out">' + say('Sign out') + '</button></p></div></main>';
  const card = root.querySelector('[data-closed-notice]');
  const line = card.querySelector('.auth-message');
  const check = card.querySelector('[data-closed="check"]');
  if (doors) {
    const ask = () => { if (!card.isConnected) return; check.click(); o.win.setTimeout(ask, 20000 + Math.random() * 20000); };
    o.win.setTimeout(ask, Math.max(0, Date.parse(DOORS_OPEN_AT) - now()) + 5000 + Math.random() * 25000);
  }
  const tell = (words, good) => { line.classList.toggle('is-good', !!good); line.textContent = words; };

  card.addEventListener('click', async (e) => {
    const hit = e.target.closest ? e.target.closest('[data-closed]') : null;
    if (!hit) return;
    if (hit.getAttribute('data-closed') === 'copy') {
      const how = await copyText(o.win, card.querySelector('.auth-id-value'), o.id);
      if (card.isConnected) tell(SAY[how], how === 'copied');
      return;
    }
    if (check.disabled) return;
    check.disabled = true;
    check.textContent = CHECK.busy;
    tell('');
    const answer = await o.admission();
    if (!card.isConnected) return;   // signed out while it asked
    if (answer === 'in') { o.win.location.reload(); return; }
    check.disabled = false;
    check.textContent = CHECK.idle;
    tell(doors && answer === 'closed' ? DOORS_TEXT.shut : SAY[answer] || SAY.unanswered);
  });
}
