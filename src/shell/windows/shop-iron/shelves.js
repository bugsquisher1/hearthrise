// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/shelves.js — THE GOODS ON THE SHELVES (?ui=iron): the Buy side's category tabs and drawn shelves.
//
// Every offer the server sends stands on a shelf with its price on a parchment tag: gear by the Level it is worn at (the banded armor by its
// weight, all three: the party buys here, not the viewed hero alone), then tools, then seeds. A ware is pressed whole, which picks it for the
// counter (./counter.js); a green arrow says some hero of the party would put it on, a padlock what the server still asks or the Level it needs.
// The shelves are built from the offers and the party alone; which ware is picked is a class set after, so a pick redraws no picture.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/stall.js';
import { IK } from '../../../render/iron-kit.js';
import { ITEMS } from '../../../data/items.js';
import { bandedArmorFrom } from '../../../data/banded-armor.js';
import { weightOf } from '../../../core/upgrade-pick.js';
import { bagOf, bankOf, equipmentOf } from '../../../session/item-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { wornPiecesOf } from '../../../session/piece-sections.js';
import { gold, whole } from '../../../render/format.js';
import { attr, markup, style } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { upgradeOf } from '../../widgets/upgrade-line.js';
import { rowNeed } from '../../gear-gate.js';
import { fitsLevel } from '../../next-buy.js';
import { t } from '../../../render/player-text.js';
import { heroesOf } from './parts.js';
import { wantsIt } from './compare.js';
import { mountWares, mountWareHtml } from './mounts.js';
import { paintMounts } from '../../mount-picture.js';

/* a shelf is a section: window-fit.js looks inside one, so the list ends on a row of wares, never on a whole shelf */
const SHELF = 'section';
/* the narrowest a ware stands, css px: how many go on a shelf */
const WARE_W = 138;
/* a name in this many may stand on two boards; more, and every ware stands wider */
const FEW = 8;
/* the padding left and right of a name on its board, css px (iron-shop.css .sp-bd) */
const BOARD_SIDES = 2;
/* the categories, in order; one with nothing in it has no tab */
const CATS = Object.freeze([['all', 'shell.all'], ['weapon', 'shop.shelf_weapons'], ['armor', 'shop.shelf_armor'], ['jewelry', 'shop.shelf_jewelry'], ['tool', 'town.tools'], ['seed', 'town.seeds'], ['mount', 'stall.shelf_mounts']]);

/** The category an offer stands under. Pure. */
export function catOf(o) {
  if (o.kind !== 'gear') return o.kind;
  const { type, slot } = ITEMS[o.item] || {};
  return type === 'jewelry' ? type : type === 'armor' || slot === 'shield' ? 'armor' : 'weapon';
}
const levelNeeded = (id) => Number((ITEMS[id] || {}).reqLv) || 1;
const WEIGHTS = Object.freeze([['heavy', 'stall.shelf_plate'], ['medium', 'stall.shelf_leather'], ['light', 'stall.shelf_cloth']]);

/** The shelves: [{ head, note, offers }], gear by Level (the banded armor a weight a shelf), then tools, then seeds. Pure. */
export function shelvesOf(offers) {
  const gear = offers.filter((o) => o.kind === 'gear'), banded = gear.filter((o) => bandedArmorFrom(o.item) !== null), plain = gear.filter((o) => !banded.includes(o));
  const levels = [...new Set(gear.map((o) => levelNeeded(o.item)))].sort((a, b) => a - b);
  const out = [];
  for (const level of levels) {
    const here = plain.filter((o) => levelNeeded(o.item) === level), suits = banded.filter((o) => levelNeeded(o.item) === level);
    out.push({ head: t(suits.length && here.every((o) => catOf(o) === 'weapon') ? 'stall.shelf_weapons' : 'stall.shelf_gear', { level }), note: '', offers: here, level });
    for (const [w, head] of WEIGHTS) out.push({ head: t(head), note: t('stall.level', { level }), offers: suits.filter((o) => weightOf(ITEMS[o.item]) === w), level });
  }
  out.push({ head: t('town.tools'), note: '', offers: offers.filter((o) => o.kind === 'tool') }, { head: t('town.seeds'), note: '', offers: offers.filter((o) => o.kind === 'seed') });
  return out.filter((s) => s.offers.length);
}

