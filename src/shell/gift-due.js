// ════════════════════════════════════════════════════════════════════════
// src/shell/gift-due.js — WHEN THE CHRISTMAS GIFT OPENS BY ITSELF (windows/gift.js), read with the town. Pure but for its imports.
//   giftsOpen(ctx)   the skins this account may still pick one of (the server's `outfit.gifts`), [] once any of its heroes shows the pick made
//   giftsAll(ctx)    every Christmas skin, once the server says this account owns them all (made before 3220-gift-looks-all.sql's cutoff), else []
//   giftMark(ctx)    the mark this account's popup is told by: the pick's, or the one that says all of them are its own
//   giftDue(ctx)     is this the moment: a hero in town, past the first hunts' lessons, no window up but Chat, never shown to this account
//   GIFT_LEFT        the accounts where another hero was clicked with the popup open: it opens again on that hero (played 2026-12-25: it was gone for good)
// ════════════════════════════════════════════════════════════════════════
import { outfitOf, levelOf } from '../session/character-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { coachOf } from '../session/account-coach.js';
import { OUTFIT_ROWS } from '../data/outfits.js';
import { HUNT_INDEX } from '../data/hunts.js';

/** The account's mark that the popup was shown (account coach reads: server-held, every device's). */
export const GIFT_SEEN = 'gift_christmas_2026';
/* its own mark: an early account may have seen the popup when it still asked for one */
export const GIFT_ALL_SEEN = 'gift_christmas_2026_all';
/* past the first party ground, by the account's highest hero: at its floor the popup lay over recruiting and the first Talents, two minutes in (played 2026-12-25) */
const FROM_LEVEL = HUNT_INDEX.millrace_sewer.band[1] + 1;

const GIFT_IDS = Object.freeze(Object.keys(OUTFIT_ROWS).filter((id) => OUTFIT_ROWS[id].gift));
const outfitsOf = (ctx) => [ctx.character, ...(ctx.peers ? ctx.peers() : [])].map(outfitOf).filter(Boolean);

export const giftsAll = (ctx) => (outfitsOf(ctx).some((o) => GIFT_IDS.every((id) => o.owned.has(id))) ? GIFT_IDS : []);
export const giftMark = (ctx) => (giftsAll(ctx).length ? GIFT_ALL_SEEN : GIFT_SEEN);

export function giftsOpen(ctx) {
  const all = outfitsOf(ctx);
  if (all.some((o) => [...o.owned].some((id) => OUTFIT_ROWS[id] && OUTFIT_ROWS[id].gift))) return [];
  const o = all.find((x) => x.gifts.length);
  return o ? o.gifts.filter((id) => OUTFIT_ROWS[id]) : [];
}

export const GIFT_LEFT = new WeakSet();

/** `fn` with every hero of the account that opens: the others are read after the one shown, and any of them may be past FROM_LEVEL. */
export const onHeroOpened = (ctx, fn) => ctx.account?.subscribe((why) => { if (why === 'opened') fn(); }) || (() => {});

export function giftDue(ctx) {
  const cs = ctx.character, coach = coachOf(cs), h = huntOf(cs), grown = ctx.peers().some((c) => levelOf(c)?.level >= FROM_LEVEL);
  return !!coach && (!coach.read.has(giftMark(ctx)) || GIFT_LEFT.has(ctx.account)) && (!h || h.ended) && grown && !ctx.wm.openIds().some((id) => id !== 'chat') && (giftsOpen(ctx).length > 0 || giftsAll(ctx).length > 0);
}
