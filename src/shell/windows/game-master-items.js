// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-items.js — ITEM HISTORY AND RETURN ITEM (2073-gm-return.sql), a page of the Game Master window's Players.
//
// One account's own record, item by item: sold, broken down, found, traded. A sold or broken-down one can be given back once, from that record alone;
// the server takes back the gold or the parts it brought. Picking one asks the server what a return would do and moves nothing; Return Item asks for a
// new two-step code; the undo stands while the item is unused, for a day.
//   openItems(ctx, who) / closeItems(ctx)   the page over Players: `who` { id, name, heroes, own }
//   patchItems(root, ctx)                   draws it; false while it is closed
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmtools.js';
import { attr, cls, element, markup, prop, rows, text } from '../../render/paint.js';
import { IK } from '../../render/iron-kit.js';
import { gold, localWhen, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { ITEMS } from '../../data/items.js';
import { gmItems, gmReturn, gmReturnCheck, gmReturnUndo } from '../../session/gm-intents.js';
import { itemIconHtml, itemName, itemNameFor } from '../widgets/bits.js';
import { traitWords } from '../piece-words.js';
import { gem } from './character/iron-parts.js';
import { asker, gmRefusal, pageState } from './game-master-parts.js';

const stateOf = pageState(() => ({ who: null, what: 'all', filter: '', list: null, more: false, pick: null, check: null }));
export function openItems(ctx, who) { Object.assign(stateOf(ctx), { who, what: 'all', filter: '', list: null, more: false, pick: null, check: null, said: '' }); }
export function closeItems(ctx) { stateOf(ctx).who = null; }

const HOWS = Object.freeze(['sold', 'broken', 'found', 'bought', 'traded', 'listed', 'returned', 'taken']);
const WHATS = Object.freeze([['all', 'gmtools.it_all'], ['sold', 'gmtools.it_sold'], ['broken', 'gmtools.it_broken']]);
/** The list as rows: a sale of many is a row an item. Pure. */
export const linesOf = (list) => (list || []).flatMap((r) => (r.lines || []).filter((l) => HOWS.includes(l.how)).map((l) => ({ ...l, row: r.row, at: Date.parse(r.at), hero: r.hero, key: r.row + ':' + l.item })));
/* the server lets one be given back again after an undo, once */
const returned = (l) => !!l.returned && !l.returned.undone;
export const returnable = (l) => (l.how === 'sold' || l.how === 'broken') && !returned(l);
const partsWords = (parts) => Object.entries(parts || {}).map(([id, n]) => whole(Number(n)) + ' ' + itemNameFor(id, Number(n))).join(', ');
/** What came of it: gold in, gold out, parts, or what became of a return. Pure. */
export function resultOf(l) {
  if (returned(l)) return t('gmtools.it_r_returned');
  if (l.how === 'broken') return partsWords(l.parts);
  return !l.gold ? '' : (l.how === 'bought' ? '−' : '+') + gold(Number(l.gold));
}

const SKELETON = () => '<div class="gi"><div class="gi-list"><div class="gi-head">' + IK.btn(t('gmtools.back'), { act: 'gi-back' }) + '<h3 class="gi-name"></h3><span class="gi-what">' + esc(t('gmtools.it_days')) + '</span></div>'
  + '<div class="gi-tools">' + IK.search({ placeholder: t('gmtools.it_find'), label: t('gmtools.it_find'), attrs: { 'data-hs-act': 'gi-find' } })
  + '<div class="ik-choices" role="group">' + WHATS.map(([id, label]) => IK.btn(t(label), { act: 'gi-kind', attrs: { 'data-id': id } })).join('') + '</div></div>'
  + '<div class="gt gi-table"><div class="gt-head"><span>' + ['gmtools.when', 'gmtools.action', 'gmtools.item', 'gmtools.hero', 'gmtools.result'].map((k) => esc(t(k))).join('</span><span>') + '</span></div><ul class="gt-rows gi-rows"></ul></div>'
  + '<p class="hh-empty gi-none"></p>' + IK.btn(t('gmtools.older'), { act: 'gi-more', cls: 'gi-more' }) + '</div>'
  + '<div class="gi-side"><h4 class="ik-sec">' + esc(t('gmtools.it_return')) + '</h4><p class="gl-note gi-pick">' + esc(t('gmtools.it_pick')) + '</p>'
  + '<div class="gi-one" hidden><div class="gi-card"></div><div class="gi-facts"></div><input class="hh-num gm-field gi-why" type="text" maxlength="200" aria-label="' + esc(t('gmtools.reason')) + '" placeholder="' + esc(t('gmtools.reason')) + '">'
  + IK.btn(t('gmtools.it_return'), { primary: true, act: 'gi-return', cls: 'gl-full' }) + IK.btn(t('gmtools.it_undo'), { act: 'gi-undo', cls: 'gl-full' }) + '</div><p class="gi-said" role="status" aria-live="polite"></p></div></div>';

const pieceOf = (l) => (l.rarity ? { base: l.item, rarity: l.rarity, traits: Array.isArray(l.traits) ? l.traits : [] } : null);
const iconOf = (ctx, l) => '<span class="ik-sock' + gem(pieceOf(l), l.item) + '">' + itemIconHtml(ctx.glyphs, l.item) + '</span>';

function cardHtml(ctx, l) {
  const words = traitWords(pieceOf(l)).split(' · ').filter(Boolean), il = (ITEMS[l.item] || {}).il;
  return '<div class="ik-panel gi-item">' + iconOf(ctx, l) + '<b class="ik-tip-name' + gem(pieceOf(l), l.item) + '">' + esc(itemName(l.item)) + (l.qty > 1 ? ' ×' + whole(Number(l.qty)) : '') + '</b></div>'
    + (il ? IK.row(t('gmtools.it_level'), whole(il)) : '') + words.map((w) => IK.row(t('gmtools.it_trait'), w)).join('') + IK.row(t('gmtools.it_h_' + l.how), localWhen(l.at, Date.now()));
}
/** What a return would do, by the server's own check. Pure. */
export function checkHtml(l, c, who) {
  if (returned(l)) return IK.row(t('gmtools.it_status'), resultOf(l)) + (l.returned.undo ? IK.row(t('gmtools.it_undo'), t('gmtools.it_undo_while')) : '');
  if (!c) return '';
  return IK.row(t('gmtools.it_to'), t('gmtools.it_storage', { name: who.name })) + (c.gold ? IK.row(t('gmtools.it_gold_back'), gold(Number(c.gold)), { tone: 'loss' }) : '')
    + (c.parts && Object.keys(c.parts).length ? IK.row(t('gmtools.it_parts_back'), partsWords(c.parts), { tone: 'loss' }) : '') + IK.row(t('gmtools.it_undo'), t('gmtools.it_undo_while')) + IK.row(t('gmtools.code'), t('gmtools.it_code'));
}

export function patchItems(root, ctx) {
  const st = stateOf(ctx), $ = (q) => root.querySelector(q);
  if (!st.who) return false;
  if (!root.firstChild) root.innerHTML = SKELETON();
  if (!st.list && !st.pending && !st.said) { run(root, ctx, (s) => read(ctx, s)); return true; }
  text($('.gi-name'), st.who.name);
  for (const b of root.querySelectorAll('[data-hs-act="gi-kind"]')) attr(b, 'aria-pressed', String(b.getAttribute('data-id') === st.what));
  const like = st.filter.toLowerCase(), list = linesOf(st.list).filter((l) => !like || itemName(l.item).toLowerCase().includes(like));
  rows($('.gi-rows'), list, {
    key: (l) => l.key + ':' + (l.returned ? l.returned.at + l.returned.undone : ''),
    build: (l) => element(ctx.doc, '<li><button type="button" class="gt-row" data-hs-act="gi-pick" data-key="' + esc(l.key) + '"><span>' + esc(localWhen(l.at, Date.now())) + '</span><span>' + esc(t('gmtools.it_h_' + l.how)) + '</span><span class="gi-cell">'
      + iconOf(ctx, l) + '<b class="gi-it' + gem(pieceOf(l), l.item) + '">' + esc(itemName(l.item)) + (l.qty > 1 ? ' ×' + whole(Number(l.qty)) : '') + '</b></span><span>' + esc(l.hero) + '</span><span>' + esc(resultOf(l)) + '</span></button></li>'),
    patch: (li, l) => { const b = li.firstElementChild, may = returnable(l) || returned(l); prop(b, 'disabled', !may || st.pending); attr(b, 'aria-pressed', String(st.pick === l.key)); },
  });
  text($('.gi-none'), !st.list ? t('gmtools.reading') : t('gmtools.it_none')); cls($('.gi-none'), 'is-on', !list.length);
  attr($('.gi-more'), 'hidden', st.more ? null : '');
  const l = list.find((x) => x.key === st.pick) || null;
  attr($('.gi-pick'), 'hidden', l ? '' : null); attr($('.gi-one'), 'hidden', l ? null : '');
  if (l) {
    markup($('.gi-card'), cardHtml(ctx, l)); markup($('.gi-facts'), checkHtml(l, st.check, st.who));
    attr($('[data-hs-act="gi-return"]'), 'hidden', returned(l) ? '' : null); attr($('[data-hs-act="gi-undo"]'), 'hidden', returned(l) && l.returned.undo ? null : '');
    attr($('.gi-why'), 'hidden', returned(l) && !l.returned.undo ? '' : null);
  }
  for (const a of ['gi-back', 'gi-more', 'gi-undo']) prop($('[data-hs-act="' + a + '"]'), 'disabled', st.pending);
  prop($('[data-hs-act="gi-return"]'), 'disabled', st.pending || !st.check);
  text($('.gi-said'), st.said);
  return true;
}
const run = asker(stateOf, patchItems);

const refused = (ctx, st, r) => { st.said = gmRefusal(r, ctx.character); };
async function read(ctx, st, older) {
  const who = st.who, last = older && st.list && st.list.length ? st.list[st.list.length - 1].row : null, r = await gmItems(ctx.account, who.id, st.what, last);
  if (st.who !== who) return;
  if (!r.ok) { refused(ctx, st, r); return; }
  st.list = last ? st.list.concat(r.rows || []) : r.rows || []; st.more = r.more === true;
}

export function actItems(ctx, root, action, ev, btn, again) {
  const st = stateOf(ctx), lineOf = (k) => linesOf(st.list).find((l) => l.key === k), why = () => root.querySelector('.gi-why');
  if (action === 'gi-find') { if (ev.type === 'input') { st.filter = btn.value.trim(); if (!st.pending) patchItems(root, ctx); } return false; }
  if (ev.type !== 'click' || !st.who) return false;
  if (action === 'gi-back') { closeItems(ctx); again(); return false; }
  const go = {
    'gi-kind': (s) => { s.what = btn.getAttribute('data-id'); s.pick = null; s.check = null; s.list = null; return read(ctx, s); },
    'gi-more': (s) => read(ctx, s, true),
    'gi-pick': async (s) => {
      const l = lineOf(btn.getAttribute('data-key'));
      if (!l) return;
      s.pick = l.key; s.check = null;
      if (returned(l)) return;
      const r = await gmReturnCheck(ctx.account, s.who.id, l.row, l.item);
      if (r.ok) s.check = r; else refused(ctx, s, r);
    },
    'gi-return': async (s) => {
      const l = lineOf(s.pick);
      if (!l || !s.check) return;
      const r = await gmReturn(ctx.account, s.who.id, l.row, l.item, why().value.trim());
      if (!r.ok) { refused(ctx, s, r); return; }
      why().value = ''; s.check = null;
      await read(ctx, s);
      if (!s.said) s.said = t('gmtools.it_done', { item: itemName(l.item) });
    },
    'gi-undo': async (s) => {
      const l = lineOf(s.pick);
      if (!l || !returned(l)) return;
      const r = await gmReturnUndo(ctx.account, l.returned.id, why().value.trim());
      if (!r.ok) { refused(ctx, s, r); return; }
      why().value = '';
      await read(ctx, s);
      if (!s.said) s.said = t('gmtools.it_undone', { item: itemName(l.item) });
    },
  }[action];
  if (go) run(root, ctx, go);
  return false;
}
