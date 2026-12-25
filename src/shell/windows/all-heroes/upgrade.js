// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/upgrade.js — UPGRADE A SIGNATURE WEAPON ON THE ALL HEROES SCREEN, with a weapon of ANY hero in town, or of Storage.
//
// The rule, the price and the before and after are inventory/upgrade.js's. The press goes from the hero whose bag holds the weapon, since the server
// takes it from that hero's bag first and then from Storage; one in Storage stands once, under the first hero in town. The first press asks (the
// weapon is destroyed), the second sends the one hr_signature_upgrade.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/carry.js';
import '../../../data/text/late/allheroes.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { upgradeSignature } from '../../../session/piece-intents.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { pieceName } from '../../piece-words.js';
import { runIntent } from '../../intent-words.js';
import { outHunting } from '../../training-words.js';
import { pieceGem } from '../inventory/iron-item.js';
import { upgradedWords, upgradeOffWhy, upgradeRows, upgradeStateWords, upgradeStats } from '../inventory/upgrade.js';
import { heroesOf, heroName } from './state.js';

/** Every weapon Signature `p` can take: [{ cs, base, il, fee, bag, state, key }], those the purse can pay for first. */
export function weaponsOf(ctx, p) {
  const out = new Map();
  for (const cs of heroesOf(ctx).filter((c) => !outHunting(c))) {
    for (const r of upgradeRows(cs, p)) {
      const key = (r.bag ? cs.slot : 's') + ':' + r.base;
      if (!out.has(key) || (r.state === 'locked' && !r.bag)) out.set(key, { ...r, cs, key });   // one hero's lock keeps a weapon in Storage
    }
  }
  return [...out.values()].sort((a, b) => Number(!!a.state) - Number(!!b.state) || b.il - a.il);
}
const place = (x) => (x.bag ? t('allheroes.carry_bag', { hero: heroName(x.cs) }) : t('allheroes.carry_storage'));
const askKey = (p, x) => 'upgrade:' + p.id + ':' + x.key;
const sock = (ctx, p, x) => '<span class="ik-sock' + (p ? ' ' + pieceGem(p) : '') + '">' + itemIconHtml(ctx.glyphs, x) + '</span>';

export function upgradeAside(ctx, sc, x) {
  const p = x.piece, list = weaponsOf(ctx, p), on = list.find((r) => r.key === sc.carryTo) || list[0] || null;
  if (!on) return '<p class="ah-hint">' + esc(t('allheroes.carry_none')) + '</p>';
  const ask = sc.ask === askKey(p, on), off = upgradeOffWhy(on.cs, on);
  return '<header class="ah-co"><div>' + sock(ctx, null, on.base) + '<b>' + esc(itemName(on.base)) + '</b><u class="is-loss">' + esc(t('carry.old')) + '</u></div><i aria-hidden="true">→</i><div>'
    + sock(ctx, p, p) + '<b>' + esc(pieceName(p)) + '</b></div></header>'
    + upgradeStats(p, on.base).map((r) => IK.row(r.label, (r.was ? r.was + ' → ' : '') + r.now, { tone: r.tone })).join('') + IK.sec(t('carry.sig_onto'))
    + '<ul class="ah-crs">' + list.map((r) => '<li class="ah-cr is-pick' + (r === on ? ' is-on' : '') + (r.state ? ' is-off' : '') + '" data-hs-act="ah-carry-pick" data-key="' + esc(r.key) + '" role="button" tabindex="0" aria-pressed="' + (r === on) + '">'
      + sock(ctx, null, r.base) + '<div class="ah-crw"><p class="ah-w">' + esc(itemName(r.base)) + '</p><p class="ah-d"><u>' + esc([t('item.piece_item_level', { level: whole(r.il) }), place(r), upgradeStateWords(r)].filter(Boolean).join(', ')) + '</u></p></div></li>').join('') + '</ul>'
    + IK.row(t('carry.sig_cost'), gold(on.fee), { tone: on.state ? 'loss' : 'gold' }) + '<p class="ah-hint">' + esc(ask ? t('carry.ask', { name: itemName(on.base) }) : off) + '</p>'
    + '<div class="ah-col">' + IK.btn(ask ? t('controls.sure') : t('carry.sig_pay', { gold: gold(on.fee) }), { act: 'ah-carry-go', primary: true, off: sc.pending || !!off, attrs: { 'data-key': on.key, 'data-off-why': off || null } }) + '</div>';
}

export function upgradeNow(ctx, sc, x, key, repaint) {
  const p = x.piece, to = weaponsOf(ctx, p).find((r) => r.key === key);
  if (!to || sc.pending || to.state) return;
  if (sc.ask !== askKey(p, to)) { sc.ask = askKey(p, to); sc.msg = ''; repaint(); return; }
  sc.ask = null; sc.undo = null;
  runIntent(sc, repaint, async () => { const r = await upgradeSignature(ctx.account, to.cs, p, to); if (r.ok) sc.view = null; return r; }, t('bag.sig_upgrading'),
    () => upgradedWords(p, to), to.cs);
}
