// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-summary-iron.js — THE HUNT REPORT UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js; UI overhaul lane 3).
//
// The end card (./hunt-summary.js) keeps every row, press and rule it has; under the switch this module adds what the prototype draws
// (docs/design/ui-overhaul/P/screens/p-report.js, p-return.js) and today's card lacks:
//   THE MOMENT   a parchment record at the card's top: the best find in a large socket (a Rare first, else a find a hero of the account
//                has a use for; never junk) and each hero whose Level rose, a brass medallion with the new Level. Reward drawn as a
//                moment, not a table row (design review P0 "reward moments are table rows").
//   THE RESULT   the three figures in genre words with their unit, their owner and their period (independent review B6: "every value
//                names owner, period and unit"): Experience in XP with XP/h, Gold Kept with its coins and supplies as two rows, Kills with
//                the Duration; a head over them names whose they are.
// With the switch off nothing here runs and the card is today's. Display only: every number is the stored summary's (the server's).
// ════════════════════════════════════════════════════════════════════════
import { text, cls, prop, attr, element, rows } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { uiIron } from '../../render/ui-skin.js';
import { itemName, itemIconHtml } from '../widgets/bits.js';
import { pieceName, traitRules, standingWord } from '../piece-words.js';
import { standingOf } from '../item-standing.js';
import { goldKeptOf } from '../../hunt-view/summary-model.js';
import { spanWords } from '../after-hunt.js';
import { withNeed } from '../gear-gate.js';

export const ironOn = (ctx) => !!ctx && uiIron(ctx.doc);

/* the socket's rarity ring (windows.css .m-socket.r-*) for a find's standing */
const RING = Object.freeze({ rare: 'r-rare', very_rare: 'r-legendary', signature: 'r-unique' });
const ringOf = (item) => RING[standingOf(item)] || 'r-uncommon';

/**
 * THE FIGURES IN THE GENRE'S WORDS (pure): the same three the card leads with (./hunt-summary.js resultOf), each with its unit, Gold Kept's
 * coins and supplies as two parts (the block stacks them, ../result-block.js subParts) and the time as Duration. `r` is resultOf(cur).
 */
export function ironResultOf(r, cur) {
  const kept = goldKeptOf(cur);
  const figs = r.figs.filter(Boolean).map((f) => {
    if (f.key === 'xp') return { key: 'xp', label: t('summary.ir_fig_xp'), value: t('summary.ir_xp', { amount: f.value }),
      sub: Number.isFinite(cur.xpH) && cur.xpH > 0 ? t('summary.ir_xp_h', { amount: whole(cur.xpH) }) : '' };
    if (f.key === 'gold') return { key: 'gold', label: kept ? t('summary.ir_fig_gold') : f.label, value: f.value,
      sub: kept ? [t('summary.ir_coins', { gold: gold(kept.coins) }), kept.spent > 0 ? t('summary.ir_supplies', { gold: gold(kept.spent) }) : ''].filter(Boolean).join(', ') : '' };
    if (f.key === 'kills') return { key: 'kills', label: f.label, value: f.value, sub: '' };
    return f;
  });
  return Object.assign({}, r, { level: null, ups: r.ups, figs });
}

/** The best find for the moment (pure): the first Rare, else the first find whose row names a hero it is for; null for none. */
export function bestFindOf(rares, loot) {
  if (rares && rares.length) return { item: rares[0].p, name: pieceName(rares[0].p), kick: standingWord(rares[0].p), who: rares[0].by || '',
    what: traitRules(rares[0].p).map((x) => x.text).filter(Boolean)[0] || '' };
  /* a party's rows carry their finder apart (loot-for.js topLoot `by`, `what`): the finder goes on the labelled row, never in the use */
  const use = (loot || []).find((x) => (x.by ? x.what : x.use));
  return use ? { item: use.it, name: itemName(use.it), kick: '', who: use.by || '', what: use.by ? use.what : use.use } : null;
}

/** Each hero whose Level rose this hunt, from the party rows or the card itself (pure). */
export function levelUpsOf(crew, cur, name) {
  const list = crew && crew.length ? crew.map((r) => ({ name: r.name, from: r.lvFrom, to: r.lvTo }))
    : [{ name, from: cur.lvFrom, to: cur.lvTo }];
  return list.filter((x) => Number.isSafeInteger(x.from) && Number.isSafeInteger(x.to) && x.to > x.from);
}

