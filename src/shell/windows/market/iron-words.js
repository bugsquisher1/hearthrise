// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/iron-words.js — THE MARKET'S ANSWER LINE UNDER ?ui=iron (owner's language brief, 2026-12-22 02:35Z).
//
// The presses are shared by both drawings (browse.js, sell.js, offers.js, wanted.js, rares.js, ledger.js), and so is the line they answer
// on. With the switch off it says today's words; with it on, the brief's: "Listing canceled. 20 Wolf Pelts returned to Storage."
// `mw(key, vars)` is `t` with that one swap. When the switch becomes the game, these words move into the plain keys and this file goes.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { t } from '../../../render/player-text.js';
import { uiIron } from '../../../render/ui-skin.js';

/** today's key → the word the new interface says */
export const MARKET_IRON_WORDS = Object.freeze({
  'market.no_answer_safe_to_press_again': 'market.mi_lost',
  'market.no_answer_safe_to_press_cancel_again': 'market.mi_lost',
  'market.want_lost': 'market.mi_lost',
  'shop.offer_lost': 'market.mi_lost',
  'market.sent_to_storage': 'market.mi_to_storage',
  'market.sent_to_bag': 'market.mi_to_bag',
  'market.the_rest_sold_first': 'market.mi_rest_sold',
  'market.taking_it_back': 'market.mi_canceling',
  'market.canceled_back_in_storage': 'market.mi_canceled',
  'market.canceled_back_in_storage_2': 'market.mi_canceled_plain',
  'shop.piece_cancelled': 'market.mi_canceled_rare',
  'shop.piece_cancelled_plain': 'market.mi_canceled_plain',
  'shop.cancel_ask_fee': 'market.mi_cancel_ask_fee',
  'shop.cancel_ask': 'market.mi_cancel_ask',
  'market.taking_it_to_the_scales': 'market.mi_listing_now',
  'shop.scales_busy': 'market.mi_listing_now',
  'market.fee': 'market.mi_fee_said',
  'market.listed_for_each': 'market.mi_listed',
  'shop.piece_listed': 'market.mi_listed_rare',
  'shop.piece_bought': 'market.mi_bought_rare',
  'shop.offer_sending': 'market.mi_offer_sending',
  'shop.offer_sent': 'market.mi_offer_sent',
  'shop.offer_taken': 'market.mi_offer_taken',
  'shop.offer_declined': 'market.mi_offer_declined',
  'shop.offer_cancelled': 'market.mi_offer_canceled',
  'market.want_placing': 'market.mi_want_placing',
  'market.want_canceling': 'market.mi_canceling',
  'market.want_up': 'market.mi_want_up',
  'market.want_up_plain': 'market.mi_want_up_plain',
  'market.want_filled_all': 'market.mi_want_all',
  'market.want_filled_piece': 'market.mi_want_piece',
  'market.want_filled_some': 'market.mi_want_some',
  'market.want_canceled': 'market.mi_want_canceled',
  'market.want_canceled_plain': 'market.mi_want_canceled_plain',
  'market.want_sold_now': 'market.mi_sold_now',
  'market.want_sold_rest': 'market.mi_sold_rest',
  'market.want_sold_piece': 'market.mi_sold_rare',
});

/** Is the new interface drawn? */
export const ironOn = () => typeof document !== 'undefined' && uiIron(document);
export const mw = (key, vars) => t((ironOn() && MARKET_IRON_WORDS[key]) || key, vars);
