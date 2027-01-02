// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/loot-finds.js — THE LOOT FEED: THE HUNT'S FINDS AND ONE TOTAL (Tyler 2027-01-01, "Finds only"). It listed the viewed hero's
// stacks with whole-hunt counts and moved a stack to the foot each time it grew, so "Bones ×77" stood where a find was. Now the whole party's
// Seals, upgrades for the account's heroes and caches stand best first, each in a place of its own with the hero it is for, and everything
// else is one line, Other Loot (src/session/find-worth.js says which is which).
// Counts are the server's own (the analyzer's party view), held until the item falls (src/session/find-hold.js). Display only.
// ════════════════════════════════════════════════════════════════════════
import { huntOf } from '../../session/hunt-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { piecesOf } from '../../session/piece-sections.js';
import { worthOf } from '../../session/find-worth.js';
import { cacheGroundOf } from '../../data/ground-caches.js';
import { rows, text, attr, element } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { heroFor } from '../find-judge.js';
import { pieceName, standingWord } from '../piece-words.js';
import { itemIconHtml, itemName } from './bits.js';

/* a Seal's rarity, its art's name; the best first */
const SEALS = Object.freeze([['signature', 'unique'], ['very_rare', 'epic'], ['rare', 'rare']]);
const ORDER = Object.freeze({ up: 3, named: 4, cache: 5 });
/** The lines the list holds, Other Loot's with them. */
export const FIND_LINES = 6;

/** The hunt's Seals: { key, seal | item, rar, n, kind, at, name, who }. A closed one is told by its rarity, with the others of it, and for
    nobody: what it is, and so who it is for, is not known yet; an opened one by
    its name and the hero it is an upgrade for, else the one who found it. */
/** @returns {any[]} */
function sealLines(ctx) {
  const sec = piecesOf(ctx.character), finder = new Map(ctx.peers().map((o) => [(huntOf(o) || {}).sessionId, o]));
  const pieces = sec ? sec.pieces.concat(sec.sealed).filter((p) => p.session && finder.has(p.session)) : [], by = (p) => nameOf(finder.get(p.session)) || '';
  return SEALS.flatMap(([rarity, art], at) => {
    const mine = pieces.filter((p) => p.rarity === rarity), shut = mine.filter((p) => p.unopened);
    const closed = shut.length ? [{ key: 'seal:' + rarity, seal: art, rar: art, n: shut.length, kind: 'seal', at, name: t('summary.rp_seal', { count: 1, n: '1', rarity: standingWord(shut[0]) }), who: '' }] : [];
    return closed.concat(mine.filter((p) => !p.unopened).map((p) => {
      const up = heroFor(ctx, p.id);
      return { key: p.id, item: p, rar: art, n: 1, kind: 'seal', at: at + (up ? 0 : 0.5), name: pieceName(p), who: up ? nameOf(up) || '' : by(p) };
    }));
  });
}

/** The hunt's finds, best first, and what the rest comes to: { finds, rest: { n, value } }. `loot`: [{ item, count, value }], the party's. */
export function readFinds(ctx, loot) {
  const finds = sealLines(ctx), rest = { n: 0, value: 0 };
  for (const l of loot) {
    const w = worthOf(l.item), n = !w ? 0 : w.kind === 'up' ? 1 : l.count, spare = l.count - n;   // one of an upgrade is worn: the same piece again is other loot
    if (w) finds.push({ key: l.item, item: l.item, n, kind: w.kind, at: ORDER[w.kind], name: cacheGroundOf(l.item) ? t('hud.loot_cache') : itemName(l.item), who: w.hero ? w.hero.name : '' });
    rest.n += spare;
    rest.value += Math.round(((l.value || 0) * spare) / l.count);
  }
  return { finds: finds.sort((a, b) => a.at - b.at), rest };
}

/** The list's lines: the finds, then Other Loot. Before the first item the gold stands alone: a first kill that paid is no "No Loot Yet" (H73). */
export function findLines(ctx, loot, coins) {
  /** @type {any[]} */ const none = [];
  const { finds, rest } = readFinds(ctx, loot), list = none.concat(finds.slice(0, FIND_LINES - 1).map((r) => ({ ...r, end: r.who, many: r.n > 1 ? '×' + whole(r.n) : '' })));
  if (rest.n) list.push({ key: 'rest', kind: 'rest', name: t('hud.loot_other'), many: '×' + whole(rest.n), end: gold(rest.value), n: 1 });
  return list.length || !(coins > 0) ? list : [{ key: 'gold', coin: true, kind: 'rest', name: t('hud.purse'), end: gold(coins), n: 1 }];
}

/** Paint the feed's list `ol`. */
export function patchFinds(ctx, ol, loot, coins) {
  rows(ol, findLines(ctx, loot, coins), {
    key: (r) => r.key,
    build: (r) => element(ctx.doc, '<li class="hi-feed-i">' + (r.seal ? '<i class="lf-seal is-' + r.seal + '"></i>' : r.item ? itemIconHtml(ctx.glyphs, r.item) : r.coin ? '<i class="hi-feed-coin"></i>' : '<i></i>') + '<span><i class="hi-feed-n"></i> <small></small></span><b></b></li>'),
    patch: (li, r) => {
      const was = Number(li.getAttribute('data-n'));
      attr(li, 'data-kind', r.kind); attr(li, 'data-seal', r.rar || null);
      if (was && r.n > was) { li.classList.remove('is-new'); void /** @type {HTMLElement} */ (li).offsetWidth; li.classList.add('is-new'); }
      attr(li, 'data-n', String(r.n)); attr(li, 'title', r.kind === 'up' && r.who ? t('summary.for_upgrade', { name: r.who }) : r.name);
      text(li.querySelector('.hi-feed-n'), r.name); text(li.querySelector('small'), r.many || ''); text(li.querySelector('b'), r.end || '');
    },
  });
}
