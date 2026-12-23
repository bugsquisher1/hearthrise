// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/account.js — YOUR ACCOUNT: A COPY OF YOUR DATA, AND DELETING THE ACCOUNT (supabase/migrations/1322-account-privacy.sql).
//
// Reached from Settings, Account (both rows open it, as a page of Settings). One component: a window on desktop, a sheet on a phone.
//   Your data       one hr_account_export, and the server's JSON saved as a file. Three a day, the server's count.
//   Delete account  what goes, what stays nameless, what happens now and the way back, then the typed word and the password. The
//                   password is the auth server's to check (src/session/account-privacy.js): a session left open on a shared
//                   computer can't delete the account. The press stays off until both fields are filled, and off while the server
//                   answers. A press with no answer keeps its key for the retry; the server's own no starts a new one. On the server's yes the
//                   AccountSession moves every screen to the way back (src/app/account-leaving.js), so this window has no more to say.
// Built once; patched in place. Holds no state beyond its fields and two data-state attributes. Every word: src/data/text/account.js.
// ════════════════════════════════════════════════════════════════════════
import { ACCOUNT_DELETE_WORD, ACCOUNT_EXPORTS_PER_DAY, ACCOUNT_GRACE_DAYS } from '../../data/account-rules.js';
import { exportData, requestDeletion, wordTyped } from '../../session/account-privacy.js';
import { newIdem } from '../../session/catch-up.js';
import { attr, prop, text } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { smallDoor, HOST, hostIn } from './small-iron/door.js';

/* THE NEW INTERFACE'S ACCOUNT (?ui=iron, ./small-iron/account.js): the same fields and said lines, by the same names */
const IRON = smallDoor(new URL('./small-iron/account.js', import.meta.url).href + new URL(import.meta.url).search);
const rootIn = (body) => body.querySelector('.ac, .sm-ac');

/* The refusals with words of their own; any other code reads as `other`. */
const DELETE_SAID = new Set(['password', 'stale_signin', 'rate_limited', 'network', 'gm_account', 'hunt_open']);
const DATA_SAID = new Set(['export_limit', 'rate_limited', 'network']);

/** The words for a refused deletion's code. Pure. */
export function refusalWords(code) {
  if (code === 'word') return t('account.refused_word', { word: ACCOUNT_DELETE_WORD });
  return DELETE_SAID.has(code) ? t('account.refused_' + code) : t('account.refused_other');
}

/** The words for a refused download's code. Pure. */
export function dataWords(code) { return DATA_SAID.has(code) ? t('account.data_' + code) : t('account.data_other'); }

/** The file's name: the day it was made, so two downloads don't overwrite each other's meaning. Pure. */
function exportFileName(madeAt) {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(String(madeAt || ''));
  return 'hearthrise-account-' + (day ? day[0] : 'data') + '.json';
}

/** The skeleton (built once). */
export function renderAccount(ctx) {
  if (IRON.on(ctx && ctx.doc)) return HOST;
  return '<div class="ac" data-data="idle" data-del="edit">'
    + '<section class="ac-part"><h3 class="hs-sub">' + esc(t('account.data_title')) + '</h3>'
    + '<p class="ac-lead">' + esc(t('account.data_what')) + '</p>'
    + '<div class="ac-foot"><button type="button" class="hh-tool" data-hs-act="export">' + esc(t('account.data_go')) + '</button>'
    + '<span class="hs-note">' + esc(t('account.data_limit', { count: ACCOUNT_EXPORTS_PER_DAY })) + '</span></div>'
    + '<p class="ac-said" data-said="data" role="status" aria-live="polite"></p></section>'
    + '<section class="ac-part ac-delete"><h3 class="hs-sub">' + esc(t('account.delete_title')) + '</h3>'
    + '<p class="ac-lead">' + esc(t('account.what')) + '</p>'
    + '<p class="ac-lead">' + esc(t('account.kept')) + '</p>'
    + '<p class="ac-lead">' + esc(t('account.now')) + '</p>'
    + '<p class="ac-lead ac-grace">' + esc(t('account.grace', { days: ACCOUNT_GRACE_DAYS })) + '</p>'
    + '<label class="ac-field"><span>' + esc(t('account.word_label', { word: ACCOUNT_DELETE_WORD })) + '</span>'
    + '<input name="ac-word" type="text" data-hs-act="type" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>'
    + '<label class="ac-field"><span>' + esc(t('account.password_label')) + '</span>'
    + '<input name="ac-password" type="password" data-hs-act="type" autocomplete="current-password"></label>'
    + '<p class="ac-said" data-said="delete" role="status" aria-live="polite"></p>'
    + '<div class="ac-foot"><button type="button" class="hh-tool is-primary" data-hs-act="delete" disabled>' + esc(t('account.delete')) + '</button>'
    + '<span class="hs-note" data-why="delete"></span></div>'
    + '</section></div>';
}

