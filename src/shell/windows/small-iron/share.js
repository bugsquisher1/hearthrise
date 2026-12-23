// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/small-iron/share.js — SHARE PLAN (?ui=iron; the owner's leftover screens, 2026-12-22): this hero's code to copy, a code to load, and
// what the loaded one would change, setting by setting, beside what this hero holds now.
//
// ../plan-share.js keeps the editor's state and every press (it reads the two fields here by their names). Every value is the server's or the code's own.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/annex.js';
import { CODE, CODE_ERRORS } from '../../../core/plan-code.js';
import { shareCodeOf, planChanges } from '../../../session/plan-share.js';
import { nameOf } from '../../../session/item-sections.js';
import { IK } from '../../../render/iron-kit.js';
import { attr, cls, markup, prop, text } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { well, secHtml, footHtml } from './parts.js';

const field = (name, label, more) => well('<input type="text" class="' + name + '" spellcheck="false" autocomplete="off" aria-label="' + esc(label) + '" ' + more + '>');
const HTML = () => '<div class="sm sm-ps">'
  + secHtml(t('share.head_yours')) + '<div class="sm-ps-line">' + field('sm-ps-code', t('share.head_yours'), 'readonly') + IK.btn(t('share.copy'), { act: 'ps-copy' }) + '</div><p class="sm-ps-say" role="status"></p>'
  + IK.sec(t('share.head_paste')) + '<div class="sm-ps-line">' + field('sm-ps-paste', t('share.head_paste'), 'data-hs-act="ps-type" maxlength="' + CODE.maxChars + '" placeholder="' + CODE.prefix + CODE.version + '-"')
  + IK.btn(t('share.read'), { act: 'ps-read' }) + '</div><p class="sm-ps-say is-bad" role="status"></p>'
  + '<div class="sm-ps-plan"><div class="sm-ps-table"></div>' + footHtml(IK.btn(t('share.use'), { act: 'ps-use', primary: true })) + '</div></div>';

const cell = (words, tone = '', note = '') => '<b' + (tone ? ' class="is-' + tone + '"' : '') + '>' + esc(words) + (note ? '<small>' + esc(note) + '</small>' : '') + '</b>';
const points = (count) => (count ? t('share.build_points', { count }) : '');
/* a code's talents are saved as the hero's plan, which learns nothing by itself: Current is what is learned, and the row says where the code's go */
function buildHtml(r) {
  const sends = r.state === 'send', kept = r.state === 'same' && !r.held, past = (sends || kept) && Number.isSafeInteger(r.from) && r.to.spent > r.from;
  return '<span>' + esc(t('share.part_build')) + (sends || kept ? '<small' + (kept ? ' class="is-kept"' : '') + '>' + esc(t(kept ? 'annex.ps_kept' : 'annex.ps_keeps')) + '</small>' : '') + '</span>'
    + cell(points(r.learned) || t('annex.none')) + '<i' + (sends ? ' class="is-go"' : '') + '></i>'
    + (sends || kept ? cell(points(r.to.spent), sends ? 'gold' : '', past ? t('share.build_past') : '') : cell(t('share.state_' + r.state), r.state === 'same' ? 'same' : 'loss'));
}
function tableHtml(list, partWords) {
  return ['annex.ps_setting', 'annex.ps_now', '', 'annex.ps_code'].map((k) => '<span class="is-head">' + (k ? esc(t(k)) : '') + '</span>').join('')
    + list.map((r) => {
      if (r.part === 'build') return buildHtml(r);
      const now = partWords(r.part, r.from), sends = r.state === 'send';
      return '<span>' + esc(t('share.part_' + r.part)) + '</span>' + cell(now || t('annex.none')) + '<i' + (sends ? ' class="is-go"' : '') + '></i>'
        + (sends ? cell(partWords(r.part, r.to), 'gold') : cell(t('share.state_' + r.state), r.state === 'same' ? 'same' : 'loss'));
    }).join('');
}

/** @param {(part: string, v: any) => string} partWords  ../plan-share.js's own words for a value */
export function patchShare(host, ctx, sc, partWords) {
  const cs = ctx.character;
  if (!cs) return;
  if (!host.firstChild) host.innerHTML = HTML();
  const root = host.firstChild, at = (s) => root.querySelector(s), code = shareCodeOf(cs) || '', [mine, said] = root.querySelectorAll('.sm-ps-say');
  const own = at('.sm-ps-code'), copied = sc.copied === t('share.copied');
  text(at('.sm-note'), nameOf(cs) || '');
  prop(own, 'value', code || t('share.none'));
  cls(own, 'is-none', !code);
  prop(at('[data-hs-act="ps-copy"]'), 'disabled', !code);
  text(at('[data-hs-act="ps-copy"]'), t(copied ? 'share.copied' : 'share.copy'));
  text(mine, !code ? t('annex.ps_needs') : sc.copied && !copied ? t('annex.ps_copy') : t('annex.ps_holds'));
  const wrong = CODE_ERRORS.includes(sc.error);
  text(said, wrong ? t('share.err_' + sc.error) : '');
  cls(at('.sm-ps-paste').parentNode, 'is-bad', wrong);
  const read = at('[data-hs-act="ps-read"]'), list = planChanges(cs, sc.draft), sends = list.filter((r) => r.state === 'send').length;
  cls(read, 'is-lead', !sc.draft);
  attr(at('.sm-ps-plan'), 'hidden', sc.draft ? null : '');
  if (!sc.draft) return;
  markup(at('.sm-ps-table'), tableHtml(list, partWords));
  const use = at('[data-hs-act="ps-use"]');
  prop(use, 'disabled', !sends || sc.pending);
  text(at('.sm-said'), sc.msg || (sends ? t('annex.changes', { count: sends }) : t('share.nothing')));
}
