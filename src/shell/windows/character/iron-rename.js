// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/iron-rename.js — RENAME HERO, over the Character screen (?ui=iron; a player's ask the owner took, 2026-12-22).
//
// The quill beside the name opens one panel: what a new name costs this hero now (its first is free, 1648-first-rename-free.sql), what the
// next costs, the limit, the field and one press that carries the price it shows. The Heroes window's Rename tab reads the same `rename`
// section and sends the same intent (CharacterSession.renameHero); the server holds every rule. A price that moved is drawn again, never sent.
// A name a Game Master took back is chosen in the Heroes window, whose Rename tab opens on it by itself: the quill leads there.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/character.js';
import '../../../data/text/late/roster.js';
import { IK } from '../../../render/iron-kit.js';
import { attr, cls, prop, text } from '../../../render/paint.js';
import { gold } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { goldOf, nameOf, renameOf } from '../../../session/item-sections.js';
import { trainsNow } from '../../training-words.js';
import { runIntent } from '../../intent-words.js';

const ROWS = Object.freeze([['available', 'roster.row_available'], ['price', 'roster.row_price', 'gold'], ['next', 'roster.row_next', 'gold'], ['needed', 'roster.row_needed', 'loss'], ['limit', 'roster.row_limit'], ['length', 'roster.row_length']]);
const tidy = (v) => String(v || '').trim().replace(/\s+/g, ' ');

export const QUILL = '<button type="button" class="ic-quill" data-hs-act="ic-rename" aria-label="' + esc(t('character.rename')) + '" title="' + esc(t('character.rename')) + '"></button>';

/** The panel, built once with the window; it stands over the tabs while it is open. */
export function renamePanelHtml() {
  return '<div class="ic-over-all" data-ic-rename><section class="ic-ask ik-panel" role="dialog" aria-label="' + esc(t('character.rename')) + '"><h4 class="ic-ask-h">' + esc(t('character.rename')) + '</h4>'
    + ROWS.map(([k, label, tone]) => IK.row(t(label), '', { tone, attrs: { 'data-row': k } })).join('')
    + '<input type="text" class="hh-num ic-ask-in" maxlength="20" autocomplete="off" spellcheck="false" placeholder="' + esc(t('roster.new_name')) + '" aria-label="' + esc(t('roster.new_name')) + '">'
    + '<p class="ic-ask-note"></p><p class="ic-ask-why ik-warn" role="status" aria-live="polite"></p>'
    + '<div class="ic-ask-do">' + IK.btn(t('controls.cancel'), { act: 'ic-rename-no' }) + IK.btn('', { primary: true, act: 'ic-rename-go' }) + '</div></section></div>';
}

/** The panel as the hero's `rename` section reads now. */
export function patchRenamePanel(root, cs, sc) {
  const box = root.querySelector('[data-ic-rename]'), r = sc.ren, q = renameOf(cs);
  prop(root.querySelector('.ic-quill'), 'hidden', !q);
  if (r && !r.pending && (!q || q.moderated)) sc.ren = null;
  cls(box, 'is-on', !!sc.ren);
  if (!sc.ren || !q) return;
  const { pending } = r, hunting = q.why === 'hunt_open', purse = goldOf(cs), short = purse !== null && purse < q.price;
  const say = { available: hunting ? t(trainsNow(cs) ? 'roster.after_training' : 'roster.after_hunt') : '', price: q.free ? t('roster.price_free') : gold(q.price), next: q.free ? gold(q.fullPrice) : '', needed: short && !hunting ? gold(q.price - purse) : '', limit: t('roster.row_limit_v'), length: hunting ? '' : t('heroes.create_name_hint') };
  for (const [k] of ROWS) { const el = box.querySelector('[data-row="' + k + '"]'); prop(el, 'hidden', !say[k]); text(el.lastElementChild, say[k]); }
  const field = box.querySelector('.ic-ask-in'), note = box.querySelector('.ic-ask-note'), go = box.querySelector('[data-hs-act="ic-rename-go"]');
  for (const el of [field, note, go]) prop(el, 'hidden', hunting);
  prop(field, 'disabled', pending);
  text(note, t(q.free ? 'roster.old_name' : 'roster.confirm_note'));
  text(box.querySelector('.ic-ask-why'), r.msg || (q.available || hunting ? '' : t(q.why === 'renamed_today' ? 'heroes.rename_today' : 'heroes.rename_cant', { name: nameOf(cs) || '' })));
  text(go, q.free ? t('controls.rename') : t('heroes.rename_price', { price: gold(q.price) }));
  attr(go, 'data-price', String(q.price));
  prop(go, 'disabled', pending || !q.available || short);
}

/** The panel's presses. True when it was one. */
export function actRename(ctx, root, sc, action, el, repaint) {
  const cs = ctx.character, q = renameOf(cs), field = root.querySelector('.ic-ask-in');
  if (action === 'ic-rename') {
    if (q && q.moderated) { ctx.show('characters'); return true; }
    sc.ren = q ? { pending: false, msg: '' } : null;
    field.value = '';
    repaint();
    if (sc.ren && !field.hidden) field.focus();
    return true;
  }
  if (action === 'ic-rename-no') { if (sc.ren && !sc.ren.pending) { sc.ren = null; repaint(); } return true; }
  if (action !== 'ic-rename-go') return false;
  const r = sc.ren, n = tidy(field.value);
  if (!r || r.pending) return true;
  r.msg = n.length < 3 || n.length > 20 ? t('heroes.name_length') : n === nameOf(cs) ? t('heroes.name_same') : '';
  /* the price sent is the one on the press */
  if (r.msg || !q || !q.available || String(q.price) !== el.getAttribute('data-price')) { repaint(); return true; }
  runIntent(r, repaint, () => cs.renameHero(n, q.price), t('heroes.renaming'), () => { sc.ren = null; sc.msg = t('heroes.renamed', { name: n }); return ''; }, cs);
  return true;
}
