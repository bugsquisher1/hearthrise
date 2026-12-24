// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/account.js — ACCOUNT & PRIVACY (?ui=iron): the sign-in's email and password, signing out here or everywhere else, a copy of the account's data, and deleting it.
//
// The sending is ../account.js's own (src/session/account-privacy.js): one download a press, and a deletion that wants the word and the
// password, keeps its key while an answer is missing, and says the server's no in the live window's words. The confirmation takes the page, so
// its press stands in view. What is typed here lives in its fields alone.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/setwin.js';
import { ACCOUNT_DELETE_WORD, ACCOUNT_GRACE_DAYS, PASSWORD_MIN_LENGTH } from '../../../data/account-rules.js';
import { ROWS } from '../../../data/settings-iron.js';
import { exportData, requestDeletion, wordTyped } from '../../../session/account-privacy.js';
import { changeEmail, changePassword, maskedEmail, signOutOthers } from '../../../session/account-login.js';
import { newIdem } from '../../../session/catch-up.js';
import { IK } from '../../../render/iron-kit.js';
import { prop, text } from '../../../render/paint.js';
import { shownEmail } from '../../../render/streamer.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { dataWords, refusalWords, save } from '../account.js';
import { lineHtml, rowHtml } from './control.js';

const TOLD = Object.freeze({ told: true });
/* one line under a row for the answer to its press */
const saidHtml = (id) => '<p class="si-said" data-said="' + id + '" role="status" aria-live="polite"></p>';
const field = (name, label, type, auto) => '<label class="si-field"><span>' + esc(label) + '</span><input name="' + name + '" type="' + type + '" data-hs-act="acc-type" autocomplete="' + auto + '" spellcheck="false"></label>';

const askRow = (id, k) => lineHtml(t('setwin.row_' + k), id === 'mail' ? '\u00a0' : t('setwin.row_' + k + '_h'), IK.btn(t('setwin.row_' + k + '_go'), { act: 'acc-form', attrs: { 'data-form': id } }), TOLD) + saidHtml(id);
export const signHtml = () => askRow('mail', 'email') + askRow('pass', 'password') + lineHtml(t('setwin.row_out'), t('setwin.row_out_h'), '<button type="button" class="hh-tool" data-app="sign-out">' + esc(t('setwin.row_out')) + '</button>', TOLD)
  + lineHtml(t('setwin.row_others'), t('setwin.row_others_h'), IK.btn(t('setwin.row_others_go'), { act: 'acc-others' }), TOLD) + saidHtml('others');

export const dataHtml = () => rowHtml(ROWS['account.data'], { told: true, press: IK.btn(t('setwin.row_data_go'), { act: 'acc-export' }) }) + saidHtml('data')
  + rowHtml(ROWS['account.delete'], { told: true, say: { days: ACCOUNT_GRACE_DAYS }, press: IK.btn(t('setwin.row_del'), { act: 'acc-ask' }) });

/** The page while the email or the password is changed. */
export const changeHtml = (v) => (v.form === 'mail'
  ? IK.sec(t('setwin.row_email_go')) + '<div class="si-form"><p>' + esc(t('setwin.email_what')) + '</p><div class="si-fields">' + field('acc-new', t('setwin.email_new'), 'email', 'email') + field('acc-password', t('setwin.password_now'), 'password', 'current-password')
  : IK.sec(t('setwin.row_password_go')) + '<div class="si-form"><p>' + esc(t('setwin.password_what', { n: PASSWORD_MIN_LENGTH })) + '</p><div class="si-fields">' + field('acc-password', t('setwin.password_now'), 'password', 'current-password') + '<i></i>'
    + field('acc-new', t('setwin.password_new'), 'password', 'new-password') + field('acc-again', t('setwin.password_again'), 'password', 'new-password'))
  + '</div>' + saidHtml('change') + '<div class="si-acts">' + IK.btn(t(v.form === 'mail' ? 'setwin.row_email_go' : 'setwin.row_password_go'), { act: 'acc-change', primary: true, off: true }) + IK.btn(t('setwin.cancel'), { act: 'acc-close' }) + '</div></div>';

/** The deletion's confirmation, the page's own while it is asked. */
export const wipeHtml = () => IK.sec(t('setwin.row_del')) + '<div class="si-form"><p class="is-lead">' + esc(t('setwin.del_ask')) + '</p><p>' + esc(t('setwin.del_what', { days: ACCOUNT_GRACE_DAYS })) + '</p><p>' + esc(t('setwin.del_town')) + '</p><div class="si-fields">'
  + field('acc-word', t('setwin.del_type', { word: ACCOUNT_DELETE_WORD }), 'text', 'off') + field('acc-password', t('setwin.row_password'), 'password', 'current-password') + '</div>' + saidHtml('delete')
  + '<div class="si-acts">' + IK.btn(t('setwin.row_del'), { act: 'acc-delete', primary: true, off: true }) + IK.btn(t('setwin.cancel'), { act: 'acc-close' }) + '</div></div>';

