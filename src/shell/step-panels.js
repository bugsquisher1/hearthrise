// ════════════════════════════════════════════════════════════════════════
// src/shell/step-panels.js — THE TWO THINGS FIRST STEPS SHOWS WITH NUMBERS (?ui=iron; Tyler 2026-12-30: "Explain the economic and combat benefits of crafted supplies",
// "Connect equipment upgrades to hunting depth, danger and rewards"). Each stands in its window on its own step alone, and nothing on it is pressed.
//
//   mealFacts(cs, r) · mealHtml(glyphs, cs, r)    A Hot Meal, on Work's order: the food made beside the Shop food the hero's bar buys, at the server's price; null, '' on any other step or job
//   depthFactsOf(heroes) · depthsHtml(heroes, step)  Something Better, at the Shop's counter: a kill at Depth 10 and 25 of The Sewer over one at Depth 1, for this party's Levels
//
// Pure over the heroes' own sections and the engine's own rules (./depth-math.js).
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/early.js';
import '../data/text/late/depth.js';
import { ITEMS } from '../data/items.js';
import { BASIC_INDEX } from '../data/supply-basics.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { dec } from '../data/lang.js';
import { gold, whole } from '../render/format.js';
import { IK } from '../render/iron-kit.js';
import { t } from '../render/player-text.js';
import { levelOf } from '../session/character-sections.js';
import { settingsOf } from '../session/hunt-sections.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { factorsOf } from './depth-math.js';
import { perkFacts } from './supply-says.js';
import { itemIconHtml, itemNameFor } from './widgets/bits.js';
import { storeFoodOf } from './widgets/vitals-hub.js';
import { mealNow } from './windows/first-batch.js';
import { perTryOf } from './windows/work-jobs.js';

export const SEWER = 'millrace_sewer', DEPTHS_SHOWN = Object.freeze([1, 10, 25]);

/** [[label, the Shop's, the hero's own]], or null. */
export function mealFacts(cs, r) {
  const id = r.face, [[raw, all] = ['', 1]] = Object.entries(r.inputs || {}), n = Math.max(1, Math.round(all / perTryOf(r.id))), shop = storeFoodOf(settingsOf(cs)), plain = shop && BASIC_INDEX[shop.id], own = ITEMS[id];
  if (!mealNow(cs) || !plain || plain.partner !== id || !own) return null;
  return { shop: shop.id, rows: [[t('early.sp_health'), whole(plain.heals), whole(own.heals)], ...perkFacts(id).filter(([k]) => k === t('perk.gains')).map(([k, v]) => [k, '–', v]),
    [t('early.sp_cost'), gold(shop.price), whole(n) + ' ' + itemNameFor(raw, n)]] };
}
export function mealHtml(glyphs, cs, r) {
  const id = r.face, f = mealFacts(cs, r);
  return !f ? '' : IK.sec(t('early.sp_food')) + '<table class="st-cmp"><thead><tr><td></td>' + [[f.shop, 'early.sp_shop'], [id, 'early.sp_yours']].map(([item, k]) => '<th scope="col">' + itemIconHtml(glyphs, item) + '<span>' + esc(t(k)) + '</span></th>').join('') + '</tr></thead><tbody>'
    + f.rows.map(([k, a, b]) => '<tr><th scope="row">' + esc(k) + '</th><td>' + esc(a) + '</td><td>' + esc(b) + '</td></tr>').join('') + '</tbody></table>';
}

/** [{ depth, health, damage, xp, gold }], a kill there over a kill at Depth 1, or null before a Level is known. */
export function depthFactsOf(heroes) {
  const f = factorsOf(SEWER, heroes.map((cs) => (levelOf(cs) || { level: 0 }).level));
  return f && DEPTHS_SHOWN.map((d) => ({ depth: d, health: f.health[d - 1], damage: f.damage[d - 1], xp: f.xp[d - 1], gold: f.gold[d - 1] }));
}
export function depthsHtml(heroes, quests) {
  const q = quests && quests.step ? quests.open[0] : null, cols = q && q.id === 'gear' ? depthFactsOf(heroes) : null;
  if (!cols) return '';
  const line = (k, of, tone) => '<tr><th scope="row">' + esc(t(k)) + '</th>' + cols.map((c) => '<td class="' + (c[of] > 1.001 ? tone : '') + '">' + esc(t('depth.times', { n: dec(Number(c[of].toFixed(1))) })) + '</td>').join('') + '</tr>';
  return '<div class="st-deep">' + IK.sec(t('early.sp_deep', { ground: HUNT_INDEX[SEWER].name })) + '<table><thead><tr><th scope="row">' + esc(t('hud.depth')) + '</th>' + cols.map((c) => '<th scope="col">' + c.depth + '</th>').join('') + '</tr></thead><tbody>'
    + line('depth.enemy_health', 'health', 'is-loss') + line('depth.enemy_damage', 'damage', 'is-loss') + line('early.sp_xp', 'xp', 'is-gain') + line('early.sp_gold', 'gold', 'is-gain') + '</tbody></table></div>';
}
