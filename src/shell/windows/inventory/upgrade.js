// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/upgrade.js — UPGRADE A SIGNATURE WEAPON (Tyler, 2026-12-24; core/signature-upgrade.js, 2833-signature-upgrade.sql).
//
// Carry over's page (carry.js) on a Signature weapon: the weapon used up, Destroyed -> the Signature as it will be; its item Level, stats and
// required Level before and after; the weapons that may go in, from the bag or Storage; the price, and the press. The first press asks (the
// weapon is destroyed: armed-ask.js), the second sends ONE hr_signature_upgrade at the price shown, which the server refuses unless it is its own.
// The rule and the price are core/signature-upgrade.js, the twin of the server's.
//   upgradeRows(cs, p)                        what this hero can put into `p`: [{ base, il, fee, bag, state }], those it can pay for first · Pure
//   upgradeStats(p, base)                     [{ label, was, now, tone }]: item Level, stats, required Level, special effect · Pure
//   upgradeOffWhy(cs, row)                    why the press is off, or '' · Pure
//   patchUpgrade(page, st, ctx, o, p)         draws the page
//   pressUpgrade(st, p, el, repaint, send)    its press
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/carry.js';
import '../../../data/text/late/details.js';
import { text, cls, attr, prop, markup } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { itemIconHtml, itemName, glyphSvg } from '../../widgets/bits.js';
import { purseShort, runIntent } from '../../intent-words.js';
import { armAsk, askStands, dropAsk } from '../../armed-ask.js';
import { bagOf, bankOf, goldOf, rulesOf } from '../../../session/item-sections.js';
import { upgradeSignature } from '../../../session/piece-intents.js';
import { upgradesAmong } from '../../../core/signature-upgrade.js';
import { roleWeaponOf } from '../../../data/hunt-roles.js';
import { WEAPON_WORDS } from '../../../data/hunt-hud.js';
import { ITEMS } from '../../../data/items.js';
import { pieceName, pieceLevel } from '../../piece-words.js';
import { rowNeed } from '../../gear-gate.js';
import { statsOf, statName, statText } from './item-facts.js';
import { cardHtml, factHtml, handTo, levelWords } from './carry-bits.js';

export function upgradeRows(cs, p) {
  const bag = new Set((bagOf(cs) || []).map((r) => r.id)), ids = [...bag, ...(bankOf(cs) || []).map((r) => r.id)];
  const rules = rulesOf(cs), shut = (id) => !!rules && rules.locked.has(id);   // the server refuses a locked weapon, and a locked Signature ('sig'): the row stands, its press off
  return upgradesAmong(p, ids).map((x) => ({ ...x, bag: bag.has(x.base), state: p.locked ? 'sig' : shut(x.base) ? 'locked' : purseShort(cs, x.fee) ? 'gold' : '' }))
    .sort((a, b) => Number(!!a.state) - Number(!!b.state) || b.il - a.il);
}

/** The Signature once `base` has gone in. */
const after = (p, base, il) => Object.assign({}, p, { base, il });

export function upgradeStats(p, base) {
  const was = statsOf(p.base, p), now = statsOf(base, p), from = ITEMS[p.base], to = ITEMS[base], out = [];
  const add = (label, a, b, d) => out.push({ label, was: a, now: b, tone: d > 0 ? 'gain' : d < 0 ? 'loss' : '' });
  add(t('item.item_level'), whole(pieceLevel(p) || 1), whole(pieceLevel(after(p, base, to.iL))), 1);
  for (const k of new Set([...now.keys(), ...was.keys()])) { const a = was.get(k) || 0, b = now.get(k) || 0; if (a !== b) add(statName(k), a ? statText(k, a) : '0', b ? statText(k, b) : '0', b - a); }
  if ((from.reqLv || 1) !== (to.reqLv || 1)) add(t('details.need_level'), whole(from.reqLv || 1), whole(to.reqLv || 1), 0);
  return out.concat({ label: t('carry.sig_effect'), was: '', now: t('carry.sig_same'), tone: '' });
}

/** What stands in a weapon's way, as its row says it. */
export const upgradeStateWords = (x) => (x.state === 'locked' ? t('details.why_locked') : x.state === 'gold' ? t('carry.row_gold') : '');

/** What the press did, with the item Level the item windows show. Pure. */
export const upgradedWords = (p, row) => t('carry.sig_done', { name: pieceName(p), level: whole(pieceLevel(after(p, row.base, row.il))) });

export const upgradeOffWhy = (cs, row) => (row.state === 'locked' || row.state === 'sig' ? t('bag.locked_first') : purseShort(cs, row.fee) ? t('carry.short_gold', { gold: gold(row.fee - (goldOf(cs) || 0)) }) : '');

const askKey = (p, base) => 'upgrade:' + p.id + ':' + base;
const rowText = (r) => (r.was ? esc(r.was) + ' <i aria-hidden="true">→</i> ' : '') + '<b' + (r.tone ? ' class="is-' + r.tone + '"' : '') + '>' + esc(r.now) + '</b>';
const statsHtml = (p, base) => '<dl class="hw-co-stats">' + upgradeStats(p, base).map((r) => '<div class="mf-fact"><dt>' + esc(r.label) + '</dt><dd>' + rowText(r) + '</dd></div>').join('') + '</dl>';

