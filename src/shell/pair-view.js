// ════════════════════════════════════════════════════════════════════════
// src/shell/pair-view.js — TWO ITEMS SIDE BY SIDE (?ui=iron; owner 2026-12-25: "instead of Trade-off, hit "compare" and bring up the items side by side
// with full details"). What a hero wears at the left, the item picked at the right, every number of both, the ones that don't change too, and what the
// swap changes; the two sets of Traits in their full words; and that hero's hits.
//
//   pairAttrs({ slot, eq, x })    the attributes that say which pair: the hero's slot, the equip slot ('' for the verdict's own), the item id or Rare id
//   pairBtn(pair)                 the Compare press over them (data-hs-act="pair")
//   actPair(ctx, action, ev, el)  every window's one line for it: the press opens the view, the pointer over anything else that carries the attributes shows
//                                 the same card; true when the event was its own
//   pairHtml(ctx, row, x)         the card. `row` an item-verdicts.js row, `x` the item id or the Rare
//   closePair(doc)                puts the open view away
// Every number is the catalogue's, the verdict row's or the engine's (hit-swap.js). It judges nothing and sends nothing.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/details.js';
import '../data/text/late/sheet.js';
import { ITEMS } from '../data/items.js';
import { JEWEL_PERKS } from '../data/jewelry.js';
import { pieceVital } from '../data/armour-weights.js';
import { EQUIP_SLOT_META } from '../data/gathering.js';
import { TEMPER_STEPS } from '../data/temper.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { dec } from '../data/lang.js';
import { t } from '../render/player-text.js';
import { whole, MINUS } from '../render/format.js';
import { IK } from '../render/iron-kit.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { pieceById } from '../session/piece-sections.js';
import { nameOf, temperStepsOf } from '../session/item-sections.js';
import { ammoDamage, heroFacts, itemOf, verdictFor } from './item-verdicts.js';
import { changePct, groundHit, hitsAfter } from './hit-swap.js';
import { seats } from './hit-numbers.js';
import { shownLevel } from './iron-stats.js';
import { playOf, signatureRuleOf } from './item-lore.js';
import { perkRows } from './perk-rows.js';
import { pieceName, standingWord, traitRules } from './piece-words.js';
import { statName, statText } from './stat-names.js';
import { skillWord } from './training-words.js';
import { itemIconHtml, itemName } from './widgets/bits.js';
import { hideTip, showHtml } from './windows/item-tip.js';
import { statsOf, typeWords } from './windows/inventory/item-facts.js';
import { lazySheet } from './lazy-sheet.js';

const SHEET = lazySheet(new URL('../styles/pair-view.css', import.meta.url).href + new URL(import.meta.url).search, 'pair-view');
const ATTRS = Object.freeze({ slot: 'data-pair-hero', eq: 'data-pair-eq', x: 'data-pair-x' });

export const pairAttrs = (p) => ({ [ATTRS.slot]: String(p.slot), [ATTRS.eq]: p.eq || '', [ATTRS.x]: p.x });
export const pairBtn = (p, cls = '') => IK.btn(t('details.pair_open'), { act: 'pair', cls: 'pv-btn ' + cls, attrs: pairAttrs(p) });

const tone = (v) => (v > 0 ? 'is-gain' : v < 0 ? 'is-loss' : 'is-even');
const NONE = '–', sum = (maps) => { const out = new Map(); for (const m of maps) for (const [k, v] of m) out.set(k, Math.round(((out.get(k) || 0) + v) * 1e4) / 1e4); return out; };
/* an item of either side as this card reads one: { id, piece (its Rare, or null), il } */
const sideOf = (cs, it) => ({ id: it.id, piece: it.piece ? pieceById(cs, it.piece) : null, il: ITEMS[it.id].slot === 'ammo' ? 0 : shownLevel(it.il) });

function headHtml(ctx, title, items, emptySlot) {
  const one = (s) => { const gem = s.piece ? ({ signature: 'r-unique', hearthforged: 'r-legendary', very_rare: 'r-epic' }[s.piece.rarity] || 'r-rare') : '';
    return '<div class="pv-item"><span class="ik-sock is-eq ' + gem + '">' + itemIconHtml(ctx.glyphs, s.piece || s.id) + '</span><p><b class="' + gem + '">' + esc(s.piece ? pieceName(s.piece) : itemName(s.id)) + '</b><small>'
      + esc([s.piece ? standingWord(s.piece) : '', typeWords(s.id, s.piece)].filter(Boolean).join(' · ')) + '</small></p></div>'; };
  return '<div class="pv-head"><h4>' + esc(title) + '</h4>' + (items.length ? items.map(one).join('') : '<div class="pv-item"><span class="ik-sock is-eq is-empty"></span><p><b>' + esc(t('details.empty_slot')) + '</b><small>' + esc(emptySlot) + '</small></p></div>') + '</div>';
}
/* one number of both: its name, the worn side's, the picked side's, what the swap changes. `d` null says nothing changes hands */
const line = (label, a, b, d = '', way = 0, cls = '') => '<tr' + (d ? '' : ' class="is-same"') + '><th scope="row">' + esc(label) + '</th><td>' + esc(a) + '</td><td' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(b) + '</td><td class="' + tone(way) + '">' + esc(d || NONE) + '</td></tr>';

