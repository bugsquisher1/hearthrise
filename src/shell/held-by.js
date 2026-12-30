// ════════════════════════════════════════════════════════════════════════
// src/shell/held-by.js — A MATERIAL ANOTHER HERO HOLDS (a player's report, 2026-12-30: one hero's seeds could not be used by the next).
//
// A price paid in goods is taken from the buyer's bag, then Storage (hr_materials_take), never from another hero's bag. So a screen that is short
// of one names the hero in town who has enough of it, with the press that puts that stack in Storage: ./job-words.js holderOf's rule, as the Work
// and Farm windows have it. The House, a workstation's tier and Temper draw theirs here.
// ════════════════════════════════════════════════════════════════════════
import { moveStorageMany } from '../session/storage-intents.js';
import { IK } from '../render/iron-kit.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { itemName } from './widgets/bits.js';
import { openRest } from './open-rest.js';
import { runIntent } from './intent-words.js';
import { holderOf } from './job-words.js';

const heroesOf = (ctx) => [ctx.character].concat((ctx.peers && ctx.peers()) || []).filter(Boolean);

/** The holder of the first of `short` [{ item, lack }] that a hero other than `cs` has enough of, in town, or null. A new tab opens one hero alone, and
    a bag not read holds nothing: with something short the rest are opened, and window `win` is drawn again as each lands (./open-rest.js). */
export function holderAmong(ctx, cs, short, win) {
  if (short.some((s) => s.lack > 0)) openRest(ctx, win);
  const heroes = heroesOf(ctx);
  for (const s of short) { const h = s.lack > 0 ? holderOf(heroes, cs, s) : null; if (h) return h; }
  return null;
}

/** The two lines for holder `h`: who has it and how much, then Move to Storage. '' for none. `cls`: the row of presses the window's sheet lays out. */
export const heldByHtml = (h, off, cls) => (h ? IK.row(t('summary.rp_held', { name: h.name }), itemName(h.item) + ' ×' + whole(h.qty)) + '<div class="' + cls + '">'
  + IK.btn(t('work.job_fetch'), { act: 'held-fetch', off, cls: 'is-wide', attrs: { 'data-slot': h.slot, 'data-item': h.item } }) + '</div>' : '');

/** Its press: that hero's own deposit, then `cs`'s record is read, so its counts are the server's new ones. */
export function fetchHeldBy(ctx, cs, sc, el, repaint) {
  const from = heroesOf(ctx).find((o) => String(o.slot) === el.getAttribute('data-slot')), item = el.getAttribute('data-item');
  if (from && item) runIntent(sc, repaint, async () => {
    const r = await moveStorageMany(ctx.account, from, [item], 'deposit');
    if (r && r.ok) await cs.resync();
    return r;
  }, t('work.job_fetching'), () => t('work.job_fetched'), cs);
}
