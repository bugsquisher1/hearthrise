// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-loot.js — THE HUNT REPORT'S LOOT, one block (./report-side.js places it): the finds on a shelf with the presses of the one
// picked, then everything else as two counts, Gear and Materials, each opening its own squares (Tyler 2027-01-01, "Finds only"; after four hours the
// shelf held 29 squares and one of them mattered). What a find is: src/session/find-worth.js.
// Display and presses only; its presses are ./report-stage.js's (data-hs-act="rare-…").
//
//   dressLoot(loot, make) · patchLoot(sec, ctx, v) -> { plans } · lootPick(st, kept, held) · factRow(host, doc, rows)
// ════════════════════════════════════════════════════════════════════════
import { rows, text, prop, cls, attr, element } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { nameOf, bagOf } from '../../session/item-sections.js';
import { fateOf } from '../../session/item-fates.js';
import { isGearLoot, worthOf } from '../../session/find-worth.js';
import { cacheGroundOf } from '../../data/ground-caches.js';
import { itemName, itemIconHtml, glyphSvg } from '../widgets/bits.js';
import { markSquare, patchView } from '../widgets/gear-marks.js';
import { countWords, isGear } from '../gear-use.js';
import { isFirst } from '../iron-steps.js';
import { cacheOpenHtml, cachesLeft, patchReportCache } from './report-cache.js';
import { rarePlans, wearPress, whyOn, wornBy, itemSays } from './report-wear.js';
import '../../data/text/late/early.js';
import '../../data/text/late/details.js';
import '../../data/text/late/farm.js';

/** Squares to a row. */
export const SHELF = 6;
/* the mark on the square of an item no hero carries any more */
const FATE = Object.freeze({ worn: 'uiCheck', sold: 'uiCoinStack', stored: 'uiChest', given: 'uiGift', listed: 'uiClock' });

/* a find's name or use of more letters than these takes two lines beside its press ("Trade-off for Jory: +1 Medium armor") */
const NAME_CHARS = 26, USE_CHARS = 30, NAME_ON_PRESS = 10;

/** THE PICK: the player's while the hunt kept it, else the first find a hero still has (`held`), else the first. Writes and returns st.loot;
    st.lootLed says it was picked for the player, so it starts over with the report (./report-stage.js stagePick). Pure but for `st`. */
export function lootPick(st, kept, held) {
  if (!kept.some((r) => r.it === st.loot)) st.loot = st.lootLed = (kept.find(held) || kept[0] || { it: null }).it;
  return st.loot;
}

/** Label and value rows: [label, value, tone, hover]. */
export const factRow = (host, doc, list) => rows(host, list.filter(Boolean).map(([label, value, tone = '', title = ''], i) => ({ i, label, value, tone, title })), { key: (f) => String(f.i),
  build: () => element(doc, IK.row('', '')),
  patch: (el, f) => { text(el.firstElementChild, f.label); const b = el.lastElementChild; text(b, f.value); cls(b, 'is-loss', f.tone === 'loss'); cls(b, 'is-gold', f.tone === 'gold'); attr(el, 'title', f.title || null); } });

/** The block's own nodes, once. `make`: html -> its element. */
export function dressLoot(loot, make) {
  loot.append(make('<ul class="rp-shelf"></ul>'));
  loot.append(make('<div class="rp-rest-of">' + ['gear', 'parts'].map((k) => '<button type="button" class="rp-rest-b" data-hs-act="rare-rest" data-x="' + k + '"><span>' + t('hud.loot_' + k) + '</span><b></b></button><ul class="rp-shelf rp-rest-in" data-x="' + k + '" hidden></ul>').join('') + '</div>'), make('<div class="rp-act"><span><b></b><small></small><small class="rp-held"></small></span><span class="rp-does">' + cacheOpenHtml() + '<button type="button" class="hh-tool" data-hs-act="rare-don" hidden>' + t('controls.equip') + '</button><button type="button" class="hh-tool" data-hs-act="rare-stow">' + t('controls.deposit') + '</button></span></div>'));
  loot.append(make('<div class="rp-rows rp-stored"></div>'), make('<div class="rp-more"><button type="button" class="hh-tool" data-hs-act="rare-don-all" hidden>' + t('details.equip_all') + '</button><button type="button" class="hh-tool rp-ups" hidden></button></div>'));
}