/* the Traits, Signature rule and perks of one side, each in its full words */
function rulesHtml(items, hero) {
  const out = items.flatMap(({ id, piece }) => {
    const sig = signatureRuleOf(id, piece, hero), perks = Object.entries((ITEMS[id] || {}).jewelPerks || {}).filter(([p]) => JEWEL_PERKS[p]);
    return (sig ? [[t('details.signature'), sig]] : []).concat(traitRules(piece || id).map((r) => [r.head, r.text]), perks.map(([p, pm]) => [JEWEL_PERKS[p].name, perkRows(p, pm).map(([k, v]) => k + ' ' + v).join(', ')]));
  });
  return '<div>' + (out.length ? out.map(([head, words]) => '<p><b>' + esc(head) + '</b> ' + esc(words) + '</p>').join('') : '<p class="is-none">' + esc(t('details.pair_no_traits')) + '</p>') + '</div>';
}

export function pairHtml(ctx, row, x) {
  const { cs, name } = row.hero, item = itemOf(x), it = ITEMS[item.id], worn = [row.worn, row.off].filter(Boolean).map((w) => sideOf(cs, w)), now = { ...sideOf(cs, item), piece: x && typeof x === 'object' ? x : null };
  const was = sum(worn.map((w) => statsOf(w.id, w.piece))), own = statsOf(item.id, item.rare), said = new Map(row.changes.map((c) => [c.key, c.delta])), judged = !row.need && !row.ammo, out = [];
  const delta = (k, d) => (judged ? said.get(k) || 0 : d);
  /* its Item Level with what the rarity adds, as Item Details counts it */
  const il = worn.length ? worn[0].il : 0;
  if (now.il || il) out.push(line(t('item.item_level'), il ? whole(il) : NONE, now.il ? whole(now.il) : NONE, now.il !== il ? (now.il > il ? '+' : MINUS) + whole(Math.abs(now.il - il)) : '', now.il - il));
  const reqOf = (id) => { const r = ITEMS[id] || {}; return r.reqLv > 1 ? r : null; }, need = reqOf(item.id), had = worn.length ? reqOf(worn[0].id) : null, byLevel = (r) => !r || !r.reqSkill || r.reqSkill === 'level';
  if (need || had) {
    const says = (r) => (!r ? NONE : byLevel(need) && byLevel(had) ? whole(r.reqLv) : (byLevel(r) ? '' : skillWord(r.reqSkill) + ' ') + whole(r.reqLv));
    out.push(line(t('details.need_level'), says(had), says(need), '', 0, row.need ? 'is-loss' : ''));
  }
  /* the slot's Temper stays only on an item of a tier it was bought for */
  const tp = row.slot && row.slot !== 'ammo' ? (temperStepsOf(cs) || {})[row.slot] : null, rank = (on) => t(on ? 'item.temper_of' : 'item.temper_unseated', { rank: tp.rank, cap: tp.cap || TEMPER_STEPS.ranks });
  if (tp && tp.rank) { const stays = seats(tp, item.id, !!row.worn && row.worn.id === item.id); out.push(line(t('item.temper'), rank(tp.seated), rank(stays), stays === tp.seated ? '' : t(stays ? 'details.new' : 'details.lost'), stays ? 1 : -1)); }
  const ammo = it.slot === 'ammo', keys = [...new Set([...own.keys(), ...was.keys()])];
  for (const k of keys) { const a = was.get(k) || 0, b = own.get(k) || 0, d = ammo ? Math.round((b - a) * 1e4) / 1e4 : delta(k, Math.round((b - a) * 1e4) / 1e4); out.push(line(statName(k), a ? statText(k, a) : '0', b ? statText(k, b) : '0', d ? statText(k, d) : '', d)); }
  if (ammo) { const a = worn.length ? ammoDamage(worn[0].id) : 0, b = ammoDamage(item.id), d = b - a; out.push(line(statName('damage'), a ? statText('damage', a) : '0%', b ? statText('damage', b) : '0%', d ? statText('damage', d) : '', d)); }
  /* what an armor's weight gives is a share of the hero's own Health or Mana; the change is said in the hero's points */
  for (const pool of ['hp', 'mana']) {
    const of = (id) => { const v = pieceVital(id); return v && v.pool === pool ? v.pm : 0; }, a = worn.reduce((n, w) => n + of(w.id), 0), b = of(item.id), d = delta(pool, 0);
    if (a || b || d) out.push(line(statName(pool), a ? changePct(a) : '0', b ? changePct(b) : '0', d ? statText(pool, d) : '', d));
  }
  /* what neither item says of itself: a set of five broken or made (item-verdicts.js changesOf) */
  if (judged && !ammo) for (const [k, d] of said) if (!keys.includes(k) && k !== 'hp' && k !== 'mana') out.push(line(statName(k), NONE, NONE, statText(k, d), d));
  if (row.freed) out.push(line(EQUIP_SLOT_META.shield.label, NONE, t('details.empty_slot'), t('details.lost'), -1));
  const hits = hitsAfter(row, item), span = (s) => whole(s[0]) + '–' + whole(s[1]), pm = (label, v) => (v === null || !v ? '' : line(t(label), NONE, NONE, changePct(v), v));
  const there = groundHit(row, item);
  const lands = !hits ? '' : line(t('details.hits_basic'), span(hits.was), span(hits.basic), hits.basicPm ? changePct(hits.basicPm) : '', hits.basicPm) + line(t('sheet.hit_chance'), dec(hits.hits[0] / 10) + '%', dec(hits.hits[1] / 10) + '%', hits.hitPm ? changePct(hits.hitPm) : '', hits.hitPm)
    + pm('details.hits_abilities', hits.abilitiesPm) + pm('details.hits_heals', hits.healsPm)
    + (there ? line(t('details.ground_damage', { ground: HUNT_INDEX[there.ground].name }), NONE, NONE, changePct(there.pm), there.pm) : '');
  /* the columns are named once, over the first numbers */
  const part = (label, rows, cols = []) => (rows ? '<tbody><tr class="pv-sec"><th' + (cols.length ? '' : ' colspan="4"') + '>' + esc(label) + '</th>' + cols.map((c) => '<td>' + esc(t(c)) + '</td>').join('') + '</tr>' + rows + '</tbody>' : '');
  return '<div class="pv"><p class="pv-who">' + esc(name || nameOf(cs) || '') + '</p><div class="pv-heads">' + headHtml(ctx, t('details.verdict_worn'), worn, row.slot && EQUIP_SLOT_META[row.slot] ? EQUIP_SLOT_META[row.slot].label : '') + headHtml(ctx, t('details.pair_picked'), [now], '') + '</div>'
    + '<table class="pv-table">' + part(t('details.attributes'), out.join(''), ['details.verdict_worn', 'details.pair_picked', 'details.pair_change']) + part(t('details.pair_hits'), lands) + '</table>'
    + '<div class="pv-sec is-rules">' + esc(t('details.traits')) + '</div><div class="pv-rules">' + rulesHtml(worn, playOf(cs)) + rulesHtml([now], playOf(cs)) + '</div></div>';
}

