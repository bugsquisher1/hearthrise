// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/shelf.js — UNDER THE HEROES: Storage, chest by chest, and the Rares no hero wears.
//
// A Rare is the account's: any hero may equip it, so it stands here and in no bag. One still sealed is a Seal that opens the Hunt Report on it.
// ════════════════════════════════════════════════════════════════════════
import { text, cls, prop, markup } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { rulesOf } from '../../../session/item-sections.js';
import { unopenedOf } from '../../../session/piece-sections.js';
import { shortName } from '../storage-iron/model.js';
import { cellHtml } from './cells.js';
import { look, byUse, faces } from './gear-look.js';
import { raresView, storeView } from './state.js';
import '../../../data/text/late/allheroes.js';

export function shelfHtml() {
  return '<div class="ah-shelf"><section class="ah-store ik-panel" data-drop="store"><p class="ah-bh"><b>' + esc(t('allheroes.storage')) + '</b><span class="ah-used"></span></p><div class="ah-chests"></div>'
    + '<div class="ah-well"><div class="ik-grid"></div><p class="ah-none"></p></div><p class="ah-say" aria-hidden="true"></p></section>'
    + '<section class="ah-rares ik-panel" data-drop="rares"><p class="ah-bh"><b>' + esc(t('allheroes.rares')) + '</b><span>' + esc(t('allheroes.rares_note')) + '</span></p>'
    + '<div class="ah-well">' + IK.btn('', { act: 'ah-seals', cls: 'ah-seals' }) + '<div class="ik-grid"></div><p class="ah-none"></p></div><p class="ah-say" aria-hidden="true"></p></section></div>';
}

export function patchShelf(el, ctx, sc) {
  const s = storeView(ctx, sc), rules = rulesOf(ctx.character), store = el.querySelector('.ah-store'), used = store.querySelector('.ah-used');
  text(used, s.cap ? t(s.used >= s.cap ? 'allheroes.full' : 'allheroes.used', { used: whole(s.used), cap: whole(s.cap) }) : '');
  cls(used, 'is-full', !!s.cap && s.used >= s.cap);
  /* one chest needs no tabs */
  markup(store.querySelector('.ah-chests'), s.chests.length < 2 ? '' : IK.tabs(IK.tab(t('allheroes.all_chests'), { on: !s.at, act: 'ah-chest', attrs: { 'data-chest': '' } })
    + s.chests.map((c) => IK.tab(shortName(c), { on: s.at === c.id, act: 'ah-chest', attrs: { 'data-chest': c.id, 'data-drop': 'store' } })).join('')));
  markup(store.querySelector('.ik-grid'), s.rares.map((p) => cellHtml(ctx.glyphs, { key: 'p:' + p.id, id: p.base, piece: p, ctx })).join('')
    + (look() ? byUse(ctx, s.list) : s.list).map((r) => cellHtml(ctx.glyphs, { key: 's:' + r.id, id: r.id, qty: r.qty, locked: !!rules && rules.locked.has(r.id), ctx })).join(''));
  text(store.querySelector('.ah-none'), s.list.length || s.rares.length ? '' : t(s.used ? 'allheroes.no_match' : 'allheroes.storage_none'));
  const rares = el.querySelector('.ah-rares'), list = raresView(ctx, sc), seals = unopenedOf(ctx.character).length, b = rares.querySelector('.ah-seals');
  prop(b, 'hidden', !seals);
  text(b, seals ? t('allheroes.sealed', { count: seals }) : '');
  markup(rares.querySelector('.ik-grid'), list.map((p) => cellHtml(ctx.glyphs, { key: 'p:' + p.id, id: p.base, piece: p, ctx })).join(''));
  text(rares.querySelector('.ah-none'), list.length || seals ? '' : t(sc.query || sc.tab !== 'all' ? 'allheroes.no_match' : 'allheroes.rares_none'));
  if (look()) faces(el, ctx);
}