/** Paint it. `kept` the hunt's loot (./report-side.js lootKept), `here` whether it is the last hunt, `finds` the opened Rares, the rest as patchSide's.
    `plans`: item -> the press that puts it on. */
export function patchLoot(sec2, ctx, { cur, kept, heroes, account, finds, st, sc, side, town, here }) {
  const doc = ctx.doc;
  const holds = (r) => [...r.slots, ...(st.given.get(r.it) || [])].map((s) => account.find((o) => o.slot === s)).filter((o) => o && (bagOf(o) || []).some((b) => b.id === r.it));
  const holderOf = (r) => { const l = here && r.to ? holds(r).map((o) => nameOf(o) || '') : []; return l.length && !l.includes(r.to) ? t('summary.rp_held', { name: l.join(', ') }) : ''; };
  /* NO HERO CARRIES IT: the hunt's record keeps the find and says what became of it, { how, words }, or null. A running hunt's can still be on its way to
     a bag, so there only what is known of it is said. */
  /* over the whole account: the hero it went to need not have been in this hunt (played 2026-12-25: loot of a hero alone, given to a recruit) */
  const wentTo = (r) => {
    if (!here || holds(r).length) return null;
    const f = fateOf(account, r.it), given = !!f && f.how === 'given', on = f && !given ? null : wornBy(account, r.it), to = given ? account.find((o) => o.slot === f.to) : null;
    if (on) return { how: 'worn', words: [t('summary.rr_worn'), account.length > 1 ? nameOf(on) : ''].filter(Boolean).join(' · ') };
    if (to) return { how: 'given', words: t('bag.iv_given_to', { name: nameOf(to) || '' }) };
    if (f && f.how === 'sold') return { how: 'sold', words: t('summary.sold_plain') };
    if (f && f.how === 'listed') return { how: 'listed', words: t('summary.rp_listed') };
    if (r.sent || (f && f.how === 'stored')) return { how: 'stored', words: t('farm.harvested_stored') };
    if (cur.live) return null;
    const by = account.find((o) => (bagOf(o) || []).some((b) => b.id === r.it));   // a reload forgets it was given
    return { how: '', words: by ? t('summary.rp_held', { name: nameOf(by) || '' }) : t('summary.rp_gone') };
  };
  /* a cache opened is one fewer (H84); an older hunt's with none left keeps the count it found */
  const count = (r) => (cur.live ? r.n : cachesLeft(r, holds(r)) || (here ? 0 : r.n));
  prop(sec2, 'hidden', !kept.length);
  attr(sec2, 'data-first', st.looked ? null : '1');
  /* (every hero of the account: the columns beside it change with the pick, and Equip All must not) */
  st.plans = () => (here && !cur.live ? kept.map((r) => wearPress(holds(r), account, r.it, r.to)).filter(Boolean) : []);
  st.rares = here && !cur.live ? rarePlans(ctx, finds.map((p) => p.id)) : [];
  const plans = new Map(st.plans().map((p) => [p.item, p]));
  /* FINDS FIRST (Tyler 2027-01-01): the shelf holds what is worth a look, and the rest stands under it as two counts, each opening its own squares. One of an
     upgrade is worn, so its other copies are gear like any other */
  const isFind = (r) => plans.has(r.it) || !!worthOf(r.it) || (wentTo(r) || {}).how === 'worn', one = (r) => isGearLoot(r.it) && isFind(r);
  const other = kept.map((r) => (one(r) ? { ...r, n: r.n - 1 } : isFind(r) ? null : r)).filter((r) => r && r.n > 0), ofKind = (k) => other.filter((r) => isGearLoot(r.it) === (k === 'gear'));
  if (st.restOf && !ofKind(st.restOf).length) st.restOf = null;
  /* the finds stand first and stay; an opened row lists its own squares under its own name */
  const best = kept.filter(isFind), rest = st.restOf ? ofKind(st.restOf) : [], shown = best.concat(rest);
  /* a new player's first find waits for its press, so the press is what shows the upgrade (Tyler 2026-12-25) */
  if (plans.size && !st.loot && !st.looked && isFirst(ctx.character)) st.loot = null;
  else lootPick(st, shown, (r) => here && holds(r).length > 0);
  for (const b of sec2.querySelectorAll('.rp-rest-b')) {
    const k = b.getAttribute('data-x'), n = ofKind(k).reduce((a, r) => a + r.n, 0);
    text(b.lastElementChild, '×' + whole(n)); prop(b, 'hidden', !n); attr(b, 'aria-pressed', String(st.restOf === k));
  }
  /* `open`: an opened row's squares; an upgrade's other copies among them (`spare`) are no find and take no mark */
  const squares = (ul, list, open) => {
    const cells = list.map((r) => Object.assign({ k: r.it }, r));
    while (cells.length % SHELF) cells.push({ k: 'e' + cells.length, it: '', n: 0, use: [], slots: [] });
    prop(ul, 'hidden', !cells.length);
    rows(ul, cells, { key: (r) => r.k,
      build: (r) => element(doc, '<li>' + (r.it ? '<button type="button" class="ik-sock" data-hs-act="rare-loot" data-it="' + r.it + '">' + itemIconHtml(ctx.glyphs, r.it) + '<span class="rp-went"></span><span class="ik-q"></span></button>' : IK.sock()) + '</li>'),
      patch: (li, r) => {
        if (!r.it) return;
        const b = li.firstElementChild, on = side === 'loot' && r.it === st.loot, spare = open && one(r), gone = spare ? null : wentTo(r), n = spare ? r.n : one(r) ? 1 : r.sent ? r.n : count(r);
        cls(b, 'is-sel', on); cls(b, 'is-dep', !!gone); attr(b, 'data-up', plans.has(r.it) && !spare ? '1' : null); attr(b, 'aria-pressed', on ? 'true' : 'false'); attr(b, 'aria-label', itemName(r.it));
        attr(b, 'title', [itemName(r.it) + (n > 1 ? ' ×' + whole(n) : ''), ...(gone ? [gone.words] : plans.has(r.it) && !spare ? [t('summary.for_upgrade', { name: nameOf(plans.get(r.it).hero) || '' })] : [...r.use, holderOf(r)])].filter(Boolean).join('\n'));
        if (attr(b, 'data-went', (gone && gone.how) || null)) b.querySelector('.rp-went').innerHTML = gone && gone.how ? glyphSvg(ctx.glyphs, FATE[gone.how]) : '';
        text(b.querySelector('.ik-q'), countWords(isGear(r.it), n > 1 ? whole(n) : ''));
        const has = here && holds(r)[0] || null, to = spare ? null : plans.get(r.it), up = gone || spare ? null : worthOf(r.it), found = up && up.hero ? account.find((o) => o.slot === up.hero.slot) || null : null;
        if (!town || !town.waits) markSquare(b, ctx, has, { id: r.it, eq: !!gone }, to && !gone ? { use: to.hero === has ? 'up' : 'who', hero: to.hero } : found ? { use: found === ctx.character ? 'up' : 'who', hero: found } : null);   // a piece that went is no upgrade here, nor spare
      } });
  };
  squares(sec2.querySelector('.rp-shelf'), best, false);
  for (const ul of sec2.querySelectorAll('.rp-rest-in')) squares(ul, ul.getAttribute('data-x') === st.restOf ? rest : [], true);
  prop(sec2.querySelector('.rp-act'), 'hidden', !shown.length);
  cls(sec2, 'is-cached', kept.some((r) => !!cacheGroundOf(r.it))); cls(sec2, 'is-long', kept.some((r) => itemName(r.it).length > NAME_CHARS || (r.use[0] || '').length > USE_CHARS));
  const pick = kept.find((r) => r.it === st.loot), act = sec2.querySelector('.rp-act'), stow = act.querySelector('[data-hs-act="rare-stow"]'), own = pick ? holds(pick) : [], mine = here ? own : [], many = pick ? (pick.sent ? pick.n : count(pick)) : 0, sent = kept.filter((r) => r.sent);
  /* a cache opens as it does in the Inventory, from an older hunt's report too (./report-cache.js) */
  const gone = pick ? wentTo(pick) : null;
  const box = patchReportCache(sec2, ctx, { st, pick: gone ? null : pick, own, heroes, live: !!(cur && cur.live), newest: here });
  cls(act, 'is-away', side !== 'loot');   // the sheet is on a Rare: its own presses stand under it
  text(act.querySelector('b'), pick ? itemName(pick.it) + (many > 1 ? ' ×' + whole(many) : '') : '');
  /* an upgrade goes on from here, for the hero who holds it, or into the bag of the hero it is for; Deposit is for the rest (T103) */
  const on = pick && !box ? plans.get(pick.it) || null : null;
  /* (the press names the hero, so the line says why it is theirs: never the name's upgrade a second time) */
  const why = on ? whyOn(on, account) : '';
  st.wear = on;
  text(act.querySelector('small'), !pick ? '' : box || (gone ? gone.words : cur.live ? t('summary.rp_in_town') : on ? why || t('summary.for_upgrade', { name: nameOf(on.hero) }) : pick.use[0] || (here ? itemSays(heroes, pick.it) : '')));
  attr(act.querySelector('small'), 'title', pick && !gone && pick.use.join('\n') || null);
  /* a piece for one hero in another's bag, and no press for it: who has it (hunting review H135: "Upgrade for Jory" over a lone Deposit) */
  text(act.querySelector('.rp-held'), pick && !box && !cur.live && !on ? holderOf(pick) : '');
  cls(sec2, 'is-held', !cur || cur.live ? false : kept.some((r) => (plans.has(r.it) ? !!whyOn(plans.get(r.it), account) : !!holderOf(r))));
  cls(sec2, 'is-tall', kept.some((r) => plans.has(r.it) && (nameOf(plans.get(r.it).hero) || '').length > NAME_ON_PRESS));
  prop(act.querySelector('[data-hs-act="rare-don"]'), 'hidden', !on); prop(act.querySelector('[data-hs-act="rare-don"]'), 'disabled', st.pending || sc.pending);
  if (on) text(act.querySelector('[data-hs-act="rare-don"]'), account.length > 1 ? t('summary.don_on', { name: nameOf(on.hero) || '' }) : t('controls.equip'));
  const all = sec2.querySelector('[data-hs-act="rare-don-all"]');
  prop(all, 'hidden', plans.size + (plans.size ? st.rares.length : 0) < 2); prop(all, 'disabled', st.pending || sc.pending);
  patchView(sec2.querySelector('.rp-ups'), ctx, here && !!cur && !cur.live && !(town && town.waits));
  prop(stow, 'hidden', !here || !pick || !!on || !!gone); prop(stow, 'disabled', st.pending || sc.pending || !!(cur && cur.live));
  st.stow = mine;
  factRow(sec2.querySelector('.rp-stored'), doc, sent.length ? [[t('farm.harvested_stored'), whole(sent.reduce((n, r) => n + r.sent, 0)), '', sent.map((r) => itemName(r.it) + ' ×' + whole(r.sent)).join('\n')]] : []);
  return { plans };
}