const typed = (root, name) => { const e = root.querySelector('[name="' + name + '"]'); return e ? e.value : ''; };

export function patchAccount(page, ctx, v) {
  for (const p of page.querySelectorAll('[data-said]')) text(p, v.said[p.getAttribute('data-said')] || '');
  const go = page.querySelector('[data-hs-act="acc-delete"]'), dl = page.querySelector('[data-hs-act="acc-export"]');
  if (go) { prop(go, 'disabled', !!v.busy || !ctx.account || !wordTyped(typed(page, 'acc-word')) || !typed(page, 'acc-password')); text(go, v.busy === 'delete' ? t('account.deleting') : t('setwin.row_del')); }
  if (dl) { prop(dl, 'disabled', !!v.busy || !ctx.account); text(dl, v.busy === 'data' ? t('account.data_busy') : t('setwin.row_data_go')); }
  const ch = page.querySelector('[data-hs-act="acc-change"]'), others = page.querySelector('[data-hs-act="acc-others"]'), mail = page.querySelector('[data-hs-act="acc-form"][data-form="mail"]');
  if (ch) { prop(ch, 'disabled', !!v.busy || !ctx.account || [...page.querySelectorAll('.si-field > input')].some((e) => !e.value)); text(ch, v.busy === 'change' ? t('setwin.saving') : t(v.form === 'mail' ? 'setwin.row_email_go' : 'setwin.row_password_go')); }
  if (others) { prop(others, 'disabled', !!v.busy || !ctx.account); text(others, v.busy === 'others' ? t('setwin.others_busy') : t('setwin.row_others_go')); }
  if (mail && ctx.account) text(mail.closest('.si-row').querySelector('small'), shownEmail(maskedEmail(ctx.account.auth.email())) || '\u00a0');
  for (const e of page.querySelectorAll('.si-field > input')) prop(e, 'readOnly', !!v.busy);
}

/* One ask at a time; its answer is drawn wherever the window stands by then. */
async function send(v, id, repaint, ask, done) {
  if (v.busy) return;
  v.busy = id; v.said = {};
  repaint();
  let r;
  try { r = await ask(); } catch (e) { r = { ok: false, code: 'network' }; }
  v.busy = '';
  done(r);
  repaint();
}

const noWords = (r) => (r.code === 'same' ? t('setwin.email_same') : r.code === 'password' ? t('setwin.password_wrong') : r.message || t('setwin.change_failed'));

export function actAccount(ctx, root, v, action, ev, repaint) {
  if (action === 'acc-type') { if (ev.type !== 'input') return false; if (!v.busy) v.said = {}; return true; }
  if (ev.type !== 'click') return false;
  if (action === 'acc-ask') { v.form = 'delete'; v.said = {}; v.idem = ''; return true; }
  if (action === 'acc-form') { if (v.busy) return false; v.form = ev.target.closest('[data-form]').getAttribute('data-form'); v.said = {}; return true; }
  if (action === 'acc-close') { if (v.busy) return false; v.form = ''; v.said = {}; return true; }
  if (action === 'acc-export' && ctx.account) {
    send(v, 'data', repaint, () => exportData(ctx.account), (r) => { if (r.ok) save(ctx.doc, r.data); v.said = { data: r.ok ? t('account.data_done') : dataWords(r.code) }; });
    return true;
  }
  if (action === 'acc-others' && ctx.account) {
    send(v, 'others', repaint, () => signOutOthers(ctx.account), (r) => { v.said = { others: r.ok ? t('setwin.others_done') : noWords(r) }; });
    return true;
  }
  if (action === 'acc-change' && ctx.account) {
    const mail = v.form === 'mail', to = typed(root, 'acc-new'), pass = typed(root, 'acc-password'), again = typed(root, 'acc-again');
    send(v, 'change', repaint, () => (mail ? changeEmail(ctx.account, to, pass) : changePassword(ctx.account, pass, to, again)), (r) => {
      if (!r.ok) { v.said = { change: noWords(r) }; return; }
      v.form = '';
      v.said = mail ? { mail: t(r.pending ? 'setwin.email_sent' : 'setwin.email_done') } : { pass: t(r.others ? 'setwin.password_done' : 'setwin.password_half') };
    });
    return true;
  }
  if (action === 'acc-delete' && ctx.account) {
    const word = typed(root, 'acc-word'), pass = typed(root, 'acc-password');
    if (!wordTyped(word) || !pass) return false;
    v.idem = v.idem || newIdem();
    /* the server's own no is final, so the next press is a new one and the password is typed again; no answer may have been a yes, so its retry
       keeps the key. On a yes every screen gives way to the way back (src/app/account-leaving.js). */
    send(v, 'delete', repaint, () => requestDeletion(ctx.account, pass, word, v.idem), (r) => {
      if (r.ok) return;
      if (r.code !== 'network') { v.idem = ''; const p = root.querySelector('[name="acc-password"]'); if (p) prop(p, 'value', ''); }
      v.said = { delete: refusalWords(r.code) };
    });
    return true;
  }
  return false;
}