/** How many of each item the account holds: what every open hero wears and carries, and Storage. */
export function ownedOf(ctx) {
  const n = new Map(), add = (list) => { for (const r of list || []) n.set(r.id, (n.get(r.id) || 0) + r.qty); };
  for (const h of heroesOf(ctx)) {
    const worn = equipmentOf(h) || {}, rares = wornPiecesOf(h);
    add(bagOf(h));
    add(Object.keys(worn).filter((k) => worn[k] && !rares[k] && ITEMS[worn[k]] && k !== 'ammo').map((k) => ({ id: worn[k], qty: 1 })));   // a Rare is a piece of its own
  }
  add(bankOf(ctx.character));
  return n;
}

/** What holds a ware back, short enough for its shelf: the server's gate on a seed, or the Level no open hero has ('' for none). */
function lockOf(o, heroes) {
  const needs = o.needs;
  if (needs) return needs.farming && needs.farming.need ? t('stall.farming', { level: needs.farming.need }) : needs.plot_tier && needs.plot_tier.need ? t('stall.plots', { tier: needs.plot_tier.need }) : t('stall.locked');
  return heroes.every((h) => rowNeed(h, o.item)) ? t('stall.level', { level: levelNeeded(o.item) }) : '';
}

/* a hero wearing what Equip Upgrades would put on from its bag: a ring in the bag answers for the Shop's first */
const dressed = (h) => ({ ...equipmentOf(h), ...upgradeOf(h).ops });

/** Is `id` an upgrade worth buying for any of `heroes`: Equip Upgrades would put it on after the bag's own pieces, the bag holds none, and it is
    no more than a tier behind the hero, as Party Upgrades at the counter asks (the shelves' arrow stood on a Copper Ring at Level 64 beside
    "Upgrades for Sale: None"). `worn`: each hero dressed, once for a whole case. Pure. */
export const upFor = (heroes, id, worn = heroes.map(dressed)) => heroes.some((h, i) => wantsIt(h, id, worn[i]) && fitsLevel(ITEMS[id], (levelOf(h) || {}).level)
  && !(bagOf(h) || []).some((r) => r.id === id && r.qty > 0));

/** The offers the shelves mark with an arrow, for the counter's line on them; `heroes`: for these alone. Pure. */
export function markedOf(ctx, offers, heroes = heroesOf(ctx)) {
  const worn = heroes.map(dressed);
  return offers.filter((o) => o.kind === 'gear' && !lockOf(o, heroes) && upFor(heroes, o.item, worn));
}

function wareHtml(ctx, o, v, wide) {
  const lock = lockOf(o, v.heroes), up = !lock && o.kind === 'gear' && upFor(v.heroes, o.item, v.worn), held = v.owned.get(o.item) || 0, name = itemName(o.item);
  const label = [t('stall.ware', { name, price: gold(o.price) }), lock, up ? t('stall.ware_up') : '', held ? t('stall.owned') + ' ' + whole(held) : ''].filter(Boolean).join(', ');
  return '<button type="button" class="sp-ware' + (lock ? ' is-lock' : '') + (wide ? ' is-wide' : '') + '" data-hs-act="ware" data-offer="' + esc(o.offer) + '" data-item="' + esc(o.item) + '" data-hs-find="' + esc(o.item) + '" aria-label="' + esc(label) + '">'
    + '<span class="sp-ic">' + itemIconHtml(ctx.glyphs, o.item) + '</span><span class="sp-bd">' + esc(name) + '</span>'
    + '<span class="sp-pt"><span class="sp-tag' + (v.gold !== null && v.gold < o.price ? ' is-short' : '') + '">' + gold(o.price) + '</span>' + (lock ? '<span class="sp-req">' + esc(lock) + '</span>' : '') + '</span>'
    + (lock ? '<i class="sp-pad"></i>' : up ? '<i class="sp-up"></i>' : '') + (held ? '<span class="sp-held"><small>' + esc(t('stall.owned')) + '</small>' + whole(held) + '</span>' : '') + '</button>';
}

