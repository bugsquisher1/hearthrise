// ════════════════════════════════════════════════════════════════════════
// src/shell/gift-due.js — WHEN THE CHRISTMAS GIFT OPENS BY ITSELF (windows/gift.js), read with the town. Pure but for its imports.
//   giftsOpen(ctx)   the skins this account may still pick one of (the server's `outfit.gifts`), [] once any of its heroes shows the pick made
//   giftDue(ctx)     is this the moment: a hero in town, past the first hunts' lessons, no window up but Chat, never shown to this account
// ════════════════════════════════════════════════════════════════════════
import { outfitOf, levelOf } from '../session/character-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { coachOf } from '../session/account-coach.js';
import { OUTFIT_ROWS } from '../data/outfits.js';
import { HUNT_INDEX } from '../data/hunts.js';

/** The account's mark that the popup was shown (account coach reads: server-held, every device's). */
export const GIFT_SEEN = 'gift_christmas_2026';
/* the first ground past the tutorial room: the coach's first hunts end there (away-recap.js NEW_HERO_BELOW) */
const FROM_LEVEL = HUNT_INDEX.millrace_sewer.band[0];

export function giftsOpen(ctx) {
  const all = [ctx.character, ...(ctx.peers ? ctx.peers() : [])].map(outfitOf).filter(Boolean);
  if (all.some((o) => [...o.owned].some((id) => OUTFIT_ROWS[id] && OUTFIT_ROWS[id].gift))) return [];
  const o = all.find((x) => x.gifts.length);
  return o ? o.gifts.filter((id) => OUTFIT_ROWS[id]) : [];
}

export function giftDue(ctx) {
  const cs = ctx.character, coach = coachOf(cs), h = huntOf(cs), lv = levelOf(cs);
  return !!coach && !coach.read.has(GIFT_SEEN) && (!h || h.ended) && !!lv && lv.level >= FROM_LEVEL && !ctx.wm.openIds().some((id) => id !== 'chat') && giftsOpen(ctx).length > 0;
}