const MOMENT = '<section class="ir-moment m-parchment" hidden><i class="m-clip tl"></i><i class="m-clip tr"></i><i class="m-clip bl"></i><i class="m-clip br"></i>'
  + '<div class="ir-find" hidden><span class="m-socket ir-sock"></span><div class="ir-find-t"><span class="ir-kick"></span><b class="ir-find-name"></b>'
  + '<span class="ir-find-what"></span><span class="ir-find-who"><span class="ir-who-k"></span><b></b></span></div></div>'
  + '<div class="ir-lvs" hidden><span class="ir-kick ir-lvs-k"></span><ul class="ir-lvs-l"></ul></div></section>';

/** The moment, the result's head and the headings, painted under the switch; with it off, whatever this added is hidden.
 * @param {Element} root @param {any} ctx
 * @param {{ cur: any, name?: string, crew?: any, rares?: any, loot?: any }} v */
export function patchIronReport(root, ctx, { cur, name, crew, rares, loot }) {
  const on = ironOn(ctx) && !!cur && !cur.train && !cur.live;
  /* HUNT HISTORY above the foot (critic iron-play P1-6: it sat under the foot, out of the card): moved into the card once, before its foot */
  const card = ironOn(ctx) ? root.querySelector('.hsum-card') : null;
  if (card) for (const el of [root.querySelector('.hsum-h-past'), root.querySelector('.hsum-past')]) if (el && el.parentNode !== card) card.insertBefore(el, card.querySelector('.hsum-foot'));
  let m = root.querySelector('.ir-moment');
  if (!m && on) { m = element(ctx.doc, MOMENT); root.querySelector('.hsum-head').after(m); }
  if (m) prop(m, 'hidden', !on);
  let head = root.querySelector('.ir-res-head');
  if (!head && ironOn(ctx)) { head = element(ctx.doc, '<h4 class="hw-ledger-head is-on ir-res-head"><span></span><small></small></h4>'); root.querySelector('.hres').before(head); }
  if (head) prop(head, 'hidden', !ironOn(ctx) || !cur || !!cur.train);
  if (!on) return;
  /* the result's owner and period: the hero on screen, the hunt's length */
  text(head.querySelector('span'), t('summary.ir_result'));
  text(head.querySelector('small'), [name, Number.isFinite(cur.ms) && cur.ms > 0 ? spanWords(cur.ms) : ''].filter(Boolean).join('  ·  '));
  const best = bestFindOf(rares, loot), find = m.querySelector('.ir-find');
  prop(find, 'hidden', !best);
  if (best) {
    const sock = find.querySelector('.ir-sock'), key = typeof best.item === 'string' ? best.item : best.item.id;
    if (sock.getAttribute('data-ico') !== key) { attr(sock, 'data-ico', key); sock.innerHTML = itemIconHtml(ctx.glyphs, best.item); sock.className = 'm-socket ir-sock ' + ringOf(best.item); }
    text(find.querySelector('.ir-kick'), [t(best.kick ? 'hunting.rare_drop' : 'hunting.top_loot'), best.kick].filter(Boolean).join('  ·  '));
    /* a loot find says what it asks of the hero on screen while short (QA pass 13 QX-NEED), as the card's own loot rows do */
    text(find.querySelector('.ir-find-name'), typeof best.item === 'string' ? withNeed(ctx.character, best.item, best.name) : best.name);
    text(find.querySelector('.ir-find-what'), best.what);
    /* the hero who found it, labelled (P1-6: a bare name under the find read as who it is for); in a party the viewed hero's own find too */
    whoRow(find.querySelector('.ir-find-who'), best.who || (crew && crew.length > 1 && best.kick ? name || '' : ''));
  }
  const ups = levelUpsOf(crew, cur, name), lvs = m.querySelector('.ir-lvs');
  prop(lvs, 'hidden', !ups.length);
  text(lvs.querySelector('.ir-lvs-k'), t('summary.ir_level_up'));
  rows(lvs.querySelector('.ir-lvs-l'), ups, {
    key: (x) => x.name,
    build: () => element(ctx.doc, '<li class="ir-lv"><span class="m-medallion"></span><span><b></b><small></small></span></li>'),
    patch: (li, x) => { text(li.querySelector('.m-medallion'), String(x.to)); text(li.querySelector('b'), x.name); text(li.querySelector('small'), t('summary.ir_level', { from: x.from, to: x.to })); },
  });
  cls(m, 'is-both', !!best && ups.length > 0);
  prop(m, 'hidden', !best && !ups.length);
}

/** The finder's row on the moment: "Found By" and the hero's name, or nothing. */
export function whoRow(el, who) {
  prop(el, 'hidden', !who);
  text(el.querySelector('.ir-who-k'), who ? t('summary.ir_found_by') : '');
  text(el.querySelector('b'), who || '');
}

/** The window's name under the switch ("Hunt Report"); null keeps the row's. */
export const ironReportTitle = (ctx) => (ironOn(ctx) ? t('summary.ir_title') : null);
