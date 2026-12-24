// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/imbue.js — IMBUEMENTS ON THE ALL HEROES SCREEN: the list to look through, and the two ways one goes on.
//
//   imbuesHtml() / patchImbues()   the Imbuements tab: every imbuement in words, by slot, effect or name, with a search and Owned Only
//   imbueAside(ctx, sc, id)        one imbuement: what it does for each hero at its Level, what it takes the place of, its press
//   fitsHtml(ctx, sc, x)           under a worn weapon, body or helmet: what it holds now and the owned ones that fit
//   imbueNow(ctx, sc, cs, id, repaint)   the press: taken from the hero's own bag, Storage or another hero's bag (given to it first)
//
// The rows are src/data/imbue-rules.js, so a new imbuement, or a new slot, stands here by itself. A fee and whether a hero can wear one are the
// server's (`imbues`); an imbuement it names no fee for has no press.
// ════════════════════════════════════════════════════════════════════════
import { IMBUE_RULES, IMBUE_SLOTS, imbueBandOf, imbueItemOf, imbueMade } from '../../../data/imbue-rules.js';
import { text, cls, attr, markup } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold, hoursWords, shortTime, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { bagOf, bankOf, imbueSectionOf, equipmentOf } from '../../../session/item-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { applyImbue } from '../../../session/imbue-intents.js';
import { giveItem } from '../../../session/storage-intents.js';

import { imbueEffect, imbueHours, imbuePct, imbueSlotOf, imbueWornFrom } from '../../imbue-words.js';
import { busyWords } from '../../training-words.js';
import { purseShort, needGoldWords, runIntent } from '../../intent-words.js';
import { itemIconHtml } from '../../widgets/bits.js';
import { hasRoom, heroesOf, heroName, isOut } from './state.js';
import { emptySlotHtml, slotLabel } from './cells.js';
import '../../../data/text/late/allheroes.js';
import '../../../data/text/late/details.js';

const KINDS = Object.keys(IMBUE_SLOTS), SLOTS = [...new Set(Object.values(IMBUE_SLOTS))];
const FX = Object.freeze({ offense: 'allheroes.fx_edge', defense: 'allheroes.fx_ward', heal: 'allheroes.fx_leech', mana: 'allheroes.fx_leech', food: 'allheroes.fx_leech' });
const effectGroup = (id) => t(FX[IMBUE_RULES[id].raises] || 'allheroes.fx_other');
const nameOfIt = (id) => IMBUE_RULES[id].name;
const count = (list, item) => { const r = (list || []).find((x) => x.id === item); return r ? r.qty : 0; };

/** Where the account holds imbuement `id`: { total, stored, bags: [{ cs, n }], hours }. Storage's Fine and Master ones count (the server's `made`);
    `hours` is what one taken off left unused, in ms, and goes on without a new one. Both are the account's, so any hero's section says them. */
export function ownedOf(ctx, id) {
  const item = imbueItemOf(id), s = heroesOf(ctx).map(imbueSectionOf).find(Boolean) || { made: {}, hours: {} }, [fine, master] = s.made[id] || [0, 0],
    stored = count(bankOf(ctx.character), item) + fine + master, bags = heroesOf(ctx).map((cs) => ({ cs, n: count(bagOf(cs), item) })).filter((x) => x.n);
  return { total: stored + bags.reduce((n, x) => n + x.n, 0), stored, bags, hours: s.hours[id] || 0 };
}
/* what one does, at the best Level among the heroes who can wear it; with none, the Level it asks */
function effectWords(ctx, id) {
  const band = imbueBandOf(id), lv = heroesOf(ctx).map((cs) => (levelOf(cs) || {}).level).filter(Number.isInteger), can = lv.filter((l) => imbuePct(id, band, l) !== null);
  return imbueEffect(id, band, can.length ? Math.max(...can) : imbueWornFrom(id, band) || Math.max(...lv, 1));
}

/* the Level it asks, while no hero has it */
function asksOf(ctx, id) {
  const from = imbueWornFrom(id, imbueBandOf(id));
  return from !== null && heroesOf(ctx).every((cs) => ((levelOf(cs) || {}).level || 0) < from) ? t('bag.imbue_needs_level', { level: from }) : '';
}

