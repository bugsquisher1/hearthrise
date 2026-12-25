// ════════════════════════════════════════════════════════════════════════
// src/shell/gift-due.js — WHEN THE CHRISTMAS GIFT OPENS BY ITSELF (windows/gift.js), read with the town. Pure but for its imports.
//   giftsOpen(ctx)   the skins this account may still pick one of (the server's `outfit.gifts`), [] once any of its heroes shows the pick made
//   giftDue(ctx)     is this the moment: a hero in town, past the first hunts' lessons, no window up but Chat, never shown to this account
//   giftLeft(ctx)    another hero was clicked with the popup open: it opens again on that hero (played 2026-12-25: it was gone for good)
// ════════════════════════════════════════════════════════════════════════
import { outfitOf, levelOf } from '../session/character-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { coachOf } from '../session/account-coach.js';
import { OUTFIT_ROWS } from '../data/outfits.js';
import { HUNT_INDEX } from '../data/hunts.js';

/** The account's mark that the popup was shown (account coach reads: server-held, every device's). */
export const GIFT_SEEN = 'gift_christmas_2026';
/* past the first party ground, by the account's highest hero: at its floor the popup lay over recruiting and the first Talents, two minutes in (played 2026-12-25) */
const FROM_LEVEL = HUNT_INDEX.millrace_sewer.band[1] + 1;

export function giftsOpen(ctx) {
  const all = [ctx.character, ...(ctx.peers ? ctx.peers() : [])].map(outfitOf).filter(Boolean);
  if (all.some((o) => [...o.owned].some((id) => OUTFIT_ROWS[id] && OUTFIT_ROWS[id].gift))) return [];
  const o = all.find((x) => x.gifts.length);
  return o ? o.gifts.filter((id) => OUTFIT_ROWS[id]) : [];
}

const LEFT = new WeakSet();   // the accounts whose popup a hero switch took down; display only
export const giftLeft = (ctx, left) => { if (ctx.account) LEFT[left ? 'add' : 'delete'](ctx.account); };

/** `fn` with every hero of the account that opens: the others are read after the one shown, and any of them may be past FROM_LEVEL. */
export const onHeroOpened = (ctx, fn) => (ctx.account && typeof ctx.account.subscribe === 'function' ? ctx.account.subscribe((why) => { if (why === 'opened') fn(); }) : () => {});

export function giftDue(ctx) {
  const cs = ctx.character, coach = coachOf(cs), h = huntOf(cs), top = Math.max(0, ...[cs, ...(ctx.peers ? ctx.peers() : [])].map((c) => (levelOf(c) || { level: 0 }).level));
  return !!coach && (!coach.read.has(GIFT_SEEN) || LEFT.has(ctx.account)) && (!h || h.ended) && top >= FROM_LEVEL && !ctx.wm.openIds().some((id) => id !== 'chat') && giftsOpen(ctx).length > 0;
}