function stageHtml(ctx, st, p, row, done) {
  const signature = (x, need) => cardHtml('is-new', itemIconHtml(ctx.glyphs, x), pieceName(x), levelWords(pieceLevel(x)), '', need);
  if (done) return signature(p, '');
  if (!row) {
    return cardHtml('is-none', glyphSvg(ctx.glyphs, 'uiChest'), '', '', '') + '<span class="hw-co-arrow" aria-hidden="true"></span>' + signature(p, '')
      + '<p class="hw-co-rule hw-co-help">' + esc(t('carry.sig_none_help', { kind: WEAPON_WORDS[roleWeaponOf(ITEMS[p.base])] || '', level: whole(p.il) })) + '</p>';
  }
  return cardHtml('is-old', itemIconHtml(ctx.glyphs, row.base), itemName(row.base), levelWords(row.il) + ' · ' + t(row.bag ? 'carry.from_bag' : 'carry.from_storage'), t('carry.old'))
    + '<span class="hw-co-arrow" aria-hidden="true"></span>' + signature(after(p, row.base, row.il), rowNeed(st.cs, row.base)) + statsHtml(p, row.base);
}

const rowHtml = (ctx, x, on) => '<li class="hw-fit" role="radio" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-hs-act="carry-pick" data-base="' + esc(x.base) + '" aria-label="'
  + esc([itemName(x.base), levelWords(x.il), upgradeStateWords(x)].filter(Boolean).join(', ')) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, x.base) + '</span><span class="hw-fit-name"><b>'
  + esc(itemName(x.base)) + '</b><small class="hw-fit-delta">' + esc(levelWords(x.il)) + '</small><small class="hw-fit-need">' + esc(upgradeStateWords(x)) + '</small></span></li>';

export function patchUpgrade(page, st, ctx, o, p) {
  const sc = st.sc, done = sc.carryDone && sc.carryDone.id === p.id ? sc.carryDone : null, list = done ? [] : upgradeRows(st.cs, p);
  const row = list.find((x) => x.base === sc.carryTo) || list[0] || null, empty = !done && !row;
  sc.carryTo = row ? row.base : null;
  text(page.querySelector('.hw-co-lead > span'), done ? done.said : empty ? t('carry.sig_none') : '');
  prop(page.querySelector('.hw-co-lead'), 'hidden', !done && !empty);
  prop(page.querySelector('.hw-co-lead > .hs-goto'), 'hidden', true);   // the Book's page is Carry over's
  const stage = page.querySelector('.hw-co-stage');
  cls(stage, 'is-done', !!done);
  markup(stage, stageHtml(ctx, st, p, row, done));
  const ul = page.querySelector('.hw-co-list'), many = list.length > 1;
  prop(ul, 'hidden', !many);
  prop(page.querySelector('.hw-co-h'), 'hidden', !many);
  text(page.querySelector('.hw-co-h'), t('carry.sig_onto'));
  const held = ul.contains(page.ownerDocument.activeElement);
  markup(ul, many ? list.map((x) => rowHtml(ctx, x, x === row)).join('') : '');
  if (held && !sc.carryHand) sc.carryHand = 'back';
  prop(page.querySelector('.hw-co-cant'), 'hidden', true);
  const need = done && o.needOf ? o.needOf(p.base) : null, short = !!(need && need.short);
  const off = o.locked ? o.lockWhy : done ? (short ? need.text : '') : row ? upgradeOffWhy(st.cs, row) : '';
  const asking = !done && !!row && !off && askStands(sc, askKey(p, row.base)), said = sc.msgAt === 'carry' && sc.msg ? sc.msg : '';
  const why = page.querySelector('.hw-co-foot > .hw-why');
  cls(why, 'is-ask', asking);
  text(why, done ? off : said || off);   // done: the line at the top has said it, so this one is only what keeps the new Level off this hero
  prop(page.querySelector('.hw-co-foot'), 'hidden', empty);
  markup(page.querySelector('.hw-co-costs'), row ? factHtml(t('carry.sig_cost'), gold(row.fee), t('carry.sig_have', { have: gold(goldOf(st.cs) || 0) }), !!row.state) : '');
  const b = page.querySelector('.hw-co-foot > button');
  attr(b, 'data-hs-act', done ? 'wear-piece' : 'carry-to');
  attr(b, 'data-piece', done ? p.id : null);
  text(b, done ? t('controls.equip') : asking ? t('controls.sure') : row ? t('carry.sig_pay', { gold: gold(row.fee) }) : t('bag.sig_upgrade'));
  prop(b, 'hidden', short);
  prop(b, 'disabled', sc.pending || !!off || (!done && !row));
  attr(b, 'data-off-why', off || null);
  handTo(page, sc, { waits: sc.pending });
}

export function pressUpgrade(st, p, el, repaint) {
  const sc = st.sc, row = upgradeRows(st.cs, p).find((x) => x.base === sc.carryTo);
  if (sc.pending || !row || row.state || el.disabled) return true;
  if (!askStands(sc, askKey(p, row.base))) {
    armAsk(sc, askKey(p, row.base), t('carry.ask', { name: itemName(row.base) }), 'carry');
    repaint();
    return true;
  }
  dropAsk(sc);
  const said = upgradedWords(p, row);
  Object.assign(sc, { menu: null, msgAt: 'carry' });
  runIntent(sc, repaint, () => upgradeSignature(st.account, st.cs, p, row), t('bag.sig_upgrading'), () => { Object.assign(sc, { carryDone: { id: p.id, was: p.traits, said }, carryHand: 'press' }); return said; }, st.cs);
  return true;
}
