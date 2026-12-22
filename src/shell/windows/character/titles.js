// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/titles.js — THE TITLES TAB: WHAT THIS HERO HAS EARNED THE RIGHT TO BE CALLED.
//
// The designer's sample (priority board, "2026-11-04 Gold sinks"): kills first, then gold, then Wear. Every number is the server's
// (the `titles` section): the price, the kills it takes and this hero's own count. A locked row reads "Wolves: 3,214 of 5,000" and has
// nothing to press; an earned one says "Claim for 3,000 gp"; a held one says Equip or Unequip, free, as often as the player likes.
// Each press is ONE intent (src/session/title-intents.js), and the row changes only from the re-read envelope.
// Per hero: the purse pays, but the kills and the title are this hero's.
// THE ART: each row wears its title's badge (assets/icons-bundle/pixel/titles/, title-art.js titleBadgeHtml), a thing of the creature it is earned from.
// ════════════════════════════════════════════════════════════════════════
import { TITLES } from '../../../data/titles.js';
import { titlesOf } from '../../../session/character-sections.js';
import { goldOf } from '../../../session/item-sections.js';
import { buyTitle, wearTitle } from '../../../session/title-intents.js';
import { rows, text, cls, prop, attr, element } from '../../../render/paint.js';
import { whole, gold } from '../../../render/format.js';
import { runIntent, paysFirst, payWord } from '../../intent-words.js';
import { t } from '../../../render/player-text.js';
import { titleBadgeHtml } from './title-art.js';

/** The Titles tab's skeleton. `iron`: the new interface (?ui=iron, src/render/ui-skin.js) draws a ledger with its column heads, and
    no standing lines over it (CLAUDE.md §11: what a title is and how one is earned live in the Help panel). */
export function titlesHtml(iron = false) {
  if (iron) {
    return '<section class="hw-cs-titles is-iron">'
      + '<div class="itl-head" aria-hidden="true"><span></span><span>' + t('sheet.col_title') + '</span><span>' + t('sheet.col_requirement') + '</span><span>' + t('sheet.col_cost') + '</span><span></span></div>'
      + '<ul class="hw-ledger hw-titles"></ul><p class="hh-empty hw-titles-none"></p>'
      + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></section>';
  }
  return '<section class="hw-cs-titles">'
    + '<p class="hs-note">' + t('sheet.shown_beside_the_name_in_town_and_chat') + '</p><p class="hs-note">' + t('sheet.unlocked_by_kills_then_gold') + '</p>'
    + '<ul class="hw-ledger hw-titles"></ul><p class="hh-empty hw-titles-none"></p>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></section>';
}

/* A row's own words, from the data; the server's row names a title this client may not know yet. */
const lineOf = (r) => {
  const d = TITLES[r.id];
  return {
    name: d ? d.name : r.words,
    label: d ? d.label : t('sheet.kills'),
  };
};

/* What the row says under its name, and what its button says (null: nothing to press). */
function rowWords(r, purse) {
  const { label } = lineOf(r);
  if (r.held) return { small: r.worn ? t('sheet.equipped') : t('sheet.owned'), press: r.worn ? t('controls.unequip') : t('controls.equip'), off: false };
  const count = t('sheet.of', { label, have: whole(r.have), kills: whole(r.kills) });
  /* THE WHOLE PRICE BEFORE THE KILLS (retention dive 2026-11-20: "Rats: 79 of 2,500" and the gold hidden until they were done): the server's price rides the count */
  if (r.have < r.kills) return { small: count + (r.price ? t('sheet.and_then', { price: gold(r.price) }) : ''), press: null, off: true };
  const short = purse !== null && purse < r.price ? r.price - purse : 0;
  return { small: count + (short ? t('sheet.need_more_2', { short: gold(short) }) : ''), press: r.price ? t('sheet.claim_for', { price: gold(r.price) }) : t('sheet.claim'), off: short > 0 };
}

/** Patch the Titles tab. */
export function patchTitles(body, ctx, sc) {
  const cs = ctx.character;
  const root = body.querySelector('.hw-cs-titles');
  const titles = titlesOf(cs);
  const purse = goldOf(cs);
  const iron = root.classList.contains('is-iron');
  rows(root.querySelector('.hw-titles'), titles ? titles.rows : [], {
    key: (r) => r.id,
    build: (r) => element(ctx.doc, '<li class="hw-line hw-title"><span class="hw-ico" aria-hidden="true">' + titleBadgeHtml(ctx.glyphs, r.id) + '</span><span class="hw-line-name"><b></b><small></small></span>'
      + (iron ? '<span class="itl-req"><span></span><b></b></span><span class="itl-cost"></span>' : '')
      + '<button type="button" class="hh-tool" data-hs-act="title-go" data-title="' + r.id + '"></button></li>'),
    patch: (li, r) => {
      const w = rowWords(r, purse);
      cls(li, 'is-current', r.worn);
      text(li.querySelector('b'), lineOf(r).name);
      if (iron) {
        /* the ledger's columns: the kills asked (ticked once done), the claim's gold; the name's line says only Equipped or Owned */
        const done = r.held || r.have >= r.kills;
        text(li.querySelector('small'), r.held ? (r.worn ? t('sheet.equipped') : t('sheet.owned')) : '');
        text(li.querySelector('.itl-req span'), r.held ? '' : (done ? '✓ ' : '') + lineOf(r).label);
        text(li.querySelector('.itl-req b'), r.held ? '' : whole(Math.min(r.have, r.kills)) + ' / ' + whole(r.kills));
        cls(li.querySelector('.itl-req'), 'is-done', done);
        text(li.querySelector('.itl-cost'), r.held || !r.price ? '' : gold(r.price));
        cls(li.querySelector('.itl-cost'), 'is-short', !r.held && purse !== null && purse < r.price);
      } else text(li.querySelector('small'), w.small);
      const b = li.querySelector('button');
      prop(b, 'hidden', w.press === null);
      text(b, w.press === null ? '' : r.held ? w.press : payWord(sc, r.id, r.price, w.press));
      attr(b, 'aria-label', w.press === null ? '' : w.press + ': ' + r.words);
      prop(b, 'disabled', sc.pending || w.off);
    },
  });
  const none = root.querySelector('.hw-titles-none');
  cls(none, 'is-on', !titles || !titles.rows.length);
  text(none, !titles ? t('sheet.loading_titles') : !titles.rows.length ? t('sheet.no_titles_available') : '');
  text(root.querySelector('.hh-intent-msg'), sc.msg);
}

/** One press on the Titles tab; true when it was the tab's. */
export function actTitles(ctx, sc, action, ev, el, repaint) {
  if (action !== 'title-go' || ev.type !== 'click') return false;
  const cs = ctx.character;
  const list = titlesOf(cs);
  const r = list && list.rows.find((x) => x.id === el.getAttribute('data-title'));
  if (!r || sc.pending) return true;
  const { name } = lineOf(r);
  if (r.held) {
    runIntent(sc, repaint, () => wearTitle(ctx.account, cs, r.worn ? null : r.id), r.worn ? t('sheet.unequipping') : t('sheet.equipping'),
      () => (r.worn ? t('sheet.unequipped', { name }) : t('sheet.equipped_2', { name })), cs);
  } else if (r.price && paysFirst(sc, cs, r.id, r.price)) repaint();
  else {
    runIntent(sc, repaint, () => buyTitle(ctx.account, cs, r.id, r.price), t('sheet.claiming'), () => t('sheet.claimed_press_equip_to_show_it', { name }), cs);
  }
  return true;
}