/* ── the tab ── */
export function imbuesHtml() {
  return '<section class="ah-ims ik-panel"><div class="ah-imf"><div class="ah-imslots"></div>' + IK.btn(t('allheroes.owned_only'), { act: 'ah-im-owned', attrs: { 'aria-pressed': 'false' } })
    + '<span class="ah-sp"></span><span class="ah-imn"></span></div><div class="ah-iml"></div></section>';
}
/* THE SIZES WORTH A LOOK, of a list of every tier (owner's declutter rule): the best one a hero of the account can wear, the first where none can yet, and any it has. The rest wait behind Show All */
function worthALook(rows) {
  const best = new Map();
  for (const r of rows) { const k = IMBUE_RULES[r.id].key, was = best.get(k); if (!was || !r.asks) best.set(k, r); }
  return rows.filter((r) => r.own || r.saved || best.get(IMBUE_RULES[r.id].key) === r);
}
const fold = (s) => String(s).toLowerCase();
/** The imbuements shown, in order: [{ id, effect, own }]. */
function listOf(ctx, sc) {
  const q = fold(sc.query).trim();
  /* (one no bench makes any more stands here only while the account has some of it) */
  const rows = Object.keys(IMBUE_RULES).map((id) => { const has = ownedOf(ctx, id); return { id, slot: imbueSlotOf(id), effect: effectWords(ctx, id), own: has.total, saved: has.hours, asks: asksOf(ctx, id) }; }).filter((r) => imbueMade(r.id) || r.own || r.saved);
  const by = (a, b) => nameOfIt(a.id).localeCompare(nameOfIt(b.id));
  const few = sc.imAll || sc.imOwned || q ? rows : worthALook(rows);
  return { all: rows, more: few.length < rows.length, list: few.filter((r) => (sc.imSlot === 'all' || r.slot === sc.imSlot) && (!sc.imOwned || r.own || r.saved) && (!q || fold(nameOfIt(r.id) + ' ' + r.effect + ' ' + effectGroup(r.id) + ' ' + slotLabel(r.slot)).includes(q))).sort(by) };
}
const cardHtml = (ctx, r, bySlot) => '<button type="button" class="ah-im' + (r.own || r.saved ? '' : ' is-none') + '" data-hs-act="ah-im" data-im="' + esc(r.id) + '" aria-pressed="false"><span class="ik-sock v0">' + itemIconHtml(ctx.glyphs, imbueItemOf(r.id))
  + (r.own > 1 ? '<span class="ik-q">' + esc(whole(r.own)) + '</span>' : '') + '</span><span class="ah-imw"><b>' + esc(nameOfIt(r.id)) + '</b><i>' + esc(r.effect) + '</i><u>'
  + [bySlot ? '' : slotLabel(r.slot), r.own ? t('allheroes.imbue_owned', { n: whole(r.own) }) : '', r.saved ? t('bag.imbue_saved', { left: hoursWords(r.saved) }) : '', r.asks].filter(Boolean).map((x) => '<span>' + esc(x) + '</span>').join('') + '</u></span></button>';

export function patchImbues(el, ctx, sc) {
  const { all, list, more } = listOf(ctx, sc), n = (slot) => all.filter((r) => r.slot === slot).length;
  markup(el.querySelector('.ah-imslots'), IK.tabs(IK.tab(t('allheroes.all_slots'), { on: sc.imSlot === 'all', n: whole(all.length), act: 'ah-im-slot', attrs: { 'data-slot': 'all' } })
    + SLOTS.map((k) => IK.tab(slotLabel(k), { on: sc.imSlot === k, n: whole(n(k)), act: 'ah-im-slot', attrs: { 'data-slot': k } })).join('')));
  const own = el.querySelector('[data-hs-act="ah-im-owned"]');
  attr(own, 'aria-pressed', String(sc.imOwned));
  cls(own, 'is-sel', sc.imOwned);
  text(el.querySelector('.ah-imn'), more && sc.imSlot === 'all' ? '' : list.length === all.length ? t('allheroes.imbue_count', { count: all.length, owned: whole(all.filter((r) => r.own || r.saved).length) }) : t('allheroes.imbue_found', { count: whole(list.length) }));
  const groups = sc.imSort === 'name' ? [['', list]] : sc.imSort === 'effect' ? [...new Set(KINDS.map((k) => effectGroup(Object.keys(IMBUE_RULES).find((id) => IMBUE_RULES[id].kind === k))))].map((g) => [g, list.filter((r) => effectGroup(r.id) === g)])
    : SLOTS.map((k) => [slotLabel(k), list.filter((r) => r.slot === k)]);
  markup(el.querySelector('.ah-iml'), list.length ? groups.filter(([, l]) => l.length).map(([g, l]) => (g ? IK.sec(g) : '') + '<div class="ah-img">' + l.map((r) => cardHtml(ctx, r, sc.imSort === 'slot')).join('') + '</div>').join('') + (more ? IK.btn(t('bar.show_all', { n: whole(all.length) }), { act: 'ah-im-all', link: true }) : '')
    : '<p class="ah-none">' + esc(t('allheroes.no_match')) + '</p>');
  for (const b of el.querySelectorAll('.ah-im')) { const is = b.getAttribute('data-im') === sc.imPick; cls(b, 'is-on', is); attr(b, 'aria-pressed', String(is)); }
}

