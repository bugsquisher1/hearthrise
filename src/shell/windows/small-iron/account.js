// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/small-iron/account.js — ACCOUNT (?ui=iron; the owner's leftover screens, 2026-12-22): a copy of the account's data, and deleting it.
//
// Two pages: the account's two rows, and behind Delete Account the form: what goes, what happens at once, what is kept without a name, the way back,
// then the typed word and the password. ../account.js keeps both sends and what they answer (it reads the fields and the two said lines here by the
// names its own drawing gives them). The words "Nothing was deleted" stand in every refusal.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/annex.js';
import { ACCOUNT_DELETE_WORD, ACCOUNT_EXPORTS_PER_DAY, ACCOUNT_GRACE_DAYS } from '../../../data/account-rules.js';
import { wordTyped } from '../../../session/account-privacy.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { nameOf } from '../../../session/item-sections.js';
import { IK } from '../../../render/iron-kit.js';
import { attr, markup, prop, text } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { well, secHtml, footHtml } from './parts.js';

const GONE = Object.freeze(['heroes', 'storage', 'crowns', 'house', 'names', 'friends']);
const days = () => t('annex.ac_days', { count: ACCOUNT_GRACE_DAYS });
const line = (label, help, press) => '<div class="sm-ac-line"><p>' + esc(label) + '<small>' + esc(help) + '</small></p>' + press + '</div>';
const field = (label, input) => '<label class="sm-ac-field"><span>' + esc(label) + '</span>' + well('<input ' + input + ' data-hs-act="type">') + '</label>';

export const accountBody = () => '<div class="sm sm-ac" data-page="rows" data-data="idle" data-del="edit"><div class="sm-ac-rows">'
  + IK.sec(t('account.data_title')) + line(t('annex.ac_mine'), t('account.data_what'), IK.btn(t('annex.ac_download'), { act: 'export' }))
  + '<div class="sm-ac-under">' + IK.row(t('annex.ac_daily'), String(ACCOUNT_EXPORTS_PER_DAY)) + '<p class="sm-said" data-said="data" role="status" aria-live="polite"></p></div>'
  + IK.sec(t('account.delete_title')) + line(t('annex.ac_all'), t('annex.ac_after', { days: days() }), IK.btn(t('account.delete'), { act: 'del-open' })) + '</div>'
  + '<div class="sm-ac-form"><h3>' + esc(t('annex.ac_ask')) + '</h3><div class="sm-ac-two is-facts"><div>' + IK.sec(t('annex.ac_deleted')) + GONE.map((k) => IK.row(t('annex.ac_' + k), t(k === 'heroes' ? 'annex.ac_heroes_v' : 'annex.ac_everything'))).join('') + '</div>'
  + '<div>' + IK.sec(t('annex.ac_now')) + IK.row(t('annex.ac_account'), t('annex.ac_suspended')) + IK.row(t('annex.ac_party'), t('annex.ac_party_v')) + IK.row(t('annex.ac_listings'), t('annex.ac_listings_v'))
  + IK.sec(t('annex.ac_kept')) + IK.row(t('annex.ac_trades'), t('annex.ac_record')) + IK.row(t('annex.ac_bought'), t('annex.ac_record')) + '</div></div>'
  + IK.sec(t('annex.ac_back')) + '<div class="sm-ac-two">' + IK.row(t('annex.ac_for'), days()) + IK.row(t('annex.after_days', { days: days() }), t('annex.ac_final'), { tone: 'loss' }) + '</div>' + IK.row(t('annex.ac_how'), t('annex.ac_how_v'))
  + secHtml(t('annex.ac_confirm')).replace('sm-note', 'sm-note sm-ac-town') + '<div class="sm-ac-two">'
  + field(t('annex.ac_type', { word: ACCOUNT_DELETE_WORD }), 'name="ac-word" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false"')
  + field(t('account.password_label'), 'name="ac-password" type="password" autocomplete="current-password"') + '</div>'
  + footHtml(IK.btn(t('controls.cancel'), { act: 'del-close' }) + IK.btn(t('account.delete'), { act: 'delete', primary: true })).replace('class="sm-said"', 'class="sm-said" data-said="delete"') + '</div></div>';

/* the heroes this tab holds, when that is all of them: how many are home, and who is not. On the Confirmation's own line: the form is as tall as a
   small screen's window, and a row more scrolls it in Polish */
function townHtml(account) {
  if (!account || (account.notOpen ? account.notOpen() : []).length) return '';
  const all = account.characters(), out = all.filter((cs) => { const h = huntOf(cs); return !!h && !h.ended; });
  return all.length ? esc(t('annex.ac_town')) + ' <b class="is-' + (out.length ? 'loss' : 'gain') + '">' + esc(out.length ? t('annex.ac_town_out', { n: all.length - out.length, all: all.length, name: nameOf(out[0]) || '' }) : '✓ ' + all.length + '/' + all.length) + '</b>' : '';
}

export function patchAccountIron(root, ctx) {
  const at = (s) => root.querySelector(s), form = root.getAttribute('data-page') === 'form', busy = root.getAttribute('data-del') === 'asking', fetching = root.getAttribute('data-data') === 'asking';
  const word = at('[name="ac-word"]'), pass = at('[name="ac-password"]'), go = at('[data-hs-act="delete"]'), said = at('[data-said="delete"]'), dl = at('[data-hs-act="export"]');
  attr(at('.sm-ac-rows'), 'hidden', form ? '' : null);
  attr(at('.sm-ac-form'), 'hidden', form ? null : '');
  prop(dl, 'disabled', fetching || !ctx.account);
  text(dl, t(fetching ? 'account.data_busy' : 'annex.ac_download'));
  attr(at('[data-said="data"]'), 'data-tone', { done: 'good', failed: 'bad' }[root.getAttribute('data-data')] || null);
  if (!form) return;
  markup(at('.sm-ac-town'), townHtml(ctx.account));
  const ready = !!ctx.account && wordTyped(word.value) && !!pass.value;
  prop(go, 'disabled', busy || !ready);
  text(go, t(busy ? 'account.deleting' : 'account.delete'));
  prop(at('[data-hs-act="del-close"]'), 'disabled', busy);
  prop(word, 'readOnly', busy);
  prop(pass, 'readOnly', busy);
  /* a refusal stands until the next key; before one, the line says what the press waits for */
  attr(said, 'data-tone', said.textContent && root.getAttribute('data-refused') ? 'bad' : null);
  if (!root.getAttribute('data-refused')) text(said, busy || ready ? '' : t('annex.ac_need', { word: ACCOUNT_DELETE_WORD }));
}

/** The two presses between the pages: true when this was one of them. */
export function actAccountIron(root, action, ev) {
  if (ev.type !== 'click' || (action !== 'del-open' && action !== 'del-close')) return false;
  attr(root, 'data-page', action === 'del-open' ? 'form' : 'rows');
  attr(root, 'data-refused', null);
  for (const f of root.querySelectorAll('input')) f.value = '';
  text(root.querySelector('[data-said="delete"]'), '');
  return true;
}
