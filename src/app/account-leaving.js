// ════════════════════════════════════════════════════════════════════════
// src/app/account-leaving.js — THE ONE SCREEN OF AN ACCOUNT SET TO BE DELETED: KEEP IT, OR SIGN OUT.
//
// While a deletion waits (supabase/migrations/1322-account-privacy.sql) the server refuses this account everything but keeping it, its
// request and its data (403 hr_account_leaving), so a sign-in lands here, and so does the request's own yes. The date is the server's.
// Keep my account is ONE intent, the press off until it answers. On the yes the page reloads and signs back in from the stored session,
// no second sign-in. Once its 7 days have passed and the purge has begun, the server refuses Keep (purge_started): the card says so
// and Keep goes, since nothing can stop it now. Sign out stays on the card: its press is boot.js's (data-app). Every word:
// src/data/text/account.js.
// Loaded with the game half (src/app/game-half.js): the sign-in screen never draws it.
// ════════════════════════════════════════════════════════════════════════
import { whenLocale } from '../data/lang.js';
import { AUTH_BRAND } from './sign-in.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';

/** The server's instant as a date a person reads ("March 4, 2027"), in the player's own calendar, or null. Display only. */
function leavingDate(iso) {
  const ms = Date.parse(String(iso || ''));
  return Number.isFinite(ms) ? new Date(ms).toLocaleDateString(whenLocale(), { year: 'numeric', month: 'long', day: 'numeric' }) : null;
}

/** The words for a refused Keep's code. Pure. */
export function keepRefusal(code) {
  return code === 'network' ? t('account.keep_network') : code === 'account_gone' ? t('account.keep_account_gone')
    : code === 'purge_started' ? t('account.keep_purge_started')
    : code === 'rate_limited' ? t('account.keep_rate_limited') : t('account.keep_other');
}

/**
 * @param {HTMLElement} root
 * @param {object} o
 * @param {string|null} o.purgeAt   the server's instant
 * @param {Window} o.win
 * @param {() => Promise<{ok: boolean, code?: string}>} o.keep  one hr_account_keep
 */
export function renderAccountLeaving(root, o) {
  const when = leavingDate(o.purgeAt);
  root.innerHTML = '<main class="auth">' + AUTH_BRAND + '<div class="auth-card" data-account-leaving>'
    + '<h1 class="auth-title">' + esc(t('account.leaving_title')) + '</h1>'
    + '<p class="auth-lead">' + esc(when ? t('account.leaving_when', { date: when }) : t('account.leaving_soon')) + '</p>'
    + '<p class="auth-lead" data-leaving="now">' + esc(t('account.leaving_now')) + '</p>'
    + '<p class="auth-lead" data-leaving="back">' + esc(t('account.leaving_back')) + '</p>'
    + '<p class="auth-message" role="status" aria-live="polite"></p>'
    + '<button type="button" class="hh-tool is-primary auth-submit" data-leaving="keep">' + esc(t('account.keep')) + '</button>'
    + '<p class="auth-links"><button type="button" class="auth-link" data-app="sign-out">' + esc(t('account.sign_out')) + '</button></p></div></main>';
  const card = root.querySelector('[data-account-leaving]');
  const btn = card.querySelector('[data-leaving="keep"]');
  btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = t('account.keeping');
    card.querySelector('.auth-message').textContent = '';
    const r = await o.keep();
    if (!card.isConnected) return;   // signed out while it asked
    if (r.ok) { o.win.location.reload(); return; }
    card.querySelector('.auth-message').textContent = keepRefusal(r.code);
    if (r.code === 'purge_started') {   // past the way back: what said there was one goes
      for (const el of card.querySelectorAll('[data-leaving]')) el.hidden = true;
      return;
    }
    btn.disabled = false;
    btn.textContent = t('account.keep');
  });
}