/* the pair an element carries, as { row, x }, or null for one that is gone or worn already */
function pairOf(ctx, el) {
  const id = el.getAttribute(ATTRS.x), slot = Number(el.getAttribute(ATTRS.slot)), all = ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [ctx.character];
  const cs = all.find((o) => o.slot === slot), x = pieceById(ctx.character, id) || (ITEMS[id] ? id : null), hero = cs && x ? heroFacts(cs) : null;
  return hero ? { x, row: verdictFor(itemOf(x), hero, el.getAttribute(ATTRS.eq) || null) } : null;
}

let open = null;
export function closePair(doc) { if (open && (!doc || open.host.ownerDocument === doc)) open.shut(); }

function openView(ctx, html, from) {
  const doc = ctx.doc, host = doc.createElement('div');
  closePair(doc);
  host.className = 'pv-over'; host.setAttribute('role', 'dialog'); host.setAttribute('aria-modal', 'true'); host.setAttribute('aria-label', t('details.compare'));
  host.innerHTML = IK.win('<div class="pv-scroll">' + html + '</div>', { title: t('details.compare'), cls: 'pv-win', cells: [{ kind: 'close', act: 'pair-close', label: t('controls.close') }] });
  const close = host.querySelector('[data-hs-act="pair-close"]'), back = from.getAttribute('data-hs-act');
  /* the page's keys wait while it is up: Escape puts this away, never the window under it */
  const keys = (e) => { if (e.key === 'Escape') { e.preventDefault(); shut(); } else if (e.key === 'Tab') { e.preventDefault(); close.focus(); } e.stopPropagation(); };
  function shut() { doc.removeEventListener('keydown', keys, true); host.remove(); open = null; if (back && from.isConnected) from.focus(); }
  host.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === host || close.contains(/** @type {Node} */ (e.target))) shut(); });
  doc.addEventListener('keydown', keys, true);
  doc.body.appendChild(host);
  open = { host, shut };
  close.focus();
}

export function actPair(ctx, action, ev, el) {
  if (!el.hasAttribute(ATTRS.x)) return false;
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return true; }
  if (ev.type !== 'mouseover' && !(ev.type === 'click' && action === 'pair')) return false;
  if (ev.type === 'mouseover' && action === 'pair') return true;   // the press opens it: no card under the pointer first
  const pair = pairOf(ctx, el);
  if (!pair || pair.row.verdict === 'worn') return ev.type === 'click';
  const html = pairHtml(ctx, pair.row, pair.x);
  /* (its sheet comes with the first one asked for) */
  const show = ev.type === 'click' ? () => { hideTip(ctx.doc); openView(ctx, html, el); } : () => { if (el.matches(':hover')) showHtml(ctx.doc, el, 'pair|' + html, () => html); };
  SHEET().then(show, show);
  return true;
}
