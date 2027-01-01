// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/iron-titles.js — THE NEW CHARACTER SCREEN'S TITLES (?ui=iron): one row a title: its badge, what earns it with
// how far this hero is, its price, its press. The kills, the price and what is held are the server's (`titles`); a claim over the pay-first
// line asks once more on the same button (titles.js actTitles, which sends every press here). What the hero holds stands first.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/character.js';
import '../../../data/text/late/sheet.js';
import { IK } from '../../../render/iron-kit.js';
import { TITLES } from '../../../data/titles.js';
import { titlesOf } from '../../../session/character-sections.js';
import { goldOf } from '../../../session/item-sections.js';
import { whole, gold } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { payWord } from '../../intent-words.js';
import { titleBadgeHtml } from './title-art.js';
import { draw } from './iron-parts.js';

export const titlesTabHtml = () => '<div class="ic-titles"></div>';

function rowHtml(r, sc, purse, glyphs) {
  const d = TITLES[r.id], done = r.have >= r.kills, have = Math.min(r.have, r.kills), name = d ? d.name : r.words.replace(/^the /, '');
  const press = r.held ? IK.btn(t(r.worn ? 'controls.unequip' : 'controls.equip'), { act: 'title-go', off: sc.pending, attrs: { 'data-title': r.id } })
    : IK.btn(payWord(sc, r.id, r.price, t('sheet.claim')), { act: 'title-go', primary: done && !(purse !== null && purse < r.price), off: sc.pending || !done || (purse !== null && purse < r.price), attrs: { 'data-title': r.id } });
  const state = r.held ? '<b>' + esc(t(r.worn ? 'sheet.equipped' : 'sheet.owned')) + '</b>' : '<b class="' + (purse !== null && purse < r.price ? 'is-loss' : 'ik-gold') + '">' + (r.price ? '<small>' + esc(t('character.cost')) + '</small> ' + esc(gold(r.price)) : esc(t('character.free'))) + '</b>';
  return IK.panel('<span class="hw-ico' + (r.held || done ? '' : ' is-cold') + '" aria-hidden="true">' + titleBadgeHtml(glyphs, r.id) + '</span><span class="ic-two"><b>' + esc(name) + '</b><small>' + esc(d ? d.label : t('sheet.kills')) + '</small></span>'
    + IK.bar('xp', r.kills > 0 ? have / r.kills : 1, whole(have) + ' / ' + whole(r.kills)) + state + press, { sel: r.worn, cls: 'ic-title-row' });
}

export function patchTitlesTab(root, ctx, sc) {
  const list = titlesOf(ctx.character), purse = goldOf(ctx.character);
  draw(root.querySelector('.ic-titles'), !list ? '<p class="ic-mut" role="status">' + esc(t('sheet.loading_titles')) + '</p>'
    : list.rows.length ? list.rows.slice().sort((a, b) => Number(b.held) - Number(a.held)).map((r) => rowHtml(r, sc, purse, ctx.glyphs)).join('') : '<p class="ic-mut">' + esc(t('character.no_titles')) + '</p>');
}