const BLANK = '<span class="sp-ware is-blank" aria-hidden="true"><span class="sp-bd"></span></span>';
/** One shelf's wares in the order given, blank boards wherever none stands: a wide ware (`wide`: their places in `wares`) takes two, both on one
    shelf. Pure. */
export function boardsOf(cols, wares, wide = []) {
  let out = '', at = 0;
  wares.forEach((w, i) => {
    const takes = wide.includes(i) ? 2 : 1;
    if (at + takes > cols) { out += BLANK.repeat(cols - at); at = 0; }
    out += w; at = (at + takes) % cols;
  });
  return out + BLANK.repeat((cols - at) % cols);
}

/** One shelf: its board's heading and note, the wares, blank boards to its end. `kind`: a class for wares of another height; `wide`: boardsOf. */
export function shelfHtml(cols, s, wares, kind = '', wide = []) {
  return '<h3 class="sp-head"' + (s.level ? ' data-level="' + s.level + '"' : '') + '>' + esc(s.head) + (s.note ? '<span>' + esc(s.note) + '</span>' : '') + '</h3><' + SHELF + ' class="sp-shelf' + (kind ? ' ' + kind : '') + '" style="--sp-cols:' + cols + '">'
    + boardsOf(cols, wares, wide) + '</' + SHELF + '>';
}

/* Is the name on this board cut: its words against the room inside the board's 1 px sides, to the part of a px (scrollWidth is whole px, and half a px
   too many already ends a name in "…"). By share of the board, so a window still opening at a smaller scale measures the same. */
function cutsName(b) {
  const words = b.ownerDocument.createRange(), w = b.offsetWidth;
  words.selectNodeContents(b);
  return w > 0 && words.getBoundingClientRect().width / b.getBoundingClientRect().width > (w - BOARD_SIDES) / w;
}

/** Draw the case at as many wares a shelf as its width takes. A NAME IS NEVER CUT (HEARTHRISE-LANGUAGE-GUIDE.md section 2 rule 13; play-through
    fin2 3: "Escudo de Borda de Bron…" in Portuguese): where `spans`, a few long names stand on two boards each, so three of them do not cost every
    shelf two wares; past that, or where two boards are still too short, the shelves stand one column fewer, down to two. What is found is kept while the
    width and `what` stands on the shelves stay the same, so a repaint draws once. Names measured in a stand-in face are measured `again` once the
    game's own has come. */
export function fitShelves(box, what, draw, spans, again) {
  const width = box.clientWidth || 830, key = width + '|' + what, kept = box.spCols && box.spCols.key === key ? box.spCols : null;
  const cut = () => [...box.querySelectorAll('.sp-bd')].filter(cutsName).map((b) => b.parentElement.getAttribute('data-item'));
  let cols = kept ? kept.cols : Math.max(3, Math.floor(width / WARE_W)), wide = kept ? kept.wide : [];
  draw(cols, wide);
  for (let long = cut(); cols > 2 && long.length; long = cut()) {
    if (spans && !wide.length && cols > 3 && long.length * FEW <= box.querySelectorAll('[data-item]').length) wide = long;
    else { wide = []; cols -= 1; }
    draw(cols, wide);
  }
  box.spCols = { key, cols, wide };
  const faces = box.ownerDocument.fonts;
  if (!faces || faces.status === 'loaded' || box.spLate) return;
  box.spLate = true;
  faces.ready.then(() => { box.spLate = false; box.spCols = null; if (box.isConnected) again(); });
}

