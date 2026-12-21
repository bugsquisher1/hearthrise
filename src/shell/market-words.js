// ════════════════════════════════════════════════════════════════════════
// src/shell/market-words.js — WHAT A MARKET REFUSAL SAYS, WITH THE SERVER'S OWN NUMBERS.
//
// PURE. The design's refusal table (docs/planning/PRIORITY_BOARD.md, "Marketplace design
// (2026-10-24)"): one sentence per code, naming the number or the hero the server's answer
// or section gives. intent-words.js refusalText asks here first for a market verb; a code
// not named here reads from src/data/refusal-words.js like every other.
// ════════════════════════════════════════════════════════════════════════
import { whole, listWords } from '../render/format.js';
import { depotOf } from '../session/item-sections.js';
import { t } from '../render/player-text.js';
import { whenLocale } from '../data/lang.js';

/** Why the Weighhouse won't list a stack, by the server's `why` (hr_market_items: its one listable rule). The sentence is the rule, never a guess. */
const NO_BUYER = t('market.not_bought_by_the_shop_own_use_only');
const WHY_NOT = Object.freeze({
  start_kit: t('market.starting_kit'),
  no_value: NO_BUYER,
  no_shop_price: NO_BUYER,
  untradeable: t('market.gifts_and_trophies'),
  premium: t('market.premium_rewards'),
});
const capital = (s) => s[0].toUpperCase() + s.slice(1);
/** The one stack's refusal: "These can't be sold to other players: every new hero starts with some, even if you made yours." */
export function notListableWords(why) {
  return t('market.these_cant_be_sold_to_other_players', { whynot: Object.prototype.hasOwnProperty.call(WHY_NOT, why) ? ': ' + WHY_NOT[why] + '.' : '.' });
}
/**
 * The Sell tab's line over what it leaves out, each stack with its reason: "2 stacks here can't be sold to other players. Cooked
 * Shrimp: every new hero starts with some, ...". `kept`: [{ name, why }] from the server's summaries.
 */
export function keptWords(kept) {
  if (!kept.length) return '';
  return t('market.stacks_here_cant_be_sold_to_other', { count: kept.length, kept: whole(kept.length) });
}
/** ...and why, by the server's reason, a sentence a reason (the count line's hover: critic 2026-12-21 P1-8, the whole list was cut by an ellipsis). */
export function keptWhy(kept) {
  const byWhy = new Map();
  for (const k of kept) { const said = WHY_NOT[k.why] || t('market.not_tradeable'); byWhy.set(said, [...(byWhy.get(said) || []), k.name]); }
  return Array.from(byWhy, ([said, names]) => listWords(names) + ': ' + said + '.').join(' ');
}

/* the market's engine verbs and the Trade tab's two writes (src/session/offer-intents.js names them on a refusal) */
const MARKET_VERBS = new Set(['market_list', 'market_buy', 'market_cancel', 'market_browse', 'market_item', 'market_mine', 'offer_send', 'offer_decline',
  'market_piece_list', 'market_piece_buy', 'market_pieces']);
/* a single piece is one, so its numbers are the price, never a price each (1271-market-pieces.sql) */
const each = (r) => (r && r.verb === 'market_piece_list' ? '' : t('market.each_word'));

/** Who the Weighhouse trades with, in the server's numbers: a refusal's, or the rules row's in the window. */
export const lockedWords = (minLevel, minSkill) => t('market.requires_level_or_a_bench_skill_at', { minLevel: whole(minLevel), minSkill: whole(minSkill) });

/** The next UTC midnight as this player's clock reads it (display only): when the daily counts reset. */
function resetWords() {
  const now = new Date();
  const at = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return at.toLocaleTimeString(whenLocale(), { hour: 'numeric', minute: '2-digit' });
}

const WORDS = Object.freeze({
  insufficient_item: () => t('market.not_enough_left'),
  price_below_shop: (f, cs, r) => (f.floor === undefined ? t('market.below_the_shop_price')
    : t('market.below_the_shop_price_2', { floor: whole(f.floor), r: each(r) })),
  price_above_cap: (f, cs, r) => t('market.above_the_highest_price', { whole: f.ceiling === undefined ? '' : ': ' + whole(f.ceiling) + each(r) }),
  storage_no_room: (f, cs) => {
    const d = cs ? depotOf(cs) : null;
    return t('market.storage_full_for_unsold_items_build', { name: d && d.next ? t('market.the', { name: d.next.name }) : t('market.another_chest') });
  },
  too_many_listings: (f) => t('market.max_listings', { limit: whole(f.limit) }),
  list_daily_cap: (f) => t('market.daily_limit_listings_resets_at', { limit: whole(f.limit), resetWords: resetWords() }),
  insufficient_gold: (f, cs, r) => (r.verb === 'market_list' || r.verb === 'market_piece_list' ? t('market.listing_fee_gold', { need: whole(f.need) })
    : t('market.need_gold_have', { need: whole(f.need), have: whole(f.have) })),
  not_enough: (f) => (f.available === undefined ? t('market.there_arent_that_many_left_at_that')
    : t('market.only_are_left_at_that_price', { count: f.available, available: whole(f.available) })),
  bag_full: (f, cs) => t('market.bag_full_send_it_to_storage'),
  /* a piece's buy: the listing's price moved past the one shown (its locked ask, the server's) */
  price_above_max: (f) => (f.ask === undefined ? null : t('shop.piece_price_moved', { price: whole(f.ask) })),
  market_locked: (f) => (f.min_level === undefined || f.min_skill_level === undefined ? null : lockedWords(f.min_level, f.min_skill_level)),
});

/** The sentence for a refused market verb, or null when the general table says it. @param {object} r refusalOf's answer */
export function marketRefusal(r, cs) {
  if (!r || !MARKET_VERBS.has(r.verb) || !Object.prototype.hasOwnProperty.call(WORDS, r.error)) return null;
  return WORDS[r.error](r.figures || {}, cs, r);
}