/* ── one hero's press ── */
/** Why hero `cs` can't put imbuement `id` on now, in words, or ''. */
export function imbueOff(ctx, cs, id) {
  const s = imbueSectionOf(cs), slot = imbueSlotOf(id), own = ownedOf(ctx, id), band = imbueBandOf(id), lv = levelOf(cs), fee = s ? s.fees[id] : undefined;
  if (lv && imbuePct(id, band, lv.level) === null) return imbueEffect(id, band, lv.level);
  if (!own.total && !own.hours) return t('allheroes.imbue_not_owned');
  if (!(equipmentOf(cs) || {})[slot]) return t('allheroes.imbue_equip');
  if (isOut(cs)) return t('details.why_town');
  if (!s || s.wearable[id] !== true || fee === undefined) return t('allheroes.imbue_not_owned');
  if (purseShort(cs, fee)) return needGoldWords(fee);
  const mine = own.stored || own.hours || own.bags.some((x) => x.cs === cs), from = own.bags.find((x) => !isOut(x.cs));
  if (!mine && !from) return busyWords(own.bags[0].cs, t('details.why_hunting', { hero: heroName(own.bags[0].cs) }), 'details.why_hero_training', { hero: heroName(own.bags[0].cs) });
  return mine || hasRoom(cs, imbueItemOf(id)) ? '' : t('allheroes.why_full');
}
/** Its button. One that takes another's place asks nothing: the hours left on the old one are kept (2755-imbue-nine.sql); the same one again adds its hours. */
function pressHtml(ctx, sc, cs, id, long) {
  const s = imbueSectionOf(cs), slot = imbueSlotOf(id), off = imbueOff(ctx, cs, id), on = s && s.worn[slot], had = !!on && on.id !== id, fee = s ? s.fees[id] : null;
  const label = long && fee > 0 ? t(had ? 'allheroes.imbue_again' : 'allheroes.imbue_do', { gold: gold(fee) }) : t(had ? 'allheroes.replace_short' : 'allheroes.imbue_short');
  return IK.btn(label, { act: 'ah-imbue', off: sc.pending || !!off, attrs: { 'data-slot': cs.slot, 'data-im': id, 'data-off-why': off || null, title: off || null } });
}
const leftWords = (w) => t('allheroes.imbue_left', { left: shortTime(w.msLeft) });

export function imbueNow(ctx, sc, cs, id, repaint) {
  const s = imbueSectionOf(cs), slot = imbueSlotOf(id);
  if (sc.pending || imbueOff(ctx, cs, id)) return;
  sc.ask = null; sc.undo = null;
  const own = ownedOf(ctx, id), item = imbueItemOf(id), from = own.stored || own.hours || own.bags.some((x) => x.cs === cs) ? null : own.bags.find((x) => !isOut(x.cs)).cs, fee = s.fees[id];
  runIntent(sc, repaint, async () => {
    const a = from ? await giveItem(ctx.account, from, item, 1, cs) : { ok: true };
    return a.ok ? applyImbue(ctx.account, cs, id, slot, fee) : a;
  }, t('allheroes.moving'), () => t('allheroes.imbued', { name: nameOfIt(id), hero: heroName(cs) }), cs);
}