renderAccount.events = ['input'];

renderAccount.patch = function patchAccount(body, ctx) {
  const host = hostIn(body);
  if (host) {
    IRON.patch(host, () => renderAccount.patch(body, ctx), (m) => { if (!host.firstElementChild) host.innerHTML = m.accountBody(); m.patchAccountIron(host.firstElementChild, ctx); });
    return;
  }
  const root = rootIn(body);
  if (!root) return;
  const busy = root.getAttribute('data-del') === 'asking';
  const word = root.querySelector('[name="ac-word"]');
  const pass = root.querySelector('[name="ac-password"]');
  const go = root.querySelector('[data-hs-act="delete"]');
  prop(go, 'disabled', busy || !ctx.account || !wordTyped(word.value) || !pass.value);
  text(root.querySelector('[data-why="delete"]'), go.disabled && !busy ? t('account.delete_need', { word: ACCOUNT_DELETE_WORD }) : '');
  text(go, busy ? t('account.deleting') : t('account.delete'));
  prop(word, 'readOnly', busy);
  prop(pass, 'readOnly', busy);
  const fetching = root.getAttribute('data-data') === 'asking';
  const dl = root.querySelector('[data-hs-act="export"]');
  prop(dl, 'disabled', fetching || !ctx.account);
  text(dl, fetching ? t('account.data_busy') : t('account.data_go'));
};

/** The server's JSON as a file the browser saves. Display only: nothing in it is read back. */
export function save(doc, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url;
  a.download = exportFileName(data && data.made_at);
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function download(ctx, body) {
  const root = rootIn(body);
  if (!root || root.getAttribute('data-data') === 'asking' || !ctx.account) return;
  attr(root, 'data-data', 'asking');
  text(root.querySelector('[data-said="data"]'), '');
  renderAccount.patch(body, ctx);
  let r;
  try { r = await exportData(ctx.account); } catch (e) { r = { ok: false, code: 'network' }; }
  if (r.ok) save(ctx.doc, r.data);
  attr(root, 'data-data', r.ok ? 'done' : 'failed');
  text(root.querySelector('[data-said="data"]'), r.ok ? t('account.data_done') : dataWords(r.code));
  if (root.isConnected) renderAccount.patch(body, ctx);
}

async function ask(ctx, body) {
  const root = rootIn(body);
  const word = root.querySelector('[name="ac-word"]');
  const pass = root.querySelector('[name="ac-password"]');
  if (root.getAttribute('data-del') === 'asking' || !ctx.account || !wordTyped(word.value) || !pass.value) return;
  const key = root.getAttribute('data-idem') || newIdem();
  attr(root, 'data-idem', key);
  attr(root, 'data-del', 'asking');
  attr(root, 'data-refused', null);
  text(root.querySelector('[data-said="delete"]'), '');
  renderAccount.patch(body, ctx);
  let r;
  try { r = await requestDeletion(ctx.account, pass.value, word.value, key); } catch (e) { r = { ok: false, code: 'network' }; }
  if (r.ok) return;   // every screen is giving way to the way back
  /* The server's own no is final (it journals only a yes), so the next press is a new one, with the password typed again. No answer
     may have been a yes: the retry keeps the key and the password, and the server answers it as the first. */
  if (r.code !== 'network') { attr(root, 'data-idem', null); prop(pass, 'value', ''); }
  attr(root, 'data-del', 'edit');
  attr(root, 'data-refused', r.code);
  text(root.querySelector('[data-said="delete"]'), refusalWords(r.code));
  if (root.isConnected) renderAccount.patch(body, ctx);
}

renderAccount.act = function actAccount(ctx, body, action, ev) {
  const root = rootIn(body);
  if (!root) return;
  if (IRON.body && IRON.body.actAccountIron(root, action, ev)) { /* the page turned */ }
  else if (action === 'type' && ev.type === 'input') {
    /* the last refusal's line goes as the player types */
    if (root.getAttribute('data-del') !== 'asking') { attr(root, 'data-refused', null); text(root.querySelector('[data-said="delete"]'), ''); }
  } else if (action === 'delete' && ev.type === 'click') {
    ask(ctx, body);
    return;
  } else if (action === 'export' && ev.type === 'click') {
    download(ctx, body);
    return;
  } else return;
  renderAccount.patch(body, ctx);
};
