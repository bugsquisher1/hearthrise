// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/loot-finds.js — THE LOOT FEED AS FINDS AND ONE TOTAL (for review: src/session/find-worth.js, ?loot=). Today's feed lists the
// viewed hero's stacks with whole-hunt counts and moves a stack to the foot each time it grows, so "Bones ×77" stands where a find was. Here:
//   finds    the whole party's Seals, upgrades for the account's heroes, caches, best first, each in a place of its own; the rest is Other Loot
//   sorted   six fixed rows, each a kind and its count
//   chest    one plate: how many finds wait; its press opens the Hunt Report
// Counts are the server's own (the analyzer's party view), held until the item falls as the old feed's are (find-hold.js). Display only.
// ════════════════════════════════════════════════════════════════════════
import { huntOf } from '../../session/hunt-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { piecesOf } from '../../session/piece-sections.js';
import { isGearLoot, judgeWith, worthOf } from '../../session/find-worth.js';
import { cacheGroundOf } from '../../data/ground-caches.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { standingWord } from '../piece-words.js';
import { gearRead } from '../gear-use.js';
import { itemIconHtml, itemName } from './bits.js';

const SEALS = Object.freeze([['signature', 'unique'], ['very_rare', 'epic'], ['rare', 'rare']]);
const ORDER = Object.freeze({ up: 3, named: 4, cache: 5 });
const MOST = 6;

const SEEN = new WeakMap();   // CharacterSession -> { session, ups: item -> hero }: an upgrade put on stays one this hunt found

/** The hunt's finds, best first, and the sums of the rest: { finds: [{ key, item, seal, n, kind, who }], gear, parts, value }. Pure but for SEEN. */
export function readFinds(ctx, loot) {
  const cs = ctx.character, h = huntOf(cs), read = gearRead(ctx);
  const session = h ? h.sessionId : null, mem = SEEN.get(cs)?.session === session ? SEEN.get(cs) : { session, ups: new Map() };
  SEEN.set(cs, mem);
  judgeWith((id) => { const o = read.heroes.find((x) => read.picks.get(x).has(id)) || read.who.get(id); if (o) mem.ups.set(id, { slot: o.slot, name: nameOf(o) || '' }); return mem.ups.get(id) || null; });
  const finds = [], out = { finds, gear: 0, parts: 0, value: 0, caches: 0, ups: 0, seals: 0 };
  const sids = new Map(ctx.peers().map((o) => [(huntOf(o) || {}).sessionId, o])), sec = piecesOf(cs), pieces = sec ? sec.pieces.concat(sec.sealed).filter((p) => p.session && sids.has(p.session)) : [];
  SEALS.forEach(([rarity, art], i) => {
    const l = pieces.filter((p) => p.rarity === rarity);
    if (!l.length) return;
    out.seals += l.length;
    finds.push({ key: 'seal:' + rarity, seal: art, n: l.length, kind: 'seal', at: i, name: t('summary.rp_seal', { count: 1, n: '1', rarity: standingWord(l[0]) }), who: [...new Set(l.map((p) => nameOf(sids.get(p.session)) || ''))].join(', ') });
  });
  for (const l of loot) {
    const w = worthOf(l.item);
    if (w) {
      /* one of an upgrade is worn: the same piece again is other loot */
      const spare = w.kind === 'up' ? l.count - 1 : 0;
      if (spare) { out.gear += spare; out.value += Math.round((l.value || 0) * spare / l.count); }
      out[w.kind === 'up' ? 'ups' : 'caches'] += l.count - spare;
      finds.push({ key: l.item, item: l.item, n: l.count - spare, kind: w.kind, at: ORDER[w.kind], name: cacheGroundOf(l.item) ? t('hud.loot_cache') : itemName(l.item), who: w.hero ? w.hero.name : '' });
      continue;
    }
    out[isGearLoot(l.item) ? 'gear' : 'parts'] += l.count;
    out.value += l.value || 0;
  }
  finds.sort((a, b) => a.at - b.at);
  return out;
}

const icon = (ctx, r) => (r.seal ? '<i class="lf-seal is-' + r.seal + '"></i>' : r.item ? itemIconHtml(ctx.glyphs, r.item) : r.coin ? '<i class="hi-feed-coin"></i>' : '<i></i>');

/** Paint the feed's loot list `ol` in the way `look`; `coins` the hunt's gold. */
export function patchFinds(ctx, ol, look, loot, coins) {
  const f = readFinds(ctx, loot);
  cls(ol, 'is-finds', true); cls(ol, 'is-sorted', look === 'sorted'); cls(ol, 'is-chest', look === 'chest');
  let list;
  if (look === 'sorted') {
    list = [['seals', f.seals, 'seal'], ['ups', f.ups, 'up'], ['caches', f.caches, ''], ['gear', f.gear, 'rest'], ['parts', f.parts, 'rest']]
      .map(([k, n, kind]) => ({ key: k, kind, name: t('hud.loot_' + k), n, end: whole(n), ...(k === 'seals' ? { seal: 'rare' } : k === 'caches' ? { item: (loot.find((l) => cacheGroundOf(l.item)) || { item: 'hearth_chest' }).item } : k === 'parts' ? { item: 'bones' } : k === 'gear' ? { item: 'steel_platebody' } : { arrow: true }) }))
      .concat({ key: 'gold', coin: true, kind: 'rest', name: t('hud.purse'), n: 1, end: gold(coins || 0) });
  } else if (look === 'chest') {
    const n = f.seals + f.ups;
    list = [{ key: 'chest', item: 'cache_hasks_ford', kind: n ? 'up' : 'rest', name: t('hud.loot_finds'), n, end: whole(n) }];
  } else {
    const over = f.finds.length > MOST - 1 ? f.finds.slice(0, MOST - 1) : f.finds;
    list = over.map((r) => ({ ...r, end: r.who, many: r.n > 1 ? '×' + whole(r.n) : '' }));
    if (f.gear + f.parts) list.push({ key: 'rest', kind: 'rest', name: t('hud.loot_other'), many: '×' + whole(f.gear + f.parts), end: gold(f.value), n: 1 });
  }
  rows(ol, list, {
    key: (r) => r.key,
    build: (r) => element(ctx.doc, '<li class="hi-feed-i">' + (r.arrow ? '<i class="lf-arrow"></i>' : icon(ctx, r)) + '<span><i class="hi-feed-n"></i> <small></small></span><b></b></li>'),
    patch: (li, r) => {
      const was = Number(li.getAttribute('data-n'));
      attr(li, 'data-kind', r.kind); attr(li, 'data-seal', r.seal && look !== 'sorted' ? r.seal : null); cls(li, 'is-none', r.n === 0); attr(li, 'data-hs-act', r.key === 'chest' ? 'summary' : null);
      if (was && r.n > was && r.kind !== 'rest') { li.classList.remove('is-new'); void li.offsetWidth; li.classList.add('is-new'); }
      attr(li, 'data-n', String(r.n)); attr(li, 'title', r.kind === 'up' && r.who ? t('summary.for_upgrade', { name: r.who }) : r.name);
      text(li.querySelector('.hi-feed-n'), r.name); text(li.querySelector('small'), r.many || ''); text(li.querySelector('b'), r.end || '');
    },
  });
  return list.length;
}