/* ── one imbuement, hero by hero ── */
export function imbueRows(ctx, sc, id) {
  const slot = imbueSlotOf(id), band = imbueBandOf(id);
  return heroesOf(ctx).map((cs) => {
    const lv = levelOf(cs), s = imbueSectionOf(cs), had = s && s.worn[slot], worn = (equipmentOf(cs) || {})[slot], fee = s ? s.fees[id] : null, does = lv ? imbueEffect(id, band, lv.level) : '', why = sc.pending ? '' : imbueOff(ctx, cs, id), off = why === does ? '' : why;
    return '<li class="ah-cr">' + (worn ? '<span class="ik-sock is-eq">' + itemIconHtml(ctx.glyphs, worn) + '</span>' : emptySlotHtml(slot)) + '<div class="ah-crw"><p class="ah-w">' + esc(heroName(cs)) + '</p><p class="ah-d"><b>'
      + esc(does) + '</b><u>' + esc(had ? had.name + ', ' + leftWords(had) : slotLabel(slot) + ': ' + t('allheroes.imbue_none')) + '</u>'
      + (off ? '<u class="is-off">' + esc(off) + '</u>' : fee > 0 ? '<u>' + esc(t('allheroes.imbue_cost') + ': ' + gold(fee)) + '</u>' : '') + '</p></div>' + pressHtml(ctx, sc, cs, id, false) + '</li>';
  }).join('');
}
export function imbueAside(ctx, sc, id) {
  const own = ownedOf(ctx, id), slot = imbueSlotOf(id), where = own.bags.map((x) => t('allheroes.imbue_where', { n: whole(x.n), place: t('allheroes.carry_bag', { hero: heroName(x.cs) }) })).concat(own.stored ? [t('allheroes.imbue_where', { n: whole(own.stored), place: t('allheroes.storage') })] : []);
  return '<header class="ah-it"><span class="ik-sock">' + itemIconHtml(ctx.glyphs, imbueItemOf(id)) + '</span><div><h3>' + esc(nameOfIt(id)) + '</h3><p>' + esc(t('allheroes.imbue_kind', { slot: slotLabel(slot), hours: whole(imbueHours()) })) + '</p></div></header>'
    + '<p class="ah-fx">' + esc(effectWords(ctx, id)) + '</p><p class="ah-where">' + esc(where.concat(own.hours ? [t('bag.imbue_saved', { left: hoursWords(own.hours) })] : []).join(', ') || t('allheroes.imbue_not_owned')) + '</p>'
    + IK.sec(t('allheroes.imbue_on')) + '<ul class="ah-crs">' + imbueRows(ctx, sc, id) + '</ul>';
}

/** Under what a hero wears in a slot an imbuement sits on: what it holds, and the owned ones that fit. '' for any other slot. */
export function fitsHtml(ctx, sc, x) {
  if (x.kind !== 'w' || !SLOTS.includes(x.slot) || !imbueSectionOf(x.cs)) return '';
  const had = imbueSectionOf(x.cs).worn[x.slot], lv = levelOf(x.cs), list = Object.keys(IMBUE_RULES).filter((id) => { const has = ownedOf(ctx, id); return imbueSlotOf(id) === x.slot && (has.total || has.hours); });
  return IK.sec(t('allheroes.imbue_now')) + IK.row(had ? had.name : t('allheroes.imbue_none'), had ? leftWords(had) : '') + IK.sec(t('allheroes.imbue_fits'))
    + (list.length ? '<ul class="ah-crs">' + list.map((id) => '<li class="ah-cr"><span class="ik-sock">' + itemIconHtml(ctx.glyphs, imbueItemOf(id)) + '</span><div class="ah-crw"><p class="ah-w">' + esc(nameOfIt(id)) + '</p><p class="ah-d"><b>'
      + esc(lv ? imbueEffect(id, imbueBandOf(id), lv.level) : '') + '</b></p></div>' + pressHtml(ctx, sc, x.cs, id, true) + '</li>').join('') + '</ul>' : '<p class="ah-hint">' + esc(t('allheroes.imbue_none_owned')) + '</p>');
}
export const SORTS_IM = Object.freeze(['slot', 'effect', 'name']);
