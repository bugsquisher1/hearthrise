// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/account.js — ACCOUNT & PRIVACY (?ui=iron): signing in and out, a copy of the account's data, and deleting it.
//
// The sending is ../account.js's own (src/session/account-privacy.js): one download a press, and a deletion that wants the word and the
// password, keeps its key while an answer is missing, and says the server's no in the live window's words. The confirmation takes the page, so
// its press stands in view. What is typed here lives in its fields alone.
// ════════════════════════════════════════════════════════════════════════
import { ACCOUNT_DELETE_WORD, ACCOUNT_GRACE_DAYS } from '../../../data/account-rules.js';
import { ROWS } from '../../../data/settings-iron.js';
import { exportData, requestDeletion, wordTyped } from '../../../session/account-privacy.js';
import { newIdem } from '../../../session/catch-up.js';
import { IK } from '../../../render/iron-kit.js';
import { prop, text } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { dataWords, refusalWords, save } from '../account.js';
import { lineHtml, rowHtml } from './control.js';

const TOLD = Object.freeze({ told: true });
/* one line under a row for the answer to its press */
const saidHtml = (id) => '<p class="si-said" data-said="' + id + '" role="status" aria-live="polite"></p>';
const field = (name, label, type, auto) => '<label class="si-field"><span>' + esc(label) + '</span><input name="' + name + '" type="' + type + '" data-hs-act="acc-type" autocomplete="' + auto + '" spellcheck="false"></label>';

export const signHtml = () => lineHtml(t('setwin.out'), t('setwin.out_h'), '<button type="button" class="hh-tool" data-app="sign-out">' + esc(t('setwin.out')) + '</button>', TOLD);

export const dataHtml = () => rowHtml(ROWS['account.data'], { told: true, press: IK.btn(t('setwin.data_go'), { act: 'acc-export' }) }) + saidHtml('data')
  + rowHtml(ROWS['account.delete'], { told: true, say: { days: ACCOUNT_GRACE_DAYS }, press: IK.btn(t('setwin.del'), { act: 'acc-ask' }) });

/** The deletion's confirmation, the page's own while it is asked. */
export const wipeHtml = () => IK.sec(t('setwin.del')) + '<div class="si-form"><p class="is-lead">' + esc(t('setwin.del_ask')) + '</p><p>' + esc(t('setwin.del_what', { days: ACCOUNT_GRACE_DAYS })) + '</p><p>' + esc(t('setwin.del_town')) + '</p><div class="si-fields">'
  + field('acc-word', t('setwin.del_type', { word: ACCOUNT_DELETE_WORD }), 'text', 'off') + field('acc-password', t('setwin.password'), 'password', 'current-password') + '</div>' + saidHtml('delete')
  + '<div class="si-acts">' + IK.btn(t('setwin.del'), { act: 'acc-delete', primary: true, off: true }) + IK.btn(t('setwin.cancel'), { act: 'acc-close' }) + '</div></div>';

const typed = (root, name) => { const e = root.querySelector('[name="' + name + '"]'); return e ? e.value : ''; };

export function patchAccount(page, ctx, v) {
  for (const p of page.querySelectorAll('[data-said]')) text(p, v.said[p.getAttribute('data-said')] || '');
  const go = page.querySelector('[data-hs-act="acc-delete"]'), dl = page.querySelector('[data-hs-act="acc-export"]');
  if (go) { prop(go, 'disabled', !!v.busy || !ctx.account || !wordTyped(typed(page, 'acc-word')) || !typed(page, 'acc-password')); text(go, v.busy === 'delete' ? t('account.deleting') : t('setwin.del')); }
  if (dl) { prop(dl, 'disabled', !!v.busy || !ctx.account); text(dl, v.busy === 'data' ? t('account.data_busy') : t('setwin.data_go')); }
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

export function actAccount(ctx, root, v, action, ev, repaint) {
  if (action === 'acc-type') { if (ev.type !== 'input') return false; if (!v.busy) v.said = {}; return true; }
  if (ev.type !== 'click') return false;
  if (action === 'acc-ask') { v.form = 'delete'; v.said = {}; v.idem = ''; return true; }
  if (action === 'acc-close') { if (v.busy) return false; v.form = ''; v.said = {}; return true; }
  if (action === 'acc-export' && ctx.account) {
    send(v, 'data', repaint, () => exportData(ctx.account), (r) => { if (r.ok) save(ctx.doc, r.data); v.said = { data: r.ok ? t('account.data_done') : dataWords(r.code) }; });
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