/** Draw the Buy side: `st` is the Shop's read of the server ({ shop, gold }), `view` the window's own picks ({ cat, pick }). */
export function patchShelves(host, ctx, st, view) {
  const offers = st.shop ? st.shop.offers : [], mounts = mountWares(ctx.character), heroes = heroesOf(ctx);
  const n = new Map(CATS.map(([k]) => [k, k === 'mount' ? mounts.length : k === 'all' ? offers.length + mounts.length : offers.filter((o) => catOf(o) === k).length]));
  if (!n.get(view.cat)) view.cat = 'all';
  markup(host.querySelector('.sp-cats'), CATS.filter(([k]) => n.get(k)).map(([k, w]) => IK.tab(t(w), { on: k === view.cat, n: n.get(k), act: 'cat', attrs: { 'data-cat': k } })).join(''));
  const box = host.querySelector('.sp-case'), v = { heroes, worn: heroes.map(dressed), owned: ownedOf(ctx), gold: st.gold };
  fitShelves(box, view.cat + '|' + offers.length + '|' + mounts.length, (cols, wide) => {
    const shown = shelvesOf(view.cat === 'all' ? offers : offers.filter((o) => catOf(o) === view.cat)).map((s) => {
      const long = s.offers.map((o) => wide.includes(o.item));
      return shelfHtml(cols, s, s.offers.map((o, i) => wareHtml(ctx, o, v, long[i])), '', long.flatMap((l, i) => (l ? [i] : [])));
    });
    /* the town's mounts stand last, on a shelf of their own */
    if (mounts.length && ['all', 'mount'].includes(view.cat)) shown.push(shelfHtml(cols, { head: t('stall.shelf_mounts'), note: '' }, mounts.map((w) => mountWareHtml(w, st.gold))));
    markup(box, shown.join('') || '<p class="sp-note">' + esc(t('town.no_prices_yet')) + '</p>');
  }, true, () => ctx.refresh('shop'));
  for (const b of box.querySelectorAll('[data-offer]')) attr(b, 'aria-pressed', String(b.getAttribute('data-offer') === view.pick));
  paintMounts(box, ctx.doc);
  if (view.cat !== 'all') style(box, '--sp-rest', '');
  if (view.cat !== 'all' || view.pick) view.home = null;
  if (view.home) openAt(box, view, Math.max(...heroes.map((h) => (levelOf(h) || {}).level || 1)));
}

/* THE BUY SHELVES OPEN AT THE PARTY'S OWN GEAR: the highest Level its best hero has reached (week audit 104: a Level 34 party opened on Level 1). Asked again
   while the window still finds its size, until the player scrolls. `view.home`: { top } what it was last scrolled to, on a fresh window alone. */
export function openAt(box, view, level) {
  if (!box.clientHeight) return;
  const most = box.scrollHeight - box.clientHeight;   // wider shelves are fewer: the browser holds the scroll to what is left
  if (view.home.top !== undefined && Math.abs(box.scrollTop - Math.min(most, view.home.top)) > 2) { view.home = null; return; }
  const heads = [...box.querySelectorAll('.sp-head')], levelAt = (h) => Number(h.getAttribute('data-level')), own = heads.map(levelAt).filter((n) => n > 0 && n <= level);
  if (!own.length) return;
  /* the gear near the end of the case still opens under its own heading: bare boards below make up what the scroll lacks (Level 30 gear stood
     half a window down, under a row whose heading was cut off) */
  const top = heads.find((h) => levelAt(h) === Math.max(...own)).offsetTop - heads[0].offsetTop, short = top - (most - (parseFloat(box.style.getPropertyValue('--sp-rest')) || 0));
  style(box, '--sp-rest', short > 0 ? short + 'px' : '');
  box.scrollTop = top;
  view.home.top = box.scrollTop;
}
